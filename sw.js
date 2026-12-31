/* PALEOKLICK · klickwinkel apps – Offline-Speicher. Wird von tools/build.mjs erzeugt, Version c8d65c73fa.
   Sofort gespeichert wird nur der Kern (Start, Weltkugel, kleine Bilder). Alles andere kommt dazu, sobald es gebraucht wird,
   oder auf einmal über den Knopf „Offline speichern“. Unveränderte Dateien bleiben bei einer neuen Version erhalten. */
const LAGER = 'paleoklick-lager';
const DATEIEN = {"app/app.css":"b61e700c7f","app/main.js":"1978899e90","assets/bilder/ammonit.webp":"c4fe3664d5","assets/bilder/ammonit_kopf.webp":"1915916feb","assets/bilder/ankylosaurus.webp":"b2708399a1","assets/bilder/ankylosaurus_kopf.webp":"ffc829cc64","assets/bilder/apatosaurus.webp":"7e82b8f981","assets/bilder/apatosaurus_kopf.webp":"4dc2ff4fac","assets/bilder/archaeopteryx.webp":"8a538aa2f6","assets/bilder/archaeopteryx_kopf.webp":"228da93abd","assets/bilder/basilosaurus.webp":"becafbc8ac","assets/bilder/basilosaurus_kopf.webp":"8d8f3efe98","assets/bilder/carcharodontosaurus.webp":"a6e53a7860","assets/bilder/carcharodontosaurus_kopf.webp":"46d8a8534b","assets/bilder/carnotaurus.webp":"1bd307e727","assets/bilder/carnotaurus_kopf.webp":"2f43d292de","assets/bilder/coelacanth.webp":"418c6034f1","assets/bilder/coelacanth_kopf.webp":"d37ed87235","assets/bilder/deinosuchus.webp":"5200f81441","assets/bilder/deinosuchus_kopf.webp":"f325b79c4e","assets/bilder/dimetrodon.webp":"af4235fee6","assets/bilder/dimetrodon_kopf.webp":"03365cda0e","assets/bilder/dodo.webp":"1c37857678","assets/bilder/dodo_kopf.webp":"85dbb082ba","assets/bilder/dreadnoughtus.webp":"d14850fac2","assets/bilder/dreadnoughtus_kopf.webp":"83c64176e0","assets/bilder/futter_fisch.webp":"93bd470273","assets/bilder/futter_fleisch.webp":"2d556f3498","assets/bilder/futter_pflanze.webp":"285fed8a99","assets/bilder/giganotosaurus.webp":"30c311c9b9","assets/bilder/giganotosaurus_kopf.webp":"e65e51e93f","assets/bilder/mamenchisaurus.webp":"c0287fa671","assets/bilder/mamenchisaurus_kopf.webp":"fe1f60e6e9","assets/bilder/mammut.webp":"3f7c13bc2a","assets/bilder/mammut_kopf.webp":"954a6ff617","assets/bilder/megalodon.webp":"58a4db5b5f","assets/bilder/megalodon_kopf.webp":"2d0e61e873","assets/bilder/moa.webp":"36e9f32f53","assets/bilder/moa_kopf.webp":"2425e93410","assets/bilder/mosasaurus.webp":"c4ce9ab223","assets/bilder/mosasaurus_kopf.webp":"ccd380dffa","assets/bilder/opabinia.webp":"42215c39e8","assets/bilder/opabinia_kopf.webp":"13aa7b1bb0","assets/bilder/pachycephalosaurus.webp":"7b5b67c4a6","assets/bilder/pachycephalosaurus_kopf.webp":"0071bc27e5","assets/bilder/parasaurolophus.webp":"5a50c16339","assets/bilder/parasaurolophus_kopf.webp":"5753c32977","assets/bilder/pistosaurus.webp":"e2c3a5d348","assets/bilder/pistosaurus_kopf.webp":"cd54f2f1e5","assets/bilder/plesiosaurus.webp":"6bb0ddcf01","assets/bilder/plesiosaurus_kopf.webp":"afc8d778ac","assets/bilder/pteranodon.webp":"eb0136a0ba","assets/bilder/pteranodon_kopf.webp":"fab6be335a","assets/bilder/pterodactylus.webp":"29a2e2879c","assets/bilder/pterodactylus_kopf.webp":"af94437246","assets/bilder/sauropelta.webp":"dd2b9d15ff","assets/bilder/sauropelta_kopf.webp":"fc7824e262","assets/bilder/sinoceratops.webp":"18fb89b14b","assets/bilder/sinoceratops_kopf.webp":"de556915a7","assets/bilder/stegosaurus.webp":"62c6bc797e","assets/bilder/stegosaurus_kopf.webp":"8b79cafd33","assets/bilder/tiefseeassel.webp":"bf5d21e8c8","assets/bilder/tiefseeassel_kopf.webp":"d68a3cd9a8","assets/bilder/triceratops.webp":"94f20a1fd5","assets/bilder/triceratops_kopf.webp":"f2b46b07c0","assets/bilder/tullimonstrum.webp":"4632519eba","assets/bilder/tullimonstrum_kopf.webp":"cc7e4232be","assets/bilder/tyrannosaurus.webp":"6a567f40a7","assets/bilder/tyrannosaurus_kopf.webp":"183581e6ef","assets/bilder/umgebung.webp":"7fca161e75","assets/bilder/urmensch.webp":"8f9e43b1c6","assets/bilder/urmensch_kopf.webp":"d53eae6b27","assets/boden/erde_farbe.jpg":"3fbe1346d0","assets/boden/erde_normal.jpg":"729bc1055f","assets/boden/fels_farbe.jpg":"3a4c6f2d99","assets/boden/fels_normal.jpg":"644ad9618d","assets/boden/sand_farbe.jpg":"d6e32135bc","assets/boden/sand_normal.jpg":"00c1ed0f63","assets/boden/schnee_farbe.jpg":"04f941e951","assets/boden/schnee_normal.jpg":"a58cecd33d","assets/boden/wiese_farbe.jpg":"7ef45110cb","assets/boden/wiese_normal.jpg":"6a95eb8475","assets/fonts/gabarito-700.woff2":"996358f83d","assets/fonts/gabarito-800.woff2":"e34a37e46e","assets/fonts/sora.woff2":"0f0b2c4de1","assets/haut/ammonit_0.webp":"ec04efee1a","assets/haut/ankylosaurus_1.webp":"b0a7a5edf1","assets/haut/apatosaurus_0.webp":"d89e76d142","assets/haut/apatosaurus_1.webp":"255f2a0af3","assets/haut/archaeopteryx_0.webp":"d4c80e1d3f","assets/haut/basilosaurus_0.webp":"9ce7035cfb","assets/haut/carnotaurus_0.webp":"1aba86bbb2","assets/haut/carnotaurus_1.webp":"07fbb30b5c","assets/haut/carnotaurus_10.webp":"dbdb49ce58","assets/haut/carnotaurus_11.webp":"97eb7fb118","assets/haut/carnotaurus_12.webp":"0e1c730127","assets/haut/carnotaurus_13.webp":"dff73d072d","assets/haut/carnotaurus_2.webp":"42c6a2e1a0","assets/haut/carnotaurus_3.webp":"241bed7744","assets/haut/carnotaurus_4.webp":"7bfaf2ec0f","assets/haut/carnotaurus_5.webp":"5080aa8f76","assets/haut/carnotaurus_6.webp":"3ad734c7cc","assets/haut/carnotaurus_7.webp":"31d285e598","assets/haut/carnotaurus_8.webp":"a215af1dd1","assets/haut/carnotaurus_9.webp":"31c2c4770a","assets/haut/coelacanth_0.webp":"05878c4058","assets/haut/coelacanth_1.webp":"5d701b8518","assets/haut/deinosuchus_0.webp":"240434f4e5","assets/haut/dodo_0.webp":"d0404cd3d5","assets/haut/giganotosaurus_0.webp":"70b0209253","assets/haut/giganotosaurus_1.webp":"3269515eda","assets/haut/mamenchisaurus_1.webp":"6ae21196f4","assets/haut/mammut_0.webp":"c2795311b1","assets/haut/moa_0.webp":"3aa9ce7a0f","assets/haut/mosasaurus_0.webp":"3a13d86ded","assets/haut/mosasaurus_1.webp":"0660fd7989","assets/haut/pachycephalosaurus_1.webp":"6b8205f087","assets/haut/pachycephalosaurus_3.webp":"6b8205f087","assets/haut/parasaurolophus_1.webp":"c8869ec33e","assets/haut/pistosaurus_0.webp":"dd2f8cae6d","assets/haut/plesiosaurus_0.webp":"fb318d5e65","assets/haut/pteranodon_1.webp":"979841e6a4","assets/haut/pteranodon_2.webp":"b0377ecc83","assets/haut/pterodactylus_0.webp":"5fcf8e2988","assets/haut/pterodactylus_1.webp":"bed90c48e0","assets/haut/sauropelta_0.webp":"a826a05948","assets/haut/sauropelta_1.webp":"0f54131acd","assets/haut/sinoceratops_1.webp":"7c61f0c067","assets/haut/tiefseeassel_1.webp":"24d521b717","assets/haut/tiefseeassel_2.webp":"07bbbe8398","assets/haut/tiefseeassel_3.webp":"73ab5f55b1","assets/haut/triceratops_0.webp":"d48b513149","assets/haut/triceratops_1.webp":"feade5651e","assets/haut/tullimonstrum_0.webp":"716b696929","assets/haut/tullimonstrum_1.webp":"9de1e43188","assets/haut/tyrannosaurus_0.webp":"3efa75c555","assets/haut/tyrannosaurus_1.webp":"de809cd940","assets/haut/urmensch_0.webp":"9191d330c4","assets/klang/biss.mp3":"885eb4f32b","assets/klang/fauchen.mp3":"803151aa7d","assets/klang/fluegel.mp3":"4146fb989f","assets/klang/grollen.mp3":"5b8b6a5ebf","assets/klang/gross.mp3":"85e90b8758","assets/klang/grunzen.mp3":"e2a5af131e","assets/klang/gurren.mp3":"b0535623db","assets/klang/holo.mp3":"54f240f1d7","assets/klang/kauen.mp3":"e8fcbaa4a3","assets/klang/kauen_pflanzen.mp3":"db3f426703","assets/klang/klick.mp3":"49f33dfb2e","assets/klang/kraechzen.mp3":"e2fd0f09e9","assets/klang/mammut.mp3":"c3734a8609","assets/klang/mensch.mp3":"6668baf103","assets/klang/schnauben.mp3":"b0f4322f3f","assets/klang/schritt_gross.mp3":"36a8350a3c","assets/klang/schritt_klein.mp3":"5fa7b8aceb","assets/klang/schwall.mp3":"1bf20c802a","assets/klang/schwanzhieb.mp3":"d204d4ed8c","assets/klang/speer.mp3":"d9aea59863","assets/klang/sprache/devon.mp3":"20cf6e5b03","assets/klang/sprache/eiszeit.mp3":"1777c19fe3","assets/klang/sprache/heute.mp3":"4351e08b29","assets/klang/sprache/jura.mp3":"421ef3911d","assets/klang/sprache/kambrium.mp3":"211d5dadfe","assets/klang/sprache/karbon.mp3":"94d5f765d3","assets/klang/sprache/kreide.mp3":"c596246192","assets/klang/sprache/neogen.mp3":"e8bc1cc7a9","assets/klang/sprache/ordovizium.mp3":"41e57db08b","assets/klang/sprache/palaeogen.mp3":"3d1413007b","assets/klang/sprache/perm.mp3":"0f9ea750f3","assets/klang/sprache/silur.mp3":"41c64c08ca","assets/klang/sprache/trias.mp3":"fefdbc7a61","assets/klang/tief.mp3":"6a7f805eb1","assets/klang/tiefvogel.mp3":"99888e9951","assets/klang/tiefwasser.mp3":"035cb985dc","assets/klang/trex.mp3":"08ff9d4165","assets/klang/troeten.mp3":"4c720fa745","assets/klang/unterwasser.mp3":"81e1d9b0d8","assets/klang/wal.mp3":"63538dd598","assets/klang/zeitalter/devon.mp3":"a3a3681ae2","assets/klang/zeitalter/eiszeit.mp3":"6b4d73cae6","assets/klang/zeitalter/heute.mp3":"14a379a147","assets/klang/zeitalter/jura.mp3":"a587aa945a","assets/klang/zeitalter/kambrium.mp3":"c5993c4697","assets/klang/zeitalter/karbon.mp3":"95abc885b8","assets/klang/zeitalter/kreide.mp3":"a2d80a276e","assets/klang/zeitalter/neogen.mp3":"78ce765069","assets/klang/zeitalter/ordovizium.mp3":"672160caae","assets/klang/zeitalter/palaeogen.mp3":"3829c81f9c","assets/klang/zeitalter/perm.mp3":"d4d607a9d8","assets/klang/zeitalter/silur.mp3":"67a6030ff9","assets/klang/zeitalter/trias.mp3":"98ea27d127","assets/natur/blatt.webp":"8b3226f348","assets/natur/rinde.webp":"3dd57da708","assets/natur/rinde_n.webp":"0a6cb77621","assets/orte/ammonitenriff.webp":"bb161008c0","assets/orte/araukarienwald.webp":"6a632db35e","assets/orte/birkenwald.webp":"e8e79ad514","assets/orte/canyonteich.webp":"dd1b212006","assets/orte/devonbach.webp":"55cc86f0cf","assets/orte/devonriff.webp":"469ffa0c6f","assets/orte/eozaenmeer.webp":"e412b4a226","assets/orte/farnwald.webp":"a4499f050b","assets/orte/flusstal.webp":"e8292ee1df","assets/orte/gruenfluss.webp":"a02ad008e0","assets/orte/jurameer.webp":"437ee5e27c","assets/orte/kieferntal.webp":"d26a712522","assets/orte/kreidemeer.webp":"2dc0f30478","assets/orte/kreidesee.webp":"4f7b339260","assets/orte/lehmfluss.webp":"19c1f3e582","assets/orte/mooswald.webp":"3f57e9aae1","assets/orte/muschelkalk.webp":"86d21142aa","assets/orte/nadelwald.webp":"d64590c333","assets/orte/nebelschlucht.webp":"a1771c514b","assets/orte/palmenbach.webp":"09cd39ea34","assets/orte/palmenfluss.webp":"aaa0cb62c0","assets/orte/palmensavanne.webp":"560343ad01","assets/orte/permteich.webp":"7ab52558c9","assets/orte/reifsteppe.webp":"f2f3373c59","assets/orte/rotwueste.webp":"a3a73e0937","assets/orte/sandschlucht.webp":"da579a9dc9","assets/orte/sauropodental.webp":"6cfe3263f6","assets/orte/schneetal.webp":"bc8cbfd999","assets/orte/schwarzsumpf.webp":"650153259f","assets/orte/sumpfmuendung.webp":"8be674df1d","assets/orte/tangwald.webp":"4d5fb2def6","assets/orte/tiefsee.webp":"87edccfd8a","assets/orte/trockenland.webp":"0dd14d2dab","assets/orte/urmeer.webp":"2049f3a35c","assets/orte/urwaldfluss.webp":"78b38d703c","assets/pflanzen/araukarie.glb":"a8927f7775","assets/pflanzen/araukarie2.glb":"db5ee74768","assets/pflanzen/ast.glb":"9a52e1e3b6","assets/pflanzen/banane.glb":"42840d93d3","assets/pflanzen/baumfarn.glb":"62097be6ec","assets/pflanzen/baumfarn2.glb":"185174d34e","assets/pflanzen/birke.glb":"313127728a","assets/pflanzen/bluetenbusch.glb":"7bc2ddf5e8","assets/pflanzen/buche.glb":"2606853ba0","assets/pflanzen/farn1.glb":"850c4a8038","assets/pflanzen/farn2.glb":"8dc97c9daa","assets/pflanzen/farn3.glb":"07949bf6f7","assets/pflanzen/farnklein.glb":"228b775f5b","assets/pflanzen/fels1.glb":"97bd13ef67","assets/pflanzen/fels2.glb":"fd59b0fb04","assets/pflanzen/fels3.glb":"bebd5ef282","assets/pflanzen/fichte.glb":"eb8a99a797","assets/pflanzen/futterbund.glb":"77a4db8a9d","assets/pflanzen/gras1.glb":"530cda57a5","assets/pflanzen/gras2.glb":"9c59f5e138","assets/pflanzen/jungbaum.glb":"df6ad3e7f9","assets/pflanzen/kalamit.glb":"03ed111d82","assets/pflanzen/kiefer.glb":"839b991b7f","assets/pflanzen/kraut.glb":"814760576b","assets/pflanzen/kronbaum.glb":"9e72c5b5ac","assets/pflanzen/kugelbusch.glb":"b031f03da2","assets/pflanzen/laubbaum.glb":"e08c2efdbf","assets/pflanzen/mammutbaum.glb":"1b5b1dda84","assets/pflanzen/moos.glb":"504cbfd9fb","assets/pflanzen/palme.glb":"27006caf49","assets/pflanzen/palmfarn.glb":"6f09cf4306","assets/pflanzen/palmfarn2.glb":"2bdfc36c8c","assets/pflanzen/regenbaum.glb":"a32041a29b","assets/pflanzen/roehricht.glb":"d27bcae4fc","assets/pflanzen/schachtelhalm.glb":"47b3082fc2","assets/pflanzen/schirmbaum.glb":"76b68d91d6","assets/pflanzen/schuppenbaum.glb":"9b9dd50213","assets/pflanzen/stamm.glb":"740bb87c8a","assets/pflanzen/strauch.glb":"ffeafc1797","assets/pflanzen/strauch2.glb":"c757a677fd","assets/pflanzen/streu.glb":"c6f1937b4f","assets/pflanzen/tanne.glb":"4ae605ae8d","assets/tiere/ammonit.glb":"35ef755acb","assets/tiere/ankylosaurus.glb":"f0e491f6b3","assets/tiere/apatosaurus.glb":"d7842358a9","assets/tiere/archaeopteryx.glb":"fc5f513cd5","assets/tiere/basilosaurus.glb":"24bd79b296","assets/tiere/carcharodontosaurus.glb":"bf37f96a8e","assets/tiere/carnotaurus.glb":"ed0f459f73","assets/tiere/coelacanth.glb":"fdb02b6852","assets/tiere/deinosuchus.glb":"49a72448b6","assets/tiere/dimetrodon.glb":"fdc029e20d","assets/tiere/dodo.glb":"9c3a4d99be","assets/tiere/dreadnoughtus.glb":"990e909ab8","assets/tiere/giganotosaurus.glb":"5ee099bad7","assets/tiere/mamenchisaurus.glb":"2963ebd68c","assets/tiere/mammut.glb":"b28ea99f85","assets/tiere/megalodon.glb":"74b91c9002","assets/tiere/moa.glb":"45679f1d02","assets/tiere/mosasaurus.glb":"7731774b7e","assets/tiere/opabinia.glb":"88df0e51fa","assets/tiere/pachycephalosaurus.glb":"b963857f11","assets/tiere/parasaurolophus.glb":"97d4e92e83","assets/tiere/pistosaurus.glb":"46d64bdd5a","assets/tiere/plesiosaurus.glb":"1acf0dee35","assets/tiere/pteranodon.glb":"7f976141ac","assets/tiere/pterodactylus.glb":"544ac9b65b","assets/tiere/sauropelta.glb":"05e77ef187","assets/tiere/sinoceratops.glb":"0fd4219e79","assets/tiere/stegosaurus.glb":"a36f689e85","assets/tiere/tiefseeassel.glb":"8b9f40bcaf","assets/tiere/triceratops.glb":"6e0a710736","assets/tiere/tullimonstrum.glb":"e5293b6c33","assets/tiere/tyrannosaurus.glb":"824a82d1da","assets/tiere/urmensch.glb":"64d2f8b5ae","assets/weltall/koerper.webp":"870a53fbbb","assets/weltall/milch.webp":"0a10dbddc2","assets/weltall/wolken.webp":"35096a6e98","assets/welten/canyon.webp":"328a1e1adb","assets/welten/canyon_klein.webp":"ad09e86604","assets/welten/eis.webp":"e9c42c83da","assets/welten/eis_klein.webp":"4fc62055ec","assets/welten/flussufer.webp":"a4d6c9bf1e","assets/welten/flussufer_klein.webp":"4643235aed","assets/welten/gewitter.webp":"ae8d9d904d","assets/welten/gewitter_klein.webp":"2bfe57527f","assets/welten/kueste.webp":"f75f66373a","assets/welten/kueste_klein.webp":"1faa0e474d","assets/welten/meer.webp":"d122b63e82","assets/welten/meer_klein.webp":"48650fec02","assets/welten/nacht.webp":"5c73649203","assets/welten/nacht_klein.webp":"3bf9c4b368","assets/welten/polarnacht.webp":"2a8a22885c","assets/welten/polarnacht_klein.webp":"467c074852","assets/welten/riff.webp":"087ba4ad68","assets/welten/riff_klein.webp":"c727901b0a","assets/welten/savanne.webp":"908c0802a6","assets/welten/savanne_klein.webp":"3649c64f6f","assets/welten/steppe.webp":"2255f92df1","assets/welten/steppe_klein.webp":"48de5113e5","assets/welten/sumpf.webp":"fd334029c9","assets/welten/sumpf_klein.webp":"0c1a095796","assets/welten/vulkan.webp":"6e33406e92","assets/welten/vulkan_klein.webp":"83c54dc745","assets/welten/wald.webp":"b6df13b600","assets/welten/wald_klein.webp":"21c70512a3","assets/welten/wueste.webp":"6944323539","assets/welten/wueste_klein.webp":"cbd0e94018","assets/xr/LICENSE":"5ce54d5f46","assets/xr/resources/media-worker.js":"a7cce6f667","assets/xr/resources/powered-by.svg":"ebde58e64b","assets/xr/xr-slam.js":"102a9ecd97","assets/xr/xr.js":"4ec4324953","icons/icon-1024.png":"e39ea59a09","icons/icon-152.png":"b001536c8b","icons/icon-167.png":"6e5e4435aa","icons/icon-180.png":"58c8ceb3f2","icons/icon-192.png":"7ea3e18a90","icons/icon-32.png":"91ca19bbc6","icons/icon-512.png":"8cd6f1ad02","index.html":"79002e6f52","manifest.webmanifest":"f3366adff7"}; // Pfad → Prüfsumme
const KERN = ["app/app.css","app/main.js","assets/bilder/ammonit.webp","assets/bilder/ammonit_kopf.webp","assets/bilder/ankylosaurus.webp","assets/bilder/ankylosaurus_kopf.webp","assets/bilder/apatosaurus.webp","assets/bilder/apatosaurus_kopf.webp","assets/bilder/archaeopteryx.webp","assets/bilder/archaeopteryx_kopf.webp","assets/bilder/basilosaurus.webp","assets/bilder/basilosaurus_kopf.webp","assets/bilder/carcharodontosaurus.webp","assets/bilder/carcharodontosaurus_kopf.webp","assets/bilder/carnotaurus.webp","assets/bilder/carnotaurus_kopf.webp","assets/bilder/coelacanth.webp","assets/bilder/coelacanth_kopf.webp","assets/bilder/deinosuchus.webp","assets/bilder/deinosuchus_kopf.webp","assets/bilder/dimetrodon.webp","assets/bilder/dimetrodon_kopf.webp","assets/bilder/dodo.webp","assets/bilder/dodo_kopf.webp","assets/bilder/dreadnoughtus.webp","assets/bilder/dreadnoughtus_kopf.webp","assets/bilder/futter_fisch.webp","assets/bilder/futter_fleisch.webp","assets/bilder/futter_pflanze.webp","assets/bilder/giganotosaurus.webp","assets/bilder/giganotosaurus_kopf.webp","assets/bilder/mamenchisaurus.webp","assets/bilder/mamenchisaurus_kopf.webp","assets/bilder/mammut.webp","assets/bilder/mammut_kopf.webp","assets/bilder/megalodon.webp","assets/bilder/megalodon_kopf.webp","assets/bilder/moa.webp","assets/bilder/moa_kopf.webp","assets/bilder/mosasaurus.webp","assets/bilder/mosasaurus_kopf.webp","assets/bilder/opabinia.webp","assets/bilder/opabinia_kopf.webp","assets/bilder/pachycephalosaurus.webp","assets/bilder/pachycephalosaurus_kopf.webp","assets/bilder/parasaurolophus.webp","assets/bilder/parasaurolophus_kopf.webp","assets/bilder/pistosaurus.webp","assets/bilder/pistosaurus_kopf.webp","assets/bilder/plesiosaurus.webp","assets/bilder/plesiosaurus_kopf.webp","assets/bilder/pteranodon.webp","assets/bilder/pteranodon_kopf.webp","assets/bilder/pterodactylus.webp","assets/bilder/pterodactylus_kopf.webp","assets/bilder/sauropelta.webp","assets/bilder/sauropelta_kopf.webp","assets/bilder/sinoceratops.webp","assets/bilder/sinoceratops_kopf.webp","assets/bilder/stegosaurus.webp","assets/bilder/stegosaurus_kopf.webp","assets/bilder/tiefseeassel.webp","assets/bilder/tiefseeassel_kopf.webp","assets/bilder/triceratops.webp","assets/bilder/triceratops_kopf.webp","assets/bilder/tullimonstrum.webp","assets/bilder/tullimonstrum_kopf.webp","assets/bilder/tyrannosaurus.webp","assets/bilder/tyrannosaurus_kopf.webp","assets/bilder/umgebung.webp","assets/bilder/urmensch.webp","assets/bilder/urmensch_kopf.webp","assets/fonts/gabarito-700.woff2","assets/fonts/gabarito-800.woff2","assets/fonts/sora.woff2","assets/weltall/koerper.webp","assets/weltall/milch.webp","assets/weltall/wolken.webp","icons/icon-180.png","icons/icon-192.png","icons/icon-32.png","index.html","manifest.webmanifest"];
const wurzel = new URL('./', location.href),
  MERKER = new URL('__alles__', wurzel).href;
const schluessel = pfad => new URL(`${pfad}?v=${DATEIEN[pfad]}`, wurzel).href;
const pfadVon = url => decodeURIComponent(url.pathname.slice(wurzel.pathname.length)) || 'index.html';

// Wackelt das Netz, versucht es die Datei bis zu dreimal
async function netz(adresse) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(new Request(adresse, { cache: 'no-cache' }));
      if (res.status === 200) return res;
      throw Error(`${res.status} ${adresse}`);
    } catch (e) {
      if (i >= 2) throw e;
      await new Promise(ok => setTimeout(ok, 400 * 2 ** i));
    }
  }
}
// streng: Beim Speichern für offline muss jede Datei wirklich liegen. Sonst zählt nur, dass die App sie bekommt, auch bei vollem Speicher
async function hole(c, pfad, streng) {
  const res = await netz(new URL(pfad, wurzel)),
    legt = c.put(schluessel(pfad), res.clone());
  streng ? await legt : legt.catch(() => {});
  return res;
}
async function fehlende(c, pfade) {
  const da = new Set((await c.keys()).map(r => r.url));
  return pfade.filter(p => !da.has(schluessel(p)));
}
async function speichere(c, pfade, melde) {
  const offen = await fehlende(c, pfade),
    gesamt = pfade.length;
  let fertig = gesamt - offen.length;
  melde?.(fertig, gesamt);
  const arbeiter = async () => {
    while (offen.length) {
      await hole(c, offen.shift(), true);
      melde?.(++fertig, gesamt);
    }
  };
  await Promise.all(Array.from({ length: 6 }, arbeiter));
}

self.addEventListener('install', e =>
  e.waitUntil(
    (async () => {
      const c = await caches.open(LAGER);
      await speichere(c, (await c.match(MERKER)) ? Object.keys(DATEIEN) : KERN);
      await self.skipWaiting();
    })()
  )
);

self.addEventListener('activate', e =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('paleoklick-') && k !== LAGER) await caches.delete(k);
      const c = await caches.open(LAGER),
        gueltig = new Set([MERKER, ...Object.keys(DATEIEN).map(schluessel)]);
      for (const r of await c.keys()) if (!gueltig.has(r.url)) await c.delete(r);
      await self.clients.claim();
    })()
  )
);

// Safari spielt Ton nur ab, wenn Teilstücke beantwortet werden
async function teilstueck(res, range) {
  const b = await res.arrayBuffer(),
    m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const von = m[1] ? +m[1] : Math.max(0, b.byteLength - +(m[2] || 0)),
    bis = m[1] && m[2] ? Math.min(+m[2], b.byteLength - 1) : b.byteLength - 1;
  return new Response(b.slice(von, bis + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${von}-${bis}/${b.byteLength}`,
      'Accept-Ranges': 'bytes',
    },
  });
}
self.addEventListener('fetch', e => {
  const req = e.request,
    url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(wurzel.pathname)) return;
  const pfad = req.mode === 'navigate' ? 'index.html' : pfadVon(url);
  if (!DATEIEN[pfad]) return;
  e.respondWith(
    (async () => {
      const c = await caches.open(LAGER),
        res = (await c.match(schluessel(pfad))) || (await hole(c, pfad)),
        range = req.headers.get('range');
      return range ? teilstueck(res, range) : res;
    })()
  );
});

self.addEventListener('message', e => {
  const antwort = d => e.source?.postMessage({ pk: 1, ...d });
  if (e.data === 'stand')
    e.waitUntil(
      (async () => {
        const c = await caches.open(LAGER),
          alle = Object.keys(DATEIEN);
        antwort({ fertig: alle.length - (await fehlende(c, alle)).length, gesamt: alle.length });
      })()
    );
  if (e.data === 'alles')
    e.waitUntil(
      (async () => {
        const c = await caches.open(LAGER);
        try {
          await speichere(c, Object.keys(DATEIEN), (fertig, gesamt) => antwort({ fertig, gesamt, laeuft: 1 }));
          await c.put(MERKER, new Response('1'));
          antwort({ alles: 1 });
        } catch (x) {
          antwort({ fehler: String(x.message || x) });
        }
      })()
    );
});
