// Schauen alle Tiere in Ruhe geradeaus? node tests/koepfe_gerade.mjs – Winkel des Kopfes zur Körperachse in Grad (Ruhehaltung des Modells, Haltung in der App, Neigung zur Seite)
import { auf } from './hilfe.mjs';
import { TIERE } from '../src/daten/tiere.js';
const T = await auf(),
  ids = process.argv.length > 2 ? process.argv.slice(2) : TIERE.filter(t => t.art !== 'assel').map(t => t.id),
  aus = [];
await Promise.all(
  [0, 1, 2, 3].map(async n => {
    const p = await T.neu(300, 200);
    await p.waitForFunction('window.__pk');
    for (const id of ids.filter((_, i) => i % 4 === n))
      aus.push(
        await p.evaluate(async id => {
          const b = window.__pk;
          await b.zeigeHolo(id);
          cancelAnimationFrame(b._raf);
          const h = b.holo,
            w = h.bw,
            K = w.k[w.kopf],
            V = b.kamera.position.constructor,
            Q = b.kamera.quaternion.constructor;
          if (!K) return { id, ohne: 1 };
          h.ruhe = 99;
          const kind = K.kinder ? w.k.find(k => k.n === 'kopf_t') : null,
            g = (x, z) => Math.round((Math.atan2(x, z) * 180) / Math.PI),
            s = [],
            r = [];
          const rest = kind ? g(kind.r.x - K.r.x, kind.r.z - K.r.z) : null;
          const q0 = K.b.getWorldQuaternion(new Q());
          for (let i = 0; i < 400; i++) {
            w.update(0.03, h.z);
            if (i % 10) continue;
            h.obj.updateMatrixWorld(true);
            const e = w.k.find(k => k.n === 'kopf_t');
            if (!e) return { id, ohne: 1 };
            const a = K.b.getWorldPosition(new V()),
              c = e.b.getWorldPosition(new V());
            s.push(g(c.x - a.x, c.z - a.z));
          }
          return { id, rest, von: Math.min(...s), bis: Math.max(...s), mittel: Math.round(s.reduce((x, y) => x + y, 0) / s.length) };
        }, id)
      );
  })
);
// Die Tiere schauen sich zufällig um, darum darf das Mittel aus 12 Sekunden etwas abweichen
aus.sort((a, b) => Math.abs(b.mittel || 0) - Math.abs(a.mittel || 0));
for (const a of aus.filter(a => a.ohne || Math.abs(a.mittel) > 18)) console.log(JSON.stringify(a));
console.log(aus.length, 'Tiere, schief:', aus.filter(a => Math.abs(a.mittel) > 18).length, T.fehler.slice(0, 3));
await T.zu();
