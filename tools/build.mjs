/* Baut die App: node tools/build.mjs [--dev]. Erzeugt app/ und sw.js */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const dev = process.argv.includes('--dev');
const ein = ['src/main.js', ...(dev ? ['src/posen.js', 'src/schau.js', 'src/usdz.js'] : [])];
if (!dev) for (const f of ['posen', 'schau', 'usdz']) for (const e of ['.js', '.js.LEGAL.txt']) fs.rmSync('app/' + f + e, { force: true });
await build({
  entryPoints: ein,
  outdir: 'app',
  bundle: true,
  format: 'esm',
  minify: !dev,
  target: 'es2021',
  legalComments: 'linked',
  logLevel: 'warning',
});
fs.copyFileSync('src/app.css', 'app/app.css');
const alle = d =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? alle(path.join(d, e.name)) : [path.join(d, e.name)]));
const F = ['index.html', 'manifest.webmanifest', 'app/app.css', 'app/main.js', ...alle('assets'), ...alle('icons')]
  .filter(f => !/\.DS_Store|face-|semantics|dom-tablet|xr-face/.test(f))
  .map(f => f.split(path.sep).join('/'))
  .sort();
// Prüfsumme je Datei: So lädt eine neue Version nur, was sich wirklich geändert hat
const summe = d => createHash('sha1').update(d).digest('hex').slice(0, 10),
  D = Object.fromEntries(F.map(f => [f, summe(fs.readFileSync(f))])),
  v = summe(JSON.stringify(D));
const kern = F.filter(f => /^(index\.html|manifest|app\/|assets\/fonts\/|assets\/bilder\/|assets\/weltall\/|icons\/icon-(32|180|192))/.test(f));
fs.writeFileSync(
  'sw.js',
  fs
    .readFileSync('tools/sw.tpl.js', 'utf8')
    .replaceAll('__V__', v)
    .replace('__DATEIEN__', JSON.stringify(D))
    .replace('__KERN__', JSON.stringify(kern))
);
const mb = l => (l.reduce((s, f) => s + fs.statSync(f).size, 0) / 1e6).toFixed(1);
console.log('gebaut', v, F.length, 'Dateien', mb(F), 'MB, davon sofort', kern.length, 'Dateien', mb(kern), 'MB');
