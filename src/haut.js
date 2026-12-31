// Feinstruktur der Haut: ein kachelbares Bild mit unregelmäßigen Schuppen (rot, grün = Neigung, blau = Höhe), einmal gerechnet
import * as THREE from 'three';
let bild;
export function schuppenBild() {
  if (bild) return bild;
  const N = 512,
    Z = 34, // Schuppen je Kante
    P = [],
    H = new Float32Array(N * N),
    D = new Uint8Array(N * N * 4);
  let k = 7;
  const z = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < Z * Z; i++) P.push([z() * 0.78 + 0.11, z() * 0.78 + 0.11, z()]);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = (x / N) * Z,
        v = (y / N) * Z,
        a = Math.floor(u),
        b = Math.floor(v);
      let e = 9,
        f = 9,
        g = 0;
      for (let j = -1; j < 2; j++)
        for (let i = -1; i < 2; i++) {
          const p = P[((b + j + Z) % Z) * Z + ((a + i + Z) % Z)],
            // jede zweite Reihe versetzt, wie bei echten Schuppen
            d = Math.hypot(a + i + p[0] + ((b + j) & 1) * 0.5 - 0.25 - u, b + j + p[1] - v);
          if (d < e) ((f = e), (e = d), (g = p[2]));
          else if (d < f) f = d;
        }
      const r = Math.min(1, (f - e) * 2.6); // 0 in der Furche
      H[y * N + x] = Math.sqrt(r) * (0.72 + 0.28 * g) * (1 - e * e * 0.35);
    }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const h = (i, j) => H[((y + j + N) % N) * N + ((x + i + N) % N)],
        i = (y * N + x) * 4,
        s = t => Math.max(0, Math.min(255, 127.5 - t * 210));
      D[i] = s(h(1, 0) - h(-1, 0));
      D[i + 1] = s(h(0, 1) - h(0, -1));
      D[i + 2] = h(0, 0) * 255;
      D[i + 3] = 255;
    }
  bild = new THREE.DataTexture(D, N, N);
  bild.wrapS = bild.wrapT = THREE.RepeatWrapping;
  bild.magFilter = THREE.LinearFilter;
  bild.minFilter = THREE.LinearMipmapLinearFilter;
  bild.generateMipmaps = true;
  bild.anisotropy = 8;
  bild.needsUpdate = true;
  return bild;
}
const GEFIEDERT = /^(archaeopteryx|microraptor|velociraptor|yi|oviraptor|gallimimus|mononykus|deinocheirus|dodo|moa|mammut|urmensch|ammonit|opabinia|tullimonstrum|quetzalcoatlus|pteranodon|pterodactylus|tiefseeassel)/,
  GLATT = /^(megalodon|basilosaurus|dorudon|plesiosaurus|pistosaurus|sahonachelys|diplocaulus)/;
// [Dichte, Tiefe, Glanzwechsel, Streiflicht] – die Dichte in Modellmaßen
export function hautArt(a, original) {
  if (original.userData.hautArt) return original.userData.hautArt;
  const L = a.laenge,
    // Eine Schuppe misst bei Kleinen knapp einen Millimeter, bei Riesen einige Zentimeter
    schuppe = 0.0042 * Math.pow(L, 0.72),
    glatt = GLATT.test(a.id),
    feder = GEFIEDERT.test(a.id),
    v = new THREE.Vector4(1 / (schuppe * 34), feder ? 0 : glatt ? 0.22 : 0.8, feder ? 0 : glatt ? 0.12 : 0.34, a.raum === 'wasser' ? 0.9 : 0.7);
  return (original.userData.hautArt = v);
}
