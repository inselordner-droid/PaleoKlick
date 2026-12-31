// Alle fremden Quellen. Eine Zeile je Tier: [id, Titel, Urheber, Lizenz, Adresse, Hinweis]. Die öffentliche Fassung lässt Zeilen entfernter Tiere weg.
const S = 'https://sketchfab.com/3d-models/', CC = 'https://creativecommons.org/licenses/';
export const LIZENZ = { 'CC BY 4.0': CC + 'by/4.0/deed.de', 'CC BY-NC 4.0': CC + 'by-nc/4.0/deed.de', 'CC BY-NC-SA 4.0': CC + 'by-nc-sa/4.0/deed.de', 'CC BY-NC-ND 4.0': CC + 'by-nc-nd/4.0/deed.de', CC0: 'https://creativecommons.org/publicdomain/zero/1.0/deed.de' };
export const TIERQUELLEN = [
  ['ammonit', 'Ammonite', 'Emil van Dam', 'CC BY 4.0', S + '6f835b20078e4d7fbfa42d1dfe6797ba'],
  ['ankylosaurus', 'Ankylosaurus', 'kenchoo', 'CC BY-NC-SA 4.0', S + 'd0ebd4424c4a42ec92b31a427ab6ec7e'],
  ['apatosaurus', 'Apatosaurus', 'mortalityrexotable', 'CC BY 4.0', 'https://sketchfab.com/mortalityrexotable'],
  ['archaeopteryx', 'Archaeopteryx by Dinoraul', 'kenchoo', 'CC BY-NC-SA 4.0', S + '456edc1cd326487b84330481f607c63b', 'Vorlage von Dinoraul'],
  ['basilosaurus', 'Basilosaurus Isis', 'Rainbow Yoshi Gun', 'CC BY 4.0', S + '0d0ac858fc3443a8b59e2da7bf2fc665'],
  ['carcharodontosaurus', 'Carcharodontosaurus', 'kenchoo', 'CC BY-NC-SA 4.0', S + 'e82491aae4924edc924dd0d605536a95'],
  ['carnotaurus', 'Carnotaurus Dinosaur', 'Cenker Turhan', 'CC BY 4.0', S + '548c9a0575b14deaae1f12ca9a6c31ca'],
  ['coelacanth', 'Coelacanth swimming', 'windu101', 'CC BY 4.0', S + '6ffcdbccc8914fa7bc9db4265df3aeb2'],
  ['deinosuchus', 'deinosuchus', 'Paleo Modelist', 'CC BY 4.0', S + '704eb8d8d8fd4b56ab133f2d1e37586d'],
  ['dimetrodon', 'Dimetrodon', 'kenchoo', 'CC BY-NC-SA 4.0', S + '8a4d319adb7a4ad285cd960d692255ed'],
  ['dodo', 'Dodo (Raphus cucullatus) 3D Model Free', 'iRahulRajput', 'CC BY 4.0', S + '55f516363b0741d5a6ca4c1a53ca3e73'],
  ['dreadnoughtus', 'Dreadnoughtus', 'kenchoo', 'CC BY-NC-SA 4.0', S + 'dbaf8e605c8c4f19a83d7cec87f1afa3'],
  ['giganotosaurus', 'Giganotosaurus', 'kenchoo', 'CC BY 4.0', S + 'a19074c7a9944c648ee634599b25afd3'],
  ['mamenchisaurus', 'Mamenchisaurus', 'kenchoo', 'CC BY 4.0', S + '69ce84f35719434faec32d1890ac0c31'],
  ['mammut', 'High Poly Mammoth 3D Model Free', 'iRahulRajput', 'CC BY 4.0', S + '70bfcb550e7c44be97c620ca0c029fe4'],
  ['megalodon', 'Mighty Megalodon', 'Sealife Fan 3', 'CC BY 4.0', S + '86c24ed3771a4a78be3dd8ce99b6a899'],
  ['moa', 'Giant Moa Big Bird 3d model free', 'iRahulRajput', 'CC BY 4.0', S + '27a34d9a7ea141bc8766123233193bbf'],
  ['mosasaurus', 'Mosasaurus', 'DailyArt', 'CC BY-NC 4.0', S + 'mosasaurus-4a1feecff6c7468b8c07ba0ad439e0e0'],
  ['opabinia', 'Cambrian Alien (Alien Weekly Challenge)', 'billionlioe', 'CC BY 4.0', S + 'd2111e360cdc4243aac23871836c49f5'],
  ['pachycephalosaurus', 'PBR Pachycephalasaurus (Animated)', 'Ferocious Industries', 'CC BY 4.0', S + '6eea5cee4afa4730bf75c6329a43e56d'],
  ['parasaurolophus', 'Parasaurolophus', 'kenchoo', 'CC BY-NC-SA 4.0', S + '104341a504974f288b32705068c959b8'],
  ['pistosaurus', 'Pistosaur Animated', 'RickStikkelorum', 'CC BY 4.0', S + '773667575a264c7baa4ec404115a044b'],
  ['plesiosaurus', 'Plesiosaurus', 'kenchoo', 'CC BY-NC 4.0', S + '8a4fce09884a4399a7cedbdd7fe90e9e'],
  ['pteranodon', 'Male Pteranodon - Natural Locomotion Rig', 'Animal Animator', 'CC BY 4.0', S + 'cfc9ae11a807447dbcaece3753ded59f'],
  ['pterodactylus', 'Animated Flying Pteradactal Dinosaur Loop', 'LasquetiSpice', 'CC BY 4.0', S + '09f6b1ff7bfd4a2d8d9c0b9827f2a708'],
  ['sauropelta', 'Animated Sauropelta (Free)', 'Anees Animates', 'CC BY 4.0', S + 'c6373f12f3954facb8d5fe48055c9161'],
  ['sinoceratops', 'Sinoceratops', 'kenchoo', 'CC BY-NC-SA 4.0', S + 'fc9ef36d00c14fae9102386ecd3863e5'],
  ['stegosaurus', 'PBR Stegasaurus (Animated)', 'Ferocious Industries', 'CC BY 4.0', S + 'ec254ea1554941fe8a131f62db0faf3d'],
  ['tiefseeassel', 'Model 103A: Deep Sea Booralana Isopod', 'DigitalLife3D', 'CC BY-NC 4.0', S + 'd033ca11dc94474aabd45a723fc5d707'],
  ['triceratops', 'Triceratops dinosaur', 'wojciechmiedziocha', 'CC BY 4.0', S + '87527079bad44917ab1b98a456b46c7e'],
  ['tullimonstrum', 'Tully Monster | Tullimonstrum', 'huykhoi2407', 'CC BY 4.0', S + '48e46fb0c1ba436a88a4b9e5bda693ee'],
  ['tyrannosaurus', 'Animated 3D Tyrannosaurus Rex Dinosaur Loop', 'LasquetiSpice', 'CC BY 4.0', S + '5339a88494084a98bd2bb1104a7f48f0'],
  ['urmensch', 'primitive caveman 3d model free', 'iRahulRajput', 'CC BY 4.0', S + '95966e5823534eada662d20240839950'],
];
const H = 'https://polyhaven.com/a/';
export const WEITERE = [
  ['Pflanzen', [
    ['Farne, Palme und Banane', 'Tropical Plants Pack M02P', 'MozzarellaARC', 'CC BY 4.0', S + '2f093afb792742438f0f7ba7eaab90f0'], ['Nadelzweige', 'Conifer (medium-Poly)', 'Sereib', 'CC BY 4.0', S + '38fb9cc46832422fb9bded278134ad83'], ['Tannenzweige', 'Realistic fir trees pack', 'LOLIPOP', 'CC BY 4.0', S + 'f58e8b6d733e4b0586e5b7db847b89e7'], ['Laubzweige und Rinde', 'Various Forest Assets Pack', 'Dari', 'CC BY 4.0', S + 'cf138b8eb2d340cda643ed59f824989c'], ['Gräser und Kräuter', 'Ground Cover Foliage Showcase', 'Nicholas-3D', 'CC BY 4.0', S + 'ae35b4f7856644f58860b1f0c889848a'], ['Farnwedel', 'Fern 02', 'Poly Haven', 'CC0', H + 'fern_02'], ['Moos', 'Moss 01', 'Poly Haven', 'CC0', H + 'moss_01']]],
  ['Felsen und Böden', [
    ['Felsen', 'Rock Moss Set 02', 'Poly Haven', 'CC0', H + 'rock_moss_set_02'], ['Baumstamm', 'Dead Tree Trunk 02', 'Poly Haven', 'CC0', H + 'dead_tree_trunk_02'], ['Äste', 'Dry Branches Medium 01', 'Poly Haven', 'CC0', H + 'dry_branches_medium_01'], ['Wiese', 'Grass Ground', 'Charlotte Baglioni, Poly Haven', 'CC0', H + 'grass_ground'], ['Erde', 'Dirt Floor', 'eye-candy.xyz, Poly Haven', 'CC0', H + 'dirt_floor'], ['Fels', 'Rock Face 03', 'Dario Barresi, Rico Cilliers, Poly Haven', 'CC0', H + 'rock_face_03'], ['Sand', 'Sand 02', 'Charlotte Baglioni, Poly Haven', 'CC0', H + 'sand_02'], ['Schnee', 'Snow 02', 'Rob Tuytel, Poly Haven', 'CC0', H + 'snow_02']]],
  ['Weltall', [['Mond, Sonne, Planeten, Sterne und Wolken', 'Solar Textures', 'Solar System Scope', 'CC BY 4.0', 'https://www.solarsystemscope.com/textures/', 'verkleinert und aufgehellt']]],
  ['Wissen', [
    ['Wandernde Kontinente', 'Extending full-plate tectonic models into deep time (2021)', 'Merdith und andere', '', 'https://doi.org/10.1016/j.earscirev.2020.103477'], ['Wandernde Kontinente', 'A tectonic-rules-based mantle reference frame since 1 billion years ago (2022)', 'Müller und andere', '', 'https://doi.org/10.5194/se-13-1127-2022'], ['Plattenmodelle', 'GPlates', 'EarthByte', '', 'https://www.gplates.org'], ['Farben der Zeitalter', 'International Chronostratigraphic Chart', 'International Commission on Stratigraphy', '', 'https://stratigraphy.org/chart']]],
  ['Klänge und Stimme', [['Geräusche und Vorlesestimme', 'mit KI erzeugt', 'ElevenLabs', '', 'https://elevenlabs.io']]],
  ['Schrift und Technik', [
    ['Schrift', 'Gabarito', 'The Gabarito Project Authors', 'OFL', 'lizenzen/schrift-gabarito.txt'], ['Schrift', 'Sora', 'The Sora Project Authors', 'OFL', 'lizenzen/schrift-sora.txt'], ['3D', 'three.js', 'three.js authors', 'MIT', 'lizenzen/three.txt'], ['3D', 'meshoptimizer', 'Arseny Kapoulkine', 'MIT', 'lizenzen/meshoptimizer.txt'], ['AR auf iPad und iPhone', '8th Wall Engine, ohne Gewähr', '© Niantic Spatial, Inc.', '8th Wall', 'lizenzen/8thwall-engine.txt']]],
];
