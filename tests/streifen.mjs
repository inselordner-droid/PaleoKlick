// Weiche Schatten auf leerem Boden dürfen keine waagerechten Streifen bilden, egal wie viele Bildpunkte das Fenster hat:
// node tests/streifen.mjs <zielordner>
import { auf } from './hilfe.mjs';
import fs from 'fs';
const Z = process.argv[2];
fs.mkdirSync(Z, { recursive: true });
const T = await auf();
let schlecht = 0;
const p = await T.neu(1180, 820, '?dev#welt=' + (process.argv[3] || 'velociraptor'));
await p.waitForFunction('window.__pk?.welt', { timeout: 40000 });
await p.addStyleTag({ content: '#app>*:not(canvas),.hud{opacity:.999}' });
for (const [b, h, d] of [[1180, 820, 2], [1721, 937, 2], [1366, 1023, 2], [1023, 767, 1], [820, 1181, 2]]) {
  await p.setViewport({ width: b, height: h, deviceScaleFactor: d });
  await new Promise(r => setTimeout(r, 900));
  const r = await p.evaluate(() => {
    const B = __pk,
      r = B.renderer,
      w = B.welt,
      R = w.R,
      c = B.kamera,
      gemerkt = [c.position.clone(), c.quaternion.clone()];
    B.guete = 0;
    c.position.set(R * 0.9, R * 1.1, R * 1.2);
    c.lookAt(R * 0.6, 0, -R * 0.1);
    c.updateMatrixWorld();
    // Nur der Boden bleibt stehen: Darauf darf gar kein weicher Schatten liegen
    const boden = B.umgebung.boden;
    const weg = [];
    B.szene.traverse(o => (o.isMesh || o.isPoints || o.isSprite) && o !== boden && o.visible && !o.getObjectById(boden.id) && (weg.push(o), (o.visible = false)));
    B.male();
    const z = B.bild.halb2,
      n = z.width,
      m = z.height,
      a = new Uint16Array(n * m * 4);
    r.readRenderTargetPixels(z, 0, 0, n, m, a);
    const url = B.cv.toDataURL('image/jpeg', 0.85);
    weg.forEach(o => (o.visible = true));
    c.position.copy(gemerkt[0]);
    c.quaternion.copy(gemerkt[1]);
    const halb = q => { const e = (q >> 10) & 31, f = q & 1023; return e ? 2 ** (e - 15) * (1 + f / 1024) : f * 2 ** -24; };
    // Median je Zeile: Streifen sind Sprünge von einer Zeile zur nächsten
    const zeile = [];
    for (let y = 0; y < m; y++) {
      const l = [];
      for (let x = 0; x < n; x += 3) l.push(halb(a[(y * n + x) * 4]));
      zeile.push(l.sort((a, b) => a - b)[l.length >> 1]);
    }
    let sprung = 0;
    for (let y = 3; y < m; y++) sprung = Math.max(sprung, Math.abs(zeile[y] - zeile[y - 3]));
    return { sprung, tief: Math.min(...zeile), n, m, url };
  });
  fs.writeFileSync(`${Z}/${b}x${h}.jpg`, Buffer.from(r.url.split(',')[1], 'base64'));
  const gut = r.sprung < 0.02 && r.tief > 0.96;
  if (!gut) schlecht++;
  console.log(gut ? 'ok    ' : 'FALSCH', `${b}×${h}@${d}`, 'Sprung', r.sprung.toFixed(3), 'dunkelste Zeile', r.tief.toFixed(3));
}
console.log(schlecht ? `${schlecht} Fehler` : 'alles gut', [...new Set(T.fehler)].slice(0, 5).join('\n'));
T.zu();
