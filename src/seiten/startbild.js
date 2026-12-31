// Startbildschirm: Figur → Punkte → PaleoKlick-Logo → der Ring öffnet sich zur Urzeit → Logo fliegt nach oben links
import { I } from '../symbole.js';
import * as K from '../klang.js';
import { FIGUR, baueVerwandlung, logoKasten } from '../start.js';
import { logo } from '../logo.js';
import { naechsterKopf } from './marke.js';
import { $, app, S, still } from './gemein.js';
import { geh } from './wege.js';
import { globus, zeigeGlobus, setzeZeit, zeitreise, reiseEnde, leereMarken } from './globus.js';

let lauf = null,
  schonGereist = false,
  warDa = false;
const ruhig = matchMedia('(prefers-reduced-motion:reduce)');

export function baueStart() {
  const st = $('#start');
  $('#figur').innerHTML = FIGUR + `<i class="tipphand">${I.hand}</i>`;
  st.insertAdjacentHTML(
    'beforeend',
    `<header class="oben">
      <button class="klick" id="offline" hidden></button>
      <span class="luecke"></span>
      <button class="klick quellen">${I.buch}<span>Quellen</span></button>
    </header>`
  );
  $('#figur').onclick = verwandle;
  st.addEventListener('pointermove', e => {
    const r = $('#figur').getBoundingClientRect(),
      g = $('#figur .gesicht'),
      x = (e.clientX - r.left - r.width / 2) / innerWidth,
      y = (e.clientY - r.top - r.height / 2) / innerHeight;
    if (g) g.style.transform = `translate(${x * 14}px,${y * 12}px)`;
  });
  st.addEventListener('click', e => {
    if (lauf && !e.target.closest('button')) lauf.schnell = 6;
  });
}
export function zeigeStart() {
  // Zurück während der Verwandlung: erst zu Ende laufen lassen, dann neu beginnen
  if (lauf) {
    lauf.ab = true;
    lauf.schnell = 60;
    return;
  }
  reiseEnde();
  if (S.seite !== 'globus') zeigeGlobus();
  geh('');
  still();
  K.klangbett(null);
  globus.pausiert = true;
  app.inert = true;
  const st = $('#start');
  st.className = '';
  st.style.cssText = '';
  $('#emblem').style.cssText = '';
  document.body.dataset.seite = 'start';
  if (warDa) $('#figur').focus({ preventScroll: true });
  warDa = true;
}
export function startZu() {
  $('#start').className = 'fort';
  app.inert = false;
}
// Hinter dem Startbild beginnt die Weltkugel
function oeffne() {
  if (!lauf?.ab) geh('#erde');
  document.body.dataset.seite = S.seite;
  globus.pausiert = false;
  leereMarken();
  K.klangbett('zeitalter/' + S.era, 0.3);
  if (schonGereist || ruhig.matches) setzeZeit(S.era, true);
  else zeitreise();
  schonGereist = true;
}
// Spielt tu(0 … 1) über ms Millisekunden ab; ein Tipp beschleunigt
const phase = (ms, tu) =>
  new Promise(fertig => {
    let u = 0,
      alt = performance.now();
    const b = n => {
      u = Math.min(1, u + (Math.max(0, n - alt) * lauf.schnell) / ms);
      alt = n;
      tu(u);
      u < 1 ? requestAnimationFrame(b) : fertig();
    };
    requestAnimationFrame(b);
  });
const sanft = u => u * u * (3 - 2 * u);

async function verwandle() {
  if (lauf) return;
  K.spiel('holo', { laut: 0.8 });
  $('#figur').blur();
  const tier = naechsterKopf();
  if (ruhig.matches) {
    oeffne();
    return startZu();
  }
  lauf = { schnell: 1, ab: false };
  const st = $('#start'),
    em = $('#emblem'),
    k = logoKasten(Math.min(innerWidth * 0.92, innerHeight * 1.5, 860));
  em.innerHTML = logo(tier);
  Object.assign(em.style, { left: k.left + 'px', top: k.top + 'px', width: k.width + 'px', height: k.height + 'px' });
  st.style.setProperty('--x', k.mx + 'px');
  st.style.setProperty('--y', k.my + 'px');
  st.style.setProperty('--r', '0px');
  let V;
  try {
    const c = $('#morph'),
      neu = c.cloneNode();
    c.replaceWith(neu);
    V = await baueVerwandlung(neu, $('#figur svg').getBoundingClientRect(), $('.sp-w'), k, tier);
    V.zeige(0);
  } catch (e) {
    console.warn(e);
  }
  st.classList.add('laeuft');
  await phase(2600, u => {
    V?.zeige(u);
    if (!V || u > 0.9) em.style.opacity = V ? (u - 0.9) * 10 : u;
  });
  st.classList.add('fertig');
  em.style.opacity = 1;
  if (lauf.schnell === 1) K.spiel('mammut', { laut: 0.55 });
  await phase(1500, () => {});
  V?.weg();
  oeffne();
  await ringAuf(k);
  const ab = lauf.ab;
  lauf = null;
  ab ? zeigeStart() : startZu();
}
function ringAuf(k) {
  const st = $('#start'),
    em = $('#emblem'),
    marke = $('.marke'),
    m = $('.marke i').getBoundingClientRect(),
    // Auf schmalen Bildschirmen bleibt oben nur das runde Zeichen stehen
    wort = $('.marke b').offsetWidth ? null : $('#emblem .wort'),
    ziel = m.height / k.height,
    weit = Math.hypot(Math.max(k.mx, innerWidth - k.mx), Math.max(k.my, innerHeight - k.my)) + 40;
  st.classList.add('offen');
  marke.style.opacity = 0;
  return phase(1500, u => {
    const w = sanft(Math.max(0, (u - 0.3) / 0.7)),
      r = u < 0.3 ? k.innen * Math.sin(((u / 0.3) * Math.PI) / 2) : k.innen + (weit - k.innen) * w;
    st.style.setProperty('--r', r + 'px');
    em.style.transform = `translate(${(m.left - k.left) * w}px,${(m.top - k.top) * w}px) scale(${1 + (ziel - 1) * w})`;
    if (wort) wort.style.opacity = 1 - w;
    if (u >= 1) marke.style.opacity = '';
  });
}
