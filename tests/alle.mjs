// Jedes Tier einzeln: Welt laden, füttern, antippen, auf Fehler prüfen. node tests/alle.mjs <teil> <teile>  ·  node tests/alle.mjs klang
import { auf } from './hilfe.mjs';
import fs from 'fs';
import { TIERE } from '../src/daten/tiere.js';
const T = await auf();
const p = await T.neu(700, 500);
await p.waitForFunction('window.__pk');
if (process.argv[2] === 'klang') {
  const l = fs.readdirSync('assets/klang', { recursive: true }).filter(f => f.endsWith('.mp3'));
  const r = await p.evaluate(async l => {
    const c = new OfflineAudioContext(1, 1, 44100),
      o = [];
    for (const f of l)
      try {
        const b = await c.decodeAudioData(await (await fetch('assets/klang/' + f)).arrayBuffer());
        if (b.duration < 0.15) o.push(f + ' zu kurz');
      } catch (e) {
        o.push(f + ' ' + e.message);
      }
    return o;
  }, l);
  const gebraucht = new Set([
    ...TIERE.map(t => t.ruf).filter(Boolean),
    ...[
      ...['welt', 'buehne', 'main', 'klang']
        .map(f => fs.readFileSync(`src/${f}.js`, 'utf8'))
        .join('')
        .matchAll(/spiel\('(\w+)'/g),
    ].map(m => m[1]),
  ]);
  console.log(
    l.length,
    'Klänge geprüft',
    r.join(', ') || 'alle lesbar',
    '| fehlend:',
    [...gebraucht].filter(g => !l.includes(g + '.mp3')).join(', ') || 'keiner'
  );
} else {
  const [n, m] = process.argv.slice(2).map(Number);
  const zeilen = [];
  for (const a of TIERE.filter((_, i) => i % m === n)) {
    const r = await p.evaluate(
      async ([id, era]) => {
        const B = __pk;
        await B.zeigeWelt([id], era);
        const w = B.welt,
          x = w.wesen[0];
        cancelAnimationFrame(B._raf);
        const L = [];
        w.melde_ = t => L.push(t);
        const f = x.art.kost === 'pflanzen' ? 'pflanze' : x.art.kost === 'fisch' ? 'fisch' : 'fleisch';
        const ziel = { x: w.R * 0.4, y: w.raum === 'wasser' ? w.H * 0.5 : 0, z: -w.R * 0.3 };
        const V = x.pos.constructor;
        w.wirf(f, new V(0, w.R * 0.2, w.R), new V(ziel.x, ziel.y, ziel.z));
        let t = null,
          schlecht = null,
          maxV = 0;
        for (let i = 0; i < (id === 'argentinosaurus' || id === 'brontosaurus' ? 1800 : 900); i++) {
          w.update(1 / 30);
          maxV = Math.max(maxV, x.v);
          if (t === null && L.some(q => q.includes('frisst'))) t = w.zeit;
          if (
            ![x.pos.x, x.pos.y, x.pos.z, x.gier].every(Number.isFinite) ||
            x.bw.k.some(j => !Number.isFinite(j.mp.x)) ||
            Math.hypot(x.pos.x, x.pos.z) > w.R * 1.3
          )
            schlecht ||= 'Position ' + x.pos.toArray();
        }
        x.antippen('kopf');
        for (let i = 0; i < 40; i++) w.update(1 / 30);
        return [t && t.toFixed(1), schlecht, w.R.toFixed(1), maxV.toFixed(1)];
      },
      [a.id, a.era]
    );
    zeilen.push(`${r[0] && !r[1] ? 'ok ' : 'NEIN'} ${a.id} frisst ${r[0]} s, R ${r[2]}, v ${r[3]} ${r[1] || ''}`);
  }
  console.log(zeilen.join('\n'));
}
if (T.fehler.length) console.log([...new Set(T.fehler)].join('\n'));
await T.zu();
