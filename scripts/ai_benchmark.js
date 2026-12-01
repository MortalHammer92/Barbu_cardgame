/*
 * Measures how strong the AI is: one player uses the full AI, the three others only use
 * the instinct (or play at random). Prints the average points per hand for each contract.
 *
 *   node scripts/ai_benchmark.js [deals] [rollouts]
 *
 * Lower is better. A strong AI should score clearly below the others.
 */
const Cards = require("../web/js/cards.js");
const Rules = require("../web/js/rules.js");
const Game = require("../web/js/game.js");
const AI = require("../web/js/ai.js");

const deals = Number(process.argv[2] || 40);
const rollouts = Number(process.argv[3] || 800);

function instinctCard(state) {
  const legal = Game.legalCards(state);
  const played = new Array(52).fill(0);
  for (const card of state.playedCards) played[card] = 1;
  const hand = state.hands[state.current];
  if (state.contract === "domino") return AI.instinctDominoCard(hand, legal, state.layout, state.dominoStart, played);
  return AI.instinctTrickCard(state.contract, hand, legal, state.trick, played, { me: state.current, stats: state.stats });
}

function randomCard(state, random) {
  const legal = Game.legalCards(state);
  return legal[Math.floor(random() * legal.length)];
}

function playHand(seed, contract, strategies, random) {
  const state = Game.createGame({ seed, firstAnnouncer: seed % 4 });
  Game.startAnnouncing(state);
  Game.announce(state, contract, contract === "domino" ? 7 : null);
  let thinking = 0;
  while (state.phase === "playing" || state.phase === "trickEnd") {
    if (state.phase === "trickEnd") { Game.collectTrick(state); continue; }
    if (Game.mustPass(state)) { Game.passTurn(state); continue; }
    const started = Date.now();
    Game.playCard(state, strategies[state.current](state, random));
    if (state.current === 0) thinking = Math.max(thinking, Date.now() - started);
  }
  return { points: state.handPoints, thinking };
}

function compare(label, mine, theirs) {
  console.log(`\n${label}`);
  let slowest = 0;
  for (const contract of Rules.CONTRACTS) {
    const sums = [0, 0, 0, 0];
    for (let seed = 1; seed <= deals; seed++) {
      // Rotate the seats so that every player gets every hand
      for (let seat = 0; seat < 4; seat++) {
        const strategies = [0, 1, 2, 3].map((p) => (p === seat ? mine : theirs));
        const random = Cards.createRng(seed * 31 + seat);
        const { points, thinking } = playHand(seed, contract, strategies, random);
        slowest = Math.max(slowest, thinking);
        for (let p = 0; p < 4; p++) sums[p === seat ? 0 : 1] += points[p];
      }
    }
    const tested = sums[0] / (deals * 4);
    const others = sums[1] / (deals * 12);
    console.log(`  ${contract.padEnd(8)} tested player ${tested.toFixed(1).padStart(7)}   others ${others.toFixed(1).padStart(7)}`);
  }
  if (slowest) console.log(`  slowest decision: ${slowest} ms`);
}

const confidence = Number(process.argv[4] || 0.7);
const fullAI = (state, random) => AI.chooseCard(state, { random, rollouts, confidence });
compare("Instinct vs random players", instinctCard, randomCard);
compare(`Full AI (${rollouts} rollouts) vs instinct players`, fullAI, instinctCard);
