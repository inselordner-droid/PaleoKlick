// Luft und Wasser zwischen Kamera und Bild: Dunst in der Ferne, Glut zur Sonne hin, Trübung unter Wasser.
// Im Meer (uNa.w = 2): uNb = Farbe nach oben, uNf = waagerecht, uNc = in die Tiefe, uNe = Trübung je Meter, uNa = Wasserspiegel, Größe und Stärke der Lichtnetze, uNd.w = Zeit.
// Ersetzt den Nebel von three.js für alle Materialien auf einmal. Steht uNa.w auf 0, gilt der gewöhnliche Nebel (Meereswelten).
import * as THREE from 'three';
const v = (x = 0, y = 0, z = 0, w = 0) => ({ value: { x, y, z, w } });
export const LU = { uNa: v(-1e6), uNb: v(), uNc: v(), uNd: v(0, 1, 0), uNe: v(), uNf: v() };
// Wetter (gesteuert von wetter.js, sonst überall 0). uWx = Dunkelheit, Nebel, Blitz, Richtung des Blitzes · uReg = Regen aufs Wasser · uStimmung = Hitze, Grau, Wärme
export const WU = { uWx: v(), uReg: { value: 0 }, uStimmung: v() };
export const LUFT = `uniform vec4 uNa,uNd,uNe;uniform vec3 uNb,uNc,uNf;
vec3 luftFarbe(vec3 r){float s=max(dot(r,uNd.xyz),0.);return mix(uNb,uNc,clamp(pow(s,7.)*.75+s*s*.25,0.,1.)*uNd.w);}
vec3 dunst(vec3 c,vec3 r,float d,float a,float b){float y0=max(a,0.),y1=max(b,0.),k=uNa.z,q=(y1-y0)*k,h=abs(q)<.01?exp(-y0*k):(exp(-y0*k)-exp(-y1*k))/q;return mix(c,luftFarbe(r),1.-exp(-uNa.y*d*mix(h,1.,.3)));}
vec3 truebe(vec3 c,float d){return mix(uNf,c,exp(-uNe.xyz*d));}
vec3 meerFarbe(vec3 r){float s=max(dot(r,uNd.xyz),0.);vec3 c=r.y>0.?mix(uNf,uNb,smoothstep(0.,.75,r.y)):mix(uNf,uNc,smoothstep(0.,.8,-r.y));return c+uNb*(s*s*s*.18+pow(s,18.)*.3);}
float kaustik(vec3 w,float d){if(w.y>uNa.x)return 1.;vec2 u=(w.xz-uNd.xz/max(uNd.y,.35)*w.y)*uNa.y;u+=.16*sin(u.yx*2.3+vec2(0.,1.7))+.07*sin(u.yx*5.1);vec2 p=mod(u*6.2832,6.2832)-250.,i=p;float c=1.;for(int n=0;n<4;n++){float t=uNd.w*(1.-3.5/float(n+1));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005)));}
c=pow(abs(1.17-pow(c*.25,1.4)),8.);return mix(1.,.5+2.6*min(c,1.4),uNa.z*exp(-d*uNa.y*.22));}
vec3 luft(vec3 c,vec3 w){float d=length(w);vec3 r=w/max(d,1e-4);if(uNa.w>1.5){vec3 t=uNe.xyz*d;return mix(meerFarbe(r),c,exp(-t*t/(t+.45)));}float a=cameraPosition.y-uNa.x,b=a+w.y;
if(a<0.){if(b<=0.)return truebe(c,d);float t=a/(a-b);return truebe(dunst(c,r,d*(1.-t),0.,b),d*t);}
if(b<0.){float t=b/(b-a);return dunst(truebe(c,d*t),r,d*(1.-t),a,0.);}
return dunst(c,r,d,a,b);}`;
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth;varying vec3 vFogW;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\nvFogDepth=-mvPosition.z;vFogW=mvPosition.xyz*mat3(viewMatrix);\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor;varying float vFogDepth;varying vec3 vFogW;uniform float fogNear,fogFar;${LUFT}\n#endif`;
C.fog_fragment =
  '#ifdef USE_FOG\nif(uNa.w>.5)gl_FragColor.rgb=luft(gl_FragColor.rgb,vFogW);else gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(fogNear,fogFar,vFogDepth));\n#endif';
// Unter Wasser tanzen Lichtnetze über alles, was die Sonne trifft (nur wenn uNa.w = 2)
C.lights_fragment_begin = C.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  'getDirectionalLightInfo( directionalLight, directLight );\n#ifdef USE_FOG\nif(uNa.w>1.5)directLight.color*=kaustik(vFogW+cameraPosition,length(vFogW));\n#endif'
);
for (const n of ['physical', 'standard', 'basic', 'lambert']) Object.assign(THREE.ShaderLib[n].uniforms, LU);
// Farben kommen als Bildschirmfarben an, weil der Dunst nach der Tonwertkurve gemischt wird
export const setz = (u, hex, w) => Object.assign(u.value, { x: ((hex >> 16) & 255) / 255, y: ((hex >> 8) & 255) / 255, z: (hex & 255) / 255 }, w === undefined ? {} : { w });
