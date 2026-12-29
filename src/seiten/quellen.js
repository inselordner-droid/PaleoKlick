// Quellen und Dank als Fenster über der App
import { TIER } from '../daten/tiere.js';
import { TIERQUELLEN, WEITERE, LIZENZ } from '../daten/quellen.js';
import { I } from '../symbole.js';
import { $, $$, kopf } from './gemein.js';
import { schicht, oeffneSchicht, schliesseSchicht } from './wege.js';

const lizenz = l => {
  if (LIZENZ[l]) return `<a class="liz" href="${LIZENZ[l]}" target="_blank" rel="noopener">${l}</a>`;
  return l ? `<span class="liz">${l}</span>` : '';
};
const werk = (titel, wer, liz, adresse, hinweis) =>
  `<span class="qt"><a href="${adresse}" target="_blank" rel="noopener">${titel}</a>
    <small>${wer}${hinweis ? `, ${hinweis}` : ''}</small></span>${lizenz(liz)}`;
const tierZeile = ([id, ...q]) => `<li>${kopf(id, 48)}<span class="qw"><b>${TIER[id].name}</b>${werk(...q)}</span></li>`;
const abschnitt = ([name, liste]) =>
  `<section><h3>${name}</h3>
    <ul>${liste.map(([wofuer, ...q]) => `<li><span class="qw"><b>${wofuer}</b>${werk(...q)}</span></li>`).join('')}</ul></section>`;

export function baueQuellen() {
  document.body.insertAdjacentHTML(
    'beforeend',
    `<dialog id="dlg" aria-labelledby="q-titel">
      <header><h2 id="q-titel">Quellen und Dank</h2><button class="rund" aria-label="Schließen">${I.x}</button></header>
      <div class="qliste">
        <p>Danke an alle, die ihre Arbeit teilen. Jeder Titel führt zum Original.</p>
        <section>
          <h3>Tiere</h3>
          <p>Alle Tiere sind bearbeitet: neue Knochen, Bewegungen, Größen und kleinere Bilder.</p>
          <ul class="mitbild">${TIERQUELLEN.filter(q => TIER[q[0]])
            .map(tierZeile)
            .join('')}</ul>
        </section>
        ${WEITERE.map(abschnitt).join('')}
        <section>
          <h3>Gut zu wissen</h3>
          <p>Farben, Haut und Stimmen der Tiere sind geraten: Forschende kennen sie meist nicht. In der App entkommt jede Beute.
            Kein Konto, kein Tracking, das Kamerabild bleibt auf deinem Gerät.</p>
        </section>
      </div>
    </dialog>`
  );
  const d = $('#dlg');
  $('button', d).onclick = () => d.close();
  d.onclick = e => e.target === d && d.close();
  d.onclose = () => schliesseSchicht('quellen');
  schicht('quellen', () => d.close());
  $$('.quellen').forEach(
    b =>
      (b.onclick = () => {
        d.showModal();
        oeffneSchicht('quellen');
        $('.qliste').scrollTop = 0;
      })
  );
}
