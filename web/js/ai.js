/*
 * The computer players.
 *
 * How they think, in two layers:
 *
 * 1. A quick "instinct" (heuristic) that plays like an experienced family player:
 *    slip under the winning card with your highest possible card (play the 8 under the 10,
 *    keep the 2 for later), give your queen or high hearts away under a higher card, take the
 *    tricks that cost nothing with your high cards to get rid of them, dump the most dangerous
 *    card when you cannot follow, lead low cards (from short suits, to throw bad cards later),
 *    never lead a king or an ace that would catch a queen or the barbu,
 *    and in the domino open the way to your own cards rather than to the others'.
 *    It also watches for slams: a player who has taken everything so far keeps going for it,
 *    and the others stop them (take a share, or throw penalty cards on someone else's trick).
 *
 * 2. A look-ahead (Monte Carlo simulation) on top of it. The AI cannot see the other hands, so it
 *    imagines many possible deals that match everything it knows (cards already played, players
 *    known to be out of a suit, domino passes). For each card it could play, it plays the rest of
 *    the hand in each imagined deal with the instinct above, and keeps the card that gives the
 *    best result on average.
 *
 * "Best" means: few points for me, many for the others, especially for whoever leads the game.
 * This is what makes the AI block a grand slam or sacrifice a little to hurt the leader.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./cards.js"), require("./rules.js"), require("./game.js"));
  } else {
    root.BarbuAI = factory(root.BarbuCards, root.BarbuRules, root.BarbuGame);
  }
})(this, function (Cards, Rules, Game) {
  "use strict";

  const { suitOf, rankOf, makeCard, HEARTS, QUEEN, KING, ACE, KING_OF_HEARTS } = Cards;

  /** How many imagined hands the AI plays out for one decision (more = stronger but slower). */
  const DEFAULT_ROLLOUTS = 2400;

  /** How sure the look-ahead must be before it overrules the instinct (in standard errors). */
  const CONFIDENCE = 0.7;

  /**
   * How much better (in points, a trick is worth 10) the look-ahead must find a move that a
   * player who knows the Barbu would call nonsense (see `isOddMove`) before it plays it.
   * The imagined opponents only play by instinct, so the small gains found for such moves
   * are mostly illusions.
   */
  const ODD_MOVE_MARGIN = 15;

  /**
   * A move other than the instinct's must look at least this much better (in points) to be
   * preferred. When the look-ahead finds all the discards equal, the experienced player's habit
   * (throw the heart, keep the small exit card) wins instead of a random pick among them.
   */
  const INSTINCT_PREFERENCE = 1;

  /** Moves within this many points of the best one may be chosen too, to stay unpredictable. */
  const TOLERANCE = 1.5;

  /** Same idea for the contract: close choices are mixed so the announces do not give the hand away. */
  const CONTRACT_TOLERANCE = 4;

  /**
   * Average result of each contract for the announcer with a random hand (measured with
   * scripts/ai_benchmark.js). The announcer gets a big edge in the domino by choosing the
   * starting rank, so a good domino hand must be really good to be worth spending.
   */
  const TYPICAL_RESULT = { tricks: -3, hearts: -1, queens: -1, barbu: -2, general: -5, domino: -44 };

  // ===========================================================================
  // Playing style: it adapts to the game, like a real player
  // ===========================================================================

  /**
   * How a player plays depends on where they stand in the game, not on who they are:
   *   - behind, and more so as the end comes, they take risks: they go for voids to throw bad
   *     cards, get rid of their high cards sooner and mix their moves more (boldness > 0);
   *   - in the lead, they play safe and steady (boldness < 0);
   *   - against a slam, they sacrifice themselves early when the player going for it is a real
   *     rival for the win, and only as the last chance otherwise (`rivals`).
   * Fields: voids (taste for emptying a suit), unloadFrom (from which rank they take a trick
   * that costs nothing to get rid of a high card), variety (mixing of near-equal moves),
   * rivals (how much each opponent threatens them, from the scores).
   */
  const NEUTRAL_STYLE = { voids: 1, unloadFrom: 12, variety: 1, rivals: [0, 1 / 3, 1 / 3, 1 / 3] };

  function styleFor(state, player) {
    if (!state || !state.totals) return NEUTRAL_STYLE;
    const totals = state.totals;
    const bestOther = Math.min(...[0, 1, 2, 3].filter((p) => p !== player).map((p) => totals[p]));
    const gap = Math.max(-1, Math.min(1, (totals[player] - bestOther) / 150)); // > 0: behind
    const progress = Math.min(1, (state.handIndex || 0) / Math.max(1, Game.handsInGame(state)));
    const boldness = Math.max(-1, Math.min(1, gap * (0.5 + progress)));
    return {
      voids: 1 + 0.4 * boldness,
      unloadFrom: Math.max(10, Math.min(14, Math.round(12 - 2 * boldness))),
      variety: Math.max(0.5, 1 + 0.5 * boldness),
      rivals: opponentWeights(totals, player),
    };
  }

  /** The styles of the four players at this point of the game. */
  function stylesOf(state) {
    return [0, 1, 2, 3].map((p) => styleFor(state, p));
  }

  // ===========================================================================
  // 1. Instinct: quick rules of thumb
  // ===========================================================================

  /**
   * How likely `card` is to take a trick later if I keep it: a high card that nobody can beat
   * any more is a sure trick, and a high card alone in its suit cannot hide behind small ones
   * (a lone king is a trick waiting to happen; the king with four small cards much less).
   */
  function trickRisk(card, hand, played) {
    const rank = rankOf(card);
    const sure = higherStillOut(card, hand, played) === 0;
    const guards = hand.filter((other) => suitOf(other) === suitOf(card) && rankOf(other) < rank).length;
    return (Math.max(0, rank - 6) + (sure ? 4 : 0)) / (1 + guards * 0.5);
  }

  /**
   * How much a player wants to get rid of a card when they cannot follow suit (the discard).
   * First the penalty cards and the cards that would catch one, then the cards most likely to
   * take a costly trick later. `played` is a 52-entry array: 1 when the card has already been
   * played this hand; `hand` is my hand (the card included).
   */
  function danger(contract, card, played, hand = [card]) {
    const rank = rankOf(card);
    const suit = suitOf(card);
    const heart = suit === HEARTS;
    const queen = makeCard(suit, QUEEN);
    const queenStillOut = !played[queen] && !hand.includes(queen);
    const kingOfHeartsStillOut = !played[KING_OF_HEARTS] && !hand.includes(KING_OF_HEARTS);
    const risk = trickRisk(card, hand, played);

    switch (contract) {
      case "tricks":
        return risk * 3 + rank * 0.5;
      case "hearts":
        return heart ? 20 + rank : risk + rank * 0.2;
      case "queens":
        if (rank === QUEEN) return 60;
        if (rank > QUEEN && queenStillOut) return 25 + rank; // a king or ace can catch the queen
        return risk + rank * 0.2;
      case "barbu":
        if (card === KING_OF_HEARTS) return 100;
        if (heart && rank === ACE && kingOfHeartsStillOut) return 40; // the ace catches the king
        return (heart ? 5 : 0) + risk * 0.5 + rank * 0.2;
      case "general":
        if (card === KING_OF_HEARTS) return 100;
        if (rank === QUEEN) return 60;
        if (heart) return 20 + rank;
        if (rank > QUEEN && queenStillOut) return 18 + rank;
        return risk * 2.5 + rank * 0.5;
      default:
        return rank;
    }
  }

  // ---------------------------------------------------------------------------
  // Slams: one player taking everything turns the hand upside down
  // ---------------------------------------------------------------------------

  /** What a slam needs in each contract: which count of the stats must reach what. */
  const SLAMS = {
    tricks: { count: "tricks", all: 13 },
    general: { count: "tricks", all: 13 }, // all the tricks = all the hearts and queens too
    hearts: { count: "hearts", all: 13 },
    queens: { count: "queens", all: 4 },
  };

  /** From how many units a player who has taken everything so far is seen as going for the slam. */
  const SLAM_ALERT = { tricks: 7, general: 9, hearts: 8, queens: 3 };

  /**
   * The player who is on the way to a slam (has taken every unit so far, and enough of them),
   * or -1. Everyone watches for this: the runner keeps taking, the others try to stop them.
   */
  function slamRunner(contract, stats) {
    const slam = SLAMS[contract];
    if (!slam || !stats) return -1;
    const counts = stats[slam.count];
    const takers = [0, 1, 2, 3].filter((p) => counts[p] > 0);
    if (takers.length !== 1) return -1;
    return counts[takers[0]] >= SLAM_ALERT[contract] ? takers[0] : -1;
  }

  /** Does `card` stop a slam if a player other than the runner wins the trick? */
  function breaksSlam(contract, cards) {
    if (contract === "tricks" || contract === "general") return true; // any trick counts
    return cards.some((card) => Rules.isPenaltyCard(contract, card));
  }

  /** The runner keeps taking: play to win every trick, and never give a penalty card away. */
  function goForSlam(contract, hand, legal, trick, played) {
    if (trick.length === 0) {
      // Lead the strongest card: a sure winner if possible
      return maxBy(legal, (card) => rankOf(card) + (higherStillOut(card, hand, played) === 0 ? 20 : 0));
    }
    const ledSuit = suitOf(trick[0].card);
    if (suitOf(legal[0]) === ledSuit) return maxBy(legal, rankOf);
    // Cannot follow: keep the penalty cards (whoever wins this trick would get them)
    const safe = legal.filter((card) => !Rules.isPenaltyCard(contract, card));
    return minBy(safe.length > 0 ? safe : legal, rankOf);
  }

  /**
   * Somebody else is going for the slam: take a share of it (a little cost for me,
   * a big swing for the game) or make sure another player does. Returns null when
   * there is nothing special to do and the usual instinct applies.
   */
  function blockSlam(contract, runner, me, hand, legal, trick, played, style = NEUTRAL_STYLE) {
    if (trick.length === 0) {
      // Leading: a sure winner stops a slam of tricks right away
      if (contract !== "tricks" && contract !== "general") return null;
      const sure = legal.filter((card) => higherStillOut(card, hand, played) === 0);
      return sure.length > 0 ? minBy(sure, rankOf) : null;
    }
    const winning = Rules.winningPlay(trick);
    const runnerStillToPlay = !trick.some((play) => play.player === runner);
    const ledSuit = suitOf(trick[0].card);
    const cards = trick.map((play) => play.card);

    if (suitOf(legal[0]) !== ledSuit) {
      // Cannot follow. A penalty card thrown on another player's trick breaks the slam;
      // thrown where the runner wins, it feeds it.
      if (winning.player === runner || runnerStillToPlay) {
        const safe = legal.filter((card) => !Rules.isPenaltyCard(contract, card));
        return safe.length > 0 ? maxBy(safe, (card) => danger(contract, card, played, hand)) : null;
      }
      return null;
    }

    if (winning.player !== runner && !runnerStillToPlay) return null;
    // Overtake the runner if that breaks the slam: taking the last queen myself costs me
    // 20 points but saves the others from a -80 slam. Like a real player, as the last chance
    // (while another player still has to play this trick, they may do it instead), or earlier
    // when the runner is my rival for the win. The look-ahead may still find other cases.
    const stillToPlay = [0, 1, 2, 3].filter((p) => p !== me && !trick.some((play) => play.player === p));
    const lastChance = stillToPlay.every((p) => p === runner);
    const rival = style.rivals[runner] >= 0.45; // the runner may beat me for the win
    if (winning.player === runner && (lastChance || rival)) {
      const over = legal.filter((card) => rankOf(card) > rankOf(winning.card));
      const breaking = over.filter((card) => breaksSlam(contract, cards.concat([card])));
      if (breaking.length > 0) return minBy(breaking, rankOf);
    }
    // Otherwise never feed the runner: keep my penalty cards out of a trick they may win
    const safe = legal.filter((card) => !Rules.isPenaltyCard(contract, card));
    if (safe.length === 0 || safe.length === legal.length) return null;
    const under = safe.filter((card) => rankOf(card) < rankOf(winning.card));
    return under.length > 0 ? maxBy(under, rankOf) : minBy(safe, rankOf);
  }

  /** How many higher cards of the same suit the other players may still hold. */
  function higherStillOut(card, hand, played) {
    let count = 0;
    for (let r = rankOf(card) + 1; r <= ACE; r++) {
      const other = makeCard(suitOf(card), r);
      if (!played[other] && !hand.includes(other)) count += 1;
    }
    return count;
  }

  /**
   * Instinct for trick contracts: which card to play from the legal ones.
   * `context` ({ me, stats, style }) lets it watch for slams and play in its own style; without it,
   * it plays the plain rules of thumb.
   */
  function instinctTrickCard(contract, hand, legal, trick, played, context = null) {
    if (legal.length === 1) return legal[0];
    const style = (context && context.style) || NEUTRAL_STYLE;
    if (context) {
      // Slam defence: keep my only card able to catch the last queen, and do not hand a third
      // queen to a player who has two
      const discarding = trick.length > 0 && suitOf(legal[0]) !== suitOf(trick[0].card);
      const keep = legal.filter((card) => !wastesStopper(contract, context.stats, context.me, hand, played, trick, card) &&
        !(discarding && feedsNearSlam(contract, context.stats, trick, card)));
      if (keep.length > 0 && keep.length < legal.length) return instinctTrickCard(contract, hand, keep, trick, played, context);
      const runner = slamRunner(contract, context.stats);
      if (runner === context.me) return goForSlam(contract, hand, legal, trick, played);
      if (runner !== -1) {
        const block = blockSlam(contract, runner, context.me, hand, legal, trick, played, style);
        if (block !== null) return block;
      }
    }
    if (trick.length === 0) return chooseLead(contract, hand, legal, played, style);

    const ledSuit = suitOf(trick[0].card);
    if (suitOf(legal[0]) !== ledSuit) {
      // Cannot follow: a penalty card always goes (the rule of the house), otherwise throw away
      // the card that would cost the most later, or empty a short suit when that will let me
      // throw my other bad cards on the next tricks
      const penalties = legal.filter((card) => mustGo(contract, card));
      return maxBy(penalties.length > 0 ? penalties : legal, (card) => danger(contract, card, played, hand) +
        voidValue(contract, hand, card, played) * style.voids);
    }

    const winning = Rules.winningPlay(trick);
    const winningRank = rankOf(winning.card);
    const under = legal.filter((card) => rankOf(card) < winningRank);
    const isLast = trick.length === Rules.PLAYER_COUNT - 1;

    // A penalty card that can go under the winning card is a gift to whoever wins: give it
    // (the queen of spades under the king).
    const gifts = under.filter((card) => Rules.isPenaltyCard(contract, card));
    if (gifts.length > 0) return maxBy(gifts, (card) => danger(contract, card, played, hand));

    // A trick that costs nothing: take it with my highest card to get rid of it
    // (the ace of spades on a spade trick in the hearts contract, when no heart can fall).
    const free = legal.filter((card) => !isCostlyToWin(contract, card, trick, hand, played));
    if (free.length > 0 && (isLast || free.length === legal.length)) {
      const best = maxBy(free, rankOf);
      if (rankOf(best) >= style.unloadFrom && (isLast || rankOf(best) > winningRank)) return best;
    }

    if (under.length > 0) {
      // Slip under the winning card with the highest card possible (the 8 under the 10)
      return maxBy(under, rankOf);
    }

    // Every card wins for now
    const notPenalty = legal.filter((card) => !Rules.isPenaltyCard(contract, card));
    const pool = notPenalty.length > 0 ? notPenalty : legal;
    // Last to play: the trick is mine anyway, so get rid of my highest card.
    // Otherwise play low: someone after me may still go higher.
    return isLast ? maxBy(pool, rankOf) : minBy(pool, rankOf);
  }

  /** Leading a trick: low cards that others can beat, never a sure winner if avoidable. */
  function chooseLead(contract, hand, legal, played, style = NEUTRAL_STYLE) {
    return minBy(legal, (card) => {
      const suit = suitOf(card);
      const rank = rankOf(card);
      let higherOut = 0; // higher cards of this suit still held by the others
      for (let r = rank + 1; r <= ACE; r++) {
        const other = makeCard(suit, r);
        if (!played[other] && !hand.includes(other)) higherOut += 1;
      }
      let score = rank - Math.min(higherOut, 4) * 2;
      if (higherOut === 0) score += 50; // this card would surely win the trick
      if (card === KING_OF_HEARTS) score += 100;
      else if (Rules.isPenaltyCard(contract, card)) score += rank >= 10 ? 30 : 8;
      // Barbu: low hearts force the king out when someone else holds it; with the king, keep off hearts
      if (contract === "barbu" || contract === "general") {
        if (suit === HEARTS && !hand.includes(KING_OF_HEARTS) && rank < KING) score -= 3;
        if (suit === HEARTS && hand.includes(KING_OF_HEARTS) && card !== KING_OF_HEARTS) score += 10;
        if (card === makeCard(HEARTS, ACE) && !played[KING_OF_HEARTS] && !hand.includes(KING_OF_HEARTS)) score += 40;
      }
      // Queens: a king or an ace led while the queen of its suit is out would catch it
      if ((contract === "queens" || contract === "general") && rank > QUEEN &&
          !played[makeCard(suit, QUEEN)] && !hand.includes(makeCard(suit, QUEEN))) score += 25;
      // My own queen: do not lead its suit, let the others lead it and drop it under them
      if ((contract === "queens" || contract === "general") && hand.includes(makeCard(suit, QUEEN))) score += 6;
      // Leading from a short suit, I will soon be able to throw my bad cards on the others' tricks
      score -= voidValue(contract, hand, card, played) * style.voids * 0.6;
      return score;
    });
  }

  /**
   * Could winning this trick with `card` cost points? Yes when it holds a penalty card, or may
   * get one from the players still to play: a queen or the barbu slipped under my card, or a
   * penalty card thrown by someone who has run out of the suit.
   */
  function isCostlyToWin(contract, card, trick, hand, played) {
    if (contract === "tricks" || contract === "general") return true;
    const cards = trick.map((play) => play.card).concat([card]);
    if (cards.some((c) => Rules.isPenaltyCard(contract, c))) return true;
    const toPlay = Rules.PLAYER_COUNT - 1 - trick.length;
    if (toPlay === 0) return false;
    const suit = suitOf(trick[0].card);
    const out = (c) => !played[c] && !hand.includes(c) && !cards.includes(c);
    if (contract === "queens" && rankOf(card) > QUEEN && out(makeCard(suit, QUEEN))) return true;
    if (contract === "barbu" && card === makeCard(HEARTS, ACE) && out(KING_OF_HEARTS)) return true;
    // Discards: when few cards of the suit are left, someone after me may be out of it
    let left = 0;
    for (let r = 2; r <= ACE; r++) if (out(makeCard(suit, r))) left += 1;
    if (left >= toPlay * 3) return false;
    for (let c = 0; c < 52; c++) if (out(c) && Rules.isPenaltyCard(contract, c)) return true;
    return false;
  }

  /**
   * What emptying the suit of `card` is worth: being out of a suit lets me throw my bad cards
   * on the others' tricks. It is worth something only when the suit is nearly empty AND I still
   * hold bad cards elsewhere to throw; with nothing to throw, a void is worthless.
   */
  function voidValue(contract, hand, card, played) {
    const suit = suitOf(card);
    const length = hand.filter((other) => suitOf(other) === suit).length;
    if (length > 3) return 0;
    let toThrow = 0;
    for (const other of hand) {
      if (suitOf(other) !== suit) toThrow = Math.max(toThrow, danger(contract, other, played, hand));
    }
    // From 0 (nothing worth throwing) to about 12 (a queen or the barbu to throw, a suit of one card)
    return Math.min(toThrow, 60) / 60 * (4 - length) * 4;
  }

  /**
   * In the domino, the cards that placing `card` brings within reach: how many are mine,
   * how many the others', and whether the very next one is mine.
   */
  function dominoReach(hand, card, layout, played) {
    const suit = suitOf(card);
    const rank = rankOf(card);
    const row = layout[suit];
    let reachable;
    if (row === null) reachable = Cards.RANKS.filter((r) => r !== rank);
    else if (rank < row.low) reachable = Cards.RANKS.filter((r) => r < rank);
    else reachable = Cards.RANKS.filter((r) => r > rank);

    let mine = 0;
    let others = 0;
    for (const r of reachable) {
      const next = makeCard(suit, r);
      if (hand.includes(next)) mine += 1;
      else if (!played[next]) others += 1;
    }
    const nextIsMine = reachable.some((r) => Math.abs(r - rank) === 1 && hand.includes(makeCard(suit, r)));
    return { mine, others, nextIsMine };
  }

  /** Instinct for the domino: open the way to my own cards, not to the others'. */
  function instinctDominoCard(hand, legal, layout, startRank, played) {
    if (legal.length === 1) return legal[0];
    return maxBy(legal, (card) => {
      const { mine, others, nextIsMine } = dominoReach(hand, card, layout, played);
      // Cards next to this one count more (they are playable right away),
      // and an ace lets me play again at once
      return mine * 3 - others + (nextIsMine ? 2 : 0) + (rankOf(card) === ACE ? 4 : 0);
    });
  }

  // ===========================================================================
  // 2. Look-ahead: imagine the hidden hands and play them out
  // ===========================================================================

  /**
   * Gives the cards we cannot see to the other players at random, respecting
   * how many cards each one holds and what we know they do NOT hold.
   */
  function imagineHands(state, me, random) {
    const seen = new Array(52).fill(false);
    for (const card of state.hands[me]) seen[card] = true;
    for (const card of state.playedCards) seen[card] = true;
    const unknown = [];
    for (let card = 0; card < 52; card++) if (!seen[card]) unknown.push(card);

    const others = [0, 1, 2, 3].filter((p) => p !== me);
    for (let attempt = 0; attempt < 30; attempt++) {
      const hands = tryToDistribute(state, me, others, unknown, random, true);
      if (hands) return hands;
    }
    // Contradictory information (should not happen): ignore what we know about the others
    return tryToDistribute(state, me, others, unknown, random, false);
  }

  function tryToDistribute(state, me, others, unknown, random, respectKnowledge) {
    const room = [0, 0, 0, 0];
    for (const p of others) room[p] = state.hands[p].length;
    const hands = [[], [], [], []];
    hands[me] = state.hands[me].slice();

    const canHold = (p, card) => room[p] > 0 && (!respectKnowledge || !state.excluded[p][card]);
    // The most constrained cards first: they have the fewest possible owners
    const cards = Cards.shuffle(unknown.slice(), random);
    cards.sort((a, b) => others.filter((p) => !state.excluded[p][a]).length -
                         others.filter((p) => !state.excluded[p][b]).length);

    for (const card of cards) {
      const owners = others.filter((p) => canHold(p, card));
      if (owners.length === 0) return null;
      const owner = owners[Math.floor(random() * owners.length)];
      hands[owner].push(card);
      room[owner] -= 1;
    }
    return hands;
  }

  /** Plays a trick hand to the end with everybody using their instinct. Returns the points. */
  function playOutTricks(contract, hands, trick, current, stats, tricksPlayed, played, styles = null) {
    while (true) {
      const hand = hands[current];
      const legal = Rules.legalTrickCards(hand, trick, contract, tricksPlayed);
      const style = styles ? styles[current] : NEUTRAL_STYLE;
      const card = instinctTrickCard(contract, hand, legal, trick, played, { me: current, stats, style });
      hand.splice(hand.indexOf(card), 1);
      played[card] = 1;
      trick.push({ player: current, card });

      if (trick.length < Rules.PLAYER_COUNT) {
        current = Rules.nextPlayer(current);
        continue;
      }
      const winner = Rules.winningPlay(trick).player;
      Rules.addTrickToStats(stats, winner, trick.map((play) => play.card));
      tricksPlayed += 1;
      trick = [];
      current = winner;
      if (tricksPlayed === 13 || Rules.isTrickHandDecided(contract, stats)) {
        return Rules.scoreTrickContract(contract, stats);
      }
    }
  }

  /** Plays a domino hand to the end with everybody using their instinct. Returns the points. */
  function playOutDomino(hands, layout, startRank, current, finishOrder, played) {
    const isOut = (p) => finishOrder.includes(p);
    while (finishOrder.length < Rules.PLAYER_COUNT - 1) {
      const hand = hands[current];
      const legal = Rules.legalDominoCards(hand, layout, startRank);
      if (legal.length > 0) {
        const card = instinctDominoCard(hand, legal, layout, startRank, played);
        hand.splice(hand.indexOf(card), 1);
        played[card] = 1;
        layout = Rules.placeDominoCard(layout, card);
        if (hand.length === 0) finishOrder.push(current);
        // An ace lets the same player play again
        else if (rankOf(card) === ACE) continue;
      }
      do current = Rules.nextPlayer(current); while (isOut(current));
    }
    const last = [0, 1, 2, 3].find((p) => !isOut(p));
    return Rules.scoreDomino(finishOrder.concat([last]));
  }

  /**
   * How good a result is for `me` (lower is better): my points minus a weighted
   * average of the others' points. Opponents who lead the game weigh more.
   */
  function opponentWeights(totals, me) {
    const others = [0, 1, 2, 3].filter((p) => p !== me);
    const best = Math.min(...others.map((p) => totals[p]));
    const raw = [0, 0, 0, 0];
    for (const p of others) raw[p] = Math.exp(-(totals[p] - best) / 200);
    const sum = raw.reduce((a, b) => a + b, 0);
    return raw.map((w) => w / sum);
  }

  function utility(points, me, weights) {
    let value = points[me];
    for (let p = 0; p < 4; p++) if (p !== me) value -= weights[p] * points[p];
    return value;
  }

  /** Plays out one imagined continuation after `me` plays `card`. */
  function rollout(state, me, card, hands) {
    const played = new Array(52).fill(0);
    for (const c of state.playedCards) played[c] = 1;
    hands = hands.map((hand) => hand.slice());
    hands[me].splice(hands[me].indexOf(card), 1);
    played[card] = 1;

    if (state.contract === "domino") {
      const layout = Rules.placeDominoCard(state.layout, card);
      const finishOrder = state.finishOrder.slice();
      if (hands[me].length === 0) finishOrder.push(me);
      if (finishOrder.length >= Rules.PLAYER_COUNT - 1) {
        const last = [0, 1, 2, 3].find((p) => !finishOrder.includes(p));
        return Rules.scoreDomino(finishOrder.concat([last]));
      }
      let next = rankOf(card) === ACE && !finishOrder.includes(me) ? me : Rules.nextPlayer(me);
      while (finishOrder.includes(next)) next = Rules.nextPlayer(next);
      return playOutDomino(hands, layout, state.dominoStart, next, finishOrder, played);
    }

    const trick = state.trick.concat([{ player: me, card }]);
    const stats = JSON.parse(JSON.stringify(state.stats));
    let tricksPlayed = state.tricksPlayed;
    const current = Rules.nextPlayer(me);
    if (trick.length === Rules.PLAYER_COUNT) {
      const winner = Rules.winningPlay(trick).player;
      Rules.addTrickToStats(stats, winner, trick.map((play) => play.card));
      tricksPlayed += 1;
      if (tricksPlayed === 13 || Rules.isTrickHandDecided(state.contract, stats)) {
        return Rules.scoreTrickContract(state.contract, stats);
      }
      return playOutTricks(state.contract, hands, [], winner, stats, tricksPlayed, played, stylesOf(state));
    }
    return playOutTricks(state.contract, hands, trick, current, stats, tricksPlayed, played, stylesOf(state));
  }

  /**
   * Chooses the card to play for the player whose turn it is.
   * Options: { random, rollouts } (a seeded random makes the AI reproducible in tests).
   */
  function chooseCard(state, options = {}) {
    const me = state.current;
    const legal = mustThrowPenalty(state, me, Game.legalCards(state));
    if (legal.length === 1) return legal[0];
    const random = options.random || Cards.createRng(Cards.randomSeed());
    const samples = Math.max(12, Math.round((options.rollouts || DEFAULT_ROLLOUTS) / legal.length));
    const weights = opponentWeights(state.totals, me);
    const confidence = options.confidence ?? CONFIDENCE;
    const margin = options.margin ?? ODD_MOVE_MARGIN;

    // Each card is compared with the instinct's choice on the same imagined deals.
    // A card only replaces the instinct when it is better by more than the noise of
    // the simulation: with hidden cards, many results are luck, not skill.
    const instinct = instinctFor(state, me, legal);
    const sums = new Map(legal.map((card) => [card, 0]));
    const squares = new Map(legal.map((card) => [card, 0]));
    for (let i = 0; i < samples; i++) {
      const hands = imagineHands(state, me, random);
      const reference = utility(rollout(state, me, instinct, hands), me, weights);
      for (const card of legal) {
        if (card === instinct) continue;
        const difference = utility(rollout(state, me, card, hands), me, weights) - reference;
        sums.set(card, sums.get(card) + difference);
        squares.set(card, squares.get(card) + difference * difference);
      }
    }
    const scores = new Map(legal.map((card) => {
      if (card === instinct) return [card, 0];
      const mean = sums.get(card) / samples;
      const variance = Math.max(0, squares.get(card) / samples - mean * mean);
      const penalty = isOddMove(state, me, card, legal) ? margin : 0;
      // Pessimistic estimate, so that a lucky simulation does not overrule the instinct
      return [card, mean + confidence * Math.sqrt(variance / samples) + penalty + INSTINCT_PREFERENCE];
    }));
    const variety = styleFor(state, me).variety;
    return pickNearBest(legal, (card) => scores.get(card), (options.tolerance ?? TOLERANCE) * variety, random);
  }

  /**
   * Picks the best option, or sometimes one that is almost as good. A player who always makes
   * the same obvious choice is easy to read; mixing near-equal choices hides the plan
   * (for example, going after all the queens) without giving away points.
   */
  function pickNearBest(options, score, tolerance, random) {
    const best = Math.min(...options.map(score));
    const close = options.filter((option) => score(option) <= best + tolerance);
    if (close.length === 1) return close[0];
    // The closer to the best, the more likely
    const weights = close.map((option) => Math.exp(-(score(option) - best) / Math.max(tolerance / 2, 0.01)));
    let roll = random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < close.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return close[i];
    }
    return close[close.length - 1];
  }

  // ===========================================================================
  // Common sense: moves a player who knows the Barbu would call nonsense
  // ===========================================================================

  /** Contracts where every trick taken costs points. */
  const EVERY_TRICK_COSTS = ["tricks", "general"];

  /** Is `card` still in another player's hand (not played, not mine)? */
  function isOut(card, hand, played) {
    return !played[card] && !hand.includes(card);
  }

  /** A card a good player wants to get rid of as soon as they can throw it away. */
  function isBurden(contract, card, hand, played) {
    const rank = rankOf(card);
    const heart = suitOf(card) === HEARTS;
    const catchesBarbu = heart && rank === ACE && isOut(KING_OF_HEARTS, hand, played);
    switch (contract) {
      case "tricks": return rank >= QUEEN;
      case "hearts": return heart && rank >= 10;
      case "queens": return rank === QUEEN;
      case "barbu": return card === KING_OF_HEARTS || catchesBarbu;
      case "general": return card === KING_OF_HEARTS || rank === QUEEN || (heart && rank >= 10);
      default: return false;
    }
  }

  /** Leading this card is asking to take a trick that costs points. */
  function isCostlyLead(contract, card, hand, played) {
    const rank = rankOf(card);
    const heart = suitOf(card) === HEARTS;
    const likelyWinner = higherStillOut(card, hand, played) <= 1;
    const queenOut = isOut(makeCard(suitOf(card), QUEEN), hand, played);
    switch (contract) {
      case "tricks": return rank >= QUEEN && likelyWinner;
      case "hearts": return heart && rank >= 10 && likelyWinner;
      case "queens": return rank === QUEEN || (rank > QUEEN && queenOut);
      case "barbu": return card === KING_OF_HEARTS || (heart && rank === ACE && isOut(KING_OF_HEARTS, hand, played));
      case "general":
        return (rank >= QUEEN && likelyWinner) || card === KING_OF_HEARTS || rank === QUEEN ||
          (rank > QUEEN && queenOut) || (heart && rank >= 10 && likelyWinner);
      default: return false;
    }
  }

  /** Would winning the current trick with `card` cost points (now, or by what may still fall)? */
  function isCostlyWin(contract, card, trick, hand, played) {
    if (EVERY_TRICK_COSTS.includes(contract)) return true;
    const cards = trick.map((play) => play.card).concat([card]);
    if (cards.some((c) => Rules.isPenaltyCard(contract, c))) return true;
    if (trick.length === Rules.PLAYER_COUNT - 1) return false; // last to play: nothing more can fall
    // Players after me must follow suit: they may slip the queen or the king of hearts under my card
    if (contract === "queens") return rankOf(card) > QUEEN && isOut(makeCard(suitOf(card), QUEEN), hand, played);
    if (contract === "barbu") return card === makeCard(HEARTS, ACE) && isOut(KING_OF_HEARTS, hand, played);
    return false;
  }

  /**
   * Moves that look like nonsense to a player who knows the game:
   *  - leading a card that will take a costly trick (a king in "tricks", the queen in "queens",
   *    the ace of hearts while the barbu is out...) while a harmless lead is available;
   *  - going over the winning card, when the trick costs points, while you could slip under it,
   *    or with a king or an ace when a small card would leave the trick to the players after you;
   *  - keeping a burden (a queen, the barbu, a high heart...) when you cannot follow suit and
   *    could throw it away;
   *  - in the domino, opening a suit only for the others while you could open your own cards.
   *  - winning a trick with my own penalty card (the barbu over a small heart) when I need not;
   *  - while a player goes for a slam, throwing them a penalty card. Taking on purpose to stop
   *    the slam is never called nonsense.
   */
  function isOddMove(state, me, card, legal) {
    const hand = state.hands[me];
    const played = new Array(52).fill(0);
    for (const c of state.playedCards) played[c] = 1;

    if (state.contract === "domino") {
      const opens = (c) => dominoReach(hand, c, state.layout, played);
      const mine = opens(card);
      return mine.mine === 0 && mine.others > 0 && legal.some((other) => opens(other).mine > 0);
    }
    const trick = state.trick;
    if (wastesStopper(state.contract, state.stats, me, hand, played, trick, card)) return legal.length > 1;
    if (feedsNearSlam(state.contract, state.stats, trick, card) && suitOf(card) !== suitOf(trick[0].card) &&
        legal.some((other) => rankOf(other) !== QUEEN)) return true;
    const runner = slamRunner(state.contract, state.stats);
    if (runner !== -1) {
      // Fighting a slam, sacrifices are fine; feeding the runner a penalty card is not
      if (runner === me || trick.length === 0 || !Rules.isPenaltyCard(state.contract, card)) return false;
      const runnerWins = Rules.winningPlay(trick).player === runner || !trick.some((play) => play.player === runner);
      return runnerWins && legal.some((other) => !Rules.isPenaltyCard(state.contract, other));
    }

    if (trick.length === 0) {
      const costly = (c) => isCostlyLead(state.contract, c, hand, played);
      return costly(card) && legal.some((other) => !costly(other));
    }
    const ledSuit = suitOf(trick[0].card);
    if (suitOf(card) !== ledSuit) {
      const burden = (c) => isBurden(state.contract, c, hand, played);
      return !burden(card) && legal.some(burden);
    }
    const winningRank = rankOf(Rules.winningPlay(trick).card);
    if (rankOf(card) <= winningRank || !isCostlyWin(state.contract, card, trick, hand, played)) return false;
    // Taking my own penalty card (the barbu over a small heart) while I could keep it
    if (Rules.isPenaltyCard(state.contract, card) && legal.some((other) => !Rules.isPenaltyCard(state.contract, other))) {
      return true;
    }
    if (legal.some((other) => rankOf(other) < winningRank)) return true; // could slip under
    // Not last to play: a high card takes the trick for sure, a small one may be beaten after me
    const isLast = trick.length === Rules.PLAYER_COUNT - 1;
    return !isLast && rankOf(card) >= QUEEN && legal.some((other) => rankOf(other) < QUEEN);
  }

  /**
   * Queens contract, a player has three queens: my cards that can still capture the last one
   * (the ace or king of its suit). Spending the only one on another trick gives them the slam.
   */
  function slamStoppers(contract, stats, me, hand, played) {
    if (contract !== "queens") return [];
    const runner = slamRunner(contract, stats);
    if (runner === -1 || runner === me) return [];
    const missing = Cards.SUITS.map((suit) => makeCard(suit, QUEEN)).filter((q) => !played[q] && !hand.includes(q));
    if (missing.length !== 1) return [];
    return hand.filter((card) => suitOf(card) === suitOf(missing[0]) && rankOf(card) > QUEEN);
  }

  /** Playing `card` would waste my only card able to catch the last queen of a slam. */
  function wastesStopper(contract, stats, me, hand, played, trick, card) {
    const stoppers = slamStoppers(contract, stats, me, hand, played);
    if (stoppers.length !== 1 || card !== stoppers[0]) return false;
    return !trick.some((play) => rankOf(play.card) === QUEEN && suitOf(play.card) === suitOf(card));
  }

  /**
   * Queens contract: the player winning the trick already has two queens. Throwing them a
   * third one builds their slam, so a queen is kept back when another card can go.
   */
  function feedsNearSlam(contract, stats, trick, card) {
    if (contract !== "queens" || trick.length === 0 || rankOf(card) !== QUEEN) return false;
    return stats.queens[Rules.winningPlay(trick).player] >= 2;
  }

  /**
   * The rule of the house: a player who cannot follow suit and holds a penalty card (a heart
   * in "hearts", a queen, the barbu...) throws one, whatever the look-ahead thinks (see `mustGo`).
   * The only exception is a slam in progress: the penalty card must not go to the player going
   * for it.
   */
  function mustThrowPenalty(state, me, legal) {
    const trick = state.trick;
    if (state.contract === "domino" || !trick || trick.length === 0) return legal;
    if (suitOf(legal[0]) === suitOf(trick[0].card)) return legal; // following suit
    const runner = slamRunner(state.contract, state.stats);
    if (runner !== -1 && runner !== me) {
      const runnerMayWin = Rules.winningPlay(trick).player === runner || !trick.some((play) => play.player === runner);
      if (runnerMayWin) return legal;
    }
    // Except to a player who already has two queens: then a queen is kept back if possible
    const notFeeding = legal.filter((card) => !feedsNearSlam(state.contract, state.stats, trick, card));
    if (notFeeding.length > 0 && notFeeding.length < legal.length) return notFeeding;
    const penalties = legal.filter((card) => mustGo(state.contract, card));
    return penalties.length > 0 ? penalties : legal;
  }

  /**
   * The penalty cards that must go when you cannot follow suit. In the general only the barbu
   * and the queens must: a heart (5 points) may wait, as dumping a lone ace that would take a
   * full trick later can be wiser.
   */
  function mustGo(contract, card) {
    if (!Rules.isPenaltyCard(contract, card)) return false;
    return contract !== "general" || suitOf(card) !== HEARTS || card === KING_OF_HEARTS;
  }

  function instinctFor(state, me, legal) {
    const played = new Array(52).fill(0);
    for (const c of state.playedCards) played[c] = 1;
    if (state.contract === "domino") {
      return instinctDominoCard(state.hands[me], legal, state.layout, state.dominoStart, played);
    }
    const style = styleFor(state, me);
    return instinctTrickCard(state.contract, state.hands[me], legal, state.trick, played, { me, stats: state.stats, style });
  }

  // ===========================================================================
  // Choosing the contract
  // ===========================================================================

  /** How many imagined deals of the other cards are played out to judge each contract. */
  const CONTRACT_SAMPLES = 160;

  /**
   * Estimates each available contract with this hand by playing it out against
   * many random deals of the other cards, and picks the one that suits the hand best.
   * Every contract (and every domino starting rank) is tried on the same deals, so they are
   * compared on equal terms rather than on the luck of different deals.
   * Returns { contract, dominoStart, estimates } (estimates: average result per contract).
   */
  function chooseContract(state, options = {}) {
    const me = state.announcer;
    const random = options.random || Cards.createRng(Cards.randomSeed());
    const samples = options.samples || CONTRACT_SAMPLES;
    const weights = opponentWeights(state.totals, me);
    const myHand = state.hands[me];
    const leader = Rules.nextPlayer(me);
    const styles = stylesOf(state);
    const estimates = {};
    let dominoStart = null;

    const randomDeal = () => {
      const rest = Cards.fullDeck().filter((card) => !myHand.includes(card));
      Cards.shuffle(rest, random);
      const hands = [[], [], [], []];
      hands[me] = myHand.slice();
      let index = 0;
      for (let p = 0; p < 4; p++) if (p !== me) hands[p] = rest.slice(index * 13, (index += 1) * 13);
      return hands;
    };
    const deals = Array.from({ length: samples }, randomDeal);
    const average = (run) => {
      let sum = 0;
      for (const hands of deals) sum += utility(run(hands.map((hand) => hand.slice())), me, weights);
      return sum / deals.length;
    };

    for (const contract of Game.availableContracts(state, me)) {
      if (contract === "domino") {
        // Find the starting rank that suits this hand best
        const byRank = new Map(Cards.RANKS.map((rank) => [rank, average((hands) =>
          playOutDomino(hands, Rules.emptyLayout(), rank, leader, [], new Array(52).fill(0)))]));
        dominoStart = minBy(Cards.RANKS, (rank) => byRank.get(rank));
        estimates.domino = byRank.get(dominoStart);
      } else {
        estimates[contract] = average((hands) =>
          playOutTricks(contract, hands, [], leader, Rules.emptyStats(), 0, new Array(52).fill(0), styles));
      }
    }

    // Compare with what an average hand gets from the same contract: a contract is worth
    // announcing now when this hand does better with it than a typical future hand would.
    const contract = pickNearBest(Object.keys(estimates), (name) => estimates[name] - TYPICAL_RESULT[name],
      options.tolerance ?? CONTRACT_TOLERANCE, random);
    return { contract, dominoStart: contract === "domino" ? dominoStart : null, estimates, dominoBestStart: dominoStart };
  }

  // ===========================================================================
  // Helpers
  // ===========================================================================

  function maxBy(items, score) {
    let best = items[0];
    let bestScore = score(best);
    for (const item of items) {
      const value = score(item);
      if (value > bestScore) [best, bestScore] = [item, value];
    }
    return best;
  }

  function minBy(items, score) {
    return maxBy(items, (item) => -score(item));
  }

  return {
    DEFAULT_ROLLOUTS,
    chooseCard, chooseContract,
    instinctTrickCard, instinctDominoCard, danger, styleFor, voidValue, imagineHands, rollout, slamRunner, isOddMove,
  };
});
