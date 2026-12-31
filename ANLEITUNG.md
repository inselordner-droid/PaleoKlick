# PaleoKlick

## Starten
Terminal im App-Ordner öffnen und eingeben:

```bash
python3 tools/starten.py
```

Der Computer öffnet die App. Für das Tablet zeigt das Fenster eine https-Adresse im selben WLAN. Beim ersten Mal warnt der Browser vor dem eigenen Zertifikat: „Details“, dann „Website öffnen“. Danach Kamera und Bewegung erlauben.

`index.html` per Doppelklick geht nicht, weil der Browser dann keine Modelle laden darf.

## Ändern
- Tiere, Texte, wer wen jagt: `src/daten/tiere.js`
- Epochentexte: `src/daten/zeitalter.js`
- Pflanzen und Böden je Epoche: `src/umgebung.js`
- Bohrkern der Tieransicht: `src/kern.js` · Futter: `src/futter.js` · Wind und Blattmaterial: `src/natur.js`
- Landschaften: Rezepte in `src/daten/orte.js` (welches Tier wo lebt, Licht, Fluss, Berge, Pflanzen) · gebaut in `src/landschaft.js` · Dunst und Wasser in `src/luft.js`. Je Erdzeitalter gibt es mindestens einen Ort wie das Bild hinter der Erde (Orte 16–22)
- Meere: Rezepte in `src/daten/meere.js` · gebaut in `src/meer.js` · Korallen, Schwämme, Seelilien, Fische in `src/riffbau.js`
- Gruppen und Junge: `herde` in `src/daten/tiere.js`, Anzahl in `trupp()` in `src/welt.js` · Uferbewohner in `amphibisch()`
- Verhalten: `src/welt.js` · Aufgaben wie Trinken, Fischen, Anpirschen, Verstecken, Luftholen in `src/verhalten.js` · Echsen und Libellen in `src/kleintiere.js` · Bewegung: `src/bewegung.js`
- Blinzeln, Blick, Kiefer: `src/gesicht.js`, Maße je Tier in `src/daten/augen.js`
- Vorbilder aus der heutigen Tierwelt (Gangart, Schrittlänge, Gleiten): `src/daten/gang.js`
- Bildschirme: `src/seiten/` (Weltkugel `globus.js`, Tier `tier.js`, Sammlung `wahl.js`, Spiel und AR `spiel.js`, eigene Welt `auswahl.js`, Leiste und Einstellungen `leiste.js`, Umgebungskarte `karte.js`, Foto und Video `film.js`) · Farben und Bedienfelder: `src/app.css`
- Klima, Meer und Pflanzen je Zeitalter: `src/daten/merkmale.js`
- AR: `src/buehne.js` und `src/ar.js`. Originalgröße richtet sich nach `SICHT` (Kamera zeigt in 1 m Abstand 2 m Breite)
- Zu dunkle Tiere: `node tools/werkstatt/helligkeit.mjs` misst alle Hautbilder und schreibt `src/daten/hell.js`
- Offline: Die App lädt zuerst nur den Kern (3 MB). Der Knopf „Offline speichern“ auf dem Startbildschirm holt alles.
- Einheitliche Schreibweise: `npx prettier --write src`
- Klänge: gleichnamige mp3 in `assets/klang/` ersetzen

Danach neu bauen: `npm run build`

## Prüfen
- `node tests/alle.mjs 0 1` lädt und füttert alle 33 Tiere
- `node tests/alle.mjs klang` prüft alle Klänge
- `node tests/messen.mjs alle <aus.json>` misst für jedes Tier, ob Füße rutschen, einsinken oder schweben, ob Gelenke rucken und Haut reißt (`0/4` bis `3/4` als dritte Angabe teilt die Arbeit auf)
- `node tests/orte.mjs <ordner> stegosaurus deinosuchus` fotografiert Landschaften, `node tests/herde.mjs triceratops` misst das Gruppenverhalten, `node tests/aufgaben.mjs allosaurus,dryosaurus` zählt Jagden, Sprünge und Fressen, `node tests/lage.mjs megalodon` prüft, dass im Meer niemand durch Fels oder Boden schwimmt
- `node tests/welten.mjs <ordner> 30 tyrannosaurus,triceratops` spielt eine Begegnung durch
- `node tests/felsen.mjs tyrannosaurus,triceratops` misst, ob Tiere durch Felsen laufen
- `node tests/start.mjs <ordner> breit` (auch `hoch`, `handy`) prüft Startbildschirm, Verwandlung, Rückweg und Quellen
- `node tests/flug.mjs <bild.jpg> pteranodon` zeigt Landung und Start
- `node tests/koepfe.mjs <bild.png> tyrannosaurus,yi '[{"maul":0},{"maul":1}]'` zeigt Köpfe groß (nach `node tools/build.mjs --dev`)
- `node tests/ansichten.mjs <ordner>` macht Bilder aller Ansichten
- `node tests/ar.mjs <ordner> kamera` (auch `slam`) prüft AR mit einem Testbild: zielen, hinstellen, schieben, drehen, skalieren, zurück. `node tests/usdz.mjs alle` prüft die Dateien für Apples AR-Ansicht (nach `node tools/build.mjs --dev`)
- `node tests/robust.mjs` prüft Speicher, Neustart nach einem Absturz, Netzfehler und den Wechsel in die Welt
- `node tests/logo.mjs <ordner>` prüft die Verwandlung ins Logo und den Wechsel der Tierköpfe
- `node tests/zittern.mjs <tiere> 0.1` misst, wie stark die Tiere in AR bei Sensorrauschen zittern (`src/ruhe.js` glättet)
- `node tests/streifen.mjs <ordner>` prüft, dass weiche Schatten keine Streifen auf den Boden malen
- `node tests/weltall.mjs <ordner> [breite höhe]` prüft Sonne, Mondbahn und Weltall hinter der Weltkugel
- `node tests/oberflaeche.mjs <ordner> quer` (auch `hoch`, `klein`, `handy`, `handyquer`, `gross`) sucht Überdeckungen und prüft das Bearbeiten einer Welt
- `node tests/kugel.mjs` prüft die Weltkugel
- `node tests/menue.mjs <ordner>` prüft Auswahl, Umgebungswahl und Rückwege
- Wetter: `src/wetter.js`, welches Wetter an welchem Ort kommt und die Ortsnamen: `src/daten/wetter.js`. Prüfen: `node tests/wetter.mjs`
- `node tests/jagd.mjs` prüft, ob jeder Jäger passende Beute bekommt und jagt; wer wen mitbringt, steht in `src/daten/beute.js`
- `node tests/koepfe_gerade.mjs` misst, ob die Köpfe geradeaus schauen
- `node tests/ortbilder.mjs` erzeugt die Bilder der Umgebungsauswahl neu (`assets/orte`), `node tests/portraets.mjs` die Tierbilder
