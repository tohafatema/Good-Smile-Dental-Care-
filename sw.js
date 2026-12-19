const CACHE_NAME = "good-smile-dental-v2";
const APP_FILES = [
  "./",
  "./index.html",
  "./pizza.html",
  "./admin.html",
  "./style.css",
  "./script.js",
  "./admin.js",
  "./site-config.js",
  "./seasonal-banner.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await Promise.allSettled(APP_FILES.map(file => cache.add(file)));
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const r = event.request;
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;

  if (r.mode === "navigate") {
    event.respondWith(
      fetch(r)
        .then(res => {
          if (res.ok) {
            const cp = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(r, cp));
          }
          return res;
        })
        .catch(() => caches.match(r).then(c => c || caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(r).then(c =>
      c ||
      fetch(r).then(res => {
        if (res.ok) {
          const cp = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(r, cp));
        }
        return res;
      })
    )
  );
});
