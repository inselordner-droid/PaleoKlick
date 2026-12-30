// Augen für Blinzeln und Blick: Mitte links (x, y, z) und halbe Breite in Metern in Ruhehaltung, dazu die Farbe des Lids aus der Haut daneben.
// Fische und Tiere ohne sichtbares Auge fehlen hier.
export const AUGEN = {
  ankylosaurus: [0.2868, 1.246, 2.083, 0.03397, '#3e1c19'],
  apatosaurus: [-0.6763, 2.961, 7.248, 0.01512, '#252e2a'],
  archaeopteryx: [0.01358, 0.2265, 0.1975, 0.005619, '#4f595c'],
  carcharodontosaurus: [0.1256, 3.667, 4.247, 0.04569, '#0e0300'],
  pachycephalosaurus: [0.134, 2.403, 1.641, 0.01994, '#565769'],
  parasaurolophus: [0.1817, 4.388, 3.672, 0.03434, '#120e0a'],
  stegosaurus: [0.1483, 2.158, 2.483, 0.02973, '#484024'],
  triceratops: [0.3631, 2.055, 2.598, 0.05232, '#362c22'],
  tyrannosaurus: [0.3215, 5.281, 4.481, 0.04267, '#202b2c'],
  dimetrodon: [0.08309, 0.656, 0.6705, 0.01553, '#56463c'],
  mamenchisaurus: [0.197, 15.62, 11.86, 0.03514, '#665a4c'],
  pterodactylus: [0.01351, 0.08268, 0.2942, 0.003466, '#6b5752'],
  sauropelta: [0.1622, 1.173, 1.601, 0.01653, '#4a3c2c'],
  giganotosaurus: [0.185, 3.798, 4.485, 0.0253, '#3b2816'],
  dreadnoughtus: [0.191, 8.113, 10.94, 0.03605, '#15181b'],
  deinosuchus: [0.3199, 1.936, 2.524, 0.05255, '#82745e'],
  sinoceratops: [0.1913, 1.107, 1.555, 0.03232, '#876c65'],
  carnotaurus: [0.3889, 3.024, 3.149, 0.02492, '#201412'],
  pteranodon: [0.1881, 2.213, 0.4598, 0.06069, '#be8444'],
  mosasaurus: [0.3632, 1.425, 5.429, 0.059, '#171e1b'],
  mammut: [0.4509, 3.195, 1.956, 0.06538, '#2d2522'],
  moa: [0.09366, 3.209, 1.083, 0.02582, '#443126'],
  dodo: [0.06521, 0.8505, 0.3072, 0.01558, '#51463d'],
  plesiosaurus: [0.03859, 0.3486, 1.65, 0.005541, '#1e1e1f'],
  urmensch: [0.0418, 1.574, 0.1091, 0.0101, '#985c38'],
};

// Unterkiefer für Modelle, denen der Kieferknochen fehlt: Gelenk, Mundwinkel und Maulspalte vorn (je Höhe, Tiefe), dazu die Kopflänge.
export const KIEFER = {
  apatosaurus: [2.76, 7.259, 2.737, 7.319, 2.68, 7.538, 0.473],
  deinosuchus: [1.658, 2.171, 1.566, 2.486, 1.422, 3.721, 1.64],
  mamenchisaurus: [15.34, 11.9, 15.25, 12.09, 15.21, 12.51, 1.1],
  dreadnoughtus: [7.799, 10.78, 7.746, 10.91, 7.596, 11.38, 0.939],
  sauropelta: [0.9661, 1.628, 0.9543, 1.781, 0.8835, 1.923, 0.738],
  basilosaurus: [1.123, 7.304, 1.058, 7.65, 0.9288, 8.946, 2.7],
  pistosaurus: [0.2712, 1.199, 0.2803, 1.222, 0.2303, 1.485, 0.284],
  moa: [3.123, 1.073, 3.111, 1.14, 3.064, 1.341, 0.299],
  dodo: [0.7665, 0.2762, 0.7567, 0.3152, 0.7002, 0.4165, 0.244],
};
