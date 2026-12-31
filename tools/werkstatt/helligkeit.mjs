// Misst, wie hell die Haut jedes Tieres wirklich ist (an den Punkten der Haut abgelesen), und schreibt für zu dunkle Tiere
// eine Aufhellung nach src/daten/hell.js. Aufruf: node tools/werkstatt/helligkeit.mjs
import fs from 'node:fs';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }),
  ZIEL = 88, // mittlere Helligkeit (0–255), unter der ein Tier im Schatten fast schwarz wirkt
  N = 512,
  aus = {};
const ids = fs.readdirSync('assets/tiere').filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4));
const messe = async id => {
  const d = await io.read(`assets/tiere/${id}.glb`),
    l = [];
  for (const m of d.getRoot().listMeshes())
    for (const p of m.listPrimitives()) {
      const t = p.getMaterial()?.getBaseColorTexture(),
        uv = p.getAttribute('TEXCOORD_0');
      if (!t || !uv) continue;
      const b = await sharp(t.getImage()).removeAlpha().resize(N, N, { fit: 'fill' }).raw().toBuffer(),
        e = [0, 0],
        w = x => ((x % 1) + 1) % 1;
      for (let i = 0; i < uv.getCount(); i += 3) {
        uv.getElement(i, e);
        const k = (Math.min(N - 1, (w(e[1]) * N) | 0) * N + Math.min(N - 1, (w(e[0]) * N) | 0)) * 3;
        l.push(0.21 * b[k] + 0.72 * b[k + 1] + 0.07 * b[k + 2]);
      }
    }
  if (!l.length) return;
  l.sort((a, b) => a - b);
  const mitte = l.slice(l.length * 0.2, l.length * 0.8).reduce((s, x) => s + x, 0) / (l.length * 0.6);
  if (mitte < ZIEL) aus[id] = +Math.max(0.45, 0.2 + 0.8 * (Math.log(ZIEL / 255) / Math.log(Math.max(mitte, 8) / 255))).toFixed(2);
  return [id, Math.round(mitte)];
};
const werte = [];
while (ids.length) werte.push(...(await Promise.all(ids.splice(0, 6).map(messe))));
console.log(werte.filter(Boolean).sort((a, b) => a[1] - b[1]).map(x => x.join(' ')).join(', '));
fs.writeFileSync(
  'src/daten/hell.js',
  `// Aufhellung zu dunkler Hautbilder (Hochzahl, kleiner = heller). Erzeugt mit tools/werkstatt/helligkeit.mjs\nexport const HELL = ${JSON.stringify(Object.fromEntries(Object.entries(aus).sort()), null, 2).replace(/"(\w+)":/g, '$1:')};\n`
);
