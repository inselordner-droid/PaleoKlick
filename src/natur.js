// Gemeinsames Material für alle Pflanzen: ein Blatt-Atlas, eine Rinde, ein Wind. Dadurch wirkt die Natur wie aus einem Guss.
import * as THREE from 'three';
export const wind = { uZ: { value: 0 }, uWind: { value: 1 }, uTon: { value: new THREE.Color(1, 1, 1) }, uNah: { value: 0 } };
const L = new THREE.TextureLoader(); let mats = null;
const lade = (u, srgb, wdh) => L.loadAsync(u).then(t => { t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wdh) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; });
// Böen laufen als Wellen über das Gelände. w.x = wie biegsam, w.y = eigene Phase
export const WIND = `uniform float uZ,uWind;
vec3 wehe(vec3 o,vec2 w,float hoehe){float boe=.55+.45*sin(uZ*.55+o.x*.11+o.z*.07)+.35*sin(uZ*.23-o.z*.09);float k=w.x*w.x*uWind*hoehe;float f=uZ*(2.1+w.y*.8)+w.y*6.283+o.x*.35+o.z*.3;return vec3((.055*boe+.035*sin(f)*boe)*k,(.028*sin(f*1.31+1.)*boe-.02*boe)*k,(.02*boe+.03*cos(f*.87)*boe)*k);}`;
// Was dicht vor der Kamera steht, wird durchscheinend
export const durch = s => { s.uniforms.uNah = wind.uNah; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNah;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(uNah>0.){float dn=vViewPosition.z/uNah;if(dn<.8){float b=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(smoothstep(.6,.67,dn)<=b)discard;}}'); };
const verpflanze = (m, blatt) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, wind); durch(s);
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aWind;varying float vHell;${WIND}`).replace('#include <begin_vertex>', `vec3 transformed=position;
#ifdef USE_INSTANCING
vec3 o0=instanceMatrix[3].xyz;float gs=length(instanceMatrix[0].xyz);mat3 inM=mat3(instanceMatrix);
#else
vec3 o0=vec3(0.);float gs=1.;mat3 inM=mat3(1.);
#endif
vec3 we=wehe(o0+inM*position,aWind,max(length(position)*.55,1.2)*gs);transformed+=transpose(inM)*we/(gs*gs);vHell=.86+.28*fract(sin(dot(o0.xz,vec2(12.98,78.23)))*437.5);`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHell;uniform vec3 uTon;').replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb*=vHell${blatt ? '*uTon' : ''};`);
  if (blatt) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
{vec3 ld=directionalLights[0].direction;float gegen=pow(max(dot(normalize(-vViewPosition),-ld),0.),2.)*.5+max(-dot(normal,ld),0.)*.55;reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.15,.5)*directionalLights[0].color*gegen*.16;}
#endif`); }; m.customProgramCacheKey = () => 'natur' + (blatt ? 'B' : 'R'); return m; };
export async function naturMaterial() { return mats ||= (async () => { const [b, r, n] = await Promise.all([lade('assets/natur/blatt.webp', true), lade('assets/natur/rinde.webp', true, true), lade('assets/natur/rinde_n.webp', false, true)]);
  return { blatt: verpflanze(new THREE.MeshStandardMaterial({ name: 'blatt', map: b, alphaTest: .42, side: THREE.DoubleSide, roughness: .78, vertexColors: true, envMapIntensity: .7 }), 1), rinde: verpflanze(new THREE.MeshStandardMaterial({ name: 'rinde', map: r, normalMap: n, normalScale: new THREE.Vector2(1.2, 1.2), roughness: .95, vertexColors: true }), 0) }; })(); }
// Schatten müssen sich mitbewegen und die Blattform behalten
export const tiefe = b => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: b.map, alphaTest: b.alphaTest, side: THREE.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, wind); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aWind;${WIND}`).replace('#include <begin_vertex>', `vec3 transformed=position;
#ifdef USE_INSTANCING
vec3 o0=instanceMatrix[3].xyz;float gs=length(instanceMatrix[0].xyz);mat3 inM=mat3(instanceMatrix);transformed+=transpose(inM)*wehe(o0+inM*position,aWind,max(length(position)*.55,1.2)*gs)/(gs*gs);
#endif`); }; m.customProgramCacheKey = () => 'naturT'; return m; };
// Gepackte Koordinaten in Meter zurückrechnen, damit Wind und Instanzen mit echten Maßen arbeiten
export const richteGeo = o => { const g = o.geometry; if (g.userData.fertig) return g; o.updateWorldMatrix(true, false); for (const n of ['position', 'normal']) { const a = g.attributes[n], f = new Float32Array(a.count * 3), v = new THREE.Vector3(); for (let i = 0; i < a.count; i++) v.fromBufferAttribute(a, i).toArray(f, i * 3); g.setAttribute(n, new THREE.BufferAttribute(f, 3)); } g.applyMatrix4(o.matrixWorld); if (g.attributes.uv1) { g.setAttribute('aWind', g.attributes.uv1); g.deleteAttribute('uv1'); } g.userData.fertig = 1; return g; };
