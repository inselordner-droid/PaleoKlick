// Zielgerichtetes Verhalten: trinken, fischen, Fährten folgen, lauern, Kleintiere jagen, in Deckung gehen; im Meer Schwärme jagen, Luft holen, am Grund suchen.
// Jede Aufgabe ist ein kleines Drehbuch: { art, dauer, … }. waehle() sucht eine aus, tue() führt sie Bild für Bild aus.
import * as THREE from 'three';
import { kl, mix, weich } from './bewegung.js';
import { spiel } from './klang.js';
const V = THREE.Vector3,
  PI = Math.PI,
  zuf = (a, b) => a + Math.random() * (b - a),
  t1 = new V(),
  t2 = new V();
const winkel = a => Math.atan2(Math.sin(a), Math.cos(a));

// Wer konnte wirklich springen? Leichte Zweibeiner und kleine Vierfüßer; alles Schwere bleibt immer mit einem Fuß am Boden
export const springt = w => (w.art.raum === 'land' || w.phase === 'boden') && (w.art.art === 'mensch' || (/^(zwei|vogel)$/.test(w.art.art) && w.masse < 120) || (w.jung && w.masse < 60 && w.art.art !== 'spreiz'));
// Wer duckt sich hinter Felsen? Kleine und mittlere Pflanzenfresser und der Mensch
export const versteckt = w => !w.art.riese && w.art.wehr !== 4 && w.masse < 900 && w.art.raum === 'land';

// ---------- Land ----------
const ufer = w => {
  const W = w.welt;
  if (!W.gelaende?.W.fluss) return null;
  let b = null,
    bd = 1e9;
  for (let i = 0; i < 90; i++) {
    const a = zuf(0, 6.28),
      r = Math.sqrt(Math.random()) * W.R * 0.92,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      t = W.tiefe(x, z);
    if (t < 0.02 || t > Math.max(0.06, w.h * 0.22)) continue;
    // einen Schritt zurück muss es trocken oder flach sein
    const d = Math.hypot(x - w.pos.x, z - w.pos.z),
      q = d > 0.01 ? (w.reichZ * 0.9) / d : 0;
    if (W.tiefe(x + (w.pos.x - x) * q, z + (w.pos.z - z) * q) > w.watet * 0.6 || W.hindernisse.some(h => Math.hypot(h.x - x, h.z - z) < h.r + w.L * 0.12)) continue;
    if (W.wesen.some(o => o !== w && o.aufgabe?.p && Math.hypot(o.aufgabe.p.x - x, o.aufgabe.p.z - z) < (o.r + w.r) * 0.7)) continue;
    if (d < bd) (bd = d), (b = new V(x, 0, z));
  }
  return b;
};
export function deckung(w, vor, weit = 1) {
  // Fels oder Stamm, hinter dem dieses Tier verschwindet, von `vor` aus gesehen
  const W = w.welt,
    hoch = w.h * 0.55;
  let b = null,
    bd = 1e9;
  for (const h of W.hindernisse) {
    if (h.h < hoch || h.r < w.L * 0.05 || Math.hypot(h.x, h.z) > W.R * 0.95) continue;
    const dx = h.x - vor.x,
      dz = h.z - vor.z,
      l = Math.hypot(dx, dz) || 1,
      k = h.r + w.L * 0.34,
      x = h.x + (dx / l) * k,
      z = h.z + (dz / l) * k,
      d = Math.hypot(x - w.pos.x, z - w.pos.z);
    // nicht am Jäger vorbei
    if (l < w.L * 0.5 || d > W.R * weit || (d > 1e-3 && ((x - w.pos.x) * (vor.x - w.pos.x) + (z - w.pos.z) * (vor.z - w.pos.z)) / (d * (Math.hypot(vor.x - w.pos.x, vor.z - w.pos.z) || 1)) > 0.45)) continue;
    if (W.tiefe(x, z) > w.watet * 0.5) continue;
    if (d < bd) (bd = d), (b = { x, z, h });
  }
  return b;
}
export function waehle(w) {
  const a = w.art,
    W = w.welt;
  if (a.raum === 'wasser') return waehleWasser(w);
  if (a.raum !== 'land' || w.jung || a.art === 'schlange') return null;
  const folgt = w.leit && w.leit !== w,
    u = Math.random(),
    fluss = W.gelaende?.W.fluss;
  w.durst = (w.durst ?? zuf(0.2, 0.9)) + 0.14;
  if (fluss && w.durst > 1 && a.art !== 'mensch') {
    const p = ufer(w);
    if (p) {
      w.durst = 0;
      return { art: 'trinken', p, dauer: 26 };
    }
  }
  if (a.kost === 'fisch' && fluss && u < 0.62) return { art: 'fischen', dauer: zuf(16, 26), t: 0 };
  if (a.kost !== 'pflanzen' && a.art !== 'mensch') {
    if (w.masse < 60 && u < 0.55) {
      const t = W.kleintiere?.naechstes(w.pos, w.h * 1.5);
      if (t && t.pos.distanceTo(w.pos) < W.R * 1.4) return { art: 'kleinjagd', t, dauer: 9 };
    }
    if (!folgt && u < 0.72) {
      const n = 3,
        l = [];
      let g = w.gier;
      for (let i = 0; i < n; i++) {
        const vor = l.at(-1) || w.pos;
        for (let k = 0; k < 8; k++) {
          const g2 = g + zuf(-0.9, 0.9) * (1 + k * 0.4),
            d = Math.max(w.L * 1.1, W.R * 0.35),
            p = new V(vor.x + Math.sin(g2) * d, 0, vor.z + Math.cos(g2) * d);
          if (Math.hypot(p.x, p.z) < W.R * 0.85 && w.gut(p.x, p.z)) {
            l.push(p);
            g = g2;
            break;
          }
        }
      }
      if (l.length) return { art: 'faehrte', l, dauer: 30 };
    }
  }
  if (a.kost === 'pflanzen' && w.masse < 100 && u < 0.14 && w.bw.vierbein) return { art: 'graben', dauer: 7, p: null };
  return null;
}
export function tue(w, dt) {
  const A = w.aufgabe,
    W = w.welt,
    z = w.z;
  A.t0 = (A.t0 || 0) + dt;
  const fertig = () => {
    w.aufgabe = null;
    w.t = 99;
  };
  if (A.t0 > A.dauer) return fertig();
  if (A.art === 'trinken') {
    const steh = w.reichZ * (w.bw.halsL > w.bw.H * 1.6 ? 0.88 : 0.92),
      r = w.lenke(A.p, w.vg, dt, steh);
    if (r.d < steh * 1.14 && Math.abs(r.dg) < 0.5) {
      A.s = (A.s || 0) + dt;
      const u = A.s % 5.2;
      if (u < 3.7) {
        z.reich = t2.copy(A.p).setY(0.004 * w.L);
        z.maul = 0.1 + 0.09 * Math.sin(A.s * 8);
        if (Math.random() < dt * 1.6) W.puff(t1.copy(A.p), 'gischt', 1, kl(w.h * 0.012, 0.004, 0.03));
        if (u < dt) spiel('schwall', { laut: w.laut(0.22), hoehe: 1.7, pause: 2, seite: w.seite() });
      } else {
        // Kopf hoch, schlucken, Umgebung im Auge behalten
        if (u - dt < 3.7) w.bw.spiele('schlucken', 1.3);
      }
      if (A.s > 14) fertig();
    } else A.s = 0;
    return;
  }
  if (A.art === 'fischen') {
    // Wie ein Reiher: im seichten Wasser stehen, warten, zustoßen
    if (!A.p) {
      for (let i = 0; i < 40; i++) {
        const g = zuf(0, 6.28),
          r = Math.sqrt(Math.random()) * W.R * 0.8,
          x = Math.cos(g) * r,
          y = Math.sin(g) * r,
          t = W.tiefe(x, y);
        if (t > w.h * 0.12 && t < w.h * 0.62 && w.gut(x, y)) {
          A.p = new V(x, 0, y);
          break;
        }
      }
      if (!A.p) return fertig();
      A.warte = zuf(2.5, 5);
    }
    const r = A.da ? { d: 0 } : w.lenke(A.p, w.vg, dt, w.reichZ * 1.05);
    if (A.da || r.d < w.reichZ * 1.2) {
      A.da = 1;
      w.halt(dt, A.p);
      A.s = (A.s || 0) + dt;
      const lau = A.s < A.warte;
      z.ducken = 0.35;
      w.duckT = 0.3;
      t2.copy(A.p).setY(lau ? w.h * (0.24 + 0.03 * Math.sin(A.s * 1.3)) : -Math.min(0.1 * w.h, W.tiefe(A.p.x, A.p.z) * 0.6));
      z.reich = t2;
      z.blick = lau ? A.p : null;
      if (!lau && !A.zu) {
        A.zu = 1;
        w.bw.spiele('biss', 0.75);
        W.spaeter(0.28, () => {
          W.puff(A.p.clone(), 'gischt', 16, kl(w.h * 0.045, 0.01, 0.12));
          spiel('schwall', { laut: w.laut(0.9), hoehe: 0.9, seite: w.seite() });
        });
        A.fang = Math.random() < 0.5;
      }
      if (A.s > A.warte + 0.9) {
        if (A.fang) {
          w.hunger = Math.max(0, w.hunger - 0.3);
          w.bw.spiele('schlucken', 1.6);
          W.melde(`${w.nenn()} hat einen Fisch gefangen`);
        }
        Object.assign(A, { p: null, da: 0, s: 0, zu: 0 });
      }
    }
    return;
  }
  if (A.art === 'kleinjagd') {
    const t = A.t;
    if (t.weg) return fertig();
    t.jaeger = w;
    const d = Math.hypot(t.pos.x - w.pos.x, t.pos.z - w.pos.z),
      nah = w.maulZ * 1.15;
    z.blick = t.pos;
    // erst schleichen, dann losspringen
    const pirsch = A.t0 < 2.5 && d > w.L * 1.6;
    if (pirsch) {
      z.ducken = 0.6;
      w.duckT = 0.25;
    }
    w.lenke(t.pos, pirsch ? w.vg * 0.8 : w.vl, dt, 0);
    if (!pirsch && d < w.L * 1.5 && d > nah && springt(w) && !w.sprung && Math.random() < dt * 4) w.springe(kl(d / Math.max(w.v, 1), 0.3, 0.6), kl(w.h * 0.8, 0.1, 0.8));
    if (d < nah * 1.25 && !A.zu) {
      A.zu = 1;
      w.bw.spiele('biss', 0.5);
      W.spaeter(0.2, () => {
        if (!t.weg && Math.hypot(t.pos.x - w.pos.x, t.pos.z - w.pos.z) < nah * 2) {
          W.kleintiere.schnapp(t);
          w.hunger = Math.max(0, w.hunger - 0.25);
          w.bw.spiele('schlucken', 1.2);
          W.melde(`${w.nenn()} schnappt sich ${t.fliegt ? 'eine Libelle' : 'eine kleine Echse'}`);
          w.aufgabe = null;
          w.ruhe = 1;
          w.t = 0;
          w.dauer = 2.2;
        } else A.zu = 0;
      });
    }
    if (A.t0 + dt > A.dauer) t.jaeger = null;
    return;
  }
  if (A.art === 'faehrte') {
    // Nase am Boden, dann stehen bleiben, Kopf hoch, wittern
    const p = A.l[0];
    if (A.halt > 0) {
      A.halt -= dt;
      w.halt(dt);
      if (A.halt <= 0) {
        A.l.shift();
        if (!A.l.length) fertig();
      }
      return;
    }
    const r = w.lenke(p, w.vg, dt, w.r * 0.4),
      tief = weich(-0.35, 0.25, Math.sin(A.t0 * 0.9));
    if (tief > 0.05 && Math.abs(w.w) < 0.6) {
      const v = w.reichZ * 1.04;
      z.reich = t2.set(w.pos.x + Math.sin(w.gier + 0.18 * Math.sin(A.t0 * 2.1)) * v, w.h * mix(0.75, 0.16, tief), w.pos.z + Math.cos(w.gier + 0.18 * Math.sin(A.t0 * 2.1)) * v);
    }
    if (r.d < w.r * 0.6) {
      A.halt = zuf(2.4, 4);
      w.bw.spiele(Math.random() < 0.6 ? 'umsehen' : 'schnuppern', A.halt);
      if (Math.random() < 0.25) w.bruell(2);
    }
    return;
  }
  if (A.art === 'graben') {
    w.halt(dt);
    A.s = (A.s || 0) + dt;
    if (!A.los) {
      A.los = 1;
      w.bw.spiele('scharren', 3);
    }
    if (A.s < 3 && Math.random() < dt * 7) W.puff(t1.set(w.pos.x + Math.sin(w.gier) * w.reichZ * 0.8, w.L * 0.02, w.pos.z + Math.cos(w.gier) * w.reichZ * 0.8), 'staub', 1, w.L * 0.05);
    if (A.s > 2.6) {
      z.reich = t2.set(w.pos.x + Math.sin(w.gier) * w.reichZ, 0.01, w.pos.z + Math.cos(w.gier) * w.reichZ);
      z.maul = 0.12 * (1 + Math.sin(A.s * 9));
    }
  }
}
// Grasen als Folge: hinlangen, zubeißen, abreißen, mit erhobenem Kopf kauen
export function rupfe(w, h, dt) {
  const u = ((w.rz = (w.rz || 0) + dt) * mix(1, 0.55, w.bw.schwer)) % 3.4,
    z = w.z,
    W = w.welt,
    hoch = h.y > w.h * 0.8;
  if (u < 1.7) {
    const zug = weich(1.15, 1.32, u) * (1 - weich(1.4, 1.7, u));
    z.reich = t2.set(h.x + Math.sin(w.gier) * -zug * w.L * 0.05 + Math.cos(w.gier) * 0.02 * w.L * Math.sin(w.rz), h.y + zug * w.L * (hoch ? -0.035 : 0.03), h.z + Math.cos(w.gier) * -zug * w.L * 0.05);
    z.maul = u < 0.95 ? 0.55 * weich(0.3, 0.9, u) : 0;
    if (u > 1.2 && !w.gerupft) {
      w.gerupft = 1;
      W.puff(t1.set(h.x, h.y, h.z), 'blatt', hoch ? 5 : 3, kl(w.L * 0.018, 0.012, 0.09));
      if (Math.random() < 0.5) spiel('kauen_pflanzen', { laut: w.laut(0.45), pause: 1.6, seite: w.seite() });
    }
  } else {
    w.gerupft = 0;
    const heb = weich(1.7, 2.2, u) * (1 - weich(3, 3.4, u));
    z.reich = t2.set(h.x - Math.sin(w.gier) * heb * w.L * 0.03, h.y + heb * (hoch ? 0.02 : 0.07) * w.L, h.z - Math.cos(w.gier) * heb * w.L * 0.03);
    z.maul = 0.16 * (1 + Math.sin(w.rz * 9)) * 0.5;
  }
}

// ---------- Wasser ----------
export const bodennah = a => /^(opabinia|tiktaalik|diplocaulus|sahonachelys)/.test(a.id);
export const atmet = a => a.art === 'wal' || a.art === 'paddel' || a.id === 'mosasaurus';
function waehleWasser(w) {
  const M = w.welt.meer,
    a = w.art,
    u = Math.random();
  if (!M) return null;
  if (atmet(a)) {
    w.puste_ = (w.puste_ ?? zuf(0.3, 0.8)) + 0.17;
    if (w.puste_ > 1 && !w.jung) {
      w.puste_ = 0;
      return { art: 'atmen', dauer: 20 };
    }
  }
  if (w.boden || bodennah(a)) {
    if (u < 0.55 && M.weide.length) {
      let b = null,
        bd = 1e9;
      for (let i = 0; i < 12; i++) {
        const p = M.weide[(Math.random() * M.weide.length) | 0],
          d = p.distanceTo(w.pos);
        if (d < bd && d > w.L * 0.8) (bd = d), (b = p);
      }
      if (b) return { art: 'grund', p: b, dauer: 16 };
    }
    if (u < 0.75) return { art: 'ruhen', dauer: zuf(3, 7) };
  }
  if (a.kost !== 'pflanzen' && !w.jung && !w.boden && u < 0.7) {
    const f = M.beute(w.pos, w.L);
    if (f) return { art: 'schwarm', f, dauer: 15, tief: a.id === 'megalodon' };
  }
  return null;
}
// Liefert Ziel, Tempo und Halteabstand für schwimm()
export function tueWasser(w, dt, aus) {
  const A = w.aufgabe,
    W = w.welt,
    M = W.meer,
    z = w.z;
  A.t0 = (A.t0 || 0) + dt;
  if (!M || A.t0 > A.dauer) {
    if (A.f) A.f.jaeger = null;
    w.aufgabe = null;
    w.t = 99;
    return;
  }
  if (A.art === 'ruhen') {
    aus.ziel = t2.set(w.pos.x + Math.sin(w.gier) * w.L, M.hoehe(w.pos.x, w.pos.z), w.pos.z + Math.cos(w.gier) * w.L);
    aus.v = w.pos.y > M.hoehe(w.pos.x, w.pos.z) + w.L * 0.14 ? w.vg * 0.7 : 0;
  } else if (A.art === 'atmen') {
    // Schräg nach oben, kurz an der Oberfläche schnaufen, wieder abtauchen
    if (!A.p) {
      const g = w.gier + zuf(-0.4, 0.4),
        d = Math.min((M.S - w.pos.y) * 1.8 + w.L, W.R * 0.8);
      A.p = new V(w.pos.x + Math.sin(g) * d, M.S, w.pos.z + Math.cos(g) * d);
      const r = Math.hypot(A.p.x, A.p.z);
      if (r > W.R * 0.75) A.p.x *= (W.R * 0.75) / r, (A.p.z *= (W.R * 0.75) / r);
    }
    aus.ziel = A.p;
    aus.v = w.vg * 1.5;
    w.oben_ = 1;
    if (w.pos.y > M.S - w.L * 0.17 && !A.da) {
      A.da = A.t0;
      const k = t1.copy(w.bw.maulPos).multiplyScalar(w.s).setY(M.S - w.L * 0.01);
      W.puff(k.clone(), 'blase', 16, w.L * 0.03);
      spiel('schwall', { laut: w.laut(0.8), hoehe: kl(1.4 - w.L * 0.05, 0.7, 1.5), seite: w.seite() });
      w.rufe(0.35);
    }
    if (A.da && A.t0 > A.da + 1.6) {
      w.aufgabe = null;
      w.oben_ = 0;
      w.t = 0;
      w.dauer = zuf(4, 7);
      w.neuesZiel();
      w.ziel.y = M.hoehe(w.ziel.x, w.ziel.z) + w.L * 0.5;
    }
  } else if (A.art === 'grund') {
    aus.ziel = A.p;
    aus.halt = w.maulZ * 0.95;
    aus.v = w.vg * 1.2;
    const d = Math.hypot(A.p.x - w.pos.x, A.p.z - w.pos.z);
    if (d < w.maulZ * 1.5) {
      A.s = (A.s || 0) + dt;
      z.reich = t2.copy(A.p).setY(Math.max(M.hoehe(A.p.x, A.p.z) + w.L * 0.02, Math.min(A.p.y, w.pos.y)));
      z.blick = A.p;
      z.maul = 0.3 * (0.5 + 0.5 * Math.sin(A.s * 6));
      if (Math.random() < dt * 2.2) W.puff(t1.copy(z.reich), 'staub', 2, w.L * 0.035);
      if (A.s > 5) (w.aufgabe = null), (w.t = 99);
    }
  } else if (A.art === 'schwarm') {
    const f = A.f;
    if (f.weg) {
      w.aufgabe = null;
      w.t = 99;
      return;
    }
    const d = f.pos.distanceTo(w.pos),
      stoss = d < w.L * 1.5 || A.los;
    z.blick = f.pos;
    aus.ziel = t2.copy(f.pos);
    if (A.tief && !stoss) aus.ziel.y = Math.max(M.hoehe(f.pos.x, f.pos.z) + w.L * 0.2, f.pos.y - w.L * 0.5); // Haie kommen von unten
    aus.v = stoss ? w.vl * 0.9 : w.vg * 1.7;
    if (stoss && !A.los) {
      A.los = A.t0;
      f.jaeger = w;
      spiel('schwall', { laut: w.laut(0.6), hoehe: kl(1.5 - w.L * 0.06, 0.7, 1.6), pause: 1, seite: w.seite() });
    }
    const m = t1.copy(w.bw.maulPos).multiplyScalar(w.s).setY(w.bw.maulPos.y * w.s + w.pos.y);
    if (stoss) z.maul = Math.max(z.maul, 0.75 * weich(w.L * 0.6, w.L * 0.2, m.distanceTo(f.pos)));
    if (m.distanceTo(f.pos) < w.L * 0.13 && !A.zu) {
      A.zu = 1;
      w.bw.spiele('biss', 0.55);
      W.puff(f.pos.clone(), 'blase', 8, w.L * 0.025);
      W.spaeter(0.22, () => {
        M.verschlucke(f);
        w.hunger = Math.max(0, w.hunger - 0.2);
        spiel('biss', { laut: w.laut(0.6), hoehe: kl(1.55 - w.L * 0.06, 0.75, 1.7), seite: w.seite() });
        w.bw.spiele('schlucken', 0.9);
        w.aufgabe = null;
        w.t = 0;
        w.dauer = zuf(1.5, 4);
        w.neuesZiel();
      });
    }
    if (A.los && A.t0 > A.los + 4.5 && !A.zu) {
      f.jaeger = null;
      w.aufgabe = null;
      w.t = 99;
    }
  }
}
// Boden, Felsen und Oberfläche im Meer: vorausschauen und rechtzeitig ausweichen
export function weicheAus(w, dx) {
  const W = w.welt,
    M = W.meer;
  if (!M) return;
  const vor = w.L * 0.55 + w.v * 0.7,
    l = Math.hypot(dx.x, dx.z) || 1,
    x = w.pos.x + (dx.x / l) * vor,
    z = w.pos.z + (dx.z / l) * vor,
    g = Math.max(M.hoehe(x, z), M.hoehe(w.pos.x, w.pos.z)),
    platz = w.L * (bodennah(w.art) ? 0.05 : 0.2),
    frei = w.pos.y - g - platz;
  if (frei < 0) dx.y += kl(-frei / (w.L * 0.25), 0, 1.4) * (bodennah(w.art) && w.aufgabe ? 0.4 : 1);
  if (M.hoehe(x, z) > w.pos.y) {
    dx.x -= (x / W.R) * 1.2;
    dx.z -= (z / W.R) * 1.2;
  }
  for (const h of W.hindernisse) {
    if (w.pos.y > h.h + w.L * 0.14) continue;
    const ex = w.pos.x - h.x,
      ez = w.pos.z - h.z,
      e = Math.hypot(ex, ez) || 0.01,
      m = h.r + w.L * 0.3 + w.v * 0.6;
    if (e > m) continue;
    const s = Math.sign(-ez * dx.x + ex * dx.z) || 1,
      k = ((m - e) / (m - h.r * 0.8)) * 1.9;
    dx.x += ((ex / e) * 0.8 - (ez / e) * s * 0.8) * k;
    dx.z += ((ez / e) * 0.8 + (ex / e) * s * 0.8) * k;
    dx.y += k * 0.35;
  }
}
export function klemme(w) {
  const W = w.welt,
    M = W.meer;
  if (!M) return;
  for (const h of W.hindernisse) {
    if (w.pos.y > h.h + w.L * 0.05) continue;
    for (const q of [0.28, 0, -0.25]) {
      const ex = w.pos.x + Math.sin(w.gier) * q * w.L - h.x,
        ez = w.pos.z + Math.cos(w.gier) * q * w.L - h.z,
        e = Math.hypot(ex, ez) || 0.01,
        t = h.r + w.L * 0.07 - e;
      if (t > 0) {
        w.pos.x += (ex / e) * t * 0.25;
        w.pos.z += (ez / e) * t * 0.25;
      }
    }
  }
}
