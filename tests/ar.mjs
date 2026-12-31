// AR ohne Gerät prüfen: Testbild als Kamera, Lagesensor nachgestellt. node tests/ar.mjs <neuer ordner> [kamera|slam] [tiere]
// Zielen, hinstellen, schieben, drehen, skalieren, füttern, zurück in die 3D-Welt; dazu QR-Karte am Rechner und Futter ziehen
import fs from 'fs';
import { auf, warte } from './hilfe.mjs';
const [, , out, art = 'kamera', ids = 'triceratops'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const T = await auf(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']),
  sag = (n, ok, m = '') => console.log(ok ? 'ok  ' : 'NEIN', n, m);
const p = await T.neu(1180, 820, `?ar=${art}#welt=${ids}`, true),
  c = await p.createCDPSession();
await p.waitForFunction('window.__pk?.welt', { timeout: 60000 });
await warte(1500);
const lage = (beta, alpha = 0) => c.send('DeviceOrientation.setDeviceOrientationOverride', { alpha, beta, gamma: 0 });
await lage(60);
const welt = await p.evaluate(() => __pk.welt.wesen.length);
await p.click('#b-ar');
await p.waitForFunction(() => document.body.dataset.ar === 'zielen', { timeout: 40000 });
await lage(60);
if (art === 'slam')
  await p.evaluate(() => {
    // Ohne echte Sensoren schaut die Kamera der Raumerkennung senkrecht nach unten: für den Test schräg stellen
    const K = __pk.kamera,
      z = __pk.ziele.bind(__pk);
    __pk.ziele = (...a) => {
      K.quaternion.set(-0.26, 0, 0, 0.966);
      K.updateMatrixWorld(true);
      z(...a);
    };
  });
await warte(1500);
const st = () =>
  p.evaluate(() => {
    const b = __pk,
      w = b.wurzel;
    return {
      x: w.position.x,
      y: w.position.y,
      z: w.position.z,
      s: w.scale.x,
      r: w.rotation.y,
      vis: w.visible,
      n: b.welt.wesen.length,
      ph: b.ar?.phase,
      art: b.ar?.art,
      natur: b.umgebung.kulisse.visible || b.umgebung.pflanzen.visible,
    };
  });
let a = await st();
sag('zielt, Tier sichtbar, keine Natur', a.vis && a.ph === 'zielen' && !a.natur, JSON.stringify(a));
await p.screenshot({ path: `${out}/${art}_1zielen.png` });
await p.click('#b-hin');
await warte(1200);
const vor = await st();
sag('hingestellt', vor.ph === 'steht');
const tipp = (type, l) => c.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) });
await tipp('touchStart', [[590, 560]]);
for (let i = 1; i <= 8; i++) await tipp('touchMove', [[590 + i * 25, 560 + i * 4]]);
await tipp('touchEnd', []);
let n = await st();
sag(
  'ein Finger schiebt',
  Math.abs(n.x - vor.x) > 0.1 && Math.abs(n.s - vor.s) < 1e-6 && Math.abs(n.y - vor.y) < 1e-6,
  `${(n.x - vor.x).toFixed(2)} m`
);
await tipp('touchStart', [
  [500, 450],
  [680, 450],
]);
for (let i = 1; i <= 10; i++) {
  const w = i * 0.08,
    d = 90 * (1 + i * 0.06);
  await tipp('touchMove', [
    [590 - Math.cos(w) * d, 450 - Math.sin(w) * d],
    [590 + Math.cos(w) * d, 450 + Math.sin(w) * d],
  ]);
}
await tipp('touchEnd', []);
const g = await st();
sag('zwei Finger machen groß', g.s > n.s * 1.4, (g.s / n.s).toFixed(2) + '-fach');
sag('zwei Finger drehen', Math.abs(g.r - n.r) > 0.5, (((g.r - n.r) * 180) / Math.PI).toFixed(0) + '°');
await p.screenshot({ path: `${out}/${art}_2steht.png` });
// Schieben muss auch gehen, wenn der Finger über dem Horizont liegt
const h0 = await st();
await tipp('touchStart', [[300, 120]]);
for (let i = 1; i <= 8; i++) await tipp('touchMove', [[300 + i * 25, 120]]);
await tipp('touchEnd', []);
const h1 = await st();
sag('schiebt über dem Horizont', Math.hypot(h1.x - h0.x, h1.z - h0.z) > 0.1 && Math.hypot(h1.x, h1.z) < 1e3, Math.hypot(h1.x - h0.x, h1.z - h0.z).toFixed(2) + ' m');
// Regler: von winzig bis riesig
const regler = v => p.$eval('#b-regler', (e, v) => ((e.value = v), e.dispatchEvent(new Event('input'))), v),
  meter = () => p.evaluate(() => [(__pk.arLaenge * __pk.wurzel.scale.x) / __pk.echt, document.querySelector('.groesse output').textContent]);
await regler(0);
const mini = await meter();
await regler(1000);
const maxi = await meter();
sag('Regler von winzig bis riesig', mini[0] < 0.03 && maxi[0] > 300, JSON.stringify([mini, maxi]));
await regler(500);
const eigen = await st();
await p.click('#b-echt');
const e1 = await p.evaluate(() => ({ s: __pk.wurzel.scale.x, echt: __pk.echt, m: __pk.arLaenge, breit: 2 / Math.min(...[0, 5].map(i => __pk.kamera.projectionMatrix.elements[i])), d: __pk.arAbstand() }));
sag('Originalgröße steht nah genug', e1.d < e1.m, e1.d.toFixed(1) + ' m entfernt');
sag('Originalgröße: Kamera zeigt 2 m in 1 m Abstand', Math.abs(e1.s - e1.echt) < 1e-6 && (art !== 'kamera' || Math.abs(e1.breit - 2) < 0.02), JSON.stringify(e1));
await warte(500);
await p.screenshot({ path: `${out}/${art}_3echt.png` });
await p.click('#b-echt');
sag('noch einmal: eigene Größe zurück', Math.abs((await st()).s / eigen.s - 1) < 1e-3);
// Steuerkreuz
const wo = () => p.evaluate(() => [__pk.held.pos.x, __pk.held.pos.z]);
const k = await p.$eval('.kreuz', e => (r => [r.x + r.width / 2, r.y + r.height / 2])(e.getBoundingClientRect())),
  w0 = await wo();
await tipp('touchStart', [k]);
await tipp('touchMove', [[k[0] + 45, k[1]]]);
await warte(2500);
const w1 = await wo();
await tipp('touchEnd', []);
sag('Steuerkreuz lenkt', Math.hypot(w1[0] - w0[0], w1[1] - w0[1]) > 0.15, Math.hypot(w1[0] - w0[0], w1[1] - w0[1]).toFixed(2));
// Video
await p.click('#b-video');
await warte(2500);
await p.click('#b-video');
sag('Video fertig', await p.waitForFunction(() => /Video ist fertig/.test(document.querySelector('#toast').textContent), { timeout: 5000 }).then(() => true, () => false), await p.$eval('#toast', e => e.textContent));
await p.click('#b-hier');
await warte(300);
sag('neu hinstellen', (await st()).ph === 'zielen');
await tipp('touchStart', [[590, 520]]);
for (let i = 1; i <= 6; i++) await tipp('touchMove', [[590 + i * 15, 520]]);
await tipp('touchEnd', []);
sag('Ziehen beim Zielen stellt es hin', (await st()).ph === 'steht');
await p.click('#b-ar');
await warte(1500);
const z = await st();
sag('zurück: Natur und Herde wieder da', z.natur && z.n === welt && z.s === 1 && !z.ph, JSON.stringify(z));
await p.screenshot({ path: `${out}/${art}_4zurueck.png` });
// Futter ziehen
const f = await p.$eval('.futter [data-f=pflanze]', e => {
  const r = e.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2];
});
await tipp('touchStart', [f]);
for (let i = 1; i <= 8; i++) await tipp('touchMove', [[f[0] + (520 - f[0]) * (i / 8), f[1] + (560 - f[1]) * (i / 8)]]);
await p.screenshot({ path: `${out}/${art}_5ziehen.png` });
await tipp('touchEnd', []);
await warte(200);
sag('Futter hineingezogen', (await p.evaluate(() => __pk.welt.futter.length)) === 1 && !(await p.$('.zug')));
if (art === 'kamera') {
  const q = await T.neu(1200, 800, '#welt=triceratops');
  await q.waitForFunction('window.__pk?.welt', { timeout: 60000 });
  await q.evaluate(
    () =>
      (window.fetch = (
        o =>
        (u, ...r) =>
          u === '__adresse' ? Promise.resolve(new Response('https://192.168.0.7:8443')) : o(u, ...r)
      )(window.fetch))
  );
  await warte(800);
  await q.click('#b-ar');
  await q.waitForSelector('#arhilfe[open] .qr');
  await q.screenshot({ path: `${out}/qr.png` });
  const t = await q.evaluate(async () => {
    const s = document.querySelector('.qr').outerHTML.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500"'),
      i = new Image();
    i.src = 'data:image/svg+xml,' + encodeURIComponent(s);
    await i.decode();
    const k = document.createElement('canvas');
    k.width = k.height = 500;
    k.getContext('2d').drawImage(i, 0, 0);
    return window.BarcodeDetector ? (await new BarcodeDetector({ formats: ['qr_code'] }).detect(k))[0]?.rawValue : 'kein Leser';
  });
  sag('Rechner zeigt QR-Code', t === 'https://192.168.0.7:8443/#welt=triceratops', t);
}
const F = T.fehler.filter(f => !/READ-usage|too many errors/.test(f));
console.log(F.slice(0, 6).join('\n') || 'keine Fehler');
await T.zu();
