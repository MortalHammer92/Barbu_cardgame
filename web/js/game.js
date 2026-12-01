/*
 * The game itself: a plain object (the "state") and the functions that move it forward.
 *
 * The state only holds numbers, strings and arrays, so it can be saved as JSON and resumed.
 * Every function changes the state in place and returns the events that happened, which the
 * interface uses for its animations and messages.
 *
 * Phases of a hand:
 *   sorting     the cards are dealt; the human player may arrange them (the timer is in the UI)
 *   announcing  the announcer chooses a contract (and a starting rank for the domino)
 *   playing     cards are played one after the other
 *   trickEnd    four cards are on the table; collectTrick() gives them to the winner
 *   handOver    the points of the hand are known; nextHand() deals again
 *   gameOver    the 24 hands have been played
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./cards.js"), require("./rules.js"));
  } else {
    root.BarbuGame = factory(root.BarbuCards, root.BarbuRules);
  }
})(this, function (Cards, Rules) {
  "use strict";

  const STATE_VERSION = 1;

  /**
   * Creates a new game. Player 0 is the human player (bottom of the screen);
   * players 1, 2 and 3 follow clockwise (left, top, right).
   *
   * The classic game plays the 6 contracts: every player announces each of them once (24 hands).
   * `contracts` can keep only some of them (only dominoes, only the trick contracts…) and
   * `rounds` repeats them: every player announces each chosen contract once per round.
   */
  function createGame({
    seed = Cards.randomSeed(), names = ["You", "West", "North", "East"], firstAnnouncer = 0,
    contracts = Rules.CONTRACTS, rounds = 1,
  } = {}) {
    const chosen = Rules.CONTRACTS.filter((contract) => contracts.includes(contract));
    if (chosen.length === 0) throw new Error("A game needs at least one contract");
    if (!Number.isInteger(rounds) || rounds < 1) throw new Error("A game needs at least one round");
    const state = {
      version: STATE_VERSION,
      seed,
      names: names.slice(),
      mode: { contracts: chosen, rounds },
      totals: [0, 0, 0, 0],
      used: [[], [], [], []], // contracts already announced by each player
      history: [], // one entry per finished hand
      handIndex: 0,
      firstAnnouncer,
      phase: "sorting",
    };
    dealHand(state);
    return state;
  }

  function announcerOf(state, handIndex = state.handIndex) {
    return (state.firstAnnouncer + handIndex) % Rules.PLAYER_COUNT;
  }

  /** Deals the cards of the current hand. Each hand has its own seed, so a saved game deals the same cards. */
  function dealHand(state) {
    const random = Cards.createRng(state.seed + state.handIndex * 7919);
    state.hands = Cards.deal(random);
    state.announcer = announcerOf(state);
    state.phase = "sorting";
    state.contract = null;
    state.dominoStart = null;
    state.current = state.announcer;
    state.trick = [];
    state.leader = null;
    state.lastTrick = null;
    state.stats = Rules.emptyStats();
    state.taken = [[], [], [], []]; // cards won in tricks, per player
    state.tricksPlayed = 0;
    state.playedCards = []; // every card played this hand, in order
    state.excluded = [0, 1, 2, 3].map(() => new Array(52).fill(false)); // cards a player is known NOT to hold
    state.layout = Rules.emptyLayout();
    state.finishOrder = [];
    state.handPoints = null;
  }

  /** The human player is done sorting: the announcer may choose. */
  function startAnnouncing(state) {
    expectPhase(state, "sorting");
    state.phase = "announcing";
    state.current = state.announcer;
    return [{ type: "announcing", player: state.announcer }];
  }

  /** The game's contracts and rounds (games saved before modes existed are classic games). */
  function modeOf(state) {
    return state.mode || { contracts: Rules.CONTRACTS, rounds: 1 };
  }

  /** How many hands this game has: 24 for the classic game. */
  function handsInGame(state) {
    const mode = modeOf(state);
    return Rules.PLAYER_COUNT * mode.contracts.length * mode.rounds;
  }

  /** Is this the classic game (all 6 contracts, once each)? */
  function isClassic(state) {
    return handsInGame(state) === Rules.HANDS_PER_GAME && modeOf(state).contracts.length === Rules.CONTRACTS.length;
  }

  /**
   * Contracts the player may still announce: each chosen contract once per round.
   * (Every player announces once every 4 hands, so a round lasts 4 × contracts hands.)
   */
  function availableContracts(state, player = state.announcer) {
    const mode = modeOf(state);
    const round = Math.floor(state.handIndex / (Rules.PLAYER_COUNT * mode.contracts.length));
    const timesUsed = (contract) => state.used[player].filter((used) => used === contract).length;
    return mode.contracts.filter((contract) => timesUsed(contract) <= round);
  }

  /** The announcer chooses the contract of the hand. `dominoStart` is a rank from 2 to 14. */
  function announce(state, contract, dominoStart = null) {
    expectPhase(state, "announcing");
    if (!availableContracts(state).includes(contract)) {
      throw new Error(`Contract "${contract}" is not available for this player`);
    }
    if (contract === "domino" && !Cards.RANKS.includes(dominoStart)) {
      throw new Error("The domino needs a starting rank");
    }
    state.contract = contract;
    state.dominoStart = contract === "domino" ? dominoStart : null;
    state.phase = "playing";
    state.leader = Rules.nextPlayer(state.announcer); // the announcer plays last
    state.current = state.leader;

    return [{ type: "announced", player: state.announcer, contract, dominoStart: state.dominoStart }];
  }

  /** Cards the player whose turn it is may play. */
  function legalCards(state, player = state.current) {
    if (state.phase !== "playing" || player !== state.current) return [];
    const hand = state.hands[player];
    if (state.contract === "domino") return Rules.legalDominoCards(hand, state.layout, state.dominoStart);
    return Rules.legalTrickCards(hand, state.trick, state.contract, state.tricksPlayed);
  }

  /** The current player plays a card. */
  function playCard(state, card) {
    expectPhase(state, "playing");
    const player = state.current;
    if (!legalCards(state).includes(card)) {
      throw new Error(`${Cards.cardText(card)} cannot be played now`);
    }
    removeFromHand(state, player, card);
    state.playedCards.push(card);
    const events = [{ type: "play", player, card }];

    if (state.contract === "domino") playDominoCard(state, player, card, events);
    else playTrickCard(state, player, card, events);
    return events;
  }

  function playTrickCard(state, player, card, events) {
    if (state.trick.length > 0) {
      const ledSuit = Cards.suitOf(state.trick[0].card);
      // Not following the led suit tells everybody this player has none left
      if (Cards.suitOf(card) !== ledSuit) excludeSuit(state, player, ledSuit);
    }
    state.trick.push({ player, card });

    if (state.trick.length < Rules.PLAYER_COUNT) {
      state.current = Rules.nextPlayer(player);
      return;
    }
    const winner = Rules.winningPlay(state.trick).player;
    state.phase = "trickEnd";
    state.current = winner;
    events.push({ type: "trickComplete", winner, cards: state.trick.map((play) => play.card) });
  }

  /** Gives the four cards on the table to the winner, then goes on (or ends the hand). */
  function collectTrick(state) {
    expectPhase(state, "trickEnd");
    const winner = Rules.winningPlay(state.trick).player;
    const cards = state.trick.map((play) => play.card);
    Rules.addTrickToStats(state.stats, winner, cards);
    state.taken[winner].push(...cards);
    state.lastTrick = { plays: state.trick, winner };
    state.trick = [];
    state.tricksPlayed += 1;

    const events = [{ type: "trickCollected", winner, cards }];
    if (state.tricksPlayed === 13 || Rules.isTrickHandDecided(state.contract, state.stats)) {
      finishHand(state, Rules.scoreTrickContract(state.contract, state.stats), events);
    } else {
      state.phase = "playing";
      state.leader = winner;
      state.current = winner;
    }
    return events;
  }

  function playDominoCard(state, player, card, events) {
    state.layout = Rules.placeDominoCard(state.layout, card);
    if (state.hands[player].length === 0) {
      state.finishOrder.push(player);
      events.push({ type: "finished", player, place: state.finishOrder.length });
    }
    // With three players out, the last one is fourth: the hand is over
    if (state.finishOrder.length === Rules.PLAYER_COUNT - 1) {
      const last = [0, 1, 2, 3].find((p) => !state.finishOrder.includes(p));
      state.finishOrder.push(last);
      finishHand(state, Rules.scoreDomino(state.finishOrder), events);
      return;
    }
    // Placing an ace lets the same player play again
    if (Cards.rankOf(card) === Cards.ACE && !state.finishOrder.includes(player)) {
      events.push({ type: "playAgain", player });
      return;
    }
    state.current = nextActivePlayer(state, player);
  }

  /** True when the player whose turn it is has no card to place in the domino (they must pass). */
  function mustPass(state) {
    return state.phase === "playing" && state.contract === "domino" && legalCards(state).length === 0;
  }

  /**
   * The player whose turn it is passes. Only allowed in the domino, and only when no card can
   * be placed: you may not pass if you can play.
   */
  function passTurn(state) {
    expectPhase(state, "playing");
    if (!mustPass(state)) throw new Error("Passing is only allowed when no card can be placed");
    const player = state.current;
    // Everybody can see this player holds none of the playable cards
    for (let card = 0; card < 52; card++) {
      if (Rules.isDominoPlayable(card, state.layout, state.dominoStart)) state.excluded[player][card] = true;
    }
    state.current = nextActivePlayer(state, player);
    return [{ type: "pass", player }];
  }

  function nextActivePlayer(state, player) {
    let next = Rules.nextPlayer(player);
    while (state.finishOrder.includes(next)) next = Rules.nextPlayer(next);
    return next;
  }

  function finishHand(state, points, events) {
    state.phase = "handOver";
    state.handPoints = points;
    state.totals = state.totals.map((total, player) => total + points[player]);
    state.used[state.announcer].push(state.contract);
    state.history.push({
      handIndex: state.handIndex,
      announcer: state.announcer,
      contract: state.contract,
      dominoStart: state.dominoStart,
      points,
    });
    events.push({ type: "handOver", points });
  }

  /** Deals the next hand, or ends the game after the last one (the 24th in a classic game). */
  function nextHand(state) {
    expectPhase(state, "handOver");
    state.handIndex += 1;
    if (state.handIndex >= handsInGame(state)) {
      state.phase = "gameOver";
      return [{ type: "gameOver", ranking: ranking(state) }];
    }
    dealHand(state);
    return [{ type: "newHand", handIndex: state.handIndex, announcer: state.announcer }];
  }

  /** Players from best (fewest points) to worst. */
  function ranking(state) {
    return [0, 1, 2, 3].sort((a, b) => state.totals[a] - state.totals[b]);
  }

  /** The human player rearranged their cards: keep their order (same cards, new order). */
  function reorderHand(state, player, order) {
    const current = state.hands[player].slice().sort((a, b) => a - b).join();
    const proposed = order.slice().sort((a, b) => a - b).join();
    if (current !== proposed) throw new Error("The new order must contain exactly the same cards");
    state.hands[player] = order.slice();
  }

  // ---------------------------------------------------------------------------
  // Small helpers
  // ---------------------------------------------------------------------------

  function removeFromHand(state, player, card) {
    const hand = state.hands[player];
    hand.splice(hand.indexOf(card), 1);
  }

  function excludeSuit(state, player, suit) {
    for (let rank = 2; rank <= 14; rank++) state.excluded[player][Cards.makeCard(suit, rank)] = true;
  }

  function expectPhase(state, phase) {
    if (state.phase !== phase) throw new Error(`Expected phase "${phase}", got "${state.phase}"`);
  }

  const PHASES = ["sorting", "announcing", "playing", "trickEnd", "handOver", "gameOver"];

  /**
   * Can this saved state be resumed by this version of the game? Saves from another
   * version, or damaged ones, are refused instead of freezing the table.
   */
  function isResumable(state) {
    const fourLists = (value) => Array.isArray(value) && value.length === 4 && value.every(Array.isArray);
    return Boolean(state) && typeof state === "object" &&
      state.version === STATE_VERSION &&
      PHASES.includes(state.phase) &&
      fourLists(state.hands) && fourLists(state.used) &&
      Array.isArray(state.totals) && state.totals.length === 4 &&
      Number.isInteger(state.handIndex) && state.handIndex >= 0 && state.handIndex < handsInGame(state) &&
      modeOf(state).contracts.every((contract) => Rules.CONTRACTS.includes(contract));
  }

  /** Copy of a state (used by the AI to try moves without touching the real game). */
  function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
  }

  return {
    STATE_VERSION,
    createGame, announcerOf, startAnnouncing, availableContracts, announce,
    legalCards, playCard, mustPass, passTurn, collectTrick, nextHand, ranking, reorderHand, cloneState,
    isResumable, modeOf, handsInGame, isClassic,
  };
});
