// Bildschirmfotos aller Ansichten: node tests/ansichten.mjs <zielordner> [breit|hoch|handy]
import { auf, warte } from './hilfe.mjs';
import fs from 'fs';
const Z = process.argv[2];
fs.mkdirSync(Z, { recursive: true });
const T = await auf();
const nur = process.argv[3];
const G = { breit: [1366, 900], hoch: [820, 1180], handy: [390, 844] };
for (const [n, [w, h]] of Object.entries(G).filter(g => !nur || g[0] === nur)) {
  const p = await T.neu(w, h, '?dev', n !== 'breit');
  const bild = k => p.screenshot({ path: `${Z}/${n}-${k}.png` });
  await p.waitForSelector('#figur svg');
  await p.evaluate(() => document.querySelector('#figur').click());
  await p.waitForFunction(() => document.querySelector('#start').className === 'fort' && document.querySelector('#marken button'), {
    timeout: 20000,
  });
  await warte(1800);
  await bild('globus');
  const u = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (u > 0) console.log(n, 'Überlauf', u);
  await p.evaluate(() => document.querySelector('[data-tier=tyrannosaurus]').click());
  await p.waitForFunction('window.__pk.holo', { timeout: 20000 });
  await warte(2600);
  await bild('holo');
  await p.evaluate(() => {
    document.querySelector('#h-zurueck').click();
    document.querySelector('#zuwahl').click();
    document.querySelector('.idee').click();
  });
  await warte(700);
  await bild('wahl');
  await p.evaluate(() => document.querySelector('#w-los').click());
  await p.waitForFunction('window.__pk.welt', { timeout: 25000 });
  await warte(4500);
  await bild('welt');
  await p.close();
}
console.log(T.fehler.join('\n') || 'keine Fehler');
await T.zu();
