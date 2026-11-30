/*
 * Drawing the game on screen. These functions only build HTML from the game state and the
 * settings; app.js decides when to call them and reacts to clicks.
 */
(function (root) {
  "use strict";

  const Cards = root.BarbuCards;
  const Rules = root.BarbuRules;
  const Themes = root.BarbuThemes;
  const { t } = root.BarbuI18n;

  const SEAT_COLORS = ["#d9b25f", "#f0a3b5", "#8fb8f2", "#93d6a4"];

  // ---------------------------------------------------------------------------
  // Small DOM helpers
  // ---------------------------------------------------------------------------

  /** Creates an element: el("div.card.red", { title: "…" }, child1, "text", …) */
  function el(tag, attributes = {}, ...children) {
    const [name, ...classes] = tag.split(".");
    const node = document.createElement(name || "div");
    if (classes.length) node.className = classes.join(" ");
    for (const [key, value] of Object.entries(attributes || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key === "style" && typeof value === "object") Object.assign(node.style, value);
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else if (key === "dataset") Object.assign(node.dataset, value);
      else if (key === "html") node.innerHTML = value;
      else node.setAttribute(key, value === true ? "" : value);
    }
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  }

  function byId(id) {
    return document.getElementById(id);
  }

  /** Turns "**bold**" into <strong> and blank lines into paragraphs (text is escaped first). */
  function richText(text) {
    const escape = (value) => value.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
    return text.split(/\n\n+/).map((paragraph) =>
      `<p>${escape(paragraph).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")}</p>`).join("");
  }

  // ---------------------------------------------------------------------------
  // Cards
  // ---------------------------------------------------------------------------

  function rankLabel(rank) {
    return t("ranks")[rank] || String(rank);
  }

  /** Short readable name of a card, such as "D♥" in French or "Q♥" in English. */
  function cardLabel(card) {
    return rankLabel(Cards.rankOf(card)) + Cards.SUIT_SYMBOLS[Cards.suitOf(card)];
  }

  let faceStyle = "classic"; // chosen in the settings: a CSS face or "deck-<id>"

  function setFaceStyle(face) {
    faceStyle = face;
  }

  function cardElement(card, extraClass = "") {
    const deck = Themes.deckOf(faceStyle);
    if (deck) return deckCardElement(deck, card, extraClass);
    const suit = Cards.suitOf(card);
    const rank = Cards.rankOf(card);
    const symbol = Cards.SUIT_SYMBOLS[suit];
    const label = rankLabel(rank);
    const isCourt = rank >= Cards.JACK && rank <= Cards.KING;
    const classes = ["card", `suit-${suit}`, Cards.isRed(card) ? "red" : "black", extraClass].filter(Boolean).join(".");
    return el(`div.${classes}`, { dataset: { card }, "aria-label": cardLabel(card) },
      el("span.corner.top", {}, el("b", {}, label), el("i", {}, symbol)),
      el("span.corner.top-right", {}, el("b", {}, label), el("i", {}, symbol)),
      isCourt
        ? el("span.court", {}, el("b", {}, label), el("i", {}, symbol))
        : el("span.pip", {}, symbol),
      el("span.corner.bottom", {}, el("b", {}, label), el("i", {}, symbol)));
  }

  /** A card of an illustrated deck: the SVG face, plus a top-right index for the fanned hand. */
  function deckCardElement(deck, card, extraClass) {
    const label = rankLabel(Cards.rankOf(card));
    const symbol = Cards.SUIT_SYMBOLS[Cards.suitOf(card)];
    const classes = ["card", "svg-face", `suit-${Cards.suitOf(card)}`, extraClass].filter(Boolean).join(".");
    const node = el(`div.${classes}`, { dataset: { card }, "aria-label": cardLabel(card), html: root.BarbuDecks.faceSvg(deck, card, label) });
    node.append(el("span.corner.top-right", { style: { color: root.BarbuDecks.inkOf(deck, card) } }, el("b", {}, label), el("i", {}, symbol)));
    return node;
  }

  /** A card seen from the back: the chosen picture inside a white border. */
  function backElement(settings, extraClass = "") {
    const art = el("div.back-art");
    const image = settings.back === Themes.PHOTO_BACK ? settings.photo : Themes.backImage(settings.back);
    if (image) art.style.backgroundImage = `url("${image}")`;
    return el(`div.card.back${extraClass ? "." + extraClass : ""}`, {}, art);
  }

  // ---------------------------------------------------------------------------
  // Top bar
  // ---------------------------------------------------------------------------

  function renderTopbar(state, names) {
    const info = byId("hand-info");
    info.replaceChildren();
    if (!state) return;
    info.append(el("span", {}, t("top.hand", { n: Math.min(state.handIndex + 1, Rules.HANDS_PER_GAME) })));
    if (state.contract) {
      const name = state.contract === "domino"
        ? t("top.dominoAt", { rank: rankLabel(state.dominoStart) })
        : t(`contract.${state.contract}`);
      info.append(el("span.contract-chip", {}, name));
      info.append(el("span.contract-rule", {}, `${t(`rule.${state.contract}`)} · ${t("top.announcedBy", { name: names[state.announcer] })}`));
    }
    byId("btn-last-trick").disabled = !(state.lastTrick && state.phase !== "handOver" && state.contract !== "domino");
  }

  // ---------------------------------------------------------------------------
  // Seats (the three opponents and the player's own name plate)
  // ---------------------------------------------------------------------------

  function avatar(player, names) {
    return el("div.avatar", { style: { background: SEAT_COLORS[player] } }, names[player].slice(0, 1).toUpperCase());
  }

  function pileElement(state, player, settings) {
    const tricks = state.taken[player].length / 4;
    const pile = el(`div.pile${tricks === 0 ? ".empty" : ""}`, { title: tricks === 1 ? t("pile.oneTrick") : t("pile.tricks", { n: tricks }) });
    for (let i = 0; i < Math.min(3, tricks); i++) pile.append(backElement(settings));
    if (tricks > 0) pile.append(el("span.pile-count", {}, tricks));
    return pile;
  }

  function renderSeats(state, names, settings, activePlayer) {
    for (let player = 0; player < 4; player++) {
      const seat = byId(`seat-${player}`);
      seat.classList.toggle("active", activePlayer === player);
      const tag = el("div.player-tag", {},
        avatar(player, names),
        el("span.player-name", {}, names[player]),
        state.announcer === player ? el("span.announcer-mark", { title: t("top.announcedBy", { name: names[player] }) }, "★") : null,
        el("span.player-total", {}, state.totals[player]));

      const pile = state.contract && state.contract !== "domino" ? pileElement(state, player, settings) : null;
      if (player === 0) {
        seat.replaceChildren(el("div.seat-row", {}, tag, pile));
        continue;
      }
      const miniHand = el("div.mini-hand");
      for (let i = 0; i < state.hands[player].length; i++) miniHand.append(backElement(settings));
      seat.replaceChildren(tag, el("div.seat-row", {}, miniHand, pile));
    }
  }

  function bubble(player, text) {
    const seat = byId(`seat-${player}`);
    const note = el("div.bubble", {}, text);
    seat.append(note);
    setTimeout(() => note.remove(), 1500);
  }

  // ---------------------------------------------------------------------------
  // The player's hand. Cards are placed with "left" so they can be dragged around.
  // ---------------------------------------------------------------------------

  /** Horizontal positions of n cards in the hand area (fanned when there are many). */
  function handPositions(count, areaWidth, cardWidth) {
    if (count === 0) return [];
    const step = count > 1 ? Math.min(cardWidth * 0.7, (areaWidth - cardWidth) / (count - 1)) : 0;
    const used = cardWidth + step * (count - 1);
    const start = (areaWidth - used) / 2;
    return Array.from({ length: count }, (_, i) => start + i * step);
  }

  /**
   * Draws the hand, reusing the elements of the cards already shown: when a card leaves or the
   * order changes, the other cards slide to their new place instead of being redrawn.
   */
  function renderHand(cards, options) {
    const hand = byId("hand");
    const existing = new Map([...hand.children].map((node) => [Number(node.dataset.card), node]));
    const nodes = cards.map((card) => {
      let node = existing.get(card);
      if (node) existing.delete(card);
      else {
        node = cardElement(card);
        hand.append(node);
      }
      node.classList.toggle("playable", options.myTurn && options.legal.includes(card));
      node.classList.toggle("disabled", options.myTurn && !options.legal.includes(card));
      node.classList.toggle("suggested", options.suggested === card);
      return node;
    });
    for (const node of existing.values()) node.remove();
    layoutHand(nodes);
    return nodes;
  }

  /**
   * Places the cards of the hand as a fan. The first cards (left) lie on top of the next ones:
   * diamonds in front, spades behind. `gapIndex` leaves room for a card being dragged;
   * `focusIndex` is the card under the mouse: the fan opens around it so it shows entirely.
   */
  let focusedCard = null; // card under the mouse, kept when the hand is redrawn

  function setFocusedCard(card) {
    focusedCard = card;
  }

  function layoutHand(nodes, gapIndex = -1, focusIndex = null) {
    const hand = byId("hand");
    if (nodes.length === 0) return;
    if (focusIndex === null) focusIndex = nodes.findIndex((node) => Number(node.dataset.card) === focusedCard);
    const cardWidth = nodes[0].offsetWidth || 90;
    const slots = gapIndex >= 0 ? nodes.length + 1 : nodes.length;
    const positions = handPositions(slots, hand.clientWidth, cardWidth);
    const step = slots > 1 ? positions[1] - positions[0] : cardWidth;
    const angle = Math.min(2.4, 26 / slots); // degrees between two cards
    const hidden = Math.max(0, cardWidth - step); // part of a card covered by its left neighbour
    let slot = 0;
    nodes.forEach((node, index) => {
      if (slot === gapIndex) slot += 1;
      let shift = 0;
      if (focusIndex >= 0 && index !== focusIndex) shift = index < focusIndex ? -0.62 * hidden : 0.38 * hidden;
      if (index === focusIndex) shift = 0.38 * hidden;
      node.style.left = `${positions[slot]}px`;
      node.style.zIndex = String(nodes.length - index);
      node.style.setProperty("--rot", `${(slot - (slots - 1) / 2) * angle}deg`);
      node.style.setProperty("--shift", `${shift}px`);
      node.classList.toggle("focused", index === focusIndex);
      slot += 1;
    });
  }

  // ---------------------------------------------------------------------------
  // Center of the table: the current trick or the domino layout
  // ---------------------------------------------------------------------------

  /** Center of an element on screen. */
  function centerOf(node) {
    const box = node.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }

  /** Where a player's cards come from: the card itself for the player, the fanned backs for the others. */
  function seatOrigin(player) {
    const seat = byId(`seat-${player}`);
    const source = seat.querySelector(".mini-hand") || seat.querySelector(".pile") || seat;
    return centerOf(source);
  }

  /** Makes a card glide from `origin` (a screen point) to where it now stands. */
  function glide(node, origin, duration = 620) {
    if (!origin || !node.animate) return;
    const end = centerOf(node);
    const dx = origin.x - end.x;
    const dy = origin.y - end.y;
    node.animate([
      { transform: `translate(${dx}px, ${dy}px) rotate(${dx > 0 ? 8 : -8}deg) scale(0.9)`, boxShadow: "0 18px 30px rgba(0,0,0,0.55)" },
      { transform: "none" },
    ], { duration, easing: "cubic-bezier(0.22, 0.8, 0.3, 1)" });
  }

  /**
   * Draws the trick. Cards already on the table are kept as they are (redrawing them would cut
   * their glide short); only the new ones are added, and they glide in from their player.
   */
  function renderTrick(state, options = {}) {
    const center = byId("center");
    let holders = [...center.querySelectorAll(":scope > .trick-card")];
    const sameTrick = holders.length <= state.trick.length &&
      holders.every((holder, index) => Number(holder.dataset.card) === state.trick[index].card);
    if (!sameTrick || center.querySelector(".domino-board, .counting")) {
      center.replaceChildren();
      holders = [];
    }
    center.className = "";
    state.trick.forEach((play, index) => {
      let holder = holders[index];
      if (!holder) {
        const card = cardElement(play.card);
        // A slight, natural tilt (always the same for a given card)
        card.style.rotate = `${((play.card * 37) % 13) - 6}deg`;
        holder = el("div.trick-card", { dataset: { seat: play.player, card: play.card } }, card);
        center.append(holder);
        const origin = options.freshCard === play.card && options.origin ? options.origin : seatOrigin(play.player);
        glide(card, origin);
      }
      holder.classList.toggle("winner", options.winner === play.player);
    });
  }

  /** Slides the cards of the trick to the winner's pile. Calls `done` at the end. */
  function collectTrick(winner, done) {
    const target = seatOrigin(winner);
    const pile = byId(`seat-${winner}`).querySelector(".pile");
    const end = pile ? centerOf(pile) : target;
    const cards = [...byId("center").querySelectorAll(".trick-card .card")];
    let finished = 0;
    if (cards.length === 0 || !cards[0].animate) { done(); return; }
    cards.forEach((card, index) => {
      const start = centerOf(card);
      const animation = card.animate([
        { transform: "none", opacity: 1 },
        { transform: `translate(${end.x - start.x}px, ${end.y - start.y}px) rotate(${index * 6 - 9}deg) scale(0.42)`, opacity: 0.2 },
      ], { duration: 520, delay: index * 40, easing: "cubic-bezier(0.5, 0, 0.75, 0.4)", fill: "forwards" });
      animation.onfinish = () => { if (++finished === cards.length) done(); };
    });
  }

  /** Dealing: the cards fly from the middle of the table to each player, one after the other. */
  function dealAnimation() {
    if (root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const deck = centerOf(byId("center"));
    const fly = (node, delay) => {
      if (!node.animate) return;
      const end = centerOf(node);
      node.animate([
        { transform: `translate(${deck.x - end.x}px, ${deck.y - end.y}px) rotate(-25deg) scale(0.5)`, opacity: 0 },
        { opacity: 1, offset: 0.2 },
        { transform: "none", opacity: 1 },
      ], { duration: 430, delay, easing: "cubic-bezier(0.22, 0.8, 0.3, 1)", fill: "backwards" });
    };
    // Dealt around the table one card at a time, like a real dealer
    [...byId("hand").querySelectorAll(".card")].forEach((node, i) => fly(node, i * 4 * 26));
    for (const player of [1, 2, 3]) {
      [...byId(`seat-${player}`).querySelectorAll(".mini-hand .card")].forEach((node, i) => fly(node, (i * 4 + player) * 26));
    }
  }

  function dominoBoard(layout, startRank) {
    const board = el("div.domino-board", { dataset: { start: startRank } });
    for (const suit of Cards.DEFAULT_SUIT_ORDER) {
      const row = el("div.domino-row");
      row.append(el(`div.domino-suit${suit === Cards.HEARTS || suit === Cards.DIAMONDS ? ".red" : ""}`, {}, Cards.SUIT_SYMBOLS[suit]));
      for (const rank of Cards.RANKS) {
        const slot = el(`div.domino-slot${rank === startRank ? ".start" : ""}`, { dataset: { slot: Cards.makeCard(suit, rank) } });
        const line = layout[suit];
        if (line && rank >= line.low && rank <= line.high) {
          const card = Cards.makeCard(suit, rank);
          slot.append(cardElement(card));
        } else {
          slot.textContent = rankLabel(rank);
        }
        row.append(slot);
      }
      board.append(row);
    }
    return board;
  }

  function renderCenter(state, options = {}) {
    const center = byId("center");
    if (state.contract === "domino" && state.phase !== "sorting") {
      renderDomino(state, options);
    } else if (state.phase === "playing" || state.phase === "trickEnd") {
      renderTrick(state, options);
    } else if (!center.querySelector(".counting")) {
      center.className = "";
      center.replaceChildren();
    }
  }

  /** Domino layout: the board stays in place, new cards are added and glide into their slot. */
  function renderDomino(state, options) {
    const center = byId("center");
    let board = center.querySelector(":scope > .domino-board");
    if (!board || Number(board.dataset.start) !== state.dominoStart) {
      board = dominoBoard(Rules.emptyLayout(), state.dominoStart);
      center.className = "";
      center.replaceChildren(board);
    }
    for (const suit of Cards.SUITS) {
      const line = state.layout[suit];
      if (!line) continue;
      for (let rank = line.low; rank <= line.high; rank++) {
        const card = Cards.makeCard(suit, rank);
        const slot = board.querySelector(`[data-slot="${card}"]`);
        if (!slot || slot.querySelector(".card")) continue;
        const node = cardElement(card);
        slot.textContent = "";
        slot.append(node);
        if (card === options.freshCard) glide(node, options.origin || seatOrigin(options.player));
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Banner, coach and messages
  // ---------------------------------------------------------------------------

  function setStatus(text) {
    byId("banner").replaceChildren(text ? el("div.status-pill", {}, text) : "");
  }

  /** Domino: the player cannot place any card and must press "Pass". */
  function passPanel(text, label, onPass) {
    const button = el("button.button.primary", { type: "button", onclick: () => { button.disabled = true; onPass(); } }, label);
    byId("banner").replaceChildren(el("div.pass-panel", {}, el("span", {}, text), button));
    button.focus();
  }

  function sortingPanel({ secondsLeft, totalSeconds, onSort, onReady }) {
    const timer = el("div.timer", { style: { "--progress": String(secondsLeft / totalSeconds) } }, el("span", {}, formatTime(secondsLeft)));
    const panel = el("div.sorting-panel", {},
      timer,
      el("div", {}, el("h3", {}, t("sorting.title")), el("p", {}, t("sorting.help"))),
      el("div.sorting-actions", {},
        el("button.button", { type: "button", onclick: onSort }, t("sorting.sort")),
        el("button.button.primary", { type: "button", onclick: onReady }, t("sorting.ready"))));
    byId("banner").replaceChildren(panel);
    return (seconds) => {
      timer.style.setProperty("--progress", String(seconds / totalSeconds));
      timer.firstChild.textContent = formatTime(seconds);
    };
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function showCoach(text) {
    const box = byId("coach-box");
    if (!text) { box.hidden = true; return; }
    box.innerHTML = `<b>${t("coach.title")} :</b> ${text}`;
    box.hidden = false;
  }

  function toast(text, kind = "") {
    const note = el(`div.toast${kind ? "." + kind : ""}`, {}, text);
    byId("toasts").append(note);
    setTimeout(() => note.remove(), 2700);
  }

  // ---------------------------------------------------------------------------
  // Side panel: scores and contracts left, play log
  // ---------------------------------------------------------------------------

  /** Places of the players (equal totals share a place). */
  function places(totals) {
    return totals.map((total) => totals.filter((other) => other < total).length);
  }

  /**
   * Side panel: the score sheet ("la marque"), as on paper: one column per player, one line per
   * hand, the running totals at the top; then the contracts each player still has to announce.
   */
  function renderPanel(state, names, log) {
    const scores = byId("scores");
    scores.replaceChildren();
    if (state) {
      const place = places(state.totals);
      const players = [0, 1, 2, 3];
      const contractName = (hand) => (hand.contract === "domino"
        ? `${t("short.domino")} ${rankLabel(hand.dominoStart)}`
        : t(`short.${hand.contract}`));
      const pointsCell = (value) => el(`td.num${value > 0 ? ".bad" : value < 0 ? ".good" : ""}`, {}, value > 0 ? `+${value}` : value);

      const rows = state.history.map((hand) => el("tr", {},
        el("td.hand-number", {}, hand.handIndex + 1),
        el("td.hand-contract", {}, el("span.dot", { style: { background: SEAT_COLORS[hand.announcer] } }), contractName(hand)),
        hand.points.map(pointsCell)));
      if (state.phase !== "gameOver" && state.phase !== "handOver") {
        rows.push(el("tr.in-progress", {},
          el("td.hand-number", {}, state.handIndex + 1),
          el("td.hand-contract", {},
            el("span.dot", { style: { background: SEAT_COLORS[state.announcer] } }),
            state.contract && state.phase !== "handOver" ? contractName({ contract: state.contract, dominoStart: state.dominoStart }) : "…"),
          players.map(() => el("td.num", {}, ""))));
      }

      const sheet = el("table.marque", {},
        el("thead", {},
          el("tr", {}, el("th", { colspan: "2" }, ""), players.map((player) =>
            el("th.num", { title: names[player] }, avatar(player, names)))),
          el("tr.totals", {}, el("td", { colspan: "2" }, t("summary.total")), players.map((player) =>
            el(`td.num${place[player] === 0 && state.history.length ? ".leader" : ""}`, {},
              state.totals[player])))),
        el("tbody", {}, rows));
      const wrapper = el("div.marque-scroll", {}, sheet);

      const left = el("div.contracts-left", {}, players.map((player) => el("div.contracts-row", {},
        avatar(player, names),
        el("div.chips", {}, Rules.CONTRACTS.map((contract) => {
          const used = state.used[player].includes(contract);
          const current = state.announcer === player && state.contract === contract && !used;
          return el(`span.chip${used ? ".used" : ""}${current ? ".current" : ""}`, {}, t(`short.${contract}`));
        })))));

      scores.append(wrapper, el("h2", {}, t("panel.contracts")), left);
      wrapper.scrollTop = wrapper.scrollHeight;
    }
    byId("log").replaceChildren(...log.slice(0, 6).map((line) => el("li", {}, line)));
  }

  // ---------------------------------------------------------------------------
  // The announce: shown big in the middle, then it shrinks into the top bar
  // ---------------------------------------------------------------------------

  function announceBanner({ title, rule, who, duration }, done) {
    const info = byId("hand-info");
    info.classList.add("arriving");
    const banner = el("div.announce-banner", {},
      el("div.announce-who", {}, who),
      el("div.announce-title", {}, title),
      el("div.announce-rule", {}, rule));
    byId("table").append(banner);
    const finish = () => {
      banner.remove();
      info.classList.remove("arriving");
      const chip = info.querySelector(".contract-chip");
      if (chip && chip.animate) chip.animate([{ transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 300, easing: "ease-out" });
      done();
    };
    if (!banner.animate || (root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      setTimeout(finish, duration);
      return;
    }
    banner.animate([
      { transform: "translate(-50%, -50%) scale(0.6)", opacity: 0 },
      { transform: "translate(-50%, -50%) scale(1.04)", opacity: 1, offset: 0.7 },
      { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
    ], { duration: 380, easing: "ease-out" });
    setTimeout(() => {
      const chip = info.querySelector(".contract-chip") || info;
      const to = chip.getBoundingClientRect();
      const from = banner.getBoundingClientRect();
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      const scale = Math.max(0.15, to.width / from.width);
      const flight = banner.animate([
        { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${scale})`, opacity: 0.4 },
      ], { duration: 560, easing: "cubic-bezier(0.55, 0, 0.3, 1)", fill: "forwards" });
      flight.onfinish = finish;
    }, duration);
  }

  // ---------------------------------------------------------------------------
  // End of a hand: the piles are turned over and counted on the table
  // ---------------------------------------------------------------------------

  function clearCounting() {
    for (const node of document.querySelectorAll(".counting")) node.remove();
  }

  function countHand(state, names, sounds, done) {
    clearCounting();
    const center = byId("center");
    center.className = "";
    if (state.contract !== "domino") center.replaceChildren();
    const layer = el("div.counting");
    center.append(layer);
    const isDomino = state.contract === "domino";
    const order = isDomino ? state.finishOrder : [1, 2, 3, 0]; // around the table, the player last
    const stepTime = 750;

    order.forEach((player, index) => {
      setTimeout(() => {
        const points = state.handPoints[player];
        const value = el("span.count-value", {}, "0");
        const content = el("div.count-cards");
        if (isDomino) {
          content.append(el("span.count-place", {}, t("places")[state.finishOrder.indexOf(player)]));
        } else {
          const taken = state.taken[player];
          const tricks = taken.length / 4;
          const counted = state.contract === "tricks" ? [] : taken.filter((card) => Rules.isPenaltyCard(state.contract, card));
          counted.forEach((card, i) => {
            const node = cardElement(card);
            node.style.animationDelay = `${i * 60}ms`;
            content.append(node);
          });
          if (state.contract === "tricks" || state.contract === "general" || counted.length === 0) {
            content.append(el("span.count-tricks", {}, tricks === 0 ? t("summary.none") : tricks === 1 ? t("summary.oneTrick") : t("summary.tricks", { n: tricks })));
          }
        }
        const box = el("div.count-box", { dataset: { seat: player }, style: { gridColumn: String(player + 1) } },
          el("div.count-name", {}, avatar(player, names), names[player]), content, value);
        layer.append(box);

        // The points run up (or down) to their value, with a soft tick
        const frames = Math.min(12, Math.abs(points) / 5) || 1;
        for (let f = 1; f <= frames; f++) {
          setTimeout(() => {
            const shown = Math.round((points * f) / frames);
            value.textContent = shown > 0 ? `+${shown}` : String(shown);
            value.className = `count-value${shown > 0 ? " bad" : shown < 0 ? " good" : ""}`;
            if (f % 2 === 0 || f === frames) sounds.tick();
          }, 180 + (f * 360) / frames);
        }
        if (points < 0 && !isDomino) setTimeout(() => box.classList.add("slam"), 600);
      }, index * stepTime);
    });
    setTimeout(() => { sounds.done(); done(); }, order.length * stepTime + 400);
  }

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
    const hands = Rules.HANDS_PER_GAME;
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

    // Which contract each player has already announced, and in which hand
    const grid = el("table.summary-table.grid", {},
      el("thead", {}, el("tr", {}, el("th", {}, ""), Rules.CONTRACTS.map((contract) => el("th", {}, t(`short.${contract}`))))),
      el("tbody", {}, [0, 1, 2, 3].map((player) => el("tr", {},
        el("td", {}, el("div.who", {}, avatar(player, names), names[player])),
        Rules.CONTRACTS.map((contract) => {
          const hand = state.history.find((h) => h.announcer === player && h.contract === contract);
          return el(`td.cell${hand ? ".done" : ""}`, {}, hand ? `${t("sheet.hand")} ${hand.handIndex + 1}` : "—");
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

  function openDialog(content, { light = false, wide = false, onClose = null } = {}) {
    const dialog = el(`div.dialog${wide ? ".wide" : ""}`, { role: "dialog" }, content);
    const backdrop = el(`div.backdrop${light ? ".light" : ""}`, {}, dialog);
    if (onClose) {
      backdrop.addEventListener("click", (event) => { if (event.target === backdrop) close(); });
    }
    function close() {
      backdrop.remove();
      if (onClose) onClose();
    }
    byId("modal-root").append(backdrop);
    return { close, dialog, remove: () => backdrop.remove() };
  }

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
  function handSummaryDialog(state, names, { isLast, onNext }) {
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
        el("button.button.primary", { type: "button", onclick: () => { handle.remove(); onNext(); } },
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
        el("button.button.primary", { type: "button", onclick: () => { handle.remove(); onAgain(); } }, t("over.again"))),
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

  root.BarbuUI = {
    el, byId, richText, rankLabel, cardLabel, cardElement, backElement, setFaceStyle,
    renderTopbar, renderSeats, bubble, announceBanner, countHand, clearCounting, renderHand, layoutHand, setFocusedCard, handPositions,
    renderTrick, collectTrick, renderCenter, dominoBoard, dealAnimation,
    setStatus, passPanel, sortingPanel, showCoach, toast, renderPanel,
    openDialog, closeAllDialogs, confirmDialog, rulesDialog, contractDialog, handSummaryDialog, gameOverDialog, lastTrickDialog, scoresheetDialog,
    SEAT_COLORS,
  };
})(window);
