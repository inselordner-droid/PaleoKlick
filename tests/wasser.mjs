// Schwimmbewegungen messen: node tests/wasser.mjs <ids|alle> [aus.json] [bilder je Sekunde]
import fs from 'fs';
import { buildSync } from 'esbuild';
import { auf } from './hilfe.mjs';
import { TIERE } from '../src/daten/tiere.js';
const [, , ids = 'alle', out, hz = 60] = process.argv;
const T = await auf(),
  p = await T.b.newPage();
p.on('pageerror', e => console.log(e.message));
const js = buildSync({ entryPoints: ['tests/wasser.js'], bundle: true, format: 'esm', write: false }).outputFiles[0].text;
await p.goto(T.url + 'manifest.webmanifest');
await p.setContent('<!doctype html><base href="/">');
await p.addScriptTag({ type: 'module', content: js });
await p.waitForFunction('window.messbereit', { timeout: 10000 });
const o = {};
for (const i of ids === 'alle' ? TIERE.filter(t => t.raum === 'wasser').map(t => t.id) : ids.split(',')) {
  const r = (o[i] = await p.evaluate((i, h) => window.wasser(i, h), i, +hz));
  console.log(`${i} · ${r.knochen} Knochen`);
  for (const [n, a] of Object.entries(r.art))
    console.log(
      `  ${n.padEnd(6)} seit ${a.seit.join(' ')} | hoch ${a.hoch.join(' ')} | Knick ${a.knick}° ${a.wo} | Dehnung ${a.dehn} bei ${a.dehnWo} (99,9 %: ${a.dehn999}, Stauchung ${a.stauch}) | Ruck ${a.ruck} ${a.ruckWo}${a.nan ? ' NaN!' : ''}`
    );
}
if (out) fs.writeFileSync(out, JSON.stringify(o));
await T.zu();
