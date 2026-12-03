// Service worker: guarda la app en el teléfono para usarla sin señal.
const V = 'comisionado-v2';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'js/app.js', 'js/db.js', 'js/pdf.js', 'js/catalog.js', 'js/logo.js',
  'lib/jspdf.umd.min.js', 'lib/qrcode.js', 'img/icon-192.png', 'img/icon-512.png', 'img/logo-tgs.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Primero la copia guardada (rápido y sin señal); en segundo plano se actualiza si hay red.
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => {
    const net = fetch(e.request).then((r) => { if (r.ok && new URL(e.request.url).origin === location.origin) caches.open(V).then((c) => c.put(e.request, r.clone())); return r; }).catch(() => hit);
    return hit || net;
  }));
});
