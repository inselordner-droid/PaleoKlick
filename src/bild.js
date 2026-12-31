// Vom gerechneten Bild zum Foto: weiche Schatten in Fugen und unter Tieren, Leuchten heller Stellen, Lichtbahnen der Sonne,
// Unschärfe in der Ferne, Farbstimmung, feines Korn. Läuft nur in der 3D-Welt, nicht in AR und nicht im Hologramm.
// Die Szene kommt fertig in Bildschirmfarben an (siehe luft.js), deshalb rechnen alle Schritte damit.
import * as THREE from 'three';
import { WU } from './luft.js';
const H = THREE.HalfFloatType,
  ZIEL = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false, ...o }),
  VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  KOPF = 'varying vec2 u;uniform sampler2D tB,tT;uniform mat4 uPI;uniform vec2 uPx;',
  // Tiefe und Ort gehören immer zum selben Bildpunkt: Läge der Ort zwischen zwei Punkten, wäre die Bodenneigung zeilenweise falsch (dunkle Streifen)
  RAUM = 'vec3 ort(vec2 p){ivec2 g=textureSize(tT,0),i=clamp(ivec2(floor(p*vec2(g))),ivec2(0),g-1);vec4 q=uPI*vec4(vec3((vec2(i)+.5)/vec2(g),texelFetch(tT,i,0).x)*2.-1.,1.);return q.xyz/q.w;}float streu(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}',
  stoff = (fs, un) => new THREE.ShaderMaterial({ uniforms: un, vertexShader: VS, fragmentShader: KOPF + fs, depthTest: false, depthWrite: false, toneMapped: false });
export class Bild {
  constructor() {
    const v = (value = null) => ({ value }),
      g = (this.g = { tB: v(), tT: v(), uPI: v(new THREE.Matrix4()), uPx: v(new THREE.Vector2()) }),
      neu = () => ({ ...g, tB: v(), uPx: v(new THREE.Vector2()) });
    this.szene = null;
    this.halb = ZIEL();
    this.halb2 = ZIEL();
    this.weich = ZIEL();
    this.bahn = ZIEL();
    this.bahn2 = ZIEL();
    this.kette = Array.from({ length: 5 }, () => ZIEL());
    this.hoch = Array.from({ length: 4 }, () => ZIEL());
    // Verdeckung: Wie viel Umgebungslicht kommt in Fugen, unter Bäuche und zwischen Halme?
    this.mSchatten = stoff(
      `uniform vec2 uA;${RAUM}void main(){float d0=texture2D(tT,u).x;vec3 p=ort(u);if(d0>.99999||-p.z>uA.x*60.){gl_FragColor=vec4(1.,-p.z,0.,1.);return;}
vec2 e=uPx;vec3 r=ort(u+vec2(e.x,0.))-p,l=p-ort(u-vec2(e.x,0.)),o=ort(u+vec2(0.,e.y))-p,n0=p-ort(u-vec2(0.,e.y));
bvec2 re=lessThan(u,e),li=greaterThan(u,1.-e);vec3 n=normalize(cross(re.x||(!li.x&&abs(r.z)<abs(l.z))?r:l,re.y||(!li.y&&abs(o.z)<abs(n0.z))?o:n0));
float R=uA.x*(1.+.5*min(-p.z/(uA.x*20.),2.)),s=min(R*uA.y/-p.z,.16),w=streu(gl_FragCoord.xy)*6.2832,a=0.;float asp=uPx.x/uPx.y;
for(int i=0;i<12;i++){float t=(float(i)+.5)/12.,c=w+float(i)*2.39996;vec3 v=ort(u+vec2(cos(c)*asp,sin(c))*s*t)-p;float q=dot(v,v);a+=max(dot(v,n)-.004*-p.z,0.)/sqrt(q+1e-8)*max(1.-q/(R*R),0.);}
gl_FragColor=vec4(clamp(1.-a/12.*2.3,0.,1.),-p.z,0.,1.);}`,
      { ...g, uPx: v(new THREE.Vector2()), uA: v(new THREE.Vector2()) }
    );
    this.mGlatt = stoff('void main(){vec2 m=texture2D(tB,u).xy;float s=0.,g=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 q=texture2D(tB,u+(vec2(x,y)+.5)*uPx).xy;float w=exp(-abs(q.y-m.y)/m.y*40.);s+=q.x*w;g+=w;}gl_FragColor=vec4(s/max(g,1e-4),m.y,0.,1.);}', neu());
    // Leuchten: helle Stellen herausziehen, stufenweise verkleinern und weich wieder aufaddieren
    this.mHell = stoff('uniform float uS;void main(){vec3 c=vec3(0.);float g=0.;for(int x=-1;x<2;x+=2)for(int y=-1;y<2;y+=2){vec3 q=min(texture2D(tB,u+vec2(x,y)*uPx*.5).rgb,2.);q*=q;float l=max(q.r,max(q.g,q.b)),w=1./(1.+l);c+=q*smoothstep(uS,uS+.5,l)*w;g+=w;}gl_FragColor=vec4(c/g,1.);}', { ...neu(), uS: v(0.55) });
    this.mKlein = stoff('void main(){vec3 c=texture2D(tB,u).rgb*.25;for(int x=-1;x<2;x+=2)for(int y=-1;y<2;y+=2)c+=texture2D(tB,u+vec2(x,y)*uPx).rgb*.1875;gl_FragColor=vec4(c,1.);}', neu());
    this.mGross = stoff('uniform sampler2D tK;void main(){vec3 c=vec3(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)c+=texture2D(tK,u+vec2(x,y)*uPx).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.;gl_FragColor=vec4(texture2D(tB,u).rgb+c*.85,1.);}', { ...neu(), tK: v() });
    // Lichtbahnen: vom Himmel rund um die Sonne aus nach außen verwischt; Bäume und Tiere werfen Schatten hinein
    this.mSonne = stoff('uniform vec3 uSo;void main(){float d=texture2D(tT,u).x;vec3 c=min(texture2D(tB,u).rgb,1.5);vec2 q=(u-uSo.xy)*vec2(uSo.z,1.);gl_FragColor=vec4(d>.99999?c*c*exp(-dot(q,q)*3.2):vec3(0.),1.);}', { ...neu(), uSo: v(new THREE.Vector3()) });
    this.mBahn = stoff(`uniform vec3 uSo;uniform float uW;${RAUM}void main(){vec2 s=(uSo.xy-u)*uW/8.,p=u+s*(streu(gl_FragCoord.xy)-.5);vec3 c=vec3(0.);for(int i=0;i<8;i++){c+=texture2D(tB,p).rgb*(1.-float(i)*.06);p+=s;}gl_FragColor=vec4(c/8.,1.);}`, { ...neu(), uSo: this.mSonne.uniforms.uSo, uW: v(1) });
    // Unschärfe der Ferne: nur Punkte, die selbst unscharf sind, fließen ineinander
    const SCHARF = 'uniform vec4 uF;float unscharf(float z){return uF.w*max(smoothstep(uF.x,uF.y,z),smoothstep(uF.z,uF.z*.35,z));}';
    this.mWeich = stoff(`${SCHARF}${RAUM}void main(){float m=unscharf(-ort(u).z);vec4 s=vec4(texture2D(tB,u).rgb,1.)*.02;float w=streu(gl_FragCoord.xy)*6.2832;for(int i=0;i<16;i++){float t=sqrt((float(i)+.5)/16.),c=w+float(i)*2.39996;vec2 q=u+vec2(cos(c),sin(c))*uPx*t*6.5*max(m,.15);float k=unscharf(-ort(q).z)+.001;vec3 f=texture2D(tB,q).rgb;s+=vec4(f,1.)*k*(1.+2.*smoothstep(.75,1.,dot(f,vec3(.333))));}gl_FragColor=vec4(s.rgb/s.a,1.);}`, { ...neu(), uF: v(new THREE.Vector4()) });
    this.mEnde = stoff(
      `uniform sampler2D tS,tL,tW,tR;uniform vec4 uAn;uniform vec3 uTon,uTief;uniform vec4 uStimmung;uniform float uZt,uA0;${SCHARF}${RAUM}
void main(){float z=-ort(u).z,d=texture2D(tT,u).x;vec2 v=u;
// Hitze: Die Luft über dem heißen Boden flimmert, je weiter weg, desto mehr
if(uStimmung.x>.01)v+=vec2(sin(u.y*150.+uZt*5.+sin(u.x*37.+uZt*2.3)*2.),.6*sin(u.x*70.-uZt*3.7+u.y*230.))*.0011*uStimmung.x*smoothstep(.12,1.3,z/uA0)*(d<.99999?1.:.3);
vec3 c=texture2D(tB,v).rgb;float m=uAn.z>0.?unscharf(z):0.;
vec3 n=texture2D(tB,u+vec2(uPx.x,0.)).rgb+texture2D(tB,u-vec2(uPx.x,0.)).rgb+texture2D(tB,u+vec2(0.,uPx.y)).rgb+texture2D(tB,u-vec2(0.,uPx.y)).rgb;
c=max(c+clamp((c-n*.25)*.32,-.06,.06)*(1.-m),0.);
if(m>.004)c=mix(c,texture2D(tW,v).rgb,smoothstep(0.,.35,m));
if(uAn.x>0.&&d<.99999){float a=mix(1.,texture2D(tS,u).x,uAn.x*exp(-z/uA0-z*uStimmung.w));c*=mix(vec3(a*a*.35+a*.65)*vec3(.98,.99,1.02),vec3(1.),smoothstep(.55,1.05,dot(c,vec3(.3,.6,.1)))*.6);}
c*=c;c+=texture2D(tL,u).rgb*uAn.y;if(uAn.w>0.)c+=texture2D(tR,u).rgb*uTon*uAn.w;c=sqrt(c);
float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.08-.22*uStimmung.y-.1*uStimmung.x);c*=mix(vec3(1.),vec3(1.05,1.01,.93),uStimmung.z);c+=(1.-c)*c*.2*uStimmung.x;c=mix(c,c*c*(3.-2.*min(c,1.)),.3);
c*=mix(uTief,mix(uTon,vec3(.96,.985,.99),uStimmung.y),smoothstep(.08,.75,l));
vec2 q=u-.5;c*=1.-dot(q,q)*.42;
c+=(streu(gl_FragCoord.xy+fract(uZt)*97.)-.5)*.018*(1.-l*.6);
gl_FragColor=vec4(clamp(c,0.,1.),1.);}`,
      { ...g, uStimmung: WU.uStimmung, tS: v(), tL: v(), tW: v(), tR: v(), uAn: v(new THREE.Vector4()), uTon: v(new THREE.Vector3(1, 1, 1)), uTief: v(new THREE.Vector3(1, 1, 1)), uZt: v(0), uA0: v(1), uF: this.mWeich.uniforms.uF }
    );
    this.netz = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mEnde);
    this.netz.frustumCulled = false;
    this.fl = new THREE.Scene().add(this.netz);
    this.k = new THREE.Camera();
  }
  groesse(w, h, samples) {
    if (this.w === w && this.h === h && this.samples === samples) return;
    Object.assign(this, { w, h, samples });
    this.szene?.dispose();
    this.szene?.depthTexture.dispose();
    const z = (this.szene = new THREE.WebGLRenderTarget(w, h, { type: H, samples, colorSpace: THREE.SRGBColorSpace, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }));
    z.isXRRenderTarget = true; // three.js wendet Tonwertkurve und Bildschirmfarben sonst nur beim Zeichnen auf den Bildschirm an
    const s = (r, f) => r.setSize(Math.max(2, Math.ceil(w * f)), Math.max(2, Math.ceil(h * f)));
    for (const r of [this.halb, this.halb2, this.weich]) s(r, 0.5);
    for (const r of [this.bahn, this.bahn2]) s(r, 0.25);
    this.kette.forEach((r, i) => s(r, 0.5 ** (i + 1)));
    this.hoch.forEach((r, i) => s(r, 0.5 ** (i + 1)));
  }
  male(r, m, ziel, bild) {
    this.netz.material = m;
    if (bild) {
      m.uniforms.tB.value = bild.texture;
      m.uniforms.uPx.value.set(1 / bild.width, 1 / bild.height);
    }
    r.setRenderTarget(ziel);
    r.render(this.fl, this.k);
  }
  // stufe 3 = alles, 2 = ohne Verdeckung und Unschärfe, 1 = nur Leuchten und Farben · w: {R, fern, sonne, farbe, wasser}
  zeichne(r, szene, kamera, stufe, w, t) {
    const gr = r.getDrawingBufferSize((this._g ||= new THREE.Vector2()));
    this.groesse(gr.x, gr.y, stufe < 2 ? 2 : r.getPixelRatio() > 1.6 ? 2 : 4);
    const S = this.szene,
      G = this.g,
      E = this.mEnde.uniforms;
    r.setRenderTarget(S);
    r.render(szene, kamera);
    const ab = r.shadowMap.autoUpdate,
      nu = r.shadowMap.needsUpdate;
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = false;
    G.tT.value = S.depthTexture;
    G.uPI.value.copy(kamera.projectionMatrixInverse);
    G.uPx.value.set(1 / S.width, 1 / S.height);
    G.tB.value = S.texture;
    if (stufe > 2) {
      this.mSchatten.uniforms.uA.value.set(w.R * 0.05, kamera.projectionMatrix.elements[5] * 0.5);
      this.mSchatten.uniforms.uPx.value.set(1 / this.halb.width, 1 / this.halb.height);
      this.male(r, this.mSchatten, this.halb);
      this.male(r, this.mGlatt, this.halb2, this.halb);
      this.mWeich.uniforms.uF.value.set(w.fern + w.R * 1.2, w.fern + w.R * 5, Math.max(w.fern - w.R * 1.25, w.fern * 0.22), w.blende);
      this.male(r, this.mWeich, this.weich, S);
      this.mWeich.uniforms.uPx.value.set(1 / this.weich.width, 1 / this.weich.height);
    }
    this.mHell.uniforms.uS.value = w.wasser ? 0.42 : 0.6;
    this.male(r, this.mHell, this.kette[0], S);
    for (let i = 1; i < 5; i++) this.male(r, this.mKlein, this.kette[i], this.kette[i - 1]);
    for (let i = 3; i >= 0; i--) {
      const k = i === 3 ? this.kette[4] : this.hoch[i + 1];
      this.mGross.uniforms.tK.value = k.texture;
      this.male(r, this.mGross, this.hoch[i], this.kette[i]);
    }
    // Steht die Sonne vor der Kamera, ziehen Lichtbahnen durchs Bild
    let bahn = 0;
    if (stufe > 1 && w.sonne && !w.wasser) {
      const p = (this._p ||= new THREE.Vector3()).copy(w.sonne).transformDirection(kamera.matrixWorldInverse),
        vorn = -p.z;
      if (vorn > 0.05) {
        p.copy(w.sonne).multiplyScalar(kamera.far * 0.5).add(kamera.position).project(kamera);
        const aus = Math.max(Math.abs(p.x), Math.abs(p.y));
        bahn = Math.min(1, (vorn - 0.05) * 4) * Math.max(0, 1 - Math.max(0, aus - 1) / 1.6);
        if (bahn > 0.01) {
          this.mSonne.uniforms.uSo.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, S.width / S.height);
          this.male(r, this.mSonne, this.bahn, S);
          this.mBahn.uniforms.uW.value = 0.9;
          this.male(r, this.mBahn, this.bahn2, this.bahn);
          this.mBahn.uniforms.uW.value = 0.9 / 8;
          this.male(r, this.mBahn, this.bahn, this.bahn2);
        }
      }
    }
    E.tS.value = this.halb2.texture;
    E.tL.value = this.hoch[0].texture;
    E.tW.value = this.weich.texture;
    E.tR.value = this.bahn.texture;
    E.uAn.value.set(stufe > 2 ? 0.9 : 0, w.wasser ? 0.2 : 0.14, stufe > 2 ? 1 : 0, bahn > 0.01 ? bahn * 0.75 : 0);
    E.uA0.value = w.wasser ? w.R * 3 : w.R * 7;
    const f = (this._f ||= new THREE.Color()).set(w.farbe).convertLinearToSRGB(),
      m = Math.max(f.r, f.g, f.b);
    if (w.wasser) (E.uTon.value.set(1, 1, 1), E.uTief.value.set(0.96, 0.99, 1.03));
    else (E.uTon.value.set(0.7 + (0.33 * f.r) / m, 0.7 + (0.31 * f.g) / m, 0.7 + (0.29 * f.b) / m), E.uTief.value.set(0.95, 0.98, 1.04));
    E.uZt.value = t;
    this.male(r, this.mEnde, null);
    r.shadowMap.autoUpdate = ab;
    r.shadowMap.needsUpdate = nu && !ab && false;
  }
  weg() {
    this.szene?.depthTexture.dispose();
    for (const z of [this.szene, this.halb, this.halb2, this.weich, this.bahn, this.bahn2, ...this.kette, ...this.hoch]) z?.dispose();
    this.w = 0;
    this.szene = null;
  }
}
