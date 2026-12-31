// Verhalten der Gruppen über 90 Spielsekunden: node tests/herde.mjs id[,id] … – Zusammenhalt, Weg, Rennen, Wasser, Junge
import { auf } from './hilfe.mjs';
const T = await auf();
const ende = setTimeout(() => (console.log('Zeit um'), T.b.process().kill(), process.exit(1)), 85000);
for (const g of process.argv.slice(2)) {
  const p = await T.neu(500, 320, '?dev#welt=' + g);
  await p.waitForFunction('window.__pk?.welt', { timeout: 30000 });
  console.log(
    g,
    JSON.stringify(
      await p.evaluate(() => {
        const w = __pk.welt,
          M = {},
          n = 90 * 30;
        __pk.modus = null;
        const alt = w.wesen.map(x => x.pos.clone());
        for (let i = 0; i < n; i++) {
          w.update(1 / 30);
          w.wesen.forEach((x, j) => {
            const m = (M[x.art.id + (x.jung ? ' jung' : '')] ||= { n: 0, weg: 0, rennt: 0, steht: 0, abstand: 0, nass: 0, tief: 0, sprung: 0, k: 0 }),
              d = x.pos.distanceTo(alt[j]);
            alt[j].copy(x.pos);
            m.k++;
            m.weg += d;
            m.sprung = Math.max(m.sprung, d * 30 / Math.max(x.vl, x.fv || 0));
            if (x.v > x.vl * 0.45) m.rennt++;
            if (x.v < x.vg * 0.1) m.steht++;
            if (x.leit) m.abstand += x.pos.distanceTo((x.mutter || x.leit).pos) / (x.mutter || x.leit).L;
            if (x.tiefe > 0.05) m.nass++;
            if (x.schwimmt) m.tief++;
            if (!Number.isFinite(x.obj.position.y)) m.nan = 1;
          });
        }
        const R = {};
        for (const [k, m] of Object.entries(M)) {
          const z = w.wesen.filter(x => x.art.id + (x.jung ? ' jung' : '') === k).length;
          R[k] = `${z}× weg ${(m.weg / z).toFixed(0)}m rennt ${((100 * m.rennt) / m.k).toFixed(0)}% steht ${((100 * m.steht) / m.k).toFixed(0)}% Abstand ${(m.abstand / m.k).toFixed(1)}L nass ${((100 * m.nass) / m.k).toFixed(0)}% schwimmt ${((100 * m.tief) / m.k).toFixed(0)}% Sprung ${m.sprung.toFixed(1)}${m.nan ? ' NaN!' : ''}`;
        }
        return R;
      }),
      null,
      1
    )
  );
  await p.close();
}
console.log([...new Set(T.fehler)].slice(0, 8).join('\n') || 'keine Fehler');
clearTimeout(ende);
T.zu();
setTimeout(() => (T.b.process()?.kill(), process.exit()), 3000);
