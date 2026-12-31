// Stecken Tiere sichtbar ineinander, in Felsen, Bäumen, Korallen oder im Boden? Misst die echte Haut gegen die echte Geometrie, nicht die Kugeln aus koerper.js.
// node tests/haut.mjs [sek=60] [fps=20] [saat=1,2] [ort=…] [bsp=6] gruppe… – Gruppe: id,id oder jäger+beute (Beute kommt von selbst dazu)
// Je Sorte: Anteil der Tierbilder mit mehr als 15 % der örtlichen Körperdicke im anderen, tiefste Stelle, längste Dauer. „biss“ = Jäger und Beute, „(klein)“ = darüber steigt das Tier hinweg
import { buildSync } from 'esbuild';
import { auf } from './hilfe.mjs';
const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.includes('=')).map(a => a.split('='))),
  T = await auf(),
  js = buildSync({ entryPoints: ['tests/haut.js'], bundle: true, format: 'iife', write: false }).outputFiles[0].text;
for (const g of process.argv.slice(2).filter(a => !a.includes('=')))
  for (const saat of (opt.saat || '1').split(',')) {
    const p = await T.neu(400, 300);
    await p.waitForFunction('window.__pk', { timeout: 60000 });
    await p.addScriptTag({ content: js });
    const [a, b] = g.split('+');
    try {
      const { bsp, ...r } = await p.evaluate(o => window.haut(o), { ids: a.split(','), dazu: b ? b.split(',') : [], sek: +(opt.sek || 60), fps: +(opt.fps || 20), saat: +saat, ort: opt.ort, beispiele: +(opt.bsp ?? 6) });
      console.log(g, 'saat', saat, JSON.stringify(r));
      for (const x of bsp) console.log('   ', x);
    } catch (e) {
      console.log(g, e.message.slice(0, 400));
    }
    await p.close();
  }
console.log([...new Set(T.fehler)].slice(0, 5).join('\n') || 'keine Fehler');
setTimeout(() => (T.b.process()?.kill(), process.exit()), 3000);
await T.zu();
process.exit();
