// Auswahl, Umgebung wählen und Rückwege prüfen: node tests/menue.mjs <ordner>
import fs from 'fs';
import { auf, warte } from './hilfe.mjs';
const T = await auf(),
  p = await T.neu(1180, 820, '#wahl', true),
  S = process.argv[2] + '/';
fs.mkdirSync(S, { recursive: true });
await warte(2000);
const sag = (n, o, m = '') => console.log(o ? 'ok  ' : 'NEIN', n, m);
const wahl = () =>
  p.evaluate(() => [
    document.querySelector('#w-los').disabled,
    document.querySelectorAll('.gewaehlt img').length,
    document.querySelector('#w-ort b').textContent,
  ]);
await p.evaluate(() => document.querySelector('.gitter [data-mit=triceratops]').click());
sag('gewählt', !(await wahl())[0], await wahl());
await p.click('#w-ort');
await warte(400);
await p.screenshot({ path: S + 'm2.png' });
await p.evaluate(() => document.querySelector('#ortwahl [data-o=schneetal]').click());
await p.screenshot({ path: S + 'm3.png' });
await p.evaluate(() => document.querySelector('#w-los').click());
await p.waitForFunction('window.__pk?.welt', { timeout: 15000 });
await warte(1500);
sag(
  'Schneetal und kein AR',
  (await p.evaluate(
    () => __pk.umgebung.name === 'schneetal' || __pk.umgebung.ort === 'schneetal' || location.hash.includes('ort=schneetal')
  )) && !(await p.evaluate(() => document.body.classList.contains('ar'))),
  await p.evaluate(() => location.hash)
);
await p.goBack();
await warte(1500);
sag('Auswahl leer nach Browser-Zurück', (await wahl())[0] && !(await wahl())[1], await wahl());
await p.evaluate(() => document.querySelector('.gitter [data-mit=triceratops]').click());
await p.click('#w-sichern');
sag('Welt gespeichert', (await p.evaluate(() => JSON.parse(localStorage.getItem('pk-welten')).length)) === 1);
await p.evaluate(() => document.querySelector('#w-los').click());
await warte(4000);
await p.screenshot({ path: S + 'm4.png' });
await p.click('#b-zurueck');
await warte(1500);
sag('Auswahl leer nach Zurück-Knopf', (await wahl())[0] && !(await wahl())[1], await wahl());
console.log(T.fehler.slice(0, 4));
await T.zu();
