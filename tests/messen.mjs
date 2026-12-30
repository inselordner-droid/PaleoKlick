// Bewegungen messen: node tests/messen.mjs <ids|alle> <aus.json> [teil/teile] [bewegungen]
import fs from 'fs';
import { buildSync } from 'esbuild';
import { auf } from './hilfe.mjs';
import { TIERE } from '../src/daten/tiere.js';
const [, , ids, out, teil = '0/1', bew] = process.argv,
  [n, m] = (out === 'verlauf' ? '0/1' : teil).split('/').map(Number);
const T = await auf(),
  p = await T.b.newPage();
p.on('pageerror', e => console.log(e.message));
const js = buildSync({ entryPoints: ['tests/messen.js'], bundle: true, format: 'esm', write: false }).outputFiles[0].text;
await p.goto(T.url + 'manifest.webmanifest');
await p.setContent('<!doctype html><base href="/">');
await p.addScriptTag({ type: 'module', content: js });
await p.waitForFunction('window.messbereit', { timeout: 10000 });
if (out === 'verlauf') {
  // node tests/messen.mjs <tier> verlauf <geh|lauf> <bein>
  console.log('luft q kippG kipp zehe tief rest streck fussY fussZ x0 x1 x2 x3');
  console.log(await p.evaluate((i, v, b) => window.verlauf(i, v, 0, b), ids, teil, +bew || 0));
  await T.zu();
  process.exit();
}
const l = (ids === 'alle' ? TIERE.map(t => t.id) : ids.split(',')).filter((_, i) => i % m === n),
  o = {};
for (const i of l)
  try {
    o[i] = await p.evaluate((i, b) => window.messen(i, b), i, bew ? bew.split(',') : undefined);
  } catch (e) {
    console.log(i, e.message.slice(0, 200));
  }
fs.writeFileSync(out, JSON.stringify(o));
await T.zu();
