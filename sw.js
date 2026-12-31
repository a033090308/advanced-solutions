/* YMG פתרונות מתקדמים — service worker (v57) */
const CACHE = "advanced-solutions-v57";
// Precache only what the first paint needs. Icons / light logo are
// cached on demand instead of downloading ~400KB up front.
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=57",
  "./app.js?v=57",
  "./manifest.webmanifest",
  "./logo-dark.jpg?v=57",
  "./favicon.ico?v=57"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Only handle same-origin; form endpoint etc. go straight to network.
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    // Network first for pages, fall back to cached index offline.
    event.respondWith(
      fetch(request).catch(() => caches.match("./index.html", { ignoreSearch: true }))
    );
    return;
  }

  // Cache first for static assets. Versioned CSS/JS and images are
  // immutable per release, so no background revalidation download.
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
