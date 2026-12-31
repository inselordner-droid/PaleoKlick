// AR auf iPad und iPhone: baut aus einem Tier eine animierte USDZ-Datei für Apples „AR Quick Look“.
// Ablauf: Bewegung im Speicher abspielen, Gelenke abtasten, als USD-Text schreiben, mit den Bildern unkomprimiert zippen.
import * as THREE from 'three';
import { glb, tierModell, raeumeTier } from './laden.js';
import { Bewegung, weich } from './bewegung.js';
import { TIER } from './daten/tiere.js';
import { HAUT } from './daten/haut.js';
import { HELL } from './daten/hell.js';
const { Vector3: V3, Quaternion: Q4, Matrix4: M4 } = THREE;
const BILDER = 20, // Posen je Sekunde
  FEIN = 3, // Rechenschritte je Pose
  NAHT = 1.2, // so lange blendet das Ende in den Anfang über
  KURZ = 11.2,
  LANG = 13.4; // dazwischen liegt die Länge der Schleife, je nachdem wo Ende und Anfang am besten passen

// Dem Browser zwischendurch Luft lassen, damit die Bühne weiterläuft
let frei = 0;
const luft = async () => {
  if (performance.now() - frei < 12) return;
  await new Promise(r => setTimeout(r));
  frei = performance.now();
};

// ---------- Bewegung aufnehmen ----------
// Gelenke mit Ruhelage. Modelle ohne Kieferknochen öffnen das Maul sonst in der Grafikkarte (gesicht.js), hier bekommen sie ein eigenes Gelenk.
function gelenke(szene) {
  const netze = [];
  szene.updateMatrixWorld(true);
  szene.traverse(o => o.isSkinnedMesh && netze.push(o));
  const kn = [],
    nimm = (b, e) => {
      const i = kn.length;
      kn.push({ b, e, n: b.name, pfad: (e < 0 ? '' : kn[e].pfad + '/') + b.name, ruhe: b.matrixWorld.clone() });
      for (const c of b.children) if (c.name && !c.isMesh) nimm(c, i);
    };
  nimm(szene.getObjectByName('b0'), -1);
  const u = szene.userData.gesicht,
    kopf = kn.findIndex(k => k.n === 'kopf');
  if (u?.uGelenk.value.w && kopf >= 0) {
    const g = u.uGelenk.value;
    kn.push({ haut: u, e: kopf, n: 'hautkiefer', pfad: kn[kopf].pfad + '/hautkiefer', ruhe: new M4().makeTranslation(0, g.x, g.y) });
  }
  for (const k of kn) {
    k.lokal = (k.e < 0 ? new M4() : kn[k.e].ruhe.clone().invert()).multiply(k.ruhe);
    k.los = k.ruhe.clone().invert();
  }
  return { netze, kn };
}
const AX = new V3(1, 0, 0);
function pose(kn) {
  return kn.map(k => {
    if (k.haut)
      return { t: new V3().setFromMatrixPosition(k.lokal), q: new Q4().setFromAxisAngle(AX, k.haut.uKiefer.value), s: new V3(1, 1, 1) };
    return { t: k.b.position.clone(), q: k.b.quaternion.clone(), s: k.b.scale.clone() };
  });
}
const abstand = (A, B, L) => A.reduce((s, a, i) => s + a.q.angleTo(B[i].q) ** 2 + (a.t.distanceTo(B[i].t) / L) ** 2 * 9, 0);

async function aufnahme(m, a, kn) {
  const bw = new Bewegung(m.szene, m.clips, a),
    wasser = a.raum === 'wasser',
    inLuft = a.raum === 'luft',
    dt = 1 / BILDER / FEIN,
    z = { v: inLuft ? a.flugv * 0.7 : wasser && a.art !== 'assel' ? a.geh * 0.5 : 0, w: 0, luft: inLuft ? 1 : 0, schlag: 0.6 };
  bw.phase = 0;
  bw.zeit = 3;
  bw.setze(new V3(), 0);
  const ruf = a.art === 'mensch' ? 'jubel' : a.kost === 'pflanzen' || a.laenge < 1.5 ? 'ruf' : 'bruellen',
    plan = [[5, ruf, 2.4]];
  if (!wasser && !inLuft && a.art !== 'mensch') plan.push([0.8, 'umsehen', 3.8], [7.8, 'schnuppern', 2.4]);
  plan.sort((x, y) => x[0] - y[0]);
  // erst einschwingen, dann ab -NAHT mitschreiben
  const roh = [],
    vor = Math.round(NAHT * BILDER),
    n = Math.round(LANG * BILDER);
  for (let i = -vor - 4 * BILDER; i <= n; i++) {
    const t = i / BILDER;
    for (let k = 0; k < FEIN; k++) {
      const s = t + k * dt - 1 / BILDER;
      while (plan.length && s >= plan[0][0]) bw.spiele(plan[0][1], plan.shift()[2]);
      z.biegS = wasser || inLuft ? 0 : 0.3 * Math.sin((s - 1) * 1.9) * weich(1, 2.5, s) * (1 - weich(8, 10, s));
      bw.pos.z += z.v * dt;
      bw.update(dt, z);
    }
    if (i >= -vor) roh.push(pose(kn));
    await luft();
  }
  // Schleifenlänge suchen, bei der Schwimm- oder Flügelschlag am Ende im selben Takt ist wie am Anfang
  let laenge = 0,
    best = 1e9;
  for (let l = Math.round(KURZ * BILDER); l <= n; l++) {
    let s = 0;
    for (let i = 0; i <= vor; i += 2) s += abstand(roh[i], roh[l + i], a.laenge);
    if (s < best) ((best = s), (laenge = l));
  }
  const aus = [];
  for (let i = 0; i <= laenge; i++) {
    const P = roh[vor + i],
      f = weich(laenge - vor, laenge, i);
    if (f > 0) {
      const Q = roh[vor + i - laenge];
      P.forEach((p, j) => (p.t.lerp(Q[j].t, f), p.q.slerp(Q[j].q, f), p.s.lerp(Q[j].s, f)));
    }
    // gleiche Drehung, gleiches Vorzeichen: Sonst dreht sich ein Gelenk zwischen zwei Bildern falsch herum
    if (i) P.forEach((p, j) => p.q.dot(aus[i - 1][j].q) < 0 && p.q.set(-p.q.x, -p.q.y, -p.q.z, -p.q.w));
    aus.push(P);
  }
  return aus;
}

// ---------- Haut ----------
function netzDaten(o, kn) {
  const g = o.geometry,
    { position: P, normal: N, uv: U, skinIndex: J, skinWeight: W } = g.attributes,
    n = P.count,
    ruhe = o.userData.ruhe,
    nm = new THREE.Matrix3().getNormalMatrix(ruhe),
    nr = o.skeleton.bones.map(b => kn.findIndex(k => k.b === b)),
    kf = kn.findIndex(k => k.haut),
    u = kf >= 0 && kn[kf].haut,
    amKopf = kn.map((k, i) => {
      for (let e = i; e >= 0; e = kn[e].e) if (kn[e].n === 'kopf') return true;
      return false;
    }),
    p = new Float32Array(n * 3),
    no = new Float32Array(n * 3),
    uv = new Float32Array(n * 2),
    ji = new Uint16Array(n * 4),
    wg = new Float32Array(n * 4),
    v = new V3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i)
      .applyMatrix4(ruhe)
      .toArray(p, i * 3);
    let e = [];
    for (let c = 0; c < 4; c++) {
      const w = W.getComponent(i, c);
      if (w > 0) e.push([nr[J.getComponent(i, c)], w]);
    }
    if (u) {
      // dieselbe Rechnung wie in gesicht.js: Anteil des Unterkiefers
      const G = u.uGelenk.value,
        S = u.uSpalt.value,
        unter = S.x + ((S.z - S.x) / (S.w - S.y)) * (v.z - S.y) - v.y,
        teil = unter > G.w ? 0 : weich(G.y, S.y + (S.w - S.y) * 0.2, v.z) * weich(-0.02, 0.03, unter / G.w);
      if (teil > 0.004) {
        let k = 0;
        for (const x of e) if (amKopf[x[0]]) ((k += x[1] * teil), (x[1] *= 1 - teil));
        e.push([kf, k]);
      }
    }
    e = e.sort((a, b) => b[1] - a[1]).slice(0, 4);
    const s = e.reduce((s, x) => s + x[1], 0) || 1;
    e.forEach(([j, w], c) => ((ji[i * 4 + c] = j), (wg[i * 4 + c] = w / s)));
    v.fromBufferAttribute(N, i)
      .applyMatrix3(nm)
      .normalize()
      .toArray(no, i * 3);
    uv[i * 2] = U.getX(i);
    uv[i * 2 + 1] = 1 - U.getY(i);
  }
  const ix = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i);
  return { p, no, uv, ji, wg, ix, n, mat: o.material };
}
// Grenzen des bewegten Tiers, an einem Teil der Punkte gemessen
function grenzen(teile, kn, bilder) {
  const M = kn.map(() => new M4()),
    S = kn.map(() => new M4()),
    v = new V3(),
    r = new V3(),
    q = new V3(),
    kasten = new THREE.Box3(),
    tief = [];
  for (let b = 0; b < bilder.length; b += 10) {
    kn.forEach((k, j) => {
      const p = bilder[b][j];
      M[j].compose(p.t, p.q, p.s);
      if (k.e >= 0) M[j].premultiply(M[k.e]);
      S[j].multiplyMatrices(M[j], k.los);
    });
    let unten = 1e9;
    for (const t of teile)
      for (let i = 0; i < t.n; i += 5) {
        v.fromArray(t.p, i * 3);
        r.set(0, 0, 0);
        for (let c = 0; c < 4; c++) if (t.wg[i * 4 + c]) r.addScaledVector(q.copy(v).applyMatrix4(S[t.ji[i * 4 + c]]), t.wg[i * 4 + c]);
        kasten.expandByPoint(r);
        unten = Math.min(unten, r.y);
      }
    tief.push(unten);
  }
  tief.sort((a, b) => a - b);
  return { kasten, tief: tief[0], stand: tief[tief.length >> 1] };
}

// ---------- Bilder ----------
const leinwand = (b, h) => Object.assign(document.createElement('canvas'), { width: b, height: h });
const alsDatei = async (c, typ, guete) => {
  const b = await new Promise(r => c.toBlob(r, typ, guete));
  c.width = c.height = 0; // Safari gibt den Speicher sonst erst spät frei
  if (!b) throw new Error('Bild für AR ließ sich nicht schreiben');
  return new Uint8Array(await b.arrayBuffer());
};
async function bildQuelle(id, g, t) {
  const a = g.parser.associations.get(t),
    d = a && g.parser.json.textures[a.textures],
    i = d && (d.extensions?.EXT_texture_webp?.source ?? d.source);
  if (HAUT[id]?.includes(i))
    try {
      const r = await fetch(`assets/haut/${id}_${i}.webp`);
      if (r.ok) return await createImageBitmap(await r.blob());
    } catch {} // offline: Das Bild aus dem Modell genügt
  return t.image;
}
async function bilder(id, g, teile) {
  const mats = [...new Map(teile.map(t => [t.mat.name + t.mat.map?.uuid, t.mat])).entries()],
    n = new Set(mats.flatMap(([, m]) => [m.map, m.normalMap]).filter(Boolean)).size,
    max = n <= 4 ? 2048 : n <= 10 ? 1024 : 512,
    dateien = [],
    fertig = new Map(),
    aus = new Map();
  const male = async (t, art) => {
    if (!t) return null;
    const schl = t.uuid + art;
    if (fertig.has(schl)) return fertig.get(schl);
    const q = await bildQuelle(id, g, t),
      f = Math.min(1, max / Math.max(q.width, q.height)),
      c = leinwand(Math.max(1, Math.round(q.width * f)), Math.max(1, Math.round(q.height * f))),
      x = c.getContext('2d', { willReadFrequently: art === 'loch' });
    x.imageSmoothingQuality = 'high';
    let daten, name;
    if (art === 'loch') {
      x.drawImage(q, 0, 0, c.width, c.height);
      const d = x.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < d.data.length; i += 4) {
        d.data[i] = d.data[i + 1] = d.data[i + 2] = d.data[i + 3];
        d.data[i + 3] = 255;
      }
      x.putImageData(d, 0, 0);
      daten = await alsDatei(c, 'image/png');
      name = `bilder/b${dateien.length}.png`;
    } else {
      if (art === 'farbeLoch') {
        // Durchsichtige Stellen mit der mittleren Farbe füllen, sonst bekommen Federn und Zähne dunkle Ränder
        const k = leinwand(32, 32),
          y = k.getContext('2d', { willReadFrequently: true });
        y.drawImage(q, 0, 0, 32, 32);
        const d = y.getImageData(0, 0, 32, 32).data,
          s = [0, 0, 0, 1e-6];
        for (let i = 0; i < d.length; i += 4) {
          for (let j = 0; j < 3; j++) s[j] += d[i + j] * d[i + 3];
          s[3] += d[i + 3];
        }
        x.fillStyle = `rgb(${s.slice(0, 3).map(w => Math.round(w / s[3]))})`;
        x.fillRect(0, 0, c.width, c.height);
      }
      x.drawImage(q, 0, 0, c.width, c.height);
      if (art !== 'normal' && HELL[id]) {
        // Dunkle Haut aufhellen, wie in src/gesicht.js
        const d = x.getImageData(0, 0, c.width, c.height),
          p = d.data,
          T = Float32Array.from({ length: 256 }, (_, i) => Math.pow(Math.max((i / 255) ** 2.2, 0.004), (HELL[id] - 1) / 2.2));
        for (let i = 0; i < p.length; i += 4) {
          const f = T[(p[i] * 0.21 + p[i + 1] * 0.72 + p[i + 2] * 0.07) | 0];
          for (let j = 0; j < 3; j++) p[i + j] *= f;
        }
        x.putImageData(d, 0, 0);
      }
      daten = await alsDatei(c, 'image/jpeg', art === 'normal' ? 0.9 : 0.88);
      name = `bilder/b${dateien.length}.jpg`;
    }
    if (q !== t.image) q.close?.();
    dateien.push([name, daten]);
    fertig.set(schl, name);
    await luft();
    return name;
  };
  for (const [k, m] of mats) {
    const loch = m.alphaTest > 0 || m.transparent;
    aus.set(k, {
      nr: aus.size,
      m,
      farbe: await male(m.map, loch ? 'farbeLoch' : 'farbe'),
      loch: loch ? await male(m.map, 'loch') : null,
      normal: await male(m.normalMap, 'normal'),
    });
  }
  for (const t of teile) t.stoff = aus.get(t.mat.name + t.mat.map?.uuid).nr;
  return { dateien, stoffe: [...aus.values()] };
}

// ---------- USD-Text ----------
const r = (x, f) => Math.round(x * f) / f || 0,
  liste = (a, k, f) => {
    // k Zahlen je Klammer
    const n = a.length / k,
      o = new Array(n);
    for (let i = 0; i < n; i++) {
      let s = '(' + r(a[i * k], f);
      for (let c = 1; c < k; c++) s += ',' + r(a[i * k + c], f);
      o[i] = s + ')';
    }
    return '[' + o.join() + ']';
  },
  flach = (a, f) => {
    const o = new Array(a.length);
    for (let i = 0; i < o.length; i++) o[i] = r(a[i], f);
    return '[' + o.join() + ']';
  },
  matrix = m => {
    const e = m.elements;
    return '(' + [0, 4, 8, 12].map(i => `(${[0, 1, 2, 3].map(j => r(e[i + j], 1e6)).join(', ')})`).join(', ') + ')';
  },
  drei = v => `(${r(v.x, 1e5)}, ${r(v.y, 1e5)}, ${r(v.z, 1e5)})`;

function stoffText(s) {
  const p = `/Tier/Stoffe/S${s.nr}`,
    { m } = s,
    bild = (n, datei, raum, mehr) => `
      def Shader "${n}" {
        uniform token info:id = "UsdUVTexture"
        asset inputs:file = @${datei}@
        float2 inputs:st.connect = <${p}/uv.outputs:result>
        token inputs:sourceColorSpace = "${raum}"
        token inputs:wrapS = "repeat"
        token inputs:wrapT = "repeat"${mehr}
      }`;
  return `
    def Material "S${s.nr}" {
      token outputs:surface.connect = <${p}/flaeche.outputs:surface>
      def Shader "flaeche" {
        uniform token info:id = "UsdPreviewSurface"
        color3f inputs:diffuseColor${s.farbe ? `.connect = <${p}/farbe.outputs:rgb>` : ` = (${m.color.toArray().map(x => r(x, 1e4))})`}
        float inputs:metallic = ${r(m.metalness, 1e3)}
        float inputs:roughness = ${r(m.roughness, 1e3)}${s.normal ? `\n        normal3f inputs:normal.connect = <${p}/normal.outputs:rgb>` : ''}${
          s.loch
            ? `\n        float inputs:opacity.connect = <${p}/loch.outputs:r>${m.alphaTest > 0 ? `\n        float inputs:opacityThreshold = ${r(m.alphaTest, 1e3)}` : ''}`
            : ''
        }
        token outputs:surface
      }
      def Shader "uv" {
        uniform token info:id = "UsdPrimvarReader_float2"
        string inputs:varname = "st"
        float2 outputs:result
      }${s.farbe ? bild('farbe', s.farbe, 'sRGB', '\n        float3 outputs:rgb') : ''}${s.loch ? bild('loch', s.loch, 'raw', '\n        float outputs:r') : ''}${
        s.normal
          ? bild(
              'normal',
              s.normal,
              'raw',
              '\n        float4 inputs:scale = (2, 2, 2, 1)\n        float4 inputs:bias = (-1, -1, -1, 0)\n        float3 outputs:rgb'
            )
          : ''
      }
    }`;
}

async function usdText({ a, kn, folge, teile, stoffe, kasten, hebe, schwebt }) {
  const f = 10 ** Math.ceil(-Math.log10(a.laenge * 2e-5)), // Nachkommastellen passend zur Größe
    ext = `[${drei(kasten.min)}, ${drei(kasten.max)}]`,
    t = [];
  t.push(`#usda 1.0
(
  defaultPrim = "Tier"
  metersPerUnit = 1
  upAxis = "Y"
  startTimeCode = 0
  endTimeCode = ${folge.length - 1}
  timeCodesPerSecond = ${BILDER}
  framesPerSecond = ${BILDER}
)
def Xform "Tier" (
  assetInfo = { string name = "${a.id}" }
  kind = "component"
) {
  def SkelRoot "Koerper" (
    prepend apiSchemas = ["SkelBindingAPI"]
  ) {
    float3[] extent = ${ext}
    double3 xformOp:translate = (0, ${r(hebe, 1e5)}, 0)
    uniform token[] xformOpOrder = ["xformOp:translate"]
    rel skel:skeleton = </Tier/Koerper/Skelett>
    def Skeleton "Skelett" (
      prepend apiSchemas = ["SkelBindingAPI"]
    ) {
      uniform token[] joints = [${kn.map(k => `"${k.pfad}"`).join(', ')}]
      uniform matrix4d[] bindTransforms = [${kn.map(k => matrix(k.ruhe)).join(', ')}]
      uniform matrix4d[] restTransforms = [${kn.map(k => matrix(k.lokal)).join(', ')}]
      float3[] extent = ${ext}
      rel skel:animationSource = </Tier/Koerper/Skelett/Bewegung>
      def SkelAnimation "Bewegung" {
        uniform token[] joints = [${kn.map(k => `"${k.pfad}"`).join(', ')}]
`);
  for (const [typ, name, wert] of [
    ['float3[]', 'translations', p => `(${r(p.t.x, 1e5)},${r(p.t.y, 1e5)},${r(p.t.z, 1e5)})`],
    ['quatf[]', 'rotations', p => `(${r(p.q.w, 1e5)},${r(p.q.x, 1e5)},${r(p.q.y, 1e5)},${r(p.q.z, 1e5)})`],
    ['half3[]', 'scales', p => `(${r(p.s.x, 1e4)},${r(p.s.y, 1e4)},${r(p.s.z, 1e4)})`],
  ]) {
    t.push(`        ${typ} ${name}.timeSamples = {\n`);
    let alt;
    folge.forEach((P, i) => {
      const s = P.map(wert).join();
      // Was sich nie ändert, steht nur am Anfang und am Ende
      if (s !== alt || i === folge.length - 1) t.push(`          ${i}: [${s}],\n`);
      alt = s;
    });
    t.push('        }\n');
    await luft();
  }
  t.push('      }\n    }\n');
  for (const [i, n] of teile.entries()) {
    t.push(`    def Mesh "Haut${i}" (
      prepend apiSchemas = ["MaterialBindingAPI", "SkelBindingAPI"]
    ) {
      uniform bool doubleSided = 1
      uniform token subdivisionScheme = "none"
      float3[] extent = ${ext}
      rel material:binding = </Tier/Stoffe/S${n.stoff}>
      rel skel:skeleton = </Tier/Koerper/Skelett>
      matrix4d primvars:skel:geomBindTransform = ((1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1))
      int[] faceVertexCounts = [${new Array(n.ix.length / 3).fill(3).join()}]
      int[] faceVertexIndices = [${n.ix.join()}]
      point3f[] points = `);
    t.push(liste(n.p, 3, f));
    await luft();
    t.push('\n      normal3f[] normals = ', liste(n.no, 3, 1e3), ' (interpolation = "vertex")');
    await luft();
    t.push('\n      texCoord2f[] primvars:st = ', liste(n.uv, 2, 1e5), ' (interpolation = "vertex")');
    t.push('\n      int[] primvars:skel:jointIndices = [', n.ji.join(), '] (elementSize = 4\n interpolation = "vertex")');
    t.push('\n      float[] primvars:skel:jointWeights = ', flach(n.wg, 1e4), ' (elementSize = 4\n interpolation = "vertex")\n    }\n');
    await luft();
  }
  t.push('  }\n');
  // Schwimmer und Flieger schweben: Ein unsichtbares Blatt am Boden hält den Abstand, sonst setzt Quick Look den Bauch auf den Tisch
  if (schwebt)
    t.push(`  def Mesh "Boden" (
    prepend apiSchemas = ["MaterialBindingAPI"]
  ) {
    uniform bool doubleSided = 1
    uniform token subdivisionScheme = "none"
    float3[] extent = [(-0.01, 0, -0.01), (0.01, 0, 0.01)]
    rel material:binding = </Tier/Stoffe/Leer>
    int[] faceVertexCounts = [3]
    int[] faceVertexIndices = [0, 1, 2]
    point3f[] points = [(-0.01, 0, -0.01), (0, 0, 0.01), (0.01, 0, -0.01)]
    normal3f[] normals = [(0, 1, 0), (0, 1, 0), (0, 1, 0)] (interpolation = "vertex")
  }
`);
  t.push('  def Scope "Stoffe" {', ...stoffe.map(stoffText));
  if (schwebt)
    t.push(`
    def Material "Leer" {
      token outputs:surface.connect = </Tier/Stoffe/Leer/flaeche.outputs:surface>
      def Shader "flaeche" {
        uniform token info:id = "UsdPreviewSurface"
        float inputs:opacity = 0
        float inputs:opacityThreshold = 0.5
        token outputs:surface
      }
    }`);
  t.push('\n  }\n}\n');
  return new TextEncoder().encode(t.join(''));
}

// ---------- ZIP: unkomprimiert, jede Datei beginnt auf einem Vielfachen von 64 Byte (Vorschrift für USDZ) ----------
let tafel;
const pruefsumme = d => {
  tafel ||= Uint32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n;
  });
  let c = -1;
  for (let i = 0; i < d.length; i++) c = tafel[(c ^ d[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
};
function zip(dateien) {
  const teile = [],
    ende = [];
  let ort = 0;
  const kopf = (v, laenge, felder) => {
    for (const [o, w, l] of felder) l === 2 ? v.setUint16(o, w, true) : v.setUint32(o, w, true);
    return new Uint8Array(v.buffer, 0, laenge);
  };
  const schreib = b => (teile.push(b), (ort += b.length));
  for (const [name, d] of dateien) {
    const n = new TextEncoder().encode(name),
      start = ort,
      crc = pruefsumme(d);
    let pad = (64 - ((ort + 30 + n.length) % 64)) % 64;
    if (pad && pad < 4) pad += 64; // ein Zusatzfeld braucht mindestens 4 Byte Kopf
    const alle = [
      [4, 20, 2],
      [12, 33, 2], // 1.1.1980
      [14, crc, 4],
      [18, d.length, 4],
      [22, d.length, 4],
      [26, n.length, 2],
    ];
    const l = new DataView(new ArrayBuffer(30 + n.length + pad));
    const lk = kopf(l, 30 + n.length + pad, [[0, 0x04034b50, 4], ...alle, [28, pad, 2]]);
    lk.set(n, 30);
    if (pad) {
      l.setUint16(30 + n.length, 0x1986, true);
      l.setUint16(32 + n.length, pad - 4, true);
    }
    schreib(lk);
    schreib(d);
    const z = new DataView(new ArrayBuffer(46 + n.length));
    const zk = kopf(z, 46 + n.length, [[0, 0x02014b50, 4], ...alle.map(([o, w, k]) => [o + 2, w, k]), [4, 20, 2], [42, start, 4]]);
    zk.set(n, 46);
    ende.push(zk);
  }
  const start = ort;
  ende.forEach(schreib);
  const e = new DataView(new ArrayBuffer(22));
  const groesse = ort - start;
  schreib(kopf(e, 22, [[0, 0x06054b50, 4], [8, ende.length, 2], [10, ende.length, 2], [12, groesse, 4], [16, start, 4]])); // prettier-ignore
  return new Blob(teile, { type: 'model/vnd.usdz+zip' });
}

// Baut die Datei. melde(0…1) sagt, wie weit es ist.
export async function usdzVon(id, melde = () => {}) {
  const a = TIER[id];
  frei = performance.now();
  melde(0);
  const m = await tierModell(id),
    g = await glb(`assets/tiere/${id}.glb`);
  try {
    melde(0.2);
    const { netze, kn } = gelenke(m.szene),
      teile = [];
    for (const o of netze) {
      teile.push(netzDaten(o, kn));
      await luft();
    }
    const folge = await aufnahme(m, a, kn);
    melde(0.5);
    const { kasten, tief, stand } = grenzen(teile, kn, folge),
      schwebt = a.raum === 'luft' || (a.raum === 'wasser' && a.art !== 'assel'),
      hoch = kasten.max.y - kasten.min.y,
      hebe = schwebt ? THREE.MathUtils.clamp(hoch * (a.raum === 'luft' ? 0.5 : 0.3), 0.08, 1.5) - tief : -stand;
    const { dateien, stoffe } = await bilder(id, g, teile);
    melde(0.8);
    const text = await usdText({ a, kn, folge, teile, stoffe, kasten, hebe, schwebt });
    const b = zip([[`${id}.usda`, text], ...dateien]);
    melde(1);
    return b;
  } finally {
    raeumeTier(m.szene);
  }
}

// ---------- Öffnen ----------
export const kannQuickLook = () => !!document.createElement('a').relList?.supports?.('ar');
let letzte;
// Muss direkt aus einem Tipp heraus aufgerufen werden, sonst blockt Safari. Darum die Datei vorher mit usdzVon bauen und bereitlegen,
// nicht erst nach dem Tipp. echt: Das Tier bleibt lebensgroß, sonst lässt es sich mit zwei Fingern vergrößern und verkleinern.
export function zeigeQuickLook(blob, { echt = false } = {}) {
  if (letzte) URL.revokeObjectURL(letzte);
  letzte = URL.createObjectURL(blob);
  const l = document.createElement('a');
  l.rel = 'ar';
  l.href = `${letzte}#allowsContentScaling=${echt ? 0 : 1}`;
  l.download = 'tier.usdz'; // Objekt-URLs haben keine Endung, daran erkennt Safari den Dateityp
  l.append(document.createElement('img')); // ohne Bild als erstes Kind öffnet Safari die Datei als Seite statt in AR
  l.style.display = 'none';
  document.body.append(l);
  l.click();
  l.remove();
}
