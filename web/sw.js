/*
 * Service worker of the online version: the game keeps working without network once it has
 * been opened, and phones can install it like an app.
 *
 * Strategy "stale while revalidate": a file is served from the cache right away, and fetched
 * again in the background so the next visit gets the new version. The images of card faces and
 * backs are cached the first time they are shown.
 */
const CACHE = "barbu-v1.1.6";

const CORE = [
  "./", "index.html", "manifest.webmanifest", "css/style.css",
  "img/logo.png", "img/logo-large.png", "img/icon-192.png", "img/icon-512.png",
  ...["cards", "rules", "game", "ai", "i18n", "decks", "themes", "tutorial", "names", "sound", "ui", "dialogs", "dealing",
    "hand-input", "photo", "settings", "new-game", "tutorial-screen", "seats", "net", "lobby", "online", "storage", "journal", "app"]
    .map((name) => `js/${name}.js`),
];

self.addEventListener("install", (event) => {
  // A missing file must not block the install: add them one by one
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(CORE.map((url) => cache.add(url).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(CACHE).then(async (cache) => {
    const cached = await cache.match(request);
    const fresh = fetch(request).then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    }).catch(() => cached);
    return cached || fresh;
  }));
});
