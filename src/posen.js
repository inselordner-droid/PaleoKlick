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
          if (s.reich) z.reich = new THREE.Vector3(0, s.reich * bw.H, bw.k[bw.kopfTip].r.z * (s.rz ?? 0.9));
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
          z.reich = z.reich || new THREE.Vector3(0, Math.max(0.02, s.reich * bw.H), pos.z + bw.k[bw.kopfTip].r.z * (s.rz ?? 0.9));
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
    const g = Math.max(kl * 1.15, a.laenge * (a.art === 'mensch' ? 0.12 : a.raum === 'wasser' ? 0.2 : 0.1));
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
