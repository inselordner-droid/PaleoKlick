// Kleiner QR-Code (Bytes, Fehlerstufe L, Größe 1–5, bis 106 Zeichen) als SVG
const DATEN = [19, 34, 55, 80, 108],
  PRUEF = [7, 10, 15, 20, 26];
const EXP = [],
  LOG = [];
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x = x & 128 ? (x << 1) ^ 285 : x << 1;
}
const mal = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
function pruef(d, n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const h = [...g, 0];
    g.forEach((c, j) => (h[j + 1] ^= mal(c, EXP[i])));
    g = h;
  }
  const r = [...d, ...Array(n).fill(0)];
  for (let i = 0; i < d.length; i++) {
    const f = r[i];
    if (f) g.forEach((c, j) => (r[i + j] ^= mal(c, f)));
  }
  return r.slice(d.length);
}
export function qr(text) {
  const b = [...new TextEncoder().encode(text)],
    v = DATEN.findIndex(n => b.length + 2 <= n);
  if (v < 0) return '';
  const bits = [];
  const schreib = (w, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push((w >> i) & 1);
  };
  schreib(4, 4);
  schreib(b.length, 8);
  b.forEach(x => schreib(x, 8));
  schreib(0, Math.min(4, DATEN[v] * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const d = [];
  for (let i = 0; i < bits.length; i += 8) d.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let i = 0; d.length < DATEN[v]; i++) d.push(i % 2 ? 17 : 236);
  const alle = [...d, ...pruef(d, PRUEF[v])],
    n = 21 + v * 4,
    M = Array.from({ length: n }, () => Array(n).fill(null));
  const setz = (x, y, w) => {
    if (x >= 0 && y >= 0 && x < n && y < n) M[y][x] = w ? 1 : 0;
  };
  for (const [X, Y] of [
    [3, 3],
    [n - 4, 3],
    [3, n - 4],
  ])
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        const r = Math.max(Math.abs(x), Math.abs(y));
        setz(X + x, Y + y, r !== 2 && r !== 4);
      }
  if (v) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) setz(n - 7 + x, n - 7 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  for (let i = 8; i < n - 8; i++) {
    setz(i, 6, i % 2 === 0);
    setz(6, i, i % 2 === 0);
  }
  // Format: Stufe L, Maske 0
  const F = 0b111011111000100;
  for (let i = 0; i < 15; i++) {
    const w = (F >> i) & 1;
    setz(8, i < 6 ? i : i < 8 ? i + 1 : n - 15 + i, w);
    setz(i < 8 ? n - 1 - i : i < 9 ? 7 : 14 - i, 8, w);
  }
  setz(8, n - 8, 1);
  let k = 0,
    hoch = true;
  for (let x = n - 1; x > 0; x -= 2) {
    if (x === 6) x--;
    for (let i = 0; i < n; i++) {
      const y = hoch ? n - 1 - i : i;
      for (const X of [x, x - 1])
        if (M[y][X] === null) {
          const w = (alle[k >> 3] >> (7 - (k & 7))) & 1;
          k++;
          M[y][X] = w ^ ((X + y) % 2 === 0 ? 1 : 0);
        }
    }
    hoch = !hoch;
  }
  const p = M.flatMap((z, y) => z.map((w, x) => (w ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('');
  return `<svg viewBox="0 0 ${n + 8} ${n + 8}" class="qr" role="img" aria-label="QR-Code mit der Adresse dieser Welt"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#12271f" d="${p}"/></svg>`;
}
