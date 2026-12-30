const CACHE_NAME = "avraverse-home-v14";
const PRECACHE = [
  "/",
  "/index.html",
  "/links",
  "/links/",
  "/links/index.html",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-192.png",
  "/icon-maskable-512.png",
  "/apple-touch-icon.png",
  "/favicon.ico",
  "/icon.svg",
  "/app-icons/my-day.svg",
  "/app-icons/escaping-letters.png",
  "/app-icons/exam-practice.png",
  "/app-icons/family-pantry.png",
  "/app-icons/workout.svg",
  "/app-icons/chat-rpg.svg",
  "/app-icons/roadmap.svg",
];

self.addEventListener("install", (event) => {
  // A new version waits for the banner tap; first install activates at once.
  event.waitUntil(precache().then(() => { if (!self.registration.active) return self.skipWaiting(); }));
});
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

/** The install files, plus the script and styles the page names, so it opens offline after one visit. */
async function precache() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(PRECACHE);
  const pages = await Promise.all(
    ["/index.html", "/links/index.html"].map(async (path) => (await cache.match(path))?.text() ?? ""),
  );
  const assets = pages.flatMap((page) => [...page.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]));
  await cache.addAll(assets);
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(networkFirst(request));
});

function isAppShellPath(pathname) {
  return pathname === "/" || pathname === "/index.html";
}

function isLinksPath(pathname) {
  return pathname === "/links" || pathname === "/links/" || pathname === "/links/index.html";
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const url = new URL(request.url);
  try {
    const response = await fetch(request);
    if (response?.ok) {
      cache.put(request, response.clone());
      if (request.mode === "navigate" && isAppShellPath(url.pathname)) {
        cache.put("/index.html", response.clone());
        cache.put("/", response.clone());
      }
      if (request.mode === "navigate" && isLinksPath(url.pathname)) {
        cache.put("/links/index.html", response.clone());
        cache.put("/links/", response.clone());
        cache.put("/links", response.clone());
      }
    }
    return response;
  } catch {
    // The files are the same for every visitor, so a Vary header must not hide a stored copy.
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) return cached;
    if (request.mode === "navigate" && isAppShellPath(url.pathname)) {
      const shell = (await cache.match("/index.html")) || (await cache.match("/"));
      if (shell) return shell;
    }
    if (request.mode === "navigate" && isLinksPath(url.pathname)) {
      const links =
        (await cache.match("/links/index.html")) || (await cache.match("/links/")) || (await cache.match("/links"));
      if (links) return links;
    }
    throw new Error("Offline and no cached response");
  }
}
