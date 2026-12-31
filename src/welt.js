// Lebendige Welt: Tiere mit Bedürfnissen (Neugier, Hunger, Angst, Herde, Rudel). Einheit: Meter im Weltmaßstab.
import * as THREE from 'three';
import { Bewegung, kl, mix, weich } from './bewegung.js';
import { tierModell, raeumeTier } from './laden.js';
import { TIER, jagt } from './daten/tiere.js';
import { spiel, ruf } from './klang.js';
import { Partikel } from './partikel.js';
import { waehle, tue, tueWasser, rupfe, deckung, springt, versteckt, bodennah, weicheAus } from './verhalten.js';
import { trenne, vorsicht, lies, paar, ragt, niedrig } from './koerper.js';
import { Kleintiere } from './kleintiere.js';
import { futterModell, speerModell, ladeFutter, futterMass } from './futter.js';
const V = THREE.Vector3,
  PI = Math.PI,
  zuf = (a, b) => a + Math.random() * (b - a),
  t1 = new V(),
  t2 = new V(),
  t3 = new V();
const winkel = a => {
  a %= 2 * PI;
  return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a;
};
// Nach einer Jagd ruht der Jäger so viel länger, damit die Welt nicht nur aus Hetzen besteht
const PAUSE = 1.8;
export const FUTTER = { fleisch: 'Fleisch', pflanze: 'Pflanzen', fisch: 'Fisch' };
export const mag = (a, f) => a.kost === 'alles' || (a.kost === 'pflanzen' ? f === 'pflanze' : f !== 'pflanze');

// Umfang in Blickrichtung: vorn zählen Kopf, Hörner und Stoßzähne mit
const weite = (o, p) => {
  const c = Math.cos(winkel(Math.atan2(p.x - o.pos.x, p.z - o.pos.z) - o.gier));
  return c > 0 ? mix(o.r, Math.max(o.r, o.maulZ), c * c) : o.r;
};

// Abstand von der Körpermitte bis zur Haut in Richtung p: lang nach vorn und hinten, schmal zur Seite
const rand = (o, p) => {
  const w = Math.atan2(p.x - o.pos.x, p.z - o.pos.z) - o.gier,
    c = Math.cos(w) / 0.34,
    s = Math.sin(w) / (o.art.art === 'mensch' ? 0.2 : 0.11);
  return o.L / Math.sqrt(c * c + s * s);
};

// Lebt am Ufer: watet, schwimmt und liegt gern im Wasser
export const amphibisch = a => !!a.auchWasser || /^(spinosaurus|baryonyx|titanoboa)/.test(a.id);
// Wie viele zusammen leben: [Erwachsene, Junge]. Je mehr Arten gewählt sind, desto kleiner die Gruppe
export const trupp = (a, arten = 1) => {
  if (!a.herde && !a.rudel) return [1, 0];
  const jung = a.art === 'mensch' || a.art === 'ammonit' || a.raum === 'luft' ? 0 : 1;
  if (a.art === 'mensch') return [arten > 3 ? 1 : 3, 0];
  if (a.rudel) return arten < 3 ? [5, 2] : [5, 0];
  if (arten === 1) return [a.laenge > 18 ? 3 : 4, jung * 2];
  if (arten === 2) return [a.laenge > 18 ? 2 : 3, jung * 2];
  return arten < 5 ? [2, jung] : [1, jung];
};

// Beute, die von selbst dazukommt: ein kleiner Trupp, damit der Jäger die Hauptfigur bleibt
const beuteTrupp = a => (a.herde ? (a.raum === 'wasser' ? [3, 0] : [2, a.laenge < 10 ? 1 : 0]) : [1, 0]);

class Wesen {
  constructor(welt, art, modell, s, jung) {
    this.jung = !!jung;
    this.welt = welt;
    this.art = art;
    this.s = s;
    this.obj = modell.szene;
    this.obj.scale.setScalar(s);
    this.bw = new Bewegung(modell.szene, modell.clips, art);
    this.L = art.laenge * s;
    this.r = this.L * (art.art === 'mensch' ? 0.3 : art.raum === 'luft' ? 0.16 : 0.24);
    this.reichZ = Math.max(0.02, this.bw.reichZ * s); // so weit vorn frisst es vom Boden
    this.maulZ = Math.max(0.02, this.bw.k[this.bw.kopfTip ?? this.bw.kopf].r.z * s);
    this.pos = new V();
    this.gier = zuf(0, 6);
    this.v = 0;
    this.w = 0;
    this.vy = 0;
    this.z = { v: 0, w: 0 };
    this.zustand = 'frei';
    this.t = 0;
    this.denk = zuf(0, 0.5);
    this.ziel = new V();
    this.hunger = zuf(0.35, 0.7);
    this.kraft = 3;
    this.angst = 0;
    this.sperr = 0;
    this.satt = 0;
    this.luft = art.raum === 'luft' ? 1 : 0;
    this.nerv = 0;
    this.ruhe = 0;
    this.vor = t1.clone();
    const R = welt.R;
    // Junge haben kürzere Beine und müssen für dasselbe Tempo öfter treten
    this.vg = Math.min(art.geh * (jung ? 0.85 : s), R * 0.12);
    this.vl = Math.min(art.lauf * (jung ? 0.85 : s), R * 0.75 + 1);
    this.masse = art.masse * (jung ? s * s * s : 1);
    // Die großen Langhälse: ruhiger Schritt, nie im Laufschritt, alles braucht Anlauf
    this.traege = this.masse > 9000 ? mix(0.55, 0.32, kl((this.masse - 9000) / 40000)) : this.masse > 3500 ? 0.8 : this.masse < 100 ? 1.35 : 1;
    if (this.masse > 9000) {
      this.vg *= 0.74;
      this.vl *= 0.72;
    }
    this.amph = amphibisch(art);
    this.h = this.bw.H * s;
    this.schwebT = this.h * (art.art === 'spreiz' ? 1.18 : this.amph ? 0.68 : 0.85); // ab dieser Tiefe schwimmt es
    this.watet = this.amph ? 1e9 : this.h * 0.8; // tieferes Wasser meidet es
    this.yo = this.neig = 0;
    if (jung) this.bw.k[this.bw.kopf].b.scale.setScalar(1.16);
    if (art.raum === 'luft') {
      this.phase = 'flug';
      this.flugT = zuf(6, 14);
      this.fv = Math.min(art.flugv * s, R * 0.55);
      this.hoch = kl(this.L * 0.8, R * 0.16, R * 0.5) * zuf(0.85, 1.2);
    }
    this.wmax = kl(2.6 / Math.sqrt(Math.max(this.L, 0.1)), 0.55, 5) * (art.raum === 'wasser' ? 1.2 : 1) * (this.traege < 0.6 ? 0.6 : this.traege > 1 ? 1.2 : 1);
    if (art.art === 'mensch') {
      this.wmax = 4;
      this.speer = speerModell();
      this.bw.k[this.bw.arme[1].at(-1)].b.add(this.speer);
      this.speer.position.set(-0.03, -0.08, 0.03);
      this.speerDa = true;
    }
    if (art.raum === 'wasser') {
      this.boden = art.art === 'assel';
    }
    this.schub = new V();
    this.obj.userData.wesen = this;
  }
  nenn() {
    return this.jung ? `Junges: ${this.art.name}` : this.art.name;
  }
  get amBoden() {
    return this.art.raum === 'land' || this.phase === 'boden';
  }
  setzen(p, g) {
    this.pos.copy(p);
    if (g !== undefined) this.gier = g;
    this.bw.setze(t1.copy(p).setY(0).divideScalar(this.s), this.gier);
    this.neuesZiel();
    this.stelle(0);
  }
  // Gerechnet wird auf ebenem Grund; erst hier kommt das Gelände dazu: Höhe unter Vorder- und Hinterbeinen, im tiefen Wasser treibt der Körper
  stelle(dt) {
    const W = this.welt,
      o = this.obj;
    let y = 0,
      n = 0;
    this.tiefe = 0;
    if (W.meer && this.boden) {
      const S = Math.sin(this.gier) * this.L * 0.3,
        C = Math.cos(this.gier) * this.L * 0.3,
        v = W.meer.hoehe(this.pos.x + S, this.pos.z + C),
        h = W.meer.hoehe(this.pos.x - S, this.pos.z - C);
      y = (v + h) / 2;
      n = Math.atan2(v - h, this.L * 0.6);
    }
    if (W.gelaende && this.art.raum !== 'wasser') {
      const S = Math.sin(this.gier),
        C = Math.cos(this.gier),
        l = this.L * 0.17,
        an = 1 - (this.luft || 0),
        f = q => Math.max(W.grund(this.pos.x + S * q, this.pos.z + C * q), W.spiegel - this.schwebT),
        v = f(l),
        h = f(-l);
      y = ((v + h) / 2) * an;
      n = Math.atan2(v - h, 2 * l) * an;
      if (an > 0.5) this.tiefe = W.tiefe(this.pos.x, this.pos.z);
    }
    const k = dt ? 1 - Math.exp(-10 * dt) : 1;
    this.yo += (y - this.yo) * k;
    this.neig += (n - this.neig) * k;
    o.position.copy(this.pos);
    o.position.y += this.yo + (this.sprungH || 0);
    o.rotation.set(-this.neig, this.gier, 0, 'YXZ');
  }
  // Absprung: in die Hocke, hoch, Beine anziehen, federnd landen
  springe(dauer = 0.5, hoch = this.h * 0.6) {
    if (this.sprung || this.schwimmt || !springt(this)) return false;
    this.sprung = { t: 0, dauer: Math.max(dauer, 2 * Math.sqrt((2 * hoch) / 9.81) * 0.8), hoch };
    return true;
  }
  federn(dt) {
    const s = this.sprung;
    if (!s) return;
    s.t += dt;
    const u = s.t / s.dauer,
      z = this.z;
    if (u >= 1.25 || !this.amBoden) {
      this.sprung = null;
      this.sprungH = 0;
      z.sprung = null;
      return;
    }
    const f = kl(u);
    this.sprungH = 4 * f * (1 - f) * s.hoch;
    z.sprung = (this._spr ||= {});
    z.sprung.luft = weich(0, 0.18, f) * (1 - weich(0.8, 1, f));
    z.sprung.vor = weich(0.45, 0.85, f);
    z.sprung.federn = u > 0.95 ? Math.sin(kl((u - 0.95) / 0.3) * PI) : 0;
    if (u > 1 && !s.da) {
      s.da = 1;
      if (this.welt.staub) this.welt.puff(t1.copy(this.pos).setY(0.01), 'staub', 4, this.L * 0.03);
    }
  }
  get schwimmt() {
    return this.tiefe > this.schwebT;
  }
  // Ist die Stelle erreichbar? Kein Fels, nicht zu tief
  gut(x, z) {
    const W = this.welt;
    if (this.art.raum === 'wasser') return W.hindernisse.every(h => h.o > W.H * 0.7 ? Math.hypot(h.x - x, h.z - z) > h.r + this.L * 0.3 : true);
    return W.tiefe(x, z) < this.watet && W.hindernisse.every(h => niedrig(this, h) || Math.hypot(h.x - x, h.z - z) > h.r + this.L * 0.2);
  }
  neuesZiel() {
    const W = this.welt,
      nass = this.amph && W.gelaende && Math.random() < 0.6;
    for (let i = 0; i < 14; i++) {
      const a = zuf(0, 2 * PI),
        r = Math.sqrt(Math.random()) * W.R * (W.ar && W.wesen.length === 1 ? 0.3 : 0.8);
      this.ziel.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      // Mitglieder einer Gruppe bleiben beieinander
      const L = this.mutter || (this.leit !== this && this.leit);
      if (L) this.ziel.multiplyScalar((L.L * (this.jung ? 1 : 2.4)) / W.R).add(L.pos);
      if (this.gut(this.ziel.x, this.ziel.z) && (!nass || W.tiefe(this.ziel.x, this.ziel.z) > this.h * 0.3)) break;
    }
    if (this.art.raum === 'wasser') {
      // über dem Grund und über dem Riff, das dort steht
      let g = W.meer ? W.meer.hoehe(this.ziel.x, this.ziel.z) : 0;
      if (!this.boden) for (const h of W.hindernisse) if (Math.hypot(h.x - this.ziel.x, h.z - this.ziel.z) < h.r + this.L * 0.25) g = Math.max(g, h.o);
      this.ziel.y = this.boden ? 0 : bodennah(this.art) ? g + this.L * zuf(0.12, 0.7) : Math.max(g + this.L * 0.25, zuf(W.H * 0.15, W.H * 0.9));
    }
  }
  laut(l = 1) {
    const d = this.pos.distanceTo(this.welt.ohr) / (this.welt.R * 1.2);
    return (l / (1 + d * d)) * kl(0.45 + this.L * 0.06, 0.45, 1);
  }
  seite() {
    return this.welt.seite(this.pos);
  }
  rufe(l = 1) {
    ruf(this.art, this.laut(l), this.seite());
  }
  aktion(n, d, o) {
    if (this.bw.aktion && this.bw.aktion.t < 0.3) return;
    this.bw.spiele(n, d, o);
    this.sperr = d * 0.85;
  }
  bruell(d = 2.3) {
    this.aktion(this.art.kost === 'pflanzen' || this.L < 1.5 ? 'ruf' : 'bruellen', d);
    this.rufe(1.1);
  }
  setze_(z, o) {
    if (this.zustand !== z) {
      this.zustand = z;
      this.versteck = undefined;
      this.pirsch = z === 'jagen' && this.art.raum === 'land' && !this.art.rudel;
      this.umweg = undefined;
      if (this.aufgabe) {
        if (this.aufgabe.t) this.aufgabe.t.jaeger = null;
        if (this.aufgabe.f) this.aufgabe.f.jaeger = null;
        this.aufgabe = null;
        this.oben_ = 0;
      }
      this.t = 0;
      this.biss = 0;
      this.fT = 0;
    }
    Object.assign(this, o);
  }
  kannJagen() {
    return this.art.kost !== 'pflanzen' && this.satt <= 0 && !this.jung;
  }

  denke() {
    const W = this.welt,
      a = this.art;
    if (this.sperr > 0 || this.phase === 'start' || this.phase === 'anflug') return;
    const wehrhaft = !this.jung && (a.wehr >= 3 || a.riese || a.art === 'mensch');
    let feind = null,
      fd = 1e9;
    for (const o of W.wesen) {
      if (o === this || this.jung || o.jung || !jagt(o.art, a)) continue;
      if (o.satt > 0 && o.opfer !== this) continue;
      if (a.raum === 'luft' && this.luft > 0.5) continue;
      const d = o.pos.distanceTo(this.pos) - o.r - this.r,
        jetzt = o.opfer === this && !o.pirsch && (o.zustand === 'jagen' || o.zustand === 'angriff');
      // Ein geduckter Jäger fällt erst auf, wenn er sehr nah ist oder jemand zufällig in seine Richtung schaut
      if (o.opfer === this && o.pirsch && d > (o.L + this.L) * 0.3) {
        const hin = Math.cos(Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z) - this.gier);
        if (Math.random() > (hin > 0.2 ? 0.05 : 0.012) * (this.grast ? 0.5 : 1.4)) continue;
      }
      const spuer = jetzt ? W.R : (o.L + this.L) * 0.35 + W.R * 0.08;
      if (d < spuer && d < fd) {
        fd = d;
        feind = o;
      }
    }
    // Junge machen nach, was die Mutter tut: Ist sie in Gefahr, bringen sie sich hinter ihr in Sicherheit
    if (this.mutter && (this.mutter.zustand === 'flucht' || this.mutter.zustand === 'wehren')) feind = this.mutter.feind;
    if (this.entkommen > 0 && !feind) this.entkommen = 0;
    if (feind) {
      if (wehrhaft && this.kraft > 0) {
        this.setze_('wehren', { feind });
        return;
      }
      if (this.zustand !== 'flucht') {
        this.aktion('erschreck', 0.5);
        this.rufe(0.8);
        // Einer erschrickt, die ganze Herde rennt los
        if (this.leit)
          for (const o of W.wesen)
            if (o.leit === this.leit && o !== this && !o.jung && o.zustand === 'frei')
              W.spaeter(zuf(0.15, 0.7), () => {
                if (o.zustand === 'frei' && o.amBoden) o.setze_('flucht', { feind, angst: 1 });
              });
      }
      this.setze_('flucht', { feind });
      return;
    }
    if (this.zustand === 'flucht' && this.t < 2.5) return;
    if (this.angst > 0.4 && this.zustand === 'flucht') return;
    // Futter
    if (this.zustand !== 'futter' || !this.happen || this.happen.weg) {
      let best = null,
        bd = 1e9;
      for (const f of W.futter) {
        if (f.weg || !f.liegt || (f.wer && f.wer !== this && f.wer.zustand === 'futter' && f.wer.happen === f && !jagt(a, f.wer.art)) || !mag(a, f.art) || W.tiefe(f.pos.x, f.pos.z) > this.watet) continue;
        const d = f.pos.distanceTo(this.pos) - this.r;
        // Wer aus der Gruppe am nächsten steht, holt es sich
        if (this.leit && !f.wer && W.wesen.some(o => o.leit === this.leit && o !== this && o.zustand === 'frei' && !(o.sperr > 0) && o.pos.distanceTo(f.pos) < (d + this.r) * 0.75)) continue;
        if (d < bd) {
          bd = d;
          best = f;
        }
      }
      if (best) {
        this.happen = best;
        best.wer = this;
        this.setze_('futter');
        return;
      }
      if (this.zustand === 'futter') this.setze_('frei');
    } else return;
    if (this.zustand === 'komm') return;
    // Jagd
    if (this.kannJagen() && this.hunger > 0.5) {
      let best = null,
        bd = 1e9;
      if (a.rudel) best = W.wesen.find(o => o.art === a && o.opfer && !o.opfer.entkommen && o.zustand !== 'frei')?.opfer || null;
      if (!best)
        for (const o of W.wesen) {
          if (o.jung || !jagt(a, o.art) || o.tiefe > this.watet || o.entkommen > 0 || (o.luft > 0.5 && a.raum === 'land')) continue;
          const d = o.pos.distanceTo(this.pos) * (o.art.wehr >= 3 ? 1.8 : 1);
          if (d < bd) {
            bd = d;
            best = o;
          }
        }
      if (best) {
        if (this.zustand !== 'jagen' && this.zustand !== 'angriff') {
          if (!a.rudel || !W.wesen.some(o => o !== this && o.art === a && o.opfer === best))
            W.melde(a.rudel ? `Das ${a.name}-Rudel jagt: ${best.nenn()}` : `${this.nenn()} jagt: ${best.nenn()}`);
          if (Math.random() < 0.7 && !a.rudel && a.art !== 'mensch' && a.raum !== 'land') this.bruell(1.8);
        }
        this.setze_('jagen', { opfer: best });
        return;
      }
    }
    if (this.zustand === 'jagen' || this.zustand === 'angriff' || this.zustand === 'wehren') {
      this.setze_('frei');
      this.opfer = null;
      this.neuesZiel();
      return;
    }
    // freies Verhalten
    if (this.zustand === 'frei') {
      if (this.t > this.dauer || !this.dauer) {
        this.t = 0;
        const u = Math.random();
        this.grast = null;
        this.eilt = 0;
        this.liegt = 0;
        const L = this.leit !== this && this.leit;
        this.aufgabe = L && L.unterwegs ? null : waehle(this);
        if (this.aufgabe) {
          this.ruhe = 0;
          this.dauer = this.aufgabe.dauer + 4;
        } else if (L && a.raum === 'land' && L.unterwegs) {
          // Die Herde zieht weiter: mitgehen
          this.ruhe = 0;
          this.eilt = L.eilt;
          this.dauer = zuf(1.5, 3);
        } else if (this.jung && u < 0.42) {
          // Junge toben um ihre Mutter
          this.neuesZiel();
          this.ruhe = 0;
          this.eilt = this.tobt = 1;
          this.dauer = zuf(2, 4);
          if (u < 0.12) this.rufe(0.5);
        } else if (a.kost === 'pflanzen' && W.weide.length && u < (this.leit === this ? 0.42 : 0.62) && a.raum === 'land') {
          let b = null,
            bd = 1e9;
          const oben = (this.bw.H + this.bw.halsL * 0.75) * this.s;
          for (const p of W.weide) {
            // Hochfresser langen in die Krone, so weit der Hals reicht
            const hoch = a.hochfresser || (a.riese && !a.horn);
            if (p.y > oben * (hoch ? 2 : 1)) continue;
            const y = Math.min(p.y, oben * 0.86),
              d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z) + zuf(0, W.R * (L ? 0.15 : 0.5)) - (hoch ? y * (a.hochfresser ? 6 : 2) : 0);
            if (d < bd) {
              bd = d;
              b = p.y > y ? p.clone().setY(y) : p;
            }
          }
          this.grast = b;
          this.dauer = zuf(14, 24) + (b ? Math.max(0, Math.hypot(b.x - this.pos.x, b.z - this.pos.z) - this.reichZ) / this.vg : 0); // erst hin, dann in Ruhe fressen
          this.ruhe = 0;
        } else if (a.raum === 'wasser') {
          this.neuesZiel();
          this.ruhe = 0;
          this.dauer = zuf(5, 11);
        } else if (u < (this.leit === this ? 0.66 : 0.72)) {
          this.neuesZiel();
          this.ruhe = 0;
          this.dauer = this.leit === this ? zuf(8, 15) : zuf(5, 10);
        } else if (u < (this.leit === this ? 0.9 : 0.84) && a.art !== 'mensch' && !L && this.masse < 9000) {
          this.neuesZiel();
          for (let i = 0; i < 8; i++) {
            this.ziel.multiplyScalar(-1 * Math.sign(this.ziel.dot(this.pos) || 1)).setLength(W.R * zuf(0.6, 0.82));
            if (this.gut(this.ziel.x, this.ziel.z)) break;
            this.neuesZiel();
          }
          this.ruhe = 0;
          this.eilt = 1;
          this.dauer = zuf(4, 8);
          if (Math.random() < 0.4) this.rufe(0.6); // Lauflust: quer über die Lichtung rennen, Artgenossen rennen mit
          if (this.leit)
            for (const o of W.wesen)
              if (o !== this && o.leit === this.leit && o.zustand === 'frei')
                Object.assign(o, { eilt: 1, ruhe: 0, grast: null, t: 0, dauer: this.dauer, liegt: 0 });
        } else {
          this.ruhe = 1;
          this.dauer = zuf(3, 6.5);
          this.vertreib();
        }
        if (a.raum === 'wasser' && Math.random() < 0.15) this.rufe(0.6);
      }
    }
  }
  vertreib() {
    // Was Tiere tun, wenn gerade nichts los ist – passend zum Körperbau
    const a = this.art,
      vier = this.bw.vierbein,
      L = [
        ['umsehen', 3.2, 3],
        ['schnuppern', 2.6, 3],
        ['schuetteln', 1.1, 2],
        ['strecken', 3, 2],
        ['liegen', 0, a.art === 'mensch' ? 0 : 2],
      ];
    if (a.art === 'mensch') return this.aktion(['umsehen', 'schnuppern'][(Math.random() * 2) | 0], 2.6);
    if (
      a.art === 'vogel' ||
      ['dodo', 'moa'].includes(
        a.id.split('_')[0]
      ) ||
      a.art === 'flug'
    )
      L.push(['putzen', 3.2, 4]);
    if (!vier && a.masse < 60 && !['flug', 'vogel'].includes(a.art)) L.push(['kratzen', 2.2, 2]); // mit dem Hinterfuß am Kopf: nur kleine, gelenkige Tiere
    if (vier && (a.horn || a.hieb)) L.push(['scharren', 2.4, 3]);
    if (a.riese && vier && !a.horn) L.push(['aufrichten', 5.5, 2]);
    L.push(['ruf', 2, 2]);
    let u = Math.random() * L.reduce((x, y) => x + y[2], 0);
    const [n, d] = L.find(x => (u -= x[2]) <= 0) || L[0];
    if (n === 'ruf') this.bruell(2);
    else if (n === 'liegen') {
      this.liegt = 1;
      this.dauer = zuf(9, 16);
    } else {
      this.aktion(n, d, { seite: Math.random() < 0.5 ? 1 : -1 });
      if (n === 'scharren' && this.welt.staub)
        for (let k = 0; k < 4; k++)
          this.welt.spaeter(0.4 + k * 0.5, () =>
            this.welt.puff(
              this.bw.k[this.bw.beine[2]?.c[3] ?? 0].mp
                .clone()
                .multiplyScalar(this.s)
                .applyAxisAngle(t2.set(0, 1, 0), this.gier)
                .add(this.pos),
              'staub',
              3,
              this.L * 0.02
            )
          );
    }
  }
  treffer(von, stark = 1) {
    this.kraft -= stark;
    const seite = Math.sign(winkel(Math.atan2(von.pos.x - this.pos.x, von.pos.z - this.pos.z) - this.gier)) || 1;
    this.bw.spiele('treffer', mix(0.75, 1.15, this.bw.schwer), { seite });
    // Der Stoß schiebt den Getroffenen ein Stück weg, den Leichteren weiter
    const wucht = this.L * 0.5 * Math.sqrt(von.art.masse / (von.art.masse + this.art.masse)) * stark,
      wohin = t1.copy(this.pos).sub(von.pos).setY(0).normalize();
    this.schub.addScaledVector(wohin, wucht);
    this.rufe(0.9);
    this.welt.puff(
      this.bw.kopfPos
        .clone()
        .multiplyScalar(this.s)
        .setY(this.pos.y + this.L * 0.2),
      'stern',
      7,
      this.L * 0.1
    );
    if (this.kraft <= 0) {
      if (jagt(von.art, this.art) && von.opfer === this) {
        this.entkommen = 14;
        this.setze_('flucht', { feind: von });
        von.satt = PAUSE * (von.art.rudel ? 16 : 22);
        von.hunger = 0;
        von.opfer = null;
        von.setze_('frei', { dauer: 3, ruhe: 1 });
        if (!von.art.rudel || !this.welt.wesen.some(o => o !== von && o.art === von.art && o.satt > 15)) {
          von.bruell();
          this.welt.melde(`${this.nenn()} reißt sich los und entkommt!`);
        }
        if (von.art.rudel)
          for (const o of this.welt.wesen)
            if (o.art === von.art) {
              o.satt = PAUSE * 16;
              o.hunger = 0;
              o.opfer = null;
              o.setze_('frei', { dauer: 3 });
            }
      } else {
        this.satt = PAUSE * 26;
        this.opfer = null;
        this.hunger = 0;
        this.setze_('flucht', { feind: von });
        this.welt.melde(`${von.nenn()} schlägt ${this.nenn()} in die Flucht!`);
      }
      this.kraft = 3;
    }
  }
  antippen(teil) {
    // Reaktion auf Berührung
    const a = this.art,
      W = this.welt;
    this.nerv++;
    clearTimeout(this._n);
    this._n = setTimeout(() => (this.nerv = 0), 6000);
    W.puff(t1.copy(this.pos).setY(this.pos.y + this.L * 0.22), 'funke', 9, this.L * 0.07);
    const n = this.nenn();
    if (a.art === 'mensch') {
      this.zuKamera = 3;
      this.aktion('jubel', 1.8);
      this.rufe();
      return `${n} winkt dir zu`;
    }
    if (teil === 'schwanz' && a.raum === 'land' && !a.starrschwanz) {
      this.aktion('schwanzhieb', 1.3, { seite: Math.random() < 0.5 ? 1 : -1 });
      spiel('schwanzhieb', { laut: this.laut(), hoehe: kl(1.5 - this.L * 0.05, 0.75, 1.6) });
      return `${n} schlägt mit dem Schwanz`;
    }
    if (this.nerv >= 3) {
      this.nerv = 0;
      if ((a.kost === 'pflanzen' && a.wehr < 3 && !a.riese) || this.L < 1.5 || a.raum === 'luft') {
        this.setze_('flucht', { feind: { pos: W.ohr.clone().setY(0), r: 0 } });
        this.rufe();
        this.angst = 1;
        return `${n} hat genug und haut ab!`;
      }
      this.zuKamera = 4;
      this.bruell(2.4);
      if (a.riese)
        setTimeout(() => {
          this.bw.spiele('stampfen', 1);
          spiel('schritt_gross', { laut: 1 });
        }, 1500);
      return `${n} wird sauer!`;
    }
    if (a.raum === 'wasser') {
      this.aktion(a.art === 'ammonit' || a.art === 'lappen' ? 'treffer' : 'erschreck', 0.6);
      this.angst = 1;
      spiel('schwall', { laut: this.laut(), hoehe: kl(1.6 - this.L * 0.05, 0.8, 1.7) });
      if (this.boden) {
        this.z.ducken = 1;
        this.duckT = 2;
        return `${n} rollt sich ein`;
      }
      this.neuesZiel();
      this.setze_('flucht', { feind: { pos: W.ohr.clone(), r: 0 }, t: 1 });
      return `${n} schießt davon`;
    }
    if (teil === 'kopf' && a.kost !== 'pflanzen') {
      this.zuKamera = 3;
      this.bruell(2.4);
      return `${n} brüllt dich an`;
    }
    if (teil === 'kopf') {
      this.zuKamera = 3;
      this.aktion('schnuppern', 2);
      this.rufe(0.7);
      return `${n} schnuppert an dir`;
    }
    this.zuKamera = 2;
    this.aktion('erschreck', 0.8);
    this.rufe(0.8);
    return `${n} erschrickt`;
  }

  update(dt) {
    const W = this.welt,
      a = this.art;
    this.t += dt;
    this.sperr -= dt;
    this.satt -= dt;
    this.angst = Math.max(0, this.angst - dt * 0.35);
    this.zuKamera = Math.max(0, (this.zuKamera || 0) - dt);
    this.hunger = Math.min(1, this.hunger + dt * 0.03);
    if (this.entkommen > 0) this.entkommen -= dt;
    if (this.kraft < 3) this.kraft += dt * 0.04;
    if (this.duckT > 0) this.duckT -= dt;
    else this.z.ducken = 0;
    this.denk -= dt;
    if (this.denk <= 0) {
      this.denk = zuf(0.18, 0.34);
      this.denke();
    }
    if (a.raum === 'luft') this.flieg(dt);
    else if (a.raum === 'wasser') this.schwimm(dt);
    else this.lauf(dt);
    const b = this.bw,
      z = this.z;
    b.pos.copy(this.pos).divideScalar(this.s);
    b.pos.y = 0;
    b.gier = this.gier;
    z.v = this.v / this.s;
    z.w = this.w;
    z.liegen = this.liegt && this.ruhe && this.zustand === 'frei' && !this.zuKamera && this.amBoden ? 1 : 0;
    z.flare = this.flare || 0;
    if (this.zustand !== 'frei') this.liegt = this.eilt = 0;
    z.angst = this.angst;
    if (z.blick)
      z.blick = (this._bl ||= new V())
        .copy(z.blick)
        .setY(z.blick.y - this.pos.y - this.yo + (z.blick === W.ohr ? 0 : W.oben(z.blick.x, z.blick.z)))
        .divideScalar(this.s);
    if (z.reich)
      z.reich = (this._rl ||= new V())
        .copy(z.reich)
        .setY(z.reich.y - this.pos.y - this.yo + W.oben(z.reich.x, z.reich.z) - (this.amBoden ? Math.sin(this.neig) * Math.hypot(z.reich.x - this.pos.x, z.reich.z - this.pos.z) : 0))
        .divideScalar(this.s);
    z.schwimmt = this.schwimmt;
    // Bodenhöhe unter dem Maul im Verhältnis zum Stand des Tiers (Schneewehen, Ufer, Hänge)
    z.vorBoden = 0;
    if (W.gelaende && this.amBoden) {
      const m = b.ruesselPos || b.maulPos, // Weltpunkt vom letzten Bild
        k = b.kopfPos,
        f = q => W.grund(q.x * this.s, q.z * this.s) - Math.sin(this.neig) * Math.hypot(q.x * this.s - this.pos.x, q.z * this.s - this.pos.z);
      z.vorBoden = kl(Math.max(f(m), f(k)) - this.yo, -this.h * 0.4, this.h * 0.6) / this.s;
    }
    this.federn(dt);
    b.update(dt, z);
    this.stelle(dt);
    const nass = this.tiefe > this.h * 0.06;
    if (nass) this.spritz(dt);
    for (const s of b.schritte) {
      const p = s.p.multiplyScalar(this.s);
      if (nass) {
        if (this.schwimmt) continue;
        W.puff(p.setY(0), 'gischt', kl(3 + this.v * 2, 3, 9) | 0, kl(this.h * 0.035, 0.008, 0.14));
        spiel('schwall', { laut: this.laut(kl(0.12 + this.v * 0.06, 0, 0.5)), hoehe: kl(1.7 - this.h * 0.25, 0.8, 1.8), pause: 0.35, seite: this.seite() });
        continue;
      }
      if (this.masse > 900) {
        spiel('schritt_gross', {
          laut: this.laut(kl(this.masse / 9000, 0.18, 0.9)),
          hoehe: kl(1.5 - Math.log10(this.masse) * 0.15, 0.7, 1.2),
          pause: 0.1,
          seite: this.seite(),
        });
        if (W.staub) W.puff(p.setY(this.pos.y + 0.035 * this.L), 'staub', this.masse > 4000 ? 5 : 3, this.L * 0.03);
      } else if (W.staub && this.v > this.vg * 2 && Math.random() < 0.6)
        W.puff(p.setY(this.pos.y + 0.02 * this.L), 'staub', 2, this.L * 0.022);
      if (this.masse <= 900 && this.masse > 8 && this.v > 0.3)
        spiel('schritt_klein', { laut: this.laut(0.22), hoehe: zuf(0.9, 1.2), pause: 0.16, seite: this.seite() });
    }
  }
  // Bugwelle und Spritzer beim Schwimmen und Waten
  spritz(dt) {
    if (Math.random() < dt * (this.v / Math.max(this.vl, 0.1)) * 14) {
      const S = Math.sin(this.gier),
        C = Math.cos(this.gier),
        q = this.L * zuf(-0.15, 0.24),
        b = this.L * zuf(-0.07, 0.07);
      this.welt.puff(t1.set(this.pos.x + S * q + C * b, 0, this.pos.z + C * q - S * b), 'gischt', 2, kl(this.h * 0.025, 0.006, 0.09));
    }
  }
  lenke(ziel, tempo, dt, halt = 0) {
    // mit Ausweichen und Randgrenze
    const W = this.welt,
      dx = t2.set(ziel.x - this.pos.x, 0, ziel.z - this.pos.z),
      d = dx.length();
    if (d > 1e-4) dx.divideScalar(d);
    tempo *= vorsicht(this, dx);
    for (const h of W.hindernisse) {
      if (niedrig(this, h)) continue;
      const ex = this.pos.x - h.x,
        ez = this.pos.z - h.z,
        e = Math.hypot(ex, ez) || 0.01,
        breit = this.L * 0.16,
        m = h.r + breit + this.L * 0.3 + this.v * 0.5;
      // Niedriges in vollem Lauf überspringen
      if (h.h < this.h * 0.75 && h.r < this.L * 0.45 && this.v > this.vg * 1.7 && springt(this)) {
        const vorn = -(ex * Math.sin(this.gier) + ez * Math.cos(this.gier)),
          seit = Math.abs(ex * Math.cos(this.gier) - ez * Math.sin(this.gier));
        if (this.sprung) continue;
        if (seit < h.r + breit && vorn > 0 && vorn < h.r + this.v * 0.16 + this.L * 0.25 && this.springe((h.r * 2 + this.L * 0.5) / this.v, h.h + this.h * 0.25)) continue;
      }
      if (e > m || Math.hypot(ziel.x - h.x, ziel.z - h.z) < h.r + breit * 0.6) continue;
      const vor = -(ex * dx.x + ez * dx.z) / e;
      if (vor < -0.2) continue;
      const s = Math.sign(-ez * dx.x + ex * dx.z) || 1,
        k = ((m - e) / (m - h.r)) * 2.2;
      dx.x += ((ex / e) * 0.7 - (ez / e) * s) * k;
      dx.z += ((ez / e) * 0.7 + (ex / e) * s) * k;
    }
    // Zu tiefes Wasser: am Ufer entlang ausweichen
    if (W.gelaende && !this.amph && !this.jung) {
      const l = this.L * 0.45 + this.v * 0.9,
        px = this.pos.x + dx.x * l,
        pz = this.pos.z + dx.z * l;
      if (W.tiefe(px, pz) > this.watet || W.tiefe(this.pos.x, this.pos.z) > this.watet) {
        const e = this.L * 0.3 + 0.1,
          u = (x, z) => W.gelaende.ufer(x, z);
        let gx = u(px + e, pz) - u(px - e, pz),
          gz = u(px, pz + e) - u(px, pz - e);
        const g = Math.hypot(gx, gz) || 1;
        dx.x += (gx / g) * 1.5;
        dx.z += (gz / g) * 1.5;
      }
    }
    const rr = Math.hypot(this.pos.x, this.pos.z),
      rm = W.R * (this.entkommen > 0 ? 1.15 : 1);
    if (rr > rm * 0.88) {
      const k = weich(rm * 0.88, rm * 1.05, rr) * 2.5;
      dx.x -= (this.pos.x / rr) * k;
      dx.z -= (this.pos.z / rr) * k;
    }
    const soll = Math.atan2(dx.x, dx.z),
      dg = winkel(soll - this.gier),
      nah = d < halt;
    let wz = kl(dg * 3.2, -this.wmax, this.wmax);
    if (nah) wz *= Math.abs(dg) > 0.12 ? 0.8 : 0.2;
    this.w += (wz - this.w) * (1 - Math.exp(-6 * this.traege * dt));
    const vz = nah
      ? 0
      : tempo * mix(1, 0.3, weich(0.5, 1.8, Math.abs(dg))) * (halt ? kl((d - halt) / (this.L * 0.25 + tempo * 0.4) + 0.15) : 1);
    this.v += (vz - this.v) * (1 - Math.exp(-(tempo > this.vg * 1.5 ? 2.6 : 3.5) * this.traege * dt));
    return { d, dg };
  }
  halt(dt, blick) {
    const dg = blick ? winkel(Math.atan2(blick.x - this.pos.x, blick.z - this.pos.z) - this.gier) : 0;
    const wz = blick && Math.abs(dg) > 0.35 ? kl(dg * 2, -this.wmax, this.wmax) * 0.7 : 0;
    this.w += (wz - this.w) * (1 - Math.exp(-5 * dt));
    this.v += (0 - this.v) * (1 - Math.exp(-5 * this.traege * dt));
    return dg;
  }
  bewege(dt) {
    this.gier += this.w * dt;
    this.pos.x += Math.sin(this.gier) * this.v * dt;
    this.pos.z += Math.cos(this.gier) * this.v * dt;
    this.pos.addScaledVector(this.schub, dt * 2.6);
    this.schub.multiplyScalar(Math.exp(-2.6 * dt));
  }

  fressen(dt, y0) {
    // gemeinsames Ende von "futter": Kopf hin, zubeißen, schlucken
    const f = this.happen,
      W = this.welt;
    this.z.reich = f.pos;
    this.fT = (this.fT || 0) + dt;
    const mp = t3.copy(this.bw.maulPos).multiplyScalar(this.s);
    mp.y += this.pos.y + this.yo - W.oben(f.pos.x, f.pos.z);
    if (!this.biss && (mp.distanceTo(f.pos) < this.L * 0.06 + 0.05 || this.fT > 1.5)) {
      this.biss = 1;
      this.fT = 0;
    }
    if (!this.biss) {
      this.z.maul = weich(0.2, 0.9, this.fT);
      return;
    }
    if (this.biss === 1) {
      this.z.maul = 0.2;
      f.pos.lerp(mp, 0.5);
      if (this.fT > 0.28) {
        this.biss = 2;
        f.weg = 1;
        this.happen = null;
        this.biss = 0;
        this.fT = 0;
        this.z.maul = 0;
        this.hunger = Math.max(0, this.hunger - 0.5);
        this.kraft = Math.min(3, this.kraft + 1);
        this.satt = Math.max(this.satt, 7);
        this.setze_('frei', { dauer: 2.2, ruhe: 1, grast: null });
        this.aktion(f.art === 'pflanze' ? 'kauen' : 'schlucken', 1.7);
        spiel(f.art === 'pflanze' ? 'kauen_pflanzen' : 'kauen', {
          laut: this.laut(0.9),
          hoehe: kl(1.5 - this.L * 0.06, 0.75, 1.5),
          seite: this.seite(),
        });
        W.puff(mp, f.art === 'pflanze' ? 'blatt' : 'herz', 6, this.L * 0.06);
        W.melde(`${this.nenn()} frisst: ${FUTTER[f.art]}`);
      }
    }
  }

  lauf(dt) {
    const W = this.welt,
      z = this.z,
      a = this.art;
    z.blick = null;
    z.reich = null;
    z.maul = 0;
    z.wasser = false;
    let Z = this.zustand;
    if (this.sperr > 0 && Z !== 'jagen' && Z !== 'wehren' && Z !== 'flucht') {
      this.halt(dt, this.zuKamera ? W.ohr : null);
      z.blick = this.zuKamera ? W.ohr : null;
      this.bewege(dt);
      return;
    }
    if (this.zuKamera > 0 && Z === 'frei') {
      this.halt(dt, W.ohr);
      z.blick = W.ohr;
      this.bewege(dt);
      return;
    }
    if (Z === 'futter' && (!this.happen || this.happen.weg)) {
      this.zustand = Z = 'frei';
      this.biss = 0;
    }
    if (Z === 'komm') {
      const r = this.lenke(
        this.ziel,
        this.pos.distanceTo(this.ziel) > this.L * 2.2 ? Math.max(this.vg * 2, this.vl * 0.7) : this.vg * 1.6,
        dt,
        this.L * 0.5
      );
      if (r.d < this.L * 0.55 || this.t > 9) {
        this.setze_('frei', { dauer: 4, ruhe: 1 });
        this.zuKamera = 4;
      }
    } else if (Z === 'futter') {
      const f = this.happen,
        steh = a.art === 'mensch' ? 0.5 * this.s : this.reichZ * (this.bw.halsL > this.bw.H * 1.6 ? 0.9 : 0.93),
        r = this.lenke(
          f.pos,
          this.pos.distanceTo(f.pos) > this.L * (this.traege < 0.6 ? 0.7 : 2) ? Math.max(this.vl * (this.traege < 0.6 ? 1 : 0.9), this.vg * 1.5) : Math.min(this.vl * 0.55, this.vg * 2.6),
          dt,
          steh
        );
      z.blick = f.pos;
      if (this.biss || (r.d < steh * 1.12 && Math.abs(r.dg) < 0.4))
        this.fressen(dt); // ein begonnener Biss geht immer zu Ende
      else {
        this.fT = 0;
        if (this.t > 16) {
          f.wer = null;
          this.setze_('frei');
        }
      }
    } else if (Z === 'flucht') {
      const f = this.feind;
      this.angst = Math.max(this.angst, 0.9);
      if (this.versteck === undefined) this.versteck = !this.mutter && f.pos !== W.ohr && versteckt(this) ? deckung(this, f.pos) : null;
      const vs = this.versteck,
        fa = Math.hypot(f.pos.x - this.pos.x, f.pos.z - this.pos.z);
      if (vs) {
        const e = Math.hypot(vs.x - this.pos.x, vs.z - this.pos.z);
        this.imVersteck = e < this.L * 0.45 ? (this.imVersteck || 0) + dt : 0;
        if (fa < (f.r || 0) + this.L * 1.3) this.versteck = null; // entdeckt: weiterrennen
        else if (this.imVersteck) {
          // flach an den Fels drücken und stillhalten
          this.halt(dt, f.pos);
          z.blick = t3.copy(f.pos).setY((f.L || 0) * 0.2).clone();
          z.ducken = 1;
          this.duckT = 0.4;
          if (this.imVersteck > 2.5 && f.opfer === this && !(this.entkommen > 0)) {
            this.entkommen = 22;
            W.melde(`${this.nenn()} versteckt sich vor ${f.nenn?.() || 'dem Jäger'}`);
          }
          if (this.imVersteck > 7) this.setze_('frei', { dauer: 0 });
          this.bewege(dt);
          return;
        } else {
          this.lenke(vs, this.vl, dt, this.L * 0.2);
          this.bewege(dt);
          return;
        }
      }
      t1.set(this.pos.x - f.pos.x, 0, this.pos.z - f.pos.z).normalize();
      const rr = Math.hypot(this.pos.x, this.pos.z);
      if (rr > W.R * 0.7) {
        const s = Math.sign(this.pos.x * t1.z - this.pos.z * t1.x) || 1;
        t2.set(-this.pos.z * -s, 0, this.pos.x * -s).normalize();
        t1.lerp(t2, weich(0.7, 1, rr / W.R)).normalize();
      }
      // Am Baum oder Fels festgelaufen: an ihm entlang weiter, statt dagegenzudrücken
      if (this.klemmt > 0.5) this.entlang = 1.2;
      if ((this.entlang = (this.entlang || 0) - dt) > 0 && this.wand) {
        const { x, z } = this.wand,
          s = Math.sign(t1.z * x - t1.x * z) || 1;
        t1.set(x * 0.6 - z * s, 0, z * 0.6 + x * s).normalize();
      }
      t1.multiplyScalar(this.L * 2 + 3).add(this.pos);
      if (this.mutter)
        t1.copy(this.mutter.pos)
          .sub(f.pos)
          .setLength(this.mutter.L * 0.45)
          .add(this.mutter.pos);
      this.lenke(t1.clone(), this.vl * (this.entkommen > 0 ? 1.2 : 1), dt);
      if (this.t > 5 && this.pos.distanceTo(f.pos) > W.R * 0.5) this.setze_('frei', { dauer: 0 });
    } else if (Z === 'jagen') this.jage(dt);
    else if (Z === 'wehren') this.wehre(dt);
    else if (this.aufgabe) tue(this, dt);
    else if (this.grast) {
      const h = this.grast,
        st = this.reichZ * 0.9,
        r = this.lenke(h, this.vg, dt, st);
      if (this.klemmt > 1.2) {
        // Hals oder Beine stoßen an einen Stamm: hier frisst es sich nicht gut, also weiter
        this.klemmt = 0;
        this.setze_('frei', { dauer: 0, grast: null });
      }
      if (r.d < st * 1.15) {
        // Zu nah am Futter würde sich der Hals einrollen: dann frisst es ein Stück weiter vorn
        const d = Math.hypot(h.x - this.pos.x, h.z - this.pos.z),
          f = Math.max(1, (st * 0.86) / Math.max(d, 0.01));
        rupfe(this, d > st * 0.86 ? h : (this._gr ||= new V()).set(this.pos.x + (d > st * 0.3 ? (h.x - this.pos.x) * f : Math.sin(this.gier) * st * 0.86), h.y, this.pos.z + (d > st * 0.3 ? (h.z - this.pos.z) * f : Math.cos(this.gier) * st * 0.86)), dt);
      }
    } else if (this.ruhe) this.halt(dt);
    else {
      const L = this.leit !== this && this.leit,
        h = L && !this.tobt ? this.herde() : null,
        schnell = this.eilt ? Math.max(this.vg * 1.6, this.vl * 0.82) : this.vg;
      if (h) {
        // In der Herde: eigenen Platz neben dem Leittier halten, Tempo an den Abstand anpassen
        const d = h.distanceTo(this.pos),
          vor = (h.x - this.pos.x) * Math.sin(L.gier) + (h.z - this.pos.z) * Math.cos(L.gier),
          t = kl(L.v + kl(vor, -this.L, this.L * 4) * 0.45 + (d > this.L * 2 ? this.vg : 0), L.unterwegs ? this.vg * 0.35 : 0, this.vl);
        t1.set(Math.sin(L.gier), 0, Math.cos(L.gier)).multiplyScalar(this.L * 0.6 + L.v);
        this.lenke(L.unterwegs ? h.add(t1) : h, L.unterwegs ? t : this.vg, dt, L.unterwegs ? 0 : this.L * 0.4);
        if (!L.unterwegs && d < this.L * 0.8) this.t = 99;
      } else {
        const r = this.lenke(this.ziel, this.tobt ? this.vl * 0.7 : schnell, dt, this.r * (this.eilt ? 1.2 : 0.5));
        if (r.d < this.r * (this.eilt ? 1.6 : 1)) {
          this.t = 99;
          this.eilt = 0;
        }
      }
    }
    if (this.t > this.dauer) this.tobt = 0;
    this.bewege(dt);
  }
  // Zieht dieses Tier gerade zu einem Ziel?
  get unterwegs() {
    return this.zustand === 'frei' && !this.ruhe && !this.grast && !this.aufgabe && this.sperr <= 0 && this.t < 90;
  }
  // Mein Platz in der Herde: versetzt neben und hinter dem Leittier, Junge dicht bei der Mutter
  herde() {
    const L = this.mutter || this.leit;
    if (!L || L === this || !this.platz) return null;
    const S = Math.sin(L.gier),
      C = Math.cos(L.gier),
      [q, h] = this.platz;
    t3.set(L.pos.x + C * q - S * h, this.pos.y, L.pos.z - S * q - C * h);
    const r = Math.hypot(t3.x, t3.z),
      m = this.welt.R * 0.88;
    if (r > m) {
      t3.x *= m / r;
      t3.z *= m / r;
    }
    const d = t3.distanceTo(this.pos);
    if (this.art.raum === 'wasser') return d > this.r * 1.6 ? t3.clone() : null;
    return this.leit.unterwegs || d > this.leit.L * 1.6 ? t3.clone() : null;
  }
  jage(dt) {
    const W = this.welt,
      a = this.art,
      o = this.opfer,
      z = this.z;
    if (!o || o.entkommen > 0 || W.wesen.indexOf(o) < 0) {
      this.setze_('frei');
      return;
    }
    const d = this.pos.distanceTo(o.pos),
      kon = rand(o, this.pos) + this.maulZ * 0.97;
    z.blick = t1
      .copy(o.pos)
      .setY(o.pos.y + o.L * 0.18)
      .clone();
    if (a.art === 'mensch') {
      this.kampf(dt, o, d);
      return;
    }
    if (a.rudel) {
      const i = W.wesen.filter(x => x.art === a && x.opfer === o).indexOf(this),
        n = 5,
        wi = (i / n) * 2 * PI + W.zeit * 0.55;
      this.stoss = (this.stoss ?? zuf(0.5, 2)) - dt;
      const rein = this.stoss < 0;
      if (rein) {
        const r = this.lenke(o.pos, this.vl, dt, kon * 0.92);
        if (r.d < kon * 2.4 && r.d > kon * 1.3 && Math.random() < dt * 2.5) this.springe(0.45, this.h * 0.9); // Anspringen
        if (r.d < kon * 1.06 && this.sperr <= 0) {
          this.beiss(o, 0.22, 0.55);
          this.stoss = zuf(1.4, 3);
        }
        if (this.stoss < -4) this.stoss = zuf(1, 2);
      } else {
        t1.set(o.pos.x + Math.cos(wi) * (o.r * 1.5 + 1.1 * this.s), 0, o.pos.z + Math.sin(wi) * (o.r * 1.5 + 1.1 * this.s));
        this.lenke(t1.clone(), Math.min(this.vl, o.v * 1.15 + this.vl * 0.5), dt);
        if (Math.random() < dt * 0.25) {
          this.aktion('ruf', 0.7);
          this.sperr = 0;
          this.rufe(0.7);
        }
      }
      return;
    }
    // Anpirschen: geduckt, von Deckung zu Deckung, zwischendurch erstarren – dann der kurze, schnelle Angriff
    const spurt = kon + kl(this.vl * 0.7, this.L * 0.6, W.R * 0.35);
    if (this.pirsch) {
      if (d < spurt || o.zustand === 'flucht' || o.zustand === 'wehren' || this.t > 15) {
        this.pirsch = false;
        this.t = 0;
        if (o.zustand === 'frei' && o.masse > 60) this.rufe(0.9);
        if (springt(this)) this.springe(0.45, this.h * 0.4);
      } else {
        z.ducken = 0.75;
        this.duckT = 0.3;
        if (this.umweg === undefined) {
          const c = deckung(this, o.pos, 0.9);
          this.umweg = c && Math.hypot(c.x - o.pos.x, c.z - o.pos.z) < d * 0.95 && Math.hypot(c.x - o.pos.x, c.z - o.pos.z) > spurt * 0.6 ? c : null;
        }
        if (this.umweg && Math.hypot(this.umweg.x - this.pos.x, this.umweg.z - this.pos.z) < this.L * 0.35) this.umweg = null;
        if (Math.sin(this.t * 1.1 + 0.5) > 0.86) this.halt(dt, o.pos);
        else this.lenke(this.umweg ? t3.set(this.umweg.x, 0, this.umweg.z).clone() : o.pos, this.vg * 1.05, dt);
        return;
      }
    }
    const weit = d > kon * 2.2,
      r = this.lenke(
        t1
          .copy(o.pos)
          .addScaledVector(t3.set(Math.sin(o.gier), 0, Math.cos(o.gier)), o.v * kl(d / 12, 0, 0.8))
          .clone(),
        weit ? this.vl : Math.max(this.vl * 0.75, o.v * 1.1),
        dt,
        kon * 0.85
      );
    this.angst = Math.max(this.angst, 0.35);
    if (d < kon * 1.12 && Math.abs(winkel(Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z) - this.gier)) < 0.55 && this.sperr <= 0)
      this.beiss(o, a.masse < o.art.masse * 0.5 ? 0.7 : 1, 1.25);
    if (this.t > 26) {
      this.satt = PAUSE * 12;
      this.hunger = 0.2;
      this.setze_('frei', { dauer: 4, ruhe: 1 });
      W.melde(`${this.nenn()} gibt die Jagd auf`);
      this.opfer = null;
      // Gibt einer auf, ruht das ganze Rudel
      if (a.rudel)
        for (const o of W.wesen)
          if (o.art === a && o !== this) {
            o.satt = PAUSE * zuf(12, 15);
            o.opfer = null;
            if (o.zustand === 'jagen' || o.zustand === 'angriff') o.setze_('frei', { dauer: 4 });
          }
    }
  }
  beiss(o, stark, d) {
    this.bw.spiele('biss', d);
    this.sperr = d * (this.art.rudel ? 0.8 : 1.35);
    const W = this.welt;
    W.spaeter(d * 0.44, () => {
      spiel('biss', { laut: this.laut(), hoehe: kl(1.55 - this.L * 0.06, 0.75, 1.7), seite: this.seite() });
      if (this.pos.distanceTo(o.pos) < (o.r + this.maulZ) * 1.35) o.treffer(this, stark);
    });
  }
  kampf(dt, o, d) {
    // Mensch: anschleichen, Speer werfen, aus der Nähe zustoßen
    const W = this.welt,
      z = this.z,
      or = weite(o, this.pos),
      wurf = kl(or + 5 * this.s, 0, W.R * 0.7);
    this.angst = Math.max(this.angst, 0.9);
    this.nachlad = (this.nachlad || 0) - dt;
    if (!this.speerDa && this.nachlad <= 0) {
      this.speerDa = true;
      this.speer.visible = true;
    }
    const nah = or + 1.15 * this.s;
    if (d > wurf) {
      const schleich = d > wurf * 1.5 && o.zustand !== 'flucht' && o.zustand !== 'jagen';
      z.ducken = schleich ? 0.7 : 0;
      this.lenke(o.pos, schleich ? this.vg * 1.3 : this.vl * 0.8, dt);
    } else if (this.speerDa && d > nah * 1.25) {
      const g = this.halt(dt, o.pos);
      if (Math.abs(g) < 0.4 && this.sperr <= 0) {
        this.bw.spiele('wurf', 1.15);
        this.sperr = 1.5;
        W.spaeter(0.58, () => {
          this.speerDa = false;
          this.nachlad = 3.2;
          this.speer.visible = false;
          W.werfeSpeer(this, o);
        });
      }
    } else if (d > nah && this.speerDa) this.lenke(o.pos, this.vl * 0.6, dt, nah * 0.95);
    else if (this.speerDa) {
      const g = this.halt(dt, o.pos);
      if (Math.abs(g) < 0.6 && this.sperr <= 0) {
        this.bw.spiele('stoss', 0.8);
        this.sperr = 1.25;
        this.rufe(0.8);
        W.spaeter(0.4, () => {
          spiel('speer', { laut: this.laut(0.7) });
          if (this.pos.distanceTo(o.pos) < nah * 1.3) o.treffer(this, 0.8);
        });
      }
    } else if (d < wurf * 0.8) {
      t1.copy(this.pos).multiplyScalar(2).sub(o.pos);
      this.lenke(t1.clone(), this.vg * 1.6, dt);
    } else this.halt(dt, o.pos);
    if (this.t > 30 && this.zustand === 'jagen') {
      this.satt = PAUSE * 14;
      this.hunger = 0;
      this.setze_('frei', { dauer: 3, ruhe: 1 });
    }
  }
  wehre(dt) {
    const o = this.feind,
      W = this.welt,
      a = this.art,
      z = this.z;
    if (!o || W.wesen.indexOf(o) < 0 || o.satt > 0) {
      this.setze_('frei', { dauer: 1, ruhe: 1 });
      return;
    }
    const d = this.pos.distanceTo(o.pos),
      nah = this.r + o.r;
    this.angst = Math.max(this.angst, 0.5);
    z.blick = o.bw.kopfPos.clone().multiplyScalar(o.s);
    if (!this.gemeldet) {
      this.gemeldet = 1;
      W.melde(`${this.nenn()} wehrt sich gegen ${o.nenn()}`);
      W.spaeter(12, () => (this.gemeldet = 0));
    }
    if (a.art === 'mensch') {
      if (d < o.r + 2 * this.s && o.art.masse > 200 && !(this.sperr > 0)) {
        t1.copy(this.pos).multiplyScalar(2).sub(o.pos);
        if (d < o.r + 0.9 * this.s) {
          this.lenke(t1.clone(), this.vl * 0.7, dt);
          return;
        }
      }
      this.kampf(dt, o, d);
      return;
    }
    const hinten = a.hieb || a.peitsche;
    if (hinten) {
      t1.copy(this.pos).multiplyScalar(2).sub(o.pos);
      const dg = this.halt(dt, t1);
      if (d < nah + this.L * 0.42 && Math.abs(dg) < 0.9 && this.sperr <= 0) {
        this.aktion('schwanzhieb', 1.25, { seite: Math.random() < 0.5 ? 1 : -1 });
        this.sperr = 2.1;
        spiel('schwanzhieb', { laut: this.laut(), hoehe: kl(1.4 - this.L * 0.03, 0.7, 1.2) });
        W.spaeter(0.62, () => {
          if (this.pos.distanceTo(o.pos) < nah + this.L * 0.4) o.treffer(this, 1.1);
        });
      }
      return;
    }
    if (a.horn || a.rammen || a.riese) {
      const w = this.sperr > 0;
      if (d < nah + this.L * 0.9) {
        this.lenke(o.pos, this.vl * 0.7, dt, nah * 0.8);
        if (d < nah * 1.12 && !w) {
          this.aktion(a.rammen ? 'kopfstoss' : a.horn ? 'horn' : 'stampfen', 1.05);
          this.sperr = 1.9;
          W.spaeter(0.5, () => {
            spiel('schwanzhieb', { laut: this.laut(0.8), hoehe: 1.2 });
            if (this.pos.distanceTo(o.pos) < nah * 1.3) o.treffer(this, 1.1);
          });
        }
      } else {
        this.halt(dt, o.pos);
        if (Math.random() < dt * 0.4) this.bruell(1.6);
      }
      return;
    }
    this.halt(dt);
    z.ducken = 1;
    this.duckT = 0.4;
  }

  // Ablauf: fliegen → Anflug (sinken, bremsen, Beine vor) → am Boden laufen, fressen, putzen → ducken, abspringen, kräftig schlagen → fliegen
  abheben() {
    if (this.phase !== 'boden') return;
    this.phase = 'start';
    this.startT = 0;
    this.flugT = zuf(12, 24);
    this.grast = null;
    this.liegt = 0;
    this.ruhe = 0;
  }
  landen(p) {
    if (this.phase !== 'flug') return;
    this.phase = 'anflug';
    this.lz = this.lz || new V();
    this.anT = 0;
    if (p) this.lz.copy(p).setY(0);
    else
      for (let i = 0; i < 12; i++) {
        const w = zuf(0, 6.28),
          r = this.welt.R * zuf(0.05, 0.6);
        this.lz.set(Math.cos(w) * r, 0, Math.sin(w) * r);
        if (this.welt.hindernisse.every(h => Math.hypot(h.x - this.lz.x, h.z - this.lz.z) > h.r + this.L * 0.45)) break;
      }
  }
  flieg(dt) {
    const W = this.welt,
      z = this.z,
      R = W.R;
    this.flugT -= dt;
    const futter = this.zustand === 'futter' && this.happen && !this.happen.weg;
    z.reich = null;
    z.blick = null;
    z.maul = 0;
    if (this.phase === 'boden') {
      this.luft = 0;
      this.flare = 0;
      z.luft = 0;
      z.neig = 0;
      this.pos.y = Math.max(0, this.pos.y - dt * 2);
      this.vy = 0;
      if (this.zustand === 'flucht' || (this.flugT < 0 && this.zustand === 'frei' && this.sperr <= 0) || this.zustand === 'jagen') {
        this.abheben();
        return;
      }
      this.lauf(dt);
      return;
    }
    if (this.phase === 'start') {
      const T = (this.startT += dt),
        d = 0.3 + 0.16 * Math.sqrt(this.L); // Ducken, dann Absprung
      z.luft = this.luft;
      z.schlag = 1;
      z.neig = 0.1;
      if (T < d) {
        z.ducken = 1;
        this.duckT = 0.1;
        this.halt(dt);
        this.bewege(dt);
        z.schlag = 0.9;
        return;
      }
      if (this.luft === 0) {
        this.luft = 0.35;
        this.vy = Math.sqrt(this.L) * 1.15 + this.hoch * 0.25;
        spiel('fluegel', { laut: this.laut(0.7), hoehe: kl(1.6 - this.L * 0.1, 0.7, 1.7), seite: this.seite() });
        if (W.staub) W.puff(this.pos.clone().setY(this.L * 0.03), 'staub', 9, this.L * 0.035);
      }
      z.ducken = 0;
      this.luft = Math.min(1, this.luft + dt * 2.6);
      this.v += (this.fv * 0.8 - this.v) * (1 - Math.exp(-1.9 * dt));
      const st = Math.max(this.fv * 0.32, this.hoch * 0.45);
      this.vy += (st - this.vy) * (1 - Math.exp(-1.6 * dt));
      z.neig = kl(Math.atan2(this.vy, Math.max(this.v, 0.5)), 0, 0.75);
      this.pos.y += this.vy * dt;
      const wz = winkel(Math.atan2(-this.pos.x, -this.pos.z) - this.gier);
      this.w +=
        (kl(wz, -1, 1) * weich(R * 0.3, R * 0.9, Math.hypot(this.pos.x, this.pos.z)) * this.wmax - this.w) * (1 - Math.exp(-2 * dt));
      this.bewege(dt);
      if (this.pos.y > this.hoch * 0.75) this.phase = 'flug';
      return;
    }
    let h = this.hoch + Math.sin(W.zeit * 0.4 + this.hoch) * this.hoch * 0.15,
      v = this.fv,
      ziel = null,
      flare = 0;
    if (this.phase === 'flug') {
      if (futter) {
        const f = this.happen.pos;
        t3.set(this.pos.x - f.x, 0, this.pos.z - f.z);
        const l = t3.length() || 1;
        this.landen(t3.multiplyScalar(Math.min(l, this.maulZ * 1.6 + this.L * 0.15) / l).add(f));
      } else if (this.zustand === 'frei' && this.flugT < 0) {
        this.flugT = zuf(10, 20);
        this.landen();
      } else if (this.zustand === 'komm') {
        this.landen(this.ziel);
      }
    }
    if (this.phase === 'anflug') {
      this.anT += dt;
      if (this.zustand === 'flucht') {
        this.phase = 'flug';
        this.flugT = zuf(6, 10);
      } else {
        ziel = this.lz;
        const d = Math.hypot(ziel.x - this.pos.x, ziel.z - this.pos.z),
          dg = Math.abs(winkel(Math.atan2(ziel.x - this.pos.x, ziel.z - this.pos.z) - this.gier)),
          br = Math.max(this.fv * 1.1, this.L * 1.6),
          passt = dg < 0.7 || d < this.L * 0.5;
        h = passt ? kl((d - this.L * 0.25) * 0.42, 0, this.hoch) : Math.max(this.pos.y, this.hoch * 0.5);
        const nah = passt ? 1 - weich(br * 0.25, br * 1.5, d) : 0;
        v = this.fv * mix(1, 0.24, nah);
        flare = nah * (1 - weich(this.L * 0.5, this.L * 1.6, this.pos.y));
        if (!passt && d < R * 0.5)
          ziel = t1
            .set(-Math.sin(this.gier) * 0, 0, 0)
            .add(this.pos)
            .addScaledVector(t2.set(Math.sin(this.gier), 0, Math.cos(this.gier)), R * 0.3)
            .lerp(t3.set(0, 0, 0), 0.35)
            .clone();
        if (
          (this.pos.y < this.L * 0.05 + 0.01 && passt && (d < this.L * 0.9 || this.v < this.fv * 0.5)) ||
          (this.anT > 18 && this.pos.y < this.L * 0.2)
        ) {
          this.phase = 'boden';
          this.pos.y = Math.min(this.pos.y, this.L * 0.05);
          this.luft = 0;
          this.flugT = zuf(12, 24);
          this.v = Math.min(this.v, Math.max(this.vl, this.vg * 2));
          this.flare = 0;
          if (W.staub) W.puff(this.pos.clone().setY(this.L * 0.03), 'staub', 7, this.L * 0.03);
          spiel('fluegel', { laut: this.laut(0.5), hoehe: 1.1, seite: this.seite() });
          if (this.zustand === 'frei') {
            this.t = 0;
            this.ruhe = 1;
            this.dauer = 2.2;
          }
          z.luft = 0;
          return;
        }
      }
    } else if (this.zustand === 'jagen' && this.opfer) {
      const o = this.opfer;
      ziel = o.pos;
      const d = Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z);
      h = mix(this.boden_() + o.L * 0.1, this.hoch, weich(this.maulZ, R * 0.4, d));
      if (d < o.r + this.maulZ && this.sperr <= 0) this.beiss(o, 1, 0.7);
      if (this.t > 16) {
        this.satt = PAUSE * 15;
        this.setze_('frei');
      }
    }
    if (this.zustand === 'flucht') {
      h *= 1.35;
      v *= 1.2;
      if (this.t > 3) this.setze_('frei', { dauer: 0 });
    }
    this.flare = flare;
    this.luft = Math.min(1, this.luft + dt * 1.6);
    if (!ziel) {
      const k = (this._k ??= zuf(0, 6)) + ((W.zeit * this.fv) / (R * 0.62)) * 0.9;
      ziel = t1.set(Math.cos(k) * R * 0.62, 0, Math.sin(k) * R * 0.62).clone();
      if (this.zuKamera > 0) z.blick = W.ohr;
    }
    const dg = winkel(Math.atan2(ziel.x - this.pos.x, ziel.z - this.pos.z) - this.gier),
      wm = Math.max(this.wmax, this.fv / (R * 0.22));
    this.w += (kl(dg * 1.6, -wm, wm) - this.w) * (1 - Math.exp(-2.6 * dt));
    this.v += (v - this.v) * (1 - Math.exp(-(flare ? 2.6 : 1.8) * dt));
    const vy = kl((h - this.pos.y) * 1.5, -this.fv * 0.45, this.fv * 0.45);
    this.vy += (vy - this.vy) * (1 - Math.exp(-2.5 * dt));
    this.pos.y = Math.max(0, this.pos.y + this.vy * dt);
    z.luft = this.luft;
    z.neig = kl(Math.atan2(this.vy, Math.max(this.v, 0.1)), -0.6, 0.6) * (1 - flare);
    z.schlag =
      flare > 0.15
        ? 1
        : this.phase === 'anflug'
          ? 0.12
          : this.vy > this.fv * 0.03 || this.v < v * 0.7
            ? 1
            : Math.sin(W.zeit * 0.5 + this.hoch * 9) > 0.2
              ? 0.15
              : 0.55;
    this.bewege(dt);
    if (z.schlag > 0.8 && Math.random() < dt * 0.7)
      spiel('fluegel', { laut: this.laut(0.35), hoehe: kl(1.7 - this.L * 0.1, 0.8, 1.7), pause: 1.4, seite: this.seite() });
    if (Math.random() < dt * 0.03) {
      this.aktion('ruf', 1);
      this.sperr = 0;
      this.rufe(0.7);
    }
  }
  boden_() {
    return Math.max(0, 0.05 * this.L - this.bw.k[this.bw.kopf].r.y * this.s * 0.5);
  }

  schwimm(dt) {
    const W = this.welt,
      z = this.z,
      a = this.art;
    z.reich = null;
    z.blick = null;
    z.maul = 0;
    let v = this.vg,
      ziel = this.ziel,
      Z = this.zustand,
      halt = 0;
    const amm = a.art === 'ammonit';
    if (this.duckT > 0) z.ducken = 1;
    if (Z === 'futter' && this.happen && !this.happen.weg) {
      ziel = this.happen.pos;
      v = Math.min(this.vl * 0.6, this.vg * 3);
      halt = this.maulZ * 0.8;
      z.blick = ziel;
      const d = ziel.distanceTo(this.pos);
      if (this.biss || d < this.maulZ * 1.25) this.fressen(dt);
    } else if (Z === 'flucht') {
      v = this.vl;
      this.angst = Math.max(this.angst, 0.5);
      t1.copy(this.pos)
        .sub(this.feind.pos)
        .normalize()
        .multiplyScalar(W.R * 0.4)
        .add(this.pos);
      const r = Math.hypot(t1.x, t1.z);
      if (r > W.R * 0.9) {
        t1.x += -this.pos.z * 0.8;
        t1.z += this.pos.x * 0.8;
      }
      t1.y = kl(t1.y, W.H * 0.1, W.H * 0.9);
      ziel = t1.clone();
      if (this.t > 4) this.setze_('frei', { dauer: 0 });
    } else if (Z === 'jagen' && this.opfer) {
      const o = this.opfer;
      if (o.entkommen > 0) this.setze_('frei');
      else {
        ziel = o.pos;
        v = this.vl * 0.85;
        z.blick = o.pos;
        const d = o.pos.distanceTo(this.pos);
        if (d < o.r + this.maulZ && this.sperr <= 0) this.beiss(o, 1, 1);
        if (this.t > 22) {
          this.satt = PAUSE * 14;
          this.hunger = 0;
          this.setze_('frei');
          W.melde(`${this.nenn()} gibt die Jagd auf`);
        }
      }
    } else if (Z === 'wehren') this.setze_('flucht');
    else if (Z === 'komm') {
      v = this.vg * 1.8;
      halt = this.L * 0.4;
    } else {
      const h = this.aufgabe ? null : this.herde();
      if (h) {
        ziel = h;
        v *= 1.3;
      } else if (this.aufgabe) {
        const A = (this._aus ||= {});
        A.ziel = ziel;
        A.v = v;
        A.halt = 0;
        tueWasser(this, dt, A);
        ({ ziel, v, halt } = A);
      }
      if (!this.aufgabe && ziel.distanceTo(this.pos) < this.L * 0.5) this.neuesZiel();
      if (this.boden && this.ruhe) v = 0;
    }
    const dx = t2.copy(ziel).sub(this.pos);
    if (this.boden) dx.y = 0;
    const d = dx.length() || 0.01;
    dx.divideScalar(d);
    v *= vorsicht(this, dx);
    const rr = Math.hypot(this.pos.x, this.pos.z);
    if (rr > W.R * 0.85) {
      const k = weich(W.R * 0.85, W.R * 1.05, rr) * 3;
      dx.x -= (this.pos.x / rr) * k;
      dx.z -= (this.pos.z / rr) * k;
    }
    weicheAus(this, dx);
    const rueck = amm && Z !== 'futter',
      soll = Math.atan2(dx.x, dx.z) + (rueck ? PI : 0),
      dg = winkel(soll - this.gier);
    this.w += (kl(dg * 1.9, -this.wmax, this.wmax) - this.w) * (1 - Math.exp(-3 * dt));
    const vz = d < halt ? 0 : v * mix(1, 0.45, weich(0.6, 2.2, Math.abs(dg))) * (amm ? 0.3 + 1.6 * (this.bw.puls || 0) : 1);
    this.v += (vz - this.v) * (1 - Math.exp(-(amm ? 5 : v > this.vg * 2 ? 2.8 : 1.6) * dt));
    const vy = this.boden ? 0 : kl(dx.y / Math.max(0.2, Math.hypot(dx.x, dx.z)), -0.7, 0.7) * this.v;
    this.vy += (vy - this.vy) * (1 - Math.exp(-2.4 * dt));
    {
      const M = W.meer,
        g = M ? M.hoehe(this.pos.x, this.pos.z) + this.L * (bodennah(a) ? 0.035 : 0.09) : 0.02 * W.H,
        o = M && M.decke < 1e8 && !M.W.tiefe ? M.S - this.L * (this.oben_ ? 0.05 : 0.13) : (M?.T || W.H) - this.L * 0.12;
      if (this.boden) this.pos.y = 0;
      else {
        this.pos.y = Math.min(this.pos.y + this.vy * dt, o);
        if (this.pos.y < g) {
          this.pos.y += (g - this.pos.y) * (1 - Math.exp(-9 * dt));
          this.vy = Math.max(this.vy, 0);
        }
      }
    }
    z.neig = this.boden ? 0 : kl(Math.atan2(this.vy, Math.max(this.v, 0.05)), -0.65, 0.65) * (rueck ? -1 : 1);
    if (rueck) this.v *= -1;
    this.bewege(dt);
    if (rueck) this.v *= -1;
    if (amm && this.bw.puls > 0.85 && Math.random() < dt * 8)
      W.puff(t1.copy(this.pos).setY(this.pos.y + this.L * 0.1), 'blase', 2, this.L * 0.08);
    if (this.v > this.vg * 2 && Math.random() < dt * 1.2) {
      spiel('schwall', { laut: this.laut(0.5), hoehe: kl(1.6 - this.L * 0.06, 0.75, 1.7), pause: 1.2, seite: this.seite() });
      W.puff(this.pos.clone(), 'blase', 5, this.L * 0.04);
    }
  }
}
const a_ = w => w.masse,
  art_y = { fleisch: 0.2, pflanze: 0.02, fisch: 0.07 };

export class Welt {
  // Worauf die Kamera schauen soll: Kämpfende zuerst, sonst alle
  mitte(aus) {
    const akt = this.wesen.filter(w => ['jagen', 'wehren', 'futter'].includes(w.zustand)),
      l = akt.length > (this.wesen.length > 1 ? 1 : 0) ? akt : this.wesen;
    aus.set(0, 0, 0);
    for (const w of l) aus.add(t1.copy(w.pos).setY(w.obj.position.y + (w.art.raum === 'land' ? w.L * 0.16 : 0)));
    aus.divideScalar(l.length);
    let r = 0;
    for (const w of l) r = Math.max(r, t1.copy(w.pos).sub(aus).length() + w.L * 0.55);
    return Math.min(r, this.R * 1.1);
  }
  constructor({ raum = 'land', melde = () => {} } = {}) {
    this.raum = raum;
    this.gruppe = new THREE.Group();
    this.wesen = [];
    this.futter = [];
    this.speere = [];
    this.weide = [];
    this.hindernisse = [];
    this.warte = [];
    this.zeit = 0;
    this.R = 12;
    this.H = 8;
    this.melde_ = melde;
    this.ohr = new V(0, 1.6, 10);
    this.ohrR = new V(1, 0, 0);
    this.partikel = new Partikel();
    this.gruppe.add(this.partikel.obj);
    this.staub = raum === 'land';
  }
  melde(t) {
    this.melde_(t);
  }
  // Gelände unter den Tieren; in AR und im Meer ist alles eben
  grund(x, z) {
    return this.gelaende ? this.gelaende.hoehe(x, z) : 0;
  }
  tiefe(x, z) {
    return this.gelaende ? this.gelaende.wasserTiefe(x, z) : 0;
  }
  get spiegel() {
    return this.gelaende?.W.fluss ? -this.gelaende.wl : -1e6;
  }
  oben(x, z) {
    return this.gelaende ? Math.max(this.gelaende.hoehe(x, z), this.spiegel) : 0;
  }
  puff(p, art, n, g) {
    const y = this.oben(p.x, p.z);
    this.partikel.puff(y ? p.clone().setY(p.y + y) : p, art, n, g, y);
  }
  // Wo trifft ein Fingertipp den Boden oder das Wasser?
  trifftBoden(l, p) {
    if (!this.gelaende) return !!l.intersectPlane(new THREE.Plane(new V(0, 1, 0), 0), p);
    let a = 0,
      st = this.R * 0.04;
    for (let t = 0; t < this.R * 12; t += st) {
      l.at(t, p);
      if (p.y < this.oben(p.x, p.z)) {
        let b = t;
        for (let i = 0; i < 8; i++) {
          const m = (a + b) / 2;
          l.at(m, p);
          if (p.y < this.oben(p.x, p.z)) b = m;
          else a = m;
        }
        p.y = 0;
        return true;
      }
      a = t;
      st *= 1.02;
    }
    return false;
  }
  // Sobald die Landschaft steht: Tiere an gute Stellen setzen, Uferbewohner ins Wasser
  stelleAuf() {
    const R = this.R;
    for (const w of this.wesen) {
      if (w.leit && w.leit !== w) continue;
      const nass = w.amph && this.gelaende?.W.fluss,
        ok = (x, z) =>
          (nass ? this.tiefe(x, z) > w.h * 0.25 : this.tiefe(x, z) < w.h * 0.25) &&
          w.gut(x, z) &&
          this.wesen.every(o => o === w || o.leit === w || Math.hypot(o.pos.x - x, o.pos.z - z) > (o.L + w.L) * 0.45);
      const x0 = w.pos.x,
        z0 = w.pos.z;
      if (w.amBoden && !ok(x0, z0))
        for (let i = 1; i < 160; i++) {
          const r = Math.sqrt(i / 160) * R * 0.75,
            x = Math.cos(i * 2.4) * r,
            z = Math.sin(i * 2.4) * r;
          if (!ok(x, z)) continue;
          w.pos.x = x;
          w.pos.z = z;
          break;
        }
      const p = w.pos.clone();
      w.setzen(p, w.gier);
      for (const o of this.wesen)
        if (o.leit === w && o !== w && o.amBoden) {
          const q = o.herde() || p;
          o.setzen(q.clone(), w.gier + zuf(-0.4, 0.4));
        }
    }
    for (const w of this.wesen) if (w.mutter) w.setzen((w.herde() || w.mutter.pos).clone(), w.mutter.gier + zuf(-0.5, 0.5));
  }
  get koerper() {
    return { lies, paar, ragt, niedrig }; // für die Prüfungen in tests/
  }
  // Beim Aufstellen steht niemand in einem anderen, in einem Baum oder im Fels
  entwirre() {
    for (const w of this.wesen) w.bw.update(1 / 60, w.z);
    for (let i = 0; i < 90; i++) trenne(this, 0, true);
    for (const w of this.wesen) {
      w.bw.setze(t1.copy(w.pos).setY(0).divideScalar(w.s), w.gier);
      w.stelle(0);
    }
  }
  seite(p) {
    return kl(t1.copy(p).sub(this.ohr).normalize().dot(this.ohrR), -1, 1) * 0.7;
  }
  spaeter(s, fn) {
    this.warte.push([this.zeit + s, fn]);
  }
  async bevoelkern(ids, fort, dazu = []) {
    // ids: ['tyrannosaurus',…]
    const arten = ids.map(i => TIER[i]),
      max = Math.max(...arten.map(a => a.laenge));
    const gruppen = arten.map(a => (this.ar ? [1, 0] : dazu.includes(a.id) ? beuteTrupp(a) : trupp(a, arten.length))),
      n = arten.reduce((s, a, i) => s + ((gruppen[i][0] + gruppen[i][1] * 0.4) * a.laenge) / max, 0),
      viele = gruppen.some(g => g[0] > 1);
    // Herden brauchen Platz zum Ziehen und Rennen
    this.R = kl(Math.max(max * 1.25, (viele ? (max > 18 ? 1.2 : 1.4) : 1.05) * max * Math.pow(Math.max(n, arten.length), 0.4), 3 * Math.min(max, 0.6)), max * 1.25, 62);
    if (dazu.length) this.R = Math.min(this.R, max * (arten.length > 2 ? 2 : 1.75));
    this.H = Math.max(max * 0.75, this.R * 0.5);
    let i = 0;
    this.vergroessert = [];
    await ladeFutter();
    const mod = {};
    await Promise.all(
      [...new Set(ids)].map(async id => {
        mod[id] = await tierModell(id);
        fort?.(Object.keys(mod).length / new Set(ids).size);
      })
    );
    for (const [ai, a] of arten.entries()) {
      const [gross, klein] = gruppen[ai],
        wi = (ai / arten.length) * 2 * PI + 0.6,
        r = arten.length === 1 ? 0 : this.R * (a.raum === 'luft' ? 0.6 : 0.52),
        mitte = new V(Math.cos(wi) * r, 0, Math.sin(wi) * r);
      let leit = null;
      const eltern = [];
      for (let k = 0; k < gross + klein; k++) {
        const m = mod[a.id].benutzt ? await tierModell(a.id) : mod[a.id],
          jung = k >= gross,
          s = jung ? (k % 2 ? 0.4 : 0.52) : 1;
        m.benutzt = 1;
        const w = new Wesen(this, a, m, s, jung);
        if (gross + klein > 1) {
          w.leit = leit ||= w;
          if (jung) {
            w.mutter = eltern[(k - gross + 1) % gross];
            const seite = k % 2 ? 1 : -1;
            w.platz = [seite * (w.mutter.L * 0.24 + w.L * 0.2), w.mutter.L * 0.06];
          } else {
            const reihe = Math.ceil(k / 2);
            w.platz = [(k % 2 ? 1 : -1) * reihe * w.L * 0.62, reihe * w.L * zuf(0.45, 0.75)];
            eltern.push(w);
          }
        }
        t1.copy(mitte);
        if (a.raum !== 'land' && k) t1.add(t2.set(zuf(-1, 1), 0, zuf(-1, 1)).multiplyScalar(w.L * 2.2));
        t1.y = a.raum === 'luft' ? w.hoch : a.raum === 'wasser' && !w.boden ? this.H * (0.4 + (0.4 * (i % 3)) / 2) : 0;
        w.setzen(t1.clone(), a.raum === 'luft' ? -wi : k ? leit.gier : zuf(0, 6));
        w.satt = zuf(5, 9);
        this.wesen.push(w);
        this.gruppe.add(w.obj);
        i++;
      }
    }
    if (this.raum === 'land') {
      this.stelleAuf();
      if (!this.ar && arten.some(a => a.kost !== 'pflanzen' && a.masse < 60)) this.kleintiere = new Kleintiere(this, 6);
    }
  }
  wirf(art, von, nach) {
    for (const h of this.hindernisse) {
      const x = nach.x - h.x,
        z = nach.z - h.z,
        e = Math.hypot(x, z) || 0.01,
        m = h.r * 1.15 + this.R * 0.03;
      if (e < m) {
        nach.x = h.x + (x / e) * m;
        nach.z = h.z + (z / e) * m;
      }
    }
    // Futter landet dort, wo jemand hinkommt, der es mag
    const esser = this.wesen.filter(w => mag(w.art, art)),
      flach = Math.max(...(esser.length ? esser : this.wesen).map(w => w.watet || 1e9));
    if (this.tiefe(nach.x, nach.z) > flach * 0.9)
      suche: for (let r = 1; r < 30; r++)
        for (let k = 0; k < 12; k++) {
          const x = nach.x + Math.cos(k * 0.524) * r * this.R * 0.05,
            z = nach.z + Math.sin(k * 0.524) * r * this.R * 0.05;
          if (Math.hypot(x, z) < this.R * 0.85 && this.tiefe(x, z) < flach * 0.7) {
            nach.x = x;
            nach.z = z;
            break suche;
          }
        }
    const wer = this.wesen.filter(w => mag(w.art, art)),
      gr = Math.max(...(wer.length ? wer : this.wesen).map(w => (w.art.raum === 'luft' ? w.L * 0.5 : w.L))),
      g = kl(gr * (art === 'pflanze' ? 0.13 : 0.1), art === 'fisch' ? 0.05 : 0.04, 1.3);
    futterMass(g);
    const m = futterModell(art);
    m.scale.setScalar(g);
    const f = {
      art,
      obj: m,
      von: von.clone(),
      nach: nach.clone(),
      pos: von.clone(),
      t: 0,
      dauer: 0.85,
      g,
      dreh: zuf(0, 6),
      liegt: false,
      weg: 0,
    };
    this.gruppe.add(m);
    this.futter.push(f);
    if (this.futter.length > 14) this.futter[0].weg = 1;
    spiel('speer', { laut: 0.25, hoehe: 1.4 });
    this.spaeter(1.1, () => {
      for (const w of this.wesen)
        if (!mag(w.art, art) && w.zustand === 'frei' && w.amBoden && w.pos.distanceTo(nach) < w.L * 0.8 + this.R * 0.15) {
          w.zuKamera = 0;
          w.aktion('schuetteln', 1.1);
          this.melde(`${w.nenn()} mag kein${art === 'pflanze' ? 'e Pflanzen' : art === 'fisch' ? 'en Fisch' : ' Fleisch'}`);
          break;
        }
    });
  }
  werfeSpeer(w, o) {
    const m = speerModell();
    m.scale.setScalar(w.s);
    const p = w.pos.clone().setY(1.6 * w.s);
    this.gruppe.add(m);
    this.speere.push({ m, p, o, w, von: p.clone(), t: 0 });
    spiel('speer', { laut: w.laut(0.9) });
    w.rufe(0.8);
  }
  rufAlle(p) {
    for (const w of this.wesen)
      if (w.zustand === 'frei' || w.zustand === 'futter') {
        w.setze_('komm');
        const k = this.wesen.indexOf(w);
        w.ziel
          .copy(p)
          .multiplyScalar(1)
          .add(t1.set(Math.cos(k * 2.4), 0, Math.sin(k * 2.4)).multiplyScalar(w.r * 1.4));
        const r = Math.hypot(w.ziel.x, w.ziel.z);
        if (r > this.R * 0.8) w.ziel.multiplyScalar((this.R * 0.8) / r);
        if (w.art.raum === 'wasser' && !w.boden) w.ziel.y = this.H * 0.5;
      }
  }
  update(dt) {
    dt = Math.min(dt, 0.05);
    this.zeit += dt;
    for (let i = this.warte.length - 1; i >= 0; i--)
      if (this.warte[i][0] <= this.zeit) {
        const f = this.warte[i][1];
        this.warte.splice(i, 1);
        f();
      }
    for (const w of this.wesen) w.update(dt);
    trenne(this, dt);
    this.kleintiere?.update(dt);
    for (const f of this.futter) {
      if (!f.liegt) {
        f.t += dt / f.dauer;
        const u = Math.min(f.t, 1);
        if (this.raum === 'wasser') {
          f.pos.lerpVectors(f.von, f.nach, weich(0, 1, u));
        } else {
          f.pos.lerpVectors(f.von, f.nach, u);
          f.pos.y += Math.sin(u * PI) * this.R * 0.1;
        }
        f.obj.rotation.x += dt * 6;
        if (u >= 1) {
          f.liegt = true;
          f.obj.rotation.set(0, f.dreh, f.art === 'fisch' && this.raum === 'land' ? PI / 2 : 0);
          if (this.raum === 'land') {
            const nass = this.tiefe(f.pos.x, f.pos.z) > 0.02;
            spiel(nass ? 'schwall' : 'schritt_klein', { laut: 0.6, hoehe: nass ? 1.5 : 0.8 });
            this.puff(f.pos.clone(), nass ? 'gischt' : 'staub', nass ? 12 : 4, f.g * (nass ? 0.25 : 0.5));
          }
        }
      } else if (this.raum === 'wasser' && f.pos.y > f.g * 0.3 + (this.meer ? this.meer.hoehe(f.pos.x, f.pos.z) : 0)) {
        f.pos.y -= dt * this.H * 0.025;
        f.obj.rotation.y += dt * 0.3;
      } else if (this.raum === 'land') f.pos.y = f.g * (art_y[f.art] || 0.1);
      f.obj.position.copy(f.pos);
      f.obj.position.y += this.oben(f.pos.x, f.pos.z);
      if (f.weg) {
        f.obj.removeFromParent();
      }
    }
    this.futter = this.futter.filter(f => !f.weg);
    for (const s of this.speere) {
      s.t += dt;
      const zi = t1.copy(s.o.pos).setY(s.o.pos.y + s.o.L * 0.16),
        D = Math.max(0.25, s.von.distanceTo(zi) / (13 * s.w.s)),
        u = s.t / D,
        alt = s.p.clone();
      if (!s.fest) {
        s.p.lerpVectors(s.von, zi, Math.min(u, 1));
        s.p.y += Math.sin(Math.min(u, 1) * PI) * 0.5 * s.w.s;
        s.m.position.copy(s.p).setY(s.p.y + this.oben(s.p.x, s.p.z));
        if (s.p.distanceTo(alt) > 1e-4) {
          t2.copy(s.p).sub(alt).normalize();
          s.m.quaternion.setFromUnitVectors(t3.set(0, 0, 1), t2);
        }
        if (u >= 1) {
          s.fest = this.zeit;
          s.o.treffer(s.w, 0.9);
        }
      } else {
        s.p.y = Math.max(0.03, s.p.y - dt * 3 * s.w.s);
        s.m.position.copy(s.p).setY(s.p.y + this.oben(s.p.x, s.p.z));
        s.m.rotation.x *= 0.9;
      }
    }
    this.speere = this.speere.filter(s => {
      if (s.fest && this.zeit - s.fest > 2.2) {
        s.m.removeFromParent();
        return false;
      }
      return true;
    });
    this.partikel.update(dt);
  }
  treffeStrahl(ray) {
    // nächstes Tier am Strahl (lokale Koordinaten), prüft die Knochenpunkte
    let best = null,
      bd = 1e9;
    const p = new V(),
      q = new V();
    for (const w of this.wesen) {
      const b = w.bw;
      for (let i = 0; i < b.k.length; i++) {
        const j = b.k[i];
        p.copy(j.mp)
          .multiplyScalar(w.s)
          .applyAxisAngle(t2.set(0, 1, 0), w.gier)
          .add(w.obj.position);
        ray.closestPointToPoint(p, q);
        const d = q.distanceTo(p),
          nr = Math.max(w.L * (/^(b|kopf)/.test(j.n) ? 0.1 : /^(h|s)\d/.test(j.n) ? 0.06 : 0.05), this.R * 0.012);
        if (d < nr) {
          const t = q.distanceTo(ray.origin) + d;
          if (t < bd) {
            bd = t;
            best = { w, teil: /^(kopf|kiefer|h\d|t\d)/.test(j.n) ? 'kopf' : /^s\d/.test(j.n) ? 'schwanz' : 'koerper' };
          }
        }
      }
    }
    return best;
  }
  ende() {
    this.gruppe.removeFromParent();
    this.partikel.weg();
    this.kleintiere?.weg();
    this.wesen.forEach(w => {
      clearTimeout(w._n);
      raeumeTier(w.obj);
    });
    this.wesen = [];
  }
}
