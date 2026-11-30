/*
 * The rules of the Barbu, as played at home:
 *
 *   - 4 players, 52 cards, 13 cards each, play goes clockwise.
 *   - 24 hands: each player announces each of the 6 contracts exactly once.
 *   - The player on the announcer's left leads; the announcer plays last.
 *   - In "barbu", "general" and "hearts", the first trick may not be led with a heart
 *     (unless the player holds nothing but hearts).
 *   - You must follow the suit that was led if you can. There are no trumps:
 *     the highest card of the led suit wins the trick, and the winner leads next.
 *   - Points are bad: the player with the FEWEST points at the end wins.
 *
 * Contracts (points per card or trick, and the reward for taking everything):
 *   tricks   10 per trick              all 13 tricks  -> -130
 *   hearts    5 per heart              all 13 hearts  -> -65
 *   queens   20 per queen              all 4 queens   -> -80
 *   barbu    50 for the king of hearts
 *   general  all four above added together (grand slam: -130 - 65 - 80 + 50 = -225)
 *   domino   no tricks: build the suits up and down from a starting rank chosen by the
 *            announcer; placing an ace lets you play again; a player who cannot place a card
 *            passes; finishing 1st/2nd/3rd/4th scores -100 / -50 / 0 / +50.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./cards.js"));
  else root.BarbuRules = factory(root.BarbuCards);
})(this, function (Cards) {
  "use strict";

  const { suitOf, rankOf, HEARTS, QUEEN, KING_OF_HEARTS } = Cards;

  const CONTRACTS = ["tricks", "hearts", "queens", "barbu", "general", "domino"];
  const HANDS_PER_GAME = 24;
  const PLAYER_COUNT = 4;

  const POINTS = {
    perTrick: 10,
    allTricks: -130,
    perHeart: 5,
    allHearts: -65,
    perQueen: 20,
    allQueens: -80,
    barbu: 50,
    domino: [-100, -50, 0, 50], // by finishing place
  };

  /** Contracts that are played with tricks (all of them except the domino). */
  function isTrickContract(contract) {
    return contract !== "domino";
  }

  function nextPlayer(player) {
    return (player + 1) % PLAYER_COUNT;
  }

  // ---------------------------------------------------------------------------
  // Tricks
  // ---------------------------------------------------------------------------

  /** Contracts where a trick may not be led with a heart. */
  /** Contracts where the first trick may not be led with a heart. */
  const NO_HEART_LEAD = ["barbu", "general", "hearts"];

  /**
   * Cards that may be played into the current trick.
   * `trick` is a list of { player, card } in playing order. With `contract` and `tricksPlayed`:
   * in "barbu", "general" and "hearts", the first trick may not be led with a heart
   * (unless the hand holds only hearts).
   */
  function legalTrickCards(hand, trick, contract = null, tricksPlayed = 1) {
    if (trick.length === 0) {
      if (tricksPlayed !== 0 || !NO_HEART_LEAD.includes(contract)) return hand.slice();
      const others = hand.filter((card) => suitOf(card) !== HEARTS);
      return others.length > 0 ? others : hand.slice();
    }
    const ledSuit = suitOf(trick[0].card);
    const following = hand.filter((card) => suitOf(card) === ledSuit);
    return following.length > 0 ? following : hand.slice();
  }

  /** The play that currently wins the trick: highest card of the led suit. */
  function winningPlay(trick) {
    const ledSuit = suitOf(trick[0].card);
    let best = trick[0];
    for (const play of trick) {
      if (suitOf(play.card) === ledSuit && rankOf(play.card) > rankOf(best.card)) best = play;
    }
    return best;
  }

  /** Penalty cards of a contract (the cards that cost points when you take them). */
  function isPenaltyCard(contract, card) {
    const heart = suitOf(card) === HEARTS;
    const queen = rankOf(card) === QUEEN;
    const barbu = card === KING_OF_HEARTS;
    switch (contract) {
      case "hearts": return heart;
      case "queens": return queen;
      case "barbu": return barbu;
      case "general": return heart || queen; // the barbu is a heart, so it is included
      default: return false;
    }
  }

  // ---------------------------------------------------------------------------
  // Scores
  // ---------------------------------------------------------------------------

  /** Empty counters for one hand: what each player has taken so far. */
  function emptyStats() {
    return { tricks: [0, 0, 0, 0], hearts: [0, 0, 0, 0], queens: [0, 0, 0, 0], barbu: -1 };
  }

  /** Adds the cards of a trick won by `winner` to the counters. */
  function addTrickToStats(stats, winner, cards) {
    stats.tricks[winner] += 1;
    for (const card of cards) {
      if (suitOf(card) === HEARTS) stats.hearts[winner] += 1;
      if (rankOf(card) === QUEEN) stats.queens[winner] += 1;
      if (card === KING_OF_HEARTS) stats.barbu = winner;
    }
  }

  /** Points of each part of a trick contract, for one player. */
  function scoreParts(stats, player) {
    const tricks = stats.tricks[player];
    const hearts = stats.hearts[player];
    const queens = stats.queens[player];
    return {
      tricks: tricks === 13 ? POINTS.allTricks : tricks * POINTS.perTrick,
      hearts: hearts === 13 ? POINTS.allHearts : hearts * POINTS.perHeart,
      queens: queens === 4 ? POINTS.allQueens : queens * POINTS.perQueen,
      barbu: stats.barbu === player ? POINTS.barbu : 0,
    };
  }

  /** Points scored by each player in a trick contract (array of 4 numbers). */
  function scoreTrickContract(contract, stats) {
    return [0, 1, 2, 3].map((player) => {
      const parts = scoreParts(stats, player);
      if (contract === "general") return parts.tricks + parts.hearts + parts.queens + parts.barbu;
      return parts[contract];
    });
  }

  /** Points scored in the domino, from the finishing order (list of players). */
  function scoreDomino(finishOrder) {
    const points = [0, 0, 0, 0];
    finishOrder.forEach((player, place) => { points[player] = POINTS.domino[place]; });
    return points;
  }

  /**
   * True when nothing more can change the scores, so the hand can stop early:
   * all hearts are taken in "hearts", all queens in "queens", the king in "barbu".
   */
  function isTrickHandDecided(contract, stats) {
    const total = (counts) => counts.reduce((sum, value) => sum + value, 0);
    switch (contract) {
      case "hearts": return total(stats.hearts) === 13;
      case "queens": return total(stats.queens) === 4;
      case "barbu": return stats.barbu !== -1;
      default: return false;
    }
  }

  // ---------------------------------------------------------------------------
  // Domino
  // ---------------------------------------------------------------------------

  /**
   * The domino layout: for each suit, the lowest and highest rank already played,
   * or null while nobody has opened that suit.
   */
  function emptyLayout() {
    return [null, null, null, null];
  }

  function isDominoPlayable(card, layout, startRank) {
    const row = layout[suitOf(card)];
    const rank = rankOf(card);
    if (row === null) return rank === startRank;
    return rank === row.low - 1 || rank === row.high + 1;
  }

  function legalDominoCards(hand, layout, startRank) {
    return hand.filter((card) => isDominoPlayable(card, layout, startRank));
  }

  /** Puts a card on the layout (the card must be playable). Returns the new layout. */
  function placeDominoCard(layout, card) {
    const next = layout.map((row) => (row ? { low: row.low, high: row.high } : null));
    const suit = suitOf(card);
    const rank = rankOf(card);
    if (next[suit] === null) next[suit] = { low: rank, high: rank };
    else if (rank < next[suit].low) next[suit].low = rank;
    else next[suit].high = rank;
    return next;
  }

  return {
    CONTRACTS, HANDS_PER_GAME, PLAYER_COUNT, POINTS, NO_HEART_LEAD,
    isTrickContract, nextPlayer,
    legalTrickCards, winningPlay, isPenaltyCard,
    emptyStats, addTrickToStats, scoreParts, scoreTrickContract, scoreDomino, isTrickHandDecided,
    emptyLayout, isDominoPlayable, legalDominoCards, placeDominoCard,
  };
});
