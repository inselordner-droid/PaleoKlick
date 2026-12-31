// Ein Tier groß in 3D auf seinem Stück Erde, links die Tafel, rechts das Hologrammfenster
import { TIER, TIERE } from '../daten/tiere.js';
import { I } from '../symbole.js';
import * as K from '../klang.js';
import { arErlaubnis } from '../ar.js';
import { $, $$, app, S, Z, ZEIT, SCHICHT, inZeit, zahl, laenge, masse, tonKnopf, vorlesen, wechsel, hintergrund, lade, fall } from './gemein.js';
import { geh, zurueck } from './wege.js';
import { zeigeGlobus } from './globus.js';
import { zeigeBuehne } from './spiel.js';
import { A, schalte, beiAuswahl } from './auswahl.js';

export const KOST = { fleisch: 'Fleisch', pflanzen: 'Pflanzen', fisch: 'Fisch', alles: 'Fast alles' };
const GANG = {
  land: [
    ['steh', 'Stehen'],
    ['gehen', 'Gehen'],
    ['renn', 'Rennen'],
  ],
  wasser: [
    ['wellchen', 'Treiben'],
    ['welle', 'Schwimmen'],
    ['wellen', 'Schnell'],
  ],
  luft: [
    ['landen', 'Landen'],
    ['flieg', 'Fliegen'],
    ['flieg2', 'Schnell'],
  ],
};
const alter = a => {
  if (a.zeit >= 1) return `${zahl(a.zeit)} Mio. Jahre`;
  return a.zeit > 0.001 ? `${zahl(Math.round(a.zeit * 1e6))} Jahre` : 'heute';
};
const wann = a => (a.zeit > 0.001 ? `vor ${alter(a)}n` : 'heute');
export const tempo = a => `${zahl(Math.max(1, Math.round((a.raum === 'luft' ? a.flugv || a.lauf : a.lauf) * 3.6)))} km/h`;

export function baueTier() {
  app.insertAdjacentHTML(
    'beforeend',
    `<main class="seite" id="p-holo" hidden>
      <header class="oben">
        <button class="rund" id="h-zurueck" aria-label="Zurück">${I.zurueck}</button>
        <div class="schild"><h2></h2><p class="satz"></p></div>
        <span class="luecke"></span>
        ${tonKnopf()}
      </header>
      <aside class="info hud" aria-label="Infos zum Tier"></aside>
      <aside class="fenster hud">
        <div class="wahlreiter" role="tablist">
          <button role="tab" data-f="holo">Hologramm</button><button role="tab" data-f="skelett">Skelett</button><button role="tab" data-f="mass" id="h-kind">Größe</button>
        </div>
        <div class="loch"></div><div class="massfeld" hidden></div>
      </aside>
      <div class="pult">
        <button class="rund klein" id="h-vor" aria-label="Vorheriges Tier">${I.zurueck}</button>
        <div class="leiste hud"><span class="gaenge" role="group" aria-label="Bewegung"></span><button class="mitte" id="h-ruf" aria-label="Rufen">${I.ruf}</button></div>
        <button class="rund klein" id="h-nach" aria-label="Nächstes Tier">${I.weiter}</button>
      </div>
      <div class="tun">
        <button class="btn" id="h-ar">${I.ar}<span>In mein Zimmer</span></button>
        <button class="btn" id="h-mit"></button>
        <button class="btn gold" id="h-echt">${I.berge}<span>In seine Welt</span></button>
      </div>
    </main>`
  );
  $('#h-zurueck').onclick = () => zurueck(zeigeGlobus);
  $('#h-ruf').onclick = () => S.B.holoRuf();
  $('#h-vor').onclick = () => blaettern(-1);
  $('#h-nach').onclick = () => blaettern(1);
  $('#h-mit').onclick = () => schalte(S.tier);
  $('#h-echt').onclick = () => zeigeBuehne([S.tier], S.era);
  // Die Erlaubnis für Bewegungssensoren gilt nur direkt im Fingertipp
  $('#h-ar').onclick = () => zeigeBuehne([S.tier], S.era, null, arErlaubnis());
  $$('.fenster [data-f]').forEach(b => (b.onclick = () => fenster(b.dataset.f)));
  beiAuswahl(mitKnopf);
  addEventListener('resize', rand);
}
const mitKnopf = () => {
  const an = A.ids.includes(S.tier);
  $('#h-mit').innerHTML = `${an ? I.haken : I.plus}<span>${an ? 'In deiner Welt' : 'Zur Welt dazu'}</span>`;
  $('#h-mit').setAttribute('aria-pressed', an);
};
function blaettern(d) {
  const l = TIERE,
    i = l.indexOf(TIER[S.tier]);
  zeigeTier(l[(i + d + l.length) % l.length].id, undefined, true);
}
function gang(n) {
  S.B?.holoGang(n);
  $$('.gaenge button').forEach((b, i) => b.setAttribute('aria-pressed', i === n));
}
let art = 'holo';
function fenster(f) {
  art = f;
  $$('.fenster [data-f]').forEach(b => b.setAttribute('aria-selected', b.dataset.f === f));
  $('.loch').hidden = f === 'mass';
  $('.massfeld').hidden = f !== 'mass';
  S.B.fenster = f === 'mass' ? null : { el: $('.loch'), art: f };
  S.B.holoVergleich(f === 'mass');
}

// Größe als Bild: Tier und Kind (oder Bleistift) im selben Maßstab
const KIND = `<svg viewBox="0 0 40 100" aria-hidden="true"><circle cx="20" cy="12" r="11"/>
  <path d="M11 28q9-5 18 0l3 3 6-17q3-2 4 1l-7 24-5 4v14l-2 42q-4 3-7 0l-1-34-1 34q-4 3-7 0l-2-42V43l-4 16q-3 2-5-1l4-25z"/></svg>`;
const STIFT = '<svg viewBox="0 0 170 11" aria-hidden="true"><path d="M0 5.5L20 0h150v11H20z"/></svg>';
// Die Bilder sind 3:2, darum begrenzt auch die Höhe des Feldes die Breite des Tieres
const massBild = (t, b, h) => {
  const klein = t.laenge < 0.6,
    tb = Math.min(b, h * 1.42, klein ? 999 : ((h * 0.66) / 1.3) * t.laenge),
    daneben = Math.max(5, ((klein ? 0.17 : 1.3) / t.laenge) * tb).toFixed(1);
  return `<span class="massbild" style="height:${h}px">
    <img src="assets/bilder/${t.id}.webp" alt="" style="width:${tb.toFixed(0)}px">
    <i class="${klein ? 'stift' : 'kindchen'}" style="${klein ? 'width' : 'height'}:${daneben}px">${klein ? STIFT : KIND}</i>
  </span>`;
};
export const werte = t => `<ul class="werte">
    <li aria-label="Länge ${laenge(t)}">${I.groesse}<span>Länge</span><b>${laenge(t)}</b></li>
    <li aria-label="Gewicht ${masse(t)}">${I.waage}<span>Gewicht</span><b>${masse(t)}</b></li>
    <li aria-label="Futter: ${KOST[t.kost]}">${t.kost === 'pflanzen' ? I.blatt : t.kost === 'fisch' ? I.fisch : I.fleisch}<span>Frisst</span><b>${KOST[t.kost]}</b></li>
    <li aria-label="Tempo bis ${tempo(t)}">${I.tacho}<span>Tempo</span><b>bis ${tempo(t)}</b></li>`;
const tafel = t => `<h2>${t.name}</h2><p class="zeitalter">${Z(t.era).k}, ${wann(t)}</p>
  ${werte(t)}<li aria-label="Fundort ${t.land}">${I.ort}<span>Fundort</span><b>${t.land}</b></li></ul>
  <div class="fakt">
    <button id="h-fakt" aria-label="Nächster Fakt">
      <p aria-live="polite"></p><span class="punkte">${t.fakten.map(() => '<i></i>').join('')}</span>
    </button>
    <button class="rund klein" id="h-lesen" aria-label="Vorlesen">${I.sprich}</button>
  </div>`;

export async function zeigeTier(id, era = TIER[id].era, ersetzt) {
  const t = TIER[id];
  S.tier = id;
  S.era = inZeit(era).includes(t) ? era : t.era;
  geh('#tier=' + id, { era: S.era }, ersetzt);
  wechsel('holo');
  hintergrund(S.era, t.raum === 'wasser');
  $('#p-holo .schild h2').textContent = t.name;
  $('.satz').textContent = t.satz;
  $('.gaenge').innerHTML = GANG[t.raum].map(([i, n]) => `<button aria-label="${n}">${I[i]}<span>${n}</span></button>`).join('');
  $$('.gaenge button').forEach((b, i) => (b.onclick = () => gang(i)));
  gang(t.raum === 'luft' ? 1 : 0);
  $('.info').innerHTML = tafel(t);
  $('.massfeld').innerHTML = `${massBild(t, 210, 170)}<b>${laenge(t)}</b>`;
  mitKnopf();
  let nr = -1;
  const fakt = () => {
    nr = (nr + 1) % t.fakten.length;
    $('.fakt p').textContent = t.fakten[nr];
    $$('.punkte i').forEach((p, i) => p.classList.toggle('an', i === nr));
  };
  fakt();
  $('#h-fakt').onclick = fakt;
  $('#h-lesen').onclick = e => vorlesen(e.currentTarget, `${t.name}. ${t.satz} ${t.fakten.join(' ')}`);
  K.klangbett(t.raum === 'wasser' ? 'unterwasser' : 'zeitalter/' + S.era, 0.16);
  const fertig = lade([id]);
  rand();
  const n = ZEIT.findIndex(z => z.id === S.era),
    farben = ZEIT.slice(0, n + 1).reverse();
  try {
    await S.B.zeigeHolo(id, { era: S.era, farben: farben.map(z => SCHICHT[z.id]).concat('#8E8A94', '#6F6B78') });
  } catch (e) {
    if (S.tier === id && S.seite === 'holo') fall(e, () => zeigeTier(id, era));
  }
  if (S.tier !== id || S.seite !== 'holo') return;
  fertig();
  fenster(art);
  rand();
}
// Der Platz zwischen Tafel, Fenster und Leiste gehört dem Tier
function rand() {
  if (S.seite !== 'holo') return;
  const kasten = q => {
      const r = $(q).getBoundingClientRect();
      return r.width ? r : null;
    },
    i = kasten('.info'),
    f = kasten('.fenster'),
    p = kasten('.pult'),
    oben = $('#p-holo .oben').getBoundingClientRect().bottom,
    unten = innerHeight - p.top + 8,
    schmal = i.width > innerWidth * 0.7;
  if (schmal) return S.B.frei(0, innerHeight - i.top + 6, oben);
  // Im Hochformat reicht die Breite neben den Tafeln nicht: dann steht das Tier darunter
  if (innerWidth < innerHeight) return S.B.frei(0, innerHeight - kasten('.tun').top + 8, Math.max(i.bottom, f?.bottom || 0));
  S.B.frei(f ? innerWidth - f.left : innerWidth - kasten('.tun').left, unten, oben, i.right);
}
