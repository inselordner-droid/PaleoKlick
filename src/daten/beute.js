// Welche Beute kommt von selbst mit in die Welt, wenn ein Jäger ohne passende Beute gewählt wurde? Zeit und Gegend passen möglichst zusammen.
import { TIER, jagt } from './tiere.js';
const BEUTE = {
  dimetrodon: 'diictodon',
  coelophysis: 'diictodon',
  dilophosaurus: 'scelidosaurus',
  dilophosaurus_2: 'scelidosaurus',
  dilophosaurus_3: 'scelidosaurus',
  allosaurus: 'dryosaurus',
  allosaurus_anax: 'stegosaurus_ungulatus stegosaurus',
  allosaurus_europaeus: 'dryosaurus',
  allosaurus_jimmadseni: 'dryosaurus',
  torvosaurus: 'dryosaurus',
  torvosaurus_gurneyi: 'stegosaurus dryosaurus',
  acrocanthosaurus: 'sauropelta',
  carcharodontosaurus: 'ouranosaurus parasaurolophus',
  giganotosaurus: 'muttaburrasaurus parasaurolophus',
  deinosuchus: 'parasaurolophus',
  velociraptor: 'protoceratops',
  carnotaurus: 'gallimimus pachycephalosaurus',
  albertosaurus: 'gallimimus',
  tarbosaurus: 'gallimimus',
  spinosaurus: 'ouranosaurus',
  spinosaurus_2: 'ouranosaurus',
  tyrannosaurus: 'edmontosaurus triceratops',
  mosasaurus: 'ammonit',
  plesiosaurus: 'ammonit',
  pistosaurus: 'ammonit',
  basilosaurus: 'dorudon',
  megalodon: 'dorudon basilosaurus',
  urmensch: 'mammut',
};
export function beuteFuer(ids) {
  const da = [...new Set(ids)];
  for (const i of da) {
    if (da.some(b => jagt(TIER[i], TIER[b]))) return []; // Jäger und Beute sind schon beisammen
  }
  for (const i of da) {
    const b = (BEUTE[i] || '').split(' ').find(b => TIER[b] && jagt(TIER[i], TIER[b]));
    if (b) return [b];
  }
  return [];
}
