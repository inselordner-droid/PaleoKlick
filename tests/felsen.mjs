// Läuft jemand durch Felsen oder Stämme? node tests/felsen.mjs gruppe… (Gruppe: id,id)
import { auf } from './hilfe.mjs';
const T = await auf();
for (const g of process.argv.slice(2)) {
  const p = await T.neu(500, 400, '?dev#welt=' + g);
  await p.waitForFunction('window.__pk?.welt', { timeout: 30000 });
  console.log(
    g,
    JSON.stringify(
      await p.evaluate(() => {
        cancelAnimationFrame(__pk._raf);
        const w = __pk.welt;
        let n = 0,
          drin = 0,
          tief = 0,
          vmax = {},
          akt = {},
          liegt = 0;
        for (let i = 0; i < 30 * 90; i++) {
          w.update(1 / 30);
          for (const x of w.wesen) {
            if (!x.amBoden) continue;
            n++;
            vmax[x.art.id] = Math.max(vmax[x.art.id] || 0, x.v);
            if (x.liegt) liegt++;
            const r = Math.min(x.r * 0.3, x.L * 0.12);
            for (const h of w.hindernisse) {
              const t = h.r + r - Math.hypot(h.x - x.pos.x, h.z - x.pos.z);
              if (t > 0.02 * x.L) {
                drin++;
                tief = Math.max(tief, t / x.L);
              }
            }
          }
        }
        return {
          hindernisse: w.hindernisse.length,
          bilder: n,
          drin,
          tiefste: +tief.toFixed(3),
          vmax: Object.fromEntries(Object.entries(vmax).map(([k, v]) => [k, +v.toFixed(1)])),
          liegtProzent: Math.round((liegt / n) * 100),
        };
      })
    )
  );
  await p.close();
}
console.log([...new Set(T.fehler)].slice(0, 5).join('\n') || 'keine Fehler');
await T.zu();
