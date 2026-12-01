/*
 * The tutorial (lessons with small exercises) and the coach that explains moves during a game.
 * The texts live in i18n.js ("lesson.<id>.title" and "lesson.<id>.body").
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./cards.js"), require("./rules.js"));
  } else {
    root.BarbuTutorial = factory(root.BarbuCards, root.BarbuRules);
  }
})(this, function (Cards, Rules) {
  "use strict";

  const { makeCard, suitOf, rankOf, SPADES, HEARTS, DIAMONDS, CLUBS, JACK, QUEEN, KING, ACE } = Cards;
  const c = makeCard;

  /*
   * Each lesson may show an illustration:
   *   { cards: [...] }                       a row of cards
   *   { trick: [...], winner: index }        a trick (cards in playing order)
   *   { contracts: true }                    the six contracts
   *   { domino: { start, rows } }            a small domino layout
   * and/or an exercise: the player clicks a card of `hand`; `correct` lists the right answers.
   */
  const LESSONS = [
    { id: "goal", illustration: { cards: [c(DIAMONDS, 4), c(DIAMONDS, JACK), c(CLUBS, 3), c(CLUBS, 9), c(CLUBS, KING), c(HEARTS, 2), c(HEARTS, 7), c(HEARTS, QUEEN), c(SPADES, 5), c(SPADES, 10), c(SPADES, ACE)] } },
    {
      id: "tricks",
      illustration: { trick: [c(SPADES, 10), c(SPADES, JACK), c(HEARTS, ACE), c(SPADES, 3)], winner: 1 },
      exercise: {
        trick: [c(SPADES, 10)],
        hand: [c(DIAMONDS, KING), c(CLUBS, 9), c(HEARTS, 5), c(SPADES, 2), c(SPADES, 8), c(SPADES, JACK)],
        correct: [c(SPADES, 2), c(SPADES, 8), c(SPADES, JACK)],
      },
    },
    { id: "announce", illustration: { contracts: true } },
    { id: "contractTricks", illustration: { cards: [c(CLUBS, ACE), c(DIAMONDS, ACE), c(HEARTS, ACE), c(SPADES, ACE)] } },
    { id: "contractHearts", illustration: { cards: [c(HEARTS, 2), c(HEARTS, 6), c(HEARTS, 9), c(HEARTS, JACK), c(HEARTS, ACE)] } },
    { id: "contractQueens", illustration: { cards: [c(DIAMONDS, QUEEN), c(CLUBS, QUEEN), c(HEARTS, QUEEN), c(SPADES, QUEEN)] } },
    { id: "contractBarbu", illustration: { cards: [c(HEARTS, KING)] } },
    { id: "contractGeneral", illustration: { cards: [c(SPADES, ACE), c(HEARTS, 8), c(CLUBS, QUEEN), c(HEARTS, KING)] } },
    {
      id: "contractDomino",
      illustration: {
        domino: {
          start: 7,
          rows: [{ suit: DIAMONDS, low: 5, high: 9 }, { suit: CLUBS, low: 7, high: 7 }, { suit: HEARTS, low: 6, high: 11 }, null],
        },
      },
    },
    {
      id: "duck",
      exercise: {
        trick: [c(SPADES, 10)],
        hand: [c(DIAMONDS, 4), c(CLUBS, 7), c(SPADES, 2), c(SPADES, 8), c(SPADES, JACK)],
        correct: [c(SPADES, 8)],
      },
    },
    {
      id: "discard",
      exercise: {
        trick: [c(CLUBS, 5), c(CLUBS, 9)],
        hand: [c(DIAMONDS, 6), c(HEARTS, 3), c(HEARTS, KING), c(SPADES, 2), c(SPADES, QUEEN)],
        correct: [c(HEARTS, KING)],
      },
    },
    { id: "slam" },
    { id: "ready", practice: true },
  ];

  // ---------------------------------------------------------------------------
  // The coach: why is this card a good idea?
  // ---------------------------------------------------------------------------

  /**
   * Explains the suggested card in plain words. Returns { key, card, winner, suit }:
   * `key` is a "coach.*" text of i18n.js, the other fields fill its placeholders.
   */
  function explainMove(state, card, legal) {
    const base = { card, winner: null, suit: null };
    if (legal.length === 1) return { ...base, key: "coach.onlyCard" };

    if (state.contract === "domino") {
      const mine = state.hands[state.current];
      const opensWay = mine.some((other) => other !== card && suitOf(other) === suitOf(card) &&
        Math.abs(rankOf(other) - rankOf(card)) <= 3);
      return { ...base, key: opensWay ? "coach.dominoChain" : "coach.simulated" };
    }

    const trick = state.trick;
    if (trick.length === 0) {
      return { ...base, key: rankOf(card) <= 8 ? "coach.leadLow" : "coach.simulated" };
    }

    const ledSuit = suitOf(trick[0].card);
    if (suitOf(card) !== ledSuit) {
      const penalty = Rules.isPenaltyCard(state.contract, card);
      return { ...base, suit: ledSuit, key: penalty ? "coach.discardPenalty" : (rankOf(card) >= 10 ? "coach.discardHigh" : "coach.simulated") };
    }

    const winning = Rules.winningPlay(trick).card;
    const withWinner = { ...base, winner: winning };
    const under = legal.filter((other) => rankOf(other) < rankOf(winning));
    if (rankOf(card) < rankOf(winning)) {
      const highestUnder = Math.max(...under.map(rankOf));
      return { ...withWinner, key: rankOf(card) === highestUnder ? "coach.duck" : "coach.simulated" };
    }
    if (trick.length === Rules.PLAYER_COUNT - 1) return { ...withWinner, key: "coach.lastWin" };
    const lowestAbove = Math.min(...legal.filter((other) => rankOf(other) > rankOf(winning)).map(rankOf));
    return { ...withWinner, key: under.length === 0 && rankOf(card) === lowestAbove ? "coach.hopeOvertake" : "coach.simulated" };
  }

  return { LESSONS, explainMove };
});
