// Checks the translations: every language has every text, with the same {placeholders}.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

globalThis.window = globalThis;
require("../web/js/i18n.js");
const { TEXTS, LANGUAGES } = globalThis.BarbuI18n;
const Tutorial = require("../web/js/tutorial.js");

const placeholders = (text) => (typeof text === "string" ? (text.match(/\{\w+\}/g) || []).sort().join() : "");

test("the five languages are there", () => {
  assert.deepEqual(Object.keys(LANGUAGES).sort(), ["de", "en", "es", "fr", "it"]);
});

for (const language of Object.keys(LANGUAGES)) {
  test(`${language}: same texts and placeholders as English`, () => {
    for (const [key, english] of Object.entries(TEXTS.en)) {
      assert.ok(key in TEXTS[language], `${language} is missing "${key}"`);
      assert.equal(placeholders(TEXTS[language][key]), placeholders(english), `${language} "${key}"`);
    }
    assert.equal(Object.keys(TEXTS[language]).length, Object.keys(TEXTS.en).length);
  });
}

test("every text used in the code exists", () => {
  const folder = path.join(__dirname, "..", "web", "js");
  const used = new Set();
  for (const file of fs.readdirSync(folder).filter((name) => name !== "i18n.js")) {
    const code = fs.readFileSync(path.join(folder, file), "utf8");
    for (const match of code.matchAll(/\bt\("([\w.]+)"/g)) used.add(match[1]);
  }
  const html = fs.readFileSync(path.join(folder, "..", "index.html"), "utf8");
  for (const match of html.matchAll(/data-i18n="([\w.]+)"/g)) used.add(match[1]);
  for (const key of used) assert.ok(key in TEXTS.en, `missing text "${key}"`);
});

test("every lesson and every contract has its texts", () => {
  for (const lesson of Tutorial.LESSONS) {
    assert.ok(`lesson.${lesson.id}.title` in TEXTS.en);
    assert.ok(`lesson.${lesson.id}.body` in TEXTS.en);
  }
  for (const contract of ["tricks", "hearts", "queens", "barbu", "general", "domino"]) {
    for (const prefix of ["contract", "short", "rule"]) assert.ok(`${prefix}.${contract}` in TEXTS.en);
  }
});
