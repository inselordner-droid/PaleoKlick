// Eine Bühne für alles in 3D: Hologramm (ein Tier) und lebendige Welt (3D oder AR)
import * as THREE from 'three';
import './luft.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Bewegung, kl, mix, weich } from './bewegung.js';
import { tierModell, raeumeTier, raeumeLager, MOBIL } from './laden.js';
import { FUELL } from './gesicht.js';
import { TIER } from './daten/tiere.js';
import { Welt, amphibisch } from './welt.js';
import { nah, RAUSCH } from './umgebung.js';
import { Landschaft } from './landschaft.js';
import { Meer } from './meer.js';
import { ORTE, ortFuer } from './daten/orte.js';
import { MEERE } from './daten/meere.js';
import { baueKern } from './kern.js';
import { wind } from './natur.js';
import { starteAR } from './ar.js';
import { Bild } from './bild.js';
import { spiel, ruf } from './klang.js';
import { Wetter } from './wetter.js';
const V = THREE.Vector3,
  PI = Math.PI;
// Ruckelt es, geht die Bühne von selbst eine Stufe herunter: erst feine Bildpunkte, dann Schatten
export const STUFEN = [
  { dichte: 2, schatten: 4096, jedes: 1, bild: 3 },
  { dichte: 1.5, schatten: 2048, jedes: 1, bild: 3 },
  { dichte: 1.25, schatten: 1024, jedes: 2, bild: 2 },
  { dichte: 1, schatten: 1024, jedes: 2, bild: 1 },
  { dichte: 1, schatten: 512, jedes: 3, bild: 0 },
];
// AR: So viele Meter zeigt die Kamera in einem Meter Abstand (Vorgabe der Nutzerperson)
const SICHT = 2;
// So viele Bildpunkte zeichnet die Bühne höchstens: Am iPad reicht der Grafikspeicher sonst nicht
const PUNKTE = MOBIL ? 2.3e6 : 6e6,
  merke = (k, w) => {
    try {
      if (w === undefined) return localStorage.getItem(k);
      w === null ? localStorage.removeItem(k) : localStorage.setItem(k, w);
    } catch {}
  };
export class Buehne {
  constructor(cv, hoer) {
    this.cv = cv;
    this.hoer = hoer;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !MOBIL, alpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' }));
    this.szene = new THREE.Scene();
    this.kamera = new THREE.PerspectiveCamera(40, 1, 0.01, 1000);
    this.umg = {};
    this.guete = Math.min(STUFEN.length - 1, Math.max(MOBIL ? 1 : 0, +merke('pk-guete') || 0));
    this.absturz(cv);
    this.richteRenderer(r);
    this.sonne = new THREE.DirectionalLight(0xfff1d6, 2.6);
    this.sonne.castShadow = true;
    this.sonne.shadow.mapSize.setScalar(STUFEN[this.guete].schatten);
    this.sonne.shadow.bias = -0.0004;
    this.himmel = new THREE.HemisphereLight(0xdfeaff, 0x8a7a5c, 0.9);
    this.szene.add(this.sonne, this.sonne.target, this.himmel);
    this.wurzel = new THREE.Group();
    this.szene.add(this.wurzel);
    this.o = { yaw: 0.7, pitch: 0.12, d: 5, ziel: new V(), sd: 5, syaw: 0.7, spitch: 0.12 };
    this.uhr = new THREE.Clock();
    this.t = 0;
    this.modus = null;
    this.gesten(cv);
    this.gross = () => {
      const w = innerWidth,
        h = innerHeight;
      r.setPixelRatio(Math.min(devicePixelRatio || 1, STUFEN[this.guete].dichte, Math.sqrt(PUNKTE / (w * h))));
      r.setSize(w, h, false);
      if (!this.ar) this.passe();
      else if (this.ar.art === 'kamera') this.arLinse();
    };
    addEventListener('resize', this.gross);
    this.gross();
  }
  // Stürzt der Grafikspeicher ab, lädt die Seite sich an derselben Stelle neu, eine Stufe sparsamer
  absturz(cv) {
    if (merke('pk-laeuft') && +merke('pk-laeuft') > Date.now() - 12e4) this.sparsamer();
    merke('pk-laeuft', null);
    const weg = () => merke('pk-laeuft', null);
    addEventListener('pagehide', weg);
    document.addEventListener('visibilitychange', () => document.hidden && weg());
    this.verloren = e => {
      e?.preventDefault?.();
      if (this.kaputt) return;
      this.kaputt = true;
      this.modus = null;
      this.sparsamer();
      weg();
      const n = (merke('pk-neu') || '0,0').split(',').map(Number),
        frisch = Date.now() - n[1] < 6e4;
      if (frisch && n[0] >= 2) return this.hoer.melde('Der Grafikspeicher ist voll. Bitte schließe andere Apps und lade neu.');
      merke('pk-neu', `${frisch ? n[0] + 1 : 1},${Date.now()}`);
      this.hoer.melde('Einen Moment, ich räume auf …');
      setTimeout(() => location.reload(), 500);
    };
    cv.addEventListener('webglcontextlost', this.verloren);
  }
  sparsamer() {
    this.guete = Math.min(STUFEN.length - 1, this.guete + 1);
    merke('pk-guete', this.guete);
  }
  richteRenderer(r) {
    const neu = r || this.renderer;
    neu.toneMapping = THREE.ACESFilmicToneMapping;
    neu.toneMappingExposure = 1.05;
    neu.shadowMap.enabled = true;
    neu.shadowMap.type = THREE.PCFSoftShadowMap;
    let e = this.umgFuer?.get(neu);
    if (!e) {
      const p = new THREE.PMREMGenerator(neu);
      e = p.fromScene(new RoomEnvironment(), 0.04).texture;
      (this.umgFuer ||= new Map()).set(neu, e);
      p.dispose();
    }
    this.szene.environment = e;
    this.szene.environmentIntensity = 0.45;
    if (r && r !== this.renderer) this.arRenderer = r;
    else {
      if (this.arRenderer) this.umgFuer.delete(this.arRenderer);
      this.arRenderer = null;
    }
  }
  frei(rechts = 0, unten = 0, oben = 0, links = 0) {
    this.rand = [rechts, unten, oben, links];
    this.passe();
  }
  passe() {
    // Im Hochformat rückt die Welt nach unten: mehr Himmel und Bäume, weniger leerer Boden
    if (this.modus === 'welt') this.rand = innerWidth < innerHeight && !this.ar ? [0, 0, innerHeight * 0.24] : [0, 0];
    const w = innerWidth,
      h = innerHeight,
      [a, b, t = 0, l = 0] = this.rand || [0, 0],
      K = this.kamera;
    K.aspect = w / h;
    if (a || b || t || l) K.setViewOffset(w, h, (a - l) / 2, (b - t) / 2, w, h);
    else K.clearViewOffset();
    K.updateProjectionMatrix();
    if (this.modus) this.rahmen();
  }
  rahmen() {
    const [a, b, t = 0, l = 0] = this.rand || [0, 0],
      w = innerWidth - a - l,
      h = innerHeight - b - t,
      f = Math.tan((this.kamera.fov * PI) / 360),
      m = this.mass;
    if (!m) return;
    const nh = ((m.h / 2 / f) * innerHeight) / h,
      nb = ((m.b / 2 / f / (innerWidth / innerHeight)) * innerWidth) / w;
    this.o.d = this.o.dn = Math.max(nh, nb) * 1.12;
  }
  // Wetter gehört zur 3D-Landschaft: an nach licht(), aus vor AR und vor dem Aufräumen
  wetterAn(an = 1) {
    this.wetter?.weg();
    this.wetter = an ? new Wetter(this.umgebung, { R: this.welt.R, raum: this.welt.raum, sonne: this.sonne, himmel: this.himmel, szene: this.szene, renderer: this.renderer }) : null;
  }
  leer() {
    this.modus = null;
    this.werk = this.stick = null;
    this.wetterAn(0);
    this.bild?.weg();
    cancelAnimationFrame(this._raf);
    if (this.holo) this.raeumeHolo(this.holo);
    this.welt?.ende();
    this.welt = null;
    this.umgebung?.weg();
    this.eigenesLicht?.dispose();
    this.eigenesLicht = null;
    this.szene.environment = this.umgFuer.get(this.renderer);
    this.szene.environmentIntensity = 0.45;
    this.umgebung?.schatten.removeFromParent();
    this.umgebung = null;
    this.fok = null;
    this.wurzel.clear();
    this.wurzel.position.set(0, 0, 0);
    this.wurzel.rotation.y = 0;
    this.wurzel.scale.setScalar(1);
    this.szene.fog = null;
    this.holo = null;
    this.draussen = null;
    raeumeLager();
    merke('pk-laeuft', null);
    this.renderer.setClearColor(0, 0);
    this.renderer.clear();
  }
  laufe() {
    cancelAnimationFrame(this._raf);
    this.uhr.getDelta();
    this.mess = { n: -20, t: 0 };
    let nr = 0;
    merke('pk-laeuft', Date.now());
    clearInterval(this._puls);
    this._puls = setInterval(() => (this.modus && !document.hidden ? merke('pk-laeuft', Date.now()) : 0), 2e4);
    const f = () => {
      if (!this.modus || this.ar) return;
      this._raf = requestAnimationFrame(f);
      const dt = this.uhr.getDelta(),
        sm = this.renderer.shadowMap,
        k = STUFEN[this.guete].jedes;
      this.jedesBild(dt);
      sm.autoUpdate = k === 1;
      if (k > 1 && nr++ % k === 0) sm.needsUpdate = true;
      this.umgebung?.spiegle?.(this.renderer, this.szene, this.kamera);
      this.male();
      this.nachBild?.(this.cv);
      this.pruefeTempo(dt);
    };
    f();
  }
  // Ein Bild der Welt: mit Nachbearbeitung wie bei einem Foto, solange das Gerät schnell genug ist
  male() {
    const u = this.umgebung,
      w = this.welt,
      b = STUFEN[this.guete].bild;
    if (this.modus !== 'welt' || !w || !u || !b) {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.szene, this.kamera);
      if (this.holo && this.fenster) this.holoFenster();
      return;
    }
    const ws = w.raum === 'wasser';
    (this.bild ||= new Bild()).zeichne(
      this.renderer, this.szene, this.kamera, b,
      { R: w.R, fern: this.o.sd, sonne: u.sonne, farbe: u.licht?.farbe ?? 0xffffff, wasser: ws, blende: (ws ? 0.45 : 0.5) * mix(1, 0.6, weich(3, 25, w.R)) },
      this.t
    );
  }
  pruefeTempo(dt) {
    const m = this.mess;
    if (dt > 0.25) return;
    if (++m.n <= 0) return;
    m.t += dt;
    if (m.n < 50) return;
    const mittel = m.t / m.n;
    m.n = m.t = 0;
    if (mittel > 0.027 && this.guete < STUFEN.length - 1) this.setzeGuete(this.guete + 1);
  }
  setzeGuete(g) {
    this.guete = g;
    this.umgebung?.guete?.(g);
    const s = this.sonne.shadow;
    s.mapSize.setScalar(STUFEN[g].schatten);
    s.map?.dispose();
    s.map = null;
    this.renderer.shadowMap.needsUpdate = true;
    this.mess = { n: -20, t: 0 };
    this.gross();
  }
  raeumeHolo(h) {
    raeumeTier(h.obj);
    h.vg.material.map.dispose();
    h.vg.material.dispose();
    h.kern.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      else if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
  jedesBild(dt) {
    dt = Math.min(dt, 0.06);
    this.t += dt;
    this.steuerBild();
    if (this.ar) this.ringBild(dt);
    else this.kameraFolge(dt);
    if (this.modus === 'holo') this.holoBild(dt);
    else if (this.welt) {
      this.umgebung?.update(this.t, this.kamera, this.welt.wesen);
      this.wetter?.update(dt, this.kamera);
      this.wurzel.updateMatrixWorld();
      const k = this.kamera;
      k.updateMatrixWorld();
      this.wurzel.worldToLocal(this.welt.ohr.setFromMatrixPosition(k.matrixWorld));
      this.welt.ohrR.set(1, 0, 0).applyQuaternion(k.quaternion);
      if (!this.werk) this.welt.update(dt);
    }
  }
  kameraFolge(dt) {
    const o = this.o;
    if (this.modus === 'welt' && this.welt) {
      if (this.fokBis && this.t > this.fokBis) this.fok = this.fokBis = 0;
      const m = (this._m ||= new V()),
        F = this.fok,
        w = this.welt;
      let r = w.mitte(m);
      const f = 1 - Math.exp(-(F ? 2.4 : 0.9) * dt);
      if (F) {
        m.copy(F.obj.position);
        m.y += F.bw.H * F.s * 0.55;
        r = F.L * 0.62;
      }
      const tauch = this.umgebung?.W?.tauch;
      if (tauch && !F) m.y = -this.umgebung.wl;
      else if (w.raum !== 'wasser' && !F) m.y = Math.max(m.y, w.R * 0.1);
      o.ziel.lerp(m, f);
      const K = this.kamera,
        v = Math.tan((K.fov * PI) / 360);
      let nr = Math.max(r / v / Math.min(1, K.aspect * (F ? 1.05 : 1.4)), F ? 0 : w.R * 0.5) * 0.92;
      nr = Math.min(nr, w.R * 2.5);
      const nb = this.szene.fog;
      if (nb) {
        const ws = w.raum === 'wasser';
        const rr = this.umgebung?.rr || w.R * 7;
        nb.near = o.sd + (ws ? w.R * 0.1 : rr * 0.12);
        nb.far = o.sd + (ws ? w.R * 5 : rr * 1.15);
      }
      o.dn += (nr - o.dn) * f;
      o.d = o.dn * (o.fak ||= 1);
    }
    const k = 1 - Math.exp(-7 * dt);
    nah.value = this.modus === 'welt' ? o.sd : 0;
    if (o.dreh && !this.zieht) o.yaw += dt * 0.16;
    o.syaw += (o.yaw - o.syaw) * k;
    o.spitch += (o.pitch - o.spitch) * k;
    o.sd += (o.d - o.sd) * k;
    const c = Math.cos(o.spitch);
    this.kamera.position.set(
      o.ziel.x + Math.sin(o.syaw) * c * o.sd,
      o.ziel.y + Math.sin(o.spitch) * o.sd,
      o.ziel.z + Math.cos(o.syaw) * c * o.sd
    );
    if (this.modus === 'welt' && this.welt) {
      // Die Kamera bleibt über dem Gelände; am tiefen Fluss darf sie halb eintauchen
      const p = this.kamera.position,
        u = this.umgebung,
        frei = this.welt.R * 0.03;
      p.y = Math.max(p.y, u?.wasser ? Math.max(u.hoehe(p.x, p.z), u.W.tauch ? -1e3 : -u.wl) + frei : (u?.boden ? u.hoehe(p.x, p.z) : 0) + frei);
      if (u?.decke) p.y = Math.min(p.y, u.decke - this.welt.R * 0.06);
      // Genau auf der Wasserlinie: oben Luft, unten Wasser, wie durch eine halb eingetauchte Scheibe
      const h = u?.wasser?.material.uniforms.uHalb;
      if (h) {
        h.value = u.W.tauch && Math.abs(p.y + u.wl) < this.welt.R * 0.07 && u.wasserTiefe(p.x, p.z) > 0.2 ? 1 : 0;
        if (h.value) p.y = -u.wl;
      }
    }
    this.kamera.lookAt(o.ziel);
  }
  gesten(cv) {
    const P = new Map();
    let ab = 0,
      start = null;
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture?.(e.pointerId);
      P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 1) start = { x: e.clientX, y: e.clientY, t: performance.now(), weit: 0 };
      else {
        start = null;
        ab = 0;
      }
      this.zieht = true;
      this.fasst = this.werk && P.size === 1 && this.werkNimm(e.clientX, e.clientY);
    });
    cv.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p[0],
        dy = e.clientY - p[1];
      p[0] = e.clientX;
      p[1] = e.clientY;
      if (this.fasst && P.size === 1) return this.werkSchiebe(e.clientX, e.clientY);
      if (P.size === 1) {
        if (start) {
          start.weit = Math.max(start.weit, Math.hypot(e.clientX - start.x, e.clientY - start.y));
          if (start.weit < 7) return;
        }
        const o = this.o;
        o.yaw -= dx * 0.0065;
        o.pitch = kl(o.pitch + dy * 0.005, this.modus === 'holo' ? 0.03 : this.umgebung?.W?.tauch ? -0.16 : 0.02, 1.35);
      } else if (P.size === 2) {
        const [a, b] = [...P.values()],
          d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (ab) this.zoom(ab / d);
        ab = d;
      }
    });
    const hoch = e => {
      P.delete(e.pointerId);
      ab = 0;
      if (!P.size) this.zieht = false;
      if (start && e.type === 'pointerup' && start.weit < 7 && performance.now() - start.t < 500)
        this.tippen((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
      start = null;
    };
    cv.addEventListener('pointerup', hoch);
    cv.addEventListener('pointercancel', hoch);
    cv.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        this.zoom(Math.exp(e.deltaY * 0.0011));
      },
      { passive: false }
    );
  }
  zoom(f) {
    if (this.ar) return this.ar.laedt ? null : this.groesse(this.wurzel.scale.x / f);
    if (this.modus === 'welt') {
      this.o.fak = kl(this.o.fak * f, 0.3, 1.8);
      return;
    }
    this.o.d = kl(this.o.d * f, this.o.dn * 0.28, this.o.dn * (this.modus === 'holo' ? 1.7 : 1.45));
  }

  // ---------- Hologramm ----------
  async zeigeHolo(id, { era, farben } = {}) {
    this.leer();
    const a = TIER[id],
      ich = (this.lade = {}),
      luft = a.raum === 'luft',
      wasser = a.raum === 'wasser';
    const m = await tierModell(id);
    if (this.lade !== ich) return raeumeTier(m.szene);
    const L = a.laenge,
      bw = new Bewegung(m.szene, m.clips, a);
    bw.setze(new V(), 0);
    const z = { v: 0, w: 0, luft: luft ? 1 : 0, schlag: 0.6 };
    for (let i = 0; i < 20; i++) bw.update(0.03, z);
    const bx = new THREE.Box3(),
      mn = new V(1e9, 1e9, 1e9),
      mx = new V(-1e9, -1e9, -1e9);
    m.szene.updateMatrixWorld(true);
    m.szene.traverse(o => {
      if (o.isSkinnedMesh) {
        o.computeBoundingBox();
        bx.copy(o.boundingBox).applyMatrix4(o.matrixWorld);
        mn.min(bx.min);
        mx.max(bx.max);
      }
    });
    const gr = mx.clone().sub(mn),
      klein = L < 0.6;
    const sr = Math.max(gr.z * 0.6, gr.x * 0.6, gr.y * 0.5, klein || wasser ? 0 : L < 3 && !luft ? mx.z + 0.7 : gr.x / 2 + 0.75),
      hebe = luft ? sr * 0.55 - mn.y : wasser ? gr.y * 0.35 + sr * 0.16 - mn.y : 0,
      hoch = wasser ? hebe + mx.y + sr * 0.22 : 0;
    const kern = await baueKern({
      era: era || a.era,
      farben: farben || ['#CB8C37', '#A9D3AC', '#2E9A7F'],
      r: sr,
      gasse: luft ? gr.x * 0.12 : gr.x * 0.55,
      wasser,
      hoch,
    });
    if (this.lade !== ich) return raeumeTier(m.szene);
    // Das Tier wächst aus dem Boden: warmes Licht wandert von unten nach oben
    const uni = { uBau: { value: 0 }, uH: { value: new THREE.Vector2(hebe + mn.y, hebe + mx.y) }, uS: { value: gr.y } };
    m.szene.traverse(o => {
      if (!o.isMesh) return;
      if (!o.userData.eigenesMaterial) o.material = o.material.clone();
      o.userData.eigenesMaterial = 1;
      o.castShadow = o.receiveShadow = true;
      const alt = o.material,
        gesicht = alt.onBeforeCompile;
      alt.onBeforeCompile = s => {
        gesicht?.(s);
        Object.assign(s.uniforms, uni);
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vHY;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvHY=(modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying vec3 vHY;uniform float uBau,uS;uniform vec2 uH;${RAUSCH}`)
          .replace(
            '#include <clipping_planes_fragment>',
            '#include <clipping_planes_fragment>\nfloat gz=mix(uH.x-uS*.15,uH.y+uS*.1,uBau)+uS*.16*(rau(vHY.xz/uS*9.+vHY.y/uS*4.)-.5);if(uBau<.999&&vHY.y>gz)discard;'
          )
          .replace(
            '#include <opaque_fragment>',
            '#include <opaque_fragment>\nif(uBau<.999)gl_FragColor.rgb+=vec3(1.,.72,.34)*smoothstep(uS*.1,0.,gz-vHY.y)*1.3;'
          );
      };
      alt.customProgramCacheKey = () => 'wachs';
    });
    m.szene.position.y = hebe;
    this.wurzel.add(m.szene, kern);
    const vg = this.vergleich(klein);
    const vorn = !klein && L < 3 && !luft && !wasser;
    vg.position.set(
      klein ? gr.x * 0.5 + sr * 0.2 : vorn ? 0 : gr.x * 0.5 + 0.45,
      klein ? 0.004 : 0,
      klein ? 0 : vorn ? mx.z + 0.36 : Math.min(mx.z * 0.55, sr * 0.6)
    );
    vg.visible = false;
    this.wurzel.add(vg);
    const obermass = Math.max(luft || wasser ? hebe + mx.y : mx.y, 0),
      mitte = new V(0, obermass * 0.5 - sr * 0.1, 0);
    this.holo = { a, bw, z, uni, kern, vg, obj: m.szene, ruhe: 3, gang: luft ? 1 : 0, sr, hebe, y: hebe, luft: luft ? 1 : 0, duck: 0, mg: { h: gr.y, b: Math.max(gr.z, gr.x), z: new V(0, hebe + (mn.y + mx.y) / 2, (mn.z + mx.z) / 2) } };
    this.o.ziel.copy(mitte);
    this.mass = this.massOhne = {
      h: Math.max(obermass + sr * 0.5, sr * 0.9),
      b: Math.max(Math.min(sr * 2.1, Math.max(gr.z, gr.x) * 1.35), sr * 1.5),
    };
    this.massMit = klein ? this.mass : { h: Math.max(this.mass.h, 1.9), b: Math.max(this.mass.b, 1.8) };
    this.kamera.near = sr * 0.02;
    this.kamera.far = sr * 60;
    this.kamera.fov = 30;
    this.o.pitch = this.o.spitch = 0.2;
    this.o.yaw = this.o.syaw = PI / 2 - 0.5;
    this.o.dreh = true;
    this.modus = 'holo';
    this.passe();
    this.o.sd = this.o.d * 1.25;
    this.licht(sr, 1, wasser);
    this.renderer.setClearColor(0, 0);
    spiel('holo', { laut: 0.25 });
    this.laufe();
  }
  licht(R, f, wasser) {
    // Im Wald und bei tiefer Sonne brauchen die Tiere mehr Aufhellung als in der prallen Sonne
    FUELL.value = this.ar ? 0.4 : this.modus !== 'welt' ? 0.12 : wasser ? 0.3 : 0.42;
    const s = this.sonne,
      w = R * f,
      u = !this.ar && this.modus === 'welt' && this.umgebung?.sonne ? this.umgebung : null;
    if (u) s.position.copy(u.sonne).multiplyScalar(w * 2.6);
    else s.position.set(w * 0.9, w * 1.9, w * 1.1);
    s.intensity = u ? u.licht.staerke : 2.6;
    this.himmel.intensity = u ? (wasser ? mix(1.15, 2.1, this.umgebung.tief || 0) : 0.55) : 0.9;
    s.target.position.set(0, 0, 0);
    if (this.ar) {
      s.position.add(this.wurzel.position);
      s.target.position.copy(this.wurzel.position);
    }
    const c = s.shadow.camera;
    c.left = c.bottom = -w * 1.7;
    c.right = c.top = w * 1.7;
    c.near = w * 0.05;
    c.far = w * 6;
    c.updateProjectionMatrix();
    s.shadow.normalBias = w * 0.002;
    s.color.set(wasser ? 0xbdf3ff : 0xfff1d6);
    this.himmel.color.set(wasser ? 0x8fdcec : 0xdfeaff);
    this.himmel.groundColor.set(wasser ? 0x2c5c62 : 0x8a7a5c);
    if (u) {
      s.color.set(u.licht.farbe);
      this.himmel.color.set(u.licht.oben).lerp(new THREE.Color(0xfff4e4), 0.45);
      this.himmel.groundColor.set(u.licht.unten);
      if (u.tief) this.himmel.groundColor.lerp(new THREE.Color(0x9fc4d4), u.tief * 0.7); // im tiefen Blau kommt Licht von allen Seiten
    }
  }
  vergleich(klein) {
    // Papierfigur eines Kindes (1,30 m) oder ein Bleistift (17 cm)
    const c = document.createElement('canvas');
    c.width = klein ? 1024 : 512;
    c.height = klein ? 64 : 1024;
    const x = c.getContext('2d');
    if (klein) {
      const f = (F, l) => {
        x.fillStyle = F;
        x.beginPath();
        l.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
        x.fill();
      };
      f('#E8C79A', [
        [6, 32],
        [130, 5],
        [130, 59],
      ]);
      f('#2B2659', [
        [6, 32],
        [48, 23],
        [48, 41],
      ]);
      f('#F7B23B', [
        [130, 5],
        [880, 5],
        [880, 23],
        [130, 23],
      ]);
      f('#E9A02B', [
        [130, 23],
        [880, 23],
        [880, 42],
        [130, 42],
      ]);
      f('#C6861A', [
        [130, 42],
        [880, 42],
        [880, 59],
        [130, 59],
      ]);
      f('#C9CDD2', [
        [880, 5],
        [930, 5],
        [930, 59],
        [880, 59],
      ]);
      f('#E2654F', [
        [930, 5],
        [1010, 9],
        [1018, 32],
        [1010, 55],
        [930, 59],
      ]);
    } else {
      const alles = rand => {
        x.lineCap = x.lineJoin = 'round';
        const li = (F, w, ...p) => {
            x.strokeStyle = rand || F;
            x.lineWidth = w + (rand ? 26 : 0);
            x.beginPath();
            p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
            x.stroke();
          },
          kr = (F, a, b, r) => {
            x.fillStyle = rand || F;
            x.beginPath();
            x.arc(a, b, r + (rand ? 13 : 0), 0, 7);
            x.fill();
          };
        const H = '#E9B58C';
        li('#3A4E86', 74, [218, 600], [206, 780], [208, 930]);
        li('#33457A', 74, [296, 600], [306, 780], [304, 930]);
        li('#E2654F', 48, [200, 986], [176, 990]);
        li('#E2654F', 48, [312, 986], [338, 990]);
        li(H, 44, [180, 380], [130, 500], [120, 590]);
        li(H, 44, [336, 380], [404, 290], [420, 170]);
        li('#F7B23B', 66, [186, 372], [146, 450]);
        li('#F7B23B', 66, [330, 372], [382, 312]);
        li('#F7B23B', 130, [230, 400], [226, 560]);
        li('#F7B23B', 130, [286, 400], [290, 560]);
        li(H, 54, [257, 270], [257, 320]);
        kr('#5A3A24', 257, 150, 112);
        kr(H, 257, 176, 94);
        if (!rand) {
          x.fillStyle = '#5A3A24';
          x.beginPath();
          x.ellipse(257, 104, 100, 52, 0, Math.PI, 0);
          x.fill();
          kr('#2B2659', 224, 184, 9);
          kr('#2B2659', 290, 184, 9);
          x.strokeStyle = '#A5523C';
          x.lineWidth = 8;
          x.beginPath();
          x.arc(257, 206, 28, 0.3, 2.84);
          x.stroke();
        }
      };
      alles('#FFFDF7');
      alles();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const h = klein ? 0.17 : 1.3,
      m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, toneMapped: false }));
    m.scale.set(klein ? h : h / 2, klein ? h / 16 : h, 1);
    m.center.set(0.5, 0);
    return m;
  }
  holoBild(dt) {
    const h = this.holo,
      z = h.z,
      a = h.a,
      luft = a.raum === 'luft';
    wind.uZ.value += dt;
    h.uni.uBau.value = Math.min(1, h.uni.uBau.value + dt / 1.5);
    let ziel =
      h.gang === 2
        ? luft
          ? a.flugv
          : a.lauf
        : h.gang === 1
          ? luft
            ? a.flugv * 0.7
            : a.geh
          : a.raum === 'wasser' && a.art !== 'assel'
            ? a.geh * 0.5
            : 0;
    if (luft) {
      // abspringen und landen
      const oben = h.gang > 0;
      if (oben && h.luft === 0) {
        h.duck += dt;
        z.ducken = 1;
        ziel = 0;
        if (h.duck > 0.38) {
          h.luft = 0.3;
          h.vy = h.hebe * 0.4;
          h.duck = 0;
          spiel('fluegel', { laut: 0.5 });
        }
      } else z.ducken = 0;
      const hz = oben && h.luft > 0 ? h.hebe : oben ? 0 : 0;
      if (h.luft > 0 || h.y > 0) {
        h.vy = (h.vy || 0) + ((hz - h.y) * 2.2 - (h.vy || 0)) * (1 - Math.exp(-3 * dt));
        h.vy = Math.max(h.vy, -h.hebe * 0.55);
        h.y = Math.max(0, h.y + h.vy * dt);
      }
      const nah = !oben && h.luft > 0;
      z.flare = h.fl = (h.fl || 0) + ((nah && h.y < h.hebe * 0.8 ? 1 : 0) - (h.fl || 0)) * (1 - Math.exp(-5 * dt));
      if (nah && h.y < h.hebe * 0.05) {
        h.luft = 0;
        h.y = 0;
        h.vy = 0;
        z.flare = h.fl = 0;
      } else if (h.luft > 0) h.luft = Math.min(1, h.luft + dt * 1.8);
      if (nah) ziel = a.flugv * 0.2;
      z.luft = h.luft;
      z.neig = oben ? kl((h.vy || 0) / Math.max(a.flugv, 0.1), 0, 0.5) : 0;
      z.schlag = nah || h.gang === 2 || h.y < h.hebe * 0.8 ? 1 : 0.6;
      h.obj.position.y = h.y;
    }
    h.v = (h.v || 0) + (ziel - (h.v || 0)) * (1 - Math.exp(-2.5 * dt));
    if (h.v < 0.003 * a.laenge && !ziel) h.v = 0;
    z.v = h.v;
    h.bw.pos.z += h.v * dt;
    h.weg = (h.weg || 0) + h.v * dt;
    h.kern.userData.zieh(h.weg);
    h.ruhe -= dt;
    if (h.ruhe < 0 && !h.gang) {
      h.ruhe = 6 + Math.random() * 4;
      if (a.raum !== 'wasser' && a.art !== 'mensch')
        h.bw.spiele(
          ['schnuppern', 'schuetteln', 'umsehen', 'strecken', ...(a.masse < 50 ? ['putzen'] : a.horn ? ['scharren'] : [])][
            (Math.random() * (a.masse < 50 || a.horn ? 5 : 4)) | 0
          ],
          2.8
        );
    }
    h.bw.update(dt, z);
    for (const s of h.bw.schritte)
      spiel(a.masse > 900 ? 'schritt_gross' : 'schritt_klein', { laut: a.masse > 900 ? 0.5 : 0.18, pause: 0.1 });
  }
  // Kleines Fenster neben dem Tier: dasselbe Tier als Lichtgestalt oder als Knochengerüst
  holoFenster() {
    const { el, art } = this.fenster,
      b = el.getBoundingClientRect(),
      h = this.holo,
      r = this.renderer;
    if (b.width < 20 || !el.isConnected) return;
    const F = (this.geist ||= baueGeist());
    if (F.fuer !== h) {
      F.fuer = h;
      F.setze(h);
    }
    F.art(art);
    F.stelle();
    const K = F.kamera,
      d = (Math.max(h.mg.h * 1.5, (h.mg.b * 1.12 * b.height) / b.width) / 2 / Math.tan((K.fov * PI) / 360)) * 1.12,
      z = h.mg.z,
      w = this.t * 0.5;
    K.aspect = b.width / b.height;
    K.near = d * 0.02;
    K.far = d * 4;
    K.updateProjectionMatrix();
    K.position.set(z.x + Math.sin(w) * d * 0.98, z.y + d * 0.2, z.z + Math.cos(w) * d * 0.98);
    K.lookAt(z);
    const zu = [h.kern, h.vg].map(o => [o, o.visible]),
      s = this.szene,
      auto = r.shadowMap.autoUpdate,
      neu = r.shadowMap.needsUpdate;
    zu.forEach(([o]) => (o.visible = false));
    r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false;
    const y = innerHeight - b.bottom;
    r.setScissorTest(true);
    r.setScissor(b.left, y, b.width, b.height);
    r.setViewport(b.left, y, b.width, b.height);
    r.setClearColor(0x12143a, 0.92);
    r.clear();
    r.autoClear = false;
    s.overrideMaterial = F.huelle;
    r.render(s, K);
    s.overrideMaterial = null;
    r.render(F.szene, K);
    r.autoClear = true;
    r.setScissorTest(false);
    r.setViewport(0, 0, innerWidth, innerHeight);
    r.setClearColor(0, 0);
    r.shadowMap.autoUpdate = auto;
    r.shadowMap.needsUpdate = neu;
    zu.forEach(([o, v]) => (o.visible = v));
  }
  holoRuf() {
    const h = this.holo;
    if (!h) return;
    const a = h.a;
    h.bw.spiele(a.art === 'mensch' ? 'jubel' : a.kost === 'pflanzen' || a.laenge < 1.5 ? 'ruf' : 'bruellen', 2.3);
    ruf(a, 1);
  }
  holoGang(g) {
    if (this.holo) this.holo.gang = g;
  }
  holoVergleich(v) {
    if (this.holo) {
      this.holo.vg.visible = v;
      this.mass = v ? this.massMit : this.massOhne;
      this.rahmen();
    }
  }

  // ---------- Lebendige Welt ----------
  // dazu: Beutetiere, die von selbst mit in die Welt kommen · ort: gewählte Umgebung, sonst eine passende
  async zeigeWelt(ids, era, { fort, dazu = [], ort } = {}) {
    this.leer();
    const ich = (this.lade = {}),
      wasser = TIER[ids[0]].raum === 'wasser';
    const w = new Welt({ raum: wasser ? 'wasser' : 'land', melde: t => this.hoer.melde(t) });
    await w.bevoelkern([...ids, ...dazu], fort, dazu);
    this.gewaehlt = [...new Set(ids)];
    if (this.lade !== ich) return w.ende(), false;
    const u = wasser ? new Meer(ids.map(i => TIER[i]), MEERE[ort] && ort) : new Landschaft(ORTE[ort] ? ort : ortFuer(ids, era, i => amphibisch(TIER[i])));
    const auge = wasser ? w.H * 0.42 : Math.max(w.R * (u.auge || 0.26), 0.1);
    if (wasser) await u.baue(w.R, w.H, this.renderer);
    else await u.baue(w.R, Math.max(...w.wesen.map(x => x.bw.H * x.s)), this.renderer);
    if (this.lade !== ich) return w.ende(), u.weg(), false;
    w.weide = u.weide;
    w.hindernisse = u.hindernisse;
    this.welt = w;
    this.umgebung = u;
    if (wasser) w.meer = u;
    else w.gelaende = u;
    {
      if (!wasser) w.stelleAuf();
      w.entwirre();
      u.guete(this.guete);
      const pm = new THREE.PMREMGenerator(this.renderer);
      this.eigenesLicht = u.himmelslicht(pm);
      pm.dispose();
      this.himmelAn();
    }
    u.schatten.scale.setScalar(w.R * 2.4);
    this.wurzel.add(w.gruppe, u.pflanzen, u.schatten);
    this.szene.add(u.kulisse);
    this.szene.fog = u.nebel;
    const hoch = Math.max(...w.wesen.map(x => (x.art.raum === 'luft' ? x.hoch : (x.bw.H + x.bw.halsL * 0.8) * x.s)));
    this.o.ziel.set(0, wasser ? w.H * 0.45 : Math.min(hoch * 0.55, w.R * 0.4), 0);
    this.mass = { h: w.R * 0.95, b: w.R * 1.75 };
    this.kamera.near = w.R * 0.01;
    this.kamera.far = u.rr * 3.2;
    this.kamera.fov = 42;
    this.o.dreh = false;
    this.o.fak = 1;
    this.o.yaw = this.o.syaw = 0;
    this.modus = 'welt';
    this.passe();
    this.o.d = Math.min(this.o.d, w.R * (innerWidth < innerHeight ? 2.7 : 2.2));
    this.o.dn = this.o.d;
    this.o.sd = this.o.d * 1.3;
    this.o.pitch = this.o.spitch = Math.asin(kl((auge - this.o.ziel.y) / this.o.d, 0.03, 0.6));
    if (u.W.tauch) this.o.pitch = this.o.spitch = 0;
    // Kommt Beute dazu, zeigt die Kamera zuerst das gewählte Tier aus der Nähe
    this.fok = dazu.length && ids.length === 1 ? w.wesen.find(x => x.art.id === ids[0]) : null;
    this.fokBis = this.fok ? this.t + 9 : 0;
    this.licht(w.R, 1, wasser);
    this.wetterAn();
    this.renderer.setClearColor(u.nebelFarbe ?? u.W.nebel, 1);
    this.laufe();
    return true;
  }
  himmelAn() {
    if (!this.eigenesLicht) return;
    this.szene.environment = this.eigenesLicht.texture;
    this.szene.environmentIntensity = 0.75;
  }
  tippen(x, y) {
    if (this.modus === 'holo') {
      this.holoRuf();
      return;
    }
    if (!this.welt || this.werk) return;
    this.kamera.updateMatrixWorld();
    this.strahl(this.blickStrahl(x, y));
  }
  // Welt bearbeiten: Die Zeit steht still, Tiere lassen sich mit dem Finger versetzen und drehen
  bearbeite(an) {
    this.werk = an ? { w: null } : null;
    this.fok = null;
  }
  werkStrahl(px, py) {
    this.kamera.updateMatrixWorld();
    this.wurzel.updateMatrixWorld();
    return this.blickStrahl((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2).clone().applyMatrix4(this.wurzel.matrixWorld.clone().invert());
  }
  werkNimm(px, py) {
    const t = this.welt?.treffeStrahl(this.werkStrahl(px, py));
    if (t) this.werkWaehle(t.w);
    return !!t;
  }
  werkWaehle(w) {
    this.werk.w = w;
    this.hoer.gewaehlt?.(w.art.id);
  }
  werkSchiebe(px, py) {
    const w = this.werk.w,
      W = this.welt,
      l = this.werkStrahl(px, py),
      p = new V();
    if (W.raum === 'wasser' || w.luft > 0.5) {
      const n = l.direction.clone().negate();
      if (!l.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, w.pos), p)) return;
      p.y = kl(p.y, W.H * 0.1, W.raum === 'wasser' ? W.H * 0.88 : W.R);
    } else {
      if (!W.trifftBoden(l, p)) return;
      p.y = 0;
      if (!w.gut(p.x, p.z)) return;
    }
    const e = Math.hypot(p.x, p.z);
    if (e > W.R * 0.86) return;
    for (const o of W.wesen) if (o !== w && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < (o.r + w.r) * 1.1 && Math.abs(o.pos.y - p.y) < o.h + w.h) return;
    w.setzen(p, w.gier);
  }
  werkDrehe(d) {
    const w = this.werk?.w;
    if (w) w.setzen(w.pos.clone(), w.gier + d);
  }
  // Futter mit dem Finger hineingezogen: fällt genau dort herunter, wo losgelassen wurde
  wirfAuf(px, py, art) {
    if (!this.welt || this.ar?.phase === 'zielen') return;
    this.kamera.updateMatrixWorld();
    this.strahl(this.blickStrahl((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2), art);
  }
  strahl(r, zug) {
    const w = this.welt;
    this.wurzel.updateMatrixWorld();
    const l = r.clone().applyMatrix4(this.wurzel.matrixWorld.clone().invert()),
      t = !zug && w.treffeStrahl(l);
    if (t) {
      this.hoer.melde(t.w.antippen(t.teil));
      this.hoer.beruehrt?.(t.w);
      return;
    }
    const p = new V();
    if (w.raum === 'wasser') {
      const n = l.direction.clone().negate();
      l.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, new V(0, w.H * 0.5, 0)), p) || l.at(w.R, p);
      p.y = kl(p.y, w.H * 0.12, w.H * 0.85);
    } else if (!w.trifftBoden(l, p)) return;
    const e = Math.hypot(p.x, p.z),
      m = w.R * 0.85;
    if (e > m) {
      p.x *= m / e;
      p.z *= m / e;
    }
    const von = l.origin.clone().addScaledVector(l.direction, w.R * 0.15);
    von.y = Math.max(von.y - w.R * 0.05, 0);
    if (zug) w.wirf(zug, p.clone().setY(p.y + w.R * 0.16), p);
    else if (this.futter) w.wirf(this.futter, von, p);
    else {
      w.puff(p.clone().setY(p.y + w.R * 0.02), 'funke', 8, w.R * 0.02);
      w.rufAlle(p);
    }
  }
  // Steuerkreuz: lenkt das gewählte Tier (sonst das erste), gesehen aus der Kamera. x, y von −1 bis 1
  get held() {
    const W = this.welt;
    return W && (W.wesen.includes(this.fok) ? this.fok : W.wesen.find(w => this.gewaehlt?.includes(w.art.id)) || W.wesen[0]);
  }
  steuern(x, y) {
    this.stick = Math.hypot(x, y) > 0.12 ? [x, y] : null;
  }
  steuerBild() {
    const s = this.stick,
      W = this.welt,
      w = s && this.held;
    if (!w) return;
    const e = this.kamera.matrixWorld.elements,
      g = this.wurzel.rotation.y,
      // rechts und voraus auf dem Boden, in das Koordinatensystem der Tiere gedreht
      wx = e[0] * s[0] - e[8] * s[1],
      wz = e[2] * s[0] - e[10] * s[1],
      l = Math.hypot(wx, wz) || 1,
      x = (wx * Math.cos(g) - wz * Math.sin(g)) / l,
      z = (wx * Math.sin(g) + wz * Math.cos(g)) / l,
      weit = w.L * (1 + 2.2 * Math.min(1, Math.hypot(...s)));
    if (this.ar) this.ar.nach = 0.3;
    else if (!this.fok) this.fok = w;
    this.fokBis = 0;
    w.setze_(w.luft > 0.5 && w.art.raum === 'luft' ? 'frei' : 'komm');
    w.t = 0;
    w.aufgabe = null;
    w.ruhe = 0;
    w.dauer = 3;
    w.ziel.set(w.pos.x + x * weit, w.art.raum === 'wasser' ? w.pos.y : 0, w.pos.z + z * weit);
    const r = Math.hypot(w.ziel.x, w.ziel.z),
      m = W.R * 0.86;
    if (r > m) w.ziel.multiplyScalar(m / r);
  }
  // Kamera folgt einem Tier; noch einmal tippen: nächstes Tier der Art, dann wieder alle
  fokus(id) {
    const l = this.welt?.wesen.filter(w => w.art.id === id) || [],
      i = l.indexOf(this.fok);
    this.fokBis = 0;
    this.fok = l[i + 1] || null;
    this.o.fak = 1;
    return !!this.fok;
  }
  rufe() {
    const w = this.welt;
    if (!w) return;
    spiel('mensch', { laut: 0.35, hoehe: 1.5 });
    const p = w.ohr.clone().setY(0);
    const l = Math.hypot(p.x, p.z) || 1;
    p.multiplyScalar(Math.min(w.R * 0.5, l * 0.5) / l);
    w.rufAlle(p);
  }
  pflanzenAn(v) {
    if (this.umgebung) this.umgebung.pflanzen.visible = v;
    this.pflAn = v;
    if (this.welt) {
      this.welt.hindernisse = v ? this.umgebung.hindernisse : [];
      this.welt.weide = v ? this.umgebung.weide : [];
      this.welt[this.welt.raum === 'wasser' ? 'meer' : 'gelaende'] = v && this.umgebung.boden ? this.umgebung : null;
    }
  }

  // ---------- AR: zielen, hinstellen, dann verschieben, drehen und skalieren ----------
  async startAR(art, rechte) {
    this.renderer.shadowMap.autoUpdate = true;
    const u = this.umgebung,
      B = this,
      ich = (this.arLauf = {});
    this.wetterAn(0);
    cancelAnimationFrame(this._raf);
    this.ar = { art, laedt: 1, phase: 'laden' };
    this.bild?.weg();
    u.kulisse.visible = false;
    u.luftAus?.();
    this.szene.environment = this.umgFuer.get(this.renderer);
    this.szene.environmentIntensity = 0.45;
    this.szene.fog = null;
    this.renderer.setClearColor(0, 0);
    this.renderer.clear(); // sonst liegt das letzte Bild der Welt über der Kamera
    this.kamera.clearViewOffset();
    this.kamera.near = 0.05;
    this.kamera.far = 1500;
    this.kamera.updateProjectionMatrix();
    nah.value = 0;
    this.pflanzenAn(false);
    this.wurzel.visible = false;
    // Eigene kleine Welt: von jeder gewählten Art ein Tier, ohne Landschaft
    const draussen = (this.draussen = this.welt);
    draussen.gruppe.visible = false;
    this.entlaste();
    const w = new Welt({ raum: draussen.raum, melde: t => this.hoer.melde(t) });
    w.ar = 1;
    const da = w.bevoelkern(this.gewaehlt).then(() => {
      if (this.arLauf !== ich) return w.ende();
      w.entwirre();
      this.welt = w;
      this.wurzel.add(w.gruppe);
      u.schatten.visible = true;
      u.schatten.scale.setScalar(w.R * 2.4);
    });
    try {
      const ar = await starteAR(
        art,
        {
          renderer: this.renderer,
          szene: this.szene,
          kamera: this.kamera,
          richteRenderer: r => this.richteRenderer(r),
          jedesBild: dt => this.jedesBild(dt),
          fertig: (cv, video) => this.nachBild?.(cv, video),
          linse: () => this.arLinse(),
          verloren: e => this.verloren(e),
          mobil: MOBIL,
          ziele: (p, boden) => this.ziele(p, boden),
          spur: ok => this.hoer.arSpur?.(ok),
          arZuende: () => {
            if (B.ar) B.hoer.arEnde();
          },
        },
        rechte
      );
      await da;
      if (this.arLauf !== ich) {
        ar.ende();
        throw Error('abgebrochen');
      }
      this.ar = ar;
    } catch (e) {
      if (this.arLauf === ich) {
        await da.catch(() => {});
        this.stopAR();
      }
      throw e;
    }
    this.ring ||= leuchtring();
    this.szene.add(this.ring);
    this.wurzel.scale.setScalar(1.2 / this.arLaenge); // zuerst gut 1 m lang, passt in jedes Zimmer
    this.neuHinstellen();
    this.groesse(this.wurzel.scale.x);
    return this.ar.art;
  }
  neuHinstellen() {
    this.ar.wunsch = null;
    this.ar.phase = 'zielen';
    this.arBoden = null;
    this.drehung = 0;
    this.zielDa = false;
    this.wurzel.visible = false;
    this.arAlt = null;
    this.bleibt(1e3); // Beim Zielen wartet das Tier brav an seinem Platz
    this.gier0 = this.welt.wesen.length === 1 ? this.welt.wesen[0].gier : 0;
    this.hoer.arPhase?.('zielen');
  }
  // Die Tiere bleiben für einige Sekunden stehen, solange man sie hinstellt und bewegt
  bleibt(s) {
    for (const w of this.welt.wesen)
      if (w.zustand === 'frei') {
        w.aufgabe = null;
        w.ruhe = 1;
        w.t = 0;
        w.dauer = s;
      }
  }
  // Länge des größten Tiers in Modellmetern: Danach richten sich Abstand und Größe
  get arLaenge() {
    return Math.max(...this.welt.wesen.map(w => w.L));
  }
  // In jedem Bild: Solange gezielt wird, steht das Tier probeweise dort, wohin das Gerät zeigt
  ziele(p, boden) {
    const a = this.ar;
    if (!a || a.phase !== 'zielen') return;
    const K = this.kamera,
      W = this.wurzel,
      G = this.arLaenge * W.scale.x,
      z = (this._z ||= new V()),
      auge = (this._auge ||= new V()).setFromMatrixPosition(K.matrixWorld);
    if (p) z.copy(p);
    else {
      if (boden === null) return;
      const d = this.blickStrahl(0, -0.25).direction,
        f = Math.hypot(d.x, d.z) || 1e-3,
        hoch = Math.max(0.3, auge.y - boden);
      // Blick zu flach oder in den Himmel: ein paar Schritte voraus
      const weit = Math.max(G * 0.7 + 0.35, Math.min(d.y < -0.05 ? (hoch / -d.y) * f : 1e9, Math.max(2.2, G * 1.4 + 0.5)));
      z.set(auge.x + (d.x / f) * weit, boden, auge.z + (d.z / f) * weit);
    }
    // Ein kleines Wackeln der Hand lässt das Tier stehen, erst eine richtige Bewegung nimmt es mit
    const weg = W.position.distanceTo(z),
      frei = Math.max(0.012, auge.distanceTo(z) * 0.03);
    if (!this.zielDa) W.position.copy(z);
    else W.position.lerp(z, 0.25 * THREE.MathUtils.smoothstep(weg, frei * 0.4, frei * 2.5));
    // Das Tier zeigt sich schräg von der Seite
    const gier = Math.atan2(auge.x - W.position.x, auge.z - W.position.z) - 0.75 + this.drehung - this.gier0;
    if (!this.zielDa || Math.abs(Math.sin((gier - W.rotation.y) / 2)) > 0.012) W.rotation.y = gier;
    this.zielDa = true;
    W.visible = true;
    this.arBoden = W.position.y;
  }
  // Leuchtender Ring unter dem Tier: beim Zielen und solange ein Finger es bewegt
  ringBild(dt) {
    const a = this.ar,
      an = a && this.wurzel.visible && (a.phase === 'zielen' || a.fasst || a.nach > 0);
    if (a?.nach > 0) a.nach -= dt;
    if (!this.ring) return;
    this.ring.visible = !!an;
    if (!an) return;
    this.pivot(this.ring.position).y = (this.arBoden ?? this.wurzel.position.y) + 0.004;
    this.ring.scale.setScalar(this.arLaenge * this.wurzel.scale.x * 0.62 * (1 + 0.02 * Math.sin(this.t * 5)));
    this.ring.rotation.y += dt * 0.4;
  }
  hinstellen() {
    if (this.ar?.phase !== 'zielen' || !this.zielDa) return false;
    this.ar.phase = 'steht';
    this.ar.nach = 1.2;
    this.arBoden = this.wurzel.position.y;
    this.licht(this.welt.R, this.wurzel.scale.x, this.welt.raum === 'wasser');
    spiel('schritt_gross', { laut: 0.6 });
    this.bleibt(14);
    this.welt.wesen[0]?.bruell();
    this.hoer.arPhase?.('steht');
    return true;
  }
  blickStrahl(x, y) {
    const K = this.kamera,
      r = new THREE.Ray(new V().setFromMatrixPosition(K.matrixWorld));
    r.direction.set(x, y, 0.5).applyMatrix4(K.projectionMatrixInverse).applyMatrix4(K.matrixWorld).sub(r.origin).normalize();
    return r;
  }
  // Mitte der Tiere im Raum. Um diesen Punkt wird gedreht und vergrößert, auch wenn sie inzwischen umhergelaufen sind
  pivotLokal() {
    const m = new V();
    for (const w of this.welt.wesen) m.add(w.pos);
    return m.divideScalar(this.welt.wesen.length || 1).setY(0);
  }
  pivot(aus = new V()) {
    this.wurzel.updateMatrixWorld();
    return aus.copy(this.pivotLokal()).applyMatrix4(this.wurzel.matrixWorld);
  }
  // Verändert Größe und Drehung, die Tiere bleiben dabei an Ort und Stelle
  umPivot(tu) {
    const a = this.pivot();
    tu();
    const b = this.pivot();
    this.wurzel.position.x += a.x - b.x;
    this.wurzel.position.z += a.z - b.z;
  }
  // Schiebt die Tiere auf dem Boden, dx und dy in Bildpunkten. Rechnet mit dem Blickwinkel statt mit einem Treffer auf dem Boden,
  // darum klappt es auch, wenn der Finger über dem Horizont liegt
  schiebe(dx, dy) {
    const K = this.kamera,
      auge = new V().setFromMatrixPosition(K.matrixWorld),
      p = this.pivot(),
      hoch = Math.max(0.35, auge.y - (this.arBoden ?? 0)),
      vx = p.x - auge.x,
      vz = p.z - auge.z,
      d = Math.max(0.25, Math.hypot(vx, vz)),
      jePx = 2 / K.projectionMatrix.elements[5] / innerHeight, // Bogenmaß je Bildpunkt in der Bildmitte
      G = this.arLaenge * this.wurzel.scale.x,
      weit = Math.max(30, G * 5),
      w = kl(Math.atan2(hoch, d) + dy * jePx, 0.03, 1.5),
      // Aus flachem Winkel würde das Tier sonst davonschießen
      nd = kl(hoch / Math.tan(w), d * 0.8, d * 1.25 + 0.05),
      n = kl(nd, this.arNah(), weit),
      seit = dx * jePx * Math.hypot(d, hoch),
      ux = vx / d,
      uz = vz / d;
    this.ar.wunsch = n;
    this.wurzel.position.x += ux * (n - d) - uz * seit;
    this.wurzel.position.z += uz * (n - d) + ux * seit;
    this.lichtMit();
  }
  arNah(f = this.wurzel.scale.x) {
    return this.arLaenge * f * 0.45 + 0.25;
  }
  // Ein Finger schiebt, zwei Finger drehen, ziehen groß und schieben; kurzes Tippen stellt hin, füttert oder ruft
  arGriff(el) {
    const P = new Map();
    let start = null,
      zwei = null;
    const paar = () => {
      const [a, b] = [...P.values()];
      return { d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), w: Math.atan2(b[1] - a[1], b[0] - a[0]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
    };
    const fasse = v => {
      if (!this.ar || typeof this.ar !== 'object') return;
      this.ar.fasst = v;
      if (!v) this.ar.nach = 0.8;
      if (this.ar.phase === 'steht') this.bleibt(v ? 1e3 : 12);
    };
    for (const n of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'contextmenu']) el.addEventListener(n, e => e.preventDefault(), { passive: false });
    el.addEventListener('pointerdown', e => {
      if (!this.ar || this.ar.laedt) return;
      // Der erste Finger einer neuen Berührung: Reste einer abgebrochenen Geste vergessen
      if (e.isPrimary) P.clear();
      if (P.size >= 2) return;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {}
      P.set(e.pointerId, [e.clientX, e.clientY]);
      zwei = P.size === 2 ? paar() : null;
      if (P.size === 1) start = { x: e.clientX, y: e.clientY, t: performance.now(), zieht: false };
      else {
        start = null;
        fasse(true);
      }
    });
    el.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId);
      if (!p || !this.ar) return;
      const dx = e.clientX - p[0],
        dy = e.clientY - p[1];
      if (P.size === 1 && start) {
        if (!start.zieht) {
          if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 9) return;
          start.zieht = true;
          // Wer beim Zielen gleich zieht, stellt das Tier damit hin
          if (this.ar.phase === 'zielen' && !this.hinstellen()) return void (start = null);
          fasse(true);
        }
        p[0] = e.clientX;
        p[1] = e.clientY;
        this.schiebe(dx, dy);
        return;
      }
      p[0] = e.clientX;
      p[1] = e.clientY;
      if (P.size === 2 && zwei) {
        const n = paar();
        let w = n.w - zwei.w;
        if (w > PI) w -= 2 * PI;
        if (w < -PI) w += 2 * PI;
        this.drehe(-w);
        this.groesse((this.wurzel.scale.x * n.d) / zwei.d);
        if (this.ar.phase === 'steht') this.schiebe(n.x - zwei.x, n.y - zwei.y);
        zwei = n;
      }
    });
    const hoch = e => {
      if (!P.delete(e.pointerId)) return;
      zwei = null;
      if (this.ar && start && !start.zieht && e.type === 'pointerup' && performance.now() - start.t < 700) {
        if (this.ar.phase === 'zielen') this.hinstellen();
        else this.strahl(this.blickStrahl((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2));
      }
      // Bleibt nach dem Zoomen ein Finger liegen, schiebt er weiter
      start = P.size === 1 ? { x: 0, y: 0, t: 0, zieht: true } : null;
      if (!P.size) fasse(false);
    };
    el.addEventListener('pointerup', hoch);
    el.addEventListener('pointercancel', hoch);
    el.addEventListener('lostpointercapture', hoch);
  }
  drehe(w) {
    this.drehung += w;
    if (this.ar?.phase === 'zielen') return;
    this.umPivot(() => (this.wurzel.rotation.y += w));
  }
  lichtMit() {
    const s = this.sonne;
    s.position.sub(s.target.position).add(this.wurzel.position);
    s.target.position.copy(this.wurzel.position);
  }
  // Maßstab für die Originalgröße: In einem Meter Abstand zeigt die Kamera an ihrer langen Seite SICHT Meter.
  // Meldet das Gerät einen anderen Bildwinkel, wird umgerechnet
  get echt() {
    if (!this.ar || this.ar.art === 'webxr') return 1;
    const P = this.kamera.projectionMatrix.elements,
      sieht = 2 / (innerWidth > innerHeight ? P[0] : P[5]);
    return sieht / SICHT;
  }
  arLinse() {
    const K = this.kamera,
      lang = SICHT / 2;
    K.aspect = innerWidth / innerHeight;
    K.fov = (Math.atan(K.aspect > 1 ? lang / K.aspect : lang) * 360) / PI;
    K.updateProjectionMatrix();
  }
  // Taste „Originalgröße“: noch einmal drücken stellt die vorige Größe wieder her
  originalgroesse() {
    const f = this.wurzel.scale.x,
      e = this.echt;
    if (Math.abs(f / e - 1) < 0.01 && this.arAlt) {
      this.groesse(this.arAlt.f);
      if (this.ar.phase === 'steht') this.abstand(this.arAlt.d);
      this.arAlt = null;
      return false;
    }
    this.arAlt = { f, d: this.arAbstand() };
    this.ar.wunsch = kl(this.arAlt.d, this.arNah(e) * 1.6, this.arNah(e) * 2.2);
    this.groesse(e);
    this.ar.nach = 1.5;
    return true;
  }
  arAbstand() {
    const p = this.pivot(),
      k = new V().setFromMatrixPosition(this.kamera.matrixWorld);
    return Math.hypot(p.x - k.x, p.z - k.z);
  }
  abstand(m) {
    const p = this.pivot(),
      k = new V().setFromMatrixPosition(this.kamera.matrixWorld),
      d = Math.hypot(p.x - k.x, p.z - k.z) || 0.01;
    this.wurzel.position.x += ((p.x - k.x) / d) * (m - d);
    this.wurzel.position.z += ((p.z - k.z) / d) * (m - d);
    this.lichtMit();
  }
  // Beliebig groß: von fingerlang bis zu einem halben Kilometer
  groesse(f) {
    const L = this.arLaenge;
    f = kl(f, (0.02 / L) * this.echt, (500 / L) * this.echt);
    this.umPivot(() => this.wurzel.scale.setScalar(f));
    // Wächst das Tier, weicht es zurück, damit niemand in ihm steht; wird es wieder kleiner, kommt es zurück
    if (this.ar?.phase === 'steht') {
      const d = this.arAbstand(),
        w = (this.ar.wunsch ??= d),
        n = Math.max(w, this.arNah(f));
      if (Math.abs(n - d) > 1e-3) this.abstand(n);
    }
    this.licht(this.welt.R, f, this.welt.raum === 'wasser');
    this.hoer.arGroesse?.(f / this.echt, L * (f / this.echt));
  }
  // Was die Landschaft auf der Grafikkarte belegt, wird für AR frei. Beim nächsten Zeichnen lädt three.js es von selbst wieder hoch
  entlaste() {
    const T = new Set(),
      G = new Set(),
      M = new Set();
    for (const g of [this.umgebung.kulisse, this.umgebung.pflanzen, this.draussen.gruppe])
      g.traverse(o => {
        if (o.geometry) G.add(o.geometry);
        if (o.isInstancedMesh) G.add(o);
        for (const m of [o.material].flat()) if (m) M.add(m);
      });
    for (const m of M) for (const v of Object.values(m)) if (v?.isTexture && !v.isRenderTargetTexture && !v.isDataTexture) T.add(v);
    for (const g of G) g.isInstancedMesh ? g.dispatchEvent({ type: 'dispose' }) : g.dispose();
    for (const t of T) t.dispose();
    const s = this.sonne.shadow;
    s.map?.dispose();
    s.map = null;
    s.mapSize.setScalar(MOBIL ? 1024 : 2048);
  }
  stopAR() {
    const a = this.ar;
    this.ar = null;
    this.arLauf = null;
    a?.ende?.();
    this.ring?.removeFromParent();
    if (this.draussen) {
      if (this.welt !== this.draussen) this.welt?.ende();
      this.welt = this.draussen;
      this.welt.gruppe.visible = true;
      this.draussen = null;
    }
    if (!this.umgebung) return;
    this.umgebung.kulisse.visible = true;
    this.umgebung.schatten.visible = false;
    this.szene.fog = this.umgebung.nebel;
    this.umgebung.luftAn?.();
    this.himmelAn();
    this.renderer.setClearColor(this.umgebung.nebelFarbe ?? this.umgebung.W.nebel, 1);
    this.wurzel.position.set(0, 0, 0);
    this.wurzel.rotation.y = 0;
    this.wurzel.scale.setScalar(1);
    this.wurzel.visible = true;
    this.pflanzenAn(true);
    const R = this.welt.R;
    this.kamera.near = R * 0.01;
    this.kamera.far = this.umgebung.rr * 3.2;
    this.kamera.fov = 42;
    this.umgebung.schatten.scale.setScalar(R * 2.4);
    this.licht(R, 1, this.welt.raum === 'wasser');
    this.sonne.shadow.map?.dispose();
    this.sonne.shadow.map = null;
    this.sonne.shadow.mapSize.setScalar(STUFEN[this.guete].schatten);
    this.wetterAn();
    this.gross();
    this.laufe();
  }
  async foto() {
    if (this.ar) return this.ar.foto ? this.ar.foto() : null;
    this.renderer.render(this.szene, this.kamera);
    return new Promise(ok => this.cv.toBlob(ok, 'image/jpeg', 0.92));
  }
}

// Doppelter Lichtring mit Teilstrichen, auf dem das Tier steht
function leuchtring() {
  const g = new THREE.Group(),
    teil = (a, b, o, von = 0, w = PI * 2) =>
      g.add(new THREE.Mesh(new THREE.RingGeometry(a, b, 96, 1, von, w).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x3fd0b5, transparent: true, opacity: o, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })));
  teil(0.97, 1, 0.95);
  teil(0.9, 1.08, 0.13);
  teil(0.74, 0.75, 0.6);
  for (let i = 0; i < 4; i++) teil(1.08, 1.11, 0.8, (i * PI) / 2 + 0.2, 0.6);
  for (let i = 0; i < 36; i++) teil(0.86, 0.89, 0.5, (i * PI) / 18, 0.02);
  return g;
}

// Lichtgestalt für das Hologrammfenster: leuchtende Umrisse, auf Wunsch darin die Knochen
function baueGeist() {
  const szene = new THREE.Scene(),
    ring = leuchtring(),
    uK = { value: 1 },
    huelle = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uK },
      vertexShader: `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN,vB;varying float vY;
void main(){
#include <skinbase_vertex>
#include <beginnormal_vertex>
#include <skinnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 q=modelViewMatrix*vec4(transformed,1.);vN=normalize(transformedNormal);vB=normalize(-q.xyz);gl_Position=projectionMatrix*q;vY=gl_Position.y/gl_Position.w;}`,
      fragmentShader: `varying vec3 vN,vB;varying float vY;uniform float uK;
void main(){float r=pow(1.-abs(dot(normalize(vN),normalize(vB))),1.7);float z=.72+.28*step(.5,fract(vY*44.));gl_FragColor=vec4(vec3(.25,.95,.80)*(.10+r*.95)*z*uK,1.);}`,
    }),
    geo = new THREE.OctahedronGeometry(0.5, 2),
    mat = new THREE.MeshBasicMaterial({ color: 0xfff8ec, toneMapped: false }),
    a = new V(),
    b = new V(),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    g = new V(),
    oben = new V(0, 1, 0);
  let paare = [],
    netz = null;
  szene.add(ring);
  return {
    szene,
    huelle,
    kamera: new THREE.PerspectiveCamera(30, 1, 0.01, 100),
    setze(h) {
      paare = [];
      h.obj.traverse(o => o.isBone && o.parent?.isBone && paare.push([o.parent, o]));
      netz?.removeFromParent();
      netz?.dispose();
      netz = new THREE.InstancedMesh(geo, mat, paare.length * 2);
      netz.frustumCulled = false;
      this.dick = h.a.laenge * 0.011;
      szene.add(netz);
      ring.scale.setScalar(h.mg.b * 0.46);
      ring.position.set(0, h.mg.z.y - h.mg.h / 2, h.mg.z.z);
    },
    art(x) {
      netz.visible = x === 'skelett';
      uK.value = x === 'skelett' ? 0.42 : 1;
    },
    stelle() {
      if (!netz.visible) return;
      paare.forEach(([v, n], i) => {
        a.setFromMatrixPosition(v.matrixWorld);
        b.setFromMatrixPosition(n.matrixWorld);
        const l = a.distanceTo(b),
          d = Math.min(this.dick, l * 0.35);
        q.setFromUnitVectors(oben, g.copy(b).sub(a).divideScalar(l || 1));
        netz.setMatrixAt(i * 2, m.compose(g.copy(a).add(b).multiplyScalar(0.5), q, new V(d, l, d)));
        netz.setMatrixAt(i * 2 + 1, m.compose(b, q, new V(d * 1.7, d * 1.7, d * 1.7)));
      });
      netz.instanceMatrix.needsUpdate = true;
    },
  };
}
