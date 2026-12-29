// Offline-Speicher: Die App holt sich nur, was sie braucht. Der Knopf auf dem Startbildschirm speichert alles auf einmal.
import { I } from '../symbole.js';
import { $, melde } from './gemein.js';

export function baueOffline() {
  const sw = navigator.serviceWorker,
    knopf = $('#offline');
  if (!sw || !isSecureContext || new URLSearchParams(location.search).has('dev')) return;
  const zeige = (symbol, text) => (knopf.innerHTML = `${symbol}<span>${text}</span>`);
  const bereit = () => {
    knopf.classList.add('bereit');
    knopf.disabled = true;
    zeige(I.haken, 'Offline bereit');
  };
  const frei = () => {
    knopf.disabled = false;
    zeige(I.laden, 'Offline speichern');
  };
  const sage = async d => (await sw.ready).active.postMessage(d);
  sw.addEventListener('message', ({ data: d }) => {
    if (!d?.pk) return;
    knopf.hidden = false;
    if (d.fehler) {
      frei();
      melde('Das Speichern hat nicht geklappt. Bist du mit dem Internet verbunden?');
    } else if (d.alles || d.fertig === d.gesamt) bereit();
    else if (d.laeuft) zeige(I.laden, `${Math.floor((d.fertig / d.gesamt) * 100)} %`);
    else frei();
  });
  knopf.onclick = () => {
    knopf.disabled = true;
    navigator.storage?.persist?.();
    sage('alles');
  };
  // Erst wenn der Startbildschirm steht, damit das Speichern ihn nicht ausbremst
  const los = () =>
    setTimeout(() => {
      sw.register('sw.js')
        .then(() => sage('stand'))
        .catch(() => {});
    }, 1500);
  document.readyState === 'complete' ? los() : addEventListener('load', los);
}
