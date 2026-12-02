/*
 * Game journal, for studying the computer players: every hand is written down as it is played
 * (the four hands as dealt, the contract, every card in order, the points) into a text file.
 *
 * It only works in the desktop app, and only on a computer where it was switched on with
 * journal_on.bat (which tells the app in which folder to write). Everywhere else it does nothing.
 */
(function (root) {
  "use strict";

  const Cards = root.BarbuCards;
  const RANKS = { 11: "J", 12: "Q", 13: "K", 14: "A" };
  const SUITS = ["♠", "♥", "♦", "♣"];

  const journal = {
    enabled: false,
    file: null, // one file per game
    lines: [],
    names: [],

    /** Asks the desktop app whether the journal is switched on. */
    async init(storage) {
      this.storage = storage;
      try {
        this.enabled = Boolean(storage.desktop && storage.desktop.journal_enabled && await storage.desktop.journal_enabled());
      } catch (error) {
        this.enabled = false;
      }
    },

    /** A new game: a new file, named after its date and time. */
    newGame() {
      if (!this.enabled) return;
      const now = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      this.file = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_` +
        `${pad(now.getHours())}h${pad(now.getMinutes())}.txt`;
    },

    /** The hand starts: the four hands as dealt. */
    startHand(state, names) {
      if (!this.enabled) return;
      if (!this.file) this.newGame();
      this.names = names;
      this.lines = [`=== Hand ${state.handIndex + 1} — announcer: ${names[state.announcer]} — totals: ${this.totals(state)}`];
      state.hands.forEach((hand, player) => this.lines.push(`  ${names[player].padEnd(10)} ${this.handText(hand)}`));
    },

    announce(state) {
      if (!this.enabled || this.lines.length === 0) return;
      const start = state.contract === "domino" ? ` from ${this.rank(state.dominoStart)}` : "";
      this.lines.push(`  Contract: ${state.contract}${start}`);
    },

    /** A card played; `trickStart` marks the first card of a trick. */
    play(player, card, trickStart) {
      if (!this.enabled || this.lines.length === 0) return;
      const text = `${this.names[player]} ${this.card(card)}`;
      if (trickStart) this.lines.push(`  ${text}`);
      else this.lines[this.lines.length - 1] += `, ${text}`;
    },

    pass(player) {
      if (!this.enabled || this.lines.length === 0) return;
      this.lines.push(`  ${this.names[player]} passes`);
    },

    /** The hand is over: the points, then the hand is added to the game's file. */
    endHand(state) {
      if (!this.enabled || this.lines.length === 0) return;
      const points = state.handPoints.map((p, player) => `${this.names[player]} ${p > 0 ? "+" : ""}${p}`).join(", ");
      this.lines.push(`  Points: ${points}`, `  Totals: ${this.totals(state)}`, "");
      const text = this.lines.join("\n") + "\n";
      this.lines = [];
      this.storage.desktop.append_journal(this.file, text).catch(() => {});
    },

    totals(state) {
      return state.totals.map((t, player) => `${this.names[player] || player} ${t}`).join(", ");
    },
    rank(rank) {
      return RANKS[rank] || String(rank);
    },
    card(card) {
      return this.rank(Cards.rankOf(card)) + SUITS[Cards.suitOf(card)];
    },
    handText(hand) {
      return hand.slice().sort((a, b) => a - b).map((card) => this.card(card)).join(" ");
    },
  };

  root.BarbuJournal = journal;
})(window);
