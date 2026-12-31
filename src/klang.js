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
// Regen, Wind, Donner und Strömung entstehen aus gerechnetem Rauschen, ganz ohne Dateien. Alles läuft über „haupt“, also wirkt der Stummschalter.
let rausch = null;
const rauschen = () => {
  if (rausch) return rausch;
  const n = ctx.sampleRate * 5,
    b = (rausch = ctx.createBuffer(2, n, ctx.sampleRate));
  for (let k = 0; k < 2; k++) {
    const d = b.getChannelData(k),
      u = (ctx.sampleRate * 0.4) | 0,
      kopf = new Float32Array(u);
    // rosa Rauschen; das Ende blendet in den Anfang über, damit die Schleife nicht knackt
    let b0 = 0,
      b1 = 0,
      b2 = 0;
    for (let i = 0; i < n + u; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      const x = (b0 + b1 + b2 + w * 0.1848) * 0.16;
      if (i < u) kopf[i] = x;
      if (i < n) d[i] = x;
      else d[i - n] = x * Math.cos(((i - n) / u) * 1.5708) + kopf[i - n] * Math.sin(((i - n) / u) * 1.5708);
    }
  }
  return b;
};
export function wetterklang() {
  const K = {};
  let zu = false;
  const kanal = (art, filter) => {
    if (K[art]) return K[art];
    const q = ctx.createBufferSource(),
      g = ctx.createGain();
    q.buffer = rauschen();
    q.loop = true;
    g.gain.value = 0;
    let z = q;
    const F = filter.map(([typ, f, Q]) => {
      const b = ctx.createBiquadFilter();
      b.type = typ;
      b.frequency.value = f;
      b.Q.value = Q;
      z.connect(b);
      return (z = b);
    });
    z.connect(g);
    g.connect(haupt);
    q.start(0, Math.random() * 4);
    return (K[art] = { q, g, F });
  };
  const aus = (k, s) => {
    k.g.gain.setTargetAtTime(0, ctx.currentTime, s / 4);
    k.q.stop(ctx.currentTime + s);
    k.q.onended = () => k.g.disconnect();
  };
  const stelle = (art, v, filter, ton) => {
    if (zu || !ctx) return;
    if (v < 0.004) {
      if (K[art]) aus(K[art], 0.6);
      delete K[art];
      return;
    }
    const k = kanal(art, filter),
      t = ctx.currentTime;
    k.g.gain.setTargetAtTime(v, t, 0.25);
    if (ton) k.F[0].frequency.setTargetAtTime(ton, t, 0.4);
  };
  return {
    regen: v => {
      stelle('regen', v * 0.34, [
        ['highpass', 900, 0.4],
        ['lowpass', 7500, 0.3],
      ]);
      stelle('prasseln', v * v * 0.3, [['bandpass', 420, 0.5]]);
    },
    // boe 0–1: Der Wind wird in Böen lauter und heller
    wind: (v, boe = 0.5) =>
      stelle(
        'wind',
        v * (0.3 + 0.7 * boe),
        [
          ['bandpass', 380, 0.9],
          ['lowpass', 1500, 0.3],
        ],
        210 + 420 * boe
      ),
    stroemung: v => stelle('stroemung', v * 0.4, [['lowpass', 230, 0.7]]),
    donner(laut = 1, fern = 0.5) {
      if (zu || !ctx || !an || ctx.state !== 'running') return;
      const t = ctx.currentTime,
        dauer = 4.5 + Math.random() * 2.5,
        q = ctx.createBufferSource(),
        f = ctx.createBiquadFilter(),
        g = ctx.createGain(),
        p = g.gain;
      q.buffer = rauschen();
      q.loop = true;
      q.playbackRate.value = 0.55;
      f.type = 'lowpass';
      f.frequency.setValueAtTime(900 - 600 * fern, t);
      f.frequency.exponentialRampToValueAtTime(75, t + dauer);
      p.setValueAtTime(0.0001, t);
      // Grollen: mehrere weiche Schübe, die leiser werden
      p.linearRampToValueAtTime(laut * 2, t + 0.12 + fern * 0.5);
      for (let i = 1; i < 6; i++)
        p.linearRampToValueAtTime(laut * (1.9 - i * 0.3) * (0.45 + Math.random() * 0.6), t + 0.12 + fern * 0.5 + (i * (dauer - 1.4)) / 6);
      p.linearRampToValueAtTime(0.0001, t + dauer);
      q.connect(f);
      f.connect(g);
      g.connect(haupt);
      q.start(t, Math.random() * 4);
      q.stop(t + dauer + 0.1);
      const k = { q, g };
      (K.donner ||= new Set()).add(k);
      q.onended = () => {
        g.disconnect();
        K.donner?.delete(k);
      };
    },
    weg() {
      zu = true;
      for (const k of K.donner || []) {
        k.g.gain.cancelScheduledValues(ctx.currentTime);
        aus(k, 0.5);
      }
      delete K.donner;
      for (const a in K) (aus(K[a], 0.5), delete K[a]);
    },
  };
}
