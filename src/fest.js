// Feste Dinge der Umgebung: Aus der echten Geometrie wird gemessen, wie weit ein Fels, Stamm oder Riffblock in jeder Höhe und Richtung reicht.
// Hindernis: { x, z, r, h } für Lenkung und Wegplanung, dazu { u, o, P } = Fuß, Spitze und Umriss (STUFEN Höhen × WINKEL Richtungen) für die Berührung.
import * as THREE from 'three';
const STUFEN = 10,
  WINKEL = 32,
  TAU = Math.PI * 2,
  v = new THREE.Vector3();
// Alle Eckpunkte und Kantenmitten in Weltkoordinaten; jeder = nur jeder wievielte Punkt
export function punkte(geo, matrix, jeder = 1, aus = []) {
  const P = geo.attributes.position;
  for (let i = 0; i < P.count; i += jeder) {
    v.fromBufferAttribute(P, i).applyMatrix4(matrix);
    aus.push(v.x, v.y, v.z);
  }
  return aus;
}
// Misst den Umriss. boden(x,z) = Höhe des Grundes; fern = nur grobe Maße, weil dort niemand hinkommt
export function miss(h, L, boden) {
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9,
    o = -1e9;
  const u = (h.u = boden(h.x, h.z)),
    sicht = [];
  for (let i = 0; i < L.length; i += 3) {
    if (L[i + 1] < u) continue;
    sicht.push(i);
    x0 = Math.min(x0, L[i]);
    x1 = Math.max(x1, L[i]);
    z0 = Math.min(z0, L[i + 2]);
    z1 = Math.max(z1, L[i + 2]);
    o = Math.max(o, L[i + 1]);
  }
  if (sicht.length < 4) {
    h.o = u + h.h;
    return h;
  }
  h.x = (x0 + x1) / 2;
  h.z = (z0 + z1) / 2;
  h.o = o;
  const P = (h.P = new Float32Array(STUFEN * WINKEL));
  for (const i of sicht) {
    const k = Math.min(STUFEN - 1, (((L[i + 1] - u) / (o - u)) * STUFEN) | 0),
      x = L[i] - h.x,
      z = L[i + 2] - h.z,
      a = ((Math.atan2(z, x) / TAU + 1) * WINKEL) % WINKEL | 0,
      d = Math.hypot(x, z);
    if (d > P[k * WINKEL + a]) P[k * WINKEL + a] = d;
  }
  // Lücken zwischen den Punkten schließen; was weiter oben breiter ist, gilt auch darunter
  for (let k = STUFEN - 1; k >= 0; k--) {
    const Q = P.subarray(k * WINKEL, (k + 1) * WINKEL);
    if (k < STUFEN - 1) for (let a = 0; a < WINKEL; a++) Q[a] = Math.max(Q[a], P[(k + 1) * WINKEL + a]);
    const voll = [...Q.keys()].filter(a => Q[a] > 0);
    if (voll.length < 2) continue;
    voll.forEach((a, i) => {
      const b = voll[(i + 1) % voll.length],
        n = (b - a + WINKEL) % WINKEL || WINKEL;
      for (let j = 1; j < n; j++) Q[(a + j) % WINKEL] = Q[a] + ((Q[b] - Q[a]) * j) / n;
    });
  }
  h.r = Math.max(...P.subarray(0, WINKEL));
  return h;
}
// Bäume: nur der Stamm, Äste zählen nicht. Je Höhe der übliche Abstand der Rinde von der Mitte
export function missStamm(h, L, boden, bis) {
  const u = (h.u = boden(h.x, h.z)),
    H = Math.min(h.h, bis),
    S = Array.from({ length: STUFEN }, () => []);
  h.o = u + h.h;
  h.hs = H;
  for (let i = 0; i < L.length; i += 3) {
    const k = Math.floor(((L[i + 1] - u) / H) * STUFEN);
    // der unterste Ring des Stamms steckt meist schon im Boden
    if (k >= -1 && k < STUFEN) S[Math.max(0, k)].push(Math.hypot(L[i] - h.x, L[i + 2] - h.z));
  }
  h.S = new Float32Array(STUFEN);
  let alt = h.r;
  for (let k = 0; k < STUFEN; k++) {
    // Unten zählen die Wurzelanläufe mit. Nach oben wird ein Stamm nie dicker: Was weiter hinausragt, sind Äste
    if (S[k].length > 5) {
      const m = S[k].sort((a, b) => a - b)[(S[k].length * (k ? 0.65 : 0.85)) | 0] * 1.1;
      alt = k ? Math.min(alt, m) : m;
    }
    h.S[k] = alt;
  }
  h.r = Math.max(h.S[0], h.r * 0.5);
  return h;
}
export const richtung = { x: 0, z: 0 }; // wohin die letzte Berührung schiebt
const rad = (h, k, w) => {
  const a = Math.floor(w),
    f = w - a,
    i = k * WINKEL;
  return h.P[i + (a % WINKEL)] * (1 - f) + h.P[i + ((a + 1) % WINKEL)] * f;
};
// Wie weit steckt eine Kugel (x, z, Halbmesser r, tiefster Punkt y) seitlich in h?
export function drin(h, x, y, z, r) {
  if (y > h.o) return 0;
  const dx = x - h.x,
    dz = z - h.z,
    e = Math.hypot(dx, dz) || 1e-4;
  if (e > h.r * 1.02 + r) return 0;
  if (!h.P) {
    const R = h.S ? h.S[Math.max(0, Math.min(STUFEN - 1, (((y - h.u) / h.hs) * STUFEN) | 0))] : h.r;
    richtung.x = dx / e;
    richtung.z = dz / e;
    return Math.max(0, R + r - e);
  }
  const k = Math.max(0, Math.min(STUFEN - 1, (((y - h.u) / (h.o - h.u)) * STUFEN) | 0)),
    w = (Math.atan2(dz, dx) / TAU + 1) * WINKEL - 0.5,
    R = rad(h, k, w),
    st = ((rad(h, k, w + 0.5) - rad(h, k, w - 0.5)) * WINKEL) / TAU / (R || 1), // Neigung des Umrisses
    c = 1 / Math.sqrt(1 + st * st);
  let t = (R - e) * c + r;
  // Normale auf den Umriss
  richtung.x = (dx / e + (dz / e) * st) * c;
  richtung.z = (dz / e - (dx / e) * st) * c;
  if (e > R) {
    // von außen: auch die Nachbarn prüfen, eine Ecke kann näher sein als die Stelle geradeaus
    const b = (Math.min(1.2, Math.asin(Math.min(1, r / e))) * WINKEL) / TAU;
    t = 0;
    for (const q of [0, b * 0.5, -b * 0.5, b, -b]) {
      const s = rad(h, k, w + q),
        g = ((w + q + 0.5) * TAU) / WINKEL,
        ex = dx - Math.cos(g) * s,
        ez = dz - Math.sin(g) * s,
        l = Math.hypot(ex, ez) || 1e-4;
      if (r - l > t) {
        t = r - l;
        richtung.x = ex / l;
        richtung.z = ez / l;
      }
    }
  }
  return Math.max(0, t);
}
