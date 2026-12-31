/* =====================================================================
   KONTINENT-GLOBUS – die Weltkugel mit wandernden Kontinentplatten.
   new KontinentGlobus(canvas, {zeit: Mio. Jahre, auto: true, ziehen: true})

   Gezeichnet wird mit einem eigenen kleinen WebGL-Kontext:
   1. Schelf und Land als Dreiecksnetz in ein kleines, weichgezeichnetes Feld (Wassertiefe)
   2. Land mit Klima, Gebirge und Schnee; das Rauschen hängt an der Platte und wandert mit
   3. Wolken in halber Auflösung
   4. alles zusammen: Meer, Küste, Licht, Glanz, Lufthülle
   Geht der Grafikkontext verloren, übernimmt sofort eine einfache 2D-Kugel,
   bis alles neu aufgebaut ist. Ohne WebGL bleibt es bei der 2D-Kugel.
   ===================================================================== */
(function(){
"use strict";
const DATA = window.KONTINENT_DATEN;
const QN = DATA.n, QSTEP = DATA.step;
const QUATS = DATA.quats.map(a => Float32Array.from(a, v => v / 1e4));
const D2R = Math.PI / 180;
const lerp=(a,b,u)=>a+(b-a)*u, clamp=(v,a,b)=>v<a?a:v>b?b:v, smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u);};
function llToXYZ(lat, lon){const a=lat*D2R,o=lon*D2R,c=Math.cos(a);return [c*Math.cos(o),c*Math.sin(o),Math.sin(a)];}
function hash(i){let x=Math.sin(i*127.1+11.7)*43758.5453;return x-Math.floor(x);}
const decode = (p, idx) => {
  const [qi, begin, flat] = p, n = flat.length / 2, xyz = new Float32Array(n * 3);
  let la = 0, lo = 0, mx = 0, my = 0, mz = 0;
  for (let i = 0; i < n; i++) { la += flat[2*i]; lo += flat[2*i+1]; const v = llToXYZ(la / 20, lo / 20);
    xyz[3*i] = v[0]; xyz[3*i+1] = v[1]; xyz[3*i+2] = v[2]; mx += v[0]; my += v[1]; mz += v[2]; }
  const m = Math.hypot(mx, my, mz) || 1;
  return {qi, begin, n, xyz, c: [mx/m, my/m, mz/m], jit: hash(idx) - .5};
};
const POLYS = DATA.polys.map(decode), SHELF = DATA.shelf.map(decode);
function plateQuat(qi, t){
  const q = QUATS[qi], f = Math.min(t, 1000) / QSTEP, i = Math.min(Math.floor(f), QN - 2), u = f - i, a = i*4, b = a + 4;
  let w = q[a]*(1-u)+q[b]*u, x = q[a+1]*(1-u)+q[b+1]*u, y = q[a+2]*(1-u)+q[b+2]*u, z = q[a+3]*(1-u)+q[b+3]*u;
  const l = Math.hypot(w, x, y, z); return [w/l, x/l, y/l, z/l];
}
function qMat([w,x,y,z]){ return [1-2*(y*y+z*z), 2*(x*y-w*z), 2*(x*z+w*y), 2*(x*y+w*z), 1-2*(x*x+z*z), 2*(y*z-w*x), 2*(x*z-w*y), 2*(y*z+w*x), 1-2*(x*x+y*y)]; }
function mMul(A,B){const C=new Array(9);for(let r=0;r<3;r++)for(let c=0;c<3;c++)C[r*3+c]=A[r*3]*B[c]+A[r*3+1]*B[3+c]+A[r*3+2]*B[6+c];return C;}
function mVec(M,v){return [M[0]*v[0]+M[1]*v[1]+M[2]*v[2], M[3]*v[0]+M[4]*v[1]+M[5]*v[2], M[6]*v[0]+M[7]*v[1]+M[8]*v[2]];}
function viewMatrix(lon0, pitch){
  const c=Math.cos(lon0*D2R), s=Math.sin(lon0*D2R), ca=Math.cos(pitch*D2R), sa=Math.sin(pitch*D2R);
  const f = v => { const x1=v[0]*c+v[1]*s, y1=-v[0]*s+v[1]*c, z1=v[2]; const vx=y1, vy=z1, vz=x1; return [vx, vy*ca-vz*sa, vy*sa+vz*ca]; };
  const e1=f([1,0,0]), e2=f([0,1,0]), e3=f([0,0,1]); return [e1[0],e2[0],e3[0], e1[1],e2[1],e3[1], e1[2],e2[2],e3[2]];
}
function iceLat(t, lat){
  if (t < 2.6) return lerp(68, 60, smooth(0.005, 0.03, t));
  if (t < 34) return lat < 0 ? 64 : 99;
  if (t > 280 && t < 340) return lat < 0 ? 55 : 99;
  if (t > 440 && t < 450) return lat < 0 ? 62 : 99;
  return 99;
}
function snowball(t){ return Math.max(smooth(722,712,t)*smooth(655,665,t), smooth(652,645,t)*smooth(630,638,t)); }
const C_TROP=[112,160,92], C_ARID=[216,180,110], C_TEMP=[146,172,98], C_COLD=[168,168,128], C_ICE=[240,244,246], C_BARE=[198,150,110], C_BARE2=[176,160,138];
function mix(a,b,u){return [lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u)];}
function landColor(lat, t, jit, sb){
  const L = Math.abs(lat); let c = C_TROP;
  c = mix(c, C_ARID, smooth(9,18,L)); c = mix(c, C_TEMP, smooth(30,42,L)); c = mix(c, C_COLD, smooth(56,68,L));
  const veg = smooth(470, 390, t); if (veg < 1) c = mix(mix(C_BARE, C_BARE2, smooth(10,40,L)), c, veg);
  const il = iceLat(t, lat); if (il < 90) c = mix(c, C_ICE, smooth(il-6, il+2, L));
  if (sb > 0) c = mix(c, C_ICE, sb*.92);
  const j = jit * 18; return `rgb(${c[0]+j|0},${c[1]+j*.6|0},${c[2]-j*.4|0})`;
}
const LABELS=[
 {t:'Rodinia',a:1000,b:760,lat:40,lon:-95,p:'lau',big:1}, {t:'Gondwana',a:560,b:335,lat:-15,lon:25,p:'afr',big:1},
 {t:'Pangäa',a:330,b:185,lat:5,lon:10,p:'afr',big:1}, {t:'Laurasia',a:180,b:110,lat:55,lon:40,p:'eur',big:1},
 {t:'Gondwana',a:180,b:125,lat:-25,lon:25,p:'afr',big:1}, {t:'Afrika',a:60,b:0,lat:6,lon:20,p:'afr'},
 {t:'Europa',a:30,b:0,lat:50,lon:12,p:'eur'}, {t:'Asien',a:40,b:0,lat:52,lon:95,p:'eur'}, {t:'Indien',a:90,b:0,lat:20,lon:78,p:'ind'},
 {t:'Nordamerika',a:40,b:0,lat:45,lon:-100,p:'lau'}, {t:'Südamerika',a:40,b:0,lat:-12,lon:-58,p:'sam'},
 {t:'Australien',a:40,b:0,lat:-25,lon:134,p:'aus'}, {t:'Antarktis',a:40,b:0,lat:-80,lon:40,p:'ant'}
].map(l=>({...l,v:llToXYZ(l.lat,l.lon)}));

/* ---------- Netz: jede Platte wird einmal in Dreiecke zerlegt und fein genug unterteilt ---------- */
function dreiecke(poly){
  // stereografisch um die Mitte der Platte abrollen, dann Ohren abschneiden
  const c=poly.c, h=Math.abs(c[2])<.9?[0,0,1]:[1,0,0], n=poly.n, ort=[...poly.xyz], X=[], Y=[], aus=[];
  let u=[c[1]*h[2]-c[2]*h[1], c[2]*h[0]-c[0]*h[2], c[0]*h[1]-c[1]*h[0]]; const l=Math.hypot(...u); u=u.map(x=>x/l);
  const w=[c[1]*u[2]-c[2]*u[1], c[2]*u[0]-c[0]*u[2], c[0]*u[1]-c[1]*u[0]];
  const rolle=i=>{ const a=ort[3*i],b=ort[3*i+1],d=ort[3*i+2], k=1/Math.max(.02,1+a*c[0]+b*c[1]+d*c[2]); X[i]=(a*u[0]+b*u[1]+d*u[2])*k; Y[i]=(a*w[0]+b*w[1]+d*w[2])*k; };
  for(let i=0;i<n;i++) rolle(i);
  const kreuz=(a,b,d)=>(X[b]-X[a])*(Y[d]-Y[a])-(Y[b]-Y[a])*(X[d]-X[a]), gleich=(a,b)=>X[a]===X[b]&&Y[a]===Y[b];
  // Durch das Runden der Daten überkreuzen oder berühren sich manche Umrisse: dort in einfache Schleifen teilen
  const offen=[[...Array(n).keys()]], ringe=[];
  while(offen.length){ const r=offen.pop().filter((p,i,l)=>!gleich(p,l[(i+1)%l.length])); let ganz=r.length>2;
    for(let i=0;ganz&&i<r.length-1;i++) for(let j=i+1;j<r.length;j++){ const a=r[i],b=r[i+1],d=r[j],e=r[(j+1)%r.length];
      if(gleich(a,d)){ offen.push(r.slice(i,j),[...r.slice(0,i),...r.slice(j)]); ganz=false; break; }
      if(j<i+2||e===a) continue;
      if(Math.max(X[a],X[b])<Math.min(X[d],X[e])||Math.max(X[d],X[e])<Math.min(X[a],X[b])||Math.max(Y[a],Y[b])<Math.min(Y[d],Y[e])||Math.max(Y[d],Y[e])<Math.min(Y[a],Y[b])) continue;
      const s=kreuz(d,e,a), t=kreuz(d,e,b); if(s*t>=0||kreuz(a,b,d)*kreuz(a,b,e)>=0) continue;
      const f=s/(s-t), v=[0,1,2].map(k=>ort[3*a+k]*(1-f)+ort[3*b+k]*f), m=Math.hypot(...v), p=ort.length/3; ort.push(v[0]/m,v[1]/m,v[2]/m); rolle(p);
      offen.push([p,...r.slice(i+1,j+1)],[...r.slice(0,i+1),p,...r.slice(j+1)]); ganz=false; break; }
    if(ganz) ringe.push(r); }
  for(const r of ringe){ let flaeche=0; for(let i=0,j=r.length-1;i<r.length;j=i++) flaeche+=X[r[j]]*Y[r[i]]-X[r[i]]*Y[r[j]];
    if(Math.abs(flaeche)<1e-9) continue; if(flaeche<0) r.reverse();
    let i=0, fehl=0;
    while(r.length>3){ const m=r.length, a=r[(i+m-1)%m], b=r[i%m], d=r[(i+1)%m], k=kreuz(a,b,d); let ohr=k>0;
      if(ohr) for(const p of r) if(p!==a&&p!==b&&p!==d&&kreuz(a,b,p)>=0&&kreuz(b,d,p)>=0&&kreuz(d,a,p)>=0){ ohr=false; break; }
      if(ohr||Math.abs(k)<1e-12||fehl>m){ if(ohr) aus.push([a,b,d]); r.splice(i%m,1); fehl=0; if(ohr) i++; } else { i++; fehl++; } i%=r.length; }
    if(kreuz(r[0],r[1],r[2])>0) aus.push(r); }
  return {ort,aus};
}
function netz(polys, kante){
  const ort=[], idx=[], rand=[], teile=[], grenz=2*Math.sin(kante*D2R/2);
  for(const p of polys){ const start=ort.length/3, teil=dreiecke(p); for(const x of teil.ort) ort.push(x);
    for(let i=0;i<p.n;i++) rand.push(start+i,start+(i+1)%p.n);
    const mitten=new Map();
    const mitte=(a,b)=>{ const k=a<b?a*1e6+b:b*1e6+a; if(mitten.has(k)) return mitten.get(k); let m=-1;
      const x=ort[3*a],y=ort[3*a+1],z=ort[3*a+2],X=ort[3*b],Y=ort[3*b+1],Z=ort[3*b+2];
      if(Math.hypot(x-X,y-Y,z-Z)>grenz){ const l=Math.hypot(x+X,y+Y,z+Z)||1; m=ort.length/3; ort.push((x+X)/l,(y+Y)/l,(z+Z)/l); }
      mitten.set(k,m); return m; };
    const stapel=teil.aus.map(d=>d.map(i=>i+start));
    while(stapel.length){ const [a,b,c]=stapel.pop(), x=mitte(a,b), y=mitte(b,c), z=mitte(c,a), n=(x>=0)+(y>=0)+(z>=0);
      if(!n) idx.push(a,b,c);
      else if(n===3) stapel.push([a,x,z],[x,b,y],[z,y,c],[x,y,z]);
      else if(n===1) x>=0?stapel.push([a,x,c],[x,b,c]):y>=0?stapel.push([a,b,y],[a,y,c]):stapel.push([a,b,z],[z,b,c]);
      else x<0?stapel.push([a,b,y],[a,y,z],[z,y,c]):y<0?stapel.push([b,c,z],[b,z,x],[x,z,a]):stapel.push([c,a,x],[c,x,y],[y,x,b]); }
    teile.push({qi:p.qi,begin:p.begin,von:start,bis:ort.length/3}); }
  return {ort:Float32Array.from(ort), idx:Uint32Array.from(idx), rand:Uint32Array.from(rand), teile, anzahl:ort.length/3};
}
/* Klima von heute, fest an den Platten: [Breite, Länge, Halbachsen in Grad, Stärke] */
const WUESTEN=[[23,8,10,29,1],[23,46,10,13,1],[35,60,8,14,.85],[42,92,6,20,.9],[27,71,5,5,.8],[-24,19,9,7,.75],[6,46,8,6,.8],[-25,131,9,17,.95],
  [33,-110,9,9,.8],[-20,-70,12,3,1],[-45,-69,9,4,.65],[40,-102,10,7,.45],[47,60,6,26,.55],[-34,24,4,8,.45],[-9,-40,6,5,.32],[39,-3,3,5,.4]];
/* Gebirge als Linienzüge: [Breite in Grad, Stärke, lat,lon, lat,lon, ...] */
const GEBIRGE=[[3.2,1,10,-73,-5,-78,-18,-68,-34,-70,-52,-73],[5,.85,62,-135,48,-116,36,-107,20,-103],[2,.9,45,6.5,47,14],[4.6,1,36,74,32,82,31,92,29,100],[3,.8,41,74,45,92],
  [2,.8,43,41,41,48],[2.6,.7,38,42,28,56],[1.6,.5,66,61,52,58],[2.2,.4,45,-70,34,-85],[4,.65,11,39,6,38],[3,.5,2,30,-8,34],[2.2,.7,31,-7,36,5],[2.6,.7,69,19,60,8],
  [2.2,.4,-18,145,-37,148],[2.5,.5,-29,29],[3.5,.7,50,88,52,100],[7,.55,66,130,64,150],[1.6,.8,-45,168,-42,173],[2,.8,-4,137,-7,145],[1.8,.5,36,138],[2.5,.5,39,32]];
/* Eisschilde: Grönland immer, die übrigen nur in der Eiszeit */
const EIS=[[73,-41,14,14,1],[58,-85,17,27,.6],[64,20,11,17,.6],[72,60,8,20,.55]];
function klima(x,y,z){ const lat=Math.asin(clamp(z,-1,1))/D2R, lon=Math.atan2(y,x)/D2R;
  const fleck=l=>{ let m=0; for(const [la,lo,a,b,k] of l){ if(Math.abs(lat-la)>1.55*a) continue; const d=Math.hypot((lat-la)/a,((((lon-lo)%360)+540)%360-180)*Math.cos(lat*D2R)/(b*Math.cos(la*D2R)||1)); m=Math.max(m,k*smooth(1.55,.45,d)); } return m; };
  let berg=0;
  for(const [br,k,...o] of GEBIRGE) for(let i=0;i<Math.max(2,o.length-2);i+=2){ const a=o[i], b=o[i+1], c=o.length>2?o[i+2]:a, d=o.length>2?o[i+3]:b; if(lat<Math.min(a,c)-br*1.7||lat>Math.max(a,c)+br*1.7) continue; const cl=Math.cos((a+c)/2*D2R);
    const px=(lon-b)*cl, py=lat-a, qx=(d-b)*cl, qy=c-a, u=clamp((px*qx+py*qy)/(qx*qx+qy*qy||1),0,1); berg=Math.max(berg,k*smooth(1.7,.1,Math.hypot(px-qx*u,py-qy*u)/br)); }
  return [fleck(WUESTEN),berg,fleck(EIS)]; }
let NETZE=null;
function netze(){ if(NETZE) return NETZE; const land=netz(POLYS,2.4), schelf=netz(SHELF,5), k=new Uint8Array(land.anzahl*4);
  for(let i=0;i<land.anzahl;i++) klima(land.ort[3*i],land.ort[3*i+1],land.ort[3*i+2]).forEach((x,j)=>k[4*i+j]=x*255);
  land.klima=k; return NETZE={land,schelf}; }

/* ---------- Shader (WebGL 1) ---------- */
const RAUSCHEN=`
float zahl(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float rausch(vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*(3.-2.*f);
  return mix(mix(mix(zahl(i),zahl(i+vec3(1,0,0)),f.x),mix(zahl(i+vec3(0,1,0)),zahl(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(zahl(i+vec3(0,0,1)),zahl(i+vec3(1,0,1)),f.x),mix(zahl(i+vec3(0,1,1)),zahl(i+vec3(1,1,1)),f.x),f.y),f.z); }
const mat3 DREH=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float fbm3(vec3 p){ float s=.5*rausch(p); p=DREH*p*2.03; s+=.25*rausch(p); p=DREH*p*2.01; s+=.125*rausch(p); return s/.875; }
float fbm5(vec3 p){ float s=.5*rausch(p); p=DREH*p*2.03; s+=.25*rausch(p); p=DREH*p*2.01; s+=.125*rausch(p); p=DREH*p*2.02; s+=.0625*rausch(p); p=DREH*p*2.03; s+=.0313*rausch(p); return s/.9688; }
float grat(vec3 p){ float s=0., a=.5; for(int i=0;i<5;i++){ float n=1.-abs(2.*rausch(p)-1.); s+=a*n*n; a*=.52; p=DREH*p*2.07; } return s; }
`;
const KOPF='precision highp float;\n';
/* Maßstab der Zwischenbilder: Kugelradius 1 liegt bei RAND, etwas Luft bleibt außen */
const RAND='const float RAND=.98;\n';
const VS_NETZ=`${KOPF}${RAND}attribute vec3 welt, ort; attribute vec4 klima; uniform mat3 sicht; varying vec3 vW, vO, vK; varying float vZ;
void main(){ vec3 p=sicht*welt; vW=welt; vO=ort; vK=klima.xyz; vZ=dot(welt,welt)>.5?p.z:-9.; gl_Position=vec4(p.xy*RAND,0.,dot(welt,welt)>.5?1.:-1.); }`;
const VS_FLAECHE=`${KOPF}attribute vec2 ecke; varying vec2 c; void main(){ c=ecke; gl_Position=vec4(ecke,0.,1.); }`;
const FS_FELD=`${KOPF}varying float vZ; uniform vec4 farbe; void main(){ if(vZ<0.) discard; gl_FragColor=farbe; }`;
/* Weichzeichnen nur innerhalb der Scheibe, damit das Schelf am Rand nicht ausbleicht */
const FS_WEICH=`${KOPF}${RAND}varying vec2 c; uniform sampler2D bild; uniform vec2 schritt;
void main(){ vec4 s=vec4(0.); float g=0.; for(int i=-5;i<=5;i++){ float f=float(i); vec2 q=c+schritt*f; float w=exp(-f*f*.09)*step(length(q),RAND); s+=texture2D(bild,q*.5+.5)*w; g+=w; } gl_FragColor=s/max(g,.001); }`;
const FS_LAND=`#extension GL_OES_standard_derivatives : enable
${KOPF}${RAUSCHEN}
varying vec3 vW, vO, vK; varying float vZ;
uniform float groesse, heutig, pflanzen, schnee, eisN, eisS, schild, trocken;
void main(){
  if(vZ<0.) discard;
  vec3 w=normalize(vW), o=normalize(vO);
  float lat=degrees(asin(clamp(w.z,-1.,1.))), L=abs(lat);
  float weit=fbm3(o*3.1+4.), mittel=fbm5(o*9.+17.), fein=fbm5(o*34.+3.);
  // Gebirge: heute an den bekannten Stellen, früher aus dem Rauschen
  float ketten=0.; if(heutig<1.) ketten=smoothstep(.10,.0,abs(fbm3(o*2.6+41.)-.5))*smoothstep(.42,.6,fbm3(o*3.3+11.))*.8;
  float berg=clamp(mix(ketten,vK.y*(.45+1.1*mittel)+(mittel-.5)*.5*step(.02,vK.y),heutig),0.,1.);
  float kamm=.45; if(berg>.01) kamm=mix(.45,grat(o*13.+mittel*.6),smoothstep(.01,.1,berg));
  float hoehe=.17*mittel+.045*fein+berg*(.12+kamm*.62);
  #ifdef GL_OES_standard_derivatives
  vec2 hang=vec2(dFdx(hoehe),dFdy(hoehe))*groesse*max(vZ,.12);
  float relief=clamp(dot(hang,vec2(.62,-.72))*.085,-.42,.42);
  #else
  float relief=0.;
  #endif
  // Klima: Tropengürtel feucht, Wendekreise trocken
  float schwank=(mittel-.5)*20.+(weit-.5)*34.;
  float la=L+schwank;
  float guertel=smoothstep(9.,24.,la)*(1.-smoothstep(29.,47.,la));
  float duerre=mix(clamp(guertel*(.75+trocken)+(weit-.5)*1.1+trocken*.35,0.,1.), clamp(vK.x*1.05+((mittel-.5)*1.1+(weit-.5)*.9)*smoothstep(.0,.3,vK.x)+(weit-.42)*.55*smoothstep(4.,14.,L)*(1.-smoothstep(38.,52.,L)),0.,1.), heutig);
  vec3 wald=mix(vec3(.085,.185,.085),vec3(.165,.285,.115),smoothstep(.3,.7,fein*.6+mittel*.4));
  vec3 gras=mix(vec3(.27,.33,.16),vec3(.41,.41,.22),mittel);
  vec3 nadel=mix(vec3(.13,.23,.12),vec3(.23,.30,.16),fein);
  vec3 tundra=mix(vec3(.36,.36,.25),vec3(.47,.42,.32),mittel);
  vec3 steppe=mix(vec3(.50,.45,.22),vec3(.62,.51,.28),fein);
  vec3 sand=mix(vec3(.69,.51,.33),vec3(.88,.76,.56),smoothstep(.3,.68,mittel*.7+fein*.3));
  vec3 gruen=mix(wald,gras,smoothstep(20.,36.,la)*smoothstep(.36,.6,mittel));
  gruen=mix(gruen,nadel,smoothstep(44.,54.,la)); gruen=mix(gruen,tundra,smoothstep(60.,69.,la));
  gruen=mix(gruen,gras,smoothstep(.55,.72,weit)*.5);
  vec3 f=mix(gruen,steppe,smoothstep(.10,.48,duerre)); f=mix(f,sand,smoothstep(.40,.80,duerre));
  // vor den Landpflanzen: nackter Fels, Staub und Lava
  vec3 kahl=mix(vec3(.37,.27,.21),vec3(.64,.45,.30),smoothstep(.3,.68,mittel)); kahl=mix(kahl,vec3(.45,.41,.38),smoothstep(.48,.66,weit)*.75);
  kahl=mix(kahl,vec3(.24,.19,.17),smoothstep(.56,.72,fein)*.5);
  f=mix(kahl,f,pflanzen);
  vec3 fels=mix(vec3(.33,.28,.23),vec3(.52,.46,.39),kamm);
  f=mix(f,fels,berg*smoothstep(.25,.75,kamm+berg*.25)*.75);
  f*=.86+.3*fein; f*=1.+relief*1.7;
  // Eis und Schnee
  float rausch1=(mittel-.5)*9.+(fein-.5)*7.;
  float eis=max(smoothstep(eisN-1.5,eisN+1.5,lat+rausch1),smoothstep(eisS-1.5,eisS+1.5,-lat+rausch1));
  eis=max(eis,smoothstep(schild,schild+.10,vK.z+(mittel-.5)*.5+(weit-.5)*.3)*step(.001,vK.z));
  float firn=smoothstep(.88,1.12,berg*.6+kamm*.5+L*.0042)*smoothstep(.2,.4,berg);
  eis=max(eis,firn*.9); eis=max(eis,schnee*smoothstep(-.1,.35,schnee-.35+fein*.5));
  vec3 weiss=mix(vec3(.80,.88,.95),vec3(.97,.98,1.),mittel)*(1.+relief*.75);
  f=mix(f,weiss,clamp(eis,0.,1.));
  gl_FragColor=vec4(clamp(f,0.,1.),1.);
}`;
const FS_WOLKEN=`${KOPF}${RAND}${RAUSCHEN}
varying vec2 c; uniform mat3 sicht; uniform sampler2D karte; uniform float zeit, menge, echt;
vec3 wirbel(vec3 p, vec3 m, float k, float eng){ float d=dot(p-m,p-m)*eng, a=k*exp(-d); return mix(m*dot(m,p),p,cos(a))+cross(m,p)*sin(a); }
void main(){
  vec2 q=c/RAND; float r2=dot(q,q); if(r2>1.03){ gl_FragColor=vec4(0.); return; }
  q*=min(1.,.999/sqrt(max(r2,.0001))); vec3 p=vec3(q,sqrt(max(0.,1.-dot(q,q))))*sicht;
  float breite=abs(p.z), a=zeit*.0035; p=vec3(p.x*cos(a)+p.y*sin(a),p.y*cos(a)-p.x*sin(a),p.z);
  if(echt>.5){ vec2 u=vec2(atan(p.y,p.x)/6.28318531+.5,.5-asin(clamp(p.z,-1.,1.))/3.14159265); float k=texture2D(karte,u).r*(1.-smoothstep(.86,.95,-p.z)*.8), f=fbm3(p*34.);
    k=clamp(k*(1.+(f-.5)*.5),0.,1.); gl_FragColor=vec4(smoothstep(.10-menge,.92-menge,k)*.95,smoothstep(.3,.9,k),0.,1.); return; }
  p=wirbel(p,vec3(.51,-.51,.69),2.5,22.); p=wirbel(p,vec3(-.62,-.41,.67),2.2,26.); p=wirbel(p,vec3(-.30,.72,-.62),-2.4,20.);
  p=wirbel(p,vec3(.75,.24,-.62),-2.3,26.); p=wirbel(p,vec3(.12,-.93,.34),2.6,60.); p=wirbel(p,vec3(.05,.80,.60),3.,30.);
  vec3 s=p*vec3(1.,1.,1.9)+zeit*.0012;
  vec3 v=vec3(fbm3(s*2.6),fbm3(s*2.6+9.),fbm3(s*2.6+21.))-.5;
  float gross=fbm3(s*1.7+v*1.3+5.), n=fbm5(s*4.6+v*2.6), f=fbm5(s*15.+v*5.);
  // feuchte Gürtel: Tropen und mittlere Breiten, dazwischen klarer Himmel
  float band=.09*exp(-breite*breite*60.)+.10*smoothstep(.5,.78,breite)-.07*exp(-pow((breite-.4)*6.,2.));
  float d=n*.62+gross*.38+band+(f-.5)*.42;
  float dichte=smoothstep(.585-menge,.88-menge,d);
  gl_FragColor=vec4(dichte*(.72+.5*(f-.3)),smoothstep(.5,.8,f)*dichte,0.,1.);
}`;
const FS_ERDE=`${KOPF}${RAND}${RAUSCHEN}
varying vec2 c; uniform sampler2D land, feld, wolken; uniform mat3 sicht; uniform vec3 sonne; uniform float radius, px, mpx, schnee, meerN, meerS;
void main(){
  vec2 q=c/radius; float r=length(q); vec3 S=normalize(sonne);
  float hell=.5+.5*dot(q/max(r,.001),normalize(S.xy)), a=0.; vec3 f=vec3(0.);
  if(r<1.){
    vec3 n=vec3(q,sqrt(1.-r*r)), w=n*sicht; vec2 uv=q*RAND*.5+.5;
    float lat=degrees(asin(clamp(w.z,-1.,1.)));
    // Küste: feine Buchten aus dem Rauschen, dann geglättet und wieder geschärft
    vec2 t=texture2D(feld,uv).rg, zack=vec2(0.);
    if(t.g>.02&&t.g<.98) zack=(vec2(rausch(w*70.),rausch(w*70.+13.))+.5*vec2(rausch(w*150.),rausch(w*150.+13.))-.75)*.0032;
    vec2 k=uv+zack*n.z; vec4 l=texture2D(land,k)*2.;
    l+=texture2D(land,k+vec2(mpx,mpx*.4))+texture2D(land,k+vec2(-mpx*.4,mpx))+texture2D(land,k-vec2(mpx,mpx*.4))+texture2D(land,k+vec2(mpx*.4,-mpx)); l/=6.;
    vec4 mitte=texture2D(land,k); vec3 boden=mitte.a>.98?mitte.rgb:l.rgb/max(l.a,.01); float ist=smoothstep(.32,.68,l.a);
    // Meer: tief dunkelblau, über dem Schelf heller, am Ufer türkis
    float weit=fbm3(w*3.4+2.), fein=fbm3(w*22.);
    float flach=smoothstep(.12,.95,t.r+(fein-.5)*.3*t.r), ufer=smoothstep(.10,.62,t.g+(fein-.5)*.2*t.g);
    vec3 meer=mix(vec3(.012,.075,.215),vec3(.022,.150,.350),smoothstep(.28,.72,weit)+(fein-.5)*.3);
    meer=mix(meer,vec3(.050,.330,.510),flach*.80); meer=mix(meer,vec3(.180,.600,.640),ufer*flach*.75);
    // Meereis und Schneeballerde
    float eis=0.;
    if(schnee>0.||lat>meerN-12.||-lat>meerS-12.){
    float bruch=(fbm5(w*16.+7.)-.5)*13.+(weit-.5)*8.;
    eis=max(smoothstep(meerN-1.,meerN+2.5,lat+bruch),smoothstep(meerS-1.,meerS+2.5,-lat+bruch));
    float riss=smoothstep(.045,.0,abs(rausch(w*11.+fein*1.6)-.5))*.35+smoothstep(.05,.0,abs(rausch(w*27.+weit*3.)-.5))*.18;
    eis=max(eis*.92,schnee*smoothstep(0.,.4,schnee-.3+fein*.5)*.97);
    meer=mix(meer,mix(vec3(.62,.77,.88),vec3(.88,.94,.98),weit*.6+fein*.4)-riss*vec3(.30,.17,.09),eis); }
    vec3 o=mix(meer,boden,ist);
    o=mix(o,o*.72,(1.-ist)*smoothstep(.02,.4,l.a)*(1.-eis)*.5);
    // Wolken mit Schatten zur sonnenabgewandten Seite
    vec2 wo=texture2D(wolken,uv).rg; float sch=texture2D(wolken,uv+S.xy*.011*(.3+n.z)).r, vor=texture2D(wolken,uv+S.xy*.006).r;
    o*=1.-.42*sch*(1.-wo.r);
    float tag=dot(n,S), licht=mix(.17,1.14,smoothstep(-.24,.62,tag));
    // Glanz der Sonne auf dem Wasser
    float gl=max(dot(n,normalize(S+vec3(0.,0.,1.))),0.); float glanz=(pow(gl,55.)*.30+pow(gl,9.)*.10)*(1.-ist)*(1.-eis)*(.75+.5*fein);
    o=o*licht*mix(vec3(.62,.82,1.35),vec3(1.),smoothstep(-.25,.25,tag))+vec3(.80,.90,1.)*glanz*(1.-wo.r);
    vec3 wf=mix(vec3(.70,.78,.88),vec3(1.),clamp(.62+(wo.r-vor)*1.5+wo.g*.3,0.,1.))*mix(.11,1.08,smoothstep(-.22,.55,tag));
    o=mix(o,wf,clamp(wo.r,0.,.94));
    // Luft: zum Rand hin blauer Dunst und eine leuchtende Kante
    float fr=1.-n.z; vec3 luft=vec3(.22,.56,1.);
    o=mix(o,luft*(.10+.95*smoothstep(-.3,.6,tag)),pow(fr,2.6)*.62);
    o+=vec3(.30,.70,1.)*pow(fr,7.)*(.12+.88*hell)*.85;
    f=o+(zahl(vec3(gl_FragCoord.xy,3.))-.5)/160.; a=1.;
  }
  // Schein außerhalb der Scheibe, läuft vor dem Bildrand auf null aus
  float aus=max(r-1.,0.), ende=1./radius-1.; float zu=1.-smoothstep(ende*.35,ende*.97,aus);
  float schein=(.95*exp(-aus*95.)+.42*exp(-aus*26.))*zu*(.10+.90*hell*hell);
  vec3 sf=mix(vec3(.16,.50,1.),vec3(.62,.88,1.),exp(-aus*120.))*schein;
  float innen=clamp((1.-r)/px+.5,0.,1.);
  gl_FragColor=mix(vec4(sf,schein*.72),vec4(clamp(f,0.,1.),1.),a*innen);
}`;

/* ---------- Grafik: alles, was am WebGL-Kontext hängt; nach einem Verlust wird es komplett neu gebaut ---------- */
class Grafik{
  constructor(gl){ this.gl=gl; this.T=null; this.masse=0;
    gl.getExtension('OES_standard_derivatives'); if(!gl.getExtension('OES_element_index_uint')) throw new Error('keine großen Netze');
    this.feldP=this.programm(VS_NETZ,FS_FELD); this.landP=this.programm(VS_NETZ,FS_LAND); this.weichP=this.programm(VS_FLAECHE,FS_WEICH);
    this.wolkenP=this.programm(VS_FLAECHE,FS_WOLKEN); this.erdeP=this.programm(VS_FLAECHE,FS_ERDE);
    const N=netze(), puffer=(d,z=gl.ARRAY_BUFFER,art=gl.STATIC_DRAW)=>{ const b=gl.createBuffer(); gl.bindBuffer(z,b); gl.bufferData(z,d,art); return b; };
    this.ecken=puffer(new Float32Array([-1,-1,3,-1,-1,3]));
    const satz=n=>({n, welt:new Float32Array(n.ort.length), pWelt:puffer(n.ort.byteLength,gl.ARRAY_BUFFER,gl.DYNAMIC_DRAW), pOrt:puffer(n.ort), pKlima:n.klima&&puffer(n.klima),
      pIdx:puffer(n.idx,gl.ELEMENT_ARRAY_BUFFER), pRand:puffer(n.rand,gl.ELEMENT_ARRAY_BUFFER)});
    this.land=satz(N.land); this.schelf=satz(N.schelf); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clearColor(0,0,0,0); }
  programm(vs,fs){ const gl=this.gl, p=gl.createProgram();
    for(const [art,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){ const s=gl.createShader(art); gl.shaderSource(s,text); gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p,s); }
    gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)||'Kontext verloren');
    const o={p,a:{},u:{}};
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);i++){ const n=gl.getActiveAttrib(p,i).name; o.a[n]=gl.getAttribLocation(p,n); }
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){ const n=gl.getActiveUniform(p,i).name; o.u[n]=gl.getUniformLocation(p,n); }
    return o; }
  ziel(w){ const gl=this.gl, t=gl.createTexture(), f=gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,w,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
    gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); return {t,f,w}; }
  groesse(W){ if(W===this.masse) return; const gl=this.gl; for(const z of [this.zLand,this.zFeld,this.zWeich,this.zWolken]) if(z){ gl.deleteTexture(z.t); gl.deleteFramebuffer(z.f); }
    this.masse=W; this.zLand=this.ziel(Math.min(700,W)); this.zFeld=this.ziel(256); this.zWeich=this.ziel(256); this.zWolken=this.ziel(Math.min(this.karte?1000:480,Math.ceil(W*(this.karte?.85:.5)))); }
  /* Echte Wolkenkarte (Breite zu Länge 1:2); bis sie geladen ist, kommen die Wolken aus dem Rauschen */
  wolkenkarte(b){ const gl=this.gl, t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,gl.LUMINANCE,gl.UNSIGNED_BYTE,b);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
    this.karte={t}; this.masse=0; }
  /* Platten an ihren Ort zur Zeit t drehen (nur wenn sich die Zeit ändert) */
  platten(t){ if(t===this.T) return; this.T=t; const gl=this.gl, mats=new Map();
    for(const s of [this.land,this.schelf]){ const o=s.n.ort, w=s.welt;
      for(const p of s.n.teile){ if(t>p.begin){ w.fill(0,3*p.von,3*p.bis); continue; }
        let m=mats.get(p.qi); if(!m) mats.set(p.qi,m=qMat(plateQuat(p.qi,t)));
        for(let i=3*p.von;i<3*p.bis;i+=3){ const a=o[i],b=o[i+1],c=o[i+2]; w[i]=m[0]*a+m[1]*b+m[2]*c; w[i+1]=m[3]*a+m[4]*b+m[5]*c; w[i+2]=m[6]*a+m[7]*b+m[8]*c; } }
      gl.bindBuffer(gl.ARRAY_BUFFER,s.pWelt); gl.bufferSubData(gl.ARRAY_BUFFER,0,w); } }
  nimm(prog,ziel,W){ const gl=this.gl; gl.useProgram(prog.p); gl.bindFramebuffer(gl.FRAMEBUFFER,ziel?ziel.f:null); const w=ziel?ziel.w:W; gl.viewport(0,0,w,w); for(let i=0;i<3;i++) gl.disableVertexAttribArray(i); }
  attribut(ort,puffer,n,art,norm){ if(ort===undefined) return; const gl=this.gl; gl.bindBuffer(gl.ARRAY_BUFFER,puffer); gl.enableVertexAttribArray(ort); gl.vertexAttribPointer(ort,n,art,norm,0,0); }
  male(prog,s,V){ const gl=this.gl, a=prog.a; this.attribut(a.welt,s.pWelt,3,gl.FLOAT,false); this.attribut(a.ort,s.pOrt,3,gl.FLOAT,false); if(s.pKlima) this.attribut(a.klima,s.pKlima,4,gl.UNSIGNED_BYTE,true);
    gl.uniformMatrix3fv(prog.u.sicht,false,V);
    // die Umrisse zuerst als Linie: schließt haarfeine Lücken zwischen Nachbarplatten
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,s.pRand); gl.drawElements(gl.LINES,s.n.rand.length,gl.UNSIGNED_INT,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,s.pIdx); gl.drawElements(gl.TRIANGLES,s.n.idx.length,gl.UNSIGNED_INT,0); }
  flaeche(prog,bilder={}){ const gl=this.gl; let i=0; for(const k in bilder){ gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,bilder[k].t); gl.uniform1i(prog.u[k],i++); }
    this.attribut(prog.a.ecke,this.ecken,2,gl.FLOAT,false); gl.drawArrays(gl.TRIANGLES,0,3); }
  werte(prog,w){ for(const k in w) if(prog.u[k]) this.gl.uniform1f(prog.u[k],w[k]); }
  zeichne(g,boden,sek){ const gl=this.gl, t=g.T, W=g.W, sb=snowball(t), M=viewMatrix(g.lon0,g.pitch), V=new Float32Array([M[0],M[3],M[6],M[1],M[4],M[7],M[2],M[5],M[8]]);
    this.groesse(W); this.platten(t);
    if(boden){
      this.nimm(this.feldP,this.zFeld); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4f(this.feldP.u.farbe,1,0,0,1); this.male(this.feldP,this.schelf,V); gl.uniform4f(this.feldP.u.farbe,1,1,0,1); this.male(this.feldP,this.land,V);
      for(const [von,nach,x,y] of [[this.zFeld,this.zWeich,1,0],[this.zWeich,this.zFeld,0,1]]){ this.nimm(this.weichP,nach); gl.uniform2f(this.weichP.u.schritt,x*2/256,y*2/256); this.flaeche(this.weichP,{bild:von}); }
      this.nimm(this.landP,this.zLand); gl.clear(gl.COLOR_BUFFER_BIT); const e=eisstand(t);
      this.werte(this.landP,{groesse:this.zLand.w/2,heutig:smooth(75,30,t),pflanzen:smooth(455,385,t),schnee:sb,eisN:e.landN,eisS:e.landS,schild:e.schild,trocken:smooth(330,290,t)*smooth(190,235,t)*.45});
      this.male(this.landP,this.land,V); }
    this.nimm(this.wolkenP,this.zWolken); gl.uniformMatrix3fv(this.wolkenP.u.sicht,false,V); this.werte(this.wolkenP,{zeit:sek,menge:lerp(.035,-.03,sb),echt:this.karte?1:0}); this.flaeche(this.wolkenP,this.karte?{karte:this.karte}:{});
    this.nimm(this.erdeP,null,W); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniformMatrix3fv(this.erdeP.u.sicht,false,V); gl.uniform3f(this.erdeP.u.sonne,...g.sonne); const e=eisstand(t);
    this.werte(this.erdeP,{radius:g.R/(W/2),px:1/g.R,mpx:.8/this.zLand.w,schnee:sb,meerN:e.meerN,meerS:e.meerS}); this.flaeche(this.erdeP,{land:this.zLand,feld:this.zFeld,wolken:this.zWolken}); }
}
/* Ab welcher Breite liegt Eis? (Land und Meer, Nord und Süd; „schild“: Schwelle der Eisschilde) */
function eisstand(t){ const kalt=smooth(.004,.015,t)*smooth(2.6,2,t), heute=smooth(4,2.6,t), sued=Math.max(smooth(38,33,t),smooth(345,335,t)*smooth(278,286,t)*1.05,smooth(452,449,t)*smooth(438,441,t));
  return {landN:lerp(110,lerp(74,63,kalt),heute), landS:lerp(110,lerp(63,60,kalt),Math.min(1,sued)), meerN:lerp(110,lerp(80,69,kalt),heute), meerS:lerp(110,lerp(70,62,kalt),Math.min(1,sued)),
    schild:lerp(2,lerp(.62,.24,kalt),heute)}; }

class KontinentGlobus{
  constructor(canvas,{zeit=0,auto=true,ziehen=true,lon=15,pitch=18,groesse=0,beschriftung=true,wolken=''}={}){
    this.cv=canvas; this.T=zeit; this.lon0=lon; this.pitch=pitch; this.vLon=0; this.vPitch=0;
    this.auto=auto; this.beschriftung=beschriftung; this.feste=groesse; this.W=0; this.dirty=true; this.dragging=false; this.lastInteract=-1e9;
    this.sonne=[-.52,.56,.72]; this.guete=1; this.lahm=0; this.gemalt=0; this.bodenVon=0; this.flach=null; canvas.style.filter='none';
    this.gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,powerPreference:'default'});
    if(this.gl){ this.baue(); if(wolken){ const b=new Image(); b.onload=()=>{ this.wolken=b; if(this.grafik&&!this.gl.isContextLost()){ this.grafik.wolkenkarte(b); this.dirty=true; } }; b.src=wolken; }
      canvas.addEventListener('webglcontextlost',e=>{ e.preventDefault(); this.grafik=null; this.ersatz(true); this.dirty=true; });
      canvas.addEventListener('webglcontextrestored',()=>{ this.baue(); this.dirty=true; }); }
    else this.flach=canvas;
    if(ziehen) this.gesten(); KontinentGlobus.alle.add(this); this.resize(); }
  baue(){ try{ this.grafik=new Grafik(this.gl); if(this.wolken) this.grafik.wolkenkarte(this.wolken); this.ersatz(false); }catch(e){ this.grafik=null; if(!this.gl.isContextLost()) console.info('Weltkugel ohne WebGL:',e.message); this.ersatz(true); } }
  /* 2D-Kugel über dem Canvas, solange WebGL fehlt */
  ersatz(an){ if(this.flach&&!an){ this.flach.width=this.flach.height=0; this.flach.remove(); this.flach=null; }
    if(!an||this.flach) return; const f=this.flach=document.createElement('canvas'); f.setAttribute('aria-hidden','true'); f.style.cssText='position:absolute;pointer-events:none'; this.cv.after(f); }
  resize(){ const css=this.feste||this.cv.clientWidth, voll=css*(this.feste?1:Math.min(window.devicePixelRatio||1,2)), nw=Math.round(Math.min(voll,1200)*this.guete);
    if(nw===this.W||nw<10) return; this.DPR=nw/css; this.W=nw; this.cv.width=this.cv.height=nw; this.CX=this.CY=nw/2; this.R=nw/2*.9; this.dirty=true; }
  setzeZeit(t){ this.T=clamp(t,0,1000); this.dirty=true; }
  projektion(poly, M){ const {CX,CY,R}=this, n=poly.n, v=poly.xyz, X=new Float32Array(n), Y=new Float32Array(n), Z=new Float32Array(n); let s=-1;
    for(let i=0;i<n;i++){const a=v[3*i],b=v[3*i+1],c=v[3*i+2]; X[i]=M[0]*a+M[1]*b+M[2]*c; Y[i]=M[3]*a+M[4]*b+M[5]*c; Z[i]=M[6]*a+M[7]*b+M[8]*c; if(s<0&&Z[i]>=0)s=i;}
    if(s<0) return null;
    const path=new Path2D(); let wind=0, pa=null;
    const add=(x,y,first)=>{ const a=Math.atan2(y,x); if(pa!==null){let d=a-pa; if(d>Math.PI)d-=2*Math.PI; else if(d<-Math.PI)d+=2*Math.PI; wind+=d;}
      pa=a; const sx=CX+x*R, sy=CY-y*R; first?path.moveTo(sx,sy):path.lineTo(sx,sy); };
    const arc=(a0,a1)=>{ let d=a1-a0; if(d>Math.PI)d-=2*Math.PI; else if(d<-Math.PI)d+=2*Math.PI; const k=Math.ceil(Math.abs(d)/0.08); for(let j=1;j<=k;j++){const a=a0+d*j/k; add(Math.cos(a),Math.sin(a));} return a0+d; };
    add(X[s],Y[s],true); let back=false, lastA=0;
    for(let k=1;k<=n;k++){ const i=(s+k-1)%n, j=(s+k)%n;
      if(!back){ if(Z[j]>=0){ add(X[j],Y[j]); }
        else { const zi=Math.abs(Z[i]), zj=Math.abs(Z[j]); let cx=zi*X[j]+zj*X[i], cy=zi*Y[j]+zj*Y[i]; const l=Math.hypot(cx,cy)||1; cx/=l; cy/=l;
          add(cx,cy); lastA=Math.atan2(cy,cx); lastA=arc(lastA,Math.atan2(Y[j],X[j])); back=true; } }
      else { if(Z[j]<0){ lastA=arc(lastA,Math.atan2(Y[j],X[j])); }
        else { const zi=Math.abs(Z[i]), zj=Math.abs(Z[j]); let cx=zi*X[j]+zj*X[i], cy=zi*Y[j]+zj*Y[i]; const l=Math.hypot(cx,cy)||1; cx/=l; cy/=l;
          arc(lastA,Math.atan2(cy,cx)); add(X[j],Y[j]); back=false; } } }
    path.closePath(); const w=Math.round(wind/(2*Math.PI));
    if(w!==0){ const cz=M[6]*poly.c[0]+M[7]*poly.c[1]+M[8]*poly.c[2]; if(cz<0){ path.moveTo(CX+R,CY); path.arc(CX,CY,R,0,2*Math.PI, w<0); } }
    return path; }
  render(){ if(!this.W) return; const jetzt=performance.now();
    if(this.grafik&&!this.gl.isContextLost()){ // steht die Kugel, ziehen nur die Wolken; das Land wird trotzdem alle zwei Sekunden aufgefrischt
      const boden=this.dirty||jetzt-this.bodenVon>2000; if(boden) this.bodenVon=jetzt; this.grafik.zeichne(this,boden,jetzt/1000%7200); }
    else if(this.flach) this.renderFlach();
    this.gemalt=jetzt; this.bewegt=this.dirty; if(this.dirty) this.schreibe(); this.dirty=false; }
  /* Einfache Kugel in 2D: Meer in jedem Bild als Verlauf, keine Zwischenbilder */
  renderFlach(){ const f=this.flach, W=this.W;
    if(f!==this.cv){ if(f.width!==W) f.width=f.height=W; const b=this.lage(); f.style.width=f.style.height=b.w+'px'; f.style.left=b.x-b.w/2+'px'; f.style.top=b.y-b.w/2+'px'; }
    const ctx=f.getContext('2d'); if(!ctx) return; const {R,CX,CY,DPR}=this, V=viewMatrix(this.lon0,this.pitch), t=this.T, sb=snowball(t), mats=new Map();
    const plateM=qi=>{ let m=mats.get(qi); if(!m){ const P=qMat(plateQuat(qi,t)); m={P,M:mMul(V,P)}; mats.set(qi,m); } return m; };
    const kreis=(r,...stufen)=>{ const g=ctx.createRadialGradient(CX-R*.35,CY-R*.38,R*.05,CX,CY,r); stufen.forEach(([o,c])=>g.addColorStop(o,c)); return g; };
    ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,W,W);
    const s=ctx.createRadialGradient(CX,CY,R*.97,CX,CY,W/2); s.addColorStop(0,'rgba(120,200,255,.85)'); s.addColorStop(.35,'rgba(50,130,255,.3)'); s.addColorStop(1,'rgba(40,110,255,0)'); ctx.fillStyle=s; ctx.fillRect(0,0,W,W);
    ctx.save(); ctx.beginPath(); ctx.arc(CX,CY,R,0,7); ctx.clip();
    ctx.fillStyle=sb>.3?kreis(R,[0,'#f2f8fc'],[1,'#a9c6dc']):kreis(R,[0,'#1d6fa8'],[.5,'#10497f'],[1,'#0a2c58']); ctx.fillRect(0,0,W,W);
    ctx.fillStyle=sb>.3?'#e4eff6':'#2f8fae'; for(const p of SHELF){ if(t>p.begin) continue; const w=this.projektion(p,plateM(p.qi).M); if(w) ctx.fill(w); }
    ctx.lineWidth=1.2*DPR; ctx.lineJoin='round';
    for(const p of POLYS){ if(t>p.begin) continue; const m=plateM(p.qi), w=this.projektion(p,m.M); if(!w) continue; const c=mVec(m.P,p.c);
      ctx.fillStyle=ctx.strokeStyle=landColor(Math.asin(clamp(c[2],-1,1))/D2R,t,p.jit,sb); ctx.fill(w); ctx.stroke(w); }
    ctx.fillStyle=kreis(R*1.02,[0,'rgba(255,255,255,.16)'],[.5,'rgba(10,30,60,0)'],[.86,'rgba(6,20,48,.42)'],[1,'rgba(70,160,255,.6)']); ctx.fillRect(0,0,W,W); ctx.restore(); }
  /* Mitte und Breite des Canvas in seinem Elternelement (CSS-Pixel) */
  lage(){ const b=this.cv.getBoundingClientRect(), e=this.cv.offsetParent||this.cv.parentElement, p=e.getBoundingClientRect(); return {x:b.left-p.left-e.clientLeft+b.width/2, y:b.top-p.top-e.clientTop+b.height/2, w:b.width}; }
  /* Namen der Kontinente als Text über der Kugel */
  schreibe(){ if(!this.beschriftung||!this.cv.parentElement) return; const {T:t,DPR}=this;
    if(!this.namen){ const n=this.namen=document.createElement('div'); n.setAttribute('aria-hidden','true'); n.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;user-select:none;-webkit-user-select:none'; this.cv.after(n);
      this.schilder=LABELS.map(l=>{ const s=document.createElement('span'); s.textContent=l.t; s.style.cssText=`position:absolute;left:0;top:0;white-space:nowrap;visibility:hidden;font:${l.big?700:600} 15px Sora,sans-serif;letter-spacing:${l.big?'.06em':'.02em'};color:#f5fdfb;text-shadow:0 0 3px #0c1238,0 1px 5px #0c1238,0 0 14px rgba(4,18,43,.85)`; n.append(s); return s; }); }
    const b=this.lage(), r=this.R/DPR, V=viewMatrix(this.lon0,this.pitch);
    LABELS.forEach((L,i)=>{ const s=this.schilder[i].style; let alpha=L.b===0?smooth(L.a,L.a-10,t):smooth(L.a+8,L.a-4,t)*smooth(L.b-8,L.b+2,t); const q=alpha>.01&&b.w>180?mVec(V,mVec(qMat(plateQuat(DATA.anch[L.p],t)),L.v)):null;
      if(q) alpha*=smooth(.12,.42,q[2])*(L.big?.95:.9); if(!q||alpha<=.01){ s.visibility='hidden'; return; }
      s.visibility='visible'; s.opacity=alpha.toFixed(3); s.fontSize=((L.big?27:18)*Math.sqrt(b.w/560)).toFixed(1)+'px'; s.transform=`translate(${(b.x+q[0]*r).toFixed(1)}px,${(b.y-q[1]*r).toFixed(1)}px) translate(-50%,-50%)`; }); }
  gesten(){ const cv=this.cv; let lx=0,ly=0,lt=0;
    cv.style.touchAction='none';
    cv.addEventListener('pointerdown',ev=>{ ev.stopPropagation(); this._tipp={x:ev.clientX,y:ev.clientY,t:performance.now()}; this.dragging=true; cv.setPointerCapture(ev.pointerId); lx=ev.clientX; ly=ev.clientY; lt=performance.now(); this.vLon=this.vPitch=0; cv.classList.add('greift'); if(this.beimZiehen) this.beimZiehen(); });
    cv.addEventListener('pointermove',ev=>{ if(!this.dragging) return; ev.stopPropagation(); const k=180/Math.PI/(this.R/this.DPR), dx=ev.clientX-lx, dy=ev.clientY-ly, now=performance.now(), dt=Math.max(8,now-lt);
      this.lon0-=dx*k; this.pitch=clamp(this.pitch+dy*k,-80,80); this.vLon=-dx*k/dt*16; this.vPitch=dy*k/dt*16; lx=ev.clientX; ly=ev.clientY; lt=now; this.lastInteract=now; this.dirty=true; });
    const ende=ev=>{ this.dragging=false; this.lastInteract=performance.now(); cv.classList.remove('greift');
      const t=this._tipp; this._tipp=null; if(ev&&ev.type==='pointerup'&&t&&Math.hypot(ev.clientX-t.x,ev.clientY-t.y)<8&&performance.now()-t.t<450&&this.beimTippen){ this.vLon=this.vPitch=0; this.beimTippen(); } };
    cv.addEventListener('pointerup',ende); cv.addEventListener('pointercancel',ende);
    cv.addEventListener('touchmove',e=>e.stopPropagation(),{passive:true}); }
  /* Ruckelt es beim Drehen länger, rechnet die Kugel etwas gröber weiter */
  tempo(ms){ if(!this.bewegt||ms>200) return; this.bewegt=false; this.lahm=ms>27?this.lahm+1:Math.max(0,this.lahm-2); if(this.lahm>60&&this.guete>.55){ this.guete*=.78; this.lahm=0; } }
  schritt(now,dt){ if(!this.dragging){
      if(Math.abs(this.vLon)>.01||Math.abs(this.vPitch)>.01){ this.lon0+=this.vLon*dt; this.pitch=clamp(this.pitch+this.vPitch*dt,-80,80); this.vLon*=Math.pow(.94,dt); this.vPitch*=Math.pow(.94,dt); this.dirty=true; }
      else if(this.auto&&now-this.lastInteract>3000){ this.lon0-=.08*dt; this.dirty=true; } }
    if(this.dirty||(!this.flach&&now-this.gemalt>=50)) this.render(); }
  static loop(now){ requestAnimationFrame(KontinentGlobus.loop); const ms=now-(KontinentGlobus.prev||now), dt=Math.min(50,ms)/16.67; KontinentGlobus.prev=now;
    for(const g of KontinentGlobus.alle){ if(!g.cv.isConnected){ KontinentGlobus.alle.delete(g); continue; } if(g.pausiert) continue; if(g.cv.offsetParent||g.feste) { if(!g.feste) g.resize(); g.schritt(now,dt); g.tempo(ms); } } }
}
KontinentGlobus.alle=new Set();
/* PaleoKlick: Fundort (Breite, Länge) zur Zeit t auf der Kugel mitwandern lassen */
KontinentGlobus.platte=(lat,lon,t)=>{ const v=llToXYZ(lat,lon); let b=-2,qi=0; for(const p of POLYS){ if(t>p.begin) continue; for(let i=0;i<p.n;i++){ const d=v[0]*p.xyz[3*i]+v[1]*p.xyz[3*i+1]+v[2]*p.xyz[3*i+2]; if(d>b){b=d;qi=p.qi;} } } return {v,qi}; };
KontinentGlobus.punkt=(o,t)=>mVec(qMat(plateQuat(o.qi,t)),o.v);
KontinentGlobus.sicht=(g,p)=>mVec(viewMatrix(g.lon0,g.pitch),p);
window.KontinentGlobus=KontinentGlobus;
/* Aus dem Hintergrund zurück: alles neu zeichnen */
const wach=()=>{ if(!document.hidden) for(const g of KontinentGlobus.alle) g.dirty=true; };
document.addEventListener('visibilitychange',wach); window.addEventListener('pageshow',wach); window.addEventListener('focus',wach);
requestAnimationFrame(KontinentGlobus.loop);
})();
