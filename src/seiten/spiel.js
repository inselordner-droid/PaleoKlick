// Spielbildschirm: lebendige Welt mit Futterleiste, Kameraköpfen, Foto und „In echt“
import { TIER } from '../daten/tiere.js';
import { FUTTER, mag } from '../welt.js';
import { arArt, arGrund } from '../ar.js';
import { I } from '../symbole.js';
import * as K from '../klang.js';
import { $, $$, app, S, zahl, kopf, melde, fall, tonKnopf, wechsel, hintergrund, lade } from './gemein.js';
import { geh, zurueck, schicht, oeffneSchicht, schliesseSchicht } from './wege.js';
import { zeigeTier } from './tier.js';
import { zeigeWahl } from './wahl.js';

let eltern = zeigeWahl;
const figur = g => `<i class="figur" style="--g:${g}px"></i>`;
const bild = n => `<img src="assets/bilder/${n}.webp" alt="" width="58" height="58">`;

export function baueBuehne() {
  app.insertAdjacentHTML(
    'beforeend',
    `<main class="seite" id="p-buehne" hidden>
      <header class="oben">
        <button class="rund" id="b-zurueck" aria-label="Zurück">${I.zurueck}</button>
        <span class="luecke"></span>
        <button class="btn amber" id="b-ar">${I.ar}<span>In echt</span></button>
        <button class="rund" id="b-foto" aria-label="Foto machen">${I.foto}</button>
        ${tonKnopf()}
      </header>
      <div class="stufen leiste" role="group" aria-label="Größe">
        <button data-s="klein" aria-label="Klein, passt auf den Tisch">${figur(15)}</button>
        <button data-s="mittel" aria-label="Mittel">${figur(24)}</button>
        <button data-s="echt" aria-label="Echte Größe">${figur(38)}<b>1:1</b></button>
        <button id="b-hier" aria-label="Hierher setzen">${I.ziel}</button>
      </div>
      <div class="wer leiste" role="group" aria-label="Kamera folgt einem Tier"></div>
      <div class="futter leiste">
        <button data-f="" aria-label="Rufen" title="Rufen">${I.hand}</button>
        ${Object.entries(FUTTER)
          .map(([k, n]) => `<button data-f="${k}" aria-label="${n} werfen" title="${n}">${bild('futter_' + k)}</button>`)
          .join('')}
        <button id="b-pfl" aria-pressed="true" aria-label="Pflanzen und Felsen" title="Pflanzen und Felsen">${bild('umgebung')}</button>
      </div>
      <div class="tipp" hidden><i>${I.hand}</i></div>
    </main>`
  );
  $('#b-zurueck').onclick = () => (S.B.ar ? arAus() : zurueck(() => eltern()));
  $$('.futter [data-f]').forEach(b => (b.onclick = () => nimm(b.dataset.f)));
  $('#b-pfl').onclick = e => {
    const v = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', v);
    S.B.pflanzenAn(v);
  };
  $('#b-ar').onclick = () => (S.B.ar ? arAus() : versuchAR());
  $$('.stufen [data-s]').forEach(b => (b.onclick = () => stufe(b.dataset.s)));
  $('#b-hier').onclick = () => (S.B.ar?.art === 'webxr' ? S.B.ar.neu() : S.B.hierher());
  $('#b-foto').onclick = foto;
  schicht('ar', () => {
    if (!S.B.ar) return;
    S.B.stopAR();
    arUI(false);
  });
}
async function foto() {
  const b = await S.B.foto();
  if (!b) return melde('Nimm hier bitte die Bildschirmfoto-Taste');
  const f = new File([b], 'paleoklick.jpg', { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches)
    return navigator.share({ files: [f] }).catch(() => {});
  const l = document.createElement('a');
  l.href = URL.createObjectURL(b);
  l.download = 'paleoklick.jpg';
  l.click();
  setTimeout(() => URL.revokeObjectURL(l.href), 9e3);
}
function nimm(f) {
  S.B.futter = f || null;
  $$('.futter [data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f));
}
function stufe(s) {
  S.B.setzeStufe(s);
  $$('.stufen [data-s]').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === s));
}

// ---------- In echt ----------
function arUI(v) {
  document.body.classList.toggle('ar', v);
  document.body.classList.toggle('ar-wasser', v && S.B.welt?.raum === 'wasser');
  $('#b-pfl').setAttribute('aria-pressed', !v);
  $('#b-ar span').textContent = v ? '3D-Ansicht' : 'In echt';
  $('#b-ar').firstElementChild.outerHTML = v ? I.wuerfel : I.ar;
  if (v) stufe('mittel');
}
export function arAus() {
  S.B.stopAR();
  arUI(false);
  schliesseSchicht('ar');
}
async function versuchAR() {
  const art = await arArt();
  if (!art) return melde(arGrund());
  melde('Kamera wird gestartet …');
  try {
    const a = await S.B.startAR(art);
    arUI(true);
    oeffneSchicht('ar');
    if (a !== 'webxr') melde('Beweg das Gerät langsam, dann stehen die Tiere fest im Raum');
  } catch (e) {
    console.warn(e);
    arUI(false);
    melde('Die Kamera ist nicht erlaubt. Du siehst die Tiere jetzt in 3D.');
  }
}

// Köpfe am Rand: antippen, und die Kamera geht nah an dieses Tier
function werListe(ids) {
  $('.wer').innerHTML = ids
    .map(i => `<button data-w="${i}" aria-pressed="false" aria-label="${TIER[i].name} aus der Nähe">${kopf(i, 54)}</button>`)
    .join('');
  $$('.wer button').forEach(
    b =>
      (b.onclick = () => {
        const an = S.B.fokus(b.dataset.w);
        $$('.wer button').forEach(x => x.setAttribute('aria-pressed', an && x === b));
      })
  );
}
function tippZeigen() {
  const e = $('.tipp');
  e.hidden = false;
  const weg = () => {
    e.hidden = true;
    $('#cv').removeEventListener('pointerdown', weg);
  };
  $('#cv').addEventListener('pointerdown', weg);
  setTimeout(weg, 9000);
}
// Zu Beginn liegt das Futter bereit, das am besten zu den Tieren passt
const lieblingsfutter = ids =>
  ['fleisch', 'pflanze', 'fisch'].find(f => ids.some(i => mag(TIER[i], f) && (f !== 'fleisch' || TIER[i].kost === 'fleisch'))) || 'pflanze';

export async function zeigeBuehne(ids, era, direktAR) {
  const wasser = TIER[ids[0]].raum === 'wasser';
  eltern = ids.length === 1 ? () => zeigeTier(ids[0], era) : zeigeWahl;
  geh('#welt=' + ids.join(','), { era });
  wechsel('buehne');
  arUI(false);
  S.B.leer();
  hintergrund(era, wasser);
  $('#b-pfl').setAttribute('aria-pressed', true);
  $('.tipp').hidden = true;
  nimm(lieblingsfutter(ids));
  const arten = [...new Set(ids)];
  werListe(arten);
  K.klangbett(wasser ? 'unterwasser' : 'zeitalter/' + era, 0.28);
  const fertig = lade(arten),
    erlaubt = direktAR ? arArt() : null;
  try {
    if (!(await S.B.zeigeWelt(ids, era))) return;
    fertig();
    tippZeigen();
    const v = S.B.welt.vergroessert[0];
    if (v) melde(`${v.a.name} ist ${zahl(Math.round(v.s))}-fach vergrößert, damit du es siehst`);
    if (direktAR) (await erlaubt) ? await versuchAR() : melde(arGrund());
  } catch (x) {
    fertig();
    fall(x);
  }
}
