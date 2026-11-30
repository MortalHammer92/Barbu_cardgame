/*
 * Sound effects, made on the fly with the Web Audio API (no sound files):
 * a card placed on the cloth, the deal, a trick swept to a pile, the announce chime,
 * the counting ticks at the end of a hand and the fanfare at the end of the game.
 *
 * Browsers only allow sound after a click or a key press, so the audio starts on the
 * first interaction (unlock()).
 */
(function (root) {
  "use strict";

  let context = null;
  let enabled = true;
  let noiseBuffer = null;

  function unlock() {
    if (!context) {
      const AudioContext = root.AudioContext || root.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      // One second of white noise, reused by every "paper" sound
      noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (context.state === "suspended") context.resume();
  }

  function ready() {
    return enabled && context && context.state === "running";
  }

  function setEnabled(value) {
    enabled = Boolean(value);
  }

  /** A short burst of filtered noise: the sound of card paper. */
  function paper({ at = 0, duration = 0.07, frequency = 2200, q = 0.8, volume = 0.35, sweepTo = null } = {}) {
    if (!ready()) return;
    const start = context.currentTime + at;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(frequency, start);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, start + duration);
    filter.Q.value = q;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(start, Math.random() * 0.5, duration + 0.05);
  }

  /** A soft low knock: the card touching the table. */
  function thud({ at = 0, volume = 0.25, frequency = 140 } = {}) {
    if (!ready()) return;
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.5, start + 0.08);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.1);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.12);
  }

  /** A clear note with a gentle fade (chimes and fanfare). */
  function note(frequency, { at = 0, duration = 0.5, volume = 0.12, type = "sine" } = {}) {
    if (!ready()) return;
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  const Sound = {
    unlock,
    setEnabled,

    /** A card slides and lands on the cloth (after the glide). */
    cardPlayed(delay = 0.32) {
      paper({ at: 0, duration: 0.25, frequency: 1400, sweepTo: 3200, q: 0.6, volume: 0.08 });
      paper({ at: delay, duration: 0.05, frequency: 2600, volume: 0.3 });
      thud({ at: delay, volume: 0.18 });
    },

    /** One card dealt (called for each card, with its delay in seconds). */
    cardDealt(at) {
      paper({ at, duration: 0.045, frequency: 3000 + Math.random() * 800, volume: 0.13 });
    },

    /** The four cards swept to the winner's pile. */
    trickCollected() {
      paper({ at: 0, duration: 0.35, frequency: 900, sweepTo: 2600, q: 0.5, volume: 0.16 });
      paper({ at: 0.45, duration: 0.06, frequency: 1800, volume: 0.22 });
      thud({ at: 0.45, volume: 0.12, frequency: 110 });
    },

    /** Two bright notes when a contract is announced. */
    announce() {
      note(659.25, { at: 0, duration: 0.35 });
      note(987.77, { at: 0.12, duration: 0.55 });
    },

    /** A discreet bell when it is the player's turn. */
    yourTurn() {
      note(1318.5, { duration: 0.25, volume: 0.05, type: "triangle" });
    },

    /** One tick of the counting at the end of a hand. */
    tick() {
      note(1760, { duration: 0.05, volume: 0.04, type: "square" });
    },

    /** Small flourish when the counting is done. */
    counted() {
      note(523.25, { at: 0, duration: 0.3 });
      note(659.25, { at: 0.09, duration: 0.3 });
      note(783.99, { at: 0.18, duration: 0.5 });
    },

    /** Fanfare at the end of the game (happier if the player won). */
    gameOver(won) {
      const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [440, 392, 349.23, 329.63];
      notes.forEach((frequency, i) => note(frequency, { at: i * 0.16, duration: 0.6, volume: 0.13, type: "triangle" }));
    },

    /** Refused card. */
    wrong() {
      note(196, { duration: 0.15, volume: 0.07, type: "square" });
    },
  };

  root.BarbuSound = Sound;
})(window);
