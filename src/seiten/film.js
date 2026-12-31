// Fotos und Videos: Das Bild der Bühne (in AR samt Kamerabild) läuft verkleinert auf eine Leinwand, der Browser nimmt sie auf
import { $, S, melde, stilleUhr } from './gemein.js';
const ARTEN = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
let lauf = null;
export const kannFilm = () => !!window.MediaRecorder && !!HTMLCanvasElement.prototype.captureStream;

export async function gib(b, name) {
  const f = new File([b], name, { type: b.type });
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches)
    try {
      return await navigator.share({ files: [f] });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  const l = document.createElement('a');
  l.href = URL.createObjectURL(b);
  l.download = name;
  l.click();
  setTimeout(() => URL.revokeObjectURL(l.href), 9e3);
}
export function filme() {
  if (lauf) return stopp();
  const cv = S.B.arCanvas || S.B.cv,
    k = Math.min(1, 1280 / Math.max(cv.width, cv.height)),
    c = document.createElement('canvas'),
    x = c.getContext('2d', { alpha: false }),
    teile = [];
  c.width = Math.round((cv.width * k) / 2) * 2;
  c.height = Math.round((cv.height * k) / 2) * 2;
  const typ = ARTEN.find(t => MediaRecorder.isTypeSupported(t)),
    r = new MediaRecorder(c.captureStream(30), { mimeType: typ, videoBitsPerSecond: 6e6 });
  let zuletzt = 0;
  S.B.nachBild = (bild, video) => {
    const n = performance.now();
    if (n - zuletzt < 30) return;
    zuletzt = n;
    if (video?.videoWidth) {
      const s = Math.max(c.width / video.videoWidth, c.height / video.videoHeight),
        w = video.videoWidth * s,
        h = video.videoHeight * s;
      x.drawImage(video, (c.width - w) / 2, (c.height - h) / 2, w, h);
    }
    x.drawImage(bild, 0, 0, c.width, c.height);
  };
  r.ondataavailable = e => e.data.size && teile.push(e.data);
  r.onstop = () => {
    if (!teile.length) return melde('Das Video ist leer geblieben. Bitte versuche es noch einmal');
    const b = new Blob(teile, { type: typ.split(';')[0] });
    fertig(b, `paleoklick.${typ.includes('mp4') ? 'mp4' : 'webm'}`);
  };
  r.start(1000);
  lauf = { r, uhr: setTimeout(stopp, 60000) };
  document.body.classList.add('nimmtauf');
  melde('Aufnahme läuft. Tippe noch einmal zum Beenden');
}
export function stopp() {
  if (!lauf) return;
  clearTimeout(lauf.uhr);
  S.B.nachBild = null;
  document.body.classList.remove('nimmtauf');
  if (lauf.r.state !== 'inactive') lauf.r.stop();
  lauf = null;
}
// Teilen geht nur direkt nach einem Fingertipp, darum bekommt das fertige Video einen Knopf
function fertig(b, name) {
  const m = $('#toast');
  stilleUhr();
  m.textContent = 'Dein Video ist fertig.';
  m.insertAdjacentHTML('beforeend', '<button class="btn">Sichern</button>');
  m.classList.add('da', 'fest');
  m.lastChild.onclick = () => {
    m.classList.remove('da', 'fest');
    gib(b, name);
  };
}
