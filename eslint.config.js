// ESLint configuration (flat config). Run with: npm run lint
// Only core rules, so ESLint itself is the single dependency.

const browser = {
  window: "readonly", document: "readonly", navigator: "readonly", location: "readonly",
  localStorage: "readonly", console: "readonly", setTimeout: "readonly", clearTimeout: "readonly",
  setInterval: "readonly", clearInterval: "readonly", requestAnimationFrame: "readonly",
  Node: "readonly", Image: "readonly", FileReader: "readonly", Blob: "readonly", URL: "readonly",
  AudioContext: "readonly", performance: "readonly", getComputedStyle: "readonly",
  HTMLElement: "readonly", CustomEvent: "readonly", BroadcastChannel: "readonly", URLSearchParams: "readonly",
  Intl: "readonly",
};
const node = {
  module: "writable", require: "readonly", process: "readonly", console: "readonly",
  __dirname: "readonly", globalThis: "readonly",
};

const rules = {
  "no-undef": "error",
  "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
  "no-redeclare": "error",
  "no-dupe-keys": "error",
  "no-duplicate-case": "error",
  "no-unreachable": "error",
  "no-const-assign": "error",
  "no-self-assign": "error",
  "no-shadow-restricted-names": "error",
  "no-var": "error",
  "prefer-const": "error",
  "eqeqeq": ["error", "always"],
  "no-implicit-globals": "off",
};

module.exports = [
  { ignores: ["build/**", "dist/**", "node_modules/**", ".venv/**", "installer/page/**"] },
  {
    files: ["web/js/**/*.js"],
    languageOptions: { ecmaVersion: 2022, sourceType: "script", globals: { ...browser, ...node } },
    rules,
  },
  {
    files: ["web/sw.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { self: "readonly", caches: "readonly", fetch: "readonly", URL: "readonly" },
    },
    rules,
  },
  {
    files: ["tests/**/*.js", "scripts/**/*.js", "eslint.config.js"],
    languageOptions: { ecmaVersion: 2022, sourceType: "commonjs", globals: node },
    rules,
  },
];
