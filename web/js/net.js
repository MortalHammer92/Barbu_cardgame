/*
 * The connection between the players' browsers, for online games.
 *
 * GitHub Pages only serves files: there is no game server. The browsers talk to each other
 * directly (WebRTC). PeerJS, a small free service, only introduces them to each other: the
 * host registers its room code, the guests ask for it, then the cards go straight between
 * the browsers.
 *
 * Every connection looks the same to the rest of the game:
 *   { send(message), onMessage(handler), onClose(handler), close() }
 *
 * With "?net=local" in the address, the browser tabs of one computer talk through a
 * BroadcastChannel instead: used by the automatic tests, and handy to try a game alone.
 */
(function (root) {
  "use strict";

  const PEERJS_URL = "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js";
  const ID_PREFIX = "barbu-cardgame-";
  const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L: easy to read aloud
  const CODE_LENGTH = 5;
  const CONNECT_TIMEOUT = 15000;

  function newCode() {
    const values = root.crypto && root.crypto.getRandomValues
      ? root.crypto.getRandomValues(new Uint32Array(CODE_LENGTH))
      : Array.from({ length: CODE_LENGTH }, () => Math.floor(Math.random() * 2 ** 32));
    return Array.from(values, (value) => CODE_LETTERS[value % CODE_LETTERS.length]).join("");
  }

  /** "ab-c 12" → "ABC12": what the player typed, as a room code. */
  function cleanCode(text) {
    return String(text || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH);
  }

  /** An error the interface can explain: code is a key of the translations ("online.error.*"). */
  function failure(code) {
    const error = new Error(code);
    error.code = code;
    return error;
  }

  function withTimeout(promise, ms) {
    return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(failure("timeout")), ms))]);
  }

  // ---------------------------------------------------------------------------
  // PeerJS (real games over the internet)
  // ---------------------------------------------------------------------------

  let peerLibrary = null;

  function loadPeerJs() {
    if (root.Peer) return Promise.resolve(root.Peer);
    if (!peerLibrary) {
      peerLibrary = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = PEERJS_URL;
        script.onload = () => (root.Peer ? resolve(root.Peer) : reject(failure("offline")));
        script.onerror = () => { peerLibrary = null; reject(failure("offline")); };
        document.head.append(script);
      });
    }
    return peerLibrary;
  }

  /** Wraps a PeerJS DataConnection into the common shape. */
  function wrapPeerConnection(connection) {
    const handlers = { message: [], close: [] };
    connection.on("data", (data) => handlers.message.forEach((handler) => handler(data)));
    const closed = () => handlers.close.splice(0).forEach((handler) => handler());
    connection.on("close", closed);
    connection.on("error", closed);
    return {
      send: (message) => { if (connection.open) connection.send(message); },
      onMessage: (handler) => handlers.message.push(handler),
      onClose: (handler) => handlers.close.push(handler),
      close: () => connection.close(),
    };
  }

  const peerTransport = {
    async host(onGuest) {
      const Peer = await loadPeerJs();
      for (let attempt = 0; attempt < 4; attempt++) {
        const code = newCode();
        try {
          const peer = await withTimeout(new Promise((resolve, reject) => {
            const candidate = new Peer(ID_PREFIX + code);
            candidate.on("open", () => resolve(candidate));
            candidate.on("error", (error) => {
              candidate.destroy();
              reject(failure(error.type === "unavailable-id" ? "codeTaken" : "offline"));
            });
          }), CONNECT_TIMEOUT);
          peer.on("connection", (connection) => connection.on("open", () => onGuest(wrapPeerConnection(connection))));
          return { code, close: () => peer.destroy() };
        } catch (error) {
          if (error.code !== "codeTaken") throw error; // very rare: another table has this code
        }
      }
      throw failure("offline");
    },

    async join(code) {
      const Peer = await loadPeerJs();
      return withTimeout(new Promise((resolve, reject) => {
        const peer = new Peer();
        peer.on("error", (error) => {
          peer.destroy();
          reject(failure(error.type === "peer-unavailable" ? "noRoom" : "offline"));
        });
        peer.on("open", () => {
          const connection = peer.connect(ID_PREFIX + code, { reliable: true });
          connection.on("open", () => {
            const wrapped = wrapPeerConnection(connection);
            const close = wrapped.close;
            wrapped.close = () => { close(); peer.destroy(); };
            resolve(wrapped);
          });
        });
      }), CONNECT_TIMEOUT);
    },
  };

  // ---------------------------------------------------------------------------
  // Local (tabs of the same browser: tests and trying alone)
  // ---------------------------------------------------------------------------

  const localTransport = {
    async host(onGuest) {
      const code = newCode();
      const channel = new BroadcastChannel(`barbu-${code}`);
      const guests = new Map(); // guest id → its handlers
      channel.onmessage = ({ data }) => {
        if (data.to !== "host") return;
        if (data.kind === "hello") {
          const handlers = { message: [], close: [] };
          guests.set(data.from, handlers);
          channel.postMessage({ to: data.from, kind: "welcome" });
          onGuest({
            send: (message) => channel.postMessage({ to: data.from, kind: "data", message }),
            onMessage: (handler) => handlers.message.push(handler),
            onClose: (handler) => handlers.close.push(handler),
            close: () => channel.postMessage({ to: data.from, kind: "bye" }),
          });
        } else if (guests.has(data.from)) {
          const handlers = guests.get(data.from);
          if (data.kind === "data") handlers.message.forEach((handler) => handler(data.message));
          if (data.kind === "bye") handlers.close.splice(0).forEach((handler) => handler());
        }
      };
      return { code, close: () => { channel.postMessage({ to: "all", kind: "bye" }); channel.close(); } };
    },

    async join(code) {
      const channel = new BroadcastChannel(`barbu-${code}`);
      const id = newCode() + newCode();
      const handlers = { message: [], close: [] };
      return withTimeout(new Promise((resolve) => {
        channel.onmessage = ({ data }) => {
          if (data.to !== id && data.to !== "all") return;
          if (data.kind === "welcome") {
            resolve({
              send: (message) => channel.postMessage({ to: "host", from: id, kind: "data", message }),
              onMessage: (handler) => handlers.message.push(handler),
              onClose: (handler) => handlers.close.push(handler),
              close: () => { channel.postMessage({ to: "host", from: id, kind: "bye" }); channel.close(); },
            });
          } else if (data.kind === "data") handlers.message.forEach((handler) => handler(data.message));
          else if (data.kind === "bye") handlers.close.splice(0).forEach((handler) => handler());
        };
        channel.postMessage({ to: "host", from: id, kind: "hello" });
      }), 3000).catch(() => { channel.close(); throw failure("noRoom"); });
    },
  };

  function transport() {
    const local = new URLSearchParams(root.location.search).get("net") === "local";
    return local ? localTransport : peerTransport;
  }

  root.BarbuNet = {
    CODE_LENGTH,
    cleanCode,
    host: (onGuest) => transport().host(onGuest),
    join: (code) => transport().join(cleanCode(code)),
  };
})(window);
