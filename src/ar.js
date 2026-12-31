// AR: 1. WebXR (Android), 2. 8th Wall (iPad/iPhone), 3. Kamera + Bewegungssensor
import * as THREE from 'three';
import { Ruhe } from './ruhe.js';
const Q = new URLSearchParams(location.search),
  mobil = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export async function arArt() {
  const z = Q.get('ar');
  if (z) return z;
  if (!isSecureContext || !navigator.mediaDevices) return null;
  if (navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar').catch(() => false))) return 'webxr';
  return mobil ? 'slam' : null;
}
// Warum geht es hier nicht? 'https' | 'rechner'
export const arGrund = () => (mobil && !isSecureContext ? 'https' : 'rechner');
// Muss direkt im Fingertipp aufgerufen werden, sonst lehnt das iPad die Sensoren ab
export const arErlaubnis = () =>
  window.DeviceMotionEvent?.requestPermission
    ? Promise.all([DeviceMotionEvent.requestPermission(), window.DeviceOrientationEvent?.requestPermission?.()]).then(
        l => l.every(x => x !== 'denied'),
        () => false
      )
    : Promise.resolve(true);
const frist = (p, ms) => Promise.race([p, new Promise((_, n) => setTimeout(() => n(Error('Zeit abgelaufen')), ms))]);

// B: Bühne mit szene, kamera, jedesBild(dt) und ziele(punkt|null): dorthin zeigt das Gerät gerade
export async function starteAR(art, B, rechte = arErlaubnis()) {
  if (art === 'webxr') return webxr(B);
  const sensor = await rechte;
  if (art === 'slam' && sensor)
    try {
      return await slam(B);
    } catch (e) {
      console.warn('8th Wall nicht verfügbar:', e.message || e);
      if (/erlaubt/.test(e.message)) throw e;
    }
  return Object.assign(await kamera(B), { sensor });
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
  // Alle Berührungen laufen über die Griff-Fläche der App, nicht über XR
  const ui = e => e.preventDefault();
  document.addEventListener('beforexrselect', ui);
  const uhr = new THREE.Clock(),
    punkt = new THREE.Vector3();
  let ohne = 0;
  r.setAnimationLoop((_, f) => {
    const dt = uhr.getDelta(),
      p = f?.getHitTestResults(quelle)[0]?.getPose(r.xr.getReferenceSpace())?.transform.position;
    ohne = p ? 0 : ohne + dt;
    // Findet das Gerät keinen Boden, wird er 1,3 m unter der Startstelle angenommen
    B.ziele(p ? punkt.set(p.x, p.y, p.z) : null, ohne > 5 ? -1.3 : null);
    B.jedesBild(dt);
    r.render(B.szene, B.kamera);
    B.fertig?.(r.domElement);
  });
  let aus = false;
  const ende = async () => {
    if (aus) return;
    aus = true;
    document.removeEventListener('beforexrselect', ui);
    r.setAnimationLoop(null);
    r.xr.enabled = false;
    try {
      await s.end();
    } catch {}
    B.arZuende?.();
  };
  s.addEventListener('end', ende);
  return { art: 'webxr', ende, foto: null };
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
    // zwei Millionen Bildpunkte reichen für ein scharfes Bild und halten den Speicher klein
    const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.2e6 / (innerWidth * innerHeight)));
    cv.width = Math.round(innerWidth * d);
    cv.height = Math.round(innerHeight * d);
  };
  mass();
  addEventListener('resize', mass);
  document.body.prepend(cv);
  let r,
    spur = false,
    wartet = 0,
    bild = null,
    fertig,
    kaputt;
  const start = new Promise((ok, n) => {
    fertig = ok;
    kaputt = n;
  });
  const K = B.kamera,
    uhr = new THREE.Clock(),
    // Das Kamerabild gehört genau zu dieser Lage: nur das feine Rauschen wegnehmen, höchstens etwa zwei Bildpunkte weit
    ruhe = new Ruhe({ dreh: [1.5, 40], ort: [1.2, 60], leineDreh: 0.0028, leineOrt: 0.004 }),
    mq = new THREE.Quaternion(),
    mp = new THREE.Vector3();
  let zuletzt = 0;
  const cam = () => ({
    cam: { pixelRectWidth: cv.width, pixelRectHeight: cv.height, nearClipPlane: 0.05, farClipPlane: 1500 },
    origin: K.position,
    facing: K.quaternion,
  });
  const modul = {
    name: 'paleoklick',
    onStart: ({ canvas, GLctx }) => {
      r = new THREE.WebGLRenderer({ canvas, context: GLctx, alpha: false, antialias: true });
      r.autoClear = false;
      cv.addEventListener('webglcontextlost', B.verloren);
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
      spur = e.trackingStatus === 'NORMAL';
      B.spur?.(spur);
      if (I) {
        K.projectionMatrix.fromArray(I);
        K.projectionMatrixInverse.copy(K.projectionMatrix).invert();
      }
      if (q && o) {
        const n = performance.now();
        ruhe.nimm(mq.set(q.x, q.y, q.z, q.w).normalize(), mp.set(o.x, o.y, o.z), (n - zuletzt) / 1000);
        zuletzt = n;
        K.quaternion.copy(ruhe.q);
        K.position.copy(ruhe.p);
      }
      K.updateMatrixWorld(true);
    },
    onRender: () => {
      if (!r) return;
      // Erst wenn die Raumerkennung sitzt, wird gezielt; nach 6 Sekunden auch ohne
      wartet += spur ? 9 : 1 / 60;
      B.ziele(null, wartet > 6 ? 0 : null);
      B.jedesBild(uhr.getDelta());
      r.clearDepth();
      r.render(B.szene, K);
      B.fertig?.(cv);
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
    cv.removeEventListener('webglcontextlost', B.verloren);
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
    q1 = new THREE.Quaternion(),
    // Das Videobild hinkt dem Lagesensor nach: etwas Trägheit beruhigt also und passt zugleich besser zum Bild
    ruhe = new Ruhe({ dreh: [1.1, 9], ort: [1, 1] }),
    mq = new THREE.Quaternion();
  let da = false;
  let nord = null;
  K.position.set(0, 1.4, 0);
  K.rotation.set(-0.2, 0, 0);
  K.near = 0.05;
  K.far = 1500;
  B.linse();
  document.body.classList.add('ar-video');
  const dreh = o => {
    if (o.alpha == null) return;
    const g = Math.PI / 180;
    if (nord === null) nord = o.alpha;
    e.set(o.beta * g, (o.alpha - nord) * g, -o.gamma * g, 'YXZ');
    da = true;
    mq.setFromEuler(e)
      .multiply(q0)
      .multiply(q1.setFromAxisAngle(z, -(screen.orientation?.angle ?? window.orientation ?? 0) * g));
  };
  addEventListener('deviceorientation', dreh);
  const uhr = new THREE.Clock();
  r.setAnimationLoop(() => {
    const dt = uhr.getDelta();
    if (da) K.quaternion.copy(ruhe.nimm(mq, null, dt).q);
    K.updateMatrixWorld(true);
    B.ziele(null, 0);
    B.jedesBild(dt);
    r.render(B.szene, K);
    B.fertig?.(r.domElement, v);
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
