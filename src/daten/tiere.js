// Alle Tiere. masse kg, laenge m, geh/lauf m/s, ort [Breite, Länge] des Fundorts, zeit in Mio. Jahren (für die Globusposition).
// art: zwei | vier | spreiz (Beine seitlich) | schlange | mensch | vogel | flug | fisch | wal | paddel | ammonit | assel | lappen
// kost: fleisch | pflanzen | fisch | alles   raum: land | luft | wasser   zu: Grad, um die das Maul im Ruhezustand geschlossen wird
const t = (id, name, o) => ({ id, name, zu: 0, wehr: 1, ...o });
export const TIERE = [
t('opabinia','Opabinia',{era:'kambrium',zeit:505,ort:[51.4,-116.5],land:'Kanada',art:'lappen',raum:'wasser',kost:'alles',laenge:.07,masse:.02,geh:.05,lauf:.14,heisst:'nach dem Opabin-Pass',
  satz:'Fünf Augen, ein Rüssel und eine Greifzange!',fakten:['Opabinia hatte fünf Augen auf Stielen. So konnte sie fast rundum sehen.','Mit dem biegsamen Rüssel holte sie Futter vom Boden und führte es zum Mund.','Sie schwamm mit Lappen an den Seiten, die sich wie eine Welle bewegten.']}),
t('coelacanth','Quastenflosser',{zu:12,era:'devon',auch:['heute'],zeit:390,ort:[50.1,8.9],land:'Deutschland',art:'fisch',raum:'wasser',kost:'fisch',laenge:1.8,masse:80,geh:.5,lauf:3,quaste:1,
  satz:'Man hielt ihn für ausgestorben. Dann wurde 1938 einer gefangen!',fakten:['Quastenflosser gibt es seit rund 400 Millionen Jahren und sie leben noch heute.','Er bewegt seine Flossen abwechselnd, fast so, wie ein Tier an Land läuft.','Tagsüber ruht er in Höhlen tief im Meer. Nachts sucht er Fische.']}),
t('tullimonstrum','Tully-Monster',{era:'karbon',zeit:308,ort:[41.3,-88.4],land:'USA',art:'fisch',raum:'wasser',kost:'fisch',laenge:.35,masse:.4,geh:.2,lauf:.7,heisst:'nach seinem Finder Francis Tully',
  satz:'Niemand weiß genau, was für ein Tier es war.',fakten:['Seine Augen saßen an den Enden einer Querstange.','Vorne hatte es einen langen Rüssel mit einer kleinen Zange voller Zähnchen.','Forschende streiten bis heute, ob es eine Wirbelsäule hatte.']}),
t('dimetrodon','Dimetrodon',{zu:38,era:'perm',zeit:280,ort:[33.6,-99.3],land:'USA',art:'spreiz',raum:'land',kost:'fleisch',laenge:3.2,masse:180,geh:.8,lauf:3,heisst:'zwei Arten von Zähnen',ruf:'fauchen',
  satz:'Sieht aus wie ein Dino, ist aber keiner!',fakten:['Dimetrodon ist näher mit uns Menschen verwandt als mit den Dinosauriern.','Wozu das Rückensegel diente, ist nicht sicher. Vielleicht zum Angeben oder zum Wärmen.','Er lebte lange vor den ersten Dinosauriern.']}),
t('pistosaurus','Pistosaurus',{zu:22,era:'trias',zeit:242,ort:[49.9,11.6],land:'Deutschland',art:'paddel',raum:'wasser',kost:'fisch',laenge:3,masse:150,geh:.8,lauf:3,heisst:'echte Echse',
  satz:'Er schwamm dort, wo heute Bayern liegt.',fakten:['Damals lag über Süddeutschland ein flaches, warmes Meer.','Er ist ein früher Verwandter der Plesiosaurier.','Er musste zum Luftholen auftauchen.']}),
t('plesiosaurus','Plesiosaurus',{era:'jura',zeit:192,ort:[50.7,-2.9],land:'England',art:'paddel',raum:'wasser',kost:'fisch',laenge:3.5,masse:150,geh:.8,lauf:3.2,heisst:'fast eine Echse',
  satz:'Er flog mit vier Flossen durch das Wasser.',fakten:['Berühmt wurde er durch die Fossiliensammlerin Mary Anning.','Mit seinem langen Hals schnappte er nach Fischen und Tintenfischen.','Er brachte vermutlich lebende Junge im Wasser zur Welt.']}),
t('ammonit','Ammonit',{era:'jura',auch:['kreide'],zeit:170,ort:[48.5,9.4],land:'Deutschland',art:'ammonit',raum:'wasser',kost:'fisch',laenge:.4,masse:3,geh:.18,lauf:.9,heisst:'Ammonshorn',
  satz:'Er schwamm rückwärts durchs Meer!',fakten:['Ammoniten sind mit Tintenfischen verwandt.','Sie stießen Wasser aus und schossen mit dem Gehäuse voran davon.','Mit Luftkammern im Gehäuse konnten sie schweben.']}),
t('mamenchisaurus','Mamenchisaurus',{zu:20,era:'jura',zeit:160,ort:[29,105],land:'China',art:'vier',raum:'land',kost:'pflanzen',laenge:25,masse:20000,geh:1.2,lauf:3.2,riese:1,herde:1,hochfresser:1,ruf:'tief',
  satz:'Fast die Hälfte von ihm war Hals!',fakten:['Sein Hals konnte über zehn Meter lang werden.','Die Halsknochen waren hohl und leicht, ähnlich wie bei Vögeln.','So konnte er fressen, ohne viel herumzulaufen.']}),
t('apatosaurus','Apatosaurus',{zu:22,era:'jura',zeit:151,ort:[39.7,-105.2],land:'USA',art:'vier',raum:'land',kost:'pflanzen',laenge:22,masse:22000,geh:1.2,lauf:3.4,riese:1,herde:1,peitsche:1,heisst:'trügerische Echse',ruf:'tief',
  satz:'Er wog so viel wie vier Elefanten.',fakten:['Lange warf man Brontosaurus und Apatosaurus in einen Topf. Heute trennen viele die beiden.','Sein Hals war besonders dick und kräftig.','Er schluckte Pflanzen, ohne sie zu kauen.']}),
t('stegosaurus','Stegosaurus',{zu:14,era:'jura',zeit:150,ort:[38.5,-105.3],land:'USA',art:'vier',raum:'land',kost:'pflanzen',laenge:8,masse:4000,geh:1.1,lauf:3,hieb:1,wehr:3,heisst:'Dach-Echse',ruf:'grunzen',
  satz:'Vorsicht, Stacheln am Schwanz!',fakten:['Seine Knochenplatten standen versetzt auf dem Rücken.','Mit vier spitzen Stacheln am Schwanz wehrte er sich gegen Raubsaurier.','Sein Gehirn war kaum größer als eine Zitrone.']}),
t('archaeopteryx','Archaeopteryx',{zu:18,era:'jura',zeit:150,ort:[48.9,11],land:'Deutschland',art:'vogel',raum:'luft',kost:'fleisch',laenge:.55,masse:.9,geh:.5,lauf:3,flugv:5,heisst:'alte Feder',ruf:'kraechzen',
  satz:'Halb Dinosaurier, halb Vogel!',fakten:['Er hatte Federn wie ein Vogel, aber Zähne und einen langen Schwanz aus Knochen.','An den Flügeln saßen Krallen.','Wahrscheinlich flatterte er nur kurze Strecken.']}),
t('pterodactylus','Pterodactylus',{zu:22,era:'jura',zeit:149,ort:[48.9,11.2],land:'Deutschland',art:'flug',raum:'luft',kost:'fisch',laenge:1.05,masse:2,geh:.4,lauf:1.2,flugv:7,heisst:'Flugfinger',ruf:'kraechzen',
  satz:'Sein Flügel hing an einem einzigen Finger.',fakten:['Er war der erste Flugsaurier, der entdeckt wurde.','Flugsaurier sind keine Dinosaurier, sondern nahe Verwandte.','Er war nur etwa so groß wie eine Möwe.']}),
t('sauropelta','Sauropelta',{zu:22,era:'kreide',zeit:110,ort:[45.4,-108.6],land:'USA',art:'vier',raum:'land',kost:'pflanzen',laenge:5.5,masse:1500,geh:1,lauf:2.8,wehr:3,heisst:'Schild-Echse',ruf:'grunzen',
  satz:'Ein wandelnder Panzer mit Stacheln.',fakten:['Große Stacheln schützten seinen Hals und die Schultern.','Bei Gefahr konnte er sich flach auf den Boden drücken.','Ohne den langen Schwanz wäre er nur halb so lang.']}),
t('carcharodontosaurus','Carcharodontosaurus',{zu:23,era:'kreide',zeit:98,ort:[31,-4.5],land:'Marokko',art:'zwei',raum:'land',kost:'fleisch',laenge:12,masse:6500,geh:1.7,lauf:8,schwer:1,heisst:'Echse mit Haizähnen',ruf:'grollen',
  satz:'Zähne scharf wie Steakmesser.',fakten:['Seine Zähne sahen aus wie die eines Hais.','Allein der Schädel war etwa anderthalb Meter lang.','Er lebte dort, wo heute die Wüste Sahara ist. Damals gab es dort Flüsse.']}),
t('giganotosaurus','Giganotosaurus',{zu:11,era:'kreide',zeit:98,ort:[-39.3,-68.9],land:'Argentinien',art:'zwei',raum:'land',kost:'fleisch',laenge:12.5,masse:7000,geh:1.7,lauf:8,schwer:1,heisst:'riesige Südechse',ruf:'gross',
  satz:'Etwa so groß wie Tyrannosaurus.',fakten:['Entdeckt wurde er von einem Hobbyforscher, der mit dem Buggy unterwegs war.','Vielleicht jagten mehrere zusammen sehr große Langhälse.','Er lebte rund 30 Millionen Jahre vor Tyrannosaurus.']}),
t('pteranodon','Pteranodon',{era:'kreide',zeit:86,ort:[38.9,-100.5],land:'USA',art:'flug',raum:'luft',kost:'fisch',laenge:6,masse:25,geh:.8,lauf:1.6,flugv:9,zu:0,heisst:'Flügel ohne Zähne',ruf:'kraechzen',
  satz:'Sechs Meter von Flügelspitze zu Flügelspitze.',fakten:['Er segelte über das Meer und fing Fische.','Er hatte einen langen Kamm am Kopf, aber keinen einzigen Zahn.','Am Boden ging er auf allen vieren.']}),
t('deinosuchus','Deinosuchus',{zu:22,era:'kreide',zeit:78,ort:[29.3,-103.2],land:'USA',art:'spreiz',raum:'land',kost:'fleisch',laenge:10,masse:4500,geh:.8,lauf:4.5,auchWasser:1,heisst:'schreckliches Krokodil',ruf:'fauchen',
  satz:'Ein Riesenkrokodil, das sogar Dinos fraß.',fakten:['Bissspuren an Knochen verraten: Er schnappte sich auch Dinosaurier.','Er wurde so lang wie ein Bus.','Er lauerte im flachen Wasser am Ufer.']}),
t('dreadnoughtus','Dreadnoughtus',{zu:20,era:'kreide',zeit:76,ort:[-50,-72.4],land:'Argentinien',art:'vier',raum:'land',kost:'pflanzen',laenge:26,masse:49000,geh:1.1,lauf:2.6,riese:1,herde:1,hochfresser:1,heisst:'Fürchte nichts',ruf:'tief',
  satz:'So schwer, dass er kaum Feinde hatte.',fakten:['Er wog so viel wie sieben oder acht Elefanten.','Sein Name bedeutet: Fürchte nichts!','Um satt zu werden, musste er fast den ganzen Tag fressen.']}),
t('parasaurolophus','Parasaurolophus',{era:'kreide',zeit:75,ort:[50.7,-111.5],land:'Kanada',art:'vier',raum:'land',kost:'pflanzen',laenge:9.5,masse:2800,geh:1.4,lauf:8,herde:1,heisst:'fast ein Kamm-Saurier',ruf:'troeten',
  satz:'Sein Kopfschmuck war ein Musikinstrument.',fakten:['Der lange Kamm war innen hohl. Damit konnte er vermutlich tief tröten.','Vermutlich konnte er so Artgenossen rufen oder warnen.','In seinem Schnabelmaul saßen Hunderte kleiner Zähne.']}),
t('sinoceratops','Sinoceratops',{zu:6,era:'kreide',zeit:73,ort:[36,119.4],land:'China',art:'vier',raum:'land',kost:'pflanzen',laenge:6,masse:2000,geh:1.2,lauf:6,herde:1,horn:1,wehr:3,heisst:'chinesisches Horngesicht',ruf:'schnauben',
  satz:'Eine Krone aus kleinen Hörnern.',fakten:['Er trug ein Horn auf der Nase und viele am Nackenschild.','Er ist der erste seiner Gruppe, den man in China fand.','Mit dem Schnabel zupfte er zähe Pflanzen ab.']}),
t('carnotaurus','Carnotaurus',{zu:54,era:'kreide',zeit:71,ort:[-43.2,-68.3],land:'Argentinien',art:'zwei',raum:'land',kost:'fleisch',laenge:8,masse:1500,geh:1.8,lauf:11,heisst:'fleischfressender Stier',ruf:'gross',
  satz:'Ein Raubsaurier mit Hörnern!',fakten:['Über seinen Augen saßen zwei kurze Hörner.','Seine Arme waren noch kleiner als die von T. rex.','Starke Schwanzmuskeln machten ihn zu einem schnellen Läufer.']}),
t('mosasaurus','Mosasaurus',{era:'kreide',zeit:68,ort:[50.9,5.7],land:'Niederlande',art:'fisch',raum:'wasser',kost:'fleisch',laenge:13,masse:10000,geh:1.6,lauf:7,zu:20,heisst:'Echse von der Maas',ruf:'tiefwasser',
  satz:'Der König der Meere in der Kreidezeit.',fakten:['Er war kein Dinosaurier, sondern mit Waranen und Schlangen verwandt.','Mit der Schwanzflosse schoss er blitzschnell auf seine Beute zu.','Im Gaumen hatte er eine zweite Reihe Zähne.']}),
t('ankylosaurus','Ankylosaurus',{zu:14,era:'kreide',zeit:67,ort:[47.6,-106.6],land:'USA',art:'vier',raum:'land',kost:'pflanzen',laenge:7,masse:6000,geh:1,lauf:2.6,hieb:1,wehr:4,heisst:'versteifte Echse',ruf:'grunzen',
  satz:'Seine Schwanzkeule konnte Knochen brechen.',fakten:['Die Keule am Schwanz war aus festem Knochen.','Er war breit, flach und rundum gepanzert.','Nur sein weicher Bauch war ungeschützt.']}),
t('pachycephalosaurus','Pachycephalosaurus',{zu:12,era:'kreide',zeit:67,ort:[45.5,-102.6],land:'USA',art:'zwei',raum:'land',kost:'pflanzen',laenge:4.5,masse:450,geh:1.4,lauf:8,rammen:1,wehr:2,heisst:'Echse mit dickem Kopf',ruf:'grunzen',
  satz:'Kopf voran! Sein Schädel war wie ein Helm.',fakten:['Seine Schädeldecke war über 20 Zentimeter dick.','Vermutlich rammten sich die Tiere damit im Streit.','Rund um die Kuppel saßen kleine Knochenhöcker.']}),
t('triceratops','Triceratops',{era:'kreide',zeit:67,ort:[43.2,-104.6],land:'USA',art:'vier',raum:'land',kost:'pflanzen',laenge:8.5,masse:7000,geh:1.3,lauf:6,horn:1,herde:1,wehr:4,heisst:'Dreihorngesicht',ruf:'schnauben',
  satz:'Drei Hörner und ein riesiger Schild.',fakten:['Die Hörner über den Augen wurden bis zu einem Meter lang.','Bissspuren zeigen: Er kämpfte gegen Tyrannosaurus.','Sein Schädel war so lang wie ein Sofa.']}),
t('tyrannosaurus','Tyrannosaurus rex',{zu:33,era:'kreide',zeit:67,ort:[47,-107],land:'USA',art:'zwei',raum:'land',kost:'fleisch',laenge:12.3,masse:8000,geh:1.6,lauf:7,schwer:1,heisst:'König der Tyrannen-Echsen',ruf:'trex',
  satz:'Kein Landtier hat je kräftiger zugebissen.',fakten:['Seine größten Zähne waren mit Wurzel so lang wie eine Banane.','Er konnte sehr gut riechen und sehen.','Seine Arme waren kurz, aber sehr stark.']}),
t('basilosaurus','Basilosaurus',{zu:14,era:'palaeogen',zeit:38,ort:[29.3,30],land:'Ägypten',art:'wal',raum:'wasser',kost:'fleisch',laenge:18,masse:6000,geh:1.5,lauf:5.5,heisst:'Königs-Echse (ein Irrtum!)',ruf:'wal',
  satz:'Ein Wal mit winzigen Hinterbeinen.',fakten:['Zuerst dachte man, er sei ein Reptil. Daher sein Name.','Seine Hinterbeine waren nur noch so lang wie ein Kinderarm.','Seine Knochen liegen heute mitten in der Wüste, im Tal der Wale.']}),
t('megalodon','Megalodon',{zu:6,era:'neogen',zeit:12,ort:[32.6,-79.5],land:'USA',art:'fisch',raum:'wasser',kost:'fleisch',laenge:15,masse:45000,geh:1.7,lauf:7,heisst:'großer Zahn',
  satz:'Der größte Hai aller Zeiten.',fakten:['Seine Zähne waren so groß wie eine Männerhand.','Er jagte sogar Wale.','Haie haben Knorpel statt Knochen. Darum findet man meist nur die Zähne.']}),
t('mammut','Wollmammut',{era:'eiszeit',zeit:.02,ort:[71,108],land:'Sibirien',art:'vier',raum:'land',kost:'pflanzen',laenge:5.6,masse:6000,geh:1.3,lauf:4,riese:1,herde:1,horn:1,wehr:4,ruf:'mammut',
  satz:'Dickes Fell gegen eisige Kälte.',fakten:['Im gefrorenen Boden Sibiriens fand man Mammuts, an denen noch Fell war.','Mit den Stoßzähnen schob es Schnee zur Seite, um an Gras zu kommen.','Die letzten Mammuts lebten noch, als in Ägypten Pyramiden gebaut wurden.']}),
t('urmensch','Eiszeit-Mensch',{era:'eiszeit',zeit:.02,ort:[45,1.1],land:'Frankreich',art:'mensch',raum:'land',kost:'alles',laenge:1.72,masse:70,geh:1.35,lauf:5.5,wehr:5,ruf:'mensch',
  satz:'Klug, geschickt und niemals allein unterwegs.',fakten:['Menschen und Dinosaurier sind sich nie begegnet. Dazwischen liegen 66 Millionen Jahre!','Sie jagten mit Speeren, nähten Kleidung und malten Bilder in Höhlen.','Mit Feuer hielten sie sich warm und Raubtiere fern.']}),
t('moa','Riesenmoa',{zu:3,era:'eiszeit',auch:['heute'],zeit:.01,ort:[-44,170.5],land:'Neuseeland',art:'zwei',raum:'land',kost:'pflanzen',laenge:3.3,masse:200,geh:1.2,lauf:7,starrschwanz:1,wehr:2,ruf:'tiefvogel',
  satz:'Ein Riesenvogel ganz ohne Flügel.',fakten:['Mit gestrecktem Hals reichte er über drei Meter hoch.','Er hatte nicht einmal Reste von Flügeln.','Vor etwa 600 Jahren starb er aus, weil Menschen ihn jagten.']}),
t('dodo','Dodo',{era:'heute',zeit:0,ort:[-20.2,57.5],land:'Mauritius',art:'zwei',raum:'land',kost:'pflanzen',laenge:.95,masse:14,geh:.6,lauf:2.5,starrschwanz:1,watschel:1,ruf:'gurren',
  satz:'Er kannte keine Angst. Das wurde ihm zum Verhängnis.',fakten:['Der Dodo lebte nur auf der Insel Mauritius.','Er war mit den Tauben verwandt, konnte aber nicht fliegen.','Seeleute und ihre Tiere rotteten ihn vor rund 350 Jahren aus.']}),
t('tiefseeassel','Tiefsee-Assel',{era:'heute',zeit:0,ort:[24.5,-77.5],land:'Tiefsee bei den Bahamas',art:'assel',raum:'wasser',kost:'alles',laenge:.055,masse:.02,geh:.03,lauf:.09,
  satz:'Eine Verwandte der Kellerassel. Aber am Meeresgrund!',fakten:['Sie läuft auf 14 Beinen über den Boden der Tiefsee.','Sie frisst, was von oben herabsinkt.','Ihre Verwandten, die Riesenasseln, werden so groß wie eine Katze.']}),
];
// Weitere Arten, die in Gruppen lebten oder gemeinsam gefunden wurden
for (const a of TIERE)
  if (/^(stegosaurus|pachycephalosaurus|albertosaurus|velociraptor|pteranodon|pterodactylus|dodo|moa|urmensch|dorudon|ammonit)/.test(a.id)) a.herde = 1;
export const TIER = Object.fromEntries(TIERE.map(x => [x.id, x]));
// Wer jagt wen? Nur Fleisch- und Fischfresser, Beute nicht zu groß.
export function jagt(a, b) {
  if (a.id === b.id || (a.raum === 'wasser') !== (b.raum === 'wasser')) return false;
  if (a.art === 'mensch') return b.raum === 'land' && b.masse < 9000 && (b.kost === 'pflanzen' || b.masse < 300);
  if (a.kost === 'pflanzen' || a.art === 'assel' || a.art === 'lappen') return false;
  if (a.rudel) return b.raum !== 'luft' && b.masse < 700;
  if (a.kost === 'alles') return false;
  if (a.raum === 'luft') return b.masse < a.masse * .12;
  if (b.raum === 'luft') return false;
  if (a.id === 'velociraptor' && b.id === 'protoceratops') return true; // im Kampf versteinert gefunden
  const g = a.kost === 'fisch' ? .35 : a.laenge > 7 ? 1.6 : .9;
  return b.masse < a.masse * g || (b.art === 'mensch');
}
