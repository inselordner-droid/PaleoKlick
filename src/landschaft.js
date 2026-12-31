// Gerechnete Landschaft: Tal, Fluss, Berge, Himmel, Wasser und Wald bis zum Horizont. Rezepte in daten/orte.js, alles in echten Metern.
import * as THREE from 'three';
import { LU, LUFT, WU, setz } from './luft.js';
import { Umgebung, teil, bildTex, rau, rauBild, RAUBILD, steinU } from './umgebung.js';
import { ORTE } from './daten/orte.js';
import { wind, WIND, naturMaterial, tiefe } from './natur.js';
import { miss, missStamm, punkte } from './fest.js';
const PI = Math.PI,
  V = THREE.Vector3,
  UP = new V(0, 1, 0),
  kl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  mix = (a, b, t) => a + (b - a) * t,
  weich = (a, b, x) => {
    x = kl((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  },
  zz = s => () => (s = (s * 16807) % 2147483647) / 2147483647,
  fb = (x, y, n = 4) => {
    let s = 0,
      a = 0.5;
    for (let i = 0; i < n; i++) {
      s += rau(x, y) * a;
      const t = x * 1.62 - y * 1.21 + 3.7;
      y = x * 1.21 + y * 1.62 + 1.9;
      x = t;
      a *= 0.5;
    }
    return s / (1 - a * 2);
  },
  grat = (x, y, n = 5) => {
    let s = 0,
      a = 0.55,
      g = 1;
    for (let i = 0; i < n; i++) {
      const r = 1 - Math.abs(rau(x, y) * 2 - 1);
      s += r * r * a * g;
      g = kl(r * 1.4);
      const t = x * 1.67 - y * 1.12 + 5.1;
      y = x * 1.12 + y * 1.67 + 2.3;
      x = t;
      a *= 0.5;
    }
    return s;
  };
const farbe = h => new THREE.Color(h);

export class Landschaft extends Umgebung {
  constructor(name) {
    super();
    this.name = name;
    this.auge = ORTE[name].auge;
    this.unterwuchs = new THREE.Group();
    this.pflanzen.add(this.unterwuchs);
  }
  // Abstand vom Ufer: unter 0 im Wasser, darüber an Land
  ufer(x, z) {
    const F = this.W.fluss;
    if (!F) return 1e4;
    const R = this.R,
      u = x * this.sw + z * this.cw,
      v = x * this.cw - z * this.sw,
      au = Math.abs(u),
      m = q => Math.sin(q / (R * 1.05) + 0.6) * R * 0.17 + Math.sin(q / (this.rr * 0.09) + 1.1) * this.rr * 0.05 * weich(R * 1.2, this.rr * 0.35, Math.abs(q)),
      ve = v - F.x * R - (m(u) - m(0)),
      b = F.b * R * (0.86 + 0.34 * rau(u / (R * 0.9) + 4, 2)) + au * 0.02;
    let e = Math.abs(ve) - b;
    if (F.arm) {
      const v2 = v + R * (1.75 + 0.5 * Math.sin(u / (R * 1.6))) - m(u) * 0.4;
      e = Math.min(e, Math.abs(v2) - R * 0.34 - au * 0.03);
    }
    return e + (rau(x / (this.U * 1.5) + 3, z / (this.U * 1.5)) - 0.5) * this.U * 1.3 + (rau(x / (this.U * 0.45), z / (this.U * 0.45) + 8) - 0.5) * this.U * 0.35;
  }
  hoehe(x, z) {
    const R = this.R,
      rr = this.rr,
      W = this.W,
      r = Math.hypot(x, z),
      e = this.ufer(x, z),
      U = this.U,
      wl = this.wl;
    let h = (rau(x / (R * 0.42) + 9, z / (R * 0.42)) - 0.5) * this.buckel + (rau(x / (R * 0.13), z / (R * 0.13) + 5) - 0.5) * this.buckel * 0.22;
    if (W.schnee && r < R * 9) {
      // Schneewehen: lange, vom Wind gezogene Rücken mit scharfem Kamm
      const L = kl(R * 0.3, 1.2, 9),
        k = 1 - Math.abs(2 * rau(x / (L * 2.7) + z / (L * 5) + 1.3, z / L + 4.1) - 1),
        q = 1 - Math.abs(2 * rau(x / (L * 1.1) + 7.7, z / (L * 0.42) + 2.6) - 1);
      h += (k * k * k + q * q * 0.16) * Math.min(R * 0.034, 0.6);
    }
    if (r > R * 1.1) {
      const a = weich(R * 1.1, R * 2.8, r);
      h += a * (fb(x / (R * 2.1) + 7, z / (R * 2.1), 3) - 0.36) * Math.min(R * 0.42, 11);
      const B = W.berge,
        tal = B.tal || 0,
        d = mix(r, Math.hypot(x, z > 0 ? z : z * 0.12) * 1.02, tal) / rr;
      if (d > B.ab * 0.6) {
        const H = B.h * rr;
        let q = 0;
        if (B.art === 'grat') q = weich(B.ab, 0.95, d) * 1.25 * grat(x / (rr * 0.23) + 2.3, z / (rr * 0.23) + 1.1, 6) + weich(B.ab * 0.8, B.ab * 1.5, d) * 0.1 * fb(x / (rr * 0.06), z / (rr * 0.06));
        else if (B.art === 'huegel') q = weich(B.ab * 0.7, 0.8, d) * (0.35 + fb(x / (rr * 0.16) + 5, z / (rr * 0.16), 4) * 1.1);
        else if (B.art === 'tafel') {
          const n = fb(x / (rr * 0.17) + 3.4, z / (rr * 0.17) + 6.2, 5) + weich(B.ab, 0.8, d) * 0.24 - 0.08,
            k = weich(B.ab * 0.75, B.ab * 1.2, d);
          q = k * (weich(0.4, 0.53, n) * 0.3 + weich(0.53, 0.555, n) * 0.42 + weich(0.6, 0.62, n) * 0.28 + weich(0.7, 0.72, n) * 0.35 + fb(x / (rr * 0.03), z / (rr * 0.03), 3) * 0.05);
        } else if (B.art === 'turm') {
          const n = fb(x / (rr * 0.075) + 1.4, z / (rr * 0.075) + 2.2, 3),
            k = weich(B.ab * 0.8, B.ab * 1.1, d) * (1 - weich(0.75, 0.95, d) * 0.4);
          q = k * (weich(0.5, 0.64, n) * 0.22 + weich(0.63, 0.66, n) * (0.5 + 0.5 * rau(x / (rr * 0.05), z / (rr * 0.05))) + weich(0.72, 0.735, n) * 0.3);
        } else {
          // Felswand: steigt steil auf, Rinnen und Vorsprünge, oben bewachsen
          const n = fb(x / (rr * 0.09) + 4.4, z / (rr * 0.09), 5) - 0.5,
            dd = d + n * 0.22;
          q = weich(B.ab * 0.75, B.ab * 1.05, dd) * 0.13 + weich(B.ab, B.ab * 1.28, dd) * (0.5 + 0.4 * rau(x / (rr * 0.12), z / (rr * 0.12))) + weich(B.ab * 1.4, 0.8, dd) * (0.35 + 0.5 * grat(x / (rr * 0.2), z / (rr * 0.2) + 3, 4));
        }
        h += q * H * weich(0, rr * 0.07, e);
      }
    }
    if (e > 1e3) return h;
    // Ufer: flach auslaufend, dann Flussbett
    if (e >= 0) {
      const k = weich(0, U, e);
      return Math.max(h * weich(U * 0.4, U * 2.4, e) - wl * (1 - k), -wl * (1 - weich(0, U * 0.6, e)) - (1 - k) * 0.0) + (e > U ? 0 : 0);
    }
    return -wl - this.tief * weich(0, Math.max(W.fluss.b * R * 0.8, U), -e) * (0.85 + 0.3 * rau(x / (R * 0.2), z / (R * 0.2)));
  }
  wasserTiefe(x, z) {
    return this.W.fluss ? Math.max(0, -this.wl - this.hoehe(x, z)) : 0;
  }
  // beine: Hüfthöhe des größten Tieres, damit das Wasser zum Waten passt
  async baue(R, beine, renderer) {
    const W = (this.W = ORTE[this.name]),
      F = W.fluss;
    this.R = R;
    this.beine = beine;
    const rr = (this.rr = Math.max(430, R * 15)),
      rnd = zz(7919 + this.name.length * 101 + this.name.charCodeAt(0) * 7),
      w = ((F?.w || 0) * PI) / 180;
    this.sw = Math.sin(w);
    this.cw = Math.cos(w);
    this.U = kl(R * 0.17, 0.35, 6);
    this.wl = kl(beine * 0.13, 0.05, 0.6);
    this.tief = F ? Math.max(F.t * beine * (W.tauch ? 1 : 0.62), 0.12) : 0;
    this.buckel = W.schnee ? Math.min(R * 0.05, 1.2) : Math.min(R * 0.03, this.wl * 1.7, 0.9);
    const [s0, s1, sf, ss] = W.sonne,
      a = (s0 * PI) / 180,
      el = (s1 * PI) / 180;
    this.sonne = new V(Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el));
    this.licht = { farbe: sf, staerke: ss, oben: W.himmel[0], unten: W.boden.gruen[0] };
    this.luftAn();
    this.nebel = new THREE.Fog(0xffffff, 1, 2);
    this.nebelFarbe = W.dunst[2] || W.himmel[1];
    wind.uWind.value = W.staub ? 1.35 : 1;
    wind.uSchnee.value = W.schnee ? 1 : 0;
    wind.uTon.value.setRGB(...(W.laub || [1, 1, 1]));
    steinU.uErde.value.set(W.boden.fels).lerp(farbe(W.boden.erde), 0.25);
    steinU.uMoos.value.set(W.boden.gruen[0]);
    steinU.uMo.value = W.moos ? 1 : W.schnee ? 1.2 : W.staub ? 0.1 : 0.6;
    this.baueHimmel();
    await this.baueBoden();
    if (F) this.baueWasser();
    this.schwebe(R, Math.min(R * 0.8 + 1.5, 9), W.luft, false, W.staub || 1);
    this.hoehenkarte();
    await this.pflanze(rnd, renderer);
    return this;
  }
  luftAn() {
    const W = this.W,
      F = W.fluss,
      [f, k, extra] = W.dunst;
    Object.assign(LU.uNa.value, { x: F ? -this.wl : -1e6, y: -Math.log(1 - f) / (this.rr * 0.8), z: k, w: 1 });
    setz(LU.uNb, extra || W.himmel[1]);
    setz(LU.uNc, W.himmel[2]);
    Object.assign(LU.uNd.value, { x: this.sonne.x, y: this.sonne.y, z: this.sonne.z, w: 1 });
    if (F) {
      const s = Math.min(1.6, 1.5 / Math.max(this.tief, 0.3)); // kleine Bäche sind genauso farbig wie große Flüsse
      Object.assign(LU.uNe.value, { x: F.truebe[0] * s, y: F.truebe[1] * s, z: F.truebe[2] * s });
      setz(LU.uNf, F.farbe);
    }
  }
  luftAus() {
    LU.uNa.value.w = 0;
  }
  himmelStoff(linear) {
    const [o, , , wo, wf] = this.W.himmel,
      h = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { ...LU, ...WU, uO: { value: farbe(o).convertLinearToSRGB() }, uWf: { value: farbe(wf).convertLinearToSRGB() }, uWo: { value: wo }, uZ: wind.uZ, uRau: { value: rauBild } },
        vertexShader: 'varying vec3 vR;void main(){vR=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
        fragmentShader: `varying vec3 vR;uniform vec3 uO,uWf;uniform vec4 uWx;uniform float uWo,uZ;${RAUBILD}${LUFT}
float wk(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=rau(p)*a;p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(3.1,1.7);a*=.5;}return s;}
void main(){vec3 r=normalize(vR);float y=max(r.y,0.);vec3 hz=luftFarbe(normalize(vec3(r.x,max(r.y,0.)*.4,r.z)));
vec3 c=mix(hz,uO,1.-pow(1.-min(1.,y*1.25),2.6));
float s=max(dot(r,uNd.xyz),0.);c+=(uNc-c)*clamp(pow(s,350.)*1.4+pow(s,28.)*.45+pow(s,5.)*.16,0.,1.);
if(y>.005){vec2 p=r.xz/(y+.11)*1.15+vec2(uZ*.004,0.);float n=wk(p),d=smoothstep(1.02-uWo*.8,1.25-uWo*.62,n+.12*rau(p*9.));
float n2=wk(p+normalize(uNd.xz+.001)*.16);float hell=clamp(.62+(n-n2)*3.2+.25*(1.-d),0.,1.25);
vec3 wc=mix(mix(uO,uNb,.55)*.78,uWf,hell);wc=mix(wc,uNc,pow(s,6.)*.5);wc=mix(wc,mix(uNb*.62,uNb*1.12,clamp(hell*.8+(n-.5)*.5,0.,1.)),min(1.,uWx.x*1.6))*(1.-.3*uWx.x*(1.-y));c=mix(c,wc,d*smoothstep(.0,.16,y)*.93);}
c=mix(c,hz,uWx.y*smoothstep(1.1,.0,y));
if(uWx.z>0.){float w=max(dot(normalize(r.xz+1e-4),vec2(sin(uWx.w),cos(uWx.w))),0.);c+=vec3(.72,.8,.86)*uWx.z*(.16+.6*pow(w,5.)*smoothstep(.75,.05,y));}
gl_FragColor=vec4(${linear ? 'pow(c,vec3(2.2))' : 'c'},1.);}`,
      });
    return h;
  }
  baueHimmel() {
    const g = new THREE.SphereGeometry(this.rr * 1.5, 48, 24);
    this.himmel = new THREE.Mesh(g, this.himmelStoff());
    this.himmel.renderOrder = -5;
    this.himmel.frustumCulled = false;
    this.kulisse.add(this.himmel);
  }
  // Himmel als Lichtquelle: Tiere und Blätter spiegeln die Farben dieses Ortes
  himmelslicht(pmrem) {
    const s = new THREE.Scene(),
      m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.himmelStoff(1)),
      b = new THREE.Mesh(new THREE.CircleGeometry(9, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: farbe(this.W.boden.gruen[0]).lerp(farbe(this.W.boden.erde), 0.5).multiplyScalar(0.7) }));
    b.position.y = -0.6;
    s.add(m, b);
    const t = pmrem.fromScene(s, 0.02, 0.1, 100);
    for (const o of [m, b]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    return t;
  }
  netz() {
    // Ringe: in der Spielfläche fein, nach außen immer weiter
    const na = 288,
      nr = 132,
      R = this.R,
      ri = [];
    for (let i = 0; i <= nr; i++) {
      const t = i / nr;
      ri.push(t < 0.46 ? (t / 0.46) * R * 1.7 : R * 1.7 * Math.pow((this.rr * 1.02) / (R * 1.7), (t - 0.46) / 0.54));
    }
    const P = new Float32Array((nr + 1) * (na + 1) * 3),
      I = [];
    let k = 0;
    for (let i = 0; i <= nr; i++)
      for (let j = 0; j <= na; j++) {
        const w = ((j % na) / na) * 2 * PI,
          x = Math.sin(w) * ri[i],
          z = Math.cos(w) * ri[i];
        P[k++] = x;
        P[k++] = 0;
        P[k++] = z;
        if (i < nr && j < na) {
          const p = i * (na + 1) + j,
            q = p + na + 1;
          if (i) I.push(p, q, p + 1);
          I.push(q, q + 1, p + 1);
        }
      }
    return { P, I, na, nr };
  }
  async baueBoden() {
    const W = this.W,
      B = W.boden,
      R = this.R,
      rr = this.rr,
      { P, I, na, nr } = this.netz(),
      n = P.length / 3,
      E = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const j = i % (na + 1) === na ? i - na : i;
      if (j !== i) {
        P[i * 3 + 1] = P[j * 3 + 1];
        E[i * 2] = E[j * 2];
        E[i * 2 + 1] = E[j * 2 + 1];
        continue;
      }
      const x = P[i * 3],
        z = P[i * 3 + 2];
      P[i * 3 + 1] = this.hoehe(x, z);
      E[i * 2] = kl(this.ufer(x, z), -99, 99);
      E[i * 2 + 1] = this.waldig(x, z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('aE', new THREE.BufferAttribute(E, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    // Naht der Ringe schließen
    const N = g.attributes.normal;
    for (let i = 0; i <= nr; i++) {
      const a = i * (na + 1),
        b = a + na,
        s = [0, 1, 2].map(c => N.array[a * 3 + c] + N.array[b * 3 + c]),
        l = Math.hypot(...s) || 1;
      for (const q of [a, b]) for (let c = 0; c < 3; c++) N.array[q * 3 + c] = s[c] / l;
    }
    this.gitter = { P, I, nr, na };
    const [bf, bn, ff, fn, sf] = await Promise.all([
      bildTex(`assets/boden/${B.bild}_farbe.jpg`),
      bildTex(`assets/boden/${B.bild}_normal.jpg`, false),
      bildTex('assets/boden/fels_farbe.jpg'),
      bildTex('assets/boden/fels_normal.jpg', false),
      bildTex('assets/boden/erde_farbe.jpg'),
    ]);
    const m = new THREE.MeshStandardMaterial({ map: bf, normalMap: bn, roughness: 1, metalness: 0, envMapIntensity: B.schnee ? 0.55 : 0.6 });
    m.normalMapType = THREE.ObjectSpaceNormalMap;
    const f = h => ({ value: farbe(h) }),
      uni = {
        uG1: f(B.gruen[0]),
        uG2: f(B.gruen[1]),
        uEr: f(B.erde),
        uFe: f(B.fels),
        uFe2: f(B.fels2),
        uWa: f(B.wald),
        uGr: f(B.grund || B.erde),
        uK: { value: R < 4 ? 1.1 : R < 25 ? 2.6 : 4.2 },
        uM: { value: new THREE.Vector4(R, rr, this.wl, kl(R * 0.45, 2.5, 14)) },
        uRau: { value: rauBild },
        uFelsT: { value: ff },
        uFelsN: { value: fn },
        uErdT: { value: sf },
        uZ: wind.uZ,
        uNass: wind.uNass,
        uHalm: f(B.halm || B.erde),
      };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aE;varying vec3 vW,vNo;varying vec2 vE;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vNo=normal;vE=aE;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vW,vNo;varying vec2 vE;uniform vec3 uG1,uG2,uEr,uFe,uFe2,uWa,uGr;uniform vec3 uHalm;uniform float uK,uZ,uNass;uniform vec4 uM;uniform sampler2D uFelsT,uFelsN,uErdT;${RAUBILD}
const vec3 LH=vec3(.3,.6,.1);float korn(sampler2D t,vec2 u){return dot(texture2D(t,u).rgb,LH)/max(dot(textureLod(t,u,12.).rgb,LH),.02);}
float gFels,gNass;
vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float risse(vec2 x){vec2 n=floor(x),f=fract(x),mr=vec2(0.);float md=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+h2(n+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;}}md=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+h2(n+g)-f;if(dot(mr-r,mr-r)>1e-5)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return md;}`
        )
        .replace(
          '#include <map_fragment>',
          `vec2 p=vW.xz;float S=uM.w,wd=length(vViewPosition),fern=smoothstep(S*4.,S*22.,wd);
float n1=rau(p/S*.62+3.),n2=rau(p/S*2.1+11.),n3=rau(p/S*7.3+5.),n4=rau(p*2.7+1.);
float k1=korn(map,p/uK),k2=korn(map,mat2(.8,-.6,.6,.8)*p/(uK*4.3));float kg=mix(mix(k1,k2,.4),k2,fern);
float ke=mix(korn(uErdT,p/(uK*1.1)),1.,fern*.6);
vec3 no=normalize(vNo);float steil=1.-no.y;
// Bewuchs: große Flecken, kleine Flecken, einzelne Halme
vec3 gr=mix(uG1,uG2,clamp(n1*.5+n2*.45+n3*.25-.08,0.,1.))*(.34+.62*kg)*(.66+.5*n4*(1.-fern)+.2*n3)*.86;
vec3 er=uEr*(.36+.58*ke)*(.72+.36*n2+.16*n4);
float kahl=smoothstep(.5,.72,n2*.55+n3*.27+n1*.3-(${W.rasen > 0.8 ? '.06' : W.rasen > 0.3 ? '.0' : '-.1'}));
${B.spuren ? 'kahl=max(kahl,.88);er*=.93+.14*smoothstep(-.4,.6,sin(p.x*.9/S*7.+p.y*2.6/S*7.+n2*7.+n3*2.));' : ''}
${B.risse ? `kahl=max(kahl,smoothstep(.72,.5,n2*.5+n3*.3+n1*.25)*${B.risse.toFixed(2)});
// Trockenrisse: Netz aus Schollen, große und kleine
vec2 rq=p/S*3.1+vec2(n3,n2)*.35+vec2(n4,k1*.12)*.09;float rf=1.-smoothstep(S*3.,S*13.,wd);float r1=risse(rq),r2=risse(rq*2.7+4.);float rk=max(1.-smoothstep(.0,.014+.03*n4+fwidth(rq.x)*.7,r1),(1.-smoothstep(.0,.03+fwidth(rq.x)*1.9,r2))*.5*n3)*rf*smoothstep(.75,.45,n1*.6+n3*.4);
er*=1.+.13*smoothstep(.05,.2,r1)*rf;er*=1.-.72*rk;` : ''}
${B.duenen ? 'float du=smoothstep(.45,.62,n1);er*=1.+du*(.16*sin(p.x*1.1/S*16.+p.y*3.4/S*16.+n2*6.+n3*3.)*(1.-fern));' : ''}
vec3 c=mix(gr,er,kahl*${B.schnee ? '.25' : '.9'});
${W.moos ? 'c=mix(c,gr*.72,smoothstep(.45,.7,n3*.5+n4*.5));' : ''}
${W.weg ? `float wg=abs(p.x-uM.x*(.75+.28*sin(p.y/uM.x*1.4)))/(uM.x*.11);c=mix(c,vec3(${farbe(W.weg).toArray().map(x => x.toFixed(3))})*(.5+.5*ke),(1.-smoothstep(.6,1.3,wg+n3*.5))*.9);` : ''}
// Wald in der Ferne: dunkle, unruhige Kronen
float wa=vE.y*smoothstep(uM.x*1.6,uM.x*3.4,length(p));c=mix(c,uWa*(.55+.9*rau(p/5.)*rau(p/13.+4.)+.35*n4),clamp(wa*1.15,0.,.94));
// Fels an steilen Stellen: von drei Seiten aufgelegt, mit Schichten
vec3 tw=pow(abs(no),vec3(4.));tw/=tw.x+tw.y+tw.z;float fk=mix(3.6,uM.y*.035,smoothstep(uM.x*2.,uM.y*.3,length(p)));
float fg=korn(uFelsT,vW.zy/fk)*tw.x+korn(uFelsT,vW.xz/fk)*tw.y+korn(uFelsT,vW.xy/fk)*tw.z;
float fm=korn(uFelsT,vW.zy/(fk*5.3))*tw.x+korn(uFelsT,vW.xz/(fk*5.3))*tw.y+korn(uFelsT,vW.xy/(fk*5.3))*tw.z;
float la=vW.y/uM.y*${/tafel|turm/.test(W.berge.art) ? '34.' : '16.'}+n1*.18+rau(p/uM.y*9.)*.3;float ba=clamp(rau(vec2(la,2.5))*.75+rau(vec2(la*3.7,7.5))*.55-.12,0.,1.);ba=mix(ba,smoothstep(.35,.65,ba),.6);
vec3 fe=mix(uFe,uFe2,ba)*(.34+.38*fg+.3*fm)*(.6+.4*rau(vec2(p.x+p.y,vW.y*.3)/uM.y*44.)+.16*rau(vec2(p.x-p.y,vW.y*.5)/uM.y*170.));
gFels=smoothstep(${B.schnee ? '.2,.36' : '.17,.36'},steil+(fg-1.)*.09+(n3-.5)*.08);
c=mix(c,fe,gFels);
${B.schnee ? 'c=mix(c,uG2*(.9+.1*kg),smoothstep(.5,.75,no.y+n3*.3-.2)*(1.-gFels*.8)*.9);' + (B.halm ? 'float hf=rau(p/uM.y*60.)*.5+rau(p/uM.y*210.)*.5;c=mix(c,mix(uFe,uHalm,.5)*.62,smoothstep(.55,.72,hf+steil*.9)*fern*smoothstep(uM.x*2.,uM.x*5.,length(p))*.6);c=mix(c,uHalm*(.5+.5*kg),smoothstep(.56,.8,n2*.5+n3*.35+(1.-n1)*.15+n4*.1)*.34*(1.-fern*.75));' : '') : `c=mix(c,gr*.8,gFels*smoothstep(.62,.9,no.y+n3*.45-.16)*${W.staub ? '.2' : '.7'});`}
// Ufer: Kies und Sand, am Wasser dunkel und nass
float tu=vW.y+uM.z;float uf=(1.-smoothstep(uM.z*.35,uM.z*.95,tu+(n3-.5)*uM.z*.55))*(1.-step(90.,vE.x));
vec3 ki=mix(er*1.05,mix(uFe,uEr,.6)*(.35+.6*fg),smoothstep(.35,.7,n4*.6+n3*.4));c=mix(c,ki,uf*${B.schnee ? '.3' : '.92'});
gNass=uf*(1.-smoothstep(.0,uM.z*.42,tu+(n4-.5)*uM.z*.2));c*=1.-.5*gNass;${B.schnee ? '' : 'float rn=uNass*(.75+.25*n3)*(1.-gFels*.35);c*=1.-.33*rn*(1.-gNass);gNass=max(gNass,rn*.62);'}
if(tu<0.){c=mix(c,uGr*(.45+.55*fg),smoothstep(0.,-uM.z*1.5,tu)*.6);vec2 q=p/S*7.;float ca=abs(sin(q.x*1.3+rau(q*.7+uZ*.35)*5.+uZ*.5))*abs(sin(q.y*1.2+rau(q.yx*.7-uZ*.3)*5.-uZ*.4));c*=1.+.28*pow(1.-ca,7.)*smoothstep(0.,-uM.z,tu);}
${B.frost ? 'c=mix(c,vec3(.62,.67,.74)*(.55+.45*kg),clamp(smoothstep(.45,.75,n3*.45+n4*.35+n2*.25)*.36*no.y*(1.-fern*.5),0.,.5));' : ''}
${B.schnee ? 'c*=vec3(.545,.59,.6)*(.8+.2*kg)*(.86+.2*n3+.08*n1);' : ''}
diffuseColor.rgb=c;`
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(1.,.38,gNass);')
        .replace(
          '#include <normal_fragment_maps>',
          `vec3 nm=texture2D(normalMap,vW.xz/uK).xyz*2.-1.;vec3 fx=texture2D(uFelsN,vW.zy/fk).xyz*2.-1.,fy=texture2D(uFelsN,vW.xz/fk).xyz*2.-1.,fz=texture2D(uFelsN,vW.xy/fk).xyz*2.-1.;
vec3 zn=mix(vec3(nm.x,0.,-nm.y)*.75*(1.-fern),(vec3(0.,fx.y,fx.x)*tw.x+vec3(fy.x,0.,-fy.y)*tw.y+vec3(fz.x,fz.y,0.)*tw.z)*1.15,gFels);
${B.schnee ? '// Windrippen im Schnee\nvec2 wr=vec2(p.x+p.y*.35,p.y-p.x*.2)/S*vec2(5.,17.)+n2*2.;float w0=rau(wr);zn+=vec3(w0-rau(wr+vec2(.3,0.)),0.,w0-rau(wr+vec2(0.,.3)))*.42*smoothstep(.35,.7,n3*.5+n1*.5)*(1.-smoothstep(S*2.,S*9.,wd))*(1.-gFels);' : ''}
normal=normalize(normal+mat3(viewMatrix)*zn);`
        );
    };
    m.customProgramCacheKey = () => 'gelaende-' + this.name;
    this.boden = new THREE.Mesh(g, m);
    this.boden.receiveShadow = true;
    this.kulisse.add(this.boden);
  }
  baueWasser() {
    const { P, I } = this.gitter,
      y = -this.wl,
      n = P.length / 3,
      Q = new Float32Array(P),
      T = new Float32Array(n),
      J = [];
    for (let i = 0; i < n; i++) {
      T[i] = y - P[i * 3 + 1];
      Q[i * 3 + 1] = y;
    }
    for (let i = 0; i < I.length; i += 3) if (Math.max(T[I[i]], T[I[i + 1]], T[I[i + 2]]) > 0) J.push(I[i], I[i + 1], I[i + 2]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Q, 3));
    g.setAttribute('aT', new THREE.BufferAttribute(T, 1));
    g.setIndex(J);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: {
        ...LU,
        ...WU,
        uZ: wind.uZ,
        uRau: { value: rauBild },
        uO: { value: farbe(this.W.himmel[0]).convertLinearToSRGB() },
        uSo: { value: farbe(this.W.sonne[2]).convertLinearToSRGB() },
        uM: { value: new THREE.Vector3(kl(this.R * 0.055, 0.22, 1.5), this.wl, this.W.fluss.steine ? 1 : 0.45) },
        uFl: { value: new THREE.Vector2(this.sw, this.cw) },
        uSp: { value: null },
        uSpM: { value: new THREE.Matrix4() },
        uSpA: { value: 0 },
        uHalb: { value: 0 },
        uWe: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) },
      },
      vertexShader:
        'attribute float aT;varying float vT;varying vec3 vW;varying vec4 vS;uniform mat4 uSpM;void main(){vT=aT;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vS=uSpM*w;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying float vT;varying vec3 vW;varying vec4 vS;uniform float uZ,uSpA;uniform vec3 uO,uSo,uM;uniform vec2 uFl;uniform sampler2D uSp;uniform vec4 uWe[10];uniform float uHalb,uReg;${RAUBILD}${LUFT}
float we(vec2 p){return rau(p+uFl*uZ*.55)*.5+rau(p*2.1-uFl.yx*uZ*.33+7.)*.3+rau(p*4.7+uFl*uZ*.9+3.)*.2;}
void main(){if(vT<-.02*uM.y||uHalb>.5)discard;vec3 bl=vW-cameraPosition;float d=length(bl);vec3 r=bl/d;
vec2 p=vW.xz/uM.x*.6;float e=.22;float h=we(p),hx=we(p+vec2(e,0.)),hz=we(p+vec2(0.,e));float st=.34/(1.+d/uM.x*.018);
vec3 n=normalize(vec3((h-hx)*st/e*.55,1.,(h-hz)*st/e*.55));
// Ringe um watende Tiere
float ring=0.;for(int i=0;i<10;i++){vec4 q=uWe[i];if(q.w<=0.)continue;vec2 v=vW.xz-q.xy;float l=length(v),x=l/q.z;if(x>3.2)continue;float a=q.w*smoothstep(3.2,.9,x);n.xz+=v/max(l,.01)*sin(l/q.z*13.-uZ*5.)*.16*a/(1.+d/uM.x*.018);ring+=a*smoothstep(1.35,.75,x+(h-.5)*.9)*.55;}
// Regentropfen: kleine Kreise, die aufgehen und verlaufen
if(uReg>.01){float nah=1./(1.+d/uM.x*.03);for(int k=0;k<3;k++){vec2 q=vW.xz/uM.x*(.8+.4*float(k))+float(k)*3.7,i=floor(q);float z0=fract(sin(dot(i,vec2(12.98,78.23))+float(k))*43758.5),t=uZ*(.8+.5*z0)+z0*9.,a=fract(t);vec2 m=vec2(fract(z0*57.+floor(t)*.37),fract(z0*91.+floor(t)*.61))*.5+.25,v=fract(q)-m;float l=length(v),r=a*.24,w=exp(-pow((l-r)*38.,2.))*(1.-a)*step(fract(z0*13.),uReg);n.xz+=v/max(l,.01)*w*.55*nah;ring+=w*.3*nah;}n.xz+=(rau(vW.xz/uM.x*9.+uZ*3.)-.5)*.1*uReg*nah;}
n=normalize(n);
bool drunter=cameraPosition.y<uNa.x;
if(drunter){float f=pow(clamp(r.y,0.,1.),.7);vec3 c=mix(uNf*1.15,mix(uNb,vec3(1.),.35),smoothstep(.12,.75,f+(h-.5)*.5));gl_FragColor=vec4(truebe(c,d),mix(.97,.6,smoothstep(.2,.8,f)));return;}
float co=clamp(dot(-r,n),0.,1.),F=.025+.975*pow(1.-co,4.5);
vec3 s=reflect(r,n);s.y=abs(s.y);vec3 hi=mix(luftFarbe(normalize(vec3(s.x,s.y*.4,s.z))),uO,1.-pow(1.-min(1.,s.y*1.25),2.6));
if(uSpA>.01){vec2 u=vS.xy/vS.w+n.xz*.09;vec4 b=texture2D(uSp,clamp(u,.002,.998));hi=mix(hi,b.rgb,uSpA);}
float gl=pow(max(dot(s,uNd.xyz),0.),420.)*2.2+pow(max(dot(s,uNd.xyz),0.),40.)*.16;
float ti=max(vT,0.)/uM.y;float sa=(1.-smoothstep(.0,.42,ti+(h-.5)*.55))*(.4+.6*rau(p*3.+uZ*.4))+smoothstep(.70,.80,h+.05*sin(uZ))*uM.z*.25*smoothstep(3.,.4,ti)*.6+ring;
float A=clamp(F+gl+sa*.4,0.,1.)*smoothstep(-.02,.12,ti);A=max(A,.06);
vec3 c=(hi*F+uSo*gl+mix(uNb,vec3(1.),.6)*sa*.5)/max(F+gl+sa*.5,.02);
${
        this.W.schnee
          ? `// Eisrand: vom Ufer her zugefroren und verschneit, in der Mitte offenes Wasser
float ek=ti+(rau(vW.xz/uM.x*.55)-.5)*.62+(rau(vW.xz/uM.x*1.9)-.5)*.24,ei=1.-smoothstep(.5,.56,ek),sn=smoothstep(.34,.66,rau(vW.xz/uM.x*.9+4.)*.6+rau(vW.xz/uM.x*3.1)*.4+(.32-ek)*.9);
vec3 ec=mix(mix(uNf,uNb,.62),mix(uNb,vec3(1.),.42)*(.9+.08*rau(vW.xz/uM.x*8.)),sn);ec=mix(ec,vec3(1.),smoothstep(.42,.52,ek)*.18);c=mix(c,ec,ei);A=mix(A,.96,ei);`
          : ''
      }
gl_FragColor=vec4(luft(min(c,1.3),bl),A);}`,
    });
    this.wasser = new THREE.Mesh(g, m);
    this.wasser.renderOrder = 2;
    this.wasser.frustumCulled = false;
    this.kulisse.add(this.wasser);
  }
  // Spiegelbild von Ufer, Bäumen und Tieren; ohne Gras und Farne, damit es schnell bleibt
  spiegle(renderer, szene, kamera) {
    const w = this.wasser;
    if (!w || !this.kulisse.visible) return;
    const U = w.material.uniforms,
      y = -this.wl;
    if (this.stufe >= 1 || U.uHalb.value || kamera.position.y < y + 0.02) {
      U.uSpA.value = 0;
      return;
    }
    if ((this._sn = (this._sn || 0) + 1) % 2 && U.uSpA.value) return;
    const s = (this._sk ||= new THREE.PerspectiveCamera()),
      z = (this._sz ||= new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 0 })),
      gr = renderer.getDrawingBufferSize(new THREE.Vector2()),
      f = Math.min(1, 720 / Math.max(gr.x, gr.y));
    z.setSize(Math.round(gr.x * f), Math.round(gr.y * f));
    const p = kamera.position,
      dir = new V(0, 0, -1).applyQuaternion(kamera.quaternion);
    s.position.set(p.x, 2 * y - p.y, p.z);
    s.up.set(0, 1, 0);
    s.lookAt(s.position.x + dir.x, s.position.y - dir.y, s.position.z + dir.z);
    s.near = kamera.near;
    s.far = kamera.far;
    s.updateMatrixWorld();
    s.projectionMatrix.copy(kamera.projectionMatrix);
    // Bild ist gegenüber der echten Kamera senkrecht gespiegelt; der Versatz des Bildes zählt deshalb umgekehrt
    s.projectionMatrix.elements[9] *= -1;
    U.uSpM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(s.projectionMatrix).multiply(s.matrixWorldInverse);
    // alles unter dem Wasserspiegel abschneiden
    const e = new THREE.Plane(new V(0, 1, 0), -y).applyMatrix4(s.matrixWorldInverse),
      c = new THREE.Vector4(e.normal.x, e.normal.y, e.normal.z, e.constant),
      E = s.projectionMatrix.elements,
      q = new THREE.Vector4((Math.sign(c.x) + E[8]) / E[0], (Math.sign(c.y) + E[9]) / E[5], -1, (1 + E[10]) / E[14]);
    c.multiplyScalar(2 / c.dot(q));
    E[2] = c.x;
    E[6] = c.y;
    E[10] = c.z + 1;
    E[14] = c.w;
    s.projectionMatrixInverse.copy(s.projectionMatrix).invert();
    const alt = renderer.getRenderTarget(),
      sm = renderer.shadowMap.autoUpdate,
      wy = LU.uNa.value.x,
      nah = wind.uNah.value;
    w.visible = this.unterwuchs.visible = false;
    renderer.shadowMap.autoUpdate = false;
    LU.uNa.value.x = -1e6;
    wind.uNah.value = 0;
    renderer.setRenderTarget(z);
    renderer.clear();
    const tm = renderer.toneMapping;
    renderer.render(szene, s);
    renderer.setRenderTarget(alt);
    renderer.toneMapping = tm;
    LU.uNa.value.x = wy;
    wind.uNah.value = nah;
    renderer.shadowMap.autoUpdate = sm;
    w.visible = this.unterwuchs.visible = true;
    U.uSp.value = z.texture;
    U.uSpA.value = 0.92;
  }
  // Wie dicht steht hier Wald? 0 bis 1
  waldig(x, z) {
    const W = this.W,
      R = this.R,
      r = Math.hypot(x, z);
    if (r < R * 1.08) return 0;
    const e = this.ufer(x, z);
    if (e < this.U) return 0;
    const L = Math.max(R * 1.3, 26),
      n = fb(x / L + 17, z / L + 3, 3),
      s = 0.66 - W.wald * 0.24,
      // in Blickrichtung bleibt das Tal offen, damit man Fluss und Berge sieht
      auf = W.wald < 1.5 && z < 0 ? mix(weich(0.12, 0.62, Math.abs(x) / -z), 1, weich(this.rr * 0.3, this.rr * 0.5, r)) : 1;
    return auf * kl(weich(s, s + 0.16, n) * weich(this.U, this.U * 4, e) * Math.min(1, 0.45 + W.wald * 0.5));
  }
  steigung(x, z, d = 1.5) {
    return Math.hypot(this.hoehe(x + d, z) - this.hoehe(x - d, z), this.hoehe(x, z + d) - this.hoehe(x, z - d)) / (2 * d);
  }
  async pflanze(rnd, renderer) {
    const W = this.W,
      R = this.R,
      liste = l => (l || []).map(x => x[0]),
      alle = [...new Set([...liste(W.baum), ...liste(W.nah), ...liste(W.ufer), ...liste(W.klein), 'fels1', 'fels2', 'fels3', 'stamm', 'ast'])],
      mod = Object.fromEntries(await Promise.all(alle.map(async id => [id, await teil(id)]))),
      platz = Object.fromEntries(alle.map(i => [i, []])),
      topf = l => (l || []).flatMap(([id, n, g = 1]) => Array(n).fill([id, g])),
      wahl = t => t[(rnd() * t.length) | 0],
      GO = 2.39996;
    // Blick am Anfang frei halten: vor der Kamera steht nichts Hohes
    const imBlick = (x, z) => z > 0 && Math.abs(Math.atan2(x, z)) < 0.62;
    const setz = (id, x, z, s, sink = 0, kipp = 0, hoch = 1) => {
      const q = new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 6.28);
      if (kipp) q.multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), (rnd() - 0.5) * kipp));
      const e = {
        m: new THREE.Matrix4().compose(new V(x, this.hoehe(x, z) - sink, z), q, new V(s, s * (0.9 + rnd() * 0.2) * hoch, s)),
        r: Math.hypot(x, z),
        q,
        x,
        z,
        s,
        id,
      };
      platz[id].push(e);
      return e;
    };
    const frei = (x, z, r) => this.hindernisse.every(h => Math.hypot(h.x - x, h.z - z) > h.r + r),
      trocken = (x, z, a = 0.5) => this.ufer(x, z) > this.U * a,
      baumOk = (x, z) => trocken(x, z, 1.1) && this.steigung(x, z) < 0.75;
    const grenze = Math.max(R * 2.1, 34), // dahinter stehen Bilder statt Modelle
      weitR = grenze + Math.max(R * 1.4, 30),
      tb = topf(W.baum),
      steh = [];
    // Bäume als Modelle: rund um die Spielfläche in lockeren Gruppen
    const nb = Math.round(64 * Math.min(1.35, 0.4 + W.wald * 0.55));
    for (let i = 0, n = 0; i < nb * 7 && n < nb; i++) {
      const u = n / nb,
        r = R * 1.1 + 1.5 + (weitR - R) * Math.pow(u, 1.25) * (0.8 + rnd() * 0.4),
        w = i * GO + rnd() * 0.5,
        x = Math.sin(w) * r,
        z = Math.cos(w) * r,
        [id, g] = wahl(tb),
        s = g * (0.72 + rnd() * 0.5),
        krone = mod[id].b * 0.5 * s;
      if (imBlick(x, z) && r < R * 3.4) continue;
      if (r < R * 1.05 + krone * 0.55 || !baumOk(x, z)) continue;
      const wd = this.waldig(x, z);
      if (rnd() > (wd < 0.05 && W.wald < 1.5 ? 0.09 : 0.28) + wd * 0.9) continue;
      if (steh.some(b => Math.hypot(b.x - x, b.z - z) < (b.k + krone) * (W.wald > 1.3 ? 0.36 : 0.55))) continue;
      steh.push({ x, z, k: krone });
      n++;
      const e = setz(id, x, z, s, 0.08),
        h = mod[id].h * s;
      if (r < R * 1.5 + 4) {
        const k = Math.max(0, r - Math.min(h * 0.16, 3)) / r;
        this.weide.push(new V(x * k, h * (h < 7 ? 0.72 : 0.5), z * k));
      }
      if (r < R * 1.3 + 6) this.hindernisse.push({ x, z, r: Math.max(0.12, h * 0.03), h, stamm: e });
    }
    // im Wald stehen auch auf der Spielfläche ein paar Stämme
    for (let i = 0, n = 0; i < 40 && n < (W.innen || 0); i++) {
      const r = R * (0.62 + rnd() * 0.34),
        w = rnd() * 6.28,
        x = Math.sin(w) * r,
        z = Math.cos(w) * r,
        [id, g] = tb[0];
      if (imBlick(x, z) || !baumOk(x, z) || !frei(x, z, R * 0.3)) continue;
      const s = g * (0.85 + rnd() * 0.3),
        h = mod[id].h * s;
      if (R < 5) break;
      this.hindernisse.push({ x, z, r: h * 0.03, h, stamm: setz(id, x, z, s, 0.08) });
      n++;
    }
    // Felsen und Totholz
    const tk = topf(W.klein),
      nf = Math.round(3.4 * W.fels + 1.5),
      hatHolz = !W.kalt && !W.staub;
    for (let i = 0; i < nf + 34 * W.fels; i++) {
      const innen = i < nf,
        holz = hatHolz && (innen ? i === 1 || (W.holz && i === 2) : i % (W.holz ? 3 : 8) === 0),
        id = holz ? 'stamm' : 'fels' + (1 + ((rnd() * 3) | 0)),
        p = mod[id],
        gr = innen ? Math.min(3.4, R * (0.09 + rnd() * 0.13)) : Math.min(W.moos ? 7 : 5.5, (0.5 + rnd() * rnd() * 5.5) * (R < 4 ? 0.5 : 1)),
        s = gr / p.b,
        w = i * GO + rnd(),
        r = innen ? R * (0.52 + rnd() * 0.42) : R * 1.05 + gr * 0.6 + rnd() * rnd() * (R * 1.2 + 26),
        x = Math.sin(w) * r,
        z = Math.cos(w) * r;
      if (!frei(x, z, gr * 0.6 + (innen ? R * 0.15 : 0)) || (imBlick(x, z) && gr > R * 0.07 && r > R * 0.45)) continue;
      const e = setz(id, x, z, s, p.h * s * (holz ? 0.14 : 0.24)),
        mi = new V(p.x * s, 0, p.z * s).applyQuaternion(e.q),
        ho = p.h * s * 0.8;
      if (holz) {
        const lang = (p.bx > p.bz ? new V(1, 0, 0) : new V(0, 0, 1)).applyQuaternion(e.q),
          br = Math.min(p.bx, p.bz) * s * 0.5;
        for (let k = 0; k < 5; k++) {
          const t = (k / 4 - 0.5) * (gr - br * 2);
          this.hindernisse.push({ x: x + mi.x + lang.x * t, z: z + mi.z + lang.z * t, r: Math.max(br, gr * 0.1), h: ho });
        }
      } else this.hindernisse.push({ x: x + mi.x, z: z + mi.z, r: gr * 0.44, h: ho, fels: [e] });
      for (let k = 0; k < 6; k++) {
        const a = rnd() * 6.28,
          d = gr * (0.5 + rnd() * 0.4),
          X = x + mi.x + Math.cos(a) * d,
          Z = z + mi.z + Math.sin(a) * d;
        if (rnd() < 0.6 && trocken(X, Z, 0.4)) setz(wahl(tk)[0], X, Z, 0.7 + rnd() * 0.6);
        else setz('fels' + (1 + ((rnd() * 3) | 0)), X, Z, (gr * (0.06 + rnd() * 0.14)) / p.b, 0, 1);
      }
    }
    // Steine im Bach und Kies am Ufer
    if (W.fluss) {
      const viele = W.fluss.steine ? 90 : 46;
      for (let i = 0, n = 0; i < 1600 && n < viele; i++) {
        const r = Math.sqrt(rnd()) * R * 2.2,
          w = rnd() * 6.28,
          x = Math.sin(w) * r,
          z = Math.cos(w) * r,
          e = this.ufer(x, z);
        if (e > this.U * 0.9 || e < (W.fluss.steine ? -9 : -this.U * 0.6)) continue;
        const gr = (0.05 + rnd() * rnd() * 0.34) * kl(R * 0.2, 0.5, 3.6),
          id = 'fels' + (1 + ((rnd() * 3) | 0));
        n++;
        const q = setz(id, x, z, gr / mod[id].b, gr * 0.12, 0.8);
        if (gr > this.R * 0.045) this.hindernisse.push({ x: q.x, z: q.z, r: gr * 0.42, h: gr * 0.5, fels: [q] });
      }
    }
    // Unterwuchs: Büsche und Farne in Gruppen, dicht zwischen den Bäumen, locker auf der Lichtung
    const tn = topf(W.nah),
      nbu = Math.round(135 * W.dicht),
      weitB = Math.max(R * 1.15, 12);
    for (let i = 0; i < nbu; i++) {
      const w = i * GO + rnd() * 0.9,
        r = R * 0.98 + Math.pow(i / nbu, 1.15) * weitB,
        [id, g] = wahl(tn);
      for (let k = 0; k < 5; k++) {
        const a = rnd() * 6.28,
          d = k ? (0.4 + rnd()) * Math.max(0.6, mod[id].b * 0.62) * (R > 20 ? 1.7 : 1) : 0,
          x = Math.sin(w) * r + Math.cos(a) * d,
          z = Math.cos(w) * r + Math.sin(a) * d,
          [i2, g2] = k < 3 ? [id, g] : wahl(tn),
          s = g2 * (0.7 + rnd() * 0.65) * (R > 20 ? 1.15 : 1),
          q = Math.hypot(x, z),
          h = mod[i2].h * s;
        if (q < R * 0.93 || !trocken(x, z, 0.8) || !frei(x, z, 0.1) || this.steigung(x, z) > 0.9) continue;
        if (h > Math.max(0.25, (q - R * 0.85) * 0.5)) continue;
        if (imBlick(x, z) && h > Math.max(0.35, R * 0.05)) continue;
        setz(i2, x, z, s, 0.03 * h, 0.15);
        if (!k && q < R * 1.25 && i2 !== 'moos') this.weide.push(new V(x * 0.97, h * 0.7, z * 0.97));
      }
    }
    for (let i = 0; i < 40 * W.dicht; i++) {
      const w = i * GO + rnd(),
        r = R * (0.34 + rnd() * 0.6),
        x = Math.sin(w) * r,
        z = Math.cos(w) * r;
      if (rau(x / (R * 0.3) + 2, z / (R * 0.3)) < 0.5) continue;
      for (let k = 0; k < 3; k++) {
        const [id, g] = wahl(tn),
          X = x + (rnd() - 0.5) * R * 0.16,
          Z = z + (rnd() - 0.5) * R * 0.16,
          s = g * (0.55 + rnd() * 0.5);
        if (mod[id].h * s > Math.min(Math.max(R * 0.05, Math.min(0.5, R * 0.1)), Math.max(this.beine * 0.6, 0.05)) || !trocken(X, Z, 0.8) || !frei(X, Z, 0.1)) continue;
        setz(id, X, Z, s, 0.01, 0.1);
        this.weide.push(new V(X, mod[id].h * s * 0.65, Z));
      }
    }
    // Unter Wasser: Pflanzen und versunkenes Holz
    if (W.tauch)
      for (let i = 0, n = 0; i < 900 && n < 72; i++) {
        const r = Math.sqrt(rnd()) * R * 1.3,
          w = rnd() * 6.28,
          x = Math.sin(w) * r,
          z = Math.cos(w) * r,
          t = this.wasserTiefe(x, z);
        if (t < this.tief * 0.35 || rau(x / 3 + 1, z / 3) < 0.42) continue;
        const id = n % 26 === 5 ? 'stamm' : 'kraut';
        if (id === 'stamm') setz(id, x, z, (R * 0.3) / mod[id].b, 0.1, 0.5);
        else setz(id, x, z, (t * (0.25 + rnd() * 0.35)) / mod[id].h, 0.02, 0.2, 1.5);
        n++;
      }
    // Röhricht und Farne am Wasser, Seerosen
    const tu = topf(W.ufer);
    if (W.fluss && tu.length) {
      for (let i = 0, n = 0; i < 2600 && n < 200 * W.dicht; i++) {
        const r = Math.sqrt(rnd()) * (R * 2 + 8),
          w = rnd() * 6.28,
          x = Math.sin(w) * r,
          z = Math.cos(w) * r,
          e = this.ufer(x, z);
        if (e > this.U * 1.1 || e < -this.U * 0.35 || rau(x / (this.U * 2) + 6, z / (this.U * 2)) < 0.5) continue;
        const [id, g] = wahl(tu),
          s = g * (0.65 + rnd() * 0.6);
        if (e < this.U * 0.3 && !/roehricht|schachtel/.test(id)) continue;
        if ((r < R || imBlick(x, z)) && mod[id].h * s > Math.min(Math.max(0.3, R * 0.075), Math.max(this.beine, 0.1))) continue;
        setz(id, x, z, s, 0.02, 0.12);
        n++;
      }
    }
    // Bodendecker, Kiesel, Laub, Äste
    for (let i = 0; i < 900 * Math.max(0.45, Math.min(1.5, W.dicht)); i++) {
      const r = Math.sqrt(rnd()) * (R * 1.45 + 6),
        w = rnd() * 6.28,
        x = Math.sin(w) * r,
        z = Math.cos(w) * r;
      if (rau(x * 0.5 + 3, z * 0.5) < 0.38 || !trocken(x, z)) continue;
      const [id, g] = wahl(tk);
      setz(id, x, z, g * (0.6 + rnd() * 0.8) * (R > 20 ? 1.5 : 1), 0, 0.1);
    }
    for (let i = 0; i < 200 * (0.4 + W.fels * 0.4); i++) {
      const r = Math.sqrt(rnd()) * (R * 1.4 + 4),
        w = rnd() * 6.28,
        id = 'fels' + (1 + ((rnd() * 3) | 0));
      setz(id, Math.sin(w) * r, Math.cos(w) * r, ((0.02 + rnd() * rnd() * 0.16) * (R < 4 ? 0.4 : R > 20 ? 1.7 : 1)) / mod[id].b, 0, 1.5);
    }
    if (hatHolz)
      for (let i = 0; i < 9 * (1 + (W.holz || 0) * 2.5); i++) {
        const r = R * (0.4 + rnd() * 0.9),
          w = rnd() * 6.28,
          x = Math.sin(w) * r,
          z = Math.cos(w) * r;
        if (trocken(x, z)) setz('ast', x, z, ((0.5 + rnd() * 1.1) * Math.min(1, R / 5)) / mod.ast.b, 0, 0.1);
      }
    // Jetzt steht alles: Hindernisse an der echten Form ausmessen
    for (const h of this.hindernisse) {
      const l = h.stamm ? [h.stamm] : h.fels || [],
        nah = Math.hypot(h.x, h.z) - h.r * 1.5 < R * 1.25,
        L = [];
      h.u = this.hoehe(h.x, h.z);
      h.o = h.u + h.h;
      if (nah)
        for (const e of l)
          for (const t of mod[e.id].T) if (!t.blatt) punkte(t.geo, e.m, 1, L);
      if (L.length) {
        if (h.stamm) missStamm(h, L, (x, z) => this.hoehe(x, z), this.beine * 4 + 2);
        else {
          miss(h, L, (x, z) => this.hoehe(x, z));
          h.h = h.o - h.u;
        }
      }
      delete h.stamm;
      delete h.fels;
    }
    const M = await naturMaterial(),
      td = (this.tiefe = tiefe(M.blatt)),
      baeume = new Set(liste(W.baum));
    const baue = (id, l, art, wirft, wohin) => {
      if (!l.length) return;
      for (const t of mod[id].T) {
        const im = new THREE.InstancedMesh(art === 'voll' ? t.geo : t[art], t.mat, l.length);
        l.forEach((e, i) => im.setMatrixAt(i, e.m));
        im.receiveShadow = art !== 'fern';
        im.frustumCulled = false;
        im.userData.alle = l.length;
        if (t.blatt) im.customDepthMaterial = td;
        if (wirft && t.schatten && wohin === this.pflanzen) this.wirfLeicht(im, t.schatten);
        else im.castShadow = wirft;
        wohin.add(im);
      }
    };
    for (const [id, l] of Object.entries(platz)) {
      const st = /^fels/.test(id),
        baum = baeume.has(id) && !W.nah.some(x => x[0] === id),
        wohin = baum || st || id === 'stamm' ? this.pflanzen : this.unterwuchs,
        klein = e => st && e.s * mod[id].b < Math.max(0.12, R * 0.05),
        wirft = !/moos|streu|farnklein/.test(id),
        nahe = e => e.r < (baum ? R * 1.35 + 5 : R * 1.3 + 2);
      // gemischt, damit bei schwachen Geräten gleichmäßig ausgedünnt werden kann
      l.sort(() => rnd() - 0.5);
      baue(id, l.filter(e => nahe(e) && !klein(e)), 'voll', wirft, wohin);
      baue(id, l.filter(e => !nahe(e) && !klein(e)), 'fern', false, wohin);
      baue(id, l.filter(klein), 'winzig', false, this.unterwuchs);
    }
    this.fernwald(rnd, renderer, tb, mod, weitR, grenze);
    if (W.rasen > 0.05) this.rasen(rnd);
    if (W.seerosen) this.seerosen(rnd);
    this.leben(rnd);
  }
  // Ferner Wald: jeder Baum ist ein Bild seines eigenen Modells, das sich zur Kamera dreht
  fernwald(rnd, renderer, tb, mod, weitR, grenze) {
    const arten = [...new Set(tb.map(t => t[0]))],
      N = Math.round(5200 * Math.min(1.5, this.W.wald)),
      n = arten.length,
      G = 512,
      rt = (this.atlas = new THREE.WebGLRenderTarget(G * n, G * 2, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 })),
      s = new THREE.Scene(),
      k = new THREE.OrthographicCamera(-1, 1, 1, 0, 0.1, 400);
    s.add(new THREE.AmbientLight(0xffffff, PI));
    const alt = renderer.getRenderTarget(),
      tm = renderer.toneMapping,
      sm = renderer.shadowMap.autoUpdate,
      cc = renderer.getClearColor(new THREE.Color()),
      ca = renderer.getClearAlpha(),
      hoehen = [];
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x2a3a18, 0);
    renderer.clear();
    renderer.autoClear = false;
    const z0 = wind.uNah.value;
    wind.uNah.value = 0;
    arten.forEach((id, i) => {
      const m = mod[id],
        q = Math.max(m.h, m.b) * 1.03,
        gr = new THREE.Group();
      hoehen.push(q);
      for (const t of m.T) gr.add(new THREE.Mesh(t.geo, t.mat));
      s.add(gr);
      for (let j = 0; j < 2; j++) {
        const w = j * 1.9;
        k.left = -q / 2;
        k.right = q / 2;
        k.top = q;
        k.bottom = 0;
        k.position.set(m.x + Math.sin(w) * 150, 0, m.z + Math.cos(w) * 150);
        k.lookAt(m.x, 0, m.z);
        k.updateProjectionMatrix();
        rt.viewport.set(i * G, j * G, G, G);
        rt.scissor.set(i * G, j * G, G, G);
        rt.scissorTest = true;
        renderer.setRenderTarget(rt);
        renderer.render(s, k);
      }
      s.remove(gr);
    });
    renderer.autoClear = true;
    renderer.setRenderTarget(alt);
    renderer.setClearColor(cc, ca);
    renderer.toneMapping = tm;
    renderer.shadowMap.autoUpdate = sm;
    wind.uNah.value = z0;
    const O = new Float32Array(N * 4),
      A = new Float32Array(N * 2);
    let c = 0;
    for (let i = 0; i < N * 12 && c < N; i++) {
      const u = rnd(),
        r = mix(grenze, this.rr * 0.97, Math.pow(u, 1.7)),
        w = rnd() * 6.28,
        x = Math.sin(w) * r,
        z = Math.cos(w) * r;
      if (r < weitR && rnd() > (r - grenze) / (weitR - grenze)) continue;
      const d = this.waldig(x, z);
      if (rnd() > d * 0.95 + 0.035 * this.W.wald || this.ufer(x, z) < this.U * 1.5) continue;
      if (this.steigung(x, z, 4) > 0.95 || this.steigung(x, z, r * 0.02) > 0.85) continue;
      const j = (rnd() * tb.length) | 0,
        a = arten.indexOf(tb[j][0]),
        g = tb[j][1] * (0.65 + rnd() * 0.6) * hoehen[a];
      O.set([x, this.hoehe(x, z) - g * 0.03, z, g], c * 4);
      A.set([a, rnd()], c * 2);
      c++;
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iO', new THREE.InstancedBufferAttribute(O, 4));
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 2));
    g.instanceCount = c;
    const L = this.licht,
      m = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: {
          ...LU,
          uB: { value: rt.texture },
          uN: { value: n },
          uTon: wind.uTon,
          uNah: wind.uNah,
          uS: { value: farbe(L.farbe).multiplyScalar(L.staerke * 0.36) },
          uH: { value: farbe(L.oben).lerp(farbe(0xffffff), 0.35).multiplyScalar(0.62) },
        },
        vertexShader:
          'attribute vec4 iO;attribute vec2 iA;uniform float uN;varying vec2 vU;varying vec3 vW,vQ,vZ;varying float vA;void main(){vec3 z=cameraPosition-iO.xyz;vec3 zf=normalize(vec3(z.x,0.,z.z));vec3 q=vec3(zf.z,0.,-zf.x);float st=clamp(normalize(z).y,0.,.9);vec3 up=normalize(vec3(0.,1.,0.)-zf*st*.55);vec3 p=iO.xyz+(q*position.x+up*position.y)*iO.w;float sp=fract(iA.y*7.)<.5?1.:-1.;vU=vec2((iA.x+.5+position.x*.985*sp)/uN,(position.y*.985+.004+(fract(iA.y*13.)<.5?0.:1.))*.5);vA=iA.y;vQ=q*position.x*2.;vZ=zf;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
        fragmentShader: `varying vec2 vU;varying vec3 vW,vQ,vZ;varying float vA;uniform sampler2D uB;uniform vec3 uTon,uS,uH;uniform float uNah;${LUFT}
void main(){vec4 t=texture2D(uB,vU);vec3 bl=vW-cameraPosition;float d=length(bl);if(t.a<mix(.42,.22,smoothstep(60.,400.,d)))discard;
if(uNah>0.&&d<uNah*.7)discard;
float v=fract(vU.y*2.);vec3 n=normalize(vQ*.9+vZ*.45+vec3(0.,(v-.35)*1.3,0.));float l=clamp(dot(n,uNd.xyz)*.75+.3,0.,1.);
vec3 c=t.rgb/max(t.a,.3)*uTon*(.62+.5*vA)*mix(vec3(1.14,1.,.8),vec3(.86,1.,1.05),fract(vA*5.));c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),.16);
gl_FragColor=vec4(c*(uS*l+uH*(.35+.65*v)),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb=luft(gl_FragColor.rgb,bl);}`,
      });
    const o = (this.wald = new THREE.Mesh(g, m));
    o.userData.alle = c;
    o.frustumCulled = false;
    this.kulisse.add(o);
  }
  // Kleine Karte der Spielfläche: Höhe und Trockenheit. Halme, Regenspritzer und Sandfahnen lesen daraus
  hoehenkarte() {
    const K = 256,
      weit = (this.weit = this.R * 1.9 + 8),
      hk = new Float32Array(K * K * 4);
    for (let j = 0; j < K; j++)
      for (let i = 0; i < K; i++) {
        const x = ((i + 0.5) / K - 0.5) * 2 * weit,
          z = ((j + 0.5) / K - 0.5) * 2 * weit;
        hk.set([this.hoehe(x, z), weich(this.U * 0.55, this.U * 1.3, this.ufer(x, z)), 0, 1], (j * K + i) * 4);
      }
    const t = (this.karte = new THREE.DataTexture(Uint16Array.from(hk, THREE.DataUtils.toHalfFloat), K, K, THREE.RGBAFormat, THREE.HalfFloatType));
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
  }
  // Niedriger grüner Teppich aus einzelnen Halmen
  rasen(rnd) {
    const W = this.W,
      R = this.R,
      P = [],
      N = [],
      I = [],
      D = [];
    for (let i = 0; i < 9; i++) {
      const w = rnd() * 6.28,
        q = rnd() * 0.75,
        x = Math.cos(w) * q,
        z = Math.sin(w) * q,
        a = rnd() * 6.28,
        dx = Math.cos(a) * 0.024,
        dz = Math.sin(a) * 0.024,
        h = 0.45 + rnd() * 0.55,
        nx = Math.cos(w) * 0.32,
        nz = Math.sin(w) * 0.32,
        k = P.length / 3,
        ph = rnd();
      P.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + nx * 0.4 - dx * 0.7, h * 0.6, z + nz * 0.4 - dz * 0.7, x + nx * 0.4 + dx * 0.7, h * 0.6, z + nz * 0.4 + dz * 0.7, x + nx, h, z + nz);
      D.push(0, ph, 0, ph, 0.55, ph, 0.55, ph, 1, ph);
      for (let j = 0; j < 5; j++) N.push(0, 1, 0);
      I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4);
    }
    // Die Halme wandern mit der Kamera: ein Teppich, der sich endlos wiederholt und seine Höhe aus einer kleinen Karte liest
    const g = new THREE.InstancedBufferGeometry(),
      weit = this.weit,
      n = Math.round(24000 * Math.min(1.3, 0.35 + W.rasen * 0.7)),
      O = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) O.set([rnd(), rnd(), rnd() * 6.28, rnd()], i * 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('aWind', new THREE.Float32BufferAttribute(D, 2));
    g.setAttribute('iO', new THREE.InstancedBufferAttribute(O, 4));
    g.setIndex(I);
    g.instanceCount = n;
    const B = kl(R * 2.2, 6, 120),
      col = h => ({ value: farbe(h) }),
      S = W.boden.schnee,
      gross = kl(Math.sqrt(R / 9), 0.35, 2.5) * 0.2,
      uni = (this.halme = {
        uMi: { value: new THREE.Vector2() },
        uHk: { value: this.karte },
        uRau: { value: rauBild },
        uTe: { value: new THREE.Vector4(B, weit, gross, kl(R * 0.45, 2.5, 14)) },
        uC1: col(S ? W.boden.halm || 0xa8976a : W.boden.gruen[0]),
        uC2: col(S ? 0xcfc6a6 : W.boden.gruen[1]),
        uMenge: { value: W.menge ? W.menge : W.rasen > 0.8 ? 0.3 : W.rasen > 0.3 ? 0.42 : W.rasen > 0.1 ? 0.56 : 0.68 },
      }),
      m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.6 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uni, wind);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
attribute vec2 aWind;attribute vec4 iO;varying float vH;varying vec3 vF;uniform vec2 uMi;uniform vec4 uTe;uniform sampler2D uHk;uniform vec3 uC1,uC2;uniform float uMenge,uNah;${RAUBILD}${WIND}`
        )
        .replace(
          '#include <begin_vertex>',
          `vec2 q=mod(iO.xy*uTe.x-uMi,uTe.x)-uTe.x*.5;float rn=max(abs(q.x),abs(q.y))/(uTe.x*.5);q+=uMi;
vec4 hk=texture2D(uHk,q/uTe.y*.5+.5);float n1=rau(q/uTe.w*.62+3.),n2=rau(q/uTe.w*2.1+11.),n3=rau(q/uTe.w*7.3+5.);
float da=smoothstep(uMenge,uMenge+.16,n2*.5+n3*.35+(1.-n1)*.15+iO.w*.12-.06)*hk.y*(uNah>0.?smoothstep(.15,.45,length(cameraPosition-vec3(q.x,hk.x,q.y))/uNah):1.)*(1.-smoothstep(.35+iO.w*.4,.7+iO.w*.3,rn))*(1.-smoothstep(uTe.y*.92,uTe.y*.98,max(abs(q.x),abs(q.y))));
float gs=uTe.z*(.55+iO.w*.9)*da;float cw=cos(iO.z),sw=sin(iO.z);vec3 transformed=vec3(position.x*cw-position.z*sw,position.y,position.x*sw+position.z*cw)*vec3(2.3,1.,2.3)*gs;
vH=position.y;transformed+=wehe(vec3(q.x,0.,q.y),aWind,.9)*gs*2.2;transformed+=vec3(q.x,hk.x-.012,q.y);
vF=mix(uC1,uC2,clamp(n1*.5+n2*.45+iO.w*.35-.1,0.,1.))*(.72+.5*n3);`
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vH;varying vec3 vF;uniform float uNass;')
        .replace('#include <color_fragment>', `diffuseColor.rgb=vF*${S ? '(.5+.36*vH)' : '(.24+.5*vH)'}*(1.-.16*uNass);`)
        .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
    };
    m.customProgramCacheKey = () => 'halme' + !!S;
    const o = (this.gras = new THREE.Mesh(g, m));
    o.userData.alle = n;
    o.receiveShadow = true;
    o.frustumCulled = false;
    this.unterwuchs.add(o);
  }
  seerosen(rnd) {
    const R = this.R,
      s = new THREE.Shape();
    s.absarc(0, 0, 1, 0.16, 2 * PI - 0.16);
    s.lineTo(0.1, 0);
    const g = new THREE.ShapeGeometry(s, 14).rotateX(-PI / 2),
      n = 150,
      im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.45 }), n),
      b = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 0.55, 9, 1, true).rotateX(PI).translate(0, 0.3, 0), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }), 20),
      d = new THREE.Object3D(),
      c = new THREE.Color();
    let k = 0,
      l = 0;
    for (let i = 0; i < 6000 && k < n; i++) {
      const r = Math.sqrt(rnd()) * R * 1.9,
        w = rnd() * 6.28,
        x = Math.sin(w) * r,
        z = Math.cos(w) * r,
        e = this.ufer(x, z);
      if (e > -this.U * 0.35 || e < -this.U * 2.4 || rau(x / (this.U * 1.6), z / (this.U * 1.6)) < 0.6) continue;
      d.position.set(x, -this.wl + 0.006 + rnd() * 0.01, z);
      d.rotation.y = rnd() * 6;
      const q = 0.12 + rnd() * 0.2;
      d.scale.setScalar(q);
      d.updateMatrix();
      im.setMatrixAt(k, d.matrix);
      im.setColorAt(k++, c.setHSL(0.24 + rnd() * 0.06, 0.45, 0.2 + rnd() * 0.12));
      if (rnd() < 0.14 && l < 20) {
        d.scale.setScalar(0.16);
        d.updateMatrix();
        b.setMatrixAt(l, d.matrix);
        b.setColorAt(l++, c.set(rnd() < 0.5 ? 0xe7a3b6 : 0xf6eedd));
      }
    }
    for (const [o, z] of [
      [im, k],
      [b, l],
    ]) {
      o.count = o.userData.alle = z;
      o.userData.eigen = 1;
      o.frustumCulled = false;
      o.receiveShadow = true;
      if (z) this.unterwuchs.add(o);
    }
  }
  // Fische im Fluss, Flugsaurier am Himmel
  leben(rnd) {
    const W = this.W,
      R = this.R,
      T = [];
    if (W.fluss && this.tief > 0.35 && R > 6) {
      const g = new THREE.SphereGeometry(0.5, 10, 7).scale(0.24, 0.42, 1),
        P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const z = P.getZ(i); // hinten schmal, dann die Schwanzflosse
        const k = z < -0.1 ? 1 - ((-z - 0.1) / 0.4) * 0.8 : 1;
        P.setX(i, P.getX(i) * k);
        P.setY(i, P.getY(i) * k);
      }
      const f = new THREE.BufferGeometry();
      f.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.4, 0, 0.26, -0.72, 0, -0.26, -0.72, 0, 0.18, 0.1, 0, 0.34, -0.12, 0, 0.12, -0.25], 3));
      f.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([1, 0, 0]).flat(), 3));
      const roh = g.toNonIndexed(),
        pos = [...roh.attributes.position.array, ...f.attributes.position.array],
        nor = [...roh.attributes.normal.array, ...f.attributes.normal.array],
        q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      const m = new THREE.InstancedMesh(q, new THREE.MeshStandardMaterial({ color: 0x9fa58c, roughness: 0.35, metalness: 0.15, side: THREE.DoubleSide }), 16);
      let n = 0;
      for (let i = 0; i < 600 && n < 16; i++) {
        const r = Math.sqrt(rnd()) * R,
          w = rnd() * 6.28,
          x = Math.sin(w) * r,
          z = Math.cos(w) * r,
          t = this.wasserTiefe(x, z);
        if (t < this.tief * 0.7) continue;
        T.push({ x, z, y: -this.wl - t * (0.3 + rnd() * 0.45), s: kl(this.tief * 0.3, 0.12, 0.7) * (0.6 + rnd() * 0.7), a: R * (0.1 + rnd() * 0.12), v: 0.25 + rnd() * 0.3, p: rnd() * 6 });
        n++;
      }
      m.count = n;
      m.userData.eigen = 1;
      m.frustumCulled = false;
      if (n) {
        this.kulisse.add(m);
        this.fische = [m, T];
      }
    }
    if (W.flieger) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.9, -0.12, 0, 0, 0.12, 0, 0, 0, 0, -0.35, -0.1, 0, 0.12, -1, 0.05, 0.32, -2, 0, -0.1, -0.9, 0, -0.18, 0.1, 0, 0.12, 1, 0.05, 0.32, 2, 0, -0.1, 0.9, 0, -0.18], 3));
      g.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 7, 5, 6, 7, 8, 11, 9, 9, 11, 10]);
      const m = new THREE.MeshBasicMaterial({ color: 0x4b4a44, side: THREE.DoubleSide });
      m.onBeforeCompile = s => {
        s.uniforms.uZ = wind.uZ;
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uZ;')
          .replace('#include <begin_vertex>', 'vec3 transformed=position;transformed.y+=abs(position.x)*(.12+.3*sin(uZ*3.2+float(gl_InstanceID)*1.7)*(.4+.6*sin(uZ*.4+float(gl_InstanceID))));');
      };
      const im = new THREE.InstancedMesh(g, m, 7);
      im.userData.eigen = 1;
      im.frustumCulled = false;
      this.kulisse.add(im);
      this.schwarm = im;
    }
  }
  bewegeLeben(t) {
    const d = (this._o ||= new THREE.Object3D());
    if (this.fische) {
      const [m, T] = this.fische;
      T.forEach((f, i) => {
        // langgezogene Runden entlang der Strömung
        const w = t * f.v * 0.6 + f.p,
          u = Math.sin(w) * f.a,
          q = Math.cos(w) * f.a * 0.3,
          du = Math.cos(w),
          dq = -Math.sin(w) * 0.3;
        d.position.set(f.x + this.sw * u + this.cw * q, f.y + Math.sin(w * 1.7) * f.s * 0.3, f.z + this.cw * u - this.sw * q);
        d.rotation.set(0, Math.atan2(this.sw * du + this.cw * dq, this.cw * du - this.sw * dq) + Math.sin(t * 7 + i) * 0.16, 0);
        d.scale.setScalar(f.s);
        d.updateMatrix();
        m.setMatrixAt(i, d.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
    if (this.schwarm) {
      for (let i = 0; i < 7; i++) {
        const k = t * 0.045 + i * 0.09 + (i % 2) * 0.05,
          r = this.rr * (0.36 + (i % 3) * 0.035);
        d.position.set(Math.sin(k) * r, this.rr * (0.13 + (i % 4) * 0.012) + Math.sin(t * 0.3 + i) * 2, -this.rr * 0.12 + Math.cos(k) * r * 0.6);
        d.rotation.set(0, Math.atan2(Math.cos(k), -Math.sin(k) * 0.6), 0.2);
        d.scale.setScalar(2.2 + (i % 3) * 0.4);
        d.updateMatrix();
        this.schwarm.setMatrixAt(i, d.matrix);
      }
      this.schwarm.instanceMatrix.needsUpdate = true;
    }
  }
  // Langsames Gerät: erst kein Spiegelbild, dann weniger Halme und Farne
  guete(s) {
    this.stufe = s;
    const f = [1, 0.75, 0.5, 0.3, 0.3][s];
    if (this.wald) this.wald.geometry.instanceCount = Math.ceil(this.wald.userData.alle * (s >= 3 ? 0.5 : 1));
    this.unterwuchs.traverse(o => {
      if (o.isInstancedMesh && o.userData.alle) o.count = Math.ceil(o.userData.alle * f);
      else if (o === this.gras) o.geometry.instanceCount = Math.ceil(o.userData.alle * f);
    });
  }
  update(t, kamera, wesen) {
    super.update(t);
    this.bewegeLeben(t);
    if (this.wasser && wesen) {
      const l = this.wasser.material.uniforms.uWe.value;
      let i = 0;
      for (const w of wesen)
        if (i < 10 && w.tiefe > w.h * 0.05) l[i++].set(w.pos.x, w.pos.z, w.L * 0.13, Math.min(1, 0.3 + w.v / Math.max(w.vg, 0.05) / 2));
      for (; i < 10; i++) l[i].w = 0;
    }
    if (!kamera) return;
    this.himmel.position.set(kamera.position.x, 0, kamera.position.z);
    if (this.halme) {
      const d = kamera.getWorldDirection((this._d ||= new V())),
        l = Math.hypot(d.x, d.z) || 1,
        B = this.halme.uTe.value.x * 0.42;
      this.halme.uMi.value.set(kamera.position.x + (d.x / l) * B, kamera.position.z + (d.z / l) * B);
    }
  }
  weg() {
    this.luftAus();
    this.atlas?.dispose();
    this.karte?.dispose();
    this.gras?.geometry.dispose();
    this.gras?.material.dispose();
    wind.uSchnee.value = 0;
    this._sz?.dispose();
    super.weg();
  }
}
