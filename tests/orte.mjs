// Landschaften ansehen: node tests/orte.mjs <ziel> id[,id][@yaw,pitch,fak] … – ein Bild je Gruppe, dazu Dreieckszahl und Bildzeit
import { auf, warte } from './hilfe.mjs';
import fs from 'fs';
const [, , Z, ...G] = process.argv;
fs.mkdirSync(Z, { recursive: true });
const T = await auf();
const ende = setTimeout(() => (console.log('Zeit um', T.fehler.slice(0, 5)), T.b.process().kill(), process.exit(1)), 80000);
for (const x of G) {
  const [g, k] = x.split('@'),
    p = await T.neu(1100, 700, '?dev#welt=' + g),
    t0 = Date.now();
  await p.waitForFunction('window.__pk?.welt', { timeout: 30000 });
  const lade = Date.now() - t0;
  const r = await p.evaluate(async k => {
    const b = __pk,
      w = __pk.welt;
    for (let i = 0; i < 60; i++) w.update(1 / 30);
    b.setzeGuete(0);
    b.pruefeTempo = () => {};
    if (k) {
      const [y, pi, f] = k.split(',').map(Number);
      Object.assign(b.o, { yaw: y, syaw: y, pitch: pi, spitch: pi, fak: f });
    }
    for (let i = 0; i < 80; i++) b.kameraFolge(0.05);
    const t = performance.now();
    let n = 0;
    await new Promise(ok => {
      const f = () => (++n < 25 ? requestAnimationFrame(f) : ok());
      f();
    });
    document.querySelectorAll('body *').forEach(e => e.tagName !== 'CANVAS' && !e.querySelector('canvas') && (e.style.opacity = 0));
    return { bild: ((performance.now() - t) / 25).toFixed(1), dreiecke: b.renderer.info.render.triangles, R: w.R.toFixed(1), n: w.wesen.length, ort: b.umgebung.name };
  }, k);
  await p.screenshot({ path: `${Z}/${x.replace(/[,@]/g, '_').slice(0, 50)}.jpg`, quality: 80 });
  console.log(g, 'laden', lade, JSON.stringify(r));
  await p.close();
}
console.log([...new Set(T.fehler)].slice(0, 8).join('\n') || 'keine Fehler');
clearTimeout(ende);
T.zu();
setTimeout(() => (T.b.process()?.kill(), process.exit()), 3000);
