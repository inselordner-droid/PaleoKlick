// Weltall hinter der Weltkugel: Milchstraße, echte Sterne, Sonne, Planeten und der Mond, der um die Erde kreist.
// Eine eigene kleine WebGL-Fläche; der Mond wird dort gemalt und in ein eigenes Bild kopiert, damit er vor und hinter der Erde stehen kann.
// Größen und Abstände sind gerafft, Reihenfolge und Lichtrichtung stimmen: Alles wird von der Sonne beschienen.
import { STERNE } from './daten/sterne.js';
const VS_ALL = `#version 300 es
in vec2 e;out vec2 c;void main(){c=e;gl_Position=vec4(e,0.,1.);}`,
  FS_ALL = `#version 300 es
precision highp float;in vec2 c;out vec4 f;uniform sampler2D bild;uniform mat3 lage;uniform vec2 feld;
void main(){vec3 r=lage*normalize(vec3(c*feld,-1.));vec2 u=vec2(atan(r.x,-r.z)/6.28318531+.5,.5-asin(clamp(r.y,-1.,1.))/3.14159265);
vec3 m=textureLod(bild,u,0.).rgb;m=pow(m,vec3(1.15))*.85;float k=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
f=vec4(vec3(.010,.013,.034)+m*vec3(.92,.98,1.12)+(k-.5)/200.,1.);}`,
  VS_STERN = `#version 300 es
in vec2 ort;in vec4 farbe;uniform mat3 lage;uniform vec2 feld;uniform float px;out vec4 v;
void main(){float l=(ort.x-.5)*6.28318531,b=(.5-ort.y)*3.14159265;vec3 p=vec3(sin(l)*cos(b),sin(b),-cos(l)*cos(b))*lage;float h=farbe.r;
gl_Position=p.z<-.05?vec4(p.xy/-p.z/feld,0.,1.):vec4(2.,2.,2.,1.);gl_PointSize=(1.9+5.*h*h*h)*px;v=vec4(mix(vec3(1.),farbe.gba,.75),.34+1.0*h);}`,
  FS_STERN = `#version 300 es
precision mediump float;in vec4 v;out vec4 f;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);float a=(exp(-d*5.)-.0067)*v.a;f=vec4(v.rgb*a*1.25,0.);}`,
  VS_KUGEL = `#version 300 es
in vec2 e;out vec2 c;uniform vec4 platz;uniform float weit;void main(){c=e*weit;gl_Position=vec4(platz.xy+c*platz.zw,0.,1.);}`,
  // zelle = Ausschnitt im Sammelbild · achse = Neigung, Drehung · art 0 Planet, 1 Sonne, 2 mit Ring
  FS_KUGEL = `#version 300 es
precision highp float;in vec2 c;out vec4 f;uniform sampler2D bild;uniform vec4 zelle;uniform vec3 licht;uniform vec2 achse;uniform float rand,lod,art,zeit;
float zahl(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float rausch(vec2 p){vec2 i=floor(p),q=p-i;q=q*q*(3.-2.*q);return mix(mix(zahl(i),zahl(i+vec2(1,0)),q.x),mix(zahl(i+vec2(0,1)),zahl(i+vec2(1,1)),q.x),q.y);}
vec3 haut(vec3 n){float s=sin(achse.x),k=cos(achse.x);n=vec3(n.x*k+n.y*s,n.y*k-n.x*s,n.z);vec2 u=vec2(fract(atan(n.x,n.z)/6.28318531+achse.y),.5-asin(clamp(n.y,-1.,1.))/3.14159265);
vec2 r=exp2(lod)/vec2(2048.,1024.)/zelle.zw;return textureLod(bild,zelle.xy+clamp(u,r,1.-r)*zelle.zw,lod).rgb;}
void main(){float r=length(c),da=clamp((1.-r)/rand+.5,0.,1.);vec3 n=vec3(c,sqrt(max(0.,1.-r*r)));f=vec4(0.);
if(art>.5&&art<1.5){float w=atan(c.y,c.x),a=max(r-1.,0.),st=.8+.35*rausch(vec2(w*3.+zeit*.05,zeit*.04))+.25*rausch(vec2(w*9.-zeit*.07,3.));
float zu=smoothstep(7.,2.,r);vec3 k=vec3(1.,.86,.55)*exp(-a*7.)*.9+vec3(1.,.60,.22)*exp(-a*1.9*st)*.55+vec3(1.,.50,.20)*exp(-a*.75)*.20;f=vec4(k*zu,exp(-a*4.)*.5*zu);
if(da>0.){vec3 h=haut(n);h=mix(h,vec3(1.,.93,.70),.30+.35*n.z)*(1.02+.35*n.z);f=mix(f,vec4(min(h,1.),1.),da);}return;}
if(da>0.){float t=dot(n,licht);vec3 h=haut(n)*(.035+1.12*smoothstep(-.06,.95,t));f=vec4(h,1.)*da;}
if(art>1.5){vec3 N=normalize(vec3(-.42*sin(achse.x)-.20,.42,.90*.42));float z=-dot(c,N.xy)/N.z;vec3 p=vec3(c,z);float l=length(p),x=(l-1.24)/1.03;
if(x>0.&&x<1.&&(r>1.||z>0.)){float a=textureLod(bild,vec2(.75+.25*clamp(x,.02,.98),.9375),clamp(log2(512.*rand),0.,5.)).r;vec3 g=mix(vec3(.80,.70,.54),vec3(.95,.88,.74),a);
float b=dot(p,licht),sch=b<0.&&length(p-b*licht)<1.?.10:1.;a*=.92*smoothstep(0.,.02,x)*smoothstep(1.,.98,x);f=mix(f,vec4(g*sch*.95,1.),a);}}
}`;
// Ausschnitt im Sammelbild (Spalte, Zeile, Breite, Höhe) in Anteilen
const Z = { mond: [0, 0, 0.5, 0.5], sonne: [0.5, 0, 0.5, 0.5] };
['merkur', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptun'].forEach((n, i) => (Z[n] = [(i % 4) / 4, 0.5 + (i >> 2) / 4, 0.25, 0.25]));
// Von der Sonne nach außen geordnet: Seite und Anteil der freien Breite, Höhe, Radius (in Erdradien auf dem Schirm), Neigung, Drehtempo
const PLANETEN = [
  ['merkur', -1, 0.62, 0.2, 0.03, 0, 0.004],
  ['venus', -1, 0.4, -0.5, 0.06, 0.05, -0.006],
  ['mars', 1, 0.3, 0.86, 0.045, 0.44, 0.02],
  ['jupiter', 1, 0.72, 0.5, 0.135, 0.05, 0.035],
  ['saturn', 1, 0.75, -0.2, 0.075, 0.3, 0.03],
  ['uranus', 1, 0.45, -0.62, 0.055, 1.6, 0.02],
  ['neptun', 1, 0.86, -0.9, 0.05, 0.49, 0.02],
];
const UMLAUF = 80, // Sekunden für eine Runde des Mondes
  MOND = 0.2,
  bild = adresse =>
    new Promise((ja, nein) => {
      const i = new Image();
      i.onload = () => ja(i);
      i.onerror = nein;
      i.src = adresse;
    });

export class Weltall {
  constructor(flaeche, mond) {
    Object.assign(this, { cv: flaeche, mond, zuletzt: -1e9, bereit: false });
    this.m2 = mond.getContext('2d');
    const gl = (this.gl = flaeche.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }));
    if (!gl) return this.aus();
    flaeche.addEventListener('webglcontextlost', e => (e.preventDefault(), (this.bereit = false)));
    flaeche.addEventListener('webglcontextrestored', () => this.baue());
    this.bilder = Promise.all([bild('assets/weltall/koerper.webp'), bild('assets/weltall/milch.webp')]);
    this.baue();
  }
  aus() {
    this.cv.hidden = this.mond.hidden = true;
    this.bereit = false;
  }
  async baue() {
    const gl = this.gl;
    try {
      const [koerper, milch] = await this.bilder;
      if (gl.isContextLost()) return;
      this.pAll = this.programm(VS_ALL, FS_ALL);
      this.pStern = this.programm(VS_STERN, FS_STERN);
      this.pKugel = this.programm(VS_KUGEL, FS_KUGEL);
      const puffer = d => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
        return b;
      };
      this.ecken = puffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
      const d = Uint8Array.from(atob(STERNE), c => c.charCodeAt(0));
      this.anzahl = d.length / 8;
      this.sterne = puffer(d);
      this.tKoerper = this.textur(koerper, true);
      this.tMilch = this.textur(milch, false);
      this.bereit = true;
      this.zuletzt = -1e9;
      this.cv.classList.add('da');
    } catch (e) {
      if (gl.isContextLost()) return;
      console.info('Kein Weltall:', e?.message || 'Bild fehlt');
      this.aus();
    }
  }
  programm(vs, fs) {
    const gl = this.gl,
      p = gl.createProgram();
    for (const [art, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(art);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'Kontext verloren');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'Kontext verloren');
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i).name;
      u[n] = gl.getUniformLocation(p, n);
    }
    return { p, u, a: n => gl.getAttribLocation(p, n) };
  }
  textur(b, stufen) {
    const gl = this.gl,
      t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b);
    if (stufen) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, stufen ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  // Beim Verlassen der Seite den Bildspeicher freigeben
  ruhe() {
    if (!this.gl) return;
    this.cv.width = this.cv.height = this.mond.width = this.mond.height = 1;
    this.zuletzt = -1e9;
  }
  // Wo steht was? Alles in CSS-Punkten; x, y, R = Weltkugel, frei = Feld zwischen den Tafeln
  ordne(x, y, R, frei, b, h) {
    const seite = s => Math.max(1.1, (s < 0 ? x - frei.left : frei.right - x) / R),
      rs = R * 0.17,
      so = { x: Math.max(rs * 1.25, x - R * Math.max(1.02, seite(-1) - 0.3)), y: Math.max(frei.top + rs * 0.9, y - R * 0.86), r: rs };
    this.sonne = so;
    // Das Licht kommt von dort, wo die Sonne steht, und ein Stück von vorn, damit man die Erde noch gut sieht
    const l = Math.hypot(so.x - x, so.y - y);
    this.licht = [((so.x - x) / l) * 0.93, ((y - so.y) / l) * 0.93, 0.37];
    this.planeten = PLANETEN.map(([n, s, f, hoch, r, neig, tempo]) => ({
      n, neig, tempo,
      x: x + s * R * (1.12 + (seite(s) - 1.2) * f),
      y: y - hoch * R,
      r: Math.max(r * R, 3),
    })).filter(p => Math.hypot(p.x - x, p.y - y) > R * 1.09 + p.r * (p.n === 'saturn' ? 2 : 1) && p.x + p.r < b && p.y + p.r < h);
    this.bahn = Math.max(1.32, Math.min(1.12 + MOND + (Math.min(seite(-1), seite(1)) - 1.2) * 0.6, Math.min(x, b - x) / R - MOND * 0.4, 1.9));
  }
  kugel(n, x, y, r, B, H, licht, neig, dreh, art, weit, zeit) {
    const gl = this.gl,
      u = this.pKugel.u,
      z = Z[n];
    gl.uniform4f(u.platz, (x / B) * 2 - 1, 1 - (y / H) * 2, (r / B) * 2, (r / H) * 2);
    gl.uniform1f(u.weit, weit);
    gl.uniform4f(u.zelle, ...z);
    gl.uniform3f(u.licht, ...licht);
    gl.uniform2f(u.achse, neig, dreh);
    gl.uniform1f(u.rand, 1 / r);
    gl.uniform1f(u.lod, Math.max(0, Math.log2((z[2] * 2048) / 2 / (2 * r))));
    gl.uniform1f(u.art, art);
    gl.uniform1f(u.zeit, zeit);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  flaeche(p) {
    const gl = this.gl,
      a = p.a('e');
    gl.useProgram(p.p);
    for (let i = 0; i < 2; i++) i !== a && gl.disableVertexAttribArray(i);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ecken);
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  }
  // x, y, R: Mitte und Radius der Weltkugel auf dem Schirm · fx, fy: Ecke des Feldes, in dem das Mondbild liegt
  zeichne(jetzt, x, y, R, frei) {
    if (!this.bereit) return;
    const b = this.cv.clientWidth,
      h = this.cv.clientHeight,
      t = jetzt / 1000;
    if (!b || !h || R < 10) return;
    this.ordne(x, y, R, frei, b, h);
    // Mondbahn: leicht gekippt, vorn zieht er unterhalb der Mitte vorbei
    const w = (t / UMLAUF) * 2 * Math.PI + 0.5,
      mx = Math.cos(w) * this.bahn,
      mz = -Math.sin(w) * this.bahn,
      my = -mz * 0.36 + mx * 0.12,
      nah = 1 + 0.1 * mz,
      mr = MOND * R * nah,
      k = Math.ceil(mr) + 2;
    const s = this.mond.style;
    s.width = s.height = `${2 * k}px`;
    s.transform = `translate(${x - frei.left + mx * R - k}px,${y - frei.top - my * R - k}px)`;
    s.zIndex = mz < 0 ? -1 : 0;
    this.stand = { x: mx, y: my, z: mz };
    if (jetzt - this.zuletzt < 60) return;
    this.zuletzt = jetzt;
    const gl = this.gl,
      px = Math.min(devicePixelRatio || 1, 2),
      B = Math.round(b * px),
      H = Math.round(h * px),
      km = 2 * Math.ceil(k * px);
    if (this.cv.width !== B || this.cv.height !== H) ((this.cv.width = B), (this.cv.height = H));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    // 1. Mond in die obere linke Ecke malen und herauskopieren. Er zeigt der Erde immer dieselbe Seite.
    gl.viewport(0, 0, B, H);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.flaeche(this.pKugel);
    gl.bindTexture(gl.TEXTURE_2D, this.tKoerper);
    const zurErde = Math.atan2(-mx, -mz) / (2 * Math.PI);
    this.kugel('mond', km / 2, km / 2, mr * px, B, H, this.licht, 0.03, 0.5 - zurErde, 0, 1.05, t);
    if (this.mond.width !== km) this.mond.width = this.mond.height = km;
    else this.m2.clearRect(0, 0, km, km);
    this.m2.drawImage(this.cv, 0, 0, km, km, 0, 0, km, km);
    // 2. Milchstraße und Sterne, ganz langsam wandernd
    const g = 0.95 + t * 0.0012,
      n = -0.22,
      r = 0.5,
      [cg, sg, cn, sn, cr, sr] = [Math.cos(g), Math.sin(g), Math.cos(n), Math.sin(n), Math.cos(r), Math.sin(r)],
      // Spaltenweise: Rollen, dann Neigen, dann Drehen
      V = (a, c, d) => [a * cg + (c * sn + d * cn) * sg, c * cn - d * sn, -a * sg + (c * sn + d * cn) * cg],
      lage = new Float32Array([...V(cr, sr, 0), ...V(-sr, cr, 0), ...V(0, 0, 1)]),
      fy = 0.62,
      feld = [(fy * B) / H, fy];
    this.flaeche(this.pAll);
    gl.disable(gl.BLEND);
    gl.bindTexture(gl.TEXTURE_2D, this.tMilch);
    gl.uniformMatrix3fv(this.pAll.u.lage, false, lage);
    gl.uniform2f(this.pAll.u.feld, ...feld);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const S = this.pStern,
      ao = S.a('ort'),
      af = S.a('farbe');
    gl.useProgram(S.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sterne);
    gl.enableVertexAttribArray(ao);
    gl.enableVertexAttribArray(af);
    gl.vertexAttribPointer(ao, 2, gl.UNSIGNED_SHORT, true, 8, 0);
    gl.vertexAttribPointer(af, 4, gl.UNSIGNED_BYTE, true, 8, 4);
    gl.uniformMatrix3fv(S.u.lage, false, lage);
    gl.uniform2f(S.u.feld, ...feld);
    gl.uniform1f(S.u.px, px);
    gl.drawArrays(gl.POINTS, 0, this.anzahl);
    // 3. Sonne und Planeten
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.flaeche(this.pKugel);
    gl.bindTexture(gl.TEXTURE_2D, this.tKoerper);
    const so = this.sonne;
    this.kugel('sonne', so.x * px, so.y * px, so.r * px, B, H, [0, 0, 1], 0.1, t * 0.003, 1, 7, t);
    for (const p of this.planeten) {
      const dx = so.x - p.x,
        dy = p.y - so.y,
        l = Math.hypot(dx, dy);
      this.kugel(p.n, p.x * px, p.y * px, p.r * px, B, H, [(dx / l) * 0.86, (dy / l) * 0.86, 0.51], p.neig, t * p.tempo, p.n === 'saturn' ? 2 : 0, p.n === 'saturn' ? 2.35 : 1.4, t);
    }
  }
}
