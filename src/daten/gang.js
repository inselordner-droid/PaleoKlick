// Von welchem heutigen Tier ist die Bewegung abgeschaut? Jede Gruppe beschreibt, wie ihre Vorbilder wirklich laufen, schwimmen oder fliegen.
// min: kleinster Bodenkontakt je Schritt (über 0,5 = immer ein Fuß am Boden, nie eine Flugphase) · lam: Schrittlänge · heb: wie hoch die Füße steigen
// trab, galopp: Gangarten beim Schnellerwerden (0 = bleibt im Schritt) · schulter: wie weit das Schulterblatt mitschwingt · wippe: Federn des Körpers
// segeln, gleiten: wie viel vom Flug ohne Flügelschlag bleibt (gleiten = fast nur gleiten)
// wiege: seitliches Wiegen · wel: Schlängeln der Wirbelsäule beim Gehen · nick: Kopfnicken im Takt der Schritte · kipp: Abrollen der Füße
const VORBILD = {
  elefant: { wie: 'Elefant', min: 0.53, lam: 0.9, heb: 0.8, trab: 0, galopp: 0, schulter: 0.13, wippe: 0.55, wiege: 1.25, nick: 0.03, kipp: 0.7 },
  nashorn: { wie: 'Nashorn', min: 0.34, lam: 1.05, trab: 1, galopp: 1, schulter: 0.17, wippe: 1.1, wiege: 1.1, nick: 0.05, kipp: 0.9 },
  nilpferd: { wie: 'Nilpferd', min: 0.46, lam: 0.92, heb: 0.85, trab: 1, galopp: 0, schulter: 0.1, wippe: 0.8, wiege: 1.6, nick: 0.03, kipp: 0.8 },
  rind: { wie: 'Rind', min: 0.32, lam: 1.02, trab: 1, galopp: 1, schulter: 0.14, wippe: 1, wiege: 0.9, nick: 0.06 },
  schaf: { wie: 'Schaf', min: 0.3, lam: 0.85, heb: 1.1, trab: 1, galopp: 1, schulter: 0.14, wippe: 1.1, wiege: 0.8, nick: 0.05 },
  dachs: { wie: 'Dachs', min: 0.3, lam: 0.8, heb: 1.1, trab: 1, galopp: 0.35, schulter: 0.14, wippe: 0.8, wiege: 1.7, wel: 0.08, nick: 0.03 },
  krokodil: { wie: 'Krokodil', min: 0.5, lam: 1, trab: 1, galopp: 0, schulter: 0.1, wippe: 0.6, wiege: 1, wel: 0.13 },
  stummel: { wie: 'Krokodil', min: 0.34, lam: 0.8, heb: 1.15, trab: 1, galopp: 0.3, schulter: 0.1, wippe: 0.7, wiege: 1.4, wel: 0.08 },
  strauss: { wie: 'Strauß', min: 0.27, lam: 1.12, heb: 1.35, wippe: 1.15, wiege: 0.5, nick: 0.05 },
  emu: { wie: 'Emu', min: 0.33, lam: 1.04, heb: 1.15, wippe: 1, wiege: 0.9, nick: 0.04 },
  seriema: { wie: 'Seriema', min: 0.28, lam: 1.08, heb: 1.3, wippe: 0.9, wiege: 0.6, nick: 0.09 },
  huhn: { wie: 'Huhn', min: 0.32, lam: 1, heb: 1.35, wippe: 0.9, wiege: 0.9, nick: 0.12 },
  koloss: { wie: 'Emu', min: 0.42, lam: 0.98, heb: 0.95, wippe: 0.9, wiege: 1.25, nick: 0.035 },
  reiher: { wie: 'Reiher', min: 0.5, lam: 0.95, heb: 1.25, wippe: 0.7, wiege: 1.3, nick: 0.05 },
  taube: { wie: 'Taube', min: 0.45, lam: 0.9, heb: 1, wippe: 1, wiege: 1, nick: 0.12 },
  anakonda: { wie: 'Anakonda' },
  schildkroete: { wie: 'Sumpfschildkröte' },
  meeresschildkroete: { wie: 'Meeresschildkröte' },
  salamander: { wie: 'Riesensalamander', anlegen: 1.05 },
  springer: { wie: 'Lungenfisch' },
  hai: { wie: 'Weißer Hai' },
  wal: { wie: 'Schwertwal' },
  aal: { wie: 'Seeschlange' },
  albatros: { wie: 'Albatros', segeln: 1 },
  storch: { wie: 'Storch', segeln: 1 },
  moewe: { wie: 'Möwe' },
  fasan: { wie: 'Fasan', min: 0.32, lam: 1, heb: 1.2, nick: 0.1 },
  gleithoernchen: { wie: 'Gleithörnchen', min: 0.34, heb: 1.2, nick: 0.08, gleiten: 1 },
};
const WER = {
  elefant: 'mamenchisaurus apatosaurus dreadnoughtus mammut',
  nashorn: 'triceratops sinoceratops',
  nilpferd: 'stegosaurus sauropelta ankylosaurus',
  rind: 'parasaurolophus',
  schaf: '',
  dachs: '',
  krokodil: 'dimetrodon deinosuchus',
  stummel: '',
  strauss: '',
  emu: 'carnotaurus pachycephalosaurus moa',
  seriema: '',
  huhn: '',
  koloss: 'tyrannosaurus giganotosaurus carcharodontosaurus',
  reiher: '',
  taube: 'dodo',
  anakonda: '',
  schildkroete: '',
  meeresschildkroete: 'plesiosaurus pistosaurus',
  salamander: '',
  springer: '',
  hai: 'megalodon mosasaurus',
  wal: '',
  aal: 'basilosaurus',
  albatros: 'pteranodon',
  storch: '',
  moewe: 'pterodactylus',
  fasan: 'archaeopteryx',
  gleithoernchen: '',
};
const VON = Object.fromEntries(Object.entries(WER).flatMap(([k, l]) => l.split(' ').map(i => [i, VORBILD[k]])));
export const gangVon = id => VON[id] || {};

// Wie schwimmt ein Tier? Die Welle läuft vom Kopf zur Schwanzspitze durch den ganzen Körper.
// welle: seitlicher Ausschlag je Seite in Körperlängen [Nase, kleinster Wert, wo (0 Nase … 1 Schwanzspitze), Schwanzspitze, Anstieg]
//        Anstieg 2 = Ausschlag wächst erst zum Schwanz hin (Hai), nahe 1 = der ganze Körper schlängelt (Aal)
// lam: Wellenlänge in Körperlängen · auf: Welle geht auf und ab statt seitlich (Wale) · hz: Schläge je Sekunde bei 1 m Länge
// bieg: so weit krümmt sich der Körper höchstens in die Kurve (Winkel zwischen Kopf und Schwanz) · roll: Schräglage in der Kurve
// gleit: Schläge bis zur nächsten Gleitphase (0 = schwimmt durch) · kieme: Pumpen mit dem Kiefer · blick: so weit dreht der Vorderkörper beim Schauen mit
const SCHWIMM = {
  megalodon: { welle: [0.034, 0.014, 0.27, 0.1, 1.9], lam: 0.98, hz: 0.95, bieg: 0.85, roll: 0.5, gleit: 4, kieme: 0.03, blick: 0.3 },
  mosasaurus: { welle: [0.032, 0.014, 0.25, 0.1, 1.6], lam: 0.86, hz: 0.95, bieg: 1.15, roll: 0.45, gleit: 4, blick: 0.35 },
  coelacanth: { welle: [0.026, 0.012, 0.28, 0.09, 1.9], lam: 1.05, hz: 0.8, bieg: 0.8, roll: 0.3, kieme: 0.09, blick: 0.25 },
  tiktaalik: { welle: [0.034, 0.02, 0.2, 0.1, 1.3], lam: 0.78, hz: 0.9, bieg: 1.2, roll: 0.25, kieme: 0.06, blick: 0.4 },
  diplocaulus: { welle: [0.028, 0.018, 0.2, 0.1, 1.25], lam: 0.72, hz: 0.9, bieg: 1.3, roll: 0.2, kieme: 0.06, blick: 0.35 },
  tullimonstrum: { welle: [0.024, 0.012, 0.38, 0.1, 1.6], lam: 0.9, hz: 0.8, bieg: 0.9, roll: 0.3, blick: 0.2 },
  basilosaurus: { welle: [0.024, 0.016, 0.18, 0.076, 1.15], lam: 0.68, auf: 1, hz: 0.85, bieg: 1.3, roll: 0.4, blick: 0.3 },
  dorudon: { welle: [0.024, 0.008, 0.3, 0.11, 1.8], lam: 1.25, auf: 1, hz: 0.85, bieg: 0.75, roll: 0.5, gleit: 5, blick: 0.25 },
  plesiosaurus: { welle: [0, 0, 0.6, 0.014, 1.6], lam: 0.9, hz: 0.7, bieg: 1.2, roll: 0.5, gleit: 3 },
  pistosaurus: { welle: [0.004, 0.003, 0.42, 0.05, 1.6], lam: 0.85, hz: 0.7, bieg: 1.2, roll: 0.45 },
  sahonachelys: { welle: [0, 0, 0.7, 0.012, 1.4], lam: 0.9, hz: 0.7, bieg: 0.8, roll: 0.35 },
  opabinia: { welle: [0.012, 0.01, 0.35, 0.045, 1.5], lam: 0.9, auf: 1, hz: 1.3, bieg: 0.7, roll: 0.4 },
};
export const schwimmVon = id => SCHWIMM[id] || SCHWIMM.coelacanth;
