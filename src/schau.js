// Nur für Tests: Pflanzen nebeneinander. window.zeige(['farn1',…])
import * as THREE from 'three';
import { glb } from './laden.js';
import { futterModell, ladeFutter, futterMass } from './futter.js';
import { naturMaterial, richteGeo, wind } from './natur.js';
window.zeige = async (ids, ordner = 'assets/pflanzen') => {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(innerWidth, innerHeight);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.shadowMap.enabled = true;
  document.body.replaceChildren(r.domElement);
  r.setScissorTest(true);
  const M = await naturMaterial(),
    n = ids.length,
    sp = Math.ceil(Math.sqrt(n * 1.6)),
    ze = Math.ceil(n / sp),
    w = innerWidth / sp,
    h = innerHeight / ze;
  wind.uZ.value = 3;
  for (let i = 0; i < n; i++) {
    const s = new THREE.Scene();
    s.background = new THREE.Color(0xc9d2cf);
    let g;
    if (ordner === 'futter') {
      await ladeFutter();
      futterMass(1);
      g = futterModell(ids[i]);
    } else g = (await glb(`${ordner}/${ids[i]}.glb`)).scene.clone();
    g.updateMatrixWorld(true);
    g.traverse(o => {
      if (o.isMesh && ordner !== 'futter') {
        if (M[o.material.name]) {
          o.material = M[o.material.name];
          richteGeo(o);
        } else richteGeo(o);
        o.matrixAutoUpdate = false;
        o.matrix.identity();
        o.parent.matrix.identity();
        o.position.set(0, 0, 0);
        o.quaternion.identity();
        o.scale.setScalar(1);
        o.castShadow = o.receiveShadow = true;
      }
    });
    s.add(g);
    const b = new THREE.Box3().setFromObject(g),
      c = b.getCenter(new THREE.Vector3()),
      z = b.getSize(new THREE.Vector3()),
      d = Math.max(z.x, z.y, z.z);
    s.add(new THREE.HemisphereLight(0xdfeaff, 0x8a7a5c, 1.3));
    const l = new THREE.DirectionalLight(0xfff1d6, 3);
    l.position.set(c.x + d, c.y + d * 1.6, c.z + d * 0.8);
    l.target.position.copy(c);
    l.castShadow = true;
    const q = l.shadow.camera;
    q.left = q.bottom = -d;
    q.right = q.top = d;
    q.far = d * 5;
    l.shadow.mapSize.set(1024, 1024);
    l.shadow.normalBias = d * 0.003;
    s.add(l, l.target);
    const bo = new THREE.Mesh(
      new THREE.CircleGeometry(d * 2, 40).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x9a8a6c })
    );
    bo.receiveShadow = true;
    s.add(bo);
    const k = new THREE.PerspectiveCamera(30, w / h, d * 0.01, d * 20);
    k.position.set(c.x + d * 1.1, c.y + d * 0.45, c.z + d * 1.75);
    k.lookAt(c);
    r.setViewport((i % sp) * w, innerHeight - (Math.floor(i / sp) + 1) * h, w, h);
    r.setScissor((i % sp) * w, innerHeight - (Math.floor(i / sp) + 1) * h, w, h);
    r.render(s, k);
  }
  return r.info.render.calls;
};
window.futterbild = async f => {
  await ladeFutter();
  futterMass(1);
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(640, 640);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const s = new THREE.Scene(),
    g = futterModell(f);
  s.add(g);
  if (f === 'fisch') g.rotation.y = Math.PI * 1.5;
  g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g),
    c = b.getCenter(new THREE.Vector3());
  s.add(new THREE.HemisphereLight(0xffffff, 0xb8a88c, 2.2));
  const l = new THREE.DirectionalLight(0xfff1d6, 3);
  l.position.set(0.6, 2, 1.6);
  s.add(l);
  const k = new THREE.PerspectiveCamera(24, 1, 0.01, 20);
  k.position.set(c.x + 0.25, c.y + (f === 'pflanze' ? 1.5 : 0.7), c.z + 2.5);
  k.lookAt(c);
  r.render(s, k);
  const o = document.createElement('canvas');
  o.width = o.height = 240;
  const x = o.getContext('2d');
  x.imageSmoothingQuality = 'high';
  const t = document.createElement('canvas');
  t.width = t.height = 640;
  const y = t.getContext('2d', { willReadFrequently: true });
  y.drawImage(r.domElement, 0, 0);
  const d = y.getImageData(0, 0, 640, 640).data;
  let a = 640,
    e = 0,
    m = 640,
    n = 0;
  for (let j = 0; j < 640; j++)
    for (let i = 0; i < 640; i++)
      if (d[(j * 640 + i) * 4 + 3] > 40) {
        a = Math.min(a, i);
        e = Math.max(e, i);
        m = Math.min(m, j);
        n = Math.max(n, j);
      }
  const q = Math.max(e - a, n - m) * 1.04;
  x.drawImage(t, (a + e) / 2 - q / 2, (m + n) / 2 - q / 2, q, q, 0, 0, 240, 240);
  return o.toDataURL('image/webp', 0.9);
};
