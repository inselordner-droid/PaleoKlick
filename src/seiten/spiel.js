// Spielbildschirm: lebendige Welt mit Futterleiste, Kameraköpfen, Foto und „In echt“
import { TIER } from '../daten/tiere.js';
import { FUTTER, mag } from '../welt.js';
import { arArt, arGrund, arErlaubnis } from '../ar.js';
import { beuteFuer } from '../daten/beute.js';
import { arHilfe, appleGeht, appleKnopf } from './arhilfe.js';
import { waehleOrt } from './orte.js';
import { I } from '../symbole.js';
import * as K from '../klang.js';
import { $, $$, app, S, zahl, kopf, melde, fall, tonKnopf, wechsel, hintergrund, lade } from './gemein.js';
import { geh, zurueck, schicht, oeffneSchicht, schliesseSchicht } from './wege.js';
import { zeigeTier } from './tier.js';
import { zeigeWahl } from './wahl.js';

let eltern = zeigeWahl;
const bild = n => `<img src="assets/bilder/${n}.webp" alt="" width="58" height="58">`;

export function baueBuehne() {
  app.insertAdjacentHTML(
    'beforeend',
    `<main class="seite" id="p-buehne" hidden>
      <header class="oben">
        <button class="rund" id="b-zurueck" aria-label="Zurück">${I.zurueck}</button>
        <span class="luecke"></span>
        <button class="btn amber" id="b-ar" aria-label="Augmented Reality: Tier ins Zimmer stellen">${I.ar}<span>AR</span></button>
        <button class="rund" id="b-ort" aria-label="Umgebung wählen">${I.berge}</button>
        <button class="rund" id="b-foto" aria-label="Foto machen">${I.foto}</button>
        ${tonKnopf()}
      </header>
      <div class="stufen leiste" role="group" aria-label="Größe und Drehung">
        <button data-d="1" aria-label="Nach links drehen">${I.linksrum}</button>
        <button data-z="0.8" aria-label="Kleiner">${I.minus}</button>
        <button data-s="echt" aria-label="Echte Größe"><b>1:1</b></button>
        <button data-z="1.25" aria-label="Größer">${I.plus}</button>
        <button data-d="-1" aria-label="Nach rechts drehen">${I.rechtsrum}</button>
        <button id="b-hier" aria-label="Neu hinstellen">${I.ziel}</button>
      </div>
      <div class="arziel"><button class="btn amber gross" id="b-hin">${I.landen}<span>Hier hinstellen</span></button></div>
      <button class="btn" id="b-apple" hidden></button>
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
  $$('.futter [data-f]').forEach(b => {
    b.onclick = () => nimm(b.dataset.f);
    if (b.dataset.f) ziehbar(b);
  });
  $('#b-pfl').onclick = e => {
    const v = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', v);
    S.B.pflanzenAn(v);
  };
  $('#b-ar').onclick = () => (S.B.ar ? arAus() : versuchAR());
  $$('.stufen [data-z]').forEach(b => (b.onclick = () => S.B.zoom(1 / b.dataset.z)));
  $$('.stufen [data-d]').forEach(b => (b.onclick = () => S.B.drehe((b.dataset.d * Math.PI) / 8)));
  $('.stufen [data-s]').onclick = () => S.B.setzeStufe('echt');
  $('#b-hier').onclick = () => S.B.neuHinstellen();
  $('#b-hin').onclick = () => S.B.hinstellen() || melde('Zeig mit der Kamera auf den Boden');
  $('#b-ort').onclick = () => waehleOrt(TIER[jetzt.ids[0]].raum === 'wasser', jetzt.ort, o => zeigeBuehne(jetzt.ids, jetzt.era, o));
  S.B.arGriff($('#argriff'));
  Object.assign(S.B.hoer, {
    arPhase(p) {
      document.body.dataset.ar = p;
      if (p === 'zielen') melde('Zeig auf den Boden. Das Tier steht dort, wohin du zielst');
      if (p === 'steht') melde('Ein Finger schiebt, zwei Finger drehen und machen groß');
    },
    arGroesse(f) {
      $('.stufen [data-s] b').textContent = f === 1 ? '1:1' : `${Math.max(1, Math.round(f * 100))} %`;
      $('.stufen [data-s]').setAttribute('aria-pressed', f === 1);
    },
  });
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
// Futter aus der Leiste in die Welt ziehen und fallen lassen
function ziehbar(b) {
  let da = null;
  const weg = () => {
    da?.bild?.remove();
    da = null;
  };
  b.addEventListener('pointerdown', e => {
    da = { x: e.clientX, y: e.clientY };
    b.setPointerCapture(e.pointerId);
  });
  b.addEventListener('pointermove', e => {
    if (!da) return;
    if (!da.bild) {
      if (Math.hypot(e.clientX - da.x, e.clientY - da.y) < 10) return;
      da.bild = b.querySelector('img').cloneNode();
      da.bild.className = 'zug';
      document.body.append(da.bild);
      nimm(b.dataset.f);
    }
    da.bild.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-62%)`;
    da.bild.classList.toggle('nein', !frei(e));
  });
  b.addEventListener('pointerup', e => {
    if (da?.bild && frei(e)) S.B.wirfAuf(e.clientX, e.clientY, b.dataset.f);
    weg();
  });
  b.addEventListener('pointercancel', weg);
}
const frei = e => !document.elementFromPoint(e.clientX, e.clientY)?.closest('.leiste,button');

// ---------- AR ----------
function arUI(v) {
  document.body.classList.toggle('ar', !!v);
  document.body.classList.toggle('ar-wasser', !!v && S.B.welt?.raum === 'wasser');
  if (!v) {
    delete document.body.dataset.ar;
    $('#b-apple').hidden = true;
  }
  $('#b-ar span').textContent = v ? '3D' : 'AR';
  $('#b-ar').firstElementChild.outerHTML = v ? I.wuerfel : I.ar;
  $('#b-foto').hidden = v === 'webxr';
}
export function arAus() {
  S.B.stopAR();
  arUI(false);
  $('#toast').classList.remove('da');
  schliesseSchicht('ar');
}
let startet = false;
async function versuchAR(webcam) {
  if (startet) return;
  startet = true;
  const rechte = arErlaubnis(); // zuerst, solange der Fingertipp gilt
  try {
    const art = webcam === true ? 'kamera' : await arArt();
    if (!art) return arHilfe(arGrund(), { webcam: () => versuchAR(true), id: jetzt.ids[0] });
    melde('Kamera wird gestartet …');
    document.body.classList.add('ar-start');
    const a = await S.B.startAR(art, rechte);
    arUI(a);
    oeffneSchicht('ar');
    // Ohne Raumerkennung bleibt am iPad der Weg über Apples AR-Ansicht
    if (a === 'kamera' && appleGeht()) appleKnopf($('#b-apple'), jetzt.ids[0], 'Herumlaufen mit Apple-AR');
    if (a === 'kamera' && webcam !== true) melde('Drehen und Schieben geht. Zum Herumlaufen fehlt hier die Raumerkennung');
  } catch (e) {
    console.warn(e);
    arUI(false);
    if (e.message !== 'abgebrochen') arHilfe('kamera', { nochmal: versuchAR, id: jetzt.ids[0] });
  } finally {
    startet = false;
    document.body.classList.remove('ar-start');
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

let jetzt = null;
export async function zeigeBuehne(ids, era, ort) {
  const wasser = TIER[ids[0]].raum === 'wasser',
    dazu = beuteFuer(ids);
  jetzt = { ids, era, ort };
  if (S.seite !== 'buehne') eltern = ids.length === 1 && S.seite !== 'wahl' ? () => zeigeTier(ids[0], era) : zeigeWahl;
  geh('#welt=' + ids.join(',') + (ort ? '&ort=' + ort : ''), { era });
  wechsel('buehne');
  arUI(false);
  S.B.leer();
  hintergrund(era, wasser);
  $('#b-pfl').setAttribute('aria-pressed', true);
  $('.tipp').hidden = true;
  nimm(lieblingsfutter(ids));
  const arten = [...new Set([...ids, ...dazu])];
  werListe(arten);
  K.klangbett(wasser ? 'unterwasser' : 'zeitalter/' + era, 0.28);
  const fertig = lade(arten);
  try {
    if (!(await S.B.zeigeWelt(ids, era, { dazu, ort }))) return;
    fertig();
    tippZeigen();
    const v = S.B.welt.vergroessert[0];
    if (v) melde(`${v.a.name} ist ${zahl(Math.round(v.s))}-fach vergrößert, damit du es siehst`);
  } catch (x) {
    fertig();
    fall(x);
  }
}
