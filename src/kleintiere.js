// Echsen und Libellen: kleine Beute für kleine Jäger. Sie sonnen sich, huschen davon und verschwinden hinter Steinen.
import * as THREE from 'three';
import { Netz } from './riffbau.js';
import { wind } from './natur.js';
const zuf = (a, b) => a + Math.random() * (b - a),
  winkel = a => Math.atan2(Math.sin(a), Math.cos(a));
let formen;
const baue = () => {
  const E = new Netz(),
    p = [[0, 0.001], [0.05, 0.004], [0.3, 0.014], [0.45, 0.026], [0.55, 0.045], [0.66, 0.052], [0.76, 0.042], [0.82, 0.032], [0.88, 0.04], [0.94, 0.032], [0.99, 0.012], [1, 0.001]];
  E.rohr((q, a) => a.set(0, 0.05 + 0.02 * Math.max(0, q - 0.6), q - 0.55), p.map(([q, r]) => [q, r, 0.55 + 0.45 * Math.abs(Math.sin(q * 40))]), 8, (q, g) => 1 + 0.25 * Math.cos(g * 2));
  for (const [z, S] of [[0.02, 1], [0.02, -1], [0.22, 1], [0.22, -1]])
    E.rohr((q, a) => a.set(S * (0.03 + 0.1 * Math.sin(q * 1.9)), 0.055 - 0.052 * q * q, z + (z > 0.1 ? 0.06 : -0.05) * Math.sin(q * 3)), [[0, 0.016, 0.7], [0.5, 0.011, 0.7], [1, 0.005, 0.6]], 5, null, () => S * (z > 0.1 ? 1 : -1));
  const L = new Netz();
  L.rohr((q, a) => a.set(0, 0, 0.35 - q), [[0, 0.03, 0.5], [0.07, 0.045, 0.6], [0.12, 0.02, 0.6], [0.2, 0.045, 0.9], [0.33, 0.035, 0.9], [0.4, 0.014, 0.8], [0.9, 0.012, 0.7], [1, 0.002, 0.7]], 7);
  for (const z of [0.16, 0.06])
    for (const S of [-1, 1]) L.band((q, a) => a.set(S * q * 0.55, 0.03, z - q * 0.05), q => 0.055 * Math.pow(Math.sin(Math.min(1, q * 0.92 + 0.06) * Math.PI), 0.5), () => new THREE.Vector3(0, 0, 1), 5, () => 1.5, q => S * q * (z > 0.1 ? 1 : 0.9));
  return { echse: E.fertig(), libelle: L.fertig() };
};
const stoff = (farbe, fliegt) => {
  const m = new THREE.MeshStandardMaterial({ color: farbe, vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, transparent: !!fliegt, opacity: fliegt ? 0.85 : 1 });
  const v = { value: 0 };
  m.userData.v = v;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uZ: wind.uZ, uV: v });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aW;uniform float uZ,uV;').replace(
      '#include <begin_vertex>',
      fliegt
        ? 'vec3 transformed=position;transformed.y+=abs(aW)*.32*sin(uZ*95.);'
        : 'vec3 transformed=position;transformed.x+=sin(uZ*26.*step(.05,uV)-position.z*9.)*(.012+.07*max(0.,-position.z))*(.15+uV);transformed.z+=aW*sin(uZ*26.)*.05*uV*(1.-smoothstep(.0,.05,position.y));'
    );
  };
  m.customProgramCacheKey = () => 'kleintier' + (fliegt ? 1 : 0);
  return m;
};
export class Kleintiere {
  constructor(welt, n = 4) {
    formen ||= baue();
    this.W = welt;
    this.l = [];
    for (let i = 0; i < n; i++) {
      const fliegt = i % 2,
        o = new THREE.Mesh(fliegt ? formen.libelle : formen.echse, stoff([0x8a7448, 0x4f8a86, 0x6d7a3c, 0xa0563a][i % 4], fliegt)),
        s = fliegt ? 0.12 : zuf(0.16, 0.26);
      o.scale.setScalar(s);
      o.castShadow = true;
      welt.gruppe.add(o);
      const t = { o, s, fliegt, pos: new THREE.Vector3(), gier: 0, v: 0, t: 0, weg: 0, ziel: new THREE.Vector3() };
      this.l.push(t);
      this.neu(t);
    }
  }
  neu(t) {
    const w = zuf(0, 6.28),
      r = this.W.R * zuf(0.3, 0.8);
    t.pos.set(Math.cos(w) * r, t.fliegt ? zuf(0.3, 0.9) : 0, Math.sin(w) * r);
    t.ziel.copy(t.pos);
    t.weg = 0;
    t.o.visible = true;
  }
  // Nächstes erreichbares Kleintier
  naechstes(p, hoch) {
    let b = null,
      bd = 1e9;
    for (const t of this.l) {
      if (t.weg || t.jaeger || (t.fliegt && t.pos.y > hoch) || this.W.tiefe(t.pos.x, t.pos.z) > 0.05) continue;
      const d = t.pos.distanceTo(p);
      if (d < bd) (bd = d), (b = t);
    }
    return b;
  }
  schnapp(t) {
    t.weg = zuf(9, 18);
    t.jaeger = null;
    t.o.visible = false;
  }
  update(dt) {
    const W = this.W;
    for (const t of this.l) {
      if (t.weg > 0) {
        if ((t.weg -= dt) <= 0) this.neu(t);
        continue;
      }
      t.t -= dt;
      let angst = null,
        ad = 1e9;
      for (const w of W.wesen) {
        const d = Math.hypot(w.pos.x - t.pos.x, w.pos.z - t.pos.z) - w.L * 0.3;
        if (d < ad) (ad = d), (angst = w);
      }
      const gefahr = ad < 0.7 + (angst?.v || 0) * 0.25;
      if (gefahr && t.t < 1.2) {
        // Haken schlagen
        const g = Math.atan2(t.pos.x - angst.pos.x, t.pos.z - angst.pos.z) + zuf(-0.9, 0.9);
        t.ziel.set(t.pos.x + Math.sin(g) * 2.2, t.fliegt ? zuf(0.4, 1.5) : 0, t.pos.z + Math.cos(g) * 2.2);
        t.t = zuf(1.4, 1.9);
        t.flucht = 1;
      } else if (t.t <= 0) {
        t.flucht = 0;
        t.t = zuf(1.5, 6);
        if (Math.random() < 0.7) t.ziel.set(t.pos.x + zuf(-1.5, 1.5), t.fliegt ? zuf(0.25, 1.1) : 0, t.pos.z + zuf(-1.5, 1.5));
      }
      const r = Math.hypot(t.ziel.x, t.ziel.z);
      if (r > W.R * 0.9) t.ziel.x *= (W.R * 0.9) / r, (t.ziel.z *= (W.R * 0.9) / r);
      const dx = t.ziel.x - t.pos.x,
        dz = t.ziel.z - t.pos.z,
        d = Math.hypot(dx, dz),
        v = d < 0.06 ? 0 : t.flucht ? (t.fliegt ? 3.2 : 2.6) : t.fliegt ? 0.9 : 0.7;
      t.v += (v - t.v) * (1 - Math.exp(-9 * dt));
      if (d > 0.05) t.gier += winkel(Math.atan2(dx, dz) - t.gier) * (1 - Math.exp(-11 * dt));
      t.pos.x += Math.sin(t.gier) * t.v * dt;
      t.pos.z += Math.cos(t.gier) * t.v * dt;
      if (t.fliegt) t.pos.y += (t.ziel.y - t.pos.y) * (1 - Math.exp(-2 * dt)) + Math.sin(W.zeit * 5 + t.s * 99) * 0.002;
      t.o.material.userData.v.value = Math.min(1, t.v / 1.5);
      t.o.position.copy(t.pos);
      t.o.position.y += W.oben(t.pos.x, t.pos.z);
      t.o.rotation.y = t.gier;
    }
  }
  weg() {
    for (const t of this.l) {
      t.o.removeFromParent();
      t.o.material.dispose();
    }
  }
}
