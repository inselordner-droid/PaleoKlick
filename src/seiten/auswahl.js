// Die eigene Welt: gewählte Tiere und Umgebung, gemeinsam für Weltkugel, Tierseite und Sammlung. Fertige Welten lassen sich speichern
import { TIER } from '../daten/tiere.js';
import { ORTSNAME } from '../daten/wetter.js';
import { I } from '../symbole.js';
import { $, $$, S, Z, kopf, melde } from './gemein.js';
import { zeigeBuehne } from './spiel.js';

export const MAX = 8;
export const A = { ids: [], ort: null };
const hoerer = [];
export const beiAuswahl = f => hoerer.push(f);
const sage = () => hoerer.forEach(f => f());
export const nass = id => TIER[id].raum === 'wasser';

export function setze(ids, ort = null) {
  A.ids = ids.slice(0, MAX);
  A.ort = ort;
  sage();
}
export function setzeOrt(o) {
  A.ort = o;
  sage();
}
export function schalte(id) {
  const i = A.ids.indexOf(id);
  if (i >= 0) A.ids.splice(i, 1);
  else if (A.ids.length >= MAX) return melde(`Mehr als ${MAX} Arten passen nicht in eine Welt`);
  else if (A.ids.length && nass(A.ids[0]) !== nass(id))
    return melde(nass(id) ? `${TIER[id].name} braucht eine Welt im Wasser. Leere zuerst deine Welt` : `${TIER[id].name} kann nicht unter Wasser leben. Leere zuerst deine Welt`);
  else A.ids.push(id);
  if (!A.ids.length) A.ort = null;
  sage();
}
export function starte() {
  if (!A.ids.length) return;
  const { ids, ort } = A;
  zeigeBuehne(ids.slice(), TIER[ids[0]].era, ort);
  setze([]); // Zurück aus der Welt fängt die nächste Auswahl leer an
}

// ---------- Gespeicherte Welten ----------
const lies = () => {
  try {
    return JSON.parse(localStorage.getItem('pk-welten') || '[]').filter(w => w.ids?.length && w.ids.every(i => TIER[i]));
  } catch {
    return [];
  }
};
const schreibe = l => {
  try {
    localStorage.setItem('pk-welten', JSON.stringify(l));
    return true;
  } catch {
    melde('Das Speichern hat nicht geklappt. Der Speicher ist voll');
  }
};
export function speichere(ids = A.ids, ort = A.ort, leise) {
  if (!ids.length) return melde('Wähle zuerst Tiere aus');
  const l = lies(),
    k = w => [...w.ids].sort().join() + (w.ort || '');
  const neu = { ids: ids.slice(), ort: ort || null },
    rest = l.filter(w => k(w) !== k(neu));
  if (schreibe([neu, ...rest].slice(0, 20)) && !leise) melde('Deine Welt ist gespeichert');
}
const titel = w => (w.ort ? ORTSNAME[w.ort] : Z(TIER[w.ids[0]].era).k);
export function dialog(id, inhalt, titelText) {
  let d = $('#' + id);
  if (!d) {
    document.body.insertAdjacentHTML('beforeend', `<dialog id="${id}" aria-labelledby="${id}-t"></dialog>`);
    d = $('#' + id);
    d.onclick = e => e.target === d && d.close();
  }
  d.innerHTML = `<header><h2 id="${id}-t">${titelText}</h2><button class="rund" aria-label="Schließen">${I.x}</button></header>${inhalt}`;
  $('header button', d).onclick = () => d.close();
  if (!d.open) d.showModal();
  return d;
}
export function zeigeWelten() {
  const l = lies(),
    d = dialog(
      'welten',
      `<div class="zeilen">${
        l
          .map(
            (w, i) => `<div class="gespeichert"><button data-l="${i}" aria-label="${titel(w)} laden: ${w.ids.map(x => TIER[x].name).join(', ')}">
              ${w.ids.slice(0, 5).map(x => kopf(x, 44)).join('')}<span>${titel(w)}</span></button>
              <button class="rund klein" data-m="${i}" aria-label="${titel(w)} löschen">${I.muell}</button></div>`
          )
          .join('') || '<p>Noch keine Welt gespeichert. Wähle Tiere aus und tippe auf „Speichern“.</p>'
      }</div>`,
      'Meine Welten'
    );
  $$('[data-l]', d).forEach(
    b =>
      (b.onclick = () => {
        const w = l[b.dataset.l];
        d.close();
        setze(w.ids, w.ort);
        starte();
      })
  );
  $$('[data-m]', d).forEach(
    b =>
      (b.onclick = () => {
        schreibe(l.filter((_, i) => i !== +b.dataset.m));
        zeigeWelten();
      })
  );
}
// Karte eines Tiers: Bild öffnet das Hologramm, das Plus nimmt es mit in die eigene Welt
export const karte = (a, klein = '') => `<div class="karte" data-karte="${a.id}" aria-pressed="false">
    <button data-tier="${a.id}" aria-label="${a.name} ansehen"><img src="assets/bilder/${a.id}.webp" alt="" loading="lazy" width="150" height="100"><span>${a.name}</span>${klein ? `<small>${klein}</small>` : ''}</button>
    <button class="mit" data-mit="${a.id}" aria-label="${a.name} in deine Welt">${I.plus}</button></div>`;
export const zeichneKarten = (r = document) =>
  $$('.karte', r).forEach(k => {
    const an = A.ids.includes(k.dataset.karte);
    if ((k.getAttribute('aria-pressed') === 'true') === an) return;
    k.setAttribute('aria-pressed', an);
    $('.mit', k).innerHTML = an ? I.haken : I.plus;
    $('.mit', k).setAttribute('aria-pressed', an);
  });
