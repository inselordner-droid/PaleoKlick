// Ein Tier als Hologramm auf seinem Stück Erde, daneben die Tafel mit Größe, Futter, Zeit und Fundort
import { TIER } from '../daten/tiere.js';
import { I } from '../symbole.js';
import * as K from '../klang.js';
import {
  $,
  $$,
  app,
  S,
  Z,
  ZEIT,
  SCHICHT,
  inZeit,
  zahl,
  laenge,
  masse,
  tonKnopf,
  vorlesen,
  wechsel,
  hintergrund,
  lade,
  fall,
} from './gemein.js';
import { geh, zurueck } from './wege.js';
import { zeigeGlobus } from './globus.js';
import { zeigeBuehne } from './spiel.js';

const KOST = { fleisch: 'Fleisch', pflanzen: 'Pflanzen', fisch: 'Fisch', alles: 'Fast alles' };
const GANG = {
  land: [
    ['steh', 'Stehen'],
    ['gehen', 'Gehen'],
    ['renn', 'Rennen'],
  ],
  wasser: [
    ['wellchen', 'Treiben'],
    ['welle', 'Schwimmen'],
    ['wellen', 'Schnell schwimmen'],
  ],
  luft: [
    ['landen', 'Landen'],
    ['flieg', 'Fliegen'],
    ['flieg2', 'Schnell fliegen'],
  ],
};
const alter = a => {
  if (a.zeit >= 1) return `${zahl(a.zeit)} Mio. Jahre`;
  return a.zeit > 0.001 ? `${zahl(Math.round(a.zeit * 1e6))} Jahre` : 'heute';
};
const wann = a => (a.zeit > 0.001 ? `vor ${alter(a)}n` : 'heute');

// Handy quer: niedrig, aber breit genug für die Tafel an der Seite
const quer = () => innerHeight <= 520 && innerWidth > innerHeight;
const breit = () => quer() || (innerWidth > innerHeight * 1.05 && innerWidth > 720);

export function baueTier() {
  app.insertAdjacentHTML(
    'beforeend',
    `<main class="seite" id="p-holo" hidden>
      <header class="oben">
        <button class="rund" id="h-zurueck" aria-label="Zurück">${I.zurueck}</button>
        <div class="hname"><h2></h2><p class="satz"></p></div>
        <span class="luecke"></span>
        ${tonKnopf()}
      </header>
      <aside class="info" aria-label="Infos zum Tier"></aside>
      <div class="hknoepfe">
        <button class="rund gross" id="h-ruf" aria-label="Rufen">${I.ruf}</button>
        <div class="gaenge leiste" role="group" aria-label="Bewegung"></div>
      </div>
    </main>`
  );
  $('#h-zurueck').onclick = () => zurueck(zeigeGlobus);
  $('#h-ruf').onclick = () => S.B.holoRuf();
  addEventListener('resize', rand);
}
function gang(n) {
  S.B?.holoGang(n);
  $$('.gaenge button').forEach((b, i) => b.setAttribute('aria-pressed', i === n));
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
const FUTTERBILD = { pflanzen: ['pflanze'], alles: ['fleisch', 'pflanze'] };
const speise = t =>
  (FUTTERBILD[t.kost] || [t.kost]).map(f => `<img src="assets/bilder/futter_${f}.webp" alt="" width="64" height="64">`).join('');

const feldMass = () => {
  if (quer()) return [190, 78];
  if (breit()) return [178, 128];
  return innerWidth > 720 ? [170, 128] : [118, 92];
};
const tafel = t => `
  <button class="mass" id="h-kind" aria-pressed="false" aria-label="Größe vergleichen, Länge ${laenge(t)}">
    ${massBild(t, ...feldMass())}<b>${laenge(t)}</b>
  </button>
  <ul class="kacheln">
    <li aria-label="Gewicht ${masse(t)}">${I.waage}<b>${masse(t)}</b></li>
    <li aria-label="Futter: ${KOST[t.kost]}"><span class="speise">${speise(t)}</span></li>
    <li class="zeit" aria-label="Lebte ${wann(t)}, ${Z(t.era).k}">${I.uhr}<b>${alter(t)}</b></li>
    <li aria-label="Fundort ${t.land}">${I.ort}<b>${t.land}</b></li>
  </ul>
  <div class="fakt">
    <button id="h-fakt" aria-label="Nächster Fakt">
      <p aria-live="polite"></p><span class="punkte">${t.fakten.map(() => '<i></i>').join('')}</span>
    </button>
    <button class="btn vor" id="h-lesen" aria-label="Vorlesen">${I.sprich}</button>
  </div>
  <button class="btn gross" id="h-echt">${I.berge}<span>In seine Welt</span></button>`;

export async function zeigeTier(id, era = S.era) {
  const t = TIER[id];
  S.era = inZeit(era).includes(t) ? era : t.era;
  geh('#tier=' + id, { era: S.era });
  wechsel('holo');
  hintergrund(S.era, t.raum === 'wasser');
  $('.hname h2').textContent = t.name;
  $('.hname .satz').textContent = t.satz;
  $('.gaenge').innerHTML = GANG[t.raum].map(([i, n]) => `<button aria-label="${n}" title="${n}">${I[i]}</button>`).join('');
  $$('.gaenge button').forEach((b, i) => (b.onclick = () => gang(i)));
  gang(t.raum === 'luft' ? 1 : 0);
  $('.info').innerHTML = tafel(t);
  let nr = -1;
  const fakt = () => {
    nr = (nr + 1) % t.fakten.length;
    $('.fakt p').textContent = t.fakten[nr];
    $$('.punkte i').forEach((p, i) => p.classList.toggle('an', i === nr));
  };
  fakt();
  $('#h-fakt').onclick = fakt;
  $('#h-kind').onclick = e => {
    const v = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', v);
    S.B.holoVergleich(v);
  };
  $('#h-lesen').onclick = e => vorlesen(e.currentTarget, `${t.name}. ${t.satz} ${t.fakten.join(' ')}`);
  $('#h-echt').onclick = () => zeigeBuehne([id], S.era);
  K.klangbett(t.raum === 'wasser' ? 'unterwasser' : 'zeitalter/' + S.era, 0.16);
  const fertig = lade([id]);
  rand();
  const n = ZEIT.findIndex(z => z.id === S.era),
    farben = ZEIT.slice(0, n + 1).reverse();
  try {
    await S.B.zeigeHolo(id, { era: S.era, farben: farben.map(z => SCHICHT[z.id]).concat('#8E8A94', '#6F6B78') });
  } catch (e) {
    fall(e);
  }
  fertig();
  rand();
}
// Der Platz neben Tafel und Titel gehört dem Tier
function rand() {
  if (S.seite !== 'holo') return;
  const r = $('.info').getBoundingClientRect(),
    oben = $('.satz').getBoundingClientRect().bottom + 6;
  document.body.style.setProperty('--infoh', r.height + 'px');
  if (breit()) S.B.frei(innerWidth - r.left, quer() ? 24 : 40, oben - 30);
  else S.B.frei(0, innerHeight - r.top + 70, oben);
}
