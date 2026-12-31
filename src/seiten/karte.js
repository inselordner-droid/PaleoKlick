// Runde Übersichtskarte: Norden oben, Wasser blau, jedes Tier ein Pfeil in Laufrichtung, der helle Fächer ist der Blick der Kamera
import { S } from './gemein.js';
let grund = null,
  fuer = null;
function maleGrund(W) {
  const n = 56,
    c = document.createElement('canvas'),
    x = c.getContext('2d'),
    d = x.createImageData(n, n);
  c.width = c.height = n;
  for (let i = 0; i < n * n; i++) {
    const px = (((i % n) + 0.5) / n) * 2 - 1,
      pz = (((i / n) | 0) + 0.5) / n * 2 - 1,
      t = W.raum === 'wasser' ? 0 : W.tiefe(px * W.R * 1.1, pz * W.R * 1.1),
      f = W.raum === 'wasser' ? [16, 84, 116] : t > 0.02 ? [30, 122, 158] : [38, 84, 58];
    d.data.set([...f, 210], i * 4);
  }
  x.putImageData(d, 0, 0);
  return c;
}
export function maleKarte(cv) {
  const W = S.B?.welt;
  if (!W || !cv.offsetWidth) return;
  const d = Math.min(2, devicePixelRatio || 1),
    b = Math.round(cv.offsetWidth * d);
  if (cv.width !== b) cv.width = cv.height = b;
  if (fuer !== W) {
    fuer = W;
    grund = maleGrund(W);
  }
  const x = cv.getContext('2d'),
    m = b / 2,
    r = m - 3 * d,
    k = r / (W.R * 1.1);
  x.clearRect(0, 0, b, b);
  x.save();
  x.beginPath();
  x.arc(m, m, r, 0, 7);
  x.clip();
  x.drawImage(grund, m - r, m - r, r * 2, r * 2);
  x.strokeStyle = 'rgba(95,230,245,.3)';
  x.lineWidth = d;
  for (const q of [0.33, 0.66]) {
    x.beginPath();
    x.arc(m, m, r * q, 0, 7);
    x.stroke();
  }
  // Blick der Kamera, in das Koordinatensystem der Tiere gedreht
  const e = S.B.kamera.matrixWorld.elements,
    g = S.B.wurzel.rotation.y,
    vx = -e[8] * Math.cos(g) + e[10] * Math.sin(g),
    vz = -e[8] * Math.sin(g) - e[10] * Math.cos(g),
    w = Math.atan2(vz, vx),
    kx = m + W.ohr.x * k,
    kz = m + W.ohr.z * k,
    l = Math.hypot(kx - m, kz - m),
    s = l > r * 0.96 ? (r * 0.96) / l : 1,
    ox = m + (kx - m) * s,
    oz = m + (kz - m) * s,
    f = x.createRadialGradient(ox, oz, 0, ox, oz, r * 0.9);
  f.addColorStop(0, 'rgba(200,250,255,.55)');
  f.addColorStop(1, 'rgba(200,250,255,0)');
  x.fillStyle = f;
  x.beginPath();
  x.moveTo(ox, oz);
  x.arc(ox, oz, r * 0.9, w - 0.45, w + 0.45);
  x.fill();
  const held = S.B.held;
  for (const t of W.wesen) {
    x.save();
    x.translate(m + t.pos.x * k, m + t.pos.z * k);
    x.rotate(-t.gier);
    x.scale(1, 1);
    const q = (t === held ? 7 : t.jung ? 3.6 : 5) * d;
    x.fillStyle = t === held ? '#ffc84a' : t.art.kost === 'pflanzen' ? '#7df0a8' : '#ff8a5c';
    x.strokeStyle = '#04131c';
    x.beginPath();
    x.moveTo(0, q * 1.2);
    x.lineTo(q * 0.8, -q);
    x.lineTo(0, -q * 0.5);
    x.lineTo(-q * 0.8, -q);
    x.closePath();
    x.fill();
    x.stroke();
    x.restore();
  }
  x.restore();
  x.strokeStyle = '#5fe6f5';
  x.lineWidth = 2 * d;
  x.beginPath();
  x.arc(m, m, r, 0, 7);
  x.stroke();
  x.fillStyle = '#eafcff';
  x.font = `700 ${11 * d}px Atkinson, sans-serif`;
  x.textAlign = 'center';
  x.fillText('N', m, 15 * d);
}
