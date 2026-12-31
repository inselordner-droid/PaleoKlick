// Wenn AR hier nicht geht, sagt eine Karte warum und was hilft. Niemals still zurück in die 3D-Welt.
import { I } from '../symbole.js';
import { qr } from '../qr.js';
import { $ } from './gemein.js';
import { usdzVon, kannQuickLook, zeigeQuickLook } from '../usdz.js';
const TEXT = {
  rechner: ['AR geht mit Tablet oder Handy', 'Scanne den Code mit der Kamera. Dann öffnet sich diese Welt dort, und du tippst auf „AR“.'],
  https: ['Diese Adresse ist nicht sicher genug', 'Für die Kamera muss die Adresse mit https beginnen.'],
  kamera: [
    'Die Kamera ist nicht freigegeben',
    'Tippe noch einmal und erlaube Kamera und Bewegung. Kommt keine Frage mehr: Lade die Seite neu, oder erlaube die Kamera in den Einstellungen des Browsers für diese Seite.',
  ],
};
// Zweiter Weg am iPad: Apples eigene AR-Ansicht. Sie braucht eine Datei des Tiers, und die muss vor dem Tipp fertig sein
let bau = {};
export const appleGeht = kannQuickLook;
export function appleKnopf(b, id, wort) {
  b.innerHTML = `${I.ar}<span></span>`;
  b.hidden = false;
  const s = $('span', b),
    fertig = blob => {
      b.disabled = false;
      s.textContent = wort;
      b.onclick = () => zeigeQuickLook(blob);
    };
  b.disabled = true;
  s.textContent = 'Wird vorbereitet';
  if (bau.id !== id) bau = { id, p: usdzVon(id, t => bau.melde?.(t)) };
  const meins = bau;
  meins.melde = t => (s.textContent = `Wird vorbereitet ${Math.round(t * 100)} %`);
  meins.p.then(fertig, e => {
    console.warn('Apple-AR:', e);
    if (bau === meins) bau = {};
    b.hidden = true;
  });
}
// Auf dem Mac kennt das Startprogramm die Adresse für das Tablet im selben WLAN
const adresse = async () => {
  const hier = location.pathname + location.hash;
  if (!/^(localhost|127\.)/.test(location.hostname)) return location.origin + hier;
  const a = await fetch('__adresse')
    .then(r => (r.ok ? r.text() : ''))
    .catch(() => '');
  return /^https:\/\/[\d.]+:\d+$/.test(a) ? a + hier : null;
};
export async function arHilfe(grund, { webcam, nochmal, id } = {}) {
  let d = $('#arhilfe');
  if (!d) {
    document.body.insertAdjacentHTML('beforeend', '<dialog id="arhilfe"></dialog>');
    d = $('#arhilfe');
    d.onclick = e => e.target === d && d.close();
  }
  const [t, s] = TEXT[grund],
    url = grund === 'rechner' ? await adresse() : null,
    bild = url ? qr(url) : '';
  d.innerHTML = `<button class="rund" aria-label="Schließen">${I.x}</button><h2>${t}</h2>
    ${bild}
    <p>${grund === 'rechner' && !bild ? 'Öffne PaleoKlick auf dem Tablet oder Handy und tippe dort auf „AR“.' : s}</p>
    ${nochmal ? `<button class="btn amber" data-n>${I.ar}<span>Noch einmal</span></button>` : ''}
    ${id && appleGeht() ? '<button class="btn" data-a></button>' : ''}
    ${webcam ? `<button class="btn" data-w>${I.foto}<span>Hier mit der Webcam</span></button>` : ''}`;
  $('.rund', d).onclick = () => d.close();
  for (const [q, f] of [
    ['[data-n]', nochmal],
    ['[data-w]', webcam],
  ])
    if (f)
      $(q, d).onclick = () => {
        d.close();
        f();
      };
  if ($('[data-a]', d)) appleKnopf($('[data-a]', d), id, 'Mit Apple-AR öffnen');
  d.showModal();
}
