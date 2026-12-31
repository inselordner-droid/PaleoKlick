// Fotografiert ein Tier bei einer Aufgabe: node tests/szene.mjs <ordner> id:aufgabe … (trinken, grast, schwarm, versteckt, pirscht …) · „flach“ prüft den Betrieb ohne Landschaft wie in AR
import { auf } from './hilfe.mjs';
import fs from 'fs';
const [Z, ...G] = process.argv.slice(2),
  T = await auf(),
  ende = setTimeout(() => (console.log('Zeit um'), T.b.process().kill(), process.exit(1)), 90000);
for (const g of G) {
  const [ids, was] = g.split(':'),
    p = await T.neu(900, 560, '?dev#welt=' + ids);
  await p.waitForFunction('window.__pk?.welt', { timeout: 30000 });
  const r = await p.evaluate(was => {
    const w = __pk.welt;
    if (was === 'flach') {
      __pk.pflanzenAn(false);
      for (let i = 0; i < 1800; i++) w.update(1 / 30);
      return 'ohne Landschaft: ' + w.wesen.map(x => [x.pos.x, x.pos.y, x.pos.z].map(q => (q / w.R).toFixed(2)).join(' ')).join(' | ');
    }
    let x,
      zeit = 0;
    const da = x =>
      was === 'krone' ? x.grast?.y > x.h * 1.8 && x.bw.w.reich > 0.9 : was === 'grast' ? x.grast && x.bw.w.reich > 0.8 : was === 'versteckt' ? x.imVersteck > 0.8 : was === 'pirscht' ? x.pirsch && x.zustand === 'jagen' && x.t > 1.2 : was === 'springt' ? x.sprung?.t > x.sprung?.dauer * 0.45 : x.aufgabe?.art === was && (x.aufgabe.s > 0.9 || x.aufgabe.los || x.aufgabe.halt > 0 || (was === 'kleinjagd' && x.aufgabe.t0 > 1.5) || x.aufgabe.da);
    for (let i = 0; i < 9000 && !x; i++) {
      w.update(1 / 30);
      zeit += 1 / 30;
      x = w.wesen.find(da);
    }
    if (!x) return null;
    const c = __pk.kamera.clone(),
      m = x.obj.position,
      a = x.gier + 1.25,
      d = Math.max(x.L, x.h * 1.3) * 1.35;
    c.fov = 42;
    c.updateProjectionMatrix();
    c.position.set(m.x + Math.sin(a) * d, m.y + x.h * 0.75, m.z + Math.cos(a) * d);
    c.lookAt(m.x, m.y + x.h * 0.45, m.z);
    __pk.umgebung.update(__pk.t, c, w.wesen);
    __pk.umgebung.spiegle?.(__pk.renderer, __pk.szene, c);
    __pk.renderer.render(__pk.szene, c);
    return zeit.toFixed(0) + 's,' + __pk.renderer.domElement.toDataURL('image/jpeg', 0.85).split(',')[1];
  }, was);
  if (r?.includes('s,')) fs.writeFileSync(`${Z}/${ids.slice(0, 20)}_${was}.jpg`, Buffer.from(r.split(',')[1], 'base64'));
  console.log(g, r ? r.slice(0, r.includes('s,') ? r.indexOf(',') : 300) : 'nicht gesehen');
  await p.close();
}
console.log([...new Set(T.fehler)].slice(0, 5).join('\n') || 'keine Fehler');
clearTimeout(ende);
T.zu();
setTimeout(() => (T.b.process()?.kill(), process.exit()), 2000);
