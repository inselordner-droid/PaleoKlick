// Futter und Speer: Keule mit Muskelfasern und Fett, Bündel aus echten Wedeln, Fisch mit Schuppen. Einheit: 1 = Länge des Futters
import * as THREE from 'three';
import { pflanzenModell } from './laden.js';
import { naturMaterial, richteGeo } from './natur.js';
const RAU =
  'float hq(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}float r3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hq(i),hq(i+vec3(1,0,0)),f.x),mix(hq(i+vec3(0,1,0)),hq(i+vec3(1,1,0)),f.x),f.y),mix(mix(hq(i+vec3(0,0,1)),hq(i+vec3(1,0,1)),f.x),mix(hq(i+vec3(0,1,1)),hq(i+vec3(1,1,1)),f.x),f.y),f.z);}';
// Oberflächen werden im Shader berechnet: farbe(p,uv,…) liefert Farbe, Rauheit und Höhe für feines Relief
const haut = (name, rechnung, o = {}) => {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, ...o });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vO;varying vec2 vU2;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;vU2=uv;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vO;varying vec2 vU2;${RAU}\nvoid fa(vec3 p,vec2 u,out vec3 c,out float r,out float h){${rechnung}}`
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 fc;float fr,fh;fa(vO,vU2,fc,fr,fh);diffuseColor.rgb=fc;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=fr;')
      .replace(
        '#include <normal_fragment_maps>',
        'vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition);vec3 R1=cross(q1,normal),R2=cross(normal,q0);float dt=dot(q0,R1);vec3 nc;float nr,hx,hy;fa(vO+dFdx(vO),vU2+dFdx(vU2),nc,nr,hx);fa(vO+dFdy(vO),vU2+dFdy(vU2),nc,nr,hy);vec3 gr=sign(dt)*((hx-fh)*R1+(hy-fh)*R2);float ma=length(vec3(modelMatrixSkala));normal=normalize(abs(dt)*normal-gr*ma);'
      )
      .replace('modelMatrixSkala', 'uSk');
    s.fragmentShader = s.fragmentShader.replace('uniform vec3 diffuse;', 'uniform vec3 diffuse;uniform float uSk;');
    s.uniforms.uSk = m.userData.sk ||= { value: 0.3 };
  };
  m.customProgramCacheKey = () => 'futter-' + name;
  return m;
};
const FL = `float w=atan(p.y,p.z);float fas=r3(vec3(p.x*5.,w*16.+p.x*3.,length(p.yz)*10.))*.6+r3(vec3(p.x*13.,w*42.,3.))*.4;float ma=r3(vec3(p.x*7.+2.,w*4.,length(p.yz)*9.));float gr=r3(p*5.);c=mix(vec3(.085,.012,.011),vec3(.27,.05,.038),fas*.75+gr*.3);`;
const M = {
  fleisch: haut(
    'fleisch',
    FL +
      `float ad=smoothstep(.035,.0,abs(ma-.5))*smoothstep(.35,.7,gr);float fett=smoothstep(.56,.74,r3(vec3(p.x*3.4+7.,w*2.1,1.))+(-p.y)*.35);c=mix(c,vec3(.55,.32,.24),ad*.6);c=mix(c,vec3(.60,.42,.29)*(.75+.35*fas),fett*.8);r=mix(.3,.42,fett)+fas*.12;h=(fas*.005+gr*.014+fett*.008);`
  ),
  schnitt: haut(
    'schnitt',
    `float d=length(p.yz);float w=atan(p.y,p.z);float gr=r3(p*vec3(1.,16.,16.));float ad=smoothstep(.05,0.,abs(r3(p*vec3(1.,11.,11.)+4.)-.5));c=mix(vec3(.24,.018,.016),vec3(.5,.07,.05),gr);c=mix(c,vec3(.8,.55,.42),ad*.7*smoothstep(.07,.13,d));float rand=smoothstep(.215,.25,d+.02*sin(w*5.));c=mix(c,vec3(.82,.62,.47),rand);c=mix(c,vec3(.85,.76,.6),smoothstep(.074,.066,d));c=mix(c,vec3(.36,.07,.05)*(.7+gr*.6),smoothstep(.044,.036,d));r=.3+gr*.15;h=gr*.014+ad*.006;`
  ),
  knochen: haut(
    'knochen',
    `float n=r3(p*vec3(6.,22.,22.));float b=r3(p*9.);c=mix(vec3(.80,.70,.54),vec3(.62,.44,.32),n*.55);c=mix(c,vec3(.42,.10,.07),smoothstep(.5,.85,b)*.6*smoothstep(.95,.6,abs(p.x)));r=.45+n*.15;h=n*.008;`
  ),
  fisch: haut(
    'fisch',
    `float t=u.y;float ruecken=smoothstep(.10,.34,t);vec2 g=vec2(u.x*46.,t*30.);g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g)-vec2(.0,.5);float sch=smoothstep(.62,.5,length(f*vec2(.75,1.)));float schm=sch*smoothstep(.2,.25,u.x)*smoothstep(.97,.9,u.x);float n=r3(p*vec3(9.,9.,14.));vec3 bauch=vec3(.66,.67,.62),seite=vec3(.36,.42,.42),oben=vec3(.045,.075,.07);c=mix(oben,seite,smoothstep(.12,.42,t));c=mix(c,bauch,smoothstep(.45,.8,t));c*=.82+.3*schm+.2*(n-.5);c=mix(c,oben*1.6,smoothstep(.62,.72,r3(p*17.))*smoothstep(.6,.3,t)*.7);c+=vec3(.05,.015,.03)*smoothstep(.09,.0,abs(t-.5))*smoothstep(.2,.4,u.x);float ki=smoothstep(.012,0.,abs(u.x-.215-.05*sin(t*3.14)));c*=1.-.65*ki*smoothstep(.12,.25,t);float ma=smoothstep(.012,0.,abs(t-.56-u.x*.5))*smoothstep(.075,.05,u.x);c*=1.-.7*ma;r=mix(.24,.36,n);h=schm*.0035-ki*.006;`,
    { metalness: 0.15 }
  ),
  flosse: haut('flosse', `float s=sin(u.x*70.+u.y*4.);c=mix(vec3(.10,.12,.10),vec3(.34,.33,.25),.5+.5*s);c*=.7+.5*u.y;r=.42;h=s*.002;`, {
    side: THREE.DoubleSide,
  }),
  auge: new THREE.MeshStandardMaterial({ color: 0x0a0a08, roughness: 0.08 }),
  iris: new THREE.MeshStandardMaterial({ color: 0xb89a4c, roughness: 0.25, metalness: 0.4 }),
  holz: new THREE.MeshStandardMaterial({ color: 0x7a5533, roughness: 0.7 }),
  stein: new THREE.MeshStandardMaterial({ color: 0x6a7076, roughness: 0.4 }),
  sehne: new THREE.MeshStandardMaterial({ color: 0xc9a876, roughness: 0.7 }),
};
const mesh = (g, m, x = 0, y = 0, z = 0, r = [0, 0, 0], s = [1, 1, 1]) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.rotation.set(...r);
  o.scale.set(...s);
  o.castShadow = o.receiveShadow = true;
  return o;
};
// Fläche aus Ringen: ring(u) → {x, mitte, ry, rz, form(w)}
function schlauch(nu, nv, fn) {
  const P = [],
    U = [],
    I = [];
  for (let i = 0; i <= nu; i++)
    for (let k = 0; k <= nv; k++) {
      const u = i / nu,
        v = k / nv;
      P.push(...fn(u, v));
      U.push(u, v <= 0.5 ? v * 2 : 2 - v * 2);
      if (i < nu && k < nv) {
        const a = i * (nv + 1) + k;
        I.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let i = 0; i <= nu; i++) {
    const a = i * (nv + 1),
      b = a + nv,
      x = N.getX(a) + N.getX(b),
      y = N.getY(a) + N.getY(b),
      z = N.getZ(a) + N.getZ(b),
      l = Math.hypot(x, y, z) || 1;
    N.setXYZ(a, x / l, y / l, z / l);
    N.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}
const kurve = (T, u) => {
  for (let i = 1; i < T.length; i++)
    if (u <= T[i][0]) {
      let t = (u - T[i - 1][0]) / (T[i][0] - T[i - 1][0]);
      t = t * t * (3 - 2 * t);
      return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * t;
    }
  return T.at(-1)[1];
};
const lager = {},
  bau = {
    fleisch() {
      const g = new THREE.Group(),
        PI2 = Math.PI * 2; // Keule: dicker Muskel mit Schnittfläche, Knochen ragt heraus
      const rad = (u, w) =>
        kurve(
          [
            [0, 0.235],
            [0.12, 0.262],
            [0.38, 0.25],
            [0.62, 0.17],
            [0.82, 0.085],
            [1, 0.042],
          ],
          u
        ) *
        (1 + 0.1 * Math.sin(w * 2 + 0.6 + u * 1.5) + 0.06 * Math.sin(w * 3 + u * 5) + 0.03 * Math.sin(w * 7 + u * 11));
      g.add(
        mesh(
          schlauch(56, 56, (u, v) => {
            const w = v * PI2,
              r = rad(u, w);
            return [-0.36 + u * 0.72, Math.cos(w) * r * 0.86 + 0.03 * Math.sin(u * 3), Math.sin(w) * r];
          }),
          M.fleisch
        )
      );
      g.add(
        mesh(
          schlauch(8, 56, (u, v) => {
            const w = v * PI2,
              r = rad(0, w) * u;
            return [-0.36 - 0.018 * Math.sin(u * Math.PI) + 0.012 * (1 - u), Math.cos(w) * r * 0.86, Math.sin(w) * r];
          }),
          Object.assign(M.schnitt, { side: THREE.DoubleSide })
        )
      );
      g.add(
        mesh(
          schlauch(22, 16, (u, v) => {
            const w = v * PI2,
              r =
                kurve(
                  [
                    [0, 0.036],
                    [0.55, 0.033],
                    [0.72, 0.042],
                    [0.86, 0.068],
                    [0.95, 0.06],
                    [1, 0.004],
                  ],
                  u
                ) *
                (1 + (u > 0.74 ? 0.22 * Math.cos(w * 2) : 0));
            return [0.28 + u * 0.3, Math.cos(w) * r, Math.sin(w) * r];
          }),
          M.knochen
        )
      );
      return g;
    },
    fisch() {
      const g = new THREE.Group(),
        PI2 = Math.PI * 2,
        ob = u =>
          kurve(
            [
              [0, 0.012],
              [0.08, 0.058],
              [0.22, 0.098],
              [0.4, 0.118],
              [0.62, 0.088],
              [0.85, 0.036],
              [1, 0.03],
            ],
            u
          ),
        un = u =>
          kurve(
            [
              [0, 0.012],
              [0.08, 0.05],
              [0.22, 0.09],
              [0.42, 0.112],
              [0.62, 0.082],
              [0.85, 0.032],
              [1, 0.028],
            ],
            u
          ),
        br = u =>
          kurve(
            [
              [0, 0.01],
              [0.08, 0.042],
              [0.22, 0.068],
              [0.4, 0.066],
              [0.62, 0.046],
              [0.85, 0.016],
              [1, 0.006],
            ],
            u
          ); // Kopf bei +z
      g.add(
        mesh(
          schlauch(40, 28, (u, v) => {
            const w = v * PI2,
              c = Math.cos(w),
              s = Math.sin(w);
            return [Math.sign(s) * Math.pow(Math.abs(s), 0.85) * br(u), c > 0 ? c * ob(u) : c * un(u), 0.44 - u * 0.78];
          }),
          M.fisch
        )
      );
      const fl = (P, n = 10) => {
        const p = [],
          U = [],
          I = [];
        for (let i = 0; i <= n; i++) {
          const t = i / n,
            a = P(t, 0),
            b = P(t, 1);
          for (let k = 0; k <= 3; k++) {
            const q = k / 3;
            p.push(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q);
            U.push(t, q);
            if (i < n && k < 3) {
              const e = i * 4 + k;
              I.push(e, e + 1, e + 4, e + 1, e + 5, e + 4);
            }
          }
        }
        const G = new THREE.BufferGeometry();
        G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
        G.setIndex(I);
        G.computeVertexNormals();
        return mesh(G, M.flosse);
      };
      g.add(
        fl((t, q) => {
          const y = (t - 0.5) * 2;
          return q ? [0, y * 0.15, -0.52 + 0.075 * (1 - Math.abs(y))] : [0, y * 0.028, -0.32];
        }, 14)
      );
      g.add(
        fl((t, q) => {
          const u = 0.36 + t * 0.24;
          return [0, ob(u) - 0.006 + (q ? 0.07 * Math.sin(Math.PI * Math.pow(t, 0.55)) : 0), 0.44 - u * 0.78 - (q ? 0.035 : 0)];
        })
      );
      g.add(
        fl((t, q) => {
          const u = 0.66 + t * 0.13;
          return [0, -un(u) + 0.005 - (q ? 0.05 * Math.sin(Math.PI * Math.pow(t, 0.6)) : 0), 0.44 - u * 0.78 - (q ? 0.03 : 0)];
        })
      );
      for (const x of [-1, 1]) {
        g.add(
          fl((t, q) => [x * (q ? 0.1 : 0.062), -0.045 - t * 0.02 - (q ? 0.035 * (1 - t) : 0), 0.24 - (q ? 0.1 + t * 0.02 : t * 0.01)], 6)
        );
        g.add(mesh(new THREE.SphereGeometry(0.0165, 14, 10), M.iris, x * 0.0415, 0.022, 0.365, [0, 0, 0], [0.45, 1, 1]));
        g.add(mesh(new THREE.SphereGeometry(0.0095, 12, 8), M.auge, x * 0.0468, 0.022, 0.366, [0, 0, 0], [0.45, 1, 1]));
      }
      return g;
    },
  };
export async function ladeFutter() {
  if (lager.pflanze) return;
  const s = await pflanzenModell('futterbund'),
    N = await naturMaterial(),
    g = new THREE.Group(),
    L = [];
  s.updateMatrixWorld(true);
  s.traverse(o => o.isMesh && L.push(o));
  for (const o of L) {
    const m = new THREE.Mesh(richteGeo(o), N[o.material.name]);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  lager.pflanze = g;
}
export const futterModell = a => {
  const o = (lager[a] ||= bau[a]()).clone();
  return o;
};
export const futterMass = g => {
  for (const m of Object.values(M)) if (m.userData.sk) m.userData.sk.value = g;
}; // Relief richtet sich nach der Größe
export function speerModell() {
  lager.speer ||= (() => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.014, 0.017, 1.9, 7), M.holz, 0, 0, 0.15, [Math.PI / 2, 0, 0]));
    g.add(mesh(new THREE.ConeGeometry(0.034, 0.2, 5), M.stein, 0, 0, 1.2, [Math.PI / 2, 0, 0], [1, 1, 0.45]));
    g.add(mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.09, 7), M.sehne, 0, 0, 1.07, [Math.PI / 2, 0, 0]));
    return g;
  })();
  return lager.speer.clone();
}
