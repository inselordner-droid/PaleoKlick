// Überdeckungen auf allen Seiten und Größen, dazu Welt bearbeiten: node tests/oberflaeche.mjs <ordner> [größe]
import fs from 'fs';
import { auf, warte } from './hilfe.mjs';
const Z = process.argv[2],
  G = { quer: [1180, 820], hoch: [820, 1180], klein: [1024, 768], handy: [390, 844], handyquer: [844, 390], gross: [1366, 1024] },
  sag = (n, ok, m = '') => console.log(ok ? 'ok  ' : 'NEIN', n, m);
fs.mkdirSync(Z, { recursive: true });
const T = await auf();
const pruefe = () => {
  const sicht = [...document.querySelectorAll('.seite:not([hidden]) button, #nav button, .seite:not([hidden]) .hud, #karte, .kreuz, .seite:not([hidden]) :is(h2,.satz)')].filter(e => {
    const r = e.getBoundingClientRect(),
      s = getComputedStyle(e);
    return r.width > 2 && s.visibility !== 'hidden' && !e.closest('.wrolle,.streifen,#marken,.ortwahl') && e.offsetParent;
  });
  const f = [],
    n = e => e.id || e.getAttribute('aria-label') || e.className || e.tagName;
  for (const e of sicht) {
    const r = e.getBoundingClientRect(),
      roll = e.closest('.bestand,.gewaehlt,.gast ul,.arten');
    if (!roll && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) f.push(`raus: ${n(e)}`);
    if (e.tagName === 'BUTTON' && !roll && Math.min(r.width, r.height) < 40 && !e.closest('.kern')) f.push(`klein: ${n(e)} ${r.width | 0}x${r.height | 0}`);
    for (const o of sicht) {
      if (o === e || o.contains(e) || e.contains(o) || roll || o.closest('.bestand,.gewaehlt,.gast ul,.arten')) continue;
      const q = o.getBoundingClientRect(),
        b = Math.min(r.right, q.right) - Math.max(r.left, q.left),
        h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
      if (b > 3 && h > 3 && n(e) < n(o)) f.push(`${n(e)} × ${n(o)}`);
    }
  }
  // Abgeschnittene Beschriftungen
  for (const e of document.querySelectorAll('.seite:not([hidden]) :is(button,h2,h3,b,span), #nav span'))
    if (e.offsetParent && e.childElementCount === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible') f.push('gekürzt: ' + e.textContent.trim().slice(0, 30));
  return [...new Set(f)];
};
for (const [k, [w, h]] of Object.entries(G).filter(g => !process.argv[3] || g[0] === process.argv[3])) {
  const p = await T.neu(w, h, '?dev#erde', w < 1200);
  await p.waitForFunction('window.__pk');
  for (const [s, hash] of [['erde', '#erde'], ['tier', '#tier=tyrannosaurus'], ['wahl', '#wahl'], ['welt', '#welt=triceratops,tyrannosaurus'], ['meer', '#welt=mosasaurus']]) {
    await p.evaluate(x => (location.hash = x), hash);
    if (/tier|welt/.test(hash)) await p.waitForFunction(m => __pk.modus === m, { timeout: 40000, polling: 150 }, /tier/.test(hash) ? 'holo' : 'welt');
    await warte(s === 'erde' ? 2500 : 1800);
    const f = await p.evaluate(pruefe);
    sag(`${k} ${s}`, !f.length, f.join(' · '));
    await p.screenshot({ path: `${Z}/${k}-${s}.jpg`, quality: 80 });
  }
  if (k === 'quer') {
    await p.evaluate(() => (location.hash = '#welt=triceratops,stegosaurus'));
    await p.waitForFunction(() => __pk.modus === 'welt' && __pk.welt?.wesen.some(w => w.art.id === 'stegosaurus'), { timeout: 40000, polling: 150 });
    await warte(1500);
    await p.click('#b-werk');
    const t0 = await p.evaluate(() => __pk.welt.wesen.map(w => w.pos.x)),
      ort = () =>
        p.evaluate(() => {
          const w = __pk.welt.wesen.find(x => !x.jung && x.art.id === 'stegosaurus'),
            v = w.obj.position.clone().setY(w.obj.position.y + w.h * 0.6).project(__pk.kamera);
          return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight, w.pos.x, w.pos.z];
        });
    await warte(900);
    sag('Bearbeiten: Welt steht still', (await p.evaluate(() => __pk.welt.wesen.map(w => w.pos.x))).join() === t0.join());
    const a = await ort(),
      alle = () => p.evaluate(() => __pk.welt.wesen.map(w => [w.pos.x, w.pos.z])),
      vor = await alle();
    await p.mouse.move(a[0], a[1]);
    await p.mouse.down();
    for (let i = 1; i < 9; i++) await p.mouse.move(a[0] - i * 6, a[1] + i * 7);
    await p.mouse.up();
    // Steht ein anderes Tier davor, wird das vordere gegriffen
    const nr = await p.evaluate(() => __pk.welt.wesen.indexOf(__pk.werk.w)),
      nach = await alle(),
      weg = nr < 0 ? 0 : Math.hypot(nach[nr][0] - vor[nr][0], nach[nr][1] - vor[nr][1]);
    sag('Tier versetzt', weg > 0.3, weg.toFixed(1) + ' m, Tier ' + nr);
    const g0 = await p.evaluate(() => __pk.werk.w?.gier);
    await p.click('#k-links');
    sag('Tier gedreht', Math.abs((await p.evaluate(() => __pk.werk.w?.gier)) - g0) > 0.3);
    await p.evaluate(() => __pk.werkWaehle(__pk.welt.wesen.find(w => w.art.id === 'stegosaurus')));
    await p.screenshot({ path: `${Z}/werk.jpg`, quality: 80 });
    await p.click('#k-weg');
    await p.waitForFunction(() => __pk.modus === 'welt' && !__pk.welt.wesen.some(w => w.art.id === 'stegosaurus') && __pk.werk, { timeout: 40000, polling: 150 });
    sag('Tier entfernt', true);
    await p.click('#k-dazu');
    await p.evaluate(() => document.querySelector('[data-t=parasaurolophus]').click());
    await p.waitForFunction(() => __pk.modus === 'welt' && __pk.welt?.wesen.some(w => w.art.id === 'parasaurolophus') && __pk.werk, { timeout: 40000, polling: 150 });
    sag('Tier hinzugefügt', true);
    await p.click('#k-fertig');
    sag('Welt gespeichert', await p.evaluate(() => /parasaurolophus/.test(localStorage.getItem('pk-welten')) && !__pk.werk));
  }
  await p.close();
}
console.log(T.fehler.slice(0, 6));
await T.zu();
