// Bildfolge eines Sprungs: node tests/sprung.mjs <ordner> id
import { auf } from './hilfe.mjs';
import fs from 'fs';
const [Z, id] = process.argv.slice(2),
  T = await auf(),
  ende = setTimeout(() => (T.b.process().kill(), process.exit(1)), 60000),
  p = await T.neu(700, 420, '?dev#welt=' + id);
await p.waitForFunction('window.__pk?.welt', { timeout: 30000 });
await p.evaluate(() => {
  const w = (window.W = __pk.welt),
    x = (window.X = w.wesen[0]);
  w.hindernisse = [];

  document.querySelectorAll('body *').forEach(e => e.tagName !== 'CANVAS' && !e.querySelector('canvas') && (e.style.opacity = 0));
  w.wesen.slice(1).forEach(o => (o.obj.visible = false));
  window.geh = (n, start) => {
    for (let i = 0; i < n; i++) {
      x.denke = () => {
        x.v = x.vl * 0.7;
        x.pos.x += Math.sin(x.gier) * x.v * (1 / 60);
        x.pos.z += Math.cos(x.gier) * x.v * (1 / 60);
        x.w = 0;
      };
      if (!start) x.gier = Math.PI / 2;
      if (start === 2 && !i) x.pos.set(-x.v * 0.3, 0, 0);
      if (start === 2 && !i) x.springe(0.5, x.h * 0.7);
      w.update(1 / 60);
    }
    const c = __pk.kamera.clone();
    c.fov = 40;
    c.updateProjectionMatrix();
    c.position.set(x.pos.x, x.h * 0.8, x.pos.z + Math.max(x.L, x.h * 1.6) * 1.15);
    c.lookAt(x.pos.x, x.h * 0.6, x.pos.z);
    __pk.renderer.render(__pk.szene, c);
    return __pk.renderer.domElement.toDataURL('image/jpeg', 0.85);
  };
  geh(60);
  geh(1, 2);
});
for (let i = 0; i < 9; i++) {
  fs.writeFileSync(`${Z}/${id}_${i}.jpg`, Buffer.from((await p.evaluate(() => geh(4, 3))).split(',')[1], 'base64'));
}
console.log(await p.evaluate(() => [X.v, X.sprungH, X.h].join(' ')), [...new Set(T.fehler)].slice(0, 5).join('\n') || 'keine Fehler');
clearTimeout(ende);
T.zu();
setTimeout(() => (T.b.process()?.kill(), process.exit()), 2000);
