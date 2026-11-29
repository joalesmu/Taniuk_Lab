const CACHE = 'taniuk-lab-0.3.9';
const CORE = [
  './', './index.html', './manifest.webmanifest',
  './src/styles.css', './src/xlsx-lite.js', './src/storage.js', './src/app.js',
  './vendor/jszip.min.js', './assets/taniuk-lab.svg',
  './assets/icon-192.png', './assets/icon-512.png', './assets/apple-touch-icon.png', './idiomas/lista.json'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then(cached => {
    if (cached) return cached;
    return fetch(event.request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(event.request, copy));
      }
      return response;
    }).catch(() => caches.match('./index.html'));
  }));
});
