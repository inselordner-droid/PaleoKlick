// AR: 1. WebXR (Android), 2. 8th Wall (iPad/iPhone), 3. Kamera + Bewegungssensor
import * as THREE from 'three';
const Q = new URLSearchParams(location.search),
  mobil = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export async function arArt() {
  const z = Q.get('ar');
  if (z) return z;
  if (!isSecureContext || !navigator.mediaDevices) return null;
  if (navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar').catch(() => false))) return 'webxr';
  return mobil ? 'slam' : null;
}
export const arGrund = () =>
  mobil && !isSecureContext
    ? 'AR braucht eine sichere Adresse (https). Du siehst das Tier jetzt in 3D.'
    : 'AR geht nur auf Tablet oder Handy mit Kamera. Du siehst das Tier jetzt in 3D.';
const erlaubnis = () =>
  window.DeviceMotionEvent?.requestPermission
    ? Promise.all([DeviceMotionEvent.requestPermission(), window.DeviceOrientationEvent?.requestPermission?.()]).catch(() => null)
    : Promise.resolve();
const frist = (p, ms) => Promise.race([p, new Promise((_, n) => setTimeout(() => n(Error('Zeit abgelaufen')), ms))]);

export async function starteAR(art, B) {
  // B: Bühne mit szene, kamera, jedesBild(dt), setzeAn(x,y,z)
  const rechte = art === 'webxr' ? null : erlaubnis();
  if (art === 'webxr') return webxr(B);
  await rechte;
  if (art === 'slam')
    try {
      return await slam(B);
    } catch (e) {
      console.warn('8th Wall nicht verfügbar:', e.message || e);
    }
  return kamera(B);
}

async function webxr(B) {
  const r = B.renderer,
    s = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['dom-overlay', 'local-floor'],
      domOverlay: { root: document.body },
    });
  r.xr.enabled = true;
  r.xr.setReferenceSpaceType('local');
  await r.xr.setSession(s);
  const sicht = await s.requestReferenceSpace('viewer'),
    quelle = await s.requestHitTestSource({ space: sicht });
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.1, 0.13, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x2db49b })
  );
  ring.visible = false;
  B.szene.add(ring);
  let gesetzt = false;
  B.wurzel.visible = false;
  B.melde('Zeig mit dem Gerät auf den Boden und tippe auf den Ring');
  const ui = e => {
    if (e.target.closest?.('button,.leiste')) e.preventDefault();
  };
  document.addEventListener('beforexrselect', ui);
  const uhr = new THREE.Clock();
  r.setAnimationLoop((_, f) => {
    if (f) {
      const h = f.getHitTestResults(quelle)[0];
      if (h && !gesetzt) {
        const p = h.getPose(r.xr.getReferenceSpace()).transform.position;
        ring.position.set(p.x, p.y, p.z);
        ring.visible = true;
      }
    }
    B.jedesBild(uhr.getDelta());
    r.render(B.szene, B.kamera);
  });
  s.addEventListener('select', e => {
    if (!gesetzt) {
      if (!ring.visible) return;
      gesetzt = true;
      ring.visible = false;
      B.wurzel.visible = true;
      B.setzeAn(ring.position.x, ring.position.y, ring.position.z);
      return;
    }
    const p = e.frame.getPose(e.inputSource.targetRaySpace, r.xr.getReferenceSpace())?.transform;
    if (!p) return;
    const o = new THREE.Vector3(p.position.x, p.position.y, p.position.z),
      d = new THREE.Vector3(0, 0, -1).applyQuaternion(
        new THREE.Quaternion(p.orientation.x, p.orientation.y, p.orientation.z, p.orientation.w)
      );
    B.strahl(new THREE.Ray(o, d));
  });
  let aus = false;
  const ende = async () => {
    if (aus) return;
    aus = true;
    document.removeEventListener('beforexrselect', ui);
    ring.removeFromParent();
    r.setAnimationLoop(null);
    r.xr.enabled = false;
    B.wurzel.visible = true;
    try {
      await s.end();
    } catch {}
    B.arZuende?.();
  };
  s.addEventListener('end', ende);
  return {
    art: 'webxr',
    ende,
    neu() {
      gesetzt = false;
      B.wurzel.visible = false;
    },
    foto: null,
  };
}

let xrDa;
const ladeXR = () =>
  (xrDa ||= new Promise((ok, n) => {
    if (window.XR8) return ok(window.XR8);
    window.addEventListener('xrloaded', () => ok(window.XR8), { once: true });
    const s = document.createElement('script');
    s.src = 'assets/xr/xr.js';
    s.async = true;
    s.dataset.preloadChunks = 'slam';
    s.onerror = () => {
      xrDa = null;
      n(Error('xr.js fehlt'));
    };
    document.head.append(s);
  }));
async function slam(B) {
  const XR8 = await frist(ladeXR(), 25000);
  await frist(XR8.loadChunk('slam'), 25000);
  const cv = document.createElement('canvas');
  cv.id = 'ar';
  const mass = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(innerWidth * d);
    cv.height = Math.round(innerHeight * d);
  };
  mass();
  addEventListener('resize', mass);
  document.body.prepend(cv);
  let r,
    bild = null,
    fertig,
    kaputt;
  const start = new Promise((ok, n) => {
    fertig = ok;
    kaputt = n;
  });
  const K = B.kamera,
    uhr = new THREE.Clock();
  const cam = () => ({
    cam: { pixelRectWidth: cv.width, pixelRectHeight: cv.height, nearClipPlane: 0.02, farClipPlane: 400 },
    origin: K.position,
    facing: K.quaternion,
  });
  const modul = {
    name: 'paleoklick',
    onStart: ({ canvas, GLctx }) => {
      r = new THREE.WebGLRenderer({ canvas, context: GLctx, alpha: false, antialias: true });
      r.autoClear = false;
      r.setSize(canvas.width, canvas.height, false);
      B.richteRenderer(r);
      K.position.set(0, 1.4, 0);
      K.quaternion.identity();
      XR8.XrController.updateCameraProjectionMatrix(cam());
      fertig();
    },
    onCanvasSizeChange: ({ canvasWidth, canvasHeight }) => {
      r?.setSize(canvasWidth, canvasHeight, false);
      XR8.XrController.updateCameraProjectionMatrix(cam());
    },
    onUpdate: ({ processCpuResult: p }) => {
      const e = p.reality;
      if (!e || !r) return;
      const { rotation: q, position: o, intrinsics: I } = e;
      if (I) {
        K.projectionMatrix.fromArray(I);
        K.projectionMatrixInverse.copy(K.projectionMatrix).invert();
      }
      if (q) K.quaternion.set(q.x, q.y, q.z, q.w);
      if (o) K.position.set(o.x, o.y, o.z);
      K.updateMatrixWorld(true);
    },
    onRender: () => {
      if (!r) return;
      B.jedesBild(uhr.getDelta());
      r.clearDepth();
      r.render(B.szene, K);
      if (bild) {
        cv.toBlob(bild, 'image/jpeg', 0.92);
        bild = null;
      }
    },
    onCameraStatusChange: ({ status }) => {
      if (status === 'failed') kaputt(Error('Kamera nicht erlaubt'));
    },
    onException: e => kaputt(e),
  };
  const ende = () => {
    removeEventListener('resize', mass);
    try {
      XR8.stop();
      XR8.clearCameraPipelineModules();
    } catch {}
    r?.dispose();
    cv.remove();
    B.richteRenderer(null);
  };
  try {
    XR8.XrController.configure({ disableWorldTracking: Q.get('ar') === 'slam' && !mobil, scale: 'responsive' });
    XR8.addCameraPipelineModules([XR8.GlTextureRenderer.pipelineModule(), XR8.XrController.pipelineModule(), modul]);
    XR8.run({ canvas: cv, allowedDevices: mobil ? XR8.XrConfig.device().MOBILE : XR8.XrConfig.device().ANY });
    await frist(start, 20000);
  } catch (e) {
    ende();
    throw e;
  }
  return {
    art: 'slam',
    ende,
    canvas: cv,
    neu() {
      XR8.XrController.recenter();
    },
    foto: () => new Promise(ok => (bild = ok)),
  };
}

async function kamera(B) {
  const v = document.createElement('video');
  v.id = 'ar';
  v.playsInline = v.muted = v.autoplay = true;
  const strom = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } },
    audio: false,
  });
  v.srcObject = strom;
  document.body.prepend(v);
  await v.play();
  const r = B.renderer,
    K = B.kamera,
    e = new THREE.Euler(),
    q0 = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2),
    z = new THREE.Vector3(0, 0, 1),
    q1 = new THREE.Quaternion();
  let nord = null;
  K.position.set(0, 1.4, 0);
  K.rotation.set(-0.2, 0, 0);
  K.fov = 60;
  K.near = 0.02;
  K.far = 400;
  K.updateProjectionMatrix();
  document.body.classList.add('ar-video');
  const dreh = o => {
    if (o.alpha == null) return;
    const g = Math.PI / 180;
    if (nord === null) nord = o.alpha;
    e.set(o.beta * g, (o.alpha - nord) * g, -o.gamma * g, 'YXZ');
    K.quaternion
      .setFromEuler(e)
      .multiply(q0)
      .multiply(q1.setFromAxisAngle(z, -(screen.orientation?.angle ?? window.orientation ?? 0) * g));
  };
  addEventListener('deviceorientation', dreh);
  const uhr = new THREE.Clock();
  r.setAnimationLoop(() => {
    B.jedesBild(uhr.getDelta());
    r.render(B.szene, K);
  });
  return {
    art: 'kamera',
    ende() {
      r.setAnimationLoop(null);
      removeEventListener('deviceorientation', dreh);
      strom.getTracks().forEach(t => t.stop());
      v.remove();
      document.body.classList.remove('ar-video');
    },
    neu() {
      nord = null;
    },
    foto: async () => {
      r.render(B.szene, K);
      const c = document.createElement('canvas'),
        k = r.domElement;
      c.width = k.width;
      c.height = k.height;
      const x = c.getContext('2d'),
        s = Math.max(c.width / v.videoWidth, c.height / v.videoHeight);
      x.drawImage(v, (c.width - v.videoWidth * s) / 2, (c.height - v.videoHeight * s) / 2, v.videoWidth * s, v.videoHeight * s);
      x.drawImage(k, 0, 0);
      return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.92));
    },
  };
}
