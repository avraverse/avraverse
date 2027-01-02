const CACHE_NAME = "avraverse-workout-v33";
const PRECACHE = [
  "/",
  "/index.html",
  "/workout-audio.js",
  "/workout-progress.js",
  "/workout-history-repair.js",
  "/workout-voice-clips.js",
  "/pwa-update.js",
  "/avra-i18n.js",
  "/i18n/en-US.js",
  "/i18n/en-GB.js",
  "/i18n/es.js",
  "/i18n/it.js",
  "/i18n/fr.js",
  "/i18n/de.js",
  "/i18n/pt.js",
  "/i18n/ko.js",
  "/i18n/ja.js",
  "/version.js",
  "/manifest.webmanifest",
  "/3d-test/bodies.js",
  "/3d-test/character.glb",
  "/3d-test/look-panel.css",
  "/3d-test/look-panel.js",
  "/3d-test/looks.js",
  "/3d-test/outfit.js",
  "/3d-test/rig.js",
  "/3d-test/workout-figure.js",
  "/3d-test/vendor/loaders/GLTFLoader.js",
  "/3d-test/vendor/three.core.min.js",
  "/3d-test/vendor/three.module.min.js",
  "/3d-test/vendor/utils/BufferGeometryUtils.js",
  "/3d-test/vendor/utils/SkeletonUtils.js",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-192.png",
  "/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).then(() => {
      // First install has no controller yet, so activate immediately. An update
      // waits until the page posts SKIP_WAITING, so a workout is never reloaded
      // out from under the person using it.
      if (!self.registration.active) return self.skipWaiting();
    }),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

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

function isWorkoutShellPath(pathname) {
  return pathname === "/" || pathname === "/index.html";
}

function isSwing3dPath(pathname) {
  return pathname === "/swing-3d-test.html" || pathname.startsWith("/3d-test/");
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const url = new URL(request.url);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone());
      if (request.mode === "navigate" && isWorkoutShellPath(url.pathname)) {
        cache.put("/index.html", response.clone());
        cache.put("/", response.clone());
      }
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === "navigate") {
      if (isSwing3dPath(url.pathname)) {
        const swingPage = await cache.match("/swing-3d-test.html");
        if (swingPage) return swingPage;
      }
      if (isWorkoutShellPath(url.pathname)) {
        const shell = (await cache.match("/index.html")) || (await cache.match("/"));
        if (shell) return shell;
      }
    }
    throw new Error("Offline and no cached response");
  }
}
