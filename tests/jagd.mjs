// Bekommt jeder Jäger in seiner Welt passende Beute, und jagt er sie? node tests/jagd.mjs [ids] – 120 Spielsekunden je Jäger, ohne Zeichnen
import { auf } from './hilfe.mjs';
import { TIERE } from '../src/daten/tiere.js';
import { beuteFuer } from '../src/daten/beute.js';
const l = process.argv[2] ? process.argv[2].split(',') : TIERE.filter(a => beuteFuer([a.id]).length).map(a => a.id),
  T = await auf();
let gut = 0;
console.log('ohne eigene Beute:', TIERE.filter(a => a.kost !== 'pflanzen' && !beuteFuer([a.id]).length).map(a => a.id).join(' '));
await Promise.all(
  [0, 1, 2, 3].map(async n => {
    const p = await T.neu(300, 200);
    await p.waitForFunction('window.__pk');
    for (const id of l.filter((_, i) => i % 4 === n)) {
      const dazu = beuteFuer([id]),
        r = await p.evaluate(
          async (id, dazu) => {
            const b = __pk;
            await b.zeigeWelt([id], undefined, { dazu });
            cancelAnimationFrame(b._raf);
            const w = b.welt;
            let jagd = 0,
              erste = null,
              alt = false,
              zeit = 0;
            for (let i = 0; i < 120 * 30; i++) {
              w.update(1 / 30);
              const j = w.wesen.some(x => x.art.id === id && (x.zustand === 'jagen' || x.zustand === 'angriff'));
              if (j) zeit++;
              if (j && !alt) {
                jagd++;
                erste ??= Math.round(i / 30);
              }
              alt = j;
            }
            return { n: w.wesen.length, R: Math.round(w.R), jagd, erste, anteil: Math.round((zeit / 3600) * 100) + ' %' };
          },
          id,
          dazu
        );
      gut += r.jagd > 0;
      console.log(r.jagd ? 'ok  ' : 'NEIN', id, '→', dazu[0], JSON.stringify(r));
    }
  })
);
console.log(gut, 'von', l.length, T.fehler.slice(0, 3));
await T.zu();
