/*
 * The tutorial window: short lessons with pictures and small exercises, then a practice game.
 * The lessons themselves (texts, exercises) are in tutorial.js.
 */
(function (root) {
  "use strict";

  const Rules = root.BarbuRules;
  const Tutorial = root.BarbuTutorial;
  const UI = root.BarbuUI;
  const Dialogs = root.BarbuDialogs;
  const { t } = root.BarbuI18n;
  const { el } = UI;

  /**
   * Opens the tutorial at lesson `startAt`. `names` are the seat names used in the examples,
   * `onPractice()` starts a practice game (hints always on).
   */
  function open({ startAt = 0, names, onPractice }) {
    let index = typeof startAt === "number" ? startAt : 0;
    const body = el("div");
    const handle = Dialogs.openDialog(body, { wide: true, onClose: () => {} });
    const lessons = Tutorial.LESSONS;

    function illustration(spec) {
      if (!spec) return null;
      if (spec.cards) return el("div.illustration.cards-row", {}, spec.cards.map((card) => UI.cardElement(card)));
      if (spec.trick) {
        return el("div.illustration", {}, spec.trick.map((card, i) =>
          el(`figure${spec.winner === i ? ".winner" : ""}`, {}, UI.cardElement(card), el("figcaption", {}, names[(i + 1) % 4]))));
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
        el("figure", {}, UI.cardElement(card), el("figcaption", {}, names[(i + 1) % 4]))));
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
                onclick: () => { handle.remove(); onPractice(); },
              }, t("tutorial.practice"))))));
    }

    draw();
  }

  root.BarbuTutorialScreen = { open };
})(window);
