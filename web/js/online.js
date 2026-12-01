/*
 * Online games: the host's side and the guests' side of a table.
 * The lobby is in lobby.js, the connections in net.js, the per-seat views in seats.js.
 *
 * The host's browser keeps the real game and runs it with the usual game loop of app.js;
 * the computer players fill the empty seats. After every change it sends each guest the game
 * seen from their seat, with what just happened (an "event"), and the guest's screen shows it
 * with the same animations. A guest's clicks are sent to the host, who checks and plays them.
 *
 * app.online is null offline, otherwise:
 *   host:  { role: "host", room, seats: [null, { name, connection, ready } or null, …] }
 *   guest: { role: "guest", connection, seat, waiting }
 *
 * Messages during the game:
 *   host → guest  { type: "state", view, event }   event.kind: sorting, announcing, announced,
 *                                                   played, passed, collecting, collected, gameOver
 *   guest → host  { type: "ready" | "reorder" | "announce" | "play" | "pass", … }
 */
(function (root) {
  "use strict";

  const Rules = root.BarbuRules;
  const Game = root.BarbuGame;
  const Seats = root.BarbuSeats;
  const UI = root.BarbuUI;
  const Dialogs = root.BarbuDialogs;
  const { t } = root.BarbuI18n;
  const { byId } = UI;

  const HUMAN = 0;

  /**
   * Online play for the game `app`. `table` gives the functions of app.js the online side
   * needs (drawing, the game loop, playing a card…): see the call in app.js.
   */
  function create(app, table) {
    function isGuest() {
      return Boolean(app.online && app.online.role === "guest");
    }

    /** The remote player sitting at `player` (host only), or null. */
    function remoteSeat(player) {
      return app.online && app.online.role === "host" ? app.online.seats[player] || null : null;
    }

    function remoteSeats() {
      return app.online && app.online.role === "host" ? app.online.seats.filter(Boolean) : [];
    }

    function sendToHost(message) {
      if (!app.online || !app.online.connection) return;
      // A move waits for the host's answer: no second click meanwhile
      if (["play", "pass", "announce"].includes(message.type)) app.online.waiting = true;
      app.online.connection.send(message);
    }

    /** Turns the player numbers of an event to a guest's point of view. */
    function eventFor(event, seat) {
      const at = (player) => Seats.toView(player, seat);
      const copy = { ...event };
      if (typeof copy.player === "number") copy.player = at(copy.player);
      if (typeof copy.winner === "number") copy.winner = at(copy.winner);
      if (copy.events) {
        copy.events = copy.events.map((inner) => {
          const turned = { ...inner };
          if (typeof turned.player === "number") turned.player = at(turned.player);
          if (typeof turned.winner === "number") turned.winner = at(turned.winner);
          return turned;
        });
      }
      return copy;
    }

    /** Host: every guest gets the game from their seat, and what just happened. */
    function share(event) {
      if (!app.online || app.online.role !== "host" || !app.state) return;
      app.online.seats.forEach((seat, player) => {
        if (seat) seat.connection.send({ type: "state", view: Seats.viewFor(app.state, player), event: eventFor(event, player) });
      });
    }

    /** Host: starts the game of the lobby. `seats[player]` is a remote player, or null for the AI. */
    function startHosted({ room, seats, names: seatNames, contracts, rounds }) {
      table.cancelPending();
      Dialogs.closeAllDialogs();
      app.online = { role: "host", room, seats };
      app.practice = false;
      app.log = [];
      app.state = Game.createGame({ firstAnnouncer: Math.floor(Math.random() * 4), names: seatNames, contracts, rounds });
      seats.forEach((seat, player) => {
        if (!seat) return;
        seat.connection.onMessage((message) => onGuestMessage(player, message));
        seat.connection.onClose(() => guestLeft(player));
      });
      table.sortHumanHand();
      byId("home").hidden = true;
      table.applyLook();
      table.advance();
    }

    /** Host: a guest's move, checked before it is played. */
    function onGuestMessage(player, message) {
      const state = app.state;
      if (!state || !remoteSeat(player) || !message) return;
      try {
        if (message.type === "ready") {
          remoteSeat(player).ready = true;
          if (app.sorting) app.sorting.check();
        } else if (message.type === "reorder" && Array.isArray(message.order)) {
          Game.reorderHand(state, player, message.order);
          table.save();
        } else if (message.type === "announce" && state.phase === "announcing" && state.announcer === player) {
          table.announce(message.contract, message.rank);
        } else if (message.type === "play" && state.phase === "playing" && state.current === player &&
                   Game.legalCards(state).includes(message.card)) {
          table.playCard(message.card);
        } else if (message.type === "pass" && state.phase === "playing" && state.current === player && Game.mustPass(state)) {
          table.passTurn();
        }
      } catch (error) {
        console.warn("Move refused", message, error); // a late or doubled click: nothing happens
      }
    }

    /** Host: a guest left (closed the page, lost the connection). The AI takes their seat. */
    function guestLeft(player) {
      const seat = remoteSeat(player);
      if (!seat) return;
      app.online.seats[player] = null;
      UI.toast(t("online.left", { name: seat.name }), "warn");
      table.addLog(t("online.left", { name: seat.name }));
      const state = app.state;
      if (!state) return;
      if (app.sorting) app.sorting.check();
      const waitingForThem = (state.phase === "playing" && state.current === player) ||
        (state.phase === "announcing" && state.announcer === player);
      if (waitingForThem) table.advance();
    }

    /** Guest: joined a table. The host's messages now drive the screen. */
    function join({ connection, seat }) {
      table.cancelPending();
      Dialogs.closeAllDialogs();
      app.online = { role: "guest", connection, seat };
      app.practice = false;
      app.log = [];
      connection.onMessage((message) => {
        if (message && message.type === "state") onHostState(message.view, message.event);
      });
      connection.onClose(() => {
        if (!app.online || app.online.connection !== connection) return;
        app.online = null;
        app.state = null;
        table.showHome();
        Dialogs.confirmDialog(t("online.hostLeft"), () => {});
      });
    }

    /** Guest: keeps the order the player gave to their cards (the host's copy may be a step behind). */
    function keepMyOrder(view) {
      if (!app.state || !app.state.hands) return;
      const mine = app.state.hands[HUMAN].filter((card) => view.hands[HUMAN].includes(card));
      const fresh = view.hands[HUMAN].filter((card) => !mine.includes(card));
      view.hands[HUMAN] = mine.concat(fresh);
    }

    /** Guest: the host sent the game as it is now, and what just happened. */
    function onHostState(view, event) {
      if (!isGuest()) return;
      app.online.waiting = false;
      if (event.kind !== "sorting") keepMyOrder(view);
      app.state = view;
      byId("home").hidden = true;
      UI.showCoach(null);
      app.suggestion = null;
      switch (event.kind) {
        case "sorting":
          table.cancelPending();
          Dialogs.closeAllDialogs();
          UI.clearCounting();
          return guestSorting(event.sortTime);
        case "announced":
          return table.presentAnnounce(event.contract, event.rank, event.events, guestNext);
        case "played":
          table.presentPlay(event.player, event.card, event.before, null, event.events);
          return guestNext();
        case "passed":
          UI.setStatus("");
          table.showEvents(event.events);
          table.render();
          return guestNext();
        case "collecting":
          return table.sweepTrick(event.winner, () => {});
        case "collected":
          table.presentCollected(event.winner, event.events);
          return guestNext();
        default: // "announcing", "gameOver", or joining a game in progress
          table.render();
          return guestNext();
      }
    }

    /** Guest: what the screen waits for now. */
    function guestNext() {
      const state = app.state;
      switch (state.phase) {
        case "announcing":
          if (state.announcer === HUMAN) return table.askHumanContract();
          table.render();
          return UI.setStatus(t("announce.thinking", { name: table.names()[state.announcer] }));
        case "playing":
          if (state.current === HUMAN) return table.waitForHuman();
          table.render();
          return UI.setStatus(t("turn.waiting", { name: table.names()[state.current] }));
        case "trickEnd":
          return table.showTrickWinner(Rules.winningPlay(state.trick).player);
        case "handOver":
          return table.showHandSummary();
        case "gameOver":
          return table.showGameOver();
        default:
          return table.render();
      }
    }

    /** Guest: a new hand. The countdown is shown here; the host starts when everybody is ready. */
    function guestSorting(sortTime) {
      byId("hand").replaceChildren();
      table.sortHumanHand();
      table.render();
      table.showDeal(() => guestSortingTime(sortTime));
    }

    function guestSortingTime(sortTime) {
      const total = sortTime || app.settings.sortTime;
      const endsAt = Date.now() + total * 1000;
      let ready = false;
      const update = UI.sortingPanel({
        secondsLeft: total,
        totalSeconds: total,
        onSort: () => { table.sortHumanHand(); table.renderHand(); },
        onReady: () => {
          ready = true;
          sendToHost({ type: "ready" });
          byId("banner").replaceChildren();
          UI.setStatus(t("online.waitingOthers"));
        },
      });
      app.sorting = {
        interval: setInterval(() => {
          const left = (endsAt - Date.now()) / 1000;
          if (!ready) update(Math.max(0, left));
        }, 250),
      };
    }

    /** Leaving an online table (back to the menu): the connections are closed. */
    function leave() {
      const online = app.online;
      if (!online) return;
      app.online = null;
      if (online.role === "guest") online.connection.close();
      else {
        for (const seat of online.seats) if (seat) seat.connection.close();
        if (online.room) online.room.close();
      }
    }

    return { isGuest, remoteSeat, remoteSeats, sendToHost, share, startHosted, join, leave };
  }

  root.BarbuOnline = { create };
})(window);
