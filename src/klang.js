// Klänge: alle Dateien in assets/klang stammen von ElevenLabs. Lautstärke nach Entfernung, Tonhöhe nach Körpergröße.
let ctx,
  haupt,
  an = localStorage.getItem('pk-ton') !== '0';
const puffer = new Map(),
  takt = new Map();
let bett = null,
  spr = null;
export const klangAn = () => an;
export function wecken() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ctx = new A();
    haupt = ctx.createGain();
    haupt.gain.value = an ? 1 : 0;
    const k = ctx.createDynamicsCompressor();
    haupt.connect(k);
    k.connect(ctx.destination);
    ['klick', 'schritt_gross', 'schritt_klein', 'biss', 'holo'].forEach(lade);
  }
  if (ctx.state !== 'running') ctx.resume();
}
export function schalten(v) {
  an = v;
  localStorage.setItem('pk-ton', v ? '1' : '0');
  if (haupt) haupt.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.05);
  if (!v) stillSprechen();
}
function lade(n) {
  if (!puffer.has(n))
    puffer.set(
      n,
      fetch(`assets/klang/${n}.mp3`)
        .then(r => {
          if (!r.ok) throw Error(n);
          return r.arrayBuffer();
        })
        .then(b => ctx.decodeAudioData(b))
        .catch(() => {
          puffer.delete(n);
          return null;
        })
    );
  return puffer.get(n);
}
export async function spiel(n, { laut = 1, hoehe = 1, pause = 0.06, seite = 0 } = {}) {
  if (!ctx || !an || laut < 0.015) return;
  const t = performance.now() / 1000;
  if (t - (takt.get(n) || -9) < pause) return;
  takt.set(n, t);
  const b = await lade(n);
  if (!b) return;
  const q = ctx.createBufferSource(),
    g = ctx.createGain();
  q.buffer = b;
  q.playbackRate.value = hoehe;
  g.gain.value = Math.min(laut, 1.3);
  let z = g;
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, seite));
    g.connect(p);
    z = p;
  }
  q.connect(g);
  z.connect(haupt);
  q.start();
}
export async function klangbett(n, laut = 0.35) {
  if (bett?.n === n) return;
  const alt = bett;
  if (alt?.g) {
    alt.g.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
    setTimeout(() => alt.q.stop(), 2500);
  }
  bett = n ? { n } : null;
  if (!n || !ctx) return;
  const ich = bett,
    b = await lade(n);
  if (!b || bett !== ich) return;
  const q = ctx.createBufferSource(),
    g = ctx.createGain();
  q.buffer = b;
  q.loop = true;
  g.gain.value = 0;
  q.connect(g);
  g.connect(haupt);
  q.start();
  g.gain.setTargetAtTime(laut, ctx.currentTime, 0.8);
  ich.q = q;
  ich.g = g;
}
export function sprich(text, datei, ende) {
  stillSprechen();
  if (!an) schalten(true);
  if (datei) {
    spr = new Audio(datei);
    spr.onended = () => {
      spr = null;
      ende?.();
    };
    spr.play().catch(() => ende?.());
    return;
  }
  if (!window.speechSynthesis) return ende?.();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  u.rate = 0.92;
  const v = speechSynthesis.getVoices().filter(v => v.lang.startsWith('de'));
  u.voice = v.find(v => /premium|enhanced|anna|petra|markus/i.test(v.name)) || v[0] || null;
  u.onend = u.onerror = () => ende?.();
  speechSynthesis.speak(u);
}
export function stillSprechen() {
  if (spr) {
    spr.pause();
    spr = null;
  }
  window.speechSynthesis?.cancel();
}
export const ruf = (a, laut = 1, seite = 0) => {
  if (!a.ruf) return a.raum === 'wasser' && spiel('schwall', { laut: laut * 0.6, hoehe: a.laenge < 1 ? 1.7 : 1.1, pause: 0.5, seite });
  const mitte =
    {
      trex: 12,
      gross: 9,
      schrei: 6,
      fauchen: 6,
      zwitschern: 1,
      kraechzen: 5,
      tief: 24,
      troeten: 9.5,
      grunzen: 6,
      mammut: 5.6,
      tiefvogel: 3.3,
      gurren: 1,
      wal: 11,
      tiefwasser: 13,
      mensch: 1.7,
      grollen: 10,
      brummen: 22,
      muhen: 8,
      krokodil: 14,
      zischen: 13,
      fiepen: 0.45,
      strauss: 6,
      hupen: 8,
      piepen: 1.5,
      schnauben: 5.5,
      bloeken: 1.8,
      gackern: 1.6,
      keckern: 0.8,
      raptor: 2,
    }[a.ruf] || 5;
  spiel(a.ruf, {
    laut,
    seite,
    pause: 0.25,
    hoehe: Math.max(0.72, Math.min(1.5, Math.pow(mitte / a.laenge, 0.28))) * (0.95 + Math.random() * 0.1),
  });
};
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  document.hidden ? (stillSprechen(), ctx.suspend()) : ctx.resume();
});
