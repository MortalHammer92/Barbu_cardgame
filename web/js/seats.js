/*
 * Online games: what each player is allowed to see, from their own seat.
 *
 * The host's browser keeps the real game. Every player's screen draws itself at the bottom
 * of the table (seat 0), so each one receives the game turned around to their seat, with the
 * other players' cards hidden: a hidden card is -1, only how many cards each player holds is known.
 * Nothing secret ever leaves the host's browser, so looking into the page cannot reveal a hand.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BarbuSeats = factory();
})(this, function () {
  "use strict";

  const HIDDEN = -1;

  /** Seat `player` of the real game, as seen from `seat` (who sees themself as 0). */
  function toView(player, seat) {
    return player < 0 ? player : (player - seat + 4) % 4;
  }

  /** Seat `player` of a view made for `seat`, back in the real game. */
  function fromView(player, seat) {
    return player < 0 ? player : (player + seat) % 4;
  }

  /** A per-player list (one entry per seat) turned around so that `seat` comes first. */
  function turn(list, seat) {
    return [0, 1, 2, 3].map((viewPlayer) => list[fromView(viewPlayer, seat)]);
  }

  /** The game as the player at `seat` may see it. */
  function viewFor(state, seat) {
    const view = JSON.parse(JSON.stringify(state));
    const at = (player) => toView(player, seat);
    const plays = (trick) => trick.map((play) => ({ player: at(play.player), card: play.card }));

    view.hands = turn(state.hands, seat).map((cards, player) => (player === 0 ? cards.slice() : cards.map(() => HIDDEN)));
    for (const key of ["names", "totals", "used", "taken", "excluded"]) {
      if (Array.isArray(state[key])) view[key] = turn(state[key], seat);
    }
    if (state.handPoints) view.handPoints = turn(state.handPoints, seat);
    view.stats = {
      tricks: turn(state.stats.tricks, seat),
      hearts: turn(state.stats.hearts, seat),
      queens: turn(state.stats.queens, seat),
      barbu: at(state.stats.barbu),
    };
    for (const key of ["announcer", "current", "leader", "firstAnnouncer"]) {
      if (typeof state[key] === "number") view[key] = at(state[key]);
    }
    view.trick = plays(state.trick);
    if (state.lastTrick) view.lastTrick = { plays: plays(state.lastTrick.plays), winner: at(state.lastTrick.winner) };
    view.finishOrder = state.finishOrder.map(at);
    view.history = state.history.map((hand) => ({ ...hand, announcer: at(hand.announcer), points: turn(hand.points, seat) }));
    view.seat = seat; // so the guest knows where it really sits
    return view;
  }

  return { HIDDEN, toView, fromView, turn, viewFor };
});
