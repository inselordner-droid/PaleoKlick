// Misst das Zittern in AR bei ruhigem Gerät: node tests/zittern.mjs <tiere> [rauschen in Grad]
// Verfolgt Knochenpunkte in Bildpunkten und zählt nur schnelle Hin-und-her-Bewegung (zweite Differenz)
import { auf, warte } from './hilfe.mjs';
const [, , ids = 'tyrannosaurus', rausch = '0'] = process.argv;
const T = await auf(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']),
  p = await T.neu(1180, 820, `?ar=kamera#welt=${ids}`, true),
  c = await p.createCDPSession();
await p.waitForFunction('window.__pk?.welt', { timeout: 60000 });
await warte(1000);
const lage = (b, a = 0) => p.evaluate((b, a) => dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: a, beta: b, gamma: 0 })), b, a);
await p.click('#b-ar');
await p.waitForFunction(() => document.body.dataset.ar === 'zielen', { timeout: 40000 });
await p.evaluate(r => {
  // Zitternde Hand und Sensorrauschen, 60-mal je Sekunde
  const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * r;
  setInterval(() => dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 20 + g(), beta: 68 + g(), gamma: g() })), 16);
}, +rausch);
await warte(1200);
const miss = n =>
  p.evaluate(async n => {
    const B = __pk,
      V = B.kamera.position.constructor,
      K = [];
    B.wurzel.traverse(o => o.isBone && K.push(o));
    const P = K.map(() => []),
      W = K.map(() => []),
      f0 = B.jedesBild.bind(B);
    let da;
    const fertig = new Promise(r => (da = r));
    const alt = B.nachBild;
    B.nachBild = (...a) => {
      alt?.apply(B, a);
      B.kamera.updateMatrixWorld();
      K.forEach((k, i) => {
        const v = new V().setFromMatrixPosition(k.matrixWorld);
        W[i].push(v.clone());
        v.project(B.kamera);
        P[i].push([v.x * 590, v.y * 410]);
      });
      if (P[0].length >= n) (B.nachBild = alt), da();
    };
    await fertig;
    const z = (l, d) => {
      let s = 0, m = 0;
      for (let i = 2; i < l.length; i++) {
        const q = d(l[i], l[i - 1], l[i - 2]);
        s += q * q; m = Math.max(m, q);
      }
      return [Math.sqrt(s / (l.length - 2)), m];
    };
    const f = B.wurzel.scale.x,
      bild = P.map(l => z(l, (a, b, c) => Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1]))),
      welt = W.map((l, i) => [...z(l, (a, b, c) => a.clone().addScaledVector(b, -2).add(c).length() / f), K[i].name]);
    const mitte = l => l.map(x => x[0]).sort((a, b) => a - b)[l.length >> 1];
    welt.sort((a, b) => b[1] - a[1]);
    return { bildpunkte: +mitte(bild).toFixed(3), knochen_mm: +(mitte(welt) * 1000).toFixed(3), schlimmste: welt.slice(0, 5).map(x => `${x[2]} ${(x[0] * 1000).toFixed(1)}/${(x[1] * 1000).toFixed(1)}mm`), zustand: B.welt.wesen.map(w => w.zustand + ':' + (w.aufgabe?.art || w.akt || '-')) };
  }, n);
console.log(ids, 'zielen', JSON.stringify(await miss(240)));
await p.click('#b-hin');
await warte(4500);
console.log(ids, 'steht ', JSON.stringify(await miss(360)));
if (T.fehler.length) console.log(T.fehler.slice(0, 3));
await T.zu();
