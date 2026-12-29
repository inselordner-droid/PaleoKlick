// node tests/bogen.mjs <ausgabe.png> <ids,…> <spalten-json> [breite]
import pp from 'puppeteer-core';
import http from 'http';
import fs from 'fs';
import path from 'path';
const [, , out, ids, sp, B = '240'] = process.argv;
const W = path.resolve('.'),
  typ = { js: 'text/javascript', html: 'text/html', glb: 'model/gltf-binary', webp: 'image/webp' };
const s = http
  .createServer((q, a) => {
    const f = path.join(W, decodeURIComponent(q.url.split('?')[0]));
    fs.readFile(f, (e, d) => {
      if (e) {
        a.writeHead(404);
        return a.end();
      }
      a.writeHead(200, { 'content-type': typ[f.split('.').pop()] || 'application/octet-stream' });
      a.end(d);
    });
  })
  .listen(0);
const b = await pp.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const p = await b.newPage();
p.on('pageerror', e => console.log('FEHLER', e.message));
p.on('console', m => m.type() === 'error' && console.log('KONSOLE', m.text()));
await p.goto(`http://localhost:${s.address().port}/tests/posen.html`);
await p.waitForFunction('window.fertig', { timeout: 20000 });
const f = await p.evaluate((i, c, b) => window.bogen(i, c, b), ids.split(','), JSON.parse(sp), +B);
if (f.length) console.log('NaN', f);
const c = await p.$('canvas');
await c.screenshot({ path: out });
await b.close();
s.close();
console.log('ok', out);
