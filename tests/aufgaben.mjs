// Welche Aufgaben erledigen die Tiere? node tests/aufgaben.mjs gruppe… – 100 Spielsekunden, zählt Aufgaben, Sprünge, Verstecken, Jagden
import { auf } from './hilfe.mjs';
const T = await auf(),
  ende = setTimeout(() => (console.log('Zeit um'), T.b.process().kill(), process.exit(1)), 80000);
for (const g of process.argv.slice(2)) {
  const p = await T.neu(500, 320, '?dev#welt=' + g);
  await p.waitForFunction('window.__pk?.welt', { timeout: 30000 });
  console.log(
    g,
    await p.evaluate(() => {
      const w = __pk.welt,
        Z = {},
        zahl = k => (Z[k] = (Z[k] || 0) + 1),
        alt = new Map(),
        texte = [];
      __pk.modus = null;
      const m = w.melde.bind(w);
      w.melde = t => (texte.push(t), m(t));
      let nan = 0;
      for (let i = 0; i < 3000; i++) {
        w.update(1 / 30);
        for (const x of w.wesen) {
          const a = alt.get(x) || {};
          const j = { a: x.aufgabe, s: x.sprung, v: x.imVersteck > 0, p: x.pirsch && x.zustand === 'jagen', z: x.zustand, g: !!x.grast };
          const n = x.art.id + ' ';
          if (j.a && j.a !== a.a) zahl(n + j.a.art);
          if (j.s && j.s !== a.s) zahl(n + 'springt');
          if (j.v && !a.v) zahl(n + 'versteckt');
          if (j.p && !a.p) zahl(n + 'pirscht');
          if (j.g && !a.g) zahl(n + 'grast');
          if (j.z !== a.z) zahl(n + '→' + j.z);
          alt.set(x, j);
          if (!Number.isFinite(x.pos.x + x.pos.y + x.pos.z)) nan++;
        }
      }
      return JSON.stringify(Z) + (nan ? ' NaN ' + nan : '') + '\n   ' + [...new Set(texte)].slice(0, 8).join(' | ');
    })
  );
  await p.close();
}
console.log([...new Set(T.fehler)].slice(0, 5).join('\n') || 'keine Fehler');
clearTimeout(ende);
T.zu();
setTimeout(() => (T.b.process()?.kill(), process.exit()), 2500);
