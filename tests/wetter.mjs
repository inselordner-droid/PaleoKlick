// Wetter prüfen: node tests/wetter.mjs – startet jedes Ereignis an fünf Orten, sucht Konsolenfehler und vergleicht nach weg() alle Grundwerte
import { auf } from './hilfe.mjs';
const T = await auf(),
  ende = setTimeout(() => (console.log('Zeit um'), T.b.process().kill(), process.exit(1)), 110000),
  LAND = ['regen', 'gewitter', 'schnee', 'schneesturm', 'sonne', 'hitze', 'sandwind', 'nebel', 'wind'],
  MEER = ['sonne', 'wolken', 'truebung', 'stroemung'],
  G = [
    ['mammut', LAND],
    ['triceratops', LAND],
    ['dimetrodon', LAND],
    ['megalodon', MEER],
    ['tiktaalik', MEER],
  ];
let schlecht = 0;
const pruefe = async ([id, arten]) => {
  const p = await T.neu(700, 450, '?dev#welt=' + id);
  await p.waitForFunction('window.__pk?.wetter', { timeout: 60000 });
  const r = await p.evaluate(async arten => {
    const b = __pk,
      F = [],
      bild = () => new Promise(ok => requestAnimationFrame(ok));
    b.pruefeTempo = () => {};
    const stand = () => {
      const s = b.sonne,
        h = b.himmel,
        u = b.umgebung,
        l = [s.intensity, ...s.color, h.intensity, ...h.color, ...h.groundColor, b.szene.environmentIntensity, b.szene.children.length];
      for (const o of [u.himmel, u.wald, u.wasser, u.strahlen])
        for (const [k, { value: v }] of Object.entries(o?.material.uniforms || {})) {
          if (/^(uZ|uSp|uSpM|uSpA|uWe|uHalb|uNah|uTon|uRau|uB)$/.test(k) || v == null || v.isTexture) continue;
          if (k === 'uNd') l.push(v.x, v.y, v.z);
          else if (typeof v === 'number') l.push(v);
          else l.push(...['x', 'y', 'z', 'w', 'r', 'g', 'b'].filter(q => q in v).map(q => v[q]));
        }
      return l;
    };
    const gleich = (a, c) => a.length === c.length && a.every((x, i) => Math.abs(x - c[i]) < 1e-9);
    b.wetterAn(0);
    const grund = stand();
    for (const a of arten) {
      b.wetterAn();
      const W = b.wetter;
      W.start(a);
      if (W.art !== a) F.push(a + ' startet nicht');
      for (let i = 0; i < 150; i++) W.update(0.1, b.kamera);
      for (let i = 0; i < 4; i++) await bild();
      if (gleich(grund, stand())) F.push(a + ' ändert nichts');
      // Licht mitten im Wetter neu gesetzt: Grundwerte dürfen nicht verloren gehen
      b.licht(b.welt.R, 1, b.welt.raum === 'wasser');
      W.update(0.1, b.kamera);
      W.weg();
      W.weg();
      if (!gleich(grund, stand())) F.push(a + ': Grundwerte nach weg() anders');
    }
    // Zeitraffer: Kommen und gehen die Ereignisse von selbst, und nur passende?
    b.wetterAn();
    const W = b.wetter,
      erlaubt = W.liste.map(x => x[0]),
      kam = new Set();
    let erstes = 0;
    for (let i = 0; i < 6000; i++) {
      W.update(0.2);
      if (W.art) (kam.add(W.art), (erstes ||= i * 0.2));
    }
    if (erstes < 9 || erstes > 21) F.push('erstes Ereignis nach ' + erstes + ' s');
    if ([...kam].some(a => !erlaubt.includes(a)) || kam.size < 2) F.push('falsche Auswahl: ' + [...kam]);
    b.wetterAn();
    b.wetterAn(0);
    if (!gleich(grund, stand())) F.push('mehrfaches Anlegen verliert Grundwerte');
    return { ort: b.umgebung.name, erstes, kam: [...kam], F };
  }, arten);
  if (r.F.length) schlecht++;
  console.log(r.ort, '– erstes nach', r.erstes.toFixed(0), 's –', r.kam.join(', '), r.F.length ? 'FEHLER ' + r.F.join(' · ') : 'gut');
  await p.close();
};
for (const g of G) await pruefe(g);
const f = [...new Set(T.fehler)];
console.log(f.slice(0, 8).join('\n') || 'keine Konsolenfehler');
clearTimeout(ende);
await T.zu();
process.exit(schlecht || f.length ? 1 : 0);
