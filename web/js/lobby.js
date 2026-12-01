/*
 * The online lobby: create a table (and get its code) or join one with a code.
 *
 * The host sees who sits at the table, can put computer players on free seats (or take them
 * away), and starts the game when they like: seats still free get a computer player too.
 * Then online.js runs the game.
 *
 * Messages of the lobby, before the game starts:
 *   guest → host  { type: "hello", name, protocol }
 *   host → guest  { type: "lobby", players: [names by seat], robots: [true for computer players], seat }
 *                 { type: "start", seat }  then the game itself
 *                 { type: "refused", reason }  (table full, game started, other version)
 */
(function (root) {
  "use strict";

  const Rules = root.BarbuRules;
  const Net = root.BarbuNet;
  const Names = root.BarbuNames;
  const Dialogs = root.BarbuDialogs;
  const { t } = root.BarbuI18n;
  const { el } = root.BarbuUI;

  /** Changes when the messages between browsers change: older and newer games do not mix. */
  const PROTOCOL = 1;
  const MAX_NAME = 16;
  const SEAT_ORDER = [2, 1, 3]; // the first guest sits opposite the host, like at a real table
  const PUBLIC_URL = "https://mortalhammer92.github.io/Barbu_cardgame/";

  /** Kinds of game offered online: the full game, or one contract only. */
  function gameKinds() {
    return [
      { id: "classic", label: t("setup.classic"), contracts: Rules.CONTRACTS },
      ...Rules.CONTRACTS.map((contract) => ({
        id: contract,
        label: t("online.only", { contract: t(`contract.${contract}`) }),
        contracts: [contract],
      })),
    ];
  }

  function errorText(error) {
    const key = `online.error.${error && error.code}`;
    const text = t(key);
    return text === key ? t("online.error.offline") : text;
  }

  /**
   * Opens the lobby. `context`: { settings, saveSettings, startHosted(game), joined({ connection, seat }) }.
   * `code` pre-fills the code to join (from a shared link).
   */
  function open(context, code = "") {
    const { settings } = context;
    const body = el("div.lobby");
    let cleanup = () => {};
    const handle = Dialogs.openDialog(body, { onClose: () => cleanup() });

    const nameInput = el("input.text-input", {
      type: "text", maxlength: String(MAX_NAME), value: settings.name || "", placeholder: t("player.you"),
    });
    const codeInput = el("input.text-input.code-input", {
      type: "text", maxlength: String(Net.CODE_LENGTH + 2), value: code, placeholder: "ABC12",
      autocomplete: "off", autocapitalize: "characters", spellcheck: "false", "aria-label": t("online.yourCode"),
    });
    const kindSelect = el("select", {}, gameKinds().map((kind) => el("option", { value: kind.id }, kind.label)));
    const message = el("p.form-error", { role: "alert" });

    function myName() {
      const name = nameInput.value.trim().slice(0, MAX_NAME);
      if (name !== settings.name) {
        settings.name = name;
        context.saveSettings();
      }
      return name || t("player.you");
    }

    function busy(text) {
      message.textContent = "";
      body.querySelectorAll("button").forEach((button) => { button.disabled = true; });
      if (text) message.replaceWith(el("p.hint", {}, text));
    }

    function showChoice(error = null) {
      body.replaceChildren(
        el("h2", {}, t("online.title")),
        el("p.subtitle", {}, t("online.intro")),
        el("label.field", {}, el("span", {}, t("setup.you")), nameInput),
        el("div.lobby-choices", {},
          el("section.lobby-choice", {},
            el("h3", {}, t("online.create")),
            el("p.hint", {}, t("online.createHelp")),
            el("label.field", {}, el("span", {}, t("setup.mode")), kindSelect),
            el("button.button.primary", { type: "button", onclick: createTable }, t("online.create"))),
          el("section.lobby-choice", {},
            el("h3", {}, t("online.join")),
            el("p.hint", {}, t("online.joinHelp")),
            codeInput,
            el("button.button.primary", { type: "button", onclick: joinTable }, t("online.join")))),
        el("p.hint.small", {}, t("online.direct")),
        message);
      message.textContent = error ? errorText(error) : "";
      (code ? codeInput : nameInput).focus();
    }

    // -------------------------------------------------------------------------
    // Host
    // -------------------------------------------------------------------------

    async function createTable() {
      const hostName = myName();
      const kind = gameKinds().find((option) => option.id === kindSelect.value);
      busy(t("online.connecting"));
      const seats = [null, null, null, null]; // remote players by seat (0 is the host)
      const robots = [null, null, null, null]; // names of the computer players the host added
      let started = false;
      let room;

      const broadcast = () => seats.forEach((seat, player) => {
        if (seat) seat.connection.send({ type: "lobby", players: seatNames(), robots: robots.map(Boolean), seat: player });
      });
      const seatNames = () => seats.map((seat, player) =>
        (player === 0 ? hostName : seat ? seat.name : robots[player]));
      const isFree = (player) => player !== 0 && !seats[player] && !robots[player];

      /** The host puts a computer player on a free seat, or takes it away (the seat is free again). */
      const addRobot = (player) => {
        [robots[player]] = Names.draw(1, seatNames().filter(Boolean));
        broadcast();
        draw();
      };
      const removeRobot = (player) => {
        robots[player] = null;
        broadcast();
        draw();
      };

      const onGuest = (connection) => {
        let seatIndex = -1;
        connection.onMessage((data) => {
          if (!data || data.type !== "hello" || seatIndex !== -1) return;
          const refuse = (reason) => { connection.send({ type: "refused", reason }); setTimeout(() => connection.close(), 500); };
          if (data.protocol !== PROTOCOL) return refuse("version");
          if (started) return refuse("started");
          seatIndex = SEAT_ORDER.find(isFree);
          if (seatIndex === undefined) { seatIndex = -1; return refuse("full"); }
          const name = String(data.name || "").trim().slice(0, MAX_NAME) || t("setup.seat", { n: seatIndex });
          seats[seatIndex] = { name, connection, ready: false };
          root.BarbuUI.toast(t("online.joined", { name }));
          broadcast();
          return draw();
        });
        connection.onClose(() => {
          if (started || seatIndex === -1) return;
          seats[seatIndex] = null;
          broadcast();
          draw();
        });
      };

      try {
        room = await Net.host(onGuest);
      } catch (error) {
        showChoice(error);
        return;
      }
      cleanup = () => {
        if (started) return;
        seats.forEach((seat) => seat && seat.connection.close());
        room.close();
      };

      // Always the public online version: it opens on any phone or computer, even without the app
      const link = `${PUBLIC_URL}?join=${room.code}`;
      function draw() {
        body.replaceChildren(
          el("h2", {}, t("online.title")),
          el("p.subtitle", {}, kind.label),
          el("div.table-code", {}, el("span", {}, t("online.yourCode")), el("strong", {}, room.code)),
          el("p.hint", {}, t("online.shareHelp")),
          el("button.button.small", { type: "button", onclick: () => copy(link) }, t("online.copyLink")),
          el("h3.section-title", {}, t("online.players")),
          el("ul.lobby-seats", {}, [0, ...SEAT_ORDER].map((player) => {
            if (player === 0) {
              return el("li.taken", {}, el("strong", {}, hostName), el("span.tag", {}, `${t("online.hostTag")} · ${t("online.youTag")}`));
            }
            if (seats[player]) return el("li.taken", {}, el("strong", {}, seats[player].name));
            if (robots[player]) {
              return el("li.taken.robot", {}, el("strong", {}, robots[player]), el("span.tag", {}, t("online.aiTag")),
                el("button.button.small.seat-action", { type: "button", onclick: () => removeRobot(player) }, t("online.removeAi")));
            }
            return el("li", {}, el("span.free", {}, t("online.freeSeat")),
              el("button.button.small.seat-action", { type: "button", onclick: () => addRobot(player) }, t("online.addAi")));
          })),
          el("p.hint.small", {}, t("online.freeSeatsHelp")),
          el("div.dialog-actions", {},
            el("button.button", { type: "button", onclick: () => handle.close() }, t("online.close")),
            el("button.button.primary", { type: "button", onclick: start }, t("online.start"))));
      }

      function start() {
        started = true;
        // Seats still free get a computer player too
        const fill = Names.draw(3, seatNames().filter(Boolean));
        const names = seatNames().map((name, player) => name || fill[player - 1]);
        seats.forEach((seat, player) => seat && seat.connection.send({ type: "start", seat: player }));
        handle.remove();
        context.startHosted({ room, seats, names, contracts: kind.contracts, rounds: 1 });
      }

      draw();
    }

    function copy(text) {
      const done = () => root.BarbuUI.toast(t("online.copied"));
      if (root.navigator.clipboard) root.navigator.clipboard.writeText(text).then(done, () => {});
    }

    // -------------------------------------------------------------------------
    // Guest
    // -------------------------------------------------------------------------

    async function joinTable() {
      const tableCode = Net.cleanCode(codeInput.value);
      if (tableCode.length !== Net.CODE_LENGTH) {
        message.textContent = t("online.error.noRoom");
        return;
      }
      const name = myName();
      busy(t("online.connecting"));
      let connection;
      try {
        connection = await Net.join(tableCode);
      } catch (error) {
        showChoice(error);
        return;
      }
      let started = false;
      cleanup = () => { if (!started) connection.close(); };
      connection.onMessage((data) => {
        if (!data || started) return;
        if (data.type === "lobby") drawWaiting(data.players, data.seat, data.robots || []);
        if (data.type === "refused") {
          cleanup();
          showChoice({ code: data.reason });
        }
        if (data.type === "start") {
          started = true;
          handle.remove();
          context.joined({ connection, seat: data.seat });
        }
      });
      connection.onClose(() => { if (!started) showChoice({ code: "noRoom" }); });
      connection.send({ type: "hello", name, protocol: PROTOCOL });

      function drawWaiting(players, mySeat, robots) {
        body.replaceChildren(
          el("h2", {}, t("online.title")),
          el("div.table-code", {}, el("span", {}, t("online.yourCode")), el("strong", {}, tableCode)),
          el("p.subtitle", {}, t("online.waitingStart")),
          el("ul.lobby-seats", {}, [0, ...SEAT_ORDER].map((player) => el(`li${players[player] ? ".taken" : ""}`, {},
            players[player]
              ? [el("strong", {}, players[player]),
                player === 0 ? el("span.tag", {}, t("online.hostTag")) : null,
                robots[player] ? el("span.tag", {}, t("online.aiTag")) : null,
                player === mySeat ? el("span.tag", {}, t("online.youTag")) : null]
              : el("span.free", {}, t("online.freeSeat"))))),
          el("div.dialog-actions", {}, el("button.button", { type: "button", onclick: () => handle.close() }, t("online.leave"))));
      }
    }

    showChoice();
  }

  root.BarbuLobby = { open, PROTOCOL };
})(window);
