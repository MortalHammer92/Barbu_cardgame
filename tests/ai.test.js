// Tests of the computer players: legal moves, sensible choices, and better than the instinct alone.
const test = require("node:test");
const assert = require("node:assert/strict");

const Cards = require("../web/js/cards.js");
const Game = require("../web/js/game.js");
const AI = require("../web/js/ai.js");

const { makeCard, SPADES, HEARTS, CLUBS, DIAMONDS, ACE, KING, JACK, QUEEN } = Cards;

test("instinct: slip under the winning card with the highest possible card (the 8 under the 10)", () => {
  const hand = [makeCard(SPADES, 2), makeCard(SPADES, 8), makeCard(SPADES, JACK)];
  const trick = [{ player: 1, card: makeCard(SPADES, 10) }];
  const card = AI.instinctTrickCard("tricks", hand, hand, trick, new Array(52).fill(0));
  assert.equal(card, makeCard(SPADES, 8));
});

test("instinct: with no card of the suit, throw away the king of hearts in the barbu", () => {
  const hand = [makeCard(HEARTS, KING), makeCard(HEARTS, 3), makeCard(DIAMONDS, 6)];
  const trick = [{ player: 1, card: makeCard(CLUBS, 5) }];
  const card = AI.instinctTrickCard("barbu", hand, hand, trick, new Array(52).fill(0));
  assert.equal(card, makeCard(HEARTS, KING));
});

test("instinct: get rid of a queen when you cannot follow, in the queens contract", () => {
  const hand = [makeCard(SPADES, QUEEN), makeCard(DIAMONDS, 2)];
  const trick = [{ player: 1, card: makeCard(CLUBS, 5) }];
  assert.equal(AI.instinctTrickCard("queens", hand, hand, trick, new Array(52).fill(0)), makeCard(SPADES, QUEEN));
});

test("imagined hands respect what is known: a player out of a suit never gets that suit", () => {
  const state = Game.createGame({ seed: 4 });
  Game.startAnnouncing(state);
  Game.announce(state, "tricks");
  for (let card = 0; card < 13; card++) state.excluded[2][card] = true; // player 2 has no spades
  const random = Cards.createRng(1);
  for (let i = 0; i < 20; i++) {
    const hands = AI.imagineHands(state, state.current, random);
    assert.equal(hands[2].some((card) => Cards.suitOf(card) === SPADES), false);
    hands.forEach((hand, player) => assert.equal(hand.length, state.hands[player].length));
  }
});

test("the AI always plays a legal card and chooses an available contract", () => {
  const random = Cards.createRng(99);
  const state = Game.createGame({ seed: 99 });
  Game.startAnnouncing(state);
  const choice = AI.chooseContract(state, { random, samples: 6 });
  assert.ok(Game.availableContracts(state).includes(choice.contract));
  Game.announce(state, choice.contract, choice.dominoStart);
  for (let i = 0; i < 20 && state.phase !== "handOver"; i++) {
    if (state.phase === "trickEnd") { Game.collectTrick(state); continue; }
    if (Game.mustPass(state)) { Game.passTurn(state); continue; }
    const card = AI.chooseCard(state, { random, rollouts: 80 });
    assert.ok(Game.legalCards(state).includes(card));
    Game.playCard(state, card);
  }
});

test("the full AI does better than players who only follow their instinct", () => {
  const instinct = (state) => {
    const legal = Game.legalCards(state);
    const played = new Array(52).fill(0);
    for (const card of state.playedCards) played[card] = 1;
    return AI.instinctTrickCard(state.contract, state.hands[state.current], legal, state.trick, played);
  };
  let ai = 0;
  let others = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const state = Game.createGame({ seed, firstAnnouncer: seed % 4 });
    Game.startAnnouncing(state);
    Game.announce(state, "queens");
    const random = Cards.createRng(seed);
    while (state.phase !== "handOver") {
      if (state.phase === "trickEnd") { Game.collectTrick(state); continue; }
      const card = state.current === 0 ? AI.chooseCard(state, { random, rollouts: 300 }) : instinct(state);
      Game.playCard(state, card);
    }
    ai += state.handPoints[0];
    others += (state.handPoints[1] + state.handPoints[2] + state.handPoints[3]) / 3;
  }
  assert.ok(ai < others, `AI ${ai} should be below the others' average ${others}`);
});

// ---------------------------------------------------------------------------
// Slams: the AI notices a player taking everything and stops them
// ---------------------------------------------------------------------------

/** A hand already in progress: `hands`, the current trick and what has been taken so far. */
function handInProgress({ contract, hands, trick, me, stats, tricksPlayed }) {
  const state = Game.createGame({ seed: 1 });
  Game.startAnnouncing(state);
  Game.announce(state, contract);
  const inPlay = new Set(hands.flat());
  state.hands = hands;
  state.trick = trick;
  state.current = me;
  state.stats = stats;
  state.tricksPlayed = tricksPlayed;
  state.playedCards = Cards.fullDeck().filter((card) => !inPlay.has(card)); // includes the trick
  return state;
}

const noStats = () => ({ tricks: [0, 0, 0, 0], hearts: [0, 0, 0, 0], queens: [0, 0, 0, 0], barbu: -1 });

test("slam watch: a player who has taken everything so far is spotted", () => {
  const stats = noStats();
  stats.queens[1] = 2;
  assert.equal(AI.slamRunner("queens", stats), 1);
  stats.queens[3] = 1;
  assert.equal(AI.slamRunner("queens", stats), -1, "two players have queens: no slam possible");
  assert.equal(AI.slamRunner("barbu", noStats()), -1);
});

test("slam watch: the AI takes a trick with its ace to stop a grand slam of tricks", () => {
  // West (1) has won the first 8 tricks and holds only top cards; only my A♠ can stop him.
  const stats = noStats();
  stats.tricks[1] = 8;
  const state = handInProgress({
    contract: "tricks", me: 2, tricksPlayed: 8, stats,
    trick: [{ player: 1, card: makeCard(SPADES, KING) }],
    hands: [
      [makeCard(SPADES, 4), makeCard(HEARTS, 6), makeCard(DIAMONDS, 3), makeCard(CLUBS, 2), makeCard(CLUBS, 5)],
      [makeCard(HEARTS, ACE), makeCard(DIAMONDS, ACE), makeCard(DIAMONDS, KING), makeCard(CLUBS, ACE)],
      [makeCard(SPADES, ACE), makeCard(SPADES, 3), makeCard(HEARTS, 9), makeCard(DIAMONDS, 9), makeCard(CLUBS, 7)],
      [makeCard(SPADES, 5), makeCard(HEARTS, 10), makeCard(DIAMONDS, 6), makeCard(DIAMONDS, 7), makeCard(CLUBS, 8)],
    ],
  });
  for (let seed = 1; seed <= 5; seed++) {
    assert.equal(AI.chooseCard(state, { random: Cards.createRng(seed), rollouts: 600 }), makeCard(SPADES, ACE));
  }
});

test("slam watch: never throw the last queen on a trick the runner is winning", () => {
  // West (1) has 3 queens and wins this club trick; I have no club and hold the last queen.
  const stats = noStats();
  stats.queens[1] = 3;
  const hand = [makeCard(DIAMONDS, QUEEN), makeCard(SPADES, 9), makeCard(HEARTS, 10)];
  const trick = [{ player: 1, card: makeCard(CLUBS, ACE) }];
  const card = AI.instinctTrickCard("queens", hand, hand, trick, new Array(52).fill(0), { me: 2, stats });
  assert.notEqual(card, makeCard(DIAMONDS, QUEEN));
});
