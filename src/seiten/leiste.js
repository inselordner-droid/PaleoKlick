// Reiter oben und Einstellungen
import { I } from '../symbole.js';
import * as K from '../klang.js';
import { $, $$, S, beiWechsel } from './gemein.js';
import { dialog, zeigeWelten } from './auswahl.js';
import { zeigeGlobus } from './globus.js';
import { zeigeTier } from './tier.js';
import { zeigeWahl } from './wahl.js';
import { zeigeStart } from './startbild.js';
import { inZeit } from './gemein.js';

const REITER = [
  ['globus', I.erde, 'Weltkugel'],
  ['holo', I.holo, 'Hologramm'],
  ['wahl', I.sammlung, 'Sammlung'],
  ['einst', I.regler, 'Einstellungen'],
];
export function baueLeiste() {
  $('#nav').innerHTML = `<div class="reiter">${REITER.map(([k, i, n]) => `<button data-n="${k}" aria-label="${n}">${i}<span>${n}</span></button>`).join('')}</div>`;
  $$('#nav button').forEach(
    b =>
      (b.onclick = () => {
        const n = b.dataset.n;
        if (n === 'einst') return einstellungen();
        if (n === S.seite) return;
        if (n === 'globus') zeigeGlobus();
        else if (n === 'wahl') zeigeWahl();
        else zeigeTier(S.tier || inZeit(S.era)[0]?.id || 'tyrannosaurus');
      })
  );
  beiWechsel.push(neu => $$('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.n === neu)));
}
export function einstellungen() {
  const an = K.klangAn(),
    d = dialog(
      'einst',
      `<div class="zeilen">
        <button class="btn ton" aria-pressed="${an}">${an ? I.ton : I.tonaus}<span>Ton an oder aus</span></button>
        <button class="btn" data-w>${I.ordner}<span>Meine Welten</span></button>
        <button class="btn" data-q>${I.buch}<span>Quellen und Dank</span></button>
        <button class="btn" data-s>${I.zurueck}<span>Zum Startbildschirm</span></button>
      </div>`,
      'Einstellungen'
    );
  const zu = (q, f) =>
    ($(q, d).onclick = () => {
      d.close();
      f();
    });
  zu('[data-w]', zeigeWelten);
  zu('[data-q]', () => $('#start .quellen').click());
  zu('[data-s]', zeigeStart);
}
