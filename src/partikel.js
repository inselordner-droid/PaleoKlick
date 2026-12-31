import * as THREE from 'three';
const N = 320,
  ART = {
    staub: [0xa58f72, 0.34, 1.1, -0.05, 0.8],
    blase: [0xd8f6ff, 0.7, 2.2, -0.35, 0.25],
    stern: [0xffd45e, 1, 0.7, 0.4, 1.4],
    funke: [0xffe9a8, 1, 0.6, -0.1, 1],
    herz: [0xff8fa0, 1, 1.1, -0.5, 0.5],
    gischt: [0xf2f8f8, 0.75, 0.75, 1.15, 2.1],
    blatt: [0x7fb24a, 1, 1.1, 0.6, 0.8],
  };
export class Partikel {
  constructor() {
    const g = (this.g = new THREE.BufferGeometry());
    this.p = new Float32Array(N * 3);
    this.c = new Float32Array(N * 4);
    this.s = new Float32Array(N);
    this.d = Array.from({ length: N }, () => ({ l: 0 }));
    this.i = 0;
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    g.setAttribute('farbe', new THREE.BufferAttribute(this.c, 4));
    g.setAttribute('gr', new THREE.BufferAttribute(this.s, 1));
    this.obj = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          'attribute vec4 farbe;attribute float gr;varying vec4 f;void main(){f=farbe;vec4 m=modelViewMatrix*vec4(position,1.);float s=length(modelMatrix[0].xyz);gl_PointSize=clamp(gr*s*projectionMatrix[1][1]*900./-m.z,0.,160.);gl_Position=projectionMatrix*m;}',
        fragmentShader:
          'varying vec4 f;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.25,d);if(a*f.a<.01)discard;gl_FragColor=vec4(f.rgb,a*f.a);\n#include <colorspace_fragment>\n}',
      })
    );
    this.obj.frustumCulled = false;
    this.obj.renderOrder = 5;
  }
  weg() {
    this.g.dispose();
    this.obj.material.dispose();
  }
  puff(pos, art, n, g, boden = 0) {
    const [f, al, dauer, fall, wucht] = ART[art],
      c = new THREE.Color(f);
    for (let k = 0; k < n; k++) {
      const i = (this.i = (this.i + 1) % N),
        d = this.d[i],
        w = Math.random() * 6.28;
      d.l = d.m = dauer * (0.6 + Math.random() * 0.6);
      d.v = [Math.cos(w) * g * wucht * 2 * Math.random(), g * wucht * (1 + Math.random() * 2), Math.sin(w) * g * wucht * 2 * Math.random()];
      d.f = fall * g * 9;
      d.al = al;
      d.b = boden;
      d.g = g * (0.6 + Math.random() * 0.8) * (art === 'staub' ? 0.8 : 0.55);
      d.w = art === 'staub' ? 1.8 : 0;
      this.p.set([pos.x, pos.y, pos.z], i * 3);
      this.c.set([c.r, c.g, c.b, al], i * 4);
    }
  }
  update(dt) {
    for (let i = 0; i < N; i++) {
      const d = this.d[i];
      if (d.l <= 0) {
        if (this.s[i]) this.s[i] = 0;
        continue;
      }
      d.l -= dt;
      const u = Math.max(0, d.l / d.m);
      d.v[1] -= d.f * dt;
      for (let a = 0; a < 3; a++) this.p[i * 3 + a] += d.v[a] * dt;
      d.v[0] *= 0.97;
      d.v[2] *= 0.97;
      this.c[i * 4 + 3] = d.al * u;
      this.s[i] = d.g * (1 + d.w * (1 - u));
    }
    for (const a of ['position', 'farbe', 'gr']) this.g.attributes[a].needsUpdate = true;
  }
}
