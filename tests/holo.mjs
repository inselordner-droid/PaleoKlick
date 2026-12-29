// Hologramme: node tests/holo.mjs <ziel> id…
import { auf, warte } from './hilfe.mjs';
import fs from 'fs';
const [, , Z, ...ids] = process.argv;
fs.mkdirSync(Z, { recursive: true });
const T = await auf();
const p = await T.neu(1180, 820);
for (const id of ids) {
  await p.evaluate(i => {
    location.hash = 'tier=' + i;
  }, id);
  await p.reload();
  await p.waitForFunction('window.__pk?.holo', { timeout: 20000 });
  await p.evaluate(() => document.querySelector('#h-kind').click());
  await warte(2300);
  await p.screenshot({ path: `${Z}/${id}.jpg`, quality: 80 });
}
console.log([...new Set(T.fehler)].slice(0, 8).join('\n') || 'keine Fehler');
await T.zu();
