// Leben im Gesicht: Augenlider, wandernder Blick und eine Kehle, die beim Rufen arbeitet.
// Die Modelle haben dafür keine Knochen. Deshalb rechnet die Grafikkarte es auf der fertigen Haut aus.
import * as THREE from 'three';
import { AUGEN, KIEFER } from './daten/augen.js';
import { TIER } from './daten/tiere.js';
import { schuppenBild, hautArt } from './haut.js';
import { HELL } from './daten/hell.js';
// Fülllicht für alle Tiere, je nach Ort von der Bühne eingestellt
export const FUELL = { value: 0.2 };

const KOPF = `
uniform mat4 uRuhe;
uniform vec4 uKehle;
uniform float uKehlVoll;
uniform vec4 uGelenk;
uniform vec4 uSpalt;
uniform float uKiefer;
uniform float uBoden;
uniform float uFalte, uFrei;
uniform vec2 uArm[7];
varying vec3 vRuhe;`;

const WOELBE = `#include <begin_vertex>
vRuhe = (uRuhe * vec4(position, 1.)).xyz;
#ifdef USE_SKINNING
{
  float nahK = 1. - smoothstep(.25, 1., distance(vRuhe, uKehle.xyz) / uKehle.w);
  // Unterkiefer: alles unter der Maulspalte dreht sich um das Kiefergelenk
  if (uGelenk.w > 0.) {
    vec2 spalt = uSpalt.zw - uSpalt.xy;
    float unter = uSpalt.x + spalt.x / spalt.y * (vRuhe.z - uSpalt.y) - vRuhe.y;
    float teil = smoothstep(uGelenk.y, mix(uSpalt.y, uSpalt.w, .2), vRuhe.z) * smoothstep(-.02, .03, unter / uGelenk.w) * step(unter, uGelenk.w);
    float w = uKiefer * teil;
    vec2 d = vRuhe.yz - uGelenk.xy;
    vec3 neu = vec3(vRuhe.x, uGelenk.x + d.x * cos(w) - d.y * sin(w), uGelenk.y + d.x * sin(w) + d.y * cos(w));
    transformed += transpose(mat3(uRuhe)) * (neu - vRuhe) / dot(uRuhe[0].xyz, uRuhe[0].xyz);
  }
  // Flughaut: zieht sich beim Falten zum Armknochen hin zusammen
  if (uFalte > 0.) {
    float x = abs(vRuhe.x), z = uArm[6].y;
    for (int i = 5; i >= 0; i--) if (x < uArm[i + 1].x) z = mix(uArm[i].y, uArm[i + 1].y, clamp((x - uArm[i].x) / max(uArm[i + 1].x - uArm[i].x, 1e-5), 0., 1.));
    vec3 zug = vec3(0., 0., (z - vRuhe.z) * uFalte * smoothstep(uFrei, uFrei * 1.45, x) * step(vRuhe.z, z));
    transformed += transpose(mat3(uRuhe)) * zug / dot(uRuhe[0].xyz, uRuhe[0].xyz);
  }
  transformed += normal * nahK * smoothstep(.35, -.45, normal.y) * uKehlVoll * uKehle.w / length(uRuhe[0].xyz);
}
#endif`;

// Beim Liegen drückt der Boden Fell und Bauch platt
const BODEN = `#include <project_vertex>
{
  float unten = uBoden - (modelMatrix * vec4(transformed, 1.)).y;
  if (unten > 0.) {
    mvPosition += viewMatrix * vec4(0., unten * 1.02, 0., 0.);
    gl_Position = projectionMatrix * mvPosition;
  }
}`;

const AUGE = `
uniform vec4 uAuge;
uniform vec3 uAuge2;
uniform vec3 uLidFarbe;
uniform float uLid;
uniform vec2 uBlick;
uniform sampler2D uSchuppen;
uniform vec4 uHaut;uniform float uHell,uFuell;
varying vec3 vRuhe;
float hautH = .5;
vec3 hautN = vec3(0.);`;

const BLICK = `
vec3 zumAuge = vRuhe - uAuge.xyz, zumZweiten = vRuhe - uAuge2;
if (dot(zumZweiten, zumZweiten) < dot(zumAuge, zumAuge)) zumAuge = zumZweiten;
vec2 lage = vec2(length(zumAuge.xz), zumAuge.y) / uAuge.w;
float imAuge = uAuge.w > 0. ? length(lage) : 9.;
#ifdef USE_MAP
{
  vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv), ort = vMapUv;
  if (imAuge < 1.) {
    vec3 px = dFdx(vRuhe), py = dFdy(vRuhe), n = cross(px, py);
    vec3 schub = vec3(0., -uBlick.y, -uBlick.x) * uAuge.w * (1. - smoothstep(.45, 1., imAuge));
    float nn = max(dot(n, n), 1e-20);
    ort += ux * dot(cross(schub, py), n) / nn + uy * dot(cross(px, schub), n) / nn;
  }
  diffuseColor *= textureGrad(map, ort, ux, uy);
}
#endif
// Dunkle Hautbilder aufhellen, die Farbe bleibt
if (uHell < 1.) diffuseColor.rgb *= pow(max(dot(diffuseColor.rgb, vec3(.21, .72, .07)), .004), uHell - 1.);
if (imAuge < 1.35) {
  float rand = mix(1.4, -1.1, uLid) + .35 * lage.x * lage.x * (1. - uLid), kante = lage.y - rand;
  float lid = smoothstep(-.06, .06, kante) * smoothstep(1.35, 1.1, imAuge) * step(.02, uLid);
  vec3 haut = uLidFarbe * (.82 + .25 * lage.y) * mix(.45, 1., smoothstep(.0, .3, kante));
  diffuseColor.rgb = mix(diffuseColor.rgb, haut, lid);
}
// Feine Schuppen und Hautfalten, die kein Bild so scharf zeigen könnte: von drei Seiten auf die ruhende Haut gelegt
if (uHaut.y > 0. && imAuge > 1.2) {
  vec3 gn = normalize(cross(dFdx(vRuhe), dFdy(vRuhe))), g = pow(abs(gn), vec3(4.));
  g /= g.x + g.y + g.z;
  vec3 q = vRuhe * uHaut.x;
  vec3 a = texture2D(uSchuppen, q.zy).xyz, b = texture2D(uSchuppen, q.xz).xyz, c = texture2D(uSchuppen, q.xy).xyz;
  vec3 A = texture2D(uSchuppen, q.zy * .31).xyz, B = texture2D(uSchuppen, q.xz * .31).xyz, C = texture2D(uSchuppen, q.xy * .31).xyz;
  a = mix(a, A, .4); b = mix(b, B, .4); c = mix(c, C, .4);
  hautH = a.z * g.x + b.z * g.y + c.z * g.z;
  a = a * 2. - 1.; b = b * 2. - 1.; c = c * 2. - 1.;
  hautN = (vec3(0., a.y, a.x) * g.x + vec3(b.x, 0., b.y) * g.y + vec3(c.x, c.y, 0.) * g.z) * uHaut.y;
  diffuseColor.rgb *= mix(1., .62 + .62 * hautH, min(uHaut.y, 1.));
}`;
// Die Schuppen kippen die Fläche im Raum des ruhenden Tiers; über die Bildableitungen kommen sie in den Blickraum
const POREN = `#include <normal_fragment_maps>
if (uHaut.y > 0.) {
  vec3 px = dFdx(vRuhe), py = dFdy(vRuhe), vx = dFdx(-vViewPosition), vy = dFdy(-vViewPosition), n = cross(px, py);
  float nn = max(dot(n, n), 1e-20);
  vec3 h = vx * dot(cross(hautN, py), n) / nn + vy * dot(cross(px, hautN), n) / nn;
  h -= normal * dot(h, normal);
  normal = normalize(normal + h * length(px) / max(length(vx), 1e-9));
}`;
// Streiflicht: Haut lässt am Rand etwas Licht durch und glänzt auf den Schuppenrücken
const GLANZ = `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + (.5 - hautH) * uHaut.z, .28, 1.);`;
// Dazu ein sanftes Licht aus Richtung der Kamera, damit kein Tier im Schatten schwarz absäuft
const RAND = `#include <lights_fragment_end>
{
  reflectedLight.indirectDiffuse += diffuseColor.rgb * uFuell * (1. - .75 * smoothstep(.12, .5, dot(diffuseColor.rgb, vec3(.21, .72, .07)))) * (.55 + .45 * max(dot(normal, normalize(vViewPosition)), 0.));
  float r = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 3.);
  reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse * r * uHaut.w + reflectedLight.directDiffuse * r * uHaut.w * .4;
}`;

// Kehle: unter dem Kopfgelenk, vorn am Hals
const kehle = g => {
  const p = n => g.getObjectByName(n)?.getWorldPosition(new THREE.Vector3());
  const k = p('kopf'),
    t = p('kopf_t');
  if (!k || !t) return new THREE.Vector4(0, 0, 0, 1);
  const l = k.distanceTo(t);
  return new THREE.Vector4(k.x, k.y - l * 0.28, k.z + l * 0.02, l * 0.62);
};

// Zweites Auge: am Kopf gespiegelt, auch wenn das Modell den Kopf zur Seite dreht
const spiegel = (g, a) => {
  const p = n => g.getObjectByName(n).getWorldPosition(new THREE.Vector3());
  const k = p('kopf'),
    achse = p('kopf_t').sub(k),
    quer = new THREE.Vector3(achse.z, 0, -achse.x).normalize(),
    e = new THREE.Vector3(a[0], a[1], a[2]);
  return e.addScaledVector(quer, -2 * e.clone().sub(k).dot(quer));
};

// Lage der Flügelknochen (Abstand von der Mitte, Tiefe) in Ruhehaltung
const armPunkte = g => {
  const l = [];
  for (let i = 0; i < 7; i++) {
    const b = g.getObjectByName('flugL' + i) || g.getObjectByName('flugL_t');
    const p = b?.getWorldPosition(new THREE.Vector3());
    l.push(p && (!i || Math.abs(p.x) > l.at(-1).x) ? new THREE.Vector2(Math.abs(p.x), p.z) : l.at(-1)?.clone() || new THREE.Vector2());
  }
  return l;
};

const beinBreite = g => {
  let b = 0;
  g.traverse(o => /^hinten[LR]|^zehH/.test(o.name) && (b = Math.max(b, Math.abs(o.getWorldPosition(new THREE.Vector3()).x))));
  return b * 1.3 || 1e3;
};

export function gibGesicht(szene, id, original) {
  original.updateMatrixWorld(true);
  const a = AUGEN[id],
    kf = KIEFER[id],
    lage = (original.userData.kehle ||= kehle(original));
  const u = {
    uKehle: { value: lage },
    uKehlVoll: { value: 0 },
    uAuge: { value: a ? new THREE.Vector4(a[0], a[1], a[2], a[3]) : new THREE.Vector4(0, 0, 0, 0) },
    uAuge2: { value: a ? (original.userData.auge2 ||= spiegel(original, a)) : new THREE.Vector3() },
    uLidFarbe: { value: new THREE.Color(a ? a[4] : 0) },
    uGelenk: { value: kf ? new THREE.Vector4(kf[0], kf[1], 0, kf[6]) : new THREE.Vector4(0, 0, 0, 0) },
    uSpalt: { value: kf ? new THREE.Vector4(kf[2], kf[3], kf[4], kf[5]) : new THREE.Vector4(0, 0, 0, 0) },
    uKiefer: { value: 0 },
    uBoden: { value: -1e6 },
    uFalte: { value: 0 },
    uFrei: { value: beinBreite(original) }, // so weit außen beginnt die Flughaut, Beine bleiben unberührt
    uArm: { value: (original.userData.arm ||= armPunkte(original)) },
    uSchuppen: { value: schuppenBild() },
    uHaut: { value: hautArt(TIER[id], original) },
    uHell: { value: HELL[id] || 1 },
    uFuell: FUELL,
    uLid: { value: 0 },
    uBlick: { value: new THREE.Vector2() },
  };
  const ruhe = {};
  original.traverse(o => {
    if (o.isSkinnedMesh)
      ruhe[o.name] = new THREE.Matrix4()
        .multiplyMatrices(o.skeleton.bones[0].matrixWorld, o.skeleton.boneInverses[0])
        .multiply(o.bindMatrix);
  });
  szene.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const m = (o.material = o.material.clone()),
      uRuhe = { value: ruhe[o.name] };
    o.userData.eigenesMaterial = 1;
    o.userData.ruhe = ruhe[o.name];
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u, { uRuhe });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>' + KOPF)
        .replace('#include <begin_vertex>', WOELBE)
        .replace('#include <project_vertex>', BODEN);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>' + AUGE)
        .replace('#include <map_fragment>', BLICK)
        .replace('#include <normal_fragment_maps>', POREN)
        .replace('#include <roughnessmap_fragment>', GLANZ)
        .replace('#include <lights_fragment_end>', RAND);
    };
    m.customProgramCacheKey = () => 'tier';
  });
  szene.userData.gesicht = u;
}

// Steuert Lider, Blick und Kehle eines Tieres
export class Mimik {
  constructor(u, schwer) {
    this.u = u;
    this.takt = 1 + schwer * 1.4; // große Tiere blinzeln seltener und langsamer
    this.bis = 1 + Math.random() * 3;
    this.lid = 0;
    this.t = 9;
    this.sprung = 0;
    this.ziel = [0, 0];
  }
  update(dt, { schlaf = 0, schreck = 0, treffer = 0, ruf = 0, puste = 0, zeit = 0, seite = 0, hoehe = 0 }) {
    const u = this.u,
      dauer = 0.16 * this.takt;
    this.t += dt;
    if ((this.bis -= dt) < 0) {
      this.t = 0;
      this.bis = Math.random() < 0.18 ? dauer * 1.6 : (2 + Math.random() * 4) * this.takt;
    }
    const blinzeln = this.t < dauer ? Math.sin((this.t / dauer) * Math.PI) : 0,
      zu = Math.max(blinzeln, treffer, 0.62 * schlaf * (1 - schreck));
    this.lid += (zu - this.lid) * (1 - Math.exp(-40 * dt));
    u.uLid.value = this.lid;
    // Augen springen von Punkt zu Punkt, statt zu gleiten
    if ((this.sprung -= dt) < 0) {
      this.sprung = 0.5 + Math.random() * 2.2;
      this.ziel = [(Math.random() - 0.5) * 0.36, (Math.random() - 0.5) * 0.16];
    }
    const k = 1 - Math.exp(-28 * dt),
      b = u.uBlick.value;
    b.x += (Math.max(-0.24, Math.min(0.24, this.ziel[0] + seite)) - b.x) * k;
    b.y += (Math.max(-0.14, Math.min(0.14, this.ziel[1] + hoehe)) - b.y) * k;
    const voll = ruf * (0.1 + 0.05 * Math.sin(zeit * 31)) + puste * 0.022 * Math.max(0, Math.sin(zeit * 6)) + 0.008 * Math.sin(zeit * 1.9);
    u.uKehlVoll.value += (voll - u.uKehlVoll.value) * (1 - Math.exp(-20 * dt));
  }
}
