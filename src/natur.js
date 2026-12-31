// Gemeinsames Material für alle Pflanzen: ein Blatt-Atlas, eine Rinde, ein Wind. Dadurch wirkt die Natur wie aus einem Guss.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
export const wind = { uZ: { value: 0 }, uWind: { value: 1 }, uTon: { value: new THREE.Color(1, 1, 1) }, uNah: { value: 0 }, uSchnee: { value: 0 }, uNass: { value: 0 } };
import { textur } from './laden.js';
let mats = null;
const lade = (u, srgb, wdh) =>
  textur(u).then(t => {
    t.flipY = false;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (wdh) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  });
// Böen laufen als Wellen über das Gelände. w.x = wie biegsam, w.y = eigene Phase
export const WIND = `uniform float uZ,uWind;
vec3 wehe(vec3 o,vec2 w,float hoehe){float boe=.55+.45*sin(uZ*.55+o.x*.11+o.z*.07)+.35*sin(uZ*.23-o.z*.09);float k=w.x*w.x*uWind*hoehe;float f=uZ*(2.1+w.y*.8)+w.y*6.283+o.x*.35+o.z*.3;return vec3((.055*boe+.035*sin(f)*boe)*k,(.028*sin(f*1.31+1.)*boe-.02*boe)*k,(.02*boe+.03*cos(f*.87)*boe)*k);}`;
// Was dicht vor der Kamera steht, wird durchscheinend
export const durch = s => {
  s.uniforms.uNah = wind.uNah;
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uNah;')
    .replace(
      '#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\nif(uNah>0.){float dn=vViewPosition.z/uNah;if(dn<.8){float b=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(smoothstep(.6,.67,dn)<=b)discard;}}'
    );
};
const verpflanze = (m, blatt) => {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, wind);
    durch(s);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec2 aWind;varying float vHell;${WIND}`)
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed=position;
#ifdef USE_INSTANCING
vec3 o0=instanceMatrix[3].xyz;float gs=length(instanceMatrix[0].xyz);mat3 inM=mat3(instanceMatrix);
#else
vec3 o0=vec3(0.);float gs=1.;mat3 inM=mat3(1.);
#endif
vec3 we=wehe(o0+inM*position,aWind,max(length(position)*.55,1.2)*gs);transformed+=transpose(inM)*we/(gs*gs);vHell=.86+.28*fract(sin(dot(o0.xz,vec2(12.98,78.23)))*437.5);`
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHell;uniform vec3 uTon;uniform float uSchnee,uNass;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\ndiffuseColor.rgb*=1.-.2*uNass;roughnessFactor*=1.-.4*uNass;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb*=vHell${blatt ? '*uTon' : ''};`);
    // Schnee bleibt auf allem liegen, was nach oben zeigt
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>\nif(uSchnee>0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.66,.71),smoothstep(${blatt ? '-.35,.35' : '-.05,.5'},(vec4(normal,0.)*viewMatrix).y)*uSchnee*.86);`
    );
    if (blatt)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
{vec3 ld=directionalLights[0].direction;float gegen=pow(max(dot(normalize(-vViewPosition),-ld),0.),2.)*.5+max(-dot(normal,ld),0.)*.55;reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.15,.5)*directionalLights[0].color*gegen*.16;}
#endif`
      );
  };
  m.customProgramCacheKey = () => 'natur' + (blatt ? 'B' : 'R');
  return m;
};
// Birkenrinde: weiß mit dunklen Querstrichen, unten rissig. Wird gezeichnet, nicht geladen
const birkenbild = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#d9d4c8';
  x.fillRect(0, 0, 256, 256);
  let s = 77;
  const z = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    x.fillStyle = `rgba(${z() < 0.5 ? '255,250,240' : '150,140,125'},${0.12 + z() * 0.2})`;
    x.fillRect(z() * 256 - 20, z() * 256, 20 + z() * 70, 1 + z() * 4);
  }
  for (let i = 0; i < 46; i++) {
    const a = z() * 256,
      b = z() * 250,
      w = 8 + z() * z() * 70,
      h = 1.5 + z() * z() * 9;
    x.fillStyle = `rgba(38,32,28,${0.55 + z() * 0.4})`;
    for (const d of [0, -256]) {
      x.beginPath();
      x.ellipse(a + d + w / 2, b, w / 2, h / 2, 0, 0, 7);
      x.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
};
export async function naturMaterial() {
  return (mats ||= (async () => {
    // hakt das Netz, darf der nächste Versuch neu laden
    const [b, r, n] = await Promise.all([
      lade('assets/natur/blatt.webp', true),
      lade('assets/natur/rinde.webp', true, true),
      lade('assets/natur/rinde_n.webp', false, true),
    ]).catch(e => {
      mats = null;
      throw e;
    });
    return {
      blatt: verpflanze(
        new THREE.MeshStandardMaterial({
          name: 'blatt',
          map: b,
          alphaTest: 0.42,
          side: THREE.DoubleSide,
          roughness: 0.78,
          vertexColors: true,
          envMapIntensity: 0.7,
        }),
        1
      ),
      rinde: verpflanze(
        new THREE.MeshStandardMaterial({
          name: 'rinde',
          map: r,
          normalMap: n,
          normalScale: new THREE.Vector2(1.2, 1.2),
          roughness: 0.95,
          vertexColors: true,
        }),
        0
      ),
      birke: verpflanze(new THREE.MeshStandardMaterial({ name: 'birke', map: birkenbild(), roughness: 0.9, vertexColors: true }), 0),
    };
  })());
}
// Schatten müssen sich mitbewegen und die Blattform behalten
export const tiefe = b => {
  const m = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: b.map,
    alphaTest: b.alphaTest,
    side: THREE.DoubleSide,
  });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, wind);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aWind;${WIND}`).replace(
      '#include <begin_vertex>',
      `vec3 transformed=position;
#ifdef USE_INSTANCING
vec3 o0=instanceMatrix[3].xyz;float gs=length(instanceMatrix[0].xyz);mat3 inM=mat3(instanceMatrix);transformed+=transpose(inM)*wehe(o0+inM*position,aWind,max(length(position)*.55,1.2)*gs)/(gs*gs);
#endif`
    );
  };
  m.customProgramCacheKey = () => 'naturT';
  return m;
};
// Gepackte Koordinaten in Meter zurückrechnen, damit Wind und Instanzen mit echten Maßen arbeiten
export const richteGeo = o => {
  const g = o.geometry;
  if (g.userData.fertig) return g;
  o.updateWorldMatrix(true, false);
  for (const n of ['position', 'normal']) {
    const a = g.attributes[n],
      f = new Float32Array(a.count * 3),
      v = new THREE.Vector3();
    for (let i = 0; i < a.count; i++) v.fromBufferAttribute(a, i).toArray(f, i * 3);
    g.setAttribute(n, new THREE.BufferAttribute(f, 3));
  }
  g.applyMatrix4(o.matrixWorld);
  if (g.attributes.uv1) {
    g.setAttribute('aWind', g.attributes.uv1);
    g.deleteAttribute('uv1');
  }
  g.userData.fertig = 1;
  return g;
};
// Leichte Fassungen für Schatten, Kiesel und alles in der Ferne. Entstehen beim ersten Laden aus den vollen Modellen.
export const mitIndex = (g, ix) => {
  const n = new THREE.BufferGeometry();
  for (const k in g.attributes) n.setAttribute(k, g.attributes[k]);
  n.setIndex(new THREE.BufferAttribute(ix, 1));
  return n;
};
const alsIndex = g => (g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i));
export async function vereinfache(g, anteil, fehler = 0.06) {
  await MeshoptSimplifier.ready;
  const ix = alsIndex(g),
    ziel = Math.max(60, Math.round((ix.length * anteil) / 3) * 3);
  if (ziel >= ix.length) return g;
  const [neu] = MeshoptSimplifier.simplify(ix, g.attributes.position.array, 3, ziel, fehler, ['Permissive']);
  return mitIndex(g, neu);
}
// Laub besteht aus vielen kleinen Karten: Ein Teil fällt weg, der Rest wird größer. So bleibt die Krone gleich dicht.
export function lichte(g, anteil) {
  const ix = alsIndex(g),
    P = g.attributes.position,
    n = P.count,
    chef = Int32Array.from({ length: n }, (_, i) => i);
  if (ix.length < 600) return g;
  const wurzel = i => {
    while (chef[i] !== i) i = chef[i] = chef[chef[i]];
    return i;
  };
  const eins = (a, b) => {
    chef[wurzel(a)] = wurzel(b);
  };
  const ort = new Map();
  for (let i = 0; i < n; i++) {
    const k = `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`;
    ort.has(k) ? eins(i, ort.get(k)) : ort.set(k, i);
  }
  for (let i = 0; i < ix.length; i += 3) {
    eins(ix[i], ix[i + 1]);
    eins(ix[i], ix[i + 2]);
  }
  const karten = new Map();
  for (let i = 0; i < n; i++) {
    const w = wurzel(i);
    let k = karten.get(w);
    if (!k) karten.set(w, (k = { e: [], m: new THREE.Vector3() }));
    k.e.push(i);
    k.m.x += P.getX(i);
    k.m.y += P.getY(i);
    k.m.z += P.getZ(i);
  }
  if (karten.size < 24) return g;
  const pos = Float32Array.from(P.array),
    bleibt = new Set(),
    f = Math.min(1.7, 0.94 / Math.sqrt(anteil));
  let nr = 0;
  for (const [w, k] of karten) {
    nr++;
    if (Math.floor(nr * anteil) === Math.floor((nr - 1) * anteil)) continue;
    bleibt.add(w);
    k.m.divideScalar(k.e.length);
    for (const i of k.e) {
      pos[i * 3] = k.m.x + (pos[i * 3] - k.m.x) * f;
      pos[i * 3 + 1] = k.m.y + (pos[i * 3 + 1] - k.m.y) * f;
      pos[i * 3 + 2] = k.m.z + (pos[i * 3 + 2] - k.m.z) * f;
    }
  }
  const neu = [];
  for (let i = 0; i < ix.length; i += 3) if (bleibt.has(wurzel(ix[i]))) neu.push(ix[i], ix[i + 1], ix[i + 2]);
  const r = mitIndex(g, Uint32Array.from(neu));
  r.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return r;
}
