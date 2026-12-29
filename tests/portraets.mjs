// Erzeugt die Tierbilder für Globus und Auswahl aus den 3D-Modellen: node tests/portraets.mjs [ids…]
import pp from 'puppeteer-core';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { TIERE } from '../src/daten/tiere.js';
const W = path.resolve('.'),
  typ = { js: 'text/javascript', html: 'text/html' },
  s = http
    .createServer((q, a) =>
      fs.readFile(path.join(W, q.url.split('?')[0]), (e, d) => {
        a.writeHead(e ? 404 : 200, { 'content-type': typ[q.url.split('.').pop()] || 'application/octet-stream' });
        a.end(d);
      })
    )
    .listen(0);
const b = await pp.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=metal', '--ignore-gpu-blocklist'],
});
fs.mkdirSync('assets/bilder', { recursive: true });
const ids = process.argv.slice(2).length ? process.argv.slice(2) : TIERE.map(t => t.id);
await Promise.all(
  [0, 1, 2].map(async n => {
    const p = await b.newPage();
    p.on('pageerror', e => console.log(e.message));
    await p.goto(`http://localhost:${s.address().port}/tests/posen.html`);
    await p.waitForFunction('window.fertig');
    for (const id of ids.filter((_, i) => i % 3 === n))
      for (const [k, w, h] of [
        [0, 480, 320],
        [1, 220, 220],
      ]) {
        const u = await p.evaluate((i, k, w, h) => window.portraet(i, k, w, h), id, k, w, h);
        fs.writeFileSync(`assets/bilder/${id}${k ? '_kopf' : ''}.webp`, Buffer.from(u.split(',')[1], 'base64'));
      }
  })
);
await b.close();
s.close();
console.log('fertig', ids.length);
