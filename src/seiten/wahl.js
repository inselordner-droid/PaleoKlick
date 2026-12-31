// Sammlung: alle Tiere nach Art und Zeitalter, dazu die Leiste der eigenen Welt
import { TIERE, TIER, jagt } from '../daten/tiere.js';
import { I } from '../symbole.js';
import * as K from '../klang.js';
import { $, $$, app, S, ZEIT, SCHICHT, weltbild, zahl, laenge, kopf, tonKnopf, wechsel } from './gemein.js';
import { geh, zurueck } from './wege.js';
import { zeigeGlobus } from './globus.js';
import { zeigeTier } from './tier.js';
import { waehleOrt, ortKnopf } from './orte.js';
import { A, MAX, nass, setze, setzeOrt, schalte, starte, speichere, beiAuswahl, karte, zeichneKarten } from './auswahl.js';

const IDEEN = [
  ['Das große Duell', ['tyrannosaurus', 'triceratops']],
  ['Mammutjagd', ['urmensch', 'mammut']],
  ['Kreide-Safari', ['tyrannosaurus', 'parasaurolophus', 'ankylosaurus', 'pteranodon', 'pachycephalosaurus']],
  ['Riesenhai und Urwale', ['megalodon', 'basilosaurus']],
  ['Mensch trifft T. rex', ['urmensch', 'tyrannosaurus']],
].filter(i => i[1].every(t => TIER[t]));
const ARTEN = [
  ['alle', 'Alle', 'triceratops', () => true],
  ['fleisch', 'Fleischfresser', 'tyrannosaurus', a => a.raum === 'land' && (a.kost === 'fleisch' || a.kost === 'fisch')],
  ['pflanzen', 'Pflanzenfresser', 'stegosaurus', a => a.raum === 'land' && a.kost === 'pflanzen'],
  ['luft', 'Flieger', 'pteranodon', a => a.raum === 'luft'],
  ['wasser', 'Wassertiere', 'megalodon', a => a.raum === 'wasser'],
];
let sorte = 'alle';
const bild = (id, b, h) => `<img src="assets/bilder/${id}.webp" alt="" loading="lazy" width="${b}" height="${h}">`;

export function baueWahl() {
  app.insertAdjacentHTML(
    'beforeend',
    `<main class="seite" id="p-wahl" hidden>
      <header class="oben">
        <button class="rund" id="w-zurueck" aria-label="Zurück zur Weltkugel">${I.zurueck}</button>
        <div class="schild"><h2>Sammlung</h2><p>${TIERE.length} Tiere</p></div>
        <span class="luecke"></span>
        ${tonKnopf()}
      </header>
      <div class="arten hud" role="tablist"><h3>Tierarten</h3>${ARTEN.map(
        ([k, n, b]) => `<button role="tab" data-a="${k}" aria-label="${n}">${bild(b, 44, 32)}<span>${n}</span></button>`
      ).join('')}</div>
      <div class="wrolle"><div class="ideen"></div><div class="gitter"></div></div>
      <footer class="wfuss hud">
        <div class="gewaehlt"></div>
        <p class="hinweis"></p>
        <button class="ortwahl" id="w-ort" aria-label="Umgebung wählen"></button>
        <button class="rund" id="w-sichern" aria-label="Welt speichern">${I.sichern}</button>
        <button class="btn gold" id="w-los">${I.start}<span>Welt starten</span></button>
      </footer>
    </main>`
  );
  $('#w-zurueck').onclick = () => zurueck(zeigeGlobus);
  $$('.arten button').forEach(
    b =>
      (b.onclick = () => {
        sorte = b.dataset.a;
        fuelle();
      })
  );
  $('#w-los').onclick = starte;
  $('#w-sichern').onclick = () => speichere();
  $('#w-ort').onclick = () => waehleOrt(!!A.ids.length && nass(A.ids[0]), A.ort, setzeOrt);
  $('.gitter').addEventListener('click', e => {
    const m = e.target.closest('[data-mit]'),
      t = e.target.closest('[data-tier]');
    if (m) schalte(m.dataset.mit);
    else if (t) zeigeTier(t.dataset.tier, TIER[t.dataset.tier].era);
  });
  beiAuswahl(() => S.seite === 'wahl' && auswahl());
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
function fuelle() {
  const passt = ARTEN.find(a => a[0] === sorte)[3];
  $$('.arten button').forEach(b => b.setAttribute('aria-selected', b.dataset.a === sorte));
  $('.ideen').innerHTML = IDEEN.filter(i => i[1].some(t => passt(TIER[t])))
    .map(idee)
    .join('');
  $$('.idee').forEach(b => (b.onclick = () => setze(IDEEN.find(i => i[0] === b.dataset.i)[1])));
  $('.gitter').innerHTML = ZEIT.map(z => {
    const l = TIERE.filter(a => a.era === z.id && passt(a));
    return l.length
      ? `<section style="--s:${SCHICHT[z.id]}"><h3>${z.k}</h3><div>${l.map(a => karte(a, laenge(a))).join('')}</div></section>`
      : '';
  }).join('');
  $('.wrolle').scrollTop = 0;
  auswahl();
}
function hinweis() {
  const L = A.ids.map(i => TIER[i]);
  if (!L.length) return 'Tippe auf ein Plus und stelle deine Welt zusammen.';
  const zeiten = L.map(a => a.zeit),
    abstand = Math.max(...zeiten) - Math.min(...zeiten),
    [jaeger, beute] = L.flatMap(a => L.filter(b => a !== b && jagt(a, b)).map(b => [a, b]))[0] || [];
  let t = '';
  if (jaeger)
    t += `<span aria-label="${jaeger.name} jagt ${beute.name}">${kopf(jaeger.id, 40, jaeger.name)}${I.weiter}${kopf(beute.id, 40, beute.name)}</span>`;
  if (abstand > 8)
    t += `<span aria-label="In echt trafen sie sich nie">${I.uhr}<b>${zahl(Math.round(abstand))} Mio. Jahre dazwischen</b></span>`;
  return t;
}
function auswahl() {
  zeichneKarten($('.gitter'));
  $('.gewaehlt').innerHTML =
    A.ids.map(i => `<button data-weg="${i}" aria-label="${TIER[i].name} herausnehmen">${kopf(i, 60)}</button>`).join('') +
    '<i></i>'.repeat(Math.max(0, MAX - A.ids.length));
  $$('.gewaehlt button').forEach(b => (b.onclick = () => schalte(b.dataset.weg)));
  $('.hinweis').innerHTML = hinweis();
  $('#w-ort').innerHTML = ortKnopf(A.ort);
  $('#w-los').disabled = $('#w-sichern').disabled = !A.ids.length;
}
export function zeigeWahl() {
  geh('#wahl');
  wechsel('wahl');
  fuelle();
  K.klangbett(null);
}
