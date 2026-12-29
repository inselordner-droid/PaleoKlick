// Pflanzen oder Futter als Bild: node tests/schau.mjs <ziel.jpg> <ordner> id… (vorher: node tools/build.mjs --dev)
import { auf } from './hilfe.mjs';
const [, , Z, O, ...ids] = process.argv;
const T = await auf();
const p = await T.neu(1800, 1200);
await p.addScriptTag({ type: 'module', url: 'app/schau.js' });
await p.waitForFunction('window.zeige');
await p.evaluate((i, o) => window.zeige(i, o), ids, O);
await p.screenshot({ path: Z, quality: 88 });
console.log(T.fehler.slice(0, 5).join('\n') || 'keine Fehler');
await T.zu();
