// Tests of the online views: each player sees the game from their own seat, without the others' cards.
const test = require("node:test");
const assert = require("node:assert/strict");

const Game = require("../web/js/game.js");
const AI = require("../web/js/ai.js");
const Seats = require("../web/js/seats.js");

function gameInProgress() {
  const state = Game.createGame({ seed: 9, names: ["Host", "Ana", "Bob", "Cy"], firstAnnouncer: 1 });
  Game.startAnnouncing(state);
  Game.announce(state, "queens");
  for (let i = 0; i < 6; i++) {
    if (state.phase === "trickEnd") Game.collectTrick(state);
    Game.playCard(state, Game.legalCards(state)[0]);
  }
  return state;
}

test("a player sees themself at the bottom of the table (seat 0)", () => {
  const state = gameInProgress();
  for (let seat = 0; seat < 4; seat++) {
    const view = Seats.viewFor(state, seat);
    assert.equal(view.names[0], state.names[seat]);
    assert.deepEqual(view.hands[0], state.hands[seat]);
    assert.equal(view.announcer, Seats.toView(state.announcer, seat));
    assert.equal(view.current, Seats.toView(state.current, seat));
    assert.equal(view.totals[1], state.totals[(seat + 1) % 4]);
    assert.equal(view.seat, seat);
  }
});

test("the other players' cards never leave the host: only how many they hold", () => {
  const state = gameInProgress();
  const view = Seats.viewFor(state, 2);
  for (const player of [1, 2, 3]) {
    assert.equal(view.hands[player].length, state.hands[Seats.fromView(player, 2)].length);
    assert.ok(view.hands[player].every((card) => card === Seats.HIDDEN));
  }
});

test("cards on the table keep who played them, turned to the viewer's seat", () => {
  const state = gameInProgress();
  const view = Seats.viewFor(state, 3);
  view.trick.forEach((play, i) => {
    assert.equal(play.card, state.trick[i].card);
    assert.equal(Seats.fromView(play.player, 3), state.trick[i].player);
  });
});

test("seat turning goes there and back", () => {
  for (let seat = 0; seat < 4; seat++) {
    for (let player = 0; player < 4; player++) assert.equal(Seats.fromView(Seats.toView(player, seat), seat), player);
  }
  assert.equal(Seats.toView(-1, 2), -1); // "nobody" (the barbu not taken yet) stays nobody
});

test("the coach can still think on a view: hidden cards are imagined like the AI does", () => {
  const state = gameInProgress();
  const seat = state.current;
  const view = Seats.viewFor(state, seat);
  const card = AI.chooseCard(view, { rollouts: 60 });
  assert.ok(Game.legalCards(state).includes(card));
});
