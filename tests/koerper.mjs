// Gehen Tiere durcheinander oder durch Felsen, Bäume und Grund? node tests/koerper.mjs gruppe… – 75 Sekunden je Gruppe, alle Körperteile vom Maul bis zur Schwanzspitze
import { auf } from './hilfe.mjs';
const T = await auf();
await Promise.all(
  process.argv.slice(2).map(async g => {
    const p = await T.neu(500, 400, '?dev#welt=' + g);
    await p.waitForFunction('window.__pk?.welt', { timeout: 60000 });
    const r = await p.evaluate(async () => {
      cancelAnimationFrame(__pk._raf);
      const w = __pk.welt,
        K = w.koerper;
      let n = 0,
        paare = 0,
        leicht = 0,
        tief = 0,
        max = 0,
        fels = 0,
        felsMax = 0,
        rutsch = 0,
        m = 0,
        sturz = {};
      const alt = new Map();
      for (let i = 0; i < 30 * 75; i++) {
        w.update(1 / 30);
        if (i % 200 === 0) await new Promise(r => setTimeout(r));
        for (const x of w.wesen) {
          K.lies(x);
          const a = alt.get(x);
          if (a && x.amBoden) {
            m++;
            if (Math.hypot(x.pos.x - a[0], x.pos.z - a[1]) * 30 > Math.max(x.vl, x.vg) * 1.35 && !x.sprung) rutsch++;
          }
          alt.set(x, [x.pos.x, x.pos.z]);
          if (x.luft > 0.5) continue;
          for (const h of w.hindernisse) {
            if (h.h < x.h * 0.12 || x.sprung) continue;
            for (const q of x.kp) {
              const t = K.ragt(x, h, q, w.raum === 'wasser') / q.r;
              if (t > 0.35) {
                fels++;
                felsMax = Math.max(felsMax, t);
                break;
              }
            }
          }
        }
        n++;
        for (let a = 0; a < w.wesen.length; a++)
          for (let b = a + 1; b < w.wesen.length; b++) {
            paare++;
            const t = K.paar(w.wesen[a], w.wesen[b], w.raum === 'wasser');
            if (t > 0.35) leicht++;
            if (t > 0.8) {
              tief++;
              const k = w.wesen[a].zustand + '-' + w.wesen[b].zustand;
              sturz[k] = (sturz[k] || 0) + 1;
            }
            max = Math.max(max, t);
          }
      }
      const pr = (a, b) => +((a / Math.max(b, 1)) * 100).toFixed(2);
      return { tiere: w.wesen.length, 'berührt %': pr(leicht, paare), 'steckt %': pr(tief, paare), tiefste: +max.toFixed(2), 'fels %': pr(fels, m || n), felsTiefste: +felsMax.toFixed(2), 'rutscht %': pr(rutsch, m), sturz };
    });
    console.log(g, JSON.stringify(r));
    await p.close();
  })
);
console.log([...new Set(T.fehler)].slice(0, 5).join('\n') || 'keine Fehler');
await T.zu();
