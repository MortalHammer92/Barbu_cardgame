/*
 * Before each hand, like at a real table: the player who will lead first shuffles,
 * the next one cuts, the third deals, and the last one (the announcer) will announce.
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

  const STACK = 8; // card backs drawn in the deck
  const HUMAN_WAIT = 6000; // the table goes on by itself if the player does not click

  /** Who shuffles, cuts and deals: the three players before the announcer, in playing order. */
  function roles(announcer) {
    return { shuffler: (announcer + 1) % 4, cutter: (announcer + 2) % 4, dealer: (announcer + 3) % 4 };
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /** Where the deck sits in front of a player: between the middle of the table and their seat. */
  function spotOf(player, table) {
    const box = table.getBoundingClientRect();
    const middle = { x: box.width / 2, y: box.height * 0.45 };
    const source = player === 0 ? byId("hand") : byId(`seat-${player}`);
    const seat = source.getBoundingClientRect();
    const point = { x: seat.left + seat.width / 2 - box.left, y: seat.top + seat.height / 2 - box.top };
    const share = player === 0 ? 0.42 : 0.5;
    return { x: middle.x + (point.x - middle.x) * share, y: middle.y + (point.y - middle.y) * share };
  }

  /**
   * Plays the scene. `names` are the seats' names, `settings` give the card backs,
   * `speed` multiplies the durations (1 = normal), `interactive` lets the player click their own steps.
   * Calls `done` when the cards have been dealt.
   */
  async function play({ announcer, names, settings, speed = 1, interactive = true }, done) {
    const table = byId("table");
    const { shuffler, cutter, dealer } = roles(announcer);
    const ms = (value) => Math.round(value * speed);

    const deck = el("div.deal-deck", { "aria-hidden": "true" });
    const left = el("div.deal-half");
    const right = el("div.deal-half");
    for (let i = 0; i < STACK; i++) {
      for (const half of [left, right]) {
        const back = UI.backElement(settings);
        back.style.transform = `translate(${-i * 0.6}px, ${-i * 0.6}px)`; // a thick deck
        half.append(back);
      }
    }
    deck.append(left, right);
    const caption = el("div.deal-caption", { role: "status" });
    table.classList.add("dealing");
    table.append(deck, caption);

    const moveTo = (player, duration) => {
      const spot = spotOf(player, table);
      deck.style.transition = `left ${duration}ms ease, top ${duration}ms ease`;
      deck.style.left = `${spot.x}px`;
      deck.style.top = `${spot.y}px`;
      caption.style.transition = deck.style.transition;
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

    // Start in the middle, then the shuffler takes the deck
    const middle = { x: table.clientWidth / 2, y: table.clientHeight * 0.45 };
    deck.style.left = `${middle.x}px`;
    deck.style.top = `${middle.y}px`;
    caption.style.left = deck.style.left;
    caption.style.top = deck.style.top;
    await wait(30);

    // 1. Shuffle: the deck splits in two and the halves riffle together, twice
    await moveTo(shuffler, ms(450));
    say(shuffler, "deal.youShuffle", "deal.shuffles");
    await humanStep(shuffler, t("deal.shuffle"));
    for (let round = 0; round < 2; round++) {
      deck.classList.add("split");
      await wait(ms(320));
      deck.classList.remove("split");
      deck.classList.add("riffle");
      for (let i = 0; i < 6; i++) root.BarbuSound.cardDealt(i * 0.035 * speed);
      await wait(ms(420));
      deck.classList.remove("riffle");
    }

    // 2. Cut: the top half is lifted and put under
    await moveTo(cutter, ms(420));
    say(cutter, "deal.youCut", "deal.cuts");
    await humanStep(cutter, t("deal.cut"));
    deck.classList.add("cut");
    root.BarbuSound.cardDealt(0);
    await wait(ms(650));
    deck.classList.remove("cut");
    await wait(ms(150));

    // 3. Deal: one card at a time, from the player on the dealer's left
    await moveTo(dealer, ms(420));
    say(dealer, "deal.youDeal", "deal.deals");
    await humanStep(dealer, t("deal.deal"));
    table.classList.remove("dealing");
    const box = deck.getBoundingClientRect();
    const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const duration = UI.dealAnimation({ from, firstPlayer: (dealer + 1) % 4, speed });
    for (let card = 0; card < 52; card++) root.BarbuSound.cardDealt(0.05 + card * 0.026 * speed);
    // The deck gets thinner as it is dealt
    deck.animate([{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration, fill: "forwards" });
    await wait(duration);
    caption.textContent = names[announcer] && announcer !== 0 ? t("deal.willAnnounce", { name: names[announcer] }) : t("deal.youWillAnnounce");
    await wait(ms(500));
    deck.remove();
    caption.remove();
    done();
  }

  root.BarbuDealing = { play, roles };
})(window);
