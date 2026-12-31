// PaleoKlick: setzt die Seiten zusammen und verteilt die Adressen
import { TIER } from './daten/tiere.js';
import { Buehne } from './buehne.js';
import { $, S, melde, baueTon, baueLade } from './seiten/gemein.js';
import { baueWege, kamVon } from './seiten/wege.js';
import { baueGlobus, zeigeGlobus } from './seiten/globus.js';
import { baueMarke } from './seiten/marke.js';
import { baueTier, zeigeTier } from './seiten/tier.js';
import { baueWahl, zeigeWahl } from './seiten/wahl.js';
import { baueBuehne, zeigeBuehne, arAus } from './seiten/spiel.js';
import { baueLeiste } from './seiten/leiste.js';
import { baueQuellen } from './seiten/quellen.js';
import { baueStart, zeigeStart, startZu } from './seiten/startbild.js';
import { baueOffline } from './seiten/offline.js';

function zeige(adresse, zustand) {
  const tier = TIER[adresse.get('tier')],
    welt = (adresse.get('welt') || '').split(',').filter(i => TIER[i]);
  if (!tier && !welt.length && !adresse.has('wahl') && !adresse.has('erde')) return zeigeStart();
  startZu();
  if (tier) zeigeTier(tier.id, zustand.era || tier.era);
  else if (welt.length) zeigeBuehne(welt, zustand.era || TIER[welt[0]].era, adresse.get('ort'));
  else if (adresse.has('wahl')) zeigeWahl();
  else zeigeGlobus();
}
function start() {
  S.B = window.__pk = new Buehne($('#cv'), { melde, arEnde: arAus });
  baueTon();
  baueLade();
  baueGlobus();
  baueMarke();
  baueTier();
  baueWahl();
  baueBuehne();
  baueLeiste();
  baueStart();
  baueQuellen();
  $('#heim').onclick = () => (kamVon('') ? history.back() : zeigeStart());
  baueWege(zeige);
  baueOffline();
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || $('dialog[open]') || !$('#start').classList.contains('fort')) return;
    $({ holo: '#h-zurueck', wahl: '#w-zurueck', buehne: '#b-zurueck' }[S.seite] || '#weltbild').click();
  });
}
(document.fonts?.ready || Promise.resolve()).then(start);
