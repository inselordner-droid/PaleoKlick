// Auswahl: Wer soll sich treffen?
import { TIERE, TIER, jagt } from '../daten/tiere.js';
import { I } from '../symbole.js';
import * as K from '../klang.js';
import { $, $$, app, S, ZEIT, SCHICHT, weltbild, zahl, laenge, kopf, melde, tonKnopf, wechsel } from './gemein.js';
import { geh, zurueck } from './wege.js';
import { trupp } from '../welt.js';
import { zeigeGlobus } from './globus.js';
import { zeigeBuehne } from './spiel.js';
import { waehleOrt, ortKnopf } from './orte.js';

const IDEEN = [
  ['Das große Duell', ['tyrannosaurus', 'triceratops']],
  ['Mammutjagd', ['urmensch', 'mammut']],
  ['Kreide-Safari', ['tyrannosaurus', 'parasaurolophus', 'ankylosaurus', 'pteranodon', 'pachycephalosaurus']],
  ['Riesenhai und Urwale', ['megalodon', 'basilosaurus']],
  ['Mensch trifft T. rex', ['urmensch', 'tyrannosaurus']],
];
const MAX = 8;
let reiter = 'land',
  wahl = [],
  ort = null;
const bild = (id, b, h) => `<img src="assets/bilder/${id}.webp" alt="" loading="lazy" width="${b}" height="${h}">`;
const passt = a => (a.raum === 'wasser') === (reiter === 'wasser');

export function baueWahl() {
  app.insertAdjacentHTML(
    'beforeend',
    `<main class="seite" id="p-wahl" hidden>
      <header class="oben">
        <button class="rund" id="w-zurueck" aria-label="Zurück zur Weltkugel">${I.zurueck}</button>
        <h2>Wer soll sich treffen?</h2>
        <span class="luecke"></span>
        ${tonKnopf()}
      </header>
      <div class="reiter" role="tablist">
        <button role="tab" data-r="land" aria-label="Land und Luft">${bild('triceratops', 66, 44)}${bild('pteranodon', 66, 44)}</button>
        <button role="tab" data-r="wasser" aria-label="Wasser">${bild('megalodon', 66, 44)}${bild('ammonit', 66, 44)}</button>
      </div>
      <div class="wrolle"><div class="ideen"></div><div class="gitter"></div></div>
      <footer class="wfuss">
        <div class="gewaehlt"></div>
        <p class="hinweis"></p>
        <button class="ortwahl" id="w-ort" aria-label="Umgebung wählen"></button>
        <button class="btn gross" id="w-los">${I.weiter}<span>Los geht’s</span></button>
      </footer>
    </main>`
  );
  $('#w-zurueck').onclick = () => zurueck(zeigeGlobus);
  $$('.reiter button').forEach(
    b =>
      (b.onclick = () => {
        if (reiter !== b.dataset.r) {
          wahl = [];
          ort = null;
        }
        reiter = b.dataset.r;
        fuelle();
      })
  );
  $('#w-los').onclick = () => zeigeBuehne(wahl.slice(), TIER[wahl[0]].era, ort);
  $('#w-ort').onclick = () =>
    waehleOrt(reiter === 'wasser', ort, o => {
      ort = o;
      auswahl();
    });
}
const idee = ([name, ids]) => {
  const letztes = TIER[ids.at(-1)];
  return `<button class="idee" data-i="${name}" style="background-image:url(assets/welten/${weltbild(letztes.era, letztes.raum === 'wasser')}_klein.webp)">
    <i>${ids
      .slice(0, 3)
      .map(t => bild(t, 120, 80))
      .join('')}</i><span>${name}</span>
  </button>`;
};
const karte = a =>
  `<button class="karte" data-tier="${a.id}" aria-pressed="false">
    ${bild(a.id, 150, 100)}<span>${a.name}</span><small>${laenge(a)}${trupp(a)[0] > 1 ? ` · ${I.gruppe}${trupp(a)[0] + trupp(a)[1]}` : ''}</small>
  </button>`;

function fuelle() {
  $$('.reiter button').forEach(b => b.setAttribute('aria-selected', b.dataset.r === reiter));
  $('.ideen').innerHTML = IDEEN.filter(i => passt(TIER[i[1][0]]))
    .map(idee)
    .join('');
  $$('.idee').forEach(
    b =>
      (b.onclick = () => {
        wahl = IDEEN.find(i => i[0] === b.dataset.i)[1].slice();
        auswahl();
      })
  );
  $('.gitter').innerHTML = ZEIT.map(z => {
    const l = TIERE.filter(a => a.era === z.id && passt(a));
    return l.length ? `<section style="--s:${SCHICHT[z.id]}"><h3>${z.k}</h3><div>${l.map(karte).join('')}</div></section>` : '';
  }).join('');
  $$('.karte').forEach(b => (b.onclick = () => schalte(b.dataset.tier)));
  $('.wrolle').scrollTop = 0;
  auswahl();
}
function schalte(id) {
  const i = wahl.indexOf(id);
  if (i >= 0) wahl.splice(i, 1);
  else if (wahl.length >= MAX) return melde(`Mehr als ${MAX} Tiere passen nicht auf die Bühne`);
  else wahl.push(id);
  auswahl();
}
function hinweis() {
  const L = wahl.map(i => TIER[i]);
  if (!L.length) return `<span class="nie">${I.hand}<b>Wer trifft wen?</b></span>`;
  const zeiten = L.map(a => a.zeit),
    abstand = Math.max(...zeiten) - Math.min(...zeiten),
    [jaeger, beute] = L.flatMap(a => L.filter(b => a !== b && jagt(a, b)).map(b => [a, b]))[0] || [];
  let t = '';
  if (jaeger)
    t += `<span class="jagd" aria-label="${jaeger.name} jagt ${beute.name}">
      ${kopf(jaeger.id, 40, jaeger.name)}${I.weiter}${kopf(beute.id, 40, beute.name)}</span>`;
  if (abstand > 8)
    t += `<span class="nie" aria-label="In echt trafen sie sich nie">${I.uhr}<b>${zahl(Math.round(abstand))} Mio. Jahre dazwischen</b></span>`;
  return t;
}
function auswahl() {
  $$('.karte').forEach(b => b.setAttribute('aria-pressed', wahl.includes(b.dataset.tier)));
  $('.gewaehlt').innerHTML = wahl.map(i => kopf(i, 44, TIER[i].name)).join('');
  $('.hinweis').innerHTML = hinweis();
  $('#w-ort').innerHTML = ortKnopf(ort);
  $('#w-los').disabled = !wahl.length;
}
export function zeigeWahl() {
  // Zurück aus der eigenen Welt: Die nächste Auswahl fängt leer an
  if (S.seite === 'buehne') {
    wahl = [];
    ort = null;
  }
  geh('#wahl');
  wechsel('wahl');
  fuelle();
  K.klangbett(null);
}
