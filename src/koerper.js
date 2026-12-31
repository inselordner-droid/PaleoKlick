// Feste Körper: Jedes Tier besteht für Zusammenstöße aus Kugeln entlang seiner Knochen, vom Maul bis zur Schwanzspitze.
// Wie dick jede Kugel ist, wird an der Haut des Modells gemessen. Der Rumpf reicht bis zum Boden (Beine), Hals und Schwanz nicht.
import * as THREE from 'three';
import { bodennah } from './verhalten.js';
const v = new THREE.Vector3(),
  kl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  RUMPF = 0,
  HALS = 1,
  SCHWANZ = 2;

// Halbe Körperbreite und -höhe an jedem Knochen der Körperachse, einmal je Modell gemessen
function dicke(bw, wurzel, kette) {
  const netze = [];
  wurzel.traverse(o => o.isSkinnedMesh && o.userData.ruhe && netze.push(o));
  const g = netze[0]?.geometry;
  if (g?.userData.dicke) return g.userData.dicke;
  const X = kette.map(() => []);
  for (const n of netze) {
    const P = n.geometry.attributes.position,
      J = n.geometry.attributes.skinIndex,
      W = n.geometry.attributes.skinWeight,
      // Atem- und Muskelknochen tragen die Haut von Bauch, Brust und Schenkeln: Sie zählen zum nächsten Wirbel
      zu = n.skeleton.bones.map(b => {
        const k = kette.findIndex(i => bw.k[i].n === b.name);
        if (k >= 0 || !/^(atem|jig(Bauch|Brust|Schulter|Nacken|Keule))/.test(b.name)) return k;
        const z = bw.k[bw.i[b.name]]?.r.z;
        return z === undefined ? -1 : kette.reduce((m, i, j) => (bw.rumpf.includes(i) && Math.abs(bw.k[i].r.z - z) < Math.abs(bw.k[kette[m]].r.z - z) ? j : m), 0);
      }),
      st = Math.max(1, (P.count / 16000) | 0);
    for (let i = 0; i < P.count; i += st) {
      let b = -1,
        g = 0;
      for (let c = 0; c < 4; c++) if (W.getComponent(i, c) > g) ((g = W.getComponent(i, c)), (b = J.getComponent(i, c)));
      const k = zu[b] ?? -1;
      if (k < 0) continue;
      v.fromBufferAttribute(P, i).applyMatrix4(n.userData.ruhe).sub(bw.k[kette[k]].r);
      X[k].push(Math.max(Math.abs(v.x), Math.min(Math.abs(v.y), Math.abs(v.x) * 1.5)));
    }
  }
  const L = bw.L,
    r = X.map(x => (x.length > 12 ? x.sort((a, b) => a - b)[(x.length * 0.88) | 0] : 0));
  // Lücken aus den Nachbarn füllen
  for (let i = 0; i < r.length; i++) if (!r[i]) r[i] = r[i - 1] || r.find((x, k) => k > i && x) || L * 0.03;
  // Der Rumpf ist überall rund, auch wo ein Wirbel kaum Haut trägt; Schwanz und Hals verjüngen sich gleichmäßig
  const nr = kette.filter(i => bw.rumpf.includes(i)).length,
    dick = Math.max(...r.slice(0, nr)),
    g2 = r.map((x, i) => Math.max(x, 0.7 * Math.min(r[i - 1] ?? 0, r[i + 1] ?? 0), i < nr ? dick * 0.6 : 0));
  const aus = g2.map(x => kl(x, L * 0.006, L * 0.16));
  if (g) g.userData.dicke = aus;
  return aus;
}
export function baueKoerper(w) {
  const b = w.bw,
    vorn = [...b.rumpf.slice(1), ...b.hals, b.kopf, ...(b.kopfTip !== undefined ? [b.kopfTip] : [])],
    hint = b.schwanz.slice(),
    ix = [...new Set([b.rumpf[0], ...vorn, ...hint])].filter(i => b.k[i]),
    r = dicke(b, w.obj, ix),
    R = new Set(b.rumpf),
    S = new Set(hint);
  const P = ix.map((i, k) => ({ i, r: r[k] * w.s, art: w.art.raum === 'land' || w.art.raum === 'luft' ? (R.has(i) ? RUMPF : S.has(i) ? SCHWANZ : HALS) : S.has(i) ? SCHWANZ : HALS, x: 0, y: 0, z: 0 }));
  if (w.art.art === 'mensch') for (const p of P) ((p.art = RUMPF), (p.r = 0.22 * w.s));
  w.kp = P;
}
export function lies(w) {
  const b = w.bw,
    S = Math.sin(w.gier),
    C = Math.cos(w.gier),
    h = w.pos.y + (w.yo || 0) + (w.sprungH || 0);
  let m = 0;
  for (const p of w.kp) {
    const q = b.k[p.i].mp,
      x = q.x * w.s,
      z = q.z * w.s;
    p.x = w.pos.x + x * C + z * S;
    p.z = w.pos.z + z * C - x * S;
    p.y = h + q.y * w.s;
    m = Math.max(m, Math.hypot(x, z) + p.r);
  }
  w.kr = m;
}
const vorrang = w => {
  const f = w.zustand === 'futter' && w.happen;
  if (!f || f.weg) return 0;
  const d = w.pos.distanceTo(f.pos);
  return w.welt.wesen.every(o => o === w || o.zustand !== 'futter' || o.happen !== f || o.pos.distanceTo(f.pos) >= d) ? 1 : 0;
};
const kampf = (a, b) => a.opfer === b || b.opfer === a || (a.zustand === 'wehren' && a.feind === b) || (b.zustand === 'wehren' && b.feind === a);
// Wie tief stecken zwei Kugeln ineinander? Rümpfe am Boden zählen als Säulen
let rand = 0; // Beim Trennen halten alle etwas Abstand, damit man Berührungen gar nicht erst sieht
function tief(a, p, b, q, wasser) {
  const x = p.x - q.x,
    z = p.z - q.z,
    s = p.r + q.r + rand * (Math.min(p.r, q.r) * 0.3 + Math.min(a.L, b.L) * 0.012),
    f = x * x + z * z;
  if (f >= s * s) return 0;
  let y = p.y - q.y;
  if (!wasser && ((p.art === RUMPF && a.amBoden && y > 0) || (q.art === RUMPF && b.amBoden && y < 0))) y = 0;
  const e = Math.sqrt(f + y * y);
  return e < s ? s - e : 0;
}
export function paar(a, b, wasser, tu) {
  if (Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) > (a.kr + b.kr) * 1.04) return 0;
  const k = kampf(a, b);
  if (k && (a.sprung || b.sprung)) return 0;
  let m = 0;
  for (const p of a.kp) {
    if (k && p.art !== RUMPF && !wasser) continue;
    if (k && wasser && p.art === HALS && a.opfer === b) continue;
    for (const q of b.kp) {
      if (k && q.art !== RUMPF && !wasser) continue;
      if (k && wasser && q.art === HALS && b.opfer === a) continue;
      const t = tief(a, p, b, q, wasser);
      if (t > 0) {
        tu?.(p, q, t);
        m = Math.max(m, t / Math.min(p.r, q.r));
      }
    }
  }
  return m;
}
export function ragt(w, h, p, wasser) {
  // Felsen werden nach oben schmaler, Stämme nicht
  const u = p.art === RUMPF && !wasser ? w.pos.y : p.y - p.r * 0.7,
    oben = h.h;
  if (u > oben * 0.98) return 0;
  const r = h.h > h.r * 6 ? h.r : h.r * Math.sqrt(Math.max(0.05, 1 - Math.max(0, u / oben) ** 2)),
    e = Math.hypot(p.x - h.x, p.z - h.z);
  return Math.max(0, r + p.r * (wasser ? 0.8 : 0.9) - e);
}
const niedrig = (w, h) => h.h < w.h * 0.12 || (w.sprung && h.h < w.h * 0.75);

// Löst Überschneidungen: schieben und wegdrehen, der Schwerere bleibt eher stehen. anfang = sofort und ganz (beim Aufstellen)
export function trenne(W, dt, anfang) {
  const L = W.wesen,
    wasser = W.raum === 'wasser',
    M = W.meer;
  for (const w of L) {
    if (!w.kp) baueKoerper(w);
    lies(w);
    w.dx = w.dy = w.dz = w.dg = 0;
    w.enge = 0;
    w.z.biegS = (w.z.biegS || 0) * Math.exp(-0.9 * dt);
    w.z.biegH = (w.z.biegH || 0) * Math.exp(-0.9 * dt);
  }
  const druck = (w, p, nx, ny, nz, t) => {
    const lx = p.x - w.pos.x,
      lz = p.z - w.pos.z,
      hebel = (lz * nx - lx * nz) / (lx * lx + lz * lz + w.L * w.L * 0.06),
      starr = 1 / (1 + Math.abs(hebel) * Math.hypot(lx, lz) * 0.8);
    // tiefster Stoß zählt, nicht die Summe vieler Kugeln
    const s = t * starr;
    if (Math.abs(nx * s) > Math.abs(w.dx) || w.dx * nx < 0) w.dx = w.dx * nx < 0 ? w.dx + nx * s : nx * s;
    if (Math.abs(nz * s) > Math.abs(w.dz) || w.dz * nz < 0) w.dz = w.dz * nz < 0 ? w.dz + nz * s : nz * s;
    if (Math.abs(ny * s) > Math.abs(w.dy)) w.dy = ny * s;
    const g = hebel * t * 0.7;
    if (Math.abs(g) > Math.abs(w.dg)) w.dg = g;
    w.enge = Math.max(w.enge, t / p.r);
    // Hals und Schwanz biegen sich zur freien Seite weg
    if (p.art !== RUMPF && !anfang) {
      const e = lx * lx + lz * lz + w.L * w.L * 0.02,
        b = kl((((lz * nx - lx * nz) * t) / e) * 5 * dt * 3, -2.2 * dt, 2.2 * dt);
      if (p.art === SCHWANZ) w.z.biegS = kl((w.z.biegS || 0) + b, -0.75, 0.75);
      else w.z.biegH = kl((w.z.biegH || 0) + b, -0.6, 0.6);
    }
    // Wer hineinläuft, bremst
    const v = Math.sin(w.gier) * nx + Math.cos(w.gier) * nz;
    if (v < -0.2 && !anfang) w.v *= Math.exp(v * 5 * dt);
  };
  for (let i = 0; i < L.length; i++)
    for (let j = i + 1; j < L.length; j++) {
      const a = L[i],
        b = L[j];
      let T = 0,
        P,
        Q;
      rand = 1;
      paar(a, b, wasser, (p, q, t) => {
        if (t > T) ((T = t), (P = p), (Q = q));
      });
      rand = 0;
      if (!T) continue;
      let x = P.x - Q.x,
        y = wasser || (!a.amBoden && !b.amBoden) ? P.y - Q.y : 0,
        z = P.z - Q.z,
        l = Math.hypot(x, y, z);
      // Genau übereinander: über die Körpermitten auseinander
      if (l < (P.r + Q.r) * 0.25) {
        x = a.pos.x - b.pos.x + 0.001;
        y = 0;
        z = a.pos.z - b.pos.z;
        l = Math.hypot(x, z) || 1;
      }
      const ma = a.masse * (a.liegt || vorrang(a) ? 20 : 1),
        mb = b.masse * (b.liegt || vorrang(b) ? 20 : 1),
        fa = kl(mb / (ma + mb), 0.04, 0.96);
      T *= 1.04;
      druck(a, P, x / l, y / l, z / l, T * fa);
      druck(b, Q, -x / l, -y / l, -z / l, T * (1 - fa));
    }
  for (const w of L) {
    if (!anfang) {
      // So schnell, wie das Tier selbst ausweichen könnte; steckt es tief drin, etwas schneller
      const c = Math.max(w.vg, Math.abs(w.v) * 0.8) * (1 + 1.6 * kl(w.enge * 1.5 - 0.3)) * dt,
        l = Math.hypot(w.dx, w.dy, w.dz),
        f = l ? Math.min(1 - Math.exp(-14 * dt), c / l) : 0;
      w.dx *= f;
      w.dy *= f;
      w.dz *= f;
      w.dg = kl(w.dg * (1 - Math.exp(-14 * dt)), -w.wmax * dt, w.wmax * dt);
    } else w.dg = kl(w.dg, -0.2, 0.2);
    w.pos.x += w.dx;
    w.pos.z += w.dz;
    if (wasser && !w.boden) w.pos.y += w.dy;
    w.gier += w.dg;
    if (w.luft > 0.5 && !wasser) continue;
    if (w.enge) lies(w);
    // Felsen, Stämme und Bäume geben nicht nach
    for (const h of W.hindernisse) {
      if (niedrig(w, h) || Math.hypot(h.x - w.pos.x, h.z - w.pos.z) > h.r + w.kr) continue;
      let T = 0,
        P;
      for (const p of w.kp) {
        const t = ragt(w, h, p, wasser);
        if (t > T) ((T = t), (P = p));
      }
      if (!T) continue;
      const x = P.x - h.x,
        z = P.z - h.z,
        l = Math.hypot(x, z) || 0.01;
      w.dx = w.dz = w.dy = w.dg = 0;
      druck(w, P, x / l, 0, z / l, T);
      const f = anfang || P.art === RUMPF ? 1 : 1 - Math.exp(-12 * dt);
      w.pos.x += w.dx * f;
      w.pos.z += w.dz * f;
      if (wasser && !w.boden && !anfang) w.pos.y += Math.min(T * 0.5, w.vg * 0.6 * dt); // im Wasser auch darüber hinweg
      w.gier += anfang ? w.dg : kl(w.dg * f, -w.wmax * dt, w.wmax * dt);
      lies(w);
    }
    // Im Meer: Kopf, Flossen und Schwanz bleiben über dem Grund
    if (M && !w.boden) {
      let t = 0;
      for (const p of w.kp) t = Math.max(t, M.hoehe(p.x, p.z) + p.r * (bodennah(w.art) ? 0.25 : 0.9) - p.y);
      if (t > 0) {
        w.pos.y += t * (anfang ? 1 : 1 - Math.exp(-8 * dt));
        w.vy = Math.max(w.vy, 0);
      }
    }
  }
}
// Vorausschauen: Wo bin ich gleich, und ist dort schon jemand? Lenkt dx zur freien Seite und liefert, wie schnell es noch gehen darf
export function vorsicht(w, dx) {
  const W = w.welt;
  if (!w.kp || !w.kr) return 1;
  let tempo = 1;
  const S = Math.sin(w.gier),
    C = Math.cos(w.gier),
    v = Math.max(Math.abs(w.v), w.vg * 0.5),
    weit = v * 1.3 + w.L * 0.12,
    wasser = W.raum === 'wasser',
    ich = w.kp;
  // Wer dem Futter am nächsten ist, hat Vorrang und lässt sich nicht abdrängen
  const erster = !!vorrang(w);
  for (const o of W.wesen) {
    if (o === w || !o.kp || o === w.opfer || kampf(w, o)) continue;
    if (!wasser && w.amBoden !== o.amBoden) continue;
    if (Math.hypot(o.pos.x - w.pos.x, o.pos.z - w.pos.z) > w.kr + o.kr + weit) continue;
    let T = 0,
      nx = 0,
      nz = 0,
      ny = 0,
      vorn = 0;
    // andere bewegen sich mit
    const ox = (Math.sin(o.gier) * o.v - S * w.v) * 0.7,
      oz = (Math.cos(o.gier) * o.v - C * w.v) * 0.7;
    for (let i = 0; i < ich.length; i += 2) {
      const p = ich[i];
      for (let k = 0; k < o.kp.length; k += 2) {
        const q = o.kp[k];
        let y = p.y - q.y;
        if (!wasser && (p.art === RUMPF || q.art === RUMPF)) y = 0;
        const m = p.r + q.r + w.L * 0.09;
        for (const u of [0, 1]) {
          const x = p.x - q.x - ox * u,
            z = p.z - q.z - oz * u,
            e = Math.hypot(x, y, z),
            t = (m - e) / m;
          if (t > T) {
            T = t;
            nx = x / (e || 1);
            nz = z / (e || 1);
            ny = y / (e || 1);
            vorn = (q.x - w.pos.x) * S + (q.z - w.pos.z) * C;
          }
        }
      }
    }
    if (T <= 0) continue;
    // seitlich vorbei, nicht nur zurück
    const s = Math.sign(-nz * S + nx * C) || 1,
      g = kl(o.masse / (w.masse + 1), 0.35, 1.8) * (erster ? 0.7 : 2.6) * T;
    dx.x += (nx + C * s * 0.7) * g;
    dx.z += (nz - S * s * 0.7) * g;
    if (wasser) dx.y += ny * g;
    if (vorn > 0 && !erster && w.zustand !== 'flucht') tempo = Math.min(tempo, 1 - 0.8 * kl(T * 1.6) * kl(o.masse / w.masse, 0.2, 1));
  }
  return tempo;
}
