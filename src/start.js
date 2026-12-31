// Startbildschirm: Das Klickwinkel-Gesicht verwandelt sich Punkt für Punkt in das PaleoKlick-Logo.
// Rahmen → Leuchtring, Gesicht → Tierkopf, gelbes Eck → Strich unter dem Wort, PALEO und KLICK → Schriftzug.
import { TEIL, LOGO, nur } from './logo.js';
export const FIGUR =
  '<svg viewBox="0 0 200 186" width="800" height="744" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M182 108V46a32 32 0 0 0-32-32H46a32 32 0 0 0-32 32v94a32 32 0 0 0 32 32h62" fill="none" stroke="#2DB49B" stroke-width="27" stroke-linecap="round"/><g class="gesicht"><g class="augen"><circle cx="72" cy="78" r="10.5" fill="#2B2659"/><circle cx="131" cy="75" r="10.5" fill="#2B2659"/></g><path d="M88 98q14 13 29-1" fill="none" stroke="#2B2659" stroke-width="7.5" stroke-linecap="round"/><circle cx="56" cy="104" r="8.5" fill="#F7B23B"/><circle cx="150" cy="96" r="8.5" fill="#F7B23B"/></g><g class="eck"><rect x="130" y="121" width="64" height="55" rx="12" fill="#F7B23B" transform="rotate(-12 162 149)"/></g></svg>';
const lade = svg =>
  new Promise((r, x) => {
    const i = new Image();
    i.onload = () => r(i);
    i.onerror = x;
    i.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
  });
// Farbige Punkte eines Bildes in Bildschirmkoordinaten, alle s Bildpunkte einer. male zeichnet in Bildschirmkoordinaten
function punkte(k, s, male) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(k.width / s);
  c.height = Math.ceil(k.height / s);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(1 / s, 1 / s);
  g.translate(-k.left, -k.top);
  male(g);
  const d = g.getImageData(0, 0, c.width, c.height).data,
    o = [];
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      if (d[i + 3] > 127) o.push([k.left + (x + 0.5) * s, k.top + (y + 0.5) * s, d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]);
    }
  return o;
}
// Nach Winkel ordnen (Beginn: Lücke rechts unten), in kleinen Fächern nach Abstand: so biegt sich der Rahmen zum Ring
function nachWinkel(l) {
  const x = l.map(p => p[0]),
    y = l.map(p => p[1]),
    weit = v => v.reduce(([a, b], n) => [Math.min(a, n), Math.max(b, n)], [1e9, -1e9]),
    mx = weit(x).reduce((a, b) => a + b) / 2,
    my = weit(y).reduce((a, b) => a + b) / 2,
    n = 90,
    o = [];
  for (const p of l) {
    p.a = (Math.atan2(p[1] - my, p[0] - mx) - 0.75 + Math.PI * 4) % (Math.PI * 2);
    p.r = Math.hypot(p[0] - mx, p[1] - my);
  }
  l.sort((p, q) => p.a - q.a);
  for (let i = 0; i < n; i++) o.push(l.slice(Math.floor((l.length * i) / n), Math.floor((l.length * (i + 1)) / n)).sort((p, q) => p.r - q.r));
  return o;
}
// Wörter: Spalte für Spalte von links nach rechts
function nachSpalte(l) {
  const n = 60,
    o = [];
  l.sort((p, q) => p[0] - q[0]);
  for (let i = 0; i < n; i++) o.push(l.slice(Math.floor((l.length * i) / n), Math.floor((l.length * (i + 1)) / n)).sort((p, q) => p[1] - q[1]));
  return o;
}
const ohne = (...k) => k.reduce((s, c) => s.replace(`class="${c}"`, `class="${c}" display="none"`), FIGUR);
const VS = `attribute vec2 a,b;attribute vec3 ca,cb;attribute vec3 z;uniform float t,gr;uniform vec2 px;varying vec3 f;varying float s;
void main(){float v=z.x*.18+(1.-b.y)*0.;float u=clamp((t-(1.-z.y)*.34-v)/.48,0.,1.);float e=u*u*(3.-2.*u);float h=sin(u*3.14159);
vec2 p=mix(a,b,e);float w=z.z*6.283+t*5.;p+=h*(vec2(cos(w),sin(w))*(.018+.06*z.x)*px.x*.22+vec2(sin(p.y*.021+t*7.),cos(p.x*.019+t*6.))*px.x*.012);p.y-=h*z.x*px.x*.05;
gl_Position=vec4(p.x/px.x*2.-1.,1.-p.y/px.y*2.,0.,1.);gl_PointSize=gr*(1.+h*(.15+z.x*.5));f=mix(ca,cb,smoothstep(.25,.8,u))+vec3(1.,.66,.26)*h*(.25+.55*z.z);s=h;}`;
const FS = `precision mediump float;varying vec3 f;varying float s;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>mix(1.42,1.,s))discard;gl_FragColor=vec4(f,1.);}`;
// figur: Rechteck des Gesichts, wort: Überschrift, lk: Rechteck des Logos, tier: Kopf im Ring. Liefert {zeige(t), weg()}
export async function baueVerwandlung(cv, figur, wort, lk, tier) {
  const SA = Math.max(1.1, figur.width / 230),
    SE = Math.max(0.8, lk.width / 620),
    bild = (k, s, svg) => lade(svg).then(b => punkte(k, s, g => g.drawImage(b, k.left, k.top, k.width, k.height))),
    rahmen = FIGUR.match(/<path d="M182[^>]*>/)[0],
    // Einzelne Buchstaben der Überschrift dort nachzeichnen, wo sie auf dem Bildschirm stehen
    st = getComputedStyle(wort),
    text = wort.firstChild,
    r = document.createRange(),
    schreibe = (von, bis) =>
      punkte(wort.getBoundingClientRect(), SA, g => {
        g.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
        g.fillStyle = st.color;
        for (let i = von; i < bis; i++) {
          r.setStart(text, i);
          r.setEnd(text, i + 1);
          const b = r.getBoundingClientRect();
          g.fillText(text.data[i], b.left, b.top + g.measureText('P').fontBoundingBoxAscent);
        }
      });
  const [ra, ge1, ec, rb, ti, st2, pa, kl] = await Promise.all([
      bild(figur, SA, ohne('gesicht', 'eck')),
      bild(figur, SA, ohne('eck').replace(rahmen, '')),
      bild(figur, SA, ohne('gesicht').replace(rahmen, '')),
      bild(lk, SE, nur(TEIL.ring(0).replaceAll('opacity="0.62"', ''))),
      bild(lk, SE, nur(TEIL.tier(tier))),
      bild(lk, SE, nur(TEIL.strich(undefined, 0))),
      bild(lk, SE, nur(TEIL.paleo())),
      bild(lk, SE, nur(TEIL.klick())),
    ]),
    D = [],
    lege = (a, b) =>
      a.forEach((l, i) => {
        const m = b[i],
          n = Math.max(l.length, m.length);
        if (l.length && m.length) for (let j = 0; j < n; j++) D.push([l[Math.floor((j * l.length) / n)], m[Math.floor((j * m.length) / n)]]);
      });
  lege(nachWinkel(ra), nachWinkel(rb));
  lege(nachWinkel(ge1), nachWinkel(ti));
  lege(nachSpalte(ec), nachSpalte(st2));
  lege(nachSpalte(schreibe(0, 5)), nachSpalte(pa));
  lege(nachSpalte(schreibe(5, 10)), nachSpalte(kl));
  const gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: false });
  if (!gl) throw Error('kein WebGL');
  const dpr = Math.min(devicePixelRatio || 1, 2),
    W = innerWidth,
    H = innerHeight;
  cv.width = W * dpr;
  cv.height = H * dpr;
  const F = new Float32Array(D.length * 13);
  D.sort((p, q) => p[1][1] - q[1][1]).forEach(([p, q], i) =>
    F.set(
      [
        p[0],
        p[1],
        q[0],
        q[1],
        p[2],
        p[3],
        p[4],
        q[2],
        q[3],
        q[4],
        Math.random(),
        (q[1] - lk.top) / lk.height,
        Math.random(),
      ],
      i * 13
    )
  );
  const pr = gl.createProgram();
  for (const [a, s] of [
    [gl.VERTEX_SHADER, VS],
    [gl.FRAGMENT_SHADER, FS],
  ]) {
    const o = gl.createShader(a);
    gl.shaderSource(o, s);
    gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
    gl.attachShader(pr, o);
  }
  gl.linkProgram(pr);
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, F, gl.STATIC_DRAW);
  let o = 0;
  for (const [n, k] of [
    ['a', 2],
    ['b', 2],
    ['ca', 3],
    ['cb', 3],
    ['z', 3],
  ]) {
    const l = gl.getAttribLocation(pr, n);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, k, gl.FLOAT, false, 52, o);
    o += k * 4;
  }
  const u = n => gl.getUniformLocation(pr, n),
    ut = u('t'),
    ug = u('gr');
  gl.uniform2f(u('px'), W, H);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.clearColor(0, 0, 0, 0);
  const ga = SA * dpr * 1.3,
    ge = SE * dpr * 1.3;
  return {
    n: D.length,
    zeige(t) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(ut, t);
      gl.uniform1f(ug, ga + (ge - ga) * t);
      gl.drawArrays(gl.POINTS, 0, D.length);
    },
    weg() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
// Rechteck des Logos in der Bildmitte; mx, my: Mitte des Rings, innen: sein innerer Radius
export const logoKasten = breite => {
  const s = breite / LOGO[1],
    height = 224 * s,
    left = (innerWidth - breite) / 2,
    top = innerHeight * 0.47 - height / 2;
  return { left, top, width: breite, height, s, mx: left + 112 * s, my: top + 112 * s, innen: 90 * s };
};
