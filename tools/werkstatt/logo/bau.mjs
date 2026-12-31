// Baut src/logo.js aus tiere.json (Umrisse aus den Logovorlagen, spur.py) und wort.json (Schriftzug in Sora, wort.py),
// dazu die App-Symbole und die Logodateien in logo/: node tools/werkstatt/logo/bau.mjs
import fs from 'node:fs';
import pp from 'puppeteer-core';
const D = new URL('.', import.meta.url).pathname.replaceAll('%20', ' '),
  T = JSON.parse(fs.readFileSync(D + 'tiere.json')),
  W = JSON.parse(fs.readFileSync(D + 'wort.json')),
  r = 95.5,
  p = g => [100 + r * Math.cos((g * Math.PI) / 180), 100 - r * Math.sin((g * Math.PI) / 180)].map(v => +v.toFixed(2)).join(' '),
  bogen = (a, b) => `M${p(a)}A${r} ${r} 0 0 1 ${p(b)}`,
  reihe = ['dino', 'mammut', 'triceratops', 'smilodon', 'trex', 'megalodon', 'stegosaurus', 'pteranodon', 'brachiosaurus', 'plesiosaurus', 'spinosaurus'];
fs.writeFileSync(
  'src/logo.js',
  `// Erzeugt von tools/werkstatt/logo/bau.mjs, nicht von Hand ändern
const T = ${JSON.stringify(Object.fromEntries(reihe.map(n => [n, T[n]])))};
const PALEO = '${W.Paleo}',
  KLICK = '${W.Klick}',
  KRAFT = '${bogen(176.5, 95)}${bogen(-24, -85)}${bogen(-95, -176.5)}',
  ZART = '${bogen(85, -17)}';
export const TIERE = Object.keys(T);
export const HELL = '#FFF8EC',
  TINTE = '#2B2659';
const huelle = (x, w, d, k = '') =>
  \`<svg class="logo \${k}" viewBox="\${x} -12 \${w} 224" width="\${w * 2}" height="448" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">\${d}</svg>\`;
// Leuchten aus übereinanderliegenden, immer breiteren Linien: braucht keinen Filter und läuft überall flüssig
const licht = (d, o, schein) =>
  \`<g class="ring" fill="none" stroke="#2DB49B" opacity="\${o}">\${schein ? [31, 27, 23, 19, 15].map(b => \`<path d="\${d}" stroke-width="\${b}" opacity=".075"/>\`).join('') : ''}<path d="\${d}" stroke-width="9"/>\${schein ? \`<path d="\${d}" stroke-width="3" stroke="#8FF0DC" opacity=".75"/>\` : ''}</g>\`;
export const TEIL = {
  ring: (s = 1) => licht(KRAFT, 1, s) + licht(ZART, 0.62, s),
  tier: (t, f = HELL) => \`<path class="tier" fill="\${f}" fill-rule="evenodd" d="\${T[t]}"/>\`,
  paleo: (f = HELL) => \`<path fill="\${f}" d="\${PALEO}"/>\`,
  klick: () => \`<path fill="#F7B23B" d="\${KLICK}"/>\`,
  strich: (f = HELL, s = 1) =>
    \`<circle cx="${W.punkt[0]}" cy="${W.punkt[1]}" r="8.5" fill="#2DB49B"/><path d="M228 153.600h192v3.800H228zM518 153.600l274 1.500v.8l-274 1.500z" fill="\${f}" opacity=".85"/>\${s ? '<path d="M424 145h92v20h-92z" fill="#2DB49B" opacity=".22"/>' : ''}<path d="M430 151h84l-5 9h-84z" fill="#2DB49B"/>\`,
};
// Ganzes Logo, nur das Zeichen, nur der Schriftzug. hell: für hellen Grund in dunkelblauer Tinte
export const LOGO = [-12, 818];
export const logo = (t, hell) => {
  const f = hell ? TINTE : HELL;
  return huelle(...LOGO, TEIL.ring(!hell) + TEIL.tier(t, f) + \`<g class="wort">\${TEIL.paleo(f) + TEIL.klick() + TEIL.strich(f, !hell)}</g>\`);
};
export const zeichen = (t, hell) => huelle(-12, 224, TEIL.ring(!hell) + TEIL.tier(t, hell ? TINTE : HELL), 'zeichen');
export const schriftzug = hell => huelle(212, 594, TEIL.paleo(hell ? TINTE : HELL) + TEIL.klick() + TEIL.strich(hell ? TINTE : HELL, !hell), 'wort');
export const nur = d => huelle(...LOGO, d);
`
);
const { TIERE, logo, zeichen } = await import('../../../src/logo.js?' + Date.now());
fs.mkdirSync('logo', { recursive: true });
for (const t of TIERE) for (const h of [0, 1]) fs.writeFileSync(`logo/paleoklick-${t}-${h ? 'fuer-hellen-grund' : 'fuer-dunklen-grund'}.svg`, logo(t, h));
const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true }),
  s = await b.newPage();
// Das Betriebssystem rundet die Ecken selbst ab; Ring und Kopf liegen im sicheren Bereich
for (const g of [1024, 512, 192, 180, 167, 152, 32]) {
  await s.setViewport({ width: g, height: g });
  const klein = g < 64;
  await s.setContent(`<style>body{margin:0;width:${g}px;height:${g}px;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle at 50% 42%,#2f3a78,#1a1c4a 48%,#0d0f2c);box-shadow:inset 0 0 ${g * 0.09}px ${g * 0.012}px #2db49bcc}svg{width:${klein ? 104 : 87}%;height:auto}.ring{filter:drop-shadow(0 0 9px #2db49b) drop-shadow(0 0 5px #2db49b)}</style>${zeichen('dino').replace(/<path[^>]*opacity=".075"\/>/g, '')}`);
  await s.screenshot({ path: `icons/icon-${g}.png` });
}
// Übersicht zum Anschauen
await s.setViewport({ width: 1240, height: 1000 });
await s.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(4,1fr);background:#14163a}svg{width:100%;height:auto;padding:10px;box-sizing:border-box}.h{background:#FFF8EC}</style>${TIERE.map(t => `<div>${logo(t)}</div><div class=h>${logo(t, 1)}</div>`).join('')}`);
if (process.argv[2]) await s.screenshot({ path: process.argv[2] });
await b.close();
