// Wetter: Ereignisse kommen und gehen in zufälligen Abständen. Es dreht nur an Licht, Dunst, Wind und wenigen gemeinsamen Schaltern (WU in luft.js, wind in natur.js);
// Tropfen, Flocken, Sand, Blätter und Schwaden bewegen sich ganz im Shader, je Art ein Zeichenaufruf. Welches Wetter wo passt, steht in daten/wetter.js.
import * as THREE from 'three';
import { LU, WU } from './luft.js';
import { wind } from './natur.js';
import { rauBild, RAUBILD } from './umgebung.js';
import { WETTER } from './daten/wetter.js';
import { wetterklang } from './klang.js';
const kl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  mix = (a, b, t) => a + (b - a) * t,
  zuf = (a, b) => a + Math.random() * (b - a),
  weich = x => x * x * (3 - 2 * x),
  V = THREE.Vector3;
// Zielwerte je Ereignis, was fehlt, ist 0. boe = Windstärke gegenüber sonst (1 = wie immer)
const ARTEN = {
  regen: { wolke: 0.95, dunkel: 0.42, regen: 0.72, nebel: 0.32, boe: 1.25 },
  gewitter: { wolke: 1, dunkel: 0.8, regen: 1, nebel: 0.38, boe: 1.8, blitz: 1 },
  schnee: { wolke: 0.8, dunkel: 0.08, schnee: 0.8, nebel: 0.3, boe: 0.9 },
  schneesturm: { wolke: 1, dunkel: 0.22, schnee: 1, sturm: 1, nebel: 0.8, boe: 2.4, schwaden: 0.8 },
  sonne: { klar: 1, warm: 1, boe: 0.8 },
  hitze: { klar: 0.8, hitze: 1, boe: 0.45 },
  sandwind: { sand: 1, nebel: 0.5, boe: 2.1, schwaden: 0.9, wolke: 0.1 },
  nebel: { nebel: 1, wolke: 0.45, boe: 0.45, schwaden: 0.6 },
  wind: { blatt: 1, boe: 2.1, wolke: 0.12 },
  // Meer
  wolken: { wolke: 1, boe: 1 },
  truebung: { trueb: 1, strom: 0.35, wolke: 0.25, boe: 1 },
  stroemung: { strom: 1, trueb: 0.12, boe: 1.9 },
};
const NULL = {
  wolke: 0,
  klar: 0,
  dunkel: 0,
  regen: 0,
  schnee: 0,
  sturm: 0,
  sand: 0,
  blatt: 0,
  nebel: 0,
  hitze: 0,
  warm: 0,
  blitz: 0,
  schwaden: 0,
  trueb: 0,
  strom: 0,
  boe: 1,
};

// Ein Wert, an dem das Wetter dreht. Stellt ihn jemand anderes neu ein (licht(), luftAn()), gilt das ab dann als Grundwert.
class Griff {
  constructor(o, ...k) {
    this.o = o;
    this.k = k;
    this.grund = k.map(k => o[k]);
    this.zuletzt = [...this.grund];
  }
  setze(f) {
    const { o, k, grund, zuletzt } = this;
    for (let i = 0; i < k.length; i++) if (o[k[i]] !== zuletzt[i]) grund[i] = o[k[i]];
    const n = f(grund);
    for (let i = 0; i < k.length; i++) zuletzt[i] = o[k[i]] = Array.isArray(n) ? n[i] : n;
  }
  zurueck() {
    this.setze(g => [...g]);
  }
}
const hell = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11,
  zu = (a, b, t) => a.map((x, i) => mix(x, b[i], t)),
  mal = (a, f) => a.map(x => x * f);

// Teilchen in einem Würfel, der mit der Kamera wandert. Jedes behält seinen Platz in der Welt.
const KOPF = `attribute vec4 iS;uniform vec3 uMi,uWeg,uV;uniform float uB,uMenge,uPx,uZ,uWy,uWeit,uDicke;uniform sampler2D uHk;varying vec2 vU;varying float vA,vZ;varying vec3 vF;
float h1(float n){return fract(sin(n*91.345)*47453.5453);}
float boden(vec2 p){return max(texture2D(uHk,p/uWeit*.5+.5).r,uWy);}
vec3 platz(vec3 s,float v){vec3 a=s*uB+uWeg*v;return uMi+mod(a-uMi,uB)-uB*.5;}
float rand(vec3 p){vec3 q=abs(p-uMi)/uB*2.;return 1.-smoothstep(.7,1.,max(q.x,max(q.y,q.z)));}
// Rechteck längs der Flugrichtung l, nie dünner als ein Bildpunkt (dafür blasser)
void stab(vec3 p,vec3 l,float br,float mind,float al){vec3 z=cameraPosition-p;float d=length(z),b=max(br,mind*uPx*d);vec3 q=normalize(cross(l,z)+1e-6);vA=al*mix(1.,br/b,.55);vU=position.xy;vZ=d;gl_Position=projectionMatrix*viewMatrix*vec4(p+l*position.y+q*position.x*b,1.);}
`,
  WEG = 'gl_Position=vec4(2.,2.,2.,1.);vA=0.;return;',
  STOFFE = {
    regen: {
      n: 7000,
      vs: `void main(){if(iS.w>uMenge){${WEG}}vec3 p=platz(iS.xyz,.85+.3*iS.w);float a=rand(p);if(p.y<uWy||a<=0.){${WEG}}
stab(p,uV*(.7+.8*h1(iS.x)),uDicke,1.6,a*(.42+.45*h1(iS.z))*smoothstep(uB*.02,uB*.1,distance(p,cameraPosition)));}`,
      fs: 'void main(){float a=(1.-abs(vU.x)*2.)*smoothstep(-.5,.2,vU.y)*smoothstep(.5,.3,vU.y);gl_FragColor=vec4(uFa,a*vA);}',
    },
    // Aufspritzende Tropfen am Boden: kurzer Kranz, jedes Mal an anderer Stelle
    spritzer: {
      n: 1500,
      vs: `void main(){if(iS.w>uMenge){${WEG}}float t=uZ*(2.1+iS.w)+iS.y*7.,k=floor(t),f=fract(t);vec2 s=vec2(h1(iS.x+mod(k,97.)*.131),h1(iS.z+mod(k,89.)*.173));vec2 c=uMi.xz+mod(s*uB-uMi.xz,uB)-uB*.5;if(max(abs(c.x),abs(c.y))>uWeit){${WEG}}
vec3 p=vec3(c.x,boden(c),c.y);vec3 z=cameraPosition-p;float d=length(z),g=max(uDicke*(.7+.8*iS.w),5.*uPx*d)*(.5+.9*f);vec3 q=normalize(vec3(z.z,0.,-z.x));vU=position.xy;vZ=f;vA=(1.-f)*.8*(1.-smoothstep(uB*.3,uB*.62,d))*rand(vec3(p.x,uMi.y,p.z));
gl_Position=projectionMatrix*viewMatrix*vec4(p+q*position.x*g*2.+vec3(0.,(position.y+.42)*g*1.25,0.),1.);}`,
      fs: `void main(){vec2 u=vU*vec2(2.,1.)+vec2(0.,.42);float r=.25+vZ*.6;float a=smoothstep(.13,.0,abs(length(u*vec2(1.,3.4))-r))*.7;
for(int i=0;i<4;i++){float x=(float(i)-1.5)*.42*(.5+vZ);float y=(.5-abs(float(i)-1.5)*.13)*4.*vZ*(1.-vZ);a+=smoothstep(.1,.02,length(u-vec2(x,y+.04)));}gl_FragColor=vec4(uFa,min(a,1.)*vA);}`,
    },
    schnee: {
      n: 9000,
      vs: `void main(){if(iS.w>uMenge){${WEG}}float r=h1(iS.x),v=.7+.6*r;vec3 p=platz(iS.xyz,v);float t=uZ*(.5+r)+iS.y*40.;p+=vec3(sin(t),.35*sin(t*1.7),cos(t*.8))*uB*.009;float a=rand(p);if(p.y<uWy||a<=0.){${WEG}}
float g=uDicke*(.55+1.1*r*r),d=distance(p,cameraPosition);vec3 l=normalize(uV)*g+uV*step(1.,uSt*1.5)*.5;if(uSt<.05)l=normalize(cross(vec3(1.,0.,.3),cameraPosition-p)+1e-6)*max(g,2.3*uPx*d);else l=normalize(uV)*max(length(l),2.*uPx*d);
stab(p,l,g,2.3,a*(.7+.3*r)*smoothstep(uB*.015,uB*.09,d));}`,
      kopf: 'uniform float uSt;',
      fs: 'void main(){float d=length(vU)*2.;gl_FragColor=vec4(uFa,smoothstep(1.,.25,d)*vA);}',
    },
    // Sandkörner jagen dicht über dem Boden, je höher, desto weniger
    sand: {
      n: 4200,
      vs: `void main(){if(iS.w>uMenge){${WEG}}float r=h1(iS.x);vec3 p=platz(iS.xyz,.7+.7*r);if(max(abs(p.x),abs(p.z))>uWeit){${WEG}}
float boe=.5+.5*sin(p.z/uB*9.+sin(p.x/uB*5.-uZ*.9)*1.6+uZ*.5);p.y=boden(p.xz)+uB*(.004+.2*pow(iS.y,3.2)*(.5+boe))+sin(uZ*3.+iS.z*50.)*uB*.004;
stab(p,uV*(.6+.8*r),uDicke,1.1,rand(vec3(p.x,uMi.y,p.z))*(.15+.75*boe)*(1.-.6*iS.y)*smoothstep(uB*.02,uB*.1,distance(p,cameraPosition)));vF=vec3(.86+.28*r);}`,
      fs: 'void main(){float a=(1.-abs(vU.x)*2.)*smoothstep(.5,.0,abs(vU.y));gl_FragColor=vec4(uFa*vF,a*vA);}',
    },
    // Blätter taumeln im Wind
    blatt: {
      n: 320,
      vs: `void main(){if(iS.w>uMenge){${WEG}}float r=h1(iS.x);vec3 p=platz(iS.xyz,.55+.8*r);if(max(abs(p.x),abs(p.z))>uWeit){${WEG}}
float t=uZ*(1.6+2.*r)+iS.z*40.;p.y=boden(p.xz)+uB*(.012+.34*iS.y*iS.y+.035*(1.+sin(t*.7))*(.3+iS.y));p.xz+=vec2(sin(t*.6),cos(t*.5))*uB*.015;
float d=distance(p,cameraPosition),g=max(uDicke*(.7+.7*r),8.*uPx*d);float a=t*1.9,b=t*1.3+r*9.;vec3 x=vec3(cos(a),sin(a)*.7,sin(a)*.7),y=normalize(cross(x,vec3(sin(b),cos(b),.35)));
vU=position.xy;vZ=d;vA=smoothstep(0.,.3,rand(vec3(p.x,uMi.y,p.z)))*smoothstep(uB*.03,uB*.08,d);vec3 n=normalize(cross(x,y));vF=mix(uF1,uF2,fract(r*7.3))*(.85+.45*abs(n.y))*(.85+.4*fract(r*31.));gl_Position=projectionMatrix*viewMatrix*vec4(p+(x*position.x*.55+y*position.y)*g,1.);}`,
      kopf: 'uniform vec3 uF1,uF2;',
      fs: 'void main(){float b=.5*(1.-pow(abs(vU.y)*2.,1.7))*(.75+.25*vU.y);if(abs(vU.x)>b||vA<.02)discard;gl_FragColor=vec4(vF*uFa*(1.-.25*smoothstep(.05,.0,abs(vU.x))),vA);}',
    },
    // Weiche Schwaden: Nebelbänke, Sandfahnen, treibender Schnee
    schwaden: {
      n: 30,
      vs: `void main(){if(iS.w>uMenge){${WEG}}float r=h1(iS.x);vec3 p=platz(iS.xyz,.6+.5*r);vec3 z=cameraPosition-p;float d=length(z.xz);vec2 w=clamp(p.xz,-uWeit,uWeit);vec3 q=normalize(vec3(z.z,0.,-z.x));float g=uB*(.42+.4*r);
p.y=boden(w)+g*uHo*(.36+.3*iS.y);vU=position.xy+.5;vF=vec3(iS.x*40.+uZ*.03,iS.z*40.,r);vZ=d;vA=rand(vec3(p.x,uMi.y,p.z))*smoothstep(uB*.1,uB*.3,d);gl_Position=projectionMatrix*viewMatrix*vec4(p+q*position.x*g*1.7+vec3(0.,position.y*g*uHo,0.),1.);}`,
      kopf: 'uniform float uHo;',
      fsKopf: RAUBILD + 'uniform float uSta;',
      fs: 'void main(){vec2 p=vU*vec2(3.2,1.9)+vF.xy;float n=rau(p)*.5+rau(p*2.1+3.)*.3+rau(p*4.3-vF.x)*.2;vec2 e=vU-.5;float a=smoothstep(.5,.12,length(e*vec2(1.,1.05)))*smoothstep(.0,.3,vU.y)*smoothstep(.28,.75,n);gl_FragColor=vec4(uFa,a*vA*uSta);}',
    },
    // Unter Wasser: Schwebeteilchen ziehen mit der Strömung
    strom: {
      n: 2600,
      vs: `void main(){if(iS.w>uMenge){${WEG}}float r=h1(iS.x);vec3 p=platz(iS.xyz,.7+.6*r);p+=vec3(0.,sin(uZ*.7+iS.z*30.+p.x/uB*7.),cos(uZ*.5+iS.x*30.))*uB*.02;float a=rand(p),d=distance(p,cameraPosition);if(p.y>uWy||a<=0.){${WEG}}float g=uDicke*(.4+1.2*r*r);
stab(p,normalize(uV)*max(g+length(uV)*.35,1.6*uPx*d),g,1.4,a*(.25+.5*r)*smoothstep(uB*.03,uB*.14,d));}`,
      fs: 'void main(){float d=length(vU)*2.;gl_FragColor=vec4(uFa,smoothstep(1.,.2,d)*vA);}',
    },
  };
class Teilchen {
  constructor(art, wetter) {
    const S = STOFFE[art],
      w = wetter,
      s = new Float32Array(S.n * 4),
      g = (this.g = new THREE.InstancedBufferGeometry());
    this.alle = S.n;
    for (let i = 0; i < S.n; i++) s.set([Math.random(), Math.random(), Math.random(), (i + 0.5) / S.n], i * 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 4));
    const f = () => ({ value: new V(1, 1, 1) }),
      z = (value = 0) => ({ value });
    this.u = {
      uMi: w.mitteU,
      uB: w.kastenU,
      uPx: w.pxU,
      uZ: wind.uZ,
      uWeg: { value: new V() },
      uV: { value: new V(1, 0, 0) },
      uMenge: z(),
      uWy: z(w.wasserY),
      uWeit: z(w.u.weit || 1),
      uHk: z(w.u.karte || rauBild),
      uDicke: z(0.01),
      uFa: f(),
      uF1: f(),
      uF2: f(),
      uSt: z(),
      uHo: z(0.5),
      uSta: z(0.3),
      uRau: z(rauBild),
    };
    this.obj = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        uniforms: this.u,
        vertexShader: (S.kopf || '') + KOPF + S.vs,
        fragmentShader: `varying vec2 vU;varying float vA,vZ;varying vec3 vF;uniform vec3 uFa;${S.fsKopf || ''}` + S.fs,
      })
    );
    this.obj.frustumCulled = false;
    this.obj.renderOrder = 6;
    // Spiegelbild im Wasser: ohne Teilchen, spart Zeit
    w.gruppe.add(this.obj);
  }
  // v = Geschwindigkeit in m/s, strich = Länge der Spur in Sekunden
  stelle(menge, dt, v, strich, dicke, farbe, anteil) {
    const u = this.u;
    this.obj.visible = menge > 0.004;
    if (!this.obj.visible) {
      u.uWeg.value.set(0, 0, 0);
      return;
    }
    u.uMenge.value = menge;
    this.g.instanceCount = Math.ceil(this.alle * Math.min(1, menge) * anteil);
    u.uWeg.value.addScaledVector(v, dt);
    u.uV.value.copy(v).multiplyScalar(strich);
    u.uDicke.value = dicke;
    u.uFa.value.fromArray(farbe);
  }
  weg() {
    this.obj.removeFromParent();
    this.g.dispose();
    this.obj.material.dispose();
  }
}

export class Wetter {
  constructor(umgebung, { R, raum, sonne, himmel, szene, ohrLaut } = {}) {
    const u = (this.u = umgebung);
    this.R = R;
    this.meer = raum === 'wasser';
    this.ohrLaut = ohrLaut; // Zahl oder Funktion 0–1, ohne Angabe volle Lautstärke
    this.wasserY = this.meer ? u.decke : u.wasser ? -u.wl : -1e6;
    this.liste = WETTER[u.name] || (this.meer ? WETTER.jurameer : WETTER.flusstal);
    this.p = { ...NULL };
    this.von = { ...NULL };
    this.ziel = { ...NULL };
    this.lauf = 1;
    this.dauer = 1;
    this.rest = zuf(10, 20);
    this._art = null;
    this.alt = null;
    this.naesse = 0;
    this.wind = 1;
    this.t = Math.random() * 100;
    this.blitz = { t: 9, naechster: 5, stark: 0, w: 0, donner: 0 };
    this.sanft = matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0.35 : 1;
    this.gruppe = new THREE.Group();
    szene?.add(this.gruppe);
    this.mitteU = { value: new V() };
    this.kastenU = { value: 1 };
    this.pxU = { value: 0.001 };
    this.T = {};
    this.klang = wetterklang();
    const rgb = o => new Griff(o, 'r', 'g', 'b'),
      xyz = o => new Griff(o.value, 'x', 'y', 'z');
    this.G = {
      sonne: new Griff(sonne, 'intensity'),
      sonneF: rgb(sonne.color),
      himmel: new Griff(himmel, 'intensity'),
      himmelF: rgb(himmel.color),
      bodenF: rgb(himmel.groundColor),
      wind: new Griff(wind.uWind, 'value'),
      nb: xyz(LU.uNb),
      nc: xyz(LU.uNc),
      nf: xyz(LU.uNf),
    };
    if (szene) this.G.umgebung = new Griff(szene, 'environmentIntensity');
    if (this.meer) {
      this.G.ne = xyz(LU.uNe);
      this.G.netz = new Griff(LU.uNa.value, 'z');
      if (u.strahlen) this.G.strahlen = new Griff(u.strahlen.material.uniforms.uSt, 'value');
    } else {
      this.G.dunst = new Griff(LU.uNa.value, 'y');
      this.G.wolken = new Griff(u.himmel.material.uniforms.uWo, 'value');
      this.G.oben = rgb(u.himmel.material.uniforms.uO.value);
      if (u.wald) ((this.G.waldS = rgb(u.wald.material.uniforms.uS.value)), (this.G.waldH = rgb(u.wald.material.uniforms.uH.value)));
      if (u.wasser)
        ((this.G.wasserO = rgb(u.wasser.material.uniforms.uO.value)), (this.G.wasserS = rgb(u.wasser.material.uniforms.uSo.value)));
    }
    const c = h => new THREE.Color(h).convertLinearToSRGB().toArray(),
      B = u.W.boden;
    // Bildschirmfarben des Ortes für Sand und Laub
    this.sandF = c(B.erde || 0xc99a62).map(x => Math.min(1, x * 1.08 + 0.05));
    this.blattF = this.meer ? null : [c(B.gruen[1]).map((x, i) => x * [1.05, 0.95, 0.7][i]), c(0xc98a34)];
  }
  // Was gerade los ist; null = ruhig
  get art() {
    return this._art;
  }
  start(art = null) {
    if (this.fertig) return;
    if (art && !ARTEN[art]) art = null;
    if (art) this.alt = art;
    this._art = art;
    this.von = { ...this.p };
    this.ziel = { ...NULL, ...(ARTEN[art] || {}) };
    this.lauf = 0;
    this.dauer = zuf(6, 12);
    this.rest = art ? this.dauer + zuf(25, 60) : this.dauer + zuf(20, 60);
    if (art === 'gewitter') this.blitz.naechster = this.dauer * zuf(0.7, 1.1);
  }
  waehle() {
    const l = this.liste.filter(x => x[0] !== this.alt || this.liste.length < 2);
    let r = Math.random() * l.reduce((s, x) => s + x[1], 0);
    for (const [a, g] of l) if ((r -= g) <= 0) return a;
    return l[0][0];
  }
  update(dt, kamera) {
    if (this.fertig) return;
    const p = this.p;
    this.t += dt;
    if ((this.rest -= dt) <= 0) this.start(this._art ? null : this.waehle());
    this.lauf = Math.min(1, this.lauf + dt / this.dauer);
    const k = weich(this.lauf);
    for (const n in p) p[n] = mix(this.von[n], this.ziel[n], k);
    // Der Boden wird im Regen langsam nass und trocknet danach noch langsamer
    this.naesse =
      p.regen > 0.15 ? Math.min(1, this.naesse + (dt * p.regen) / 11) : Math.max(0, this.naesse - (dt * (1 + p.klar + p.hitze)) / 30);
    const boe = 0.5 + 0.28 * Math.sin(this.t * 0.62) + 0.22 * Math.sin(this.t * 0.27 + 1.3 * Math.sin(this.t * 0.11));
    this.wind = p.boe * (1 + (boe - 0.5) * 0.35 * kl(p.boe - 0.6));
    this.blitze(dt);
    if (this.meer) this.meerlicht();
    else this.landlicht();
    if (kamera) this.teilchen(dt, kamera);
    this.toene(boe);
  }
  // Ein Blitz ist ein einziges weiches Aufleuchten; der Donner kommt je nach Entfernung später
  blitze(dt) {
    const b = this.blitz;
    b.t += dt;
    if (this.p.blitz > 0.5 && (b.naechster -= dt) <= 0) {
      b.naechster = zuf(9, 20);
      b.t = 0;
      b.fern = Math.random();
      b.stark = mix(1, 0.55, b.fern) * this.sanft;
      b.w = Math.random() * 6.28;
      b.donner = 0.7 + b.fern * 2.6;
    }
    if (b.donner > 0 && (b.donner -= dt) <= 0) this.klang.donner(mix(0.95, 0.5, b.fern) * this.laut(), b.fern);
    this.licht = b.t < 3 ? b.stark * (b.t < 0.14 ? weich(b.t / 0.14) : Math.exp(-(b.t - 0.14) * 3.2)) : 0;
    if (this.licht < 0.004) this.licht = 0;
  }
  landlicht() {
    const { p, G } = this,
      L = this.licht,
      trueb = kl(p.wolke * 0.9 + p.nebel * 0.35),
      sonne = (1 - 0.72 * p.wolke) * (1 - 0.4 * p.nebel) * (1 + 0.14 * p.klar + 0.2 * p.hitze),
      schatten = 1 - 0.52 * p.dunkel,
      grau = (c, t, f = 1) => zu(c, mal([0.965, 1.005, 1.01], hell(c) * f), t);
    G.sonne.setze(([x]) => x * sonne);
    G.sonneF.setze(c => zu(zu(grau(c, trueb), [1, 0.83, 0.58], p.warm * 0.3), [1, 0.95, 0.86], p.hitze * 0.5));
    G.himmel.setze(([x]) => x * (1 + 3.4 * trueb) * schatten + L * 1.8);
    G.himmelF.setze(c => zu(c, [0.93, 0.95, 0.95], trueb));
    G.bodenF.setze(c => mal(grau(c, p.wolke * 0.4), 1 + 0.3 * p.wolke));
    G.umgebung?.setze(([x]) => x * (1 - 0.25 * p.dunkel) * (1 - 0.3 * p.wolke) + L * 0.35);
    G.wind.setze(([x]) => x * this.wind);
    // Dunst: im Nebel verschwindet der Wald hinter der Lichtung, die Tiere bleiben gut zu sehen
    const dicht = 0.13 / Math.max(this.R, 7);
    G.dunst.setze(
      ([x]) =>
        x * (1 - 0.45 * p.klar * (1 - p.hitze)) * (1 + p.hitze) + dicht * (p.nebel + 0.1 * p.hitze) * (1 + 0.12 * Math.sin(this.t * 0.31))
    );
    const S = this.sandF,
      luft = (c, f) => {
        const g = hell(c);
        let n = zu(
          c,
          [0.94, 1, 0.99].map(x => x * kl(g * 0.94, 0.5, 0.86)),
          kl(p.wolke * 0.85 + p.nebel * 0.4 * (1 - p.sand))
        );
        n = zu(n, mal(S, 0.98), p.sand * 0.62);
        n = zu(n, [1, 0.96, 0.87], p.hitze * 0.6);
        n = zu(n, [1, 0.88, 0.66], p.warm * 0.16);
        return mal(n, (1 - 0.36 * p.dunkel) * f + L * 0.35);
      };
    G.nb.setze(c => luft(c, 1));
    G.nc.setze(c => luft(zu(c, G.nb.grund, trueb), 1 + 0.06 * (1 - trueb)));
    G.nf.setze(c => mal(grau(c, p.wolke * 0.3), 1 - 0.3 * p.wolke - 0.25 * p.dunkel));
    G.wolken.setze(([x]) => mix(mix(x, 1.42, p.wolke), Math.min(x, 0.22), p.klar * (1 - p.wolke)));
    G.oben.setze(c => mal(zu(grau(c, p.wolke * 0.8), [0.8, 0.85, 0.86], p.hitze * 0.6), 1 - 0.4 * p.dunkel));
    const w = (1 - 0.55 * p.wolke) * (1 - 0.3 * p.dunkel) * (1 + 0.12 * p.klar);
    G.waldS?.setze(c => grau(mal(c, w), trueb * 0.7));
    G.waldH?.setze(c => mal(grau(c, trueb * 0.6), (1 + 0.5 * p.wolke) * schatten + L));
    G.wasserO?.setze(c => mal(grau(c, p.wolke * 0.85), 1 - 0.4 * p.dunkel));
    G.wasserS?.setze(c => mal(c, 1 - 0.95 * p.wolke));
    Object.assign(WU.uWx.value, { x: Math.max(p.dunkel, p.wolke * 0.35), y: kl(p.nebel * 0.95), z: L, w: this.blitz.w });
    Object.assign(WU.uStimmung.value, { x: p.hitze, y: kl(p.wolke * 0.7 + p.nebel * 0.2), z: p.warm, w: dicht * p.nebel * 5 });
    WU.uReg.value = p.regen;
    wind.uNass.value = this.naesse * 0.95;
  }
  meerlicht() {
    const { p, G } = this,
      woge = 0.5 + 0.5 * Math.sin(this.t * 0.4),
      f = (1 - 0.4 * p.wolke) * (1 + 0.16 * p.klar) * (1 - 0.14 * p.trueb);
    G.sonne.setze(([x]) => x * (1 - 0.68 * p.wolke) * (1 + 0.32 * p.klar) * (1 - 0.35 * p.trueb));
    G.himmel.setze(([x]) => x * (1 - 0.2 * p.wolke) * (1 + 0.1 * p.klar));
    G.sonneF.setze(c => zu(c, [1, 0.95, 0.8], p.klar * 0.25));
    G.wind.setze(([x]) => x * this.wind);
    G.umgebung?.setze(([x]) => x * (1 - 0.3 * p.wolke));
    const schlick = c =>
      zu(
        c,
        this.u.W.suess ? [0.46, 0.4, 0.24].map((x, i) => mix(x, c[i], 0.35)) : zu(c, mal([0.8, 1, 0.92], hell(c) * 1.1), 0.7),
        p.trueb * 0.7
      );
    G.nb.setze(c => mal(schlick(c), f));
    G.nc.setze(c => mal(schlick(c), mix(1, f, 0.7)));
    G.nf.setze(c => mal(schlick(c), mix(1, f, 0.85)));
    G.ne.setze(c => mal(c, 1 + p.trueb * (0.85 + 0.15 * woge) + 0.15 * p.wolke - 0.16 * p.klar));
    G.netz.setze(([x]) => x * (1 - 0.8 * p.wolke) * (1 + 0.3 * p.klar) * (1 - 0.6 * p.trueb));
    G.strahlen?.setze(([x]) => x * (1 - 0.85 * p.wolke) * (1 + 1.1 * p.klar) * (1 - 0.4 * p.trueb));
  }
  teilchen(dt, K) {
    const { p, T } = this,
      d = (this._d ||= new V()),
      s = this.u.stufe || 0,
      anteil = [1, 0.8, 0.55, 0.38, 0.25][s],
      B = kl(this.R * 2.3, 1.1, this.meer ? 60 : 34),
      wd = this.wind,
      v = (this._v ||= new V()),
      nb = G2(LU.uNb.value),
      weiss = (t, f = 1) => mal(zu(nb, [1, 1, 1], t), f);
    K.getWorldDirection(d);
    this.kastenU.value = B;
    this.mitteU.value.copy(K.position).addScaledVector(d, B * 0.36);
    this.pxU.value = 2 / (K.projectionMatrix.elements[5] * Math.max(innerHeight, 1));
    const unten = !this.meer && K.position.y < this.wasserY,
      da = (art, m, ...r) => {
        if (unten) m = 0;
        if (m > 0.004) (T[art] ||= new Teilchen(art, this)).stelle(m, dt, ...r, anteil);
        else if (T[art]) T[art].obj.visible = false;
      };
    if (this.meer) {
      const m = Math.max(p.strom, p.trueb * 0.8),
        x = B * (0.012 + 0.085 * p.strom) * (0.8 + 0.4 * Math.sin(this.t * 0.5));
      da('strom', m, v.set(x, -B * 0.004, x * 0.35), 0.22, B * 0.0022, weiss(this.u.W.suess ? 0.35 : 0.6, this.u.W.tief ? 1.6 : 1.05));
      return;
    }
    const fall = kl(B * 1.05, 2.6, 13);
    da('regen', p.regen, v.set(fall * 0.12 * wd, -fall, fall * 0.03), 0.05, kl(B * 0.0004, 0.0006, 0.007), weiss(0.5, 1.05));
    da('spritzer', p.regen * 0.9, v.set(0, 0, 0), 0, kl(B * 0.0034, 0.004, 0.07), weiss(0.55));
    if (p.schnee > 0.004) {
      const fs = kl(B * 0.085, 0.3, 1.7);
      da(
        'schnee',
        p.schnee,
        v.set(fs * mix(0.35, 6.5, p.sturm) * (0.75 + 0.25 * wd), -fs * mix(1, 1.5, p.sturm), fs * mix(0.12, 1.2, p.sturm)),
        0.03,
        kl(B * 0.0019, 0.004, 0.045),
        weiss(0.88, 1.04)
      );
      if (T.schnee) T.schnee.u.uSt.value = p.sturm;
    }
    const treib = kl(B * 0.42, 1.2, 11);
    da(
      'sand',
      p.sand,
      v.set(treib * wd * 0.62, 0, treib * 0.14),
      0.045,
      kl(B * 0.0005, 0.0008, 0.01),
      zu(this.sandF, [1, 0.93, 0.8], 0.25)
    );
    da('blatt', p.blatt, v.set(treib * wd * 0.3, 0, treib * 0.07), 0, kl(B * 0.0062, 0.012, 0.13), [1, 1, 1]);
    if (T.blatt) (T.blatt.u.uF1.value.fromArray(this.blattF[0]), T.blatt.u.uF2.value.fromArray(this.blattF[1]));
    const zieh = mix(0.05, 0.5, Math.max(p.sand, p.sturm)) * treib;
    // Auf langsamen Geräten entfallen die großen, durchsichtigen Flächen
    da(
      'schwaden',
      s > 2 ? 0 : p.schwaden,
      v.set(zieh, 0, zieh * 0.2),
      0,
      1,
      p.sand > 0.05 ? zu(nb, zu(this.sandF, [1, 0.94, 0.82], 0.2), 0.6 * p.sand) : weiss(0.22 + 0.3 * p.sturm)
    );
    if (T.schwaden)
      ((T.schwaden.u.uHo.value = p.sand || p.sturm ? 0.3 : 0.42),
        (T.schwaden.u.uSta.value = mix(0.42, 0.34, Math.max(p.sand, p.sturm)) * Math.min(1, p.schwaden * 1.6)));
  }
  laut() {
    const l = this.ohrLaut;
    return typeof l === 'function' ? l() : (l ?? 1);
  }
  // Töne nur alle 0,2 s nachstellen
  toene(boe) {
    if (this.t - (this._ton || -9) < 0.2) return;
    this._ton = this.t;
    const p = this.p,
      l = this.laut(),
      stark = kl((p.boe - 1) / 1.3);
    if (this.meer) return this.klang.stroemung(l * p.strom * (0.5 + 0.5 * boe));
    this.klang.regen(l * p.regen);
    this.klang.wind(l * stark * (0.55 + 0.45 * Math.max(p.sturm, p.sand)), boe);
  }
  // Alles auf Anfang: Grundwerte zurück, Teilchen und Töne weg
  weg() {
    if (this.fertig) return;
    this.fertig = true;
    for (const g of Object.values(this.G)) g.zurueck();
    Object.assign(WU.uWx.value, { x: 0, y: 0, z: 0, w: 0 });
    Object.assign(WU.uStimmung.value, { x: 0, y: 0, z: 0, w: 0 });
    WU.uReg.value = wind.uNass.value = 0;
    for (const t of Object.values(this.T)) t.weg();
    this.T = {};
    this.gruppe.removeFromParent();
    this.klang.weg();
    this._art = null;
  }
}
const G2 = o => [o.x, o.y, o.z];
