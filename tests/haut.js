// Läuft in der Seite: vergleicht die echte, verformte Haut mit der echten Geometrie von Felsen, Bäumen, Korallen, Boden und anderen Tieren.
// Absichtlich unabhängig von src/koerper.js: keine Kugeln, keine Hindernis-Kreise.
const max3 = a => Math.max(a[0], a[1], a[2]);
// Dreiecke → Raster mit der Tiefe unter der Oberfläche (0 = außen)
function raster(tris, zellen) {
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < tris.length; i++) {
    const a = i % 3;
    if (tris[i] < lo[a]) lo[a] = tris[i];
    if (tris[i] > hi[a]) hi[a] = tris[i];
  }
  const g = max3([0, 1, 2].map(a => hi[a] - lo[a])) / zellen,
    n = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / g) + 3),
    o = lo.map(x => x - 1.5 * g + g * 0.013),
    N = n[0] * n[1] * n[2],
    st = [1, n[0], n[0] * n[1]],
    stimme = new Int8Array(N);
  // Für jede Achse: Schnittpunkte je Säule, dann zählt der nächste Schnitt nach beiden Seiten (Rückseite getroffen = innen)
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3,
      c = (a + 2) % 3,
      S = new Map();
    for (let t = 0; t < tris.length; t += 9) {
      const P = [0, 3, 6].map(k => [tris[t + k + b], tris[t + k + c], tris[t + k + a]]),
        f = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]);
      if (Math.abs(f) < 1e-14) continue;
      const u0 = Math.max(0, Math.ceil((Math.min(P[0][0], P[1][0], P[2][0]) - o[b]) / g)),
        u1 = Math.min(n[b] - 1, Math.floor((Math.max(P[0][0], P[1][0], P[2][0]) - o[b]) / g)),
        v0 = Math.max(0, Math.ceil((Math.min(P[0][1], P[1][1], P[2][1]) - o[c]) / g)),
        v1 = Math.min(n[c] - 1, Math.floor((Math.max(P[0][1], P[1][1], P[2][1]) - o[c]) / g));
      for (let u = u0; u <= u1; u++)
        for (let v = v0; v <= v1; v++) {
          const x = o[b] + u * g,
            y = o[c] + v * g,
            w1 = ((x - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (y - P[0][1])) / f,
            w2 = ((P[1][0] - P[0][0]) * (y - P[0][1]) - (x - P[0][0]) * (P[1][1] - P[0][1])) / f;
          if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
          const k = v * n[b] + u;
          let l = S.get(k);
          if (!l) S.set(k, (l = []));
          l.push([P[0][2] + w1 * (P[1][2] - P[0][2]) + w2 * (P[2][2] - P[0][2]), f > 0 ? 1 : -1]); // 1: Fläche zeigt nach +a
        }
    }
    for (const [k, l] of S) {
      l.sort((x, y) => x[0] - y[0]);
      const u = k % n[b],
        v = (k / n[b]) | 0;
      let j = 0;
      for (let i = 0; i < n[a]; i++) {
        const z = o[a] + i * g;
        while (j < l.length && l[j][0] <= z) j++;
        const q = u * st[b] + v * st[c] + i * st[a];
        if (j < l.length) stimme[q] += l[j][1];
        if (j > 0) stimme[q] -= l[j - 1][1];
      }
    }
  }
  // Abstand zur nächsten Zelle außerhalb (Felzenszwalb)
  const D = new Float32Array(N);
  let innen = 0;
  for (let i = 0; i < N; i++) if (stimme[i] >= 3) ((D[i] = 1e9), innen++);
  const m = Math.max(...n),
    f = new Float64Array(m),
    v = new Int32Array(m),
    z = new Float64Array(m + 1);
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3,
      c = (a + 2) % 3;
    for (let u = 0; u < n[b]; u++)
      for (let w = 0; w < n[c]; w++) {
        const q = u * st[b] + w * st[c];
        for (let i = 0; i < n[a]; i++) f[i] = D[q + i * st[a]];
        let k = 0;
        v[0] = 0;
        z[0] = -1e20;
        z[1] = 1e20;
        for (let i = 1; i < n[a]; i++) {
          let s = (f[i] + i * i - f[v[k]] - v[k] * v[k]) / (2 * i - 2 * v[k]);
          while (s <= z[k]) {
            k--;
            s = (f[i] + i * i - f[v[k]] - v[k] * v[k]) / (2 * i - 2 * v[k]);
          }
          v[++k] = i;
          z[k] = s;
          z[k + 1] = 1e20;
        }
        k = 0;
        for (let i = 0; i < n[a]; i++) {
          while (z[k + 1] < i) k++;
          D[q + i * st[a]] = (i - v[k]) ** 2 + f[v[k]];
        }
      }
  }
  for (let i = 0; i < N; i++) D[i] = D[i] ? (Math.sqrt(D[i]) - 0.5) * g : 0;
  return {
    lo,
    hi,
    g,
    innen,
    tief(x, y, z) {
      const i = Math.round((x - o[0]) / g),
        j = Math.round((y - o[1]) / g),
        k = Math.round((z - o[2]) / g);
      return i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? 0 : D[i + j * st[1] + k * st[2]];
    },
  };
}
const mal = (e, x, y, z) => [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
function dreiecke(geo, e) {
  const P = geo.attributes.position,
    ix = geo.index,
    n = ix ? ix.count : P.count,
    T = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = ix ? ix.getX(i) : i,
      x = P.getX(k),
      y = P.getY(k),
      z = P.getZ(k);
    T.set(e ? mal(e, x, y, z) : [x, y, z], i * 3);
  }
  return T;
}
const umk = (M, e) => new M().fromArray(e).invert().elements;
const teilVon = n =>
  /^(kopf|kiefer|h\d|t\d|z\d|lid|auge)/.test(n) ? 'hals' : /^s\d/.test(n) ? 'schwanz' : /^(hinten|vorn|zeh|mus)/.test(n) ? 'bein' : /^flug/.test(n) ? 'fluegel' : /^(fv|fh)/.test(n) ? 'flosse' : /^arm/.test(n) ? 'arm' : 'rumpf';

const tiere = new Map(), // Art → Raster und Hautpunkte in Ruhe
  steine = new Map();
function haut(w) {
  if (tiere.has(w.art.id)) return tiere.get(w.art.id);
  const netze = [];
  w.obj.traverse(o => o.isSkinnedMesh && o.userData.ruhe && netze.push(o));
  const teile = netze.map(o => dreiecke(o.geometry, o.userData.ruhe.elements)),
    alle = new Float32Array(teile.reduce((s, t) => s + t.length, 0));
  let q = 0;
  for (const t of teile) (alle.set(t, q), (q += t.length));
  const G = raster(alle, 150),
    Z = max3([0, 1, 2].map(a => G.hi[a] - G.lo[a])) / 42,
    da = new Set(),
    P = [];
  netze.forEach((o, m) => {
    const p = o.geometry.attributes.position,
      no = o.geometry.attributes.normal,
      J = o.geometry.attributes.skinIndex,
      W = o.geometry.attributes.skinWeight,
      R = o.userData.ruhe.elements;
    for (let i = 0; i < p.count; i++) {
      const r = mal(R, p.getX(i), p.getY(i), p.getZ(i)),
        k = r.map(x => Math.round(x / Z)).join();
      if (da.has(k)) continue;
      const nn = [no.getX(i), no.getY(i), no.getZ(i)],
        d = [0, 1, 2].map(a => R[a] * nn[0] + R[4 + a] * nn[1] + R[8 + a] * nn[2]),
        l = Math.hypot(...d) || 1;
      // Dicke des Körpers an dieser Stelle: von der Haut geradeaus nach innen bis zur anderen Seite
      let dick = 0;
      for (let t = G.g; t < 60 * Z; t += G.g) {
        if (G.tief(r[0] - (d[0] / l) * t, r[1] - (d[1] / l) * t, r[2] - (d[2] / l) * t) > 0) dick = t;
        else if (t > 2.5 * G.g) break;
      }
      if (dick < 3 * G.g) continue; // Flossensaum, Krallen, Federn: dünner als das Raster
      da.add(k);
      const s = [0, 1, 2, 3].map(c => [J.getComponent(i, c), W.getComponent(i, c)]).filter(x => x[1] > 0.01);
      s.sort((a, b) => b[1] - a[1]);
      P.push({ m, v: [p.getX(i), p.getY(i), p.getZ(i)], r, s, dick, kn: o.skeleton.bones[s[0][0]].name, teil: teilVon(o.skeleton.bones[s[0][0]].name) });
    }
  });
  const e = { G, P };
  tiere.set(w.art.id, e);
  return e;
}
// Wo ist die Haut gerade? x,y,z je Punkt und die Matrix, die Ruhe → Welt rechnet
function stand(w, H) {
  w.obj.updateMatrixWorld(true);
  if (!w._hn) {
    w._hn = [];
    w.obj.traverse(o => o.isSkinnedMesh && o.userData.ruhe && w._hn.push(o));
  }
  const B = w._hn.map(o => {
      const M = o.matrixWorld.constructor,
        b = o.bindMatrix;
      return o.skeleton.bones.map((k, i) => new M().multiplyMatrices(k.matrixWorld, o.skeleton.boneInverses[i]).multiply(b).elements);
    }),
    n = H.P.length,
    X = new Float32Array(n * 3),
    lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  H.P.forEach((p, i) => {
    let x = 0,
      y = 0,
      z = 0,
      g = 0;
    for (const [j, w] of p.s) {
      const q = mal(B[p.m][j], ...p.v);
      x += q[0] * w;
      y += q[1] * w;
      z += q[2] * w;
      g += w;
    }
    X[i * 3] = x / g;
    X[i * 3 + 1] = y / g;
    X[i * 3 + 2] = z / g;
    for (let a = 0; a < 3; a++) {
      lo[a] = Math.min(lo[a], X[i * 3 + a]);
      hi[a] = Math.max(hi[a], X[i * 3 + a]);
    }
  });
  return { X, lo, hi, B, H, w, inv: new Map() };
}
// Wie tief steckt der Punkt im Körper von S? Über den nächsten Hautpunkt zurück in die Ruhehaltung
function imTier(S, x, y, z) {
  const X = S.X;
  let b = -1,
    bd = 1e18;
  for (let i = 0; i < X.length; i += 3) {
    const d = (X[i] - x) ** 2 + (X[i + 1] - y) ** 2 + (X[i + 2] - z) ** 2;
    if (d < bd) ((bd = d), (b = i / 3));
  }
  let e = S.inv.get(b);
  if (!e) {
    const p = S.H.P[b],
      M = S.w.obj.matrixWorld.constructor,
      m = new Array(16).fill(0);
    let g = 0;
    for (const [j, w] of p.s) {
      for (let k = 0; k < 16; k++) m[k] += S.B[p.m][j][k] * w;
      g += w;
    }
    for (let k = 0; k < 16; k++) m[k] /= g;
    const r = S.w._hn[p.m].userData.ruhe;
    e = new M().multiplyMatrices(r, new M().fromArray(m).invert()).elements;
    S.inv.set(b, e);
  }
  const q = mal(e, x, y, z);
  return S.H.G.tief(q[0], q[1], q[2]) * S.w.s;
}
// Alles Feste der Umgebung: Felsen, Stämme, Totholz, harte Korallen
function umgebung(u, w) {
  const L = [],
    nass = w.raum === 'wasser',
    stoff = new Map(Object.entries(u.stoffe || {}).map(([k, m]) => [m, k])),
    gesehen = new Set();
  u.pflanzen.traverse(o => {
    if (!o.isInstancedMesh || !o.material) return;
    const m = o.material,
      n = stoff.get(m) || m.name,
      weich = n === 'blatt' || n === 'wiege' || o.parent === u.unterwuchs || !m.isMeshStandardMaterial;
    if (weich || gesehen.has(o.instanceMatrix)) return;
    const holz = /rinde|birke/.test(n);
    gesehen.add(o.instanceMatrix);
    if (!steine.has(o.geometry)) steine.set(o.geometry, null);
    o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox;
    for (let i = 0; i < (o.userData.alle || o.count); i++) {
      const e = o.instanceMatrix.array.slice(i * 16, i * 16 + 16),
        s = [0, 1, 2].map(a => Math.hypot(e[a * 4], e[a * 4 + 1], e[a * 4 + 2])),
        c = mal(e, (bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2),
        r = Math.hypot((bb.max.x - bb.min.x) * s[0], (bb.max.y - bb.min.y) * s[1], (bb.max.z - bb.min.z) * s[2]) / 2;
      if (Math.hypot(c[0], c[2]) - r > w.R * 1.3) continue;
      L.push({ geo: o.geometry, inv: umk(o.matrixWorld.constructor, e), sk: Math.min(...s), c, r, holz, art: holz ? (r > 3 && !nass ? 'baum' : 'holz') : o.parent === u.klein && n !== 'kruste' ? 'koralle' : 'fels', gr: (bb.max.y - bb.min.y) * s[1], oben: 0 });
    }
  });
  for (const g of steine.keys())
    if (!steine.get(g)) {
      let T = dreiecke(g);
      const h = g.boundingBox.max.y - g.boundingBox.min.y;
      // Bäume: nur der untere Teil, dafür fein genug für den Stamm
      if (h > 6) T = T.filter((_, i) => ((k => Math.min(T[k + 1], T[k + 4], T[k + 7]) < 5)(i - (i % 9))));
      steine.set(g, raster(T, h > 6 ? 150 : 72));
    }
  // sichtbare Höhe über dem Boden
  for (const e of L) e.oben = e.c[1] + e.gr / 2 - u.hoehe(e.c[0], e.c[2]);
  return L;
}
export async function miss({ ids, sek = 60, fps = 20, saat = 1, ort, dazu = [], schwelle = 0.15, beispiele = 6 }) {
  let sa = saat * 7919;
  Math.random = () => {
    sa = (sa + 0x6d2b79f5) | 0;
    let t = Math.imul(sa ^ (sa >>> 15), 1 | sa);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const B = window.__pk;
  await B.zeigeWelt(ids, undefined, { dazu, ort });
  cancelAnimationFrame(B._raf);
  const W = B.welt,
    u = B.umgebung,
    fest = umgebung(u, W),
    H = W.wesen.map(haut),
    zaehl = {}, // Sorte → {n: Bilder, max, lang: längste Folge}
    offen = new Map(),
    teile = {},
    bsp = [],
    dt = 1 / fps,
    N = Math.round(sek * fps);
  let bilder = 0,
    schlecht = 0,
    rechen = 0,
    zitter = 0,
    steckt = 0,
    laeufe = 0;
  const alt = new Map();
  const merke = (sorte, wer, t, teil, info, da) => {
    const z = (zaehl[sorte] ||= { n: 0, max: 0, lang: 0 });
    z.n++;
    z.max = Math.max(z.max, t);
    const k = sorte + '|' + wer;
    da.add(k);
    const l = (offen.get(k) || 0) + 1;
    offen.set(k, l);
    z.lang = Math.max(z.lang, l);
    const q = sorte + ' ' + teil;
    teile[q] = (teile[q] || 0) + 1;
    if (l === Math.ceil(0.3 * fps) && bsp.length < beispiele * 4) bsp.push(info());
  };
  for (let f = 0; f < N; f++) {
    const t0 = performance.now();
    W.update(dt);
    rechen += performance.now() - t0;
    if (f % 40 === 0) await new Promise(r => setTimeout(r));
    const S = W.wesen.map((w, i) => stand(w, H[i])),
      da = new Set();
    let arg = 0;
    for (const s of S) {
      const w = s.w,
        c = [0, 1, 2].map(a => (s.lo[a] + s.hi[a]) / 2),
        r = Math.hypot(...[0, 1, 2].map(a => s.hi[a] - s.lo[a])) / 2,
        // Ruckeln: schnelles Hin und Her der Drehung oder des Orts
        a = alt.get(w),
        g = a ? Math.atan2(Math.sin(w.gier - a.g), Math.cos(w.gier - a.g)) / dt : 0,
        vx = a ? (w.pos.x - a.x) / dt : 0,
        vz = a ? (w.pos.z - a.z) / dt : 0;
      if (a && ((g * a.dg < 0 && Math.min(Math.abs(g), Math.abs(a.dg)) > 0.25 * w.wmax) || (vx * a.vx + vz * a.vz < 0 && Math.min(Math.hypot(vx, vz), Math.hypot(a.vx, a.vz)) > w.vg * 0.4))) zitter++;
      alt.set(w, { g: w.gier, dg: g, x: w.pos.x, z: w.pos.z, vx, vz });
      // will laufen, kommt aber nicht voran
      if (w.v > w.vg * 0.6) {
        laeufe++;
        if (Math.hypot(vx, vz) < w.v * 0.25) steckt++;
      }
      const melde = (sorte, wer, X) => {
        // mindestens zwei Hautpunkte, damit eine Rasterzelle allein nicht zählt
        if (X.length < 2) return;
        X.sort((p, q) => q[0] - p[0]);
        const [t, i] = X[1],
          p = s.H.P[i];
        arg = 1;
        merke(sorte, W.wesen.indexOf(w) + '|' + wer, t, p.teil, () => `${W.zeit.toFixed(1)}s ${w.nenn()} (${w.zustand}${w.aufgabe ? ' ' + w.aufgabe.art : ''}${w.grast ? ' grast' : ''}${w.liegt ? ' liegt' : ''}${w.phase ? ' ' + w.phase : ''} v ${w.v.toFixed(1)}) ${p.teil} ${p.kn} ${(t * 100) | 0}% (${(t * p.dick * w.s).toFixed(2)} m) in ${sorte} ${wer} bei ${s.X[i * 3].toFixed(1)}/${s.X[i * 3 + 1].toFixed(1)}/${s.X[i * 3 + 2].toFixed(1)}`, da);
      };
      for (const [k, e] of fest.entries()) {
        if (Math.hypot(e.c[0] - c[0], e.c[1] - c[1], e.c[2] - c[2]) > e.r + r) continue;
        const X = [],
          G = steine.get(e.geo);
        for (let i = 0; i < s.H.P.length; i++) {
          const x = s.X[i * 3],
            y = s.X[i * 3 + 1],
            z = s.X[i * 3 + 2];
          if (Math.hypot(e.c[0] - x, e.c[1] - y, e.c[2] - z) > e.r) continue;
          const q = mal(e.inv, x, y, z),
            t = G.tief(q[0], q[1], q[2]) * e.sk;
          if (t > 0) {
            const a = t / (s.H.P[i].dick * w.s);
            if (a > schwelle) X.push([a, i]);
          }
        }
        // Kiesel, über die man hinwegsteigt, getrennt zählen
        const klein = W.raum === 'wasser' ? e.gr < w.L * 0.06 : e.oben < w.h * 0.06;
        melde(e.art + (klein ? ' (klein)' : ''), k + ` (${e.oben.toFixed(2)} hoch)`, X);
      }
      // Boden: an Land ohne Füße, denn die stehen darauf
      {
        const X = [],
          h = (x, z) => (W.raum === 'wasser' ? u.hoehe(x, z) : W.grund(x, z));
        for (let i = 0; i < s.H.P.length; i++) {
          const p = s.H.P[i];
          if (W.raum !== 'wasser' && (p.teil === 'bein' || p.teil === 'fluegel' || w.liegt || w.art.art === 'schlange')) continue;
          const t = (h(s.X[i * 3], s.X[i * 3 + 2]) - s.X[i * 3 + 1]) / (p.dick * w.s);
          if (t > schwelle * 1.5) X.push([t, i]);
        }
        melde('boden', '', X);
      }
      for (const o of S) {
        if (o === s || [0, 1, 2].some(a => s.lo[a] > o.hi[a] || o.lo[a] > s.hi[a])) continue;
        const X = [];
        for (let i = 0; i < s.H.P.length; i++) {
          const x = s.X[i * 3],
            y = s.X[i * 3 + 1],
            z = s.X[i * 3 + 2];
          if (x < o.lo[0] || x > o.hi[0] || y < o.lo[1] || y > o.hi[1] || z < o.lo[2] || z > o.hi[2]) continue;
          const t = imTier(o, x, y, z) / (s.H.P[i].dick * w.s);
          if (t > schwelle) X.push([t, i]);
        }
        const p = o.w,
          biss = (w.opfer === p && w.zustand === 'jagen') || (p.opfer === w && p.zustand === 'jagen') || (w.zustand === 'wehren' && w.feind === p) || (p.zustand === 'wehren' && p.feind === w);
        melde(biss ? 'biss' : 'tier', p.nenn() + '/' + p.zustand, X);
      }
    }
    for (const k of [...offen.keys()]) if (!da.has(k)) offen.delete(k);
    bilder++;
    schlecht += arg;
  }
  const n = bilder * W.wesen.length;
  return {
    tiere: W.wesen.length,
    ort: u.name,
    R: +W.R.toFixed(1),
    ms: +(rechen / bilder).toFixed(2),
    'zitter %': +((zitter / n) * 100).toFixed(2),
    'steckt %': +((steckt / Math.max(1, laeufe)) * 100).toFixed(2),
    'bilder %': +((schlecht / bilder) * 100).toFixed(1),
    sorten: Object.fromEntries(Object.entries(zaehl).map(([k, z]) => [k, `${((z.n / n) * 100).toFixed(2)} % max ${z.max.toFixed(2)} lang ${(z.lang * dt).toFixed(1)}s`])),
    teile: Object.entries(teile)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 9)
      .map(([k, z]) => `${k} ${((z / n) * 100).toFixed(2)}`)
      .join(', '),
    bsp: bsp.filter((_, i) => i % Math.max(1, Math.ceil(bsp.length / beispiele)) === 0),
  };
}
window.haut = miss;
// Selbsttest: Volumen der Raster, Zahl der Hautpunkte, Zahl der festen Dinge
window.hautPruef = async ids => {
  await window.__pk.zeigeWelt(ids);
  cancelAnimationFrame(window.__pk._raf);
  const W = window.__pk.welt,
    F = umgebung(window.__pk.umgebung, W);
  return {
    tiere: Object.fromEntries(W.wesen.map(w => [w.nenn(), (H => [H.P.length, +(H.G.innen * H.G.g ** 3).toFixed(3) + ' m³', w.art.masse + ' kg', H.P.map(p => +p.dick.toFixed(2)).sort((a, b) => a - b).filter((_, i, a) => i % ((a.length / 6) | 0) === 0).join(' ')])(haut(w))])),
    fest: Object.entries(F.reduce((o, e) => ((o[e.art] = o[e.art] || []).push(+e.oben.toFixed(2)), o), {})).map(([k, l]) => k + ': ' + l.length + ' Höhen ' + l.sort((a, b) => b - a).slice(0, 14).join(' ')),
    voll: [...steine.values()].map(g => +((g.innen * g.g ** 3) / ((g.hi[0] - g.lo[0]) * (g.hi[1] - g.lo[1]) * (g.hi[2] - g.lo[2]))).toFixed(2)).join(' '),
    kreise: W.hindernisse.length,
    hueft: W.wesen.map(w => +w.h.toFixed(2)).join(' '),
  };
};
// Decken die Kugeln aus koerper.js die Haut? Anteil der Hautpunkte, die weiter als ein Fünftel Kugel draußen liegen, und Kugeln, die weit überstehen
window.kugeln = async id => {
  await window.__pk.zeigeWelt([id]);
  cancelAnimationFrame(window.__pk._raf);
  const W = window.__pk.welt,
    w = W.wesen[0];
  for (let i = 0; i < 40; i++) W.update(1 / 30);
  W.koerper.lies(w);
  const H = haut(w),
    s = stand(w, H),
    aus = {},
    alle = {},
    luft = w.kp.map(() => 9);
  H.P.forEach((p, i) => {
    let d = 9e9;
    w.kp.forEach((k, j) => {
      const e = Math.hypot(k.x - s.X[i * 3], k.y - s.X[i * 3 + 1], k.z - s.X[i * 3 + 2]) - k.r;
      d = Math.min(d, e / w.L);
      luft[j] = Math.min(luft[j], Math.abs(e) / k.r);
    });
    alle[p.teil] = (alle[p.teil] || 0) + 1;
    if (d > 0.015) aus[p.teil] = (aus[p.teil] || 0) + 1;
  });
  return `${id}: ${w.kp.length} Kugeln, kr ${(w.kr / w.L).toFixed(2)} L, draußen ` + Object.entries(alle).map(([k, n]) => `${k} ${(((aus[k] || 0) / n) * 100) | 0}%`).join(' ') + ' r ' + w.kp.map(k => (k.r / w.L).toFixed(3)).join(' ');
};
