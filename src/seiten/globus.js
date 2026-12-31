// Weltkugel mit Zeit-Bohrkern: Zeitalter wählen, Tiere an ihrem Fundort antippen
import { I } from '../symbole.js';
import * as K from '../klang.js';
import { $, $$, app, S, Z, ZEIT, SCHICHT, weltbild, inZeit, zahl, kopf, tonKnopf, vorlesen, still, wechsel, beiWechsel } from './gemein.js';
import { Weltall } from '../weltall.js';
import { geh } from './wege.js';
import { zeigeTier } from './tier.js';
import { zeigeWahl } from './wahl.js';
import { waehleOrt } from './orte.js';
import { ORTSNAME } from '../daten/wetter.js';
import { TIER } from '../daten/tiere.js';
import { MERKMALE } from '../daten/merkmale.js';
import { A, MAX, nass, setzeOrt, schalte, starte, speichere, zeigeWelten, beiAuswahl, karte, zeichneKarten } from './auswahl.js';

const Kugel = window.KontinentGlobus;
export let globus;
let all;
let marken = [],
  offen = null,
  flug = null,
  reise = null;

const schichtKnopf = z => {
  const hoehe = Math.max(1, Math.sqrt((z.mio[0] - z.mio[1]) / 10)).toFixed(2);
  return `<li style="--s:${SCHICHT[z.id]};--h:${hoehe}"><button data-era="${z.id}"><b>${z.k}</b></button></li>`;
};
export function baueGlobus() {
  app.insertAdjacentHTML(
    'beforeend',
    `<main class="seite" id="p-globus">
      <div class="welt" id="weltbild"></div>
      <canvas id="all" aria-hidden="true"></canvas>
      <header class="oben">
        <h1 class="marke"><button id="heim" aria-label="PaleoKlick, zum Startbildschirm"><i></i><b></b></button></h1>
        <span class="luecke"></span>
        ${tonKnopf()}
        <button class="rund quellen" aria-label="Quellen und Dank" title="Quellen">${I.buch}</button>
      </header>
      <section class="kugel">
        <canvas id="globus" aria-label="Weltkugel zum Drehen"></canvas>
        <canvas id="mond" aria-hidden="true"></canvas>
        <svg id="faeden" aria-hidden="true"></svg>
        <div id="marken"></div>
      </section>
      <section class="zeitkarte hud" aria-live="polite">
        <div><h2></h2><p class="ago"></p></div>
        <div class="bild"></div><p class="text"></p>
        <ul class="merkmale"></ul>
        <button class="rund klein" id="zeitlesen" aria-label="Vorlesen">${I.sprich}</button>
        <ul class="auch"></ul>
      </section>
      <section class="gast hud">
        <h3>${I.gruppe}Deine Welt<span></span></h3><ul></ul>
        <button class="btn" id="g-ort">${I.berge}<span></span></button>
      </section>
      <nav class="kern" aria-label="Erdzeitalter">
        <ol>${ZEIT.map(schichtKnopf).join('')}</ol>
        <div class="lupe" aria-hidden="true" hidden><b></b><small></small></div>
      </nav>
      <div class="streifen" id="streifen"></div>
      <footer class="zufuss">
        <button class="btn" id="g-sichern" aria-label="Welt speichern">${I.sichern}<span>Speichern</span></button>
        <button class="btn" id="g-laden" aria-label="Gespeicherte Welten">${I.ordner}<span>Meine Welten</span></button>
        <button class="btn" id="zuwahl" aria-label="Alle Tiere">${I.sammlung}<span>Alle Tiere</span></button>
        <button class="btn gold" id="g-los">${I.start}<span>Welt starten</span></button>
      </footer>
    </main>`
  );
  globus = new Kugel($('#globus'), { zeit: Z(S.era).zeit, auto: true, lon: -60, pitch: 20, wolken: 'assets/weltall/wolken.webp' });
  all = new Weltall($('#all'), $('#mond'));
  baueKern();
  $('#zuwahl').onclick = () => zeigeWahl();
  $('#g-sichern').onclick = () => speichere();
  $('#g-laden').onclick = zeigeWelten;
  $('#g-los').onclick = starte;
  $('#g-ort').onclick = () => waehleOrt(!!A.ids.length && nass(A.ids[0]), A.ort, setzeOrt);
  $('#streifen').addEventListener('click', e => {
    const m = e.target.closest('[data-mit]'),
      t = e.target.closest('[data-tier]');
    if (m) schalte(m.dataset.mit);
    else if (t) zeigeTier(t.dataset.tier, S.era);
  });
  beiAuswahl(gaeste);
  gaeste();
  $('#zeitlesen').onclick = e => vorlesen(e.currentTarget, Z(S.era).text, `assets/klang/sprache/${S.era}.mp3`);
  $('#globus').addEventListener('pointerdown', () => oeffne(null));
  beiWechsel.push(neu => {
    globus.pausiert = neu !== 'globus';
    if (globus.pausiert) all.ruhe();
  });
  requestAnimationFrame(markenBild);
}

// Rechts: wer in der eigenen Welt lebt
function gaeste() {
  $('.gast h3 span').textContent = `${A.ids.length}/${MAX}`;
  $('.gast ul').innerHTML =
    A.ids
      .map(i => `<li><img src="assets/bilder/${i}.webp" alt=""><b>${TIER[i].name}</b><button data-weg="${i}" aria-label="${TIER[i].name} herausnehmen">${I.x}</button></li>`)
      .join('') || `<li class="leer">${I.plus}<span>Tippe unten auf ein Plus und stelle deine Welt zusammen.</span></li>`;
  $$('.gast [data-weg]').forEach(b => (b.onclick = () => schalte(b.dataset.weg)));
  $('#g-ort span').textContent = A.ort ? ORTSNAME[A.ort] : 'Umgebung wählen';
  $('#g-los').disabled = $('#g-sichern').disabled = !A.ids.length;
  zeichneKarten($('#streifen'));
}
// Der Bohrkern lässt sich antippen oder mit dem Finger abfahren: Die Lupe zeigt groß, welche Schicht darunter liegt
function baueKern() {
  const kern = $('.kern ol'),
    lupe = $('.lupe');
  let unter = null;
  const waehle = id => {
    reise = null;
    document.body.classList.remove('reist');
    setzeZeit(id);
  };
  const suche = x => {
    const li = $$('li', kern).find(l => x < l.getBoundingClientRect().right) || kern.lastElementChild,
      r = li.getBoundingClientRect(),
      id = li.firstElementChild.dataset.era;
    if (id === unter) return;
    unter = id;
    const n = inZeit(id).length;
    lupe.style.setProperty('--s', SCHICHT[id]);
    const feld = kern.getBoundingClientRect();
    lupe.style.left = `${Math.max(70, Math.min(feld.width - 70, r.left + r.width / 2 - feld.left))}px`;
    lupe.firstElementChild.textContent = Z(id).k;
    lupe.lastElementChild.textContent = n ? `${n} ${n > 1 ? 'Tiere' : 'Tier'}` : Z(id).ago;
    $$('button', kern).forEach(b => b.classList.toggle('drunter', b.dataset.era === id));
    K.spiel('klick', { laut: 0.2, hoehe: 1.3 });
  };
  const ende = nimm => {
    if (unter && nimm) waehle(unter);
    unter = null;
    lupe.hidden = true;
    $$('.drunter', kern).forEach(b => b.classList.remove('drunter'));
  };
  kern.addEventListener('pointerdown', e => {
    kern.setPointerCapture(e.pointerId);
    lupe.hidden = false;
    suche(e.clientX);
  });
  kern.addEventListener('pointermove', e => unter && suche(e.clientX));
  kern.addEventListener('pointerup', () => ende(true));
  kern.addEventListener('pointercancel', () => ende(false));
  // Tastatur und Vorlesehilfen lösen nur „click“ aus
  $$('button', kern).forEach(b => (b.onclick = e => e.detail === 0 && waehle(b.dataset.era)));
}

// ---------- Marken ----------
// Liegen viele Fundorte dicht beisammen, stehen sie als Gruppe da und fächern sich beim Antippen auf
const platz = () => (innerWidth <= 720 || innerHeight <= 520 ? 5 : 7);
function gruppiere(liste, hoechstens) {
  const gruppen = liste.map(m => ({ glieder: [m], mitte: m.punkt }));
  if (gruppen.length <= hoechstens) return gruppen;
  const winkel = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  for (;;) {
    let nah = [9];
    gruppen.forEach((a, i) =>
      gruppen.slice(i + 1).forEach(b => {
        const w = winkel(a.mitte, b.mitte) * (a.glieder.length + b.glieder.length) ** 0.6;
        if (w < nah[0]) nah = [w, a, b];
      })
    );
    const [w, a, b] = nah;
    if (gruppen.length <= hoechstens && w > 0.5) return gruppen;
    const na = a.glieder.length,
      nb = b.glieder.length;
    a.mitte = einheit(a.mitte.map((x, i) => x * na + b.mitte[i] * nb));
    a.glieder.push(...b.glieder);
    gruppen.splice(gruppen.indexOf(b), 1);
    if (gruppen.length === 1) return gruppen;
  }
}
const einheit = v => {
  const l = Math.hypot(...v) || 1;
  return v.map(x => x / l);
};
function setzeMarken(tiere, zeit) {
  offen = null;
  const einzeln = tiere.map(a => {
    const o = Kugel.platte(a.ort[0], a.ort[1], zeit);
    return { a, o, punkt: einheit(Kugel.punkt(o, zeit)), x: null };
  });
  const gruppen = gruppiere(einzeln, platz())
    .filter(g => g.glieder.length > 1)
    .map(g => ({ glieder: g.glieder, o: g.glieder[0].o, x: null }));
  gruppen.forEach(g => g.glieder.forEach(m => (m.gruppe = g)));
  marken = [...einzeln, ...gruppen];
  $('#marken').innerHTML = marken
    .map(m =>
      m.glieder
        ? `<button class="gruppe" aria-expanded="false" aria-label="${m.glieder.length} Tiere: ${m.glieder.map(g => g.a.name).join(', ')}">
            ${kopf(m.glieder[1].a.id, 64)}${kopf(m.glieder[0].a.id, 64)}<b>${m.glieder.length}</b></button>`
        : `<button data-tier="${m.a.id}" aria-label="${m.a.name}">${kopf(m.a.id, 64)}<span>${m.a.name}</span></button>`
    )
    .join('');
  $('#faeden').innerHTML = marken.map(() => '<g><path/><circle r="4"/></g>').join('');
  marken.forEach((m, i) => {
    m.el = $('#marken').children[i];
    m.f = $('#faeden').children[i];
    m.el.onclick = () => (m.glieder ? oeffne(m) : zeigeTier(m.a.id, S.era));
  });
}
function oeffne(gruppe) {
  if (offen === gruppe) return;
  offen = gruppe;
  if (gruppe) {
    globus.lastInteract = performance.now() + 60000;
    // Die Köpfe starten dort, wo eben noch die Gruppe stand
    for (const m of gruppe.glieder) [m.x, m.y] = [gruppe.x, gruppe.y];
  } else globus.lastInteract = performance.now();
  $$('#marken .gruppe').forEach(e => e.setAttribute('aria-expanded', !!gruppe && e === gruppe.el));
  $$('#streifen .karte').forEach(b => (b.hidden = !!gruppe && !gruppe.glieder.some(m => m.a.id === b.dataset.karte)));
  $('#streifen').scrollLeft = 0;
}
const zuSehen = m => (offen ? m.gruppe === offen : !m.gruppe);

function markenBild(now) {
  requestAnimationFrame(markenBild);
  if (S.seite !== 'globus' || !globus.W) return;
  if (reise) reiseBild(now);
  else if (flug) flugBild(now);
  const box = globus.cv.getBoundingClientRect(),
    feld = $('.kugel').getBoundingClientRect(),
    R = globus.R / globus.DPR,
    cx = box.left - feld.left + box.width / 2,
    cy = box.top - feld.top + box.height / 2,
    g = parseFloat(getComputedStyle($('#marken')).getPropertyValue('--g')) || 56,
    sicht = [];
  all.zeichne(now, box.left + box.width / 2, box.top + box.height / 2, R, feld);
  if (all.licht) globus.sonne = all.licht;
  for (const m of marken) {
    const q = Kugel.sicht(globus, Kugel.punkt(m.o, globus.T));
    m.ax = cx + q[0] * R;
    m.ay = cy - q[1] * R;
    m.an = q[2] > 0.04 && zuSehen(m);
    if (!m.an) {
      m.x = null;
      continue;
    }
    const l = Math.hypot(q[0], q[1]) || 0.01,
      k = Math.max(l, 0.25) / l;
    m.tx = cx + q[0] * k * R * 1.06;
    m.ty = cy - q[1] * k * R * 1.06 - g * 0.5;
    sicht.push(m);
  }
  schiebeAuseinander(sicht, g * (offen ? 1.24 : 1.14), g / 2 + 4, feld);
  for (const m of marken) {
    m.el.classList.toggle('weg', !m.an);
    m.f.style.opacity = m.an ? 1 : 0;
    if (!m.an) continue;
    if (m.x === null) [m.x, m.y] = [m.tx, m.ty];
    m.x += (m.tx - m.x) * 0.16;
    m.y += (m.ty - m.y) * 0.16;
    m.el.style.transform = `translate(${m.x - g / 2}px,${m.y - g / 2}px)`;
    m.f.firstChild.setAttribute('d', `M${m.ax} ${m.ay}L${m.x} ${m.y}`);
    m.f.lastChild.setAttribute('cx', m.ax);
    m.f.lastChild.setAttribute('cy', m.ay);
  }
}
function schiebeAuseinander(l, abstand, rand, feld) {
  for (let r = 0; r < 26; r++) {
    for (let i = 0; i < l.length; i++)
      for (let j = i + 1; j < l.length; j++) {
        const a = l[i],
          b = l[j];
        let dx = b.tx - a.tx,
          dy = b.ty - a.ty,
          d = Math.hypot(dx, dy);
        if (d < 0.5) {
          dx = Math.cos(i * 2.4 + j);
          dy = Math.sin(i * 2.4 + j);
          d = 1;
        }
        const s = (abstand - d) / 2 / d;
        if (s <= 0) continue;
        a.tx -= dx * s;
        a.ty -= dy * s;
        b.tx += dx * s;
        b.ty += dy * s;
      }
    for (const m of l) {
      m.tx = Math.max(rand, Math.min(feld.width - rand, m.tx));
      m.ty = Math.max(rand, Math.min(feld.height - rand, m.ty));
    }
  }
}

// ---------- Zeitalter einstellen ----------
function zeigeHimmel(id, hoechstens) {
  const w = $('#weltbild'),
    n = document.createElement('i');
  n.style.backgroundImage = `url(assets/welten/${weltbild(id)}.webp)`;
  w.append(n);
  while (w.children.length > hoechstens) w.firstChild.remove();
}
function markiereSchicht(id) {
  document.body.style.setProperty('--schicht', SCHICHT[id]);
  $$('.kern button').forEach(b => b.setAttribute('aria-current', b.dataset.era === id));
}
export function setzeZeit(id, sofort) {
  const z = Z(id),
    tiere = inZeit(id);
  S.era = id;
  markiereSchicht(id);
  $('.zeitkarte .ago').textContent = z.ago;
  $('.zeitkarte h2').textContent = z.k;
  $('.zeitkarte .text').textContent = z.text.match(/^.+?[.!?](?=\s|$)/)?.[0] || z.text;
  $('.zeitkarte .bild').style.backgroundImage = `url(assets/welten/${weltbild(id)}_klein.webp)`;
  $('.merkmale').innerHTML = [I.thermo, I.tropfen, I.blatt].map((s, i) => `<li>${s}${MERKMALE[id][i]}</li>`).join('');
  zeigeHimmel(id, 2);
  setTimeout(() => {
    const w = $('#weltbild');
    while (w.children.length > 1) w.firstChild.remove();
  }, 1000);
  $('.auch').innerHTML = tiere.length ? '' : z.arten.map(a => `<li><b>${a[1]}</b> ${a[2]}<br>${a[3]}</li>`).join('');
  $('#streifen').innerHTML = tiere.map(a => karte(a)).join('');
  zeichneKarten($('#streifen'));
  $('#streifen').scrollLeft = 0;
  setzeMarken(tiere, z.zeit);
  dreheHin(z, sofort);
  K.klangbett('zeitalter/' + id, 0.3);
  still();
}
// Die Kugel dreht sich dorthin, wo die meisten Fundorte liegen
function dreheHin(z, sofort) {
  const alle = marken.filter(m => m.a),
    m = einheit(alle.reduce((s, k) => s.map((x, i) => x + k.punkt[i]), [0, 0, 0])),
    grad = 180 / Math.PI,
    lon = alle.length ? Math.atan2(m[1], m[0]) * grad : globus.lon0 + 30,
    p = alle.length ? Math.max(-32, Math.min(40, Math.asin(m[2]) * grad)) : 10,
    d = ((((lon - globus.lon0) % 360) + 540) % 360) - 180;
  globus.lastInteract = performance.now() + 5000;
  if (sofort) {
    globus.setzeZeit(z.zeit);
    globus.lon0 += d;
    globus.pitch = p;
    flug = null;
  } else flug = { t0: performance.now(), von: { T: globus.T, lon: globus.lon0, p: globus.pitch }, T: z.zeit, d, p };
}
function flugBild(now) {
  const { t0, von, T, d, p } = flug,
    u = Math.min(1, (now - t0) / 1300),
    e = u * u * (3 - 2 * u);
  globus.setzeZeit(von.T + (T - von.T) * e);
  globus.lon0 = von.lon + d * e;
  globus.pitch = von.p + (p - von.p) * e;
  globus.dirty = true;
  if (u >= 1) flug = null;
}

// ---------- Zeitreise zum Start: von heute zurück bis ins gewählte Zeitalter, Schicht für Schicht ----------
export function leereMarken() {
  $('#marken').innerHTML = $('#faeden').innerHTML = '';
  marken = [];
  offen = null;
}
export function zeitreise() {
  const z = Z(S.era);
  if (z.zeit < 1) return setzeZeit(S.era, true);
  globus.setzeZeit(0);
  leereMarken();
  $('#streifen').innerHTML = '';
  flug = null;
  document.body.classList.add('reist');
  reise = { t0: performance.now(), dauer: Math.min(4600, 2200 + z.zeit * 9), z, lon: globus.lon0, id: null };
}
function reiseBild(now) {
  const r = reise,
    u = Math.min(1, (now - r.t0) / r.dauer),
    e = u * u * (3 - 2 * u),
    T = r.z.zeit * Math.pow(e, 1.8);
  globus.setzeZeit(T);
  globus.lon0 = r.lon + e * 300;
  globus.dirty = true;
  $('.zeitkarte .ago').textContent = T < 1 ? 'heute' : `vor ${zahl(Math.round(T))} Mio. Jahren`;
  const z = u >= 1 ? r.z : ZEIT.find(z => T <= z.mio[0] && T >= z.mio[1]) || ZEIT.at(-1);
  if (z.id !== r.id) {
    r.id = z.id;
    markiereSchicht(z.id);
    $('.zeitkarte h2').textContent = z.k;
    zeigeHimmel(z.id, 3);
    K.spiel('klick', { laut: 0.25, hoehe: 1.5 - 0.7 * e });
  }
  if (u >= 1) reiseEnde();
}
export function reiseEnde() {
  if (!reise) return;
  const id = reise.z.id;
  reise = null;
  document.body.classList.remove('reist');
  setzeZeit(id);
}
export function zeigeGlobus() {
  geh('#erde');
  wechsel('globus');
  setzeZeit(S.era, true);
}
