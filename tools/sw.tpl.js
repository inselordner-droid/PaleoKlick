/* PALEOKLICK · klickwinkel apps – Offline-Speicher. Wird von tools/build.mjs erzeugt, Version __V__. */
const CACHE = 'paleoklick-__V__';
const FILES = __FILES__;
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(async c => { for (let i = 0; i < FILES.length; i += 8) await c.addAll(FILES.slice(i, i + 8).map(f => new Request(f, { cache: 'reload' }))); }).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('paleoklick-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET' || req.headers.has('range')) return; const url = new URL(req.url); if (url.origin !== location.origin || !url.pathname.startsWith(new URL('./', location.href).pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true }); if (hit) return hit;
    const res = await fetch(req); if (res.status === 200) c.put(req, res.clone()); return res;
  })());
});
