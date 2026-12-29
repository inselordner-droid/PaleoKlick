// Modelle laden und vorhalten
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), lager = new Map();
export const glb = url => { if (!lager.has(url)) lager.set(url, L.loadAsync(url).catch(e => { lager.delete(url); throw e; })); return lager.get(url); };
export async function tierModell(id) {
  const g = await glb(`assets/tiere/${id}.glb`), s = clone(g.scene);
  s.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; const m = o.material; if (m.map) m.map.anisotropy = 4; if (!m.userData.klar) { m.userData.klar = 1; m.side = m.alphaTest > 0 ? THREE.DoubleSide : m.side; m.envMapIntensity = .9; } } });
  return { szene: s, clips: g.animations };
}
export async function pflanzenModell(id) { const g = await glb(`assets/pflanzen/${id}.glb`); return g.scene; }
