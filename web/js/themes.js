/*
 * Looks you can choose in the settings: table cloths, card backs and card faces.
 *
 * Tables and faces are drawn in CSS (see style.css: .table-<id> and .face-<id>).
 * Card backs are pictures in img/backs/<collection>-NN.jpg; the white border around them
 * is added by the game, so any picture (including the player's own photo) looks like a card.
 */
(function (root) {
  "use strict";

  const TABLES = [
    "classic", "casino", "velvet", "leather", "slate", "deco",
    // Made to go with the illustrated decks (see decks.js)
    "heraldry", "sunburst", "engraving", "bauhaus", "celestial", "waves", "neon", "garden", "arcade",
  ];

  /** Card faces: three drawn in CSS, then the ten illustrated decks of decks.js ("deck-<id>"). */
  const FACES = ["classic", "fourColor", "large", ...root.BarbuDecks.DECKS.map((deck) => `deck-${deck.id}`)];

  function deckOf(face) {
    return face && face.startsWith("deck-") ? face.slice(5) : null;
  }

  /** Collections of card backs and how many pictures each one has. */
  const BACK_COLLECTIONS = [
    { id: "vintage", count: 20 },
    { id: "mystic", count: 10 },
    { id: "world", count: 10 },
    { id: "modern", count: 20 },
  ];

  /** The player's own photo, chosen in the settings. */
  const PHOTO_BACK = "photo";

  const DEFAULT_BACK = "vintage-11";

  function backIds(collection) {
    const ids = [];
    for (let n = 1; n <= collection.count; n++) ids.push(`${collection.id}-${String(n).padStart(2, "0")}`);
    return ids;
  }

  function allBackIds() {
    return BACK_COLLECTIONS.flatMap(backIds);
  }

  function backImage(id) {
    return `img/backs/${id}.jpg`;
  }

  root.BarbuThemes = { TABLES, FACES, deckOf, BACK_COLLECTIONS, PHOTO_BACK, DEFAULT_BACK, backIds, allBackIds, backImage };
})(window);
