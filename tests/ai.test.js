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
    const context = { me: state.current, stats: state.stats };
    return AI.instinctTrickCard(state.contract, state.hands[state.current], legal, state.trick, played, context);
  };
  let ai = 0;
  let others = 0;
  // Every seat in turn plays with the full AI, so that no one keeps the good hands
  for (let seed = 1; seed <= 6; seed++) {
    for (let seat = 0; seat < 4; seat++) {
      const state = Game.createGame({ seed, firstAnnouncer: seed % 4 });
      Game.startAnnouncing(state);
      Game.announce(state, "hearts");
      const random = Cards.createRng(seed * 4 + seat);
      while (state.phase !== "handOver") {
        if (state.phase === "trickEnd") { Game.collectTrick(state); continue; }
        const card = state.current === seat ? AI.chooseCard(state, { random, rollouts: 300 }) : instinct(state);
        Game.playCard(state, card);
      }
      ai += state.handPoints[seat];
      others += (state.handPoints.reduce((a, b) => a + b, 0) - state.handPoints[seat]) / 3;
    }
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
  assert.equal(AI.slamRunner("queens", stats), -1, "two queens: too early to worry");
  stats.queens[1] = 3;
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

test("the AI does not lead a lone king when avoiding tricks while it holds low cards", () => {
  // Seed 1, three tricks played by instinct: the player on lead holds the king of diamonds alone
  const state = Game.createGame({ seed: 1 });
  Game.startAnnouncing(state);
  Game.announce(state, "tricks");
  const nothingPlayed = new Array(52).fill(0);
  for (let k = 0; k < 4; k++) {
    if (state.phase === "trickEnd") Game.collectTrick(state);
    const card = AI.instinctTrickCard("tricks", state.hands[state.current], Game.legalCards(state), state.trick, nothingPlayed);
    Game.playCard(state, card);
  }
  if (state.phase === "trickEnd") Game.collectTrick(state);
  for (let k = 1; k <= 5; k++) {
    const card = AI.chooseCard(state, { random: Cards.createRng(k) });
    assert.ok(Cards.rankOf(card) < QUEEN, `led ${Cards.rankOf(card)}`);
  }
});

test("as the last chance, the AI takes the last queen itself rather than let a player make the slam", () => {
  // Player 1 has taken the three other queens. Player 2 leads the last one, player 0 plays low,
  // player 1 covers with the king: player 3, last to play, sacrifices the ace.
  const stats = { tricks: [0, 3, 0, 0], hearts: [0, 0, 0, 0], queens: [0, 3, 0, 0], barbu: -1 };
  const trick = [{ player: 2, card: makeCard(SPADES, QUEEN) }, { player: 0, card: makeCard(SPADES, 3) },
    { player: 1, card: makeCard(SPADES, KING) }];
  const hand = [makeCard(SPADES, ACE), makeCard(SPADES, 2), makeCard(DIAMONDS, 6)];
  const legal = [makeCard(SPADES, ACE), makeCard(SPADES, 2)];
  const card = AI.instinctTrickCard("queens", hand, legal, trick, new Array(52).fill(0), { me: 3, stats });
  assert.equal(card, makeCard(SPADES, ACE));
});

test("while another player can still do it, the AI does not rush to sacrifice", () => {
  const stats = { tricks: [0, 3, 0, 0], hearts: [0, 0, 0, 0], queens: [0, 3, 0, 0], barbu: -1 };
  const trick = [{ player: 2, card: makeCard(SPADES, QUEEN) }, { player: 1, card: makeCard(SPADES, KING) }];
  const hand = [makeCard(SPADES, ACE), makeCard(SPADES, 2), makeCard(DIAMONDS, 6)];
  const legal = [makeCard(SPADES, ACE), makeCard(SPADES, 2)];
  const card = AI.instinctTrickCard("queens", hand, legal, trick, new Array(52).fill(0), { me: 3, stats });
  assert.equal(card, makeCard(SPADES, 2), "player 0 plays after me and may take it");
});

test("the AI never slips its queen under the card of a player going for the queens slam", () => {
  const stats = { tricks: [0, 3, 0, 0], hearts: [0, 0, 0, 0], queens: [0, 3, 0, 0], barbu: -1 };
  const trick = [{ player: 1, card: makeCard(CLUBS, KING) }];
  const hand = [makeCard(CLUBS, QUEEN), makeCard(CLUBS, 3), makeCard(DIAMONDS, 6)];
  const legal = [makeCard(CLUBS, QUEEN), makeCard(CLUBS, 3)];
  const card = AI.instinctTrickCard("queens", hand, legal, trick, new Array(52).fill(0), { me: 2, stats });
  assert.equal(card, makeCard(CLUBS, 3));
});

test("with nothing to lose, the AI gets rid of its high cards: the last player takes a clean trick", () => {
  // Hearts contract, a spade trick with no heart in it: winning it costs nothing
  const trick = [{ player: 0, card: makeCard(SPADES, 5) }, { player: 1, card: makeCard(SPADES, 9) },
    { player: 2, card: makeCard(SPADES, 3) }];
  const hand = [makeCard(SPADES, ACE), makeCard(SPADES, 4), makeCard(HEARTS, 2)];
  const legal = [makeCard(SPADES, ACE), makeCard(SPADES, 4)];
  assert.equal(AI.instinctTrickCard("hearts", hand, legal, trick, new Array(52).fill(0)), makeCard(SPADES, ACE));
});

test("the AI gives its queen away under a higher card", () => {
  const trick = [{ player: 0, card: makeCard(SPADES, KING) }];
  const hand = [makeCard(SPADES, QUEEN), makeCard(SPADES, 4), makeCard(HEARTS, 2)];
  const legal = [makeCard(SPADES, QUEEN), makeCard(SPADES, 4)];
  assert.equal(AI.instinctTrickCard("queens", hand, legal, trick, new Array(52).fill(0)), makeCard(SPADES, QUEEN));
});

test("the style adapts to the game: bold when far behind near the end, steady in the lead", () => {
  const state = Game.createGame({ seed: 3 });
  state.totals = [300, 40, 120, 150];
  state.handIndex = 20;
  const behind = AI.styleFor(state, 0);
  const leading = AI.styleFor(state, 1);
  assert.ok(behind.voids > leading.voids && behind.variety > leading.variety);
  assert.ok(behind.unloadFrom < leading.unloadFrom);
  assert.ok(behind.rivals[1] > behind.rivals[3], "the leader is the main rival");
});

test("the discard: a short suit is only emptied when there is a bad card left to throw later", () => {
  const trick = [{ player: 0, card: makeCard(CLUBS, 5) }];
  const style = { voids: 1, unloadFrom: 12, variety: 1, rivals: [0, 1 / 3, 1 / 3, 1 / 3] };
  // Nothing dangerous to throw later: keep the lone 3 of diamonds, throw the higher spade
  const calm = [makeCard(DIAMONDS, 3), makeCard(SPADES, 10), makeCard(SPADES, 2), makeCard(SPADES, 3)];
  assert.equal(AI.instinctTrickCard("queens", calm, calm, trick, new Array(52).fill(0), { me: 1, stats: noStats(), style }),
    makeCard(SPADES, 10));
  // The queen of spades guarded by small spades: the void in diamonds is worth more now
  const loaded = [makeCard(DIAMONDS, 3), makeCard(SPADES, 9), makeCard(SPADES, QUEEN), makeCard(SPADES, 2)];
  const value = (hand) => AI.voidValue("queens", hand, makeCard(DIAMONDS, 3), new Array(52).fill(0));
  assert.ok(value(loaded) > value(calm) * 3, "a void is worth much more with a queen to throw");
});

test("common sense: in the general, no king on a small card when a small one leaves the trick to others", () => {
  const hand = [makeCard(CLUBS, KING), makeCard(CLUBS, 7), makeCard(DIAMONDS, 6)];
  const state = {
    contract: "general", hands: [[], hand, [], []], playedCards: [makeCard(CLUBS, 4)],
    trick: [{ player: 0, card: makeCard(CLUBS, 4) }], stats: noStats(),
  };
  const legal = [makeCard(CLUBS, KING), makeCard(CLUBS, 7)];
  assert.equal(AI.isOddMove(state, 1, makeCard(CLUBS, KING), legal), true);
  assert.equal(AI.isOddMove(state, 1, makeCard(CLUBS, 7), legal), false);
});

test("the rule of the house: out of the suit, a penalty card always goes", () => {
  // Hearts contract, out of diamonds with my only heart and small clubs: the heart goes
  const hand = [makeCard(HEARTS, 9), makeCard(CLUBS, 2), makeCard(CLUBS, 3), makeCard(SPADES, QUEEN)];
  const state = handInProgress({
    contract: "hearts", me: 1, tricksPlayed: 9, stats: noStats(),
    trick: [{ player: 0, card: makeCard(DIAMONDS, 5) }],
    hands: [
      [makeCard(DIAMONDS, 7), makeCard(DIAMONDS, 9), makeCard(SPADES, 4)],
      hand,
      [makeCard(DIAMONDS, 2), makeCard(CLUBS, 9), makeCard(SPADES, 6), makeCard(HEARTS, 2)],
      [makeCard(DIAMONDS, 3), makeCard(CLUBS, 5), makeCard(SPADES, 8), makeCard(HEARTS, 4)],
    ],
  });
  for (let k = 1; k <= 5; k++) assert.equal(AI.chooseCard(state, { random: Cards.createRng(k) }), makeCard(HEARTS, 9));
});

test("the AI never looks at the others' cards: swapping their hands changes nothing", () => {
  const swapped = (state) => {
    // Same numbers of cards, same known voids (none at the first trick), other cards
    const copy = structuredClone(state);
    const me = state.current;
    const others = [0, 1, 2, 3].filter((p) => p !== me);
    const pool = Cards.shuffle(others.flatMap((p) => state.hands[p]), Cards.createRng(99));
    for (const p of others) copy.hands[p] = pool.splice(0, state.hands[p].length);
    return copy;
  };
  for (const contract of ["tricks", "hearts", "queens", "barbu", "general", "domino"]) {
    for (let seed = 1; seed <= 3; seed++) {
      const state = Game.createGame({ seed });
      Game.startAnnouncing(state);
      assert.deepEqual(
        AI.chooseContract(state, { random: Cards.createRng(seed) }),
        AI.chooseContract(swapped(state), { random: Cards.createRng(seed) }));
      Game.announce(state, contract, contract === "domino" ? 7 : null);
      while (Game.mustPass(state)) Game.passTurn(state); // domino: no 7, the player passes
      const options = () => ({ random: Cards.createRng(seed), rollouts: 300 });
      assert.equal(AI.chooseCard(state, options()), AI.chooseCard(swapped(state), options()), `${contract}, seed ${seed}`);
    }
  }
});

test("a player out of a suit is known to all, whoever it is (you or a computer player)", () => {
  for (let shown = 0; shown < 4; shown++) {
    const state = Game.createGame({ seed: 5 });
    Game.startAnnouncing(state);
    Game.announce(state, "barbu");
    state.excluded[shown] = state.excluded[shown].map((_, card) => Cards.suitOf(card) === HEARTS);
    for (const me of [0, 1, 2, 3].filter((p) => p !== shown)) {
      for (let k = 0; k < 20; k++) {
        const hands = AI.imagineHands(state, me, Cards.createRng(k));
        assert.ok(hands[shown].every((card) => Cards.suitOf(card) !== HEARTS), `player ${me} imagines hearts for ${shown}`);
      }
    }
  }
});

test("slam defence: the only card able to catch the last queen is kept", () => {
  // West (player 3) has three queens; the queen of spades is still out. I hold the ace of
  // spades: on a diamond lead I may not spend it, and I do not lead it either.
  const stats = { tricks: [0, 0, 0, 5], hearts: [0, 0, 0, 0], queens: [0, 0, 0, 3], barbu: -1 };
  const played = new Array(52).fill(0);
  for (const suit of [HEARTS, DIAMONDS, CLUBS]) played[makeCard(suit, QUEEN)] = 1;
  const hand = [makeCard(SPADES, ACE), makeCard(SPADES, 2), makeCard(CLUBS, 6)];
  const lead = AI.instinctTrickCard("queens", hand, hand, [], played, { me: 0, stats });
  assert.notEqual(lead, makeCard(SPADES, ACE));
});

test("slam defence: no third queen thrown to a player who has two", () => {
  const stats = { tricks: [0, 2, 0, 0], hearts: [0, 0, 0, 0], queens: [0, 2, 0, 0], barbu: -1 };
  const trick = [{ player: 1, card: makeCard(DIAMONDS, ACE) }];
  const hand = [makeCard(CLUBS, QUEEN), makeCard(SPADES, 9), makeCard(HEARTS, 4)];
  const card = AI.instinctTrickCard("queens", hand, hand, trick, new Array(52).fill(0), { me: 2, stats });
  assert.notEqual(card, makeCard(CLUBS, QUEEN));
});
