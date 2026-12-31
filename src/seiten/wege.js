// Wege durch die App: Jede Ansicht hat eine Adresse, darum führt die Zurück-Taste von Browser und Handy eine Ansicht zurück.
//   ''  Start   #erde  Weltkugel   #tier=id  ein Tier   #wahl  Auswahl   #welt=id,id  Bühne
// Kamera und Quellen liegen als Schicht darüber: Zurück schließt nur sie.
const schichten = {};
let ziel = () => {},
  jetzt = null,
  stumm = false,
  ersetzen = false,
  unterwegs = 0;
const tiefe = () => history.state?.tiefe || 0;
const adresse = hash => location.pathname + location.search + hash;

export function geh(hash, zustand = {}, statt = false) {
  if (stumm || hash === jetzt) {
    jetzt = hash;
    return;
  }
  if (ersetzen || statt || jetzt === null) history.replaceState({ ...zustand, tiefe: tiefe(), vor: history.state?.vor }, '', adresse(hash));
  else history.pushState({ ...zustand, tiefe: tiefe() + 1, vor: jetzt }, '', adresse(hash));
  jetzt = hash;
}
function rueckwaerts() {
  // Doppeltes Tippen darf nicht zwei Schritte gehen und die App verlassen
  if (performance.now() - unterwegs < 500) return;
  unterwegs = performance.now();
  history.back();
}
// Einen Schritt zurück; wer über einen Link kam, landet stattdessen bei eltern()
export function zurueck(eltern) {
  if (tiefe() > 0) return rueckwaerts();
  ersetzen = true;
  eltern();
  ersetzen = false;
}
export const kamVon = hash => tiefe() > 0 && history.state?.vor === hash;

export function schicht(name, schliesse) {
  schichten[name] = schliesse;
}
export function oeffneSchicht(name) {
  history.pushState({ ...history.state, tiefe: tiefe() + 1, vor: jetzt, schicht: name }, '');
}
export function schliesseSchicht(name) {
  if (history.state?.schicht === name) rueckwaerts();
}
function zeige(hash) {
  stumm = true;
  jetzt = hash;
  try {
    ziel(new URLSearchParams(hash.slice(1)), history.state || {});
  } finally {
    stumm = false;
  }
}
export function baueWege(zeiger) {
  ziel = zeiger;
  addEventListener('popstate', () => {
    unterwegs = 0;
    for (const n in schichten) if (history.state?.schicht !== n) schichten[n]();
    if (location.hash !== jetzt) zeige(location.hash);
  });
  zeige(location.hash);
}
