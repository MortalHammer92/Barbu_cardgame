/*
 * Saved data: the settings, the game in progress and the player's photo.
 *
 * In the desktop app, everything is kept in a file of the user's AppData folder (through the
 * Python side, see main.py). In a browser, the browser storage is used instead.
 * Values are read once at start-up into `cache`, so reading is always instant.
 * Storage may be missing (private browsing, full disk): every access is guarded and the game
 * keeps playing, it just forgets.
 */
(function (root) {
  "use strict";

  const storage = {
    cache: {},
    desktop: null, // the Python API in the desktop app

    async load() {
      // The desktop app opens the game as a local file; the online version is served over https
      // (The Android app is also served from "localhost", but by Capacitor: no Python there.)
      const local = root.location.protocol === "file:" || /^(127\.0\.0\.1|localhost)$/.test(root.location.hostname);
      if (local && !root.Capacitor) {
        this.desktop = await waitForDesktopApi();
        if (this.desktop) {
          try {
            this.cache = (await this.desktop.load()) || {};
            return;
          } catch (error) {
            this.desktop = null;
          }
        }
      }
      try {
        for (let i = 0; i < root.localStorage.length; i++) {
          const key = root.localStorage.key(i);
          if (key.startsWith("barbu.")) this.cache[key] = root.localStorage.getItem(key);
        }
      } catch (error) {
        // No storage (private browsing…): the game still works, it just forgets
      }
    },

    read(key, fallback) {
      try {
        return key in this.cache ? JSON.parse(this.cache[key]) : fallback;
      } catch (error) {
        return fallback;
      }
    },

    write(key, value) {
      const text = value === null ? null : JSON.stringify(value);
      if (text === null) delete this.cache[key];
      else this.cache[key] = text;
      if (this.desktop) {
        this.desktop.save(key, text).catch(() => {});
        return;
      }
      try {
        if (text === null) root.localStorage.removeItem(key);
        else root.localStorage.setItem(key, text);
      } catch (error) {
        // Storage full or unavailable: keep playing
      }
    },
  };

  /**
   * pywebview announces its API with the "pywebviewready" event. The api object can exist a
   * moment before its functions do, so we wait until load() is really there.
   */
  function waitForDesktopApi() {
    const ready = () => root.pywebview && root.pywebview.api && typeof root.pywebview.api.load === "function";
    if (ready()) return Promise.resolve(root.pywebview.api);
    return new Promise((resolve) => {
      const started = Date.now();
      const finish = () => {
        clearInterval(poll);
        resolve(ready() ? root.pywebview.api : null);
      };
      root.addEventListener("pywebviewready", () => setTimeout(finish, 0), { once: true });
      const poll = setInterval(() => {
        if (ready() || Date.now() - started > 2500) finish();
      }, 100);
    });
  }

  root.BarbuStorage = storage;
})(window);
