/*
 * Illustrated card decks: ten styles drawn in SVG, with painted portraits for the jacks,
 * queens and kings (pictures in img/faces/, five styles per picture sheet).
 *
 * BarbuDecks.faceSvg("deco", card, "Q") returns the SVG of a card face. Cards are 180 × 252
 * units, the same proportions as the cards of the game (1 : 1.4).
 */
(function (root) {
  "use strict";

  const ART_FOLDER = "img/faces/";

  /** Picture sheets: name, width, height (3 columns of portraits × 5 rows, one row per style). */
  const ART_SHEETS = [
    ["atlas-court_ia", 971, 1619], ["atlas-court_ib", 971, 1619], ["atlas-court_ic", 971, 1619],
    ["atlas-court_id", 972, 1619], ["atlas-court_iia", 971, 1619], ["atlas-court_iib", 971, 1619],
    ["atlas-court_iic", 971, 1619], ["atlas-court_iid", 972, 1618], ["atlas-king_iid", 824, 1908],
  ];

  /** The ten decks: paper, ink, red, second colour, accent, font, and the table that goes with it. */
  const DECKS = [
    { id: "classic", paper: "#fdf7ed", dark: "#16151c", red: "#dc2117", secondary: "#233d70", accent: "#e1aa4e", font: "Georgia", table: "classic" },
    { id: "medieval", paper: "#f4e3bb", dark: "#302919", red: "#9c2c3e", secondary: "#415939", accent: "#cb973a", font: "Book Antiqua, Georgia", table: "heraldry" },
    { id: "deco", paper: "#fcf2db", dark: "#231d17", red: "#ae301f", secondary: "#322b21", accent: "#d6a344", font: "Agency FB, Impact", table: "sunburst" },
    { id: "news", paper: "#fbefdc", dark: "#4a2429", red: "#a83428", secondary: "#692e33", accent: "#a45847", font: "Rockwell, Georgia", table: "engraving" },
    { id: "bauhaus", paper: "#faf6ed", dark: "#141414", red: "#d41710", secondary: "#73acc6", accent: "#f1b729", font: "Arial Black, Arial", table: "bauhaus" },
    { id: "minimal", paper: "#fbefdb", dark: "#192538", red: "#ac311f", secondary: "#253a53", accent: "#bb8d4f", font: "Georgia", table: "celestial" },
    { id: "print", paper: "#f8e9d1", dark: "#182a4a", red: "#a53735", secondary: "#305e77", accent: "#c19a5b", font: "Palatino Linotype, Georgia", table: "waves" },
    { id: "neon", paper: "#12182a", dark: "#7ff4e2", red: "#ff839e", secondary: "#495ac2", accent: "#a188ff", font: "Consolas, monospace", table: "neon" },
    { id: "botanical", paper: "#f1f1dc", dark: "#263f34", red: "#9a3c52", secondary: "#64814e", accent: "#be9646", font: "Garamond, Georgia", table: "garden" },
    { id: "arcade", paper: "#fff0da", dark: "#252544", red: "#a51b59", secondary: "#5841ad", accent: "#33a599", font: "Lucida Console, monospace", table: "arcade" },
  ];
  const deckById = Object.fromEntries(DECKS.map((deck) => [deck.id, deck]));

  // Suit ids in the order of BarbuCards (0 spades, 1 hearts, 2 diamonds, 3 clubs)
  const SUIT_IDS = ["spade", "heart", "diamond", "club"];

  const SYMBOLS = {
    spade: "M0-10C-3-5-11-2-10 3C-9 8-3 8-1 5L-3 10H3L1 5C3 8 9 8 10 3C11-2 3-5 0-10Z",
    heart: "M0 9C-3 5-11 1-10-5C-9-10-3-10 0-5C3-10 9-10 10-5C11 1 3 5 0 9Z",
    club: "M0-10C5-10 7-5 4-1C9-4 12 1 9 5C7 8 3 7 1 5L3 10H-3L-1 5C-3 7-7 8-9 5C-12 1-9-4-4-1C-7-5-5-10 0-10Z",
    diamond: "M0-10L8 0 0 10-8 0Z",
  };
  const PIXEL_SYMBOLS = {
    spade: "M-2-10H2V-7H5V-4H8V-1H10V5H7V8H2V10H-2V8H-7V5H-10V-1H-8V-4H-5V-7H-2Z",
    heart: "M-9-7H-2V-4H2V-7H9V-4H11V2H8V5H5V8H2V10H-2V8H-5V5H-8V2H-11V-4H-9Z",
    club: "M-4-9H4V-6H6V-2H9V1H11V6H8V8H2V10H-2V8H-8V6H-11V1H-9V-2H-6V-6H-4Z",
    diamond: "M-2-10H2V-7H5V-4H8V4H5V7H2V10H-2V7H-5V4H-8V-4H-5V-7H-2Z",
  };

  // ---------------------------------------------------------------------------
  // Drawing helpers (they return SVG text)
  // ---------------------------------------------------------------------------

  const path = (d, fill = "none", stroke = "none", width = 1) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const box = (x, y, w, h, fill, stroke = "none", width = 1, r = 0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const dot = (x, y, r, fill, stroke = "none") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}"/>`;

  /** The same drawing twice: as it is, and turned upside down (cards read both ways). */
  const pair = (content) => `${content}<g transform="translate(180 252) rotate(180)">${content}</g>`;

  function suitColor(deck, suit) {
    return suit === "heart" || suit === "diamond" ? deck.red : deck.dark;
  }

  function pip(deck, suit, x, y, size, flipped = false) {
    const shapes = deck.id === "arcade" ? PIXEL_SYMBOLS : SYMBOLS;
    return `<g transform="translate(${x} ${y}) scale(${size}) rotate(${flipped ? 180 : 0})">${path(shapes[suit], suitColor(deck, suit))}</g>`;
  }

  function frame(deck) {
    const { id, paper, dark, accent, secondary } = deck;
    const base = box(0.5, 0.5, 179, 251, paper, id === "neon" ? secondary : "#a49882", 1, 10);
    const corners = "M6 38V11H34M150 11H174V38";
    const designs = {
      classic: () => "",
      deco: () => pair(path("M4 63V15H11V7H45M135 7H169V15H176V63", "none", accent, 2)),
      bauhaus: () => pair(path("M0 65H8V19H0ZM180 9H146V1H180Z", accent)),
      print: () => pair(path("M2 70Q13 56 26 63Q31 69 42 59M178 8Q167 25 154 18Q144 15 139 25", "none", secondary, 1.3)),
      medieval: () => box(5, 5, 170, 242, "none", accent, 1.6, 5) + pair(path("M3 43L14 54 3 65M177 7L161 7 177 23Z", accent)),
      minimal: () => "",
      neon: () => pair(path(corners, "none", accent, 1.4)),
      botanical: () => pair(path("M0 61Q20 52 25 38M2 52Q19 49 15 39Q7 38 2 52M150 5Q163 20 179 13M163 13Q160 2 151 2Q152 10 163 13", secondary, secondary, 0.6)),
      news: () => box(5, 5, 170, 242, "none", accent, 0.8, 5) + pair(path("M9 62H22M9 65H30M9 68H24", "none", dark, 0.7)),
      arcade: () => pair(path("M4 54H10V60H19V66H4ZM161 4H176V19H170V10H161Z", accent)),
    };
    return base + designs[id]();
  }

  function cornerIndex(deck, suit, label) {
    const size = label.length > 1 ? 23 : 32;
    return pair(`<text x="23" y="38" text-anchor="middle" font-family="${deck.font}" font-size="${size}" font-weight="750" fill="${suitColor(deck, suit)}">${label}</text>${pip(deck, suit, 23, 54, 0.93)}`);
  }

  // ---------------------------------------------------------------------------
  // Number cards and aces
  // ---------------------------------------------------------------------------

  const PIP_ROWS = { 2: [0, 2], 3: [0, 2, 1], 4: [0, 2], 5: [0, 2, 1], 6: [0, 1, 2], 7: [0, 1, 2, 0.5], 8: [0, 1, 2, 0.5, 1.5], 9: [0, 0.67, 1.33, 2, 1], 10: [0, 0.67, 1.33, 2, 0.34, 1.66] };

  function numberArt(deck, suit, count) {
    return PIP_ROWS[count].map((row, i) => {
      const y = 52 + row * 74;
      const middle = count <= 3 || (i >= (count <= 6 ? 2 : count <= 8 ? 3 : 4) && [5, 7, 8, 9, 10].includes(count));
      const columns = middle ? [90] : [56, 124];
      return columns.map((x) => pip(deck, suit, x, y, count <= 6 ? 1.78 : 1.56, row > 1)).join("");
    }).join("");
  }

  function ornamentalSpade(deck) {
    const rays = Array.from({ length: 13 }, (_, i) => {
      const angle = ((i + 1) * Math.PI) / 14;
      return path(`M0 4L${Math.cos(angle) * 13} ${4 - Math.sin(angle) * 13}`, "none", deck.accent, 0.16);
    }).join("");
    const star = path("M0 -6L.65 -1.25 3.8 -3 1.65 -.55 5.6 0 1.65 .55 3.8 3 .6 1.25 0 6 -.6 1.25 -3.8 3 -1.65 .55 -5.6 0 -1.65 -.55 -3.8 -3 -.65 -1.25Z", deck.paper);
    const branches = path("M-1 8Q-1 3-6 2Q-8 1-8 -2Q-5 -2-3 1Q-2 1-1 3M1 8Q1 3 6 2Q8 1 8 -2Q5 -2 3 1Q2 1 1 3", "none", deck.accent, 0.45);
    const ornament = deck.id === "deco" ? rays + path("M-9 5H-5V2H-2V8H2V2H5V5H9", "none", deck.accent, 0.55) : branches + star;
    return `<g transform="translate(90 126) scale(5.7)">${path(SYMBOLS.spade, deck.dark, deck.accent, 0.4)}<g clip-path="url(#barbu-ace-spade-cut)">${ornament}</g></g>`;
  }

  function ace(deck, suit) {
    const { id, accent, secondary } = deck;
    if (id === "classic") return pip(deck, suit, 90, 126, suit === "spade" ? 6.0 : 2.1);
    if (suit === "spade" && ["deco", "minimal", "medieval"].includes(id)) return ornamentalSpade(deck);
    const extras = {
      deco: () => path("M90 67L136 126 90 185 44 126Z", "none", accent, 2),
      bauhaus: () => path("M90 81A45 45 0 0 1 90 171Z", accent),
      print: () => path("M51 145Q89 164 131 145M59 152Q83 169 117 154", "none", accent, 1.5),
      medieval: () => box(46, 82, 88, 88, "none", accent, 1.5, 2),
      minimal: () => "",
      neon: () => dot(90, 126, 52, "none", secondary) + dot(90, 126, 48, "none", accent),
      botanical: () => path("M51 151Q52 107 78 87M129 101Q128 145 102 165M61 121Q46 119 47 106Q58 106 61 121M119 131Q134 133 133 146Q122 146 119 131", accent, accent, 1),
      news: () => path("M49 91H131M49 94H131M49 158H131M49 161H131", "none", accent, 0.9),
      arcade: () => path("M46 110V93H63V76H117V93H134V110M46 142V159H63V176H117V159H134V142", "none", secondary, 3),
    };
    return extras[id]() + pip(deck, suit, 90, 126, id === "minimal" ? 3.9 : 3.05);
  }

  // ---------------------------------------------------------------------------
  // Jacks, queens and kings: a painted portrait, shown twice (head to head)
  // ---------------------------------------------------------------------------

  const COURT_COLUMNS = ["jack", "queen", "king"];
  const STYLE_ROWS = {
    i: ["classic", "medieval", "deco", "news", "bauhaus"],
    ii: ["minimal", "print", "neon", "botanical", "arcade"],
  };
  const STYLE_PLACE = Object.fromEntries(Object.entries(STYLE_ROWS).flatMap(([group, styles]) =>
    styles.map((style, row) => [style, { group, row }])));
  const PORTRAIT_VARIANTS = {
    jack: { spade: "b", heart: "a", club: "d", diamond: "c" },
    queen: { spade: "a", heart: "d", club: "b", diamond: "c" },
    king: { spade: "d", heart: "b", club: "a", diamond: "c" },
  };
  const SPADE_KING_STYLES = new Set(["minimal", "print", "neon", "arcade"]);
  const LEFT_FACING = { "atlas-court_ic": [1, 4, 7, 10, 13] };
  const SEAM_CURVE = "M6 123C43 113 66 117 90 126C114 135 137 139 174 129";
  const sheetByName = Object.fromEntries(ART_SHEETS.map((sheet) => [sheet[0], sheet]));

  function portraitSheet(style, suit, court) {
    const { group, row } = STYLE_PLACE[style];
    if (court === "king" && suit === "spade" && SPADE_KING_STYLES.has(style)) return { sheet: sheetByName["atlas-king_iid"], row };
    return { sheet: sheetByName[`atlas-court_${group}${PORTRAIT_VARIANTS[court][suit]}`], row };
  }

  function courtSeam(deck, suit) {
    const { id, paper, dark, accent } = deck;
    const hardEdges = ["deco", "bauhaus", "arcade", "medieval"].includes(id);
    const edge = id === "classic" ? "#14151d" : dark;
    const highlight = id === "classic" ? paper : accent;
    const lines = path(SEAM_CURVE, "none", edge, 3) + path(SEAM_CURVE, "none", highlight, 1.55);
    const crest = hardEdges ? path("M90 115L102 126 90 137 78 126Z", paper, highlight, 1.8) : dot(90, 126, 8.7, paper, edge);
    return lines + crest + pip(deck, suit, 90, 126, 0.51);
  }

  function courtArt(deck, suit, court) {
    const { sheet: [sheetId, width, height], row } = portraitSheet(deck.id, suit, court);
    const column = COURT_COLUMNS.indexOf(court);
    const cellWidth = width / 3;
    const cellHeight = height / 5;
    const insetX = cellWidth * 0.022;
    const insetY = cellHeight * 0.016;
    const artWidth = cellWidth - 2 * insetX;
    const artHeight = Math.min(cellHeight - 2 * insetY, artWidth * 1.12);
    const mirror = (LEFT_FACING[sheetId] || []).includes(row * 3 + column) ? "translate(180 0) scale(-1 1)" : "";
    const x = column * cellWidth + insetX;
    const y = row * cellHeight + insetY;
    const figure = `<g clip-path="url(#barbu-portrait-cut)"><g transform="${mirror}"><svg x="6" y="8" width="168" height="130" viewBox="${x} ${y} ${artWidth} ${artHeight}" overflow="hidden" preserveAspectRatio="none"><use href="#barbu-${sheetId}"/></svg></g></g>`;
    return pair(figure) + courtSeam(deck, suit);
  }

  // ---------------------------------------------------------------------------
  // Public functions
  // ---------------------------------------------------------------------------

  /** Adds the portrait pictures and the clipping shapes to the page, once. */
  function ensureDefinitions() {
    if (document.getElementById("barbu-deck-definitions")) return;
    const definitions = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    definitions.id = "barbu-deck-definitions";
    definitions.setAttribute("width", "0");
    definitions.setAttribute("height", "0");
    definitions.setAttribute("aria-hidden", "true");
    definitions.style.cssText = "position:absolute;width:0;height:0";
    definitions.innerHTML = `<defs>${ART_SHEETS.map(([name, width, height]) =>
      `<image id="barbu-${name}" href="${ART_FOLDER}${name}.jpg" width="${width}" height="${height}"/>`).join("")}
      <clipPath id="barbu-portrait-cut"><path d="M48 8H169Q174 8 174 13V129C137 139 114 135 90 126C66 117 43 113 6 123V76H32Q38 76 41 64Z"/></clipPath>
      <clipPath id="barbu-ace-spade-cut"><path d="${SYMBOLS.spade}"/></clipPath></defs>`;
    document.body.prepend(definitions);
  }

  /**
   * SVG of one card face. `card` is a number from BarbuCards (0–51),
   * `label` the rank as written in the player's language ("Q", "D", "10"…).
   */
  function faceSvg(deckId, card, label) {
    ensureDefinitions();
    const deck = deckById[deckId] || DECKS[0];
    const suit = SUIT_IDS[Math.floor(card / 13)];
    const rank = (card % 13) + 2;
    let center;
    if (rank === 14) center = ace(deck, suit);
    else if (rank >= 11) center = courtArt(deck, suit, COURT_COLUMNS[rank - 11]);
    else center = numberArt(deck, suit, rank);
    return `<svg viewBox="0 0 180 252" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${frame(deck)}${center}${cornerIndex(deck, suit, label)}</svg>`;
  }

  function isDeck(id) {
    return Boolean(deckById[id]);
  }

  /** Colour of the suit in a deck (used for the extra index of the cards in the hand). */
  function inkOf(deckId, card) {
    const deck = deckById[deckId] || DECKS[0];
    return suitColor(deck, SUIT_IDS[Math.floor(card / 13)]);
  }

  function paperOf(deckId) {
    return (deckById[deckId] || DECKS[0]).paper;
  }

  function tableFor(deckId) {
    return deckById[deckId] ? deckById[deckId].table : null;
  }

  root.BarbuDecks = { DECKS, faceSvg, isDeck, inkOf, paperOf, tableFor };
})(window);
