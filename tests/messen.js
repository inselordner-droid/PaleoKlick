// Misst im Browser, ob Füße rutschen, einsinken oder schweben, ob Haut reißt und ob Gelenke rucken (Aufruf über tests/messen.mjs)
import * as THREE from 'three';
import { Bewegung } from '../src/bewegung.js';
import { tierModell } from '../src/laden.js';
import { TIER } from '../src/daten/tiere.js';
const V3 = THREE.Vector3,
  D = 1 / 60;
const GANG = {
  steh: { v: 0 },
  geh: { v: a => a.geh },
  trab: { v: a => (a.geh + a.lauf) / 2 },
  lauf: { v: a => a.lauf },
  kurve: { v: a => a.geh, w: 0.6 },
  dreh: { v: 0, w: 0.8 },
  friss: { v: 0, reich: 0.02 },
  lieg: { v: 0, lieg: 1, t: 5 },
  bruell: { v: 0, akt: 'bruellen' },
};
window.messen = async (id, welche = Object.keys(GANG)) => {
  const a = TIER[id],
    m = await tierModell(id),
    N = [];
  m.szene.updateMatrixWorld(true);
  m.szene.traverse(o => o.isSkinnedMesh && N.push(o));
  // Punkte vorbereiten
  const nz = N.map(o => {
    const g = o.geometry,
      n = g.attributes.position.count,
      P = new Float32Array(n * 3),
      J = new Uint16Array(n * 4),
      W = new Float32Array(n * 4),
      v = new V3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.bindMatrix);
      P.set([v.x, v.y, v.z], i * 3);
      let s = 0;
      for (let k = 0; k < 4; k++) {
        J[i * 4 + k] = g.attributes.skinIndex.getComponent(i, k);
        s += W[i * 4 + k] = g.attributes.skinWeight.getComponent(i, k);
      }
      for (let k = 0; k < 4; k++) W[i * 4 + k] /= s || 1;
    }
    return { o, n, P, J, W, ix: g.index ? g.index.array : null };
  });
  const M4 = new THREE.Matrix4();
  const mats = q => {
    q.o.updateMatrixWorld();
    q.m = q.o.skeleton.bones.map((b, i) => M4.multiplyMatrices(b.matrixWorld, q.o.skeleton.boneInverses[i]).elements.slice());
  };
  const punkt = (q, i, out) => {
    const x = q.P[i * 3],
      y = q.P[i * 3 + 1],
      z = q.P[i * 3 + 2];
    let X = 0,
      Y = 0,
      Z = 0;
    for (let k = 0; k < 4; k++) {
      const w = q.W[i * 4 + k];
      if (!w) continue;
      const e = q.m[q.J[i * 4 + k]];
      X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]);
      Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]);
      Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]);
    }
    return out.set(X, Y, Z);
  };
  const namen = nz.map(q => q.o.skeleton.bones.map(b => b.name));
  const aus = {};
  const ruheM = nz.map(q => {
    mats(q);
    return q.m;
  });
  for (const w of welche) {
    const s = GANG[w],
      bw = new Bewegung(m.szene, m.clips, a),
      H = bw.H,
      pos = new V3(),
      v = typeof s.v === 'function' ? s.v(a) : 0;
    let gier = 0;
    bw.phase = 0;
    bw.zeit = 3;
    m.szene.rotation.y = 0;
    bw.setze(pos, 0);
    // Sohlen je Bein
    const sohle = bw.beine.map(b => {
      const nm = new Set([bw.k[b.c[2]].n, bw.k[b.c[3]].n, bw.k[bw.zehen[b.hinten ? 'H' : 'V'][b.s > 0 ? 0 : 1]]?.n]),
        l = [];
      nz.forEach((q, qi) => {
        q.m = ruheM[qi];
        for (let i = 0; i < q.n; i++) {
          let g = 0;
          for (let k = 0; k < 4; k++) if (nm.has(namen[qi][q.J[i * 4 + k]])) g += q.W[i * 4 + k];
          if (g > 0.6) l.push([q, i, punkt(q, i, new V3()).y]);
        }
      });
      const u = Math.min(...l.map(x => x[2]));
      return l
        .filter(x => x[2] < u + H * 0.05)
        .filter((_, i, A) => A.length < 200 || i % Math.ceil(A.length / 200) === 0)
        .map(x => ({ q: x[0], i: x[1], p: new V3(), alt: new V3() }));
    });
    const z = { v, w: s.w || 0, luft: 0, liegen: s.lieg || 0 };
    if (s.reich) z.reich = new V3(0, s.reich * H, bw.reichZ * 0.95);
    const vor = 150,
      n = Math.round((s.t || 3) * 60),
      r = { tief: 0, schweb: 0, rutsch: 0, ruck: 0, streck: 0, dehn: 0, bauch: 0, hub: 9 };
    const alt = bw.k.map(() => new THREE.Quaternion()),
      dv = bw.k.map(() => null);
    const st = bw.beine.map(() => ({ weg: 0, an: false, max: 0 }));
    const t0 = new V3(),
      t1 = new V3(),
      ax = new V3(),
      dq = new THREE.Quaternion();
    for (let f = 0; f < vor + n; f++) {
      if (f === vor && s.akt) bw.spiele(s.akt, 1.8);
      gier += (s.w || 0) * D;
      pos.x += Math.sin(gier) * v * D;
      pos.z += Math.cos(gier) * v * D;
      bw.pos.copy(pos);
      bw.gier = gier;
      bw.update(D, z);
      m.szene.position.copy(pos);
      m.szene.rotation.y = gier;
      if (f < vor - 2) continue;
      m.szene.updateMatrixWorld(true);
      nz.forEach(mats);
      // Ruck: Änderung der Drehgeschwindigkeit je Bild
      bw.k.forEach((j, i) => {
        if (/^(lid|auge|jig|z\d)|_t$/.test(j.n)) return;
        dq.copy(alt[i]).invert().multiply(j.b.quaternion);
        if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
        const x = 2 * Math.acos(Math.min(1, dq.w)),
          l = Math.sqrt(Math.max(1e-12, 1 - dq.w * dq.w)),
          o = new V3(dq.x / l, dq.y / l, dq.z / l).multiplyScalar(x);
        if (dv[i] && f >= vor) {
          // auf die Schrittfrequenz bezogen: so weit müsste ein gleichmäßig schwingender Knochen ausschlagen
          const c = (o.distanceTo(dv[i]) * 180) / Math.PI / Math.max(0.044, (6.28 * (bw.f0 || 0) * D) ** 2);
          if (c > r.ruck) ((r.ruck = c), (r.ruckK = j.n), (r.ruckF = f - vor));
        }
        dv[i] = f >= vor - 1 ? o.clone() : null;
        alt[i].copy(j.b.quaternion);
      });
      // Sohlen
      bw.beine.forEach((b, bi) => {
        const S = sohle[bi],
          x = st[bi];
        let u = 9e9;
        for (const e of S) {
          e.alt.copy(e.p);
          punkt(e.q, e.i, e.p);
          u = Math.min(u, e.p.y);
        }
        u /= H;
        if (f < vor) return;
        if (-u > r.tief) ((r.tief = -u), (r.tiefB = b.hinten ? 'H' : 'V'));
        if (b.schwingt) {
          x.an = false;
          x.hub = Math.max(x.hub || 0, u);
        } else {
          if (!x.an) {
            if (x.hub !== undefined && x.dran) r.hub = Math.min(r.hub, x.hub);
            x.an = true;
            x.weg = 0;
            x.hub = undefined;
            x.dran = f > vor + 3;
            x.r = new V3();
          } else if (!s.lieg) {
            if (u > r.schweb) ((r.schweb = u), (r.schwebB = b.hinten ? 'H' : 'V'));
            // Punkte, die in beiden Bildern Bodenkontakt haben
            let c = 0;
            t0.set(0, 0, 0);
            for (const e of S)
              if (e.p.y < (u + 0.012) * H && e.alt.y < (u + 0.02) * H) {
                t0.add(t1.copy(e.p).sub(e.alt).setY(0));
                c++;
              }
            if (c) x.r.add(t0.divideScalar(c));
            const g = x.r.length() / H;
            if (g > r.rutsch) ((r.rutsch = g), (r.rutschB = b.hinten ? 'H' : 'V'));
          }
        }
        const j = i => bw.k[b.c[i]].mp,
          l = j(0).distanceTo(j(2)) / (b.l1 + b.l2);
        r.streck = Math.max(r.streck, l);
        // Knie über der Hüfte: das Bein klappt über den Rücken
        const kn = (j(1).y - j(0).y) / H;
        if (!s.lieg && kn > (r.knie || 0)) r.knie = kn;
      });
      // Haut: 8 Bilder je Bewegung
      if ((f - vor) % Math.ceil(n / 8) === 5)
        nz.forEach((q, qi) => {
          if (!q.R) {
            const jetzt = q.m;
            q.m = ruheM[qi];
            q.R = [];
            const e = q.ix,
              p = i => punkt(q, i, new V3());
            for (let i = 0; i < e.length; i += 3)
              for (const [x, y] of [
                [e[i], e[i + 1]],
                [e[i + 1], e[i + 2]],
              ]) {
                const l = p(x).distanceTo(p(y));
                if (l > a.laenge * 0.002) q.R.push([x, y, l]);
              }
            q.m = jetzt;
          }
          const Q = [],
            ort = {};
          let schlimm = 0;
          for (const [x, y, l] of q.R) {
            const d = punkt(q, x, t0).distanceTo(punkt(q, y, t1)) / l;
            if (d > 1.8) {
              schlimm++;
              let k = 0;
              for (let c = 1; c < 4; c++) if (q.W[x * 4 + c] > q.W[x * 4 + k]) k = c;
              const nn = namen[qi][q.J[x * 4 + k]];
              ort[nn] = (ort[nn] || 0) + 1;
            }
            Q.push(d);
          }
          const an = (schlimm / Math.max(1, q.R.length)) * 1000;
          if (an > r.dehn) {
            r.dehn = an;
            r.dehnK = Object.entries(ort)
              .sort((x, y) => y[1] - x[1])
              .slice(0, 3)
              .map(x => x[0] + ':' + x[1])
              .join(' ');
          }
          if (a.raum !== 'wasser') {
            let u = 0,
              wo = '';
            for (let i = 0; i < q.n; i += 3) {
              const y = punkt(q, i, t0).y;
              if (y < u) ((u = y), (wo = i));
            }
            if (-u / H > r.bauch) {
              r.bauch = -u / H;
              let k = 0;
              for (let c = 1; c < 4; c++) if (q.W[wo * 4 + c] > q.W[wo * 4 + k]) k = c;
              r.bauchK = namen[qi][q.J[wo * 4 + k]];
            }
          }
        });
    }
    aus[w] = r;
    bw.k.forEach(j => {
      j.b.quaternion.identity();
      j.b.position.copy(j.t);
      j.b.scale.set(1, 1, 1);
    });
    m.szene.position.set(0, 0, 0);
  }
  return { H: new Bewegung(m.szene, m.clips, a).H, feder: new Bewegung(m.szene, m.clips, a).federarm, art: a.art, aus };
};
// Verlauf eines Beins Bild für Bild
window.verlauf = async (id, v, w, bein, n = 130, vor = 200) => {
  const a = TIER[id],
    m = await tierModell(id),
    bw = new Bewegung(m.szene, m.clips, a),
    pos = new V3(),
    o = [];
  bw.phase = 0;
  bw.zeit = 3;
  bw.setze(pos, 0);
  let gier = 0;
  for (let f = 0; f < vor + n; f++) {
    gier += w * D;
    pos.x += Math.sin(gier) * a[v] * D;
    pos.z += Math.cos(gier) * a[v] * D;
    bw.pos.copy(pos);
    bw.gier = gier;
    bw.update(D, { v: a[v], w });
    const b = bw.beine[bein],
      r = x => +x.toFixed(3);
    if (f >= vor)
      o.push(
        [
          b.schwingt ? 1 : 0,
          r(b.q),
          r(b.kippG),
          r(b.kipp + b.mehr),
          r(b.zeheG),
          r(bw.tief / bw.H),
          r(bw.rest / bw.H),
          r(bw.k[b.c[2]].mp.distanceTo(bw.k[b.c[0]].mp) / (b.l1 + b.l2)),
          r(bw.k[b.c[3]].mp.y / bw.H),
          r(bw.k[b.c[3]].mp.z / bw.H),
          ...[0, 1, 2, 3].map(i => r(bw.k[b.c[i]].lq.x)),
        ].join('\t')
      );
  }
  if (bw.clipLam) o.unshift('Schrittlänge ' + bw.clipLam / bw.H + ' H, Dauer ' + bw.clips.gehen.d + ', H ' + bw.H);
  return o.join('\n');
};
window.messbereit = 1;
