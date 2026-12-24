// Simple service worker: stores the app so it works offline.
const CACHE = 'lqe-v2';
const ASSETS = ['./', 'index.html', 'css/styles.css', 'js/main.js', 'js/game.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/icon-maskable-192.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.ico',
  'i18n/index.json', 'i18n/es.json', 'i18n/en.json', 'i18n/it.json', 'i18n/fr.json', 'i18n/de.json', 'i18n/pt.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)));
});
