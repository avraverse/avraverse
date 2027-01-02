const CACHE_NAME = "avraverse-budget-v1";
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(["/", "/index.html", "/manifest.webmanifest", "/icon.svg"])).then(() => { if (!self.registration.active) return self.skipWaiting(); })); });
self.addEventListener("message", (e) => { if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => { if (e.request.method !== "GET" || new URL(e.request.url).origin !== self.location.origin) return; e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE_NAME).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreVary: true }))); });
