// Der Bohrkern als Bühne: ein ausgestochenes Stück Erdboden mit den Gesteinsschichten der Zeit, oben bewachsen. Läuft das Tier, zieht der Boden unter ihm durch.
import * as THREE from 'three';
import { teil, bildTex, rau, RAUSCH, steinU, WELTEN } from './umgebung.js';
import { wind, naturMaterial, tiefe } from './natur.js';
const PI = Math.PI,
  st = (a, b, x) => {
    x = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
export async function baueKern({ era, farben, r, gasse, wasser, hoch }) {
  const W = wasser ? { grund: 'sand', ton: 0xa9b7a4 } : WELTEN[era].wasser ? WELTEN.devon : WELTEN[era],
    g = new THREE.Group(),
    T = r * 0.36,
    uW = { value: 0 };
  const zufall = (
    s => () =>
      (s = (s * 16807) % 2147483647) / 2147483647
  )(4711 + era.length * 97);
  const [bf, bn, M] = await Promise.all([
    bildTex(`assets/boden/${W.grund}_farbe.jpg`),
    bildTex(`assets/boden/${W.grund}_normal.jpg`, false),
    naturMaterial(),
  ]);
  const rand = w =>
    1 + (rau(Math.cos(w) * 2.2 + 5, Math.sin(w) * 2.2 + 5) - 0.5) * 0.07 + (rau(Math.cos(w) * 9 + 5, Math.sin(w) * 9 + 5) - 0.5) * 0.03;
  const dg = new THREE.RingGeometry(0, 1, 120, 26).rotateX(-PI / 2),
    p = dg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      d = Math.hypot(x, z),
      q = rand(Math.atan2(z, x));
    p.setXYZ(i, x * r * q, -st(0.9, 1, d) * r * 0.025, z * r * q);
  }
  dg.computeVertexNormals();
  const dm = new THREE.MeshStandardMaterial({ map: bf, normalMap: bn, color: W.ton, roughness: 1, envMapIntensity: 0.55 });
  dm.normalMapType = THREE.ObjectSpaceNormalMap;
  const U = {
    uW,
    uK: { value: r < 1 ? r * 1.1 : r < 8 ? 2.2 : 4 },
    uR: { value: r },
    uMoos: { value: new THREE.Color(W.moos || W.ton) },
    uMo: { value: W.moos ? 0.72 : 0 },
  };
  dm.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform float uW,uK,uR,uMo;uniform vec3 uMoos;${RAUSCH}`)
      .replace(
        '#include <map_fragment>',
        `vec2 q=vP.xz+vec2(0.,uW);vec3 t=mix(texture2D(map,q/uK).rgb,texture2D(map,mat2(.8,-.6,.6,.8)*q/(uK*2.7)).rgb,.4);t=mix(vec3(dot(t,vec3(.3,.6,.1))),t,.55);vec2 k=q/uR;float n=rau(k*2.3)*.6+rau(k*9.)*.4;diffuseColor.rgb*=t*(.75+.55*n);float mo=smoothstep(.36,.8,rau(k*2.6+9.)*.5+rau(k*11.)*.3+rau(k*37.)*.2+.25*smoothstep(.45,1.,length(vP.xz)/uR));diffuseColor.rgb=mix(diffuseColor.rgb,uMoos*(.3+t*1.3),mo*uMo);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        'vec3 nm=texture2D(normalMap,(vP.xz+vec2(0.,uW))/uK).xyz*2.-1.;normal=normalize(normal+mat3(viewMatrix)*vec3(nm.x,0.,-nm.y)*.7);'
      );
  };
  dm.customProgramCacheKey = () => 'kernboden';
  const boden = new THREE.Mesh(dg, dm);
  boden.receiveShadow = true;
  g.add(boden);
  // Mantel mit Gesteinsschichten in den Farben der Erdzeitalter
  const mg = new THREE.CylinderGeometry(1, 1, 1, 120, 24, true).translate(0, -0.5, 0),
    mp = mg.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i),
      z = mp.getZ(i),
      y = mp.getY(i),
      w = Math.atan2(z, x),
      q = rand(w) * (1 - 0.05 * y * y * 2 + (rau(w * 3 + 20, y * 7) - 0.5) * 0.035 * st(0, -0.15, y));
    mp.setXYZ(i, x * r * q, y * T * (1 + (rau(w * 2.5 + 30, 3) - 0.5) * 0.22) - r * 0.025, z * r * q);
  }
  mg.computeVertexNormals();
  const F = Array.from({ length: 6 }, (_, i) => new THREE.Color(farben[i % farben.length])),
    mm = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.5 }),
    Um = { uF: { value: F }, uT: { value: T }, uErde: { value: new THREE.Color(W.ton).multiplyScalar(0.42) } };
  mm.onBeforeCompile = s => {
    Object.assign(s.uniforms, Um);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform vec3 uF[6],uErde;uniform float uT;${RAUSCH}`)
      .replace(
        '#include <color_fragment>',
        `float y=-vP.y/uT;vec3 d3=normalize(vec3(vP.x,0.,vP.z));vec2 a=d3.xz*3.;float we=y+(rau(a*1.3+7.)-.5)*.12+(rau(a*5.)-.5)*.03;float l=(we-.13)/.87*6.;l+=sin(l*2.4)*.22;float k=floor(l);vec3 f=uF[int(clamp(k,0.,5.))];float kn=rau(a*14.+vec2(y*60.,y*31.)),fe=rau(vec2(we*70.,rau(a*3.)*2.));f=mix(vec3(dot(f,vec3(.3,.6,.1)))*vec3(1.02,.96,.86),f,.62)*(.5+.32*fe+.22*kn);f*=1.-.42*smoothstep(.09,.0,abs(fract(l)-.03));f=mix(uErde*(.55+.7*kn),f,smoothstep(.1,.15,we));f=mix(f,f*1.6+.04,smoothstep(.8,.86,rau(a*22.+vec2(y*90.,-y*70.)))*.6);diffuseColor.rgb=f*(1.-.35*smoothstep(.55,1.1,y));`
      );
  };
  mm.customProgramCacheKey = () => 'kernmantel';
  const mantel = new THREE.Mesh(mg, mm);
  mantel.receiveShadow = true;
  g.add(mantel);
  // Bewuchs in echter Größe; was höher als die halbe Scheibe wäre, passt nicht darauf
  steinU.uErde.value.set(W.ton);
  steinU.uMoos.value.set(W.moos || W.ton);
  steinU.uMo.value = W.moos ? 0.75 : 0.25;
  wind.uTon.value.setRGB(...(W.laub || [1, 1, 1]));
  wind.uWind.value = 1;
  const reihe = [];
  const wahl = wasser ? [] : [...W.busch, ...W.boden];
  const gib = async (id, n, art, gr) => {
    const m = await teil(id);
    if (art !== 'fels' && (m.h > r * 0.5 || m.b > r * 0.8)) return;
    const E = [];
    for (let i = 0; i < n; i++) {
      const x0 = art === 'fels' || m.h < r * 0.06 ? 0 : gasse,
        s = art === 'fels' ? (gr * (0.4 + zufall() * zufall() * 1.6)) / m.b : 0.7 + zufall() * 0.55,
        x = (zufall() < 0.5 ? -1 : 1) * (x0 + m.b * s * 0.3 + zufall() * Math.max(0, r * 0.96 - x0));
      E.push({ x, z: (zufall() * 2 - 1) * r, s, w: zufall() * 6.28 });
    }
    for (const t of m.T) {
      const im = new THREE.InstancedMesh(t.geo, t.mat, n);
      im.castShadow = im.receiveShadow = true;
      im.frustumCulled = false;
      if (t.blatt) im.customDepthMaterial = g.userData.tiefe ||= tiefe(M.blatt);
      g.add(im);
      reihe.push({ im, E });
    }
  };
  const summe = wahl.reduce((a, b) => a + b[1], 0) || 1,
    viel = r < 1 ? 26 : r < 8 ? 44 : 80;
  await Promise.all([
    ...wahl.map(([id, n]) => gib(id, Math.max(2, Math.round((viel * n) / summe)), 'pflanze')),
    ...[1, 2, 3].map(i => gib('fels' + i, wasser ? 12 : 8, 'fels', r * 0.05)),
  ]);
  if (wasser) {
    const wm = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uZ: wind.uZ },
      vertexShader:
        'varying vec3 n,v,p;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-m.xyz;p=position;gl_Position=projectionMatrix*m;}',
      fragmentShader:
        'varying vec3 n,v,p;uniform float uZ;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.2);gl_FragColor=vec4(mix(vec3(.30,.62,.68),vec3(.86,.97,.97),f),.10+.42*f);\n#include <colorspace_fragment>\n}',
    });
    g.add(
      new THREE.Mesh(new THREE.CylinderGeometry(r * 0.985, r * 0.985, hoch, 96, 1, true).translate(0, hoch / 2, 0), wm),
      new THREE.Mesh(
        new THREE.CircleGeometry(r * 0.985, 80).rotateX(-PI / 2).translate(0, hoch, 0),
        new THREE.MeshStandardMaterial({
          color: 0xbfe6e6,
          transparent: true,
          opacity: 0.2,
          roughness: 0.1,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      )
    );
  }
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    pv = new THREE.Vector3(),
    sv = new THREE.Vector3();
  let alt = null;
  g.userData.zieh = weg => {
    if (weg === alt) return;
    alt = weg;
    uW.value = weg;
    for (const { im, E } of reihe) {
      E.forEach((e, i) => {
        const z = ((((e.z - weg + r) % (2 * r)) + 2 * r) % (2 * r)) - r,
          d = Math.hypot(e.x, z) / r,
          s = e.s * (1 - st(0.84, 0.97, d)) || 1e-5;
        im.setMatrixAt(i, m4.compose(pv.set(e.x, -0.004 * r, z), q.setFromAxisAngle(up, e.w), sv.setScalar(Math.max(s, 1e-5))));
      });
      im.instanceMatrix.needsUpdate = true;
    }
  };
  g.userData.zieh(0);
  return g;
}
