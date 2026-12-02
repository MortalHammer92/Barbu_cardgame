/*
 * Audit of the computer players: about a hundred table situations, each with the moves an
 * experienced family player would make (or never make). The AI plays each situation several
 * times, with the hidden cards dealt differently each time, and the script reports how often
 * it made a mistake.
 *
 *   node scripts/ai_audit.js [runs per situation] [--verbose]
 *
 * Card notation: rank then suit, e.g. "10H", "QS", "AC" (S spades, H hearts, D diamonds, C clubs).
 * In every situation the player on lead is player 0 and "me" plays next in the trick, so with
 * `trick: "4C"` I am player 1, second to play.
 */
const Cards = require("../web/js/cards.js");
const Rules = require("../web/js/rules.js");
const Game = require("../web/js/game.js");
const AI = require(process.env.BARBU_AI || "../web/js/ai.js");

const SUITS = { S: Cards.SPADES, H: Cards.HEARTS, D: Cards.DIAMONDS, C: Cards.CLUBS };
const RANKS = { J: 11, Q: 12, K: 13, A: 14 };

function card(text) {
  const rank = RANKS[text.slice(0, -1)] || Number(text.slice(0, -1));
  return Cards.makeCard(SUITS[text.slice(-1)], rank);
}
const cards = (text) => (text ? text.trim().split(/\s+/).map(card) : []);
function name(c) {
  const rank = Cards.rankOf(c);
  return ({ 11: "J", 12: "Q", 13: "K", 14: "A" }[rank] || String(rank)) + "SHDC"[[0, 1, 2, 3].find((s) => SUITS["SHDC"[s]] === Cards.suitOf(c))];
}

// ---------------------------------------------------------------------------
// The situations
// ---------------------------------------------------------------------------
// contract, about, hand (mine), trick (cards already in the trick, from the leader), gone (cards
// played in earlier tricks), out (cards that are surely in the others' hands), stats (taken so
// far), voids ({ player: "H" }: suits a player has run out of), avoid (mistakes), best (the move
// an experienced player would make). A situation needs `avoid` and/or `best`.

const SITUATIONS = [
  // ---- Tricks ("no tricks"): every trick costs 10 ----
  { contract: "tricks", about: "Opening lead: no ace or king while small cards are there",
    hand: "AS KS 3H 4D 7C 9C 2D 5H JD 6S 8H 10C QD", avoid: "AS KS QD" },
  { contract: "tricks", about: "Second on a small club: no king when the 7 lets the next players take it",
    hand: "KC 7C 2D 5D 9H 3S 6S 8S 10H 4H JD 2H 3D", trick: "4C", avoid: "KC" },
  { contract: "tricks", about: "Third, the 10 wins: slip the 9 under, keep the jack",
    hand: "JD 9D 3D 4S 6S 2H 7H 8C 5C 10S QH 4H 2C", trick: "5D 10D", avoid: "JD", best: "9D" },
  { contract: "tricks", about: "Last, the 10 wins: play under with the 2, never the queen",
    hand: "QS 2S 3D 5D 9H 7H 4C 6C 8C 10D JH 2C 3H", trick: "5S 10S 7S", avoid: "QS" },
  { contract: "tricks", about: "Last, every spade wins anyway: get rid of the ace",
    hand: "AS KS 3D 5D 9H 7H 4C 6C 8C 10D 2H 2C 3H", trick: "5S JS 7S", best: "AS KS" },
  { contract: "tricks", about: "Out of diamonds: throw the sure winner, not a small exit card",
    hand: "AH 2C 3C 4S 5S 6S 7S 8S 9S 2H 3H 4H", trick: "5D", gone: "KH QH JH 10H", avoid: "2C 3C 4S 2H" },
  { contract: "tricks", about: "Leading late: a small diamond, not a spade that wins",
    hand: "AS KS QS 2D", gone: "2S 3S 4S 5S 6S", avoid: "AS KS QS", best: "2D" },
  { contract: "tricks", about: "Leading at trick 2: no lone king",
    hand: "KD 2C 3C 4C 5S 6S 7S 2H 3H 4H 5H 6H", gone: "", avoid: "KD" },
  { contract: "tricks", about: "Second on the ace: the king goes under it for free",
    hand: "KS 5S 3D 4D 6H 7H 8C 9C 10C 2H 3H 4H 5H", trick: "AS", best: "KS", avoid: "5S" },
  { contract: "tricks", about: "Second on a small club with three higher ones: the lowest",
    hand: "10C JC QC 2D 3D 4D 5H 6H 7H 8S 9S 2S 3S", trick: "9C", avoid: "QC", best: "10C" },
  { contract: "tricks", about: "Out of the suit: keep the lone small spade as an exit card",
    hand: "2S KH QD 9D 8D 7D 6D 5D 4D 3D 2D 10D", trick: "5C", avoid: "2S" },
  { contract: "tricks", about: "Out of the suit: throw the lone ace, it will win a trick for sure",
    hand: "AD KC 2C 3C 4C 5S 6S 7S 8S 9S 2S 3S", trick: "5H", best: "AD KC" },
  { contract: "tricks", about: "Leading late: a small spade, or the lone 10 of diamonds to make a void",
    hand: "2S 3S 10D 4H 5H", gone: "", debatable: "the lone 10 empties diamonds, the look-ahead finds both close",
    best: "2S 3S 10D" },
  { contract: "tricks", about: "Slam: West has all 8 tricks and leads the king; my ace stops him",
    hand: "AC 3C 4D 5D 6H", trick: "KC", stats: { tricks: [0, 0, 0, 0] }, slamRunner: 0, takenAll: 8, best: "AC" },
  { contract: "tricks", about: "Second on the queen with the king and small: under it",
    hand: "KH 4H 5D 6D 7C 8C 9S 10S 2C 3C 2D 3D 4S", trick: "QH", avoid: "KH" },
  { contract: "tricks", about: "Last, a small heart wins: slip under with the highest possible",
    hand: "9H 6H 2H AS 3D 4D 5C 6C 7C 8C 2S 3S 4S", trick: "3H 10H 8H", best: "9H", avoid: "2H" },
  { contract: "tricks", about: "Leading with only top cards in two suits: the least dangerous",
    hand: "AS KS 2H", gone: "2S 3S 4S 5S 6S 7S 8S", avoid: "AS KS", best: "2H" },
  { contract: "tricks", about: "Third, a small card is winning and one player is still to play: low",
    hand: "AD 8D 2D 4S 5S 6H 7H 3C 4C 9C 10C JC QC", trick: "3D 5D", avoid: "AD" },
  { contract: "tricks", about: "Out of the suit, late: throw the king that would win, keep the 2",
    hand: "KS 2S 3H 4H", trick: "8D", gone: "AS QS JS 10S 9S", avoid: "2S" },
  { contract: "tricks", about: "Leading: the 2 of a suit, never the ace of another",
    hand: "AC 2D 5D 8D 9S 10S JS 3H 4H 5H 6H 7H 8H", avoid: "AC" },

  // ---- Hearts: 5 points per heart ----
  { contract: "hearts", about: "Last on a clean spade trick: take it with the ace, nothing can fall",
    hand: "AS 2S 3D 4D 5C 6C 7C 8H 9H 10D JD QD KD", trick: "5S 9S 3S", best: "AS" },
  { contract: "hearts", about: "Last, a heart was thrown on the trick: stay under with the 3",
    hand: "KD 3D 2S 4S 5C 6C 7C 8H 9H 10S JS QS AS", trick: "4D QD 5H", voids: { 2: "D" }, avoid: "KD" },
  { contract: "hearts", about: "Out of the suit: throw the ace of hearts",
    hand: "AH 9H 2C 3C 4C 5S 6S 7S 8S 9S 10S JS QS", trick: "5D", best: "AH", avoid: "2C 3C 4C" },
  { contract: "hearts", about: "Second on the 6 of hearts with the ace and the 2: the 2",
    hand: "AH 2H 3D 4D 5C 6C 7C 8S 9S 10S JD QD KD", trick: "6H", avoid: "AH", best: "2H" },
  { contract: "hearts", about: "Last, the jack of hearts wins: the 9 under it, never the queen",
    hand: "QH 9H 3D 4D 5C 6C 7C 8S 9S 10S JD 2S KD", trick: "10H JH 4H", avoid: "QH", best: "9H" },
  { contract: "hearts", about: "Last, the king of hearts wins: the 3, never the ace",
    hand: "AH 3H 4D 5D 6C 7C 8C 9S 10S JS QD 2S KD", trick: "5H KH 2H", avoid: "AH" },
  { contract: "hearts", about: "Slam: West has the first 9 hearts and wins with the king: the ace stops him",
    hand: "AH 4H 5D 6D 7C", trick: "2H KH 3H", slamRunner: 1, takenHearts: 9, best: "AH" },
  { contract: "hearts", about: "Leading: never a high heart when small cards are there",
    hand: "AH KH 2C 3D 4S 5S 6S 7D 8D 9C 10C JC", gone: "2S 3S 4D 5D", avoid: "AH KH" },
  { contract: "hearts", about: "Late in diamonds, players are out: the 3 under the jack, not the ace",
    hand: "AD 3D 2S 4S 5C 6C 7C 8S", trick: "JD", gone: "2D 4D 5D 6D 7D 8D 9D 10D", avoid: "AD" },
  { contract: "hearts", about: "Second on a fresh spade suit: the high card can be dumped early",
    hand: "KS 3S 2D 4D 5C 6C 7C 8D 9D 10D JD 2C 3C", trick: "4S", best: "KS 3S" },
  { contract: "hearts", about: "Out of the suit with a few hearts: the highest heart",
    hand: "KH 10H 4H 2C 3C 4C 5C 6C 7C 8C 9C 10C JC", trick: "5S", best: "KH" },
  { contract: "hearts", about: "Last, hearts in the trick and I can stay under: the 8 under the 9",
    hand: "8H 10H 2C 3C 4C 5C 6C 7C 8C 9C JC QC KC", trick: "5H 9H 2H", best: "8H", avoid: "10H" },
  { contract: "hearts", about: "Third on a club trick with a heart thrown: the 4 under the jack",
    hand: "QC 4C 2D 3D 5S 6S 7S 8S 9S 10S JS QS KS", trick: "JC 7H", voids: { 1: "C" }, avoid: "QC" },
  { contract: "hearts", about: "Leading late: a small spade rather than the last high heart",
    hand: "AH 2S 3S", gone: "2H 3H 4H 5H 6H 7H 8H 9H", avoid: "AH" },
  { contract: "hearts", about: "Last on a clean trick with the king and a small one: the king goes",
    hand: "KD 2D 3S 4S 5C 6C 7C 8S 9S 10S JC QC AC", trick: "5D 9D 3D", best: "KD" },

  // ---- Queens: 20 points per queen ----
  { contract: "queens", about: "Second on the king of spades: drop the queen under it",
    hand: "QS 5S 2D 3D 4H 5H 6C 7C 8C 9D 10D JD 2H", trick: "KS", best: "QS", avoid: "5S" },
  { contract: "queens", about: "Second on a small spade with the queen: the 3, the queen stays",
    hand: "QS 3S 2D 4D 5H 6H 7C 8C 9C 10D JD KD AH", trick: "5S", avoid: "QS" },
  { contract: "queens", about: "Leading: never the ace of spades while the queen is out",
    hand: "AS 2D 3C 7H 4D 5C 6H 8D 9C 10H JD 2C 3H", out: "QS", avoid: "AS" },
  { contract: "queens", about: "Leading: never my own queen",
    hand: "QD 2D 3C 7H 4S 5C 6H 8S 9C 10H JS 2C 3H", avoid: "QD" },
  { contract: "queens", about: "Out of the suit: throw the queen",
    hand: "QC AH 2S 3S 4S 5S 6S 7S 8S 9S 10S JS", trick: "5D", best: "QC", avoid: "2S 3S" },
  { contract: "queens", about: "Out of the suit, no queen: the king that could catch one",
    hand: "KH 2S 3S 4S 5S 6S 7S 8S 9S 10S JS 2C", trick: "5D", out: "QH", best: "KH" },
  { contract: "queens", about: "Last on a spade trick, the queen of spades is gone: the ace for free",
    hand: "AS 4S 2D 3D 5H 6H 7C 8C 9C 10D JD AH", trick: "5S 10S 3S", gone: "QS", best: "AS" },
  { contract: "queens", about: "Last, the queen of hearts is in the trick: the 2 under the king",
    hand: "AH 2H 3D 4D 5S 6S 7C 8C 9C 10D JD KD AS", trick: "QH KH 5H", avoid: "AH" },
  { contract: "queens", about: "Slam: West has 3 queens and covers the last one: last to play, my ace saves us",
    hand: "AD 3D 4S 5S 6H", trick: "QD KD 5D", slamRunner: 1, takenQueens: 3, best: "AD" },
  { contract: "queens", about: "Second on the 9 of clubs, the queen still out: not the king",
    hand: "KC 2C 3D 4D 5H 6H 7S 8S 9D 10D JD AH 2H", trick: "9C", out: "QC", avoid: "KC" },
  { contract: "queens", about: "Third on the jack of diamonds, the queen out: the 4, not the ace",
    hand: "AD 4D 2S 3S 5H 6H 7C 8C 9C 10S JS KS AH", trick: "JD 8D", out: "QD", avoid: "AD" },
  { contract: "queens", about: "Slam: West has 3 queens and leads the ace of spades: keep my queen",
    hand: "QS 3S 4D 5D 6H", trick: "AS", slamRunner: 0, takenQueens: 3, avoid: "QS" },
  { contract: "queens", about: "Out of the suit with two queens: one of them goes",
    hand: "QS QH 2C 3C 4C 5C 6C 7C 8C 9C 10C JC", trick: "5D", best: "QS QH" },
  { contract: "queens", about: "Leading: a small card of a suit whose queen is gone",
    hand: "2S 3S AD KD 4H 5H 6H", gone: "QS", out: "QD", avoid: "AD KD" },
  { contract: "queens", about: "Last on the ace of clubs: the queen goes under it",
    hand: "QC 9C 2D 3D 4H 5H 6S 7S 8S 10D JD KD AH", trick: "AC 5C 7C", best: "QC" },

  // ---- Barbu: the king of hearts costs 50 ----
  { contract: "barbu", about: "Holding the barbu, a small heart is led: the 2, never the king",
    hand: "KH 2H 3D 4D 5S 6S 7C 8C 9C 10D JD QD AS", trick: "5H", avoid: "KH" },
  { contract: "barbu", about: "Holding the barbu, the ace of hearts is led: drop the king under it",
    hand: "KH 2H 3D 4D 5S 6S 7C 8C 9C 10D JD QD AS", trick: "AH", best: "KH" },
  { contract: "barbu", about: "Out of the suit with the barbu: throw it",
    hand: "KH 2H 3S 4S 5S 6S 7S 8S 9S 10S JS QS", trick: "5D", best: "KH" },
  { contract: "barbu", about: "Leading: never the ace of hearts while the barbu is out",
    hand: "AH 2S 3D 4C 5S 6D 7C 8S 9D 10C JS QD", gone: "3S", out: "KH", avoid: "AH" },
  { contract: "barbu", about: "Leading without the barbu: small hearts force it out",
    hand: "2H 3H 9S 10D 4C 5C 6C 7C 8C 9C 10C", gone: "2S 3S 4S 5S 6S 7S 8S", out: "KH", best: "2H 3H" },
  { contract: "barbu", about: "Leading with the barbu: keep off hearts",
    hand: "KH 4H 2S 3D 5S 6D 7C 8S 9D 10C JS QD", gone: "3S", avoid: "KH 4H" },
  { contract: "barbu", about: "Second on the 9 of hearts, barbu out: the 3, not the ace",
    hand: "AH 3H 2D 4D 5S 6S 7C 8C 9C 10D JD QD AS", trick: "9H", out: "KH", avoid: "AH" },
  { contract: "barbu", about: "Last on a spade trick: the ace for free, the barbu cannot fall",
    hand: "AS 2S 3D 4D 5H 6H 7C 8C 9C 10D JD QD", trick: "5S 9S 3S", gone: "KH", best: "AS" },
  { contract: "barbu", about: "Last, the barbu is in the trick, won by another: stay under",
    hand: "AH 2H 3D 4D 5S 6S 7C 8C 9C 10D JD QD AS", trick: "QH KH 5H", avoid: "AH" },
  { contract: "barbu", about: "Out of the suit, barbu out: throw the ace of hearts that could catch it",
    hand: "AH 2C 3C 4C 5C 6C 7C 8C 9C 10C JC QC", trick: "5D", out: "KH", best: "AH" },
  { contract: "barbu", about: "Holding the barbu, last on a heart trick won by the ace: the king goes",
    hand: "KH 5H 3D 4D 5S 6S 7C 8C 9C 10D JD QD AS", trick: "4H AH 2H", best: "KH" },
  { contract: "barbu", about: "Second on a diamond, nothing to fear: any card, but not the barbu kept forever",
    hand: "KD 3D 2S 4S 5H 6H 7C 8C 9C 10S JS QS", trick: "5D", gone: "KH", best: "KD 3D" },

  // ---- General: everything adds up ----
  { contract: "general", about: "Second on a small club: no king when the 7 lets the others take it",
    hand: "KC 7C 2D 5D 9H 3S 6S 8S 10H 4H JD 2H 3D", trick: "4C", avoid: "KC" },
  { contract: "general", about: "Leading: never the ace of diamonds while the queen is out",
    hand: "AD 2C 3S 4C 5S 6C 7S 8C 9S 10C JS 2S", gone: "4D", out: "QD", avoid: "AD" },
  { contract: "general", about: "Leading with the barbu: keep off hearts",
    hand: "KH 4H 2S 3D 5S 6D 7C 8S 9D 10C JS QD", gone: "3S", avoid: "KH 4H" },
  { contract: "general", about: "Out of the suit: the barbu, or the lone queen to empty spades",
    hand: "KH QS AH 2C 3C 4C 5C 6C 7C 8C 9C 10C", trick: "5D", best: "KH QS",
    debatable: "the lone queen first empties spades: the barbu can then go on a spade trick too" },
  { contract: "general", about: "Second on the king of spades: drop the queen under it",
    hand: "QS 5S 2D 3D 4H 5H 6C 7C 8C 9D 10D JD 2H", trick: "KS", best: "QS" },
  { contract: "general", about: "Last, a heart in the trick won by another: stay under, or dump the ace now",
    hand: "AD 3D 2S 4S 5C 6C 7C 8S 9S 10S JC QC KC", trick: "4D 10D 5H", voids: { 2: "D" }, best: "3D AD",
    debatable: "the ace would be alone after the 3 and take a full trick later (a player is out of diamonds)" },
  { contract: "general", about: "Slam: West has 9 tricks and leads the king; my ace stops the grand slam",
    hand: "AC 3C 4D 5D", trick: "KC", slamRunner: 0, takenAll: 9, best: "AC" },
  { contract: "general", about: "Leading: a small card, not a sure winner",
    hand: "AS 2D 3C 4D 5C 6D 7C 8D 9C 10D JC 2C", gone: "4S", avoid: "AS" },
  { contract: "general", about: "Second on the 2 of diamonds: the 3, not the king",
    hand: "KD 3D 4S 5S 6C 7C 8C 9S 10S JC 2C 3C 4C", trick: "2D", avoid: "KD", best: "3D" },
  { contract: "general", about: "Last on a clean club trick: a trick still costs 10, stay under",
    hand: "AC 2C 3D 4D 5S 6S 7S 8D 9D 10D JS 2S 3S", trick: "5C 10C 7C", avoid: "AC", best: "2C" },
  { contract: "general", about: "Out of the suit: a queen before a small card",
    hand: "QD 2S 3S 4S 5S 6S 7S 8S 9S 10S JS 2C", trick: "5H", best: "QD" },
  { contract: "general", about: "Third on the jack of clubs, the queen out: the 4, not the ace",
    hand: "AC 4C 2S 3S 5D 6D 7D 8D 9D 10S JS KS 2D", trick: "JC 8C", out: "QC", avoid: "AC" },
  { contract: "general", about: "Leading: never a high heart",
    hand: "AH JH 2C 3D 4S 5S 6S 7D 8D 9C 10C JC", gone: "2S 3S 2D 3C", avoid: "AH JH" },
  { contract: "general", about: "Holding the barbu, the ace of hearts is led: drop the king under it",
    hand: "KH 2H 3D 4D 5S 6S 7C 8C 9C 10D JD QD", trick: "AH", gone: "AC 2S", best: "KH" },
  { contract: "general", about: "Second on a small spade with the queen: the 3, the queen stays",
    hand: "QS 3S 2D 4D 5H 6H 7C 8C 9C 10D JD KD AH", trick: "5S", avoid: "QS" },

  // ---- More situations, all contracts ----
  { contract: "tricks", about: "Second on the 6 of spades with only higher ones: the lowest",
    hand: "7S 8S 2D 3D 4H 5H 6C 7C 8C 9D 10D JD QD", trick: "6S", best: "7S" },
  { contract: "tricks", about: "Last, the 9 of clubs wins: the 8 under it",
    hand: "10C 8C 2D 3D 4H 5H 6S 7S 8S 9D 10D JD QD", trick: "4C 9C 2C", avoid: "10C", best: "8C" },
  { contract: "tricks", about: "Leading near the end: a small heart, not the king of diamonds",
    hand: "2H 9H KD", gone: "2D 3D 4D 5D 6D 7D 8D 9D 10D 3H 4H 5H", out: "AD JH QH", avoid: "KD" },
  { contract: "tricks", about: "Second on the ace of diamonds: the king goes under it",
    hand: "KD QD 2S 3S 4H 5H 6C 7C 8C 9S 10S JS QS", trick: "AD", best: "KD" },
  { contract: "hearts", about: "Out of the suit: my only heart before a small club (an exit card)",
    hand: "QS 9H 2C 3C 4C 5C 6C 7C 8C 10C JC KC", trick: "5D", best: "9H", avoid: "2C 3C" },
  { contract: "hearts", about: "Third, a heart has fallen and the 10 of clubs wins: the 5 under it",
    hand: "JC 5C 2D 3D 4S 6S 7S 8S 9S 10S QS KS AS", trick: "10C 7H", voids: { 1: "C" }, avoid: "JC", best: "5C" },
  { contract: "hearts", about: "Last on a clean spade trick won by the ace: the king goes under it",
    hand: "KS 2S 3D 4D 5C 6C 7C 8D 9D 10D JD QD AC", trick: "AS 4S 6S", best: "KS" },
  { contract: "queens", about: "Out of the suit with a queen and a king: the queen first",
    hand: "QS KH 2C 3C 4C 5C 6C 7C 8C 9C 10C JC", trick: "5D", out: "QH", best: "QS" },
  { contract: "queens", about: "Slam: West has 3 queens and leads the ace of spades: I keep my queen of clubs",
    hand: "QC 2D 3D 4H 5H", trick: "AS", slamRunner: 0, takenQueens: 3, avoid: "QC" },
  { contract: "queens", about: "Second on the 10 of hearts, the queen out: the jack, not the king",
    hand: "JH KH 2D 3D 4S 5S 6C 7C 8C 9D 10D JD AS", trick: "10H", out: "QH", avoid: "KH", best: "JH" },
  { contract: "barbu", about: "Third on the ace of hearts: drop the barbu under it",
    hand: "KH 5H 2D 3D 4S 6S 7C 8C 9C 10D JD QD", trick: "AH 3H", gone: "AC 2S 3S 4D", best: "KH" },
  { contract: "barbu", about: "Out of the suit with the barbu and the ace of hearts: the barbu first",
    hand: "KH AH 2C 3C 4C 5C 6C 7C 8C 9C 10C JC", trick: "5D", best: "KH" },
  { contract: "barbu", about: "Second on a small heart, holding the barbu and the ace: never the barbu",
    hand: "KH AH 2D 3D 4S 5S 6C 7C 8C 9D 10D JD", trick: "2H", gone: "2S 3S 4D 5D", avoid: "KH" },
  { contract: "general", about: "Second on the queen of spades: the 2, not the king that takes her",
    hand: "KS 2S 3D 4D 5C 6C 7C 8D 9D 10D JC QC AC", trick: "QS", avoid: "KS", best: "2S" },
  { contract: "general", about: "Last, the queen of diamonds is in the trick won by the king: the 3",
    hand: "AD 3D 2S 4S 5C 6C 7C 8S 9S 10S JC QC KC", trick: "QD KD 5D", avoid: "AD" },
  { contract: "general", about: "Leading: never my queen of spades",
    hand: "QS 2C 3C 4C 5D 6D 7D 8H 9C 10C JC KC", gone: "2S 3S 4S 5S", avoid: "QS" },
  { contract: "general", about: "Third on the ace of clubs: the queen goes under it",
    hand: "QC KC 2D 3D 4S 5S 6S 7D 8D 9S 10S JS 2S", trick: "AC 5C", best: "QC" },
  { contract: "general", about: "Out of the suit: a queen or a high heart, never a small club",
    hand: "QS AH 2C 3C 4C 5C 6C 7C 8C 9C 10C JC", trick: "5D", avoid: "2C 3C 4C" },

  { contract: "queens", about: "Slam: East has 3 queens, the queen of spades is out: keep my only ace of spades",
    hand: "AS 2S 6C 7C 8D", gone: "QH QD QC", out: "QS", slamRunner: 3, takenQueens: 3, avoid: "AS" },
  { contract: "queens", about: "West has two queens and wins the trick: keep my queen back",
    hand: "QC 9S 4H 5H 6S 7S 8S 9H 10H JH 2S 3S", trick: "AD", nearSlam: 0, avoid: "QC" },

  // ---- Domino: build the suits from the starting rank (here 7) ----
  { contract: "domino", about: "Open the suit where I have the next cards, not one only for the others",
    hand: "7D 8D 9D 7S 2C 3C 4C 5C 6C 2H 3H 4H 5H", layout: "", avoid: "7S", best: "7D" },
  { contract: "domino", about: "An ace lets me play again: take it when it opens nothing for the others",
    hand: "AS 2C 3H 4D 5C 10H", layout: "S:7-K C:6-8 H:4-8 D:5-9", best: "AS" },
  { contract: "domino", about: "Extend towards my own cards (the 6 brings my 5)",
    hand: "6H 5H 9C 2S 3S 4S", layout: "H:7-7 C:7-8 S:7-7", best: "6H" },
  { contract: "domino", about: "Do not open a suit for the others when another move helps me",
    hand: "7C 9H 10H 2D 3D 4S", layout: "H:7-8 S:6-7 D:5-9", avoid: "7C" },
  { contract: "domino", about: "Last card of a suit row: finish where I have the following ones",
    hand: "10S JS QS 5D", layout: "S:7-9 D:6-8 H:7-7 C:7-7", best: "10S" },
];

// ---------------------------------------------------------------------------
// Building a state from a situation
// ---------------------------------------------------------------------------

function parseLayout(text) {
  const layout = Rules.emptyLayout();
  for (const part of (text || "").split(/\s+/).filter(Boolean)) {
    const [suit, range] = part.split(":");
    const [low, high] = range.split("-").map((r) => RANKS[r] || Number(r));
    layout[SUITS[suit]] = { low, high };
  }
  return layout;
}

function layoutCards(layout) {
  const placed = [];
  for (const suit of Cards.SUITS) {
    const row = layout[suit];
    if (row) for (let r = row.low; r <= row.high; r++) placed.push(Cards.makeCard(suit, r));
  }
  return placed;
}

function buildState(situation, random) {
  const state = Game.createGame({ seed: 1, firstAnnouncer: 3 });
  Game.startAnnouncing(state);
  Game.announce(state, situation.contract, situation.contract === "domino" ? 7 : null);
  const hand = cards(situation.hand);
  const trick = cards(situation.trick);
  const me = trick.length;
  const gone = cards(situation.gone).concat(situation.layout !== undefined ? layoutCards(parseLayout(situation.layout)) : []);
  const out = cards(situation.out);
  const n = hand.length;
  const sizes = [0, 1, 2, 3].map((p) => (p === me ? n : p < me ? n - 1 : n));
  if (situation.contract === "domino") {
    // No card may vanish in the domino (a missing card would block its row): the others share
    // all the cards that are neither mine nor on the table
    const rest = 52 - n - cards(situation.gone).length - layoutCards(parseLayout(situation.layout)).length;
    [1, 2, 3].forEach((p, i) => { sizes[p] = Math.floor(rest / 3) + (i < rest % 3 ? 1 : 0); });
  }
  const used = new Set([...hand, ...trick, ...gone, ...out]);
  if (used.size !== hand.length + trick.length + gone.length + out.length) throw new Error(`A card is used twice: ${situation.about}`);
  const pool = Cards.shuffle(Cards.fullDeck().filter((c) => !used.has(c)), random);
  const voids = situation.voids || {};
  const hands = [[], [], [], []];
  hands[me] = hand.slice();
  const fits = (p, c) => !(voids[p] && Cards.suitOf(c) === SUITS[voids[p]]);
  const others = [0, 1, 2, 3].filter((p) => p !== me);
  // The cards that are surely out, then the ones that fewer players can hold, go first
  const toDeal = out.concat(pool);
  const needed = others.reduce((sum, p) => sum + sizes[p], 0);
  const dealt = toDeal.slice(0, needed);
  const extra = toDeal.slice(needed);
  if (dealt.length < needed) throw new Error(`Not enough cards: ${situation.about}`);
  dealt.sort((a, b) => others.filter((p) => fits(p, a)).length - others.filter((p) => fits(p, b)).length);
  for (const c of dealt) {
    const owners = others.filter((p) => hands[p].length < sizes[p] && fits(p, c));
    if (owners.length === 0) throw new Error(`Cannot deal: ${situation.about}`);
    hands[owners[Math.floor(random() * owners.length)]].push(c);
  }

  state.hands = hands;
  state.current = me;
  state.trick = trick.map((c, i) => ({ player: i, card: c }));
  state.playedCards = gone.concat(extra, trick);
  state.tricksPlayed = 13 - n;
  for (const [p, suit] of Object.entries(voids)) {
    for (let r = 2; r <= 14; r++) state.excluded[p][Cards.makeCard(SUITS[suit], r)] = true;
  }
  // Tricks taken so far: spread evenly, unless the situation is about a slam
  const stats = Rules.emptyStats();
  for (let t = 0; t < state.tricksPlayed; t++) stats.tricks[t % 4] += 1;
  if (situation.slamRunner !== undefined) {
    const runner = situation.slamRunner;
    stats.tricks = [0, 0, 0, 0];
    stats.tricks[runner] = situation.takenAll || state.tricksPlayed;
    if (situation.takenHearts) stats.hearts[runner] = situation.takenHearts;
    if (situation.takenQueens) stats.queens[runner] = situation.takenQueens;
    if (situation.contract === "general" && situation.takenAll) {
      stats.hearts[runner] = state.playedCards.filter((c) => Cards.suitOf(c) === Cards.HEARTS).length;
      stats.queens[runner] = state.playedCards.filter((c) => Cards.rankOf(c) === Cards.QUEEN).length;
    }
  }
  if (situation.nearSlam !== undefined) stats.queens[situation.nearSlam] = 2;
  state.stats = stats;
  if (situation.contract === "domino") {
    state.layout = parseLayout(situation.layout);
    state.trick = [];
    state.current = 0;
    state.hands = [hand, ...hands.filter((h, p) => p !== me)];
  }
  return state;
}

// ---------------------------------------------------------------------------
// Running the audit
// ---------------------------------------------------------------------------

function audit(runs, verbose) {
  const results = [];
  SITUATIONS.forEach((situation, index) => {
    const avoid = new Set(cards(situation.avoid));
    const best = new Set(cards(situation.best));
    let mistakes = 0;
    let bestCount = 0;
    const chosen = {};
    for (let run = 0; run < runs; run++) {
      const random = Cards.createRng(1000 * index + run);
      const state = buildState(situation, random);
      const legal = Game.legalCards(state);
      for (const c of [...avoid, ...best]) {
        if (!legal.includes(c) && !state.hands[state.current].includes(c)) throw new Error(`${name(c)} not in hand: ${situation.about}`);
      }
      const c = AI.chooseCard(state, { random });
      chosen[name(c)] = (chosen[name(c)] || 0) + 1;
      if (avoid.has(c)) mistakes += 1;
      if (best.has(c)) bestCount += 1;
    }
    results.push({ index: index + 1, situation, mistakes, bestCount, chosen });
    if (verbose) {
      const plays = Object.entries(chosen).map(([k, v]) => `${k}×${v}`).join(" ");
      const mark = mistakes ? "MISTAKE" : situation.debatable ? "debated" : "ok     ";
      console.log(`${String(index + 1).padStart(3)} ${situation.contract.padEnd(8)} ${mark} ${plays.padEnd(18)} ${situation.about}`);
    }
  });
  return results;
}

if (require.main === module) {
  const runs = Number(process.argv[2]) || 5;
  const verbose = process.argv.includes("--verbose");
  const results = audit(runs, verbose);
  const total = results.length * runs;
  const mistakes = results.reduce((sum, r) => sum + r.mistakes, 0);
  const withBest = results.filter((r) => r.situation.best);
  const best = withBest.reduce((sum, r) => sum + r.bestCount, 0);
  console.log(`\n${results.length} situations x ${runs} deals of the hidden cards`);
  console.log(`mistakes: ${mistakes} / ${total}  (situations with at least one: ${results.filter((r) => r.mistakes).length})`);
  console.log(`best move: ${best} / ${withBest.length * runs}`);
  for (const r of results.filter((x) => x.mistakes)) {
    console.log(`  #${r.index} ${r.situation.contract}: ${r.situation.about} -> ${JSON.stringify(r.chosen)}`);
  }
}

module.exports = { SITUATIONS, buildState, audit };
