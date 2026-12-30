// Prüfseite: rendert ein Tier in mehreren Phasen einer Bewegung nebeneinander (nur für Tests)
import * as THREE from 'three';
import { Bewegung } from './bewegung.js';
import { tierModell } from './laden.js';
import { TIER } from './daten/tiere.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.append(r.domElement);
r.setClearColor(0x9fb2c4);
window.bogen = async (ids, spalten, B = 240) => {
  r.setSize(spalten.length * B, ids.length * B * 0.72);
  r.setScissorTest(true);
  r.shadowMap.enabled = false;
  const Hh = B * 0.72;
  const fehler = [];
  for (let y = 0; y < ids.length; y++) {
    const a = TIER[ids[y]];
    const m = await tierModell(a.id);
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x887766, 2.4));
    const d = new THREE.DirectionalLight(0xffffff, 2.2);
    d.position.set(2, 4, 3);
    sc.add(d);
    const gr = new THREE.GridHelper(a.laenge * 4, 40, 0x445566, 0x7788aa);
    if (a.raum === 'land' || a.art === 'vogel') sc.add(gr);
    sc.add(m.szene);
    for (let x = 0; x < spalten.length; x++) {
      const s = spalten[x];
      const bw = new Bewegung(m.szene, m.clips, a);
      bw.phase = 0;
      bw.zeit = 3;
      let gier = 0;
      const pos = new THREE.Vector3();
      bw.setze(pos, 0);
      const v = (s.v || 0) * (s.lauf ? a.lauf : a.geh);
      const z = {
        v,
        w: s.w || 0,
        luft: s.luft ?? (a.art === 'flug' ? 1 : 0),
        schlag: s.schlag,
        maul: s.maul,
        angst: s.angst || 0,
        flare: s.flare || 0,
        liegen: s.liegen || 0,
        neig: s.neig || 0,
      };
      const n = Math.round((s.t || 2) * 60);
      if (s.akt) {
        for (let i = 0; i < 60; i++) {
          if (s.reich) z.reich = new THREE.Vector3(0, s.reich * bw.H, bw.reichZ * (s.rz ?? 0.9));
          bw.update(1 / 60, z);
        }
        bw.spiele(s.akt, s.dauer || 1.6);
      }
      for (let i = 0; i < n; i++) {
        gier += (s.w || 0) / 60;
        pos.x += (Math.sin(gier) * v) / 60;
        pos.z += (Math.cos(gier) * v) / 60;
        bw.pos.copy(pos);
        bw.gier = gier;
        if (s.reich !== undefined) {
          z.reich = z.reich || new THREE.Vector3(0, Math.max(0.02, s.reich * bw.H), pos.z + bw.reichZ * (s.rz ?? 0.9));
        }
        bw.update(1 / 60, z);
      }
      m.szene.position.copy(pos);
      m.szene.rotation.y = gier;
      for (const j of bw.k)
        if (![j.lq.x, j.lq.w].every(Number.isFinite)) {
          fehler.push(a.id + ':' + j.n);
          break;
        }
      const L = a.laenge * (a.art === 'mensch' ? 1 : a.art === 'flug' ? 1 : 1),
        h = L * 0.36;
      const c = new THREE.OrthographicCamera(-L * 0.6, L * 0.6, L * 0.432, -L * 0.432, 0.001, L * 20);
      const m0 = pos
        .clone()
        .add(
          new THREE.Vector3(
            0,
            a.art === 'mensch' ? L * 0.5 : ['dodo', 'moa'].includes(a.id) ? L * 0.42 : a.raum === 'wasser' ? L * 0.15 : L * 0.24,
            bw.typ === 'mensch' ? 0 : (bw.k[bw.kopfTip].r.z + (bw.schwanz.length ? bw.k[bw.schwanz.at(-1)].r.z : -bw.k[bw.kopfTip].r.z)) / 2
          )
        );
      const wi = s.wi ?? 90;
      c.position
        .copy(m0)
        .add(new THREE.Vector3(Math.sin((wi * Math.PI) / 180) * L * 4, (s.hoch ?? 0.12) * L * 4, Math.cos((wi * Math.PI) / 180) * L * 4));
      c.lookAt(m0);
      r.setViewport(x * B, (ids.length - 1 - y) * Hh, B, Hh);
      r.setScissor(x * B, (ids.length - 1 - y) * Hh, B, Hh);
      r.render(sc, c);
      bw.k.forEach(j => {
        j.b.quaternion.identity();
        j.b.position.copy(j.t);
      });
    }
  }
  return fehler;
};
window.fertig = 1;
window.portraet = async (id, kopf, W, H) => {
  const a = TIER[id],
    m = await tierModell(id),
    sc = new THREE.Scene();
  r.setScissorTest(false);
  r.setClearColor(0, 0);
  r.setSize(W, H);
  r.setViewport(0, 0, W, H);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.15;
  r.clear();
  sc.add(new THREE.HemisphereLight(0xfff4e0, 0x6a5a48, 2.6));
  const d = new THREE.DirectionalLight(0xfff1d8, 3.4);
  d.position.set(3, 4, 3);
  sc.add(d);
  const e = new THREE.DirectionalLight(0x9fd8ff, 1.6);
  e.position.set(-3, 2, -3);
  sc.add(e);
  sc.add(m.szene);
  const bw = new Bewegung(m.szene, m.clips, a);
  bw.phase = 0.1;
  bw.zeit = 4;
  bw.setze(new THREE.Vector3(), 0);
  const z = { v: a.geh * 0.8, luft: a.raum === 'luft' ? 1 : 0, schlag: 0.2, maul: kopf ? 0.25 : 0.1 };
  for (let i = 0; i < 100; i++) bw.update(1 / 60, z);
  m.szene.updateMatrixWorld(true);
  const box = new THREE.Box3(),
    v = new THREE.Vector3(),
    pts = [];
  m.szene.traverse(o => {
    if (o.isSkinnedMesh) {
      o.skeleton.update();
      const n = o.geometry.attributes.position.count;
      for (let i = 0; i < n; i += Math.max(1, (n / 1500) | 0)) {
        o.getVertexPosition(i, v);
        v.applyMatrix4(o.matrixWorld);
        pts.push(v.clone());
      }
    }
  });
  const wi = ((kopf ? 58 : a.raum === 'luft' ? 40 : 62) * Math.PI) / 180,
    dir = new THREE.Vector3(Math.sin(wi), a.raum === 'luft' ? 0.35 : 0.22, Math.cos(wi)).normalize();
  const c = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 200);
  c.position.copy(dir);
  c.lookAt(0, 0, 0);
  c.updateMatrixWorld();
  const inv = c.matrixWorldInverse;
  let P = pts.map(p => p.clone().applyMatrix4(inv));
  let x0, x1, y0, y1;
  if (kopf) {
    const k = v.copy(bw.k[bw.kopf].mp).lerp(bw.k[bw.kopfTip].mp, 0.4).clone(),
      kl = bw.k[bw.kopf].r.distanceTo(bw.k[bw.kopfTip].r);
    k.applyMatrix4(inv);
    const g = Math.max(kl * 1.15, a.laenge * (a.art === 'mensch' ? 0.12 : a.raum === 'wasser' ? 0.2 : a.art === 'schlange' ? 0.04 : a.riese ? 0.045 : 0.1));
    x0 = k.x - g;
    x1 = k.x + g;
    y0 = k.y - g * 1.05;
    y1 = k.y + g * 0.95;
  } else {
    x0 = Math.min(...P.map(p => p.x));
    x1 = Math.max(...P.map(p => p.x));
    y0 = Math.min(...P.map(p => p.y));
    y1 = Math.max(...P.map(p => p.y));
  }
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2,
    h = Math.max((y1 - y0) / 2, (((x1 - x0) / 2) * H) / W) * 1.05,
    w = (h * W) / H;
  c.left = cx - w;
  c.right = cx + w;
  c.top = cy + h;
  c.bottom = cy - h;
  c.updateProjectionMatrix();
  r.render(sc, c);
  return r.domElement.toDataURL('image/webp', 0.86);
};
// Köpfe oder ganze Tiere groß: spalten = [{maul, lid, wi, hoch, ganz, v, t, luft, schlag, …}]
window.nah = async (ids, spalten, B = 230) => {
  const o = document.createElement('canvas'),
    x2 = o.getContext('2d'),
    P = 5;
  o.width = spalten.length * P * B;
  o.height = Math.ceil(ids.length / P) * B;
  if (spalten.length > 2) o.width = spalten.length * B;
  if (spalten.length > 2) o.height = ids.length * B;
  r.setScissorTest(false);
  r.setClearColor(0x9fb2c4, 1);
  r.setSize(B, B);
  r.setViewport(0, 0, B, B);
  for (let n = 0; n < ids.length; n++) {
    const a = TIER[ids[n]],
      m = await tierModell(a.id),
      sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x887766, 2.4));
    const d = new THREE.DirectionalLight(0xffffff, 2.2);
    d.position.set(2, 4, 3);
    sc.add(d, m.szene);
    for (let c = 0; c < spalten.length; c++) {
      const s = spalten[c],
        bw = new Bewegung(m.szene, m.clips, a),
        pos = new THREE.Vector3();
      bw.phase = 0;
      bw.zeit = 3;
      bw.setze(pos, 0);
      if (s.akt) bw.spiele(s.akt, s.dauer || 1.6);
      const v = (s.v || 0) * (s.lauf ? a.lauf : a.geh);
      for (let i = 0; i < (s.t || 1) * 60; i++) {
        pos.z += v / 60;
        bw.pos.copy(pos);
        if (s.lid && bw.mimik) ((bw.mimik.t = 0.08 * bw.mimik.takt), (bw.mimik.bis = 9));
        bw.update(1 / 60, {
          v,
          w: s.w || 0,
          luft: s.luft ?? 0,
          schlag: s.schlag,
          maul: s.maul || 0,
          liegen: s.liegen || 0,
          flare: s.flare || 0,
        });
      }
      m.szene.position.copy(pos);
      m.szene.updateMatrixWorld(true);
      const k = bw.k[bw.kopf],
        t = bw.k[bw.kopfTip],
        l = k.r.distanceTo(t.r),
        g = s.ganz ? a.laenge * s.ganz : l * (s.auge ? 0.16 : 0.85),
        z =
          s.auge && bw.augen[0] !== undefined
            ? bw.k[bw.augen[0]].mp.clone().add(pos)
            : s.ganz
              ? pos.clone().setY(s.y ?? bw.H * 0.6)
              : k.mp.clone().lerp(t.mp, 0.45).add(pos),
        wi = ((s.wi ?? 70) * Math.PI) / 180,
        cam = new THREE.OrthographicCamera(-g, g, g, -g, 0.001, a.laenge * 20);
      cam.position.copy(z).add(new THREE.Vector3(Math.sin(wi), s.hoch ?? 0.12, Math.cos(wi)).normalize().multiplyScalar(a.laenge * 5));
      cam.lookAt(z);
      r.render(sc, cam);
      const i = n * (spalten.length > 2 ? 0 : 1);
      if (spalten.length > 2) x2.drawImage(r.domElement, c * B, n * B, B, B);
      else x2.drawImage(r.domElement, ((i % P) * spalten.length + c) * B, Math.floor(i / P) * B, B, B);
      bw.k.forEach(j => {
        j.b.quaternion.identity();
        j.b.position.copy(j.t);
      });
    }
  }
  return o.toDataURL('image/png');
};
