// Bewegungsmodell: Alle Tiere haben dasselbe Skelettschema (Ruhedrehung = Identität, +Z vorn, +Y oben, +X links, Meter).
// Gangarten entstehen aus Beinlänge und Tempo (Froude-Zahl nach Alexander), Füße bleiben beim Auftreten am Boden stehen.
import { Mimik } from './gesicht.js';
import { gangVon, schwimmVon } from './daten/gang.js';
import * as THREE from 'three';
const { Vector3: V3, Quaternion: Q4, Euler } = THREE;
const PI = Math.PI,
  TAU = PI * 2,
  G = 9.81,
  RAD = PI / 180;
export const kl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const weich = (a, b, x) => {
  const t = kl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const nah = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
const AX = new V3(1, 0, 0),
  AY = new V3(0, 1, 0),
  AZ = new V3(0, 0, 1);
const a1 = new V3(),
  a2 = new V3(),
  a3 = new V3(),
  a4 = new V3(),
  a5 = new V3(),
  a6 = new V3(),
  q1 = new Q4(),
  q2 = new Q4(),
  q3 = new Q4(),
  q4 = new Q4(),
  q5 = new Q4(),
  q6 = new Q4(),
  q7 = new Q4(),
  eu = new Euler();
const huelle = (t, an, ab) => weich(0, an, t) * (1 - weich(ab, 1, t));

// Wie hoch hängt der Bauch über dem Boden? So weit darf sich ein Tier beim Hinlegen senken.
function bauchHoehe(wurzel, rumpf) {
  let netz;
  wurzel.traverse(
    o => o.isSkinnedMesh && (!netz || o.geometry.attributes.position.count > netz.geometry.attributes.position.count) && (netz = o)
  );
  if (!netz?.userData.ruhe) return;
  const g = netz.geometry;
  if (g.userData.bauch !== undefined) return g.userData.bauch;
  const P = g.attributes.position,
    J = g.attributes.skinIndex,
    W = g.attributes.skinWeight,
    v = new V3(),
    dabei = new Set(netz.skeleton.bones.flatMap((b, i) => (rumpf.includes(b.name) || b.name === 'atem' ? [i] : []))),
    y = [];
  for (let i = 0; i < P.count; i++) {
    let s = 0;
    for (let c = 0; c < 4; c++) if (dabei.has(J.getComponent(i, c))) s += W.getComponent(i, c);
    if (s > 0.7) y.push(v.fromBufferAttribute(P, i).applyMatrix4(netz.userData.ruhe).y);
  }
  y.sort((a, b) => a - b);
  return (g.userData.bauch = y.length > 20 ? y[Math.floor(y.length * 0.03)] : undefined);
}

// Die Punkte der Haut, auf denen ein Fuß stehen kann: außenliegende Punkte von Mittelfuß, Fuß und Zehen, gemessen vom Fußgelenk aus.
// Damit weiß jedes Bein genau, wo seine Sohle ist, egal wie der Fuß gekippt wird.
function sohlenPunkte(wurzel, namen, gelenk, rund = 100) {
  const netze = [];
  wurzel.traverse(o => o.isSkinnedMesh && netze.push(o));
  if (!netze.length || netze.some(n => !n.userData.ruhe)) return [];
  const lager = (netze[0].geometry.userData.sohlen ||= {});
  const name = namen.join();
  if (lager[name]) return lager[name];
  const gruppen = [[], [], []],
    v = new V3();
  for (const netz of netze) {
    const { position: P, skinIndex: J, skinWeight: W } = netz.geometry.attributes,
      nr = namen.map(n => netz.skeleton.bones.findIndex(b => b.name === n));
    for (let i = 0; i < P.count; i++) {
      const w = [0, 0, 0];
      for (let c = 0; c < 4; c++) {
        const g = nr.indexOf(J.getComponent(i, c));
        if (g >= 0) w[g] += W.getComponent(i, c);
      }
      const s = w[0] + w[1] + w[2];
      if (s < 0.5) continue;
      v.fromBufferAttribute(P, i).applyMatrix4(netz.userData.ruhe).sub(gelenk);
      gruppen[w.indexOf(Math.max(...w))].push({ p: v.clone(), w: w.map(x => x / s) });
    }
  }
  const aus = new Set();
  for (const g of gruppen)
    if (g.length)
      for (let t = -rund; t <= rund; t += 20)
        for (const x of [-1.5, -0.5, 0, 0.5, 1.5]) {
          const y = -Math.cos(t * RAD),
            z = Math.sin(t * RAD);
          let b = null,
            m = -1e9;
          for (const e of g) {
            const d = e.p.x * x + e.p.y * y + e.p.z * z;
            if (d > m) ((m = d), (b = e));
          }
          aus.add(b);
        }
  return (lager[name] = [...aus]);
}
// Fuß ist gerade beim Scharren, Kratzen oder Aufrichten in der Luft
const freiesBein = (p, b) => (b.hinten ? p.kratz && b.s === Math.sign(p.kratz) : p.auf > 0.01 || (p.scharr && b.s > 0));
const wickel = x => x - TAU * Math.round(x / TAU);

export class Bewegung {
  constructor(wurzel, clips, art) {
    this.art = art;
    this.typ = art.art;
    this.vb = gangVon(art.id); // Vorbild aus der heutigen Tierwelt
    const T = this.typ;
    this.k = [];
    this.i = {};
    const start = wurzel.getObjectByName('b0');
    const lauf = (b, p) => {
      const n = b.name;
      const j = { b, p, n, t: b.position.clone(), r: new V3(), lq: new Q4(), mq: new Q4(), mp: new V3(), kinder: [] };
      if (p >= 0) j.r.copy(this.k[p].r).add(j.t);
      else j.r.copy(j.t);
      const ix = this.k.length;
      this.k.push(j);
      this.i[n] = ix;
      if (p >= 0) this.k[p].kinder.push(ix);
      for (const c of b.children) if (c.name && (c.isBone || c.isObject3D) && !c.isMesh) lauf(c, ix);
    };
    lauf(start, -1);
    const kette = pre => {
      const r = [];
      for (let n = 0; this.i[pre + n] !== undefined; n++) r.push(this.i[pre + n]);
      return r;
    };
    this.rumpf = kette('b');
    this.hals = kette('h');
    this.schwanz = kette('s');
    this.ruessel = kette('t');
    this.kopf = this.i.kopf;
    this.kiefer = this.i.kiefer;
    this.kopfTip = this.i.kopf_t;
    this.fluegel = [kette('flugL'), kette('flugR')];
    this.arme = [kette('armL'), kette('armR')];
    this.fv = [kette('fvL'), kette('fvR')];
    this.fh = [kette('fhL'), kette('fhR')];
    // Verfeinerte Ketten: alt = Zahl der ursprünglichen Wirbel, daraus Anteil (f) und Phasenlage je Knochen
    const alt = start.userData.alt || {},
      an = (l, c) => (l.length ? (alt[c] || l.length) / l.length : 1);
    this.fr = an(this.rumpf, 'b');
    this.fhs = an(this.hals, 'h');
    this.fs = an(this.schwanz, 's');
    this.ft = an(this.ruessel, 't');
    this.zehen = { H: [this.i.zehHL, this.i.zehHR], V: [this.i.zehVL, this.i.zehVR] };
    this.muskel = { H: [this.i.musHL, this.i.musHR], V: [this.i.musVL, this.i.musVR] };
    this.atemK = this.i.atem;
    this.zunge = kette('z');
    this.schulter = [this.i.schL, this.i.schR];
    this.lider = ['lidOL', 'lidOR', 'lidUL', 'lidUR'].map(n => this.i[n]);
    this.augen = [this.i.augeL, this.i.augeR];
    // Weiche Stellen (Bauch, Keulen, Kehle): schwingen dem Körper gedämpft nach
    this.weich = this.k.flatMap((j, i) =>
      j.n.startsWith('jig') ? [{ i, q: new V3(), v: new V3(), a: new V3(), o: new V3(), da: false }] : []
    );
    this.k.forEach(j => (j.tip = j.kinder.length ? this.k[j.kinder[0]].t.clone() : new V3(0, 0, 0.1)));
    this.beine = [];
    this.hatStand = (clips || []).some(c => c.name === 'ruhe');
    for (const [pre, h] of [
      ['hinten', 1],
      ['vorn', 0],
    ]) {
      const L = kette(pre + 'L'),
        R = kette(pre + 'R');
      if (L.length === 4) this.baueBeine(L, R, h);
    }
    for (const b of this.beine) {
      const z = this.zehen[b.hinten ? 'H' : 'V'][b.s > 0 ? 0 : 1],
        g = this.k[b.c[3]].r;
      b.sohle = sohlenPunkte(wurzel, [this.k[b.c[2]].n, this.k[b.c[3]].n, this.k[z]?.n], g);
      b.mR = this.k[b.c[2]].r.clone().sub(g);
      // Abrollpunkt: Zehengelenk oder, wo es keins gibt, die Fußspitze
      b.T =
        z !== undefined
          ? this.k[z].r.clone().sub(g)
          : b.sohle.reduce((m, e) => (e.p.z > m.z && e.p.y < g.y * -0.3 ? e.p : m), new V3()).clone();
      b.q2 = new Q4().setFromUnitVectors(b.d2, a1.copy(b.refM).negate());
      b.q3 = new Q4().setFromUnitVectors(b.d3, b.refT);
      b.kippG = b.zeheG = b.zwG = b.yaw = b.yawVon = b.mehr = 0;
      // Lange Zehen hängen beim Schwingen weniger, sonst müsste der Fuß viel zu hoch steigen
      b.zart = kl((0.24 * b.H) / Math.max(0.01, ...b.sohle.map(e => e.p.z)), 0.3, 1);
    }
    this.becken = this.k[0].r.clone();
    const hb = this.beine[0];
    this.H = hb ? hb.H : art.laenge * (this.typ === 'schlange' ? 0.045 : 0.15);
    this.vierbein = this.beine.length === 4;
    // Reicht ein Bein im Modell nicht bis zum Boden, steht das Tier etwas tiefer, statt den Fuß nachzuziehen
    const fehlt = Math.max(
      0,
      ...this.beine.map(b => {
        const h = this.k[b.c[0]].r;
        return Math.hypot(h.y - b.ruhe.y - b.refM.y * b.lm, h.z - b.ruhe.z - b.refM.z * b.lm) - 0.965 * (b.l1 + b.l2);
      })
    );
    if (this.typ !== 'flug' && fehlt > 0) this.becken.y -= Math.min(fehlt, 0.15 * this.H);
    // So weit kann das kürzeste Bein nach vorn und hinten ausgreifen, wenn der Körper leicht einfedert
    this.weite = 9e9;
    for (const b of this.beine) {
      const h = this.k[b.c[0]].r,
        l = 0.955 * (b.l1 + b.l2),
        y = h.y + this.becken.y - this.k[0].r.y - b.ruhe.y - b.refM.y * b.lm - 0.09 * this.H,
        c = b.ruhe.z + b.refM.z * b.lm - h.z;
      b.mitte = b.hinten ? -0.6 * Math.max(0, c - 0.06 * this.H) : -c * 0.7; // Vorderbeine schwingen im Gehen gleichmäßig um die Schulter
      this.weite = Math.min(this.weite, Math.sqrt(Math.max(l * l - y * y, 0.09 * l * l)) + 0.35 * b.lm - Math.abs(c + b.mitte) * 0.5);
    }
    this.weite = Math.max(this.weite, 0.2 * this.H);
    const box = this.k.reduce(
      (m, j) => {
        m.min.min(j.r);
        m.max.max(j.r);
        return m;
      },
      new THREE.Box3(new V3(9, 9, 9).multiplyScalar(99), new V3(-9, -9, -9).multiplyScalar(99))
    );
    this.L = Math.max(box.max.z - box.min.z, 0.001);
    this.koerperL = Math.abs(this.k[this.rumpf.at(-1)].r.z - this.becken.z) || this.L * 0.3;
    this.wurzel = wurzel;
    this.gerade = [...this.richteAus(this.schwanz, 0.09), ...this.richteAus([...this.hals, this.kopf], 9)];
    this.hautKiefer = wurzel.userData.gesicht?.uGelenk.value.w ? wurzel.userData.gesicht.uKiefer : null; // Modelle ohne Kieferknochen
    this.mimik = wurzel.userData.gesicht && new Mimik(wurzel.userData.gesicht, kl(Math.log10(Math.max(art.masse, 1)) / 4.5));
    this.bauch =
      bauchHoehe(
        wurzel,
        this.rumpf.map(i => this.k[i].n)
      ) ?? this.H * 0.5;
    this.clipA = 0;
    this.halsL = 0;
    {
      let v = null;
      for (const x of [...this.hals, this.kopf, this.kopfTip]) {
        const r = this.k[x].r;
        if (v) this.halsL += r.distanceTo(v);
        v = r;
      }
    }
    // So weit vorn liegt Futter am Boden bequem: lange, hoch getragene Hälse strecken sich nach vorn, statt sich einzurollen
    this.reichZ = (() => {
      const kt = this.k[this.kopfTip ?? this.kopf].r;
      if (!this.hals.length) return kt.z;
      const a = this.k[this.hals[0]].r,
        l = this.halsL; // Hals mit Kopf
      return Math.max(kt.z, a.z + 0.86 * Math.sqrt(Math.max(0, l * l - a.y * a.y)));
    })();
    this.clips = {};
    for (const c of clips || []) {
      const m = {};
      for (const tr of c.tracks) {
        const [n, art2] = tr.name.split('.');
        const ix = this.i[n];
        if (ix === undefined) continue;
        if (art2 === 'quaternion') (m.q ||= []).push([ix, tr.times, tr.values]);
        else if (art2 === 'position') m.p = [tr.times, tr.values];
      }
      m.d = c.duration;
      this.clips[c.name] = m;
    }
    this.phase = Math.random();
    this.zeit = Math.random() * 100;
    this.w = {
      v: 0,
      w: 0,
      maul: 0,
      reich: 0,
      bx: 0,
      by: 0,
      luft: 0,
      senk: 0,
      roll: 0,
      flug: 0,
      steig: 0,
      geduckt: 0,
      wach: 0,
      flare: 0,
      acc: 0,
      puste: 0,
      lieg: 0,
      auf: 0,
    };
    this.reichZiel = new V3();
    this.schwanzLag = this.schwanz.map(() => 0);
    this.schwanzV = this.schwanz.map(() => 0);
    if (['fisch', 'wal', 'paddel', 'lappen'].includes(this.typ)) this.baueAchse(kette);
    if (this.typ === 'ammonit') this.fangarme = [...'ABCDEFGHIJ'].map(b => kette('t' + b)).filter(c => c.length);
    this.vAlt = 0;
    this.gierAlt = 0;
    this.aktion = null;
    this.schritte = [];
    this.clipJetzt = null;
    this.clipW = 0;
    this.drop = 0;
    this.pos = new V3();
    this.gier = 0;
    this.maulPos = new V3();
    this.kopfPos = new V3();
    this.erst = true;
    this.liegTief = kl(this.bauch - 0.015 * this.H, 0.1 * this.H, 0.62 * this.H);
    this.schwer = kl(Math.log10(Math.max(art.masse, 1)) / 4.5); // 0 = federleicht, 1 = Riese
    this.takt = 1 / Math.sqrt(Math.max(this.H, 0.04)); // Eigenfrequenz
  }
  // Manche Modelle stehen mit gebogenem Schwanz oder gedrehtem Hals da. Das wird vorab ausgerichtet, damit Bewegungen in der Mitte beginnen.
  kopfRichtung() {
    const e = this.kopfTip !== undefined && this.k[this.kopfTip];
    return e ? e.r.clone().sub(this.k[this.kopf].r) : new V3();
  }
  richteAus(kette, knick) {
    const aus = [],
      vor = new Q4();
    let alt = null,
      schief = 0,
      lang = 0;
    const teile = kette.flatMap(i => {
      const j = this.k[i],
        d = i === this.kopf ? this.kopfRichtung() : j.tip.clone(); // beim Kopf zählt die Schnauze, nicht das erste Kind (oft ein Auge)
      if (!j.kinder.length || d.lengthSq() < 1e-10) return [];
      lang += d.length();
      schief += d.x;
      return [{ i, d: d.normalize() }];
    });
    let hoch = null;
    // Langhalssaurier trugen den Schwanz frei über dem Boden, ältere Modelle lassen ihn schleifen
    const heb = kette === this.schwanz && this.vb === gangVon('dreadnoughtus') && this.k[kette.at(-1)].r.y < 0.5 * this.k[0].r.y;
    for (const { i, d } of teile) {
      const flach = Math.hypot(d.x, d.z),
        steigung = Math.atan2(d.y, flach) * (heb ? 0.45 : 1);
      hoch = hoch === null ? steigung : hoch + kl(steigung - alt, -knick * this.fs, knick * this.fs);
      alt = steigung;
      const neu = new V3(0, Math.sin(hoch), Math.sign(d.z) * Math.cos(hoch)),
        q = new Q4().setFromUnitVectors(d, neu);
      aus.push([i, vor.clone().invert().multiply(q)]);
      vor.copy(q);
    }
    const krumm = heb || Math.abs(schief) > lang * 0.06 || (knick < 1 && teile.length && Math.abs(hoch - alt) > 0.25);
    return krumm && this.typ !== 'mensch' ? aus : [];
  }
  baueBeine(L, R, hinten) {
    const k = this.k,
      r = i => k[i].r,
      tip = i => k[k[i].kinder[0]].r;
    const paar = [L, R].map((c, s) => {
      const si = s ? -1 : 1;
      const m = v =>
        v
          .clone()
          .multiply(a1.set(si, 1, 1))
          .clone();
      return { huefte: m(r(c[0])), knie: m(r(c[1])), kn: m(r(c[2])), fuss: m(r(c[3])), spitze: m(tip(c[3])) };
    });
    const mt = o => paar[0][o].clone().add(paar[1][o]).multiplyScalar(0.5);
    const boden = Math.min(paar[0].fuss.y, paar[1].fuss.y),
      hz = mt('huefte').z;
    const fz = (paar[0].fuss.z + paar[1].fuss.z) / 2 - hz,
      fx = (Math.abs(paar[0].fuss.x) + Math.abs(paar[1].fuss.x)) / 2;
    [L, R].forEach((c, s) => {
      const si = s ? -1 : 1,
        o = paar[s],
        ref = paar[0];
      const l1 = o.huefte.distanceTo(o.knie),
        l2 = o.knie.distanceTo(o.kn),
        lm = o.kn.distanceTo(o.fuss);
      const sp = a => new V3(a.x * si, a.y, a.z);
      const refM = sp(ref.kn.clone().sub(ref.fuss)).normalize(),
        refT = sp(ref.spitze.clone().sub(ref.fuss));
      refT.y = Math.min(0, refT.y);
      refT.normalize();
      const pol = sp(ref.knie).sub(sp(ref.huefte).lerp(sp(ref.kn), l1 / (l1 + l2)));
      const w = hinten ? 1 : -1;
      if (pol.z * w < 0.04 * (l1 + l2)) pol.z = w * 0.3 * (l1 + l2);
      if (this.typ !== 'spreiz') pol.x *= 0.3;
      pol.normalize();
      const H = Math.max(o.huefte.y - boden, 0.01);
      if (this.typ === 'flug' && !this.hatStand) {
        const Hs = (l1 + l2) * 0.88 + lm;
        this.beine.push({
          ruheStreckung: o.huefte.distanceTo(o.kn) / (l1 + l2),
          c,
          s: si,
          hinten,
          l1,
          l2,
          lm,
          refM: new V3(0, 1, -0.3).normalize(),
          refT: new V3(si * 0.12, -0.06, 1).normalize(),
          pol: new V3(si * 0.35, 0, 1).normalize(),
          H: Hs,
          stand: Hs - o.huefte.y,
          ruhe: new V3(si * (Math.abs(o.huefte.x) * 1.4 + 0.06 * Hs), 0, o.huefte.z + Hs * 0.16),
          anker: new V3(),
          von: new V3(),
          nach: new V3(),
          schwingt: false,
          q: 0,
          hebe: 0,
          dauer: 0.4,
          kipp: 0,
          d0: o.knie
            .clone()
            .sub(o.huefte)
            .multiply(a1.set(si, 1, 1))
            .normalize(),
          d1: o.kn
            .clone()
            .sub(o.knie)
            .multiply(a1.set(si, 1, 1))
            .normalize(),
          d2: o.fuss
            .clone()
            .sub(o.kn)
            .multiply(a1.set(si, 1, 1))
            .normalize(),
          d3: o.spitze
            .clone()
            .sub(o.fuss)
            .multiply(a1.set(si, 1, 1))
            .normalize(),
          huefte0: o.huefte.y,
        });
        return;
      }
      const breite = this.typ === 'spreiz' ? fx : Math.min(fx, Math.abs(o.huefte.x) * 1.15 + 0.02 * H);
      this.beine.push({
        ruheStreckung: o.huefte.distanceTo(o.kn) / (l1 + l2),
        c,
        s: si,
        hinten,
        l1,
        l2,
        lm,
        refM,
        refT,
        pol,
        H,
        ruhe: new V3(si * breite, boden, hz + fz),
        anker: new V3(),
        von: new V3(),
        nach: new V3(),
        schwingt: false,
        q: 0,
        hebe: 0,
        dauer: 0.4,
        kipp: 0,
        d0: o.knie
          .clone()
          .sub(o.huefte)
          .multiply(a1.set(si, 1, 1))
          .normalize(),
        d1: o.kn
          .clone()
          .sub(o.knie)
          .multiply(a1.set(si, 1, 1))
          .normalize(),
        d2: o.fuss
          .clone()
          .sub(o.kn)
          .multiply(a1.set(si, 1, 1))
          .normalize(),
        d3: o.spitze
          .clone()
          .sub(o.fuss)
          .multiply(a1.set(si, 1, 1))
          .normalize(),
        huefte0: o.huefte.y,
      });
    });
  }
  setze(pos, gier) {
    this.pos.copy(pos);
    this.gier = gier;
    this.erst = true;
  }
  spiele(name, dauer = 1.6, o = {}) {
    if (this.aktion && this.aktion.name === name && this.aktion.t < this.aktion.dauer * 0.7) return;
    this.aktion = { name, dauer, t: 0, ...o };
  }
  zuWelt(v, out) {
    return out.copy(v).applyAxisAngle(AY, this.gier).add(this.pos);
  }
  zuModell(v, out) {
    return out.copy(v).sub(this.pos).applyAxisAngle(AY, -this.gier);
  }
  dreh(ix, x, y = 0, z = 0) {
    eu.set(x, y, z, 'YXZ');
    q1.setFromEuler(eu);
    this.k[ix].lq.multiply(q1);
  }
  richte(ix, dir, w = 1) {
    // Knochen in Modellrichtung ausrichten
    const j = this.k[ix],
      p = j.p >= 0 ? this.k[j.p].mq : q3.identity();
    a1.copy(j.tip).normalize();
    a2.copy(dir).normalize().applyQuaternion(q2.copy(p).invert());
    q1.setFromUnitVectors(a1, a2);
    w < 1 ? j.lq.slerp(q1, w) : j.lq.copy(q1);
    this.fk(ix);
  }
  fk(ab = 0) {
    const k = this.k,
      tu = ix => {
        const j = k[ix];
        if (j.p < 0) {
          j.mq.copy(j.lq);
          j.mp.copy(this.wz);
        } else {
          const p = k[j.p];
          j.mp.copy(j.t).applyQuaternion(p.mq).add(p.mp);
          j.mq.multiplyQuaternions(p.mq, j.lq);
        }
        for (const c of j.kinder) tu(c);
      };
    tu(ab);
  }

  // z: {v, w (Drehrate), hoehe, blick (Weltpunkt|null), reich (Weltpunkt|null), maul 0..1, luft 0..1, schlag 0..1, neig, angst 0..1, ducken 0..1}
  update(dt, z) {
    dt = Math.min(dt, 0.05);
    const w = this.w,
      T = this.typ,
      k = this.k;
    this.zeit += dt;
    this.schritte.length = 0;
    w.v = nah(w.v, z.v || 0, 5, dt);
    w.w = nah(w.w, z.w || 0, 6, dt);
    w.luft = nah(w.luft, z.luft || 0, 3.5, dt);
    const ruhig = this.vb.gleiten ? 0.5 : this.vb.segeln ? 0.75 : 1; // Gleiter und Segler schlagen selten, nur beim Steigen und Landen kräftig
    w.schlag = nah(w.schlag ?? 1, (z.schlag ?? 0.6) > 0.8 ? 0.7 + 0.3 * ruhig : (z.schlag ?? 0.6) * ruhig, 3, dt);
    w.steig = nah(w.steig, z.neig || 0, 3, dt);
    w.duck = nah(w.duck || 0, z.ducken || 0, 5, dt);
    w.angst = nah(w.angst || 0, z.angst || 0, 4, dt);
    w.flare = nah(w.flare, z.flare || 0, 5, dt);
    w.lieg = nah(w.lieg, z.liegen || 0, 1.3, dt);
    {
      const ac = kl((w.v - this.vAlt) / Math.max(dt, 0.004) / G, -1, 1);
      this.vAlt = w.v;
      w.acc = nah(w.acc, this.erst ? 0 : ac, 4, dt);
      w.puste = nah(w.puste, kl(w.v / Math.max(this.art.lauf, 0.1)), w.v > this.art.lauf * w.puste ? 0.35 : 0.12, dt);
    }
    for (const j of k) j.lq.identity();
    const p = (this.p = {
      nick: 0,
      gier: 0,
      roll: 0,
      hoch: 0,
      vor: 0,
      seit: 0,
      halsN: 0,
      halsG: z.biegH || 0,
      kopfN: 0,
      kopfG: 0,
      kopfR: 0,
      maul: z.maul || 0,
      sx: 0,
      sy: z.biegS || 0,
      schwSpann: 0,
      arm: 0,
      ruessel: 0,
      duck: w.duck,
      clip: null,
      clipW: 0,
      stoss: 0,
      wurf: 0,
      auf: 0,
      kratz: 0,
      scharr: 0,
    });
    if (this.aktion) {
      const A = this.aktion;
      A.t += dt;
      const u = A.t / A.dauer;
      if (u >= 1) this.aktion = null;
      else this.aktionen(A, u, p);
    }
    this.wz = (this._wz ||= new V3()).copy(this.becken);
    const inWasser = this.art.raum === 'wasser';
    w.schw = nah(w.schw || 0, z.schwimmt ? 1 : 0, 3, dt);
    if (T === 'fisch') this.fisch(dt, p);
    else if (T === 'wal') this.wal(dt, p);
    else if (T === 'paddel') this.paddel(dt, p);
    else if (T === 'ammonit') this.ammonit(dt, p);
    else if (T === 'assel') this.assel(dt, p);
    else if (T === 'lappen') this.lappen(dt, p);
    else if (T === 'schlange') this.schlange(dt, p, z);
    else this.landtier(dt, p, z);
    if (inWasser) this.kopfUndMaul(dt, p, z);
    // Zeichnen
    const s = this.zeit;
    for (const j of k) j.b.quaternion.copy(j.lq);
    k[0].b.position.copy(this.wz);
    this.feinheiten(dt, p);
    if (this.atemK !== undefined) {
      this.az = (this.az || 0) + dt * this.takt * mix(1.7, 5.2, w.puste);
      const a = Math.sin(this.az) * mix(0.035, 0.085, w.puste);
      k[this.atemK].b.scale.set(1 + a, 1 + a * 0.8, 1);
    }
    this.zuWelt(k[this.kopfTip ?? this.kopf].mp, this.maulPos);
    this.zuWelt(k[this.kopf].mp, this.kopfPos);
    if (this.ruessel.length) this.zuWelt(k[this.ruessel.at(-1)].mp, (this.ruesselPos ||= new V3()));
    if (this.mimik) {
      this.mimik.u.uBoden.value = w.lieg > 0.2 ? this.wurzel.matrixWorld.elements[13] : -1e6;
      const an = this.aktion?.name;
      this.mimik.update(dt, {
        schlaf: weich(0.6, 1, w.lieg),
        schreck: w.angst,
        treffer: p.schmerz || 0,
        ruf: an === 'bruellen' || an === 'ruf' ? kl(p.maul * 1.4) : 0,
        puste: w.puste,
        zeit: this.zeit,
        seite: kl(w.w, -1, 1) * 0.12,
        hoehe: -w.bx * 0.15,
      });
    }
    this.erst = false;
    this.gierAlt = this.gier;
  }

  aktionen(A, u, p) {
    const e = huelle(u, 0.22, 0.7),
      s = Math.sin,
      C = this.clips;
    const clip = n => {
      if (C[n]) {
        p.clip = n;
        p.clipT = A.t;
        p.clipW = Math.min(weich(0, 0.25, A.t), 1 - weich(A.dauer - 0.3, A.dauer, A.t));
        return 1;
      }
    };
    switch (A.name) {
      case 'bruellen':
        if (clip('bruellen')) {
          p.maul = Math.max(p.maul, 0);
          break;
        }
        p.halsN -= 0.28 * e;
        p.kopfN -= 0.1 * e;
        p.nick -= 0.12 * e;
        p.maul = Math.max(p.maul, e * (0.92 + 0.08 * s(A.t * 38)));
        p.kopfG += e * 0.07 * s(A.t * 9);
        p.kopfR += e * 0.05 * s(A.t * 13);
        p.sy += e * 0.12 * s(A.t * 3);
        break;
      case 'ruf':
        p.halsN -= 0.18 * e;
        p.maul = Math.max(p.maul, e * 0.5 * (0.7 + 0.3 * s(A.t * 14)));
        break;
      case 'biss': {
        const z = weich(0, 0.35, u) * (1 - weich(0.35, 0.5, u)),
          v = weich(0.3, 0.46, u) * (1 - weich(0.62, 1, u));
        p.nick += -0.1 * z + 0.16 * v;
        p.halsN += -0.35 * z + 0.3 * v;
        p.vor += this.H * (0.22 * v - 0.08 * z);
        p.maul = Math.max(p.maul, u < 0.45 ? weich(0.05, 0.32, u) : 0);
        p.schnapp = u;
        p.kopfG += v * 0.22 * s(A.t * 24);
        break;
      }
      case 'kauen':
        p.maul = Math.max(p.maul, 0.22 * (1 + s(A.t * 11)) * 0.5 * e);
        p.kopfR += 0.05 * e * s(A.t * 5.5);
        break;
      case 'schlucken':
        p.halsN -= 0.4 * e;
        p.kopfN -= 0.25 * e;
        p.maul = Math.max(p.maul, 0.35 * e * (0.5 + 0.5 * s(A.t * 12)));
        break;
      case 'schwanzhieb':
        if (clip('schwanzhieb')) break;
        {
          const h = s(weich(0.08, 0.4, u) * PI * 0.5) - 2 * weich(0.38, 0.62, u) + weich(0.7, 1, u);
          p.sy += h * 1.15 * (A.seite || 1);
          p.gier += -h * 0.22 * (A.seite || 1);
          p.roll += 0.04 * h;
          break;
        }
      case 'horn': {
        const z = weich(0, 0.4, u) * (1 - weich(0.45, 0.55, u)),
          v = weich(0.42, 0.58, u) * (1 - weich(0.7, 1, u));
        p.nick += 0.1 * z - 0.06 * v;
        p.halsN += 0.35 * z - 0.35 * v;
        p.vor += this.H * (0.3 * v - 0.1 * z);
        break;
      }
      case 'kopfstoss': {
        const z = weich(0, 0.4, u) * (1 - weich(0.4, 0.52, u)),
          v = weich(0.4, 0.55, u) * (1 - weich(0.65, 1, u));
        p.nick += -0.12 * z + 0.28 * v;
        p.halsN += -0.2 * z + 0.55 * v;
        p.kopfN += 0.4 * v;
        p.vor += this.H * (0.35 * v - 0.1 * z);
        break;
      }
      case 'treffer': {
        const d = Math.exp(-5 * u) * s(u * PI * 3);
        const stoss = weich(0, 0.1, u) * (1 - weich(0.2, 0.75, u)); // erst weggedrückt, dann fängt es sich
        p.nick -= 0.12 * d + 0.07 * stoss;
        p.halsN -= 0.35 * d + 0.18 * stoss;
        p.kopfG += (0.4 * d + 0.45 * stoss) * (A.seite || 1);
        p.roll += (0.07 * d + 0.12 * stoss * (1.2 - this.schwer * 0.6)) * (A.seite || 1);
        p.vor -= this.H * 0.2 * stoss;
        p.hoch -= this.H * 0.05 * stoss;
        p.sy -= 0.5 * stoss * (A.seite || 1);
        p.schmerz = 1 - weich(0.12, 0.4, u);
        p.maul = Math.max(p.maul, 0.6 * Math.exp(-4 * u));
        break;
      }
      case 'erschreck': {
        const d = weich(0, 0.12, u) * (1 - weich(0.25, 0.8, u));
        p.hoch += this.H * 0.1 * s(kl(u * 2.6) * PI) * (1.1 - this.schwer);
        p.halsN -= 0.4 * d;
        p.maul = Math.max(p.maul, 0.5 * d);
        p.sy += 0.25 * d * s(A.t * 18);
        break;
      }
      case 'schuetteln':
        p.kopfR += e * 0.22 * s(A.t * 17);
        p.kopfG += e * 0.16 * s(A.t * 17 + 1);
        p.roll += e * 0.03 * s(A.t * 17 + 2);
        p.sy += e * 0.18 * s(A.t * 17 - 1);
        break;
      case 'schnuppern':
        p.halsN -= 0.12 * e;
        p.kopfN -= 0.12 * e * (1 + 0.4 * s(A.t * 9));
        p.kopfG += 0.25 * e * s(A.t * 2.2);
        break;
      case 'stampfen':
        if (clip('stampfen')) break;
        p.nick -= 0.16 * Math.sin(kl(u * 1.6) * PI) * (1 - this.schwer * 0.5);
        p.halsN += 0.1 * e;
        break;
      case 'strecken': {
        const v = weich(0, 0.35, u) * (1 - weich(0.45, 0.7, u)),
          h = weich(0.5, 0.72, u) * (1 - weich(0.8, 1, u));
        p.nick += (this.vierbein ? 0.16 : 0.2) * v - 0.05 * h;
        p.hoch -= this.H * 0.1 * v;
        p.halsN += -0.35 * v + 0.3 * h;
        p.maul = Math.max(p.maul, 0.75 * weich(0.1, 0.3, u) * (1 - weich(0.42, 0.6, u)));
        p.sx += -0.35 * v;
        p.arm += 0.8 * v;
        break;
      }
      case 'putzen':
        p.halsG += (A.seite || 1) * 1.9 * e;
        p.halsN += 0.25 * e;
        p.kopfG += (A.seite || 1) * 0.5 * e;
        p.kopfN += e * 0.1 * s(A.t * 15);
        p.maul = Math.max(p.maul, e * 0.14 * (1 + s(A.t * 15)));
        p.gier -= (A.seite || 1) * 0.06 * e;
        break;
      case 'kratzen':
        p.kratz = e * (A.seite || 1);
        p.kratzT = A.t;
        p.halsG += (A.seite || 1) * 0.75 * e;
        p.halsN += 0.3 * e;
        p.kopfR -= (A.seite || 1) * 0.35 * e;
        p.roll -= (A.seite || 1) * 0.07 * e;
        p.nick -= 0.05 * e;
        break;
      case 'scharren':
        p.scharr = e;
        p.scharrT = A.t;
        p.halsN += 0.22 * e;
        p.nick += 0.04 * e;
        break;
      case 'aufrichten':
        p.auf = weich(0, 0.3, u) * (1 - weich(0.72, 1, u));
        break;
      case 'umsehen':
        p.halsN -= 0.22 * e;
        p.halsG += 0.9 * e * s(u * PI * 3);
        p.kopfG += 0.25 * e * s(u * PI * 3 + 0.4);
        break;
      case 'stoss':
        p.stoss = u;
        break;
      case 'wurf':
        p.wurf = u;
        break;
      case 'jubel':
        p.jubel = e;
        break;
      default:
        if (!clip(A.name)) p.halsN -= 0.1 * e;
    }
  }

  // ---------- Land ----------
  gang(v) {
    const H = this.H,
      Fr = (v * v) / (G * H),
      lam = H * 2.3 * Math.pow(Math.max(Fr, 0.012), 0.3) * (this.vb.lam ?? 1),
      min = this.vb.min ?? (this.typ === 'spreiz' ? 0.54 : this.schwer > 0.72 || this.art.schwer ? 0.46 : 0.3);
    let duty = kl(0.7 - 0.25 * Math.sqrt(Fr), min, 0.74),
      l = lam;
    // Kein Bein soll weiter ausgreifen, als es lang ist: Erst wird der Bodenkontakt kürzer, dann werden die Schritte schneller
    if (l * duty > 2 * this.weite) {
      duty = Math.max(min < 0.4 ? min * mix(1, 0.62, weich(1, 5, Fr)) : min, (2 * this.weite) / l);
      l = Math.min(l, (2 * this.weite) / duty);
    }
    return { lam: l, duty, Fr };
  }
  landtier(dt, p, z) {
    const w = this.w,
      H = this.H,
      fl = w.luft,
      v = w.v,
      T = this.typ,
      s = this.zeit;
    const eff = Math.hypot(v, w.w * (this.vierbein ? this.koerperL * 0.55 : H * 0.22)),
      g = this.gang(eff),
      _ = Math.abs(w.w) > 0.02 && (g.lam = Math.min(g.lam, (eff * 0.5) / (Math.abs(w.w) * g.duty))), // beim Drehen kleine Schritte, damit sich kein Fuß verdreht
      geht = weich(0.015, 0.12, eff / Math.sqrt(G * H)),
      renn = weich(0.55, 0.42, g.duty);
    const rennt = kl((0.5 - g.duty) / 0.14);
    this.duty = g.duty;
    const tiefK = kl((this.k[this.kopf].r.y / H - 0.75) * 1.6, 0.35, 1),
      gal = (this.gal = this.vierbein
        ? weich(1.1, 2.3, g.Fr) * (this.vb.galopp ?? (T === 'spreiz' ? 0 : 1 - kl((this.schwer - 0.8) * 9)))
        : 0);
    this.renn = rennt;
    const leg = w.lieg * (1 - kl(geht * 3)),
      auf = p.auf;
    if (eff > 0.01 * Math.sqrt(G * H))
      this.phase +=
        (dt * (T === 'flug' ? Math.max(eff, Math.abs(w.w) * H * 0.7) : eff)) /
        (T === 'flug' && this.clips.gehen ? (this.clipLam ??= this.clipSchritt()) : g.lam);
    const f = this.phase * TAU,
      d2 = g.duty * PI;
    // Körperschwingung
    const bob = Math.cos(2 * (f - d2));
    const A = H * (mix(0.012, 0.035, kl(g.Fr)) + 0.035 * rennt) * (1 - 0.5 * this.schwer) * geht * (this.vb.wippe ?? 1);
    const atem = Math.sin(s * this.takt * 1.7 + 1);
    this.atem = atem;
    p.hoch += (bob * mix(1, -1, rennt) * (1 - gal) - Math.cos(f - 0.35 * TAU) * gal * 1.5) * A + atem * H * 0.004;
    const wiege = this.vb.wiege ?? 1;
    p.seit += Math.cos(f - d2) * H * 0.018 * geht * (T === 'spreiz' ? 0.3 : 1) * wiege;
    p.roll += Math.cos(f - d2) * (this.art.watschel ? 0.11 : 0.022) * geht * wiege;
    // Kopf nickt mit jedem Schritt: Pflanzenfresser senken ihn, wenn die Vorderfüße aufsetzen, Vögel halten den Blick ruhig
    p.kopfN += (this.vb.nick ?? 0) * Math.sin(2 * f + (this.vierbein ? 0.9 : 0)) * geht * (1 - gal) * (1 - 0.5 * rennt);
    p.gier += Math.sin(f - d2) * 0.05 * geht * (this.vierbein ? 0.5 : 1);
    p.nick +=
      (this.vierbein ? 0 : 0.05 * renn) +
      w.angst * 0.04 +
      Math.sin(f - 0.1) * 0.1 * gal * tiefK +
      kl(w.acc * (this.vierbein ? 0.12 : 0.3), -0.14, 0.2) * (1 - fl) +
      leg * (this.vierbein ? 0 : -0.05) -
      0.72 * auf;
    p.halsN += renn * (this.vierbein ? 0.06 * tiefK - 0.12 * (1 - tiefK) : 0.16) - 0.1 * leg;
    p.schwH = 0.22 * renn * (1 - this.schwer * 0.5);
    p.hoch -= H * (0.035 * kl(g.Fr * 1.5) + 0.16 * p.duck + 0.05 * auf) + (this.liegTief - (this.liegHoch ||= 0)) * leg;
    if (T === 'flug' && !this.hatStand && this.beine[0]) {
      p.hoch += this.beine[0].stand * (1 - fl);
      p.nick -= 0.5 * (1 - fl);
      p.halsN -= 0.28 * (1 - fl) * (1 - w.reich);
      p.kopfN += 0.62 * (1 - fl);
    }
    // Sprung: Hocke und Landung federn, in der Luft gestreckt, vor dem Aufsetzen Oberkörper zurück
    const spr = (this.sprung = z.sprung || null);
    if (spr) {
      p.hoch -= H * 0.2 * spr.federn;
      p.nick += (0.14 - 0.34 * spr.vor) * spr.luft + 0.12 * spr.federn;
      p.halsN += 0.12 * spr.luft * (1 - spr.vor);
      p.sx -= 0.35 * spr.luft * spr.vor;
      p.arm += 0.7 * spr.luft;
    }
    // Reichen nach Futter/Beute
    const will = z.reich ? 1 : 0;
    w.reich = nah(w.reich, will, 4, dt);
    if (z.reich) this.reichZiel.lerp(z.reich, this.erst || w.reich < 0.05 ? 1 : 1 - Math.exp(-9 * dt));
    let tief = 0;
    if (w.reich > 0.01) {
      this.zuModell(this.reichZiel, a3);
      const kopfH = this.k[this.kopf].r.y;
      tief = kl((kopfH - a3.y) / kopfH) * w.reich;
      if (T === 'mensch') {
        p.nick += 0.55 * tief;
        p.hoch -= H * 0.28 * tief;
      } else if (!this.vierbein) {
        const l = kl((kopfH - this.halsL * 0.75 - a3.y) / (this.koerperL + this.halsL));
        p.nick += Math.min(0.62, l * 1.15) * w.reich;
        p.hoch -= H * 0.1 * tief;
      } else {
        p.nick += 0.1 * tief * (this.art.id === 'mammut' ? 0 : this.halsL < H ? 1 : 0.3);
      }
    }
    if (T === 'mensch') return this.mensch(dt, p, z, f, geht, rennt, g, eff);
    this.wz.x += p.seit;
    this.wz.y += p.hoch;
    this.wz.z += p.vor;
    // Wirbelsäule
    const R = this.rumpf,
      nR = R.length,
      wel = this.vb.wel ?? (T === 'spreiz' ? 0.13 : this.vierbein ? 0.03 : 0),
      fr = this.fr; // Kurvenlage wie beim Radfahren
    this.dreh(
      0,
      p.nick,
      p.gier + wel * Math.sin(f) * geht,
      p.roll + kl(-Math.atan((w.w * v) / G) * (this.vierbein ? 0.35 : 0.7), -0.3, 0.3) * (1 - fl)
    );
    for (let i = 1; i < nR; i++) {
      const x = i * fr;
      this.dreh(
        R[i],
        (atem * 0.004 - bob * 0.006 * geht + Math.sin(f - 0.1 - x * 0.9) * 0.1 * gal * tiefK + auf * 0.07 - w.reich * 0.02) * fr * 1.2,
        (-wel * Math.sin(f - x * 0.5) * geht * 1.2 - p.gier * 0.5 + kl(w.w, -1.4, 1.4) * 0.07) * fr,
        -p.roll * 0.45 * fr
      );
    }
    // Schwanz: federt nach, gleicht Hüftschwung aus
    const n = this.schwanz.length,
      dg = kl(w.w, -2, 2),
      fs = this.fs,
      st = this.art.starrschwanz ? 0.25 : 1,
      sg = st / Math.sqrt(Math.max(1, n * fs));
    let l = dg;
    for (let i = 0; i < n; i++) {
      const x = i * fs,
        u = (i + 1) / n,
        w0 = (Math.max(2.4, 6.5 - x * 0.6) / Math.sqrt(fs)) * (1.3 - 0.5 * this.schwer); // jeder Wirbel ist eine gedämpfte Feder am vorigen: Schwung läuft als Welle nach hinten
      this.schwanzV[i] = (this.schwanzV[i] + w0 * w0 * (l - this.schwanzLag[i]) * dt) / (1 + 2 * 0.5 * w0 * dt);
      this.schwanzLag[i] += this.schwanzV[i] * dt;
      l = this.schwanzLag[i];
      const ru =
          (Math.sin(s * this.takt * 0.8 - x * 0.55) * 0.06 + Math.sin(s * this.takt * 0.31 - x * 0.8 + 1) * 0.07 * u) * (1 - geht * 0.5),
        sw = Math.sin(f - d2 - x * 0.5) * mix(T === 'spreiz' ? 0.3 : 0.13, 0.75, w.schw) * geht * (1 - gal * 0.7);
      this.dreh(
        this.schwanz[i],
        (-p.nick * 0.45 * 1.4) / n +
          (Math.sin(s * this.takt * 0.6 - x * 0.6) * 0.02 +
            Math.sin(2 * f - x * 0.7) * 0.03 * geht +
            Math.sin(f - 0.6 - x * 0.8) * 0.09 * gal -
            w.angst * 0.05) *
            sg *
            fs +
          ((p.sx * 0.5 + p.schwH * (1 - 1.5 * u)) / n) * 2 * st,
        ((ru + sw) * sg * (0.5 + u) + l * 0.16 * sg) * fs + ((p.sy * (0.35 + u * 0.75)) / n) * 1.6,
        0
      );
    }
    this.halsHaltung(dt, p, z, geht, f, bob);
    // Schulterblatt gleitet auf dem Brustkorb vor und zurück und verlängert so den Schritt
    this.schulter.forEach((ix, si) => {
      const b = this.beine.find(b => !b.hinten && b.s === (si ? -1 : 1));
      if (ix === undefined || !b) return;
      this.zuModell(b.anker, a1);
      const vor = this.erst ? 0 : kl((a1.z - b.ruhe.z) / (H * 0.5), -1, 1) * geht;
      this.schWeg ??= [0, 0];
      this.schWeg[si] = nah(this.schWeg[si], vor, 14, dt);
      this.dreh(ix, -this.schWeg[si] * (this.vb.schulter ?? 0.1), 0, 0);
    });
    for (const [i, q] of this.gerade) this.k[i].lq.premultiply(q);
    this.armHaltung(p, s, f, geht);
    // aufgenommene Bewegungen des Originalmodells
    let cn = p.clip,
      cw = p.clipW,
      ct = p.clipT;
    if (this.clips.fliegen && fl > 0.02) {
      cn = w.schlag > 0.45 ? 'fliegen' : 'gleiten';
      cw = weich(0, 0.6, fl);
      ct = s * (cn === 'fliegen' ? 1.15 : 1);
    } else if (!cn && this.clips.ruhe && this.typ === 'flug') {
      cn = v > 0.05 * Math.sqrt(G * H) ? 'gehen' : 'ruhe';
      cw = 1;
      ct = cn === 'gehen' ? this.phase * this.clips.gehen.d : s;
    }
    this.clipMix(dt, cn, cw, ct);
    if (T === 'vogel' || T === 'flug') this.fluegelHaltung(dt, p, fl);
    if (T === 'flug' && this.mimik) this.mimik.u.uFalte.value = 0.78 * (1 - weich(0.05, 0.7, fl));
    this.fk();
    if (w.reich > 0.01) this.greife(w.reich); // vor den Beinen, weil sich die Brust mitbewegt
    // Auch bei aufgenommenen Bewegungen wie dem Brüllen bleiben die Füße am Boden stehen
    const bw = (this.typ === 'flug' ? 1 - this.clipA : 1) * (1 - weich(0.05, 0.5, fl));
    if (this.beine.length) {
      if (bw > 0.01) this.beinIK(dt, g, eff, geht, bw);
      else
        for (const b of this.beine) {
          b.schwingt = false;
          this.zuWelt(b.ruhe, b.anker);
        }
      if (fl > 0.05) {
        const F = weich(0.1, 0.9, w.flare),
          frei = !this.clips.fliegen;
        for (const b of this.beine) {
          const h = weich(0.05, 0.6, fl) * (frei ? 1 : F);
          if (h < 0.01) continue; // angelegt nach hinten, zur Landung nach vorn gestreckt
          const zi = (x, y, z, x2, y2, z2) => a5.set(b.s * mix(x, x2, F), mix(y, y2, F), mix(z, z2, F));
          if (this.art.vierfluegel) {
            // Microraptor: Die Beine tragen Federn und werden wie ein zweites Flügelpaar zur Seite gespreizt
            this.richte(b.c[0], zi(0.8, -0.22, -0.32, 0.3, -0.5, 0.7), h);
            this.richte(b.c[1], zi(0.8, -0.3, -0.4, 0.05, -0.95, 0.25), h);
            this.richte(b.c[2], zi(0.8, -0.2, -0.45, 0, -0.75, 0.6), h);
            this.richte(b.c[3], zi(0.3, -0.3, -0.9, 0.05, 0.1, 1), h);
            continue;
          }
          this.richte(b.c[0], zi(0.06, -0.32, -0.95, 0.16, -0.5, 0.8), h);
          this.richte(b.c[1], zi(0, -0.12, -1, 0.02, -0.95, 0.25), h);
          this.richte(b.c[2], zi(0, -0.12, -1, 0, -0.75, 0.6), h);
          this.richte(b.c[3], zi(0, -0.35, -1, 0.05, 0.1, 1), h);
        }
      }
    }
    if (n && fl < 0.5) this.aufDenBoden(dt, this.schwanz);
    if (this.ruessel.length) {
      this.aufDenBoden(dt, this.ruessel, 1, z.vorBoden || 0);
      this.ruesselFrei(dt, z.vorBoden || 0);
    } else if (this.beine.length && fl < 0.5 && T !== 'mensch') this.kopfFrei(dt, z.vorBoden || 0);
    if (T === 'flug' && this.hatStand && fl < 0.3) {
      this.aufSohlen(1 - weich(0, 0.3, fl));
      if (this.clipA > 0.1) this.clipFuss(dt, this.clipA * (1 - weich(0, 0.3, fl)));
    }
    if (this.arme[0].length) this.armeFrei(dt);
    if (leg > 0.2) {
      // Angewinkelte Beine und Bauch liegen auf dem Boden, nicht darin
      let u = 1e9;
      for (const b of this.beine) {
        const c = [b.c[0], b.c[1]].map(i => this.k[i]);
        for (const { p: q, w: g } of (b.schenkel ??= sohlenPunkte(
          this.wurzel,
          c.map(j => j.n),
          c[1].r,
          180
        ))) {
          let y = 0;
          c.forEach((j, i) => g[i] && (y += g[i] * (a3.copy(q).add(c[1].r).sub(j.r).applyQuaternion(j.mq).y + j.mp.y)));
          u = Math.min(u, y);
        }
      }
      if (u < 1e8) this.liegHoch = nah(this.liegHoch, kl(this.liegHoch - u - 0.012 * H, 0, 0.07 * H), 4, dt);
    }
    this.muskeln();
    this.kieferHaltung(p);
  }
  // Kopf, Schnabel und Hörner bleiben über dem Boden, auch wenn das Gelände vorn ansteigt: Der Hals hebt sich so weit wie nötig
  kopfFrei(dt, boden) {
    const K = this.k[this.kopf],
      H = this.hals.length ? this.hals : [this.kopf],
      A = this.k[H[0]];
    let u = 1e9;
    if (K.mp.y - boden < this.L * 0.3)
      for (const { p } of (K.haut ??= sohlenPunkte(this.wurzel, [K.n, this.k[this.kiefer]?.n].filter(Boolean), K.r, 180))) u = Math.min(u, a3.copy(p).applyQuaternion(K.mq).y * K.b.scale.y + K.mp.y - boden); // Junge haben größere Köpfe
    // lange Hälse hängen auch in der Mitte nicht durch den Boden
    for (let i = 2; i < H.length; i++) u = Math.min(u, this.k[H[i]].mp.y - boden - this.L * 0.014);
    const weit = Math.max(this.L * 0.08, Math.hypot(K.mp.y - A.mp.y, K.mp.z - A.mp.z) + this.L * 0.04),
      h = (this.kopfHeb = this.erst ? 0 : kl((this.kopfHeb || 0) + (this.L * 0.003 - u) / weit * (1 - Math.exp(-14 * dt)), 0, 0.8));
    if (h < 1e-4) return;
    for (const i of H) {
      const j = this.k[i];
      q1.setFromAxisAngle(a1.set(-1, 0, 0), h / H.length);
      q2.multiplyQuaternions(q1, j.mq);
      j.lq.copy(q3.copy(this.k[j.p].mq).invert().multiply(q2));
      this.fk(i);
    }
  }
  // Ein hängender Rüssel rollt sich nach vorn ein, bis seine Spitze frei ist
  ruesselFrei(dt, boden) {
    const R = this.ruessel,
      n = R.length,
      K = this.k[this.kopf];
    let u = 1e9;
    for (const i of R.slice(-3)) {
      const j = this.k[i];
      for (const { p } of (j.haut ??= sohlenPunkte(this.wurzel, [j.n], j.r, 180))) u = Math.min(u, (a3.copy(p).applyQuaternion(j.mq).y + j.mp.y - K.mp.y) * K.b.scale.y + K.mp.y - boden);
    }
    const h = (this.ruesselHeb = this.erst ? 0 : kl((this.ruesselHeb || 0) + kl((this.L * 0.012 - u) / (this.L * 0.25), -0.05, 0.3) * (1 - Math.exp(-16 * dt)) * 4, 0, 1.8));
    if (h < 1e-4) return;
    R.forEach((i, m) => {
      const j = this.k[i];
      q1.setFromAxisAngle(a1.set(-1, 0, 0), (h * 2 * (m + 1)) / (n * n));
      q2.multiplyQuaternions(q1, j.mq);
      j.lq.copy(q3.copy(this.k[j.p].mq).invert().multiply(q2));
      this.fk(i);
    });
  }
  aufDenBoden(dt, S, vorn, boden = 0) {
    // Schwanz und Rüssel liegen auf dem Boden auf, statt hindurchzugehen
    const n = S.length,
      nr = this.L * (vorn ? 0.034 : 0.012) + boden;
    for (let i = 0; i < n; i++) {
      const j = this.k[S[i]],
        e = i + 1 < n ? this.k[S[i + 1]] : this.k[j.kinder.at(-1)];
      if (!e) continue;
      let h = Math.min(e.mp.y, j.mp.y) > 0.35 * this.H + boden ? 0 : kl((boden + (nr - boden) * (1 + (vorn ? 0.6 : 2) * (1 - i / n)) - e.mp.y) / e.t.length(), 0, 0.9);
      // Auch die Haut und lange Schwanzfedern bleiben über dem Boden
      if (!vorn && j.mp.y < 0.6 * this.H)
        for (const { p } of (j.haut ??= sohlenPunkte(this.wurzel, [j.n], j.r, 180))) {
          const y = a3.copy(p).applyQuaternion(j.mq).y + j.mp.y - 0.002 * this.H,
            d = Math.hypot(a3.x, a3.z);
          if (y < 0 && a3.z < -0.3 * d && d > 0.02 * this.H) h = Math.max(h, Math.min(0.9, -y / d));
        }
      h = j.heb = this.erst ? h : nah(j.heb || 0, h, 14, dt);
      if (h < 1e-4) continue;
      q1.setFromAxisAngle(a1.set(vorn ? -1 : 1, 0, 0), h);
      q2.multiplyQuaternions(q1, j.mq);
      j.lq.copy(q3.copy(this.k[j.p].mq).invert().multiply(q2));
      this.fk(S[i]);
    }
  }
  muskeln() {
    // Hüft- und Schultermuskeln machen die halbe Beindrehung mit, dadurch knickt die Haut nicht
    for (const b of this.beine) {
      const m = this.muskel[b.hinten ? 'H' : 'V'][b.s > 0 ? 0 : 1];
      if (m !== undefined) {
        this.k[m].lq.identity().slerp(this.k[b.c[0]].lq, 0.38);
        this.fk(m);
      }
    }
  }
  halsHaltung(dt, p, z, geht, f, bob) {
    const w = this.w,
      H = this.hals,
      n = H.length;
    let by = 0,
      bx = 0,
      br = 0;
    if (z.blick && w.reich < 0.5) {
      this.zuModell(z.blick, a1).sub(this.k[this.kopf].mp.lengthSq() ? this.k[this.kopf].mp : this.k[this.kopf].r);
      by = kl(Math.atan2(a1.x, a1.z), -1.15, 1.15);
      bx = kl(-Math.atan2(a1.y, Math.hypot(a1.x, a1.z)), -0.6, 0.6) * 0.7;
    } else if (geht < 0.4) {
      // Umsehen: Der Kopf wandert zu wechselnden Punkten, dazwischen immer wieder geradeaus
      const S = (this.schau ||= { t: 1.5, by: 0, bx: 0, br: 0 });
      if ((S.t -= dt) < 0) {
        const r = Math.random,
          weg = r() < 0.65,
          m = this.typ === 'mensch' ? 0.6 : 1;
        S.by = weg ? (r() < 0.5 ? -1 : 1) * mix(0.25, 0.95, r()) * m : 0;
        S.bx = weg ? mix(-0.5, 0.32, r()) * m : 0;
        S.br = weg ? (r() - 0.5) * 0.3 : 0;
        S.t = mix(1.8, 4.5, r()) * (weg ? 1 : 0.8) * (1 + 0.5 * this.schwer);
      }
      const s = this.zeit * 0.22,
        ruhig = 1 - geht / 0.4;
      by = S.by * mix(0.4, 1, ruhig) + (Math.sin(s * 1.3) + Math.sin(s * 2.9 + 2)) * 0.04;
      bx = S.bx * mix(0.4, 1, ruhig) + Math.sin(s * 1.9) * 0.04;
      br = S.br * ruhig;
    }
    w.br = nah(w.br || 0, br, 2.6, dt);
    const flink = mix(4.2, 2.1, kl(this.schwer));
    w.by = nah(w.by, by + kl(w.w, -1.2, 1.2) * 0.28, z.blick ? 3.2 : flink, dt);
    w.bx = nah(w.bx, bx, z.blick ? 3 : flink, dt);
    const teil = n ? 0.62 / n : 0,
      langs = this.halsL > this.H * 1.6,
      fh = this.fhs;
    for (let i = 0; i < n; i++)
      this.dreh(
        H[i],
        (p.halsN / n) * 1.5 +
          w.bx * teil +
          (this.vierbein ? bob * 0.02 * geht : (-p.nick * 0.55) / n) +
          ((langs ? Math.sin(this.zeit * this.takt * 0.7 - i * fh * 0.5) * 0.02 + Math.sin(2 * f - i * fh * 0.6) * 0.012 * geht : 0) +
            this.atem * 0.006 -
            (this.vierbein ? Math.sin(f - 0.1) * 0.08 * (this.gal || 0) : 0)) *
            fh,
        w.by * teil + p.halsG / n + (langs ? Math.sin(this.zeit * 0.5 - i * fh * 0.4) * 0.025 * fh : 0) - (p.gier * 0.3) / n,
        0
      );
    const vo = this.typ === 'vogel' || this.art.watschel || this.art.starrschwanz ? Math.sin(2 * f) * 0.09 * geht : 0; // Vogelnicken
    this.dreh(
      this.kopf,
      (n ? 0.4 : 0.8) * w.bx + p.kopfN - (this.vierbein ? 0 : p.nick * 0.4 * (1 - w.reich)) + vo,
      (n ? 0.38 : 0.8) * w.by + p.kopfG,
      p.kopfR - p.roll * 0.5 + w.br
    );
    // Beim Rufen hebt sich der Rüssel weich, statt mit jedem Beben des Mauls auf und ab zu schnellen
    const heb = (this.ruesselRuf = nah(this.ruesselRuf || 0, -0.55 * p.maul * weich(0.12, 0.4, p.maul), 4, dt));
    this.ruessel.forEach((r, i) => {
      if (this.art.id === 'mammut') {
        const h = w.reich;
        const x = i * this.ft;
        this.dreh(
          r,
          (Math.sin(this.zeit * 1.1 - x * 0.7) * 0.07 -
            h * 0.06 +
            heb +
            Math.sin(f - x * 0.5) * 0.06 * geht) *
            this.ft,
          (Math.sin(this.zeit * 0.8 - x * 0.6) * 0.09 + w.w * 0.05) * this.ft
        );
      }
    });
  }
  // Ist der Kopf im Modell verdreht, klappt der Kiefer um die Querachse dieses Kopfes statt der des Körpers
  kieferAchse() {
    if (this._kAchse) return this._kAchse;
    this._kAchse = AX;
    const e = this.i.kiefer_t,
      K = this.k[this.kiefer];
    if (e === undefined) return AX;
    const r = this.kopfRichtung().normalize();
    if (Math.abs(r.x) < Math.abs(r.z) * 0.1) return AX;
    r.add(this.k[e].r.clone().sub(K.r).normalize());
    this._kAchse = new V3(r.z, 0, -r.x).normalize();
    return this._kAchse;
  }
  kieferHaltung(p) {
    const haut = this.hautKiefer;
    if (this.kiefer === undefined && !haut) return;
    const zu = this.art.zu * RAD;
    this.w.maul = nah(this.w.maul, kl(p.maul), 22, 0.016);
    const winkel = -zu * (1 - this.w.maul) * (1 - this.clipA * 0.6) + this.w.maul * Math.max(0.04, 0.56 - zu);
    if (haut) return void (haut.value = winkel);
    this.k[this.kiefer].lq.setFromAxisAngle(this.kieferAchse(), winkel);
    this.fk(this.kiefer);
  }
  armHaltung(p, s, f, geht) {
    this.arme.forEach((c, si) => {
      if (!c.length) return;
      const zu = this.armZu?.[si] || 0,
        fe = this.art.federarm; // Arme mit langen Federn legen sich wie Flügel nach hinten an
      this.dreh(
        c[0],
        0.06 * Math.sin(s * this.takt * 0.9 + si) +
          0.08 * Math.sin(f + si * PI) * geht -
          0.25 * p.maul +
          0.5 * p.arm +
          (fe ? 1.5 : 1) * zu -
          (fe ? -0.35 : 0.3) * (this.renn || 0),
        0,
        0
      );
      this.dreh(
        c[1],
        -0.08 * Math.sin(s * this.takt * 0.7 + si * 2) -
          0.2 * p.maul -
          0.7 * p.arm -
          (fe ? -0.25 : 1.7) * zu -
          (fe ? 0 : 0.35) * (this.renn || 0),
        0,
        0
      );
      if (c[2]) this.dreh(c[2], 0.1 * Math.sin(s * this.takt + si), 0, 0);
      if (c[3]) this.dreh(c[3], 0.12 * Math.sin(s * this.takt * 0.8 + si * 1.7) + 0.35 * p.maul - 0.3 * p.arm, 0, 0); // Finger
    });
  }

  // Arme bleiben über dem Boden: Beim Hinlegen und tiefen Bücken klappen sie an wie Vogelflügel
  armeFrei(dt) {
    this.armZu ??= [0, 0];
    this.arme.forEach((c, si) => {
      if (!c.length) return;
      let u = 9e9;
      for (let i = 1; i < c.length; i++) u = Math.min(u, this.k[c[i]].mp.y);
      const teile = c.slice(-3).map(i => this.k[i]),
        g = teile.at(-1).r;
      for (const { p, w } of (this.armHaut ??= [])[si] ||
        (this.armHaut[si] = sohlenPunkte(
          this.wurzel,
          teile.map(j => j.n),
          g,
          180
        ))) {
        let y = 0;
        teile.forEach((j, i) => w[i] && (y += w[i] * (a3.copy(p).add(g).sub(j.r).applyQuaternion(j.mq).y + j.mp.y)));
        u = Math.min(u, y);
      }
      u -= 0.03 * this.H;
      const fehlt = -u / (this.armL ??= c.reduce((x, i) => x + this.k[i].tip.length(), 0));
      this.armZu[si] = nah(this.armZu[si], kl(this.armZu[si] + fehlt * 1.5), fehlt > 0 ? 16 : 3, dt);
    });
  }
  // Wie weit kommt das Tier mit einem Durchlauf der aufgenommenen Gehbewegung? Gemessen am Fuß, solange er den Boden berührt.
  clipSchritt() {
    const m = this.clips.gehen,
      n = 48,
      l = [],
      alt = this.k.map(j => j.lq.clone()),
      wz = this.wz.clone();
    this.wz.copy(this.becken);
    for (let i = 0; i < n; i++) {
      for (const j of this.k) j.lq.identity();
      for (const [ix, ti, va] of m.q) this.k[ix].lq.fromArray(va, Math.min(ti.length - 1, Math.floor((i / n) * ti.length)) * 4);
      this.fk();
      l.push(this.beine.map(b => this.k[this.k[b.c[3]].kinder[0]].mp.clone()));
    }
    this.k.forEach((j, i) => j.lq.copy(alt[i]));
    this.wz.copy(wz);
    // Solange der Fuß nach vorn wandert, schwingt er, sonst steht er (die Aufnahme kann mehrere Schritte enthalten)
    let v = 0;
    this.beine.forEach((b, bi) => {
      const z = i => l[((i % n) + n) % n][bi].z,
        vor = l.map((_, i) => z(i + 1) - z(i)),
        d = vor.filter(x => x < 0).sort((x, y) => y - x),
        rauf = i => [0, 1, 2, 3].some(j => vor[(i + j) % n] > 0) && [0, 1, 2, 3].some(j => vor[(i + n - j) % n] > 0); // kurzes Zögern gehört dazu
      b.clip = [];
      for (let i = 0; i < n; i++) {
        if (!rauf(i) || rauf((i + n - 1) % n)) continue;
        let e = i;
        while (rauf(e % n) && e < i + n) e++;
        if (z(e) - z(i) > 0.1 * this.H) b.clip.push({ ab: i / n, luft: (e - i) / n });
      }
      v -= (d[d.length >> 1] || 0) / this.beine.length;
    });
    return kl(v * n, 0.3 * this.H, 6 * this.H);
  }
  // Tiefster Hautpunkt eines Fußes
  sohleTief(b) {
    let u = 1e9;
    const e = [b.c[2], b.c[3], this.zehen[b.hinten ? 'H' : 'V'][b.s > 0 ? 0 : 1]].map(i => this.k[i]),
      g = this.k[b.c[3]].r;
    for (const { p, w: ge } of b.sohle) {
      let y = 0;
      e.forEach((j, i) => j && ge[i] && (y += ge[i] * (a3.copy(p).add(g).sub(j.r).applyQuaternion(j.mq).y + j.mp.y)));
      u = Math.min(u, y);
    }
    return u;
  }
  // Aufgenommener Gang: Der stehende Fuß bleibt genau an seinem Platz, der schwingende hebt richtig ab
  clipFuss(dt, w) {
    const ph = this.ct / (this.clips.gehen?.d || 1);
    // Der Körper sinkt so weit, dass die stehenden Beine den Boden mit gebeugtem Knie erreichen
    this.wz.y -= (this.clipTief ??= 0) * w;
    this.fk();
    let mangel = -1;
    for (const b of this.beine) {
      if (!b.sohle.length) continue;
      const v = (b.versatz ||= new V3()),
        von = (b.versatzVon ||= new V3()),
        _ = (b.halt ||= new V3()),
        fuss = this.k[b.c[3]].mp,
        geht = b.clip && this.cn === 'gehen' && this.clipA > 0.5,
        q = geht ? Math.min(1, ...b.clip.map(c => ((((ph - c.ab) % 1) + 1) % 1) / c.luft)) : 1;
      let heb = 0;
      let steigt = false;
      if (!geht) {
        // Im Stand bleiben die Füße stehen. Dreht sich das Tier, setzt es einen nach dem anderen um
        if (!b.fest && !b.setzt) this.zuWelt(a5.copy(fuss).add(v), b.halt);
        b.fest = true;
        if (!b.setzt) {
          this.zuModell(b.halt, a5);
          v.copy(a5)
            .sub(fuss)
            .setY(0)
            .clampLength(0, 0.3 * this.H);
          if (v.length() > 0.07 * this.H && !this.beine.some(x => x.setzt)) {
            b.setzt = 1e-4;
            von.copy(v);
          }
        }
        if (b.setzt) {
          const u = (b.setzt += dt / 0.35);
          steigt = u < 1;
          v.copy(von).multiplyScalar(1 - weich(0, 1, u));
          heb = 0.05 * this.H * Math.sin(PI * kl(u));
          if (!steigt) {
            b.setzt = 0;
            b.fest = false;
          }
        }
      } else if (q < 1) {
        if (!b.schwebt) von.copy(v);
        v.copy(von).multiplyScalar(1 - weich(0, 0.7, q));
        heb = 0.06 * this.H * Math.sin(PI * q);
        b.fest = false;
      } else {
        if (!b.fest) this.zuWelt(a5.copy(fuss).add(v), b.halt);
        b.fest = true;
        this.zuModell(b.halt, a5);
        v.copy(a5)
          .sub(fuss)
          .setY(0)
          .clampLength(0, 0.3 * this.H);
      }
      if (geht) b.setzt = 0;
      b.schwingt = steigt || q < 1;
      b.schwebt = q < 1;
      const m = this.schiebeBein(b, a5.set(v.x, heb - this.sohleTief(b), v.z).multiplyScalar(w));
      if (q >= 1 || q > 0.8) mangel = Math.max(mangel, m);
    }
    this.clipTief = nah(this.clipTief, kl(this.clipTief + mangel, 0, 0.05 * this.H), mangel > 0 ? 14 : 2, dt);
  }
  // Verschiebt den Fuß und beugt dafür Hüfte und Knie, alle übrigen Drehungen bleiben
  schiebeBein(b, um) {
    const [h, k, f] = b.c.map(i => this.k[i]),
      l1 = k.mp.distanceTo(h.mp),
      l2 = f.mp.distanceTo(k.mp),
      Qf = q6.copy(f.mq),
      ziel = a4.copy(f.mp).add(um).sub(h.mp),
      pol = a6.copy(k.mp).sub(h.mp),
      weit = ziel.length(),
      d = kl(weit, Math.abs(l1 - l2) * 1.02, 0.995 * (l1 + l2));
    ziel.normalize();
    pol.addScaledVector(ziel, -pol.dot(ziel)).normalize();
    const ca = kl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    pol.multiplyScalar(Math.sqrt(1 - ca * ca) * l1).addScaledVector(ziel, ca * l1);
    ziel.multiplyScalar(d).sub(pol).normalize();
    q5.setFromUnitVectors(a3.copy(k.mp).sub(h.mp).normalize(), pol.normalize()).multiply(h.mq);
    this.dreheAuf(b.c[0], q5, 1);
    q5.setFromUnitVectors(a3.copy(f.mp).sub(k.mp).normalize(), ziel).multiply(k.mq);
    this.dreheAuf(b.c[1], q5, 1);
    this.dreheAuf(b.c[2], Qf, 1);
    return weit - 0.97 * (l1 + l2);
  }
  // Stellt ein Tier mit aufgenommener Bewegung genau auf seine Sohlen
  aufSohlen(w) {
    const u = Math.min(...this.beine.map(b => this.sohleTief(b)));
    if (u > 1e8) return;
    this.wz.y -= u * w;
    this.fk();
  }

  clipMix(dt, name, ziel, t) {
    this.clipA ??= 0;
    if (name) {
      if (this.cn !== name) {
        if (this.clipA > 0.05) {
          this.cAlt = { n: this.cn, t: this.ct, f: 1 };
        }
        this.cn = name;
      }
      this.ct = t;
    }
    this.clipA = nah(this.clipA, name ? ziel : 0, name ? 14 : 7, dt);
    if (this.cAlt) {
      this.cAlt.f -= dt * 3.5;
      this.cAlt.t += dt;
      if (this.cAlt.f <= 0) this.cAlt = null;
    }
    if (this.clipA < 0.004 || !this.clips[this.cn]) return;
    if (!name) this.ct += dt;
    const les = (c, t, out) => {
      const m = this.clips[c];
      t %= m.d;
      for (const [ix, ti, va] of m.q) {
        let a = Math.min(ti.length - 2, Math.floor((t / m.d) * (ti.length - 1)));
        while (a > 0 && ti[a] > t) a--;
        while (a < ti.length - 2 && ti[a + 1] < t) a++;
        const u = kl((t - ti[a]) / (ti[a + 1] - ti[a] || 1));
        out[ix].fromArray(va, a * 4).slerp(q2.fromArray(va, a * 4 + 4), u);
      }
      let y = 0;
      if (m.p) {
        const [ti, va] = m.p,
          a = Math.min(ti.length - 1, Math.round((t / m.d) * (ti.length - 1)));
        y = va[a * 3 + 1] - this.becken.y;
      }
      return y;
    };
    const o = (this.cq ||= this.k.map(() => new Q4())),
      o2 = (this.cq2 ||= this.k.map(() => new Q4()));
    o.forEach(q => q.identity());
    let y = les(this.cn, this.ct, o);
    if (this.cAlt) {
      o2.forEach(q => q.identity());
      const y2 = les(this.cAlt.n, this.cAlt.t, o2),
        f = weich(0, 1, this.cAlt.f);
      o.forEach((q, i) => q.slerp(o2[i], f));
      y = mix(y, y2, f);
    }
    const A = this.clipA;
    this.k.forEach((j, i) =>
      j.lq.slerp(
        q1.copy(o[i]).multiply(i === this.kopf || this.hals.includes(i) ? q3.copy(j.lq).slerp(q2.identity(), 0.4) : q3.identity()),
        A
      )
    );
    if (this.w.luft < 0.3) this.wz.y += y * A;
  }

  beinIK(dt, g, eff, geht, bw) {
    const B = this.beine,
      H = this.H,
      w = this.w,
      steht = eff < 0.012 * Math.sqrt(G * H),
      f0 = steht ? 0 : eff / g.lam,
      st = g.lam * g.duty;
    if (this.stand && !steht) this.phase = g.duty + 0.02; // Losgehen: das erste Bein hebt sofort ab
    this.stand = steht;
    if (this.erst)
      for (const b of B) {
        this.zuWelt(b.ruhe, b.anker);
        b.schwingt = false;
        b.q = 0;
        b.yaw = this.gier;
        b.kippG = b.zeheG = b.zwG = b.mehr = 0;
      }
    const trab = this.vierbein ? weich(0.35, 0.75, g.Fr) * (this.vb.trab ?? 1 - kl((this.schwer - 0.7) * 4)) : 0,
      hebK = this.vb.heb ?? 1;
    const jemand = B.some(b => b.schwingt);
    let mangel = -H;
    B.forEach((b, i) => {
      const li = b.s > 0 ? 0 : 0.5;
      const gl = this.gal || 0;
      b.off = mix(
        b.hinten ? li : (li + mix(0.25, 0.5, this.typ === 'spreiz' ? 1 : trab)) % 1,
        b.hinten ? (li ? 0.16 : 0) : li ? 0.62 : 0.47,
        gl
      ); // Seitgang -> Trab
      const ph = (((this.phase - b.off) % 1) + 1) % 1,
        soll = ph >= g.duty;
      this.zuModell(b.anker, a1);
      const abw = Math.hypot(a1.x - b.ruhe.x, a1.z - b.ruhe.z - b.mitte * geht),
        dreh = Math.abs(wickel(b.yaw - this.gier));
      if (!b.schwingt) {
        const hinten = a1.z - b.ruhe.z - b.mitte * geht < -(st * 0.5 + 0.1 * H);
        if (!steht && ((soll && ph < g.duty + (1 - g.duty) * 0.7) || (hinten && ph > 0.3))) {
          b.schwingt = true;
          b.q = 0;
          b.von.copy(b.anker);
          b.yawVon = b.yaw;
          b.dauer = kl((1 - ph) / f0, 0.04, 1.4 * Math.sqrt(H));
          b.kippAb = b.kipp;
        } else if ((steht && (abw > H * 0.1 || dreh > 0.25) && !B.some(x => x.schwingt)) || abw > H * 1.25) {
          b.schwingt = true;
          b.q = 0;
          b.von.copy(b.anker);
          b.yawVon = b.yaw;
          b.dauer = kl(0.42 * Math.sqrt(H), 0.12, 0.9);
          b.kippAb = b.kipp;
        }
      }
      const sp = this.sprung?.luft || 0;
      if (sp > 0.01) {
        // In der Luft hängt der Fuß am Körper: erst nach hinten gestreckt, dann nach vorn zur Landung
        const v = this.sprung.vor;
        a2.copy(b.ruhe);
        a2.z += H * (mix(b.hinten ? -0.45 : 0.1, b.hinten ? 0.3 : 0.45, v) + (b.s > 0 ? 0.06 : -0.06));
        this.zuWelt(a2, b.nach);
        b.anker.lerp(b.nach, sp);
        b.schwingt = false;
        b.yaw = this.gier;
      }
      let hebe = 0,
        kipp = 0,
        zehe = 0,
        kralle = 0;
      const lg = w.lieg * (1 - kl(geht * 3)),
        plump = 1 - kl(this.schwer - 0.55) * 1.6;
      if (b.schwingt) {
        b.q += dt / b.dauer;
        const q = Math.min(b.q, 1);
        a2.copy(b.ruhe);
        if (!steht) {
          const vor = Math.min(st * 0.5, H * 0.62);
          a2.z += b.mitte * geht + vor * kl(w.v / Math.max(eff, 0.01), -1, 1);
          a2.applyAxisAngle(AY, kl(((w.w * g.duty) / Math.max(f0, 0.1)) * 0.5, -0.4, 0.4));
        }
        this.zuWelt(a2, b.nach);
        const e = weich(0, 1, Math.pow(q, mix(1, 0.8, kl(g.Fr)))); // je schneller, desto zügiger wird das Bein nach vorn gezogen
        b.anker.lerpVectors(b.von, b.nach, e);
        const lo = H * mix(0.1, 0.2, kl(g.Fr)) * hebK * (1 - 0.45 * this.schwer) * kl(0.35 + b.von.distanceTo(b.nach) / H);
        hebe = lo * Math.pow(Math.sin(PI * Math.pow(q, 0.85)), 1.4);
        // Der Fuß dreht sich in der Luft schon in die Richtung, in die der Körper beim Auftreten schaut
        b.yaw = b.yawVon + wickel(this.gier + kl(steht ? 0 : (w.w * g.duty * 0.5) / Math.max(f0, 0.1), -0.35, 0.35) - b.yawVon) * e;
        const kf =
          (this.typ === 'mensch' ? 0.55 : mix(1.05, this.vierbein ? 0.22 : 0.45, this.schwer)) *
          (this.vb.kipp ?? 1) *
          kl(b.von.distanceTo(b.nach) / (H * 0.5));
        kipp =
          mix(b.kippAb || 0, 0, weich(0, 0.4, q)) +
          kf * Math.sin(PI * weich(0, 0.92, q)) -
          0.16 * weich(0.7, 0.92, q) * (1 - weich(0.92, 1, q));
        zehe = kipp * 0.75 * (1 - weich(0.75, 1, q)) * b.zart;
        kralle = 0.75 * Math.sin(PI * weich(0.02, 0.8, q)) * (this.typ === 'mensch' ? 0.3 : plump) * b.zart;
        if (q >= 1) {
          b.schwingt = false;
          b.anker.copy(b.nach);
          this.schritte.push({ p: b.anker.clone(), kraft: this.art.masse, v: eff });
        }
      } else {
        const lag = (b.ruhe.z + b.mitte * geht - a1.z) / (H * 0.5);
        kipp = weich(0.3, 1.25, lag) * (this.typ === 'mensch' ? 0.75 : mix(0.75, 0.4, this.schwer));
        zehe = kipp * 0.42 * plump;
        kralle = -zehe;
      } // Abrollen über die Zehen: Die Zehen bleiben flach liegen, die Ferse hebt sich
      if (sp > 0.01) kipp = mix(kipp, 0.9 * (1 - this.sprung.vor), sp);
      if (lg > 0.01) kipp = mix(kipp, this.typ === 'spreiz' ? 0 : b.hinten ? -1.2 : 1.1, lg); // im Liegen: hinten liegt der Lauf flach mit der Ferse nach hinten, vorn klappt die Hand unter
      {
        const t = this.erst ? 1 : 1 - Math.exp((-dt * 11) / (steht ? 0.4 * Math.sqrt(H) : Math.min(b.schwingt ? b.dauer : 9, g.duty / f0)));
        b.zwG += (zehe + kralle - b.zwG) * t; // Zehen gegenüber dem Boden
        kipp = b.kippG += (kipp - b.kippG) * t;
        zehe = b.zeheG += (zehe - b.zeheG) * t;
        kralle = b.zwG - zehe;
      }
      const ze = this.zehen[b.hinten ? 'H' : 'V'][b.s > 0 ? 0 : 1],
        hu = this.k[b.c[0]].mp;
      const Qy = q4.setFromAxisAngle(AY, kl(wickel(b.yaw - this.gier), -0.6, 0.6)),
        Qf = q5.copy(Qy).multiply(q1.setFromAxisAngle(AX, zehe)).multiply(b.q3),
        Qz = q6.copy(Qf);
      if (ze !== undefined) Qz.multiply(q1.setFromAxisAngle(AX, kralle));
      const m = a2,
        Qm = q7,
        stelle = k => {
          Qm.copy(Qy).multiply(q1.setFromAxisAngle(AX, k * (b.hinten ? 1 : 0.85)));
          m.copy(b.refM).applyQuaternion(Qm).multiplyScalar(b.lm);
          Qm.multiply(b.q2);
        };
      // Ziel im Modellraum
      this.zuModell(b.anker, a1);
      const Tf = a5.copy(b.T).applyQuaternion(Qf);
      a4.copy(b.T).applyQuaternion(q1.copy(Qy).multiply(b.q3)).sub(Tf);
      a1.x += a4.x;
      a1.z += a4.z;
      if (b.hinten) a1.z += lg * b.lm * 0.9; // die Füße liegen vor der Hüfte, die Ferse darunter
      a1.y = b.ruhe.y;
      stelle(kipp);
      {
        // Reicht das Bein nach hinten nicht, hebt sich die Ferse, wie bei heutigen Tieren
        // In der Luft klingt das weich ab
        const l = mix(0.9, 0.84, kl(g.Fr)) * (b.l1 + b.l2),
          weg = k => (stelle(k), a4.copy(a1).add(m).distanceTo(hu));
        let o = b.schwingt ? kipp + b.mehr * (1 - weich(0, 0.45, b.q)) : kipp;
        const d0 = b.schwingt ? 0 : weg(kipp);
        if (geht > 0 && lg < 0.01 && !freiesBein(this.p, b) && d0 > l) {
          // je weiter der Körper über den Fuß hinaus ist, desto stärker
          o =
            kipp +
            Math.max(0, mix(1.15, 0.6, this.schwer) - kipp) *
              (1 - Math.exp(-1.6 * ((d0 - l) / (mix(0.5, 0.7, kl(g.Fr)) * b.lm)) ** 2)) *
              geht *
              weich(-0.02, 0.18, (hu.z - a1.z) / H);
        }
        // Bei Säulenbeinen steckt der Mittelfuß in der Sohle: weiter als bis zu deren Rand kippt er nicht
        const gr = (b.kippMax ??= this.kippGrenze(b)),
          x = o / gr;
        if (x > 0.6) o = gr * (0.6 + 0.4 * (1 - Math.exp((0.6 - x) / 0.4)));
        stelle(o);
        if (!b.schwingt) b.mehr = o - kipp;
        b.kipp = kipp;
      }
      if (b.sohle.length) {
        // Tiefster Punkt der Haut an diesem Fuß: genau er berührt den Boden
        let u = 1e9;
        for (const { p, w: g } of b.sohle) {
          let y = 0;
          if (g[0]) y += g[0] * (a3.copy(p).sub(b.mR).applyQuaternion(Qm).y + m.y);
          if (g[1]) y += g[1] * a3.copy(p).applyQuaternion(Qf).y;
          if (g[2]) y += g[2] * (a3.copy(p).sub(b.T).applyQuaternion(Qz).y + Tf.y);
          if (y < u) u = y;
        }
        a1.y = hebe - u;
      } else a1.y = b.ruhe.y + hebe;
      if (sp > 0.01) {
        const zu = H * 0.24 * sp * Math.sin(PI * kl(0.15 + this.sprung.vor * 0.7));
        a1.y += zu;
        hebe += zu;
      }
      if (hebe > 0) {
        // Der Fuß hebt sich nur so weit, wie sich das Bein falten lässt, ohne dass das Knie über die Hüfte steigt
        const hoch = a1.y,
          eng = y => {
            a4.set(a1.x, y, a1.z).add(m).sub(hu);
            const d = Math.max(a4.length(), Math.abs(b.l1 - b.l2) * 1.02 + 1e-5),
              ca = kl((b.l1 * b.l1 + d * d - b.l2 * b.l2) / (2 * b.l1 * d), -1, 1);
            a4.normalize();
            const px = a6.copy(b.pol).addScaledVector(a4, -b.pol.dot(a4)).normalize().y;
            return Math.max(ca * a4.y + Math.sqrt(1 - ca * ca) * px + 0.12, 0.42 - d / (b.l1 + b.l2)) > 0;
          };
        if (eng(hoch)) {
          let u = 0,
            o = 1;
          for (let i = 0; i < 9; i++) eng(hoch - hebe * (1 - (u + o) / 2)) ? (o = (u + o) / 2) : (u = (u + o) / 2);
          a1.y = hoch - hebe * (1 - u);
        }
      }
      this.sonderBein(b, a1);
      const kn = a3.copy(a1).add(m);
      const dir = a4.subVectors(kn, hu);
      let d = dir.length();
      {
        /* Das Bein streckt sich weich und nie ganz durch, sonst schnappt das Gelenk */ const l = b.l1 + b.l2,
          ab = 0.965 * l,
          rest = 0.995 * l - ab;
        if (!b.schwingt || b.q > 0.85) mangel = Math.max(mangel, d - ab - 0.3 * rest);
        if (d > ab) d = ab + rest * (1 - Math.exp(-(d - ab) / rest));
      }
      d = Math.max(d, Math.abs(b.l1 - b.l2) * 1.02 + 1e-5);
      dir.normalize();
      const pol = a5.copy(b.pol).addScaledVector(AY, lg); // im Liegen zeigen Knie und Ellbogen nach oben
      pol.addScaledVector(dir, -pol.dot(dir)).normalize();
      const ca = kl((b.l1 * b.l1 + d * d - b.l2 * b.l2) / (2 * b.l1 * d), -1, 1),
        sa = Math.sqrt(1 - ca * ca);
      const knie = a6
        .copy(hu)
        .addScaledVector(dir, ca * b.l1)
        .addScaledVector(pol, sa * b.l1);
      const ziel2 = (b._z ||= new V3());
      ziel2.copy(hu).addScaledVector(dir, d);
      this.seg(b.c[0], b.d0, a1.copy(knie).sub(hu), bw);
      this.seg(b.c[1], b.d1, a1.copy(ziel2).sub(knie), bw);
      this.dreheAuf(b.c[2], Qm, bw);
      this.dreheAuf(b.c[3], Qf, bw);
      if (ze !== undefined) {
        this.k[ze].lq.setFromAxisAngle(AX, kralle * bw);
        this.fk(ze);
      }
    });
    // Je länger der Schritt, desto tiefer federt der Körper, damit das Bein beim Aufsetzen und Abstoßen reicht
    let tief = 0;
    if (!steht)
      for (const b of B) {
        const h = this.k[b.c[0]].r,
          l = 0.955 * (b.l1 + b.l2),
          x = Math.min(st * 0.5, H * 0.62) * geht + b.ruhe.z + b.mitte * geht + b.refM.z * b.lm - h.z,
          y = h.y + (this.beckenY ?? this.becken.y) - this.k[0].r.y - b.ruhe.y - b.refM.y * b.lm;
        tief = Math.max(tief, y - Math.sqrt(Math.max(l * l - x * x, 0.4 * l * l)));
      }
    this.tief = this.erst ? tief : nah(this.tief, Math.min(tief, H * 0.16), 6, dt);
    this.rest = nah(this.rest || 0, kl((this.rest || 0) + mangel, 0, H * 0.18), mangel > 0 ? 24 : 5, dt);
    this.drop = this.tief + this.rest;
    this.f0 = f0;
    this.becken.y = (this.beckenY ??= this.becken.y) - this.drop;
  }
  // Wie weit sich die Ferse heben darf, bevor die Haut des Mittelfußes tiefer liegt als Fuß und Zehen
  kippGrenze(b) {
    let boden = 1e9;
    const Tf = a5.copy(b.T).applyQuaternion(b.q3),
      f = ({ p, w }) =>
        (w[1] ? w[1] * a3.copy(p).applyQuaternion(b.q3).y : 0) + (w[2] ? w[2] * (a3.copy(p).sub(b.T).applyQuaternion(b.q3).y + Tf.y) : 0);
    for (let k = 0; k < 1.3; k += 0.05) {
      q1.setFromAxisAngle(AX, k * (b.hinten ? 1 : 0.85));
      const m = a6.copy(b.refM).applyQuaternion(q1).multiplyScalar(b.lm);
      q1.multiply(b.q2);
      let u = 1e9;
      for (const e of b.sohle) u = Math.min(u, f(e) + (e.w[0] ? e.w[0] * (a3.copy(e.p).sub(b.mR).applyQuaternion(q1).y + m.y) : 0));
      if (!k) boden = u;
      else if (u < boden - 0.02 * this.H) return Math.max(0.12, k - 0.05);
    }
    return 2;
  }
  sonderBein(b, z) {
    const p = this.p,
      H = this.H; // Vorderbeine beim Aufrichten, Scharren mit dem Vorderfuß, Kratzen mit dem Hinterfuß
    if (!b.hinten && p.auf > 0.01) {
      const h = this.k[b.c[0]].mp;
      a2.set(h.x + b.s * H * 0.03, h.y - H * 0.62, h.z + H * (0.3 + 0.06 * Math.sin(this.zeit * 2 + b.s)));
      z.lerp(a2, weich(0, 0.7, p.auf));
    }
    if (p.scharr && !b.hinten && b.s > 0) {
      const q = (p.scharrT * 1.1) % 1;
      z.z += H * p.scharr * (q < 0.35 ? mix(-0.16, 0.22, q / 0.35) : mix(0.22, -0.16, (q - 0.35) / 0.65));
      z.y += H * 0.11 * p.scharr * (q < 0.35 ? Math.sin((q / 0.35) * PI) : 0);
    }
    if (p.kratz && b.hinten && b.s === Math.sign(p.kratz)) {
      const e = Math.abs(p.kratz),
        h = this.k[b.c[0]].mp;
      a2.set(
        h.x + b.s * H * 0.1,
        h.y - H * 0.34 + Math.sin(p.kratzT * 26) * H * 0.04,
        h.z + H * (0.5 + 0.05 * Math.sin(p.kratzT * 26 + 1))
      );
      z.lerp(a2, weich(0, 0.8, e));
    }
  }
  // Knochen auf eine feste Drehung im Modellraum stellen
  dreheAuf(ix, q, w) {
    const j = this.k[ix];
    q1.copy(this.k[j.p].mq).invert().multiply(q);
    w < 0.99 ? j.lq.slerp(q1, w) : j.lq.copy(q1);
    this.fk(ix);
  }
  seg(ix, von, zu, w) {
    const j = this.k[ix],
      p = this.k[j.p].mq;
    a2.copy(zu).normalize().applyQuaternion(q2.copy(p).invert());
    q1.setFromUnitVectors(von, a2);
    w < 0.99 ? j.lq.slerp(q1, w) : j.lq.copy(q1);
    this.fk(ix);
  }
  greife(w) {
    // Hals + etwas Brust biegen sich, bis das Maul am Futter ist (CCD mit Grenzen)
    const k = this.k,
      rs = this.art.id === 'mammut',
      tip = rs ? this.i['t' + (this.ruessel.length - 1) + '_t'] : this.kopfTip;
    if (tip === undefined) return;
    const ziel = this.zuModell(this.reichZiel, a3);
    a6.copy(k[tip].mp).lerp(ziel, weich(0, 1, w));
    const kette = rs ? [...this.ruessel].reverse() : [this.kopf, ...[...this.hals].reverse(), this.rumpf.at(-1)];
    const Z = (this._zg ||= new V3());
    Z.copy(a6);
    const lim = kette.map((_, i) => (i === 0 ? 0.55 : i === kette.length - 1 ? 0.16 : 0.75)),
      sum = kette.map(() => 0);
    if (!rs && this.fhs < 1) for (let i = 1; i < lim.length - 1; i++) lim[i] = Math.min(0.75, 0.75 * this.fhs * 1.35);
    // Lange Hälse senken sich zuerst von der Schulter aus, statt sich vom Kopf her einzurollen
    const lang = !rs && this.halsL > this.H * 1.1;
    if (lang) for (let i = 1; i < lim.length - 1; i++) lim[i] = Math.min(lim[i], 3 / this.hals.length);
    for (let r = 0; r < (lang ? 9 : 6); r++)
      for (let m = 0; m < kette.length; m++) {
        const i = lang && r < 5 ? kette.length - 1 - m : m,
          j = k[kette[i]];
        a1.copy(k[tip].mp).sub(j.mp).normalize();
        a2.copy(Z).sub(j.mp).normalize();
        let an = Math.acos(kl(a1.dot(a2), -1, 1));
        if (an < 0.004) continue;
        an = Math.min(an * (lang ? 0.35 : i ? 0.3 + 0.3 * Math.min(1, this.fhs) : 0.35), lim[i] - sum[i]);
        if (an <= 0) continue;
        sum[i] += an;
        a4.crossVectors(a1, a2);
        if (a4.lengthSq() < 1e-9) continue;
        a4.normalize();
        q1.setFromAxisAngle(a4, an);
        q2.multiplyQuaternions(q1, j.mq);
        j.lq.copy(q3.copy(k[j.p].mq).invert().multiply(q2));
        this.fk(kette[i]);
      }
  }

  // ---------- Mensch: aufrecht, Arme schwingen gegengleich, Speer rechts ----------
  mensch(dt, p, z, f, geht, rennt, g, eff) {
    const w = this.w,
      s = this.zeit,
      R = this.rumpf,
      d2 = g.duty * PI;
    this.wz.x += p.seit;
    this.wz.y += p.hoch - this.H * 0.02 * geht;
    this.wz.z += p.vor;
    const kampf = w.angst;
    this.dreh(0, p.nick * 0.6 + 0.03 * geht + 0.1 * rennt, p.gier * 1.6, p.roll);
    const st = p.stoss,
      wu = p.wurf;
    const aus = st ? weich(0, 0.4, st) * (1 - weich(0.4, 0.52, st)) : wu ? weich(0, 0.45, wu) * (1 - weich(0.45, 0.58, wu)) : 0,
      vor = st ? weich(0.4, 0.54, st) * (1 - weich(0.68, 1, st)) : wu ? weich(0.45, 0.6, wu) * (1 - weich(0.72, 1, wu)) : 0;
    for (let i = 1; i < R.length; i++)
      this.dreh(
        R[i],
        (p.nick * 0.3 + this.atem * 0.008 + vor * 0.14 - aus * 0.06) * this.fr,
        (-p.gier * 1.5 + (-aus * 0.3 + vor * 0.3) - kampf * 0.08) * this.fr,
        -p.roll * 0.5 * this.fr
      );
    this.halsHaltung(dt, p, z, geht, f, 0);
    this.clipA = 0;
    this.fk();
    this.beinIK(dt, g, eff, geht, 1);
    const sw = Math.cos(f - d2) * mix(0.42, 0.75, rennt) * geht,
      atm = this.atem * 0.02,
      ju = p.jubel || 0;
    // linker Arm (+X) schwingt mit dem rechten Bein
    const br = this.k[this.rumpf.at(-1)].mq;
    const zeig = (c, S, o, u) => {
      this.richte(c[0], a5.set(S * o[0], o[1], o[2]).applyQuaternion(br));
      this.richte(c[1], a5.set(S * u[0], u[1], u[2]).applyQuaternion(br));
      if (c[2]) this.richte(c[2], a5.set(S * u[0], u[1], u[2]).applyQuaternion(br));
    };
    const el = 0.25 + 0.9 * rennt,
      mi = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
    let Lo = [0.2, -1, sw * -1 + atm],
      Lu = [0.08, -1 + el * 0.5, sw * -1 + el],
      Ro = [0.22, -1, sw + atm + 0.05],
      Ru = [0.12, -0.75, sw * 0.6 + 0.75];
    Lo = mi(Lo, [0.35, -0.7, 0.55], kampf);
    Lu = mi(Lu, [-0.2, 0.15, 1], kampf);
    Ro = mi(Ro, [0.45, -0.75, -0.1], kampf);
    Ru = mi(Ru, [0.05, -0.05, 1], kampf);
    if (st) {
      Ro = mi(Ro, [0.45, -0.45, -0.85], aus);
      Ru = mi(Ru, [0.1, -0.05, 1], aus);
      Ro = mi(Ro, [0.1, -0.25, 1], vor);
      Ru = mi(Ru, [-0.05, -0.1, 1], vor);
    }
    if (wu) {
      Ro = mi(Ro, [0.6, 0.35, -0.75], aus);
      Ru = mi(Ru, [0.1, 0.9, 0.1], aus);
      Ro = mi(Ro, [0.15, 0.35, 1], vor);
      Ru = mi(Ru, [0, 0, 1], vor);
    }
    if (ju) {
      Lo = mi(Lo, [0.4, 1, 0.1], ju);
      Lu = mi(Lu, [0.1, 1, 0.15 + 0.2 * Math.sin(s * 9)], ju);
      Ro = mi(Ro, [0.4, 1, 0.1], ju);
      Ru = mi(Ru, [0.1, 1, 0.15], ju);
    }
    if (w.reich > 0.05) {
      Lo = mi(Lo, [0.1, -0.7, 0.7], w.reich);
      Lu = mi(Lu, [-0.1, -0.8, 0.6], w.reich);
    }
    zeig(this.arme[0], 1, Lo, Lu);
    zeig(this.arme[1], -1, Ro, Ru);
    this.muskeln();
    this.kieferHaltung(p);
  }

  // ---------- Luft ----------
  fluegelHaltung(dt, p, fl) {
    const s = this.zeit,
      w = this.w,
      F = this.fluegel;
    if (!F[0].length || this.clips.fliegen) {
      if (this.clips.fliegen && fl > 0.02)
        this.k[0].lq.premultiply(q1.setFromEuler(eu.set((-w.steig * 0.7 - w.flare * 0.8) * fl, 0, kl(-w.w * 0.7, -0.7, 0.7) * fl, 'YXZ')));
      return;
    }
    this.fp =
      (this.fp || 0) +
      dt *
        mix(0.75, 1.3, w.schlag) *
        (1 + 0.35 * w.flare) *
        TAU *
        kl(1.05 / Math.sqrt(this.art.laenge * 0.55), 0.42, this.typ === 'vogel' ? 5 : 3);
    const A = mix(0.1, 0.78, w.schlag) * fl * (1 - 0.25 * w.flare),
      f = this.fp,
      st = Math.cos(f); // Aufschlag angewinkelt, Abschlag gestreckt
    if (fl > 0.01) {
      this.k[0].lq.premultiply(q1.setFromEuler(eu.set((-w.steig * 0.8 - w.flare * 0.6) * fl, 0, kl(-w.w * 0.7, -0.7, 0.7) * fl, 'YXZ')));
      this.wz.y += -Math.sin(f - 0.4) * A * this.art.laenge * 0.03;
    }
    F.forEach((c, si) => {
      const S = si ? -1 : 1,
        n = c.length;
      for (let i = 0; i < n; i++) {
        const am = [0.42, 0.5, 0.28, 0.34, 0.25, 0.2][i] || 0.2,
          lag = i * 0.42,
          h = Math.sin(f - lag) * A * am + (i === 0 ? 0.1 : i > 2 ? 0.03 * (1 - w.schlag) : 0) * fl;
        const an = kl(st, 0, 1) * A * [0, 0.22, -0.4, 0.22, 0.1, 0][i];
        this.dreh(c[i], (-st * A * 0.12 - w.flare * 0.35 * fl) * (i === 0 ? 1 : 0), S * an * -1, S * h);
      }
    });
    if (this.typ === 'vogel' && fl < 0.98) {
      const g = 1 - fl;
      this.fk();
      F.forEach((c, si) => {
        const S = si ? -1 : 1,
          b = this.k[this.rumpf.at(-1)].mq;
        const z = [
          [S * 0.7, 0.1, -0.3],
          [S * 0.32, -0.42, -0.85],
          [S * 0.16, 0.12, 1],
          [S * 0.05, -0.3, -1],
          [0, -0.24, -1],
        ];
        for (let i = 0; i < Math.min(5, c.length); i++) this.richte(c[i], a5.set(...z[i]).applyQuaternion(b), g);
      });
    } else if (this.typ === 'flug' && fl < 0.98 && !this.hatStand) this.aufHaenden(1 - fl);
  }

  aufHaenden(g) {
    // Flugsaurier laufen am Boden auf allen vieren: Handwurzel stützt, Flugfinger klappt nach hinten oben
    this.fk();
    const eff = this.w.v,
      gg = this.gang(eff),
      st = gg.lam * gg.duty;
    this.fluegel.forEach((c, si) => {
      const S = si ? -1 : 1,
        k = this.k,
        r = i => k[c[i]].r,
        la = r(0).distanceTo(r(1)),
        lb = r(1).distanceTo(r(2)),
        lc = r(2).distanceTo(r(3)),
        sch = k[c[0]].mp,
        ph = (((this.phase + (si ? 0.5 : 0) + 0.25) % 1) + 1) % 1;
      let vz = 0,
        hb = 0;
      if (eff > 0.02) {
        if (ph < gg.duty) vz = st * (0.5 - ph / gg.duty);
        else {
          const q = (ph - gg.duty) / (1 - gg.duty);
          vz = st * (weich(0, 1, q) - 0.5);
          hb = Math.sin(q * PI) * this.H * 0.16;
        }
      }
      a1.set(sch.x + S * (la + lb) * 0.32, hb - this.wzBoden(), sch.z + this.H * 0.1 + kl(vz, -this.H * 0.45, this.H * 0.45));
      const kn = a3
          .set(S * 0.1, 1, -0.22)
          .normalize()
          .multiplyScalar(lc)
          .add(a1),
        d0 = a4.subVectors(kn, sch);
      let d = kl(d0.length(), Math.abs(la - lb) * 1.05 + 1e-4, (la + lb) * 0.995);
      d0.normalize();
      const pol = a5.set(S * 0.55, 0.15, -1);
      pol.addScaledVector(d0, -pol.dot(d0)).normalize();
      const ca = kl((la * la + d * d - lb * lb) / (2 * la * d), -1, 1),
        sa = Math.sqrt(1 - ca * ca),
        el = (this._el ||= new V3())
          .copy(sch)
          .addScaledVector(d0, ca * la)
          .addScaledVector(pol, sa * la),
        hd = (this._hd ||= new V3()).copy(sch).addScaledVector(d0, d),
        bo = (this._bo ||= new V3()).copy(a1);
      this.richte(c[0], (this._r ||= new V3()).subVectors(el, sch), g);
      this.richte(c[1], this._r.subVectors(hd, el), g);
      this.richte(c[2], this._r.subVectors(bo, hd), g);
      const F = [
        [S * 0.14, 1.1, -0.42],
        [S * 0.04, 0.9, -0.62],
        [S * -0.02, 0.6, -0.85],
      ];
      for (let i = 3; i < c.length; i++) this.richte(c[i], this._r.set(...F[Math.min(2, i - 3)]), g);
    });
  }
  wzBoden() {
    return 0;
  }

  // Lider, Augen, Zunge und weiche Körperstellen der Modelle, die dafür eigene Knochen haben
  feinheiten(dt, p) {
    const k = this.k,
      u = this.mimik?.u;
    if (u && this.augen[0] !== undefined) {
      const lid = u.uLid.value,
        bl = u.uBlick.value;
      // Die Augen sitzen seitlich: Lider und Blick drehen um die Achse quer zur Blickrichtung
      this.augen.forEach((ix, si) => {
        if (ix === undefined) return;
        const S = si ? -1 : 1,
          quer = a1.set(0.26, 0, -S * 0.966);
        k[ix].b.quaternion.setFromAxisAngle(quer, -bl.y * 1.2).multiply(q1.setFromAxisAngle(AY, bl.x * 1.1));
        const o = this.lider[si],
          un = this.lider[si + 2];
        if (o !== undefined) k[o].b.quaternion.setFromAxisAngle(quer, 1.2 * lid);
        if (un !== undefined) k[un].b.quaternion.setFromAxisAngle(quer, -0.7 * lid);
      });
    }
    const Z = this.zunge;
    if (Z.length) {
      const auf = this.w.maul,
        hechel = Math.sin(this.zeit * 6.5) * 0.06 * this.w.puste * auf;
      Z.forEach((ix, i) => {
        const x = i / Z.length;
        k[ix].b.quaternion.setFromEuler(
          eu.set(
            -auf * (0.16 - 0.3 * x) + hechel + Math.sin(this.zeit * 9 - i) * 0.05 * auf,
            Math.sin(this.zeit * 2.1 - i * 0.8) * 0.07 * auf,
            0,
            'YXZ'
          )
        );
      });
    }
    if (dt > 0)
      for (const J of this.weich) {
        const j = k[J.i],
          e = k[j.p],
          q = a1.copy(j.t).applyQuaternion(e.mq).add(e.mp),
          gr = this.H * 0.022;
        if (!J.da || this.erst) {
          J.q.copy(q);
          J.v.set(0, 0, 0);
          J.o.set(0, 0, 0);
          J.a.set(0, 0, 0);
          J.da = true;
          continue;
        }
        const v = a2.copy(q).sub(J.q).divideScalar(Math.max(dt, 0.004)),
          b = a3
            .copy(v)
            .sub(J.v)
            .divideScalar(Math.max(dt, 0.004))
            .clampLength(0, 25 * gr * 40);
        J.q.copy(q);
        J.v.copy(v);
        const w0 = 15 * Math.pow(this.takt, 0.6);
        J.a
          .addScaledVector(b, -0.45 * dt)
          .addScaledVector(J.o, -w0 * w0 * dt)
          .multiplyScalar(1 / (1 + 0.55 * w0 * dt));
        J.o.addScaledVector(J.a, dt).clampLength(0, gr);
        j.b.position.copy(a4.copy(J.o).applyQuaternion(q1.copy(e.mq).invert())).add(j.t);
      }
  }

  // ---------- Schlange: jeder Wirbel gleitet durch dieselbe Kurve wie der davor, die Welle steht am Boden still ----------
  schlange(dt, p, z) {
    const w = this.w,
      k = this.k,
      L = this.art.laenge,
      n = this.rumpf.length,
      s = this.zeit;
    const m = kl(w.v / this.art.lauf),
      geht = kl(w.v / Math.max(this.art.geh, 0.05));
    const zieh = weich(0, 0.35, p.schnapp || 0) * (1 - weich(0.35, 0.5, p.schnapp || 0)),
      stoss = weich(0.36, 0.5, p.schnapp || 0) * (1 - weich(0.62, 1, p.schnapp || 0));
    const A = (this.kurve = nah(this.kurve ?? 0.62, mix(0.62, 0.46, m), 0.8, dt)),
      wl = (TAU / (L * 0.44)) * 1,
      kos = 1 - (A * A) / 4;
    this.weg = (this.weg || 0) + (w.v * dt) / kos + Math.abs(w.w) * dt * L * 0.12;
    this.gierU = (this.gierU || 0) + (this.erst ? 0 : wickel(this.gier - this.gierAlt)); // ohne Sprung bei einer vollen Drehung
    // Verlauf der Blickrichtung merken, damit der Schwanz der Spur des Kopfes folgt
    const sp = (this.spur ||= []);
    if (this.erst) sp.length = 0;
    if (!sp.length || this.weg - sp[0][0] > L * 0.012) sp.unshift([this.weg, this.gierU]);
    if (sp.length > 60) sp.length = 60;
    const kurs = c => {
      if (c >= 0) return kl(((w.w || 0) * c) / Math.max(w.v, L * 0.06), -1.1, 1.1) * 0.8;
      const d = this.weg + c;
      let i = 0;
      while (i < sp.length - 1 && sp[i][0] > d) i++;
      const [d1, g1] = i ? sp[i - 1] : [this.weg, this.gierU],
        [d0, g0] = sp[i];
      return kl(mix(g0, g1, kl((d - d0) / Math.max(1e-6, d1 - d0))) - this.gierU, -1.6, 1.6);
    };
    const vorn = k[this.kopf].r.z;
    const richtung = c => {
      const u = c / vorn, // 0 Mitte, 1 Kopf
        ruhig = 1 - 0.75 * weich(0.55, 1, u);
      return (
        A * ruhig * Math.cos(wl * (c + this.weg)) +
        kurs(c) +
        Math.sin(s * 0.5 + c * wl * 0.7) * 0.05 * (1 - geht) +
        (zieh * 1.15 - stoss * 0.5) * Math.sin(kl((u - 0.35) / 0.65) * TAU) * (u > 0.35 ? 1 : 0) -
        (u > 0.35 ? stoss * A * ruhig * Math.cos(wl * (c + this.weg)) * weich(0.35, 0.6, u) : 0)
      );
    };
    this.wz.x += (A / wl) * Math.sin(wl * this.weg);
    this.wz.y += p.hoch * 0;
    this.wz.z += stoss * L * 0.04 - zieh * L * 0.05;
    let vor = 0;
    const gier = (ix, ziel) => {
      this.dreh(ix, 0, ziel - vor, 0);
      vor = ziel;
    };
    this.rumpf.forEach((ix, i) => gier(ix, richtung(k[ix].r.z - k[0].r.z)));
    // Vorderkörper hebt sich zum Umsehen, Drohen und vor dem Zustoßen
    w.reich = nah(w.reich, z.reich ? 1 : 0, 4, dt);
    if (z.reich) this.reichZiel.lerp(z.reich, this.erst || w.reich < 0.05 ? 1 : 1 - Math.exp(-9 * dt));
    const droh = Math.max(w.angst, zieh, p.maul > 0.3 ? 0.7 : 0);
    w.auf = nah(w.auf, (z.blick ? 0.45 : 0.16) + 0.55 * droh + 0.12 * (Math.sin(s * 0.37) > 0.4 ? 1 : 0), 2.2, dt);
    const hoch = w.auf * (1 - 0.7 * geht * (1 - droh)) * (1 - w.reich) * (1 - 0.75 * stoss) * (1 - w.lieg);
    let by = 0;
    if (z.blick && w.reich < 0.5) {
      this.zuModell(z.blick, a1);
      by = kl(Math.atan2(a1.x, a1.z), -1.2, 1.2);
    } else by = (Math.sin(s * 0.33) + Math.sin(s * 0.71 + 2)) * 0.22 * (1 - geht);
    w.by = nah(w.by, by, 2.2, dt);
    const H = this.hals,
      nh = H.length;
    H.forEach((ix, i) => {
      const u = (i + 1) / (nh + 1);
      const ziel = richtung(k[ix].r.z - k[0].r.z) + w.by * u * 0.8 + p.halsG * u;
      this.dreh(ix, hoch * (i < 2 ? -0.3 : i < 4 ? -0.08 : 0.16) + (p.halsN / nh) * 0.7, ziel - vor, 0);
      vor = ziel;
    });
    this.dreh(this.kopf, hoch * 0.24 + p.kopfN, w.by - vor + p.kopfG, p.kopfR);
    // Schwanz, gleiche Kurve nach hinten
    vor = richtung(0);
    this.schwanz.forEach((ix, i) => gier(ix, richtung(k[ix].r.z - k[0].r.z - 1e-4) + (p.sy * (i + 1)) / this.schwanz.length));
    this.fk();
    if (w.reich > 0.01) this.greife(w.reich);
    // Züngeln: schnell heraus, zittern, zurück
    this.zuengT = (this.zuengT ?? 1) + dt;
    if (this.zuengT > 2.6 + Math.sin(s) * 1.2) this.zuengT = 0;
    const zq = this.zuengT / 0.75,
      raus = zq < 1 ? weich(0, 0.2, zq) * (1 - weich(0.75, 1, zq)) : 0;
    if (this.zunge[0] !== undefined) {
      const j = k[this.zunge[0]];
      j.b.position.copy(j.t);
      j.b.position.z += raus * L * 0.017;
      this.zuengeln = raus;
    }
    this.kieferHaltung(p);
  }

  // ---------- Wasser ----------
  // Körperachse von der Nase bis zur Schwanzspitze: Jedes Glied kennt seine Lage (x = 0 Nase … 1 Schwanzspitze) und seinen Nachbarn zur Wurzel hin.
  baueAchse(kette) {
    const k = this.k,
      S = (this.sw = schwimmVon(this.art.id)),
      reihe = [this.kopf, ...[...this.hals].reverse(), ...[...this.rumpf].reverse(), ...this.schwanz],
      n = reihe.length,
      w = reihe.indexOf(this.rumpf[0]);
    const ende = this.i[`s${this.schwanz.length - 1}_t`];
    // Grenzen der Glieder: vor der Wurzel sitzt das Gelenk hinten am Glied, dahinter vorn
    const P = [k[this.kopfTip ?? this.kopf].r];
    for (let i = 0; i < w; i++) P.push(k[reihe[i]].r);
    for (let i = w + 1; i < n; i++) P.push(k[reihe[i]].r);
    P.push(
      ende !== undefined
        ? k[ende].r
        : a1
            .copy(k[reihe[n - 1]].r)
            .add(k[reihe[n - 1]].tip)
            .clone()
    );
    const X = new Float64Array(n + 1);
    for (let i = 1; i <= n; i++) X[i] = X[i - 1] + Math.max(1e-6, P[i].distanceTo(P[i - 1]));
    this.achsL = X[n];
    for (let i = 0; i <= n; i++) X[i] /= this.achsL;
    const m = new Float64Array(n);
    let sm = 0;
    for (let i = 0; i < n; i++) {
      const x = (X[i] + X[i + 1]) / 2;
      sm += m[i] = (X[i + 1] - X[i]) * (0.03 + Math.sin(PI * Math.pow(x, 0.75)) ** 2);
    }
    for (let i = 0; i < n; i++) m[i] /= sm;
    const feld = () => new Float64Array(n);
    this.ax = {
      n,
      w,
      reihe,
      X,
      m,
      mitte: (X[w] + X[w + 1]) / 2,
      aus: new Float64Array(n + 1), // Auslenkung an den Gliedgrenzen
      gier: feld(),
      nick: feld(),
      roll: feld(),
      q: reihe.map(() => new Q4()),
      // Kurve, Steigen und Schräglage beginnen vorn und laufen verzögert nach hinten
      bieg: feld(),
      steig: feld(),
      kipp: feld(),
      starr: this.art.rudert ? this.hals.length : 1e9, // Panzer: ab hier biegt sich bis zur Wurzel nichts
      f: { bieg: { x: 0, v: 0 }, steig: { x: 0, v: 0 }, kipp: { x: 0, v: 0 } },
    };
    this.schlag = { amp: 0.4, vor: 0.4, an: 1, bis: 0, flosse: 0, kieme: 0, schub: 0, v: 0, steh: 1 };
    // Rücken-, After- und Schwanzflossen geben dem Wasser nach. hoch/quer: wohin die Flosse zeigt, x: wo sie am Körper sitzt
    this.segel = [
      ['rfl', 1, 0, 0.22],
      ['rfh', 1, 0, 0.3],
      ['afl', -1, 0, 0.3],
      ['sflO', 1, 0, 0.25],
      ['sflU', -1, 0, 0.25],
      ['flkL', 0, 1, 0.42],
      ['flkR', 0, -1, 0.42],
    ].flatMap(([name, hoch, quer, weichheit]) => {
      const c = kette(name);
      if (!c.length) return [];
      const z = k[c[0]].r.z;
      let i = 0;
      while (i < n && P[i + 1].z > z) i++;
      return [{ c, hoch, quer, weichheit, x: Math.min(1, X[Math.min(i, n)]) }];
    });
    // Wie weit hängen die Flossen in Ruhe herab? Mehr als 20 Grad werden beim Schwimmen ausgeglichen
    this.haengt = [this.fv[0], this.fh[0]].map(c => {
      if (c.length < 2) return 0;
      const o = k[c[0]].r,
        t = k[c.at(-1)].r;
      return kl(Math.atan2(o.y - t.y, Math.abs(t.x - o.x)) - 0.35, 0, 0.5);
    });
    this.lappenK = [kette('lapL'), kette('lapR')];
  }
  // Ausschlag der Körperwelle an der Stelle x (0 Nase … 1 Schwanzspitze)
  hub(x) {
    const W = this.sw.welle,
      klein = W[1],
      wo = W[2];
    if (x < wo) {
      const u = 1 - x / wo;
      return klein + (W[0] - klein) * u * u;
    }
    return klein + (W[3] - klein) * Math.pow((x - wo) / (1 - wo), W[4]);
  }
  // Takt der Schläge: schneller und kräftiger beim Beschleunigen, im Wechsel mit Gleiten, im Stand nur sanftes Schweben
  schwimmBasis(dt, p, hz) {
    const w = this.w,
      s = this.schlag,
      S = this.sw,
      L = this.art.laenge,
      m = kl(w.v / this.art.lauf);
    if (this.erst) s.v = w.v;
    const zug = dt > 0 ? kl(((w.v - s.v) / dt / this.art.lauf) * 1.4) : 0;
    s.v = w.v;
    s.schub = nah(s.schub, zug, zug > s.schub ? 5 : 1.2, dt);
    s.steh = 1 - weich(0.015, 0.12, m);
    const ruhig = kl(2.6 / Math.sqrt(L), 0.7, 3); // große Tiere gleiten länger
    if (S.gleit) {
      const muss = m > 0.5 || s.schub > 0.25 || w.angst > 0.3 || Math.abs(w.steig) > 0.3 || s.steh > 0.5;
      if (muss) {
        s.an = 1;
        s.bis = this.zeit + 1.5 / ruhig;
      } else if (this.zeit > s.bis) {
        s.an = 1 - s.an;
        const laune = 1 + 0.35 * Math.sin(this.zeit * 1.7);
        s.bis = this.zeit + (s.an ? (S.gleit * laune) / (hz * mix(0.55, 2.6, m)) : (3.4 * laune) / ruhig);
      }
    }
    const ziel = s.steh > 0.5 ? 0.22 : s.an ? mix(0.62, 1, weich(0.1, 0.75, m)) + 0.28 * s.schub : 0.07;
    const r = (ziel > s.amp ? 3 : 1.9) * ruhig; // zwei Stufen, damit Schläge weich ein- und ausklingen
    s.vor = this.erst ? ziel : nah(s.vor, ziel, r, dt);
    s.amp = this.erst ? ziel : nah(s.amp, s.vor, r, dt);
    const schritt = dt * TAU * hz * mix(0.55, 2.6, m) * (1 + 0.3 * s.schub) * (S.gleit ? mix(0.45, 1, kl(s.amp / 0.5)) : 1);
    this.sp = (this.sp || 0) + schritt;
    s.flosse += schritt * 0.5 + dt * 0.9 * s.steh; // eigener Takt der paarigen Flossen
    this.kraft = s.amp;
    this.wz.y += p.hoch + Math.sin(this.zeit * 0.75 * Math.sqrt(ruhig)) * L * mix(0.004, 0.011, s.steh);
    this.wz.z += p.vor;
    return this.sp;
  }
  // Feder für den vordersten Wert: schwingt leicht über und kommt zur Ruhe. Kleine feste Teilschritte, damit jede Bildrate gleich aussieht
  feder(f, ziel, w0, dt) {
    if (this.erst) {
      f.x = ziel;
      f.v = 0;
      return;
    }
    const n = Math.max(1, Math.ceil(dt * 120)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      f.v += ((ziel - f.x) * w0 * w0 - 1.3 * w0 * f.v) * h;
      f.x += f.v * h;
    }
  }
  // Setzt alle Wirbel: Welle + Kurve + Steigen. Aus der gewünschten Auslenkung folgt je Glied die Richtung, die Gelenke bekommen nur die Differenz zum Nachbarn.
  schwimmHaltung(dt, p, f, kopfN = 0) {
    const w = this.w,
      A = this.ax,
      S = this.sw,
      s = this.schlag,
      { n, X, aus, gier, nick, roll, bieg, steig, kipp, q } = A,
      auf = !!S.auf,
      K = this.kraft,
      kw = TAU / S.lam,
      T = kl(0.3 * Math.sqrt(this.art.laenge), 0.12, 1.1), // so lange braucht eine Kurve vom Kopf bis zum Schwanz
      w0 = 2.4 / Math.sqrt(T),
      F = A.f;
    // Kurvenbahn: Drehung auf einer Körperlänge, begrenzt durch die Beweglichkeit
    const bogen = (w.w * this.art.laenge) / (Math.abs(w.v) + 0.6 * this.art.geh);
    this.feder(F.bieg, S.bieg * Math.tanh((bogen * 0.8) / S.bieg), w0, dt);
    this.feder(F.steig, -w.steig * 0.8, w0 * 1.3, dt);
    this.feder(F.kipp, kl(-w.w * S.roll, -0.55, 0.55), w0, dt);
    for (let i = 0; i < n; i++) {
      const r = 1 / (T * Math.max(1e-4, X[i + 1] - X[i]));
      bieg[i] = this.erst ? F.bieg.x : nah(bieg[i], i ? bieg[i - 1] : F.bieg.x, r, dt);
      steig[i] = this.erst ? F.steig.x : nah(steig[i], i ? steig[i - 1] : F.steig.x, r * 1.4, dt);
      kipp[i] = this.erst ? F.kipp.x : nah(kipp[i], i ? kipp[i - 1] : F.kipp.x, r * 1.4, dt);
    }
    for (let i = 0; i <= n; i++) aus[i] = this.hub(X[i]) * K * Math.sin(f - kw * X[i]);
    // Der Schwerpunkt pendelt nicht: gemeinsame Verschiebung aller Glieder herausrechnen
    let mit = 0;
    for (let i = 0; i < n; i++) mit += (A.m[i] * (aus[i] + aus[i + 1])) / 2;
    const schau = S.blick || 0;
    for (let i = 0; i < n; i++) {
      const panzer = i > A.starr && i <= A.w,
        o = panzer ? A.w : i,
        x = panzer ? A.mitte : (X[i] + X[i + 1]) / 2,
        bezug = A.starr > n || panzer ? A.mitte : i > A.w ? X[A.w + 1] : X[A.starr + 1],
        t = Math.asin(kl((aus[i] - aus[i + 1]) / (X[i + 1] - X[i]), -0.95, 0.95)),
        vorn = schau * (1 - weich(0, 0.42, x));
      gier[i] = (auf ? 0 : t) + (bezug - x) * bieg[i] + w.by * vorn + p.sy * 0.4 * weich(A.mitte, 1, x);
      nick[i] = (auf ? -t : 0) + steig[o] + w.bx * vorn * 0.7;
      roll[i] = kipp[o];
    }
    if (kopfN) this.nicke(f, kopfN);
    for (let i = 0; i < n; i++) q[i].setFromEuler(eu.set(nick[i], gier[i], roll[i], 'YXZ'));
    for (let i = 0; i < n; i++) {
      if (i === A.w) continue;
      this.k[A.reihe[i]].lq.copy(q1.copy(q[i < A.w ? i + 1 : i - 1]).invert()).multiply(q[i]);
    }
    this.k[A.reihe[A.w]].lq.setFromEuler(eu.set(p.nick, p.gier, p.roll, 'YXZ')).multiply(q[A.w]);
    const h = ((aus[A.w] + aus[A.w + 1]) / 2 - mit) * this.achsL;
    if (auf) this.wz.y += h;
    else this.wz.x += h;
    // Weiche Flossen biegen sich gegen die Bewegung des Körpers, die Spitze zuletzt
    for (const G of this.segel) {
      const ph = f - kw * G.x,
        st = this.hub(G.x) / this.hub(1),
        nG = G.c.length,
        kurve = (F.kipp.v * 0.25 + w.w * 0.12 * this.schlag.steh) * (G.hoch ? 1 : 0);
      for (let i = 0; i < nG; i++) {
        const b =
          ((mix(0.35, 1, st) * Math.cos(ph - 0.45 * (i + 1)) * Math.min(1.1, K) + Math.sin(this.zeit * 1.3 - i * 0.7 + G.x * 9) * 0.12) *
            G.weichheit *
            2 *
            (i + 1)) /
            (nG * (nG + 1)) +
          kurve / nG;
        if (G.hoch) this.dreh(G.c[i], 0, b * 0.5, b * G.hoch);
        else this.dreh(G.c[i], -b * 0.8, 0, -b * G.quer * 0.7);
      }
    }
    s.kieme += dt * TAU * mix(0.35, 1.1, w.puste) * kl(1.2 / Math.sqrt(this.art.laenge), 0.5, 1.4);
    if (S.kieme) p.maul = Math.max(p.maul, S.kieme * (1 + Math.sin(s.kieme)));
  }
  // Der Rumpf nickt im Takt der Flossen, der Hals gleicht aus, damit der Kopf ruhig bleibt, und schwingt weich nach
  nicke(f, a) {
    const A = this.ax,
      hals = this.hals.length;
    for (let i = 0; i < A.n; i++) {
      const x = i > A.starr && i <= A.w ? A.mitte : (A.X[i] + A.X[i + 1]) / 2,
        d = A.mitte - x; // > 0 vor der Mitte
      const vorn = i <= hals ? weich(0, 1, (hals + 1 - i) / (hals + 1)) : 0;
      A.nick[i] += a * mix(1, -0.55, vorn) * Math.sin(f - Math.abs(d) * 1.9 - (d < 0 ? 0.5 : 0));
    }
  }
  fisch(dt, p) {
    const w = this.w,
      L = this.art.laenge,
      f = this.schwimmBasis(dt, p, kl(this.sw.hz / Math.sqrt(L), 0.24, 2.2)),
      s = this.schlag,
      q = this.art.quaste,
      an = (this.vb.anlegen || 0) * weich(0.1, 0.5, kl(w.v / this.art.lauf)); // Beinchen legen sich beim Schwimmen an
    this.schwimmHaltung(dt, p, f);
    // Paarige Flossen steuern: im Stand rudern sie sacht, in Fahrt tragen sie, in Kurve und Steigflug stellen sie sich an
    const g = s.flosse,
      stark = mix(1, 1.35, s.steh),
      heb = kl(-w.steig - this.ax.steig[0], -0.5, 0.5) * 0.4;
    for (let h = 0; h < 2; h++)
      for (let si = 0; si < 2; si++) {
        const c = (h ? this.fh : this.fv)[si],
          S = si ? -1 : 1,
          n = c.length,
          je = 2 / Math.max(n, 1),
          ph = g + (q ? (S * (h ? -1 : 1) * PI) / 2 : h ? 1.1 : 0.2);
        for (let i = 0; i < n; i++) {
          const y = ph - i * 0.62 * je,
            fern = (i + 1) / n;
          this.dreh(
            c[i],
            (Math.sin(y + 0.9) * 0.13 * stark + heb) * je * (i ? 0.7 : 1),
            i ? S * Math.sin(y - 0.4) * 0.05 * je : S * an * (h ? 0.6 : 1),
            (S * Math.sin(y) * (q ? 0.34 : h ? 0.12 : 0.13) * stark * mix(0.75, 1.2, fern) -
              w.w * (h ? 0.05 : 0.12) -
              this.ax.f.kipp.v * 0.1) *
              je
          );
        }
      }
    this.fk();
  }
  flosse(paar, fn) {
    paar.forEach((c, si) => c.forEach((ix, i) => this.dreh(ix, ...fn(si ? -1 : 1, i))));
  }
  wal(dt, p) {
    const w = this.w,
      f = this.schwimmBasis(dt, p, kl(this.sw.hz / Math.sqrt(this.art.laenge), 0.18, 0.8));
    this.schwimmHaltung(dt, p, f);
    // Brustflossen steuern und tragen, sie federn dem Auf und Ab des Körpers nach
    const heb = kl(-w.steig - this.ax.steig[0], -0.5, 0.5) * 0.5,
      ruhe = this.schlag.steh;
    for (let si = 0; si < 2; si++) {
      const c = this.fv[si],
        S = si ? -1 : 1,
        n = c.length;
      for (let i = 0; i < n; i++) {
        const y = f - 1.2 - i * 0.4,
          l = this.zeit * 1.1 - i * 0.5 + si * 0.6;
        this.dreh(
          c[i],
          (Math.sin(l) * 0.1 * mix(0.6, 1.3, ruhe) + heb) / n,
          i ? 0 : -S * 0.12 * this.kraft,
          (S * (Math.sin(y) * 0.22 * this.kraft + Math.sin(l + 0.8) * 0.16 * mix(0.5, 1.4, ruhe)) * mix(0.7, 1.4, i / n) - w.w * 0.18) / n
        );
      }
    }
    this.fk();
  }
  paddel(dt, p) {
    // vier Flossen "fliegen" wie bei Meeresschildkröten, hinten versetzt
    const w = this.w,
      L = this.art.laenge,
      f = this.schwimmBasis(dt, p, kl(this.sw.hz / Math.sqrt(L), 0.25, 0.7)),
      K = this.kraft,
      ruhe = this.schlag.steh,
      rudert = this.art.rudert;
    // Beim Abschlag hebt sich der Rumpf, beim Aufholen sinkt er
    this.wz.y -= (Math.sin(f) + 0.6 * Math.sin(f - 1.9)) * (rudert ? 0.006 : 0.009) * L * K;
    this.schwimmHaltung(dt, p, f, (rudert ? 0.025 : 0.05) * K);
    const heb = kl(-w.steig - this.ax.steig[0], -0.5, 0.5) * 0.5;
    for (let h = 0; h < 2; h++)
      for (let si = 0; si < 2; si++) {
        const c = (h ? this.fh : this.fv)[si],
          S = si ? -1 : 1,
          n = c.length;
        for (let i = 0; i < n; i++) {
          const ix = c[i],
            l = this.zeit * 1.1 - i * 0.5 + si * 0.7 + h * 1.6; // kleine Korrekturen beim Schweben
          if (rudert) {
            // Sumpfschildkröten rudern über Kreuz: linkes Vorderbein mit rechtem Hinterbein, kräftig nach hinten, angewinkelt nach vorn
            const g = f * 1.6 + (h ? PI : 0) + (S > 0 ? 0 : PI) - i * 0.35,
              zug = Math.sin(g + 0.35 * Math.sin(g)),
              c0 = Math.cos(g),
              hol = 0.5 * (c0 + Math.sqrt(c0 * c0 + 0.06)); // weich statt mit Knick
            this.dreh(
              ix,
              (i ? 0.05 : 0.35) * hol * K + Math.sin(l) * 0.05,
              S * (i === 0 ? (h ? 0.45 : 0.55) * zug : i === 1 ? -0.42 * hol : 0.26 * zug) * K - (i ? 0 : w.w * 0.12),
              S * ((i === 0 ? 0.12 * hol : 0.04 * zug) * K + Math.sin(l + 1) * 0.05 * ruhe)
            );
          } else {
            const g = f - (h ? 1.9 : 0) - i * 0.5,
              teil = i === 0 ? 0.36 : i === 1 ? 0.2 : i === 2 ? 0.16 : 0.13,
              trag = i < 2 ? this.haengt[h] * mix(0.55, 1, kl(K)) * 0.5 : 0, // hängende Flossen werden zum Schlagen angehoben
              dreh = i ? 0.09 : 0.32;
            this.dreh(
              ix,
              Math.cos(g) * dreh * K + (heb + Math.sin(l) * 0.05 * (0.4 + ruhe)) / n,
              i ? 0 : S * -0.14 * Math.sin(g) * K,
              S * (trag + Math.sin(g) * teil * (h ? 0.85 : 1) * K + (Math.sin(l + 0.8) * 0.16 * (0.3 + ruhe)) / n) - (w.w * 0.2) / n
            );
          }
        }
      }
    this.fk();
  }
  ammonit(dt, p) {
    // Rückstoß: gefüllter Trichter presst Wasser aus, Gehäuse voran
    const w = this.w,
      m = kl(w.v / this.art.lauf);
    this.sp = (this.sp || 0) + dt * mix(0.45, 1.5, m);
    const u = this.sp % 1,
      st = weich(0, 0.14, u) * Math.exp(-Math.max(0, u - 0.14) * 4.5) * (1 - weich(0.9, 1, u));
    this.puls = st;
    // Das Gehäuse pendelt unter seinem Auftrieb weich nach
    const F = (this.pendel ||= { nick: { x: 0, v: 0 }, roll: { x: 0, v: 0 }, auf: { x: 0.5, v: 0 } });
    this.feder(F.nick, -st * 0.2 + w.steig * 0.3, 5, dt);
    this.feder(F.roll, kl(w.w * 0.3, -0.35, 0.35), 3.5, dt);
    this.feder(F.auf, 1 - st * 1.15 - 0.35 * m, 7, dt);
    this.wz.y += Math.sin(this.zeit * 1.1) * this.art.laenge * 0.03 + p.hoch;
    this.dreh(0, F.nick.x + Math.sin(this.zeit * 0.8) * 0.05 + p.nick, p.gier, F.roll.x + p.roll + Math.sin(this.zeit * 0.6) * 0.03);
    // Jeder Fangarm fächert nach außen, schlängelt im eigenen Takt und wird beim Rückstoß gestreckt zusammengezogen
    const mitte = this.k[this.kopf].r,
      wach = 1 - 0.65 * st;
    for (let a = 0; a < this.fangarme.length; a++) {
      const c = this.fangarme[a],
        n = c.length,
        r = this.k[c[0]].r,
        x = r.x / (0.08 * this.art.laenge),
        y = (r.y - mitte.y) / (0.08 * this.art.laenge),
        eigen = a * 2.4;
      for (let i = 0; i < n; i++) {
        const fern = mix(0.6, 1.3, i / n),
          ph = this.zeit * 1.7 - i * 0.75 + eigen,
          auf = (F.auf.x * 0.3 - 0.1) * (i < 2 ? 1 : 0.35);
        this.dreh(
          c[i],
          ((-y * auf + Math.sin(ph) * 0.3 * wach * fern + F.nick.v * -0.12 * fern - w.reich * 0.12 * (i > 1 ? 1 : -1)) * 3) / (n + 1) / 2,
          ((x * auf + Math.sin(ph * 0.83 + 1.3) * 0.3 * wach * fern - F.roll.v * 0.12 * fern - w.w * 0.18) * 3) / (n + 1) / 2,
          0
        );
      }
    }
    this.fk();
  }
  assel(dt, p) {
    const w = this.w,
      m = kl(w.v / this.art.geh);
    this.sp = (this.sp || 0) + dt * mix(0.4, 13, m);
    const f = this.sp;
    this.wz.y += Math.abs(Math.sin(f)) * this.art.laenge * 0.006 * m + p.hoch;
    this.dreh(0, p.nick, Math.sin(f * 0.5) * 0.03 * m + p.gier, p.roll + Math.sin(f) * 0.012 * m);
    this.schwanz.forEach((r, i) =>
      this.dreh(
        r,
        (Math.sin(this.zeit * 1.3 - i * this.fs * 0.6) * 0.05 + w.duck * 0.5) * this.fs,
        Math.sin(f * 0.5 - i * this.fs * 0.5) * 0.04 * m * this.fs,
        0
      )
    );
    this.rumpf.slice(1).forEach(r => this.dreh(r, w.duck * 0.35 * this.fr, 0, 0));
    this.dreh(this.kopf, w.duck * 0.3 + Math.sin(this.zeit * 2) * 0.03, w.w * 0.15, 0);
    this.flosse(this.fv, (S, i) => [Math.sin(f + (S * PI) / 2 - i * 0.4) * 0.12 * m, S * Math.cos(f + (S * PI) / 2) * 0.14 * m, 0]);
    this.flosse(this.fh, (S, i) => [Math.sin(f + 1.6 + (S * PI) / 2) * 0.12 * m, S * Math.cos(f + 1.6 + (S * PI) / 2) * 0.14 * m, 0]);
    this.fk();
  }
  lappen(dt, p) {
    // Eine Welle läuft durch die Reihe der Lappen nach vorn, der Körper wogt leise mit
    const w = this.w,
      f = this.schwimmBasis(dt, p, this.sw.hz),
      K = this.kraft;
    this.wz.y += Math.sin(f * 0.5) * this.art.laenge * 0.012;
    this.schwimmHaltung(dt, p, f);
    const ft = this.ft;
    for (let i = 0; i < this.ruessel.length; i++)
      this.dreh(
        this.ruessel[i],
        (Math.sin(this.zeit * 1.6 - i * ft * 0.7) * 0.13 + w.reich * 0.22 - this.ax.f.steig.v * 0.06) * ft,
        (Math.sin(this.zeit * 1.2 - i * ft * 0.6) * 0.16 + this.ax.f.bieg.x * 0.12 - this.ax.f.bieg.v * 0.05) * ft,
        0
      );
    for (let si = 0; si < 2; si++) {
      const c = this.lappenK[si],
        S = si ? -1 : 1,
        n = c.length;
      for (let i = 0; i < n; i++) {
        const g = f + (i / n) * TAU * 1.15 + (si ? 0.25 : 0),
          a = 0.2 + 0.32 * K;
        this.dreh(c[i], Math.cos(g) * 0.22 * a, S * Math.cos(g) * 0.16 * a, S * (Math.sin(g) * a - 0.05) - w.w * 0.03);
      }
    }
    this.fk();
  }
  kopfUndMaul(dt, p, z) {
    const w = this.w;
    w.reich = nah(w.reich, z.reich ? 1 : 0, 4, dt);
    if (z.reich) this.reichZiel.copy(z.reich);
    let by = 0,
      bx = 0;
    if (z.blick || z.reich) {
      this.zuModell(z.reich || z.blick, a1).sub(this.k[this.kopf].mp);
      by = kl(Math.atan2(a1.x, a1.z), -0.8, 0.8);
      bx = kl(-Math.atan2(a1.y, Math.hypot(a1.x, a1.z)), -0.5, 0.5);
      if (Math.abs(Math.atan2(a1.x, a1.z)) > 2) by = bx = 0;
    }
    w.by = nah(w.by, by, 3, dt);
    w.bx = nah(w.bx, bx, 3, dt);
    // In die Kurve biegt sich der ganze Körper (schwimmHaltung), der Hals schaut nur; kurze Hälse knicken nicht ab, da hilft der Rumpf mit
    const n = this.hals.length,
      st = this.typ === 'fisch' || this.typ === 'wal' ? 0.35 : 0.9,
      hv = n < 3 ? 0.35 : 1,
      ruhe = n < 3 ? 0.4 : 1;
    this.hals.forEach((h, i) =>
      this.dreh(
        h,
        (w.bx * 0.7 * hv + p.halsN * mix(hv, 1, 0.5)) / n + Math.sin(this.zeit * 0.9 - i * this.fhs * 0.6) * 0.03 * ruhe * this.fhs,
        (w.by * 0.8 * hv + p.halsG) / n + Math.sin(this.zeit * 0.7 - i * this.fhs * 0.5) * 0.045 * ruhe * this.fhs,
        0
      )
    );
    if (this.typ !== 'ammonit')
      this.dreh(this.kopf, w.bx * 0.3 * st + p.kopfN + (n ? 0 : p.halsN * 0.4), w.by * 0.3 * st + p.kopfG, p.kopfR);
    this.fk();
    if (w.reich > 0.01 && n > 2) this.greife(w.reich);
    this.kieferHaltung(p);
  }
}
