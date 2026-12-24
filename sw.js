// Netz zuerst, damit Updates sofort ankommen. Ohne Netz startet die App aus dem Speicher.
const SPEICHER = 'rotstift-v3';
const DATEIEN = [
  './', 'css/app.css', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png',
  'js/app.js', 'js/beispiel.js', 'js/bogen.js', 'js/db.js', 'js/foto.js', 'js/ki.js', 'js/text.js',
  'js/vendor/anthropic.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SPEICHER).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(namen.filter((n) => n.startsWith('rotstift-') && n !== SPEICHER).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((antwort) => {
        if (antwort.ok) {
          const kopie = antwort.clone();
          e.waitUntil(caches.open(SPEICHER).then((c) => c.put(e.request, kopie)));
        }
        return antwort;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((a) => a || Response.error())),
  );
});
