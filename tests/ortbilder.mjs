// Bilder der Umgebungen für die Auswahl: node tests/ortbilder.mjs [orte…] → assets/orte/<ort>.webp
import fs from 'fs';
import { auf } from './hilfe.mjs';
import { ORTE } from '../src/daten/orte.js';
import { MEERE } from '../src/daten/meere.js';
const l = process.argv.length > 2 ? process.argv.slice(2) : [...Object.keys(ORTE), ...Object.keys(MEERE)],
  T = await auf();
fs.mkdirSync('assets/orte', { recursive: true });
// nacheinander öffnen: gleichzeitig startende Seiten nehmen sich gegenseitig die Grafikkarte weg
const S = [];
for (let i = 0; i < 3; i++) {
  S.push(await T.neu(960, 600));
  await S[i].waitForFunction('window.__pk');
}
await Promise.all(
  [0, 1, 2].map(async n => {
    const p = S[n];
    for (const o of l.filter((_, i) => i % 3 === n)) {
      const u = await p.evaluate(
        async (o, meer) => {
          const b = __pk;
          await b.zeigeWelt([meer ? 'plesiosaurus' : 'triceratops'], 'kreide', { ort: o });
          cancelAnimationFrame(b._raf);
          b.setzeGuete(0);
          b.welt.gruppe.visible = false;
          for (let i = 0; i < 40; i++) b.kameraFolge(0.05);
          for (let i = 0; i < 12; i++) b.jedesBild(1 / 30);
          b.male();
          const c = document.createElement('canvas');
          c.width = 320;
          c.height = 200;
          const q = b.cv,
            h = Math.min(q.height, (q.width * 5) / 8),
            w = (h * 8) / 5,
            x = c.getContext('2d');
          x.imageSmoothingQuality = 'high';
          x.drawImage(q, (q.width - w) / 2, (q.height - h) / 2, w, h, 0, 0, 320, 200);
          return c.toDataURL('image/webp', 0.8);
        },
        o,
        !!MEERE[o]
      );
      fs.writeFileSync(`assets/orte/${o}.webp`, Buffer.from(u.split(',')[1], 'base64'));
    }
  })
);
console.log(l.length, 'Bilder', T.fehler.slice(0, 4));
await T.zu();
