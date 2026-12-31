// Unterwasserwelten: Meeresboden, Riffe, Tang und Seegras, bewegte Oberfläche von unten, Lichtstrahlen, Fischschwärme. Rezepte in daten/meere.js
import * as THREE from 'three';
import { LU, LUFT, setz } from './luft.js';
import { Umgebung, teil, bildTex, rau, rauBild, RAUBILD, steinU } from './umgebung.js';
import { wind, naturMaterial } from './natur.js';
import { MEERE, meerFuer } from './daten/meere.js';
import * as BAU from './riffbau.js';
import { miss, punkte } from './fest.js';
const PI = Math.PI,
  V = THREE.Vector3,
  zz = BAU.zz,
  kl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  mix = (a, b, t) => a + (b - a) * t,
  weich = (a, b, x) => {
    x = kl((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  },
  farbe = h => new THREE.Color(h),
  srgb = h => farbe(h).convertLinearToSRGB();
// Baustein → Stoff, Zahl der Formen, wirft Schatten
const STOFF = {
  roehren: ['poren', 3, 1], stummel: ['poren', 3, 1], kelche: ['poren', 2, 1], rudisten: ['kruste', 3, 1], hoerner: ['poren', 2, 1], kuppel: ['zellen', 3, 1],
  geaest: ['poren', 3, 1], geweih: ['poren', 3, 1], tische: ['zellen', 2, 1], seestern: ['poren', 1, 0], seeigel: ['glatt', 1, 0], schale: ['glatt', 1, 0], gehaeuse: ['glatt', 1, 0],
  knolle: ['kruste', 1, 0], brocken: ['kruste', 4, 1], wurzelwerk: ['holz', 3, 1],
  faecher: ['wiege', 2, 1], seelilie: ['wiege', 3, 1], algen: ['blatt', 3, 1], tang: ['blatt', 3, 1], seegras: ['blatt', 3, 0], glasschwamm: ['wiege', 1, 1], seefeder: ['wiege', 1, 1],
};
const formen = new Map(), // einmal gerechnete Formen bleiben im Speicher
  form = (name, s) => {
    const k = name + s;
    if (!formen.has(k)) formen.set(k, name === 'knolle' ? BAU.kruste(3, 7, 0.8) : name === 'brocken' ? BAU.kruste(s + 1, 9) : BAU[name](s + 1));
    return formen.get(k);
  };

const farbeAb = (h, r, g, b) => (Math.round((h >> 16) * r) << 16) | (Math.round(((h >> 8) & 255) * g) << 8) | Math.round((h & 255) * b);
export class Meer extends Umgebung {
  constructor(tiere, name) {
    super();
    this.name = name || meerFuer(tiere);
    this.klein = new THREE.Group(); // wird auf langsamen Geräten zuerst ausgedünnt
    this.pflanzen.add(this.klein);
  }
  hoehe(x, z) {
    const R = this.R,
      r = Math.hypot(x, z),
      A = this.W.art,
      // zur Kamera hin bleibt der Boden am Anfang flach
      frei = z > 0 && r > R * 0.6 ? weich(0.45, 0.95, Math.abs(x) / z) : 1,
      a = weich(R * 0.95, R * 1.9, r) * mix(1, frei, weich(R * 0.6, R, r) * (1 - weich(R * 3, R * 4.5, r)));
    let h = (rau(x / (R * 0.5) + 9, z / (R * 0.5)) - 0.5) * R * 0.05 + (rau(x / (R * 0.17), z / (R * 0.17) + 5) - 0.5) * R * 0.018;
    if (A === 'becken') {
      // Fluss oder Teich: links und rechts steigen die Ufer bis zum Wasserspiegel
      const q = Math.abs(x + Math.sin(z / (R * 1.3)) * R * 0.25),
        b = weich(R * 1.05, R * 2.7, q + (rau(x / (R * 0.4), z / (R * 0.4)) - 0.5) * R * 0.5);
      h += b * this.S * 1.25 + a * (rau(x / (R * 0.8), z / (R * 0.8) + 3) - 0.45) * this.S * 0.25;
    } else if (A === 'ebene') h += a * (rau(x / (R * 1.4) + 1, z / (R * 1.4)) - 0.5) * R * 0.3;
    else {
      // Riff: Rücken und Pfeiler; Hang: links steigt die Küste, rechts fällt der Boden ins Blau ab
      const n = rau(x / (R * 0.75) + 4, z / (R * 0.75)) * 0.65 + rau(x / (R * 0.29), z / (R * 0.29) + 7) * 0.35;
      h += a * (weich(0.42, 0.72, n) * this.T * 0.42 + (rau(x / (R * 0.12), z / (R * 0.12)) - 0.5) * R * 0.05);
      if (A === 'hang') {
        const q = (x * 0.86 + z * 0.35) / R + (rau(z / (R * 0.8), 3) - 0.5) * 0.8;
        h += weich(-0.9, -2.7, q) * this.T * (0.75 + 0.35 * n);
        h -= weich(1.05, 3.4, q) * this.T * 0.9;
      } else h += weich(R * 2.4, R * 4.6, r) * this.T * 0.35 * rau(Math.atan2(x, z) * 2.2 + 5, 1);
    }
    return h;
  }
  async baue(R, H, renderer) {
    const W = (this.W = MEERE[this.name]),
      rnd = zz(4177 + this.name.length * 97 + this.name.charCodeAt(1) * 11);
    this.R = R;
    this.H = H;
    this.T = Math.max(H * 1.07, R * 0.72); // Maß für Riffe und Hänge
    this.S = Math.max(this.T, R * (W.tiefe || 0)); // Höhe des Wasserspiegels
    if (W.tief) this.S = this.T = H * 6;
    this.decke = W.tief ? 1e9 : this.S;
    const rr = (this.rr = R * 8.5),
      a = (W.sonne[0] * PI) / 180,
      el = (W.sonne[1] * PI) / 180;
    this.sonne = new V(Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el));
    // In der Tiefe kommt weniger und blaueres Licht an
    const t = (this.tief = W.tiefe ? weich(0.8, 2.6, W.tiefe) : 0),
      ab = (h, r, g, b) => farbeAb(h, mix(1, r, t), mix(1, g, t), mix(1, b, t));
    this.F = [ab(W.wasser[0], 0.34, 0.62, 0.78), ab(W.wasser[1], 0.5, 0.66, 0.78), ab(W.wasser[2], 0.55, 0.62, 0.72)];
    this.licht = { farbe: ab(W.sonne[2], 0.72, 0.95, 1), staerke: W.sonne[3] * mix(1, 0.78, t), oben: this.F[0], unten: W.boden.schlick };
    this.sicht = W.sicht * R;
    this.luftAn();
    this.nebel = new THREE.Fog(0xffffff, 1, 2);
    this.nebelFarbe = this.F[1];
    wind.uWind.value = W.suess ? 0.55 : W.tief ? 0.25 : 1;
    wind.uSchnee.value = 0;
    wind.uTon.value.setRGB(0.9, 0.95, 0.75);
    steinU.uErde.value.set(W.boden.kruste);
    steinU.uMoos.value.set(W.fleck[0]);
    steinU.uMo.value = 0.6;
    BAU.riffU.uFl.value.set(W.fleck[0]);
    BAU.riffU.uFl2.value.set(W.fleck[1]);
    BAU.riffU.uSa.value.set(W.boden.sand);
    BAU.riffU.uFi.value = kl(R * 0.13, 0.05, 1.1);
    this.baueHintergrund();
    await this.baueBoden();
    if (!W.tief) {
      this.baueSpiegel();
      this.baueStrahlen(rnd);
    }
    this.schwebe(R, H * 1.1, W.suess ? 0xe9e2b4 : W.tief ? 0xbfd2e2 : 0xdff6f2, false, W.schnee ? 5 : 2.4);
    await this.baueRiff(rnd);
    this.baueLeben(rnd);
    return this;
  }
  luftAn() {
    const W = this.W,
      s = this.sicht,
      rot = kl(1.45 + Math.log10(Math.max(this.R, 0.1)) * 0.12, 1.3, 1.7);
    Object.assign(LU.uNa.value, { x: this.decke, y: 1 / kl(this.R * 0.9, 0.2, 7), z: W.netz, w: 2 });
    setz(LU.uNb, this.F[0]);
    setz(LU.uNf, this.F[1]);
    setz(LU.uNc, this.F[2]);
    Object.assign(LU.uNd.value, { x: this.sonne.x, y: this.sonne.y, z: this.sonne.z, w: wind.uZ.value });
    Object.assign(LU.uNe.value, W.suess ? { x: 1.1 / s, y: 1.05 / s, z: 1.5 / s } : { x: rot / s, y: 1 / s, z: 0.92 / s });
  }
  luftAus() {
    LU.uNa.value.w = 0;
  }
  himmelStoff(linear) {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { ...LU },
      vertexShader: 'varying vec3 vR;void main(){vR=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 vR;${LUFT}void main(){vec3 r=normalize(vR);vec3 c=meerFarbe(r);${linear ? 'c=pow(c,vec3(2.2))*(1.+1.6*smoothstep(.55,1.,r.y));' : ''}gl_FragColor=vec4(c,1.);}`,
    });
  }
  baueHintergrund() {
    this.himmel = new THREE.Mesh(new THREE.SphereGeometry(this.rr * 1.4, 32, 24), this.himmelStoff());
    this.himmel.renderOrder = -5;
    this.himmel.frustumCulled = false;
    this.kulisse.add(this.himmel);
  }
  himmelslicht(pmrem) {
    const s = new THREE.Scene(),
      m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.himmelStoff(1)),
      b = new THREE.Mesh(new THREE.CircleGeometry(9, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: farbe(this.W.boden.sand).lerp(farbe(this.W.wasser[1]), 0.5).multiplyScalar(0.55) }));
    b.position.y = -0.8;
    s.add(m, b);
    const t = pmrem.fromScene(s, 0.02, 0.1, 100);
    for (const o of [m, b]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    return t;
  }
  async baueBoden() {
    const W = this.W,
      B = W.boden,
      R = this.R,
      na = 256,
      nr = 120,
      P = new Float32Array((nr + 1) * (na + 1) * 3),
      I = [];
    let k = 0;
    for (let i = 0; i <= nr; i++) {
      const t = i / nr,
        r = t < 0.55 ? (t / 0.55) * R * 1.7 : R * 1.7 * Math.pow(this.rr / (R * 1.7), (t - 0.55) / 0.45);
      for (let j = 0; j <= na; j++) {
        const w = ((j % na) / na) * 2 * PI,
          x = Math.sin(w) * r,
          z = Math.cos(w) * r;
        P[k++] = x;
        P[k++] = this.hoehe(x, z);
        P[k++] = z;
        if (i < nr && j < na) {
          const p = i * (na + 1) + j,
            q = p + na + 1;
          if (i) I.push(p, q, p + 1);
          I.push(q, q + 1, p + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    const N = g.attributes.normal;
    for (let i = 0; i <= nr; i++) {
      const a = i * (na + 1),
        b = a + na,
        s = [0, 1, 2].map(c => N.array[a * 3 + c] + N.array[b * 3 + c]),
        l = Math.hypot(...s) || 1;
      for (const q of [a, b]) for (let c = 0; c < 3; c++) N.array[q * 3 + c] = s[c] / l;
    }
    const [bf, bn, ff, fn] = await Promise.all([
      bildTex(`assets/boden/${B.bild}_farbe.jpg`),
      bildTex(`assets/boden/${B.bild}_normal.jpg`, false),
      bildTex('assets/boden/fels_farbe.jpg'),
      bildTex('assets/boden/fels_normal.jpg', false),
    ]);
    const m = new THREE.MeshStandardMaterial({ map: bf, normalMap: bn, roughness: 1, metalness: 0, envMapIntensity: 0.55 });
    m.normalMapType = THREE.ObjectSpaceNormalMap;
    const f = h => ({ value: farbe(h) }),
      uni = { uSa: f(B.sand), uSl: f(B.schlick), uK1: f(B.kruste), uK2: f(B.kruste2), uFelsT: { value: ff }, uFelsN: { value: fn }, uRau: { value: rauBild }, uM: { value: new THREE.Vector3(R, kl(R * 0.3, 0.12, 2.6), kl(R * 0.05, 0.02, 0.45)) } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vNo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vNo=normal;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vW,vNo;uniform vec3 uSa,uSl,uK1,uK2,uM;uniform sampler2D uFelsT,uFelsN;${RAUBILD}
float korn(sampler2D t,vec2 u){return dot(texture2D(t,u).rgb,vec3(.3,.6,.1))/max(dot(textureLod(t,u,12.).rgb,vec3(.3,.6,.1)),.02);}
float welle(vec2 p){vec2 w=vec2(rau(p*.21+3.),rau(p*.21+31.))*7.+vec2(rau(p*.8),rau(p*.8+9.))*.9;float a=sin(p.x*1.1+p.y*.35+w.x*1.7);return pow(.5+.5*a,1.7);}
float gK;vec2 gW;`
        )
        .replace(
          '#include <map_fragment>',
          `vec2 p=vW.xz;float S=uM.y,wd=length(vViewPosition),fern=smoothstep(uM.x*2.,uM.x*6.,wd);
float n1=rau(p/S*.31+3.),n2=rau(p/S*1.3+11.),n3=rau(p/S*5.1+5.),n4=rau(p/S*19.+1.);
float kg=mix(korn(map,p/S),korn(map,mat2(.8,-.6,.6,.8)*p/(S*3.7)),.4);float fg=korn(uFelsT,p/(S*1.7));float f2=korn(uFelsT,mat2(.6,.8,-.8,.6)*p/(S*.6));
vec3 no=normalize(vNo);vec2 rp=p/uM.z;float ri=welle(rp),ra=(1.-fern)*${W.suess || W.tief ? '.25' : '1.'}*(1.-smoothstep(.55,.75,n1));
gW=vec2(welle(rp+vec2(.12,0.))-ri,welle(rp+vec2(0.,.12))-ri)/.12*ra;
vec3 c=mix(uSl,uSa,clamp(n1*.5+n2*.4+ri*ra*.35+.12,0.,1.))*(.13+.42*kg)*(.72+.36*n3)*(.8+.32*n2)*mix(1.,.62+.6*ri,ra);
// Schill, Kies und dunkle Reste sammeln sich in den Senken
float ki=smoothstep(.52,.86,n4*.5+n3*.5-(ri*ra)*.12+.05);c=mix(c,mix(uK1,uSa,.35)*(.16+.42*f2),ki*.55*(1.-fern));
c*=1.-.35*smoothstep(.66,.8,n2*.5+rau(p/S*9.+21.)*.5);
// Felskruste an Hängen und auf den Buckeln
float st=1.-no.y;gK=smoothstep(.16,.36,st+(fg-1.)*.12+(n3-.5)*.18)+smoothstep(.72,.84,n1*.7+n3*.35)*${W.suess || W.tief ? '.15' : '.7'};gK=clamp(gK,0.,1.);
vec3 kr=mix(uK1,uK2,smoothstep(.46,.62,n2*.6+n4*.4))*(.26+.5*fg+.32*f2)*(.62+.6*n4);c=mix(c,kr,gK);
diffuseColor.rgb=c;`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `vec3 nm=texture2D(normalMap,p/S).xyz*2.-1.;vec3 fy=texture2D(uFelsN,p/(S*1.7)).xyz*2.-1.;vec3 zn=mix(vec3(nm.x,0.,-nm.y)*.6-vec3(gW.x,0.,gW.y)*.42,vec3(fy.x,0.,-fy.y)*1.3,gK)*(1.-fern*.6);normal=normalize(normal+mat3(viewMatrix)*zn);`
        );
    };
    m.customProgramCacheKey = () => 'meeresboden' + (W.suess || W.tief ? 1 : 0);
    this.boden = new THREE.Mesh(g, m);
    this.boden.receiveShadow = true;
    this.kulisse.add(this.boden);
  }
  // Oberfläche von unten: im hellen Fenster über uns sieht man den Himmel, schräg spiegelt sie das Blau
  baueSpiegel() {
    const R = this.R,
      g = new THREE.CircleGeometry(this.rr, 64).rotateX(PI / 2),
      m = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { ...LU, uZ: wind.uZ, uRau: { value: rauBild }, uL: { value: new THREE.Vector2(kl(R * 0.2, 0.06, 2.6), this.W.suess ? 0.55 : 1) } },
        vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: `varying vec3 vW;uniform float uZ;uniform vec2 uL;${RAUBILD}${LUFT}
float we(vec2 p){float t=uZ*.5;p+=.35*vec2(rau(p*.7+t*.3),rau(p*.7+9.-t*.2));return (1.-abs(rau(p*vec2(1.,.55)+vec2(t*.5,0.))*2.-1.))*.5+(1.-abs(rau(p*vec2(2.3,1.3)-vec2(t*.4,t*.2)+5.)*2.-1.))*.28+rau(p*5.1+t)*.14+rau(p*11.-t*1.4)*.08;}
void main(){vec3 bl=vW-cameraPosition;float d=length(bl);vec3 r=bl/d;vec2 p=vW.xz/uL.x;float e=.06,h=we(p);vec2 dh=vec2(we(p+vec2(e,0.))-h,we(p+vec2(0.,e))-h)/e;
vec3 n=normalize(vec3(-dh.x*.2,1.,-dh.y*.2)*vec3(uL.y,1.,uL.y));float c=dot(r,n);
float fen=smoothstep(.5,.78,c);float s=max(dot(normalize(r+n*.0+vec3(dh.x,0.,dh.y)*.25),uNd.xyz),0.);
vec3 hi=mix(uNb,vec3(1.),.45)*(1.+.25*(h-.5));vec3 sp=mix(uNf,uNc,.35)*(.72+.75*h*h)+uNb*.16*smoothstep(.62,.9,h);
vec3 f=mix(sp,hi,fen)+vec3(1.,.98,.9)*(pow(s,60.)*1.1+pow(s,9.)*.22)*(.55+.9*h);f+=uNb*.4*smoothstep(.70,.86,h)*(1.-fen)*uL.y;
gl_FragColor=vec4(mix(meerFarbe(r),min(f,1.15),exp(-dot(uNe.xyz,vec3(.33))*d*${mix(0.62, 2.7, this.tief).toFixed(2)})),1.);}`,
      });
    this.oben = new THREE.Mesh(g, m);
    this.oben.position.y = this.S;
    this.oben.frustumCulled = false;
    this.kulisse.add(this.oben);
  }
  // Lichtstrahlen, die sich mit den Wellen öffnen und schließen
  baueStrahlen(rnd) {
    const n = 26,
      R = this.R,
      A = new Float32Array(n * 4),
      g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < n; i++) {
      const r = R * (0.35 + 2.1 * Math.sqrt(rnd())),
        w = PI + (rnd() - 0.5) * 3.6;
      A.set([Math.sin(w) * r, Math.cos(w) * r, R * (0.16 + rnd() * 0.42), rnd()], i * 4);
    }
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { ...LU, uZ: wind.uZ, uRau: { value: rauBild }, uS: { value: new THREE.Vector2(this.S, R) }, uSt: { value: this.W.suess ? 0.2 : mix(0.17, 0.3, this.tief) } },
      vertexShader:
        'attribute vec4 iA;uniform vec2 uS;uniform vec4 uNd;varying vec2 vU;varying float vA,vD;varying vec3 vR;void main(){vec3 l=-uNd.xyz;vec3 o=vec3(iA.x,uS.x,iA.y);vec3 z=cameraPosition-o;vec3 q=normalize(cross(l,z));float h=uS.x*1.25;vec3 p=o+l*h*(1.-position.y)+q*position.x*iA.z*(1.5-.5*position.y);vU=position.xy+vec2(.5,0.);vA=iA.w;vR=p-cameraPosition;vD=length(vR);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: `varying vec2 vU;varying float vA,vD;varying vec3 vR;uniform float uZ,uSt;uniform vec2 uS;${RAUBILD}${LUFT}void main(){float x=vU.x;float s=rau(vec2(x*7.+vA*50.,uZ*.35+vA*9.))*.6+rau(vec2(x*17.+vA*90.,uZ*.6))*.4;float a=smoothstep(.38,.8,s)*sin(x*3.1416)*smoothstep(0.,.55,vU.y)*(.5+.5*sin(uZ*.3+vA*40.))*exp(-vD/uS.y*.16)*smoothstep(.25,.9,vD/uS.y);gl_FragColor=vec4(mix(uNb,vec3(1.),.3)*a*uSt,1.);}`,
    });
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = 3;
    this.kulisse.add(o);
    this.strahlen = o;
  }
  async baueRiff(rnd) {
    const W = this.W,
      R = this.R,
      GO = 2.39996,
      Q = new THREE.Quaternion(),
      E = new THREE.Euler(),
      liste = new Map(), // Baustein+Form → [Matrix, Farbe, Abstand]
      // Zwischen Kamera und Bildmitte steht am Anfang nichts Großes
      imBlick = (x, z, g = 0) => z > R * 0.12 && Math.abs(x) - g < (R * 2.5 - z) * 0.62 && z < R * 2.6,
      setz = (art, s, x, y, z, q, gr, f) => {
        const k = art + '|' + s;
        if (!liste.has(k)) liste.set(k, []);
        const g = typeof gr === 'number' ? new V(gr, gr, gr) : gr,
          c = farbe(f);
        c.offsetHSL((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.1);
        const M = new THREE.Matrix4().compose(new V(x, y, z), q, g);
        liste.get(k).push([M, c, Math.hypot(x, z)]);
        return M;
      },
      // Punkte eines Bausteins für die feste Hülle; feine Korallen brauchen nur wenige
      sammle = (L, art, s, M) => {
        const g = form(art, s);
        punkte(g, M, Math.ceil(g.attributes.position.count / (art === 'kruste' ? 1000 : 90)), L);
      },
      hart = art => !/^(wiege|blatt)$/.test(STOFF[art][0]);
    // Felsblöcke: ein paar auf der Spielfläche, dichter am Rand, dahinter Rücken bis in den Dunst
    const st = (this.stoecke = []),
      [ns, hoch] = W.stoecke;
    for (let i = 0; i < ns * 5 && st.length < ns; i++) {
      const u = st.length / ns,
        innen = u < 0.16,
        r = innen ? R * (0.5 + rnd() * 0.35) : R * mix(1.02, 3.1, Math.pow((u - 0.16) / 0.84, 1.3)),
        w = i * GO + rnd() * 0.7,
        x = Math.sin(w) * r,
        z = Math.cos(w) * r,
        g = R * (innen ? 0.16 + rnd() * 0.16 : 0.32 + rnd() * 0.5 + u * 0.35);
      if (imBlick(x, z, g * 0.8)) continue;
      if (st.some(b => Math.hypot(b.x - x, b.z - z) < (b.g + g) * 0.55)) continue;
      if (W.art === 'hang' && this.hoehe(x, z) < -this.T * 0.35) continue;
      const y = this.hoehe(x, z),
        hy = g * hoch * (0.75 + rnd() * 0.6) * (innen ? 0.8 : 1),
        gier = rnd() * 6.28,
        s = st.length % 4;
      const b = { x, y, z, g, hy, gier, s, r, L: r - g < R * 1.3 ? [] : null };
      st.push(b);
      Q.setFromEuler(E.set((rnd() - 0.5) * 0.2, gier, (rnd() - 0.5) * 0.2));
      const M = setz('kruste', s, x, y - g * 0.05, z, Q.clone(), new V(g, hy, g), W.boden.kruste);
      if (b.L) sammle(b.L, 'kruste', s, M);
      // Brocken am Fuß
      for (let k = 0; k < 9; k++) {
        const a = rnd() * 6.28,
          d = g * (0.65 + rnd() * 0.6),
          X = x + Math.cos(a) * d,
          Z = z + Math.sin(a) * d,
          q = g * (0.05 + rnd() * rnd() * 0.22);
        if (imBlick(X, Z) && Math.hypot(X, Z) > R * 0.55) continue;
        Q.setFromEuler(E.set(rnd() * 3, rnd() * 6, 0));
        const f = (rnd() * 4) | 0,
          M = setz('brocken', f, X, this.hoehe(X, Z) - q * 0.15, Z, Q.clone(), q, W.boden.kruste);
        if (b.L && q > R * 0.02) sammle(b.L, 'brocken', f, M);
      }
    }
    // Wo liegt die Oberfläche der Blöcke? Höchste Punkte des echten Netzes, damit alles darauf sitzt
    const netze = st.map(b => {
        const m = new THREE.Mesh(form('kruste', b.s), new THREE.MeshBasicMaterial());
        m.matrixAutoUpdate = false;
        m.matrixWorld.copy(liste.get('kruste|' + b.s).find(e => Math.abs(e[0].elements[12] - b.x) < 1e-6 && Math.abs(e[0].elements[14] - b.z) < 1e-6)[0]);
        m.updateMatrixWorld = () => {};
        return m;
      }),
      hoehenkarte = netze.map((m, i) => {
        // 24 × 24 Raster je Block, einmal gerechnet
        const b = st[i],
          n = 24,
          L = [],
          p = new V(),
          q = new V(),
          P = m.geometry.attributes.position,
          N = m.geometry.attributes.normal,
          nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
        for (let k = 0; k < P.count; k++) {
          p.fromBufferAttribute(P, k).applyMatrix4(m.matrixWorld);
          const X = Math.floor(((p.x - b.x) / (b.g * 2) + 0.5) * n),
            Z = Math.floor(((p.z - b.z) / (b.g * 2) + 0.5) * n);
          if (X < 0 || Z < 0 || X >= n || Z >= n) continue;
          const c = L[Z * n + X];
          if (!c || p.y > c.y) {
            q.fromBufferAttribute(N, k).applyMatrix3(nm).normalize();
            L[Z * n + X] = { x: p.x, y: p.y, z: p.z, n: q.clone() };
          }
        }
        return L.filter(c => c && c.y > this.hoehe(c.x, c.z) + b.g * 0.02);
      });
    const auf = new V(0, 1, 0),
      nv = new V();
    for (const [art, anz, g0, g1, max, ort, fa] of W.bau) {
      const [, formenN] = STOFF[art],
        wiesig = /seegras|algen|tang|seelilie/.test(art),
        deckel = Math.min(1, max / (g1 * R)), // kleiner als gewünscht, weil es echte Maße gibt → dafür mehr davon
        n = Math.round(anz * Math.min(3, Math.pow(1 / deckel, 0.9)));
      for (let i = 0, k = 0; i < n * 9 && k < n; i++) {
        const gr = mix(g0, g1, Math.pow(rnd(), 1.4)) * R * deckel,
          s = (rnd() * formenN) | 0,
          f = fa[(rnd() * fa.length) | 0];
        let x, y, z, block;
        nv.copy(auf);
        if (ort === 'riff' && rnd() < 0.86 && st.length) {
          const b = (Math.pow(rnd(), 1.35) * st.length) | 0,
            L = hoehenkarte[b];
          if (!L.length) continue;
          const c = L[(rnd() * L.length) | 0];
          ({ x, y, z } = c);
          nv.copy(c.n).lerp(auf, wiesig ? 0.7 : 0.35).normalize();
          y -= gr * 0.04;
          if (gr > st[b].g * 0.75) continue;
          block = st[b];
        } else {
          const r = ort === 'rand' ? R * (1.04 + Math.pow(rnd(), 1.5) * 2) : R * Math.sqrt(rnd()) * (ort === 'wiese' ? 2.3 : 1.7),
            w = rnd() * 6.28;
          x = Math.sin(w) * r;
          z = Math.cos(w) * r;
          if (imBlick(x, z) && gr > R * 0.12) continue;
          const fl = rau(x / (R * 0.36) + 3, z / (R * 0.36) + 1) * 0.7 + rau(x / (R * 0.13), z / (R * 0.13)) * 0.3;
          if (ort === 'wiese' && fl < (r < R * 0.8 ? 0.56 : 0.47)) continue;
          if (ort === 'riff' && (r < R * 0.8 || fl < 0.55)) continue;
          if (ort === 'rand' && fl < 0.44) continue;
          y = this.hoehe(x, z);
          if (y > this.T * 0.86) continue;
          if (gr > R * 0.1 && r < R * 0.9 && art !== 'seegras') continue;
        }
        // Tang wächst bis dicht unter die Oberfläche
        const G = art === 'tang' ? new V(1, 1, 1).multiplyScalar(kl(gr, 0, (this.S - y) * 0.93)) : gr;
        Q.setFromUnitVectors(auf, nv).multiply(new THREE.Quaternion().setFromAxisAngle(auf, rnd() * 6.28));
        if (art === 'schale' && rnd() < 0.5) Q.multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), PI)), (y += gr * 0.1);
        const M = setz(art, s, x, y - (art === 'knolle' ? gr * 0.25 : 0), z, Q.clone(), G, f);
        // Korallen gehören zum Block, auf dem sie sitzen; große freistehende sind eigene Hindernisse
        if (hart(art) && gr > R * 0.025) {
          if (block?.L) sammle(block.L, art, s, M);
          else if (!block && Math.hypot(x, z) < R * 1.3) {
            const L = [];
            sammle(L, art, s, M);
            this.hindernisse.push(miss({ x, z, r: gr * 0.5, h: gr }, L, (x, z) => this.hoehe(x, z)));
          }
        }
        k++;
        if (/algen|seegras|seelilie|geweih|schale|kuppel/.test(art) && Math.hypot(x, z) < R * 0.95) this.weide.push(new V(x, y + (typeof G === 'number' ? G : G.y) * 0.45, z));
      }
    }
    // Feste Hülle der Blöcke mit allem, was darauf wächst. h ist hier wie bisher die Höhe der Spitze im Wasser
    for (const b of st)
      if (b.L) {
        this.hindernisse.push(miss({ x: b.x, z: b.z, r: b.g * 0.62, h: b.hy * 0.75 + b.y }, b.L, (x, z) => this.hoehe(x, z)));
        b.L = null;
      }
    for (const h of this.hindernisse) h.h = h.o;
    // Stoffe und Netze
    const stoffe = {},
      stoff = async a =>
        (stoffe[a] ||= a === 'wiege' ? BAU.wiegeStoff({ durchlicht: 0.3 }) : a === 'blatt' ? BAU.wiegeStoff({ durchlicht: 1.6, rauh: 0.5 }) : await BAU.riffStoff(a === 'holz' ? 'kruste' : a));
    for (const [k, l] of liste) {
      const [art, s] = k.split('|'),
        [st0, , wirft] = STOFF[art] || ['kruste', 4, 1],
        m = await stoff(st0);
      l.sort(() => rnd() - 0.5);
      for (const [l2, nah] of [
        [l.filter(e => e[2] < R * 1.5), 1],
        [l.filter(e => e[2] >= R * 1.5), 0],
      ]) {
        if (!l2.length) continue;
        const im = new THREE.InstancedMesh(form(art, +s), m, l2.length);
        l2.forEach(([M, c], i) => {
          im.setMatrixAt(i, M);
          im.setColorAt(i, c);
        });
        im.castShadow = !!(wirft && nah);
        im.receiveShadow = !!nah;
        im.frustumCulled = false;
        im.userData.alle = l2.length;
        im.userData.geliehen = 1;
        (art === 'kruste' ? this.pflanzen : this.klein).add(im);
      }
    }
    this.stoffe = stoffe;
    await this.baueNatur(rnd);
    if (W.gerippe) {
      // echte Größe: neben Rippen von mehr als einem Meter ist die Assel winzig
      const g = 9,
        m = await stoff('poren'),
        o = new THREE.InstancedMesh(form('gerippe', 0), m, 1),
        w = 1.42,
        q = -0.13 * g, // die Rippen stehen in der Bildmitte
        x = -Math.sin(w) * -q - R * 0.4,
        z = -R * 11 - Math.cos(w) * -q;
      o.setMatrixAt(0, new THREE.Matrix4().compose(new V(x, this.hoehe(0, -R * 11) - g * 0.012, z), new THREE.Quaternion().setFromAxisAngle(auf, w), new V(g, g, g)));
      o.setColorAt(0, farbe(0xcfc3a6));
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      this.pflanzen.add(o);
    }
  }
  // Süßwasser: versunkene Stämme, Stängel, die aus dem Wasser ragen, Laub und Seerosen über uns
  async baueNatur(rnd) {
    const W = this.W,
      R = this.R;
    if (!W.holz && !W.stiele) return;
    const auf = new V(0, 1, 0);
    await naturMaterial();
    const teile = {},
      Q = new THREE.Quaternion(),
      E = new THREE.Euler();
    const setz = (id, x, y, z, s, e, breit = s) => (teile[id] ||= []).push(new THREE.Matrix4().compose(new V(x, y, z), Q.setFromEuler(e).clone(), new V(breit, s, breit)));
    const mod = {};
    for (const id of ['stamm', 'ast', 'streu', ...(W.stiele ? [W.stiele[0]] : [])]) mod[id] = await teil(id);
    for (let i = 0; i < (W.holz || 0); i++) {
      const w = i * 2.4 + rnd(),
        innen = i < 2,
        r = R * (innen ? 0.6 + rnd() * 0.2 : 1.05 + rnd() * 1.3),
        x = Math.sin(w) * r,
        z = Math.cos(w) * r * (z => (z > 0 ? 0.8 : 1))(Math.cos(w)),
        id = i % 3 === 2 ? 'ast' : 'stamm',
        l = R * (innen ? 0.6 : 0.9 + rnd() * 0.8);
      // Der Stamm liegt mit beiden Enden auf dem Grund
      const p = mod[id],
        sk = l / p.b,
        yaw = rnd() * 6.28,
        achse = (p.bx > p.bz ? new V(1, 0, 0) : new V(0, 0, 1)).applyAxisAngle(auf, yaw),
        A = this.hoehe(x - achse.x * l * 0.45, z - achse.z * l * 0.45),
        B = this.hoehe(x + achse.x * l * 0.45, z + achse.z * l * 0.45),
        q = new THREE.Quaternion().setFromUnitVectors(achse, achse.clone().setY((B - A) / (l * 0.9)).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(auf, yaw)),
        o = new V(p.x, 0, p.z).multiplyScalar(sk).applyQuaternion(q),
        y = Math.min(Math.max((A + B) / 2, this.hoehe(x, z)), this.T * 0.45);
      const M = new THREE.Matrix4().compose(new V(x - o.x, y - p.h * sk * 0.22 - o.y, z - o.z), q, new V(sk, sk, sk));
      (teile[id] ||= []).push(M);
      if (r < R * 1.2 + l * 0.5) {
        const L = [];
        for (const t of p.T) if (!t.blatt) punkte(t.geo, M, Math.ceil(t.geo.attributes.position.count / 800), L);
        const h = miss({ x, z, r: l * 0.5, h: y + p.h * sk * 0.8 }, L, (x, z) => this.hoehe(x, z));
        h.h = h.o;
        this.hindernisse.push(h);
      }
    }
    if (W.stiele) {
      const [id, n] = W.stiele;
      for (let i = 0; i < n; i++) {
        const w = i * 2.4 + rnd() * 0.8,
          r = R * (1.15 + rnd() * 1.5),
          x = Math.sin(w) * r,
          z = Math.cos(w) * r;
        if (z > 0 && Math.abs(Math.atan2(x, z)) < 0.6) continue;
        const s = (this.T * (2.6 + rnd() * 1.6)) / mod[id].h;
        setz(id, x, this.hoehe(x, z) - this.T * 0.05, z, s, E.set((rnd() - 0.5) * 0.12, rnd() * 6, (rnd() - 0.5) * 0.12).clone(), s * (id === 'schachtelhalm' ? 0.6 : 1));
      }
    }
    for (let i = 0; i < 90 * (W.laub || 0); i++) {
      const r = Math.sqrt(rnd()) * R * 1.8,
        w = rnd() * 6.28,
        x = Math.sin(w) * r,
        z = Math.cos(w) * r;
      setz('streu', x, this.hoehe(x, z), z, kl(R * 0.2, 0.16, 0.8) * (0.5 + rnd() * 0.9), new E.constructor(0, rnd() * 6, 0));
    }
    for (const [id, l] of Object.entries(teile))
      for (const t of mod[id].T) {
        const im = new THREE.InstancedMesh(t.geo, t.mat, l.length);
        l.forEach((m, i) => im.setMatrixAt(i, m));
        im.castShadow = id !== 'streu';
        im.receiveShadow = true;
        im.frustumCulled = false;
        im.userData.alle = l.length;
        (id === 'streu' ? this.klein : this.pflanzen).add(im);
      }
    if (W.rosen) {
      const s = new THREE.Shape();
      s.absarc(0, 0, 1, 0.16, 2 * PI - 0.16);
      s.lineTo(0.1, 0);
      const g = new THREE.ShapeGeometry(s, 14).rotateX(-PI / 2),
        n = 70,
        im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: 0x2c4a10, emissiveIntensity: 0.6 }), n),
        st = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5, 12).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x5f7034, roughness: 0.8 }), n),
        d = new THREE.Object3D(),
        c = new THREE.Color();
      let k = 0;
      for (let i = 0; i < 900 && k < n; i++) {
        const r = R * (0.75 + 1.6 * rnd()),
          w = rnd() * 6.28,
          x = Math.sin(w) * r,
          z = Math.cos(w) * r,
          y = this.hoehe(x, z);
        if (rau(x / (R * 0.4), z / (R * 0.4) + 6) < 0.5 || y > this.S * 0.8 || (z > 0 && Math.abs(Math.atan2(x, z)) < 0.5)) continue;
        d.position.set(x, this.S - 0.004 * R, z);
        d.rotation.set(0, rnd() * 6, 0);
        d.scale.setScalar(kl(R * 0.1, 0.05, 0.28) * (0.6 + rnd() * 0.7));
        d.updateMatrix();
        im.setMatrixAt(k, d.matrix);
        im.setColorAt(k, c.setHSL(0.24 + rnd() * 0.05, 0.5, 0.25 + rnd() * 0.12));
        d.position.set(x, y, z);
        d.scale.set(R * 0.0035, this.S - y, R * 0.0035);
        d.updateMatrix();
        st.setMatrixAt(k++, d.matrix);
      }
      for (const o of [im, st]) {
        o.count = k;
        o.frustumCulled = false;
        o.userData.eigen = 1;
        this.kulisse.add(o);
      }
    }
  }
  // ---------- Leben ----------
  baueLeben(rnd) {
    const R = this.R;
    this.scharen = [];
    for (const [art, n, gr, f, form0] of this.W.leben) {
      const geo =
        art === 'schwarm' ? BAU.fisch(form0) : art === 'trilobit' ? BAU.trilobit() : art === 'qualle' ? BAU.qualle() : BAU.kopffuesser(art === 'kringel');
      const klar = art === 'qualle',
        m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: klar ? 0.35 : art === 'schwarm' ? 0.55 : 0.7, transparent: klar, opacity: klar ? 0.5 : 1, depthWrite: !klar });
      m.onBeforeCompile = s => {
        s.uniforms.uZ = wind.uZ;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aW;attribute vec2 iP;uniform float uZ;').replace(
          '#include <begin_vertex>',
          `vec3 transformed=position;float ph=iP.x;${
            art === 'schwarm'
              ? 'float sw=ph*40.+uZ*iP.y;transformed.x+=sin(sw+position.z*6.5)*(.018+.13*pow(clamp(.5-position.z,0.,1.),2.));'
              : klar
                ? 'float pu=sin(uZ*1.7+ph*9.);float kr=1.+.16*pu*(1.-smoothstep(.0,.4,position.y));transformed.xz*=kr;transformed.y+=pu*.03;transformed.xz+=aW*aW*.3*vec2(sin(uZ*.9+ph*7.-aW*4.),cos(uZ*.8+ph*5.-aW*4.));'
                : art === 'trilobit'
                  ? 'transformed.y+=.008*sin(uZ*9.+position.z*30.+ph*20.);'
                  : 'transformed.xy+=aW*aW*.06*vec2(sin(uZ*3.+ph*9.+position.x*30.),cos(uZ*2.6+ph*5.+position.y*30.));'
          }`
        );
        if (art !== 'schwarm') return;
        // Schuppen, Querbinden, helle Seitenlinie
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;varying float vP;').replace('#include <begin_vertex>', '#include <begin_vertex>').replace('vec3 transformed=position;', 'vec3 transformed=position;vO=position;vP=iP.x;');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vO;varying float vP;')
          .replace('#include <color_fragment>', '#include <color_fragment>\nif(vO.z>-.33&&vO.z<.3){vec2 u=vec2(vO.z*46.,vO.y*60.);float r=mod(floor(u.y),2.);vec2 f=fract(vec2(u.x+r*.5,u.y))-.5;diffuseColor.rgb*=.78+.4*smoothstep(.55,.1,length(f));diffuseColor.rgb*=1.-.3*smoothstep(.2,.8,sin(vO.z*24.+vO.y*6.))*smoothstep(-.06,.05,vO.y);diffuseColor.rgb*=1.+.5*smoothstep(.012,.0,abs(vO.y-.02+vO.z*.05));}if(vO.z>.26)diffuseColor.rgb*=.82+.3*smoothstep(.0,.03,abs(vO.z-.27));');
      };
      m.customProgramCacheKey = () => 'schar-' + art;
      const im = new THREE.InstancedMesh(geo, m, n),
        P = new Float32Array(n * 2),
        c = new THREE.Color(),
        mitte = [],
        gruppen = art === 'schwarm' ? Math.max(1, Math.round(n / 45)) : n;
      for (let i = 0; i < gruppen; i++) mitte.push({ p: rnd() * 6.28, r: R * (0.55 + rnd() * 0.9), y: 0.25 + rnd() * 0.5, v: (0.05 + rnd() * 0.05) * (rnd() < 0.5 ? -1 : 1), e: 0.6 + rnd() * 0.7 });
      const T = [];
      for (let i = 0; i < n; i++) {
        const s = gr * (0.75 + rnd() * 0.5);
        T.push({ s, g: mitte[i % gruppen], o: new V(rnd() - 0.5, (rnd() - 0.5) * 0.55, rnd() - 0.5).multiplyScalar(2), k: rnd() * 6.28, aus: new V(), pos: new V(), gier: 0, neu: 1 });
        P[i * 2] = rnd();
        P[i * 2 + 1] = kl(5 / Math.sqrt(s * 4), 3, 16);
        im.setColorAt(i, c.set(f).offsetHSL((rnd() - 0.5) * 0.02, 0, (rnd() - 0.5) * 0.08));
      }
      geo.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 2));
      im.frustumCulled = false;
      im.userData.eigen = 1;
      im.castShadow = art !== 'qualle' && R < 30;
      this.kulisse.add(im);
      // so eng steht der Schwarm: ein paar Körperlängen Platz je Fisch
      this.scharen.push({ art, im, T, weit: art === 'schwarm' ? kl(gr * 1.15 * Math.cbrt(n / gruppen) * 1.5, R * 0.05, R * 0.4) : 0, gr });
    }
  }
  bewegeLeben(t, wesen, kamera) {
    const d = (this._o ||= new THREE.Object3D()),
      R = this.R,
      dt = kl(t - (this._t ?? t), 0, 0.1),
      a = (this._a ||= new V()),
      z = (this._z ||= new V());
    this._t = t;
    for (const S of this.scharen) {
      S.T.forEach((f, i) => {
        const g = f.g;
        if (f.weg) {
          f.weg -= dt;
          if (f.weg > 0) {
            d.position.set(0, -1e4, 0);
            d.scale.setScalar(1e-6);
            d.updateMatrix();
            S.im.setMatrixAt(i, d.matrix);
            return;
          }
          f.weg = 0;
          f.neu = 1;
        }
        if (S.art === 'trilobit') {
          // krabbelt gemächlich, bleibt stehen, tastet
          const w = g.p + Math.floor(t / 7 + i) * 1.9,
            los = weich(0.15, 0.3, (t / 7 + i) % 1) * (1 - weich(0.8, 0.95, (t / 7 + i) % 1));
          if (f.neu) f.pos.set(Math.sin(g.p) * g.r * 0.8, 0, Math.cos(g.p) * g.r * 0.8), (f.gier = w), (f.neu = 0);
          let dg = Math.atan2(Math.sin(w - f.gier), Math.cos(w - f.gier));
          if (Math.hypot(f.pos.x, f.pos.z) > R * 1.1) dg = Math.atan2(Math.sin(Math.atan2(-f.pos.x, -f.pos.z) - f.gier), Math.cos(Math.atan2(-f.pos.x, -f.pos.z) - f.gier));
          f.gier += dg * dt * 0.8;
          f.pos.x += Math.sin(f.gier) * los * f.s * 0.6 * dt;
          f.pos.z += Math.cos(f.gier) * los * f.s * 0.6 * dt;
          const y = this.hoehe(f.pos.x, f.pos.z),
            v = this.hoehe(f.pos.x + Math.sin(f.gier) * f.s * 0.5, f.pos.z + Math.cos(f.gier) * f.s * 0.5);
          d.position.set(f.pos.x, y, f.pos.z);
          d.rotation.set(-Math.atan2(v - y, f.s * 0.5), f.gier, 0, 'YXZ');
        } else {
          const w = g.p + t * g.v * (S.art === 'qualle' ? 0.25 : 1);
          z.set(Math.sin(w) * g.r, 0, Math.cos(w * g.e + g.p) * g.r);
          if (S.weit) z.add(a.copy(f.o).multiplyScalar(S.weit * (0.8 + 0.25 * Math.sin(t * 0.3 + g.p))));
          z.x += Math.sin(t * 0.6 + f.k) * f.s * 0.5;
          z.z += Math.cos(t * 0.5 + f.k * 2) * f.s * 0.5;
          const b = this.hoehe(z.x, z.z);
          z.y = Math.max(b + f.s * 0.6, mix(b, this.T, g.y) + (S.weit ? f.o.y * S.weit : 0) + Math.sin(t * 0.35 + f.k) * f.s * 0.6 + (S.art === 'qualle' ? Math.sin(t * 0.12 + f.k) * R * 0.12 : 0));
          z.y = Math.min(z.y, this.S - f.s * 0.5);
          // Vor großen Tieren stiebt der Schwarm auseinander
          a.set(0, 0, 0);
          if (wesen && S.art !== 'qualle')
            for (const q of wesen) {
              const dx = z.x - q.pos.x,
                dy = z.y - q.pos.y,
                dz = z.z - q.pos.z,
                e = Math.hypot(dx, dy, dz) || 0.01,
                m = q.L * 0.62 + q.v * 0.5;
              if (e < m && q.L > f.s * 2) {
                const k = ((m - e) / e) * (f.jaeger === q ? 0.3 : 1.15); // wer verfolgt wird, kommt nicht mehr weg
                a.x += dx * k;
                a.y += dy * k * 0.7;
                a.z += dz * k;
              }
            }
          // auch vor der Kamera bleibt Platz
          if (kamera) {
            const c = kamera.position,
              dx = z.x - c.x,
              dy = z.y - c.y,
              dz = z.z - c.z,
              e = Math.hypot(dx, dy, dz) || 0.01,
              m = R * 0.75 + f.s * 3;
            if (e < m) a.addScaledVector(d.position.set(dx, dy * 0.6, dz), (m - e) / e);
          }
          f.aus.lerp(a, f.neu ? 1 : 1 - Math.exp(-3.2 * dt));
          z.add(f.aus);
          z.y = kl(z.y, b + f.s * 0.4, this.S - f.s * 0.4);
          if (f.neu) f.pos.copy(z);
          const vx = z.x - f.pos.x,
            vy = z.y - f.pos.y,
            vz = z.z - f.pos.z,
            l = Math.hypot(vx, vz);
          if (l > 1e-6) {
            const soll = Math.atan2(vx, vz),
              dg = Math.atan2(Math.sin(soll - f.gier), Math.cos(soll - f.gier));
            f.gier += f.neu ? dg : dg * (1 - Math.exp(-6 * dt));
          }
          f.neu = 0;
          f.pos.copy(z);
          d.position.copy(z);
          if (S.art === 'qualle') d.rotation.set(Math.sin(t * 0.3 + f.k) * 0.25, f.k, Math.cos(t * 0.27 + f.k) * 0.25);
          else d.rotation.set(-Math.atan2(vy, l + 1e-5) * 0.6, f.gier, 0, 'YXZ');
        }
        d.scale.setScalar(f.s);
        d.updateMatrix();
        S.im.setMatrixAt(i, d.matrix);
      });
      S.im.instanceMatrix.needsUpdate = true;
    }
  }
  // Nächster Fisch, der ins Maul passt
  beute(p, L) {
    let b = null,
      bd = this.R * 1.3;
    for (const S of this.scharen) {
      if (/trilobit|qualle/.test(S.art)) continue;
      for (const f of S.T) {
        if (f.weg || f.jaeger || f.s > L * 0.35 || f.s < L * 0.008 || Math.hypot(f.pos.x, f.pos.z) > this.R * 0.95) continue;
        const d = f.pos.distanceTo(p);
        if (d < bd) (bd = d), (b = f);
      }
    }
    return b;
  }
  verschlucke(f) {
    f.weg = 14;
    f.jaeger = null;
  }
  guete(s) {
    this.stufe = s;
    const f = [1, 0.75, 0.5, 0.32, 0.32][s];
    this.klein.traverse(o => {
      if (o.isInstancedMesh && o.userData.alle) o.count = Math.ceil(o.userData.alle * f);
    });
    if (this.strahlen) this.strahlen.visible = s < 3;
  }
  update(t, kamera, wesen) {
    super.update(t);
    if (LU.uNa.value.w > 1.5) LU.uNd.value.w = t * 0.55;
    if (this.kulisse.visible) this.bewegeLeben(t, wesen, kamera);
    if (kamera) this.himmel.position.copy(kamera.position);
  }
  weg() {
    this.luftAus();
    LU.uNd.value.w = 1;
    super.weg();
    for (const m of Object.values(this.stoffe || {})) m.dispose();
  }
}
