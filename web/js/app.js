/*
 * The conductor: starts games, lets the computer players think, waits for the player's
 * clicks, saves everything, and opens the settings, the tutorial and the home screen.
 */
(function (root) {
  "use strict";

  const Cards = root.BarbuCards;
  const Rules = root.BarbuRules;
  const Game = root.BarbuGame;
  const AI = root.BarbuAI;
  const I18n = root.BarbuI18n;
  const Themes = root.BarbuThemes;
  const Tutorial = root.BarbuTutorial;
  const UI = root.BarbuUI;
  const { t } = I18n;
  const { el, byId } = UI;

  const HUMAN = 0;
  const Sound = root.BarbuSound;

  /** The computer players of each new game are drawn from these names. */
  const OPPONENT_NAMES = [
    "Léa", "Marco", "Sofia", "Hugo", "Inès", "Lucas", "Chloé", "Mateo", "Elena", "Noah",
    "Camille", "Diego", "Alice", "Jonas", "Valentina", "Arthur", "Nina", "Leon", "Clara", "Théo",
    "Lucia", "Emma", "Paolo", "Zoé", "Hanna", "Rafael", "Manon", "Felix", "Giulia", "Jules",
    "Amélie", "Oscar", "Carmen", "Victor", "Margaux", "Enzo", "Ingrid", "Samir", "Lina", "Gaspard",
  ];
  const DELAYS = {
    slow: { play: 2600, trick: 2200, announce: 1800 },
    normal: { play: 1800, trick: 1600, announce: 1300 },
    fast: { play: 900, trick: 1000, announce: 800 },
  };
  const SUIT_ORDERS = [
    [Cards.DIAMONDS, Cards.CLUBS, Cards.HEARTS, Cards.SPADES],
    [Cards.SPADES, Cards.HEARTS, Cards.CLUBS, Cards.DIAMONDS],
    [Cards.HEARTS, Cards.SPADES, Cards.DIAMONDS, Cards.CLUBS],
    [Cards.CLUBS, Cards.DIAMONDS, Cards.SPADES, Cards.HEARTS],
  ];

  // ---------------------------------------------------------------------------
  // Saved data (browser storage; it may be unavailable, so every access is guarded)
  // ---------------------------------------------------------------------------

  /*
   * In the desktop app, everything is kept in a file of the user's AppData folder (through the
   * Python side, see main.py). In a browser, the browser storage is used instead.
   * Values are read once at start-up into `cache`, so reading is always instant.
   */
  const storage = {
    cache: {},
    desktop: null, // the Python API in the desktop app

    async load() {
      // The desktop app opens the game as a local file; the online version is served over https
      if (root.location.protocol === "file:" || /^(127\.0\.0\.1|localhost)$/.test(root.location.hostname)) {
        this.desktop = await waitForDesktopApi();
        if (this.desktop) {
          try {
            this.cache = (await this.desktop.load()) || {};
            return;
          } catch (error) {
            this.desktop = null;
          }
        }
      }
      try {
        for (let i = 0; i < root.localStorage.length; i++) {
          const key = root.localStorage.key(i);
          if (key.startsWith("barbu.")) this.cache[key] = root.localStorage.getItem(key);
        }
      } catch (error) {
        // No storage (private browsing…): the game still works, it just forgets
      }
    },

    read(key, fallback) {
      try {
        return key in this.cache ? JSON.parse(this.cache[key]) : fallback;
      } catch (error) {
        return fallback;
      }
    },

    write(key, value) {
      const text = value === null ? null : JSON.stringify(value);
      if (text === null) delete this.cache[key];
      else this.cache[key] = text;
      if (this.desktop) {
        this.desktop.save(key, text).catch(() => {});
        return;
      }
      try {
        if (text === null) root.localStorage.removeItem(key);
        else root.localStorage.setItem(key, text);
      } catch (error) {
        // Storage full or unavailable: keep playing
      }
    },
  };

  /**
   * pywebview announces its API with the "pywebviewready" event. The api object can exist a
   * moment before its functions do, so we wait until load() is really there.
   */
  function waitForDesktopApi() {
    const ready = () => root.pywebview && root.pywebview.api && typeof root.pywebview.api.load === "function";
    if (ready()) return Promise.resolve(root.pywebview.api);
    return new Promise((resolve) => {
      const started = Date.now();
      const finish = () => {
        clearInterval(poll);
        resolve(ready() ? root.pywebview.api : null);
      };
      root.addEventListener("pywebviewready", () => setTimeout(finish, 0), { once: true });
      const poll = setInterval(() => {
        if (ready() || Date.now() - started > 2500) finish();
      }, 100);
    });
  }

  const DEFAULT_SETTINGS = {
    language: I18n.detectLanguage(),
    name: "",
    table: "classic",
    back: Themes.DEFAULT_BACK,
    face: "classic",
    sortOrder: 0, // index in SUIT_ORDERS
    descending: false,
    sortTime: 90,
    speed: "normal",
    coach: false,
    sound: true,
  };

  const app = {
    settings: Object.assign({}, DEFAULT_SETTINGS), // read from the storage in init()
    state: null, // the game in progress
    practice: false, // practice game from the tutorial (hints always on)
    log: [],
    timers: new Set(), // pending timeouts, cancelled when a game is left
    sorting: null, // countdown of the sorting time
    suggestion: null, // card suggested by the coach
    handNodes: [],
    drag: null,
  };

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  function names() {
    const opponents = app.state ? app.state.names.slice(1) : OPPONENT_NAMES.slice(0, 3);
    return [app.settings.name.trim() || t("player.you"), ...opponents];
  }

  function later(ms, action) {
    const id = setTimeout(() => { app.timers.delete(id); action(); }, ms);
    app.timers.add(id);
  }

  function cancelPending() {
    for (const id of app.timers) clearTimeout(id);
    app.timers.clear();
    if (app.sorting) clearInterval(app.sorting.interval);
    app.sorting = null;
  }

  function delays() {
    return DELAYS[app.settings.speed] || DELAYS.normal;
  }

  /** Thinking time of a computer player: between 75 % and 135 % of the base, never twice the same. */
  function thinkingTime() {
    return Math.round(delays().play * (0.75 + Math.random() * 0.6));
  }

  function coachOn() {
    return app.practice || app.settings.coach;
  }

  function save() {
    storage.write("barbu.game", app.state && app.state.phase !== "gameOver"
      ? { state: app.state, practice: app.practice, log: app.log.slice(0, 30) }
      : null);
  }

  function saveSettings() {
    const { photo, ...rest } = app.settings;
    storage.write("barbu.settings", rest);
  }

  function addLog(line) {
    app.log.unshift(line);
    if (app.log.length > 60) app.log.length = 60;
  }

  function sortHumanHand() {
    const order = SUIT_ORDERS[app.settings.sortOrder] || SUIT_ORDERS[0];
    let sorted = Cards.sortCards(app.state.hands[HUMAN], order);
    if (app.settings.descending) {
      sorted = order.flatMap((suit) => sorted.filter((card) => Cards.suitOf(card) === suit).reverse());
    }
    Game.reorderHand(app.state, HUMAN, sorted);
  }

  // ---------------------------------------------------------------------------
  // Look and language
  // ---------------------------------------------------------------------------

  function applyLook() {
    const body = document.body;
    if (!Themes.FACES.includes(app.settings.face)) app.settings.face = "classic";
    if (!Themes.TABLES.includes(app.settings.table)) app.settings.table = "classic";
    const deck = Themes.deckOf(app.settings.face);
    body.className = `table-${app.settings.table} face-${deck ? "deck" : app.settings.face}`;
    UI.setFaceStyle(app.settings.face);
    I18n.setLanguage(app.settings.language);
    for (const node of document.querySelectorAll("[data-i18n]")) node.textContent = t(node.dataset.i18n);
    byId("coach-toggle").checked = coachOn();
    Sound.setEnabled(app.settings.sound);
    byId("btn-sound").textContent = app.settings.sound ? "🔊" : "🔇";
  }

  // ---------------------------------------------------------------------------
  // Drawing everything
  // ---------------------------------------------------------------------------

  function render(centerOptions = {}) {
    const state = app.state;
    const playerNames = names();
    UI.renderPanel(state, playerNames, app.log);
    if (!state) return;
    UI.renderTopbar(state, playerNames);
    const active = state.phase === "playing" ? state.current : state.phase === "announcing" ? state.announcer : null;
    UI.renderSeats(state, playerNames, app.settings, active);
    UI.renderCenter(state, centerOptions);
    renderHand();
  }

  function renderHand() {
    const state = app.state;
    const myTurn = state.phase === "playing" && state.current === HUMAN;
    app.handNodes = UI.renderHand(state.hands[HUMAN], {
      myTurn,
      legal: myTurn ? Game.legalCards(state) : [],
      suggested: myTurn && coachOn() ? app.suggestion : null,
    });
  }

  // ---------------------------------------------------------------------------
  // The game loop: look at the phase and do what comes next
  // ---------------------------------------------------------------------------

  function advance() {
    const state = app.state;
    if (!state) return;
    save();
    UI.showCoach(null);
    app.suggestion = null;

    switch (state.phase) {
      case "sorting": return startSorting();
      case "announcing": return state.announcer === HUMAN ? askHumanContract() : computerAnnounces();
      case "playing": return state.current === HUMAN ? waitForHuman() : computerPlays();
      case "trickEnd": return finishTrick();
      case "handOver": return showHandSummary();
      case "gameOver": return showGameOver();
      default: return undefined;
    }
  }

  /** Beginning of a hand: time for the player to arrange the cards. */
  function startSorting() {
    byId("hand").replaceChildren(); // new cards: dealt, not slid from the previous hand
    render();
    UI.dealAnimation();
    for (let card = 0; card < 52; card++) Sound.cardDealt(0.38 + card * 0.026);
    const total = app.settings.sortTime;
    const endsAt = Date.now() + total * 1000;
    const finish = () => {
      if (!app.sorting) return;
      clearInterval(app.sorting.interval);
      app.sorting = null;
      UI.setStatus("");
      addLog(`— ${t("top.hand", { n: app.state.handIndex + 1 })} —`);
      Game.startAnnouncing(app.state);
      advance();
    };
    const update = UI.sortingPanel({
      secondsLeft: total,
      totalSeconds: total,
      onSort: () => { sortHumanHand(); save(); renderHand(); },
      onReady: finish,
    });
    app.sorting = {
      interval: setInterval(() => {
        const left = (endsAt - Date.now()) / 1000;
        update(left);
        if (left <= 0) finish();
      }, 250),
    };
  }

  function askHumanContract() {
    render();
    UI.setStatus("");
    let recommended = null;
    let recommendedRank = null;
    if (coachOn()) {
      const choice = AI.chooseContract(app.state);
      recommended = choice.contract;
      recommendedRank = choice.dominoBestStart;
    }
    UI.contractDialog({
      available: Game.availableContracts(app.state),
      recommended,
      recommendedRank,
      onChoose: (contract, rank) => announce(contract, rank),
    });
  }

  function computerAnnounces() {
    render();
    const name = names()[app.state.announcer];
    UI.setStatus(t("announce.thinking", { name }));
    later(delays().announce, () => {
      const choice = AI.chooseContract(app.state);
      announce(choice.contract, choice.dominoStart);
    });
  }

  function announce(contract, rank) {
    const events = Game.announce(app.state, contract, rank);
    const announcer = app.state.announcer;
    const name = names()[announcer];
    const label = contract === "domino" ? t("top.dominoAt", { rank: UI.rankLabel(rank) }) : t(`contract.${contract}`);
    const text = announcer === HUMAN ? t("announce.youDone", { contract: label }) : t("announce.done", { name, contract: label });
    addLog(text);
    render();
    Sound.announce();
    UI.announceBanner({
      title: label,
      rule: t(`rule.${contract}`),
      who: announcer === HUMAN ? t("announce.byYou") : t("announce.by", { name }),
      duration: delays().announce + 600,
    }, () => {
      showEvents(events);
      advance();
    });
  }

  function waitForHuman() {
    const state = app.state;
    const legal = Game.legalCards(state);
    // Domino: nothing to place, the player passes with the button (never automatically)
    if (Game.mustPass(state)) {
      render();
      Sound.yourTurn();
      UI.passPanel(t("turn.mustPass"), t("action.pass"), () => {
        UI.setStatus("");
        showEvents(Game.passTurn(app.state));
        render();
        advance();
      });
      return;
    }
    if (state.contract === "domino") UI.setStatus(t("turn.domino"));
    else if (state.trick.length === 0) {
      const noHeart = state.tricksPlayed === 0 && Rules.NO_HEART_LEAD.includes(state.contract) &&
        state.hands[HUMAN].some((card) => Cards.suitOf(card) === Cards.HEARTS) &&
        legal.every((card) => Cards.suitOf(card) !== Cards.HEARTS);
      UI.setStatus(noHeart ? t("turn.leadNoHeart") : t("turn.lead"));
    }
    else {
      const suit = Cards.SUIT_SYMBOLS[Cards.suitOf(state.trick[0].card)];
      const follows = legal.some((card) => Cards.suitOf(card) === Cards.suitOf(state.trick[0].card));
      UI.setStatus(follows ? t("turn.follow", { suit }) : t("turn.free", { suit }));
    }
    Sound.yourTurn();
    if (coachOn()) {
      app.suggestion = AI.chooseCard(state);
      const why = Tutorial.explainMove(state, app.suggestion, legal);
      UI.showCoach(t(why.key, {
        card: `<b>${UI.cardLabel(why.card)}</b>`,
        winner: why.winner !== null ? UI.cardLabel(why.winner) : "",
        suit: why.suit !== null ? Cards.SUIT_SYMBOLS[why.suit] : "",
      }));
    }
    render();
  }

  function computerPlays() {
    const player = app.state.current;
    render();
    UI.setStatus(t("turn.waiting", { name: names()[player] }));
    later(thinkingTime(), () => {
      if (Game.mustPass(app.state)) {
        showEvents(Game.passTurn(app.state));
        UI.setStatus("");
        render();
        advance();
        return;
      }
      const card = AI.chooseCard(app.state);
      playCard(card);
    });
  }

  function playCard(card, origin = null) {
    const player = app.state.current;
    const before = app.state.trick.length;
    const events = Game.playCard(app.state, card);
    Sound.cardPlayed();
    UI.showCoach(null);
    UI.setStatus("");
    // The card glides from where it was: the player's hand, or the opponent's seat
    render({ animateFrom: before, freshCard: card, player, origin });
    showEvents(events);
    advance();
  }

  /** Four cards are on the table: show the winner, then slide the trick to their pile. */
  function finishTrick() {
    const winner = Rules.winningPlay(app.state.trick).player;
    const trickText = winner === HUMAN ? t("event.youTrick") : t("event.trick", { name: names()[winner] });
    UI.setStatus(trickText);
    render({ winner, animateFrom: app.state.trick.length });
    later(delays().trick, () => {
      Sound.trickCollected();
      UI.collectTrick(winner, () => later(0, () => {
        const events = Game.collectTrick(app.state);
        addLog(trickText);
        if (app.state.phase === "handOver" && app.state.tricksPlayed < 13) {
          UI.toast(t("event.stopped"), "gold");
          addLog(t("event.stopped"));
        }
        showEvents(events);
        UI.setStatus("");
        render();
        advance();
      }));
    });
  }

  function showEvents(events) {
    for (const event of events) {
      if (event.type === "pass") {
        if (event.player === HUMAN) UI.toast(t("event.youPass"));
        else UI.bubble(event.player, t("event.pass", { name: "" }).trim() || "…");
        addLog(event.player === HUMAN ? t("event.youPassLog") : t("event.pass", { name: names()[event.player] }));
      } else if (event.type === "playAgain") {
        const text = event.player === HUMAN ? t("event.youPlayAgain") : t("event.playAgain", { name: names()[event.player] });
        UI.toast(text, "gold");
        addLog(text);
      } else if (event.type === "finished") {
        const place = t("places")[event.place - 1];
        const text = event.player === HUMAN ? t("event.youFinished", { place }) : t("event.finished", { name: names()[event.player], place });
        UI.toast(text, "gold");
        addLog(text);
      }
    }
  }

  /** End of a hand: the piles are turned over and counted on the table, then the summary opens. */
  function showHandSummary() {
    render();
    UI.setStatus("");
    UI.countHand(app.state, names(), { tick: Sound.tick, done: Sound.counted }, () => later(900, openHandSummary));
  }

  function openHandSummary() {
    UI.clearCounting();
    const isLast = app.state.handIndex === Rules.HANDS_PER_GAME - 1;
    UI.handSummaryDialog(app.state, names(), {
      isLast,
      onNext: () => {
        Game.nextHand(app.state);
        if (app.state.phase !== "gameOver") sortHumanHand();
        advance();
      },
    });
  }

  function showGameOver() {
    save();
    render();
    Sound.gameOver(Game.ranking(app.state)[0] === HUMAN);
    UI.gameOverDialog(app.state, names(), Game.ranking(app.state), {
      onAgain: () => startGame(app.practice),
      onHome: showHome,
    });
  }

  // ---------------------------------------------------------------------------
  // Clicking and dragging the cards of the hand
  // ---------------------------------------------------------------------------

  function tryToPlay(card, node, origin = null) {
    const state = app.state;
    if (!state || state.phase !== "playing" || state.current !== HUMAN) {
      if (state && state.phase === "playing") UI.toast(t("illegal.wait"), "warn");
      return false;
    }
    if (!Game.legalCards(state).includes(card)) {
      let message;
      if (state.contract === "domino") message = t("illegal.domino");
      else if (state.trick.length === 0) message = t("illegal.heartLead");
      else message = t("illegal.follow", { suit: Cards.SUIT_SYMBOLS[Cards.suitOf(state.trick[0].card)] });
      UI.toast(message, "warn");
      Sound.wrong();
      if (node) {
        node.classList.remove("wrong");
        void node.offsetWidth;
        node.classList.add("wrong");
      }
      return false;
    }
    if (!origin && node) {
      const box = node.getBoundingClientRect();
      origin = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    }
    playCard(card, origin);
    return true;
  }

  function onPointerDown(event) {
    const node = event.target.closest("#hand .card");
    if (!node || event.button > 0) return;
    const hand = byId("hand").getBoundingClientRect();
    app.drag = {
      node,
      card: Number(node.dataset.card),
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - node.getBoundingClientRect().left,
      handLeft: hand.left,
      handTop: hand.top,
      moving: false,
      index: -1,
    };
    node.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    const drag = app.drag;
    if (!drag) return;
    if (!drag.moving) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) return;
      drag.moving = true;
      drag.node.classList.add("dragging");
    }
    const x = event.clientX - drag.handLeft - drag.offsetX;
    drag.node.style.left = `${x}px`;
    drag.node.style.bottom = `${Math.max(0, drag.startY - event.clientY)}px`;

    // Where would the card land? Make room for it among the others.
    const others = app.handNodes.filter((node) => node !== drag.node);
    const width = drag.node.getBoundingClientRect().width;
    const positions = UI.handPositions(others.length + 1, byId("hand").clientWidth, width);
    let index = positions.findIndex((left) => x < left);
    index = index === -1 ? others.length : Math.max(0, index - (x - positions[Math.max(0, index - 1)] < width / 2 ? 1 : 0));
    drag.index = Math.min(index, others.length);
    UI.layoutHand(others, drag.index, -1);
  }

  function onPointerUp(event) {
    const drag = app.drag;
    if (!drag) return;
    app.drag = null;
    drag.node.classList.remove("dragging");
    drag.node.style.bottom = "";

    if (!drag.moving) {
      tryToPlay(drag.card, drag.node);
      return;
    }
    // Dropped above the hand, on the table: play it
    if (event.clientY < drag.handTop - 30 && tryToPlay(drag.card, null, { x: event.clientX, y: event.clientY })) return;

    // Otherwise: new place in the hand
    const order = app.state.hands[HUMAN].filter((card) => card !== drag.card);
    order.splice(drag.index, 0, drag.card);
    Game.reorderHand(app.state, HUMAN, order);
    save();
    renderHand();
  }

  // ---------------------------------------------------------------------------
  // Starting and leaving games
  // ---------------------------------------------------------------------------

  function startGame(practice = false) {
    cancelPending();
    UI.closeAllDialogs();
    app.practice = practice;
    app.log = [];
    const opponents = Cards.shuffle(OPPONENT_NAMES.slice(), Math.random).slice(0, 3);
    app.state = Game.createGame({ firstAnnouncer: Math.floor(Math.random() * 4), names: ["", ...opponents] });
    sortHumanHand();
    byId("home").hidden = true;
    applyLook();
    advance();
  }

  function resumeGame() {
    const saved = storage.read("barbu.game", null);
    if (!saved) return startGame();
    cancelPending();
    UI.closeAllDialogs();
    app.state = saved.state;
    app.practice = Boolean(saved.practice);
    app.log = saved.log || [];
    byId("home").hidden = true;
    applyLook();
    advance();
  }

  function showHome() {
    cancelPending();
    UI.closeAllDialogs();
    if (app.state) save();
    const saved = storage.read("barbu.game", null);
    const home = byId("home");
    const logo = el("img.home-logo", { src: "img/logo-large.png", alt: "" });
    home.replaceChildren(el("div.home-inner", {},
      logo,
      el("h1.home-title", {}, "Barbu"),
      el("p.home-subtitle", {}, t("app.subtitle")),
      saved ? el("button.button.primary.big", { type: "button", onclick: resumeGame }, t("menu.resume")) : null,
      el(`button.button.big${saved ? "" : ".primary"}`, {
        type: "button",
        onclick: () => (saved ? UI.confirmDialog(t("menu.confirmNew"), () => startGame(false)) : startGame(false)),
      }, t("menu.newGame")),
      el("button.button.big", { type: "button", onclick: () => openTutorial(0) }, t("menu.tutorial")),
      el("button.button.big", { type: "button", onclick: openRules }, t("menu.rules")),
      el("button.button.big", { type: "button", onclick: openSettings }, t("menu.settings")),
      el("div.home-languages", {}, Object.entries(I18n.LANGUAGES).map(([code, label]) =>
        el(`button${code === app.settings.language ? ".current" : ""}`, {
          type: "button",
          onclick: () => { app.settings.language = code; saveSettings(); applyLook(); showHome(); },
        }, label)))));
    home.hidden = false;
  }

  function confirmLeave(action) {
    if (app.state && app.state.phase !== "gameOver" && byId("home").hidden) UI.confirmDialog(t("menu.confirmNew"), action);
    else action();
  }

  // ---------------------------------------------------------------------------
  // Settings
  // ---------------------------------------------------------------------------

  function openSettings() {
    let editPhoto = () => {};
    const body = el("div");
    const handle = UI.openDialog(body, { wide: true, onClose: () => { if (app.state && byId("home").hidden) render(); } });

    const update = (change) => {
      Object.assign(app.settings, change);
      saveSettings();
      applyLook();
      draw();
      if (app.state && byId("home").hidden) render();
    };

    function select(options, value, onChange) {
      const node = el("select", { onchange: (event) => onChange(event.target.value) },
        options.map(([optionValue, label]) => el("option", { value: optionValue, selected: String(optionValue) === String(value) }, label)));
      return node;
    }

    function backChoice(id) {
      const node = el(`button.back-choice${app.settings.back === id ? ".selected" : ""}`, {
        type: "button",
        title: t(`collection.${id.split("-")[0]}`),
        onclick: () => update({ back: id }),
      }, UI.backElement({ back: id, photo: app.settings.photo }));
      return node;
    }

    function draw() {
      const sample = [Cards.makeCard(Cards.HEARTS, Cards.QUEEN), Cards.makeCard(Cards.SPADES, Cards.ACE), Cards.makeCard(Cards.DIAMONDS, 7)];
      body.replaceChildren(
        el("h2", {}, t("settings.title")),

        el("div.settings-section", {}, el("div.settings-row", {},
          el("label", {}, t("settings.language"),
            select(Object.entries(I18n.LANGUAGES), app.settings.language, (value) => update({ language: value }))),
          el("label", {}, t("settings.name"),
            el("input", { type: "text", maxlength: "16", value: app.settings.name, placeholder: t("player.you"),
              onchange: (event) => update({ name: event.target.value }) })),
          el("label", {}, t("settings.sortTime"),
            select([30, 60, 90, 120, 180].map((s) => [s, t("seconds", { n: s })]), app.settings.sortTime, (value) => update({ sortTime: Number(value) }))),
          el("label", {}, t("settings.sound"),
            select([[true, t("sound.on")], [false, t("sound.off")]], app.settings.sound, (value) => update({ sound: value === "true" }))),
          el("label", {}, t("settings.speed"),
            select(["slow", "normal", "fast"].map((s) => [s, t(`speed.${s}`)]), app.settings.speed, (value) => update({ speed: value }))))),

        el("div.settings-section", {}, el("h3", {}, t("settings.sortOrder")), el("div.settings-row", {},
          select(SUIT_ORDERS.map((order, index) => [index, order.map((suit) => Cards.SUIT_SYMBOLS[suit]).join("  ")]),
            app.settings.sortOrder, (value) => update({ sortOrder: Number(value) })),
          select([[false, t("settings.ascending")], [true, t("settings.descending")]], app.settings.descending,
            (value) => update({ descending: value === "true" })))),

        el("div.settings-section", {}, el("h3", {}, t("settings.table")),
          el("div.swatches", {}, Themes.TABLES.map((id) => el(`button.swatch${app.settings.table === id ? ".selected" : ""}`, {
            type: "button", onclick: () => update({ table: id }),
          }, el(`div.preview.table-${id}`), t(`table.${id}`))))),

        el("div.settings-section", {}, el("h3", {}, t("settings.faces")),
          el("p.hint", {}, t("settings.facesHelp")),
          el("div.faces-row", {}, Themes.FACES.map((id) => {
            // Preview with this face style, then go back to the current one
            UI.setFaceStyle(id);
            const preview = sample.map((card) => UI.cardElement(card));
            UI.setFaceStyle(app.settings.face);
            const deck = Themes.deckOf(id);
            return el(`button.face-choice.face-${deck ? "deck" : id}${app.settings.face === id ? ".selected" : ""}`, {
              type: "button",
              // An illustrated deck comes with its matching table (it can still be changed)
              onclick: () => update(deck ? { face: id, table: root.BarbuDecks.tableFor(deck) } : { face: id }),
            }, el("div.cards", {}, preview), t(`face.${id}`));
          }))),

        el("div.settings-section", {}, el("h3", {}, t("settings.photo")),
          el("div.photo-row", {},
            app.settings.photo ? backChoice(Themes.PHOTO_BACK) : null,
            el("div", {},
              el("p.hint", {}, t("settings.photoHelp")),
              el("div.settings-row", {},
                el("button.button", { type: "button", onclick: () => byId("photo-input").click() }, t("settings.choosePhoto")),
                app.settings.photo ? el("button.button", { type: "button", onclick: () => editPhoto() }, t("settings.editPhoto")) : null,
                app.settings.photo ? el("button.button", { type: "button", onclick: () => {
                  storage.write("barbu.photo", null);
                  storage.write("barbu.photoSource", null);
                  storage.write("barbu.photoEdit", null);
                  update({ photo: null, back: app.settings.back === Themes.PHOTO_BACK ? Themes.DEFAULT_BACK : app.settings.back });
                } }, t("settings.removePhoto")) : null)))),

        el("div.settings-section", {}, el("h3", {}, t("settings.backs")),
          Themes.BACK_COLLECTIONS.map((collection) => [
            el("div.collection-title", {}, t(`collection.${collection.id}`)),
            el("div.backs-grid", {}, Themes.backIds(collection).map(backChoice)),
          ])),

        el("div.dialog-actions", {}, el("button.button.primary", { type: "button", onclick: () => handle.close() }, t("settings.close"))));
    }

    // The player's own photo: cropped to the card's shape, made smaller, stored on this computer
    // The player's own photo: chosen, then placed and adjusted in the photo editor
    const savePhoto = ({ photo, source, settings }) => {
      storage.write("barbu.photo", photo);
      storage.write("barbu.photoSource", source);
      storage.write("barbu.photoEdit", settings);
      update({ photo, back: Themes.PHOTO_BACK });
    };
    editPhoto = () => root.BarbuPhoto.openEditor(
      storage.read("barbu.photoSource", null) || app.settings.photo, storage.read("barbu.photoEdit", null), savePhoto);
    byId("photo-input").onchange = (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (file) root.BarbuPhoto.loadFile(file, (source) => root.BarbuPhoto.openEditor(source, null, savePhoto));
    };

    draw();
  }

  function openRules() {
    UI.rulesDialog({ onTutorial: () => openTutorial(0) });
  }

  // ---------------------------------------------------------------------------
  // Tutorial
  // ---------------------------------------------------------------------------

  function openTutorial(startAt = 0) {
    let index = typeof startAt === "number" ? startAt : 0;
    const body = el("div");
    const handle = UI.openDialog(body, { wide: true, onClose: () => {} });
    const lessons = Tutorial.LESSONS;

    function illustration(spec) {
      if (!spec) return null;
      if (spec.cards) return el("div.illustration.cards-row", {}, spec.cards.map((card) => UI.cardElement(card)));
      if (spec.trick) {
        return el("div.illustration", {}, spec.trick.map((card, i) =>
          el(`figure${spec.winner === i ? ".winner" : ""}`, {}, UI.cardElement(card), el("figcaption", {}, names()[(i + 1) % 4]))));
      }
      if (spec.contracts) {
        return el("div.illustration", {}, Rules.CONTRACTS.map((contract) =>
          el("div.contract-mini", {}, el("b", {}, t(`contract.${contract}`)), t(`rule.${contract}`))));
      }
      if (spec.domino) {
        const layout = Rules.emptyLayout();
        for (const row of spec.domino.rows) if (row) layout[row.suit] = { low: row.low, high: row.high };
        return el("div.illustration", {}, UI.dominoBoard(layout, spec.domino.start));
      }
      return null;
    }

    function exercise(spec) {
      if (!spec) return null;
      const feedback = el("div.exercise-feedback", {}, t("tutorial.tryIt"));
      const hand = el("div.exercise-hand", {}, spec.hand.map((card) => {
        const node = UI.cardElement(card);
        node.addEventListener("click", () => {
          const right = spec.correct.includes(card);
          feedback.textContent = right ? t("tutorial.correct") : t("tutorial.wrong");
          feedback.className = `exercise-feedback ${right ? "good" : "bad"}`;
          node.classList.toggle("right", right);
        });
        return node;
      }));
      const trick = el("div.illustration", {}, spec.trick.map((card, i) =>
        el("figure", {}, UI.cardElement(card), el("figcaption", {}, names()[(i + 1) % 4]))));
      return el("div", {}, trick, hand, feedback);
    }

    function draw() {
      const lesson = lessons[index];
      body.replaceChildren(
        el("h2", {}, t("tutorial.title")),
        el("div.tutorial", {},
          el("ul.lesson-list", {}, lessons.map((item, i) => el("li", {},
            el(`button${i === index ? ".current" : ""}`, { type: "button", onclick: () => { index = i; draw(); } }, t(`lesson.${item.id}.title`))))),
          el("div.lesson", {},
            el("h3", {}, t(`lesson.${lesson.id}.title`)),
            el("div", { html: UI.richText(t(`lesson.${lesson.id}.body`)) }),
            illustration(lesson.illustration),
            exercise(lesson.exercise),
            lesson.practice ? el("p.hint", {}, t("tutorial.practiceHelp")) : null,
            el("div.tutorial-nav", {},
              el("span.step", {}, t("tutorial.step", { n: index + 1, total: lessons.length })),
              el("button.button", { type: "button", disabled: index === 0, onclick: () => { index -= 1; draw(); } }, t("tutorial.prev")),
              index < lessons.length - 1
                ? el("button.button.primary", { type: "button", onclick: () => { index += 1; draw(); } }, t("tutorial.next"))
                : null,
              el(`button.button${index === lessons.length - 1 ? ".primary" : ""}`, {
                type: "button",
                onclick: () => { handle.remove(); confirmLeave(() => startGame(true)); },
              }, t("tutorial.practice"))))));
    }

    draw();
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------

  async function init() {
    await storage.load();
    Object.assign(app.settings, storage.read("barbu.settings", {}));
    app.settings.photo = storage.read("barbu.photo", null);
    applyLook();

    byId("btn-home").addEventListener("click", showHome);
    byId("btn-settings").addEventListener("click", openSettings);
    byId("btn-sound").addEventListener("click", () => {
      app.settings.sound = !app.settings.sound;
      saveSettings();
      applyLook();
      Sound.unlock();
      if (app.settings.sound) Sound.yourTurn();
    });
    // Browsers only play sound after the first click or key press
    root.addEventListener("pointerdown", Sound.unlock);
    root.addEventListener("keydown", Sound.unlock);
    byId("btn-rules").addEventListener("click", openRules);
    byId("btn-scoresheet").addEventListener("click", () => {
      if (app.state) UI.scoresheetDialog(app.state, names());
    });
    byId("btn-last-trick").addEventListener("click", () => {
      if (app.state && app.state.lastTrick) UI.lastTrickDialog(app.state, names());
    });
    byId("coach-toggle").addEventListener("change", (event) => {
      app.settings.coach = event.target.checked;
      if (app.practice && !event.target.checked) app.practice = false;
      saveSettings();
      if (app.state && app.state.phase === "playing" && app.state.current === HUMAN) waitForHuman();
      else if (!event.target.checked) UI.showCoach(null);
    });

    const hand = byId("hand");
    hand.addEventListener("pointerdown", onPointerDown);
    hand.addEventListener("pointermove", onPointerMove);
    hand.addEventListener("pointerup", onPointerUp);
    hand.addEventListener("pointercancel", onPointerUp);
    // Hovering a card opens the fan around it
    hand.addEventListener("pointerover", (event) => {
      const node = event.target.closest("#hand .card");
      if (!node || app.drag) return;
      UI.setFocusedCard(Number(node.dataset.card));
      UI.layoutHand(app.handNodes);
    });
    hand.addEventListener("pointerleave", () => {
      UI.setFocusedCard(null);
      if (!app.drag) UI.layoutHand(app.handNodes);
    });
    root.addEventListener("resize", () => { if (app.state) UI.layoutHand(app.handNodes); });

    UI.renderPanel(null, names(), []);
    showHome();
  }

  // Exposed for the automatic tests of the interface
  root.BarbuApp = { app, startGame, resumeGame, showHome, openSettings, openTutorial, openRules };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(window);
