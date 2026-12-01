/*
 * Cards, deck and random numbers.
 *
 * A card is a plain integer from 0 to 51, which keeps game states small and easy to save:
 *   suit = Math.floor(card / 13)   (0 = spades, 1 = hearts, 2 = diamonds, 3 = clubs)
 *   rank = card % 13 + 2           (2 … 10, 11 = jack, 12 = queen, 13 = king, 14 = ace)
 *
 * Works in the browser (window.BarbuCards) and in Node.js (require) for the tests.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BarbuCards = factory();
})(this, function () {
  "use strict";

  const SPADES = 0;
  const HEARTS = 1;
  const DIAMONDS = 2;
  const CLUBS = 3;
  const SUITS = [SPADES, HEARTS, DIAMONDS, CLUBS];

  const JACK = 11;
  const QUEEN = 12;
  const KING = 13;
  const ACE = 14;
  const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, JACK, QUEEN, KING, ACE];

  const SUIT_SYMBOLS = ["♠", "♥", "♦", "♣"];
  const RED_SUITS = [HEARTS, DIAMONDS];

  /** Order used by the default sort: diamonds, clubs, hearts, spades (low to high). */
  const DEFAULT_SUIT_ORDER = [DIAMONDS, CLUBS, HEARTS, SPADES];

  /** The suit orders a player can choose for sorting their hand (the first is the default). */
  const SUIT_ORDERS = [
    DEFAULT_SUIT_ORDER,
    [SPADES, HEARTS, CLUBS, DIAMONDS],
    [HEARTS, SPADES, DIAMONDS, CLUBS],
    [CLUBS, DIAMONDS, SPADES, HEARTS],
  ];

  function makeCard(suit, rank) {
    return suit * 13 + (rank - 2);
  }

  function suitOf(card) {
    return Math.floor(card / 13);
  }

  function rankOf(card) {
    return (card % 13) + 2;
  }

  function isRed(card) {
    return RED_SUITS.includes(suitOf(card));
  }

  /** The king of hearts: the "barbu" (the bearded king). */
  const KING_OF_HEARTS = makeCard(HEARTS, KING);

  function fullDeck() {
    const deck = [];
    for (const suit of SUITS) {
      for (const rank of RANKS) deck.push(makeCard(suit, rank));
    }
    return deck;
  }

  /**
   * Small seeded random generator (mulberry32).
   * The same seed always gives the same game, which makes the tests reproducible.
   */
  function createRng(seed) {
    let state = seed >>> 0;
    return function random() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** A fresh seed for a new game: from the system's secure random source when there is one. */
  function randomSeed() {
    const crypto = typeof globalThis !== "undefined" ? globalThis.crypto : null;
    if (crypto && crypto.getRandomValues) return crypto.getRandomValues(new Uint32Array(1))[0];
    return Math.floor(Math.random() * 4294967296);
  }

  /** Fisher–Yates shuffle, in place. Returns the same array. */
  function shuffle(array, random) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  /** Sorts cards by suit (in the given order), then from lowest to highest. */
  function sortCards(cards, suitOrder = DEFAULT_SUIT_ORDER) {
    return cards.slice().sort((a, b) => {
      const bySuit = suitOrder.indexOf(suitOf(a)) - suitOrder.indexOf(suitOf(b));
      return bySuit !== 0 ? bySuit : rankOf(a) - rankOf(b);
    });
  }

  /** Deals 13 cards to each of the 4 players. */
  function deal(random) {
    const deck = shuffle(fullDeck(), random);
    return [0, 1, 2, 3].map((player) => sortCards(deck.slice(player * 13, player * 13 + 13)));
  }

  /** Short text such as "Q♥", handy in logs and tests. */
  function cardText(card) {
    const labels = { 11: "J", 12: "Q", 13: "K", 14: "A" };
    const rank = rankOf(card);
    return (labels[rank] || String(rank)) + SUIT_SYMBOLS[suitOf(card)];
  }

  return {
    SPADES, HEARTS, DIAMONDS, CLUBS, SUITS,
    JACK, QUEEN, KING, ACE, RANKS,
    SUIT_SYMBOLS, DEFAULT_SUIT_ORDER, SUIT_ORDERS, KING_OF_HEARTS,
    makeCard, suitOf, rankOf, isRed, fullDeck,
    createRng, randomSeed, shuffle, sortCards, deal, cardText,
  };
});
