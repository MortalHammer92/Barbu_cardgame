/*
 * The player's hand: mouse, touch and keyboard.
 *
 * - A click (or tap) plays the card.
 * - Dragging a card moves it within the hand; dropping it on the table plays it.
 * - Hovering a card opens the fan around it.
 * - Keyboard: Tab to the hand, ← → to go through the cards, Enter or Space to play.
 */
(function (root) {
  "use strict";

  const UI = root.BarbuUI;

  /** A finger or mouse must move this far (px) before a press becomes a drag. */
  const DRAG_THRESHOLD = 6;

  /**
   * Listens to the hand. `nodes()` gives the card nodes in hand order,
   * `play(card, node, origin)` tries to play a card (returns true if it was played),
   * `reorder(card, index)` moves a card to a new place in the hand.
   */
  function attach(hand, { nodes, play, reorder }) {
    let drag = null;

    function onPointerDown(event) {
      const node = event.target.closest("#hand .card");
      if (!node || event.button > 0) return;
      const area = hand.getBoundingClientRect();
      drag = {
        node,
        card: Number(node.dataset.card),
        startX: event.clientX,
        startY: event.clientY,
        offsetX: event.clientX - node.getBoundingClientRect().left,
        handLeft: area.left,
        handTop: area.top,
        moving: false,
        index: -1,
      };
      node.setPointerCapture(event.pointerId);
    }

    function onPointerMove(event) {
      if (!drag) return;
      if (!drag.moving) {
        if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_THRESHOLD) return;
        drag.moving = true;
        drag.node.classList.add("dragging");
      }
      const x = event.clientX - drag.handLeft - drag.offsetX;
      drag.node.style.left = `${x}px`;
      drag.node.style.bottom = `${Math.max(0, drag.startY - event.clientY)}px`;

      // Where would the card land? Make room for it among the others.
      const others = nodes().filter((node) => node !== drag.node);
      const width = drag.node.getBoundingClientRect().width;
      const positions = UI.handPositions(others.length + 1, hand.clientWidth, width);
      let index = positions.findIndex((left) => x < left);
      index = index === -1 ? others.length : Math.max(0, index - (x - positions[Math.max(0, index - 1)] < width / 2 ? 1 : 0));
      drag.index = Math.min(index, others.length);
      UI.layoutHand(others, drag.index, -1);
    }

    function onPointerUp(event) {
      const done = drag;
      if (!done) return;
      drag = null;
      done.node.classList.remove("dragging");
      done.node.style.bottom = "";

      if (!done.moving) {
        play(done.card, done.node);
        return;
      }
      // Dropped above the hand, on the table: play it
      if (event.clientY < done.handTop - 30 && play(done.card, null, { x: event.clientX, y: event.clientY })) return;
      // Otherwise: a new place in the hand
      reorder(done.card, done.index);
    }

    function focusCard(node) {
      UI.setFocusedCard(node ? Number(node.dataset.card) : null);
      UI.layoutHand(nodes());
    }

    function onKeyDown(event) {
      const node = event.target.closest("#hand .card");
      if (!node) return;
      const list = nodes();
      const index = list.indexOf(node);
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        play(Number(node.dataset.card), node);
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const next = list[index + (event.key === "ArrowLeft" ? -1 : 1)];
        if (next) next.focus();
      }
    }

    hand.addEventListener("pointerdown", onPointerDown);
    hand.addEventListener("pointermove", onPointerMove);
    hand.addEventListener("pointerup", onPointerUp);
    hand.addEventListener("pointercancel", onPointerUp);
    hand.addEventListener("keydown", onKeyDown);
    // Hovering or focusing a card opens the fan around it
    hand.addEventListener("pointerover", (event) => {
      const node = event.target.closest("#hand .card");
      if (node && !drag && event.pointerType === "mouse") focusCard(node);
    });
    hand.addEventListener("pointerleave", () => { if (!drag) focusCard(null); });
    hand.addEventListener("focusin", (event) => focusCard(event.target.closest("#hand .card")));
    hand.addEventListener("focusout", (event) => { if (!hand.contains(event.relatedTarget)) focusCard(null); });
    root.addEventListener("resize", () => UI.layoutHand(nodes()));
  }

  root.BarbuHandInput = { attach };
})(window);
