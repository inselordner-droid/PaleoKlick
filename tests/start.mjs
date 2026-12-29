// Startbildschirm, Verwandlung, Rückweg und Quellen: node tests/start.mjs <zielordner> [breit|hoch|handy]
import { auf, warte } from './hilfe.mjs';
import fs from 'fs';
const Z = process.argv[2];
fs.mkdirSync(Z, { recursive: true });
const T = await auf();
process.on('unhandledRejection', async e => {
  console.log('FEHLER', e.message.slice(0, 300), T.fehler.slice(0, 5));
  await T.b.close();
  process.exit(1);
});
const G = { breit: [1366, 900], hoch: [820, 1180], handy: [390, 844] };
await Promise.all(
  Object.entries(G)
    .filter(g => !process.argv[3] || g[0] === process.argv[3])
    .map(async ([n, [w, h]]) => {
      const p = await T.neu(w, h, '?dev', n !== 'breit');
      const bild = k => p.screenshot({ path: `${Z}/${n}-${k}.jpg`, quality: 80 });
      await p.waitForSelector('#figur svg');
      await warte(1500);
      await bild('0start');
      const u = await p.evaluate(() => {
        const r = [...document.querySelectorAll('.qt a')];
        return {
          quellen: r.length,
          tiere: document.querySelectorAll('.mitbild li').length,
          leer: r.filter(a => !a.textContent || !a.href).length,
        };
      });
      console.log(n, JSON.stringify(u));
      await p.click('#start .quellen');
      await warte(500);
      await bild('1quellen');
      await p.evaluate(() => document.querySelector('#dlg button').click());
      await p.click('#figur');
      let k = 2;
      for (const ms of [500, 500, 500, 500, 700, 700, 500, 500, 1500]) {
        await warte(ms);
        await bild(k++ + 'lauf');
      }
      await p.waitForFunction(
        () =>
          document.querySelector('#start').className === 'fort' &&
          !document.body.classList.contains('reist') &&
          document.querySelectorAll('#marken button').length > 2,
        { timeout: 20000 }
      );
      await warte(1600);
      await bild('ende');
      await p.click('#heim');
      await warte(700);
      const s = await p.evaluate(() => [document.querySelector('#start').className, document.querySelector('#app').inert]);
      console.log(n, 'zurück:', s);
      await p.click('#figur');
      await warte(300);
      await p.mouse.click(w / 2, h - 60);
      await p.waitForFunction(() => document.querySelector('#start').className === 'fort', { timeout: 9000 });
      console.log(n, 'abkürzen ok');
    })
);
console.log(T.fehler.join('\n') || 'keine Fehler');
await T.zu();
