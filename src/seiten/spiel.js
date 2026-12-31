// Spielbildschirm: lebendige Welt mit Steckbrief, Verhalten, Karte, Steuerkreuz, Futter, Foto, Video, Bearbeiten und AR
import { TIER, TIERE } from '../daten/tiere.js';
import { ORTSNAME } from '../daten/wetter.js';
import { FUTTER, mag } from '../welt.js';
import { arArt, arGrund, arErlaubnis } from '../ar.js';
import { beuteFuer } from '../daten/beute.js';
import { arHilfe, appleGeht, appleKnopf } from './arhilfe.js';
import { waehleOrt } from './orte.js';
import { I } from '../symbole.js';
import * as K from '../klang.js';
import { $, $$, app, S, Z, zahl, kopf, melde, fall, tonKnopf, wechsel, hintergrund, lade, beiWechsel } from './gemein.js';
import { geh, zurueck, schicht, oeffneSchicht, schliesseSchicht } from './wege.js';
import { zeigeTier, werte, KOST } from './tier.js';
import { zeigeWahl } from './wahl.js';
import { MAX, setze, speichere, dialog } from './auswahl.js';
import { maleKarte } from './karte.js';
import { filme, stopp, kannFilm, gib } from './film.js';

let eltern = zeigeWahl;
const bild = n => `<img src="assets/bilder/${n}.webp" alt="" width="50" height="50">`;
const LAUNEN = [
  ['ruhig', 'Ruhig', '#52e08d'],
  ['neugierig', 'Neugierig', '#5fc8ff'],
  ['hungrig', 'Hungrig', '#ffb14a'],
  ['aufgeregt', 'Aufgeregt', '#ff6152'],
];
// Regler für die Größe: gleiche Wege bedeuten gleiche Vergrößerung, von 2 cm bis 500 m
const GR = [Math.log(0.02), Math.log(500)];

export function baueBuehne() {
  app.insertAdjacentHTML(
    'beforeend',
    `<main class="seite" id="p-buehne" hidden>
      <header class="oben">
        <button class="rund" id="b-zurueck" aria-label="Zurück">${I.zurueck}</button>
        <div class="schild"><h2></h2><p></p></div>
        <span class="luecke"></span>
        <button class="btn" id="b-ar" aria-label="Augmented Reality: Tier ins Zimmer stellen">${I.ar}<span>AR</span></button>
        ${tonKnopf()}
      </header>
      <aside class="steckbrief hud" aria-label="Infos zum Tier"></aside>
      <div class="laune hud"><p>${I.herz}<span></span></p><i></i></div>
      <div class="vertrauen">${I.herz}<span></span></div>
      <div class="rechts">
        <canvas id="karte" aria-label="Übersichtskarte"></canvas>
        <div class="verhalten hud"><h3>Verhalten</h3><ul>${LAUNEN.map(([k, n, f]) => `<li data-v="${k}" style="--f:${f}">${n}</li>`).join('')}</ul></div>
      </div>
      <button class="btn" id="b-apple" hidden></button>
      <div class="arziel nur-ar"><button class="btn gold" id="b-hin">${I.landen}<span>Hier hinstellen</span></button></div>
      <div class="groesse hud nur-ar" role="group" aria-label="Größe">
        <button class="rund klein" data-z="0.8" aria-label="Kleiner">${I.minus}</button>
        <input type="range" id="b-regler" min="0" max="1000" aria-label="Größe des Tieres">
        <button class="rund klein" data-z="1.25" aria-label="Größer">${I.plus}</button>
        <output></output>
        <button class="btn gold" id="b-echt" aria-pressed="false">Originalgröße</button>
      </div>
      <div class="kreuz" role="group" aria-label="Tier lenken"><i></i>${[0, 90, 180, 270].map(g => I.pfeil.replace('<svg', `<svg style="--g:${g}deg"`)).join('')}</div>
      <div class="wer" role="group" aria-label="Tier auswählen"></div>
      <div class="pult leiste hud">
        <button id="b-info" class="nicht-ar" aria-label="Steckbrief">${I.info}<span>Info</span></button>
        <button id="b-hier" class="nur-ar" aria-label="Neu hinstellen">${I.ziel}<span>Neu</span></button>
        <button class="nicht-ar" id="b-ort" aria-label="Umgebung wählen">${I.berge}<span>Ort</span></button>
        <button class="nur-ar" data-d="1" aria-label="Nach links drehen">${I.linksrum}<span>Drehen</span></button>
        <button class="mitte" id="b-foto" aria-label="Foto machen">${I.foto}</button>
        <button id="b-video" aria-label="Video aufnehmen">${I.video}<span>Video</span></button>
        <button class="nicht-ar" id="b-werk" aria-label="Welt bearbeiten">${I.stift}<span>Ändern</span></button>
        <button class="nur-ar" data-d="-1" aria-label="Nach rechts drehen">${I.rechtsrum}<span>Drehen</span></button>
      </div>
      <div class="futter hud"><h3>Futter</h3><div>${Object.entries(FUTTER)
        .map(([k, n]) => `<button data-f="${k}" aria-label="${n} werfen">${bild('futter_' + k)}<span>${n}</span></button>`)
        .join('')}</div></div>
      <div class="rufleiste">
        <button class="btn" id="b-ruf">${I.hand}<span>Rufen</span></button>
        <button class="btn nicht-ar" id="b-folge" aria-pressed="false">${I.auge}<span>Folgen</span></button>
      </div>
      <div class="werkbank">
        <button class="btn" id="k-links" aria-label="Nach links drehen">${I.linksrum}</button>
        <button class="btn" id="k-rechts" aria-label="Nach rechts drehen">${I.rechtsrum}</button>
        <button class="btn" id="k-weg" aria-label="Tier entfernen">${I.muell}<span>Entfernen</span></button>
        <div class="bestand hud"></div>
        <button class="btn gold" id="k-fertig">${I.haken}<span>Speichern</span></button>
      </div>
      <div class="tipp" hidden><i>${I.hand}</i></div>
    </main>`
  );
  $('#b-zurueck').onclick = () => {
    if (S.B.ar) return arAus();
    if (S.B.werk) return werkAus();
    zurueck(() => eltern());
  };
  $$('.futter [data-f]').forEach(b => {
    b.onclick = () => nimm(b.dataset.f === S.B.futter ? '' : b.dataset.f);
    ziehbar(b);
  });
  $('#b-ar').onclick = () => (S.B.ar ? arAus() : versuchAR());
  $$('.groesse [data-z]').forEach(b => (b.onclick = () => S.B.zoom(1 / b.dataset.z)));
  $$('.pult [data-d]').forEach(b => (b.onclick = () => S.B.drehe((b.dataset.d * Math.PI) / 8)));
  $('#b-regler').oninput = e => S.B.ar && S.B.groesse((Math.exp(GR[0] + (e.target.value / 1000) * (GR[1] - GR[0])) / S.B.arLaenge) * S.B.echt);
  $('#b-echt').onclick = () => S.B.originalgroesse();
  $('#b-hier').onclick = () => S.B.neuHinstellen();
  $('#b-hin').onclick = () => S.B.hinstellen() || melde('Zeig mit der Kamera auf den Boden');
  $('#b-ort').onclick = () => waehleOrt(TIER[jetzt.ids[0]].raum === 'wasser', jetzt.ort, o => zeigeBuehne(jetzt.ids, jetzt.era, o));
  $('#b-info').onclick = () => {
    const v = document.body.classList.toggle('zeigtinfo');
    $('.steckbrief').hidden = matchMedia('(max-width:720px),(max-height:620px)').matches ? false : !v && !$('.steckbrief').hidden;
  };
  $('#b-ruf').onclick = () => S.B.rufe();
  $('#b-folge').onclick = () => {
    const h = S.B.held;
    if (h) folge(S.B.fok ? null : h.art.id);
  };
  $('#b-video').hidden = !kannFilm();
  $('#b-video').onclick = filme;
  $('#b-werk').onclick = werkAn;
  $('#k-fertig').onclick = () => {
    speichere(jetzt.ids, jetzt.ort);
    werkAus();
  };
  $('#k-links').onclick = () => S.B.werkDrehe(Math.PI / 8);
  $('#k-rechts').onclick = () => S.B.werkDrehe(-Math.PI / 8);
  $('#k-weg').onclick = () => {
    const id = S.B.werk?.w?.art.id;
    if (!id) return melde('Tippe zuerst ein Tier an');
    if (!jetzt.ids.includes(id)) return melde('Dieses Tier gehört als Beute dazu');
    if (jetzt.ids.length < 2) return melde('Ein Tier muss bleiben');
    werkNeu(jetzt.ids.filter(i => i !== id));
  };
  kreuz($('.kreuz'));
  S.B.arGriff($('#argriff'));
  Object.assign(S.B.hoer, {
    arPhase(p) {
      document.body.dataset.ar = p;
      if (p === 'zielen') melde('Zeig auf den Boden. Das Tier steht dort, wohin du zielst');
      if (p === 'steht') melde('Ein Finger schiebt, zwei Finger drehen und machen groß');
    },
    arSpur(ok) {
      if (!ok) melde('Bewege das Gerät langsam und zeig auf den Boden');
    },
    arGroesse(f, meter) {
      const m = meter;
      $('.groesse output').textContent = m < 1 ? `${zahl(Math.round(m * 100))} cm` : `${zahl(Math.round(m * (m < 20 ? 10 : 1)) / (m < 20 ? 10 : 1))} m`;
      $('#b-regler').value = ((Math.log(m) - GR[0]) / (GR[1] - GR[0])) * 1000;
      $('#b-echt').setAttribute('aria-pressed', Math.abs(f - 1) < 0.01);
    },
    beruehrt: w => w.zustand !== 'flucht' && vertraue(w.art.id, 1),
    gewaehlt: werkZeige,
  });
  $('#b-foto').onclick = foto;
  schicht('ar', () => {
    if (!S.B.ar) return;
    S.B.stopAR();
    arUI(false);
  });
  beiWechsel.push(stopp);
  setInterval(stand, 200);
}
async function foto() {
  const b = await S.B.foto();
  if (!b) return melde('Nimm hier bitte die Bildschirmfoto-Taste');
  gib(b, 'paleoklick.jpg');
}

// ---------- Steuerkreuz ----------
function kreuz(k) {
  let nr = null;
  const knopf = $('i', k),
    zieh = e => {
      const r = k.getBoundingClientRect(),
        h = r.width / 2;
      let x = (e.clientX - r.left - h) / h,
        y = (e.clientY - r.top - h) / h;
      const l = Math.max(1, Math.hypot(x, y) / 0.7);
      x /= l;
      y /= l;
      knopf.style.transform = `translate(${x * h}px,${y * h}px)`;
      S.B.steuern(x / 0.7, -y / 0.7);
    },
    los = e => {
      if (e.pointerId !== nr) return;
      nr = null;
      knopf.style.transform = '';
      S.B.steuern(0, 0);
    };
  k.addEventListener('pointerdown', e => {
    nr = e.pointerId;
    k.setPointerCapture(nr);
    zieh(e);
  });
  k.addEventListener('pointermove', e => e.pointerId === nr && zieh(e));
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) k.addEventListener(n, los);
}

// ---------- Anzeigen: Karte, Verhalten, Zufriedenheit ----------
let gezeigt = null,
  warHunger = null;
const vertrauen = (() => {
  try {
    return JSON.parse(localStorage.getItem('pk-vertrauen') || '{}');
  } catch {
    return {};
  }
})();
let vUhr;
function vertraue(id, n) {
  const alt = vertrauen[id] || 0;
  vertrauen[id] = Math.min(100, alt + n);
  if (vertrauen[id] === alt) return;
  try {
    localStorage.setItem('pk-vertrauen', JSON.stringify(vertrauen));
  } catch {}
  const e = $('.vertrauen');
  $('span', e).textContent = `+${n} Vertrauen`;
  e.classList.add('da');
  clearTimeout(vUhr);
  vUhr = setTimeout(() => e.classList.remove('da'), 1700);
}
const verhalten = w => {
  if (/jagen|wehren|flucht/.test(w.zustand) || w.angst > 0.6) return 'aufgeregt';
  if (w.zustand === 'futter' || (w.hunger > 0.75 && w.satt <= 0)) return 'hungrig';
  return w.zustand === 'komm' || w.aufgabe || w.zuKamera > 0 ? 'neugierig' : 'ruhig';
};
function stand() {
  if (S.seite !== 'buehne' || !S.B.welt || document.hidden) return;
  const w = S.B.held;
  if (!w) return;
  maleKarte($('#karte'));
  if (S.B.werk) return;
  if (gezeigt !== w.art.id) {
    gezeigt = w.art.id;
    steckbrief(w.art);
    warHunger = null;
  }
  const v = verhalten(w),
    n = Math.round(Math.max(5, Math.min(100, 96 - w.hunger * 38 - Math.min(1, w.angst) * 34 - (v === 'aufgeregt' ? 14 : 0) + (vertrauen[gezeigt] || 0) * 0.15)));
  $$('.verhalten li').forEach(l => l.classList.toggle('an', l.dataset.v === v));
  $('.laune').style.setProperty('--w', n);
  $('.laune span').textContent = `Zufriedenheit ${n} %`;
  // Frisst es, sinkt der Hunger auf einen Schlag
  if (warHunger?.w === w && warHunger.h - w.hunger > 0.25 && w.zustand === 'futter') vertraue(gezeigt, 5);
  warHunger = { w, h: w.hunger };
  $$('.wer button').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === gezeigt));
  $('#b-folge').setAttribute('aria-pressed', !!S.B.fok);
}
function steckbrief(a) {
  $('.steckbrief').innerHTML = `<img class="portrait" src="assets/bilder/${a.id}.webp" alt=""><h2>${a.name}</h2>
    <p class="kost" data-k="${a.kost}">${a.kost === 'pflanzen' ? I.blatt : I.fleisch}${a.kost === 'alles' ? 'Allesfresser' : KOST[a.kost] === 'Pflanzen' ? 'Pflanzenfresser' : a.kost === 'fisch' ? 'Fischfresser' : 'Fleischfresser'}</p>
    ${werte(a)}</ul><p class="text">${a.satz}</p>
    <button class="btn" id="s-mehr">${I.holo}<span>Mehr Infos</span></button>`;
  $('#s-mehr').onclick = () => zeigeTier(a.id, a.era);
}
function folge(id) {
  if (!id) S.B.fok = null;
  else if (!S.B.fokus(id)) S.B.fokus(id);
  S.B.fokBis = 0;
}

// ---------- Welt bearbeiten ----------
function werkAn() {
  S.B.bearbeite(true);
  document.body.classList.add('bearbeitet');
  $('.tipp').hidden = true;
  bestand();
  melde('Ziehe Tiere an ihren Platz. Mit dem Plus kommt eins dazu');
}
function werkAus() {
  S.B.bearbeite(false);
  document.body.classList.remove('bearbeitet');
}
function bestand() {
  const w = S.B.welt.wesen;
  $('.bestand').innerHTML =
    jetzt.ids
      .map(i => `<button data-w="${i}" aria-pressed="false" aria-label="${TIER[i].name}">${kopf(i, 66)}<small>${w.filter(x => x.art.id === i).length}</small></button>`)
      .join('') + (jetzt.ids.length < MAX ? `<button id="k-dazu" aria-label="Tier hinzufügen">${I.plus}</button>` : '');
  $$('.bestand [data-w]').forEach(b => (b.onclick = () => S.B.werkWaehle(S.B.welt.wesen.find(x => x.art.id === b.dataset.w))));
  const d = $('#k-dazu');
  if (d) d.onclick = dazuWaehlen;
}
const werkZeige = id => $$('.bestand [data-w]').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === id));
function dazuWaehlen() {
  const wasser = TIER[jetzt.ids[0]].raum === 'wasser',
    l = TIERE.filter(a => (a.raum === 'wasser') === wasser && !jetzt.ids.includes(a.id)),
    d = dialog(
      'ortwahl',
      `<div class="ortgitter">${l.map(a => `<button data-t="${a.id}"><img src="assets/bilder/${a.id}.webp" alt="" loading="lazy" style="object-fit:contain">${a.name}</button>`).join('')}</div>`,
      'Wer kommt dazu?'
    );
  $$('[data-t]', d).forEach(
    b =>
      (b.onclick = () => {
        d.close();
        werkNeu([...jetzt.ids, b.dataset.t]);
      })
  );
}
async function werkNeu(ids) {
  await zeigeBuehne(ids, jetzt.era, jetzt.ort);
  if (S.seite === 'buehne' && S.B.welt) werkAn();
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
const frei = e => !document.elementFromPoint(e.clientX, e.clientY)?.closest('.hud,.kreuz,button');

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
  for (const q of ['#b-foto', '#b-video']) $(q).hidden = v === 'webxr' || (q === '#b-video' && !kannFilm());
  if (v) {
    document.body.classList.remove('zeigtinfo');
    $('.tipp').hidden = true;
  }
}
export function arAus() {
  stopp();
  S.B.stopAR();
  arUI(false);
  $('#toast').classList.remove('da');
  schliesseSchicht('ar');
}
let startet = false;
async function versuchAR(webcam, erlaubt) {
  if (startet) return;
  startet = true;
  const rechte = erlaubt || arErlaubnis(); // zuerst, solange der Fingertipp gilt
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
    if (e.message !== 'abgebrochen') arHilfe('kamera', { nochmal: () => versuchAR(), id: jetzt.ids[0] });
  } finally {
    startet = false;
    document.body.classList.remove('ar-start');
  }
}

// Köpfe am Rand: antippen, und die Kamera geht nah an dieses Tier; das Steuerkreuz lenkt es
function werListe(ids) {
  $('.wer').innerHTML =
    ids.length > 1
      ? ids
          .slice(0, 5)
          .map(i => `<button data-w="${i}" aria-pressed="false" aria-label="${TIER[i].name} aus der Nähe">${kopf(i, 50)}</button>`)
          .join('')
      : '';
  $$('.wer button').forEach(b => (b.onclick = () => folge(b.dataset.w)));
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
export async function zeigeBuehne(ids, era, ort, ar) {
  const wasser = TIER[ids[0]].raum === 'wasser',
    dazu = beuteFuer(ids);
  jetzt = { ids, era, ort };
  if (ids.length > 1) setze(ids, ort);
  if (S.seite !== 'buehne') eltern = ids.length === 1 && S.seite === 'holo' ? () => zeigeTier(ids[0], era) : zeigeWahl;
  geh('#welt=' + ids.join(',') + (ort ? '&ort=' + ort : ''), { era });
  wechsel('buehne');
  arUI(false);
  S.B.leer();
  hintergrund(era, wasser);
  gezeigt = null;
  $('.steckbrief').hidden = false;
  $('#p-buehne .schild h2').textContent = 'Lebendige Welt';
  $('#p-buehne .schild p').textContent = Z(era).k;
  $('.tipp').hidden = true;
  nimm(lieblingsfutter(ids));
  const arten = [...new Set([...ids, ...dazu])];
  werListe(arten);
  K.klangbett(wasser ? 'unterwasser' : 'zeitalter/' + era, 0.28);
  const fertig = lade(arten);
  try {
    if (!(await S.B.zeigeWelt(ids, era, { dazu, ort }))) return;
    fertig();
    $('#p-buehne .schild h2').textContent = ORTSNAME[S.B.umgebung.name] || 'Lebendige Welt';
    if (ar) return versuchAR(false, ar);
    tippZeigen();
    const v = S.B.welt.vergroessert[0];
    if (v) melde(`${v.a.name} ist ${zahl(Math.round(v.s))}-fach vergrößert, damit du es siehst`);
  } catch (x) {
    fertig();
    fall(x, () => zeigeBuehne(ids, era, ort));
  }
}
