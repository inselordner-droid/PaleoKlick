/* =====================================================================
   KONTINENT-GLOBUS – die Weltkugel aus „Reise der Kontinente“
   (Aquarell-Kugel mit wandernden Kontinentplatten, Gradnetz, Schelfmeeren,
   Eiskappen und Beschriftungen) als wiederverwendbares Bauteil.
   new KontinentGlobus(canvas, {zeit: Mio. Jahre, auto: true, ziehen: true})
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
function makeNoise(seed){
  const P=new Uint8Array(512); const p=[...Array(256).keys()]; let s=seed;
  for(let i=255;i>0;i--){s=(s*16807)%2147483647;const j=s%(i+1);[p[i],p[j]]=[p[j],p[i]];}
  for(let i=0;i<512;i++)P[i]=p[i&255]; const g=i=>P[i]/255;
  return (x,y)=>{const X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
    const a=g(P[X&255]+(Y&255)),b=g(P[(X+1)&255]+(Y&255)),c=g(P[X&255]+((Y+1)&255)),d=g(P[(X+1)&255]+((Y+1)&255));
    return lerp(lerp(a,b,u),lerp(c,d,u),v);};
}
const N1=makeNoise(12345), N2=makeNoise(987);
function fbm(n,x,y,o=4){let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*n(x*f,y*f);a*=.5;f*=2;}return s/(1-Math.pow(.5,o));}
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h||w;return c;};
const hasFilter = (()=>{const t=mk(2).getContext('2d'); try{t.filter='blur(1px)';return t.filter==='blur(1px)';}catch(e){return false;}})();
const LABELS=[
 {t:'Rodinia',a:1000,b:760,lat:40,lon:-95,p:'lau',big:1}, {t:'Gondwana',a:560,b:335,lat:-15,lon:25,p:'afr',big:1},
 {t:'Pangäa',a:330,b:185,lat:5,lon:10,p:'afr',big:1}, {t:'Laurasia',a:180,b:110,lat:55,lon:40,p:'eur',big:1},
 {t:'Gondwana',a:180,b:125,lat:-25,lon:25,p:'afr',big:1}, {t:'Afrika',a:60,b:0,lat:6,lon:20,p:'afr'},
 {t:'Europa',a:30,b:0,lat:50,lon:12,p:'eur'}, {t:'Asien',a:40,b:0,lat:52,lon:95,p:'eur'}, {t:'Indien',a:90,b:0,lat:20,lon:78,p:'ind'},
 {t:'Nordamerika',a:40,b:0,lat:45,lon:-100,p:'lau'}, {t:'Südamerika',a:40,b:0,lat:-12,lon:-58,p:'sam'},
 {t:'Australien',a:40,b:0,lat:-25,lon:134,p:'aus'}, {t:'Antarktis',a:40,b:0,lat:-80,lon:40,p:'ant'}
].map(l=>({...l,v:llToXYZ(l.lat,l.lon)}));

class KontinentGlobus{
  constructor(canvas,{zeit=0,auto=true,ziehen=true,lon=15,pitch=18,groesse=0,beschriftung=true}={}){
    this.cv=canvas; this.ctx=canvas.getContext('2d'); this.T=zeit; this.lon0=lon; this.pitch=pitch; this.vLon=0; this.vPitch=0;
    this.auto=auto; this.beschriftung=beschriftung; this.feste=groesse; this.W=0; this.dirty=true; this.dragging=false; this.lastInteract=-1e9;
    if(ziehen) this.gesten(); KontinentGlobus.alle.add(this); this.resize(); }
  resize(){ const DPR=this.feste?1:Math.min(window.devicePixelRatio||1,2), css=this.feste||this.cv.clientWidth, nw=Math.round(css*DPR);
    if(nw===this.W||nw<10) return; this.DPR=DPR; this.W=nw; this.cv.width=this.cv.height=nw; this.CX=this.CY=nw/2; this.R=nw/2*.93; this.texturen(); this.dirty=true; }
  setzeZeit(t){ this.T=clamp(t,0,1000); this.dirty=true; }
  texturen(){ const {W,CX,CY,R,DPR}=this;
    this.oceanImg=mk(W); this.iceImg=mk(W); this.grainImg=mk(W);
    const o=this.oceanImg.getContext('2d'), oi=o.createImageData(W,W), ic=this.iceImg.getContext('2d'), ii=ic.createImageData(W,W), gr=this.grainImg.getContext('2d'), gi=gr.createImageData(W,W), sc=6/W;
    for(let j=0;j<W;j++)for(let i=0;i<W;i++){
      const k=(j*W+i)*4, d=Math.hypot(i-CX,j-CY)/R, n=fbm(N1,i*sc,j*sc,4), m=fbm(N2,i*sc*2.3+50,j*sc*2.3,3), r=Math.random(), bl=clamp((n-.35)*1.8,0,1);
      const cr=lerp(122,84,bl), cg=lerp(172,138,bl), cb=lerp(190,170,bl), lum=(m-.5)*22+(r-.5)*9-smooth(.55,1,d)*10;
      oi.data[k]=cr+lum; oi.data[k+1]=cg+lum; oi.data[k+2]=cb+lum*.8; oi.data[k+3]=255;
      const e=fbm(N2,i*sc*1.5,j*sc*1.5,4);
      ii.data[k]=lerp(212,250,e)+(r-.5)*6; ii.data[k+1]=lerp(229,252,e)+(r-.5)*6; ii.data[k+2]=lerp(240,255,e); ii.data[k+3]=lerp(200,250,e);
      const g=fbm(N1,i*.18,j*.18,2); gi.data[k]=70; gi.data[k+1]=52; gi.data[k+2]=30; gi.data[k+3]=clamp((g-.45)*260+(r-.5)*40,0,90);
    }
    o.putImageData(oi,0,0); ic.putImageData(ii,0,0); gr.putImageData(gi,0,0);
    this.shadeImg=mk(W); const s=this.shadeImg.getContext('2d');
    let gg=s.createRadialGradient(CX-R*.38,CY-R*.42,R*.05,CX-R*.2,CY-R*.2,R*1.1);
    gg.addColorStop(0,'rgba(255,253,240,.38)'); gg.addColorStop(.45,'rgba(255,250,235,.06)'); gg.addColorStop(1,'rgba(255,250,235,0)'); s.fillStyle=gg; s.fillRect(0,0,W,W);
    gg=s.createRadialGradient(CX,CY,R*.62,CX,CY,R); gg.addColorStop(0,'rgba(40,60,80,0)'); gg.addColorStop(.8,'rgba(40,62,84,.16)'); gg.addColorStop(1,'rgba(30,50,72,.42)');
    s.fillStyle=gg; s.beginPath(); s.arc(CX,CY,R,0,7); s.fill();
    for(let p=0;p<3;p++){ s.beginPath();
      for(let a=0;a<=361;a+=2){const rr=R*(1+(N1(a*.05+p*9,3)-.5)*.012)-p*1.2*DPR; const x=CX+Math.cos(a*D2R)*rr, y=CY+Math.sin(a*D2R)*rr; a?s.lineTo(x,y):s.moveTo(x,y);}
      s.strokeStyle=`rgba(62,92,110,${.28-p*.07})`; s.lineWidth=(2.4-p*.5)*DPR; s.stroke(); }
    const lw=Math.ceil(W/4); this.Mf=mk(W); this.Fc=mk(W); this.Sm=mk(Math.ceil(W/2)); this.Cc=mk(Math.ceil(W/3)); this.Lm=mk(lw); this.Ec=mk(lw); this.Hc=mk(lw); }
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
  render(){ if(!this.W) return; const {ctx,W,R,CX,CY,DPR}=this, V=viewMatrix(this.lon0,this.pitch), t=this.T, sb=snowball(t);
    const mats=new Map(), plateM=qi=>{let m=mats.get(qi); if(!m){const P=qMat(plateQuat(qi,t)); m={P,M:mMul(V,P)}; mats.set(qi,m);} return m;};
    ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,W,W); ctx.save(); ctx.beginPath(); ctx.arc(CX,CY,R,0,7); ctx.clip(); ctx.drawImage(this.oceanImg,0,0);
    ctx.strokeStyle='rgba(50,75,95,.16)'; ctx.lineWidth=1*DPR;
    const gline=(pts)=>{ctx.beginPath(); let on=false; for(const p of pts){const q=mVec(V,p); if(q[2]>0){const x=CX+q[0]*R,y=CY-q[1]*R; on?ctx.lineTo(x,y):ctx.moveTo(x,y); on=true;} else on=false;} ctx.stroke();};
    for(let lon=-180;lon<180;lon+=30){const pts=[];for(let la=-90;la<=90;la+=4)pts.push(llToXYZ(la,lon));gline(pts);}
    for(let la=-60;la<=60;la+=30){const pts=[];for(let lo=-180;lo<=180;lo+=3)pts.push(llToXYZ(la,lo)); if(la===0){ctx.strokeStyle='rgba(50,75,95,.28)';ctx.lineWidth=1.6*DPR;} gline(pts); ctx.strokeStyle='rgba(50,75,95,.16)'; ctx.lineWidth=1*DPR;}
    const vis=[]; for(const p of POLYS){ if(t>p.begin) continue; const m=plateM(p.qi); const path=this.projektion(p,m.M); if(!path) continue;
      const c=mVec(m.P,p.c); vis.push({path,col:landColor(Math.asin(clamp(c[2],-1,1))/D2R,t,p.jit,sb)}); }
    const {Mf,Lm,Sm,Hc,Cc,Fc,Ec}=this;
    const mf=Mf.getContext('2d'); mf.setTransform(1,0,0,1,0,0); mf.clearRect(0,0,W,W); mf.fillStyle='#fff'; mf.strokeStyle='#fff'; mf.lineWidth=1.4*DPR; mf.lineJoin='round'; for(const v of vis){ mf.fill(v.path); mf.stroke(v.path); }
    const lw=Lm.width, lm=Lm.getContext('2d'); lm.clearRect(0,0,lw,lw); lm.drawImage(Mf,0,0,lw,lw);
    const sw=Sm.width, sm=Sm.getContext('2d'); sm.globalCompositeOperation='source-over'; sm.setTransform(1,0,0,1,0,0); sm.clearRect(0,0,sw,sw); sm.setTransform(sw/W,0,0,sw/W,0,0); sm.fillStyle='#fff';
    for(const p of SHELF){ if(t>p.begin) continue; const path=this.projektion(p,plateM(p.qi).M); if(path) sm.fill(path); }
    for(const v of vis) sm.fill(v.path); sm.setTransform(1,0,0,1,0,0);
    const hc=Hc.getContext('2d'); hc.globalCompositeOperation='source-over'; hc.clearRect(0,0,lw,lw);
    if(hasFilter){hc.filter=`blur(${2.5*DPR}px)`; hc.drawImage(Sm,0,0,lw,lw); hc.drawImage(Sm,0,0,lw,lw); hc.filter='none';} else { for(let dx=-2;dx<=2;dx+=2)for(let dy=-2;dy<=2;dy+=2) hc.drawImage(Sm,dx,dy,lw,lw); }
    hc.globalCompositeOperation='source-in'; hc.fillStyle=sb>.3?'rgb(236,244,248)':'rgb(160,208,210)'; hc.fillRect(0,0,lw,lw);
    ctx.globalAlpha=.6; ctx.drawImage(Hc,0,0,W,W); ctx.globalAlpha=1;
    sm.globalCompositeOperation='source-in'; sm.fillStyle=sb>.3?'rgb(240,246,250)':'rgb(186,222,212)'; sm.fillRect(0,0,sw,sw); ctx.globalAlpha=.85; ctx.drawImage(Sm,0,0,W,W); ctx.globalAlpha=1;
    const cw=Cc.width, cc=Cc.getContext('2d'); cc.setTransform(1,0,0,1,0,0); cc.clearRect(0,0,cw,cw); cc.setTransform(cw/W,0,0,cw/W,0,0); cc.lineWidth=10*DPR; cc.lineJoin='round';
    for(const v of vis){cc.fillStyle=v.col; cc.strokeStyle=v.col; cc.fill(v.path); cc.stroke(v.path);}
    const fc=Fc.getContext('2d'); fc.globalCompositeOperation='source-over'; fc.clearRect(0,0,W,W); if(hasFilter){fc.filter=`blur(${3*DPR}px)`;} fc.drawImage(Cc,0,0,W,W); fc.filter='none';
    fc.globalCompositeOperation='destination-in'; fc.drawImage(Mf,0,0);
    const ec=Ec.getContext('2d'); ec.globalCompositeOperation='source-over'; ec.clearRect(0,0,lw,lw); ec.fillStyle=sb>.3?'rgb(120,150,170)':'rgb(84,70,44)'; ec.fillRect(0,0,lw,lw); ec.globalCompositeOperation='destination-out';
    if(hasFilter)ec.filter=`blur(${1*DPR}px)`; ec.drawImage(Lm,0,0); ec.filter='none';
    fc.globalCompositeOperation='source-atop'; fc.globalAlpha=.6; fc.drawImage(Ec,0,0,W,W); fc.globalAlpha=.45; fc.drawImage(this.grainImg,0,0); fc.globalAlpha=1; fc.globalCompositeOperation='source-over';
    ctx.drawImage(Fc,0,0);
    if(sb>0){ctx.globalAlpha=sb*.8; ctx.drawImage(this.iceImg,0,0); ctx.globalAlpha=1;}
    ctx.drawImage(this.shadeImg,0,0);
    if(this.beschriftung&&W>180) for(const L of LABELS){ const alpha=L.b===0?smooth(L.a,L.a-10,t):smooth(L.a+8,L.a-4,t)*smooth(L.b-8,L.b+2,t); if(alpha<=.01) continue;
      const q=mVec(plateM(DATA.anch[L.p]).M,L.v); if(q[2]<=0) continue;
      const size=(L.big?30:21)*DPR*(W/(560*DPR))**.5; ctx.globalAlpha=alpha*(L.big?.9:.8)*smooth(.05,.35,q[2]);
      ctx.font=`${size}px Gabarito, sans-serif`; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineJoin='round'; ctx.lineWidth=size*.22;
      ctx.strokeStyle='rgba(255,250,238,.75)'; ctx.strokeText(L.t,CX+q[0]*R,CY-q[1]*R); ctx.fillStyle='#3d3226'; ctx.fillText(L.t,CX+q[0]*R,CY-q[1]*R); ctx.globalAlpha=1; }
    ctx.restore(); }
  gesten(){ const cv=this.cv; let lx=0,ly=0,lt=0;
    cv.style.touchAction='none';
    cv.addEventListener('pointerdown',ev=>{ ev.stopPropagation(); this._tipp={x:ev.clientX,y:ev.clientY,t:performance.now()}; this.dragging=true; cv.setPointerCapture(ev.pointerId); lx=ev.clientX; ly=ev.clientY; lt=performance.now(); this.vLon=this.vPitch=0; cv.classList.add('greift'); if(this.beimZiehen) this.beimZiehen(); });
    cv.addEventListener('pointermove',ev=>{ if(!this.dragging) return; ev.stopPropagation(); const k=180/Math.PI/(this.R/this.DPR), dx=ev.clientX-lx, dy=ev.clientY-ly, now=performance.now(), dt=Math.max(8,now-lt);
      this.lon0-=dx*k; this.pitch=clamp(this.pitch+dy*k,-80,80); this.vLon=-dx*k/dt*16; this.vPitch=dy*k/dt*16; lx=ev.clientX; ly=ev.clientY; lt=now; this.lastInteract=now; this.dirty=true; });
    const ende=ev=>{ this.dragging=false; this.lastInteract=performance.now(); cv.classList.remove('greift');
      const t=this._tipp; this._tipp=null; if(ev&&ev.type==='pointerup'&&t&&Math.hypot(ev.clientX-t.x,ev.clientY-t.y)<8&&performance.now()-t.t<450&&this.beimTippen){ this.vLon=this.vPitch=0; this.beimTippen(); } };
    cv.addEventListener('pointerup',ende); cv.addEventListener('pointercancel',ende);
    cv.addEventListener('touchmove',e=>e.stopPropagation(),{passive:true}); }
  schritt(now,dt){ if(!this.dragging){
      if(Math.abs(this.vLon)>.01||Math.abs(this.vPitch)>.01){ this.lon0+=this.vLon*dt; this.pitch=clamp(this.pitch+this.vPitch*dt,-80,80); this.vLon*=Math.pow(.94,dt); this.vPitch*=Math.pow(.94,dt); this.dirty=true; }
      else if(this.auto&&now-this.lastInteract>3000){ this.lon0-=.08*dt; this.dirty=true; } }
    if(this.dirty){ this.render(); this.dirty=false; } }
  static loop(now){ requestAnimationFrame(KontinentGlobus.loop); const dt=Math.min(50,now-(KontinentGlobus.prev||now))/16.67; KontinentGlobus.prev=now;
    for(const g of KontinentGlobus.alle){ if(!g.cv.isConnected){ KontinentGlobus.alle.delete(g); continue; } if(g.pausiert) continue; if(g.cv.offsetParent||g.feste) { if(!g.feste) g.resize(); g.schritt(now,dt); } } }
}
KontinentGlobus.alle=new Set();
/* kleines Standbild eines Zeitalters (für Leisten, Zeitstrahl) – wird zwischengespeichert */
const _bilder=new Map();
KontinentGlobus.standbild=(zeit,px=96,lon=15)=>{ const k=zeit+':'+px+':'+lon; if(_bilder.has(k)) return _bilder.get(k);
  const c=mk(px), g=new KontinentGlobus(c,{zeit,auto:false,ziehen:false,groesse:px,lon,beschriftung:false}); g.render(); KontinentGlobus.alle.delete(g);
  const url=c.toDataURL('image/png'); _bilder.set(k,url); return url; };
/* PaleoKlick: Fundort (Breite, Länge) zur Zeit t auf der Kugel mitwandern lassen */
KontinentGlobus.platte=(lat,lon,t)=>{ const v=llToXYZ(lat,lon); let b=-2,qi=0; for(const p of POLYS){ if(t>p.begin) continue; for(let i=0;i<p.n;i++){ const d=v[0]*p.xyz[3*i]+v[1]*p.xyz[3*i+1]+v[2]*p.xyz[3*i+2]; if(d>b){b=d;qi=p.qi;} } } return {v,qi}; };
KontinentGlobus.punkt=(o,t)=>mVec(qMat(plateQuat(o.qi,t)),o.v);
KontinentGlobus.sicht=(g,p)=>mVec(viewMatrix(g.lon0,g.pitch),p);
window.KontinentGlobus=KontinentGlobus;
requestAnimationFrame(KontinentGlobus.loop);
})();
