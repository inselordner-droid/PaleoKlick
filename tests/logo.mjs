// Startbild, Verwandlung ins Logo und Wechsel der Tierköpfe: node tests/logo.mjs <ordner>
import fs from 'fs';
import { auf, warte } from './hilfe.mjs';
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const T = await auf(),
  sag = (n, ok, m = '') => console.log(ok ? 'ok  ' : 'NEIN', n, m);
const kopf = p => p.evaluate(() => document.querySelector('.marke .tier:last-of-type').getAttribute('d').slice(0, 24));
await Promise.all(
  [
    [1180, 820],
    [390, 844],
    [844, 390],
  ].map(async ([w, h]) => {
    const p = await T.neu(w, h, ''),
      n = `${out}/${w}`;
    // Alle Seiten gelten als sichtbar, auch wenn drei zugleich offen sind
    await p.evaluate(() => Object.defineProperty(document, 'hidden', { get: () => false }));
    await warte(2500);
    await p.screenshot({ path: n + '_0.png' });
    await p.focus('#figur');
    await p.keyboard.press('Enter');
    const t0 = Date.now();
    for (const [i, t] of [900, 1700, 3400, 4900, 5400, 8500].entries()) {
      await warte(Math.max(0, t - (Date.now() - t0)));
      await p.screenshot({ path: `${n}_${i + 1}.png` });
    }
    sag(w + ' Startbild ist weg', await p.evaluate(() => getComputedStyle(document.querySelector('#start')).visibility === 'hidden'));
    const a = await kopf(p);
    await warte(10500);
    const b = await kopf(p);
    sag(w + ' Kopf wechselt von selbst', a !== b);
    sag(w + ' nur ein Kopf im Ring', (await p.$$eval('.marke .tier', l => l.length)) === 1);
    await p.reload();
    await warte(1500);
    sag(w + ' neuer Kopf nach Neustart', (await kopf(p)) !== b);
    await p.close();
  })
);
console.log(T.fehler.length ? T.fehler : 'keine Fehler');
await T.zu();
