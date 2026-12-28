const CACHE = 'escaping-letters-v8';
const FILES = ['.', 'index.html', 'css/styles.css', 'js/main.js', 'js/core.js',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/favicon.ico', 'icons/apple-touch-icon.png',
  'icons/icon-192.png', 'icons/icon-512.png',
  'icons/icon-maskable-192.png', 'icons/icon-maskable-512.png',
  'i18n/index.json', 'i18n/es.json', 'i18n/en.json', 'i18n/it.json',
  'i18n/fr.json', 'i18n/de.json', 'i18n/pt.json'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x))))));
self.addEventListener('fetch', e => e.respondWith(
  caches.match(e.request).then(r => r || fetch(e.request))));
