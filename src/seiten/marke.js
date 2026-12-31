// Das Logo oben links. Bei jedem Start sitzt ein anderer Tierkopf im Ring, und auch zwischendurch wechselt er.
import { TIERE, TEIL, zeichen, schriftzug } from '../logo.js';
import { $ } from './gemein.js';
const TAKT = 9000;
let nr = -1,
  frisch = false;
const stand = n => {
  nr = n % TIERE.length;
  try {
    localStorage.pkKopf = nr;
  } catch {}
  return TIERE[nr];
};
export function naechsterKopf() {
  if (nr < 0)
    try {
      nr = +(localStorage.pkKopf ?? -1);
    } catch {}
  const t = stand(frisch ? nr : nr + 1);
  frisch = false;
  $('.marke i').innerHTML = zeichen(t);
  return t;
}
export function baueMarke() {
  $('.marke b').innerHTML = schriftzug();
  naechsterKopf();
  frisch = true;
  setInterval(() => {
    const m = $('.marke i svg');
    if (document.hidden || document.body.dataset.seite === 'start' || !m?.getClientRects().length) return;
    m.querySelector('.tier').insertAdjacentHTML('afterend', TEIL.tier(stand(nr + 1)));
    const [alt, neu] = m.querySelectorAll('.tier');
    alt.classList.add('geht');
    neu.classList.add('kommt');
    setTimeout(() => alt.remove(), 700);
  }, TAKT);
}
