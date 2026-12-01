/*
 * The settings window: language, name, speed, sorting, table cloth, card faces and backs,
 * and the player's own photo on the back of the cards.
 */
(function (root) {
  "use strict";

  const Cards = root.BarbuCards;
  const I18n = root.BarbuI18n;
  const Themes = root.BarbuThemes;
  const UI = root.BarbuUI;
  const Dialogs = root.BarbuDialogs;
  const { t } = I18n;
  const { el, byId } = UI;

  /** Display sizes offered: bigger cards and texts for those who see less well. */
  const ZOOMS = [1, 1.15, 1.3, 1.5];

  /**
   * Opens the settings window. `update(change)` applies and saves a change (and redraws the
   * table behind); `onClose` is called when the window is closed.
   */
  function open({ settings, storage, update: apply, onClose }) {
    let editPhoto = () => {};
    const body = el("div");
    const handle = Dialogs.openDialog(body, { wide: true, onClose });

    const update = (change) => {
      apply(change);
      draw();
    };

    function select(options, value, onChange) {
      const node = el("select", { onchange: (event) => onChange(event.target.value) },
        options.map(([optionValue, label]) => el("option", { value: optionValue, selected: String(optionValue) === String(value) }, label)));
      return node;
    }

    function backChoice(id) {
      const node = el(`button.back-choice${settings.back === id ? ".selected" : ""}`, {
        type: "button",
        title: t(`collection.${id.split("-")[0]}`),
        onclick: () => update({ back: id }),
      }, UI.backElement({ back: id, photo: settings.photo }));
      return node;
    }

    function draw() {
      const sample = [
        Cards.makeCard(Cards.HEARTS, Cards.QUEEN), Cards.makeCard(Cards.SPADES, Cards.ACE), Cards.makeCard(Cards.DIAMONDS, 7),
      ];
      body.replaceChildren(
        el("h2", {}, t("settings.title")),

        el("div.settings-section", {}, el("div.settings-row", {},
          el("label", {}, t("settings.language"),
            select(Object.entries(I18n.LANGUAGES), settings.language, (value) => update({ language: value }))),
          el("label", {}, t("settings.name"),
            el("input", { type: "text", maxlength: "16", value: settings.name, placeholder: t("player.you"),
              onchange: (event) => update({ name: event.target.value }) })),
          el("label", {}, t("settings.sortTime"),
            select([30, 60, 90, 120, 180].map((s) => [s, t("seconds", { n: s })]), settings.sortTime, (value) => update({ sortTime: Number(value) }))),
          el("label", {}, t("settings.sound"),
            select([[true, t("sound.on")], [false, t("sound.off")]], settings.sound, (value) => update({ sound: value === "true" }))),
          el("label", {}, t("settings.speed"),
            select(["slow", "normal", "fast"].map((s) => [s, t(`speed.${s}`)]), settings.speed, (value) => update({ speed: value }))),
          el("label", {}, t("settings.dealScene"),
            select([[true, t("sound.on")], [false, t("sound.off")]], settings.dealScene !== false,
              (value) => update({ dealScene: value === "true" }))),
          el("label", {}, t("settings.zoom"),
            select(ZOOMS.map((zoom) => [zoom, `${Math.round(zoom * 100)} %`]), settings.zoom || 1,
              (value) => update({ zoom: Number(value) }))))),

        el("div.settings-section", {}, el("h3", {}, t("settings.sortOrder")), el("div.settings-row", {},
          select(Cards.SUIT_ORDERS.map((order, index) => [index, order.map((suit) => Cards.SUIT_SYMBOLS[suit]).join("  ")]),
            settings.sortOrder, (value) => update({ sortOrder: Number(value) })),
          select([[false, t("settings.ascending")], [true, t("settings.descending")]], settings.descending,
            (value) => update({ descending: value === "true" })))),

        el("div.settings-section", {}, el("h3", {}, t("settings.table")),
          el("div.swatches", {}, Themes.TABLES.map((id) => el(`button.swatch${settings.table === id ? ".selected" : ""}`, {
            type: "button", onclick: () => update({ table: id }),
          }, el(`div.preview.table-${id}`), t(`table.${id}`))))),

        el("div.settings-section", {}, el("h3", {}, t("settings.faces")),
          el("p.hint", {}, t("settings.facesHelp")),
          el("div.faces-row", {}, Themes.FACES.map((id) => {
            // Preview with this face style, then go back to the current one
            UI.setFaceStyle(id);
            const preview = sample.map((card) => UI.cardElement(card));
            UI.setFaceStyle(settings.face);
            const deck = Themes.deckOf(id);
            return el(`button.face-choice.face-${deck ? "deck" : id}${settings.face === id ? ".selected" : ""}`, {
              type: "button",
              // An illustrated deck comes with its matching table (it can still be changed)
              onclick: () => update(deck ? { face: id, table: root.BarbuDecks.tableFor(deck) } : { face: id }),
            }, el("div.cards", {}, preview), t(`face.${id}`));
          }))),

        el("div.settings-section", {}, el("h3", {}, t("settings.photo")),
          el("div.photo-row", {},
            settings.photo ? backChoice(Themes.PHOTO_BACK) : null,
            el("div", {},
              el("p.hint", {}, t("settings.photoHelp")),
              el("div.settings-row", {},
                el("button.button", { type: "button", onclick: () => byId("photo-input").click() }, t("settings.choosePhoto")),
                settings.photo ? el("button.button", { type: "button", onclick: () => editPhoto() }, t("settings.editPhoto")) : null,
                settings.photo ? el("button.button", { type: "button", onclick: () => {
                  storage.write("barbu.photo", null);
                  storage.write("barbu.photoSource", null);
                  storage.write("barbu.photoEdit", null);
                  update({ photo: null, back: settings.back === Themes.PHOTO_BACK ? Themes.DEFAULT_BACK : settings.back });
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
      storage.read("barbu.photoSource", null) || settings.photo, storage.read("barbu.photoEdit", null), savePhoto);
    byId("photo-input").onchange = (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (file) root.BarbuPhoto.loadFile(file, (source) => root.BarbuPhoto.openEditor(source, null, savePhoto));
    };

    draw();
  }

  root.BarbuSettingsScreen = { open };
})(window);
