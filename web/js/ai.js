/*
 * The computer players.
 *
 * How they think, in two layers:
 *
 * 1. A quick "instinct" (heuristic) that plays like a decent club player:
 *    slip under the winning card with your highest possible card (play the 8 under the 10,
 *    keep the 2 for later), dump the most dangerous card when you cannot follow, lead low cards,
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

  /** Moves within this many points of the best one may be chosen too, to stay unpredictable. */
  const TOLERANCE = 1.5;

  /** Same idea for the contract: close choices are mixed so the announces do not give the hand away. */
  const CONTRACT_TOLERANCE = 4;

  /**
   * Average result of each contract for the announcer with a random hand (measured with
   * scripts/ai_benchmark.js). The announcer gets a big edge in the domino by choosing the
   * starting rank, so a good domino hand must be really good to be worth spending.
   */
  const TYPICAL_RESULT = { tricks: -2, hearts: 0, queens: 0, barbu: 0, general: -2, domino: -41 };

  // ===========================================================================
  // 1. Instinct: quick rules of thumb
  // ===========================================================================

  /**
   * How much a player wants to get rid of a card when they cannot follow suit.
   * `played` is a 52-entry array: 1 when the card has already been played this hand.
   */
  function danger(contract, card, played) {
    const rank = rankOf(card);
    const suit = suitOf(card);
    const heart = suit === HEARTS;
    const queenStillOut = !played[makeCard(suit, QUEEN)];
    const kingOfHeartsStillOut = !played[KING_OF_HEARTS];

    switch (contract) {
      case "tricks":
        return rank * 2;
      case "hearts":
        return heart ? 20 + rank : rank;
      case "queens":
        if (rank === QUEEN) return 60;
        if (rank > QUEEN && queenStillOut) return 25 + rank; // a king or ace can catch the queen
        return rank;
      case "barbu":
        if (card === KING_OF_HEARTS) return 100;
        if (heart && rank === ACE && kingOfHeartsStillOut) return 40; // the ace catches the king
        return heart ? rank + 5 : rank;
      case "general":
        if (card === KING_OF_HEARTS) return 100;
        if (rank === QUEEN) return 60;
        if (heart) return 20 + rank;
        if (rank > QUEEN && queenStillOut) return 18 + rank;
        return rank * 1.5;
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
  const SLAM_ALERT = { tricks: 7, general: 9, hearts: 8, queens: 2 };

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
  function blockSlam(contract, runner, hand, legal, trick, played) {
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
        return safe.length > 0 ? maxBy(safe, (card) => danger(contract, card, played)) : null;
      }
      return null;
    }

    if (winning.player !== runner) return null;
    // The runner is winning this trick: overtake if that breaks the slam
    const over = legal.filter((card) => rankOf(card) > rankOf(winning.card));
    const breaking = over.filter((card) => breaksSlam(contract, cards.concat([card])));
    return breaking.length > 0 ? minBy(breaking, rankOf) : null;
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
   * `context` ({ me, stats }) lets it watch for slams; without it, it plays the plain rules of thumb.
   */
  function instinctTrickCard(contract, hand, legal, trick, played, context = null) {
    if (legal.length === 1) return legal[0];
    if (context) {
      const runner = slamRunner(contract, context.stats);
      if (runner === context.me) return goForSlam(contract, hand, legal, trick, played);
      if (runner !== -1) {
        const block = blockSlam(contract, runner, hand, legal, trick, played);
        if (block !== null) return block;
      }
    }
    if (trick.length === 0) return chooseLead(contract, hand, legal, played);

    const ledSuit = suitOf(trick[0].card);
    if (suitOf(legal[0]) !== ledSuit) {
      // Cannot follow: throw away the card that would cost the most later
      return maxBy(legal, (card) => danger(contract, card, played) + shortSuitBonus(hand, card));
    }

    const winning = Rules.winningPlay(trick);
    const winningRank = rankOf(winning.card);
    const under = legal.filter((card) => rankOf(card) < winningRank);
    if (under.length > 0) {
      // Slip under the winning card with the highest card possible (the 8 under the 10)
      return maxBy(under, rankOf);
    }

    // Every card wins for now
    const isLast = trick.length === Rules.PLAYER_COUNT - 1;
    const notPenalty = legal.filter((card) => !Rules.isPenaltyCard(contract, card));
    const pool = notPenalty.length > 0 ? notPenalty : legal;
    // Last to play: the trick is mine anyway, so get rid of my highest card.
    // Otherwise play low: someone after me may still go higher.
    return isLast ? maxBy(pool, rankOf) : minBy(pool, rankOf);
  }

  /** Leading a trick: low cards that others can beat, never a sure winner if avoidable. */
  function chooseLead(contract, hand, legal, played) {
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
      // Barbu: low hearts force the king out when someone else holds it
      if (contract === "barbu" && suit === HEARTS && !hand.includes(KING_OF_HEARTS) && rank < KING) score -= 3;
      return score;
    });
  }

  /** Small preference for emptying short suits (being out of a suit lets you discard later). */
  function shortSuitBonus(hand, card) {
    const length = hand.filter((other) => suitOf(other) === suitOf(card)).length;
    return (13 - length) * 0.3;
  }

  /** Instinct for the domino: open the way to my own cards, not to the others'. */
  function instinctDominoCard(hand, legal, layout, startRank, played) {
    if (legal.length === 1) return legal[0];
    return maxBy(legal, (card) => {
      const suit = suitOf(card);
      const rank = rankOf(card);
      const row = layout[suit];
      // Ranks that this card makes reachable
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
      // Cards next to this one count more (they are playable right away)
      const neighbourMine = reachable.some((r) => Math.abs(r - rank) === 1 && hand.includes(makeCard(suit, r)));
      return mine * 3 - others + (neighbourMine ? 2 : 0);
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
  function playOutTricks(contract, hands, trick, current, stats, tricksPlayed, played) {
    while (true) {
      const hand = hands[current];
      const legal = Rules.legalTrickCards(hand, trick, contract, tricksPlayed);
      const card = instinctTrickCard(contract, hand, legal, trick, played, { me: current, stats });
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
      return playOutTricks(state.contract, hands, [], winner, stats, tricksPlayed, played);
    }
    return playOutTricks(state.contract, hands, trick, current, stats, tricksPlayed, played);
  }

  /**
   * Chooses the card to play for the player whose turn it is.
   * Options: { random, rollouts } (a seeded random makes the AI reproducible in tests).
   */
  function chooseCard(state, options = {}) {
    const me = state.current;
    const legal = Game.legalCards(state);
    if (legal.length === 1) return legal[0];
    const random = options.random || Cards.createRng(Cards.randomSeed());
    const samples = Math.max(12, Math.round((options.rollouts || DEFAULT_ROLLOUTS) / legal.length));
    const weights = opponentWeights(state.totals, me);
    const confidence = options.confidence ?? CONFIDENCE;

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
      return [card, mean + confidence * Math.sqrt(variance / samples)]; // pessimistic estimate
    }));
    return pickNearBest(legal, (card) => scores.get(card), options.tolerance ?? TOLERANCE, random);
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

  function instinctFor(state, me, legal) {
    const played = new Array(52).fill(0);
    for (const c of state.playedCards) played[c] = 1;
    if (state.contract === "domino") {
      return instinctDominoCard(state.hands[me], legal, state.layout, state.dominoStart, played);
    }
    return instinctTrickCard(state.contract, state.hands[me], legal, state.trick, played, { me, stats: state.stats });
  }

  // ===========================================================================
  // Choosing the contract
  // ===========================================================================

  /**
   * Estimates each available contract with this hand by playing it out against
   * many random deals of the other cards, and picks the one that suits the hand best.
   * Returns { contract, dominoStart, estimates } (estimates: average result per contract).
   */
  function chooseContract(state, options = {}) {
    const me = state.announcer;
    const random = options.random || Cards.createRng(Cards.randomSeed());
    const samples = options.samples || 40;
    const weights = opponentWeights(state.totals, me);
    const myHand = state.hands[me];
    const leader = Rules.nextPlayer(me);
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
    const average = (count, run) => {
      let sum = 0;
      for (let i = 0; i < count; i++) sum += utility(run(randomDeal()), me, weights);
      return sum / count;
    };

    for (const contract of Game.availableContracts(state, me)) {
      if (contract === "domino") {
        // Find the starting rank that suits this hand: every rank is tried on the same deals
        const dominoRun = (rank) => (hands) =>
          playOutDomino(hands, Rules.emptyLayout(), rank, leader, [], new Array(52).fill(0));
        const trialDeals = Array.from({ length: Math.max(8, Math.round(samples / 2)) }, randomDeal);
        dominoStart = minBy(Cards.RANKS, (rank) => trialDeals.reduce((sum, hands) =>
          sum + utility(dominoRun(rank)(hands.map((hand) => hand.slice())), me, weights), 0));
        const bestRank = dominoStart;
        estimates.domino = average(samples, dominoRun(bestRank));
      } else {
        estimates[contract] = average(samples, (hands) =>
          playOutTricks(contract, hands, [], leader, Rules.emptyStats(), 0, new Array(52).fill(0)));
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
    instinctTrickCard, instinctDominoCard, danger, imagineHands, rollout, slamRunner,
  };
});
