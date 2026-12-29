// Start und Landung als Bildreihe und Messung: node tests/flug.mjs <ziel.jpg> <id> [era]
import { auf, warte } from './hilfe.mjs';
const [, , Z, id, era = 'kreide'] = process.argv;
const T = await auf();
const p = await T.neu(1500, 900, `?dev#welt=${id}`);
await p.waitForFunction('window.__pk?.welt', { timeout: 25000 });
await p.evaluate(() => cancelAnimationFrame(__pk._raf));
const r = await p.evaluate(async () => {
  const B = __pk,
    w = B.welt,
    x = w.wesen[0],
    log = [],
    bilder = [];
  let ph = '';
  x.flugT = 0.5;
  const c = document.createElement('canvas'),
    W = 500,
    H = 300;
  c.width = W * 3;
  c.height = H * 4;
  const g = c.getContext('2d');
  let n = 0,
    seit = 0;
  B.renderer.setPixelRatio(1);
  B.renderer.setSize(W, H, false);
  B.kamera.clearViewOffset();
  B.kamera.aspect = W / H;
  B.kamera.updateProjectionMatrix();
  const zeit = {};
  for (let i = 0; i < 60 * 45; i++) {
    if (x.phase === 'boden' && x.flugT > 5) x.flugT = 5;
    w.update(1 / 60);
    if (x.phase !== ph) {
      ph = x.phase;
      log.push(w.zeit.toFixed(1) + ' ' + ph);
      seit = 0;
    }
    seit += 1 / 60;
    const foto =
      (ph === 'anflug' && x.pos.y < x.L * 1.1) ||
      ph === 'start' ||
      (ph === 'boden' && seit < 1.4) ||
      (ph === 'flug' && log.length > 3 && seit < 0.8);
    if (foto && n < 12) {
      zeit[ph] = (zeit[ph] ?? 0) - 1 / 60;
      if (zeit[ph] <= 0) {
        zeit[ph] = ph === 'anflug' ? 0.28 : 0.3;
        const d = x.L * 1.5;
        B.kamera.position.set(
          x.pos.x + Math.cos(x.gier) * d + Math.sin(x.gier) * d * 0.5,
          x.pos.y + x.L * 0.35,
          x.pos.z - Math.sin(x.gier) * d + Math.cos(x.gier) * d * 0.5
        );
        B.kamera.lookAt(x.pos.x, x.pos.y + x.L * 0.12, x.pos.z);
        B.umgebung.pflanzen.visible = false;
        B.renderer.render(B.szene, B.kamera);
        g.drawImage(B.cv, (n % 3) * W, Math.floor(n / 3) * H, W, H);
        g.fillStyle = '#000';
        g.font = '16px sans-serif';
        g.fillText(ph + ' y ' + x.pos.y.toFixed(2) + ' v ' + x.v.toFixed(1), (n % 3) * W + 8, Math.floor(n / 3) * H + 20);
        n++;
      }
    }
  }
  return [log, c.toDataURL('image/jpeg', 0.85)];
});
(await import('fs')).writeFileSync(Z, Buffer.from(r[1].split(',')[1], 'base64'));
console.log(id, r[0].join(' | '));
console.log(T.fehler.slice(0, 4).join('\n') || 'keine Fehler');
await T.zu();
