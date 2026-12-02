/*
 * The conductor: runs the game loop (look at the phase, then let a computer player think,
 * wait for the player, or show what happened), starts and saves games, and opens the
 * home screen and the windows. Online tables plug into the same loop (online.js).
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
  const Dialogs = root.BarbuDialogs;
  const { t } = I18n;
  const { el, byId } = UI;

  const HUMAN = 0;
  const Sound = root.BarbuSound;
  const storage = root.BarbuStorage;
  const Journal = root.BarbuJournal;

  /** Pauses (ms) before a computer player moves, after a trick, after an announce, per speed. */
  const DELAYS = {
    slow: { play: 2600, trick: 2200, announce: 1800 },
    normal: { play: 1800, trick: 1600, announce: 1300 },
    fast: { play: 900, trick: 1000, announce: 800 },
    instant: { play: 1, trick: 1, announce: 1 }, // only for the automatic interface test
  };

  const DEFAULT_SETTINGS = {
    language: I18n.detectLanguage(),
    name: "",
    table: "classic",
    back: Themes.DEFAULT_BACK,
    face: "classic",
    sortOrder: 0, // index in Cards.SUIT_ORDERS
    descending: false,
    sortTime: 90,
    speed: "normal",
    coach: false,
    sound: true,
    dealScene: true, // shuffle, cut and deal shown before each hand (dealing.js)
    zoom: 1, // display size, for those who see less well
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
    round: 0, // changes each time the table is left or restarted (see stillHere)
    collecting: false, // a trick is being swept off the table
    online: null, // online table, run by online.js (null when playing alone)
  };

  // Online tables (online.js) use the game loop and the drawing functions below
  const online = root.BarbuOnline.create(app, {
    cancelPending, sortHumanHand, applyLook, advance, announce, playCard, passTurn, save, addLog, render,
    showHome, presentAnnounce, presentPlay, showEvents, sweepTrick, presentCollected, waitForHuman,
    askHumanContract, showTrickWinner, showHandSummary, showGameOver, names, renderHand, showDeal,
  });

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  function names() {
    const opponents = app.state ? app.state.names.slice(1) : root.BarbuNames.POOL.slice(0, 3);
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
    app.round += 1; // callbacks of animations still running belong to the old table: ignored
    app.collecting = false;
    // Nothing of the old table stays on screen: dealing scene, sorting panel, messages
    root.BarbuDealing.stop();
    byId("banner").replaceChildren();
    UI.setStatus("");
  }

  /**
   * Wraps the callback of an animation so that it does nothing if the game was left or
   * restarted meanwhile (otherwise an old animation could move the new game forward).
   */
  function stillHere(action) {
    const round = app.round;
    return (...args) => { if (round === app.round) action(...args); };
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
    if (online.isGuest()) return; // a guest only holds a view of the host's game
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

  /** The player's hand in a new order (sorted, or a card dragged to a new place). */
  function setHandOrder(order) {
    Game.reorderHand(app.state, HUMAN, order);
    if (online.isGuest()) online.sendToHost({ type: "reorder", order });
    save();
  }

  function sortHumanHand() {
    const order = Cards.SUIT_ORDERS[app.settings.sortOrder] || Cards.SUIT_ORDERS[0];
    let sorted = Cards.sortCards(app.state.hands[HUMAN], order);
    if (app.settings.descending) {
      sorted = order.flatMap((suit) => sorted.filter((card) => Cards.suitOf(card) === suit).reverse());
    }
    setHandOrder(sorted);
  }

  // ---------------------------------------------------------------------------
  // Look and language
  // ---------------------------------------------------------------------------

  function applyLook() {
    document.documentElement.style.setProperty("--zoom", String(app.settings.zoom || 1));
    const body = document.body;
    if (!Themes.FACES.includes(app.settings.face)) app.settings.face = "classic";
    if (!Themes.TABLES.includes(app.settings.table)) app.settings.table = "classic";
    const deck = Themes.deckOf(app.settings.face);
    body.className = `table-${app.settings.table} face-${deck ? "deck" : app.settings.face}`;
    body.classList.toggle("zoomed", (app.settings.zoom || 1) > 1.1);
    UI.setFaceStyle(app.settings.face);
    I18n.setLanguage(app.settings.language);
    for (const node of document.querySelectorAll("[data-i18n]")) node.textContent = t(node.dataset.i18n);
    for (const node of document.querySelectorAll("[data-i18n-label]")) {
      node.setAttribute("aria-label", t(node.dataset.i18nLabel));
      node.title = t(node.dataset.i18nLabel);
    }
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
      case "announcing":
        if (state.announcer === HUMAN) return askHumanContract();
        return online.remoteSeat(state.announcer) ? waitForRemote(state.announcer) : computerAnnounces();
      case "playing":
        if (state.current === HUMAN) return waitForHuman();
        return online.remoteSeat(state.current) ? waitForRemote(state.current) : computerPlays();
      case "trickEnd": return finishTrick();
      case "handOver": return showHandSummary();
      case "gameOver": return showGameOver();
      default: return undefined;
    }
  }

  /** Beginning of a hand: time for the player to arrange the cards. */
  /** How long the dealing scene lasts compared to normal, for each speed setting. */
  const DEAL_SPEED = { slow: 1.3, normal: 1, fast: 0.65, instant: 0 };

  /** The new cards arrive: shuffled, cut and dealt in front of everybody (or simply dealt). */
  function showDeal(then) {
    const speed = DEAL_SPEED[app.settings.speed] ?? 1;
    if (!app.settings.dealScene || speed === 0) {
      UI.dealAnimation();
      for (let card = 0; card < 52; card++) Sound.cardDealt(0.38 + card * 0.026);
      then();
      return;
    }
    // Online, nobody waits for a click: the scene plays by itself on every screen
    root.BarbuDealing.play({
      announcer: app.state.announcer, names: names(), settings: app.settings, speed, interactive: !app.online,
    }, stillHere(then));
  }

  function startSorting() {
    byId("hand").replaceChildren(); // new cards: dealt, not slid from the previous hand
    render();
    online.share({ kind: "sorting", sortTime: app.settings.sortTime });
    for (const seat of online.remoteSeats()) seat.ready = false;
    showDeal(startSortingTime);
  }

  /** Time for the player to arrange their cards; online, the hand starts when everybody is ready. */
  function startSortingTime() {
    const total = app.settings.sortTime;
    const endsAt = Date.now() + total * 1000;
    const finish = () => {
      if (!app.sorting) return;
      clearInterval(app.sorting.interval);
      app.sorting = null;
      UI.setStatus("");
      addLog(`— ${t("top.hand", { n: app.state.handIndex + 1, total: Game.handsInGame(app.state) })} —`);
      Journal.startHand(app.state, names());
      Game.startAnnouncing(app.state);
      online.share({ kind: "announcing" });
      advance();
    };
    // Online, the hand starts when everybody is ready (or when the time is up)
    const readyOrTimeUp = (timeUp) => {
      if (!app.sorting) return;
      const waiting = online.remoteSeats().filter((seat) => !seat.ready);
      if (timeUp || (app.sorting.ready && waiting.length === 0)) finish();
      else if (app.sorting.ready) UI.setStatus(t("online.waitingReady", { names: waiting.map((seat) => seat.name).join(", ") }));
    };
    const update = UI.sortingPanel({
      secondsLeft: total,
      totalSeconds: total,
      onSort: () => { sortHumanHand(); renderHand(); },
      onReady: () => {
        app.sorting.ready = true;
        byId("banner").replaceChildren();
        readyOrTimeUp(false);
      },
    });
    app.sorting = {
      ready: false,
      check: () => readyOrTimeUp(false),
      interval: setInterval(() => {
        const left = (endsAt - Date.now()) / 1000;
        if (app.sorting && !app.sorting.ready) update(left);
        if (left <= 0) readyOrTimeUp(true);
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
    Dialogs.contractDialog({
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
    if (online.isGuest()) return online.sendToHost({ type: "announce", contract, rank });
    const events = Game.announce(app.state, contract, rank);
    Journal.announce(app.state);
    online.share({ kind: "announced", contract, rank, events });
    return presentAnnounce(contract, rank, events, advance);
  }

  /** The announce, big in the middle of the table, then the game goes on with `then`. */
  function presentAnnounce(contract, rank, events, then) {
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
    }, stillHere(() => {
      showEvents(events);
      then();
    }));
  }

  /** A player of another browser must play: their move will come through the connection. */
  function waitForRemote(player) {
    render();
    const name = names()[player];
    UI.setStatus(app.state.phase === "announcing" ? t("announce.thinking", { name }) : t("turn.waiting", { name }));
  }

  /** Domino: the player whose turn it is cannot place anything and passes. */
  function passTurn() {
    if (online.isGuest()) return online.sendToHost({ type: "pass" });
    Journal.pass(app.state.current);
    const events = Game.passTurn(app.state);
    online.share({ kind: "passed", events });
    UI.setStatus("");
    showEvents(events);
    render();
    return advance();
  }

  function waitForHuman() {
    const state = app.state;
    const legal = Game.legalCards(state);
    // Domino: nothing to place, the player passes with the button (never automatically)
    if (Game.mustPass(state)) {
      render();
      Sound.yourTurn();
      UI.passPanel(t("turn.mustPass"), t("action.pass"), passTurn);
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
      // Someone else already moved the game on (should not happen): do not play twice
      if (app.state.phase !== "playing" || app.state.current !== player) return;
      if (Game.mustPass(app.state)) {
        passTurn();
        return;
      }
      const card = AI.chooseCard(app.state);
      playCard(card);
    });
  }

  function playCard(card, origin = null) {
    if (online.isGuest()) return online.sendToHost({ type: "play", card });
    const player = app.state.current;
    const before = app.state.trick.length;
    const events = Game.playCard(app.state, card);
    Journal.play(player, card, before === 0);
    online.share({ kind: "played", player, card, before, events });
    presentPlay(player, card, before, origin, events);
    return advance();
  }

  /** The card glides from where it was (the player's hand, or the opponent's seat) to the table. */
  function presentPlay(player, card, before, origin, events) {
    Sound.cardPlayed();
    UI.showCoach(null);
    UI.setStatus("");
    render({ animateFrom: before, freshCard: card, player, origin });
    showEvents(events);
  }

  /** Four cards are on the table: show the winner, then slide the trick to their pile. */
  function finishTrick() {
    if (app.collecting) return; // already being collected
    app.collecting = true;
    const winner = Rules.winningPlay(app.state.trick).player;
    showTrickWinner(winner);
    later(delays().trick, () => {
      online.share({ kind: "collecting", winner });
      sweepTrick(winner, () => later(0, () => {
        app.collecting = false;
        const events = Game.collectTrick(app.state);
        online.share({ kind: "collected", winner, events });
        presentCollected(winner, events);
        advance();
      }));
    });
  }

  function showTrickWinner(winner) {
    UI.setStatus(winner === HUMAN ? t("event.youTrick") : t("event.trick", { name: names()[winner] }));
    render({ winner, animateFrom: app.state.trick.length });
  }

  function sweepTrick(winner, done) {
    Sound.trickCollected();
    UI.collectTrick(winner, stillHere(done));
  }

  function presentCollected(winner, events) {
    addLog(winner === HUMAN ? t("event.youTrick") : t("event.trick", { name: names()[winner] }));
    if (app.state.phase === "handOver" && app.state.tricksPlayed < 13) {
      UI.toast(t("event.stopped"), "gold");
      addLog(t("event.stopped"));
    }
    showEvents(events);
    UI.setStatus("");
    render();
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
    Journal.endHand(app.state);
    render();
    UI.setStatus("");
    UI.countHand(app.state, names(), { tick: Sound.tick, done: Sound.counted }, stillHere(() => later(900, openHandSummary)));
  }

  function openHandSummary() {
    UI.clearCounting();
    const isLast = app.state.handIndex === Game.handsInGame(app.state) - 1;
    Dialogs.handSummaryDialog(app.state, names(), {
      isLast,
      // Online, the host deals the next hand; the guests' window closes when it arrives
      waiting: online.isGuest() ? t("online.waitingHost") : null,
      onNext: () => {
        if (online.isGuest()) return;
        Game.nextHand(app.state);
        if (app.state.phase !== "gameOver") sortHumanHand();
        advance();
      },
    });
  }

  /** Finished games are kept (the 100 most recent) so their score sheets can be seen again. */
  const HISTORY_SIZE = 100;

  function recordFinishedGame() {
    const state = app.state;
    if (state.recorded) return;
    state.recorded = true;
    const entry = {
      date: new Date().toISOString(),
      names: names(),
      mode: Game.modeOf(state),
      totals: state.totals,
      history: state.history,
      practice: app.practice,
    };
    storage.write("barbu.history", [entry, ...readHistory()].slice(0, HISTORY_SIZE));
  }

  function readHistory() {
    const entries = storage.read("barbu.history", []);
    return Array.isArray(entries) ? entries.filter((entry) => entry && Array.isArray(entry.totals)) : [];
  }

  function openHistory() {
    Dialogs.historyDialog(readHistory(), {
      onView: (entry) => Dialogs.scoresheetDialog(entry, entry.names),
      onClear: () => storage.write("barbu.history", []),
    });
  }

  function showGameOver() {
    online.share({ kind: "gameOver" });
    recordFinishedGame();
    save();
    render();
    Sound.gameOver(Game.ranking(app.state)[0] === HUMAN);
    Dialogs.gameOverDialog(app.state, names(), Game.ranking(app.state), {
      onAgain: app.online ? null : () => startGame(app.practice), // online: a new table from the lobby
      onHome: showHome,
    });
  }

  // ---------------------------------------------------------------------------
  // Playing a card from the hand (clicks and drags: see hand-input.js)
  // ---------------------------------------------------------------------------

  function tryToPlay(card, node, origin = null) {
    const state = app.state;
    if (online.isGuest() && app.online.waiting) return false;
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

  // ---------------------------------------------------------------------------
  // Starting and leaving games
  // ---------------------------------------------------------------------------

  /**
   * Starts a game. Without options (practice game, "play again"), the last settings are used:
   * same opponents and same kind of game.
   */
  function startGame(practice = false, options = null) {
    cancelPending();
    Dialogs.closeAllDialogs();
    online.leave();
    const setup = options || lastSetup();
    app.practice = practice;
    app.log = [];
    Journal.newGame();
    app.state = Game.createGame({
      firstAnnouncer: Math.floor(Math.random() * 4),
      names: ["", ...setup.opponents],
      contracts: practice ? Rules.CONTRACTS : setup.contracts,
      rounds: practice ? 1 : setup.rounds,
    });
    sortHumanHand();
    byId("home").hidden = true;
    applyLook();
    advance();
  }

  /** The same kind of game as the last one, with the same opponents ("play again"). */
  function lastSetup() {
    if (app.state) {
      const mode = Game.modeOf(app.state);
      return { opponents: app.state.names.slice(1), contracts: mode.contracts, rounds: mode.rounds };
    }
    return { opponents: root.BarbuNames.draw(3, [app.settings.name]), contracts: Rules.CONTRACTS, rounds: 1 };
  }

  /** The "new game" window: names and kind of game, then the game starts. */
  function newGame() {
    root.BarbuNewGame.open({
      settings: app.settings,
      onStart: (choice) => {
        app.settings.name = choice.name;
        app.settings.setup = choice.setup;
        saveSettings();
        startGame(false, choice);
      },
    });
  }

  /** The saved game, if this version can resume it (an old or damaged save is dropped). */
  function savedGame() {
    const saved = storage.read("barbu.game", null);
    if (saved && Game.isResumable(saved.state)) return saved;
    if (saved) storage.write("barbu.game", null);
    return null;
  }

  function resumeGame() {
    const saved = savedGame();
    if (!saved) return startGame();
    cancelPending();
    Dialogs.closeAllDialogs();
    app.state = saved.state;
    app.practice = Boolean(saved.practice);
    app.log = Array.isArray(saved.log) ? saved.log : [];
    byId("home").hidden = true;
    applyLook();
    try {
      advance();
    } catch (error) {
      // A save this version cannot play: start afresh rather than leave a frozen table
      console.error("Could not resume the saved game", error);
      storage.write("barbu.game", null);
      startGame();
    }
  }

  function showHome() {
    cancelPending();
    Dialogs.closeAllDialogs();
    if (app.state) save();
    if (app.online) {
      online.leave();
      app.state = null;
    }
    const saved = savedGame();
    const home = byId("home");
    const logo = el("img.home-logo", { src: "img/logo-large.png", alt: "" });
    // The three ways to play are big tiles; the rest is a row of smaller buttons
    const tile = (icon, title, hint, onclick, primary = false) =>
      el(`button.home-tile${primary ? ".primary" : ""}`, { type: "button", onclick },
        el("span.tile-icon", { "aria-hidden": "true" }, icon),
        el("span.tile-text", {}, el("strong", {}, title), el("small", {}, hint)));
    const link = (icon, label, onclick) =>
      el("button.home-link", { type: "button", onclick }, el("span", { "aria-hidden": "true" }, icon), label);
    let resumeHint = "";
    if (saved) {
      const state = saved.state;
      const place = state.totals.filter((total) => total < state.totals[HUMAN]).length;
      resumeHint = t("home.resumeHint", {
        n: Math.min(state.handIndex + 1, Game.handsInGame(state)), total: Game.handsInGame(state), place: t("places")[place],
      });
    }
    home.replaceChildren(el("div.home-inner", {},
      logo,
      el("h1.home-title", {}, "Barbu"),
      el("p.home-subtitle", {}, t("app.subtitle")),
      el("div.home-tiles", {},
        saved ? tile("▶", t("menu.resume"), resumeHint, resumeGame, true) : null,
        tile("🂡", t("menu.newGame"), t("home.newHint"),
          () => (saved ? Dialogs.confirmDialog(t("menu.confirmNew"), newGame) : newGame()), !saved),
        tile("🌐", t("menu.online"), t("home.onlineHint"), () => root.BarbuLobby.open(lobbyContext()))),
      el("div.home-links", {},
        link("🏆", t("menu.history"), openHistory),
        link("🎓", t("menu.tutorial"), () => openTutorial(0)),
        link("📖", t("menu.rules"), openRules),
        link("⚙", t("menu.settings"), openSettings)),
      el("div.home-languages", {}, Object.entries(I18n.LANGUAGES).map(([code, label]) =>
        el(`button${code === app.settings.language ? ".current" : ""}`, {
          type: "button",
          onclick: () => { app.settings.language = code; saveSettings(); applyLook(); showHome(); },
        }, label)))));
    home.hidden = false;
  }

  function confirmLeave(action) {
    if (app.state && app.state.phase !== "gameOver" && byId("home").hidden) Dialogs.confirmDialog(t("menu.confirmNew"), action);
    else action();
  }

  /** What the online lobby needs from the game. */
  function lobbyContext() {
    return {
      settings: app.settings,
      saveSettings,
      startHosted: online.startHosted,
      joined: online.join,
    };
  }

  function openSettings() {
    root.BarbuSettingsScreen.open({
      settings: app.settings,
      storage,
      update: (change) => {
        Object.assign(app.settings, change);
        saveSettings();
        applyLook();
        if (app.state && byId("home").hidden) render();
      },
      onClose: () => { if (app.state && byId("home").hidden) render(); },
    });
  }

  function openTutorial(startAt = 0) {
    root.BarbuTutorialScreen.open({
      startAt: typeof startAt === "number" ? startAt : 0,
      names: names(),
      onPractice: () => confirmLeave(() => startGame(true)),
    });
  }

  function openRules() {
    Dialogs.rulesDialog({ onTutorial: () => openTutorial(0) });
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------

  async function init() {
    await storage.load();
    await Journal.init(storage);
    Object.assign(app.settings, storage.read("barbu.settings", {}));
    app.settings.photo = storage.read("barbu.photo", null);
    applyLook();

    // Leaving an online table ends it for the others: ask first
    byId("btn-home").addEventListener("click", () => (app.online && app.state && app.state.phase !== "gameOver"
      ? Dialogs.confirmDialog(t("online.confirmLeave"), showHome)
      : showHome()));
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
      if (app.state) Dialogs.scoresheetDialog(app.state, names());
    });
    byId("btn-last-trick").addEventListener("click", () => {
      if (app.state && app.state.lastTrick) Dialogs.lastTrickDialog(app.state, names());
    });
    byId("coach-toggle").addEventListener("change", (event) => {
      app.settings.coach = event.target.checked;
      if (app.practice && !event.target.checked) app.practice = false;
      saveSettings();
      if (app.state && app.state.phase === "playing" && app.state.current === HUMAN) waitForHuman();
      else if (!event.target.checked) UI.showCoach(null);
    });

    root.BarbuHandInput.attach(byId("hand"), {
      nodes: () => app.handNodes,
      play: tryToPlay,
      reorder: (card, index) => {
        const order = app.state.hands[HUMAN].filter((other) => other !== card);
        order.splice(index, 0, card);
        setHandOrder(order);
        renderHand();
      },
    });

    UI.renderPanel(null, names(), []);
    showHome();
    // A shared link to an online table (…/?join=ABC12) opens the lobby with the code filled in
    const joinCode = new URLSearchParams(root.location.search).get("join");
    if (joinCode) root.BarbuLobby.open(lobbyContext(), root.BarbuNet.cleanCode(joinCode));
  }

  // Exposed for the automatic tests of the interface
  root.BarbuApp = { app, startGame, newGame, resumeGame, showHome, openSettings, openTutorial, openRules, openHistory };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(window);
