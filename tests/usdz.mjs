// AR-Dateien fürs iPad prüfen: node tests/usdz.mjs [tiere|alle] [ordner] (vorher: node tools/build.mjs --dev)
// Aufbau, Ausrichtung, Größe, Hautgewichte, ruckfreie Bewegung und nahtlose Schleife; mit Ordner bleiben die Dateien liegen.
import { auf } from './hilfe.mjs';
import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { TIER } from '../src/daten/tiere.js';
const [
  ,
  ,
  W = 'tyrannosaurus,triceratops,mammut,pteranodon,megalodon,compsognathus,brachiosaurus,titanoboa,ammonit,archaeopteryx,urmensch,carnotaurus',
  O,
] = process.argv;
const alle = fs.readdirSync('assets/tiere').map(f => f.slice(0, -4)),
  offen = W === 'alle' ? alle : W.split(','),
  Z = O || fs.mkdtempSync(path.join(os.tmpdir(), 'usdz-')),
  pruefer = fs.existsSync('/usr/bin/usdchecker');
fs.mkdirSync(Z, { recursive: true });

function zip(b) {
  const l = [];
  let o = 0;
  while (b.readUInt32LE(o) === 0x04034b50) {
    const n = b.readUInt16LE(o + 26),
      start = o + 30 + n + b.readUInt16LE(o + 28),
      g = b.readUInt32LE(o + 18);
    l.push({ name: b.toString('utf8', o + 30, o + 30 + n), art: b.readUInt16LE(o + 8), start, d: b.subarray(start, start + g) });
    o = start + g;
  }
  return l;
}
const zahlen = s => s.match(/-?[\d.]+(e-?\d+)?/g).map(Number);
const feld = (t, n) => [...t.matchAll(new RegExp(`${n} = \\[([^\\]]*)\\]`, 'g'))].map(m => zahlen(m[1]));
const reihe = (t, n) => {
  const a = t.indexOf(n + '.timeSamples = {');
  return [...t.slice(a, t.indexOf('}', a)).matchAll(/(\d+): \[([^\]]*)\]/g)].map(m => [+m[1], zahlen(m[2])]);
};
function pruefe(b, laenge) {
  const f = [],
    muss = (ok, was) => ok || f.push(was),
    D = zip(b),
    t = D[0].d.toString();
  muss(D[0].name.endsWith('.usda'), 'erste Datei ist nicht die Szene');
  for (const d of D) {
    muss(d.art === 0, d.name + ' ist gepackt');
    muss(d.start % 64 === 0, d.name + ' liegt nicht auf 64 Byte');
    if (d.name.endsWith('.jpg')) muss(d.d.readUInt16BE(0) === 0xffd8, d.name + ' ist kein JPEG');
    if (d.name.endsWith('.png')) muss(d.d.readUInt32BE(0) === 0x89504e47, d.name + ' ist kein PNG');
  }
  for (const [, n] of t.matchAll(/@([^@]+)@/g))
    muss(
      D.some(d => d.name === n),
      'fehlt: ' + n
    );
  muss(!/NaN|Infinity|undefined/.test(t), 'ungültige Zahl');
  muss(b.length < 25e6, 'größer als 25 MB');
  const namen = t.match(/joints = \[([^\]]*)\]/)[1].split(', '),
    kn = namen.length;
  const G = feld(t, 'jointWeights'),
    J = feld(t, 'jointIndices');
  G.forEach((g, i) => {
    for (let k = 0; k < g.length; k += 4)
      if (Math.abs(g[k] + g[k + 1] + g[k + 2] + g[k + 3] - 1) > 0.002) return void f.push('Gewichte ergeben nicht 1');
    muss(
      J[i].every(j => j < kn),
      'Gelenk gibt es nicht'
    );
  });
  // Schleife: letzte Pose = erste Pose, und dazwischen kein Sprung
  const ende = +t.match(/endTimeCode = (\d+)/)[1],
    Q = reihe(t, 'rotations'),
    T = reihe(t, 'translations');
  let naht = 0,
    ruck = 0,
    regung = 0;
  const winkel = (a, b, k) => {
    let d = 0;
    for (let c = 0; c < 4; c++) d += a[k + c] * b[k + c];
    if (d < -0.01) f.push('Drehung springt im Vorzeichen');
    return (2 * Math.acos(Math.min(1, Math.abs(d))) * 180) / Math.PI;
  };
  muss(Q[0][1].length === kn * 4, 'Zahl der Drehungen');
  muss(Q[0][0] === 0 && Q.at(-1)[0] === ende && T.at(-1)[0] === ende, 'Zeitraum');
  for (let k = 0; k < kn * 4; k += 4) {
    if (/\/lid[OU][LR]"/.test(namen[k / 4])) continue; // Blinzeln darf schnell sein
    naht = Math.max(naht, winkel(Q[0][1].map(Math.abs), Q.at(-1)[1].map(Math.abs), k));
    for (let i = 1; i < Q.length; i++) {
      ruck = Math.max(ruck, winkel(Q[i - 1][1], Q[i][1], k));
      regung = Math.max(regung, winkel(Q[0][1], Q[i][1], k));
    }
  }
  T[0][1].forEach((x, i) => muss(Math.abs(x - T.at(-1)[1][i]) < 1e-4, 'Naht: Lage springt'));
  muss(naht < 0.7, `Naht ${naht.toFixed(2)}°`);
  muss(ruck < 50, `Ruck ${ruck.toFixed(0)}° zwischen zwei Bildern`);
  muss(regung > 3, 'bewegt sich nicht');
  const e = feld(t, 'extent')[0],
    lang = Math.max(e[3] - e[0], e[5] - e[2]),
    hebe = +t.match(/translate = \(0, ([^,]+),/)[1],
    unten = e[1] + hebe;
  muss(lang > laenge * 0.45 && lang < laenge * 1.6, `Länge ${lang.toFixed(2)} statt ${laenge} m`);
  if (!t.includes('"Boden"')) muss(Math.abs(unten) < 0.04 * lang, `Boden bei ${unten.toFixed(3)} m`);
  return {
    f: [...new Set(f)],
    text: `${(ende / 20).toFixed(1)} s Film, ${lang.toFixed(2)} m, Boden ${unten.toFixed(3)}, Ruck ${ruck.toFixed(0)}°`,
  };
}

const T = await auf();
let schlecht = 0;
async function arbeiter() {
  const p = await T.neu(300, 300, 'tests/posen.html');
  for (let id; (id = offen.shift());) {
    try {
      const r = await p.evaluate(async id => {
        const M = await import('/app/usdz.js'),
          t = performance.now(),
          b = await M.usdzVon(id),
          s = (performance.now() - t) / 1e3;
        const u = await new Promise(r => {
          const l = new FileReader();
          l.onload = () => r(l.result);
          l.readAsDataURL(b);
        });
        return { s, art: b.type, d: u.slice(u.indexOf(',') + 1) };
      }, id);
      const b = Buffer.from(r.d, 'base64'),
        ziel = path.join(Z, id + '.usdz'),
        e = pruefe(b, TIER[id].laenge);
      if (r.art !== 'model/vnd.usdz+zip') e.f.push('Dateityp ' + r.art);
      fs.writeFileSync(ziel, b);
      if (pruefer)
        await new Promise(w =>
          execFile('/usr/bin/usdchecker', ['--arkit', ziel], (x, a, c) => {
            if (x || !/Success/.test(a)) e.f.push('usdchecker: ' + (a + c).trim().slice(-300));
            w();
          })
        );
      if (e.f.length) schlecht++;
      console.log(e.f.length ? 'FEHLER' : 'ok', id, `${(b.length / 1e6).toFixed(1)} MB in ${r.s.toFixed(1)} s,`, e.text, e.f.join(' | '));
    } catch (x) {
      schlecht++;
      console.log('FEHLER', id, x.message.slice(0, 300));
    }
  }
}
await Promise.all([1, 2, 3].map(arbeiter)); // drei Seiten nebeneinander, mehr bremst den Rechner
await T.zu();
if (!O) fs.rmSync(Z, { recursive: true, force: true });
console.log(schlecht ? schlecht + ' mit Fehlern' : 'alles gut', pruefer ? '(mit usdchecker --arkit)' : '(ohne usdchecker)');
process.exit(schlecht ? 1 : 0);
