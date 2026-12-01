/*
 * Photo editor for the back of the cards: move the photo inside the card, zoom, turn it,
 * and adjust brightness, contrast and colours. The original photo and the settings are kept,
 * so the photo can be edited again later without losing quality.
 */
(function (root) {
  "use strict";

  const UI = root.BarbuUI;
  const Dialogs = root.BarbuDialogs;
  const { t } = root.BarbuI18n;
  const { el } = UI;

  /** Size of the finished picture (the inside of a card, 5 × 7). */
  const OUTPUT = { width: 360, height: 504 };
  /** Originals are reduced to this size at most, so they stay light to save. */
  const MAX_SOURCE = 1600;

  const DEFAULTS = { x: 0, y: 0, zoom: 1, rotation: 0, brightness: 100, contrast: 100, saturation: 100 };

  /** Reads a picture file and makes it smaller if needed. Calls back with a JPEG data URL. */
  function loadFile(file, done) {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const scale = Math.min(1, MAX_SOURCE / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        done(canvas.toDataURL("image/jpeg", 0.9));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /** Draws the photo with the settings on a canvas of any size (preview or final picture). */
  function paint(canvas, image, settings) {
    const context = canvas.getContext("2d");
    const { width, height } = canvas;
    context.save();
    context.fillStyle = "#fdfcf8";
    context.fillRect(0, 0, width, height);
    context.filter = `brightness(${settings.brightness}%) contrast(${settings.contrast}%) saturate(${settings.saturation}%)`;
    context.translate(width / 2 + settings.x * width, height / 2 + settings.y * height);
    context.rotate((settings.rotation * Math.PI) / 180);
    // At zoom 1 the photo just covers the card, whatever its orientation
    const turned = settings.rotation % 180 !== 0;
    const imageWidth = turned ? image.height : image.width;
    const imageHeight = turned ? image.width : image.height;
    const scale = Math.max(width / imageWidth, height / imageHeight) * settings.zoom;
    context.scale(scale, scale);
    context.drawImage(image, -image.width / 2, -image.height / 2);
    context.restore();
  }

  /**
   * Opens the editor. `source` is the original photo (data URL), `saved` the settings of a
   * previous edit (or null). `onSave({ photo, source, settings })` receives the finished picture.
   */
  function openEditor(source, saved, onSave) {
    const settings = Object.assign({}, DEFAULTS, saved || {});
    const image = new Image();
    const preview = el("canvas.photo-preview", { width: String(OUTPUT.width), height: String(OUTPUT.height) });
    const redraw = () => { if (image.complete && image.naturalWidth) paint(preview, image, settings); };
    image.onload = redraw;
    image.src = source;

    // Move the photo by dragging it, zoom with the mouse wheel
    let drag = null;
    preview.addEventListener("pointerdown", (event) => {
      drag = { x: event.clientX, y: event.clientY, startX: settings.x, startY: settings.y };
      preview.setPointerCapture(event.pointerId);
    });
    preview.addEventListener("pointermove", (event) => {
      if (!drag) return;
      const box = preview.getBoundingClientRect();
      settings.x = drag.startX + (event.clientX - drag.x) / box.width;
      settings.y = drag.startY + (event.clientY - drag.y) / box.height;
      redraw();
    });
    preview.addEventListener("pointerup", () => { drag = null; });
    preview.addEventListener("wheel", (event) => {
      event.preventDefault();
      settings.zoom = Math.min(4, Math.max(1, settings.zoom * (event.deltaY < 0 ? 1.08 : 1 / 1.08)));
      sliders.zoom.value = String(settings.zoom);
      redraw();
    }, { passive: false });

    const sliders = {};
    function slider(key, label, min, max, step) {
      const input = el("input", { type: "range", min: String(min), max: String(max), step: String(step), value: String(settings[key]) });
      input.addEventListener("input", () => { settings[key] = Number(input.value); redraw(); });
      sliders[key] = input;
      return el("label.photo-slider", {}, el("span", {}, label), input);
    }

    function turn(degrees) {
      settings.rotation = (settings.rotation + degrees + 360) % 360;
      redraw();
    }

    function reset() {
      Object.assign(settings, DEFAULTS);
      for (const [key, input] of Object.entries(sliders)) input.value = String(settings[key]);
      redraw();
    }

    const handle = Dialogs.openDialog([
      el("h2", {}, t("photo.title")),
      el("p.subtitle", {}, t("photo.drag")),
      el("div.photo-editor", {},
        el("div.photo-frame", {}, preview),
        el("div.photo-controls", {},
          slider("zoom", t("photo.zoom"), 1, 4, 0.01),
          slider("brightness", t("photo.brightness"), 40, 160, 1),
          slider("contrast", t("photo.contrast"), 40, 160, 1),
          slider("saturation", t("photo.saturation"), 0, 200, 1),
          el("div.settings-row", {},
            el("button.button", { type: "button", onclick: () => turn(-90) }, `⟲ ${t("photo.rotateLeft")}`),
            el("button.button", { type: "button", onclick: () => turn(90) }, `⟳ ${t("photo.rotateRight")}`)),
          el("button.button", { type: "button", onclick: reset }, t("photo.reset")))),
      el("div.dialog-actions", {},
        el("button.button", { type: "button", onclick: () => handle.close() }, t("photo.cancel")),
        el("button.button.primary", {
          type: "button",
          onclick: () => {
            const output = el("canvas", { width: String(OUTPUT.width), height: String(OUTPUT.height) });
            paint(output, image, settings);
            handle.remove();
            onSave({ photo: output.toDataURL("image/jpeg", 0.88), source, settings: Object.assign({}, settings) });
          },
        }, t("photo.apply"))),
    ], { wide: true, onClose: () => {} });
    return handle;
  }

  root.BarbuPhoto = { loadFile, openEditor };
})(window);
