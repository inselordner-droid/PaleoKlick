// Speicher, Absturz, Netzfehler und Seitenwechsel: node tests/robust.mjs
import { auf, warte } from './hilfe.mjs';
const T = await auf(),
  sag = (n, ok, m = '') => console.log(ok ? 'ok  ' : 'NEIN', n, m);
const bereit = p => p.waitForFunction('window.__pk?.modus', { timeout: 40000, polling: 150 });
async function speicher() {
  const p = await T.neu(1180, 820, '?dev&mobil#tier=triceratops');
  await bereit(p);
  const m = [];
  for (const i of ['tyrannosaurus', 'mammut', 'stegosaurus', 'spinosaurus', 'ankylosaurus', 'allosaurus', 'iguanodon', 'velociraptor']) {
    await p.evaluate(i => (location.hash = 'tier=' + i), i);
    await p.waitForFunction(i => window.__pk.holo?.a.id === i, { timeout: 30000, polling: 150 }, i);
    await warte(300);
    m.push(await p.evaluate(() => [__pk.renderer.info.memory.geometries, __pk.renderer.info.memory.textures]));
  }
  const g = m.map(x => x[0]),
    t = m.map(x => x[1]);
  sag('Speicher wächst nicht mit jedem Tier', g.at(-1) <= g[3] + 6 && t.at(-1) <= t[3] + 8, JSON.stringify(m));
}
async function absturz() {
  const p = await T.neu(1180, 820, '?dev&mobil#welt=triceratops');
  await bereit(p);
  await warte(500);
  const vor = await p.evaluate(() => __pk.guete);
  await Promise.all([p.waitForNavigation({ timeout: 15000 }), p.evaluate(() => void __pk.renderer.getContext().getExtension('WEBGL_lose_context').loseContext())]);
  await bereit(p);
  const n = await p.evaluate(() => [location.hash, __pk.guete, __pk.modus]);
  sag('nach dem Absturz wieder an derselben Stelle, sparsamer', n[0] === '#welt=triceratops' && n[1] > vor && n[2] === 'welt', JSON.stringify([vor, ...n]));
}
async function netz() {
  const p = await T.neu(1180, 820, '?dev#wahl');
  await p.waitForFunction('window.__pk');
  await p.evaluate(() => {
    window.echt = window.fetch;
    window.n = 0;
    window.fetch = (u, ...r) => (/dodo\.glb/.test(u) && window.n++ < 2 ? Promise.reject(Error('weg')) : /moa\.glb/.test(u) && !window.da ? Promise.resolve(new Response('', { status: 404 })) : window.echt(u, ...r));
  });
  await p.evaluate(() => (location.hash = 'tier=dodo'));
  await p.waitForFunction(() => __pk.holo?.a.id === 'dodo', { timeout: 20000, polling: 150 });
  sag('zwei Aussetzer: lädt trotzdem', true);
  await p.evaluate(() => (location.hash = 'tier=moa'));
  await p.waitForSelector('#toast.fest.da button', { timeout: 20000 });
  await p.evaluate(() => ((window.da = 1), document.querySelector('#toast button').click()));
  await p.waitForFunction(() => __pk.holo?.a.id === 'moa', { timeout: 20000, polling: 150 });
  sag('Datei fehlt: Knopf „Noch einmal“ lädt sie nach', true);
}
async function wechsel() {
  // Beim Wechsel vom Hologramm in die Welt darf in keinem Bild das Foto zu sehen sein
  const p = await T.neu(1180, 820, '?dev#tier=triceratops');
  await bereit(p);
  await warte(800);
  await p.evaluate(() => {
    window.schlecht = 0;
    window.bilder = 0;
    document.querySelector('#h-echt').click();
    const f = () => {
      window.bilder++;
      if (getComputedStyle(document.body).backgroundImage !== 'none' || /url/.test(getComputedStyle(document.querySelector('#lade')).backgroundImage)) window.schlecht++;
      if (!window.fertig) requestAnimationFrame(f);
    };
    f();
  });
  await p.waitForFunction(() => window.__pk.modus === 'welt', { timeout: 40000, polling: 150 });
  await warte(1200);
  const r = await p.evaluate(() => ((window.fertig = 1), [schlecht, bilder]));
  sag('kein Hintergrundfoto beim Wechsel in die Welt', r[0] === 0 && r[1] > 20, JSON.stringify(r));
}
const alle = { speicher, absturz, netz, wechsel },
  was = process.argv[2];
for (const k of was ? [was] : Object.keys(alle))
  await alle[k]().catch(e => sag(k, false, e.message.slice(0, 200)));
console.log(T.fehler.filter(f => !/weg|fehlt|404/.test(f)).slice(0, 5));
await T.zu();
