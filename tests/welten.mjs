// Bilder von Gruppen: node tests/welten.mjs <ziel> <sekunden> id,id [id,id …] – schreibt auch die Meldungen mit
import { auf, warte } from './hilfe.mjs';
import fs from 'fs';
const [, , Z, sek, ...G] = process.argv;
fs.mkdirSync(Z, { recursive: true });
const T = await auf();
for (const g of G) {
  const p = await T.neu(1100, 700, '?dev#welt=' + g);
  await p.waitForFunction('window.__pk?.welt', { timeout: 25000 });
  await p.evaluate(() => {
    const w = __pk.welt;
    window.L = [];
    const m = w.melde_;
    w.melde_ = t => {
      L.push(w.zeit.toFixed(1) + ' ' + t);
      m(t);
    };
  });
  await warte(700);
  for (const k of [1, 2]) {
    await p.evaluate(s => {
      const w = __pk.welt,
        ec = [];
      for (let i = 0; i < s * 30; i++) {
        w.update(1 / 30);
        for (const x of w.wesen)
          if (![x.pos.x, x.pos.y, x.pos.z, x.gier, x.v].every(Number.isFinite) || Math.hypot(x.pos.x, x.pos.z) > w.R * 1.35) {
            ec.push(x.art.id + ' ' + [x.pos.x, x.pos.y, x.pos.z, x.v].map(v => v.toFixed(2)) + ' R' + w.R.toFixed(1));
          }
      }
      if (ec.length) L.push('AUSSEN/NaN ' + ec.length + '× ' + ec[0]);
    }, +sek / 2);
    await warte(250);
    await p.screenshot({ path: `${Z}/${g.replace(/,/g, '_').slice(0, 40)}-${k}.jpg`, quality: 80 });
  }
  console.log(
    '##',
    g,
    '\n' + (await p.evaluate(() => L.concat(__pk.welt.wesen.map(x => `   ${x.art.id}: ${x.zustand} v${x.v.toFixed(1)}`)))).join('\n')
  );
  await p.close();
}
console.log([...new Set(T.fehler)].slice(0, 8).join('\n') || 'keine Fehler');
await T.zu();
