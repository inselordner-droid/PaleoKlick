// Bewegungsmodell: Alle Tiere haben dasselbe Skelettschema (Ruhedrehung = Identität, +Z vorn, +Y oben, +X links, Meter).
// Gangarten entstehen aus Beinlänge und Tempo (Froude-Zahl nach Alexander), Füße bleiben beim Auftreten am Boden stehen.
import * as THREE from 'three';
const { Vector3: V3, Quaternion: Q4, Euler } = THREE;
const PI = Math.PI, TAU = PI * 2, G = 9.81, RAD = PI / 180;
export const kl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const weich = (a, b, x) => { const t = kl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const nah = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
const AX = new V3(1, 0, 0), AY = new V3(0, 1, 0), AZ = new V3(0, 0, 1);
const a1 = new V3(), a2 = new V3(), a3 = new V3(), a4 = new V3(), a5 = new V3(), a6 = new V3(), q1 = new Q4(), q2 = new Q4(), q3 = new Q4(), eu = new Euler();
const huelle = (t, an, ab) => weich(0, an, t) * (1 - weich(ab, 1, t));

export class Bewegung {
  constructor(wurzel, clips, art) {
    this.art = art; this.typ = art.art; const T = this.typ;
    this.k = []; this.i = {};
    const start = wurzel.getObjectByName('b0');
    const lauf = (b, p) => { const n = b.name; const j = { b, p, n, t: b.position.clone(), r: new V3(), lq: new Q4(), mq: new Q4(), mp: new V3(), kinder: [] };
      if (p >= 0) j.r.copy(this.k[p].r).add(j.t); else j.r.copy(j.t);
      const ix = this.k.length; this.k.push(j); this.i[n] = ix; if (p >= 0) this.k[p].kinder.push(ix); for (const c of b.children) if (c.name && (c.isBone || c.isObject3D) && !c.isMesh) lauf(c, ix); };
    lauf(start, -1);
    const kette = (pre) => { const r = []; for (let n = 0; this.i[pre + n] !== undefined; n++) r.push(this.i[pre + n]); return r; };
    this.rumpf = kette('b'); this.hals = kette('h'); this.schwanz = kette('s'); this.ruessel = kette('t');
    this.kopf = this.i.kopf; this.kiefer = this.i.kiefer; this.kopfTip = this.i.kopf_t;
    this.fluegel = [kette('flugL'), kette('flugR')]; this.arme = [kette('armL'), kette('armR')];
    this.fv = [kette('fvL'), kette('fvR')]; this.fh = [kette('fhL'), kette('fhR')];
    // Verfeinerte Ketten: alt = Zahl der ursprünglichen Wirbel, daraus Anteil (f) und Phasenlage je Knochen
    const alt = start.userData.alt || {}, an = (l, c) => l.length ? (alt[c] || l.length) / l.length : 1; this.fr = an(this.rumpf, 'b'); this.fhs = an(this.hals, 'h'); this.fs = an(this.schwanz, 's'); this.ft = an(this.ruessel, 't');
    this.zehen = { H: [this.i.zehHL, this.i.zehHR], V: [this.i.zehVL, this.i.zehVR] }; this.muskel = { H: [this.i.musHL, this.i.musHR], V: [this.i.musVL, this.i.musVR] }; this.atemK = this.i.atem;
    this.k.forEach(j => j.tip = j.kinder.length ? this.k[j.kinder[0]].t.clone() : new V3(0, 0, .1));
    this.beine = []; this.hatStand = (clips || []).some(c => c.name === 'ruhe');
    for (const [pre, h] of [['hinten', 1], ['vorn', 0]]) { const L = kette(pre + 'L'), R = kette(pre + 'R'); if (L.length === 4) this.baueBeine(L, R, h); }
    this.becken = this.k[0].r.clone();
    const hb = this.beine[0]; this.H = hb ? hb.H : art.laenge * .15;
    this.vierbein = this.beine.length === 4;
    const box = this.k.reduce((m, j) => { m.min.min(j.r); m.max.max(j.r); return m; }, new THREE.Box3(new V3(9, 9, 9).multiplyScalar(99), new V3(-9, -9, -9).multiplyScalar(99)));
    this.L = Math.max(box.max.z - box.min.z, .001);
    this.koerperL = Math.abs(this.k[this.rumpf.at(-1)].r.z - this.becken.z) || this.L * .3;
    this.halsL = 0; { let v = null; for (const x of [...this.hals, this.kopf, this.kopfTip]) { const r = this.k[x].r; if (v) this.halsL += r.distanceTo(v); v = r; } }
    this.clips = {}; for (const c of clips || []) { const m = {}; for (const tr of c.tracks) { const [n, art2] = tr.name.split('.'); const ix = this.i[n]; if (ix === undefined) continue; if (art2 === 'quaternion') (m.q ||= []).push([ix, tr.times, tr.values]); else if (art2 === 'position') m.p = [tr.times, tr.values]; } m.d = c.duration; this.clips[c.name] = m; }
    this.phase = Math.random(); this.zeit = Math.random() * 100; this.w = { v: 0, w: 0, maul: 0, reich: 0, bx: 0, by: 0, luft: 0, senk: 0, roll: 0, flug: 0, steig: 0, geduckt: 0, wach: 0, flare: 0, acc: 0, puste: 0, lieg: 0, auf: 0 };
    this.reichZiel = new V3(); this.schwanzLag = this.schwanz.map(() => 0); this.schwanzV = this.schwanz.map(() => 0); this.vAlt = 0; this.gierAlt = 0; this.aktion = null; this.schritte = []; this.clipJetzt = null; this.clipW = 0; this.drop = 0;
    this.pos = new V3(); this.gier = 0; this.maulPos = new V3(); this.kopfPos = new V3(); this.erst = true;
    this.schwer = kl(Math.log10(Math.max(art.masse, 1)) / 4.5); // 0 = federleicht, 1 = Riese
    this.takt = 1 / Math.sqrt(Math.max(this.H, .04)) ; // Eigenfrequenz
  }
  baueBeine(L, R, hinten) {
    const k = this.k, r = i => k[i].r, tip = i => k[k[i].kinder[0]].r;
    const paar = [L, R].map((c, s) => { const si = s ? -1 : 1; const m = v => v.clone().multiply(a1.set(si, 1, 1)).clone();
      return { huefte: m(r(c[0])), knie: m(r(c[1])), kn: m(r(c[2])), fuss: m(r(c[3])), spitze: m(tip(c[3])) }; });
    const mt = (o) => paar[0][o].clone().add(paar[1][o]).multiplyScalar(.5);
    const boden = Math.min(paar[0].fuss.y, paar[1].fuss.y), hz = mt('huefte').z;
    const fz = (paar[0].fuss.z + paar[1].fuss.z) / 2 - hz, fx = (Math.abs(paar[0].fuss.x) + Math.abs(paar[1].fuss.x)) / 2;
    [L, R].forEach((c, s) => { const si = s ? -1 : 1, o = paar[s], ref = paar[0]; const l1 = o.huefte.distanceTo(o.knie), l2 = o.knie.distanceTo(o.kn), lm = o.kn.distanceTo(o.fuss);
      const sp = a => new V3(a.x * si, a.y, a.z);
      const refM = sp(ref.kn.clone().sub(ref.fuss)).normalize(), refT = sp(ref.spitze.clone().sub(ref.fuss)); refT.y = Math.min(0, refT.y); refT.normalize();
      const pol = sp(ref.knie).sub(sp(ref.huefte).lerp(sp(ref.kn), l1 / (l1 + l2))); const w = hinten ? 1 : -1; if (pol.z * w < .04 * (l1 + l2)) pol.z = w * .3 * (l1 + l2); if (this.typ !== 'spreiz') pol.x *= .3; pol.normalize();
      const H = Math.max(o.huefte.y - boden, .01);
      if (this.typ === 'flug' && !this.hatStand) { const Hs = (l1 + l2) * .88 + lm; this.beine.push({ c, s: si, hinten, l1, l2, lm, refM: new V3(0, 1, -.3).normalize(), refT: new V3(si * .12, -.06, 1).normalize(), pol: new V3(si * .35, 0, 1).normalize(), H: Hs, stand: Hs - o.huefte.y, ruhe: new V3(si * (Math.abs(o.huefte.x) * 1.4 + .06 * Hs), 0, o.huefte.z + Hs * .16), anker: new V3(), von: new V3(), nach: new V3(), schwingt: false, q: 0, hebe: 0, dauer: .4, kipp: 0, d0: o.knie.clone().sub(o.huefte).multiply(a1.set(si, 1, 1)).normalize(), d1: o.kn.clone().sub(o.knie).multiply(a1.set(si, 1, 1)).normalize(), d2: o.fuss.clone().sub(o.kn).multiply(a1.set(si, 1, 1)).normalize(), d3: o.spitze.clone().sub(o.fuss).multiply(a1.set(si, 1, 1)).normalize(), huefte0: o.huefte.y }); return; }
      const breite = this.typ === 'spreiz' ? fx : Math.min(fx, Math.abs(o.huefte.x) * 1.15 + .02 * H);
      this.beine.push({ c, s: si, hinten, l1, l2, lm, refM, refT, pol, H, ruhe: new V3(si * breite, boden, hz + fz), anker: new V3(), von: new V3(), nach: new V3(), schwingt: false, q: 0, hebe: 0, dauer: .4, kipp: 0,
        d0: o.knie.clone().sub(o.huefte).multiply(a1.set(si, 1, 1)).normalize(), d1: o.kn.clone().sub(o.knie).multiply(a1.set(si, 1, 1)).normalize(), d2: o.fuss.clone().sub(o.kn).multiply(a1.set(si, 1, 1)).normalize(), d3: o.spitze.clone().sub(o.fuss).multiply(a1.set(si, 1, 1)).normalize(), huefte0: o.huefte.y }); });
  }
  setze(pos, gier) { this.pos.copy(pos); this.gier = gier; this.erst = true; }
  spiele(name, dauer = 1.6, o = {}) { if (this.aktion && this.aktion.name === name && this.aktion.t < this.aktion.dauer * .7) return; this.aktion = { name, dauer, t: 0, ...o }; }
  zuWelt(v, out) { return out.copy(v).applyAxisAngle(AY, this.gier).add(this.pos); }
  zuModell(v, out) { return out.copy(v).sub(this.pos).applyAxisAngle(AY, -this.gier); }
  dreh(ix, x, y = 0, z = 0) { eu.set(x, y, z, 'YXZ'); q1.setFromEuler(eu); this.k[ix].lq.multiply(q1); }
  richte(ix, dir, w = 1) { // Knochen in Modellrichtung ausrichten
    const j = this.k[ix], p = j.p >= 0 ? this.k[j.p].mq : q3.identity(); a1.copy(j.tip).normalize(); a2.copy(dir).normalize().applyQuaternion(q2.copy(p).invert());
    q1.setFromUnitVectors(a1, a2); w < 1 ? j.lq.slerp(q1, w) : j.lq.copy(q1); this.fk(ix); }
  fk(ab = 0) { const k = this.k, tu = ix => { const j = k[ix]; if (j.p < 0) { j.mq.copy(j.lq); j.mp.copy(this.wz); } else { const p = k[j.p]; j.mp.copy(j.t).applyQuaternion(p.mq).add(p.mp); j.mq.multiplyQuaternions(p.mq, j.lq); } for (const c of j.kinder) tu(c); }; tu(ab); }

  // z: {v, w (Drehrate), hoehe, blick (Weltpunkt|null), reich (Weltpunkt|null), maul 0..1, luft 0..1, schlag 0..1, neig, angst 0..1, ducken 0..1}
  update(dt, z) {
    dt = Math.min(dt, .05); const w = this.w, T = this.typ, k = this.k; this.zeit += dt; this.schritte.length = 0;
    w.v = nah(w.v, z.v || 0, 5, dt); w.w = nah(w.w, z.w || 0, 6, dt); w.luft = nah(w.luft, z.luft || 0, 3.5, dt); w.schlag = nah(w.schlag ?? 1, z.schlag ?? .6, 3, dt); w.steig = nah(w.steig, z.neig || 0, 3, dt); w.duck = nah(w.duck || 0, z.ducken || 0, 5, dt); w.angst = nah(w.angst || 0, z.angst || 0, 4, dt); w.flare = nah(w.flare, z.flare || 0, 5, dt); w.lieg = nah(w.lieg, z.liegen || 0, 1.3, dt);
    { const ac = kl((w.v - this.vAlt) / Math.max(dt, .004) / G, -1, 1); this.vAlt = w.v; w.acc = nah(w.acc, this.erst ? 0 : ac, 4, dt); w.puste = nah(w.puste, kl(w.v / Math.max(this.art.lauf, .1)), w.v > this.art.lauf * w.puste ? .35 : .12, dt); }
    for (const j of k) j.lq.identity();
    const p = this.p = { nick: 0, gier: 0, roll: 0, hoch: 0, vor: 0, seit: 0, halsN: 0, halsG: 0, kopfN: 0, kopfG: 0, kopfR: 0, maul: z.maul || 0, sx: 0, sy: 0, schwSpann: 0, arm: 0, ruessel: 0, duck: w.duck, clip: null, clipW: 0, stoss: 0, wurf: 0, auf: 0, kratz: 0, scharr: 0 };
    if (this.aktion) { const A = this.aktion; A.t += dt; const u = A.t / A.dauer; if (u >= 1) this.aktion = null; else this.aktionen(A, u, p); }
    this.wz = (this._wz ||= new V3()).copy(this.becken);
    const inWasser = this.art.raum === 'wasser' || (this.art.auchWasser && z.wasser);
    if (T === 'fisch') this.fisch(dt, p); else if (T === 'wal') this.wal(dt, p); else if (T === 'paddel') this.paddel(dt, p); else if (T === 'ammonit') this.ammonit(dt, p); else if (T === 'assel') this.assel(dt, p); else if (T === 'lappen') this.lappen(dt, p);
    else this.landtier(dt, p, z);
    if (inWasser) this.kopfUndMaul(dt, p, z);
    // Zeichnen
    const s = this.zeit;
    for (const j of k) j.b.quaternion.copy(j.lq); k[0].b.position.copy(this.wz);
    if (this.atemK !== undefined) { this.az = (this.az || 0) + dt * this.takt * mix(1.7, 5.2, w.puste); const a = Math.sin(this.az) * mix(.035, .085, w.puste); k[this.atemK].b.scale.set(1 + a, 1 + a * .8, 1); }
    this.zuWelt(k[this.kopfTip ?? this.kopf].mp, this.maulPos); this.zuWelt(k[this.kopf].mp, this.kopfPos);
    this.erst = false; this.gierAlt = this.gier;
  }

  aktionen(A, u, p) {
    const e = huelle(u, .22, .7), s = Math.sin, C = this.clips;
    const clip = n => { if (C[n]) { p.clip = n; p.clipT = A.t; p.clipW = Math.min(weich(0, .25, A.t), 1 - weich(A.dauer - .3, A.dauer, A.t)); return 1; } };
    switch (A.name) {
      case 'bruellen': if (clip('bruellen')) { p.maul = Math.max(p.maul, 0); break; } p.halsN -= .28 * e; p.kopfN -= .1 * e; p.nick -= .12 * e; p.maul = Math.max(p.maul, e * (.92 + .08 * s(A.t * 38))); p.kopfG += e * .07 * s(A.t * 9); p.kopfR += e * .05 * s(A.t * 13); p.sy += e * .12 * s(A.t * 3); break;
      case 'ruf': p.halsN -= .18 * e; p.maul = Math.max(p.maul, e * .5 * (.7 + .3 * s(A.t * 14))); break;
      case 'biss': { const z = weich(0, .35, u) * (1 - weich(.35, .5, u)), v = weich(.3, .46, u) * (1 - weich(.62, 1, u)); p.nick += -.1 * z + .16 * v; p.halsN += -.35 * z + .3 * v; p.vor += this.H * (.22 * v - .08 * z); p.maul = Math.max(p.maul, u < .45 ? weich(.05, .32, u) : 0); p.kopfG += v * .22 * s(A.t * 24); break; }
      case 'kauen': p.maul = Math.max(p.maul, .22 * (1 + s(A.t * 11)) * .5 * e); p.kopfR += .05 * e * s(A.t * 5.5); break;
      case 'schlucken': p.halsN -= .4 * e; p.kopfN -= .25 * e; p.maul = Math.max(p.maul, .35 * e * (.5 + .5 * s(A.t * 12))); break;
      case 'schwanzhieb': if (clip('schwanzhieb')) break; { const h = s(weich(.08, .4, u) * PI * .5) - 2 * weich(.38, .62, u) + weich(.7, 1, u); p.sy += h * 1.15 * (A.seite || 1); p.gier += -h * .22 * (A.seite || 1); p.roll += .04 * h; break; }
      case 'horn': { const z = weich(0, .4, u) * (1 - weich(.45, .55, u)), v = weich(.42, .58, u) * (1 - weich(.7, 1, u)); p.nick += .1 * z - .06 * v; p.halsN += .35 * z - .35 * v; p.vor += this.H * (.3 * v - .1 * z); break; }
      case 'kopfstoss': { const z = weich(0, .4, u) * (1 - weich(.4, .52, u)), v = weich(.4, .55, u) * (1 - weich(.65, 1, u)); p.nick += -.12 * z + .28 * v; p.halsN += -.2 * z + .55 * v; p.kopfN += .4 * v; p.vor += this.H * (.35 * v - .1 * z); break; }
      case 'treffer': { const d = Math.exp(-5 * u) * s(u * PI * 3); p.nick -= .12 * d; p.halsN -= .35 * d; p.kopfG += .4 * d * (A.seite || 1); p.roll += .07 * d * (A.seite || 1); p.maul = Math.max(p.maul, .6 * Math.exp(-4 * u)); break; }
      case 'erschreck': { const d = weich(0, .12, u) * (1 - weich(.25, .8, u)); p.hoch += this.H * .1 * s(kl(u * 2.6) * PI) * (1.1 - this.schwer); p.halsN -= .4 * d; p.maul = Math.max(p.maul, .5 * d); p.sy += .25 * d * s(A.t * 18); break; }
      case 'schuetteln': p.kopfR += e * .22 * s(A.t * 17); p.kopfG += e * .16 * s(A.t * 17 + 1); p.roll += e * .03 * s(A.t * 17 + 2); p.sy += e * .18 * s(A.t * 17 - 1); break;
      case 'schnuppern': p.halsN -= .12 * e; p.kopfN -= .12 * e * (1 + .4 * s(A.t * 9)); p.kopfG += .25 * e * s(A.t * 2.2); break;
      case 'stampfen': if (clip('stampfen')) break; p.nick -= .16 * Math.sin(kl(u * 1.6) * PI) * (1 - this.schwer * .5); p.halsN += .1 * e; break;
      case 'strecken': { const v = weich(0, .35, u) * (1 - weich(.45, .7, u)), h = weich(.5, .72, u) * (1 - weich(.8, 1, u)); p.nick += (this.vierbein ? .16 : .2) * v - .05 * h; p.hoch -= this.H * .1 * v; p.halsN += -.35 * v + .3 * h; p.maul = Math.max(p.maul, .75 * weich(.1, .3, u) * (1 - weich(.42, .6, u))); p.sx += -.35 * v; p.arm += .8 * v; break; }
      case 'putzen': p.halsG += (A.seite || 1) * 1.9 * e; p.halsN += .25 * e; p.kopfG += (A.seite || 1) * .5 * e; p.kopfN += e * .1 * s(A.t * 15); p.maul = Math.max(p.maul, e * .14 * (1 + s(A.t * 15))); p.gier -= (A.seite || 1) * .06 * e; break;
      case 'kratzen': p.kratz = e * (A.seite || 1); p.kratzT = A.t; p.halsG += (A.seite || 1) * .75 * e; p.halsN += .3 * e; p.kopfR -= (A.seite || 1) * .35 * e; p.roll -= (A.seite || 1) * .07 * e; p.nick -= .05 * e; break;
      case 'scharren': p.scharr = e; p.scharrT = A.t; p.halsN += .22 * e; p.nick += .04 * e; break;
      case 'aufrichten': p.auf = weich(0, .3, u) * (1 - weich(.72, 1, u)); break;
      case 'umsehen': p.halsN -= .22 * e; p.halsG += .9 * e * s(u * PI * 3); p.kopfG += .25 * e * s(u * PI * 3 + .4); break;
      case 'stoss': p.stoss = u; break;
      case 'wurf': p.wurf = u; break;
      case 'jubel': p.jubel = e; break;
      default: if (!clip(A.name)) p.halsN -= .1 * e;
    }
  }

  // ---------- Land ----------
  gang(v) { const H = this.H, Fr = v * v / (G * H), lam = H * 2.3 * Math.pow(Math.max(Fr, .012), .3), min = this.schwer > .72 || this.art.schwer ? .46 : .3; return { lam, duty: kl(.7 - .25 * Math.sqrt(Fr), min, .74), Fr }; }
  landtier(dt, p, z) {
    const w = this.w, H = this.H, fl = w.luft, v = w.v, T = this.typ, s = this.zeit;
    const eff = Math.hypot(v, w.w * (this.vierbein ? this.koerperL * .55 : H * .22)), g = this.gang(eff), geht = weich(.015, .12, eff / Math.sqrt(G * H)), renn = weich(.55, .42, g.duty);
    const rennt = kl((.5 - g.duty) / .14); this.duty = g.duty; const tiefK = kl((this.k[this.kopf].r.y / H - .75) * 1.6, .35, 1), gal = this.gal = this.vierbein && T !== 'spreiz' ? weich(1.1, 2.3, g.Fr) * (1 - kl((this.schwer - .8) * 9)) : 0; this.renn = rennt; const leg = w.lieg * (1 - kl(geht * 3)), auf = p.auf;
    if (eff > .01 * Math.sqrt(G * H)) this.phase += dt * eff / g.lam; const f = this.phase * TAU, d2 = g.duty * PI;
    // Körperschwingung
    const bob = Math.cos(2 * (f - d2)); const A = H * (mix(.012, .035, kl(g.Fr)) + .035 * rennt) * (1 - .5 * this.schwer) * geht;
    const atem = Math.sin(s * this.takt * 1.7 + 1); this.atem = atem;
    p.hoch += (bob * mix(1, -1, rennt) * (1 - gal) - Math.cos(f - .35 * TAU) * gal * 1.5) * A + atem * H * .004; p.seit += Math.cos(f - d2) * H * .018 * geht * (T === 'spreiz' ? .3 : 1);
    p.roll += Math.cos(f - d2) * (this.art.watschel ? .11 : .022) * geht; p.gier += Math.sin(f - d2) * .05 * geht * (this.vierbein ? .5 : 1);
    p.nick += (this.vierbein ? 0 : .05 * renn) + w.angst * .04 + Math.sin(f - .1) * .1 * gal * tiefK + kl(w.acc * (this.vierbein ? .12 : .3), -.14, .2) * (1 - fl) + leg * (this.vierbein ? 0 : -.05) - .72 * auf; p.halsN += renn * (this.vierbein ? .06 * tiefK - .12 * (1 - tiefK) : .16) - .1 * leg; p.schwH = .22 * renn * (1 - this.schwer * .5);
    p.hoch -= H * (.035 * kl(g.Fr * 1.5) + .16 * p.duck + .52 * leg + .05 * auf); if (T === 'flug' && !this.hatStand && this.beine[0]) { p.hoch += this.beine[0].stand * (1 - fl); p.nick -= .5 * (1 - fl); p.halsN -= .28 * (1 - fl) * (1 - w.reich); p.kopfN += .62 * (1 - fl); }
    // Reichen nach Futter/Beute
    const will = z.reich ? 1 : 0; w.reich = nah(w.reich, will, 4, dt); if (z.reich) this.reichZiel.lerp(z.reich, this.erst || w.reich < .05 ? 1 : 1 - Math.exp(-9 * dt));
    let tief = 0; if (w.reich > .01) { this.zuModell(this.reichZiel, a3); const kopfH = this.k[this.kopf].r.y; tief = kl((kopfH - a3.y) / kopfH) * w.reich; if (T === 'mensch') { p.nick += .55 * tief; p.hoch -= H * .28 * tief; } else if (!this.vierbein) { const l = kl((kopfH - this.halsL * .75 - a3.y) / (this.koerperL + this.halsL)); p.nick += Math.min(.62, l * 1.15) * w.reich; p.hoch -= H * .1 * tief; } else { p.nick += .1 * tief * (this.art.id === 'mammut' ? 0 : this.halsL < H ? 1 : .3); } }
    if (T === 'mensch') return this.mensch(dt, p, z, f, geht, rennt, g, eff);
    this.wz.x += p.seit; this.wz.y += p.hoch; this.wz.z += p.vor;
    // Wirbelsäule
    const R = this.rumpf, nR = R.length, wel = T === 'spreiz' ? .13 : this.vierbein ? .03 : 0, fr = this.fr; // Kurvenlage wie beim Radfahren
    this.dreh(0, p.nick, p.gier + wel * Math.sin(f) * geht, p.roll + kl(-Math.atan(w.w * v / G) * (this.vierbein ? .35 : .7), -.3, .3) * (1 - fl));
    for (let i = 1; i < nR; i++) { const x = i * fr; this.dreh(R[i], (atem * .004 - bob * .006 * geht + Math.sin(f - .1 - x * .9) * .1 * gal * tiefK + (auf * .07) - w.reich * .02) * fr * 1.2, (-wel * Math.sin(f - x * .5) * geht * 1.2 - p.gier * .5 + kl(w.w, -1.4, 1.4) * .07) * fr, -p.roll * .45 * fr); }
    // Schwanz: federt nach, gleicht Hüftschwung aus
    const n = this.schwanz.length, dg = kl(w.w, -2, 2), fs = this.fs, st = this.art.starrschwanz ? .25 : 1, sg = st / Math.sqrt(Math.max(1, n * fs)); let l = dg;
    for (let i = 0; i < n; i++) { const x = i * fs, u = (i + 1) / n, w0 = Math.max(2.4, 6.5 - x * .6) / Math.sqrt(fs) * (1.3 - .5 * this.schwer); // jeder Wirbel ist eine gedämpfte Feder am vorigen: Schwung läuft als Welle nach hinten
      this.schwanzV[i] = (this.schwanzV[i] + w0 * w0 * (l - this.schwanzLag[i]) * dt) / (1 + 2 * .5 * w0 * dt); this.schwanzLag[i] += this.schwanzV[i] * dt; l = this.schwanzLag[i];
      const ru = (Math.sin(s * this.takt * .8 - x * .55) * .06 + Math.sin(s * this.takt * .31 - x * .8 + 1) * .07 * u) * (1 - geht * .5), sw = Math.sin(f - d2 - x * .5) * (T === 'spreiz' ? .3 : .13) * geht * (1 - gal * .7);
      this.dreh(this.schwanz[i], (-p.nick * .45 * 1.4) / n + (Math.sin(s * this.takt * .6 - x * .6) * .02 + Math.sin(2 * f - x * .7) * .03 * geht + Math.sin(f - .6 - x * .8) * .09 * gal - w.angst * .05) * sg * fs + (p.sx * .5 + p.schwH * (1 - 1.5 * u)) / n * 2 * st, ((ru + sw) * sg * (.5 + u) + l * .16 * sg) * fs + p.sy * (.35 + u * .75) / n * 1.6, 0); }
    this.halsHaltung(dt, p, z, geht, f, bob);
    this.armHaltung(p, s, f, geht);
    // aufgenommene Bewegungen des Originalmodells
    let cn = p.clip, cw = p.clipW, ct = p.clipT;
    if (this.clips.fliegen && fl > .02) { cn = w.schlag > .45 ? 'fliegen' : 'gleiten'; cw = weich(0, .6, fl); ct = s * (cn === 'fliegen' ? 1.15 : 1); }
    else if (!cn && this.clips.ruhe && this.typ === 'flug') { cn = geht > .3 ? 'gehen' : 'ruhe'; cw = 1; ct = geht > .3 ? this.phase * this.clips.gehen.d : s; }
    this.clipMix(dt, cn, cw, ct);
    if (T === 'vogel' || T === 'flug') this.fluegelHaltung(dt, p, fl);
    this.fk();
    const bw = (1 - this.clipA * (this.typ === 'flug' ? 1 : .92)) * (1 - weich(.05, .5, fl));
    if (this.beine.length) { if (bw > .01) this.beinIK(dt, g, eff, geht, bw); else for (const b of this.beine) { b.schwingt = false; this.zuWelt(b.ruhe, b.anker); }
      if (fl > .05) { const F = weich(.1, .9, w.flare), frei = !this.clips.fliegen; for (const b of this.beine) { const h = weich(.05, .6, fl) * (frei ? 1 : F); if (h < .01) continue; // angelegt nach hinten, zur Landung nach vorn gestreckt
        const zi = (x, y, z, x2, y2, z2) => a5.set(b.s * mix(x, x2, F), mix(y, y2, F), mix(z, z2, F)); this.richte(b.c[0], zi(.06, -.32, -.95, .16, -.5, .8), h); this.richte(b.c[1], zi(0, -.12, -1, .02, -.95, .25), h); this.richte(b.c[2], zi(0, -.12, -1, 0, -.75, .6), h); this.richte(b.c[3], zi(0, -.35, -1, .05, .1, 1), h); } } }
    if (w.reich > .01) this.greife(w.reich);
    if (n && fl < .5) this.schwanzBoden();
    this.muskeln(); this.kieferHaltung(p);
  }
  schwanzBoden() { // Der Schwanz liegt auf dem Boden auf, statt hindurchzugehen
    const S = this.schwanz, n = S.length, nr = this.L * .012; for (let i = 0; i < n; i++) { const j = this.k[S[i]], e = i + 1 < n ? this.k[S[i + 1]] : this.k[j.kinder.at(-1)]; if (!e || e.mp.y > nr * (1 + 2 * (1 - i / n))) continue; const l = e.t.length(), h = kl((nr * (1 + 2 * (1 - i / n)) - e.mp.y) / l, 0, .5); q1.setFromAxisAngle(a1.set(1, 0, 0), h); q2.multiplyQuaternions(q1, j.mq); j.lq.copy(q3.copy(this.k[j.p].mq).invert().multiply(q2)); this.fk(S[i]); } }
  muskeln() { // Hüft- und Schultermuskeln machen die halbe Beindrehung mit, dadurch knickt die Haut nicht
    for (const b of this.beine) { const m = this.muskel[b.hinten ? 'H' : 'V'][b.s > 0 ? 0 : 1]; if (m !== undefined) { this.k[m].lq.identity().slerp(this.k[b.c[0]].lq, .38); this.fk(m); } } }
  halsHaltung(dt, p, z, geht, f, bob) {
    const w = this.w, H = this.hals, n = H.length; let by = 0, bx = 0;
    if (z.blick && w.reich < .5) { this.zuModell(z.blick, a1).sub(this.k[this.kopf].mp.lengthSq() ? this.k[this.kopf].mp : this.k[this.kopf].r); by = kl(Math.atan2(a1.x, a1.z), -1.15, 1.15); bx = kl(-Math.atan2(a1.y, Math.hypot(a1.x, a1.z)), -.6, .6) * .7; }
    else if (geht < .4) { const s = this.zeit * .22; by = (Math.sin(s * 1.3) + Math.sin(s * 2.9 + 2)) * .16; bx = Math.sin(s * 1.9) * .05; }
    w.by = nah(w.by, by + kl(w.w, -1.2, 1.2) * .28, 3.2, dt); w.bx = nah(w.bx, bx, 3, dt);
    const teil = n ? .62 / n : 0, langs = this.halsL > this.H * 1.6, fh = this.fhs;
    for (let i = 0; i < n; i++) this.dreh(H[i], p.halsN / n * 1.5 + w.bx * teil + (this.vierbein ? bob * .02 * geht : -p.nick * .55 / n) + ((langs ? Math.sin(this.zeit * this.takt * .7 - i * fh * .5) * .02 + Math.sin(2 * f - i * fh * .6) * .012 * geht : 0) + this.atem * .006 - (this.vierbein ? Math.sin(f - .1) * .08 * (this.gal || 0) : 0)) * fh, w.by * teil + p.halsG / n + (langs ? Math.sin(this.zeit * .5 - i * fh * .4) * .025 * fh : 0) - p.gier * .3 / n, 0);
    const vo = this.typ === 'vogel' || this.art.watschel || this.art.starrschwanz ? Math.sin(2 * f) * .09 * geht : 0; // Vogelnicken
    this.dreh(this.kopf, (n ? .4 : .8) * w.bx + p.kopfN - (this.vierbein ? 0 : p.nick * .4 * (1 - w.reich)) + vo, (n ? .38 : .8) * w.by + p.kopfG, p.kopfR - p.roll * .5);
    this.ruessel.forEach((r, i) => { if (this.art.id === 'mammut') { const h = w.reich; const x = i * this.ft; this.dreh(r, (Math.sin(this.zeit * 1.1 - x * .7) * .07 - h * .06 + (p.maul > .3 ? -.55 * p.maul : 0) + Math.sin(f - x * .5) * .06 * geht) * this.ft, (Math.sin(this.zeit * .8 - x * .6) * .09 + w.w * .05) * this.ft); } });
  }
  kieferHaltung(p) { if (this.kiefer === undefined) return; const zu = this.art.zu * RAD; this.w.maul = nah(this.w.maul, kl(p.maul), 22, .016); this.k[this.kiefer].lq.setFromAxisAngle(AX, -zu * (1 - this.w.maul) * (1 - this.clipA * .6) + this.w.maul * Math.max(.12, .56 - zu)); this.fk(this.kiefer); }
  armHaltung(p, s, f, geht) { this.arme.forEach((c, si) => { if (!c.length) return; const S = si ? -1 : 1; this.dreh(c[0], .06 * Math.sin(s * this.takt * .9 + si) + .08 * Math.sin(f + si * PI) * geht - .25 * p.maul + .5 * p.arm - .3 * (this.renn || 0), 0, 0); this.dreh(c[1], -.08 * Math.sin(s * this.takt * .7 + si * 2) - .2 * p.maul - .7 * p.arm - .35 * (this.renn || 0), 0, 0); if (c[2]) this.dreh(c[2], .1 * Math.sin(s * this.takt + si), 0, 0); }); }

  clipMix(dt, name, ziel, t) {
    this.clipA ??= 0; if (name) { if (this.cn !== name) { if (this.clipA > .05) { this.cAlt = { n: this.cn, t: this.ct, f: 1 }; } this.cn = name; } this.ct = t; }
    this.clipA = nah(this.clipA, name ? ziel : 0, name ? 14 : 7, dt); if (this.cAlt) { this.cAlt.f -= dt * 3.5; this.cAlt.t += dt; if (this.cAlt.f <= 0) this.cAlt = null; }
    if (this.clipA < .004 || !this.clips[this.cn]) return; if (!name) this.ct += dt;
    const les = (c, t, out) => { const m = this.clips[c]; t %= m.d; for (const [ix, ti, va] of m.q) { let a = Math.min(ti.length - 2, Math.floor(t / m.d * (ti.length - 1))); while (a > 0 && ti[a] > t) a--; while (a < ti.length - 2 && ti[a + 1] < t) a++; const u = kl((t - ti[a]) / (ti[a + 1] - ti[a] || 1)); out[ix].fromArray(va, a * 4).slerp(q2.fromArray(va, a * 4 + 4), u); } let y = 0; if (m.p) { const [ti, va] = m.p, a = Math.min(ti.length - 1, Math.round(t / m.d * (ti.length - 1))); y = va[a * 3 + 1] - this.becken.y; } return y; };
    const o = this.cq ||= this.k.map(() => new Q4()), o2 = this.cq2 ||= this.k.map(() => new Q4()); o.forEach(q => q.identity()); let y = les(this.cn, this.ct, o);
    if (this.cAlt) { o2.forEach(q => q.identity()); const y2 = les(this.cAlt.n, this.cAlt.t, o2), f = weich(0, 1, this.cAlt.f); o.forEach((q, i) => q.slerp(o2[i], f)); y = mix(y, y2, f); }
    const A = this.clipA; this.k.forEach((j, i) => j.lq.slerp(q1.copy(o[i]).multiply(i === this.kopf || this.hals.includes(i) ? q3.copy(j.lq).slerp(q2.identity(), .4) : q3.identity()), A)); if (this.w.luft < .3) this.wz.y += y * A;
  }

  beinIK(dt, g, eff, geht, bw) {
    const B = this.beine, H = this.H, w = this.w, steht = eff < .012 * Math.sqrt(G * H), f0 = steht ? 0 : eff / g.lam, st = g.lam * g.duty;
    if (this.erst) for (const b of B) { this.zuWelt(b.ruhe, b.anker); b.schwingt = false; b.q = 0; }
    const trab = this.vierbein ? weich(.35, .75, g.Fr) * (1 - kl((this.schwer - .7) * 4)) : 0;
    const jemand = B.some(b => b.schwingt); let mangel = 0;
    B.forEach((b, i) => {
      const li = b.s > 0 ? 0 : .5; const gl = this.gal || 0; b.off = mix(b.hinten ? li : (li + mix(.25, .5, this.typ === 'spreiz' ? 1 : trab)) % 1, b.hinten ? (li ? .16 : 0) : li ? .62 : .47, gl); // Seitgang -> Trab
      const ph = ((this.phase - b.off) % 1 + 1) % 1, soll = ph >= g.duty;
      this.zuModell(b.anker, a1); const abw = Math.hypot(a1.x - b.ruhe.x, a1.z - b.ruhe.z);
      if (!b.schwingt) { if (!steht && soll && ph < g.duty + (1 - g.duty) * .7) { b.schwingt = true; b.q = 0; b.von.copy(b.anker); b.dauer = kl((1 - g.duty) / f0, .1, 1.4 * Math.sqrt(H)); b.kippAb = b.kipp; }
        else if ((steht && abw > H * .1 && !B.some(x => x.schwingt)) || abw > H * 1.25) { b.schwingt = true; b.q = 0; b.von.copy(b.anker); b.dauer = kl(.42 * Math.sqrt(H), .12, .9); b.kippAb = b.kipp; } }
      let hebe = 0, kipp = 0, zehe = 0, kralle = 0; const lg = w.lieg * (1 - kl(geht * 3)), plump = 1 - kl(this.schwer - .55) * 1.6;
      if (b.schwingt) { b.q += dt / b.dauer; const q = Math.min(b.q, 1); a2.copy(b.ruhe); if (!steht) { const vor = Math.min(st * .5, H * .62); a2.z += vor * kl(w.v / Math.max(eff, .01), -1, 1); a2.applyAxisAngle(AY, kl(w.w * g.duty / Math.max(f0, .1) * .5, -.4, .4)); }
        this.zuWelt(a2, b.nach); b.nach.y = b.ruhe.y; const e = q * q * (3 - 2 * q); b.anker.lerpVectors(b.von, b.nach, e); const lo = H * mix(.1, .2, kl(g.Fr)) * (1 - .45 * this.schwer) * kl(.35 + b.von.distanceTo(b.nach) / H); hebe = lo * Math.sin(PI * Math.pow(q, .8));
        const kf = (this.typ === 'mensch' ? .55 : mix(1.05, this.vierbein ? .22 : .45, this.schwer)) * kl(b.von.distanceTo(b.nach) / (H * .5)); kipp = mix(b.kippAb || 0, 0, weich(0, .4, q)) + kf * Math.sin(PI * weich(0, .92, q)) - .16 * weich(.7, .92, q) * (1 - weich(.92, 1, q)); zehe = kipp * .75 * (1 - weich(.75, 1, q)); kralle = .75 * Math.sin(PI * weich(.02, .8, q)) * (this.typ === 'mensch' ? .3 : plump);
        if (q >= 1) { b.schwingt = false; b.anker.copy(b.nach); this.schritte.push({ p: b.anker.clone(), kraft: this.art.masse, v: eff }); } }
      else { const lag = (b.ruhe.z - a1.z) / (H * .5); kipp = weich(.3, 1.25, lag) * (this.typ === 'mensch' ? .75 : mix(.75, .4, this.schwer)); zehe = kipp * .42 * plump; kralle = -zehe * .95; hebe = Math.sin(zehe) * this.k[b.c[3]].tip.length() * .9; } // Abrollen über die Zehen
      if (lg > .01) kipp = mix(kipp, b.hinten ? 1.15 : -.9, lg);
      b.kipp = kipp;
      // Ziel im Modellraum
      this.zuModell(b.anker, a1); a1.y = b.ruhe.y + hebe; this.sonderBein(b, a1); const m = a2.copy(b.refM).applyAxisAngle(AX, kipp * (b.hinten ? 1 : .85)); const kn = a3.copy(a1).addScaledVector(m, b.lm);
      const hu = this.k[b.c[0]].mp, dir = a4.subVectors(kn, hu); let d = dir.length(); const mx = (b.l1 + b.l2) * .998; if (d > mx) { if (!b.schwingt) mangel = Math.max(mangel, d - mx); d = mx; } d = Math.max(d, Math.abs(b.l1 - b.l2) * 1.02 + 1e-5); dir.normalize();
      const pol = a5.copy(b.pol).addScaledVector(dir, -b.pol.dot(dir)).normalize(); const ca = kl((b.l1 * b.l1 + d * d - b.l2 * b.l2) / (2 * b.l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
      const knie = a6.copy(hu).addScaledVector(dir, ca * b.l1).addScaledVector(pol, sa * b.l1); const ziel2 = b._z ||= new V3(); ziel2.copy(hu).addScaledVector(dir, d);
      this.seg(b.c[0], b.d0, a1.copy(knie).sub(hu), bw); this.seg(b.c[1], b.d1, a1.copy(ziel2).sub(knie), bw); this.seg(b.c[2], b.d2, a1.copy(b.refM).applyAxisAngle(AX, kipp * (b.hinten ? 1 : .85)).negate(), bw); this.seg(b.c[3], b.d3, a1.copy(b.refT).applyAxisAngle(AX, zehe), bw); const ze = this.zehen[b.hinten ? 'H' : 'V'][b.s > 0 ? 0 : 1]; if (ze !== undefined) { this.k[ze].lq.setFromAxisAngle(AX, kralle * bw); this.fk(ze); }
    });
    this.drop = nah(this.drop, Math.min(mangel, H * .12), mangel > this.drop ? 16 : 3, dt); this.becken.y = (this.beckenY ??= this.becken.y) - this.drop;
  }
  sonderBein(b, z) { const p = this.p, H = this.H; // Vorderbeine beim Aufrichten, Scharren mit dem Vorderfuß, Kratzen mit dem Hinterfuß
    if (!b.hinten && p.auf > .01) { const h = this.k[b.c[0]].mp; a2.set(h.x + b.s * H * .03, h.y - H * .62, h.z + H * (.3 + .06 * Math.sin(this.zeit * 2 + b.s))); z.lerp(a2, weich(0, .7, p.auf)); }
    if (p.scharr && !b.hinten && b.s > 0) { const q = (p.scharrT * 1.1) % 1; z.z += H * p.scharr * (q < .35 ? mix(-.16, .22, q / .35) : mix(.22, -.16, (q - .35) / .65)); z.y += H * .11 * p.scharr * (q < .35 ? Math.sin(q / .35 * PI) : 0); }
    if (p.kratz && b.hinten && b.s === Math.sign(p.kratz)) { const e = Math.abs(p.kratz), h = this.k[b.c[0]].mp; a2.set(h.x + b.s * H * .1, h.y - H * .34 + Math.sin(p.kratzT * 26) * H * .04, h.z + H * (.5 + .05 * Math.sin(p.kratzT * 26 + 1))); z.lerp(a2, weich(0, .8, e)); } }
  seg(ix, von, zu, w) { const j = this.k[ix], p = this.k[j.p].mq; a2.copy(zu).normalize().applyQuaternion(q2.copy(p).invert()); q1.setFromUnitVectors(von, a2); w < .99 ? j.lq.slerp(q1, w) : j.lq.copy(q1); this.fk(ix); }
  greife(w) { // Hals + etwas Brust biegen sich, bis das Maul am Futter ist (CCD mit Grenzen)
    const k = this.k, rs = this.art.id === 'mammut', tip = rs ? this.i['t' + (this.ruessel.length - 1) + '_t'] : this.kopfTip; if (tip === undefined) return; const ziel = this.zuModell(this.reichZiel, a3); a6.copy(k[tip].mp).lerp(ziel, weich(0, 1, w)); const kette = rs ? [...this.ruessel].reverse() : [this.kopf, ...[...this.hals].reverse(), this.rumpf.at(-1)];
    const Z = this._zg ||= new V3(); Z.copy(a6); const lim = kette.map((_, i) => i === 0 ? .55 : i === kette.length - 1 ? .16 : .75), sum = kette.map(() => 0); if (!rs && this.fhs < 1) for (let i = 1; i < lim.length - 1; i++) lim[i] = Math.min(.75, .75 * this.fhs * 1.35);
    for (let r = 0; r < 6; r++) for (let i = 0; i < kette.length; i++) { const j = k[kette[i]]; a1.copy(k[tip].mp).sub(j.mp).normalize(); a2.copy(Z).sub(j.mp).normalize(); let an = Math.acos(kl(a1.dot(a2), -1, 1)); if (an < .004) continue; an = Math.min(an * (i ? .3 + .3 * Math.min(1, this.fhs) : .35), lim[i] - sum[i]); if (an <= 0) continue; sum[i] += an; a4.crossVectors(a1, a2); if (a4.lengthSq() < 1e-9) continue; a4.normalize(); q1.setFromAxisAngle(a4, an); q2.multiplyQuaternions(q1, j.mq); j.lq.copy(q3.copy(k[j.p].mq).invert().multiply(q2)); this.fk(kette[i]); }
  }

  // ---------- Mensch: aufrecht, Arme schwingen gegengleich, Speer rechts ----------
  mensch(dt, p, z, f, geht, rennt, g, eff) {
    const w = this.w, s = this.zeit, R = this.rumpf, d2 = g.duty * PI; this.wz.x += p.seit; this.wz.y += p.hoch - this.H * .02 * geht; this.wz.z += p.vor; const kampf = w.angst;
    this.dreh(0, p.nick * .6 + .03 * geht + .1 * rennt, p.gier * 1.6, p.roll); const st = p.stoss, wu = p.wurf; const aus = st ? weich(0, .4, st) * (1 - weich(.4, .52, st)) : wu ? weich(0, .45, wu) * (1 - weich(.45, .58, wu)) : 0, vor = st ? weich(.4, .54, st) * (1 - weich(.68, 1, st)) : wu ? weich(.45, .6, wu) * (1 - weich(.72, 1, wu)) : 0;
    for (let i = 1; i < R.length; i++) this.dreh(R[i], (p.nick * .3 + this.atem * .008 + vor * .14 - aus * .06) * this.fr, (-p.gier * 1.5 + (-aus * .3 + vor * .3) - kampf * .08) * this.fr, -p.roll * .5 * this.fr);
    this.halsHaltung(dt, p, z, geht, f, 0); this.clipA = 0; this.fk(); this.beinIK(dt, g, eff, geht, 1);
    const sw = Math.cos(f - d2) * mix(.42, .75, rennt) * geht, atm = this.atem * .02, ju = p.jubel || 0;
    // linker Arm (+X) schwingt mit dem rechten Bein
    const br = this.k[this.rumpf.at(-1)].mq; const zeig = (c, S, o, u) => { this.richte(c[0], a5.set(S * o[0], o[1], o[2]).applyQuaternion(br)); this.richte(c[1], a5.set(S * u[0], u[1], u[2]).applyQuaternion(br)); if (c[2]) this.richte(c[2], a5.set(S * u[0], u[1], u[2]).applyQuaternion(br)); };
    const el = .25 + .9 * rennt, mi = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
    let Lo = [.2, -1, sw * -1 + atm], Lu = [.08, -1 + el * .5, sw * -1 + el], Ro = [.22, -1, sw + atm + .05], Ru = [.12, -.75, sw * .6 + .75];
    Lo = mi(Lo, [.35, -.7, .55], kampf); Lu = mi(Lu, [-.2, .15, 1], kampf); Ro = mi(Ro, [.45, -.75, -.1], kampf); Ru = mi(Ru, [.05, -.05, 1], kampf);
    if (st) { Ro = mi(Ro, [.45, -.45, -.85], aus); Ru = mi(Ru, [.1, -.05, 1], aus); Ro = mi(Ro, [.1, -.25, 1], vor); Ru = mi(Ru, [-.05, -.1, 1], vor); }
    if (wu) { Ro = mi(Ro, [.6, .35, -.75], aus); Ru = mi(Ru, [.1, .9, .1], aus); Ro = mi(Ro, [.15, .35, 1], vor); Ru = mi(Ru, [0, 0, 1], vor); }
    if (ju) { Lo = mi(Lo, [.4, 1, .1], ju); Lu = mi(Lu, [.1, 1, .15 + .2 * Math.sin(s * 9)], ju); Ro = mi(Ro, [.4, 1, .1], ju); Ru = mi(Ru, [.1, 1, .15], ju); }
    if (w.reich > .05) { Lo = mi(Lo, [.1, -.7, .7], w.reich); Lu = mi(Lu, [-.1, -.8, .6], w.reich); }
    zeig(this.arme[0], 1, Lo, Lu); zeig(this.arme[1], -1, Ro, Ru); this.muskeln(); this.kieferHaltung(p);
  }

  // ---------- Luft ----------
  fluegelHaltung(dt, p, fl) {
    const s = this.zeit, w = this.w, F = this.fluegel; if (!F[0].length || (this.clips.fliegen)) { if (this.clips.fliegen && fl > .02) this.k[0].lq.premultiply(q1.setFromEuler(eu.set((-w.steig * .7 - w.flare * .8) * fl, 0, kl(-w.w * .7, -.7, .7) * fl, 'YXZ'))); return; }
    this.fp = (this.fp || 0) + dt * mix(.75, 1.3, w.schlag) * (1 + .35 * w.flare) * TAU * kl(1.05 / Math.sqrt(this.art.laenge * .55), .42, this.typ === 'vogel' ? 5 : 3);
    const A = mix(.1, .78, w.schlag) * fl * (1 - .25 * w.flare), f = this.fp, st = Math.cos(f); // Aufschlag angewinkelt, Abschlag gestreckt
    if (fl > .01) { this.k[0].lq.premultiply(q1.setFromEuler(eu.set((-w.steig * .8 - w.flare * .6) * fl, 0, kl(-w.w * .7, -.7, .7) * fl, 'YXZ'))); this.wz.y += -Math.sin(f - .4) * A * this.art.laenge * .03; }
    F.forEach((c, si) => { const S = si ? -1 : 1, n = c.length; for (let i = 0; i < n; i++) { const am = [.42, .5, .28, .34, .25, .2][i] || .2, lag = i * .42, h = Math.sin(f - lag) * A * am + (i === 0 ? .1 : i > 2 ? .03 * (1 - w.schlag) : 0) * fl; const an = kl(st, 0, 1) * A * [0, .22, -.4, .22, .1, 0][i]; this.dreh(c[i], (-st * A * .12 - w.flare * .35 * fl) * (i === 0 ? 1 : 0), S * an * -1, S * h); } });
    if (this.typ === 'vogel' && fl < .98) { const g = 1 - fl; this.fk(); F.forEach((c, si) => { const S = si ? -1 : 1, b = this.k[this.rumpf.at(-1)].mq; const z = [[S * .7, .1, -.3], [S * .32, -.42, -.85], [S * .16, .12, 1], [S * .05, -.3, -1], [0, -.24, -1]]; for (let i = 0; i < Math.min(5, c.length); i++) this.richte(c[i], a5.set(...z[i]).applyQuaternion(b), g); }); }
    else if (this.typ === 'flug' && fl < .98 && !this.hatStand) this.aufHaenden(1 - fl);
  }

  aufHaenden(g) { // Flugsaurier laufen am Boden auf allen vieren: Handwurzel stützt, Flugfinger klappt nach hinten oben
    this.fk(); const eff = this.w.v, gg = this.gang(eff), st = gg.lam * gg.duty; this.fluegel.forEach((c, si) => { const S = si ? -1 : 1, k = this.k, r = i => k[c[i]].r, la = r(0).distanceTo(r(1)), lb = r(1).distanceTo(r(2)), lc = r(2).distanceTo(r(3)), sch = k[c[0]].mp, ph = ((this.phase + (si ? .5 : 0) + .25) % 1 + 1) % 1; let vz = 0, hb = 0; if (eff > .02) { if (ph < gg.duty) vz = st * (.5 - ph / gg.duty); else { const q = (ph - gg.duty) / (1 - gg.duty); vz = st * (weich(0, 1, q) - .5); hb = Math.sin(q * PI) * this.H * .16; } }
      a1.set(sch.x + S * (la + lb) * .32, hb - this.wzBoden(), sch.z + this.H * .1 + kl(vz, -this.H * .45, this.H * .45)); const kn = a3.set(S * .1, 1, -.22).normalize().multiplyScalar(lc).add(a1), d0 = a4.subVectors(kn, sch); let d = kl(d0.length(), Math.abs(la - lb) * 1.05 + 1e-4, (la + lb) * .995); d0.normalize(); const pol = a5.set(S * .55, .15, -1); pol.addScaledVector(d0, -pol.dot(d0)).normalize(); const ca = kl((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), sa = Math.sqrt(1 - ca * ca), el = (this._el ||= new V3()).copy(sch).addScaledVector(d0, ca * la).addScaledVector(pol, sa * la), hd = (this._hd ||= new V3()).copy(sch).addScaledVector(d0, d), bo = (this._bo ||= new V3()).copy(a1);
      this.richte(c[0], (this._r ||= new V3()).subVectors(el, sch), g); this.richte(c[1], this._r.subVectors(hd, el), g); this.richte(c[2], this._r.subVectors(bo, hd), g); const F = [[S * .22, .8, -.55], [S * .1, .5, -.85], [S * .02, .12, -1]]; for (let i = 3; i < c.length; i++) this.richte(c[i], this._r.set(...F[Math.min(2, i - 3)]), g); }); }
  wzBoden() { return 0; }

  // ---------- Wasser ----------
  schwimmBasis(dt, p, hz) { const w = this.w, m = kl(w.v / this.art.lauf); this.sp = (this.sp || 0) + dt * TAU * hz * mix(.55, 2.6, m); this.kraft = mix(.4, 1, m); this.wz.y += p.hoch; this.wz.z += p.vor; return this.sp; }
  fisch(dt, p) {
    const w = this.w, L = this.art.laenge, f = this.schwimmBasis(dt, p, kl(.9 / Math.sqrt(L), .28, 2.2)), K = this.kraft, lang = this.art.id === 'mosasaurus' ? 1.25 : 1;
    this.dreh(0, -w.steig * .8 + p.nick, Math.sin(f) * .05 * K + p.gier, kl(-w.w * .45, -.5, .5) + p.roll);
    const fr = this.fr, fs = this.fs, fh = this.fhs; this.rumpf.slice(1).forEach((r, i) => this.dreh(r, 0, (-Math.sin(f + .6 + i * fr * .5) * .05 * K + w.w * .07) * fr, 0)); this.hals.forEach((r, i) => this.dreh(r, Math.sin(f * .5 - i * fh) * .05 * fh, (w.w * .1 + Math.sin(f * .5 - i * fh) * .06) * fh, 0));
    const n = this.schwanz.length; let l = kl(w.w, -1.5, 1.5); for (let i = 0; i < n; i++) { this.schwanzLag[i] = nah(this.schwanzLag[i], l, (6 - i * fs * .6) / fs, dt); l = this.schwanzLag[i]; this.dreh(this.schwanz[i], 0, (Math.sin(f - (i + 1) * fs * .75 * lang) * mix(.07, .3, (i + 1) / n) * K + l * .1) * fs + p.sy * .4 / n, 0); }
    this.flosse(this.fv, (S, i) => [Math.sin(f * .5 + (this.art.quaste ? S * PI / 2 : 0) - i * .6) * .16 * (i ? .6 : 1), 0, S * (Math.sin(f * .5 + (this.art.quaste ? S * PI / 2 : .4) - i * .6) * (this.art.quaste ? .4 : .13) - w.w * S * .12)]);
    this.flosse(this.fh, (S, i) => [Math.sin(f * .5 + (this.art.quaste ? -S * PI / 2 : 1) - i * .6) * .16, 0, S * Math.sin(f * .5 + (this.art.quaste ? -S * PI / 2 : 1.2) - i * .6) * (this.art.quaste ? .35 : .12)]); this.fk();
  }
  flosse(paar, fn) { paar.forEach((c, si) => c.forEach((ix, i) => this.dreh(ix, ...fn(si ? -1 : 1, i)))); }
  wal(dt, p) {
    const w = this.w, L = this.art.laenge, f = this.schwimmBasis(dt, p, kl(.85 / Math.sqrt(L), .2, .8)), K = this.kraft; this.dreh(0, -w.steig * .8 + p.nick + Math.sin(f) * .045 * K, p.gier, kl(-w.w * .5, -.5, .5) + p.roll);
    const fr = this.fr, fs = this.fs; this.rumpf.slice(1).forEach((r, i) => this.dreh(r, -Math.sin(f + .7 + i * fr * .4) * .045 * K * fr, w.w * .06 * fr, 0)); const n = this.schwanz.length; for (let i = 0; i < n; i++) { const l = this.schwanzLag[i] = nah(this.schwanzLag[i], i ? this.schwanzLag[i - 1] : kl(w.w, -1.5, 1.5), 5 / fs, dt); const u = (i + 1) / n; this.dreh(this.schwanz[i], -Math.sin(f - (i + 1) * fs * .62) * (mix(.06, .25, u) + .2 * weich(.72, 1, u)) * K * fs, l * .08 * fs + p.sy * .3 / n, 0); }
    this.flosse(this.fv, (S, i) => [Math.sin(f * .5 - i * .5) * .1, 0, S * Math.sin(f * .5 - i * .6) * .16 - w.w * .1]); this.fk();
  }
  paddel(dt, p) { // vier Flossen "fliegen" wie bei Meeresschildkröten, hinten versetzt
    const w = this.w, f = this.schwimmBasis(dt, p, kl(.7 / Math.sqrt(this.art.laenge), .25, .7)), K = this.kraft; this.wz.y += Math.sin(f) * .012 * this.art.laenge * K; this.dreh(0, -w.steig * .8 + p.nick - Math.cos(f) * .03 * K, p.gier, kl(-w.w * .5, -.5, .5) + p.roll);
    const schlag = (vz) => (S, i) => [(i === 0 ? Math.cos(f - vz) * .38 : .08 * Math.cos(f - vz - .5)) * K, S * -.12 * Math.sin(f - vz) * K * (i ? 0 : 1), S * Math.sin(f - vz - i * .55) * [.42, .22, .16, .1][i] * K - w.w * .08]; this.flosse(this.fv, schlag(0)); this.flosse(this.fh, schlag(1.9));
    const n = this.schwanz.length, wl = this.art.id === 'pistosaurus' ? .16 : .05; for (let i = 0; i < n; i++) { const l = this.schwanzLag[i] = nah(this.schwanzLag[i], i ? this.schwanzLag[i - 1] : kl(w.w, -1.5, 1.5), 4 / this.fs, dt); this.dreh(this.schwanz[i], 0, (Math.sin(f - i * this.fs * .7) * wl * K + l * .1) * this.fs, 0); } this.rumpf.slice(1).forEach((r, i) => this.dreh(r, Math.sin(f - 1 - i * this.fr * .5) * .02 * K * this.fr, w.w * .06 * this.fr, 0)); this.fk();
  }
  ammonit(dt, p) { // Rückstoß: gefüllter Trichter presst Wasser aus, Gehäuse voran
    const w = this.w, m = kl(w.v / this.art.lauf); this.sp = (this.sp || 0) + dt * mix(.45, 1.5, m); const u = this.sp % 1, st = Math.exp(-u * 4.5); this.puls = st; this.wz.y += Math.sin(this.zeit * 1.1) * this.art.laenge * .03 + p.hoch; this.dreh(0, -st * .13 + Math.sin(this.zeit * .8) * .05 + p.nick + w.steig * .3, p.gier, kl(w.w * .3, -.3, .3) + p.roll + Math.sin(this.zeit * .6) * .03);
    const ft = this.ft; this.ruessel.forEach((r, i) => this.dreh(r, Math.sin(this.zeit * 2.1 - i * ft * .9) * .16 * (1 - st * .6) * ft, (Math.sin(this.zeit * 1.7 - i * ft * .8) * .2 * (1 - st * .6) - w.w * .1) * ft, 0)); this.fk();
  }
  assel(dt, p) { const w = this.w, m = kl(w.v / this.art.geh); this.sp = (this.sp || 0) + dt * mix(.4, 13, m); const f = this.sp; this.wz.y += Math.abs(Math.sin(f)) * this.art.laenge * .006 * m + p.hoch; this.dreh(0, p.nick, Math.sin(f * .5) * .03 * m + p.gier, p.roll + Math.sin(f) * .012 * m);
    this.schwanz.forEach((r, i) => this.dreh(r, (Math.sin(this.zeit * 1.3 - i * this.fs * .6) * .05 + w.duck * .5) * this.fs, Math.sin(f * .5 - i * this.fs * .5) * .04 * m * this.fs, 0)); this.rumpf.slice(1).forEach(r => this.dreh(r, w.duck * .35 * this.fr, 0, 0)); this.dreh(this.kopf, w.duck * .3 + Math.sin(this.zeit * 2) * .03, w.w * .15, 0);
    this.flosse(this.fv, (S, i) => [Math.sin(f + S * PI / 2 - i * .4) * .12 * m, S * Math.cos(f + S * PI / 2) * .14 * m, 0]); this.flosse(this.fh, (S, i) => [Math.sin(f + 1.6 + S * PI / 2) * .12 * m, S * Math.cos(f + 1.6 + S * PI / 2) * .14 * m, 0]); this.fk(); }
  lappen(dt, p) { const w = this.w, f = this.schwimmBasis(dt, p, 1.3), K = this.kraft; this.wz.y += Math.sin(f * .5) * this.art.laenge * .02; this.dreh(0, -w.steig * .8 + p.nick + Math.sin(f) * .05 * K, p.gier, kl(-w.w * .4, -.4, .4) + p.roll);
    const fr = this.fr, fs = this.fs, ft = this.ft; this.rumpf.slice(1).forEach((r, i) => this.dreh(r, -Math.sin(f + i * fr) * .06 * K * fr, w.w * .08 * fr, 0)); this.schwanz.forEach((r, i) => this.dreh(r, -Math.sin(f - (i + 1) * fs * .9) * .13 * K * fs, w.w * .06 * fs, 0)); this.ruessel.forEach((r, i) => this.dreh(r, (Math.sin(this.zeit * 1.6 - i * ft * .7) * .13 + this.w.reich * .22) * ft, (Math.sin(this.zeit * 1.2 - i * ft * .6) * .16 + w.w * .08) * ft, 0));
    this.flosse(this.fv, (S, i) => [0, 0, S * Math.sin(f - i * .5) * .32 * K]); this.flosse(this.fh, (S, i) => [0, 0, S * Math.sin(f - 2 - i * .5) * .32 * K]); this.fk(); }
  kopfUndMaul(dt, p, z) { const w = this.w; w.reich = nah(w.reich, z.reich ? 1 : 0, 4, dt); if (z.reich) this.reichZiel.copy(z.reich);
    let by = 0, bx = 0; if (z.blick || z.reich) { this.zuModell(z.reich || z.blick, a1).sub(this.k[this.kopf].mp); by = kl(Math.atan2(a1.x, a1.z), -.8, .8); bx = kl(-Math.atan2(a1.y, Math.hypot(a1.x, a1.z)), -.5, .5); if (Math.abs(Math.atan2(a1.x, a1.z)) > 2) by = bx = 0; } w.by = nah(w.by, by, 3, dt); w.bx = nah(w.bx, bx, 3, dt);
    const n = this.hals.length, st = this.typ === 'fisch' || this.typ === 'wal' ? .35 : .9; this.hals.forEach((h, i) => this.dreh(h, (w.bx * .7 + p.halsN) / n + Math.sin(this.zeit * .9 - i * this.fhs * .6) * .03 * this.fhs, (w.by * .8 + w.w * .5 + p.halsG) / n + Math.sin(this.zeit * .7 - i * this.fhs * .5) * .045 * this.fhs, 0)); if (this.typ !== 'ammonit') this.dreh(this.kopf, w.bx * .3 * st + p.kopfN + (n ? 0 : p.halsN * .4), w.by * .3 * st + p.kopfG, p.kopfR); this.fk(); if (w.reich > .01 && n > 2) this.greife(w.reich); this.kieferHaltung(p); this.clipA ||= 0; }
}
