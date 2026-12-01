/*
 * The windows that open over the table: score sheet (with its chart), rules, contract choice,
 * end of hand, end of game, last trick, and small confirmations.
 * Every window closes with Escape or a click outside it (when it may be closed).
 */
(function (root) {
  "use strict";

  const Cards = root.BarbuCards;
  const Rules = root.BarbuRules;
  const Game = root.BarbuGame;
  const UI = root.BarbuUI;
  const { t } = root.BarbuI18n;
  const { el, byId, richText, cardElement, rankLabel, avatar, SEAT_COLORS } = UI;

  // ---------------------------------------------------------------------------
  // Score sheet: how the totals evolved, and every hand already played
  // ---------------------------------------------------------------------------

  const SVG_NS = "http://www.w3.org/2000/svg";

  function svg(tag, attributes = {}, ...children) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    for (const child of children) node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    return node;
  }

  /** Line chart of each player's total after every hand. */
  function totalsChart(state, names) {
    const width = 900;
    const height = 280;
    const pad = { left: 52, right: 90, top: 16, bottom: 30 };
    const series = [0, 1, 2, 3].map((player) => {
      let total = 0;
      return [0, ...state.history.map((hand) => (total += hand.points[player]))];
    });
    const values = series.flat();
    let low = Math.min(0, ...values);
    let high = Math.max(10, ...values);
    const margin = (high - low) * 0.08;
    low -= margin;
    high += margin;
    const hands = Game.handsInGame(state);
    const x = (i) => pad.left + (i / hands) * (width - pad.left - pad.right);
    const y = (v) => pad.top + (1 - (v - low) / (high - low)) * (height - pad.top - pad.bottom);

    const chart = svg("svg", { viewBox: `0 0 ${width} ${height}`, class: "chart" });
    // Horizontal guides with their values
    const step = niceStep((high - low) / 5);
    for (let v = Math.ceil(low / step) * step; v <= high; v += step) {
      chart.append(svg("line", { x1: pad.left, x2: width - pad.right, y1: y(v), y2: y(v), class: v === 0 ? "zero" : "guide" }));
      chart.append(svg("text", { x: pad.left - 8, y: y(v) + 4, class: "axis", "text-anchor": "end" }, v));
    }
    // Hand numbers along the bottom
    for (let i = 0; i <= hands; i += 4) {
      chart.append(svg("text", { x: x(i), y: height - 8, class: "axis", "text-anchor": "middle" }, i));
    }
    // One line per player, with their name at the end
    const ends = series.map((points) => points[points.length - 1]);
    const labelY = spreadLabels(ends.map(y), 16);
    series.forEach((points, player) => {
      const color = SEAT_COLORS[player];
      chart.append(svg("polyline", { points: points.map((v, i) => `${x(i)},${y(v)}`).join(" "), stroke: color, class: "series" }));
      points.forEach((v, i) => { if (i > 0) chart.append(svg("circle", { cx: x(i), cy: y(v), r: 3.2, fill: color })); });
      const lastX = x(points.length - 1);
      chart.append(svg("text", { x: lastX + 10, y: labelY[player] + 4, fill: color, class: "label" }, `${names[player]} ${ends[player]}`));
    });
    return chart;
  }

  function niceStep(raw) {
    const power = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1))));
    for (const factor of [1, 2, 2.5, 5, 10]) if (power * factor >= raw) return power * factor;
    return power * 10;
  }

  /** Moves labels apart so that names at the end of close lines do not overlap. */
  function spreadLabels(positions, gap) {
    const order = positions.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
    for (let i = 1; i < order.length; i++) {
      if (order[i].value - order[i - 1].value < gap) order[i].value = order[i - 1].value + gap;
    }
    const result = [];
    for (const item of order) result[item.index] = item.value;
    return result;
  }

  function scoresheetDialog(state, names) {
    const pointsCell = (value) => el(`td.num.points${value > 0 ? ".bad" : value < 0 ? ".good" : ""}`, {}, value > 0 ? `+${value}` : value);
    const contractName = (hand) => (hand.contract === "domino"
      ? t("top.dominoAt", { rank: rankLabel(hand.dominoStart) })
      : t(`contract.${hand.contract}`));

    // Which contract each player has already announced, and in which hand(s)
    const contracts = Game.modeOf(state).contracts;
    const grid = el("table.summary-table.grid", {},
      el("thead", {}, el("tr", {}, el("th", {}, ""), contracts.map((contract) => el("th", {}, t(`short.${contract}`))))),
      el("tbody", {}, [0, 1, 2, 3].map((player) => el("tr", {},
        el("td", {}, el("div.who", {}, avatar(player, names), names[player])),
        contracts.map((contract) => {
          const hands = state.history.filter((h) => h.announcer === player && h.contract === contract);
          return el(`td.cell${hands.length ? ".done" : ""}`, {},
            hands.length ? `${t("sheet.hand")} ${hands.map((h) => h.handIndex + 1).join(", ")}` : "—");
        })))));

    const history = state.history.length === 0
      ? el("p.hint", {}, t("sheet.empty"))
      : el("table.summary-table.history", {},
        el("thead", {}, el("tr", {},
          el("th", {}, "#"), el("th", {}, t("sheet.announcer")), el("th", {}, t("sheet.contract")),
          [0, 1, 2, 3].map((player) => el("th.num", {}, names[player])))),
        el("tbody", {}, state.history.slice().reverse().map((hand) => el("tr", {},
          el("td", {}, hand.handIndex + 1),
          el("td", {}, names[hand.announcer]),
          el("td", {}, contractName(hand)),
          hand.points.map(pointsCell)))),
        el("tfoot", {}, el("tr", {},
          el("td", {}, ""), el("td", {}, ""), el("td", {}, t("summary.total")),
          state.totals.map((total) => el("td.num", {}, total)))));

    const handle = openDialog([
      el("h2", {}, t("sheet.title")),
      el("h3.section-title", {}, t("sheet.chart")),
      totalsChart(state, names),
      el("h3.section-title", {}, t("sheet.contracts")),
      grid,
      el("h3.section-title", {}, t("sheet.history")),
      history,
      el("div.dialog-actions", {}, el("button.button.primary", { type: "button", onclick: () => handle.close() }, t("settings.close"))),
    ], { wide: true, onClose: () => {} });
    return handle;
  }

  // ---------------------------------------------------------------------------
  // Dialogs
  // ---------------------------------------------------------------------------

  /**
   * Opens a window over the table. With `onClose`, the window can be closed by the player
   * (click outside, or Escape); without it, the player must answer it.
   */
  function openDialog(content, { light = false, wide = false, onClose = null } = {}) {
    const dialog = el(`div.dialog${wide ? ".wide" : ""}`, { role: "dialog", "aria-modal": "true", tabindex: "-1" }, content);
    const backdrop = el(`div.backdrop${light ? ".light" : ""}`, {}, dialog);
    const previousFocus = document.activeElement;
    if (onClose) {
      backdrop.addEventListener("click", (event) => { if (event.target === backdrop) close(); });
      backdrop.closeDialog = close; // used by Escape
      // A cross in the corner: the obvious way back
      dialog.prepend(el("button.dialog-close", {
        type: "button", "aria-label": t("settings.close"), title: t("settings.close"), onclick: () => close(),
      }, "✕"));
    }
    const title = dialog.querySelector("h2");
    if (title) {
      title.id = `dialog-title-${Date.now()}`;
      dialog.setAttribute("aria-labelledby", title.id);
    }
    function remove() {
      backdrop.remove();
      if (previousFocus && previousFocus.isConnected) previousFocus.focus();
    }
    function close() {
      remove();
      if (onClose) onClose();
    }
    byId("modal-root").append(backdrop);
    // Keyboard users land in the window: on its main button, or on the window itself
    const button = dialog.querySelector(".dialog-actions .primary, .dialog-actions button, button:not(.dialog-close)");
    (button || dialog).focus({ preventScroll: true });
    return { close, dialog, remove };
  }

  // Escape closes the window on top, when the player is allowed to close it
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const backdrops = byId("modal-root").children;
    const top = backdrops[backdrops.length - 1];
    if (top && top.closeDialog) {
      event.preventDefault();
      top.closeDialog();
    }
  });

  function closeAllDialogs() {
    byId("modal-root").replaceChildren();
  }

  /** The rules of the game, on one page, in the player's language. */
  function rulesDialog({ onTutorial }) {
    const section = (key) => [el("h3.rules-heading", {}, t(`rules.${key}.title`)), el("div", { html: richText(t(`rules.${key}.body`)) })];
    const table = el("table.summary-table.rules-table", {},
      el("thead", {}, el("tr", {},
        el("th", {}, t("rules.column.contract")), el("th", {}, t("rules.column.points")), el("th", {}, t("rules.column.end")))),
      el("tbody", {}, Rules.CONTRACTS.map((contract) => el("tr", {},
        el("td", {}, el("strong", {}, t(`contract.${contract}`))),
        el("td", {}, t(`rule.${contract}`)),
        el("td", {}, t(`rules.stop.${contract}`))))));
    const handle = openDialog([
      el("h2", {}, t("rules.title")),
      el("div.rules", {},
        el("div.rules-intro", { html: richText(t("rules.name")) }),
        section("setup"),
        section("hand"),
        section("play"),
        el("h3.rules-heading", {}, t("rules.contracts.title")),
        table,
        el("div", { html: richText(t("rules.contracts.body")) }),
        section("domino"),
        section("end"),
        section("house")),
      el("div.dialog-actions", {},
        el("button.button", { type: "button", onclick: () => { handle.remove(); onTutorial(); } }, t("rules.openTutorial")),
        el("button.button.primary", { type: "button", onclick: () => handle.close() }, t("settings.close"))),
    ], { wide: true, onClose: () => {} });
    return handle;
  }

  /** A yes/no question inside the app (browser pop-ups may be blocked). */
  function confirmDialog(text, onYes) {
    const handle = openDialog([
      el("p", { style: { fontSize: "17px", margin: "4px 0 0" } }, text),
      el("div.dialog-actions", {},
        el("button.button", { type: "button", onclick: () => handle.close() }, t("confirm.no")),
        el("button.button.primary", { type: "button", onclick: () => { handle.remove(); onYes(); } }, t("confirm.yes"))),
    ], { onClose: () => {} });
    return handle;
  }

  /** The announcer (the player) chooses a contract, then a starting rank for the domino. */
  function contractDialog({ available, recommended, recommendedRank, onChoose }) {
    const body = el("div");
    const handle = openDialog(body, { light: true });

    function showContracts() {
      body.replaceChildren(
        el("h2", {}, t("announce.title")),
        el("p.subtitle", {}, t("announce.subtitle")),
        el("div.contract-grid", {}, Rules.CONTRACTS.map((contract) => {
          const free = available.includes(contract);
          return el("button.contract-button", {
            type: "button",
            disabled: !free,
            onclick: () => (contract === "domino" ? showRanks() : choose(contract, null)),
          },
          recommended === contract ? el("span.badge", {}, t("announce.recommended")) : null,
          el("strong", {}, t(`contract.${contract}`)),
          el("span", {}, free ? t(`rule.${contract}`) : t("announce.used")));
        })));
    }

    function showRanks() {
      body.replaceChildren(
        el("h2", {}, t("announce.dominoTitle")),
        el("p.subtitle", {}, t("announce.dominoHelp")),
        el("div.rank-grid", {}, Cards.RANKS.map((rank) =>
          el(`button.rank-button${recommendedRank === rank ? ".recommended" : ""}`, { type: "button", onclick: () => choose("domino", rank) }, rankLabel(rank)))),
        el("div.dialog-actions", {}, el("button.button", { type: "button", onclick: showContracts }, t("announce.back"))));
    }

    function choose(contract, rank) {
      handle.remove();
      onChoose(contract, rank);
    }

    showContracts();
    return handle;
  }

  /** End of a hand: tricks turned over, cards counted, points of the hand and totals. */
  /** End of a hand. Online guests get `waiting` (a message) instead of the button: the host deals. */
  function handSummaryDialog(state, names, { isLast, onNext, waiting = null }) {
    const isDomino = state.contract === "domino";
    const rows = [0, 1, 2, 3].map((player) => {
      const points = state.handPoints[player];
      let detail;
      if (isDomino) {
        const place = state.finishOrder.indexOf(player);
        detail = el("span", {}, t("places")[place]);
      } else {
        const taken = state.taken[player];
        const tricks = taken.length / 4;
        const counted = state.contract === "tricks" ? [] : taken.filter((card) => Rules.isPenaltyCard(state.contract, card));
        const slam = points < 0;
        detail = el("div.taken-cards", {},
          counted.map((card, i) => {
            const node = cardElement(card);
            node.style.animationDelay = `${i * 40}ms`;
            return node;
          }),
          el("span.taken-note", {}, tricks === 0 ? t("summary.none") : tricks === 1 ? t("summary.oneTrick") : t("summary.tricks", { n: tricks })),
          slam ? el("span.slam", {}, t("summary.slam")) : null);
      }
      return el("tr", {},
        el("td", {}, el("div.who", {}, avatar(player, names), names[player])),
        el("td", {}, detail),
        el(`td.num.points${points > 0 ? ".bad" : points < 0 ? ".good" : ""}`, {}, points > 0 ? `+${points}` : points),
        el("td.num", {}, state.totals[player]));
    });

    const title = isDomino ? t("top.dominoAt", { rank: rankLabel(state.dominoStart) }) : t(`contract.${state.contract}`);
    const handle = openDialog([
      el("h2", {}, t("summary.title")),
      el("p.subtitle", {}, isDomino ? title : `${title} — ${t("summary.reveal")}`),
      el("table.summary-table", {},
        el("thead", {}, el("tr", {},
          el("th", {}, ""), el("th", {}, isDomino ? "" : t("summary.taken")),
          el("th.num", {}, t("summary.hand")), el("th.num", {}, t("summary.total")))),
        el("tbody", {}, rows)),
      el("div.dialog-actions", {},
        waiting
          ? el("p.hint", {}, waiting)
          : el("button.button.primary", { type: "button", onclick: () => { handle.remove(); onNext(); } },
            isLast ? t("summary.final") : t("summary.next"))),
    ], { wide: true });
    return handle;
  }

  function gameOverDialog(state, names, ranking, { onAgain, onHome }) {
    const winner = ranking[0];
    const handle = openDialog([
      el("h2", {}, t("over.title")),
      el("p.subtitle", {}, winner === 0 ? t("over.you") : t("over.winner", { name: names[winner] })),
      el("div.podium", {}, ranking.map((player, place) => el("div.podium-row", {},
        el("span.place", {}, t("places")[place]),
        avatar(player, names),
        el("span", {}, names[player]),
        el("strong", {}, t("over.points", { n: state.totals[player] }))))),
      el("h3.section-title", {}, t("sheet.chart")),
      totalsChart(state, names),
      el("div.dialog-actions", {},
        el("button.button", { type: "button", onclick: () => { handle.remove(); onHome(); } }, t("menu.home")),
        onAgain ? el("button.button.primary", { type: "button", onclick: () => { handle.remove(); onAgain(); } }, t("over.again")) : null),
    ]);
    return handle;
  }

  function lastTrickDialog(state, names) {
    const { plays, winner } = state.lastTrick;
    const handle = openDialog([
      el("h2", {}, t("top.lastTrick")),
      el("div.last-trick", {}, plays.map((play) =>
        el(`figure${play.player === winner ? ".winner" : ""}`, {}, cardElement(play.card), el("figcaption", {}, names[play.player])))),
      el("div.dialog-actions", {}, el("button.button", { type: "button", onclick: () => handle.close() }, t("settings.close"))),
    ], { onClose: () => {} });
    return handle;
  }

  /** Finished games, most recent first. `onView(entry)` opens a game's score sheet. */
  function historyDialog(entries, { onView, onClear }) {
    const body = el("div");
    const handle = openDialog(body, { wide: true, onClose: () => {} });
    const dateFormat = new Intl.DateTimeFormat(root.BarbuI18n.getLanguage(), { dateStyle: "medium", timeStyle: "short" });
    const kind = (mode) => (mode.contracts.length === Rules.CONTRACTS.length && mode.rounds === 1
      ? t("setup.classic")
      : mode.contracts.map((contract) => t(`short.${contract}`)).join(" + ") + (mode.rounds > 1 ? ` ×${mode.rounds}` : ""));
    const placeOf = (entry, player) => entry.totals.filter((total) => total < entry.totals[player]).length;

    function draw() {
      const wins = entries.filter((entry) => placeOf(entry, 0) === 0).length;
      const average = entries.length ? Math.round(entries.reduce((sum, entry) => sum + entry.totals[0], 0) / entries.length) : 0;
      body.replaceChildren(
        el("h2", {}, t("history.title")),
        entries.length === 0 ? el("p.hint", {}, t("history.empty")) : el("div", {},
          el("p.subtitle", {}, t("history.stats", { games: entries.length, wins, average })),
          el("div.history-scroll", {}, el("table.summary-table.history-games", {},
            el("thead", {}, el("tr", {},
              el("th", {}, t("history.date")), el("th", {}, t("history.game")), el("th", {}, t("history.winner")),
              el("th.num", {}, t("history.place")), el("th.num", {}, t("history.points")), el("th", {}, ""))),
            el("tbody", {}, entries.map((entry) => {
              const winner = [0, 1, 2, 3].find((player) => placeOf(entry, player) === 0);
              const place = placeOf(entry, 0);
              return el(`tr${place === 0 ? ".won" : ""}`, {},
                el("td", {}, dateFormat.format(new Date(entry.date))),
                el("td", {}, kind(entry.mode)),
                el("td", {}, entry.names[winner]),
                el("td.num", {}, t("places")[place]),
                el("td.num", {}, entry.totals[0]),
                el("td", {}, el("button.button.small", { type: "button", onclick: () => onView(entry) }, t("history.view"))));
            })))),
        ),
        el("div.dialog-actions", {},
          entries.length ? el("button.button", { type: "button", onclick: () => confirmDialog(t("history.confirmClear"), () => {
            onClear();
            entries = [];
            draw();
          }) }, t("history.clear")) : null,
          el("button.button.primary", { type: "button", onclick: () => handle.close() }, t("settings.close"))));
    }
    draw();
    return handle;
  }

  root.BarbuDialogs = {
    historyDialog,
    openDialog, closeAllDialogs, confirmDialog, rulesDialog, contractDialog, handSummaryDialog,
    gameOverDialog, lastTrickDialog, scoresheetDialog,
  };
})(window);
