const CACHE = 'escaping-letters-v12';
const FILES = ['.', 'index.html', 'css/styles.css', 'js/main.js', 'js/core.js',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/favicon.ico', 'icons/apple-touch-icon.png',
  'icons/icon-192.png', 'icons/icon-512.png',
  'icons/icon-maskable-192.png', 'icons/icon-maskable-512.png',
  'i18n/index.json', 'i18n/es.json', 'i18n/en.json', 'i18n/it.json',
  'i18n/fr.json', 'i18n/de.json', 'i18n/pt.json'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x))))
    .then(() => self.clients.claim())));
// Network-first (like Workout): Chrome must always see the fresh manifest
// name/short_name and icons when minting/updating the installed WebAPK.
// Cache-first served the old short_name "Letters" at install time, so the
// Android drawer kept that name even after the rename. Cache is only the
// offline fallback.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(networkFirst(e.request));
});
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const shell = (await cache.match('index.html')) || (await cache.match('.'));
      if (shell) return shell;
    }
    throw new Error('Offline and no cached response');
  }
}
