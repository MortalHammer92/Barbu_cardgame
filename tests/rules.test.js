// Tests of the rules and scores. Run with: npm test   (or: node --test tests/)
const test = require("node:test");
const assert = require("node:assert/strict");

const Cards = require("../web/js/cards.js");
const Rules = require("../web/js/rules.js");

const { makeCard, SPADES, HEARTS, DIAMONDS, CLUBS, QUEEN, KING, ACE, JACK } = Cards;

test("a deck has 52 different cards and a deal gives 13 to each player", () => {
  const hands = Cards.deal(Cards.createRng(42));
  const all = hands.flat();
  assert.equal(all.length, 52);
  assert.equal(new Set(all).size, 52);
  hands.forEach((hand) => assert.equal(hand.length, 13));
});

test("the same seed always deals the same cards", () => {
  assert.deepEqual(Cards.deal(Cards.createRng(7)), Cards.deal(Cards.createRng(7)));
});

test("default sort: diamonds, clubs, hearts, spades, from low to high", () => {
  const cards = [makeCard(SPADES, 2), makeCard(HEARTS, ACE), makeCard(DIAMONDS, 9), makeCard(CLUBS, 3), makeCard(DIAMONDS, 4)];
  assert.deepEqual(Cards.sortCards(cards).map(Cards.cardText), ["4♦", "9♦", "3♣", "A♥", "2♠"]);
});

test("you must follow the led suit when you can", () => {
  const hand = [makeCard(SPADES, 2), makeCard(SPADES, 8), makeCard(HEARTS, 5)];
  const trick = [{ player: 1, card: makeCard(SPADES, 10) }];
  assert.deepEqual(Rules.legalTrickCards(hand, trick), [makeCard(SPADES, 2), makeCard(SPADES, 8)]);
});

test("with no card of the led suit, any card may be played", () => {
  const hand = [makeCard(CLUBS, 2), makeCard(HEARTS, 5)];
  const trick = [{ player: 1, card: makeCard(SPADES, 10) }];
  assert.equal(Rules.legalTrickCards(hand, trick).length, 2);
});

test("the highest card of the led suit wins (no trumps)", () => {
  const trick = [
    { player: 0, card: makeCard(SPADES, 10) },
    { player: 1, card: makeCard(HEARTS, ACE) },
    { player: 2, card: makeCard(SPADES, JACK) },
    { player: 3, card: makeCard(SPADES, 3) },
  ];
  assert.equal(Rules.winningPlay(trick).player, 2);
});

function statsWith(changes) {
  return Object.assign(Rules.emptyStats(), changes);
}

test("tricks: 10 per trick, all 13 tricks = -130", () => {
  assert.deepEqual(Rules.scoreTrickContract("tricks", statsWith({ tricks: [3, 4, 6, 0] })), [30, 40, 60, 0]);
  assert.deepEqual(Rules.scoreTrickContract("tricks", statsWith({ tricks: [13, 0, 0, 0] })), [-130, 0, 0, 0]);
});

test("hearts: 5 per heart, all 13 hearts = -65", () => {
  assert.deepEqual(Rules.scoreTrickContract("hearts", statsWith({ hearts: [7, 6, 0, 0] })), [35, 30, 0, 0]);
  assert.deepEqual(Rules.scoreTrickContract("hearts", statsWith({ hearts: [0, 13, 0, 0] })), [0, -65, 0, 0]);
});

test("queens: 20 per queen, all 4 queens = -80", () => {
  assert.deepEqual(Rules.scoreTrickContract("queens", statsWith({ queens: [1, 3, 0, 0] })), [20, 60, 0, 0]);
  assert.deepEqual(Rules.scoreTrickContract("queens", statsWith({ queens: [0, 0, 4, 0] })), [0, 0, -80, 0]);
});

test("barbu: 50 for the king of hearts", () => {
  assert.deepEqual(Rules.scoreTrickContract("barbu", statsWith({ barbu: 3 })), [0, 0, 0, 50]);
});

test("general: every part counts on its own (4 queens with a few tricks)", () => {
  const stats = statsWith({ tricks: [3, 10, 0, 0], hearts: [7, 6, 0, 0], queens: [4, 0, 0, 0], barbu: 1 });
  // Player 0: 3 tricks (30) + 7 hearts (35) + all the queens (-80) = -15
  // Player 1: 10 tricks (100) + 6 hearts (30) + the barbu (50) = 180
  assert.deepEqual(Rules.scoreTrickContract("general", stats), [-15, 180, 0, 0]);
});

test("general grand slam: -130 - 65 - 80 + 50 = -225", () => {
  const stats = statsWith({ tricks: [13, 0, 0, 0], hearts: [13, 0, 0, 0], queens: [4, 0, 0, 0], barbu: 0 });
  assert.deepEqual(Rules.scoreTrickContract("general", stats), [-225, 0, 0, 0]);
});

test("domino: -100, -50, 0, +50 by finishing place", () => {
  assert.deepEqual(Rules.scoreDomino([2, 0, 3, 1]), [-50, 50, -100, 0]);
});

test("domino: a suit opens on the starting rank, then grows one rank at a time", () => {
  let layout = Rules.emptyLayout();
  assert.equal(Rules.isDominoPlayable(makeCard(HEARTS, 7), layout, 7), true);
  assert.equal(Rules.isDominoPlayable(makeCard(HEARTS, 8), layout, 7), false);
  layout = Rules.placeDominoCard(layout, makeCard(HEARTS, 7));
  assert.equal(Rules.isDominoPlayable(makeCard(HEARTS, 8), layout, 7), true);
  assert.equal(Rules.isDominoPlayable(makeCard(HEARTS, 6), layout, 7), true);
  assert.equal(Rules.isDominoPlayable(makeCard(HEARTS, 9), layout, 7), false);
  assert.equal(Rules.isDominoPlayable(makeCard(SPADES, 7), layout, 7), true);
});

test("hearts, queens and barbu stop early once every penalty card is taken", () => {
  assert.equal(Rules.isTrickHandDecided("barbu", statsWith({ barbu: 2 })), true);
  assert.equal(Rules.isTrickHandDecided("queens", statsWith({ queens: [1, 1, 2, 0] })), true);
  assert.equal(Rules.isTrickHandDecided("hearts", statsWith({ hearts: [5, 5, 2, 0] })), false);
  assert.equal(Rules.isTrickHandDecided("tricks", statsWith({ tricks: [5, 5, 2, 0] })), false);
  assert.equal(Rules.isPenaltyCard("general", makeCard(HEARTS, KING)), true);
  assert.equal(Rules.isPenaltyCard("queens", makeCard(SPADES, QUEEN)), true);
});

test("barbu, general and hearts: the first trick may not be led with a heart, unless you hold only hearts", () => {
  const hand = [makeCard(HEARTS, 2), makeCard(SPADES, 9), makeCard(CLUBS, 4)];
  for (const contract of ["barbu", "general", "hearts"]) {
    assert.deepEqual(Rules.legalTrickCards(hand, [], contract, 0), [makeCard(SPADES, 9), makeCard(CLUBS, 4)]);
    // From the second trick on, hearts may be led
    assert.equal(Rules.legalTrickCards(hand, [], contract, 1).length, 3);
  }
  // Other contracts: any card may be led, even on the first trick
  assert.equal(Rules.legalTrickCards(hand, [], "queens", 0).length, 3);
  assert.equal(Rules.legalTrickCards(hand, [], "tricks", 0).length, 3);
  // Only hearts: a heart must be led
  const onlyHearts = [makeCard(HEARTS, 5), makeCard(HEARTS, KING)];
  assert.equal(Rules.legalTrickCards(onlyHearts, [], "barbu", 0).length, 2);
  // Following a heart that was led is of course allowed
  const trick = [{ player: 1, card: makeCard(HEARTS, 9) }];
  assert.deepEqual(Rules.legalTrickCards(hand, trick, "hearts", 0), [makeCard(HEARTS, 2)]);
});
