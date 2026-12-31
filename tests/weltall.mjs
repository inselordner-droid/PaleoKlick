// Weltall hinter der Weltkugel: Sonne, Planeten, Mondbahn (vor und hinter der Erde), Schattenseite: node tests/weltall.mjs <zielordner> [breite höhe]
import { auf, warte } from './hilfe.mjs';
import fs from 'fs';
const [Z, b = 1180, h = 820] = process.argv.slice(2);
fs.mkdirSync(Z, { recursive: true });
const T = await auf(),
  p = await T.neu(+b, +h, '?dev#erde');
let schlecht = 0;
const pruefe = (gut, ...t) => (gut || schlecht++, console.log(gut ? 'ok    ' : 'FALSCH', ...t));
await p.waitForFunction(() => document.querySelector('#all.da') && [...KontinentGlobus.alle][0]?.wolken && document.querySelector('#mond').width > 20, { timeout: 30000 });
await warte(1500);
const lage = () => p.evaluate(() => { const m = document.querySelector('#mond'), r = m.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, z: m.style.zIndex }; });
await p.screenshot({ path: `${Z}/a.png` });
const a = await lage();
await warte(1500);
const c = await lage();
pruefe(Math.hypot(a.x - c.x, a.y - c.y) > 5, 'der Mond bewegt sich', Math.hypot(a.x - c.x, a.y - c.y).toFixed(1));
// Zeit vorstellen, um die ganze Bahn zu sehen
const seiten = new Set();
for (let i = 0; i < 8; i++) {
  await p.evaluate(s => { const alt = (window.__raf ||= window.requestAnimationFrame.bind(window)); window.requestAnimationFrame = f => alt(t => f(t + s)); }, i * 10000);
  await warte(350);
  seiten.add((await lage()).z);
  if (i % 2) await p.screenshot({ path: `${Z}/b${i}.png` });
}
pruefe(seiten.has('-1') && seiten.has('0'), 'er zieht vor und hinter der Erde vorbei');
const licht = await p.evaluate(() => [...KontinentGlobus.alle][0].sonne);
pruefe(licht[0] < 0 && licht[1] > 0, 'die Sonne steht oben links', licht.map(x => x.toFixed(2)).join(' '));
await p.evaluate(() => document.querySelector('#nav button:nth-child(2)')?.click());
await warte(800);
pruefe((await p.evaluate(() => document.querySelector('#all').width)) === 1, 'gibt den Speicher frei, wenn man die Seite verlässt');
console.log(schlecht ? `${schlecht} Fehler` : 'alles gut', [...new Set(T.fehler)].slice(0, 6).join('\n'));
T.zu();
