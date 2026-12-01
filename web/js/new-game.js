/*
 * The "new game" window: the player's name (asked here the first time), the names of the
 * three opponents (drawn at random, or typed), and the kind of game: the full game with
 * the 6 contracts, or only the contracts the player picks (only dominoes, only tricks…).
 */
(function (root) {
  "use strict";

  const Rules = root.BarbuRules;
  const Names = root.BarbuNames;
  const Dialogs = root.BarbuDialogs;
  const { t } = root.BarbuI18n;
  const { el } = root.BarbuUI;

  const MAX_NAME = 16;
  const ROUNDS = [1, 2, 3, 4];

  /**
   * Opens the window. `settings` holds what was chosen last time (name, setup);
   * `onStart({ name, opponents, contracts, rounds, setup })` starts the game.
   */
  function open({ settings, onStart }) {
    const firstTime = !settings.name;
    const last = settings.setup || {};
    let custom = last.custom === true;
    const picked = new Set(Array.isArray(last.contracts) && last.contracts.length ? last.contracts : ["domino"]);
    let rounds = ROUNDS.includes(last.rounds) ? last.rounds : 1;
    // Names typed by the player are kept for next time; drawn ones are drawn again
    const opponents = Array.isArray(last.opponents) && last.opponents.length === 3
      ? last.opponents.slice()
      : Names.draw(3, [settings.name]);

    const nameInput = el("input.text-input", {
      type: "text", maxlength: String(MAX_NAME), value: settings.name || "",
      placeholder: t("player.you"), autocomplete: "given-name",
    });
    const opponentInputs = [0, 1, 2].map((i) => el("input.text-input", {
      type: "text", maxlength: String(MAX_NAME), value: opponents[i], "aria-label": t("setup.seat", { n: i + 1 }),
    }));
    let typedNames = Array.isArray(last.opponents);
    opponentInputs.forEach((input) => input.addEventListener("input", () => { typedNames = true; }));

    function reroll(index) {
      const avoid = [nameInput.value, ...opponentInputs.map((input) => input.value)];
      const [name] = Names.draw(1, avoid);
      if (name) opponentInputs[index].value = name;
    }

    const body = el("div.new-game");
    const message = el("p.form-error", { role: "alert" });
    const handle = Dialogs.openDialog(body, { onClose: () => {} });

    function draw() {
      const handCount = Rules.PLAYER_COUNT * (custom ? picked.size : Rules.CONTRACTS.length) * (custom ? rounds : 1);
      body.replaceChildren(
        el("h2", {}, t("setup.title")),
        firstTime ? el("p.subtitle", {}, t("setup.welcome")) : null,
        el("label.field", {}, el("span", {}, t("setup.you")), nameInput),

        el("fieldset.field", {},
          el("legend", {}, t("setup.opponents")),
          el("p.hint", {}, t("setup.opponentsHelp")),
          el("div.opponent-fields", {}, opponentInputs.map((input, index) => el("div.opponent-field", {},
            input,
            el("button.button.icon", { type: "button", title: t("setup.reroll"), "aria-label": t("setup.reroll"),
              onclick: () => reroll(index) }, "🎲")))),
          el("button.button.small", { type: "button", onclick: () => {
            const fresh = Names.draw(3, [nameInput.value]);
            opponentInputs.forEach((input, i) => { input.value = fresh[i]; });
            typedNames = false;
          } }, t("setup.rerollAll"))),

        el("fieldset.field", {},
          el("legend", {}, t("setup.mode")),
          el("label.choice", {},
            el("input", { type: "radio", name: "mode", checked: !custom, onchange: () => { custom = false; draw(); } }),
            el("span", {}, el("strong", {}, t("setup.classic")), el("small", {}, t("setup.classicHelp")))),
          el("label.choice", {},
            el("input", { type: "radio", name: "mode", checked: custom, onchange: () => { custom = true; draw(); } }),
            el("span", {}, el("strong", {}, t("setup.custom")), el("small", {}, t("setup.customHelp")))),
          custom ? el("div.custom-mode", {},
            el("div.contract-checks", {}, Rules.CONTRACTS.map((contract) => el("label.check", {},
              el("input", { type: "checkbox", checked: picked.has(contract), onchange: (event) => {
                if (event.target.checked) picked.add(contract);
                else picked.delete(contract);
                draw();
              } }),
              t(`contract.${contract}`)))),
            el("label.inline", {}, t("setup.rounds"),
              el("select", { onchange: (event) => { rounds = Number(event.target.value); draw(); } },
                ROUNDS.map((n) => el("option", { value: n, selected: n === rounds }, n))))) : null,
          el("p.hint.hand-count", {}, t("setup.handsCount", { n: handCount }))),

        message,
        el("div.dialog-actions", {},
          el("button.button", { type: "button", onclick: () => handle.close() }, t("setup.cancel")),
          el("button.button.primary", { type: "button", onclick: start }, t("setup.start"))));
    }

    function start() {
      if (custom && picked.size === 0) {
        message.textContent = t("setup.needContract");
        return;
      }
      const name = nameInput.value.trim().slice(0, MAX_NAME);
      const typed = opponentInputs.map((input) => input.value.trim().slice(0, MAX_NAME));
      // An empty field gets a drawn name
      const fill = Names.draw(3, [name, ...typed]);
      const names = typed.map((value, i) => value || fill[i]);
      const contracts = custom ? Rules.CONTRACTS.filter((contract) => picked.has(contract)) : Rules.CONTRACTS.slice();
      handle.remove();
      onStart({
        name,
        opponents: names,
        contracts,
        rounds: custom ? rounds : 1,
        setup: { custom, contracts: [...picked], rounds, opponents: typedNames ? names : null },
      });
    }

    draw();
    (firstTime ? nameInput : body.querySelector(".button.primary")).focus();
  }

  root.BarbuNewGame = { open };
})(window);
