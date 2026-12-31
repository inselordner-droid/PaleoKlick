// Misst im Browser, wie weich Wassertiere schwimmen: Ausschlag längs des Körpers, Knick je Gelenk, Hautdehnung, Ruckeln (Aufruf über tests/wasser.mjs)
import * as THREE from 'three';
import { Bewegung } from '../src/bewegung.js';
import { tierModell } from '../src/laden.js';
import { TIER } from '../src/daten/tiere.js';
const V3 = THREE.Vector3;
const ART = {
  steh: { v: () => 0 },
  geh: { v: a => a.geh },
  lauf: { v: a => a.lauf },
  kurve: { v: a => a.geh * 1.5, w: 1 },
  steig: { v: a => a.geh * 1.5, neig: 0.5 },
  biss: { v: a => a.geh, akt: 'biss' },
};
window.wasser = async (id, hz = 60) => {
  const a = TIER[id],
    m = await tierModell(id),
    N = [];
  m.szene.updateMatrixWorld(true);
  m.szene.traverse(o => o.isSkinnedMesh && N.push(o));
  const punkte = q => {
    q.o.skeleton.update();
    const v = new V3(),
      P = q.o.geometry.attributes.position;
    for (let p = 0; p < P.count; p++) q.Q.set(q.o.applyBoneTransform(p, v.fromBufferAttribute(P, p)).toArray(), p * 3);
  };
  const laenge = (Q, x, y) => Math.hypot(Q[x * 3] - Q[y * 3], Q[x * 3 + 1] - Q[y * 3 + 1], Q[x * 3 + 2] - Q[y * 3 + 2]);
  const nz = N.map(o => {
    const ix = o.geometry.index.array,
      q = { o, Q: new Float32Array(o.geometry.attributes.position.count * 3) },
      E = new Set();
    punkte(q);
    for (let t = 0; t < ix.length; t += 3)
      for (let c = 0; c < 3; c++) {
        const x = ix[t + c],
          y = ix[t + ((c + 1) % 3)];
        E.add(Math.min(x, y) * 1e6 + Math.max(x, y));
      }
    // winzige Kanten zählen nicht, dort sieht man keine Dehnung
    q.kanten = [...E].flatMap(e => {
      const x = Math.floor(e / 1e6),
        y = e % 1e6,
        l = laenge(q.Q, x, y);
      return l > a.laenge * 0.002 ? [[x, y, l]] : [];
    });
    const R = q.Q.slice(),
      J = o.geometry.attributes.skinIndex,
      G = o.geometry.attributes.skinWeight;
    q.ort = i =>
      [0, 1, 2].map(c => R[i * 3 + c].toFixed(2)).join('/') +
      ' ' +
      [0, 1, 2, 3]
        .map(c => (G.getComponent(i, c) > 0.05 ? o.skeleton.bones[J.getComponent(i, c)].name : ''))
        .join(' ')
        .trim();
    return q;
  });
  const aus = { knochen: 0, art: {} };
  const D = 1 / hz;
  for (const [name, A] of Object.entries(ART)) {
    const bw = new Bewegung(m.szene, m.clips, a);
    aus.knochen = N[0].skeleton.bones.length;
    bw.phase = 0;
    bw.zeit = 3;
    bw.setze(new V3(), 0);
    const L = a.laenge,
      wmax = Math.min(1.4, 0.35 + 1.2 / Math.sqrt(L)), // ungefähr die Drehraten aus welt.js
      z = { v: A.v(a), w: (A.w || 0) * wmax, neig: A.neig || 0 },
      reihe = [
        ...(bw.kopfTip !== undefined ? [bw.kopfTip] : []),
        bw.kopf,
        ...[...bw.hals].reverse(),
        ...[...bw.rumpf].reverse(),
        ...bw.schwanz,
      ],
      letzter = bw.i[`s${bw.schwanz.length - 1}_t`];
    if (letzter !== undefined) reihe.push(letzter);
    const k = bw.k,
      ort = [],
      n = Math.round((A.akt ? 2 : 9) * hz);
    let knick = 0,
      wo = '',
      dehn = 0,
      dehnWo = '',
      ruck = 0,
      ruckWo = '',
      alt = null,
      altV = null,
      nan = 0;
    const alleD = [];
    for (let i = 0; i < 3 * hz; i++) bw.update(D, z);
    if (A.akt) bw.spiele(A.akt, 1.2);
    for (let i = 0; i < n; i++) {
      bw.update(D, z);
      const q = k.map(j => j.b.quaternion);
      for (const ix of [...bw.rumpf.slice(1), ...bw.hals, ...bw.schwanz]) {
        const w = 2 * Math.acos(Math.min(1, Math.abs(q[ix].w)));
        if (w > knick) ((knick = w), (wo = k[ix].n));
      }
      // Ruck: Winkelbeschleunigung der Gelenke je Bild
      const jetzt = k.map(j => j.lq.clone());
      if (alt) {
        const V = jetzt.map((q, i) => 2 * Math.acos(Math.min(1, Math.abs(q.dot(alt[i])))) * hz);
        const bild = i;
        if (altV)
          V.forEach(
            (x, i) =>
              i !== bw.kiefer &&
              Math.abs(x - altV[i]) > ruck &&
              ((ruck = Math.abs(x - altV[i])), (ruckWo = k[i].n + ' ' + (bild / hz).toFixed(2)))
          );
        altV = V;
      }
      alt = jetzt;
      if (!k.every(j => Number.isFinite(j.mp.x))) nan++;
      ort.push(reihe.map(ix => k[ix].mp.clone().sub(k[0].r)));
      if (i % Math.round(hz / 6)) continue;
      m.szene.position.set(0, 0, 0);
      m.szene.updateMatrixWorld(true);
      for (const q of nz) {
        punkte(q);
        for (const [x, y, l] of q.kanten) {
          const d = laenge(q.Q, x, y) / l;
          alleD.push(d);
          if (d > dehn) ((dehn = d), (dehnWo = q.ort(x)));
        }
      }
    }
    // Ausschlag (halbe Spannweite um die Mittellage) an 11 Stellen von der Nase bis zur Schwanzspitze, in % der Länge
    const zr = reihe.map(ix => k[ix].r.z),
      lang = zr[0] - zr.at(-1),
      prof = c =>
        [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].map(t => {
          const Z = zr[0] - t * lang;
          let i = 0;
          while (i < zr.length - 2 && zr[i + 1] > Z) i++;
          const f = Math.min(1, Math.max(0, (zr[i] - Z) / (zr[i] - zr[i + 1] || 1)));
          let mn = 1e9,
            mx = -1e9;
          for (const o of ort) {
            const y = o[i][c] * (1 - f) + o[i + 1][c] * f;
            mn = Math.min(mn, y);
            mx = Math.max(mx, y);
          }
          return +(((mx - mn) / 2 / lang) * 100).toFixed(1);
        });
    alleD.sort((x, y) => x - y);
    aus.art[name] = {
      seit: prof('x'),
      hoch: prof('y'),
      knick: +((knick * 180) / Math.PI).toFixed(1),
      wo,
      dehn: +dehn.toFixed(2),
      dehnWo,
      dehn999: +alleD[Math.floor(alleD.length * 0.999)].toFixed(2),
      stauch: +alleD[Math.floor(alleD.length * 0.001)].toFixed(2),
      ruck: +ruck.toFixed(2),
      ruckWo,
      nan,
      ende: ort
        .at(-1)
        .at(-1)
        .toArray()
        .map(x => +(x / lang).toFixed(3)),
    };
    for (const j of k) (j.b.quaternion.identity(), j.b.position.copy(j.t));
  }
  return aus;
};
window.messbereit = 1;
