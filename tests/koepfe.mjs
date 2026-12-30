// Köpfe groß, Maul zu / offen: node kopf.mjs <aus.png> <ids> <spalten-json>
import pp from 'puppeteer-core';
import http from 'http';
import fs from 'fs';
import path from 'path';
const [, , out, ids, sp, B = '230'] = process.argv,
  W = process.cwd();
const s = http
  .createServer((q, a) =>
    fs.readFile(path.join(W, decodeURIComponent(q.url.split('?')[0])), (e, d) => {
      a.writeHead(e ? 404 : 200, {
        'content-type': { js: 'text/javascript', html: 'text/html' }[q.url.split('.').pop()] || 'application/octet-stream',
      });
      a.end(d);
    })
  )
  .listen(0);
const b = await pp.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=metal', '--ignore-gpu-blocklist'],
});
const p = await b.newPage();
p.on('pageerror', e => console.log(e.message));
await p.goto(`http://localhost:${s.address().port}/tests/posen.html`);
await p.waitForFunction('window.fertig');
const u = await p.evaluate((i, c, b) => window.nah(i, c, b), ids.split(','), JSON.parse(sp), +B);
fs.writeFileSync(out, Buffer.from(u.split(',')[1], 'base64'));
await b.close();
s.close();
