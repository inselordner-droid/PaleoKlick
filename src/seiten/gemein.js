// Was alle Seiten brauchen: Zustand, Zeitalter, Schreibweisen, Meldungen, Vorlesen, Seitenwechsel und Ladebild
import '../daten/kontinente-daten.js';
import '../daten/kontinente-globus.js';
import '../daten/zeitalter.js';
import { TIERE, TIER } from '../daten/tiere.js';
import { WELTEN } from '../umgebung.js';
import { I } from '../symbole.js';
import * as K from '../klang.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const app = $('#app');
export const ZEIT = window.ZEITALTER;
// B = 3D-Bühne, seite = sichtbare Seite, era = gewähltes Zeitalter
export const S = { B: null, seite: null, era: 'kreide', tier: null };

// Farben der internationalen chronostratigraphischen Tabelle, leicht gedämpft
export const SCHICHT = {
  kambrium: '#7FA056',
  ordovizium: '#2E9A7F',
  silur: '#A9D3AC',
  devon: '#CB8C37',
  karbon: '#67A599',
  perm: '#DE5238',
  trias: '#C07A3A',
  jura: '#3FAFC4',
  kreide: '#86C05C',
  palaeogen: '#F09A5B',
  neogen: '#F2D845',
  eiszeit: '#F1EFA0',
  heute: '#FBF3E0',
};
const BILD = { ordovizium: 'riff', kambrium: 'riff', silur: 'kueste' };
export const weltbild = (era, wasser) => (wasser ? 'riff' : BILD[era] || WELTEN[era].bild);
export const Z = id => ZEIT.find(z => z.id === id);
export const inZeit = id => TIERE.filter(a => a.era === id || a.auch?.includes(id));

export const zahl = n => n.toLocaleString('de-DE');
export const laenge = a => (a.laenge < 1 ? `${zahl(Math.round(a.laenge * 1000) / 10)} cm` : `${zahl(a.laenge)} m`);
export const masse = a => {
  if (a.masse >= 1000) return `${zahl(a.masse / 1000)} t`;
  return a.masse >= 1 ? `${zahl(a.masse)} kg` : `${zahl(a.masse * 1000)} g`;
};
export const kopf = (id, groesse, alt = '') =>
  `<img src="assets/bilder/${id}_kopf.webp" alt="${alt}" width="${groesse}" height="${groesse}">`;

// ---------- Meldungen ----------
let meldeUhr;
export const stilleUhr = () => clearTimeout(meldeUhr);
export function melde(t) {
  const e = $('#toast');
  if (e.classList.contains('fest')) return; // eine Meldung mit Knopf bleibt stehen
  const a = TIERE.filter(a => t.startsWith(a.name)).sort((a, b) => b.name.length - a.name.length)[0]; // „Allosaurus anax“ vor „Allosaurus“
  e.innerHTML = a ? kopf(a.id, 44) : '';
  e.append(t);
  e.classList.add('da');
  clearTimeout(meldeUhr);
  meldeUhr = setTimeout(() => e.classList.remove('da'), 3200);
}
// Laden misslungen: Meldung mit Knopf, der es noch einmal versucht
export const fall = (e, nochmal) => {
  console.error(e);
  clearTimeout(meldeUhr);
  const m = $('#toast');
  m.textContent = navigator.onLine === false ? 'Kein Internet. Das konnte nicht geladen werden.' : 'Das Laden hat nicht geklappt.';
  if (nochmal) {
    m.insertAdjacentHTML('beforeend', '<button class="btn">Noch einmal</button>');
    m.lastChild.onclick = () => {
      m.classList.remove('da', 'fest');
      nochmal();
    };
    m.classList.add('fest');
  }
  m.classList.add('da');
};

// ---------- Ton und Vorlesen ----------
export const tonKnopf = () =>
  `<button class="rund ton" aria-label="Ton an oder aus" aria-pressed="${K.klangAn()}">${K.klangAn() ? I.ton : I.tonaus}</button>`;
export function baueTon() {
  document.addEventListener('pointerdown', () => K.wecken(), { capture: true });
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    K.wecken();
    if (b.classList.contains('ton')) {
      K.schalten(!K.klangAn());
      $$('.ton').forEach(x => {
        x.innerHTML = K.klangAn() ? I.ton : I.tonaus;
        x.setAttribute('aria-pressed', K.klangAn());
      });
    }
    K.spiel('klick', { laut: 0.35 });
  });
}
let sprecher = null;
function sprecherZurueck() {
  if (sprecher) sprecher.innerHTML = I.sprich;
  sprecher = null;
}
export function still() {
  K.stillSprechen();
  sprecherZurueck();
}
export function vorlesen(knopf, text, datei) {
  const lief = sprecher === knopf;
  still();
  if (lief) return;
  sprecher = knopf;
  knopf.innerHTML = I.stopp;
  K.sprich(text, datei, sprecherZurueck);
}

// ---------- Seitenwechsel ----------
export const beiWechsel = [];
export function wechsel(neu) {
  still();
  if ($('#toast').classList.contains('fest')) $('#toast').classList.remove('da', 'fest');
  if (S.B) S.B.fenster = null;
  ladeEnde();
  if (S.B?.ar) S.B.stopAR();
  document.body.dataset.seite = S.seite = neu;
  document.body.classList.remove('ar', 'bearbeitet', 'zeigtinfo');
  $$('.seite', app).forEach(s => (s.hidden = s.id !== 'p-' + neu));
  const dreiD = neu === 'holo' || neu === 'buehne';
  $('#cv').hidden = !dreiD;
  if (!dreiD) S.B?.leer();
  beiWechsel.forEach(f => f(neu));
}

// ---------- Ladebild: die Welt der Tiere, davor ihre Köpfe im Ring der Erdschichten ----------
export function baueLade() {
  const farben = Object.values(SCHICHT);
  $('#lade').style.setProperty(
    '--schichten',
    farben.map((f, i) => `${f} ${(i / farben.length) * 100}% ${((i + 1) / farben.length) * 100}%`).join(',')
  );
}
let ladeNr = 0;
export function hintergrund(era, wasser) {
  const datei = n => `url(${new URL(`assets/welten/${weltbild(era, wasser)}${n}.webp`, document.baseURI)})`;
  document.body.style.setProperty('--schicht', SCHICHT[era]);
  document.body.style.setProperty('--weltbild', `${datei('')}, ${datei('_klein')}`);
}
// Liefert eine Funktion, die das Ladebild wieder ausblendet – aber nur, solange nichts Neues lädt
export function lade(ids) {
  const nr = ++ladeNr;
  $('#lade .koepfe').innerHTML = ids
    .slice(0, 4)
    .map(i => kopf(i, 96))
    .join('');
  document.body.classList.add('laedt');
  return () => nr === ladeNr && ladeEnde();
}
function ladeEnde() {
  ladeNr++;
  document.body.classList.remove('laedt');
}
