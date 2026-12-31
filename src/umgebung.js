// Zeitwelten: Panorama, Gelände, Licht und Pflanzen der jeweiligen Epoche. Alles in echten Metern, damit die Größen stimmen.
import * as THREE from 'three';
import { pflanzenModell, textur } from './laden.js';
import { wind, durch, naturMaterial, tiefe, richteGeo, vereinfache, lichte, mitIndex, WIND } from './natur.js';
// hor = Höhe des Horizonts im Bild (0 oben) · baum/busch/boden = [Pflanze, Anteil] · dicht = wie viel wächst · Gras gibt es erst ab dem Paläogen
export const WELTEN = {
  kambrium: { bild: 'riff', wasser: 1 },
  ordovizium: { bild: 'riff', wasser: 1 },
  silur: {
    bild: 'kueste',
    hor: 0.32,
    grund: 'fels',
    ton: 0xb3aa98,
    moos: 0x74804a,
    nebel: 0xb9c0c2,
    baum: [],
    busch: [['moos', 5]],
    boden: [['moos', 1]],
    dicht: 0.5,
    fels: 1.6,
    luft: 0xe8eef0,
  },
  devon: {
    bild: 'flussufer',
    moos: 0x68783f,
    hor: 0.46,
    grund: 'erde',
    ton: 0xc0a585,
    nebel: 0xc9cabf,
    baum: [
      ['baumfarn2', 4],
      ['kalamit', 5],
      ['baumfarn', 2],
    ],
    busch: [
      ['farn1', 3],
      ['farn2', 3],
      ['schachtelhalm', 2],
    ],
    boden: [
      ['moos', 4],
      ['farnklein', 3],
      ['streu', 1],
    ],
    dicht: 0.8,
    fels: 1,
    luft: 0xf4edd2,
  },
  karbon: {
    bild: 'sumpf',
    moos: 0x5d7040,
    hor: 0.56,
    grund: 'erde',
    ton: 0x93866a,
    nebel: 0xb4b292,
    baum: [
      ['schuppenbaum', 4],
      ['kalamit', 5],
      ['baumfarn', 4],
    ],
    busch: [
      ['farn1', 4],
      ['farn2', 3],
      ['farn3', 2],
      ['schachtelhalm', 2],
    ],
    boden: [
      ['moos', 4],
      ['farnklein', 4],
      ['streu', 3],
    ],
    dicht: 1.15,
    fels: 0.4,
    luft: 0xe9efb4,
  },
  perm: {
    bild: 'wueste',
    hor: 0.42,
    grund: 'sand',
    ton: 0xdba878,
    nebel: 0xd9b290,
    baum: [
      ['jungbaum', 2],
      ['palmfarn2', 1],
    ],
    busch: [
      ['palmfarn', 2],
      ['farn3', 2],
      ['strauch2', 1],
    ],
    boden: [
      ['streu', 1],
      ['farnklein', 1],
    ],
    dicht: 0.28,
    fels: 1.7,
    luft: 0xffdcae,
    staub: 1.6,
    laub: [1.12, 1, 0.82],
  },
  trias: {
    bild: 'canyon',
    hor: 0.5,
    grund: 'sand',
    ton: 0xc9a578,
    nebel: 0xc9ad86,
    baum: [
      ['araukarie', 3],
      ['palmfarn2', 3],
      ['baumfarn2', 2],
    ],
    busch: [
      ['palmfarn', 3],
      ['farn3', 3],
      ['farn1', 1],
    ],
    boden: [
      ['farnklein', 2],
      ['streu', 2],
    ],
    dicht: 0.55,
    fels: 1.3,
    luft: 0xffe3b5,
    staub: 1.3,
    laub: [1.08, 1, 0.85],
  },
  jura: {
    bild: 'flussufer',
    moos: 0x64703a,
    hor: 0.46,
    grund: 'erde',
    ton: 0xb09c7c,
    nebel: 0xc9cabf,
    baum: [
      ['araukarie', 4],
      ['mammutbaum', 3],
      ['baumfarn', 3],
      ['palmfarn2', 2],
    ],
    busch: [
      ['farn1', 4],
      ['farn2', 3],
      ['palmfarn', 3],
      ['schachtelhalm', 1],
    ],
    boden: [
      ['farnklein', 4],
      ['moos', 2],
      ['streu', 2],
    ],
    dicht: 1,
    fels: 0.8,
    luft: 0xfff3cf,
  },
  kreide: {
    bild: 'wald',
    moos: 0x5a683a,
    hor: 0.62,
    grund: 'erde',
    ton: 0x9c8d6c,
    nebel: 0xc3ccb0,
    baum: [
      ['mammutbaum', 4],
      ['laubbaum', 3],
      ['araukarie', 2],
      ['baumfarn', 2],
    ],
    busch: [
      ['farn1', 4],
      ['farn3', 3],
      ['strauch', 3],
      ['palmfarn', 2],
    ],
    boden: [
      ['farnklein', 4],
      ['moos', 3],
      ['streu', 3],
    ],
    dicht: 1.1,
    fels: 0.7,
    luft: 0xf6f7c9,
  },
  palaeogen: {
    bild: 'sumpf',
    moos: 0x5d7040,
    hor: 0.56,
    grund: 'erde',
    ton: 0x93866a,
    nebel: 0xb4b292,
    baum: [
      ['palme', 4],
      ['laubbaum', 4],
      ['banane', 2],
    ],
    busch: [
      ['strauch', 3],
      ['farn1', 3],
      ['banane', 1],
      ['farn2', 2],
    ],
    boden: [
      ['farnklein', 3],
      ['moos', 2],
      ['streu', 3],
      ['gras2', 1],
    ],
    dicht: 1.1,
    fels: 0.4,
    luft: 0xf0f2b8,
  },
  neogen: {
    bild: 'savanne',
    hor: 0.5,
    moos: 0xb59a5c,
    grund: 'wiese',
    ton: 0xccb482,
    nebel: 0xcfcdb0,
    baum: [['schirmbaum', 5]],
    busch: [
      ['strauch2', 2],
      ['gras1', 6],
      ['gras2', 2],
    ],
    boden: [
      ['gras1', 5],
      ['streu', 1],
    ],
    dicht: 0.9,
    fels: 0.7,
    gras: [0xb79a4e, 0xd8c47c],
    luft: 0xffe9b8,
    staub: 1.2,
    laub: [1.1, 1, 0.8],
  },
  eiszeit: {
    bild: 'steppe',
    hor: 0.38,
    moos: 0xb9c0c4,
    grund: 'erde',
    ton: 0xb8a88c,
    nebel: 0xc2cfdc,
    kalt: 1,
    baum: [['tanne', 3]],
    busch: [
      ['gras1', 6],
      ['gras2', 2],
      ['strauch2', 1],
    ],
    boden: [
      ['gras1', 5],
      ['moos', 1],
    ],
    dicht: 0.7,
    fels: 1.2,
    gras: [0xb9a878, 0xd9d6c6],
    luft: 0xffffff,
    schnee: 1,
    laub: [0.95, 0.97, 0.95],
  },
  heute: {
    bild: 'savanne',
    hor: 0.5,
    grund: 'wiese',
    ton: 0xacb584,
    nebel: 0xcfd6bd,
    baum: [
      ['laubbaum', 4],
      ['tanne', 3],
      ['jungbaum', 1],
    ],
    busch: [
      ['strauch', 3],
      ['farn1', 2],
      ['gras2', 4],
    ],
    boden: [
      ['gras2', 4],
      ['farnklein', 2],
      ['streu', 1],
    ],
    dicht: 0.9,
    fels: 0.7,
    gras: [0x7f9a48, 0xb3bd68],
    luft: 0xfff6cf,
  },
};
const tex = new Map();
export const bildTex = (u, srgb = true) => {
  if (!tex.has(u))
    tex.set(
      u,
      textur(u).then(t => {
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 8;
        return t;
      }).catch(e => {
        tex.delete(u); // beim nächsten Mal neu versuchen
        throw e;
      })
    );
  return tex.get(u);
};
const PI = Math.PI,
  zz = s => () => (s = (s * 16807) % 2147483647) / 2147483647,
  zeit = wind.uZ,
  weich = (a, b, x) => {
    x = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
export const nah = wind.uNah;
const durchM = (m, name) => {
  const alt = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    alt?.(s, r);
    durch(s);
  };
  m.customProgramCacheKey = () => 'd-' + name;
  return m;
};
export const hs = (x, y) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export const rau = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y);
  let f = x - i,
    g = y - j;
  f = f * f * (3 - 2 * f);
  g = g * g * (3 - 2 * g);
  return (hs(i, j) * (1 - f) + hs(i + 1, j) * f) * (1 - g) + (hs(i, j + 1) * (1 - f) + hs(i + 1, j + 1) * f) * g;
};
// Dasselbe Rauschen als kleines Bild: ein Zugriff statt vier Berechnungen je Bildpunkt
export const rauBild = (() => {
  const n = 256,
    d = new Uint8Array(n * n * 4);
  let s = 9241;
  for (let i = 0; i < n * n; i++) {
    s = (s * 16807) % 2147483647;
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = (s >> 8) & 255;
    d[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();
export const RAUBILD =
  'uniform sampler2D uRau;float rau(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(uRau,(i+f+.5)/256.).r;}';
const teile = {}; // Pflanze → Bauteile mit gemeinsamem Material
export async function teil(id) {
  return (teile[id] ||= (async () => {
    const s = await pflanzenModell(id),
      M = await naturMaterial(),
      T = [],
      b = new THREE.Box3();
    s.updateMatrixWorld(true);
    const L = [];
    s.traverse(o => o.isMesh && L.push(o));
    for (const o of L) {
      const geo = richteGeo(o);
      geo.computeBoundingBox();
      b.union(geo.boundingBox);
      const blatt = o.material.name === 'blatt',
        fern = blatt ? lichte(geo, 0.4) : await vereinfache(geo, /rinde|birke/.test(o.material.name) ? 0.3 : 0.16);
      T.push({
        geo,
        fern,
        schatten: fern === geo ? null : mitIndex(fern, fern.index.array),
        winzig: blatt || /rinde|birke/.test(o.material.name) ? fern : await vereinfache(geo, 0.05, 0.2),
        mat: M[o.material.name] || stein(o.material, id),
        blatt,
      });
    }
    return {
      T,
      h: b.max.y,
      b: Math.max(b.max.x - b.min.x, b.max.z - b.min.z),
      x: (b.max.x + b.min.x) / 2,
      z: (b.max.z + b.min.z) / 2,
      y: b.min.y,
      bx: b.max.x - b.min.x,
      bz: b.max.z - b.min.z,
    };
  })());
}
// Felsen und Totholz: unten vom Boden eingestaubt, oben bemoost – so sitzen sie im Gelände statt darauf
export const steinU = {
  uErde: { value: new THREE.Color() },
  uMoos: { value: new THREE.Color() },
  uMo: { value: 0 },
  uSchnee: wind.uSchnee,
  uNass: wind.uNass,
};
function stein(m, id) {
  m = m.clone();
  m.metalness = 0;
  m.metalnessMap = null;
  m.roughness = 0.95;
  m.envMapIntensity = 0.5;
  m.name = 'stein';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, steinU);
    durch(s);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;varying vec3 vWn;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n#ifdef USE_INSTANCING\nvWp=(instanceMatrix*vec4(transformed,1.)).xyz;vWn=normalize(mat3(instanceMatrix)*objectNormal);\n#else\nvWp=transformed;vWn=objectNormal;\n#endif'
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vWp;varying vec3 vWn;uniform vec3 uErde,uMoos;uniform float uMo,uSchnee,uNass;${RAUSCH}`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
float gl=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,uErde*(.35+gl*2.6),.45);float ra=rau(vWp.xz*2.3+vWp.y*1.7)*.6+rau(vWp.xz*9.+vWp.y*6.)*.4;diffuseColor.rgb=mix(diffuseColor.rgb,uErde*(.3+.35*ra),(1.-smoothstep(.0,.34,vWp.y-ra*.16))*.75);diffuseColor.rgb=mix(diffuseColor.rgb,uMoos*(.35+gl*2.4+ra*.4),smoothstep(.35,.85,vWn.y+ra*.7-.35)*uMo*(1.-uSchnee));diffuseColor.rgb*=1.-.33*uNass;
// Schneehaube mit unruhigem Rand
if(uSchnee>0.){float sn=max(smoothstep(.3,.52,vWn.y+(ra-.5)*.55),(1.-smoothstep(.02,.2,vWp.y-ra*.2))*.8);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.64,.69)*(.92+.12*ra),sn*uSchnee);}`
      );
  };
  m.customProgramCacheKey = () => 'stein';
  return m;
}

export class Umgebung {
  constructor() {
    this.kulisse = new THREE.Group();
    this.pflanzen = new THREE.Group();
    this.hindernisse = [];
    this.weide = [];
    this.schatten = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-PI / 2), new THREE.ShadowMaterial({ opacity: 0.38 }));
    this.schatten.receiveShadow = true;
    this.schatten.visible = false;
  }
  hoehe(x, z) {
    const r = Math.hypot(x, z),
      a = weich(this.R * 1.12, this.R * 1.35 + 14, r);
    return a <= 0
      ? 0
      : a *
          ((rau(x * 0.05 + 9, z * 0.05) - 0.42) * 3.2 + (rau(x * 0.16, z * 0.16 + 4) - 0.5) * 0.8) *
          (1 - weich(this.rr * 0.55, this.rr * 0.9, r));
  }
  async baue(era, R, H, wasser, auge) {
    // auge: Kamerahöhe, damit Bild- und Bodenhorizont zusammenpassen
    const W = (this.W = wasser
      ? { bild: 'riff', hor: 0.44, grund: 'sand', ton: 0x8fb3ad, nebel: 0x2f7f95, wasser: 1 }
      : WELTEN[era].wasser
        ? WELTEN.devon
        : WELTEN[era]);
    this.R = R;
    const rr = (this.rr = wasser ? R * 7 : Math.max(85, R * 5));
    const rnd = zz(7919 + era.length * 101 + ((R * 13) | 0));
    const [bild, bf, bn] = await Promise.all([
      bildTex(`assets/welten/${W.bild}.webp`),
      bildTex(`assets/boden/${W.grund}_farbe.jpg`),
      bildTex(`assets/boden/${W.grund}_normal.jpg`, false),
    ]);
    const hf = wasser ? 0x5fb0bd : W.kalt ? 0x3f6cab : W.bild === 'wueste' || W.bild === 'canyon' ? 0xe0cdb0 : 0xdfe4dc,
      hh = ((rr * 2 * PI) / 4) * 0.5667 * (wasser ? 1.25 : 1);
    // Panorama: Bild viermal weich überblendet um die Szene
    const wand = new THREE.Mesh(
      new THREE.CylinderGeometry(rr, rr, hh, 64, 1, true),
      new THREE.MeshBasicMaterial({ map: bild, side: THREE.BackSide, fog: false, toneMapped: false })
    );
    wand.position.y = auge + hh * (W.hor - 0.5);
    const uO = { value: new THREE.Color(hf) };
    wand.material.onBeforeCompile = s => {
      s.uniforms.uOben = uO;
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <map_fragment>',
          'float u4=(1.-vMapUv.x)*4.,fu=fract(u4);vec2 gx=vec2(dFdx(u4),dFdx(vMapUv.y)),gy=vec2(dFdy(u4),dFdy(vMapUv.y));vec4 b1=textureGrad(map,vec2(fu,vMapUv.y),gx,gy),b2=textureGrad(map,vec2(fract(fu+.5),vMapUv.y),gx,gy);float ra=min(fu,1.-fu);diffuseColor*=mix(b2,b1,smoothstep(.02,.13,ra));diffuseColor.rgb=mix(diffuseColor.rgb,uOben,smoothstep(.8,.99,vMapUv.y));'
        )
        .replace('#include <common>', '#include <common>\nuniform vec3 uOben;');
    };
    wand.material.customProgramCacheKey = () => 'wand';
    if (wasser) wand.material.color.set(0x9fd3dc);
    this.kulisse.add(wand);
    const oben = new THREE.Mesh(
      new THREE.CircleGeometry(rr, 48).rotateX(PI / 2),
      new THREE.MeshBasicMaterial({ color: hf, fog: false, toneMapped: false })
    );
    oben.position.y = wand.position.y + hh / 2;
    this.kulisse.add(oben);
    // Gelände: in der Mitte eben, nach außen sanft hügelig; läuft in das Panorama aus
    const g = new THREE.RingGeometry(0, 1, 96, 56).rotateX(-PI / 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        r = Math.hypot(x, z),
        q = r > 1e-6 ? ((r * r * 0.72 + r * 0.28) * rr * 0.985) / r : 0;
      p.setXYZ(i, x * q, wasser ? 0 : this.hoehe(x * q, z * q), z * q);
    }
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({
        map: bf,
        normalMap: bn,
        color: W.ton,
        roughness: 1,
        metalness: 0,
        transparent: true,
        envMapIntensity: wasser ? 1 : 0.55,
      }),
      uB = {
        uR: { value: R },
        uRR: { value: rr },
        uK: { value: wasser ? Math.max(R * 0.5, 0.12) : R < 4 ? 1.1 : R < 25 ? 2.4 : 4 },
        uMoos: { value: new THREE.Color(W.moos || 0) },
        uZ: zeit,
        uRau: { value: rauBild },
      };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uB);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform float uR,uRR,uK,uZ;uniform vec3 uMoos;${RAUBILD}`)
        .replace(
          '#include <map_fragment>',
          `vec2 u1=vW.xz/uK,u2=mat2(.8,-.6,.6,.8)*vW.xz/(uK*3.7);vec3 t=mix(texture2D(map,u1).rgb,texture2D(map,u2).rgb,.45);float sk=${wasser ? 'uR' : '(6.+uR*.35)'};float n=rau(vW.xz/sk*2.3)*.6+rau(vW.xz/sk*7.)*.4;t=mix(vec3(dot(t,vec3(.3,.6,.1))),t,.55);diffuseColor.rgb*=t*(.72+.6*n);
${wasser ? '' : 'float sa=smoothstep(.45,.75,rau(vW.xz/sk*3.1+31.)*.7+rau(vW.xz/sk*13.)*.3);diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*(.34+.1*n)*vec3(1.08,1.,.88),sa*.5);'}
${W.moos ? 'float mo=smoothstep(.38,.82,rau(vW.xz/sk*4.+9.)*.5+rau(vW.xz/sk*17.)*.28+rau(vW.xz*3.1)*.22);diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb,uMoos*(.35+t*1.5),.72),mo*.72);' : ''}float e=length(vW.xz)/uRR;diffuseColor.a*=1.-smoothstep(.5,.93,e+n*.12);${wasser ? 'vec2 q=vW.xz/uR*5.;float c=abs(sin(q.x*2.1+rau(q+uZ*.35)*5.+uZ*.6))*abs(sin(q.y*1.9+rau(q.yx-uZ*.3)*5.-uZ*.5));diffuseColor.rgb*=1.+.9*pow(1.-c,7.);' : ''}`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `vec3 nm=texture2D(normalMap,vW.xz/uK).xyz*2.-1.;normal=normalize(normal+mat3(viewMatrix)*vec3(nm.x,0.,-nm.y)*${wasser ? '.55' : '.7'});`
        );
    };
    m.customProgramCacheKey = () => 'boden' + (wasser ? 'W' : 'L') + (W.moos ? 'M' : '');
    m.normalMapType = THREE.ObjectSpaceNormalMap;
    const boden = new THREE.Mesh(g, m);
    boden.receiveShadow = true;
    this.kulisse.add(boden);
    this.nebel = new THREE.Fog(W.nebel, rr * 0.15, rr * 1.1);
    wind.uWind.value = W.staub ? 1.35 : 1;
    wind.uTon.value.setRGB(...(W.laub || [1, 1, 1]));
    steinU.uErde.value.set(W.ton);
    steinU.uMoos.value.set(W.moos || W.ton);
    steinU.uMo.value = W.moos ? 0.75 : 0.25;
    this.schwebe(R, wasser ? H : Math.min(R * 0.8 + 1.5, 9), wasser ? 0xd8f6ff : W.luft, W.schnee, W.staub || 1);
    if (wasser) this.riff(R, H, rnd);
    else await this.bewachse(W, R, rnd);
    return this;
  }
  async bewachse(W, R, rnd) {
    const alle = [...new Set([...W.baum, ...W.busch, ...W.boden].map(l => l[0]).concat('fels1', 'fels2', 'fels3', 'stamm', 'ast'))],
      mod = Object.fromEntries(await Promise.all(alle.map(async id => [id, await teil(id)]))),
      platz = Object.fromEntries(alle.map(i => [i, []]));
    const topf = l => l.flatMap(([id, n]) => Array(n).fill(id)),
      wahl = t => t[(rnd() * t.length) | 0],
      up = new THREE.Vector3(0, 1, 0),
      aussen = R * 1.12,
      hatBaum = W.baum.length > 0;
    const setz = (id, x, z, s, tief = 0, kipp = 0) => {
      const y = this.hoehe(x, z) - tief,
        q = new THREE.Quaternion().setFromAxisAngle(up, rnd() * 6.28);
      if (kipp) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (rnd() - 0.5) * kipp));
      platz[id].push({
        m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * (0.92 + rnd() * 0.16), s)),
        r: Math.hypot(x, z),
        q,
        x,
        z,
        s,
      });
      return platz[id].at(-1);
    };
    const frei = (x, z, r) => this.hindernisse.every(h => Math.hypot(h.x - x, h.z - z) > h.r + r);
    // Bäume stehen locker in Gruppen um die Lichtung
    const tb = topf(W.baum);
    if (hatBaum) {
      const n = Math.round(46 * Math.min(1.15, 0.35 + W.dicht * 0.7)),
        r0 = aussen + 2.2 + R * 0.06,
        r1 = this.rr * 0.62;
      for (let i = 0; i < n; i++) {
        const id = wahl(tb),
          u = i / n,
          krone = mod[id].b * 0.5,
          r = Math.max(r0 + (r1 - r0) * Math.pow(u, 1.35) + rnd() * 2, R < 6 ? aussen + 1.5 + krone * 1.25 : 0),
          w = i * 2.39996 + rnd() * 0.7,
          x = Math.cos(w) * r,
          z = Math.sin(w) * r,
          s = 0.75 + rnd() * 0.5;
        setz(id, x, z, s, 0.06);
        const h = mod[id].h * s;
        if (r < R * 1.5 + 4) {
          const k = Math.max(0, r - Math.min(h * 0.16, 3)) / r;
          this.weide.push(new THREE.Vector3(x * k, h * (h < 7 ? 0.72 : 0.5), z * k));
        }
        if (r < R * 1.3 + 6) this.hindernisse.push({ x, z, r: Math.max(0.12, h * 0.035), h });
      }
    }
    // Felsen und Totholz: echte Hindernisse, auch auf der Lichtung
    const nf = Math.round(4 * W.fels + 2);
    for (let i = 0; i < nf + 22 * W.fels; i++) {
      const innen = i < nf,
        id = innen && i === 1 && hatBaum ? 'stamm' : !innen && hatBaum && i % 6 === 0 ? 'stamm' : 'fels' + (1 + ((rnd() * 3) | 0)),
        p = mod[id];
      const gr = innen ? Math.min(3.2, R * (0.09 + rnd() * 0.12)) : Math.min(6, (0.5 + rnd() * rnd() * 5) * (R < 4 ? 0.5 : 1)),
        s = gr / p.b,
        w = i * 2.39996 + rnd(),
        r = innen ? R * (0.5 + rnd() * 0.42) : aussen + gr * 0.6 + rnd() * rnd() * (R + 28);
      const x = Math.cos(w) * r,
        z = Math.sin(w) * r;
      if (!frei(x, z, gr * 0.6 + (innen ? R * 0.16 : 0))) continue;
      const e = setz(id, x, z, s, p.h * s * (id === 'stamm' ? 0.12 : 0.2)),
        mi = new THREE.Vector3(p.x * s, 0, p.z * s).applyQuaternion(e.q),
        ho = p.h * s * 0.8;
      if (id === 'stamm') {
        const lang = p.bx > p.bz ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
        lang.applyQuaternion(e.q);
        const br = Math.min(p.bx, p.bz) * s * 0.5,
          n = 5;
        for (let k = 0; k < n; k++) {
          const t = (k / (n - 1) - 0.5) * (gr - br * 2);
          this.hindernisse.push({ x: x + mi.x + lang.x * t, z: z + mi.z + lang.z * t, r: Math.max(br, gr * 0.1), h: ho });
        }
      } else this.hindernisse.push({ x: x + mi.x, z: z + mi.z, r: gr * 0.44, h: ho });
      for (let k = 0; k < 5; k++) {
        const a = rnd() * 6.28,
          d = gr * (0.55 + rnd() * 0.35),
          t = rnd() < 0.6 && W.boden.length ? wahl(topf(W.boden)) : null,
          X = x + mi.x + Math.cos(a) * d,
          Z = z + mi.z + Math.sin(a) * d;
        if (t) setz(t, X, Z, 0.7 + rnd() * 0.6);
        else setz('fels' + (1 + ((rnd() * 3) | 0)), X, Z, (gr * (0.06 + rnd() * 0.12)) / p.b, 0, 1);
      }
    }
    // Unterwuchs in Büscheln, dicht am Rand der Lichtung
    const tk = topf(W.busch),
      nb = Math.round(62 * W.dicht),
      weitB = 9 + R * 1.1;
    for (let i = 0; i < nb; i++) {
      const w = i * 2.39996 + rnd() * 0.8,
        r = aussen * 0.97 + Math.pow(i / nb, 1.2) * weitB,
        id = wahl(tk);
      for (let k = 0; k < 5; k++) {
        const a = rnd() * 6.28,
          d = k ? (0.35 + rnd() * 0.9) * Math.max(0.7, mod[id].b * 0.6) * (R > 20 ? 1.6 : 1) : 0,
          x = Math.cos(w) * r + Math.cos(a) * d,
          z = Math.sin(w) * r + Math.sin(a) * d,
          i2 = k < 3 ? id : wahl(tk);
        if (Math.hypot(x, z) < aussen * 0.92 || !frei(x, z, 0.1)) continue;
        const s = 0.7 + rnd() * 0.65;
        if (R < 6 && mod[i2].h * s > Math.max(0.22, (Math.hypot(x, z) - aussen * 0.8) * 0.28)) continue;
        setz(i2, x, z, s, 0.01, 0.15);
        if (!k && Math.hypot(x, z) < R * 1.25 && i2 !== 'moos') this.weide.push(new THREE.Vector3(x * 0.97, mod[i2].h * s * 0.7, z * 0.97));
      }
    }
    for (let i = 0; i < 7 * W.dicht; i++) {
      const w = i * 2.39996 + rnd(),
        r = R * (0.45 + rnd() * 0.5),
        x = Math.cos(w) * r,
        z = Math.sin(w) * r,
        id = wahl(tk);
      if (mod[id].h > Math.max(R < 6 ? R * 0.14 : 0.5, R * 0.12) || !frei(x, z, 0.1)) continue;
      const s = 0.6 + rnd() * 0.5;
      setz(id, x, z, s, 0.01, 0.1);
      this.weide.push(new THREE.Vector3(x, mod[id].h * s * 0.65, z));
    }
    // Bodendecker, Kiesel, Laub
    const td = topf(W.boden);
    for (let i = 0; i < 330 * Math.max(0.45, W.dicht); i++) {
      const r = Math.sqrt(rnd()) * (R * 1.35 + 6),
        w = rnd() * 6.28,
        x = Math.cos(w) * r,
        z = Math.sin(w) * r;
      if (rau(x * 0.5 + 3, z * 0.5) < 0.42) continue;
      if (r > R * 0.3) setz(wahl(td), x, z, 0.6 + rnd() * 0.8, 0, 0.1);
    }
    for (let i = 0; i < 170 * (0.4 + W.fels * 0.6); i++) {
      const r = Math.sqrt(rnd()) * (R * 1.4 + 4),
        w = rnd() * 6.28,
        id = 'fels' + (1 + ((rnd() * 3) | 0));
      setz(id, Math.cos(w) * r, Math.sin(w) * r, ((0.02 + rnd() * rnd() * 0.14) * (R < 4 ? 0.4 : 1)) / mod[id].b, 0, 1.5);
    }
    if (hatBaum)
      for (let i = 0; i < 9; i++) {
        const r = R * (0.4 + rnd() * 0.9),
          w = rnd() * 6.28;
        setz('ast', Math.cos(w) * r, Math.sin(w) * r, ((0.5 + rnd() * 1.1) * Math.min(1, R / 5)) / mod.ast.b, 0, 0.1);
      }
    const M = await naturMaterial(),
      td_ = (this.tiefe = tiefe(M.blatt));
    const baue = (id, l, art, wirft) => {
      if (!l.length) return;
      for (const t of mod[id].T) {
        const geo = art === 'voll' ? t.geo : t[art],
          im = new THREE.InstancedMesh(geo, t.mat, l.length);
        l.forEach((e, i) => im.setMatrixAt(i, e.m));
        im.receiveShadow = art !== 'fern';
        im.frustumCulled = false;
        if (t.blatt) im.customDepthMaterial = td_;
        if (wirft && t.schatten) this.wirfLeicht(im, t.schatten);
        else im.castShadow = wirft;
        this.pflanzen.add(im);
      }
    };
    // Nah volle Modelle, in der Ferne leichte, Kiesel ganz einfache
    for (const [id, l] of Object.entries(platz)) {
      const st = /^fels/.test(id),
        klein = e => st && e.s * mod[id].b < Math.max(0.12, R * 0.05),
        wirft = !/moos|streu/.test(id),
        nahe = e => e.r < R * 1.6 + 3;
      baue(
        id,
        l.filter(e => nahe(e) && !klein(e)),
        'voll',
        wirft
      );
      baue(
        id,
        l.filter(e => !nahe(e) && !klein(e)),
        'fern',
        false
      );
      baue(id, l.filter(klein), 'winzig', false);
    }
    if (W.gras) this.wiese(R, rnd, W.gras);
  }
  // Den Schatten wirft die leichte Fassung: gleiches Aussehen, viel weniger Arbeit für die Grafikkarte
  wirfLeicht(im, geo) {
    const s = new THREE.InstancedMesh(geo, im.material, im.count);
    s.instanceMatrix = im.instanceMatrix;
    s.customDepthMaterial = im.customDepthMaterial;
    s.castShadow = true;
    s.frustumCulled = false;
    s.onBeforeShadow = () => geo.setDrawRange(0, Infinity);
    s.onBeforeRender = () => geo.setDrawRange(0, 0);
    this.pflanzen.add(s);
  }
  halmStoff() {
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.6 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, wind);
      durch(s);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec2 aWind;varying float vH;${WIND}`)
        .replace(
          '#include <begin_vertex>',
          'vec3 transformed=position;vH=position.y;transformed+=transpose(mat3(instanceMatrix))*wehe(instanceMatrix[3].xyz,aWind,1.1)/pow(length(instanceMatrix[0].xyz),2.)*length(instanceMatrix[1].xyz)*2.;'
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vH;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.42+.72*vH;');
    };
    m.customProgramCacheKey = () => 'wiese';
    return m;
  }
  wiese(R, rnd, [f1, f2]) {
    const g = new THREE.BufferGeometry(),
      P = [],
      N = [],
      I = [],
      Wd = [];
    for (let i = 0; i < 12; i++) {
      const w = rnd() * 6.28,
        x = Math.cos(w) * rnd() * 0.55,
        z = Math.sin(w) * rnd() * 0.55,
        a = rnd() * 6.28,
        dx = Math.cos(a) * 0.022,
        dz = Math.sin(a) * 0.022,
        h = 0.5 + rnd() * 0.5,
        nx = Math.cos(w) * 0.34,
        nz = Math.sin(w) * 0.34,
        k = P.length / 3;
      P.push(
        x - dx,
        0,
        z - dz,
        x + dx,
        0,
        z + dz,
        x + nx * 0.4 - dx * 0.7,
        h * 0.6,
        z + nz * 0.4 - dz * 0.7,
        x + nx * 0.4 + dx * 0.7,
        h * 0.6,
        z + nz * 0.4 + dz * 0.7,
        x + nx,
        h,
        z + nz
      );
      const ph = rnd();
      Wd.push(0, ph, 0, ph, 0.55, ph, 0.55, ph, 1, ph);
      for (let q = 0; q < 5; q++) N.push(0, 1, 0);
      I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('aWind', new THREE.Float32BufferAttribute(Wd, 2));
    g.setIndex(I);
    const m = this.halmStoff();
    const n = 5200,
      im = new THREE.InstancedMesh(g, m, n),
      d = new THREE.Object3D(),
      c = new THREE.Color(),
      a = new THREE.Color(f1),
      b = new THREE.Color(f2);
    let k = 0;
    for (let i = 0; i < n; i++) {
      const r = Math.sqrt(rnd()) * (R * 1.7 + 8),
        w = rnd() * 6.28,
        x = Math.cos(w) * r,
        z = Math.sin(w) * r,
        f = rau(x * 0.22, z * 0.22);
      if (f < 0.3 + (r < R ? 0.14 : 0)) continue;
      const s = (r < R ? 0.11 : 0.2) * (0.6 + f + rnd() * 0.5) * (R > 14 ? 1.5 : 1);
      d.position.set(x, this.hoehe(x, z) - 0.005, z);
      d.rotation.y = rnd() * 6;
      d.scale.set(s * 1.7, s, s * 1.7);
      d.updateMatrix();
      im.setMatrixAt(k, d.matrix);
      im.setColorAt(k++, c.copy(a).lerp(b, rnd()));
    }
    im.count = k;
    im.userData.eigen = 1;
    im.receiveShadow = true;
    im.frustumCulled = false;
    this.pflanzen.add(im);
  }
  schwebe(R, h, farbe, schnee, viel) {
    // Staub, Pollen, Schnee oder Schwebteilchen, die mit dem Wind ziehen
    const n = Math.round(150 * viel),
      P = new Float32Array(n * 3),
      A = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      P.set([Math.random(), Math.random(), Math.random()], i * 3);
      A[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('a', new THREE.BufferAttribute(A, 1));
    const b = R * 2.6;
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uZ: zeit,
        uF: { value: new THREE.Color(farbe) },
        uB: { value: new THREE.Vector3(b, h, b) },
        uG: { value: (schnee ? 0.013 : 0.006) * Math.max(0.35, R * 0.12) },
        uS: { value: schnee ? -0.35 : 0 },
      },
      vertexShader:
        'attribute float a;uniform float uZ,uG,uS;uniform vec3 uB;varying float vA;void main(){vec3 p=position*uB;p.x+=uZ*(.25+a*.35)*min(1.,uB.x*.15);p.y+=sin(uZ*(.3+a*.4)+a*40.)*.2*min(1.,uB.y*.3)+uZ*uS*(.6+a);p.z+=sin(uZ*.2+a*20.)*.5*min(1.,uB.x*.1);p=mod(p,uB)-vec3(uB.x*.5,0.,uB.z*.5);vec4 m=modelViewMatrix*vec4(p,1.);float e=p.y/uB.y;vA=smoothstep(0.,.12,e)*smoothstep(1.,.7,e)*(.35+.65*fract(a*7.));gl_PointSize=clamp(uG*(.5+a)*projectionMatrix[1][1]*900./-m.z,0.,14.);gl_Position=projectionMatrix*m;}',
      fragmentShader: `uniform vec3 uF;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(uF,smoothstep(1.,.1,d)*vA*${schnee ? '.9' : '.5'});\n#include <colorspace_fragment>\n}`,
    });
    const o = new THREE.Points(g, m);
    o.frustumCulled = false;
    o.renderOrder = 4;
    this.kulisse.add(o);
  }
  riff(R, H, rnd) {
    const kg = new THREE.PlaneGeometry(1, 1, 1, 14).translate(0, 0.5, 0),
      n = 70,
      mat = new THREE.MeshStandardMaterial({ color: 0x6d7f34, side: THREE.DoubleSide, roughness: 0.7 });
    mat.onBeforeCompile = s => {
      s.uniforms.uZ = zeit;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uZ;')
        .replace(
          '#include <begin_vertex>',
          'vec3 transformed=position;float y=position.y;vec3 o=instanceMatrix[3].xyz;transformed.x*=(1.-y*y*.85)*(1.+.25*sin(y*26.));float w=uZ*.9+o.x*7.+o.z*5.;transformed.z+=(sin(w+y*4.)*.9+sin(w*.6+y*7.)*.5)*y*2.2;transformed.x+=sin(w*.8+y*3.)*y*1.6;'
        );
    };
    const im = new THREE.InstancedMesh(kg, mat, n),
      d = new THREE.Object3D(),
      c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const b = ((i / 5) | 0) * 2.4,
        r = R * (1.02 + (((i / 5) | 0) / (n / 5)) * 1.5);
      d.position.set(Math.cos(b) * r + (rnd() - 0.5) * R * 0.22, 0, Math.sin(b) * r + (rnd() - 0.5) * R * 0.22);
      d.rotation.y = rnd() * 3;
      d.scale.set(R * (0.018 + rnd() * 0.016), H * (0.5 + rnd() * 0.8), R * 0.03);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
      im.setColorAt(i, c.setHSL(0.15 + rnd() * 0.1, 0.45, 0.28 + rnd() * 0.15));
    }
    im.frustumCulled = false;
    im.userData.eigen = 1;
    durchM(mat, 'tang');
    this.pflanzen.add(im);
    // Korallen und Schwämme
    const ast = new THREE.CylinderGeometry(0.45, 1, 1, 7).translate(0, 0.5, 0),
      kugel = new THREE.IcosahedronGeometry(1, 3),
      rohr = new THREE.LatheGeometry(
        [
          [0.5, 0],
          [0.8, 0.5],
          [0.72, 1.6],
          [0.95, 2.3],
          [0.75, 2.35],
          [0.5, 1.4],
        ].map(a => new THREE.Vector2(...a)),
        12
      );
    const p = kugel.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i),
        k = 1 + 0.09 * Math.sin(v.x * 17) * Math.sin(v.y * 15) * Math.sin(v.z * 16);
      p.setXYZ(i, v.x * k, v.y * k * 0.7, v.z * k);
    }
    kugel.computeVertexNormals();
    const T = { ast: [], kugel: [], rohr: [] },
      F = [0xc9705c, 0xd8a15a, 0xb98bb0, 0xcdbf9a, 0x9a6f8e];
    const M = () => {
      d.updateMatrix();
      return d.matrix.clone();
    };
    const zweig = (o, richt, l, r, tiefe, f) => {
      d.position.copy(o);
      d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), richt);
      d.scale.set(r, l, r);
      T.ast.push([M(), f]);
      if (tiefe)
        for (let i = 0; i < 3; i++)
          zweig(
            o.clone().addScaledVector(richt, l * 0.92),
            richt
              .clone()
              .add(new THREE.Vector3(rnd() - 0.5, rnd() * 0.5, rnd() - 0.5).multiplyScalar(1.5))
              .normalize(),
            l * 0.72,
            r * 0.6,
            tiefe - 1,
            f
          );
    };
    for (let i = 0; i < 34; i++) {
      const w = i * 2.4 + rnd(),
        r = R * (i < 7 ? 0.45 + rnd() * 0.5 : 1.02 + rnd() * 1.4),
        x = Math.cos(w) * r,
        z = Math.sin(w) * r,
        f = F[(rnd() * F.length) | 0],
        g = R * (0.028 + rnd() * 0.04) * (i < 7 ? 0.6 : 1);
      if (i % 3 === 0) zweig(new THREE.Vector3(x, 0, z), new THREE.Vector3(0, 1, 0), g * 1.3, g * 0.22, 2, f);
      else {
        d.position.set(x, 0, z);
        d.rotation.set(0, rnd() * 6, 0);
        d.scale.setScalar(g);
        if (i % 3 === 1) T.kugel.push([M(), f]);
        else
          for (let k = 0; k < 3; k++) {
            d.position.set(x + (rnd() - 0.5) * g * 2, 0, z + (rnd() - 0.5) * g * 2);
            d.scale.setScalar(g * (0.3 + rnd() * 0.3));
            T.rohr.push([M(), f]);
          }
      }
    }
    for (const [k, geo] of Object.entries({ ast, kugel, rohr })) {
      const im = new THREE.InstancedMesh(
        geo,
        new THREE.MeshStandardMaterial({ roughness: 0.85, side: k === 'rohr' ? THREE.DoubleSide : THREE.FrontSide }),
        T[k].length
      );
      T[k].forEach(([m, f], i) => {
        im.setMatrixAt(i, m);
        im.setColorAt(i, c.set(f));
      });
      im.castShadow = im.receiveShadow = true;
      im.userData.eigen = 1;
      im.frustumCulled = false;
      this.pflanzen.add(im);
    }
  }
  update(t) {
    zeit.value = t;
  }
  weg() {
    for (const g of [this.kulisse, this.pflanzen]) {
      g.traverse(o => {
        if (o.isInstancedMesh) {
          o.dispose();
          if (o.userData.eigen) {
            o.geometry.dispose();
            o.material.dispose();
          }
        } else if (g === this.kulisse && o.geometry) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      g.removeFromParent();
      g.clear();
    }
  }
}
export const RAUSCH =
  'float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float rau(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}';
