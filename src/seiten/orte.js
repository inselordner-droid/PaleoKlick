// Umgebung aussuchen: Bilder aller Landschaften oder Meere; ohne Wahl nimmt die App die passende
import { ORTE } from '../daten/orte.js';
import { MEERE } from '../daten/meere.js';
import { ORTSNAME } from '../daten/wetter.js';
import { I } from '../symbole.js';
import { $, $$ } from './gemein.js';
const bild = o => `<img src="assets/orte/${o}.webp" alt="" loading="lazy" width="240" height="150">`;
export const ortKnopf = o => (o ? `${bild(o)}<b>${ORTSNAME[o]}</b>` : `<i>${I.berge}</i><b>Passend</b>`);
export function waehleOrt(wasser, jetzt, fertig) {
  let d = $('#ortwahl');
  if (!d) {
    document.body.insertAdjacentHTML('beforeend', '<dialog id="ortwahl" aria-labelledby="o-titel"></dialog>');
    d = $('#ortwahl');
    d.onclick = e => e.target === d && d.close();
  }
  const l = [null, ...Object.keys(wasser ? MEERE : ORTE)];
  d.innerHTML = `<header><h2 id="o-titel">Wo soll es sein?</h2><button class="rund" aria-label="Schließen">${I.x}</button></header>
    <div class="ortgitter">${l
      .map(o => `<button data-o="${o || ''}" aria-pressed="${(o || null) === (jetzt || null)}">${ortKnopf(o)}</button>`)
      .join('')}</div>`;
  $('header button', d).onclick = () => d.close();
  $$('[data-o]', d).forEach(
    b =>
      (b.onclick = () => {
        d.close();
        fertig(b.dataset.o || null);
      })
  );
  d.showModal();
}
