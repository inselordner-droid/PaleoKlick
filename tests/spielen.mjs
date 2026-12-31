// Füttern, Antippen, Rufen und AR-Ersatz mit künstlicher Kamera
import { auf, warte } from './hilfe.mjs';
const teil = process.argv[2],
  Z = process.argv[3];
const T = await auf(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']);
const lauf = (p, s) =>
  p.evaluate(s => {
    const w = __pk.welt;
    for (let i = 0; i < s * 30; i++) w.update(1 / 30);
  }, s);
if (teil === 'futter')
  for (const [id, f] of [
    ['tyrannosaurus', 'fleisch'],
    ['triceratops', 'pflanze'],
    ['mamenchisaurus', 'pflanze'],
    ['pteranodon', 'fisch'],
    ['archaeopteryx', 'fleisch'],
    ['megalodon', 'fleisch'],
    ['ammonit', 'fisch'],
    ['tiefseeassel', 'pflanze'],
    ['urmensch', 'fleisch'],
    ['mammut', 'pflanze'],
    ['dodo', 'pflanze'],
    ['dimetrodon', 'fleisch'],
  ]) {
    const p = await T.neu(900, 600, '?dev#welt=' + id);
    await p.waitForFunction('window.__pk?.welt', { timeout: 20000 });
    const r = await p.evaluate(f => {
      const B = __pk,
        w = B.welt,
        L = [];
      const m = w.melde_;
      w.melde_ = t => L.push(w.zeit.toFixed(1) + ' ' + t);
      B.futter = f;
      B.wirfAuf(562, w.raum === 'wasser' ? 270 : 405, f); // hineinziehen; ein Tipp könnte ein Tier treffen
      const n = w.futter.length;
      let t = null;
      for (let i = 0; i < 30 * 40; i++) {
        w.update(1 / 30);
        if (t === null && L.some(x => x.includes('frisst'))) t = w.zeit;
      }
      const x = w.wesen[0];
      const taps = ['kopf', 'schwanz', 'koerper', 'koerper', 'koerper'].map(q => {
        const s = x.antippen(q);
        for (let i = 0; i < 20; i++) w.update(1 / 30);
        return s;
      });
      return { n, t, L, taps };
    }, f);
    console.log(id, r.t ? 'frisst nach ' + r.t.toFixed(1) + ' s' : 'FRISST NICHT ' + JSON.stringify(r.L), '|', r.taps.join(' / '));
    await p.close();
  }
if (teil === 'treffen') {
  const p = await T.neu(900, 600, '?dev#welt=tyrannosaurus');
  await p.waitForFunction('window.__pk?.welt');
  await warte(600);
  const r = await p.evaluate(() => {
    const B = __pk,
      x = B.welt.wesen[0],
      K = B.kamera,
      out = [];
    for (const n of ['kopf', 'b0', 's5']) {
      const j = x.bw.k.find(k => k.n === n);
      if (!j) {
        out.push(n + ' fehlt');
        continue;
      }
      K.updateMatrixWorld();
      const v = j.mp.clone().multiplyScalar(x.s).applyAxisAngle({ x: 0, y: 1, z: 0 }, x.gier).add(x.pos).project(K);
      let t;
      const m = B.hoer.melde;
      B.hoer.melde = q => (t = q);
      B.tippen(v.x, v.y);
      B.hoer.melde = m;
      out.push(n + ': ' + t);
    }
    return out;
  });
  console.log(r.join('\n'));
}
if (teil === 'kamera' || teil === 'slam') {
  const p = await T.neu(820, 1180, `?dev&ar=${teil}#welt=tyrannosaurus,triceratops`, true);
  await p.waitForFunction('window.__pk?.welt', { timeout: 20000 });
  await warte(500);
  await p.evaluate(() => document.querySelector('#b-ar').click());
  await warte(teil === 'slam' ? 14000 : 3500);
  console.log(
    'AR-Art:',
    await p.evaluate(() => __pk.ar?.art + ' ' + document.body.className + ' toast: ' + document.querySelector('#toast').textContent)
  );
  await p.screenshot({ path: `${Z}/ar-${teil}.jpg`, quality: 80 });
  const g = await p.evaluate(async () => {
    const b = await Promise.race([__pk.foto(), new Promise(r => setTimeout(r, 4000))]);
    return b?.size;
  });
  console.log('Foto', g);
  await p.evaluate(() => document.querySelector('#b-zurueck').click());
  await warte(1200);
  await p.screenshot({ path: `${Z}/ar-${teil}-danach.jpg`, quality: 80 });
}
console.log(T.fehler.join('\n') || 'keine Fehler');
await T.zu();
