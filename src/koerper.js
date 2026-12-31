// Feste Körper: Jedes Tier besteht für Zusammenstöße aus Kugeln entlang seiner Knochen, vom Maul bis zur Schwanzspitze.
// Wie dick jede Kugel ist, wird an der Haut des Modells gemessen. Der Rumpf reicht bis zum Boden (Beine), Hals und Schwanz nicht.
import * as THREE from 'three';
import { bodennah } from './verhalten.js';
import { drin, richtung } from './fest.js';
const v = new THREE.Vector3(),
  kl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  RUMPF = 0,
  HALS = 1,
  SCHWANZ = 2,
  BEIN = 3,
  FLUEGEL = 4;

// Welcher Teil des Körpers? Helfer (Muskeln, Atem, Lider, Kiefer) zählen zu dem Knochen, an dem sie sitzen
const REIHEN = [
  // [Name, Körperteil]
  [/^b\d/, RUMPF], // die ersten fünf in Scheiben, der Rest in Stücken
  [/^h\d/, HALS],
  [/^kopf/, HALS],
  [/^t\d/, HALS],
  [/^s\d/, SCHWANZ],
  [/^hintenL/, BEIN], [/^hintenR/, BEIN], [/^vornL/, BEIN], [/^vornR/, BEIN],
  [/^armL/, BEIN], [/^armR/, BEIN], [/^flugL/, FLUEGEL], [/^flugR/, FLUEGEL],
  [/^fvL/, FLUEGEL], [/^fvR/, FLUEGEL], [/^fhL/, FLUEGEL], [/^fhR/, FLUEGEL], [/^sfl/, SCHWANZ],
];
// Kugeln, die den Körper ausfüllen: Die Haut wird je Knochenstück vermessen, lange Stücke bekommen mehrere Kugeln. Einmal je Modell, in Ruhehaltung
function huelle(bw, wurzel) {
  const netze = [];
  wurzel.traverse(o => o.isSkinnedMesh && o.userData.ruhe && netze.push(o));
  const lager = netze[0]?.geometry.userData;
  if (lager?.huelle) return lager.huelle;
  const wo = new Map(), // Knochen → [Reihe, Knochennummer]
    ort = i => {
      if (wo.has(i)) return wo.get(i);
      const j = bw.k[i],
        n = j.n;
      let q = null;
      const bein = /^(mus|zeh)([HV])([LR])/.exec(n);
      if (bein) {
        const k = bw.i[(bein[2] === 'H' ? 'hinten' : 'vorn') + bein[3] + (bein[1] === 'mus' ? 0 : 3)];
        if (k !== undefined) q = ort(k);
      } else if (/^(atem|jig(Bauch|Brust|Schulter|Nacken|Keule))/.test(n)) q = ort(bw.rumpf.reduce((m, k) => (Math.abs(bw.k[k].r.z - j.r.z) < Math.abs(bw.k[m].r.z - j.r.z) ? k : m)));
      if (!q) {
        const r = REIHEN.findIndex(e => e[0].test(n));
        q = r >= 0 ? [r, i] : j.p >= 0 ? ort(j.p) : [0, i];
      }
      wo.set(i, q);
      return q;
    },
    X = new Map(); // Knochen → Hautpunkte
  for (const n of netze) {
    const P = n.geometry.attributes.position,
      J = n.geometry.attributes.skinIndex,
      W = n.geometry.attributes.skinWeight,
      zu = n.skeleton.bones.map(b => (bw.i[b.name] === undefined ? null : ort(bw.i[b.name]))),
      st = Math.max(1, (P.count / 9000) | 0);
    for (let i = 0; i < P.count; i += st) {
      let b = -1,
        g = 0;
      for (let c = 0; c < 4; c++) if (W.getComponent(i, c) > g) ((g = W.getComponent(i, c)), (b = J.getComponent(i, c)));
      const q = zu[b];
      if (!q) continue;
      if (!X.has(q[1])) X.set(q[1], []);
      v.fromBufferAttribute(P, i).applyMatrix4(n.userData.ruhe);
      X.get(q[1]).push([v.x, v.y, v.z]);
    }
  }
  const aus = [],
    L = Math.max(bw.L, bw.H * 2),
    pro = (l, a) => l[Math.min(l.length - 1, (l.length * a) | 0)],
    lege = (knochen, p, r, art) => {
      const weit = k => Math.hypot(bw.k[k].r.x - p[0], bw.k[k].r.y - p[1], bw.k[k].r.z - p[2]),
        i = knochen.reduce((b, k) => (weit(k) < weit(b) ? k : b)),
        e = bw.k[i].r;
      aus.push({ i, o: new THREE.Vector3(p[0] - e.x, p[1] - e.y, p[2] - e.z), r, art, kopf: bw.k[i].n.startsWith('kopf') });
    },
    // Rumpf, Hals, Kopf und Schwanz: in Scheiben entlang der Wirbel, jede Scheibe eine Kugel, hohe oder breite Scheiben mehrere
    scheiben = (art, l) => {
      const D = l.map((i, k) => {
          const a = bw.k[l[Math.max(0, k - 1)]].r,
            b = bw.k[l[Math.min(l.length - 1, k + 1)]].r,
            d = new THREE.Vector3().subVectors(b, a).setX(0);
          return d.length() > 1e-6 ? d.normalize() : d.set(0, 0, art === SCHWANZ ? -1 : 1);
        }),
        S = [0],
        T = [];
      for (let k = 1; k < l.length; k++) S[k] = S[k - 1] + bw.k[l[k]].r.distanceTo(bw.k[l[k - 1]].r);
      l.forEach((i, k) => {
        const e = bw.k[i].r,
          d = D[k];
        for (const q of X.get(i) || []) {
          const y = q[1] - e.y,
            z = q[2] - e.z;
          T.push([S[k] + y * d.y + z * d.z, q[0], y * d.z - z * d.y, k]);
        }
      });
      if (T.length < 8) return;
      T.sort((a, b) => a[0] - b[0]);
      const ende = T[(T.length * 0.995) | 0][0];
      let i0 = 0;
      for (let s = T[(T.length * 0.005) | 0][0], n = 0; s < ende && n < 60; n++) {
        let st = L * 0.036,
          m;
        for (let v = 0; v < 3; v++) {
          let i1 = i0;
          while (i1 < T.length && (T[i1][0] < s + st || i1 - i0 < 8)) i1++;
          const Q = T.slice(i0, i1),
            x = Q.map(q => q[1]).sort((a, b) => a - b),
            u = Q.map(q => q[2]).sort((a, b) => a - b);
          m = { i1, x: (pro(x, 0.03) + pro(x, 0.97)) / 2, X: (pro(x, 0.97) - pro(x, 0.03)) / 2, u: (pro(u, 0.03) + pro(u, 0.97)) / 2, U: (pro(u, 0.97) - pro(u, 0.03)) / 2, k: Q[Q.length >> 1][3] };
          const r = Math.min(m.X, m.U);
          if (st >= r) break;
          st = r * 1.05;
        }
        const t = Math.min(s + st / 2, ende),
          hoch = m.U > m.X,
          [k0, g0] = hoch ? [m.X, m.U] : [m.U, m.X],
          r = kl(g0 < k0 * 1.35 ? (g0 + k0) / 2 : Math.max(k0 * 1.08, g0 * 0.4), L * 0.005, L * 0.32),
          z = g0 < k0 * 1.35 ? 1 : Math.min(3, 1 + Math.ceil((g0 - r) / (r * 0.8))),
          e = bw.k[l[m.k]].r,
          d = D[m.k];
        for (let j = 0; j < z; j++) {
          const q = z > 1 ? ((2 * j) / (z - 1) - 1) * Math.max(0, g0 - r) : 0,
            x = m.x + (hoch ? 0 : q),
            u = m.u + (hoch ? q : 0),
            a = t - S[m.k];
          lege(l, [x, e.y + d.y * a + d.z * u, e.z + d.z * a - d.y * u], r, art);
        }
        i0 = m.i1;
        s += st;
      }
    },
    // Beine, Arme, Flossen, Flügel: Hauptrichtung, Breite, Höhe, dann Kugeln der Länge nach
    fuelle = (art, knochen, Q) => {
      if (Q.length < 8) return;
      const m = [0, 1, 2].map(a => Q.reduce((s, q) => s + q[a], 0) / Q.length),
        achse = quer => {
          let d = quer ? [0.31, 0.52, 0.8] : [0.2, 0.3, 0.93];
          for (let n = 0; n < 14; n++) {
            const e = [0, 0, 0];
            for (const q of Q) {
              const x = q[0] - m[0],
                y = q[1] - m[1],
                z = q[2] - m[2],
                k = quer ? x * quer[0] + y * quer[1] + z * quer[2] : 0,
                X = x - (quer ? quer[0] * k : 0),
                Y = y - (quer ? quer[1] * k : 0),
                Z = z - (quer ? quer[2] * k : 0),
                s = X * d[0] + Y * d[1] + Z * d[2];
              e[0] += X * s;
              e[1] += Y * s;
              e[2] += Z * s;
            }
            const l = Math.hypot(...e) || 1;
            d = e.map(c => c / l);
          }
          return d;
        },
        d1 = achse(),
        d2 = achse(d1),
        d3 = [d1[1] * d2[2] - d1[2] * d2[1], d1[2] * d2[0] - d1[0] * d2[2], d1[0] * d2[1] - d1[1] * d2[0]],
        [A, B, C] = [d1, d2, d3].map(d => {
          const l = Q.map(q => (q[0] - m[0]) * d[0] + (q[1] - m[1]) * d[1] + (q[2] - m[2]) * d[2]).sort((a, b) => a - b),
            u = pro(l, 0.03),
            o = pro(l, 0.97);
          return [(u + o) / 2, (o - u) / 2];
        }),
        // Flaches (Flossen, Platten) bekommt kleinere Kugeln, damit sie nicht weit überstehen
        r = kl(C[1] < B[1] * 0.5 ? Math.max(C[1], B[1] * 0.55) : (B[1] + C[1]) / 2, L * 0.005, L * 0.17),
        lang = Math.max(0, A[1] - r),
        n = Math.min(3, 1 + Math.round(lang / (r * 1.1))),
        breit = B[1] > r * 1.6 && n < 4 ? [-1, 1] : [0];
      for (let k = 0; k < n; k++)
        for (const s of breit) {
          const t = A[0] + (n > 1 ? ((2 * k) / (n - 1) - 1) * lang : 0),
            q = B[0] + s * (B[1] - r),
            p = [0, 1, 2].map(a => m[a] + d1[a] * t + d2[a] * q + d3[a] * C[0]);
          lege(knochen, p, r, art);
        }
    };
  REIHEN.forEach(([, art], nr) => {
    const l = [...wo].filter(([i, q]) => q[0] === nr && q[1] === i && X.has(i)).map(e => e[0]);
    l.sort((a, b) => a - b);
    if (nr < 5) scheiben(art, l);
    else for (const i of l) fuelle(art, [i], X.get(i));
  });
  // Was ganz in einer anderen Kugel liegt, fällt weg
  const pos = e => v.copy(bw.k[e.i].r).add(e.o).clone();
  aus.sort((a, b) => b.r - a.r);
  const bleibt = [];
  for (const e of aus) if (!bleibt.some(f => pos(e).distanceTo(pos(f)) + e.r * 0.45 < f.r)) bleibt.push(e);
  // Benachbarte Kugeln bilden Gruppen: Erst wenn sich zwei Gruppen nahe kommen, werden die Kugeln verglichen
  const reihe = e => wo.get(e.i)[0],
    G = [];
  for (let nr = 0; nr < REIHEN.length; nr++) {
    const l = bleibt.filter(e => reihe(e) === nr).sort((a, b) => pos(a).z - pos(b).z);
    for (let i = 0; i < l.length; i += 7) G.push(l.slice(i, i + 7));
  }
  if (lager) lager.huelle = G;
  return G;
}
export function baueKoerper(w) {
  const land = w.art.raum !== 'wasser';
  // An Land steht der Rumpf als Säule bis zum Boden, im Wasser ist alles nur Kugel
  // Junge haben einen größeren Kopf: Alles, was am Kopf hängt, wächst mit
  const k = w.bw.k,
    gross = (w.kopfS = k[w.bw.kopf]?.b.scale.x || 1),
    amKopf = i => i === w.bw.kopf || (i >= 0 && k[i].p >= 0 && amKopf(k[i].p)),
    kugel = e => ({ i: e.i, o: e.o, r: e.r * w.s * (amKopf(e.i) ? gross : 1), gross: gross !== 1 && amKopf(e.i), kopf: e.kopf, art: !land && e.art === RUMPF ? HALS : e.art, x: 0, y: 0, z: 0 });
  w.kg = huelle(w.bw, w.obj).map(l => ({ l: l.map(kugel), x: 0, y: 0, z: 0, r: 0, art: 0 }));
  for (const g of w.kg) {
    if (w.art.art === 'mensch') for (const p of g.l) p.art = p.art === BEIN || p.art === FLUEGEL ? BEIN : RUMPF;
    g.art = g.l[0].art;
  }
  w.kp = w.kg.flatMap(g => g.l);
}
export function lies(w) {
  const b = w.bw,
    S = Math.sin(w.gier),
    C = Math.cos(w.gier),
    h = w.pos.y + (w.yo || 0) + (w.sprungH || 0);
  let m = 0;
  for (const g of w.kg) {
    let sx = 0,
      sy = 0,
      sz = 0,
      r = 0;
    for (const p of g.l) {
      const j = b.k[p.i],
        q = v.copy(p.o).applyQuaternion(j.mq).add(j.mp);
      if (p.gross) q.sub(b.k[b.kopf].mp).multiplyScalar(w.kopfS).add(b.k[b.kopf].mp);
      const x = q.x * w.s,
        z = q.z * w.s;
      p.x = w.pos.x + x * C + z * S;
      p.z = w.pos.z + z * C - x * S;
      p.y = h + q.y * w.s;
      sx += p.x;
      sy += p.y;
      sz += p.z;
      m = Math.max(m, Math.hypot(x, z) + p.r);
    }
    const n = g.l.length;
    g.x = sx / n;
    g.y = sy / n;
    g.z = sz / n;
    for (const p of g.l) r = Math.max(r, Math.hypot(p.x - g.x, p.y - g.y, p.z - g.z) + p.r);
    g.r = r;
  }
  w.kr = m;
}
// Nach Schieben und Drehen die Kugeln mitnehmen, ohne alle Knochen neu zu rechnen
function mit(w, dx, dy, dz, dg) {
  const S = Math.sin(dg),
    C = Math.cos(dg),
    x0 = w.pos.x,
    z0 = w.pos.z,
    um = p => {
      const x = p.x - x0,
        z = p.z - z0;
      p.x = x0 + x * C + z * S + dx;
      p.z = z0 + z * C - x * S + dz;
      p.y += dy;
    };
  for (const g of w.kg) {
    um(g);
    for (const p of g.l) um(p);
  }
  w.pos.x += dx;
  w.pos.y += dy;
  w.pos.z += dz;
  w.gier += dg;
}
const vorrang = w => {
  const f = w.zustand === 'futter' && w.happen;
  if (!f || f.weg) return 0;
  const d = w.pos.distanceTo(f.pos);
  return w.welt.wesen.every(o => o === w || o.zustand !== 'futter' || o.happen !== f || o.pos.distanceTo(f.pos) >= d) ? 1 : 0;
};
const kampf = (a, b) => a.opfer === b || b.opfer === a || (a.zustand === 'wehren' && a.feind === b) || (b.zustand === 'wehren' && b.feind === a);
// Wie tief stecken zwei Kugeln ineinander? Rümpfe am Boden zählen als Säulen
let rand = 0; // Beim Trennen halten alle etwas Abstand, damit man Berührungen gar nicht erst sieht
function tief(a, p, b, q, wasser, eng) {
  const x = p.x - q.x,
    z = p.z - q.z,
    s = p.r + q.r - eng + rand * (Math.min(p.r, q.r) * 0.25 + Math.min(a.L, b.L) * 0.012),
    f = x * x + z * z;
  if (f >= s * s) return 0;
  let y = p.y - q.y;
  if (!wasser && ((p.art === RUMPF && a.amBoden && y > 0) || (q.art === RUMPF && b.amBoden && y < 0))) y = 0;
  const e = f + y * y;
  return e < s * s ? s - Math.sqrt(e) : 0;
}
// Die tiefste Berührung zweier Tiere. Ergebnis: Tiefe im Verhältnis zur kleineren Kugel; die Kugeln selbst stehen in treff
const treff = { p: null, q: null, t: 0 };
export function paar(a, b, wasser, tu) {
  treff.t = 0;
  if (Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) > (a.kr + b.kr) * 1.04) return 0;
  const k = kampf(a, b);
  if (k && (a.sprung || b.sprung)) return 0;
  // Beim Biss darf nur die Schnauze des Angreifers ein Stück hinein
  const ka = k && b.opfer !== a,
    kb = k && a.opfer !== b,
    luft = rand * Math.min(a.L, b.L) * 0.012;
  let m = 0;
  for (const g of a.kg) {
    if (Math.hypot(g.x - b.pos.x, g.z - b.pos.z) > b.kr + g.r * 1.25 + luft) continue;
    for (const f of b.kg) {
      const s = (g.r + f.r) * (1 + rand * 0.12) + luft,
        dx = g.x - f.x,
        dz = g.z - f.z,
        dy = g.art === RUMPF || f.art === RUMPF ? 0 : g.y - f.y;
      if (dx * dx + dy * dy + dz * dz > s * s) continue;
      for (const p of g.l)
        for (const q of f.l) {
          const t = tief(a, p, b, q, wasser, (ka && p.kopf) || (kb && q.kopf) ? Math.min(p.r, q.r) * 0.7 : 0);
          if (t > 0) {
            tu?.(p, q, t);
            m = Math.max(m, t / Math.min(p.r, q.r));
            if (t > treff.t) ((treff.t = t), (treff.p = p), (treff.q = q));
          }
        }
    }
  }
  return m;
}
export function ragt(w, h, p, wasser) {
  // Der Rumpf reicht an Land bis zum Boden, alles andere zählt auf seiner Höhe
  return drin(h, p.x, p.art === RUMPF && !wasser && w.amBoden ? h.u : p.y - p.r * 0.7, p.z, p.r * 0.95);
}
// Darüber steigt das Tier einfach hinweg
export const niedrig = (w, h) => h.h < w.h * (w.boden ? 0.45 : 0.07) || (w.sprung && h.h < w.h * 0.75);
// Meeresgrund als Raster: spart im Spiel tausende Rauschwerte je Bild
function grund(M, x, z) {
  const n = 128,
    W = M.R * 1.5;
  let G = M._grund;
  if (!G) {
    G = M._grund = new Float32Array((n + 1) * (n + 1));
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) G[j * (n + 1) + i] = M.hoehe((i / n) * 2 * W - W, (j / n) * 2 * W - W);
  }
  const u = kl(((x + W) / (2 * W)) * n, 0, n - 0.001),
    t = kl(((z + W) / (2 * W)) * n, 0, n - 0.001),
    i = u | 0,
    j = t | 0,
    a = u - i,
    b = t - j,
    k = j * (n + 1) + i;
  return (G[k] * (1 - a) + G[k + 1] * a) * (1 - b) + (G[k + n + 1] * (1 - a) + G[k + n + 2] * a) * b;
}

// Schiebt und dreht w an der Kugel p in Richtung n um höchstens t. Zählt mit, wie viel sich das Tier in diesem Bild noch bewegen darf
function druck(w, p, nx, ny, nz, t, dt, anfang) {
  const lx = p.x - w.pos.x,
    lz = p.z - w.pos.z,
    quer = lz * nx - lx * nz,
    q2 = lx * lx + lz * lz,
    hebel = quer / (q2 + w.L * w.L * 0.06);
  w.enge = Math.max(w.enge, t / p.r);
  let g = hebel * t * 0.8,
    s = t / (1 + Math.abs(hebel) * Math.sqrt(q2) * 0.8);
  if (anfang) {
    g = kl(g, -0.2, 0.2);
  } else {
    const f = 1 - Math.exp(-22 * dt),
      gm = Math.max(0, w.wmax * 1.3 * dt - w.gdreh);
    g = kl(g * f, -gm, gm);
    w.gdreh += Math.abs(g);
    s = Math.min(s * f, w.weg);
    w.weg -= s;
    // Hals und Schwanz biegen sich zur freien Seite weg
    if (p.art === HALS || p.art === SCHWANZ) {
      const b = kl(((quer * t) / (q2 + w.L * w.L * 0.02)) * 15 * dt, -2.2 * dt, 2.2 * dt);
      if (p.art === SCHWANZ) w.z.biegS = kl((w.z.biegS || 0) + b, -0.75, 0.75);
      else w.z.biegH = kl((w.z.biegH || 0) + b, -0.6, 0.6);
    }
    // Wer hineinläuft, bremst
    const v = Math.sin(w.gier) * nx + Math.cos(w.gier) * nz;
    if (v < -0.2 && w.v > 0) w.v *= Math.exp(v * 8 * dt);
    // und dreht nicht weiter hinein
    if (w.w * quer < 0) w.w *= Math.exp(-10 * dt);
  }
  mit(w, nx * s, w.boden ? 0 : ny * s, nz * s, g);
}
// Löst Überschneidungen: schieben und wegdrehen, der Schwerere bleibt eher stehen. anfang = sofort und ganz (beim Aufstellen)
export function trenne(W, dt, anfang) {
  const L = W.wesen,
    wasser = W.raum === 'wasser',
    M = W.meer;
  for (const w of L) {
    if (!w.kp) baueKoerper(w);
    lies(w);
    w.enge = w.gdreh = 0;
    w.klemmt = Math.max(0, (w.klemmt || 0) - dt);
    w.weg = Math.max(w.vg, Math.abs(w.v)) * 1.6 * dt; // so schnell, wie das Tier selbst ausweichen könnte
    w.z.biegS = (w.z.biegS || 0) * Math.exp(-0.9 * dt);
    w.z.biegH = (w.z.biegH || 0) * Math.exp(-0.9 * dt);
  }
  for (let runde = 0; runde < (anfang ? 1 : 3); runde++) {
    let was = 0;
    for (let i = 0; i < L.length; i++)
      for (let j = i + 1; j < L.length; j++) {
        const a = L[i],
          b = L[j];
        rand = 1;
        paar(a, b, wasser);
        rand = 0;
        const T = treff.t,
          P = treff.p,
          Q = treff.q;
        if (!T) continue;
        was = 1;
        let x = P.x - Q.x,
          y = wasser || (!a.amBoden && !b.amBoden) ? P.y - Q.y : 0,
          z = P.z - Q.z,
          l = Math.hypot(x, y, z);
        // Genau übereinander: über die Körpermitten auseinander
        if (l < (P.r + Q.r) * 0.25) {
          x = a.pos.x - b.pos.x + 0.001;
          y = 0;
          z = a.pos.z - b.pos.z;
          l = Math.hypot(x, z) || 1;
        }
        const ma = a.masse * (a.liegt || vorrang(a) ? 20 : 1),
          mb = b.masse * (b.liegt || vorrang(b) ? 20 : 1),
          fa = kl(mb / (ma + mb), 0.04, 0.96);
        // Wer angerannt kommt, schiebt: Der andere darf so schnell weichen, wie er gedrängt wird
        if (!anfang && !runde) {
          a.weg += Math.abs(b.v) * 0.5 * dt;
          b.weg += Math.abs(a.v) * 0.5 * dt;
        }
        druck(a, P, x / l, y / l, z / l, T * fa, dt, anfang);
        druck(b, Q, -x / l, -y / l, -z / l, T * (1 - fa), dt, anfang);
      }
    for (const w of L) {
      if (w.luft > 0.5 && !wasser) continue;
      // Felsen, Stämme und Bäume geben nicht nach
      for (const h of W.hindernisse) {
        if (Math.hypot(h.x - w.pos.x, h.z - w.pos.z) > h.r + w.kr || ((!wasser || w.boden) && niedrig(w, h))) continue;
        let T = 0,
          P,
          nx = 0,
          nz = 0;
        for (const g of w.kg) {
          if (Math.hypot(g.x - h.x, g.z - h.z) > g.r + h.r) continue;
          for (const p of g.l) {
            const t = ragt(w, h, p, wasser);
            if (t > T) ((T = t), (P = p), (nx = richtung.x), (nz = richtung.z));
          }
        }
        if (!T) continue;
        was = 1;
        if (!runde && !anfang && T > P.r * 0.08) {
          // merken, wo es klemmt: Das Verhalten sucht sich dann einen Weg außen herum
          w.klemmt = Math.min(3, (w.klemmt || 0) + dt * 2);
          (w.wand ||= { x: 0, z: 0 }).x = nx;
          w.wand.z = nz;
        }
        const drueber = h.o - (P.y - P.r);
        if (wasser && !w.boden && drueber < T * 1.5) {
          // knapp unter der Kante: darüber hinweg
          const s = anfang ? drueber : Math.min(drueber * (1 - Math.exp(-12 * dt)), Math.max(w.vg, w.v * 0.7) * dt);
          mit(w, 0, s, 0, 0);
          w.vy = Math.max(w.vy, 0);
        } else {
          if (!anfang) w.weg = Math.max(w.weg, w.vg * 0.6 * dt); // ein Fels weicht nie, also muss das Tier
          druck(w, P, nx, 0, nz, T, dt, anfang);
          if (wasser && !w.boden && !anfang) mit(w, 0, Math.min(drueber, w.vg * 0.3 * dt), 0, 0);
        }
      }
      // Im Meer: Kopf, Flossen und Schwanz bleiben über dem Grund
      if (M && !w.boden) {
        let t = 0,
          P;
        const nah = bodennah(w.art) ? 0.25 : 0.95;
        for (const p of w.kp) {
          const q = grund(M, p.x, p.z) + p.r * nah - p.y;
          if (q > t) ((t = q), (P = p));
        }
        if (t > 0) {
          const e = w.L * 0.06,
            gx = (grund(M, P.x + e, P.z) - grund(M, P.x - e, P.z)) / (2 * e),
            gz = (grund(M, P.x, P.z + e) - grund(M, P.x, P.z - e)) / (2 * e),
            g = Math.hypot(gx, gz);
          w.vy = Math.max(w.vy, 0);
          mit(w, 0, t * (anfang ? 1 : 1 - Math.exp(-14 * dt)), 0, 0);
          // am Steilhang auch zur Seite weg
          if (g > 0.7) druck(w, P, -gx / g, 0, -gz / g, Math.min(t / g, w.L * 0.2), dt, anfang);
        }
      }
    }
    if (!was) break;
  }
}
// Vorausschauen: Wo bin ich gleich, und ist dort schon jemand? Lenkt dx zur freien Seite und liefert, wie schnell es noch gehen darf
export function vorsicht(w, dx) {
  const W = w.welt;
  if (!w.kp || !w.kr) return 1;
  let tempo = 1;
  const S = Math.sin(w.gier),
    C = Math.cos(w.gier),
    v = Math.max(Math.abs(w.v), w.vg * 0.5),
    weit = v * 1.3 + w.L * 0.12,
    wasser = W.raum === 'wasser';
  // Wer dem Futter am nächsten ist, hat Vorrang und lässt sich nicht abdrängen
  const erster = !!vorrang(w);
  for (const o of W.wesen) {
    if (o === w || !o.kp || o === w.opfer || kampf(w, o)) continue;
    if (!wasser && w.amBoden !== o.amBoden) continue;
    if (Math.hypot(o.pos.x - w.pos.x, o.pos.z - w.pos.z) > w.kr + o.kr + weit) continue;
    let T = 0,
      nx = 0,
      nz = 0,
      ny = 0,
      vorn = 0;
    // andere bewegen sich mit
    const ox = (Math.sin(o.gier) * o.v - S * w.v) * 0.7,
      oz = (Math.cos(o.gier) * o.v - C * w.v) * 0.7;
    for (const g of w.kg)
      for (const f of o.kg) {
        const x0 = g.x - f.x,
          z0 = g.z - f.z,
          s = g.r + f.r + w.L * 0.09;
        // jetzt oder gleich: nächster Punkt auf dem Weg von x0,z0 nach x0-ox,z0-oz
        const l = ox * ox + oz * oz,
          u0 = l > 1e-9 ? kl((x0 * ox + z0 * oz) / l) : 0;
        if ((x0 - ox * u0) ** 2 + (z0 - oz * u0) ** 2 > s * s) continue;
        for (let i = 0; i < g.l.length; i += 2) {
          const p = g.l[i];
          for (let k = 0; k < f.l.length; k += 2) {
            const q = f.l[k],
              y = !wasser && (p.art === RUMPF || q.art === RUMPF) ? 0 : p.y - q.y,
              m = p.r + q.r + w.L * 0.09;
            for (let u = 0; u < 2; u++) {
              const x = p.x - q.x - ox * u,
                z = p.z - q.z - oz * u,
                e2 = x * x + y * y + z * z;
              if (e2 >= m * m) continue;
              const e = Math.sqrt(e2),
                t = (m - e) / m;
              if (t > T) {
                T = t;
                nx = x / (e || 1);
                nz = z / (e || 1);
                ny = y / (e || 1);
                vorn = (q.x - w.pos.x) * S + (q.z - w.pos.z) * C;
              }
            }
          }
        }
      }
    if (T <= 0) continue;
    // seitlich vorbei, nicht nur zurück
    const s = Math.sign(-nz * S + nx * C) || 1,
      g = kl(o.masse / (w.masse + 1), 0.35, 1.8) * (erster ? 0.7 : 2.6) * T;
    dx.x += (nx + C * s * 0.7) * g;
    dx.z += (nz - S * s * 0.7) * g;
    if (wasser) dx.y += ny * g;
    if (vorn > 0 && !erster && w.zustand !== 'flucht') tempo = Math.min(tempo, 1 - 0.8 * kl(T * 1.6) * kl(o.masse / w.masse, 0.2, 1));
  }
  return tempo;
}
