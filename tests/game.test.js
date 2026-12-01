// Tests of a whole game: phases, turns, the 24 hands. Run with: npm test
const test = require("node:test");
const assert = require("node:assert/strict");

const Cards = require("../web/js/cards.js");
const Rules = require("../web/js/rules.js");
const Game = require("../web/js/game.js");
const AI = require("../web/js/ai.js");

/** Plays a full game where everybody uses the AI (with few rollouts, to stay fast). */
function playWholeGame(seed, options = {}) {
  const random = Cards.createRng(seed);
  const state = Game.createGame({ seed, ...options });
  while (state.phase !== "gameOver") {
    if (state.phase === "sorting") Game.startAnnouncing(state);
    else if (state.phase === "announcing") {
      const choice = AI.chooseContract(state, { random, samples: 6 });
      Game.announce(state, choice.contract, choice.dominoStart);
    } else if (state.phase === "playing") {
      if (Game.mustPass(state)) Game.passTurn(state);
      else Game.playCard(state, AI.chooseCard(state, { random, rollouts: 60 }));
    } else if (state.phase === "trickEnd") Game.collectTrick(state);
    else if (state.phase === "handOver") Game.nextHand(state);
  }
  return state;
}

test("a full game has 24 hands and every player announces each contract once", () => {
  const state = playWholeGame(1234);
  assert.equal(state.history.length, 24);
  for (const contracts of state.used) assert.deepEqual(contracts.slice().sort(), Rules.CONTRACTS.slice().sort());
  const sum = state.history.reduce((total, hand) => total.map((t, p) => t + hand.points[p]), [0, 0, 0, 0]);
  assert.deepEqual(state.totals, sum);
  assert.equal(Game.ranking(state).length, 4);
});

test("the player on the announcer's left leads, the announcer plays last", () => {
  const state = Game.createGame({ seed: 5, firstAnnouncer: 2 });
  Game.startAnnouncing(state);
  Game.announce(state, "tricks");
  assert.equal(state.current, 3);
  for (let i = 0; i < 3; i++) Game.playCard(state, Game.legalCards(state)[0]);
  assert.equal(state.current, 2);
});

test("a card that does not follow suit is refused", () => {
  const state = Game.createGame({ seed: 9 });
  Game.startAnnouncing(state);
  Game.announce(state, "tricks");
  const leader = state.current;
  const led = Game.legalCards(state)[0];
  Game.playCard(state, led);
  const hand = state.hands[state.current];
  const offSuit = hand.find((card) => Cards.suitOf(card) !== Cards.suitOf(led));
  const canFollow = hand.some((card) => Cards.suitOf(card) === Cards.suitOf(led));
  if (offSuit !== undefined && canFollow) assert.throws(() => Game.playCard(state, offSuit));
  assert.notEqual(leader, state.current);
});

test("not following a suit is remembered (the AI uses it)", () => {
  // Find a deal and a trick where somebody cannot follow, then check the knowledge
  for (let seed = 1; seed < 200; seed++) {
    const state = Game.createGame({ seed });
    Game.startAnnouncing(state);
    Game.announce(state, "tricks");
    while (state.phase === "playing" || state.phase === "trickEnd") {
      if (state.phase === "trickEnd") { Game.collectTrick(state); continue; }
      const player = state.current;
      const trick = state.trick;
      const card = Game.legalCards(state)[0];
      Game.playCard(state, card);
      if (trick.length > 0 && Cards.suitOf(card) !== Cards.suitOf(trick[0].card)) {
        const ledSuit = Cards.suitOf(trick[0].card);
        assert.equal(state.excluded[player][Cards.makeCard(ledSuit, 2)], true);
        return;
      }
    }
  }
  assert.fail("no deal without following suit was found");
});

test("each contract can only be announced once per player", () => {
  const state = Game.createGame({ seed: 3 });
  state.used[0] = ["tricks"];
  Game.startAnnouncing(state);
  assert.throws(() => Game.announce(state, "tricks"));
  assert.equal(Game.availableContracts(state).includes("tricks"), false);
});

test("domino: players who cannot play pass, and the hand ends with a full ranking", () => {
  const state = Game.createGame({ seed: 77 });
  Game.startAnnouncing(state);
  Game.announce(state, "domino", 7);
  let passes = 0;
  while (state.phase === "playing") {
    if (Game.mustPass(state)) {
      Game.passTurn(state);
      passes += 1;
    } else {
      Game.playCard(state, Game.legalCards(state)[0]);
    }
  }
  assert.equal(state.phase, "handOver");
  assert.equal(state.finishOrder.length, 4);
  assert.deepEqual(state.handPoints.slice().sort((a, b) => a - b), [-100, -50, 0, 50]);
  assert.ok(passes > 0);
});

test("domino: you may not pass when you can play", () => {
  const state = Game.createGame({ seed: 77 });
  Game.startAnnouncing(state);
  Game.announce(state, "domino", 7);
  while (Game.mustPass(state)) Game.passTurn(state);
  assert.throws(() => Game.passTurn(state));
});

test("domino: placing an ace lets the same player play again", () => {
  const state = Game.createGame({ seed: 3 });
  Game.startAnnouncing(state);
  Game.announce(state, "domino", Cards.ACE); // every suit opens with its ace
  while (Game.mustPass(state)) Game.passTurn(state);
  const player = state.current;
  const ace = Game.legalCards(state)[0];
  const events = Game.playCard(state, ace);
  assert.ok(events.some((event) => event.type === "playAgain"));
  assert.equal(state.current, player);
});

test("the player may rearrange their cards, but not change them", () => {
  const state = Game.createGame({ seed: 11 });
  const reversed = state.hands[0].slice().reverse();
  Game.reorderHand(state, 0, reversed);
  assert.deepEqual(state.hands[0], reversed);
  assert.throws(() => Game.reorderHand(state, 0, reversed.slice(1)));
});

test("a saved game (JSON) can be resumed", () => {
  const state = Game.createGame({ seed: 21 });
  Game.startAnnouncing(state);
  Game.announce(state, "hearts");
  Game.playCard(state, Game.legalCards(state)[0]);
  const resumed = JSON.parse(JSON.stringify(state));
  Game.playCard(resumed, Game.legalCards(resumed)[0]);
  assert.equal(resumed.trick.length, 2);
});

test("saved games: only a save from this version, in good shape, can be resumed", () => {
  const state = Game.createGame({ seed: 4 });
  Game.startAnnouncing(state);
  assert.ok(Game.isResumable(JSON.parse(JSON.stringify(state))));
  assert.equal(Game.isResumable({ ...state, version: Game.STATE_VERSION + 1 }), false);
  assert.equal(Game.isResumable({ ...state, hands: [[1], [2]] }), false);
  assert.equal(Game.isResumable({ ...state, phase: "dancing" }), false);
  assert.equal(Game.isResumable(null), false);
  assert.equal(Game.isResumable("garbage"), false);
});

test("the deal is fair: every card lands in every seat equally often", () => {
  // 4,000 hands of 6 games: chi-square of (card, seat) counts against an even spread.
  // 156 degrees of freedom: a fair deal stays far below 230 (p < 0.0001 to fail by chance).
  const counts = Array.from({ length: 52 }, () => [0, 0, 0, 0]);
  let hands = 0;
  for (let game = 0; hands < 4000; game++) {
    const state = Game.createGame({ seed: 1000 + game * 7 });
    for (let hand = 0; hand < 24 && hands < 4000; hand++) {
      if (hand > 0) {
        state.phase = "handOver";
        Game.nextHand(state);
      }
      state.hands.forEach((cards, seat) => { for (const card of cards) counts[card][seat] += 1; });
      hands += 1;
    }
  }
  const expected = hands / 4;
  let chiSquare = 0;
  for (const row of counts) for (const value of row) chiSquare += (value - expected) ** 2 / expected;
  assert.ok(chiSquare < 230, `chi-square ${chiSquare.toFixed(1)} is too high for a fair deal`);
});

test("a new game gets a new random seed each time", () => {
  const seeds = new Set(Array.from({ length: 50 }, () => Cards.randomSeed()));
  assert.equal(seeds.size, 50);
});

test("game modes: only dominoes, 2 rounds = 8 hands, each player announces twice", () => {
  const state = playWholeGame(77, { contracts: ["domino"], rounds: 2 });
  assert.equal(Game.handsInGame(state), 8);
  assert.equal(state.history.length, 8);
  assert.ok(state.history.every((hand) => hand.contract === "domino"));
  for (const used of state.used) assert.deepEqual(used, ["domino", "domino"]);
  assert.equal(Game.isClassic(state), false);
});

test("game modes: the trick contracts only, once each", () => {
  const state = playWholeGame(78, { contracts: ["queens", "tricks"] });
  assert.equal(state.history.length, 8);
  for (const used of state.used) assert.deepEqual(used.slice().sort(), ["queens", "tricks"]);
});

test("game modes: a game saved before modes existed is a classic game", () => {
  const state = Game.createGame({ seed: 3 });
  delete state.mode;
  assert.equal(Game.handsInGame(state), 24);
  assert.ok(Game.isClassic(state));
  assert.ok(Game.isResumable(state));
});
