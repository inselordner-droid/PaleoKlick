// Unterwasserwelten nach den Bildern der Erdzeitalter: riff.webp (helles, türkises Flachmeer mit Röhren und rosa Krusten),
// meer.webp (offenes Blau unter bewegter Oberfläche), sumpf.webp und flussufer.webp (trübes Süßwasser).
// wasser: [nach oben, waagerecht, in die Tiefe] · sicht: wie weit man sieht (in R), rot verschwindet zuerst · sonne: [Richtung, Höhe, Farbe, Stärke]
// tiefe: Wasserspiegel so hoch über dem Grund (in R); ab 2 sieht man ihn nur noch als Schimmer, und das Licht wird blauer und schwächer
// art: riff | hang | becken | ebene · stoecke = Felsblöcke · bau = [Baustein, Anzahl, Größe in R von, bis, höchstens Meter, Ort, Farben]
// Ort: riff = auf und an den Blöcken, sand = freie Fläche, rand = außerhalb der Spielfläche, wiese = in Flecken · leben = [Art, Anzahl, Größe in Metern, Farbe]
const CREME = [0xcdbb98, 0xb8a585, 0xd8c8a8],
  ROSA = [0xb8848c, 0xa56f7c, 0xc99a98],
  GRUEN = [0x5f7a35, 0x7a8b3c, 0x4b6632],
  BRAUN = [0x7a6032, 0x8f7238, 0x5f4a28];
export const MEERE = {
  // Kambrium: Schlammhang unter dem großen Kalkriff, Schwämme, Algenbüschel, Trilobiten
  urmeer: {
    sonne: [25, 62, 0xe9fff4, 2.9],
    wasser: [0x9fd6cf, 0x4f918f, 0x1d4a50],
    sicht: 3.2, art: 'riff', netz: 0.8,
    boden: { bild: 'sand', sand: 0xb3a386, schlick: 0x7d7660, kruste: 0xa08f78, kruste2: 0x9c727a },
    stoecke: [26, 1], fleck: [0x9a6a76, 0xc4b08c],
    bau: [
      ['roehren', 26, 0.06, 0.22, 0.4, 'riff', CREME],
      ['kelche', 30, 0.05, 0.13, 0.2, 'riff', [0xc4a87c, 0xb08e6c, 0xd6c096]],
      ['geweih', 34, 0.1, 0.24, 0.3, 'riff', [0xc7a85c, 0xb98f4e, 0xd8c080]],
      ['stummel', 26, 0.08, 0.18, 0.3, 'riff', CREME],
      ['algen', 60, 0.08, 0.2, 0.15, 'riff', [0x6d7d34, 0x8d5038, 0x55692f]],
      ['algen', 40, 0.05, 0.12, 0.12, 'sand', [0x74823c, 0x9a6240]],
    ],
    leben: [['trilobit', 9, 0.03, 0x8a6a48], ['qualle', 5, 0.06, 0xd8c6d8], ['schwarm', 26, 0.016, 0xb09a78, { hoch: 0.34, dick: 0.3 }]],
  },
  // Devon: Riff aus Stromatoporen, Wabenkorallen, Hornkorallen und Seelilien
  devonriff: {
    sonne: [-30, 58, 0xf2fff6, 3],
    wasser: [0xa6dcd8, 0x4c9599, 0x174a58],
    tiefe: 2.7, sicht: 3.3, art: 'riff', netz: 0.4,
    boden: { bild: 'sand', sand: 0xc4b394, schlick: 0x8d8468, kruste: 0xa7977e, kruste2: 0xa0747a },
    stoecke: [24, 1], fleck: [0xa06a74, 0xc9b58e],
    bau: [
      ['kuppel', 60, 0.08, 0.3, 1.6, 'riff', [0xb39a72, 0x9d8a78, 0xc2ab84, 0x94707a]],
      ['hoerner', 46, 0.06, 0.12, 0.3, 'riff', [0xc7b08a, 0xb08d72, 0xa8746c]],
      ['seelilie', 74, 0.18, 0.42, 0.9, 'riff', [0xc98f5c, 0xb86a5c, 0xd9bd7e, 0x9c6a80]],
      ['stummel', 30, 0.1, 0.22, 0.5, 'riff', CREME],
      ['geaest', 26, 0.1, 0.2, 0.5, 'riff', [0xbfa27e, 0xa5805f]],
      ['algen', 40, 0.07, 0.16, 0.3, 'riff', GRUEN],
    ],
    leben: [['schwarm', 46, 0.19, 0x8fa39a, { hoch: 0.26, dick: 0.17 }], ['schwarm', 20, 0.28, 0xa98f62, { hoch: 0.36, dick: 0.2 }], ['trilobit', 7, 0.09, 0x6f5a44], ['kringel', 7, 0.12, 0xc09a6a]],
  },
  // Devon: warmer, flacher Flussarm mit versunkenem Holz
  devonbach: {
    sonne: [35, 60, 0xfff0cc, 3],
    wasser: [0xd9d29a, 0x8a8f55, 0x3c4426],
    sicht: 2.5, art: 'becken', netz: 0.75, suess: 1,
    boden: { bild: 'sand', sand: 0xa58a5e, schlick: 0x6d6238, kruste: 0x7d7a5a, kruste2: 0x5f6a3a },
    stoecke: [12, 0.6], fleck: [0x5a6b30, 0x7c7a50],
    bau: [
      ['wurzelwerk', 16, 0.35, 0.8, 1.8, 'rand', [0x6a5236, 0x57442c]],
      ['algen', 90, 0.12, 0.35, 0.8, 'wiese', GRUEN],
      ['algen', 40, 0.05, 0.12, 0.2, 'riff', GRUEN],
      ['schale', 26, 0.02, 0.045, 0.1, 'sand', [0xb9a37c, 0x8d7a5c]],
    ],
    holz: 9, stiele: ['kalamit', 9], laub: 1,
    leben: [['schwarm', 40, 0.13, 0x9a9a70, { hoch: 0.24, dick: 0.17 }], ['schwarm', 12, 0.32, 0x77704a, { hoch: 0.3, dick: 0.22 }]],
  },
  // Karbon: trübe Flussmündung am Kohlesumpf, Schachtelhalm-Stämme, Quallen
  sumpfmuendung: {
    sonne: [10, 64, 0xfdf3c4, 2.7],
    wasser: [0xc9cf94, 0x6c7f4c, 0x27381f],
    sicht: 2.4, art: 'becken', netz: 0.5, suess: 1,
    boden: { bild: 'erde', sand: 0x7e6c4a, schlick: 0x4f4a2c, kruste: 0x605a42, kruste2: 0x55602e },
    stoecke: [9, 0.6], fleck: [0x53662c, 0x6d6740],
    bau: [
      ['wurzelwerk', 24, 0.4, 0.95, 1.6, 'rand', [0x5a4630, 0x46382a]],
      ['algen', 110, 0.12, 0.34, 0.6, 'wiese', [0x5a7030, 0x6f7c38, 0x46602c]],
      ['schale', 40, 0.02, 0.05, 0.07, 'sand', [0xa08c68, 0x7c6a50]],
    ],
    holz: 10, stiele: ['schuppenbaum', 6], laub: 1.5,
    leben: [['qualle', 9, 0.1, 0xdccfb8], ['schwarm', 44, 0.06, 0xa2a27c, { hoch: 0.36, dick: 0.16 }], ['schwarm', 14, 0.12, 0x86805a, { hoch: 0.5, dick: 0.14 }]],
  },
  // Perm: lehmiger Tümpel in roter Erde
  permteich: {
    sonne: [-25, 58, 0xffe6bc, 2.9],
    wasser: [0xe0bf8c, 0x9c7a4c, 0x4c3420],
    sicht: 2.3, art: 'becken', netz: 0.65, suess: 1,
    boden: { bild: 'erde', sand: 0xa87650, schlick: 0x7a5236, kruste: 0x9a6a4a, kruste2: 0x6e6a3a },
    stoecke: [14, 0.7], fleck: [0x66662e, 0x9a7048],
    bau: [
      ['wurzelwerk', 14, 0.3, 0.75, 1.2, 'rand', [0x6d4c34, 0x553a28]],
      ['algen', 90, 0.12, 0.36, 0.6, 'wiese', [0x6e7a34, 0x59702f, 0x86843c]],
      ['algen', 30, 0.05, 0.12, 0.15, 'riff', GRUEN],
      ['schale', 20, 0.02, 0.045, 0.06, 'sand', [0xc2a27a, 0x8f6f50]],
    ],
    holz: 6, stiele: ['schachtelhalm', 26], laub: 1,
    leben: [['schwarm', 36, 0.09, 0xb09a6a, { hoch: 0.36, dick: 0.17 }], ['schwarm', 10, 0.2, 0x8a7448, { hoch: 0.28, dick: 0.2 }]],
  },
  // Trias: sonniges Muschelkalkmeer mit Seelilien-Wiesen und Muschelbänken
  muschelkalk: {
    sonne: [30, 64, 0xf8fff2, 3.2],
    wasser: [0xb4ebe4, 0x55aeb2, 0x1b5f72],
    tiefe: 2.6, sicht: 3.7, art: 'riff', netz: 0.45,
    boden: { bild: 'sand', sand: 0xd6c8a6, schlick: 0xa89c7c, kruste: 0xb3a68c, kruste2: 0xa57e80 },
    stoecke: [18, 0.8], fleck: [0xa87a80, 0xd0c09a],
    bau: [
      ['seelilie', 150, 0.16, 0.34, 1.2, 'wiese', [0xd8c49a, 0xc79a78, 0xb98a8a]],
      ['stummel', 34, 0.1, 0.22, 0.6, 'riff', CREME],
      ['kuppel', 24, 0.08, 0.2, 0.9, 'riff', [0xbfa98a, 0xa98a86]],
      ['algen', 60, 0.06, 0.16, 0.45, 'riff', [0x6d8a3c, 0x8a5a48, 0x7a8f46]],
      ['schale', 130, 0.012, 0.04, 0.14, 'sand', [0xe0d2b4, 0xc9b290, 0xb29a80]],
      ['gehaeuse', 10, 0.05, 0.1, 0.25, 'sand', [0xd9c6a0, 0xb89a74]],
      ['seestern', 9, 0.03, 0.05, 0.16, 'sand', [0xb8604a, 0xc98a5c]],
    ],
    leben: [['schwarm', 70, 0.2, 0x9fb8b4, { hoch: 0.3, dick: 0.15 }], ['schwarm', 26, 0.36, 0xb8a878, { hoch: 0.42, dick: 0.17 }], ['kringel', 9, 0.14, 0xcaa678]],
  },
  // Jura: tieferes, blaues Meer mit Schwammriffen, Ammoniten und Belemniten
  jurameer: {
    sonne: [-28, 60, 0xe6fbff, 3.1],
    wasser: [0x8fd8ec, 0x2f8dac, 0x0c3c5c],
    tiefe: 2.8, sicht: 3.8, art: 'riff', netz: 0.35,
    boden: { bild: 'sand', sand: 0xbfb294, schlick: 0x8a846e, kruste: 0xa3977f, kruste2: 0x996d78 },
    stoecke: [26, 1.15], fleck: [0xa0687a, 0xc8b48e],
    bau: [
      ['roehren', 40, 0.12, 0.28, 1, 'riff', [0xcdb88e, 0xb99a70, 0xc7a0a0]],
      ['kuppel', 34, 0.08, 0.24, 1.3, 'riff', [0xb39d74, 0x9a8078, 0x8f9a68]],
      ['stummel', 44, 0.1, 0.24, 0.8, 'riff', [...CREME, 0xb58a92]],
      ['geaest', 30, 0.1, 0.2, 0.8, 'riff', [0xc4a478, 0xb08078]],
      ['seelilie', 60, 0.18, 0.4, 1.5, 'riff', [0xb5764e, 0xc99a64, 0x98607a]],
      ['algen', 60, 0.06, 0.16, 0.5, 'riff', [0x5f7f3c, 0x84503e]],
      ['gehaeuse', 16, 0.05, 0.12, 0.35, 'sand', [0xcdb68c, 0xa88a68]],
      ['schale', 60, 0.012, 0.04, 0.12, 'sand', CREME],
      ['seeigel', 9, 0.03, 0.05, 0.14, 'riff', [0x5a3a4a, 0x7a5040]],
    ],
    leben: [['schwarm', 90, 0.22, 0x9cb6c4, { hoch: 0.28, dick: 0.15 }], ['schwarm', 24, 0.34, 0x8a96a0, { hoch: 0.36, dick: 0.18 }], ['kringel', 14, 0.18, 0xc48e5e], ['pfeil', 14, 0.3, 0xc9a090]],
  },
  // Jura, ganz nah am Schwammriff: Größe eines Ammoniten
  ammonitenriff: {
    wie: 'jurameer', tiefe: 0, netz: 0.9, sicht: 3.4, stoecke: [30, 1.2],
    leben: [['schwarm', 40, 0.07, 0x9cb6c4, { hoch: 0.3, dick: 0.15 }], ['kringel', 6, 0.09, 0xc48e5e], ['pfeil', 6, 0.16, 0xc9a090]],
  },
  // Kreide: Rudistenriff im warmen Flachmeer
  kreidemeer: {
    sonne: [32, 64, 0xf4fff8, 3.3],
    wasser: [0x98e2ee, 0x2a93b2, 0x0b4a6c],
    tiefe: 2.6, sicht: 4.8, art: 'hang', netz: 0.4,
    boden: { bild: 'sand', sand: 0xdccfb0, schlick: 0xb0a58a, kruste: 0xb5a88e, kruste2: 0xb07f84 },
    stoecke: [24, 1], fleck: [0xb0707c, 0xd4c19a],
    bau: [
      ['rudisten', 90, 0.06, 0.16, 1.5, 'riff', [0xcfb992, 0xbba07c, 0xd9c9a8]],
      ['kuppel', 40, 0.06, 0.16, 1.6, 'riff', [0xb39a68, 0x9d7a72, 0x8f9a60]],
      ['geaest', 40, 0.05, 0.12, 1.1, 'riff', [0xc99a68, 0xb27a78, 0xd0b488]],
      ['faecher', 26, 0.06, 0.13, 1.2, 'riff', [0x8a4a6a, 0xb07a3c, 0x94503c]],
      ['roehren', 26, 0.06, 0.13, 1.1, 'riff', CREME],
      ['algen', 60, 0.04, 0.1, 0.6, 'riff', GRUEN],
      ['seeigel', 14, 0.012, 0.02, 0.2, 'riff', [0x3f3040, 0x6a4636]],
      ['gehaeuse', 8, 0.03, 0.08, 0.9, 'sand', [0xd2bd94]],
      ['seestern', 10, 0.015, 0.03, 0.35, 'sand', [0xb8604a, 0xc98a5c]],
    ],
    leben: [['schwarm', 130, 0.42, 0x9fc0c8, { hoch: 0.3, dick: 0.15 }], ['schwarm', 40, 0.8, 0x8fa4a8, { hoch: 0.34, dick: 0.17 }], ['kringel', 10, 0.5, 0xc09468], ['pfeil', 12, 0.45, 0xc0a498]],
  },
  // Späte Kreide, Süßwasser: klarer, bewachsener See
  kreidesee: {
    sonne: [30, 62, 0xfffbd8, 3.1],
    wasser: [0xd2e6a0, 0x6f9a55, 0x274a2c],
    tiefe: 1.5, sicht: 2.8, art: 'becken', netz: 0.5, suess: 1,
    boden: { bild: 'sand', sand: 0x9c8a5e, schlick: 0x5f6236, kruste: 0x74745a, kruste2: 0x5a702f },
    stoecke: [13, 0.65], fleck: [0x57752e, 0x7f7c50],
    bau: [
      ['seegras', 420, 0.2, 0.5, 0.6, 'wiese', [0x6f9038, 0x557a30, 0x88a044]],
      ['algen', 100, 0.14, 0.4, 0.6, 'wiese', [0x5f8434, 0x789a3e]],
      ['wurzelwerk', 14, 0.35, 0.8, 1.2, 'rand', [0x685036, 0x4f3e2a]],
      ['schale', 30, 0.02, 0.05, 0.08, 'sand', [0xc4b48e, 0x94805e]],
    ],
    holz: 8, rosen: 1, laub: 1,
    leben: [['schwarm', 54, 0.08, 0xa9b48a, { hoch: 0.32, dick: 0.15 }], ['schwarm', 12, 0.2, 0x8a8a58, { hoch: 0.42, dick: 0.18 }]],
  },
  // Eozän: Seegraswiesen und Korallen im Tethysmeer
  eozaenmeer: {
    sonne: [-30, 66, 0xf6fff2, 3.4],
    wasser: [0x9ee6ee, 0x2f9cba, 0x0b5070],
    sicht: 4.8, art: 'hang', netz: 1.1,
    boden: { bild: 'sand', sand: 0xe2d6b6, schlick: 0xb5ab8c, kruste: 0xb7aa90, kruste2: 0xb58488 },
    stoecke: [18, 0.85], fleck: [0xb8747c, 0xd8c69c],
    bau: [
      ['seegras', 2600, 0.03, 0.06, 1.2, 'wiese', [0x5f8a3a, 0x7a9a44, 0x4c7434]],
      ['geaest', 60, 0.04, 0.11, 1.3, 'riff', [0xcfa066, 0xb8767c, 0x8f86a8, 0xd8c08a]],
      ['tische', 26, 0.07, 0.16, 2, 'riff', [0xb59a6a, 0xa07a66, 0x8a9a6a]],
      ['kuppel', 46, 0.05, 0.14, 1.8, 'riff', [0xb39a62, 0x9a806a, 0x86965c]],
      ['faecher', 34, 0.05, 0.11, 1.3, 'riff', [0x8c4a78, 0xb87a3c, 0xa04c40]],
      ['roehren', 22, 0.05, 0.11, 1.1, 'riff', [0xc9a86c, 0xb07a8a, ...CREME]],
      ['seeigel', 14, 0.01, 0.018, 0.22, 'riff', [0x33283a, 0x6a4636]],
      ['seestern', 14, 0.012, 0.025, 0.35, 'sand', [0xc05a3c, 0xd0904c]],
      ['schale', 60, 0.006, 0.014, 0.2, 'sand', CREME],
    ],
    leben: [['schwarm', 150, 0.3, 0xa8c4c0, { hoch: 0.38, dick: 0.14 }], ['schwarm', 40, 0.6, 0xb0a06a, { hoch: 0.34, dick: 0.17 }], ['qualle', 6, 0.4, 0xe0d0e4]],
  },
  // Miozän: Felsküste mit Tangwald, dahinter das offene Blau
  tangwald: {
    sonne: [24, 60, 0xe4faff, 3.2],
    wasser: [0x86dcea, 0x1583a4, 0x05324f],
    tiefe: 2.8, sicht: 3.9, art: 'hang', netz: 0.3,
    boden: { bild: 'sand', sand: 0xb7aa8c, schlick: 0x827c66, kruste: 0x8e8672, kruste2: 0x8c6070 },
    stoecke: [28, 1.2], fleck: [0x94586c, 0xb8a47c],
    bau: [
      ['tang', 300, 0.4, 0.78, 22, 'rand', [0x8a7a2c, 0x74702a, 0x9c8434]],
      ['algen', 160, 0.03, 0.09, 1.4, 'riff', [...BRAUN, 0x8a4038]],
      ['stummel', 40, 0.04, 0.09, 1, 'riff', [0xc48a4c, 0xb0605a, ...CREME]],
      ['faecher', 30, 0.035, 0.075, 1.2, 'riff', [0xa8503c, 0xc08a48, 0x8a4a6a]],
      ['kuppel', 20, 0.03, 0.07, 1.2, 'riff', ROSA],
      ['seeigel', 40, 0.008, 0.014, 0.2, 'riff', [0x3a2a48, 0x5a3040]],
      ['seestern', 16, 0.01, 0.02, 0.4, 'sand', [0xb8543c, 0xc88444]],
    ],
    leben: [['schwarm', 220, 0.45, 0x9fbccc, { hoch: 0.27, dick: 0.15 }], ['schwarm', 40, 0.95, 0x8a9aa8, { hoch: 0.26, dick: 0.17 }], ['qualle', 8, 0.6, 0xd8c8e8]],
  },
  // Heute: dunkle Tiefseeebene mit Walgerippe
  tiefsee: {
    sonne: [150, 52, 0xdcebff, 3.4],
    wasser: [0x123a58, 0x0a2438, 0x040e18],
    sicht: 15, art: 'ebene', netz: 0, tief: 1,
    boden: { bild: 'sand', sand: 0x8c8474, schlick: 0x6a6458, kruste: 0x5f5c56, kruste2: 0x6a5a58 },
    stoecke: [8, 0.55], fleck: [0x70605e, 0x8a8478],
    bau: [
      ['glasschwamm', 40, 0.18, 0.5, 0.5, 'sand', [0xd8dce0, 0xb8c0c8, 0xd0c4b0]],
      ['seefeder', 34, 0.15, 0.42, 0.5, 'sand', [0xc06a4c, 0xb0506a, 0xd09a60]],
      ['faecher', 12, 0.15, 0.35, 0.6, 'riff', [0xc0584a, 0xc88a5c]],
      ['knolle', 260, 0.012, 0.045, 0.1, 'sand', [0x3a342e, 0x4a4038]],
      ['seestern', 8, 0.04, 0.08, 0.14, 'sand', [0xb06a50, 0x9a7a6a]],
      ['seeigel', 10, 0.03, 0.06, 0.1, 'sand', [0x5a4a58, 0x7a6a70]],
    ],
    gerippe: 1, schnee: 1,
    leben: [['qualle', 5, 0.14, 0xb06070], ['schwarm', 9, 0.2, 0x4a4a52, { hoch: 0.2, dick: 0.13 }]],
  },
};
for (const m of Object.values(MEERE)) if (m.wie) for (const [k, v] of Object.entries(MEERE[m.wie])) m[k] ??= v;
const HEIM = {
  opabinia: 'urmeer', coelacanth: 'devonriff', tiktaalik: 'devonbach', tullimonstrum: 'sumpfmuendung', diplocaulus: 'permteich', pistosaurus: 'muschelkalk',
  plesiosaurus: 'jurameer', ammonit: 'ammonitenriff', sahonachelys: 'kreidesee', mosasaurus: 'kreidemeer', basilosaurus: 'eozaenmeer', dorudon: 'eozaenmeer',
  megalodon: 'tangwald', tiefseeassel: 'tiefsee',
};
// Das größte Tier bestimmt den Ort
export const meerFuer = (tiere, sonst = 'jurameer') => HEIM[[...tiere].sort((a, b) => b.laenge - a.laenge)[0]?.id] || sonst;
