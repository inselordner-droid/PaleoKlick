// Bausteine der Meere: Schwämme, Korallen, Seelilien, Tang, Seegras, Muscheln, kleine Tiere. Alles gerechnet, keine Fremdmodelle.
// Jeder Baustein ist etwa 1 groß und steht mit dem Fuß auf y = 0. Attribut aW = wie stark er in der Strömung schwingt.
import * as THREE from 'three';
import { rau, rauBild, RAUBILD, bildTex } from './umgebung.js';
import { wind, durch } from './natur.js';
const PI = Math.PI,
  V = THREE.Vector3,
  mix = (a, b, t) => a + (b - a) * t,
  kl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  weich = (a, b, x) => {
    x = kl((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  };
export const zz = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const r3 = (x, y, z, f, s = 0) => (rau(x * f + s, y * f + s * 1.7) + rau(y * f + 9 + s, z * f + 3) + rau(z * f + s * 2.3, x * f + 17)) / 3;

export class Netz {
  constructor() {
    this.P = [];
    this.C = [];
    this.W = [];
    this.I = [];
  }
  punkt(x, y, z, c = 1, w = 0) {
    this.P.push(x, y, z);
    typeof c === 'number' ? this.C.push(c, c, c) : this.C.push(...c);
    this.W.push(w);
    return this.P.length / 3 - 1;
  }
  // Rohr entlang einer Kurve. prof = [Stelle 0–1, Radius, Helligkeit]; läuft die Stelle zurück, entsteht die Innenwand
  rohr(kurve, prof, seg = 12, beule = null, w = () => 0) {
    const a = new V(),
      b = new V(),
      t = new V(),
      u = new V(),
      v = new V();
    let vor = -1;
    for (const [q, r, c] of prof) {
      kurve(q, a);
      kurve(Math.min(1, q + 0.02), b);
      kurve(Math.max(0, q - 0.02), t);
      t.subVectors(b, t).normalize();
      u.set(Math.abs(t.x) > 0.9 ? 0 : 1, 0, Math.abs(t.x) > 0.9 ? 1 : 0).cross(t).normalize();
      v.crossVectors(t, u);
      const an = this.P.length / 3;
      for (let i = 0; i <= seg; i++) {
        const g = ((i % seg) / seg) * 2 * PI,
          k = r * (beule ? beule(q, g) : 1);
        this.punkt(a.x + (u.x * Math.cos(g) + v.x * Math.sin(g)) * k, a.y + (u.y * Math.cos(g) + v.y * Math.sin(g)) * k, a.z + (u.z * Math.cos(g) + v.z * Math.sin(g)) * k, c, w(q));
      }
      if (vor >= 0)
        for (let i = 0; i < seg; i++) this.I.push(vor + i, vor + i + 1, an + i, vor + i + 1, an + i + 1, an + i);
      vor = an;
    }
    return this;
  }
  // Band: flaches Blatt entlang einer Kurve
  band(kurve, breite, quer, n = 6, c = () => 1, w = () => 0) {
    const a = new V();
    let vor = -1;
    for (let i = 0; i <= n; i++) {
      const q = i / n,
        b = breite(q);
      kurve(q, a);
      const s = quer(q),
        k = this.punkt(a.x - s.x * b, a.y - s.y * b, a.z - s.z * b, c(q), w(q));
      this.punkt(a.x + s.x * b, a.y + s.y * b, a.z + s.z * b, c(q), w(q));
      if (vor >= 0) this.I.push(vor, vor + 1, k, vor + 1, k + 1, k);
      vor = k;
    }
    return this;
  }
  fertig(glatt = 1) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aW', new THREE.Float32BufferAttribute(this.W, 1));
    g.setIndex(this.I);
    g.computeVertexNormals();
    return g;
  }
}

// ---------- Festes ----------
// Verkrusteter Block: große Buckel, Löcher, feine Knollen – der Grundkörper jedes Riffs
export function kruste(s, fein = 34, flach = 0.62) {
  const g = new THREE.IcosahedronGeometry(1, fein),
    P = g.attributes.position,
    n = P.count,
    C = new Float32Array(n * 3),
    v = new V();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i).normalize();
    const { x, y, z } = v,
      a = r3(x, y, z, 1.5, s),
      b = 1 - Math.abs(r3(x, y, z, 3.4, s + 5) * 2 - 1),
      c = r3(x, y, z, 8, s + 2),
      d = r3(x, y, z, 19, s + 7),
      loch = weich(0.4, 0.3, r3(x, y, z, 4.6, s + 11)),
      e = fein > 20 ? r3(x, y, z, 37, s + 3) - 0.5 : 0,
      k = 0.42 + a * 0.75 + b * b * 0.24 + (c - 0.5) * 0.3 + (d - 0.5) * 0.17 + e * 0.07 - loch * 0.3;
    P.setXYZ(i, x * k, Math.max(-0.12, y * k * flach + 0.12), z * k);
    const h = kl(0.34 + b * 0.32 + (c - 0.4) * 0.9 + (d - 0.45) * 1.1 + e * 1.1 - loch * 0.6) * (0.55 + 0.45 * weich(-0.5, 0.6, y));
    C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = h;
  }
  const m = schweisse(g, C);
  m.setAttribute('aW', new THREE.BufferAttribute(new Float32Array(m.attributes.position.count), 1));
  return m;
}
// Gleiche Punkte zusammenlegen, damit die Oberfläche weich schattiert
function schweisse(g, C) {
  const P = g.attributes.position,
    M = new Map(),
    p = [],
    c = [],
    I = [];
  for (let i = 0; i < P.count; i++) {
    const k = `${Math.round(P.getX(i) * 4e3)},${Math.round(P.getY(i) * 4e3)},${Math.round(P.getZ(i) * 4e3)}`;
    let j = M.get(k);
    if (j === undefined) {
      M.set(k, (j = p.length / 3));
      p.push(P.getX(i), P.getY(i), P.getZ(i));
      c.push(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]);
    }
    I.push(j);
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  m.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  m.setIndex(I);
  m.computeVertexNormals();
  return m;
}
// Büschel aus Röhren: Schwämme (weit), Archaeocyathen (Kelche mit Rippen), Rudisten (dicke Kegel mit Deckel)
function buendel(s, { n, hoch, dick, weit = 1.15, rippen = 0, streu = 0.42, neig = 0.35, deckel = 0, knubbel = 0.2, seg = 14 }) {
  const N = new Netz(),
    z = zz(s * 977 + 13);
  for (let i = 0; i < n; i++) {
    const w = i * 2.4 + z(),
      d = Math.sqrt(i / n) * streu,
      x = Math.cos(w) * d,
      y = Math.sin(w) * d,
      h = hoch * (0.45 + z() * 0.65) * (1 - d * 0.5),
      r = dick * (0.7 + z() * 0.6),
      nx = Math.cos(w) * neig * (d / streu) + (z() - 0.5) * 0.25,
      nz = Math.sin(w) * neig * (d / streu) + (z() - 0.5) * 0.25,
      f = 0.8 + z() * 0.3,
      ph = z() * 9,
      kurve = (q, a) => a.set(x + nx * h * q * q, h * q - 0.04, y + nz * h * q * q),
      R = q => r * mix(0.62, weit, Math.pow(q, 0.8)),
      b = (q, g) => 1 + (rippen ? 0.07 * Math.cos(g * rippen) : 0) + (rau(g * 1.3 + ph, q * 5 + ph) - 0.5) * knubbel + (rau(g * 3.1 + ph, q * 13 + ph) - 0.5) * knubbel * 0.6,
      p = [];
    for (let k = 0; k <= 8; k++) p.push([k / 8, R(k / 8), f * mix(0.42, 1, k / 8)]);
    if (deckel) p.push([1, R(1) * 0.9, f * 0.7], [1, R(1) * 0.86, f * 0.5], [1, R(1) * 0.55, f * 0.95], [1, 0.001, f * 0.9]);
    else p.push([0.99, R(1) * 0.82, f * 1.05], [0.9, R(0.9) * 0.66, f * 0.4], [0.6, R(0.6) * 0.5, f * 0.1], [0.55, 0.001, 0.03]);
    N.rohr(kurve, p, seg, b);
  }
  return N.fertig();
}
export const roehren = s => buendel(s, { n: 9, hoch: 1, dick: 0.115, weit: 1.25, knubbel: 0.35 });
export const stummel = s => buendel(s, { n: 26, hoch: 0.42, dick: 0.075, weit: 1.2, streu: 0.52, neig: 0.5, knubbel: 0.4, seg: 10 });
export const kelche = s => buendel(s, { n: 6, hoch: 0.85, dick: 0.13, weit: 1.9, rippen: 16, neig: 0.5, seg: 32, knubbel: 0.08 });
export const rudisten = s => buendel(s, { n: 11, hoch: 0.7, dick: 0.13, weit: 1.35, rippen: 13, neig: 0.3, deckel: 1, seg: 26, knubbel: 0.12 });
// Hornkorallen: gebogene, gerippte Hörner mit Kelch
export function hoerner(s) {
  const N = new Netz(),
    z = zz(s * 733 + 5);
  for (let i = 0; i < 5; i++) {
    const w = i * 2.4 + z(),
      x = Math.cos(w) * 0.24 * (i ? 1 : 0),
      y = Math.sin(w) * 0.24 * (i ? 1 : 0),
      h = 0.5 + z() * 0.4,
      cx = Math.cos(w + 0.6) * 0.45,
      cz = Math.sin(w + 0.6) * 0.45,
      r = 0.15 + z() * 0.06,
      p = [];
    for (let k = 0; k <= 9; k++) p.push([k / 9, r * mix(0.12, 1, Math.pow(k / 9, 0.75)), mix(0.5, 1, k / 9)]);
    p.push([0.99, r * 0.84, 0.9], [0.88, r * 0.55, 0.45], [0.84, r * 0.2, 0.55], [0.86, 0.001, 0.6]);
    N.rohr((q, a) => a.set(x + cx * h * (1 - (1 - q) * (1 - q)) * 0.8, h * Math.pow(q, 1.3) * 0.95 - 0.03, y + cz * h * (1 - (1 - q) * (1 - q)) * 0.8), p, 30, (q, g) => 1 + 0.06 * Math.cos(g * 15) + 0.05 * Math.sin(q * 34));
  }
  return N.fertig();
}
// Kuppel: Tabulaten, Stromatoporen, Hirnkorallen – das Muster kommt aus dem Material
export function kuppel(s) {
  const g = new THREE.IcosahedronGeometry(1, 16),
    P = g.attributes.position,
    C = new Float32Array(P.count * 3),
    v = new V();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).normalize();
    const k = 0.38 + r3(v.x, v.y, v.z, 1.6, s) * 0.32 + (r3(v.x, v.y, v.z, 5, s) - 0.5) * 0.07;
    P.setXYZ(i, v.x * k, Math.max(-0.05, v.y * k * 0.85 + 0.08), v.z * k);
    const h = 0.55 + 0.45 * weich(-0.3, 0.7, v.y);
    C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = h;
  }
  const m = schweisse(g, C);
  m.setAttribute('aW', new THREE.BufferAttribute(new Float32Array(m.attributes.position.count), 1));
  return m;
}
// Verzweigte Körper: Astkorallen, Geweihschwämme (Vauxia), Fächer
function zweige(s, { tiefe, l, r, breit, auf = 0.4, kind = 3, flach = 0, schwung = 0, spitze = 1.15, seg = 6, kurz = 0.74 }) {
  const N = new Netz(),
    z = zz(s * 577 + 3),
    los = (o, d, L, rr, t) => {
      const e = o.clone().addScaledVector(d, L),
        k0 = 1 - t / (tiefe + 1),
        w = q => schwung * kl(mix(o.y, e.y, q)),
        m = o.clone().lerp(e, 0.5).add(new V(z() - 0.5, 0, flach ? 0 : z() - 0.5).multiplyScalar(L * 0.2)),
        dick = rr * (t ? 0.76 : 0.55),
        p = [0, 0.35, 0.7, 0.95].map(q => [q, mix(rr, dick, q), mix(0.5, 1, k0 + q * 0.2)]);
      if (!t) p.push([1, rr * 0.3, spitze], [1, 0.0005, spitze]);
      else p.push([1, dick, mix(0.5, 1, k0 + 0.2)]);
      N.rohr((q, a) => a.set((1 - q) * (1 - q) * o.x + 2 * q * (1 - q) * m.x + q * q * e.x, (1 - q) * (1 - q) * o.y + 2 * q * (1 - q) * m.y + q * q * e.y, (1 - q) * (1 - q) * o.z + 2 * q * (1 - q) * m.z + q * q * e.z), p, t === tiefe ? seg + 2 : seg, null, w);
      if (!t) return;
      const n = kind - (z() < 0.3 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const w = flach ? (i - (n - 1) / 2) * breit + (z() - 0.5) * 0.3 : 0,
          dd = flach
            ? d.clone().applyAxisAngle(new V(0, 0, 1), w).add(new V(0, auf * 0.4, (z() - 0.5) * 0.12))
            : d.clone().add(new V(Math.cos(i * 2.1 + z() * 2) * breit, auf * z(), Math.sin(i * 2.1 + z() * 2) * breit));
        los(e.clone().addScaledVector(d, -L * 0.04), dd.normalize(), L * kurz * (0.8 + z() * 0.4), dick * 0.95, t - 1);
      }
    };
  return [N, los, z];
}
export function geaest(s) {
  const o = { tiefe: 3, l: 0.3, r: 0.045, breit: 0.75, auf: 0.7 },
    [N, los, z] = zweige(s, o);
  for (let i = 0; i < 4; i++) los(new V((z() - 0.5) * 0.2, -0.03, (z() - 0.5) * 0.2), new V(Math.cos(i * 1.6) * 0.7, 0.8, Math.sin(i * 1.6) * 0.7).normalize(), o.l, o.r, o.tiefe);
  return N.fertig();
}
export function geweih(s) {
  const [N, los, z] = zweige(s, { tiefe: 3, breit: 0.45, auf: 1, kind: 2, spitze: 1, schwung: 0.05, kurz: 0.8 });
  for (let i = 0; i < 3; i++) los(new V((z() - 0.5) * 0.12, -0.03, (z() - 0.5) * 0.12), new V((z() - 0.5) * 0.8, 1, (z() - 0.5) * 0.8).normalize(), 0.32, 0.055, 3);
  return N.fertig();
}
export function faecher(s) {
  const [N, los] = zweige(s, { tiefe: 5, breit: 0.5, auf: 0.5, kind: 3, flach: 1, schwung: 0.35, seg: 4, kurz: 0.78 });
  los(new V(0, -0.02, 0), new V(0, 1, 0), 0.24, 0.02, 5);
  return N.fertig();
}
// Tischkorallen in Stockwerken
export function tische(s) {
  const N = new Netz(),
    z = zz(s * 419 + 7);
  for (let i = 0; i < 4; i++) {
    const y = 0.12 + i * 0.17,
      x = (z() - 0.5) * 0.4,
      q0 = (z() - 0.5) * 0.4,
      r = 0.5 - i * 0.07,
      ph = z() * 9;
    N.rohr((q, a) => a.set(x * q, y * q + (q > 0.98 ? 0.03 : 0), q0 * q), [[0, 0.05, 0.4], [0.7, 0.05, 0.5], [0.92, 0.16, 0.45], [0.97, r, 0.5], [0.995, r * 1.03, 1.1], [1, r * 0.95, 1], [1, r * 0.5, 0.8], [0.99, 0.001, 0.7]], 30, (q, g) => (q > 0.9 ? 1 + (rau(g * 2.2 + ph, 1) - 0.5) * 0.5 + (rau(g * 6 + ph, 4) - 0.5) * 0.2 : 1));
  }
  return N.fertig();
}
export function seestern() {
  const N = new Netz();
  for (let i = 0; i < 5; i++) {
    const w = i * 1.2566;
    N.rohr((q, a) => a.set(Math.cos(w + q * 0.15) * q * 0.5, 0.05 * (1 - q * 0.7), Math.sin(w + q * 0.15) * q * 0.5), [[0, 0.09, 0.9], [0.3, 0.085, 1], [0.7, 0.055, 1], [0.97, 0.025, 0.9], [1, 0.001, 0.8]], 7);
  }
  return N.fertig();
}
export function seeigel() {
  const N = new Netz(),
    z = zz(71);
  N.rohr((q, a) => a.set(0, q * 0.36, 0), [0, 0.15, 0.4, 0.7, 0.9, 1].map(q => [q, 0.001 + 0.24 * Math.sqrt(Math.max(0, 1 - (q * 2 - 0.9) ** 2 / 1.25)), 0.6]), 14);
  for (let i = 0; i < 90; i++) {
    const y = 1 - (i / 90) * 1.35,
      r = Math.sqrt(1 - y * y),
      w = i * 2.4,
      d = new V(Math.cos(w) * r, y, Math.sin(w) * r),
      l = 0.38 + z() * 0.14;
    N.rohr((q, a) => a.set(d.x * mix(0.2, l, q), 0.17 + d.y * mix(0.15, l, q), d.z * mix(0.2, l, q)), [[0, 0.014, 0.7], [1, 0.002, 1.1]], 4);
  }
  return N.fertig();
}
// Muschelschale, halb im Sand
export function schale() {
  const N = new Netz();
  for (let j = 0; j <= 9; j++)
    for (let i = 0; i <= 18; i++) {
      const q = j / 9,
        w = mix(-1.35, 1.35, i / 18),
        r = q * 0.5,
        ri = 1 + 0.035 * Math.cos(i * PI) * q;
      N.punkt(Math.sin(w) * r * ri, 0.2 * Math.sin(Math.min(1, q * 1.15) * PI * 0.86) * Math.cos(w * 0.9) * ri + 0.01, Math.cos(w) * r * ri - 0.25, 0.7 + 0.3 * Math.sin(q * 26));
      if (i && j) {
        const k = N.P.length / 3 - 1;
        N.I.push(k, k - 1, k - 19, k - 1, k - 20, k - 19);
      }
    }
  return N.fertig();
}
// Aufgerolltes Gehäuse (liegt flach): tote Ammoniten; dient auch schwebend als kleiner Ammonit
const spirale = (N, w = () => 0) => {
  const um = 3.4 * 2 * PI,
    p = [];
  for (let i = 0; i <= 110; i++) p.push([i / 110, 0.013 * Math.exp(2.55 * (i / 110)) * 1.02, i > 108 ? 0.4 : 0.55 + 0.45 * Math.abs(Math.sin(i * 1.1))]);
  p.push([0.985, 0.08, 0.12], [0.98, 0.001, 0.05]);
  N.rohr((q, a) => {
    const r = 0.028 * Math.exp(2.55 * q),
      g = q * um;
    a.set(Math.cos(g) * r, 0, Math.sin(g) * r);
  }, p, 9, (q, g) => 1 + 0.05 * Math.sin(q * 330));
};
export function gehaeuse() {
  const N = new Netz();
  spirale(N);
  return N.fertig();
}

// ---------- Schwingendes ----------
export function seelilie(s) {
  const N = new Netz(),
    z = zz(s * 311 + 9),
    h = 0.74,
    bx = (z() - 0.5) * 0.2,
    bz = (z() - 0.5) * 0.2,
    st = (q, a) => a.set(bx * q * q, q * h, bz * q * q),
    p = [];
  for (let k = 0; k <= 30; k++) p.push([k / 30, 0.011 * (k % 2 ? 1 : 0.72), k % 2 ? 0.95 : 0.6]);
  N.rohr(st, p, 6, null, q => q * h);
  N.rohr((q, a) => a.set(bx, h + q * 0.07, bz), [[0, 0.012, 0.6], [0.4, 0.035, 0.9], [1, 0.042, 1]], 9, null, () => h);
  for (let i = 0; i < 14; i++) {
    const w = (i / 14) * 2 * PI + (z() - 0.5) * 0.25,
      c = Math.cos(w),
      d = Math.sin(w),
      auf = 0.85 + z() * 0.3,
      arm = (q, a) => a.set(bx + c * (0.035 + 0.2 * auf * Math.sin(q * 1.9)), h + 0.06 + 0.24 * Math.sin(q * 1.35) - 0.05 * q * q, bz + d * (0.035 + 0.2 * auf * Math.sin(q * 1.9))),
      t = new V(-d, 0, c),
      nw = q => h + q * 0.35;
    N.rohr(arm, [[0, 0.011, 0.9], [0.5, 0.008, 1], [1, 0.003, 1]], 4, null, nw);
    // Fiedern: viele feine Seitenästchen, zur Spitze hin kürzer
    const o = new V();
    for (let j = 1; j < 15; j++)
      for (const S of [-1, 1]) {
        const q0 = j / 15,
          l = 0.075 * Math.pow(Math.sin(kl(q0 * 0.9 + 0.12) * PI), 0.7);
        arm(q0, o);
        const { x, y, z: y2 } = o;
        N.band((q, a) => a.set(x + t.x * S * l * q + c * l * 0.35 * q, y + l * 0.7 * q, y2 + t.z * S * l * q + d * l * 0.35 * q), q => 0.0042 * (1.15 - q), () => new V(0, 1, 0), 1, q => 0.75 + q * 0.4, () => nw(q0));
      }
  }
  return N.fertig();
}
// Algen: Büschel gewellter Bänder
export function algen(s, { n = 26, b = 0.035, h = 1, well = 0.06, weit = 0.5 } = {}) {
  const N = new Netz(),
    z = zz(s * 211 + 17);
  for (let i = 0; i < n; i++) {
    const w = z() * 6.28,
      l = h * (0.45 + z() * 0.55),
      x = (z() - 0.5) * 0.16,
      y = (z() - 0.5) * 0.16,
      a1 = Math.cos(w) * weit * z(),
      a2 = Math.sin(w) * weit * z(),
      ph = z() * 6,
      qu = new V(-Math.sin(w), 0, Math.cos(w)),
      br = b * (0.6 + z() * 0.8);
    N.band((q, a) => a.set(x + a1 * q * q * l + Math.sin(q * 9 + ph) * well * q * 0.6, q * l, y + a2 * q * q * l + Math.cos(q * 8 + ph) * well * q), q => br * Math.pow(Math.sin(kl(q * 0.93 + 0.05) * PI), 0.5) * (1 + 0.25 * Math.sin(q * 22 + ph)), () => qu, 9, q => mix(0.45, 1.1, q), q => q * l);
  }
  return N.fertig();
}
// Seetang: langer Stiel, seitlich lappige Blätter mit Schwimmblasen
export function tang(s) {
  const N = new Netz(),
    z = zz(s * 137 + 21),
    ph = z() * 6,
    st = (q, a) => a.set(Math.sin(q * 5 + ph) * 0.018, q, Math.cos(q * 4 + ph) * 0.018),
    o = new V();
  N.rohr(st, [0, 0.2, 0.4, 0.6, 0.8, 1].map(q => [q, 0.006 * (1 - q * 0.5), 0.8]), 5, null, q => q);
  for (let i = 0; i < 46; i++) {
    const q0 = 0.05 + (i / 46) * 0.95,
      w = i * 2.4 + z(),
      c = Math.cos(w),
      d = Math.sin(w),
      l = (0.12 + z() * 0.07) * (1.1 - q0 * 0.35);
    st(q0, o);
    const { x, y, z: y2 } = o,
      f = z() * 6;
    N.rohr((q, a) => a.set(x + c * 0.018 * q, y + 0.008 * q, y2 + d * 0.018 * q), [[0, 0.001, 0.8], [0.4, 0.0048, 1.2], [0.8, 0.004, 1.2], [1, 0.001, 1]], 5, null, () => q0);
    N.band((q, a) => a.set(x + c * (0.016 + l * q), y + 0.008 + l * (0.35 * q - 0.75 * q * q) + Math.sin(q * 11 + f) * 0.004, y2 + d * (0.016 + l * q)), q => 0.02 * Math.pow(Math.sin(kl(q * 0.92 + 0.06) * PI), 0.6) * (1 + 0.2 * Math.sin(q * 25 + f)), () => new V(-d, 0.3, c).normalize(), 7, q => mix(0.7, 1.15, q), q => q0 + q * 0.08);
  }
  return N.fertig();
}
// Seegras-Büschel: schmale, lange Bänder
export const seegras = s => algen(s, { n: 9, b: 0.014, well: 0.02, weit: 0.55 });
// Glasschwamm der Tiefsee und Seefeder
export function glasschwamm(s) {
  const N = new Netz();
  N.rohr((q, a) => a.set(Math.sin(q * 2) * 0.03, q * 0.55, 0), [[0, 0.012, 0.8], [1, 0.012, 1]], 6, null, q => q * 0.5);
  N.rohr((q, a) => a.set(0.027 + q * 0.03, 0.54 + q * 0.42, 0), [[0, 0.02, 0.7], [0.2, 0.1, 0.9], [0.6, 0.15, 1], [1, 0.17, 1.15], [0.98, 0.14, 0.9], [0.6, 0.11, 0.3], [0.3, 0.001, 0.15]], 18, (q, g) => 1 + 0.05 * Math.sin(g * 9 + q * 12), q => 0.5 + q * 0.3);
  return N.fertig();
}
export function seefeder(s) {
  const N = new Netz(),
    st = (q, a) => a.set(0.12 * q * q, q * 0.95, 0);
  N.rohr(st, [[0, 0.02, 0.7], [0.3, 0.022, 0.9], [1, 0.005, 1]], 6, null, q => q);
  const o = new V();
  for (let i = 0; i < 26; i++)
    for (const S of [-1, 1]) {
      const q0 = 0.28 + (i / 26) * 0.7,
        l = 0.17 * Math.sin(kl((q0 - 0.2) / 0.85) * PI);
      st(q0, o);
      const { x, y } = o;
      N.band((q, a) => a.set(x + 0.03 * q, y + l * 0.6 * q, S * l * q), q => 0.016 * (1.1 - q), () => new V(0.5, 0.86, 0), 3, q => mix(0.7, 1.2, q), () => q0);
    }
  return N.fertig();
}

// ---------- Kleine Tiere ----------
// Fischkörper, 1 lang, Maul bei +z. hoch = Körperhöhe, gabel = Schwanzform
export function fisch({ hoch = 0.3, dick = 0.14, ruecken = 1, tief = 0 } = {}) {
  const N = new Netz(),
    prof = [];
  for (let k = 0; k <= 12; k++) {
    const q = k / 12;
    prof.push([q, 1, 1]);
  }
  const seg = 12;
  let vor = -1;
  const hh = q => Math.pow(Math.sin(kl(Math.pow(1 - q, 0.62) * 0.965 + 0.02) * PI), 0.75) * (0.12 + 0.88 * weich(0, 0.5, q));
  for (let k = 0; k <= 14; k++) {
    const q = k / 14,
      z = mix(-0.34, 0.5, q),
      h = Math.max(0.035 * (q < 0.1 ? 1 : 0), hh(q) * hoch * 0.5),
      d = Math.max(0.006, hh(q) * dick * 0.5),
      an = N.P.length / 3;
    for (let i = 0; i <= seg; i++) {
      const g = ((i % seg) / seg) * 2 * PI,
        y = Math.sin(g);
      N.punkt(Math.cos(g) * d, y * h * (y < 0 ? 1 + tief : 1), z, mix(1.2, 0.34, weich(-0.25, 0.7, y)), 0);
    }
    if (vor >= 0) for (let i = 0; i < seg; i++) N.I.push(vor + i, vor + i + 1, an + i, vor + i + 1, an + i + 1, an + i);
    vor = an;
  }
  const flaeche = (l, c = 0.6) => {
    const k = l.map(([z, y, x = 0]) => N.punkt(x, y, z, c));
    for (let i = 2; i < k.length; i++) N.I.push(k[0], k[i - 1], k[i]);
  };
  const h = hoch * 0.5;
  flaeche([[-0.3, 0.03], [-0.52, h * 1.05], [-0.44, 0], [-0.3, -0.03]]);
  flaeche([[-0.3, 0.03], [-0.44, 0], [-0.52, -h * 1.05], [-0.3, -0.03]]);
  flaeche([[0.16, h * 0.86], [0.02, h * (1.2 + 0.5 * ruecken)], [-0.12, h * 1.05], [-0.16, h * 0.55]]);
  flaeche([[-0.04, -h * 0.8], [-0.14, -h * 1.35], [-0.2, -h * 0.5]]);
  for (const S of [-1, 1]) {
    flaeche([[0.2, -h * 0.2, S * dick * 0.4], [0.06, -h * 0.75, S * (dick * 0.5 + 0.1)], [0.1, -h * 0.35, S * dick * 0.45]], 0.8);
    const e = N.P.length / 3; // Auge
    N.punkt(S * dick * 0.33, h * 0.24, 0.37, 0.02);
    for (let i = 0; i <= 6; i++) N.punkt(S * dick * 0.32, h * 0.24 + Math.sin(i * 1.047) * 0.022, 0.37 + Math.cos(i * 1.047) * 0.022, 0.05);
    for (let i = 0; i < 6; i++) S > 0 ? N.I.push(e, e + 2 + i, e + 1 + i) : N.I.push(e, e + 1 + i, e + 2 + i);
  }
  return N.fertig();
}
// Trilobit: Kopfschild, gegliederter Rumpf mit drei Lappen, Schwanzschild; vorn = +z
export function trilobit() {
  const N = new Netz(),
    nx = 16,
    nz = 40;
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const q = j / nz,
        u = (i / nx) * 2 - 1,
        z = mix(-0.5, 0.5, q),
        kopf = weich(0.7, 0.74, q),
        br = 0.31 * Math.pow(Math.sin(kl(q * 0.9 + 0.08) * PI), 0.55) * (1 + kopf * 0.12),
        glied = q < 0.7 ? Math.abs(Math.sin(q * 46)) : 1,
        mit = Math.exp(-u * u * 16),
        rand = 1 - u * u,
        y = 0.02 + 0.1 * Math.sqrt(Math.max(0, rand)) * (0.6 + 0.4 * Math.sin(q * PI)) + 0.06 * mit * Math.sin(kl(q * 1.02) * PI) + 0.014 * glied * rand,
        auge = kopf * Math.exp(-(((Math.abs(u) - 0.45) / 0.12) ** 2) - ((q - 0.83) / 0.035) ** 2);
      N.punkt(u * br, Math.max(0, y + auge * 0.05 - 0.02), z, auge > 0.4 ? 0.08 : mix(0.45, 1, glied) * (0.8 + 0.3 * mit));
      if (i && j) {
        const k = N.P.length / 3 - 1,
          w = nx + 1;
        N.I.push(k, k - w, k - 1, k - 1, k - w, k - w - 1);
      }
    }
  for (const S of [-1, 1]) {
    N.rohr((q, a) => a.set(S * (0.06 + q * 0.22), 0.04 + 0.05 * q, 0.47 + q * 0.38), [[0, 0.007, 0.6], [1, 0.002, 0.8]], 4);
    N.rohr((q, a) => a.set(S * (0.3 + q * 0.02), 0.02, 0.24 - q * 0.42), [[0, 0.02, 0.7], [1, 0.002, 0.9]], 4);
  }
  return N.fertig();
}
// Qualle: Glocke mit Saum, Mundarme und Fäden hängen nach unten (y = 0 ist der Saum)
export function qualle() {
  const N = new Netz(),
    p = [];
  for (let k = 0; k <= 9; k++) {
    const w = (k / 9) * PI * 0.5;
    p.push([Math.sin(w) * 0.98 + 0.001 * k, 0.5 * Math.cos(w) + 0.0006, 0.75 + 0.35 * Math.cos(w)]);
  }
  N.rohr((q, a) => a.set(0, q * 0.42, 0), p, 24, (q, g) => 1 + 0.045 * Math.cos(g * 8) * (1 - q));
  for (let i = 0; i < 4; i++)
    N.band((q, a) => a.set(Math.cos(i * 1.57) * 0.09 * (1 - q * 0.4) + Math.sin(q * 8 + i) * 0.03, 0.1 - q * 0.75, Math.sin(i * 1.57) * 0.09 * (1 - q * 0.4) + Math.cos(q * 7 + i) * 0.03), q => 0.05 * (1 - q * 0.8), q => new V(Math.cos(i * 1.57 + q * 4), 0, Math.sin(i * 1.57 + q * 4)), 9, () => 1, q => q);
  for (let i = 0; i < 18; i++) {
    const w = i * 0.349;
    N.band((q, a) => a.set(Math.cos(w) * 0.47 * (1 - q * 0.15), -q * 1.05, Math.sin(w) * 0.47 * (1 - q * 0.15)), q => 0.006 * (1.2 - q), () => new V(-Math.sin(w), 0, Math.cos(w)), 8, () => 0.9, q => q);
  }
  return N.fertig();
}
// Kleiner Kopffüßer: Gehäuse (Ammonit) oder schlanker Belemnit; schwimmt rückwärts, Arme bei −z
export function kopffuesser(gerollt) {
  const N = new Netz();
  if (gerollt) {
    const M = new Netz();
    spirale(M);
    // aufrecht stellen: Spirale in die Ebene y–z, Mündung unten vorn
    for (let i = 0; i < M.P.length; i += 3) N.punkt(M.P[i + 1], M.P[i + 2] * 1 + 0.1, -M.P[i], [M.C[i], M.C[i], M.C[i]]);
    N.I.push(...M.I);
  } else N.rohr((q, a) => a.set(0, 0, mix(-0.22, 0.5, q)), [[0, 0.055, 0.8], [0.15, 0.075, 1], [0.5, 0.07, 0.95], [0.8, 0.045, 0.9], [1, 0.001, 0.8]], 10);
  const y0 = gerollt ? -0.2 : 0,
    z0 = gerollt ? -0.3 : -0.2;
  for (let i = 0; i < 9; i++) {
    const w = i * 0.698;
    N.rohr((q, a) => a.set(Math.cos(w) * (0.03 + 0.05 * q), y0 + Math.sin(w) * (0.03 + 0.05 * q) - q * q * 0.03, z0 - q * 0.26), [[0, 0.015, 0.8], [0.6, 0.009, 0.9], [1, 0.001, 0.9]], 4, null, q => q);
  }
  for (const S of [-1, 1]) {
    if (!gerollt) N.band((q, a) => a.set(S * 0.07, 0, 0.44 - q * 0.3), q => 0.05 * Math.sin(kl(q) * PI), () => new V(S, 0, 0), 6, () => 0.9);
    N.rohr((q, a) => a.set(S * (0.03 + q * 0.035), y0 + 0.02, z0 + 0.02), [[0, 0.022, 0.6], [0.7, 0.02, 0.05], [1, 0.001, 0.02]], 7);
  }
  return N.fertig();
}
// Walgerippe am Tiefseeboden: Wirbel, Rippenbögen, Schädel (liegt entlang z, 1 lang)
export function gerippe() {
  const N = new Netz(),
    z = zz(4711),
    lin = q => mix(0.5, -0.5, q);
  for (let i = 0; i < 34; i++) {
    const q = 0.24 + (i / 34) * 0.76,
      s = 0.019 * (i < 14 ? 1 : 1.12 - (i - 14) * 0.045),
      zz0 = lin(q),
      y = 0.045 * (1 - q * 0.6) - 0.006 + (z() - 0.5) * 0.004,
      x = Math.sin(q * 3) * 0.02 + (i > 24 ? (z() - 0.5) * 0.02 : 0);
    N.rohr((t, a) => a.set(x, y, zz0 + (t - 0.5) * 0.017), [[0, 0.001, 0.8], [0.02, s, 0.9], [0.5, s * 0.8, 0.7], [0.98, s, 0.95], [1, 0.001, 0.8]], 10);
    N.rohr((t, a) => a.set(x, y + s * 0.6 + t * s * 1.7, zz0 - t * 0.008), [[0, s * 0.35, 0.8], [1, s * 0.2, 1], [1, 0.0005, 1]], 5);
    for (const S of [-1, 1]) {
      N.rohr((t, a) => a.set(x + S * (s * 0.6 + t * s * 1.5), y + s * 0.2, zz0), [[0, s * 0.3, 0.8], [1, s * 0.18, 1], [1, 0.0005, 1]], 5);
      if (i > 1 && i < 14 && !(i === 9 && S > 0) && !(i === 5 && S < 0)) {
        const l = 0.105 * Math.sin(((i + 2) / 17) * PI) + 0.03,
          offen = 1 + z() * 0.25;
        N.rohr((t, a) => a.set(x + S * (0.012 + l * offen * Math.sin(t * 2.2)), y + 0.012 + l * 0.72 * (Math.cos(t * 2.0) - 1) * -0.35 + l * 0.6 * Math.sin(t * 1.5) - t * t * l * 0.75, zz0 - t * 0.03), [[0, 0.006, 0.8], [0.3, 0.0055, 1], [0.8, 0.0045, 0.95], [1, 0.002, 0.8]], 6);
      }
    }
  }
  // Schädel mit langen Oberkiefern, Unterkiefer daneben
  N.rohr((t, a) => a.set(0, 0.035 - t * 0.012, mix(0.26, 0.36, t)), [[0, 0.001, 0.7], [0.03, 0.03, 0.8], [0.4, 0.052, 1], [0.8, 0.045, 0.9], [1, 0.02, 0.6]], 14, (q, g) => 1 + 0.2 * Math.cos(g * 2) + 0.06 * Math.sin(g * 5 + q * 9));
  for (const S of [-1, 1]) {
    N.rohr((t, a) => a.set(S * (0.026 * (1 - t) + 0.004), 0.026 + 0.012 * Math.sin(t * PI), mix(0.34, 0.52, t)), [[0, 0.018, 0.8], [0.5, 0.012, 1], [1, 0.004, 0.9]], 7);
    N.rohr((t, a) => a.set(S * (0.035 + 0.045 * Math.sin(t * 2.6)), 0.006, mix(0.27, 0.51, t)), [[0, 0.009, 0.8], [0.5, 0.009, 1], [1, 0.004, 0.9]], 7);
  }
  return N.fertig();
}
// Flosse eines versunkenen Baums, Wurzelwerk
export function wurzelwerk(s) {
  const N = new Netz(),
    z = zz(s * 97 + 31);
  // Der Stamm geht weiter, durch die Oberfläche hindurch
  N.rohr((q, a) => a.set(Math.sin(q * 3) * 0.08, 0.6 + q * 4, Math.cos(q * 2.4) * 0.08 - 0.08), [[0, 0.07, 0.5], [0.06, 0.115, 0.8], [0.12, 0.1, 0.85], [0.4, 0.09, 0.9], [1, 0.08, 0.9]], 14, (q, g) => 1 + (rau(g * 3, q * 14) - 0.5) * 0.35);
  for (let i = 0; i < 13; i++) {
    const w = i * 2.4,
      c = Math.cos(w),
      d = Math.sin(w),
      l = 0.35 + z() * 0.4,
      h = 0.75 + z() * 0.25,
      ph = z() * 6;
    N.rohr((q, a) => a.set(c * l * q * q + Math.sin(q * 7 + ph) * 0.035 * q, h * (1 - q) + 0.05 * Math.sin(q * 9 + ph) * q - 0.02, d * l * q * q + Math.cos(q * 6 + ph) * 0.035 * q), [[0, 0.05, 0.6], [0.3, 0.036, 0.8], [0.65, 0.022, 0.9], [1, 0.006, 0.7]], 7, (q, g) => 1 + (rau(g * 2 + ph, q * 9) - 0.5) * 0.5);
  }
  return N.fertig();
}

// ---------- Stoffe ----------
const farbe = h => new THREE.Color(h);
export const riffU = { uFe: { value: null }, uFeN: { value: null }, uRau: { value: rauBild }, uFl: { value: farbe(0) }, uFl2: { value: farbe(0) }, uSa: { value: farbe(0) }, uFi: { value: 1 } };
const ORT = '#ifdef USE_INSTANCING\nvWp=(instanceMatrix*vec4(transformed,1.)).xyz;vWn=normalize(mat3(instanceMatrix)*objectNormal);\n#else\nvWp=transformed;vWn=objectNormal;\n#endif';
// art: kruste (Kalkalgen, Knollen) | poren (Schwamm) | zellen (Waben- und Hirnmuster) | glatt
export async function riffStoff(art) {
  riffU.uFe.value = await bildTex('assets/boden/fels_farbe.jpg');
  riffU.uFeN.value = await bildTex('assets/boden/fels_normal.jpg', false);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: art === 'glatt' ? 0.6 : 0.92, envMapIntensity: 0.6, side: /poren|glatt/.test(art) ? THREE.DoubleSide : THREE.FrontSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, riffU);
    durch(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWn,vOb;varying float vKr;').replace('#include <project_vertex>', `#include <project_vertex>\nvOb=position;\n#ifdef USE_INSTANCING\nvKr=length(instanceMatrix[0].xyz);\n#else\nvKr=1.;\n#endif\n${ORT}`);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWp,vWn,vOb;varying float vKr;uniform sampler2D uFe,uFeN;uniform vec3 uFl,uFl2,uSa;uniform float uFi;${RAUBILD}
float ko(vec2 u){return dot(texture2D(uFe,u).rgb,vec3(.3,.6,.1))/max(dot(textureLod(uFe,u,12.).rgb,vec3(.3,.6,.1)),.02);}
float r3(vec3 p){return (rau(p.xy)+rau(p.yz+7.)+rau(p.zx+13.))/3.;}
float zel(vec3 p){vec3 i=floor(p),f=fract(p);float d=1.;for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){vec3 o=vec3(x,y,z)-step(f,vec3(.5));vec3 h=fract(sin(vec3(dot(i+o,vec3(127.,311.,74.)),dot(i+o,vec3(269.,183.,246.)),dot(i+o,vec3(113.,271.,124.))))*43758.5);d=min(d,length(o+.25+.5*h-f));}return d;}
float gHo;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec3 tw=pow(abs(normalize(vWn)),vec3(4.));tw/=tw.x+tw.y+tw.z;float fk=uFi;vec3 q=vWp/fk;
float fg=ko(q.zy)*tw.x+ko(q.xz)*tw.y+ko(q.xy)*tw.z;fg=fg*.6+.4*(ko(q.yz*3.7)*tw.x+ko(q.zx*3.7)*tw.y+ko(q.yx*3.7)*tw.z);vec3 lo=vOb*vKr/fk;float n1=r3(lo*1.6+vWp.x*.0),n2=r3(lo*7.),n3=r3(lo*23.);gHo=n3;
${
  art === 'kruste'
    ? `vec3 c=diffuseColor.rgb*(.3+.8*fg)*(.6+.8*n2);float fl=smoothstep(.5,.6,n1+(n2-.5)*.5),f2=smoothstep(.56,.66,r3(lo*2.7+4.)+(n3-.5)*.35);c=mix(c,uFl*(.35+.8*vColor.r)*(.5+.6*fg),fl*.85);c=mix(c,uFl2*(.35+.8*vColor.r)*(.5+.6*n3+.2*fg),f2*.7);float po=smoothstep(.36,.2,n3)*.55;c*=1.-po;`
    : art === 'poren'
      ? 'float po=smoothstep(.42,.24,r3(lo*46.));vec3 c=diffuseColor.rgb*(.72+.5*n2)*(.8+.25*fg)*(1.-.55*po);'
      : art === 'zellen'
        ? 'float d=zel(vOb*17.);float mae=smoothstep(.2,.8,.5+.5*sin(r3(vOb*7.)*38.));vec3 c=diffuseColor.rgb*mix(.5+.75*smoothstep(.12,.5,d),.5+.6*mae,step(.5,fract(vKr*7.3)))*(.75+.4*n2);gHo=mae;'
        : 'vec3 c=diffuseColor.rgb*(.8+.4*n2);'
}
c=mix(c,uSa*(.5+.5*fg),smoothstep(.55,.95,normalize(vWn).y+(n2-.5)*.9)*${art === 'kruste' ? '.45' : '.12'});
diffuseColor.rgb=c;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        art === 'glatt'
          ? ''
          : `{vec3 fx=texture2D(uFeN,q.zy).xyz*2.-1.,fy=texture2D(uFeN,q.xz).xyz*2.-1.,fz=texture2D(uFeN,q.xy).xyz*2.-1.;vec3 zn=vec3(0.,fx.y,fx.x)*tw.x+vec3(fy.x,0.,-fy.y)*tw.y+vec3(fz.x,fz.y,0.)*tw.z;vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);float hx=dFdx(gHo),hy=dFdy(gHo);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float de=dot(dx,r1);normal=normalize(normal*max(abs(de),1e-9)-sign(de)*(hx*r1+hy*r2)*fk*.05);normal=normalize(normal+mat3(viewMatrix)*zn*${art === 'kruste' ? '1.' : '.4'});}`
      );
  };
  m.customProgramCacheKey = () => 'riff-' + art;
  return m;
}
// Alles, was in der Dünung hin- und herschwingt; dünne Blätter lassen Licht durch
export function wiegeStoff({ rauh = 0.7, durchlicht = 0.6 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: rauh, envMapIntensity: 0.7 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, wind);
    durch(s);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${WIEGE}`)
      .replace('#include <begin_vertex>', 'vec3 transformed=position;\n#ifdef USE_INSTANCING\ntransformed+=wiege(position,aW,instanceMatrix);\n#endif');
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*max(-dot(normal,directionalLights[0].direction),0.)*${(durchlicht * 0.32).toFixed(3)};
#endif`
    );
  };
  m.customProgramCacheKey = () => 'wiege' + durchlicht;
  return m;
}
// Dünung: alles schwingt gemeinsam vor und zurück, dazu kleine eigene Wellen den Halm hinauf
export const WIEGE = `attribute float aW;uniform float uZ,uWind;vec3 wiege(vec3 p,float w,mat4 I){vec3 o=I[3].xyz;float g=length(I[1].xyz),f=1./sqrt(max(g,.03));float t=uZ*min(f*.75,1.6),ph=o.x*f*.5+o.z*f*.35;float a=sin(t+ph)+.35*sin(t*.47+ph*1.7+1.),b=sin(t*1.9+ph*2.-w*5.);vec3 d=vec3(.2*a+.05*b,-.05*a*a,.11*a-.06*cos(t*1.6+ph-w*4.))*w*(.35+.65*w)*uWind;return transpose(mat3(I))*d*g/dot(I[0].xyz,I[0].xyz);}`;
