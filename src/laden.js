// Modelle laden und vorhalten
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { gibGesicht } from './gesicht.js';
import { HAUT } from './daten/haut.js';
const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  lager = new Map();
export const glb = url => {
  if (!lager.has(url))
    lager.set(
      url,
      L.loadAsync(url).catch(e => {
        lager.delete(url);
        throw e;
      })
    );
  return lager.get(url);
};
// Schärfere Hautbilder kommen nach, sobald das Tier schon zu sehen ist. Sie ersetzen das Bild in der vorhandenen Textur, so gilt es für alle Exemplare.
async function schaerfe(id, g) {
  if (!HAUT[id] || g.userData.scharf) return;
  g.userData.scharf = 1;
  const jeBild = new Map();
  g.scene.traverse(o => {
    for (const t of [o.material?.map, o.material?.normalMap]) {
      const a = t && g.parser.associations.get(t),
        d = a && g.parser.json.textures[a.textures],
        i = d && (d.extensions?.EXT_texture_webp?.source ?? d.source);
      if (i !== undefined) jeBild.set(i, (jeBild.get(i) || new Set()).add(t));
    }
  });
  await Promise.all(
    HAUT[id].map(async i => {
      try {
        const r = await fetch(`assets/haut/${id}_${i}.webp`);
        if (!r.ok) return;
        const b = await createImageBitmap(await r.blob(), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        for (const t of jeBild.get(i) || []) {
          t.dispose();
          t.source = new THREE.Source(b);
          t.anisotropy = 8;
          t.needsUpdate = true;
        }
      } catch {} // offline ohne diese Datei: Das normale Bild bleibt
    })
  );
}
export async function tierModell(id) {
  const g = await glb(`assets/tiere/${id}.glb`),
    s = clone(g.scene);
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
  schaerfe(id, g);
  return { szene: s, clips: g.animations };
}
// Gibt Skelett und eigene Materialien wieder frei. Geometrie und Bilder bleiben im Lager, weil sie wieder gebraucht werden.
export const raeumeTier = s =>
  s.traverse(o => {
    if (o.isSkinnedMesh) o.skeleton.dispose();
    if (o.isMesh && o.userData.eigenesMaterial) o.material.dispose();
  });
export async function pflanzenModell(id) {
  const g = await glb(`assets/pflanzen/${id}.glb`);
  return g.scene;
}
