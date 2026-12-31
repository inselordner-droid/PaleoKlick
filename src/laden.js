// Modelle laden und vorhalten
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { gibGesicht } from './gesicht.js';
import { HAUT } from './daten/haut.js';
// Tablets und Telefone haben wenig Grafikspeicher: Dort gelten überall kleinere Grenzen
export const MOBIL = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || /[?&]mobil/.test(location.search);
const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  lager = new Map(), // Adresse → {p: Versprechen, g: Modell, nutzer, zuletzt}
  BEHALTE = MOBIL ? 3 : 14, // so viele unbenutzte Tiere bleiben im Speicher
  warte = ms => new Promise(r => setTimeout(r, ms));
// Holt eine Datei; bei Aussetzern im WLAN bis zu vier Versuche, hängende Verbindungen werden abgebrochen
export async function hole(url, art = 'arrayBuffer') {
  for (let i = 0; ; i++) {
    const c = new AbortController(),
      uhr = setTimeout(() => c.abort(), 20000 + i * 20000);
    try {
      const r = await fetch(url, { signal: c.signal });
      if (r.ok) return await r[art]();
      if (r.status === 404) throw Object.assign(Error(`fehlt: ${url}`), { fehlt: 1 });
      throw Error(`${r.status} ${url}`);
    } catch (e) {
      if (e.fehlt || i > 2) throw e;
      await warte(400 * 3 ** i);
    } finally {
      clearTimeout(uhr);
    }
  }
}
const eintrag = url => {
  let e = lager.get(url);
  if (!e) {
    e = { nutzer: 0, zuletzt: 0 };
    e.p = hole(url)
      .then(b => L.parseAsync(b, ''))
      .then(
        g => (e.g = g),
        x => {
          lager.delete(url);
          throw x;
        }
      );
    lager.set(url, e);
  }
  e.zuletzt = performance.now();
  return e;
};
export const glb = url => eintrag(url).p;
const bilder = m => ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'].map(k => m[k]).filter(Boolean);
function verwirf(url, e) {
  lager.delete(url);
  e.weg = 1;
  e.g.scene.traverse(o => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const m of [o.material].flat()) {
      for (const t of bilder(m)) {
        t.dispose();
        t.source.data?.close?.();
      }
      m.dispose();
    }
  });
}
// Räumt Tiere weg, die gerade niemand zeigt; die zuletzt gesehenen bleiben
export function raeumeLager(behalte = BEHALTE) {
  const frei = [...lager].filter(([u, e]) => u.startsWith('assets/tiere/') && e.g && !e.nutzer).sort((a, b) => b[1].zuletzt - a[1].zuletzt);
  for (const [u, e] of frei.slice(behalte)) verwirf(u, e);
}
export const lagerStand = () => [...lager].map(([u, e]) => [u, e.nutzer]);

// Schärfere Hautbilder kommen nach, sobald das Tier schon zu sehen ist. Sie ersetzen das Bild in der vorhandenen Textur, so gilt es für alle Exemplare.
let reihe = Promise.resolve(); // eins nach dem anderen, sonst liegen viele große Bilder gleichzeitig im Speicher
async function schaerfe(id, e) {
  const g = e.g;
  if (!HAUT[id] || g.userData.scharf) return;
  g.userData.scharf = 1;
  const farbe = new Map(),
    neigung = new Map();
  g.scene.traverse(o => {
    for (const [t, M] of [[o.material?.map, farbe], [o.material?.normalMap, neigung]]) {
      const a = t && g.parser.associations.get(t),
        d = a && g.parser.json.textures[a.textures],
        i = d && (d.extensions?.EXT_texture_webp?.source ?? d.source);
      if (i !== undefined) M.set(i, (M.get(i) || new Set()).add(t));
    }
  });
  for (const i of HAUT[id]) {
    const M = farbe.has(i) ? farbe : neigung;
    // Auf Tablets nur das Farbbild scharf, und das auch nur, solange wenige Arten zu sehen sind
    if (MOBIL && (M === neigung || [...lager.values()].filter(x => x.nutzer).length > 3)) continue;
    reihe = reihe.then(async () => {
      if (e.weg || !e.nutzer) return void (g.userData.scharf = 0);
      try {
        const b = await createImageBitmap(await hole(`assets/haut/${id}_${i}.webp`, 'blob'), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        if (e.weg) return b.close();
        const alt = new Set();
        for (const t of M.get(i) || []) {
          alt.add(t.source.data);
          t.dispose();
          t.source = new THREE.Source(b);
          t.anisotropy = 8;
          t.needsUpdate = true;
        }
        alt.forEach(x => x?.close?.());
      } catch {} // offline ohne diese Datei: Das normale Bild bleibt
    });
  }
}
export async function tierModell(id) {
  const e = eintrag(`assets/tiere/${id}.glb`);
  e.nutzer++;
  let g;
  try {
    g = await e.p;
  } catch (x) {
    e.nutzer--;
    throw x;
  }
  const s = clone(g.scene);
  s.userData.lager = e;
  s.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
      const m = o.material;
      if (m.map) m.map.anisotropy = 8;
      if (!m.userData.klar) {
        m.userData.klar = 1;
        m.side = m.alphaTest > 0 ? THREE.DoubleSide : m.side;
        m.envMapIntensity = 0.9;
      }
    }
  });
  gibGesicht(s, id, g.scene);
  schaerfe(id, e);
  return { szene: s, clips: g.animations };
}
// Gibt Skelett und eigene Materialien wieder frei. Geometrie und Bilder bleiben im Lager, bis raeumeLager() sie verwirft.
export const raeumeTier = s => {
  if (s.userData.lager) {
    s.userData.lager.nutzer--;
    s.userData.lager = null;
  }
  s.traverse(o => {
    if (o.isSkinnedMesh) o.skeleton.dispose();
    if (o.isMesh && o.userData.eigenesMaterial) o.material.dispose();
  });
};
// Einzelne Bilder (Boden, Rinde, Blätter): zwei weitere Versuche, wenn das Netz hakt
const TL = new THREE.TextureLoader();
export async function textur(u) {
  for (let i = 0; ; i++)
    try {
      return await TL.loadAsync(u);
    } catch (e) {
      if (i > 1) throw Error(`fehlt: ${u}`);
      await warte(500 * 3 ** i);
    }
}
export async function pflanzenModell(id) {
  const g = await glb(`assets/pflanzen/${id}.glb`);
  return g.scene;
}
