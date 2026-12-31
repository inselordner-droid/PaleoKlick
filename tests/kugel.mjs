// Weltkugel: Meer wirklich blau, Kontextverlust, 2D-Ersatz, Rechenzeit: node tests/kugel.mjs <zielordner>
import { auf, warte } from './hilfe.mjs';
import fs from 'fs';
const Z = process.argv[2];
fs.mkdirSync(Z, { recursive: true });
const T = await auf();
process.on('unhandledRejection', async e => {
  console.log('FEHLER', e.message.slice(0, 600), T.fehler.slice(0, 5));
  await T.b.close();
  process.exit(1);
});
const ZEITEN = ['heute', 'eiszeit', 'kreide', 'perm', 'kambrium'];
// Offenes Meer von heute: Breite, Länge
const MEERE = [[0, -140], [28, -42], [-22, 78], [38, -165], [-28, -15]];
let schlecht = 0;
const pruefe = (gut, ...text) => {
  if (!gut) schlecht++;
  console.log(gut ? 'ok    ' : 'FALSCH', ...text);
};
const G = '[...window.KontinentGlobus.alle][0]';
const bereit = async p => {
  await p.waitForFunction(() => document.querySelectorAll('#marken button').length > 1 && window.KontinentGlobus.alle.size, { timeout: 20000 });
  await warte(1200);
};
// Farben so lesen, wie sie wirklich auf dem Schirm stehen (Bildschirmfoto statt Grafikspeicher)
async function farben(p) {
  const k = await p.evaluate(`(()=>{const g=${G},b=g.cv.getBoundingClientRect();return{x:b.x,y:b.y,w:b.width,r:g.R/g.DPR}})()`);
  const bild = await p.screenshot({ encoding: 'base64', clip: { x: k.x, y: k.y, width: k.w, height: k.w } });
  return p.evaluate(
    async (bild, k) => {
      const i = new Image();
      i.src = 'data:image/png;base64,' + bild;
      await i.decode();
      const c = document.createElement('canvas');
      c.width = c.height = i.width;
      const x = c.getContext('2d');
      x.drawImage(i, 0, 0);
      const d = x.getImageData(0, 0, i.width, i.width).data,
        m = i.width / 2,
        blau = o => d[o + 2] > d[o] + 25 && d[o + 2] >= d[o + 1];
      let n = 0,
        b = 0,
        sn = 0;
      const mitte = [[], [], []];
      for (let y = 0; y < i.width; y += 2)
        for (let z = 0; z < i.width; z += 2) {
          const r = Math.hypot(z - m, y - m) / k.r,
            o = (y * i.width + z) * 4;
          if (r < 0.9) n++, (b += blau(o)), (sn += Math.min(d[o], d[o + 1], d[o + 2]) > 150);
          if (r < 0.12) mitte.forEach((l, j) => l.push(d[o + j]));
        }
      return { blau: b / n, hell: sn / n, mitte: mitte.map(l => l.sort((a, b) => a - b)[l.length >> 1]) };
    },
    bild,
    k
  );
}
async function meere(p, name) {
  await p.addStyleTag({ content: '#marken,#faeden{visibility:hidden}' });
  for (const [lat, lon] of MEERE) {
    await p.evaluate(`{const g=${G};g.auto=false;g.setzeZeit(0);g.lon0=${lon};g.pitch=${lat};g.dirty=true}`);
    await warte(150);
    const { mitte: m } = await farben(p);
    pruefe(m[2] > m[0] + 25 && m[2] > m[1], name, 'Meer bei', lat, lon, 'Farbe', m.join(','));
  }
}

const p = await T.neu(1180, 820, '?dev#erde', true);
await bereit(p);
pruefe(await p.evaluate(`!!${G}.grafik`), 'WebGL läuft');
for (const z of ZEITEN) {
  await p.evaluate(z => document.querySelector(`[data-era="${z}"]`).click(), z);
  await warte(2300);
  await p.screenshot({ path: `${Z}/${z}.png` });
  const f = await farben(p);
  pruefe(f.blau > 0.25, z, 'Anteil Blau', f.blau.toFixed(2), 'hell', f.hell.toFixed(2));
}
await meere(p, 'WebGL');
// Rechenzeit: Skript allein und bis die Grafik fertig ist
console.log(
  'Zeit je Bild (ms):',
  await p.evaluate(`(()=>{const g=${G},px=new Uint8Array(4),aus={};
  const miss=(n,f)=>{let js=0,t0=performance.now();for(let i=0;i<30;i++){f(i);const a=performance.now();g.dirty=true;g.render();js+=performance.now()-a;g.gl.readPixels(0,0,1,1,g.gl.RGBA,g.gl.UNSIGNED_BYTE,px)}aus[n]=[+(js/30).toFixed(2),+((performance.now()-t0)/30).toFixed(2)]};
  miss('drehen',i=>g.lon0+=2);miss('zeitreise',i=>g.setzeZeit(i*3));aus.W=g.W;return JSON.stringify(aus)})()`)
);

// Kontextverlust: sofort Ersatz, danach wieder die richtige Kugel
await p.evaluate(`{const g=${G};window._weg=g.gl.getExtension('WEBGL_lose_context');window._weg.loseContext()}`);
await warte(500);
pruefe(await p.evaluate(`!!${G}.flach&&!${G}.grafik`), 'Kontext verloren, 2D-Kugel springt ein');
await meere(p, 'verloren');
await p.screenshot({ path: `${Z}/verloren.png` });
await p.evaluate(() => window._weg.restoreContext());
await warte(1200);
pruefe(await p.evaluate(`!${G}.flach&&!!${G}.grafik&&!${G}.gl.isContextLost()`), 'Kontext wieder da');
await meere(p, 'wiederhergestellt');
await p.screenshot({ path: `${Z}/wieder.png` });
await p.close();

// Ganz ohne WebGL
const o = await T.b.newPage();
await o.setViewport({ width: 1180, height: 820, hasTouch: true, isMobile: true });
o.on('pageerror', e => T.fehler.push('Seite ohne WebGL: ' + e.message));
await o.evaluateOnNewDocument(() => {
  const alt = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (art, ...r) {
    return this.id === 'globus' && /webgl/.test(art) ? null : alt.call(this, art, ...r);
  };
});
await o.goto(T.url + '?dev#erde');
await bereit(o);
pruefe(await o.evaluate(`!${G}.gl&&${G}.flach===${G}.cv`), 'ohne WebGL: 2D-Kugel');
await o.screenshot({ path: `${Z}/ersatz.png` });
await meere(o, 'ohne WebGL');

console.log(T.fehler.join('\n') || 'keine Fehler');
console.log(schlecht || T.fehler.length ? `${schlecht} Prüfungen falsch` : 'alles gut');
await T.zu();
process.exit(schlecht || T.fehler.length ? 1 : 0);
