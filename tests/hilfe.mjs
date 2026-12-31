import pp from 'puppeteer-core';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const typ = {
  js: 'text/javascript',
  html: 'text/html',
  css: 'text/css',
  svg: 'image/svg+xml',
  webmanifest: 'application/manifest+json',
  mp3: 'audio/mpeg',
  webp: 'image/webp',
  png: 'image/png',
};
export async function auf(args = []) {
  const s = http
    .createServer((q, a) => {
      let f = decodeURIComponent(q.url.split('?')[0]);
      if (f.endsWith('/')) f += 'index.html';
      fs.readFile(path.join('.', f), (e, d) => {
        a.writeHead(e ? 404 : 200, { 'content-type': typ[f.split('.').pop()] || 'application/octet-stream' });
        a.end(d);
      });
    })
    .listen(0);
  const b = await pp.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...args],
  });
  const url = `http://localhost:${s.address().port}/`;
  const fehler = [];
  const neu = async (w, h, q = '?dev', touch = false) => {
    const p = await b.newPage();
    await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    p.on('pageerror', e => fehler.push('Seite: ' + e.message));
    p.on('console', m => ['error', 'warn'].includes(m.type()) && fehler.push(m.type() + ': ' + m.text().slice(0, 300)));
    p.on('response', r => r.status() >= 400 && fehler.push(r.status() + ' ' + r.url()));
    await p.goto(url + q);
    return p;
  };
  return {
    b,
    s,
    url,
    neu,
    fehler,
    async zu() {
      // Chrome beendet sich manchmal nicht von selbst: höchstens vier Sekunden warten
      await Promise.race([b.close(), new Promise(r => setTimeout(r, 4000).unref())]);
      b.process()?.kill('SIGKILL');
      s.closeAllConnections();
      s.close();
      setTimeout(() => process.exit(), 400);
    },
  };
}
export const warte = ms => new Promise(r => setTimeout(r, ms));
