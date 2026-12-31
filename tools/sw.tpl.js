/* PALEOKLICK · klickwinkel apps – Offline-Speicher. Wird von tools/build.mjs erzeugt, Version __V__.
   Sofort gespeichert wird nur der Kern (Start, Weltkugel, kleine Bilder). Alles andere kommt dazu, sobald es gebraucht wird,
   oder auf einmal über den Knopf „Offline speichern“. Unveränderte Dateien bleiben bei einer neuen Version erhalten. */
const LAGER = 'paleoklick-lager';
const DATEIEN = __DATEIEN__; // Pfad → Prüfsumme
const KERN = __KERN__;
const wurzel = new URL('./', location.href),
  MERKER = new URL('__alles__', wurzel).href;
const schluessel = pfad => new URL(`${pfad}?v=${DATEIEN[pfad]}`, wurzel).href;
const pfadVon = url => decodeURIComponent(url.pathname.slice(wurzel.pathname.length)) || 'index.html';

// Wackelt das Netz, versucht es die Datei bis zu dreimal
async function netz(adresse) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(new Request(adresse, { cache: 'no-cache' }));
      if (res.status === 200) return res;
      throw Error(`${res.status} ${adresse}`);
    } catch (e) {
      if (i >= 2) throw e;
      await new Promise(ok => setTimeout(ok, 400 * 2 ** i));
    }
  }
}
// streng: Beim Speichern für offline muss jede Datei wirklich liegen. Sonst zählt nur, dass die App sie bekommt, auch bei vollem Speicher
async function hole(c, pfad, streng) {
  const res = await netz(new URL(pfad, wurzel)),
    legt = c.put(schluessel(pfad), res.clone());
  streng ? await legt : legt.catch(() => {});
  return res;
}
async function fehlende(c, pfade) {
  const da = new Set((await c.keys()).map(r => r.url));
  return pfade.filter(p => !da.has(schluessel(p)));
}
async function speichere(c, pfade, melde) {
  const offen = await fehlende(c, pfade),
    gesamt = pfade.length;
  let fertig = gesamt - offen.length;
  melde?.(fertig, gesamt);
  const arbeiter = async () => {
    while (offen.length) {
      await hole(c, offen.shift(), true);
      melde?.(++fertig, gesamt);
    }
  };
  await Promise.all(Array.from({ length: 6 }, arbeiter));
}

self.addEventListener('install', e =>
  e.waitUntil(
    (async () => {
      const c = await caches.open(LAGER);
      await speichere(c, (await c.match(MERKER)) ? Object.keys(DATEIEN) : KERN);
      await self.skipWaiting();
    })()
  )
);

self.addEventListener('activate', e =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('paleoklick-') && k !== LAGER) await caches.delete(k);
      const c = await caches.open(LAGER),
        gueltig = new Set([MERKER, ...Object.keys(DATEIEN).map(schluessel)]);
      for (const r of await c.keys()) if (!gueltig.has(r.url)) await c.delete(r);
      await self.clients.claim();
    })()
  )
);

// Safari spielt Ton nur ab, wenn Teilstücke beantwortet werden
async function teilstueck(res, range) {
  const b = await res.arrayBuffer(),
    m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const von = m[1] ? +m[1] : Math.max(0, b.byteLength - +(m[2] || 0)),
    bis = m[1] && m[2] ? Math.min(+m[2], b.byteLength - 1) : b.byteLength - 1;
  return new Response(b.slice(von, bis + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${von}-${bis}/${b.byteLength}`,
      'Accept-Ranges': 'bytes',
    },
  });
}
self.addEventListener('fetch', e => {
  const req = e.request,
    url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(wurzel.pathname)) return;
  const pfad = req.mode === 'navigate' ? 'index.html' : pfadVon(url);
  if (!DATEIEN[pfad]) return;
  e.respondWith(
    (async () => {
      const c = await caches.open(LAGER),
        res = (await c.match(schluessel(pfad))) || (await hole(c, pfad)),
        range = req.headers.get('range');
      return range ? teilstueck(res, range) : res;
    })()
  );
});

self.addEventListener('message', e => {
  const antwort = d => e.source?.postMessage({ pk: 1, ...d });
  if (e.data === 'stand')
    e.waitUntil(
      (async () => {
        const c = await caches.open(LAGER),
          alle = Object.keys(DATEIEN);
        antwort({ fertig: alle.length - (await fehlende(c, alle)).length, gesamt: alle.length });
      })()
    );
  if (e.data === 'alles')
    e.waitUntil(
      (async () => {
        const c = await caches.open(LAGER);
        try {
          await speichere(c, Object.keys(DATEIEN), (fertig, gesamt) => antwort({ fertig, gesamt, laeuft: 1 }));
          await c.put(MERKER, new Response('1'));
          antwort({ alles: 1 });
        } catch (x) {
          antwort({ fehler: String(x.message || x) });
        }
      })()
    );
});
