/*
 * Before each hand, like at a real table: the player who will lead first shuffles,
 * the next one cuts, the third deals, and the last one (the announcer) will announce.
 *
 * Seen from above, as on a real table:
 * - the deck is turned towards the player who holds it;
 * - shuffle: a riffle (two halves bent apart, the cards falling alternately from each),
 *   then an overhand shuffle (small packets passed from the top to the other hand), then a riffle;
 * - cut: the top part is put down beside, the bottom part goes on it;
 * - deal: one card at a time, face down, onto a pile in front of each player, starting on the
 *   dealer's left; then everybody picks up their cards.
 *
 * This is the show only: the real shuffle is done by the game (cards.js), with the
 * system's random source, and cutting a well-shuffled deck changes nothing to it.
 * When it is the player's turn to shuffle, cut or deal, a button lets them do it
 * (or the table goes on by itself after a few seconds).
 */
(function (root) {
  "use strict";

  const UI = root.BarbuUI;
  const { t } = root.BarbuI18n;
  const { el, byId } = UI;

  const STACK = 18; // card backs drawn in the deck (enough to see it riffle, cut and thin out)
  const THICKNESS = 0.3; // px between two cards of a pile
  const HUMAN_WAIT = 6000; // the table goes on by itself if the player does not click
  const FACING = [0, 90, 180, -90]; // how the deck is turned in front of each seat (degrees)

  /** Who shuffles, cuts and deals: the three players before the announcer, in playing order. */
  function roles(announcer) {
    return { shuffler: (announcer + 1) % 4, cutter: (announcer + 2) % 4, dealer: (announcer + 3) % 4 };
  }

  // The scene can be stopped at any moment (the player leaves the table, a new game starts):
  // every pause then fails with CANCELLED, which ends the scene quietly.
  const CANCELLED = new Error("dealing scene stopped");
  let sceneId = 0;

  function wait(ms) {
    const id = sceneId;
    return new Promise((resolve, reject) => setTimeout(() => (id === sceneId ? resolve() : reject(CANCELLED)), ms));
  }

  /** Stops the scene in progress and takes its cards off the table. */
  function stop() {
    sceneId += 1;
    for (const node of document.querySelectorAll(".deal-deck, .deal-caption, .dealt-card")) node.remove();
    const table = byId("table");
    if (table) table.classList.remove("dealing");
  }

  function tick(delayMs = 0) {
    root.BarbuSound.cardDealt(delayMs / 1000);
  }

  // ---------------------------------------------------------------------------
  // Moving the card backs of the deck. Each one is placed with a transform:
  // x, y in px and r a turn in degrees. Flat 2D moves only: 3D turns blur and stretch the backs.
  // ---------------------------------------------------------------------------

  function transformOf({ x = 0, y = 0, r = 0 }) {
    return `translate(${x}px, ${y}px) rotate(${r}deg)`;
  }

  function moveCard(card, place, duration, delay = 0, lift = 0) {
    const to = transformOf(place);
    const from = card.style.transform || transformOf({});
    card.style.transform = to;
    if (!card.animate || duration <= 0) return Promise.resolve();
    const middle = transformOf({ ...place, x: (place.x || 0) / 2, y: (place.y || 0) / 2 - lift });
    const frames = lift ? [{ transform: from }, { transform: middle, offset: 0.5 }, { transform: to }]
      : [{ transform: from }, { transform: to }];
    return card.animate(frames, { duration, delay, easing: "cubic-bezier(0.3, 0.7, 0.4, 1)", fill: "backwards" })
      .finished.catch(() => {});
  }

  /** Place of the card number `i` of a pile at offset (x, y), turned by r. */
  function inPile(i, x = 0, y = 0, r = 0) {
    return { x: x - i * THICKNESS, y: y - i * THICKNESS, r };
  }

  /** A transform centred on a point, moved by (dx, dy) and turned. */
  function centred(dx, dy, turn, scale = 1) {
    return `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${turn}deg) scale(${scale})`;
  }

  /** The cards as one neat, square pile at horizontal offset `x`. */
  function stack(cards, x = 0, duration = 0) {
    return Promise.all(cards.map((card, i) => {
      card.style.zIndex = String(i);
      return moveCard(card, inPile(i, x), duration);
    }));
  }

  /**
   * Riffle shuffle: the deck is split in two packets set side by side, then the cards slide
   * alternately from each packet onto one pile — sometimes two from the same side — and the
   * deck is squared up with a tap.
   */
  async function riffle(cards, width, ms) {
    const middle = Math.floor(cards.length / 2) + (Math.random() < 0.5 ? -1 : 1);
    const left = cards.slice(0, middle);
    const right = cards.slice(middle);
    await Promise.all([
      ...left.map((card, i) => moveCard(card, inPile(i, -width * 0.6, 0, -8), ms(280))),
      ...right.map((card, i) => moveCard(card, inPile(i, width * 0.6, 0, 8), ms(280))),
    ]);
    await wait(ms(120));
    const order = [];
    let l = 0;
    let r = 0;
    while (l < left.length || r < right.length) {
      const fromLeft = r >= right.length || (l < left.length && (order.length % 2 === 0) !== (Math.random() < 0.25));
      order.push(fromLeft ? left[l++] : right[r++]);
    }
    // One card in the air at a time, so the backs never pile up in a blur
    const step = ms(34);
    order.forEach((card, i) => {
      card.style.zIndex = String(100 + i);
      moveCard(card, inPile(i), step, i * step);
      tick(i * step);
    });
    await wait(order.length * step + ms(80));
    cards.splice(0, cards.length, ...order);
    await stack(cards, 0, ms(110));
  }

  /**
   * Overhand shuffle: the deck in one hand, small packets are slid off the top into the other
   * hand, each landing on the previous ones, so their order is reversed.
   */
  async function overhand(cards, width, ms) {
    await stack(cards, -width * 0.55, ms(220));
    const result = [];
    let left = cards.slice();
    while (left.length > 0) {
      const size = Math.min(left.length, 2 + Math.floor(Math.random() * 4));
      const packet = left.slice(left.length - size);
      left = left.slice(0, left.length - size);
      const base = result.length;
      await Promise.all(packet.map((card, i) => {
        card.style.zIndex = String(100 + base + i);
        return moveCard(card, inPile(base + i, width * 0.35), ms(170), 0, 10);
      }));
      tick();
      result.push(...packet);
      await wait(ms(40));
    }
    cards.splice(0, cards.length, ...result);
    await stack(cards, 0, ms(220));
  }

  /**
   * The cut: the top part is put down beside the deck, then the bottom part is lifted over
   * and placed on it, and the deck goes back in front of the player.
   */
  async function cut(cards, width, ms) {
    const at = Math.round(cards.length * (0.4 + Math.random() * 0.2));
    const bottom = cards.slice(0, at);
    const top = cards.slice(at);
    const aside = width * 1.15;
    await Promise.all(top.map((card, i) => moveCard(card, inPile(i, aside, 0, 3), ms(380), i * ms(4), 8)));
    tick();
    await wait(ms(140));
    await Promise.all(bottom.map((card, i) => {
      card.style.zIndex = String(top.length + i);
      return moveCard(card, inPile(top.length + i, aside), ms(460), 0, 28);
    }));
    tick();
    cards.splice(0, cards.length, ...top, ...bottom);
    await stack(cards, 0, ms(320));
  }

  // ---------------------------------------------------------------------------
  // Places on the table
  // ---------------------------------------------------------------------------

  function centerIn(node, box) {
    const rect = node.getBoundingClientRect();
    return { x: rect.left + rect.width / 2 - box.left, y: rect.top + rect.height / 2 - box.top };
  }

  /** Between the middle of the table and a player's seat (`share` 0 = middle, 1 = seat). */
  function towards(player, table, share) {
    const box = table.getBoundingClientRect();
    const middle = { x: box.width / 2, y: box.height * 0.45 };
    const seat = centerIn(player === 0 ? byId("hand") : byId(`seat-${player}`), box);
    return { x: middle.x + (seat.x - middle.x) * share, y: middle.y + (seat.y - middle.y) * share };
  }

  /** Where the deck sits when a player holds it. */
  function spotOf(player, table) {
    return towards(player, table, player === 0 ? 0.42 : 0.5);
  }

  // ---------------------------------------------------------------------------
  // The deal: face-down cards onto a pile in front of each player, then the pick-up
  // ---------------------------------------------------------------------------

  async function deal({ table, deck, cards, dealer, settings, ms }) {
    const box = table.getBoundingClientRect();
    const start = { x: parseFloat(deck.style.left), y: parseFloat(deck.style.top) };
    const piles = [0, 1, 2, 3].map((player) => towards(player, table, 0.62));
    const first = (dealer + 1) % 4;
    const step = ms(38);
    const flights = [];
    for (let i = 0; i < 52; i++) {
      const player = (first + i) % 4;
      const card = UI.backElement(settings, "dealt-card");
      const pile = piles[player];
      const size = flights.filter((flight) => flight.player === player).length;
      const end = { x: pile.x - size * 0.35, y: pile.y - size * 0.35 };
      const turn = FACING[player] + (Math.random() - 0.5) * 14;
      card.style.left = `${end.x}px`;
      card.style.top = `${end.y}px`;
      card.style.transform = centred(0, 0, turn);
      card.style.zIndex = String(10 + size);
      table.append(card);
      flights.push({ player, card });
      if (card.animate) {
        card.animate([
          // From the top of the deck, in a light arc, turning on the way
          { transform: centred(start.x - end.x, start.y - end.y, FACING[dealer]) },
          { transform: centred((start.x - end.x) * 0.4, (start.y - end.y) * 0.4 - 18, turn - 40), offset: 0.6 },
          { transform: centred(0, 0, turn) },
        ], { duration: ms(300), delay: i * step, easing: "cubic-bezier(0.25, 0.6, 0.35, 1)", fill: "backwards" });
      }
      tick(i * step);
    }
    // The deck gets thinner as it is dealt
    cards.slice().reverse().forEach((card, i) => {
      const delay = ((i + 1) * 52 * step) / STACK;
      if (card.animate) card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 40, delay, fill: "forwards" });
    });
    await wait(52 * step + ms(320));
    deck.remove();

    // Everybody picks up their pile: the opponents' piles slide to their hand,
    // the player's pile opens into their fan
    await wait(ms(250));
    table.classList.remove("dealing");
    const hand = [...byId("hand").querySelectorAll(".card")];
    const mine = piles[0];
    hand.forEach((node, i) => {
      if (!node.animate) return;
      const at = centerIn(node, box);
      node.animate([
        { transform: `translate(${mine.x - at.x}px, ${mine.y - at.y}px) rotate(0deg) scale(0.9)`, opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { transform: "none", opacity: 1 },
      ], { duration: ms(420), delay: i * ms(22), easing: "cubic-bezier(0.25, 0.7, 0.3, 1)", fill: "backwards" });
    });
    for (const { player, card } of flights) {
      if (!card.animate) { card.remove(); continue; }
      const seat = byId(`seat-${player}`);
      const target = player === 0 ? mine : centerIn(seat.querySelector(".mini-hand") || seat, box);
      const from = { x: parseFloat(card.style.left), y: parseFloat(card.style.top) };
      const gone = () => card.remove();
      card.animate([
        { transform: card.style.transform, opacity: 1 },
        { transform: centred(target.x - from.x, target.y - from.y, FACING[player], 0.6), opacity: player === 0 ? 0 : 0.2 },
      ], { duration: ms(player === 0 ? 160 : 380), easing: "ease-in", fill: "forwards" }).finished.then(gone, gone);
    }
    await wait(ms(420) + hand.length * ms(22));
  }

  // ---------------------------------------------------------------------------
  // The whole scene
  // ---------------------------------------------------------------------------

  /**
   * Plays the scene. `names` are the seats' names, `settings` give the card backs,
   * `speed` multiplies the durations (1 = normal), `interactive` lets the player click their own steps.
   * Calls `done` when the cards have been dealt and picked up.
   */
  async function play(options, done) {
    stop(); // a scene still running belongs to a table that was left
    try {
      await scene(options);
      done();
    } catch (error) {
      if (error !== CANCELLED) throw error;
    }
  }

  async function scene({ announcer, names, settings, speed = 1, interactive = true }) {
    const table = byId("table");
    const { shuffler, cutter, dealer } = roles(announcer);
    const ms = (value) => Math.round(value * speed);

    const deck = el("div.deal-deck", { "aria-hidden": "true" });
    const cards = []; // bottom first, top last
    for (let i = 0; i < STACK; i++) {
      const card = UI.backElement(settings, "deal-card");
      deck.append(card);
      cards.push(card);
    }
    const width = () => deck.offsetWidth || 60;
    const caption = el("div.deal-caption", { role: "status" });
    table.classList.add("dealing");
    table.append(deck, caption);
    stack(cards);

    /** The deck goes in front of a player, turned towards them (the short way round). */
    let angle = 0;
    const moveTo = (player, duration) => {
      const spot = spotOf(player, table);
      angle += ((FACING[player] - angle) % 360 + 540) % 360 - 180;
      deck.style.transition = `left ${duration}ms ease, top ${duration}ms ease, transform ${duration}ms ease`;
      deck.style.left = `${spot.x}px`;
      deck.style.top = `${spot.y}px`;
      deck.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`;
      caption.style.transition = `left ${duration}ms ease, top ${duration}ms ease`;
      caption.style.left = `${spot.x}px`;
      caption.style.top = `${spot.y}px`;
      return wait(duration);
    };
    const say = (player, mine, theirs) => {
      caption.textContent = player === 0 ? t(mine) : t(theirs, { name: names[player] });
    };
    /** The player's own step: a button, or the table goes on after a few seconds. */
    const humanStep = (player, label) => {
      if (player !== 0 || !interactive) return wait(ms(300));
      return new Promise((resolve) => {
        const button = el("button.button.primary.small.deal-button", { type: "button" }, label);
        const go = () => { clearTimeout(timer); button.remove(); deck.onclick = null; resolve(); };
        const timer = setTimeout(go, HUMAN_WAIT);
        button.onclick = go;
        deck.onclick = go;
        caption.append(button);
        button.focus({ preventScroll: true });
      });
    };

    // The deck waits in the middle of the table, then the shuffler takes it
    const middle = { x: table.clientWidth / 2, y: table.clientHeight * 0.45 };
    deck.style.left = `${middle.x}px`;
    deck.style.top = `${middle.y}px`;
    caption.style.left = deck.style.left;
    caption.style.top = deck.style.top;
    await wait(30);

    // 1. Shuffle: riffle, overhand, riffle
    await moveTo(shuffler, ms(480));
    say(shuffler, "deal.youShuffle", "deal.shuffles");
    await humanStep(shuffler, t("deal.shuffle"));
    await riffle(cards, width(), ms);
    await overhand(cards, width(), ms);
    await riffle(cards, width(), ms);

    // 2. Cut
    await moveTo(cutter, ms(460));
    say(cutter, "deal.youCut", "deal.cuts");
    await humanStep(cutter, t("deal.cut"));
    await cut(cards, width(), ms);
    await wait(ms(150));

    // 3. Deal
    await moveTo(dealer, ms(460));
    say(dealer, "deal.youDeal", "deal.deals");
    await humanStep(dealer, t("deal.deal"));
    caption.textContent = "";
    await deal({ table, deck, cards, dealer, settings, ms });

    caption.textContent = announcer === 0 ? t("deal.youWillAnnounce") : t("deal.willAnnounce", { name: names[announcer] });
    const spot = spotOf(announcer, table);
    caption.style.left = `${spot.x}px`;
    caption.style.top = `${spot.y}px`;
    await wait(ms(700));
    caption.remove();
  }

  root.BarbuDealing = { play, stop, roles };
})(window);
