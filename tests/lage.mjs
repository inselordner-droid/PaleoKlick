// Wo sind die Wassertiere? node tests/lage.mjs id… – schreibt nach 20 s Höhe, Abstand zum Boden und Lage in R
import { auf } from './hilfe.mjs';
const T = await auf(),
  ende = setTimeout(() => (T.b.process().kill(), process.exit(1)), 70000);
for (const g of process.argv.slice(2)) {
  const p = await T.neu(500, 320, '?dev#welt=' + g);
  await p.waitForFunction('window.__pk?.welt', { timeout: 30000 });
  console.log(
    g,
    await p.evaluate(() => {
      const w = __pk.welt,
        u = __pk.umgebung;
      let drin = 0,
        n = 0,
        hoch = 0,
        block = 0;
      for (let i = 0; i < 1800; i++) {
        w.update(1 / 30);
        for (const x of w.wesen) {
          n++;
          if (x.pos.y < u.hoehe(x.pos.x, x.pos.z)) drin++;
          if (x.pos.y > u.S) hoch++;
          if (u.hindernisse.some(h => w.koerper.ragt(x, h, { x: x.pos.x, y: x.pos.y, z: x.pos.z, r: 0, art: 1 }, true) > 0)) block++;
        }
      }
      return JSON.stringify({ R: +w.R.toFixed(2), H: +w.H.toFixed(2), S: +u.S.toFixed(2), imBoden: drin / n, ueberWasser: hoch / n, imFels: +(block / n).toFixed(4), lage: w.wesen.map(x => [x.pos.x / w.R, x.pos.y / w.H, x.pos.z / w.R].map(q => +q.toFixed(2)).join(' ')) });
    })
  );
  await p.close();
}
console.log([...new Set(T.fehler)].slice(0, 5).join('\n') || 'keine Fehler');
clearTimeout(ende);
T.zu();
setTimeout(() => (T.b.process()?.kill(), process.exit()), 2500);
