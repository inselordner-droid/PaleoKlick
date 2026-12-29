// Startbildschirm: Das Klickwinkel-Gesicht verwandelt sich Punkt für Punkt in das PaleoKlick-Zeichen.
// Rahmen → Steinring, gelbes Eck → Farn, Augen und Mund → Mammut, Wangen → Säbelzahnkatze.
export const FIGUR =
  '<svg viewBox="0 0 200 186" width="800" height="744" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M182 108V46a32 32 0 0 0-32-32H46a32 32 0 0 0-32 32v94a32 32 0 0 0 32 32h62" fill="none" stroke="#2DB49B" stroke-width="27" stroke-linecap="round"/><g class="gesicht"><g class="augen"><circle cx="72" cy="78" r="10.5" fill="#2B2659"/><circle cx="131" cy="75" r="10.5" fill="#2B2659"/></g><path d="M88 98q14 13 29-1" fill="none" stroke="#2B2659" stroke-width="7.5" stroke-linecap="round"/><circle cx="56" cy="104" r="8.5" fill="#F7B23B"/><circle cx="150" cy="96" r="8.5" fill="#F7B23B"/></g><g class="eck"><rect x="130" y="121" width="64" height="55" rx="12" fill="#F7B23B" transform="rotate(-12 162 149)"/></g></svg>';
export const EMBLEM = 'assets/bilder/emblem.webp';
// Mitte und Maß beider Zeichen, damit Rahmen und Ring aufeinander liegen
const FM = [98, 93],
  EM = [335, 338],
  EW = 765,
  EH = 725;
const lade = u =>
  new Promise((r, x) => {
    const i = new Image();
    i.onload = () => r(i);
    i.onerror = x;
    i.src = u;
  });
function punkte(bild, w, h, art) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bild, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data,
    o = { ring: [], tier: [], katze: [], farn: [] };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 128) continue;
      const k = art(x / w, y / h, d[i], d[i + 1], d[i + 2]);
      o[k].push([x / w, y / h, d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]);
    }
  return o;
}
const ausFigur = (x, y, r, g) => {
  x *= 200;
  y *= 186;
  if (r > 200) return x > 120 && y > 106 ? 'farn' : 'katze';
  return r < 60 && g < 60 ? 'tier' : 'ring';
};
const ausEmblem = (x, y, r, g, b) => {
  x *= EW;
  y *= EH;
  if (x > 405 && y > 430 && g > r + 5 && g > b + 14) return 'farn';
  if (x > 130 && x < 322 && y > 458 && y < 552 && r > b + 45) return 'katze';
  const d = Math.hypot((x - 330) / 1, (y - 338) / 1);
  return d < 205 ||
    (x > 480 && x < 585 && y > 230 && y < 390 && b > 95 && r > 120 && r - b < 75 && Math.hypot(x - 335, y - 338) < 250 && r + g > 300)
    ? 'tier'
    : 'ring';
};
// Nach Winkel ordnen (Beginn: Lücke rechts unten), in kleinen Fächern nach Abstand: so biegt sich der Rahmen zum Ring
function ordne(l, mx, my, seite) {
  const w = p => {
    let a = Math.atan2(p[1] * seite - my, p[0] - mx) - 0.75;
    while (a < 0) a += Math.PI * 2;
    return a;
  };
  l.forEach(p => {
    p.a = w(p);
    p.r = Math.hypot(p[0] - mx, p[1] * seite - my);
  });
  l.sort((p, q) => p.a - q.a);
  const n = 90,
    o = [];
  for (let i = 0; i < n; i++)
    o.push(l.slice(Math.floor((l.length * i) / n), Math.floor((l.length * (i + 1)) / n)).sort((p, q) => p.r - q.r));
  return o;
}
const VS = `attribute vec2 a,b;attribute vec3 ca,cb;attribute vec3 z;uniform float t,gr;uniform vec2 px;varying vec3 f;varying float s;
void main(){float v=z.x*.18+(1.-b.y)*0.;float u=clamp((t-(1.-z.y)*.34-v)/.48,0.,1.);float e=u*u*(3.-2.*u);float h=sin(u*3.14159);
vec2 p=mix(a,b,e);float w=z.z*6.283+t*5.;p+=h*(vec2(cos(w),sin(w))*(.018+.06*z.x)*px.x*.22+vec2(sin(p.y*.021+t*7.),cos(p.x*.019+t*6.))*px.x*.012);p.y-=h*z.x*px.x*.05;
gl_Position=vec4(p.x/px.x*2.-1.,1.-p.y/px.y*2.,0.,1.);gl_PointSize=gr*(1.+h*(.15+z.x*.5));f=mix(ca,cb,smoothstep(.25,.8,u))+vec3(1.,.66,.26)*h*(.25+.55*z.z);s=h;}`;
const FS = `precision mediump float;varying vec3 f;varying float s;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>mix(1.42,1.,s))discard;gl_FragColor=vec4(f,1.);}`;
// kasten: {figur, emblem} als Rechtecke auf dem Bildschirm. Liefert {zeige(t), weg()}
export async function baueVerwandlung(cv, figur, emblem) {
  const [fb, eb] = await Promise.all([lade('data:image/svg+xml,' + encodeURIComponent(FIGUR)), lade(EMBLEM)]);
  const B = 230,
    A = punkte(fb, B, Math.round(B * 0.93), ausFigur),
    E = punkte(eb, B, Math.round((B * EH) / EW), ausEmblem),
    D = [];
  const lege = (l, m) => {
    const n = Math.max(l.length, m.length);
    if (l.length && m.length) for (let i = 0; i < n; i++) D.push([l[Math.floor((i * l.length) / n)], m[Math.floor((i * m.length) / n)]]);
  };
  const ra = ordne(A.ring, FM[0] / 200, FM[1] / 200, 0.93),
    re = ordne(E.ring, EM[0] / EW, EM[1] / EW, EH / EW);
  ra.forEach((l, i) => lege(l, re[i]));
  for (const k of ['tier', 'katze', 'farn']) {
    const mitte = l => l.reduce((s, p) => [s[0] + p[0] / l.length, s[1] + p[1] / l.length], [0, 0]);
    const la = ordne(A[k], ...mitte(A[k]), 1),
      le = ordne(E[k], ...mitte(E[k]), 1);
    la.forEach((l, i) => lege(l, le[i]));
  }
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
        figur.left + p[0] * figur.width,
        figur.top + p[1] * figur.height,
        emblem.left + q[0] * emblem.width,
        emblem.top + q[1] * emblem.height,
        p[2],
        p[3],
        p[4],
        q[2],
        q[3],
        q[4],
        Math.random(),
        q[1],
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
  const ga = (figur.width / B) * dpr * 1.25,
    ge = (emblem.width / B) * dpr * 1.25;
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
// Rechteck des Emblems so, dass der Steinring genau über dem Rahmen der Figur sitzt
export const emblemKasten = (f, breite) => {
  const mx = f.left + (FM[0] / 200) * f.width,
    my = f.top + (FM[1] / 186) * f.height,
    h = (breite * EH) / EW;
  return { left: mx - (EM[0] / EW) * breite, top: my - (EM[1] / EH) * h, width: breite, height: h, mx, my, innen: (208 / EW) * breite };
};
