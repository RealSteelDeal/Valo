# Valo – Designkonzept 2026

> Die App heißt seit 6. 12. 2026 **Valo** (vorher „Trainingslog“, Kapitel 2). Ältere Stellen dieses Konzepts und das Musterbuch nennen noch den alten Namen; gemeint ist dieselbe App.

Neugestaltung der App: Logo, Farben, drei Themes mit Hell- und Dunkelmodus, eigene Farben, Überschriften, alle Bausteine und Seiten (heute und geplant).

> Anonymisierte Fassung für das Repository, Planungsstand vor der Umsetzung. Das gebaute Musterbuch liegt unter `design/musterbuch.html`. Genannte Generator-Dateien (`gen/…`, `build.mjs`, `check-contrast.mjs`) sind nicht im Repo; die Tokens erzeugt seit R1 `web/scripts/tokens.mjs`.

**Lesehilfe**
- **(G)** = Setzung. Eine Gestaltungsentscheidung ohne äußeren Beleg, bewusst getroffen und jederzeit änderbar.
- **heute** = auf `main` vorhanden · **Branch** = Trainer-Paket, noch nicht gemergt · **geplant** = Backlog · **neu** = kommt mit diesem Konzept dazu.
- Alle Farbwerte sind aus `gen/themes.mjs` erzeugt und geprüft (`node gen/generate.mjs`). Die Tabellen in Kapitel 4 sind die Ausgabe davon. Ändern nur dort, nicht hier.
- Beispieldaten im Konzept und im Musterbuch sind erfunden („Alex“, runde Werte).

---

## 0. Kurzfassung

1. **Drei Themes, je hell und dunkel.** *Studio* ist kraftvoll und kontrastreich: breite, schwere Versal-Überschriften (Archivo 800), eckige Formen, ein Signalorange auf neutralem Grau. Es ist angelehnt an die Bildsprache eines regionalen Fitnessstudios (Recherche R0, Kapitel 3.2), ohne dessen Logo, Namen, Fotos oder Texte. Eigene Stockfotos von Menschen beim Training zeigt die App seit 18. 12. 2026 überall, wo genug Platz ist (Konzept [`fotos.md`](fotos.md)). *Puls* ist modern (sehr große, enge Zahlen, getönte Kennzahl-Flächen, runde Formen, Tiefe). *Klar* ist schlicht (Schwarz-Weiß mit einer Hinweisfarbe, feine Linien, Icons ohne Kachel). Der Modus ist wählbar: „Automatisch (System) | Hell | Dunkel“.
2. **Eigene Farben** für Akzent, Hinweise, Icons und Diagramme. Wählbar ist eine kuratierte Palette je Theme oder „Eigene Farbe“. Den Kontrast sichert die App automatisch, je Modus nachgeregelt in OKLCH. Erfolg, Fehler, Warnung, Bestwert und Pulszonen bleiben fest. Keine Palettenfarbe liegt nahe an Erfolg oder Fehler. Die Wahl wird **je Theme** gemerkt (entschieden 4. 12. 2026, 18.4).
3. **Überschriften klar, aber nicht lauter als der Inhalt** (Revision Verschlanken N4, 5. 12. 2026; vorher „deutlich auffälliger“ mit Akzentkachel und Balken). Titeltreppe mit drei Stufen: Seitentitel 24 px (auch auf Unterseiten ≥ 1,25 × Abschnitt), Abschnitts- und Kartentitel 18 px (Abschnitte immer mit Icon, in Studio frei 20 px in `--icon`, ohne Kachel, Linie und Balken), Gruppenbeschriftung 12 px versal grau über Listen und Zeilengruppen; dazu Label und Überzeile.
4. **Logo:** entschieden (4. 12. 2026): **A „Hantel-Puls“**. Eine Hantel, deren Stange ein Herzschlag ist, steht für Kraft und Ausdauer in einem Zeichen. Unter 24 px gilt eine kleine, vereinfachte Variante. Es gibt **ein** App-Icon für alle Themes, keine alternativen App-Icons. **Name** seit 6. 12. 2026 **Valo** mit der Wortmarke „VALO“ in Barlow Condensed (Revision, Kapitel 2; gebaut in R6). Seit 13. 12. 2026 endet die Pulslinie in allen Fassungen gerade, mit 8 Einheiten Abstand zu den inneren Scheiben wie die Fuge zwischen den Scheiben (Hinweis des Nutzers: ihre runden Enden schnitten sonst einen Halbkreis in die Scheiben; Wahl nach Vergleich; `brand.test.js`).
5. **Eine neue Schrift für Studio, sonst keine.** Inter (variabel, jetzt 100–900 genutzt) trägt Fließtext überall sowie Puls und Klar. Studio bekommt **Archivo** 800 mit Breitenachse 75–125 % (SIL OFL 1.1, selbst gehostet, ca. 70 KB) als Ersatz für die breite Werbeschrift des Vorbild-Studios; Barlow Condensed entfällt in der App und bleibt nur als Pfade in der Wortmarke.
6. **WCAG 2.2 AA in allen 6 Kombinationen und für jede Palettenfarbe** ist rechnerisch geprüft, auch jede Textfarbe auf jeder getönten Fläche anderer Rollen (Kreuzpaare). Dazu kommt ein Eigenschaftstest über 5 400 „eigene Farben“ (Ergebnis in Kapitel 4.4). Dabei fallen fünf Verstöße des heutigen Stands weg (Kapitel 15.1).
7. **Verhalten bleibt gleich.** Bottom-Sheets, Disclosure, Tab-Leiste, Rückgängig-Hinweis, OkText und Gesten funktionieren unverändert. Es ändern sich nur Form und Anmutung.
8. **Eine Hauptaktion, Gewählt ≠ Aktion** (Revision Verschlanken N6/N7, 5. 12. 2026; vorher alle Aktionsknöpfe versal, gewählt = Akzentfläche). Je Ansicht genau eine Hauptaktion gefüllt in `--primary`, versal (`--btn-case`), 48 px; Nebenaktionen als Rahmen in Satzschrift 44 px, leichte Aktionen als Textknopf. Gewählte Chips, Segmente, erledigte Kalendertage, erfasste Sätze und gewählte Werte in Rastern sind getönt (`--primary-soft`, 2 px `--primary`, Schrift `--primary-ink`), nie gefüllt.
9. **Bausteine verschlankt** (Revision Verschlanken N8–N13, 5. 12. 2026). Akkordeons zeigen zugeklappt Stand und Werte (`Disclosure` Variante `teaser`), „Nie verstecken“-Inhalte darin nur mit Markierung im Teaser. Ein kleiner i-Knopf (`InfoButton`) ersetzt das sichtbare „Warum?“: kurze Erklärung als Blase, Begründung mit Daten oder Quelle im WhySheet. Tipps stehen abgehoben ohne Kartenfläche (Kante 4 px `--info`). Felder einer Zeile sind gleich hoch (`--control-h` 44, `--control-h-lg` 48). Kennzahlen stehen als Zeile ohne Icons (`KpiRow`), leere nur als Handlung, weitere Werte im Akkordeon.
10. **Einstellungen und Trainingsprofil als Akkordeons** (Revision Verschlanken N14/N15, 5. 12. 2026, gebaut in E2; vorher geplant als gruppierte Liste mit Unterseiten). Die Einstellungen sind eine Seite mit vier Gruppen (Training · Über dich · In der App · Konto); je Zeile ein Link (Routinen & Wochenplan, Trainingsprofil, Über die App) oder ein Akkordeon mit Kurzfassung des Stands, Handlungsbedarf als Markierung im Teaser, Seltenes klappt darin noch einmal auf (Ebene 3), Anker öffnen ihr Akkordeon, Exporte unter „Daten“, „Abmelden“ als Textknopf. Im Trainingsprofil ist jede Frage ein Akkordeon mit der Antwort bzw. „Noch offen“ im Teaser (Stufen „Das Wichtigste“ → Einschränkungen offen → „Genauer“ → „Vorlieben“ → Plan und Löschen); die Leiste „Verwerfen · Speichern“ erscheint erst bei einer Änderung, ein Prüffehler markiert sein Akkordeon („Eingabe prüfen“).
11. **Start, Körper und Auswertung verschlankt** (Revision Verschlanken N16, N17, N20, N25, 6. 12. 2026, gebaut in E3). Start: Heute zuerst (Heute-Karte mit „Starten“ 48 px und Timer-Knopf, Ablauf als Textzeile), Woche als Kalender mit einer Satzzeile (die ganze Karte führt zur Auswertung), Gewicht als eine Zeile mit Feld, Tipp, Routinenzeilen mit zwei Symbol-Zielen 44 px (Zeitbudget, Starten im Rahmen), „Zuletzt“ als eine Zeile; Zeilen und Zeilengruppen sind keine Karten. Körper: ist heute eingetragen, steht statt des Formulars „Heute 78,4 kg · Ändern · + Tag“ ohne Hauptaktion; „Einträge“ als Akkordeon. Auswertung: Satz aus Soll und Ist, darunter Kennzahlenzeile, eine Zeile „Weitere Einheiten“ mit WHO-Hinweis, Tipp, ein Diagramm, der Rest als Akkordeons mit Teaser. Wiederholtes wird zu einer Zeile (N25).
12. **Einheit und Abschluss verschlankt** (Revision Verschlanken N18, N19, 6. 12. 2026, gebaut in E8). Übungskarte kompakt: Kopf mit Buchstabe, Name, rechts Tauschen und ⋯, darunter die Planzeile mit der Markierung Meiden/Klären als Kurzwort am Ende (volles Label in der Blase; nach der Prüfung, damit die Karte nicht höher wird); genau eine Hinweiszeile fester Höhe (Reserve-Frage → Steigerung/Rückstufung → Tipp → „zuletzt …“, Text hinter „i“); Stepper 44 px mit Einheit im Feld; „+“ am Satzraster für Aufwärm- und Drop-Satz. Beide Übungen eines Supersatzes samt Satzraster stehen bei 390 × 844 über der Schrittnavigation. Abschluss: Kennzahlenzeile, Anstrengung und Schulter auf Ebene 1, Cardio-Teile und Notiz als Akkordeons, feste Leiste „Zurück“ · „Einheit speichern“.
13. **Plan und Tauschen verschlankt** (Revision Verschlanken N21, N22, N23, N25, 6. 12. 2026, gebaut in E9). Wochenplan: eine Zeile je Trainingstag (≥ 56 px), Ruhetage zusammengefasst in einer Zeile „Ruhetage: Di · Do · …“ mit „+ Tag“; Plan-Check als Akkordeon „n Hinweise · zuerst: …“, Meiden und Mit Behandlungsteam klären immer mit Anzahl als Markierung im Teaser. Griffe zum Sortieren erst nach „Sortieren“ (Textknopf, „Fertig“ beendet), in Routinenliste und Editor. Tauschen in der Einheit zeigt „Statt <Übung>“ mit höchstens drei Vorschlägen, je i für Details, „Andere Übung suchen“ führt im selben Sheet zum Picker. Wiederholtes wird zu einer Zeile (N25, z. B. Ruhetage).
13a. **Tab-Leiste mit Plan** (Revision Verschlanken N24, 6. 12. 2026, gebaut im Schnitt N). Tabs Start · Plan · Verlauf · Körper · Einstellungen. „Verlauf“ vereint Auswertung und Einheiten-Liste als Segmente Überblick · Übungen · Schulter · Einheiten („Schulter“ bleibt sichtbar), „Nachtragen“ oben rechts. Die Zeilen „Routinen & Wochenplan“ auf Start und in den Einstellungen entfallen als Dublette; /plan hat keinen Zurück-Knopf mehr. Alte Pfade /einheiten und /auswertung leiten weiter, Push-Links bleiben gültig.
14. **Recherche R0 erledigt** (4. 12. 2026, Recherche-Notiz nicht im Repo): Farben, Schrift, Formen und Energie des Vorbild-Studios sind ausgewertet und in Studio übernommen, soweit Kontrast- und Markenregeln es erlauben (Kapitel 2.3, 3.2). **Entschieden** (4. 12. 2026): Logo A mit kleiner Variante, Studio als Standard-Theme, Studio-Festlegung vorerst abgenommen, Farben je Theme, ein App-Icon (18.1–18.5). **Offen:** die Statusleiste der iOS-PWA bei manuellem Modus (Prüfung auf dem Gerät).

---

## 1. Ziele und Prinzipien

| # | Prinzip | Was es im Design heißt |
|---|---|---|
| 1 | **Einhand im Studio** | Primäraktionen sitzen unten im Daumenbereich: Weiter, Satz erfassen, Speichern, Starten. Touch-Ziele sind mindestens 44 px, Primärknöpfe 48–56 px. Jede Geste hat einen Knopf als Alternative (Wischen ↔ Zurück/Weiter). Wichtige Zahlen stehen oben, die Bedienung unten. |
| 2 | **Schlechter Empfang** | Offline ist sichtbar, aber ruhig. Eine Badge-Sprache gilt überall: *Online · Offline · Upload wartet · Fehler*. Skelette statt leerer Seiten, nie ein blockierender Spinner. Schriften, Icons und Logo liegen lokal. „Nur online“ steht direkt am gesperrten Knopf. |
| 3 | **Ausdauer zuerst** | Zone 2 ist visuell gleichrangig mit Kraft und hat eine eigene Farbrolle (`--chart-1`, Puls-Zonen). Die Kennzahlzeile ist „Sätze x/y · Zone 2 min · Anstrengung · Schulter“. Volumen ist nie eine Heldenzahl. |
| 4 | **Lesbar unter Last** | Große, tabellarische Ziffern (Timer 60–76 px, Pause 36–48 px je Theme) und hohe Kontraste. Der Dunkelmodus blendet nicht. Wenig Text je Schritt. |
| 5 | **Ruhig statt bunt** | Eine Akzentfarbe je Bildschirm. Erfolge (Bestwert, Serie) zeigt die App dezent in Gold. Keine Ampeln bei Gesundheitswerten (WHO-Hinweis bleibt neutral). |
| 6 | **Sicherheit sichtbar** | Schulter-Warnung, „Meiden“, Löschen und Fehler haben feste Farben und Icons. Eine Nutzerfarbe kann sie nie imitieren: Warnhinweis bei ähnlicher Wahl in jeder Rolle (Akzent, Hinweis, Icon, Diagramm), gegen Erfolg/Fehler ΔE_OK < 0,08 und gegen Warnung/Bestwert < 0,05. |
| 7 | **Gleiches Verhalten, neue Haut** | Die Redesign-Pakete ändern keine Abläufe. Neue Muster (Bestätigungsdialog, Skelette, Offline-Banner) ersetzen nur Notlösungen (`window.confirm`, „… geladen …“). |
| 8 | **Ein System statt Kopien** | Heute gibt es 8 Kopien von `.sec`, 5 Segment- und 3 Chip-Varianten. Künftig gibt es eine Komponente je Muster, gesteuert über Tokens. |

---

## 2. Markenkern und Logo

**Markenkern (G):** *Dein Logbuch fürs Studio. Kraft und Ausdauer, ehrlich gezählt.* Die Werte: verlässlich (offline), klar (wenig Text), kräftig (Sport), privat (eigene Daten).

**Name (Revision 6. 12. 2026, R6):** **Valo** (von lat. *valere* = stark sein und gesund sein; finnisch „Licht“). Vorher hieß es hier „Name bleibt Trainingslog, Kurzname Training“. Grund der Revision: „Trainingslog“ ist zu generisch und beschreibt nur eine Funktion; „Valo“ ist kurz, passt zu Kraft und Gesundheit und ist als Kurzname vollständig (Manifest `name` = `short_name` = „Valo“). Grobe Vorprüfung ohne Treffer bei Fitness-Apps; eine Markenrecherche (DPMA/EUIPO) steht vor einer App-Store-Veröffentlichung aus (Nutzeraktion).

Was sich ändert und was bleibt (G): Sichtbar heißt die App überall „Valo“ (Manifest, Seitentitel, Wortmarke, Texte, Datenschutz/Über/Lizenzen, Mitteilungen in Web Push und lokal, Dateinamen beim Herunterladen `valo-…`). Technische Kennungen bleiben `trainingslog` (Domain, Bundle-ID, `tl-*`-Schlüssel, Export-Format `trainingslog-export` im JSON, Cache-Namen, Collections, Repository, Image), damit Konten, Geräte, Exporte und alte Clients unverändert weiterlaufen. Ebenso bleiben bis auf Weiteres: der Name des Kurzbefehls „Trainingslog Puls“ (eingerichtete Kurzbefehle liefen sonst ins Leere), der unterschriebene Einwilligungstext a1 und die Zweckangabe „Wofür“ auf „Deine Daten“ (`ONBOARDING_FACTS`, /willkommen und /einwilligung; Korrektur A48: nicht auf der Datenschutzseite; eine neue Fassung nur wegen des Namens gibt es nicht; die nächste Fassung schreibt „Trainingsprotokoll“), die Nachweise in den Übungsbildern (erzeugte Dateien mit Prüfsumme) und in der iPhone-App Anzeigename, AppIcon und Startbild (iOS-Phase, Web zuerst).

### 2.1 Logo: Richtung A (entschieden)

Zur Wahl standen drei Richtungen; **entschieden ist A** (4. 12. 2026, 18.1), B und C bleiben nur zum Vergleich. Alle drei sind auf einem 1024-Raster gezeichnet. Der maskable-Sicherheitskreis (r = 409 px, 80 %) ist eingehalten. Es gibt keine Schrift im Zeichen und keine Verläufe, deshalb sind alle Richtungen auch einfarbig tragfähig. Dateien unter `logo/`:

| Richtung | Idee | Stärken | Schwächen | Dateien |
|---|---|---|---|---|
| **A „Hantel-Puls“** (entschieden) | Zwei Scheibenpaare, die Stange ist ein Herzschlag | erzählt Kraft **und** Ausdauer, entwickelt das heutige Icon (Hantel) weiter, eindeutig auf allen Themes | sehr klein (< 24 px) wird der Herzschlag fein → kleine Variante (siehe unten) | `a-farbig.svg`, `a-einfarbig.svg`, `a-auf-akzent.svg`, `a-app-icon.svg`, `a-klein-farbig.svg`, `a-klein-einfarbig.svg`, `a-klein-favicon.svg` |
| **B „Tempo-Stapel“** (nicht gewählt) | Drei nach vorn geneigte Balken (Sätze, Tempo, Fortschritt) | sehr schlicht, passt zu *Klar*, skaliert gut | abstrakt, erinnert an „Menü“/„Liste“, wenig Fitnessbezug | `b-*.svg` |
| **C „Monogramm T“** (nicht gewählt) | Ein T, dessen Querbalken eine Langhantel ist, der Schaft schräg angeschnitten | kräftig, passt zu *Studio* | nur Kraft, Ausdauer fehlt; das T ist schwach als Kurzzeichen ohne Wortmarke | `c-*.svg` |

Je Richtung gibt es: **farbig** (Akzent + `currentColor`), **einfarbig** (`currentColor`, für Mitteilungs-Badge, Prägung, Druck), **auf Akzent** (1024 px, Akzentfläche, Zeichen in `--primary-foreground`) und **App-Icon** (1024 px, randlos, ohne Transparenz, iOS rundet selbst).

**Entschieden: A** (4. 12. 2026). Begründung: Das Zeichen bildet den fachlichen Kern ab (Kraft + Zone 2), funktioniert in allen drei Themes und hält den Wiedererkennungswert des heutigen Hantel-Icons.

**Kleine Variante (G)** für Größen unter 24 px (Favicon 16/32, Browser-Tab, kleine Badges): nur das innere Scheibenpaar, Scheiben breiter (144 × 576 statt 88 × 320), Linie dicker (100 statt 56) und nur ein Herzschlag (hoch, tief, zurück). So bleibt bei 16 px zwischen den Strichen etwa 1 px Luft. Dateien `logo/a-klein-farbig.svg`, `logo/a-klein-einfarbig.svg` und `logo/a-klein-favicon.svg` (Fläche wie das App-Icon, Ecken gerundet, Zeichen 15 % größer), erzeugt von `gen/logos.mjs`. Ab 24 px gilt immer das volle Zeichen.

**Wortmarke:** „VALO“ (bis 6. 12. 2026 „TRAININGSLOG“) in Barlow Condensed 700, Versalien, Laufweite 0,02 em, mit der Unterschneidung der Schrift (VA), in Pfade umgewandelt (`logo/wortmarke-text.svg`, keine Schriftabhängigkeit; erzeugt von `logo/wortmarke.py` aus der Schriftdatei mit festem Commit, die nicht im Repo liegt). Sie bleibt vorerst in Barlow, obwohl Studio jetzt Archivo nutzt; eine Wortmarke in Archivo wäre eine eigene Logo-Entscheidung, nicht Teil von 18.1 (Bildmarke A); bei der Abnahme 18.3 (4. 12. 2026, „passt vorerst so“) bleibt sie in Barlow. Lockup mit Bildmarke A: `logo/wortmarke-a.svg`. Abstand zwischen Zeichen und Wortmarke = 0,375 × Zeichenhöhe. Die Schutzzone rundum ist die Höhe einer inneren Scheibe.

### 2.2 App-Icon, PWA-Icons, Startbild

- **iOS AppIcon 1024:** `a-app-icon.svg` → PNG ohne Alpha. Hintergrund ist der Studio-Dunkelton `#141413` (neutrales Fast-Schwarz), Scheiben in Signalorange `#f97d14`, Puls-Linie hell `#f7f7f7`. Das bisherige `web/static/icon.svg` (dunkle Fläche, orange Scheiben) wird damit fortgeführt.
- **PWA:** `icon-192/512.png` aus derselben Quelle. `maskable` hält den Sicherheitskreis ein. `apple-touch-icon` = App-Icon.
- **Favicon:** 16 und 32 px aus `a-klein-favicon.svg` (kleine Variante), nicht aus dem vollen Zeichen.
- **Ein App-Icon für alle Themes** (entschieden 4. 12. 2026, 18.5): keine alternativen App-Icons je Theme, kein `UIApplication.setAlternateIconName`, keine Icon-Wahl unter Darstellung. Das App-Icon ist dasselbe, egal ob in der App Studio, Puls oder Klar gewählt ist: Studio dunkel wie das Manifest (Studio ist Standard, 18.2). Theme und Farben wirken nur innerhalb der App.
- **Startbild/Splash:** bleibt statisch, dunkler Hintergrund des Standard-Themes Studio (18.2), Bildmarke mittig mit 30 % der kurzen Kante. Kein Text. Seit 13. 12. 2026 schließt in der installierten Web-App die Startanimation „Glut“ nahtlos daran an (`animationen.md` 16).
- **Gebaut in R6 (6. 12. 2026):** `npm run brand` (`web/scripts/brand.mjs`) rendert aus `logo/` mit dem Chromium von Playwright: `icon-192/512.png` (randlos, ohne Alpha), `icon-maskable-192/512.png` (eigene Einträge mit `purpose: maskable`; das Zeichen reicht bis r = 379 von 409,6 und liegt damit im Sicherheitskreis), `apple-touch-icon.png` 180, `favicon-16/32.png` und `favicon.ico` aus `a-klein-favicon.svg`, `favicon.svg` (kleine Variante) und `icon.svg` (volles App-Icon fürs Manifest), `badge-96.png` aus `a-klein-einfarbig.svg` (Mitteilungs-Badge unter Android) und 13 Startbilder `apple-touch-startup-image` für die iPhone-Größen ab SE 2 im Hochformat (iPad ohne Startbild, G; nicht im Vorab-Cache des Service Workers). `logo/a-app-icon-1024.png` (ohne Alpha) liegt für das iOS-AppIcon bereit; eingebaut wird es mit dem Anzeigenamen in der iOS-Phase. Auf dem Login steht das Lockup aus Bildmarke und Wortmarke (`Wordmark.svelte` mit `mark`), die Scheiben im Akzent des Themes wie im Musterbuch.

### 2.3 Abgrenzung zur Marke des Vorbild-Studios

Übernommen wird nur der allgemeine Stil, belegt in der Recherche R0 (nicht im Repo): Farbcharakter (ein warmes Signalorange, neutrales Grau `#4a4a49` als Text- und Dunkelton, Weiß als Grund), Typografie (breite, schwere Versal-Grotesk für Überschriften, Knöpfe versal mit Laufweite), Formen (eckige Knöpfe und Kacheln, große Radien nur an Hervorhebungskarten, Akzentbalken auf Haarlinie, schräge Schnittkante) und Energie (Kontrast, flache Signalflächen, Druck nach unten).

**Nicht übernommen:** Logo und Bildmarke, Name des Studios, Fotos, Texte und Slogans, das Laufband mit Text, der Magenta-Orange-Verlauf, die Werbeschrift selbst (Annonce, kommerziell; Ersatz Archivo, OFL) und die exakten Markenfarbtöne: Das Orange ist von H 64° auf H 50° (hell) bzw. H 60° (dunkel) verschoben (`#ed8d00` → `#da6703` hell bzw. `#ef8604` dunkel), dunkle Schrift (≥ 4,5 : 1) ersetzt Weiß auf Orange (2,5 : 1). Im Konzept und in der App heißt das Theme „Studio“; die Herkunft steht nur in der Doku: „angelehnt an die Bildsprache eines regionalen Fitnessstudios“. Damit bleibt die Anlehnung im Stil, ohne Verwechslungsgefahr mit der Marke.

---

## 3. Die drei Themes

### 3.1 Überblick

| | **Studio** | **Puls** | **Klar** |
|---|---|---|---|
| Status | angelehnt an das Vorbild-Studio, belegt durch R0 | gebaut R4 (G) | gebaut R4 (G) |
| Charakter | kraftvoll, kontrastreich, sportlich | modern, weich, lebendig | schlicht, ruhig, sachlich |
| Überschriften | Archivo 800, VERSALIEN, breit (Seitentitel 125 %, Kartentitel 112,5 %, Abschnitt 100 %) | Inter 750, eng gesetzt (−0,025 em) | Inter 650, normal |
| Fließtext | Inter 400–700 | Inter 400–650 | Inter 400–600 |
| Zahlen | Archivo 800, Breite 100 %, tabellarisch, −0,01 em · 60/38/28 px | Inter 800, tabellarisch, −0,03 em · 56/36/26 px (R4) | Inter 600, tabellarisch, −0,02 em · 50/32/22 px (R4) |
| Kennzahlen | Zeile ohne Icons (Verschlanken N13, `KpiRow`): Beschriftung Inter 600 12 px, Wert 20 px in Archivo, Bezug 13 px; bis 3 Werte, ab 390 px 4; vorher Umkehrfläche mit Icon | Zeile wie Studio, Zellen auf `--muted` ohne Rand (R4; nicht auf `--primary-soft`, das heißt „gewählt“, N7) | Zeile wie Studio, Zellen auf `--card` mit 1-px-Rand (R4) |
| KindIcon, Hinweis-Callout | volle Kachel (Kraft `--icon-bg`, Ausdauer `--info`) bzw. getönte Fläche | getönte Kachel bzw. Fläche | ohne Kachel; Callout auf `--muted` |
| Grundradius | 0 px (Eingaben 2 px, Karten 4 px, Hervorhebungskarte 20 px) | 20 px (Knöpfe Pille) | 12 px (Knöpfe 10 px) |
| Karten | 1 px Rand mit Lichtkante oben und weichem Schatten (seit 18. 12. 2026, „Tiefe 3“), dunkel leichter Verlauf; hervorgehoben (Heute-Karte) als dunkle Umkehrfläche mit 20-px-Radius und Akzentband mit schräger Schnittkante oben, Starten-Knopf orange mit dunkler Schrift | ohne Rand, weicher Schatten | 1 px Rand, leiser Schatten (seit 18. 12. 2026) |
| Knöpfe | Hauptaktion 48 px, eckig, Inter 700 versal +0,04 em, im Hellmodus mit leichtem Schatten (`--btn-shadow`); Nebenaktion 44 px, 1-px-Rahmen `--control-border`, Inter 600 15 px in Satzschrift, Schrift `--foreground` (Verschlanken N6) | 48 px, Pille, Satzschrift (`--btn-case: none`, R4) | 48 px (N6 statt 46), Radius 10 px, Satzschrift (R4) |
| Abschnittstitel | 18 px, Icon 20 px frei in `--icon`, ohne Kachel, Linie und Balken (Verschlanken N4; bis dahin 21 px mit Akzentkachel 40 px und Akzentbalken) | 18 px (N4, R4), Icon 22 px frei in `--icon` (ohne Kachel) | 18 px (N4, R4), Icon 20 px frei in Schriftfarbe, ohne Linie (N4) |
| Seitentitel Unterseite | 24 px (Breite 100 %; Tab-Seiten ebenfalls 24 px, 112,5 %; N3) | 24 px (N3, R4) | 24 px (N3, R4) |
| Tab-Leiste | Milchglas (Blur 20 px, seit 18. 12. 2026) mit Linie, aktiver Tab mit 3-px-Balken oben und Icon in `--primary-ink`, Beschriftung Inter 700 11 px (fließend, ab 360 px ≥ 10,3 px; Inter-Versalien passen in 5 Tabs nicht) | Glas (Blur), aktiver Tab als getönte Pille | Milchglas (Blur 20 px, seit 18. 12. 2026), aktiver Tab dunkler + Punkt |
| Sheet | Radius 16 px, Schatten, ohne Akzentkante | Radius 28 px, tiefer Schatten | Radius 16 px |
| Druck-Feedback | `translateY(2px)` (nach unten drücken) | `scale(.97)` | `scale(.97)` |
| Standardfarben | Akzent Signalorange (R0), Hinweise Graphit (R0), Diagramm Orange/Graphit | Akzent Violett, Hinweise Türkis, Diagramm Violett/Koralle | Akzent Tinte (schwarz/weiß), Hinweise Blau, Diagramm Blau/Kupfer |
| Neutraltöne | neutrales Grau, Hauch warm (H 106,5, C ≤ 0,003); Text hell `#4a4a49`, dunkel Fast-Schwarz `#141413` (R0) | bläulich (H 280), dunkel = Nachtblau | neutralgrau (H 250, kaum Chroma) |

**Standard-Theme: Studio** (entschieden 4. 12. 2026, 18.2) für alle Konten; Puls und Klar sind wählbar. Studio kommt dem heutigen Stand in der Farbe am nächsten (Orange). Es weicht aber sichtbar vom heutigen Stand ab (Archivo statt Barlow Condensed, eckige Formen, neutrales Grau statt Braunschwarz); deshalb kommen Farben, Schrift und Formen getrennt in R1 und R2 (Kapitel 16). Modus-Vorgabe: Automatisch.

### 3.2 Studio – angelehnt an die Bildsprache eines regionalen Fitnessstudios

**Grundlage:** Recherche R0 vom 4. 12. 2026 (nicht im Repo; Startseite und drei Unterseiten, 390 und 1280 px, hell und dunkel; Belege als gezählte Stilwerte, berechnete Stile und Bildschirmabschnitte). Übernommen ist der Stil, nicht die Marke (Kapitel 2.3). Was die Seite zeigt und was Studio daraus macht:

| Merkmal | Vorbild-Studio (Beleg in R0) | Studio |
|---|---|---|
| Signalfarbe | ein warmes Orange `#ed8d00` (`oklch 0.729 0.165 64`, 139× in den Stylesheets), auf Knöpfen, Links, aktiver Navigation | *Signalorange* hell `oklch(0.72 0.18 50)`, dunkel `oklch(0.72 0.168 60)`: hell um 14° Richtung Rot verschoben, dunkel nur um 4° (dort liegen Warnung und Bestwert heller, der Abstand reicht schon), damit ΔE_OK ≥ 0,05 zu `--warning` und `--record` (Kapitel 5.1). Die Engine regelt hell auf `#da6703` nach (Fläche ≥ 3 : 1 auch gegen `--muted` und alle Tönungen), dunkel `#ef8604`, nah am Vorbild `#ed8d00`. Nur auf Aktionen, aktiven Zuständen, Kennzahlen |
| Schrift auf Orange | Weiß (2,5 : 1, kein AA); das eigene Token `--color-link-contrast:#171716` ist dunkel | dunkel `#161615` hell bzw. `#141413` dunkel, ≥ 4,5 : 1 |
| Neutraltöne | Text `#4a4a49` (121×), dunkle Flächen `#4a4a49`/`#40403f`/`#2d2e2e`, Grautöne `#f5f5f5`, `#e0e0dd`; kaum Chroma (C ≤ 0,004, H ≈ 106) | hell: Grund `#fcfcfc`, Karte Weiß, Text `#4a4a49`, Linie `#e0e0dd`; dunkel: Grund `#141413`, Karte `#2e2e2d`, Linie `#4a4a49` (das Vorbild hat keinen Dunkelmodus, deshalb tiefer für OLED). Alle Neutraltöne auf H 106,5 |
| Zweitfarbe | Magenta `#d8356e`, Verlauf Magenta → Orange | nur als Palettenfarbe *Magenta* wählbar; kein Verlauf (Verläufe nie unter Text, 3.3) |
| Hinweise | – (Status nur in Formularen) | *Graphit* (`#4a4a49` hell, `#d1d1cf` dunkel): Orange bleibt die einzige Signalfarbe, Hinweise sind neutral (Regel aus CLAUDE.md) |
| Überschriften | Annonce (kommerziell), sehr breit (Breite/Höhe 1,37), 700–900 versal, −0,01 bis −0,02 em, Zeilenhöhe 1,0–1,125 | **Archivo** 800 (OFL), versal, −0,01 em, Zeilenhöhe 1,0; Breite als Hierarchie: Seitentitel 125 % (lange Titel `tl-page-title--long` 112,5 %), Kartentitel 112,5 %, Abschnitt und Zahlen 100 %, Zahlenfelder 75 %; lange Komposita bekommen weiche Trennstellen (`&shy;`, z. B. „Benach&shy;richtigungen“), Titel brechen mit `overflow-wrap: break-word` nur im Notfall mitten im Wort |
| Knöpfe | Radius 0, flach Orange, Roboto 700 versal +1,4 px (≈ 0,085 em), 48–60 px, Druck `translateY(2px)`; Zweitknopf Umriss | Radius 0, Hauptaktion 48 px, Inter 700 15 px versal +0,04 em, mehrzeilig erlaubt (`text-wrap: balance`, „Gekürzt starten“ / „ca. 45 min“ zweizeilig), Druck `translateY(2px)`; Nebenaktion 44 px, 1-px-Umriss in Satzschrift (Verschlanken N6: nur eine versale Hauptaktion je Ansicht) |
| Kacheln, Listen | quadratische randlose Farbflächen ohne Radius, weißes Linien-Icon; Listenbalken fast eckig | Abschnittskachel, KindIcon und Kennzahl-Kachel eckig (Radius 0), Icons Lucide (Linien, passt) |
| Karten | Foto-Karten Radius 20 px, sonst Basis 4 px | Karten 4 px, nur die Hervorhebungskarte (Heute) 20 px; seit 18. 12. 2026 mit Stockfoto von Menschen beim Training (Revision von „keine Fotos“, Konzept [`fotos.md`](fotos.md)) |
| Diagonalen | Schnittkanten per `clip-path` mit ≈ 3,7°, kein `skew`; schräges Laufband | Akzentband oben an der Hervorhebungskarte mit schräger Schnittkante (`--hero-band-clip`, Gefälle 5,2 % der Kartenbreite über `padding-top` in Prozent ≈ 3°, ohne Container-Query, etwas flacher als die 3,7° der Vorlage, bei jeder Breite gleich), dekorativ, kein Inhalt darin. Kein Laufband, keine Schräge an Eingaben, Knöpfen und Sheets (`clip-path` schneidet den Fokusring) |
| Akzentbalken | 3 × 88 px unter Überschriften, auf 1-px-Haarlinie | 3 × 56 px in `--primary` auf 1-px-Haarlinie `--border` unter jedem Abschnittstitel, ohne Verlauf |
| Navigation | Orange für aktiv, Versal 700 | Tab-Leiste: aktiver Tab mit 3-px-Balken und Icon in `--primary-ink`, Beschriftung versal |
| Schatten | sparsam, weich | Karten mit Lichtkante und weichem Schatten, Licht von oben auf der Seite, Sheet `0 −12px 40px` (seit 18. 12. 2026, vorher Karten ohne Schatten) |
| Fokus | 2–3 px Orange bzw. Weiß | `--ring` bleibt fest blau, damit er nicht mit dem orangen Auswahlrand verwechselt wird |

**Energie** entsteht über die breite schwere Versalschrift, das flache Signalorange auf ruhigem Grau, eckige Formen und die schräge Schnittkante, ohne Muster oder Dauerbewegung. **Revision 18. 12. 2026 (Lukas):** dazu Stockfotos von echten Menschen beim Training, überall wo genug Platz ist (Anmelden, Willkommen, Heute-Karte, Routinen, leerer Verlauf); vorher stand hier „ohne Fotos“. Grund: Die App wirkte ohne Menschen zu leblos. Regeln, Stellen und Lizenz in [`fotos.md`](fotos.md); Übungsbilder bleiben Strichzeichnungen. Seit 18. 12. 2026 kommen außerdem Tiefe (Schatten, Milchglas; ein unscharfes Foto hinter dem Kopf, sobald die Heute-Karte ein Foto hat) sowie Eingang und Scrollbewegung dazu (`animationen.md` 17).

**Grenzen der Anlehnung:** Annonce ist nicht frei und wird nicht nachgebaut; Archivo kommt ihr in Breite, Strichstärke und flachen Rundungen am nächsten (R0). Das Vorbild hat keinen Dunkelmodus; Studio dunkel ist eine Ableitung (G) aus den dunklen Sektionen.

### 3.3 Puls – modern

Tiefe statt Linien: Karten ohne Rand mit weichem, zweistufigem Schatten. Im Dunkelmodus kommt ein Lichtsaum oben dazu (`inset 0 1px 0 oklch(1 0 0 / .06)`). Große Radien (20 px Karten, 28 px Sheets, Pillen-Knöpfe). Die Tab-Leiste ist aus Glas (`backdrop-filter: blur(18px)`, 80 % Karte), der aktive Tab hat eine getönte Pille. Überschriften in Inter 750 mit negativer Laufweite. Zahlen sehr groß und eng (Inter 800, −0,045 em; Timer 76, Pause 48, KPI 38 px). Kennzahl-Kacheln sind getönte Flächen (`--primary-soft`, ohne Rand, Icon in `--primary-ink`). Abschnittstitel ohne Kachel: Icon 26 px frei in `--icon` vor 25-px-Schrift. Standardakzent *Violett* `oklch(0.55 0.23 290)` mit weißer Schrift, Hinweise *Türkis*. Verläufe nur dekorativ (Fortschrittsringe), **nie unter Text**, weil der Kontrast sonst nicht über die ganze Fläche gesichert ist.

### 3.4 Klar – schlicht

Schwarz-Weiß mit einer Hinweisfarbe. Der Akzent ist *Tinte*: hell fast schwarz `oklch(0.25 0.02 260)`, dunkel fast weiß `oklch(0.93 0.01 260)`. Knöpfe, Schalter und aktive Zustände bleiben dadurch neutral. *Blau* markiert nur Hinweise, Links in Fließtext und die Diagramm-Hauptreihe. Haarlinien (1 px `--border`) gliedern, Abschnittstitel haben eine Linie darunter. Icons stehen ohne Kachel (Abschnittstitel in Schriftfarbe, KindIcon frei), Hinweis-Callouts und Kennzahl-Kacheln sind nicht getönt (`--muted` bzw. Karte mit Haarlinie). Zahlen Inter 600 (Timer 60, Pause 36, KPI 26 px). Keine Schatten, Radius 12 px. Klar eignet sich für alle, die die App möglichst unauffällig wollen, und ist am nächsten an iOS-Systemoptik.

### 3.5 Modus

- Wahl „**Automatisch (System)** | Hell | Dunkel“, Vorgabe Automatisch. Automatisch folgt `prefers-color-scheme` live, auch während die App offen ist.
- Der Modus gehört dem Gerät, nicht dem Konto (Kapitel 15.5).
- Die Theme-Farbe der Browserleiste (`theme-color`) folgt Theme und aufgelöstem Modus (Tabelle 4.3).

---

## 4. Farben und Tokens

### 4.1 Ebenen

1. **Rohwerte** (nur in `themes.mjs`): neutrale Flächen je Theme × Modus, Paletten, feste Semantikfarben.
2. **Semantische Tokens** (Komponenten benutzen nur diese): Flächen, Text, Linien, Rollen. Jede Rolle ist ein **Vierer**: Fläche (`--x`), Schrift auf der Fläche (`--on-x`), Text/Icon in der Farbe (`--x-ink`), getönte Fläche (`--x-soft`). Der Grund: Eine einzelne Farbe kann nicht zugleich Fläche gegen den Hintergrund (≥ 3 : 1), Schriftgrund (≥ 4,5 : 1 für die Schrift darauf) und Textfarbe (≥ 4,5 : 1 gegen alle Flächen) sein. Heute scheitert `--acc` genau daran (Kapitel 15.1).
3. **Komponenten-Tokens** je Theme: Schrift, Form, Überschriften, Tab-Leiste, Knöpfe (Tabelle 4.5). Sie verweisen nur auf Ebene 2.

| Gruppe | Tokens | Regel |
|---|---|---|
| Flächen | `--background`, `--card`, `--surface-raised` (Sheets, Popover), `--muted` (Segment-Grund, Kacheln), `--overlay` | Hintergrund nicht frei wählbar |
| Text | `--foreground` (≥ 7 : 1), `--heading`, `--muted-foreground` (≥ 4,5 : 1 auf allen Flächen und getönten Flächen) | |
| Linien | `--border` (dekorativ, darf < 3 : 1), `--control-border` (Rahmen von Eingaben, Schalter aus, ≥ 3 : 1), `--ring` (Fokus, ≥ 3 : 1, fest) | |
| Akzent | `--primary`, `--primary-foreground`, `--primary-ink`, `--primary-soft` | wählbar |
| Hinweise | `--info`, `--on-info`, `--info-ink`, `--info-soft` | wählbar, „wie Akzent“ möglich |
| Icons | `--icon-bg`, `--on-icon`, `--icon` (≥ 3 : 1), `--icon-soft` | wählbar, Vorgabe „wie Akzent“ |
| Erfolg | `--success`, `--on-success`, `--success-ink`, `--success-soft` | fest |
| Fehler/Löschen | `--destructive`, `--destructive-foreground`, `--destructive-ink`, `--destructive-soft` | fest |
| Warnung | `--warning`, `--on-warning`, `--warning-ink`, `--warning-soft` | fest, **neu** |
| Bestwert | `--record`, `--on-record`, `--record-ink`, `--record-soft` | fest (Gold), **neu** |
| Puls-Zonen | `--zone-below` (blau), `--zone-in` (= Erfolg), `--zone-above` (= Warnung) | fest, **neu** |
| Diagramme | `--chart-1 … 5` (≥ 3 : 1), `--on-chart-1 … 5`, `--chart-grid`, `--chart-trend`; Supersatz-Gruppen `--group-a … d` | Reihe 1 wählbar |
| Altnamen | `--bg --ink --mute --line --soft --acc --sup --disp --on-color --c-line --c-z2 --c-warm` | nur Übergang (Kapitel 15.4) |

### 4.2 Warum Erfolg, Fehler und Warnung fest bleiben

- Sie tragen Bedeutung (erledigter Satz, Löschen, Fehlermeldung, Schulter-Warnung, „Meiden“). Diese Bedeutung muss in jedem Theme gleich lesbar sein.
- Ein frei wählbares Rot als Akzent würde „Starten“ und „Löschen“ verwechselbar machen. Ein grüner Akzent würde „erledigt“ entwerten. Deshalb warnt die Farbwahl bei ΔE_OK < 0,08 zu Erfolg oder Fehler. Die kuratierten Paletten halten diesen Abstand selbst ein (in beiden Modi, Test); die Warnung betrifft nur „Eigene Farbe“.
- Rot und Grün sind bei Rot-Grün-Sehschwäche heikel. Die festen Werte sind geprüft und erscheinen **immer mit Lucide-Icon** (circle-check, triangle-alert, trash-2), nie nur als Farbe (SC 1.4.1).
- Der Fokusring (`--ring`) bleibt ebenfalls fest. Er ist von `--info` getrennt (heute gekoppelt), damit eine Hinweisfarbe den Fokus nicht unsichtbar machen kann.

### 4.3 Theme-Farbe (Browserleiste) und Manifest

| Theme | hell | dunkel |
|---|---|---|
| Studio | `#fcfcfc` | `#141413` |
| Puls | `#f6f6fb` | `#0c0d19` |
| Klar | `#f7f8fa` | `#0f1112` |

Das Manifest bleibt statisch: `theme_color` = `background_color` = Studio dunkel `#141413` (Studio ist Standard, 18.2), weil das Manifest keine Modi kennt. Zur Laufzeit setzt das Startskript eine einzelne `<meta name="theme-color">` aus dieser Tabelle.

### 4.4 Prüfergebnis (alle Palettenfarben in allen Rollen, 6 Kombinationen)

```
Studio light  Text ≥ 4.54  Schrift auf Fläche ≥ 4.80  Fläche/Hintergrund ≥ 3.04  Icons ≥ 3.04  Diagramme ≥ 3.05  Rahmen/Fokus ≥ 3.83  Abstand zu Erfolg/Fehler ΔE_OK ≥ 0.092  Akzent zu Warnung/Bestwert ≥ 0.054
Studio dark   Text ≥ 4.54  Schrift auf Fläche ≥ 5.07  Fläche/Hintergrund ≥ 3.04  Icons ≥ 3.05  Diagramme ≥ 3.05  Rahmen/Fokus ≥ 3.36  Abstand zu Erfolg/Fehler ΔE_OK ≥ 0.137  Akzent zu Warnung/Bestwert ≥ 0.091
Puls   light  Text ≥ 4.54  Schrift auf Fläche ≥ 4.75  Fläche/Hintergrund ≥ 3.04  Icons ≥ 3.04  Diagramme ≥ 3.04  Rahmen/Fokus ≥ 3.39  Abstand zu Erfolg/Fehler ΔE_OK ≥ 0.082  Akzent zu Warnung/Bestwert ≥ 0.356
Puls   dark   Text ≥ 4.54  Schrift auf Fläche ≥ 4.80  Fläche/Hintergrund ≥ 3.05  Icons ≥ 3.05  Diagramme ≥ 3.05  Rahmen/Fokus ≥ 3.54  Abstand zu Erfolg/Fehler ΔE_OK ≥ 0.139  Akzent zu Warnung/Bestwert ≥ 0.423
Klar   light  Text ≥ 4.54  Schrift auf Fläche ≥ 4.57  Fläche/Hintergrund ≥ 3.04  Icons ≥ 3.04  Diagramme ≥ 3.05  Rahmen/Fokus ≥ 3.44  Abstand zu Erfolg/Fehler ΔE_OK ≥ 0.137  Akzent zu Warnung/Bestwert ≥ 0.415
Klar   dark   Text ≥ 4.54  Schrift auf Fläche ≥ 4.57  Fläche/Hintergrund ≥ 3.04  Icons ≥ 3.04  Diagramme ≥ 3.05  Rahmen/Fokus ≥ 3.49  Abstand zu Erfolg/Fehler ΔE_OK ≥ 0.137  Akzent zu Warnung/Bestwert ≥ 0.192
Eigene Farbe: 5400 Fälle, schlechtester Kontrast Text 4.54, Schrift auf Fläche 4.50, Fläche/Hintergrund 3.30
```

Geprüft wird jede Textfarbe (`--foreground`, `--muted-foreground`, alle `--*-ink`) auf jeder Fläche, die getönten Flächen **aller** Rollen eingeschlossen (Kreuzpaare, z. B. `--primary-ink` als Link in einem Hinweis-Callout auf `--info-soft`). `--icon` und Diagrammfarben brauchen dabei ≥ 3 : 1. Farbflächen (`--primary`, `--info`, `--icon-bg`) müssen ≥ 3 : 1 gegen **alle** Flächen erreichen: Hintergrund, Karte, `--muted`, Sheet und alle getönten Flächen. Dazu kommt der Abstand jeder Palettenfarbe zu Erfolg und Fehler (ΔE_OK ≥ 0,08) und zu Warnung und Bestwert (ΔE_OK ≥ 0,05), in jeder Rolle. Bei Studio prüft der Test zusätzlich die Kante der Umkehrflächen (dunkle Karte bzw. Kachel gegen die hellen Flächen ≥ 3 : 1). Regel zusätzlich: In einem getönten Callout stehen Links und Ghost-Knöpfe in der Ink-Farbe des Callouts (Hinweis `--info-ink`), bei Warnung, Fehler und Erfolg in `--foreground`.

Mindestwerte: Text ≥ 4,5 : 1 (SC 1.4.3). Schrift auf Farbflächen ≥ 4,5 : 1. Flächen von Bedienelementen gegen den Hintergrund, Icons, Diagrammlinien, Rahmen und Fokus ≥ 3 : 1 (SC 1.4.11). Die Ausnahme „`--success` hell“ aus `themeColor.test.js` entfällt.

### 4.5 Tokens je Theme

Werte im Format `oklch(L C H)`, dazu das sRGB-Hex. Hex-Werte sind nur für `theme-color`, App-Icon und Favicon sowie Swift (Live-Aktivität) gedacht. CSS nutzt OKLCH.


#### Studio – Farb-Tokens (Vorgabe: Akzent orange, Hinweise graphit, Icons wie Akzent, Diagramme orange)

| Token | Hell OKLCH | Hell Hex | Dunkel OKLCH | Dunkel Hex |
|---|---|---|---|---|
| `--background` | oklch(0.99 0 0) | #fcfcfc | oklch(0.191 0.002 106.5) | #141413 |
| `--surface-raised` | oklch(1 0 0) | #ffffff | oklch(0.33 0.002 106.5) | #353534 |
| `--card` | oklch(1 0 0) | #ffffff | oklch(0.3 0.002 106.5) | #2e2e2d |
| `--muted` | oklch(0.97 0 0) | #f5f5f5 | oklch(0.355 0.002 106.5) | #3c3c3b |
| `--foreground` | oklch(0.409 0.002 106.5) | #4a4a49 | oklch(0.975 0 0) | #f7f7f7 |
| `--heading` | oklch(0.409 0.002 106.5) | #4a4a49 | oklch(0.975 0 0) | #f7f7f7 |
| `--muted-foreground` | oklch(0.515 0 0) | #676767 | oklch(0.84 0.003 106.5) | #cbcbc8 |
| `--border` | oklch(0.906 0.004 106.5) | #e0e0dd | oklch(0.409 0.002 106.5) | #4a4a49 |
| `--control-border` | oklch(0.6 0.002 106.5) | #80807f | oklch(0.62 0.003 106.5) | #868684 |
| `--ring` | oklch(0.6 0.19 262) | #3c79f0 | oklch(0.6 0.19 262) | #3c79f0 |
| `--primary` | oklch(0.642 0.169 50) | #da6703 | oklch(0.72 0.168 60) | #ef8604 |
| `--primary-foreground` | oklch(0.2 0.002 106.5) | #161615 | oklch(0.191 0.002 106.5) | #141413 |
| `--primary-ink` | oklch(0.542 0.143 50) | #ae5001 | oklch(0.744 0.168 60) | #f78e1b |
| `--primary-soft` | oklch(0.95 0.027 50) | #feeadf | oklch(0.355 0.058 60) | #52341a |
| `--info` | oklch(0.409 0.002 106.5) | #4a4a49 | oklch(0.86 0.003 106.5) | #d1d1cf |
| `--on-info` | oklch(0.99 0 0) | #fcfcfc | oklch(0.191 0.002 106.5) | #141413 |
| `--info-ink` | oklch(0.409 0.002 106.5) | #4a4a49 | oklch(0.86 0.003 106.5) | #d1d1cf |
| `--info-soft` | oklch(0.95 0 106.5) | #eeeeee | oklch(0.355 0.001 106.5) | #3c3c3b |
| `--icon-bg` | oklch(0.642 0.169 50) | #da6703 | oklch(0.72 0.168 60) | #ef8604 |
| `--on-icon` | oklch(0.2 0.002 106.5) | #161615 | oklch(0.191 0.002 106.5) | #141413 |
| `--icon` | oklch(0.642 0.169 50) | #da6703 | oklch(0.72 0.168 60) | #ef8604 |
| `--icon-soft` | oklch(0.95 0.027 50) | #feeadf | oklch(0.355 0.058 60) | #52341a |
| `--success` | oklch(0.609 0.16 150) | #199c4b | oklch(0.62 0.16 150) | #20a04e |
| `--on-success` | oklch(0.2 0.002 106.5) | #161615 | oklch(0.191 0.002 106.5) | #141413 |
| `--success-ink` | oklch(0.514 0.141 150) | #027c37 | oklch(0.714 0.16 150) | #48be6a |
| `--success-soft` | oklch(0.95 0.04 150) | #dcf7e1 | oklch(0.355 0.056 150) | #25442c |
| `--destructive` | oklch(0.6 0.21 27) | #e23532 | oklch(0.651 0.21 27) | #f54942 |
| `--destructive-foreground` | oklch(0 0 0) | #000000 | oklch(0.191 0.002 106.5) | #141413 |
| `--destructive-ink` | oklch(0.554 0.21 27) | #d21f23 | oklch(0.749 0.151 27) | #ff8478 |
| `--destructive-soft` | oklch(0.95 0.024 27) | #fee9e6 | oklch(0.355 0.06 27) | #572f2a |
| `--warning` | oklch(0.635 0.14 66.8) | #c27702 | oklch(0.8 0.16 75) | #f9ad26 |
| `--on-warning` | oklch(0.2 0.002 106.5) | #161615 | oklch(0.191 0.002 106.5) | #141413 |
| `--warning-ink` | oklch(0.537 0.123 61.9) | #9f5a02 | oklch(0.8 0.16 75) | #f9ad26 |
| `--warning-soft` | oklch(0.95 0.034 66.8) | #ffebd7 | oklch(0.355 0.056 75) | #4d3717 |
| `--record` | oklch(0.634 0.137 69.4) | #bf7904 | oklch(0.84 0.16 90) | #f3c530 |
| `--on-record` | oklch(0.2 0.002 106.5) | #161615 | oklch(0.191 0.002 106.5) | #141413 |
| `--record-ink` | oklch(0.538 0.126 60) | #a25900 | oklch(0.84 0.16 90) | #f3c530 |
| `--record-soft` | oklch(0.95 0.034 69.4) | #feebd7 | oklch(0.355 0.056 90) | #473a16 |
| `--zone-below` | oklch(0.525 0.12 240) | #0172a8 | oklch(0.727 0.14 240) | #42b1f5 |
| `--zone-in` | oklch(0.514 0.141 150) | #027c37 | oklch(0.714 0.16 150) | #48be6a |
| `--zone-above` | oklch(0.537 0.123 61.9) | #9f5a02 | oklch(0.8 0.16 75) | #f9ad26 |
| `--chart-1` | oklch(0.659 0.174 50) | #e26a01 | oklch(0.72 0.168 60) | #ef8604 |
| `--on-chart-1` | oklch(0.2 0.002 106.5) | #161615 | oklch(0.191 0.002 106.5) | #141413 |
| `--chart-2` | oklch(0.409 0.002 106.5) | #4a4a49 | oklch(0.86 0.003 106.5) | #d1d1cf |
| `--on-chart-2` | oklch(0.99 0 0) | #fcfcfc | oklch(0.191 0.002 106.5) | #141413 |
| `--chart-3` | oklch(0.634 0.117 222) | #0199bd | oklch(0.75 0.138 222) | #05c0ec |
| `--on-chart-3` | oklch(0.2 0.002 106.5) | #161615 | oklch(0.191 0.002 106.5) | #141413 |
| `--chart-4` | oklch(0.65 0.25 350) | #f32aa4 | oklch(0.654 0.25 350) | #f52ca5 |
| `--on-chart-4` | oklch(0.2 0.002 106.5) | #161615 | oklch(0.191 0.002 106.5) | #141413 |
| `--chart-5` | oklch(0.55 0.2 265) | #3665e4 | oklch(0.629 0.198 265) | #4c7fff |
| `--on-chart-5` | oklch(0.99 0 0) | #fcfcfc | oklch(0.191 0.002 106.5) | #141413 |
| `--overlay` | oklch(0.15 0.01 250 / 0.42) | – | oklch(0 0 0 / 0.62) | – |

#### Puls – Farb-Tokens (Vorgabe: Akzent violett, Hinweise tuerkis, Icons wie Akzent, Diagramme violett)

| Token | Hell OKLCH | Hell Hex | Dunkel OKLCH | Dunkel Hex |
|---|---|---|---|---|
| `--background` | oklch(0.975 0.006 280) | #f6f6fb | oklch(0.165 0.025 280) | #0c0d19 |
| `--surface-raised` | oklch(1 0 0) | #ffffff | oklch(0.245 0.032 280) | #1d1f30 |
| `--card` | oklch(1 0 0) | #ffffff | oklch(0.215 0.03 280) | #171827 |
| `--muted` | oklch(0.95 0.01 280) | #edeef5 | oklch(0.27 0.032 280) | #232536 |
| `--foreground` | oklch(0.2 0.03 280) | #131423 | oklch(0.965 0.008 280) | #f2f3f9 |
| `--heading` | oklch(0.2 0.03 280) | #131423 | oklch(0.965 0.008 280) | #f2f3f9 |
| `--muted-foreground` | oklch(0.48 0.03 280) | #5a5c6f | oklch(0.77 0.025 280) | #b1b3c4 |
| `--border` | oklch(0.91 0.012 280) | #dfe1e9 | oklch(0.31 0.03 280) | #2d2f3f |
| `--control-border` | oklch(0.62 0.03 280) | #828598 | oklch(0.546 0.03 280) | #6d6f82 |
| `--ring` | oklch(0.62 0.17 250) | #1289e7 | oklch(0.62 0.17 250) | #1289e7 |
| `--primary` | oklch(0.55 0.23 290) | #7748eb | oklch(0.599 0.23 290) | #8459fc |
| `--primary-foreground` | oklch(0.99 0 0) | #fcfcfc | oklch(0 0 0) | #000000 |
| `--primary-ink` | oklch(0.55 0.23 290) | #7748eb | oklch(0.69 0.176 290) | #9c84ff |
| `--primary-soft` | oklch(0.95 0.025 290) | #eeecff | oklch(0.3 0.06 290) | #2e284a |
| `--info` | oklch(0.614 0.105 190) | #079892 | oklch(0.78 0.13 190) | #21d1ca |
| `--on-info` | oklch(0.2 0.03 280) | #131423 | oklch(0.165 0.025 280) | #0c0d19 |
| `--info-ink` | oklch(0.518 0.089 190) | #027874 | oklch(0.78 0.13 190) | #21d1ca |
| `--info-soft` | oklch(0.95 0.026 190) | #dcf4f2 | oklch(0.3 0.045 190) | #0b3533 |
| `--icon-bg` | oklch(0.55 0.23 290) | #7748eb | oklch(0.599 0.23 290) | #8459fc |
| `--on-icon` | oklch(0.99 0 0) | #fcfcfc | oklch(0 0 0) | #000000 |
| `--icon` | oklch(0.55 0.23 290) | #7748eb | oklch(0.599 0.23 290) | #8459fc |
| `--icon-soft` | oklch(0.95 0.025 290) | #eeecff | oklch(0.3 0.06 290) | #2e284a |
| `--success` | oklch(0.609 0.16 150) | #199c4b | oklch(0.62 0.16 150) | #20a04e |
| `--on-success` | oklch(0.2 0.03 280) | #131423 | oklch(0.165 0.025 280) | #0c0d19 |
| `--success-ink` | oklch(0.514 0.141 150) | #027c37 | oklch(0.658 0.16 150) | #32ac5a |
| `--success-soft` | oklch(0.95 0.04 150) | #dcf7e1 | oklch(0.3 0.056 150) | #17361e |
| `--destructive` | oklch(0.6 0.21 27) | #e23532 | oklch(0.6 0.21 27) | #e23532 |
| `--destructive-foreground` | oklch(0 0 0) | #000000 | oklch(0 0 0) | #000000 |
| `--destructive-ink` | oklch(0.554 0.21 27) | #d21f23 | oklch(0.698 0.193 27) | #ff6258 |
| `--destructive-soft` | oklch(0.95 0.024 27) | #fee9e6 | oklch(0.3 0.06 27) | #47211d |
| `--warning` | oklch(0.635 0.14 66.8) | #c27702 | oklch(0.8 0.16 75) | #f9ad26 |
| `--on-warning` | oklch(0.2 0.03 280) | #131423 | oklch(0.165 0.025 280) | #0c0d19 |
| `--warning-ink` | oklch(0.537 0.123 61.9) | #9f5a02 | oklch(0.8 0.16 75) | #f9ad26 |
| `--warning-soft` | oklch(0.95 0.034 66.8) | #ffebd7 | oklch(0.3 0.056 75) | #3e2907 |
| `--record` | oklch(0.634 0.137 69.4) | #bf7904 | oklch(0.84 0.16 90) | #f3c530 |
| `--on-record` | oklch(0.2 0.03 280) | #131423 | oklch(0.165 0.025 280) | #0c0d19 |
| `--record-ink` | oklch(0.538 0.126 60) | #a25900 | oklch(0.84 0.16 90) | #f3c530 |
| `--record-soft` | oklch(0.95 0.034 69.4) | #feebd7 | oklch(0.3 0.056 90) | #392c06 |
| `--zone-below` | oklch(0.525 0.12 240) | #0172a8 | oklch(0.671 0.14 240) | #2a9fe2 |
| `--zone-in` | oklch(0.514 0.141 150) | #027c37 | oklch(0.658 0.16 150) | #32ac5a |
| `--zone-above` | oklch(0.537 0.123 61.9) | #9f5a02 | oklch(0.8 0.16 75) | #f9ad26 |
| `--chart-1` | oklch(0.55 0.23 290) | #7748eb | oklch(0.569 0.23 290) | #7c4ef1 |
| `--on-chart-1` | oklch(0.99 0 0) | #fcfcfc | oklch(0.99 0 0) | #fcfcfc |
| `--chart-2` | oklch(0.644 0.16 42) | #db6634 | oklch(0.72 0.16 42) | #f57e4d |
| `--on-chart-2` | oklch(0.2 0.03 280) | #131423 | oklch(0.165 0.025 280) | #0c0d19 |
| `--chart-3` | oklch(0.615 0.106 190) | #019993 | oklch(0.78 0.13 190) | #21d1ca |
| `--on-chart-3` | oklch(0.2 0.03 280) | #131423 | oklch(0.165 0.025 280) | #0c0d19 |
| `--chart-4` | oklch(0.621 0.142 116) | #839000 | oklch(0.88 0.19 116) | #d2e62e |
| `--on-chart-4` | oklch(0.2 0.03 280) | #131423 | oklch(0.165 0.025 280) | #0c0d19 |
| `--chart-5` | oklch(0.626 0.157 245) | #028edf | oklch(0.65 0.163 245) | #0396eb |
| `--on-chart-5` | oklch(0.2 0.03 280) | #131423 | oklch(0.165 0.025 280) | #0c0d19 |
| `--overlay` | oklch(0.15 0.01 250 / 0.42) | – | oklch(0 0 0 / 0.62) | – |

#### Klar – Farb-Tokens (Vorgabe: Akzent tinte, Hinweise blau, Icons wie Akzent, Diagramme blau)

| Token | Hell OKLCH | Hell Hex | Dunkel OKLCH | Dunkel Hex |
|---|---|---|---|---|
| `--background` | oklch(0.98 0.002 250) | #f7f8fa | oklch(0.175 0.003 250) | #0f1112 |
| `--surface-raised` | oklch(1 0 0) | #ffffff | oklch(0.24 0.005 250) | #1d1f22 |
| `--card` | oklch(1 0 0) | #ffffff | oklch(0.215 0.004 250) | #181a1b |
| `--muted` | oklch(0.955 0.003 250) | #eff0f2 | oklch(0.265 0.005 250) | #232528 |
| `--foreground` | oklch(0.21 0.006 250) | #16191b | oklch(0.955 0.003 250) | #eff0f2 |
| `--heading` | oklch(0.21 0.006 250) | #16191b | oklch(0.955 0.003 250) | #eff0f2 |
| `--muted-foreground` | oklch(0.47 0.01 250) | #575b60 | oklch(0.75 0.008 250) | #aaaeb3 |
| `--border` | oklch(0.9 0.004 250) | #dcdee0 | oklch(0.3 0.005 250) | #2c2e30 |
| `--control-border` | oklch(0.62 0.008 250) | #83878b | oklch(0.542 0.008 250) | #6c7074 |
| `--ring` | oklch(0.58 0.18 258) | #2a76e2 | oklch(0.58 0.18 258) | #2a76e2 |
| `--primary` | oklch(0.25 0.02 260) | #1c222b | oklch(0.93 0.01 260) | #e4e8ef |
| `--primary-foreground` | oklch(0.99 0 0) | #fcfcfc | oklch(0.175 0.003 250) | #0f1112 |
| `--primary-ink` | oklch(0.25 0.02 260) | #1c222b | oklch(0.93 0.01 260) | #e4e8ef |
| `--primary-soft` | oklch(0.95 0.005 260) | #eceff2 | oklch(0.29 0.003 260) | #2a2b2d |
| `--info` | oklch(0.56 0.16 255) | #2474cf | oklch(0.568 0.16 255) | #2776d2 |
| `--on-info` | oklch(0.99 0 0) | #fcfcfc | oklch(0 0 0) | #000000 |
| `--info-ink` | oklch(0.532 0.16 255) | #196bc6 | oklch(0.668 0.16 255) | #4996f4 |
| `--info-soft` | oklch(0.95 0.024 255) | #e4f0ff | oklch(0.29 0.056 255) | #172c47 |
| `--icon-bg` | oklch(0.25 0.02 260) | #1c222b | oklch(0.93 0.01 260) | #e4e8ef |
| `--on-icon` | oklch(0.99 0 0) | #fcfcfc | oklch(0.175 0.003 250) | #0f1112 |
| `--icon` | oklch(0.25 0.02 260) | #1c222b | oklch(0.93 0.01 260) | #e4e8ef |
| `--icon-soft` | oklch(0.95 0.005 260) | #eceff2 | oklch(0.29 0.003 260) | #2a2b2d |
| `--success` | oklch(0.609 0.16 150) | #199c4b | oklch(0.62 0.16 150) | #20a04e |
| `--on-success` | oklch(0.21 0.006 250) | #16191b | oklch(0.175 0.003 250) | #0f1112 |
| `--success-ink` | oklch(0.514 0.141 150) | #027c37 | oklch(0.649 0.16 150) | #2ea957 |
| `--success-soft` | oklch(0.95 0.04 150) | #dcf7e1 | oklch(0.29 0.056 150) | #14331c |
| `--destructive` | oklch(0.6 0.21 27) | #e23532 | oklch(0.6 0.21 27) | #e23532 |
| `--destructive-foreground` | oklch(0 0 0) | #000000 | oklch(0 0 0) | #000000 |
| `--destructive-ink` | oklch(0.554 0.21 27) | #d21f23 | oklch(0.69 0.2 27) | #ff5c53 |
| `--destructive-soft` | oklch(0.95 0.024 27) | #fee9e6 | oklch(0.29 0.06 27) | #451e1b |
| `--warning` | oklch(0.635 0.14 66.8) | #c27702 | oklch(0.8 0.16 75) | #f9ad26 |
| `--on-warning` | oklch(0.21 0.006 250) | #16191b | oklch(0.175 0.003 250) | #0f1112 |
| `--warning-ink` | oklch(0.537 0.123 61.9) | #9f5a02 | oklch(0.8 0.16 75) | #f9ad26 |
| `--warning-soft` | oklch(0.95 0.034 66.8) | #ffebd7 | oklch(0.29 0.056 75) | #3b2705 |
| `--record` | oklch(0.634 0.137 69.4) | #bf7904 | oklch(0.84 0.16 90) | #f3c530 |
| `--on-record` | oklch(0.21 0.006 250) | #16191b | oklch(0.175 0.003 250) | #0f1112 |
| `--record-ink` | oklch(0.538 0.126 60) | #a25900 | oklch(0.84 0.16 90) | #f3c530 |
| `--record-soft` | oklch(0.95 0.034 69.4) | #feebd7 | oklch(0.29 0.056 90) | #362a03 |
| `--zone-below` | oklch(0.525 0.12 240) | #0172a8 | oklch(0.662 0.14 240) | #269cdf |
| `--zone-in` | oklch(0.514 0.141 150) | #027c37 | oklch(0.649 0.16 150) | #2ea957 |
| `--zone-above` | oklch(0.537 0.123 61.9) | #9f5a02 | oklch(0.8 0.16 75) | #f9ad26 |
| `--chart-1` | oklch(0.56 0.16 255) | #2474cf | oklch(0.56 0.16 255) | #2474cf |
| `--on-chart-1` | oklch(0.99 0 0) | #fcfcfc | oklch(0.99 0 0) | #fcfcfc |
| `--chart-2` | oklch(0.6 0.1 60) | #ac713e | oklch(0.6 0.1 60) | #ac713e |
| `--on-chart-2` | oklch(0 0 0) | #000000 | oklch(0.175 0.003 250) | #0f1112 |
| `--chart-3` | oklch(0.58 0.1 210) | #028a9b | oklch(0.58 0.1 210) | #028a9b |
| `--on-chart-3` | oklch(0 0 0) | #000000 | oklch(0.175 0.003 250) | #0f1112 |
| `--chart-4` | oklch(0.52 0.15 330) | #974391 | oklch(0.561 0.15 330) | #a44f9e |
| `--on-chart-4` | oklch(0.99 0 0) | #fcfcfc | oklch(0.99 0 0) | #fcfcfc |
| `--chart-5` | oklch(0.638 0.136 72.6) | #bd7c01 | oklch(0.75 0.14 80) | #dca331 |
| `--on-chart-5` | oklch(0.21 0.006 250) | #16191b | oklch(0.175 0.003 250) | #0f1112 |
| `--overlay` | oklch(0.15 0.01 250 / 0.42) | – | oklch(0 0 0 / 0.62) | – |

#### Paletten (gewählte Farbe als Akzent, übrige Rollen Vorgabe → abgeleitet je Modus: Fläche / Schrift darauf / Text in der Farbe)

Die Werte gelten mit den Vorgabefarben der übrigen Rollen (wie in den Token-Tabellen oben). Die Textfarbe hängt von allen getönten Flächen ab (5.2 Schritt 5) und kann sich mit anderen Rollenfarben um wenige Stufen verschieben.

| Theme | Farbe | Grundwert | Hell Fläche | Hell auf Fläche | Hell Text | Dunkel Fläche | Dunkel auf Fläche | Dunkel Text |
|---|---|---|---|---|---|---|---|---|
| Studio | Signalorange | oklch(0.72 0.18 50) / oklch(0.72 0.168 60) | #da6703 | #161615 | #ae5001 | #ef8604 | #141413 | #f78e1b |
| Studio | Graphit | oklch(0.409 0.002 106.5) / oklch(0.86 0.003 106.5) | #4a4a49 | #fcfcfc | #4a4a49 | #d1d1cf | #141413 | #d1d1cf |
| Studio | Blau | oklch(0.55 0.2 265) | #3665e4 | #fcfcfc | #3362e0 | #4f81ff | #141413 | #7fa6ff |
| Studio | Cyan | oklch(0.75 0.14 222) | #0194b6 | #161615 | #027591 | #05c0ec | #141413 | #05c0ec |
| Studio | Magenta | oklch(0.65 0.25 350) | #f32aa4 | #161615 | #cd0187 | #f72fa7 | #141413 | #ff7bbf |
| Studio | Limette | oklch(0.88 0.19 116) | #828f02 | #161615 | #677102 | #d2e62e | #141413 | #d2e62e |
| Puls | Violett | oklch(0.55 0.23 290) | #7748eb | #fcfcfc | #7748eb | #8459fc | #000000 | #9c84ff |
| Puls | Magenta | oklch(0.64 0.24 345) | #e833ad | #131423 | #ca0093 | #e833ad | #0c0d19 | #ff50c2 |
| Puls | Koralle | oklch(0.72 0.16 42) | #da6533 | #131423 | #b9470a | #f57e4d | #0c0d19 | #f57e4d |
| Puls | Limette | oklch(0.88 0.19 116) | #828f02 | #131423 | #677102 | #d2e62e | #0c0d19 | #d2e62e |
| Puls | Türkis | oklch(0.78 0.13 190) | #079892 | #131423 | #027874 | #21d1ca | #0c0d19 | #21d1ca |
| Puls | Azur | oklch(0.65 0.17 245) | #008edf | #131423 | #0270b1 | #0396eb | #0c0d19 | #199df3 |
| Puls | Gold | oklch(0.82 0.15 85) | #be7903 | #131423 | #a05a01 | #f0bb3b | #0c0d19 | #f0bb3b |
| Klar | Tinte | oklch(0.25 0.02 260) / oklch(0.93 0.01 260) | #1c222b | #fcfcfc | #1c222b | #e4e8ef | #0f1112 | #e4e8ef |
| Klar | Blau | oklch(0.56 0.16 255) | #2474cf | #fcfcfc | #196bc6 | #2776d2 | #000000 | #4996f4 |
| Klar | Petrol | oklch(0.58 0.1 210) | #028a9b | #000000 | #007785 | #028a9b | #0f1112 | #31a1b3 |
| Klar | Kupfer | oklch(0.6 0.1 60) | #ac713e | #000000 | #975e2a | #ac713e | #0f1112 | #c38754 |
| Klar | Pflaume | oklch(0.52 0.15 330) | #974391 | #fcfcfc | #974391 | #ac56a5 | #000000 | #cc75c5 |
| Klar | Ocker | oklch(0.75 0.14 80) | #bb7a02 | #16191b | #9b5d02 | #dca331 | #0f1112 | #dca331 |


#### Form-, Schrift- und Bewegungs-Tokens

Seit R4 (6. 12. 2026) gebaut, Quelle `web/scripts/tokens/themes.mjs` (`FORM.studio/puls/klar`, jedes Theme legt jeden Token fest; Test in `themeColor.test.js`). Die Werte für Puls und Klar folgen dem Entwurf, außer wo das Verschlanken-Konzept (N1–N15) später entschieden hat: Titeltreppe 24/18 px für alle Themes (N3–N5), keine Linie unter Abschnittstiteln (N4), Hauptaktion 48 px (N6), Kennzahlen nie auf der Akzenttönung (N7: getönt = gewählt). Bewusst abweichend von N1 (dort 12 px, Studio) und kleiner als der Entwurf (G): Kartenpolster 16/14 px statt 18/16, dazu Kennzahl `--num-md` 26/22 px und `--kpi-value-size` 22/20 px. Zeilen ohne gebauten Token (`--card-accent-edge`, `--tab-label-case`, `--num-stretch`, `--num-field-*`, `--kpi-radius`, `--kpi-label-icon`) sind weiter Entwurf für alle Themes; Protokoll `docs/protokoll/2026-12-06-redesign-r4.md`.

| Token | Studio | Puls | Klar |
|---|---|---|---|
| `--font-heading` | `'Archivo', 'Inter', system-ui, sans-serif` | `'Inter', system-ui, sans-serif` | `'Inter', system-ui, sans-serif` |
| `--font-display` | `'Archivo', 'Inter', system-ui, sans-serif` | `'Inter', system-ui, sans-serif` | `'Inter', system-ui, sans-serif` |
| `--heading-weight` | `800` | `750` | `650` |
| `--heading-case` | `uppercase` | `none` | `none` |
| `--heading-tracking` | `-0.01em` | `-0.025em` | `-0.015em` |
| `--heading-leading` | `1.05` | `1.08` | `1.15` |
| `--heading-stretch` | `112.5%` | `100%` | `100%` |
| `--title-stretch` | `112.5%` | `100%` | `100%` |
| `--page-title-size` | `24px` | `24px` | `24px` |
| `--page-title-sub-size` | `24px` | `24px` | `24px` |
| `--page-title-sub-stretch` | `100%` | `100%` | `100%` |
| `--section-title-size` | `18px` | `18px` | `18px` |
| `--card-title-size` | `18px` | `18px` | `17px` |
| `--card-title-font` | `var(--font-heading)` | `var(--font-sans)` | `var(--font-sans)` |
| `--card-title-weight` | `800` | `700` | `650` |
| `--card-title-case` | `uppercase` | `none` | `none` |
| `--card-title-tracking` | `0` | `-0.015em` | `-0.01em` |
| `--card-title-stretch` | `112.5%` | `100%` | `100%` |
| `--section-title-tile` | `20px` | `22px` | `20px` |
| `--section-title-tile-radius` | `0px` | `0px` | `0px` |
| `--section-title-tile-bg` | `transparent` | `transparent` | `transparent` |
| `--section-title-tile-fg` | `var(--icon)` | `var(--icon)` | `var(--foreground)` |
| `--section-title-line` | `0 solid transparent` | `0 solid transparent` | `0 solid transparent` |
| `--section-title-bar-w` | `0px` | `0px` | `0px` |
| `--section-title-bar-h` | `0px` | `0px` | `0px` |
| `--sheet-title-size` | `23px` | `24px` | `22px` |
| `--section-title-gap` | `8px` | `10px` | `8px` |
| `--section-title-pad` | `0px` | `0px` | `0px` |
| `--section-gap` | `24px` | `24px` | `24px` |
| `--section-head-gap` | `8px` | `8px` | `8px` |
| `--row-min` | `48px` | `48px` | `48px` |
| `--row-min-sub` | `52px` | `52px` | `52px` |
| `--num-md` | `22px` | `26px` | `22px` |
| `--day-size` | `34px` | `34px` | `34px` |
| `--radius` | `0px` | `1.25rem` | `0.75rem` |
| `--radius-control` | `2px` | `14px` | `10px` |
| `--radius-pill` | `0px` | `999px` | `8px` |
| `--btn-height` | `48px` | `48px` | `48px` |
| `--btn-font` | `700 15px/1.15 var(--font-sans)` | `650 16px/1.15 var(--font-sans)` | `600 16px/1.15 var(--font-sans)` |
| `--btn-case` | `uppercase` | `none` | `none` |
| `--btn-tracking` | `0.04em` | `-0.01em` | `0` |
| `--btn-radius` | `0px` | `999px` | `10px` |
| `--btn-secondary-border` | `1px` (N6, vorher 2 px) | `1px` | `1px` |
| `--btn-secondary-fg` | `var(--foreground)` (N6, vorher `--primary-ink`) | `var(--foreground)` | `var(--foreground)` |
| `--btn-secondary-line` | `var(--control-border)` | `var(--control-border)` | `var(--control-border)` |
| `--btn-secondary-font` | `600 15px/1.2 var(--font-sans)` | `600 16px/1.2 var(--font-sans)` | `600 16px/1.2 var(--font-sans)` |
| `--btn-secondary-height` | `44px` | `44px` | `44px` |
| `--control-h` | `44px` (N12) | `44px` | `44px` |
| `--control-h-lg` | `48px` (N12, Zeile mit Hauptaktion) | `48px` | `48px` |
| `--acc-row-min` | `60px` (N8) | `60px` | `60px` |
| `--acc-icon` | `20px` (N8) | `20px` | `20px` |
| `--acc-title-font` | `600 16px/1.25 var(--font-sans)` (N8) | `650 16px/1.25 var(--font-sans)` | `600 16px/1.25 var(--font-sans)` |
| `--acc-teaser-size` | `13px` (N8) | `13px` | `13px` |
| `--info-dot` | `22px` (N10) | `22px` | `22px` |
| `--info-dot-sm` | `20px` (N10) | `20px` | `20px` |
| `--info-dot-surface` | `var(--info-soft)` (N10) | `var(--info-soft)` | `var(--muted)` |
| `--tip-edge` | `4px` (N11) | `4px` | `3px` |
| `--tip-icon` | `32px` (N11) | `32px` | `32px` |
| `--kpi-label-font` | `600 12px/1.2 var(--font-sans)` (N13) | `600 12px/1.2 var(--font-sans)` | `600 12px/1.2 var(--font-sans)` |
| `--kpi-value-size` | `20px` (N13) | `22px` | `20px` |
| `--kpi-sub-size` | `13px` (N13) | `13px` | `13px` |
| `--card-border-width` | `1px` | `0px` | `1px` |
| `--card-radius` | `4px` | `20px` | `12px` |
| `--card-pad` | `12px` | `16px` | `14px` |
| `--card-accent-edge` | `0px` | `0px` | `0px` |
| `--card-hero-radius` | `20px` | `var(--card-radius)` | `var(--card-radius)` |
| `--hero-band-h` | `4px` | `0px` | `0px` |
| `--hero-band-rise` | `5.2%` | `0%` | `0%` |
| `--hero-band-clip` | `polygon(0 0, 100% 0, 100% 4px, 0 100%)` | `none` | `none` |
| `--chip-radius` | `0px` | `999px` | `8px` |
| `--sheet-radius` | `16px` | `28px` | `16px` |
| `--tabbar-bg` | `var(--glass)` | `var(--glass)` | `var(--glass)` |
| `--tabbar-blur` | `20px` | `18px` | `20px` |
| `--tabbar-border` | `1px solid var(--border)` | `0 solid transparent` | `1px solid var(--border)` |
| `--tab-fg` | `var(--muted-foreground)` | `var(--muted-foreground)` | `var(--muted-foreground)` |
| `--tab-active-fg` | `var(--foreground)` | `var(--primary-ink)` | `var(--foreground)` |
| `--tab-active-icon` | `var(--primary-ink)` | `var(--primary-ink)` | `var(--foreground)` |
| `--tab-pill-bg` | `transparent` | `var(--primary-soft)` | `transparent` |
| `--tab-pill-radius` | `0px` | `999px` | `10px` |
| `--tab-bar-h` | `3px` | `0px` | `0px` |
| `--tab-dot` | `0px` | `0px` | `5px` |
| `--tab-label-font` | `700 11px/1.1 var(--font-sans)` | `650 11px/1.1 var(--font-sans)` | `600 11px/1.1 var(--font-sans)` |
| `--tab-label-case` | `none` | `none` | `none` |
| `--tab-label-tracking` | `-0.01em` | `-0.01em` | `-0.01em` |
| `--press-scale` | `1` | `0.97` | `0.97` |
| `--press-shift` | `2px` | `0px` | `0px` |
| `--num-font` | `var(--font-display)` | `var(--font-display)` | `var(--font-display)` |
| `--num-weight` | `700` (R4, wie gebaut) | `800` | `600` |
| `--num-tracking` | `0` (R4, wie gebaut) | `-0.03em` | `-0.02em` |
| `--num-stretch` | `100%` | `100%` | `100%` |
| `--num-field-stretch` | `75%` | `100%` | `100%` |
| `--num-field-fit` | `0.41` | `0.32` | `0.32` |
| `--num-xl` | `52px` (R4, wie gebaut) | `56px` | `50px` |
| `--num-lg` | `32px` (R4, wie gebaut) | `36px` | `32px` |
| `--num-md` | `22px` (R4, wie gebaut) | `26px` | `22px` |
| `--kpi-bg` | `var(--card)` (R4, wie gebaut) | `var(--muted)` | `var(--card)` |
| `--kpi-border` | `var(--card-border-width)` (R4, wie gebaut) | `0px` | `var(--card-border-width)` |
| `--kpi-radius` | `0px` | `var(--card-radius)` | `var(--card-radius)` |
| `--kpi-label-icon` | `var(--icon)` | `var(--primary-ink)` | `var(--muted-foreground)` |
| `--kind-bg` | `var(--icon-bg)` | `var(--icon-soft)` | `transparent` |
| `--kind-fg` | `var(--on-icon)` | `var(--icon)` | `var(--foreground)` |
| `--kind-ausdauer-bg` | `var(--info)` | `var(--info-soft)` | `transparent` |
| `--kind-ausdauer-fg` | `var(--on-info)` | `var(--info-ink)` | `var(--info-ink)` |
| `--callout-info-bg` | `var(--info-soft)` | `var(--info-soft)` | `var(--muted)` |
| `--card-shadow` (hell / dunkel) | Lichtkante + weicher Schatten / Lichtsaum + Verlauf + tiefer Schatten (Werte in `SHADOW`) | `0 1px 2px var(--shadow-color), 0 8px 24px -10px var(--shadow-color)` / `inset 0 1px 0 oklch(1 0 0 / 0.06), 0 10px 28px -12px var(--shadow-color)` | leiser Schatten / Lichtsaum + Schatten (Werte in `SHADOW`) |

Revision 18. 12. 2026 (Wahl des Nutzers „Tiefe 3“, `animationen.md` 17): `--card-shadow` ist in allen Themes gesetzt (Lichtkante oben + weicher Schatten, Studio nicht mehr `none`); neu `--card-sheen`, `--page-light`, `--hero-shadow`, `--stage-opacity`; Studio und Klar haben eine Milchglas-Tab-Leiste. Werte in `SHADOW` (`themes.mjs`).


**Gemeinsam (alle Themes):**

| Token | Wert |
|---|---|
| `--font-sans` | `'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif` |
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` |
| `--ease-sheet` | `cubic-bezier(0.32, 0.72, 0, 1)` |
| `--dur-press` | `160ms` |
| `--dur-fast` | `150ms` |
| `--dur-base` | `200ms` |
| `--dur-panel-in` | `300ms` |
| `--dur-sheet` | `500ms` |
| `--dur-sheet-wide` | `200ms` |
| `--space-1` | `4px` |
| `--space-2` | `8px` |
| `--space-3` | `12px` |
| `--space-4` | `16px` |
| `--space-5` | `20px` |
| `--space-6` | `24px` |
| `--space-8` | `32px` |
| `--space-10` | `40px` |
| `--space-12` | `48px` |
| `--gutter` | `max(4vw, 16px)` |
| `--content-max` | `760px` |
| `--touch` | `44px` |
| `--tabbar-h` | `64px` |
| `--text-xs` | `12px` |
| `--text-sm` | `14px` |
| `--text-base` | `16px` |
| `--text-lg` | `18px` |
| `--text-xl` | `22px` |
| `--label-size` | `14px` |
| `--label-weight` | `600` |
| `--eyebrow-size` | `12px` |
| `--eyebrow-tracking` | `0.08em` |
| `--focus-width` | `3px` |
| `--focus-offset` | `2px` |


**Hinweise zur Ableitung:**
- Getönte Flächen (`--*-soft`): hell L 0,95 mit höchstens 25 % des Chromas (max. 0,04), dunkel L 0,29–0,30 mit höchstens 35 % (max. 0,06).
- Gelb- und Ockertöne (H 70–115) werden beim Abdunkeln bis zu 55° Richtung Bernstein gedreht, sonst wirken sie oliv. Deshalb sind `--warning` und `--record` im Hellmodus bernsteinfarben. Beide erscheinen immer mit ihrem Icon (Dreieck bzw. Pokal) und sind so unterscheidbar.

---

## 5. Eigene Farben

### 5.1 Was wählbar ist

| Rolle (Einstellungen) | Steuert | Vorgabe Studio / Puls / Klar |
|---|---|---|
| **Akzent** | `--primary*`: Primärknöpfe, Schalter an, aktiver Tab, Fortschritt, gewählte Chips, Hervorhebung der Heute-Karte, Links in Knopfform | Signalorange / Violett / Tinte |
| **Hinweise** | `--info*`: Tipp-Karte (Kante `--info`, Kategorie-Kachel `--info`/`--on-info`), Tipp-Zeile, Info-Callouts, Info-Knopf (Punkt `--info-soft`, „i“ `--info-ink`, offen `--info`/`--on-info`), Disclosure „info“, Ausdauer-KindIcon | Graphit / Türkis / Blau |
| **Icons** | `--icon*`: Icons der Abschnittstitel (Studio als Kachel, Puls frei; Klar in Schriftfarbe), Kraft-KindIcon, Icons in Kennzahl-Kacheln (Studio), Listen und Aktionslisten | wie Akzent |
| **Diagramme** | `--chart-1`: Hauptreihe (Zone 2, Verlauf je Übung), Supersatz A. Die Reihen 2–5 sind fest je Theme und tauschen automatisch, wenn sie Reihe 1 zu ähnlich sind (ΔE_OK < 0,08) | Signalorange / Violett / Blau |

Nicht wählbar sind Hintergründe, Text, Linien, Fokus, Erfolg, Fehler, Warnung, Bestwert und Puls-Zonen (Begründung 4.2).

**Palette je Theme (G):** Studio: Signalorange, Graphit, Blau, Cyan, Magenta, Limette · Puls: Violett, Magenta, Koralle, Limette, Türkis, Azur, Gold · Klar: Tinte, Blau, Petrol, Kupfer, Pflaume, Ocker. Kein Rot, keine Grüntöne: Rot würde „Starten“ wie „Löschen“ aussehen lassen, Limette ist Richtung Gelb verschoben (H 116) und Kupfer ersetzt Terrakotta. Jede Palettenfarbe hält in beiden Modi ΔE_OK ≥ 0,08 zu Erfolg und Fehler (Test). Für Studio gilt zusätzlich ΔE_OK ≥ 0,05 zu Warnung und Bestwert (Test, auch für den Standardakzent jedes Themes): Signalgelb und das alte Rotorange fielen deshalb heraus (Gelb lag am Bestwert-Gold), Stahl ist durch Graphit ersetzt (der Text- und Dunkelton aus R0). Graphit, Magenta und Signalorange stammen aus der Farbfamilie des Vorbild-Studios; Blau, Cyan und Limette ergänzen sie für Diagramme (G). Dazu kommt „**Eigene Farbe**“ über `<input type="color">` (iOS zeigt den nativen Farbwähler). Die abgeleiteten Werte je Modus stehen in der Palettentabelle in Kapitel 4.5.

Die Wahl gilt **je Theme** (entschieden 4. 12. 2026, 18.4). Wer zwischen Themes wechselt, behält pro Theme seine Farben (G, abweichend vom Technikbericht, der eine gemeinsame Wahl vorsah). Der Grund: Die Paletten unterscheiden sich, und „Tinte“ gibt es nur in Klar.

### 5.2 Algorithmus (in `web/src/lib/color.js`, gleich im Generator und im Browser)

Eingabe ist eine Palettenfarbe (OKLCH, bei „Tinte“/„Graphit“ je Modus ein eigener Wert) oder `#rrggbb` → OKLCH.

1. **Gamut:** Liegt die Farbe außerhalb von sRGB, sinkt das Chroma per Binärsuche, bis sie hineinpasst. L und H bleiben.
2. **Fläche** (`--primary`, `--info`, `--icon-bg`): Gegen `--background`, `--card`, `--muted`, `--surface-raised` und alle getönten Flächen muss sie ≥ 3 : 1 erreichen (da die Tönungen von den Flächen abhängen, rechnet `deriveRoles` so lange, bis sie feststehen, höchstens 6 Durchgänge). Sonst wird L in Richtung weg vom Hintergrund verschoben (hell: dunkler, dunkel: heller), mit der kleinsten nötigen Änderung (22 Schritte Binärsuche). Gelbtöne drehen dabei Richtung Bernstein.
3. **Schrift auf der Fläche** (`--on-*`): Zuerst kommen die bevorzugten Theme-Farben dran (hell: fast Weiß, dann die Textfarbe; dunkel: der dunkle Hintergrund, dann fast Weiß), sofern sie ≥ 4,5 : 1 erreichen. Sonst reines Weiß oder Schwarz, je nachdem was mehr Kontrast hat. Eines davon erreicht immer ≥ 4,58 : 1.
4. **Getönte Fläche** (`--*-soft`) aus Ton und Chroma der Fläche (Kapitel 4.5).
5. **Text in der Farbe** (`--*-ink`): wie Schritt 2, aber ≥ 4,5 : 1 gegen *alle* Flächen, auf denen Text steht (`--background`, `--card`, `--muted`, `--surface-raised` und die getönten Flächen **aller** Rollen, Nutzerrollen und feste). Dafür rechnet `deriveRoles` zwei Durchgänge: erst alle Flächen und getönten Flächen, dann alle Inks gegen alle getönten Flächen. Deshalb hängen auch die festen Inks (`--success-ink` …) von den Nutzerfarben ab und werden mit ihnen neu ausgegeben. Für `--icon` und Diagrammfarben reicht ≥ 3 : 1.
6. **Diagramme:** Reihe 1 wie Schritt 5 mit 3 : 1. Feste Reihen, die Reihe 1 zu ähnlich sind, werden ersetzt. Linien bleiben zusätzlich über Strichart, Punktform und Beschriftung unterscheidbar.
7. **Hinweise statt Sperre** (nur bei „Eigene Farbe“; die Palette ist schon passend abgelegt): Wurde die Fläche in L um mehr als 0,02 verschoben, steht in den Einstellungen „Für gute Lesbarkeit im Dunkelmodus heller angepasst“ mit beiden Farbfeldern. Liegt eine Rollenfarbe (Akzent, Hinweis, Icon, Diagramm) näher als ΔE_OK 0,08 an Erfolg oder Fehler, steht dort „Ähnlich wie die Farbe für Erledigt/Fehler – besser eine andere wählen“, näher als 0,05 an Warnung oder Bestwert „Ähnlich wie die Farbe für Warnung/Bestwert – besser eine andere wählen“ (Gegenprobe im Test: `#e6c200` löst den Hinweis in allen vier Rollen aus).

**Reserve:** Alle Ziele in Schritt 2, 5 und 6 gelten mit 0,04 Aufschlag (4,54 bzw. 3,04), weil CSS oklch auf drei Stellen und der Browser auf 8 Bit je Kanal rundet; gemessen am gerenderten Pixel bleibt so jeder Wert ≥ 4,50 bzw. ≥ 3,00.

**Formeln (WCAG 2.2):** OKLCH → OKLab (`a = C·cos H`, `b = C·sin H`) → lineares sRGB (Ottosson). Leuchtdichte `Y = 0,2126 R + 0,7152 G + 0,0722 B`, Kontrast `(Y₁ + 0,05)/(Y₂ + 0,05)`.

**Wo gerechnet wird:** Paletten zur Build-Zeit (Unit-Test prüft jede Farbe in jeder Rolle). Eigene Farben zur Laufzeit beim Wählen (gebaut R5: etwa 5 ms je Modus in Node; Swatches und `computeMode` gemerkt, daher beim Ziehen im Farbwähler etwa 12 ms je Frame (nur Swatches und Vorschau, höchstens einmal je Frame) und beim Übernehmen samt Hinweisen und Cache etwa 18 ms; gespeichert erst bei `change`; die Farbzeilen rendern erst bei offenem Akkordeon). Generator und Browser nutzen dieselbe Datei `web/src/lib/color.js` (`scripts/tokens/engine.mjs` reicht sie weiter; die Vorgaben ergeben byte-gleich `tokens.css`). Das Ergebnis wird für **beide** Modi als fertiger CSS-Text gespeichert (`tl-appearance-css`), damit das Startskript nichts rechnen muss und „Automatisch“ ohne JS-Rechnung umschaltet. Relative Farbsyntax `oklch(from …)` ist kein Ersatz: CSS kann keinen Kontrast messen, und Safari kann sie erst ab 18.

### 5.3 Bedienung (Einstellungen → Darstellung)

- Theme-Karten mit Mini-Vorschau (Kopf, Abschnittstitel, Knopf, Tab-Leiste) und Radio-Semantik (gebaut R4: `ThemePicker.svelte`, Vorschau über `--pv-<theme>-…` im gerade aufgelösten Modus, Pfeiltasten, Wechsel als Kreis wie der Modus).
- Segment „Automatisch | Hell | Dunkel“, je Feld Lucide-Icon 16 px über dem Text (`sun-moon`, `sun`, `moon`), Felder 52 px hoch, Schrift 14 px: So passt „Automatisch“ auch bei 360 px ins Feld. Der Hinweis darunter („gerade hell/dunkel“) mit `aria-live="polite"`.
- Vier Farbzeilen (gebaut R5: `ColorSettings.svelte`, `ColorRow.svelte`; Akzent, Hinweise, Icons, Diagramme). Jede Zeile zeigt Swatches (Kreis 32 px in 56-px-Ziel) mit Namen, bei Hinweisen und Icons zuerst „Wie Akzent“, am Ende „Eigene“. Darunter die Live-Vorschau: Knopf, Schalter, Hinweis-Box, Diagrammlinie in hell **und** dunkel nebeneinander, mit Kontrast-Badge (Lucide `circle-check` + „AA · 5,2 : 1“). Bei Bedarf folgt der Nachregel-Hinweis.
- „Zurücksetzen“ (nur aktiv, wenn etwas geändert ist) setzt die Farben des aktuellen Themes zurück, mit 5 s Rückgängig.
- Keine App-Icon-Wahl: ein App-Icon für alle Themes (18.5).

---

## 6. Typografie

### 6.1 Schriften

| Schrift | Lizenz | Schnitte | Verwendung |
|---|---|---|---|
| **Inter 4.001** | SIL OFL 1.1 | variabel, **100–900** (bisher als 400–600 deklariert; die Datei enthält schon die ganze Achse) | Fließtext überall. Überschriften und Zahlen in Puls (750) und Klar (650) |
| **Archivo 2.001** | SIL OFL 1.1 (ohne reservierten Namen) | Teil-Instanz: Gewicht 800, Breite 75–125 % | Studio: Überschriften, Kartentitel, Zahlen (Zahlenfelder 75 %) |

**Eine neue Schrift, nur für Studio.** Puls und Klar brauchen nur stärkere Inter-Gewichte, die in der vorhandenen Datei stecken. Studio braucht nach R0 eine *breite*, schwere Versal-Grotesk: das Vorbild-Studio setzt Annonce (kommerzielle Monotype-Webschrift, sehr breit), keine schmale Schrift – Barlow Condensed ging genau in die Gegenrichtung. Ersatz mit offener Lizenz ist **Archivo** (Omnibus-Type, Google Fonts): in R0 gegen den Bildausschnitt verglichen, kommt sie Annonce in Breite, Strichstärke, flachen Rundungen und dem kräftigen Q am nächsten (H-Dickte 1,01 em bei 125 %, Annonce 0,957 em); Anybody war zu breit, Unbounded zu rund, Krona One und Syncopate zu dünn. Die Breitenachse ersetzt zugleich die schmale Fassung (Tabs 75 %), `tnum` ist dabei.

**Laden:** Mit `fontTools.varLib.instancer` auf Gewicht 800 und Breite 75–125 % begrenzt, je eine woff2 für latin (36 KB) und latin-ext (34 KB) mit den Unicode-Bereichen von Google Fonts, `@font-face` mit `font-stretch: 75% 125%`. Barlow Condensed (2 × 2 Dateien) entfällt, der Service-Worker-Vorabcache bleibt damit etwa gleich groß. Weil die `font`-Kurzform `font-stretch` zurücksetzt, gibt es eigene Breiten-Tokens (`--heading-stretch`, `--title-stretch`, `--card-title-stretch`, `--num-stretch`). Selbst gehostet, Lizenztext `OFL-archivo.txt` daneben; im Musterbuch als base64 eingebettet, keine externen Anfragen. Fließtext bleibt Inter (das Vorbild nutzt Roboto; gleiche Funktion, ein Wechsel brächte nur Ladegewicht).

### 6.2 Skala

| Rolle | Studio | Puls | Klar | Zeilenhöhe | Verwendung |
|---|---|---|---|---|---|
| Seitentitel (`h1`) | Archivo 800 112,5 % VERSAL 24 px fest (Verschlanken N3) | Inter 750 24 px (N3, R4) | Inter 650 24 px (N3, R4) | 1,05 / 1,08 / 1,15 | je Seite einmal |
| Seitentitel Unterseite | Archivo 800 100 % VERSAL 24 px (fest, auch bei 360 px; `--page-title-sub-stretch` 100 %; N3) | Inter 750 24 px (R4) | Inter 650 24 px (R4) | 1,05 | neben dem Zurück-Knopf; Regel: ≥ 1,25 × Abschnittstitel |
| Abschnittstitel (`h2`) | Archivo 800 112,5 % VERSAL 18 px (N4) | Inter 750 18 px (N4, R4) | Inter 650 18 px (N4, R4) | 1,05 | immer mit Icon (Studio frei 20 px in `--icon` seit N4, Puls/Klar frei) |
| Sheet-Titel | 23 px | 24 px (R4) | 22 px (R4) | 1,1 | eigene Größe `--sheet-title-size` (seit N4 nicht mehr Abschnitt + 2 px) |
| Kartentitel (`h3`) | Archivo 800 112,5 % VERSAL 18 px | Inter 700 18 px | Inter 650 17 px | 1,15 | |
| Label | Inter 600 14 px | gleich | gleich | 1,3 | Felder, Kachelnamen |
| Fließtext | Inter 400 16 px | gleich | gleich | 1,55 | |
| Klein/Meta | Inter 400 14 px, `--muted-foreground` | gleich | gleich | 1,4 | |
| Überzeile (Eyebrow) | Inter 700 12 px VERSAL +0,08 em | gleich | gleich | 1,2 | Datum, „Heute · 16:00“ |
| Knopf (Hauptaktion) | Inter 700 15 px VERSAL +0,04 em | Inter 650 16 px | Inter 600 16 px | 1 | genau einer je Ansicht (N6) |
| Knopf (Nebenaktion, Textknopf) | Inter 600 15 px, Satzschrift | Inter 600 16 px | Inter 600 16 px | 1,2 | Rahmen 44 px bzw. ohne Rahmen (N6) |
| Tab-Beschriftung | Inter 700 11 px | Inter 650 11 px | Inter 600 11 px | 1,1 | fließend `clamp(10.3px, 2.92cqi, 11px)` an der Tab-Leiste (cqi = Leiste ohne Seitenabstand): 11 px ab 386 px, darunter 10,3 px |
| Zahl XL (Timer, Uhr) | Archivo 700 52 px (wie gebaut, R4) | Inter 800 56 px −0,03 em (R4) | Inter 600 50 px −0,02 em (R4) | 1 | tabellarisch |
| Zahl L (Pause, Kachel groß) | 32 px (R4) | 36 px (R4) | 32 px (R4) | 1 | |
| Zahl M (KPI) | 22 px (`--num-md`, N1) | 26 px (R4) | 22 px (R4) | 1 | Einheit 14 px daneben |

Regeln: Eingaben immer 16 px (kein iOS-Zoom), Höhe `--control-h` 44 px, in einer Zeile mit der Hauptaktion `--control-h-lg` 48 px; Felder und Knöpfe einer Zeile gleich hoch, an der Unterkante ausgerichtet, Einheit im Feld, Datumsfelder ohne WebKit-Innenmaße; ein Datum, das meist „heute“ ist, darf als Chip stehen (Verschlanken N12). Weniger als 12 px nur für Tab-Beschriftungen (fließend, 11 px; ab 360 px ≥ 10,3 px). Zahlen immer `font-variant-numeric: tabular-nums`, damit Timer nicht springen. Versalien nur bei Studio-Überschriften, der Hauptaktion (N6), Tabs und Überzeilen, nie im Fließtext oder an Nebenaktionen. Zeilenlänge höchstens 65 Zeichen. `text-wrap: balance` für Titel; Seiten- und Abschnittstitel zusätzlich `overflow-wrap: break-word` als Rückfall (nicht `anywhere`, das bricht Wörter schon, bevor eine Trennstelle greift), lange Komposita mit `&shy;`. Seitenkopf mit Aktion bricht um (`flex-wrap`), die Aktion rutscht unter den Titel. Container-Query-Einheiten (`cqi`) beziehen sich auf die Inhaltsspalte (`main`), nie auf Elemente mit fixierten Kindern (Tab-Leiste, Pausen-Panel). Studio: Seitentitel ≥ 1,25 × Abschnitt gilt auch bei 360 px (24 : 18 px, Verschlanken N3/N4). Gruppenbeschriftung (Stufe 3, `.tl-group-label`): Inter 700 12 px VERSAL in `--muted-foreground`, nur über Listen, Zeilengruppen und Akkordeon-Gruppen, nie allein als Titel eines Abschnitts mit Karten (N5).

---

## 7. Überschriften-Hierarchie (Titeltreppe, Revision Verschlanken N3–N5)

**Heute:** Die Abschnittsüberschrift der Einstellungen („TRAINING“, „KÖRPERPROFIL“, „PULS“) ist eine 13-px-Versalzeile in Grau mit 15-px-Icon. Sie ist kleiner als der Fließtext und wird übersehen. Es gibt fünf verschiedene Überschriftenarten und acht Kopien von `.sec`.

**Neu: fünf Ebenen, eine Komponente je Ebene.**

| Ebene | Element / Komponente | Wirkung | Regel |
|---|---|---|---|
| 1 Seitentitel | `h1.tl-page-title` (`PageHeader.svelte`) | größte Schrift der Seite | genau einer je Seite, Studio 24 px fest; auf Unterseiten mit Zurück-Knopf und Unterzeile, dort ≥ 1,25 × Abschnittstitel (24/32/27 px) |
| 2 Abschnitt | `h2.tl-section-title` (`SectionTitle.svelte`: `icon`, `title`, optional `intro`, `action`) | 18–25 px, **immer mit Icon**: Studio 18 px mit Icon 20 px frei in `--icon`, ohne Kachel, Linie und Balken (N4), Puls Icon 26 px frei in `--icon`, Klar Icon 22 px frei mit Haarlinie | gliedert Seiten und Einstellungen; immer mit Icon; Abstand oben 24 px (`--section-gap`), unten 8 px (`--section-head-gap`) |
| 3 Kartentitel | `h3.tl-card-title` | 17–18 px, ohne Icon (Studio gleich groß wie der Abschnitt, Abgrenzung über die Lage in der Karte) | innerhalb von Karten und Sheets |
| – Gruppenbeschriftung | `.tl-group-label` | 12 px VERSAL 700, `--muted-foreground` (Titeltreppe Stufe 3, N5) | nur über Listen, Zeilengruppen und Akkordeon-Gruppen; das Icon steht in der Zeile |
| 4 Label | `.tl-label` | 14 px 600 | Felder, Kacheln, Einstellungszeilen |
| – Überzeile | `.tl-eyebrow` | 12 px VERSAL, grau | Kontext über einem Titel (Datum, „Heute · 16:00“), nie allein als Überschrift |

Größenverhältnis Abschnitt : Fließtext seit Verschlanken 1,125 (Studio 18 : 16; vorher 1,3 bis 1,75). Das Icon trägt die Icon-Farbe: in Studio frei in `--icon` (≥ 3 : 1; bis N4 als Kachel `--icon-bg`/`--on-icon`), in Puls frei in `--icon` (≥ 3 : 1), in Klar frei in `--foreground` (Klar zeigt die Icon-Farbe nur in Listen und Kacheln). Das Icon ist `aria-hidden`, der Titel ist ein echtes `h2`. Im Musterbuch zeigt der Abschnitt `typo` den Vorher/Nachher-Vergleich.

---

## 8. Raster, Abstände, Radien, Erhebung

- **Abstandsskala** in 4er-Schritten: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 (`--space-1 … 12`).
- **Seite:** Inhalt max. 760 px, Seitenrand `max(4vw, 16px)`. Abschnitte überall im Abstand von 24 px (`--section-gap`), Titel → Inhalt 8 px (`--section-head-gap`) (Verschlanken N1, G; vorher 32 px in den Einstellungen). Unten Tab-Leiste 64 px + Safe Area + 16 px Luft.
- **Karten:** Innenabstand 12 px (`--card-pad`, Studio seit N1); Puls 16 px, Klar 14 px (R4, bewusste Abweichung von N1, G; Tabelle 4.5). Listen-, Einstellungs- und Auswahlzeilen mindestens 48 px (`--row-min`), mit Untertitel 52 px (`--row-min-sub`); Hauptaktion außerhalb der Einheit 48 px (auch „Starten“), Kalendertag 34 px (`--day-size`). Trefferflächen nie unter 44 px, Eingaben 16 px. Trennlinie 1 px `--border` zwischen Zeilen.
- **Im Training groß** (N2): Einheit und Abschluss behalten die großen Ziele (Satzraster 56 px, „Weiter“ 48 px, Timer-Zahl XL, Stepper 56 px); die Hauptaktion steht dort fest unten. Ausnahme V15 b (seit E8, N18): Stepper der Übungskarte 44 px mit Einheit im Feld; die feste Leiste unten trägt im Abschluss „Zurück“ und „Einheit speichern“ (N19).
- **Raster ab 640 px:** Kacheln zwei- bzw. dreispaltig (`auto-fill minmax(160px, 1fr)`), Sheets schweben (480 px, 16 px über dem Rand).
- **Radien:** siehe Formtokens. Abgeleitet sind `--radius-sm/md/lg/xl/2xl` = 0,6 / 0,8 / 1 / 1,2 / 1,5 × `--radius`, sodass shadcn-Komponenten automatisch passen.
- **Erhebung:**

| Stufe | Verwendung | Studio | Puls | Klar |
|---|---|---|---|---|
| 0 | Seite | – | – | – |
| 1 | Karte, Liste | Rand 1 px + Lichtkante + Schatten | Schatten weich, dunkel mit Lichtsaum | Rand 1 px + leiser Schatten |
| 2 | Tab-Leiste, Speicherleiste | Glas + Blur + Linie | Glas + Blur | Glas + Blur + Linie |
| 3 | Sheet, Popover, Toast | Schatten (Radius 16 px) | Schatten tief | Schatten mittel |

Schatten nur über `--shadow-color`. Keine festen `rgba()`.

---

## 9. Icons

- **Nur Lucide** (`@lucide/svelte` 1.74.0, exakt gepinnt, ISC-Lizenz), Einzelimport. Keine Text-Glyphen als Icons (‹ › ✕ ✓ ⇄ ♥ ○ …).
- **Größen:** 16 (in Badges, Feldfehlern), 20 (Standard, Knöpfe, Listen), 22 (Tab-Leiste, Abschnittskachel), 24 (Zurück, KindIcon), 32 (Leerzustand klein), 48 (Leerzustand groß, Zusammenfassung).
- **Strich:** 2 px. In Abschnittskacheln 2,25, im aktiven Tab 2,4 (zusätzliches Merkmal neben der Farbe).
- **Farbe:** standardmäßig `currentColor`. Akzentuierte Icons nutzen `--icon` (≥ 3 : 1). Semantische Icons die `-ink`-Farbe ihrer Rolle.
- **Bedeutungen (fest):** `circle-check` erledigt/OK · `triangle-alert` Warnung · `circle-alert` Fehler · `trash-2` Löschen · `undo-2` Rückgängig · `cloud-check/-upload/-off` Sync · `wifi-off` Offline · `trophy` Bestwert · `flame` Serie · `lightbulb` Tipp · eigenes „i“ im `InfoButton` = „Warum?“ (Verschlanken N10, vorher `circle-help`; kein Lucide-Icon, weil der Strich den Punkt füllen soll) · `dumbbell` Kraft · `heart-pulse` Ausdauer/Puls · `shield-exclamation-point` Meiden · `shield-question-mark` klären · `timer` Zeitbudget/Pause · `grip-vertical` Griff.
- **Neu für geplante Pakete (G):** `palette` Darstellung · `sun-moon` Modus · `swatch-book` Farben · `image`/`images`/`camera` Fotos · `message-circle`/`send`/`bot` Chat · `share-2` Teilen · `key-round`/`lock`/`lock-open`/`fingerprint` Sicherheit und E2E · `mail`/`user-plus`/`qr-code` Einladung · `refresh-cw` Update · `map-pin` Studio-Erkennung · `utensils` Ernährung · `bed` Schlaf · `award`/`medal` Meilensteine · `activity` Belastung · `calendar-range` Zeitraum · `bike`/`footprints` Aktivität außerhalb · `loader-circle` Laden · `file-down`/`upload` Export/Import · `cloud-alert` Upload-Fehler · `git-compare-arrows` Plan-Vergleich · `party-popper` Feier.
- **KindIcon:** Kraft = `dumbbell` in `--icon` auf `--icon-soft`, Ausdauer = `heart-pulse` auf `--info-soft`, geplant Aktivität außerhalb = `footprints` auf `--muted` (G). Kachel 48 px (klein 36 px), Radius 0,9 × `--radius`. Studio als volle Kachel (Kraft `--icon-bg`/`--on-icon`, Ausdauer `--info`/`--on-info`, eckig). Klar ohne Kachel (Icon frei in `--foreground`).
- **Geräte-Piktogramme (geplant, Stufe 2):** eigene SVGs im Lucide-Stil (24er-Raster, 2 px Strich, runde Enden), damit sie neben Lucide nicht auffallen.

---

## 10. Bewegung

Das Verhalten bleibt, die Werte werden Tokens.

| Was | Dauer | Kurve | Reduzierte Bewegung |
|---|---|---|---|
| Druck auf Knopf | 160 ms zurück, 60 ms hinein, `translateY(var(--press-shift)) scale(var(--press-scale))` (Studio 2 px nach unten ohne Skalierung, Puls/Klar `scale(.97)`) | `--ease-out` `cubic-bezier(.23,1,.32,1)` | keine Skalierung, `brightness(.94)` |
| Bottom-Sheet ein/aus | 500 ms (ab 640 px 200 ms) | `--ease-sheet` `cubic-bezier(.32,.72,0,1)` (iOS) | nur Deckkraft |
| Sheet ziehen | 1 : 1 am Finger, Gummiband × 0,2, Schließen nach Tempo/Weg | – | unverändert (direkte Manipulation) |
| Pausen-Panel | rein 300 ms, raus 200 ms | `--ease-out` | nur Deckkraft |
| Rückgängig-Hinweis | `fly` 200 ms | `--ease-out` | nur Deckkraft |
| Disclosure-Chevron | 200 ms, 180° | `--ease-out` | ohne Drehung-Animation |
| Schalter | 200 ms | `--ease-out` | sofort |
| Schrittwechsel Einheit | Karte folgt dem Finger, Wechsel ab 25 % oder schnellem Wisch | wie heute (`gesture.js`) | Wechsel ohne Gleiten |
| Theme-Wechsel | **seit 5. 12. 2026:** Kreis vom Tipp-Punkt über View Transition, 550 ms (F1 c); Flächen selbst ohne Übergänge (1 Frame `data-theme-switching`); ohne View Transitions sofort | `--ease-in-out` | sofort |
| Skelett | **seit 5. 12. 2026:** sichtbar ab 300 ms, Schimmer 1,6 s genau dreimal (≈ 5 s), dann ruhig (A4 c; vorher Endlosschleife) | `--ease-in-out` | ohne Schimmer, statisch |
| Seitenwechsel (neu, 5. 12. 2026) | Gleiten wie iOS 300 ms, vorwärts von rechts, zurück umgekehrt; Tab ↔ Tab und popstate sofort (A1 c) | `--ease-sheet` | sofort |
| Tab-Leiste (neu, 5. 12. 2026) | Balken und Icon-Fläche gleiten 280 ms zum gewählten Tab, Inhalt sofort (D7 b; ersetzt „keine Wanderanimation“) | `--ease-in-out` | springt |
| Bestwert-Moment (neu, G) | Pokal `scale(.6→1)` 300 ms + Haptik `success` | `--ease-out` | nur Haptik + Text |
| Timer-Ring | ohne Transition, solange er läuft | – | – |

Regeln: Animiert werden nur `transform` und `opacity`. Alles ist unterbrechbar. Tastatur- und Hochfrequenzaktionen (±15 s, Stepper) bekommen keine Animation, nur Rückmeldung (Haptik, Text, Ton). Keine Animation auf Daten (Diagramme springen nicht ein).

**Geändert am 5. 12. 2026** (Entscheidung Animationen, `docs/konzepte/animationen.md` Abschnitt 14, Grund je Zeile dort in 14.3): Satz erfassen bekommt ein Häkchen, das sich zeichnet (B1 c, ab E8); die Zusammenfassung zählt ihre Zahlen hoch (C1 c, Screenreader lesen sofort den Endwert); die Linie eines Verlaufs zeichnet sich beim ersten Öffnen einmal (E6 c, nicht bei Zeitraum oder neuen Daten); Leuchten ist als **einmalige** Ausnahme erlaubt (nur Deckkraft einer festen Schattenebene, höchstens eines je Bildschirm und Moment, Reihenfolge Bestwert > Wochenziel > Erledigt > Upload fertig > Gewicht); Theme-Wechsel als Kreis (F1 c); die Tab-Leiste gleitet (D7 b); auf Tab-Seiten blendet eine schmale Titelleiste ein, sobald der große Titel weggescrollt ist (F2 b); Skelett höchstens dreimal (A4 c). Einzige Ausnahme von „nur transform/opacity“ ist der Umriss eines gerade ungültigen Felds (E5 c), dazu `stroke-dashoffset` zum Zeichnen und `clip-path` des View-Transition-Bilds für den Theme-Kreis. „Bewegung reduzieren“ = keine Bewegung, Leuchten nur als kurzer Schein. Tokens: `--dur-slow`, `--dur-page`, `--dur-tab`, `--dur-draw`, `--dur-celebrate`, `--dur-glow`, `--dur-theme`, `--ease-in-out`, `--ease-spring`, `--glow-spread`, `--glow-blur`.

---

## 11. Komponenten

Je Baustein: **Anatomie · Varianten/Zustände · Maße · Do / Don't**. Die Reihenfolge folgt dem Musterbuch. Alle Bausteine nutzen nur Tokens. Maße gelten für alle Themes, sofern nicht anders angegeben.

### 11.1 Grundlagen

| Baustein | Anatomie | Varianten · Zustände | Maße | Do / Don't |
|---|---|---|---|---|
| Logo / App-Icon | Bildmarke (Scheiben + Linie), optional Wortmarke | farbig, einfarbig, auf Akzent, App-Icon (eines für alle Themes), maskable, iOS-AppIcon, Splash, kleine Variante (< 24 px, Favicon) | 1024er Raster, Schutzzone = Scheibenhöhe, min. 24 px (kleiner: kleine Variante `a-klein-*`) | Do: auf ruhigem Grund. Don't: verzerren, Verlauf, Schatten, Text ins Zeichen |
| Wortmarke | „TRAININGSLOG“ Barlow 700 in Pfaden (vorerst, 2.1) | mit/ohne Bildmarke | Höhe Versalien = 0,75 × Zeichenhöhe | Don't: in anderer Schrift setzen |
| Farb-Tokens | Vierer je Rolle (Kapitel 4) | hell/dunkel, Nutzerfarbe | – | Do: `--primary-ink` für Text. Don't: `color: var(--primary)`, Hex in Komponenten |
| Systemfarben je Zustand | Erfolg, Fehler, Warnung, Hinweis, Bestwert, Zonen | Fläche, Text, getönt | – | Do: immer mit Icon. Don't: Farbe allein als Bedeutung |
| Typografie, Zahlen-Typo | Kapitel 6 | je Theme | Skala 6.2 | Don't: Eingaben < 16 px |
| Überschriften-System | Kapitel 7 | 5 Ebenen | 7 | Don't: Abschnitt ohne Icon, zwei `h1` |
| Radien, Schatten, Raster, Safe Areas | Kapitel 8 | je Theme | 8 | Do: `env(safe-area-inset-*)` an Tab-Leiste, Sheet, Speicherleiste, Body oben |
| Bewegung, Fokus | Kapitel 10; Fokus 3 px `--ring`, Abstand 2 px | `:focus-visible` | – | Don't: `outline: none` ohne Ersatz, `clip-path` an fokussierbaren Elementen |
| Touch/Native-Feeling | `tap-highlight` aus, `user-select: none` an Steuerelementen, `touch-action: manipulation`, `:active` per `touchstart`-Noop | – | – | Do: Druck-Feedback sofort (60 ms) |
| Icons, KindIcon | Kapitel 9 | Kraft, Ausdauer, Aktivität (geplant); groß/klein | 48/36 px | Don't: Icon ohne Text als einzige Bedeutung, außer mit `aria-label` |

### 11.2 Navigation und Seitenrahmen

| Baustein | Anatomie | Varianten · Zustände | Maße | Do / Don't |
|---|---|---|---|---|
| Tab-Leiste | 5 Tabs: Icon in Pille + Beschriftung; Studio Balken oben, Puls getönte Pille, Klar Punkt | aktiv (`aria-current="page"`), Unterseite (`aria-current="true"`, gleiche Optik), gedrückt, < 390 px (10 px) | 64 px + Safe Area, Ziel je Tab ≥ 54 × 54 px | Do: auf Tab-Seiten und /plan, /plan/uebungen. Don't: in Einheit, Bearbeiten, Editor, Trainingsprofil |
| Seitenkopf Tab-Seite | `h1`, optional Aktion rechts („Nachtragen“) | mit/ohne Aktion | Titel nach 6.2, Aktion als `tl-btn` | Don't: Aktion als Icon ohne Text |
| Seitenkopf Startseite | Überzeile Datum, Gruß-`h1`, Sync-Badge | Online, Offline, Upload wartet, Fehler | Badge 24 px hoch | Do: Badge tappbar → Erklärung |
| Seitenkopf Unterseite | Zurück-Rundknopf (Chevron) + `h1` (24/32/27 px, ≥ 1,25 × Abschnitt) + Unterzeile | mit Unterzeile (Routinenname · „noch nicht hochgeladen“) | Zurück 44 px | Do: Zurück führt zum zuletzt besuchten Tab |
| Editor-Kopf | Zurück, Name als Eingabe, Meta-Zeile, „Mehr“, Fehlerzeile, Knopf „Sätze je Gruppe“ | Name ungültig, Entwurf, offline | Eingabe 16 px im Titel-Stil | Don't: Speichern im Kopf (gehört in die Speicherleiste) |
| Einheit-Kopfleiste | Zurück zur Startseite, Routinenname (Inter 700 14–16 px fließend, höchstens 2 Zeilen, nicht versal), „Schritt n/m“, Live-Puls mit Zonenfarbe (`--zone-*`) + Herz-Icon, Uhr-Knopf, Fortschrittslinie | läuft, pausiert, beendet, ohne Gurt „–“, kompakt beim Scrollen | 56 px, kompakt 44 px; Linie 3 px | Do: Zone zusätzlich als Text („in Zone 2“) für Screenreader |
| Schrittnavigation | Zurück (Chevron) · Übersicht „n/m“ · Weiter/Später (primär, sobald erledigt) / Beenden | Anfang (Zurück aus), erledigt, letzter Schritt | Leiste 72 px + Safe Area, Knöpfe ≥ 48 px | Do: Wischen und Knöpfe gleichwertig |
| Link-Zeile | Titel, Kurzfassung, Chevron | Routinen & Wochenplan, Übungen verwalten, Alle Einheiten | ≥ 52 px (N1) | Don't: nackter Textlink für Navigation |
| Anker-Sprung | Ziel-Abschnitt mit `id`, `scroll-margin-top` | `#studio`, `#tipps` | Abstand = Kopfhöhe + 16 px | Do: kurz hervorheben (Hintergrund `--primary-soft` 1 s, G) |
| Wizard-Kopf (neu) | „Schritt n von m“, Fortschrittspunkte, Zurück | Nachtragen, Planvorschlag, Programmgenerator, E2E-Einrichtung | Punkte 8 px, aktiv 24 px breit | Do: Titel je Schritt als `h2` |

### 11.3 Bedienelemente

| Baustein | Anatomie | Varianten · Zustände | Maße | Do / Don't |
|---|---|---|---|---|
| Button | optional Icon 20 px + Text | Standard (Rahmen), **Primär** (`--primary`/`--primary-foreground`, versal über `--btn-case`), Sekundär (Kontur 1 px `--control-border`, Satzschrift), Ghost, Weich, Gefahr (gefüllt, nur in der Rückfrage), Gefahr-Kontur (`--destructive-ink`, Satzschrift), Textknopf (`.tl-textbtn`, `--primary-ink`; in Hinweisen und Tipps `.tl-textbtn--info` in `--info-ink`), Link, groß, breit; deaktiviert (45 %), busy (Spinner + „Speichert …“, `aria-busy`), gedrückt | Hauptaktion `--btn-height` (46–48), Nebenaktion `--btn-secondary-height` 44, Rand ≥ 1 px `--control-border` | Do: genau eine Hauptaktion je Ansicht, versal nur sie (Verschlanken N6), Verb als Text; ist nichts zu tun, höchstens eine. Don't: `#fff` als Schrift, zwei gefüllte Knöpfe in einer Ansicht, Versalien an Nebenaktionen |
| Icon-Button | rundes Ziel, Icon 20–24 px, `aria-label` | transparent, weich (`--muted`), primär; Budget-Timer je Routinenzeile | 44 × 44 px | Don't: kleiner als 44 px, ohne Label |
| Sheet-Aktionsliste | Icon (`--icon`) + Text, volle Breite | normal, Gefahr (Löschen, `--destructive-ink`), deaktiviert + „Nur online“ | Zeile 52 px | Do: Löschen zuletzt, abgesetzt |
| Texteingabe | Label oben, Feld, Hilfe/Fehler unten | leer, Platzhalter „optional“, Fokus, ungültig (`aria-invalid`, 2 px Fehlerrand + Text mit Icon), deaktiviert; Zahl mit `inputmode` | 44 px, 16 px Schrift, Radius `--radius-control` | Do: Fehler am Feld und als Text. Don't: nur roter Rand |
| Suchfeld | Lupe links, Feld, Löschen-X | Treffer, keine Treffer („Keine Übung gefunden“ + Neue Übung) | 44 px | Do: Umlaute/Bindestrich-tolerant |
| Select (nativ) | Label, natives Select, Chevron | – | 44 px | Do: `color-scheme` je Modus, damit die Liste passt |
| Datum/Zeit (nativ) | `date`, `datetime-local`, `time` | max. heute/jetzt | 44 px | Do: `color-scheme` setzen |
| Textarea | Label, Feld | Notiz, Hinweis, Ausführung | min. 96 px, wächst | – |
| Validierung | Feldfehler, Zusammenfassung oben bei Speichern | erste Prüfung nach „Weiter“ | – | Don't: Fehler vor der ersten Eingabe |
| Stepper (Satz) | Label oben, −, Zahlenfeld, + | kg, Wdh, Sekunden, Zusatzgewicht; Grenze erreicht; in der Einheit als Paar nebeneinander | einzeln: Knöpfe 56 × 56, Zahl 28 px; Paar: Knöpfe 44 × 56, Zahl 26 px; die Zahl wird mit dem Feld kleiner (`--num-field-fit`, Studio Archivo 75 %), „137,5“ passt im Paar bei 360 px (Werte ab 5 Zeichen mit `data-long`) | Do: große Ziele (Einhand), kg und Wdh in einer Reihe |
| NumStepper | Label, −, Eingabe, + | dezimal/ganz | 44 px | – |
| Stepper (Formular) | −/+ oder −5 −1 +1 +5, Wert mit Einheit | Grenze (deaktiviert), ungültig | 44 px | – |
| Dauer-Stepper | −5 · −1 · „20 min“ · +1 · +5 | Grenzen 1–180 | 44 px | – |
| Segment | Gruppe mit Radio-Semantik, gewähltes Feld getönt (`--primary-soft`, 2 px `--primary` innen, Schrift `--primary-ink`; N7) | 2/3/4 Felder, abwählbar (Trainingsprofil), gesperrt (Grund als Zeile, siehe 11.4) | 44 px Feld in 50 px Gruppe | Do: eine Komponente `Segment.svelte` statt `.seg/.seg2/.seg3/.seg4/.sg-seg` |
| Tabs | `role=tablist`, Unterstrich bzw. Pille je Theme | Woche/Übung/Schulter/Export | 44 px | Don't: Tabs für Aktionen |
| Chips | Label + Input (Radio/Checkbox) oder `aria-pressed` | Filter (einfach, abwählbar), Mehrfach, Radio (Minuten, Pausen 15–120 s, Gewichtsschritt), Scheiben-Chips (letzter gesperrt) | 44 px, Radius `--chip-radius` | Do: gewählt = getönt (`--primary-soft`, 2 px `--primary`, Schrift `--primary-ink`; Verschlanken N7, vorher Akzentfläche) **und** Häkchen bei Mehrfach; Radio- und Filter-Chips markiert der Rand (schmale Raster). Don't: gefüllte Akzentfläche für Gewählt, `.chip/.mchip/.sg-chip` getrennt |
| Radio-Karten | Karte mit Titel, Hinweis, Auswahlmarke | Starten mit, Erfassungsart, Erfahrung, Aktivität, Routine je Tag, Ruhetag | ≥ 52 px (N1) | Do: gewählt = 2 px Akzentrand + `circle-check` |
| Schalter | Titel + Hilfe links, `input role=switch` rechts | an (`--primary`, Knopf `--primary-foreground`), aus (`--control-border` ≥ 3 : 1), deaktiviert mit Grund | 52 × 32 px in 60-px-Zeile | Don't: `label.toggle` mit nacktem `role=switch` neben `input.switch` – eine Variante |
| Schieberegler | Schulter 0–10, Skala unter dem Regler | Wert, ohne Angabe | Daumen 28 px, Spur 6 px | Do: Wert als Zahl daneben |
| Skalen-Raster | 1–10 als Radio-Raster, Ankertexte | gewählt (getönt, N7), abwählbar | 44 px je Feld, 5 × 2 bei 360 px | – |
| RIR-Auswahl | „Satz n · Wdh in Reserve?“, 0 · 1 · 2 · 3 · 4+, „Versagen“ | eingeblendet nach Satz, ohne Versagen; gewählt getönt (N7), „Versagen“ getönt in `--destructive-soft` | Chips 44 px | Don't: als Pflicht darstellen |
| Griff | `grip-vertical` | ruhig, gegriffen (angehoben, Schatten), Ausweichen, Tastatur (Pfeile), Ansage | 44 px Ziel | Do: nur am Griff ziehbar; sichtbar erst im Modus „Sortieren“ (N22) |
| Supersatz-Verbinder | Link/Unlink-Knopf zwischen Items, Gruppenbuchstabe A–D (`--group-*`) | verbunden, getrennt | 44 px | – |
| Mehrfachauswahl-Marke | Kreis mit Häkchen und Reihenfolgenummer | leer, gewählt (Zahl) | 28 px in 44-px-Ziel | – |

### 11.4 Rückmeldungen und Zustände

| Baustein | Anatomie | Varianten · Zustände | Maße | Do / Don't |
|---|---|---|---|---|
| Rückgängig-Hinweis | Text + „Rückgängig“, invertiert (`--foreground`-Fläche) | über Tab-Leiste, über Speicherleiste, mit Pausen-Panel gleitend, über offenem Sheet bedienbar | 52 px, 5 s | Do: Rückgängig statt Rückfrage |
| OkText | `circle-check` + Text in `--success-ink` | ok, Fehler (nur Text `--destructive-ink`), neutral | 16 px | – |
| Inline-Meldungen | Status, Fehler (`role=alert`), Feldfehler, OK, Notiz mit Häkchen | – | – | Do: eine Komponente `Message.svelte` |
| Speicherstatus | „Speichert …“ (Spinner), „Gespeichert“ (OkText), „Nicht gespeichert – kein Netz?“ | – | – | – |
| Warnbox | Callout `--warning-soft`, `triangle-alert`, Titel, Liste | nur Schulter-Warnung (Übungsformular) und Budget („Wenig Zeit?“: Vorbereitung weggelassen) | Radius `--radius-control` | Don't: Warnung in Nutzerfarbe; `--warning` in Plan-Check, Tipps oder Planvorschlag |
| Neutrale Hinweiszeile | Callout `--muted`, Lucide `info`/`lightbulb`, Titel in `--foreground`, Text `--muted-foreground`, Info-Knopf | Planvorschlag (z. B. „Ober/Unter bei 2 Tagen – jede Gruppe nur 1×“), Plan-Check-Info | Radius `--radius-control` | Don't: Ampel, Prozentbalken, `--warning` (Regel aus CLAUDE.md, Test) |
| Hinweiszeile Steigerung/Rückstufung | `trending-up/-down`, Vorschlag mit Wert, „i“ (Begründung in der Blase), darunter „Übernehmen“ (Rahmen) / „übernommen“; in der Einheit in der einen Hinweiszeile der Übungskarte (11.7, N18) | Steigern, Leichter | ≥ 44 px | – |
| Tipp-Karte (Verschlanken N11) | keine Kartenfläche: auf `--background`, links Kante `--tip-edge` 4 px in `--info`; Überzeile „Tipp · <Kategorie>“ (12 px versal, `--info-ink`, `lightbulb`); Kategorie-Icon in Kachel `--tip-icon` 32 px `--info`/`--on-info`, Titel, Info-Knopf am Titel, Text `--foreground`, Link, „Verstanden“ als Textknopf `--info-ink`, „⋯“ | voll, kompakt | Innenabstand links 14 px | Don't: `--warning`, Ampel; Sicherheits-Tipps nie zugeklappt |
| Tipp-Zeile | nur Kante `--info` links, `lightbulb`, fetter Titel, Text, Info-Knopf | nicht in der Pause | – | – |
| Info-Knopf (`InfoButton`, N10) | Punkt `--info-dot` 22 px (klein 20) in `--info-soft`, Rand 1 px `--control-border`, eigenes „i“ (Strich 3) in `--info-ink`; offen gefüllt `--info`/`--on-info`; Name „Warum?“ bzw. „Warum: <Titel>“ | Blase (`controls`, `aria-expanded`, `.tl-bubble` unter der Zeile, Escape schließt, Sheet bleibt offen) oder WhySheet (`onclick`, `aria-haspopup=dialog`) | Trefferfläche 44 × 44 | Do: Blase nur für kurze Erklärungen ohne Daten; mit Daten oder Quelle immer das WhySheet (keine gestapelten Sheets). Don't: sichtbares „Warum?“ als Text |
| Hinweisliste Plan-Check | Icon (`info`/`lightbulb` neutral, nur Meiden `shield-exclamation-point` in `--destructive-ink`), Titel, Text, Link, Aktion, „Ausblenden“, Info-Knopf | „Keine Hinweise“ mit Häkchen | Zeile ≥ 60 px | – |
| Badge | Pille 24 px, optional Icon 14 px | neutral, Akzent, Hinweis, Erfolg, Warnung, Fehler, Bestwert, solid; Online, Offline, Upload wartet, Serie (Flamme), Heute geplant, noch nicht hochgeladen, Entwurf, Eigene, Vorschlag, weglassbar, pausiert | 12 px 700 | Don't: Badge als Knopf ohne 44-px-Ziel |
| Tooltip/Popover | Fläche `--surface-raised`, Pfeil, Text | Diagramm-Tooltip, Info | max. 280 px | Do: per Tippen öffnen (kein Hover auf Touch) |
| Leerzustand | Icon 32/48 px in `--muted`-Kreis, Titel, Text, Aktion | klein (in Karte), groß (Seite) | – | Do: immer mit nächstem Schritt |
| Ladeskelett | Blöcke in `--muted`, Schimmer | Liste, Kacheln, Diagramm, Karte, Sheet | wie Endform | Do: Form wie das Ergebnis. Don't: „… geladen …“ als einziger Hinweis |
| Offline-Banner | Leiste unter dem Kopf: Icon + Text + Aktion | offline, wieder online (2 s, dann weg), Upload läuft (Fortschritt), Upload-Fehler + „Erneut versuchen“ | 44 px | Do: `role=status`. Don't: blockierend |
| Wartend/Upload | `cloud-upload` + „n Einheiten warten“ / „noch nicht hochgeladen“ | in Liste, Diagramm (hohler Punkt), Tabelle (kursiv + Icon) | – | – |
| Gesperrt | deaktiviertes Element: nur Titel und Auswahlmarke blass (0,45); Grund als eigene Zeile mit `lock` in `--muted-foreground` bei voller Deckkraft (≥ 4,5 : 1), per `aria-describedby` verbunden | Radio-Karte, Chip, Segment, Knopf; „Andere Einheit läuft“, „Nur online“, „Übung hat schon Sätze“ | – | Don't: deaktiviert ohne Grund; ganze Karte abblenden |
| Fehler beim Laden | Callout Fehler + „Erneut versuchen“ | Einheit nicht ladbar, Routine nicht gefunden | – | – |
| Fortschritt | Balken 8 px, Punkte, Prozent, unbestimmt (Streifen) | Kopfleiste, Pause, Krafttage, Upload/Export | – | Do: `role=progressbar` mit Werten |

### 11.5 Container, Listen und Daten

| Baustein | Anatomie | Varianten · Zustände | Maße | Do / Don't |
|---|---|---|---|---|
| Karte | Fläche `--card`, Rand/Schatten je Theme | Basis, hervorgehoben (2 px Akzent; Studio zusätzlich 20-px-Radius und Akzentband mit Schnittkante oben), flach, leer, Formular, Liste in Karte | Radius `--card-radius`, Innenabstand 16–18 | Don't: Karte in Karte |
| Abschnitt | `SectionTitle` + Intro + Inhalt | mit/ohne Intro, mit Aktion rechts | Abstand 24/32 | – |
| Listenzeile Einheit | KindIcon, Titel, Datum/Uhrzeit, Kennzahlzeile, Anstrengung/Schulter/Puls, Badge, Chevron | wartend, ohne Routine | ≥ 72 px | – |
| Listenzeile Routine | KindIcon, Name, Meta, Badge „Entwurf“, Mehr; Griff nur im Modus „Sortieren“ (N22) | gegriffen | ≥ 64 px | Don't: Griffe dauerhaft zeigen; Modus über Textknopf „Sortieren“/„Fertig“ |
| Listenzeile Start-Routine | KindIcon klein, Name, „ca. X min · n Blöcke“, Budget-Knopf, „Starten“ | gesperrt | ≥ 64 px | – |
| Listenzeile Trainingstag (N21) | Tag, KindIcon, Name, „+1“, Uhrzeit · Bonus, Chevron | heute | ≥ 56 px | Do: Ruhetage als eine Zeile „Ruhetage: Di · Do · …“ mit Textknopf „+ Tag“ (N25); Don't: eine Zeile je Ruhetag |
| Listenzeile Übung | Name, Meta, „Eigene“, „Letztes Mal“, Meiden/klären-Schild, Info | eigene mit Bearbeiten/Löschen, „Wird verwendet in …“ | ≥ 52 px (N1), im Picker ≥ 56 px (E9) | – |
| Listenzeile Körpereintrag | Datum, Werte, Chevron | „Alle n anzeigen“ | ≥ 56 px | – |
| Einstellungszeile | Titel + Hilfe + Schalter bzw. Gerätestatus mit Punkt | verbunden/aktiv, deaktiviert | ≥ 52 px (N1) | – |
| Plan-Check (N21) | `Disclosure variant="teaser"` (`#plan-check`) mit Icon `clipboard-check`, Teaser „n Hinweise · zuerst: <Titel>“, Markierungen „n × Meiden“ / „n × mit Behandlungsteam klären“; aufgeklappt Hinweisliste und Zeile „Sätze je Woche ›“ | „Keine Hinweise“ | Zeile ≥ 60 px | Do: Meiden und Klären immer mit Anzahl im Teaser (N9) |
| Aufklapp-Bereich | `details/summary`, Chevron rechts 180° | Standard, Info (dezent `--info-ink`), Snippet-Summary, `trail` („Ändern“) | ≥ 44 px | Don't: nacktes `summary` |
| Akkordeon mit Teaser (Verschlanken N8) | `Disclosure variant="teaser"`: optional Icon `--acc-icon` 20 px frei in `--icon`, Titel `--acc-title-font` 16/600, Teaser `--acc-teaser-size` 13 px `--muted-foreground` mit Werten fett in `--foreground`, höchstens 2 Zeilen, keine Frage; Markierungen (`flags`: Meiden `--destructive-ink`, klären `--info-ink`) nie abgeschnitten; Chevron rechts | allein als Karte, in `.tl-acc` als Gruppe mit Trennlinien; mehrere offen; Anker `#id` und Feldfehler öffnen | Zeile ≥ `--acc-row-min` 60 px | Don't: Hauptaktion, Fehler, Rückfragen, Upload-Status darin; „Nie verstecken“ nur mit Markierung (N9); „Wie wird gerechnet?“ bleibt Standard |
| Banner in der Seite | Callout mit Aktionen | Entwurf „Weiter/Verwerfen“, Konflikt mit anderem Gerät | – | – |
| Sticky-Speicherleiste | Fehler/OK/Offline-Hinweis + Speichern (primär, breit) | sauber (deaktiviert), geändert, speichert, offline | 64 px + Safe Area | – |
| Methoden-Liste | „Wie wird gerechnet?“ in Disclosure Info, fette Begriffe | – | – | – |
| Quellenzeile | Kurzname · Evidenzart, „Quelle öffnen“ (`external-link`) | – | – | Do: Link mit `rel=external` |
| Avatar/Initialen (neu) | Kreis `--icon-soft` mit Initialen bzw. Bild | 32/40/56 px | – | Don't: Farbe als einzige Unterscheidung |
| Gefahrenzone (neu) | Karte mit 2 px `--destructive`, Titel, Erklärung, Gefahr-Kontur-Knopf | Profil löschen, Konto löschen | – | Do: zweistufige Bestätigung |
| Kennzahlenzeile (`KpiRow`, Verschlanken N13; ersetzt die Kennzahl-Kachel) | Beschriftung `--kpi-label-font` 12/600, Wert `--kpi-value-size` 20 px in der Überschriftenschrift (ohne Umbruch) + Einheit, Bezug `--kpi-sub-size` 13 px (Soll, Zeitraum, Ø); keine Icons | bis 3 Werte, ab 390 px 4; Zelle als Knopf (Ziel); leerer Wert nur als Handlung in `--primary-ink` („Ziel festlegen“), nie „–“; weitere Werte und Einordnungen (BMI-Kategorie) im Akkordeon „Weitere Werte“ mit Info-Knopf | Zelle ≥ 44 px | Do: Kacheln mit Icon nur, wo die Kachel selbst Ziel einer Handlung ist |
| Wochenkalender | 7 Tage, heute markiert, erledigt (Häkchen, getönt: Kraft `--primary-soft` mit Rand `--primary`, Ausdauer `--info-soft` mit Rand `--info`, Schrift `-ink`; Verschlanken N7, vorher gefüllt), geplant (gestrichelte Kontur) | Name als `title` | Tag 40 × 56 px, reine Anzeige (nicht tappbar) | Do: Status nicht nur per Farbe |
| Fakten-Zeile | Zuletzt / Bestwert / Einheiten | – | – | – |
| Tabelle | Kopf, Zeilen, Zahlen rechtsbündig tabellarisch | wartende Zeilen markiert, horizontal scrollbar im Wrapper | Zeile 44 px | – |
| Volumentabelle | Gruppenzeilen aufklappbar mit Muskeln, 1–3 Zahlenspalten | flach | – | – |
| Energie-Karte (geplant) | kcal-Bereich, Quelle („Schätzung“ / „aus Puls“), Methodenwahl | ohne Profil | – | Do: Bereich statt Scheingenauigkeit |

### 11.6 Diagramme

| Baustein | Anatomie | Varianten · Zustände | Maße | Do / Don't |
|---|---|---|---|---|
| Liniendiagramm | Raster `--chart-grid`, Achsen, Linie `--chart-1` 2,5 px, Punkte, Ø-Linie gestrichelt `--chart-trend` + Beschriftung, Ziellinie, Endwert, Fadenkreuz + Tooltip, Tastatur | wartend (hohler Punkt), blass bei Trend, y-Grenzen | Höhe 200 px | Do: Werte auch als Tabelle |
| Wochen-Säulen | Säulen gestapelt Zone 2 (`--chart-1`)/Aufwärmen (`--chart-2`), Soll-Treppe, WHO-150-Linie, Legende | Hervorhebung, Tooltip, wartend | Säule ≥ 16 px | Don't: Ampelfarben für WHO |
| Timer-Ring | Spur `--muted`, Füllung `--primary` (Zone 2: `--chart-1`), Restzeit `tl-num--xl`, „von X min“ | läuft, pausiert, Zone 2 | 240 px, Strich 14 px | Do: ohne Transition, solange er läuft |
| Scheiben-Stapel | Scheiben als Rechtecke nach Gewicht hoch | je Seite | – | – |
| Diagrammfarben | `--chart-1…5` | Reihe 1 wählbar | – | Do: Strichart/Punktform zusätzlich |
| Zeitraum-Umschalter (geplant) | Segment Woche/Monat/Jahr | – | 44 px | – |
| Trainingskalender (geplant) | Monatsraster, Jahres-Heatmap 5 Stufen (`--chart-1` Deckkraft), Tag antippen → Liste | leer, heute | Zelle ≥ 44 × 48 px (Monat), Abstand über 2-px-Rahmen statt Lücke, heute als Kontur | Do: Stufen auch als Zahl im Tooltip |
| Belastungskurve (geplant) | akut/chronisch, Band | wenig Daten | – | Don't: Ampel, nur neutraler Hinweis |
| Körperkarte (geplant) | SVG vorn/hinten, Stufen erholt/teilweise/frisch, Legende, Liste als Text-Alternative | – | – | Do: Liste immer mit anzeigen |
| Zwischenziele (geplant) | Meilenstein-Linie im Diagramm, Liste | erreicht | – | – |
| Meilensteine (geplant) | Abzeichen-Raster, gesperrt (grau, `lock`), erreicht (`--record`), Feier-Moment | – | 72 px | Don't: Konfetti-Dauerschleife |
| Wdh-Rekorde (geplant) | Tabelle je Gewicht | – | – | – |
| Serie pausieren (geplant) | Badge „pausiert“, Sheet mit Grund und Dauer | – | – | – |

### 11.7 Im Studio (Einheit)

| Baustein | Anatomie | Varianten · Zustände | Maße | Do / Don't |
|---|---|---|---|---|
| Schrittkopf | eine Überzeile als `h2`: Block bzw. „Supersatz A“ + „Kraft · ca. 12 min · danach B“; Hinweis, Weglassen-Leiste | weglassbar, heute weggelassen („Doch machen“) | eine Zeile, keine eigene Karte | Do: so knapp, dass das Satzraster oben bleibt |
| Übungskarte (N18) | Gruppenbuchstabe 28 px (`--group-*`/`--on-group-*`), Name, „statt X“, Planzeile („dann direkt …“ bzw. „danach 90 s Pause“) mit Markierung „Meiden“/„Klären“ als Kurzwort am Ende (volles Label „Meiden (…)“/„… – mit Behandlungsteam klären“ in der Blase), rechts Tauschen und ⋯ „Mehr zu …“ (Hilfe, Verlauf und Notiz, Scheibenrechner, Gewichtsschritt) | erledigt (Häkchen), getauscht | Polster 10/12 px | Do: Tauschen nur ohne Arbeitssatz sichtbar. Don't: Meiden/Klären in der Hinweiszeile |
| Hinweiszeile (N18) | genau eine, feste Höhe 72 px: Reserve-Frage nach einem Satz → Steigerung/Rückstufung → Tipp → „zuletzt …“ (mit Notiz bzw. Übungshinweis einzeilig darunter) | rir, load, tip, last | 72 px | Do: Text hinter „i“; nichts springt nach einem Satz |
| Eingabe je Erfassungsart | Stepper-Paar in einer Reihe, Einheit im Feld (kg, Wdh, s), ohne Beschriftung darüber | kg + Wdh, Gegengewicht + Wdh, nur Wdh, Sekunden + Stoppuhr (läuft/Stopp) + „+ Gewicht“ | 44 × 44 px | – |
| Scheiben-Knopf | Text „Je Seite 20 + 1,25“ / „nicht genau“ / „Scheiben“ | – | 44 px | – |
| Satzraster | 1–4 Spalten, rechts „+“ (Aufwärm- oder Drop-Satz, Sheet mit Grund je Option); nur der nächste Satz in Supersatz-Reihenfolge trägt „antippen“ und den Rahmen `--primary`, erfasst (getönt `--primary-soft`, Rand `--primary`, Häkchen, Werte, RIR/Versagen, Drop-Zeile; N7), Bestwert (Pokal `--record`) | – | Feld ≥ 64 × 64 px | Do: Bestwert nur an einem Satz. **Abnahme (N18):** bei 390 × 844 stehen beide Übungen eines Supersatzes samt Satzraster vollständig über der Schrittnavigation, auch mit offener Reserve-Frage |
| Aufwärm-Zeile | Raster „Aufw. n“, „Entfernen“ (angelegt über „+“) | offen/erfasst | 44 px | – |
| Checklisten-Item | Häkchen-Box, Name, Halten/Wdh | erledigt | 56 px | – |
| Cardio-Timerkarte | Aktivität als Zeile „Crosstrainer · Ändern“ bzw. Radio-Chips, Rudern-Hinweis, Intensitätsfelder, Ring mit „von X min“ (öffnet Dauer ±), Start/Pause, Erledigt, „Weiteres Gerät“ (Lucide `plus`), Entfernen | läuft, pausiert, erledigt, Aktivität/Dauer offen | – | – |
| Pausen-Panel | „Pause m:ss“ (`tl-num--lg`), Balken, −15 s / +15 s / Weiter | rein/raus | 120 px + Safe Area | Do: Rückgängig-Hinweis gleitet mit |
| Abschluss (N19) | Titel 22 px, Kennzahlenzeile „64 min · 21/21 Sätze · Zone 2 20 min“, Kürzung, Puls, Anstrengung 5 × 2 mit Satz „Anstrengung 7/10 · …“, Schulter mit „i“, Akkordeons je Cardio-Teil (Teaser „Rad · 10 min“ mit Piktogramm, Markierung „Gerät wählen“) und Notiz, „Weiteres Gerät“, feste Leiste „Zurück“ · „Einheit speichern“ | – | Leiste 48 px + Safe Area | Do: Speichern immer sichtbar |
| Zusammenfassung | großes Häkchen, „Einheit gespeichert“, Upload-Status, Kacheln, Neue Bestwerte (Pokal), Tipp kompakt, Zum ersten Mal, Fertig/Alle Einheiten | gekürzt | Häkchen 64 px | – |
| Live-Bestwert / Ton / Haptik | „Neuer Bestwert: 62,5 kg × 12“ statt „Satz n erfasst“, Pokal-Moment | – | – | Do: visuelle Rückmeldung immer zusätzlich zu Ton/Haptik |
| Medien-Container / Übungsmedien (geplant) | Medienfläche 16 : 9 bzw. 1 : 1, Play/Pause (stumm), Quellen-/Lizenzzeile, Geräte-Piktogramm, Platzhalter | lädt, offline, Fehler | – | Do: Lizenzzeile immer sichtbar |

### 11.8 Sheets und Dialoge

Alle Sheets laufen über `BottomSheet.svelte` (Verhalten unverändert). Neu ist nur die Gestaltung: Fläche `--surface-raised`, Radius `--sheet-radius`, Griff 40 × 5 px in `--control-border`, Titel nach 6.2, optional Schließen-X (44 px, weich), max. 88 dvh, Inhalt scrollt, Aktionen unten. Ab 640 px schwebt das Sheet (480 px, 16 px über dem Rand, Radius rundum). Keine Akzentkante, auch nicht in Studio.

| Sheet | Inhalt · Zustände |
|---|---|
| Übersicht (Einheit) | Kürzungsbox, nummerierte Schritte (erledigt/aktuell/offen, n/m Sätze), „Training beenden“, „Schließen“ |
| Training (Uhr-Menü) | große Zeit, Status, Pausieren/Fortsetzen, Beenden, Verwerfen; Unteransichten „Training beenden?“, „Einheit verwerfen?“ |
| Mehr zu <Übung> (⋯) | Übungshinweis, Notiz, Anleitung, Verlauf und Notiz, Scheibenrechner, Kleinster Gewichtsschritt |
| Aufwärm- oder Drop-Satz („+“) | Aufwärmsätze (Vorschlag bzw. Grund), Drop-Satz („nach Satz n“ bzw. „nach dem ersten Satz“), Abbrechen |
| Verlauf und Notiz | Notiz, Scheibenrechner (Schalter, Leergewicht, Seiten), kleinster Gewichtsschritt, letzte 5 Einheiten, Speichern |
| Satz ändern | Stepper je Erfassungsart, RIR, Drops, Fehler, Speichern/Löschen/Abbrechen |
| Drop-Satz | kg/Wdh, Versagen, Erfassen/Speichern/Löschen |
| Scheiben | Zielgewicht, exakt (Stapel je Seite), darunter/darüber, unter Leergewicht |
| Picker (Gerät besetzt? / Tauschen / Hinzufügen / Auswahl) | *Tauschen (N23, E9):* Titel „Statt <Übung>“, höchstens drei Vorschläge (Zeile ≥ 56 px, i für Details, Klären-Markierung), „Andere Übung suchen“ (Rahmen) wechselt im selben Sheet zur Suche, dort „Zurück zu den Vorschlägen“; ohne Vorschlag gleich die Suche. Suche, Filter, „Zurück zu X“, Abschnitte, Neue Übung. *Hinzufügen:* Mehrfachauswahl mit Reihenfolgenummer, untere Leiste mit Supersatz-Schalter, Zähler „n gewählt“ und „Hinzufügen“. *Auswahl (`select`, fehlende Geräte):* Häkchen, Vorauswahl, „Übernehmen“ auch leer, ohne Supersatz und Anlegen. *Detail* im selben Sheet mit Zurück |
| Übungshilfe | Art, Muskeln, Belastung, Gerät, So geht's, Schulter, Fehler, Alternativen, Fußnote; künftig Medienfläche |
| Wenig Zeit? | Chips 30/45/60/Eigene, NumStepper, Vorschau mit Icons und Warnung, Starten-Varianten |
| Wochentag | Routinen als Radio-Karten, Ruhetag, Uhrzeit, Zählt zum Soll, Hinweis Erinnerung |
| Routine-Menü / Umbenennen / Neue Routine | Aktionsliste; Formular; Startpunkte, A/B-Namen, Fehler, Anlegen (busy) |
| Wochenplan anpassen? | Tag alt → neu, Mittwoch-Schalter, Soll-Vorschau, Übernehmen/Nicht jetzt |
| Plan vorschlagen | Wizard 3 Schritte (Rahmen, Vorschau, Übernehmen?) |
| Warum? | Was die App sieht, Grundlage (Quellenzeilen), Verstanden/Nicht mehr zeigen |
| Sätze je Gruppe / Alle Hinweise | Volumentabelle, „Wie wird gezählt?“; vollständige Hinweisliste |
| Optionen zum Tipp | Nicht mehr zeigen, Tipps einstellen |
| Editor-Sheets | Routine-Menü (Zählt als, Kopieren, Verwerfen, Löschen), Block (Name, Hinweis, weglassbar), Cardio (Rolle, Aktivität, Dauer, Intensität, Zone 2), Übung (Sätze, Halten, je Seite, Wdh, Pause + Chips, Supersatz), Block hinzufügen (Kacheln) |
| Übung bearbeiten / Neue Übung | Name, Schulter-Warnung, Art, Muskeln, Hauptmuskel, Muster, Erfassung, Belastung, Hinweis, Ausführung |
| Einschränkung | Bereich, Seite, Art, Belastungen je „– / Hinweis / Meiden“, weitere, Notiz |
| Satz (Bearbeiten) | Art (Arbeit/Aufwärmen/Drop), Versagen, RIR, Fertig |
| Körpereintrag / Größe und Ziel | Messwerte, „Wirklich löschen?“ zweistufig; Größe, Zielgewicht |
| Einheit löschen? / Trotzdem abmelden? | Bestätigung Gefahr + Abbrechen; Liste des nicht Hochgeladenen |
| **Bestätigungsdialog (neu)** | ersetzt die 5 × `window.confirm`: Titel als Frage („Änderungen verwerfen?“), ein Satz Folge, Primäraktion als Verb („Verwerfen“, Gefahr-Stil bei Zerstörung), „Abbrechen“; Variante mit Liste. Als Sheet, Fokus auf „Abbrechen“ bei destruktiv |

Do: Titel benennt den Dialog, Escape/Hintergrund/Ziehen schließt, kein Autofokus. Don't: native `<dialog>`, `window.confirm`.

### 11.9 Plattform und Darstellung

| Baustein | Inhalt |
|---|---|
| Manifest / Statusleiste / Startbild | Kapitel 4.3, 2.2, 15.3 |
| Installationsanleitung iOS | 3 nummerierte Schritte mit Icons (`share`, `square-plus`, App öffnen), Hinweis iOS ≥ 16.4 |
| Mitteilungen | Muster für Pause, Timer, „Heute: <Routine>“, Upload, Wochenrückblick, Test; App-Icon einfarbig als Badge |
| iOS-Systemdialoge | nicht gestaltbar; davor eine Erklärkarte (Bluetooth, Health, Mitteilungen, Ort) mit „Weiter“ |
| Update-Hinweis (neu) | Leiste „Neue Version bereit · Neu laden“ (nie während einer laufenden Einheit; seit R7 in der Hinweisleiste der Tab-Seiten). „Was ist neu“ als Sheet entfällt (R7, G): es gibt keine gepflegte Änderungsliste, und ein Hinweis ohne Handlung widerspräche Einfach Regel 6 |
| Studio-Erkennung (geplant) | Banner „Im Studio? Einheit starten“, Erklärkarte zur Ortsfreigabe |
| Live-Aktivität (geplant) | Sperrbildschirm/Dynamic Island: Schritt, Pause-Countdown, Puls; Farben als Hex aus den Token-Tabellen (SwiftUI), Schrift System (SF), Akzent des Themes |
| Darstellung (neu) | Kapitel 5.3 |

---

## 12. Seiten

Jede Seite ist im Musterbuch als 390-px-Mockup vorhanden (die wichtigsten zusätzlich mit 360 px). Der Bildschirm im Gerätrahmen ist exakt 390 bzw. 360 px breit (Rahmen außen). Aufbau von oben nach unten, mit den Zuständen, die gezeigt werden.

### 12.1 Heute

- **Login:** Wortmarke + Bildmarke (groß, mittig oben), darunter seit 18. 12. 2026 ein Stockfoto (`fotos.md`), ein Satz, E-Mail, Passwort, „Anmelden“ (primär, breit). Zustände: lädt (busy), falsches Passwort (Feldfehler), offline („Ohne Netz kein Login“, Knopf gesperrt), Sitzung abgelaufen (Callout).
- **Start (Verschlanken N16/N25, gebaut in E3):** Kopf (Datum, Gruß; Sync-Badge nur offline bzw. solange Einheiten warten) → „Einheit fortsetzen“ (einzige Hauptaktion, solange eine läuft) → **Heute** (Erledigt-Karte bzw. Heute-Karte: KindIcon, Überzeile „Heute · <Uhrzeit>“, Titel, Dauer, Ablauf als Textzeile, „Starten“ 48 px mit Timer-Knopf 48 × 48 „Wenig Zeit?“; läuft eine Einheit, nur eine Textzeile) → Karte **Diese Woche** (Serie-Badge, Kalender, eine Satzzeile „Kraft 1/2 · Zone 2 20/40 min · 1 weitere Einheit“, neue Woche „Diese Woche geplant: …“, Tage vor dem Konto neutral; die ganze Karte führt zum Verlauf) → **Gewicht** als eine Zeile mit Feld und „Eintragen“ (Rahmen) bzw. „Heute … · Ø 7 Tage …“ mit Haken → Tipp → Gruppenbeschriftung „Weitere Routinen“ mit Routinenzeilen (Text ist kein Knopf; rechts „Wenig Zeit?“ und „Starten“ als Symbol-Ziele 44 × 44, Starten mit Rahmen `--control-border` und Symbol in `--primary-ink`) → Zeile **Zuletzt** (Datum, Art, Dauer, Sätze, Zone 2, Schulter) mit „Alle Einheiten“. Zeilen und Zeilengruppen sind keine Karten. Zustände: ohne Heute-Plan („Training starten“), laufende Einheit, offline, Upload wartet/Fehler, neues Konto (leere Woche, „Standardplan übernommen“). Seit 18. 12. 2026 trägt die Heute-Karte ein Stockfoto je Art und Geschlecht, wöchentlich wechselnd (Studio Hintergrund, Puls/Klar Streifen oben; `fotos.md`).
- **Einheit (Verschlanken N18/N19, gebaut in E8):** Kopfleiste → Schrittkopf als Überzeile (Blockhinweis als Text nur im ersten Schritt eines Blocks, sonst und unter 390 px über den Info-Knopf an der Überzeile; „je Seite“ an der Übung) → kompakte Übungskarten (Kopf, eine Hinweiszeile, Stepper-Paar 44 px, Satzraster mit „+“) bzw. Cardio-Timer oder Checkliste → Schrittnavigation. Pausen-Panel unten. Abschluss und Zusammenfassung als eigene Ansichten. Zustände: läuft, pausiert, Pause aktiv, Schritt erledigt, mit/ohne Gurt, gekürzt, beendet.
- **Verlauf → Einheiten** (N24; vorher eigene Seite „Einheiten“): Kopf „Verlauf“ mit „Nachtragen“ → Segmente → Hinweis wartend → Monatsgruppen (Eyebrow „Dezember 2026“) → Listenzeilen. Zustände: laden (Skelett), offline (nur Outbox + Banner), leer (ein Satz, „Zur Startseite“ als Hauptaktion, „Nachtragen“ im Kopf; E3), wartend.
- **Einheit bearbeiten / nachtragen:** Unterseiten-Kopf → (Nachtragen) Wizard-Kopf Schritt 1 „Was hast du gemacht?“ → Felder → Abschnitt **Sätze** je Übung (Satzzeilen, Volumen-Kontrollzeile) → **Ausdauer** (Segment Aufwärmen/Zone 2/Cardio/Cool-down, Aktivität, Minuten, Details) → **Puls** → **Energie** → Apple-Health-Schalter → Gefahrenzone „Einheit löschen“ → Speicherleiste. Zustände: `?id`, `?pending`, `?neu`, laden, Ladefehler, sauber/geändert, speichert, Validierung, Profil fehlt.
- **Körper (Verschlanken N17, gebaut in E3):** Titel → **Eintragen** (noch nicht eingetragen: Tag als Chip, Gewicht, „Eintragen“ als Hauptaktion, aufklappbar Körperfett/Umfänge; heute eingetragen: Zeile „Heute 78,4 kg · Ändern · + Tag“ ohne Hauptaktion, beide öffnen das Formular an derselben Stelle) → **Kennzahlenzeile** (Gewicht/Ø 7 Tage, 30 Tage, Ziel) → Akkordeon „Weitere Werte“ → **Verlauf** (Wert-Auswahl erst ab zwei Werten, Zeitraum-Segment, Diagramm, Tempo) → Zwischenziele → Akkordeon **Einträge** (Anzahl, letzter Tag; darin CSV) → Aktivitäten → Fotos-Zeile → „Wie wird gerechnet?“. Zustände: leer, ein Eintrag, heute eingetragen, Zeitraum zu kurz, Ziel erreicht, ohne Größe.
- **Verlauf (Verschlanken N20, N24; Auswertung gebaut in E3, Tab im Schnitt N):** Titel „Verlauf“ mit „Nachtragen“ → Segmente Überblick · Übungen · Schulter · Einheiten → *Überblick*: Satz aus Soll und Ist („Kraft-Soll erreicht, Zone 2 noch 20 min offen.“), Kennzahlenzeile (Krafttage, Zone 2 je mit „Soll …“ darunter, Weiteres Cardio), Zeile „Weitere Einheiten … · Ausdauer zusammen … (WHO-Richtwert 150 min)“, Tipp, Ausdauer-Säulen, dann Akkordeons mit Teaser (Sätze je Muskelgruppe, Trainingslast, Aktive kcal, Wochen im Detail samt Soll-Erklärung) · *Übung*: Auswahl, Kennzahl-Segment, Tipp, Liniendiagramm, Fakten, Tabelle · *Schulter* · *Einheiten* (siehe oben; Export unter Einstellungen → Daten). Zustände: laden, offline mit Stand, wartend eingerechnet, leer (ein Satz, „Training starten“, Zeile mit dem Wochenziel), Übung ohne Daten. Ohne Einheit seit 18. 12. 2026 Leerzustand mit Stockfoto statt Icon (`fotos.md`).
- **Einstellungen (Verschlanken N14, gebaut in E2):** Titel → Gruppe **Training** (Link-Zeile Trainingsprofil mit Kurzfassung; „Routinen & Wochenplan“ ist seit N24 der Tab „Plan“) → **Über dich** (Akkordeons Körperprofil, „Puls & Verbindungen“ mit Pulsgurt, Puls aus Apple Health, Apple Health) → **In der App** (Im Studio, Tipps, Mitteilungen, Darstellung) → **Konto** (Daten mit beiden CSV-Exporten, Link „Über die App“) → „Abmelden“ als Textknopf in `--destructive-ink` (Rückfrage bleibt). Zugeklappt zeigt jede Zeile ihren Stand („Ton an · Vorwarnung aus · 7 Scheiben“), Handlungsbedarf als Markierung („1 offener Puls-Import“, „Erst installieren“). Keine gefüllte Fläche auf der Seite (N6), Unterüberschriften in Akkordeons `h4.tl-group-label`. Zustände: offline (Hinweise in den Akkordeons), ungespeichert (Körperprofil mit Markierung), Mitteilungen blockiert bzw. nicht installiert.
- **Trainingsprofil (Verschlanken N15, gebaut in E2):** Unterseiten-Kopf („Alle Fragen sind freiwillig.“) → **Das Wichtigste** (Erfahrung, Tage und Zeit, Ziele als Chips mit „Gewichten“, Gesundheit) → Karte **Einschränkungen** immer offen → **Genauer** (Alltag, Schwerpunkt, Geräte) → **Vorlieben** (Aufteilung und Übungen, Was fällt schwer?) → **Plan und Löschen** (Link „Plan aktualisieren“ bzw. „Plan neu vorschlagen“, Akkordeon „Löschen“ nur mit Inhalt, Rückfragen als Sheet). Jede Frage ein Akkordeon mit Antwort bzw. „Noch offen“ im Teaser, „geändert“ bzw. „Eingabe prüfen“ als Markierung, Info-Knopf statt „Warum fragen wir das?“; Leiste „Verwerfen · Speichern“ nur bei einer Änderung.
- **Plan (Verschlanken N21/N22/N24/N25, gebaut in E9, Tab seit Schnitt N):** Tab-Kopf „Plan“ mit Unterzeile „Wochenplan und Routinen“, ohne Zurück-Knopf → **Woche** (eine Zeile je Trainingstag ≥ 56 px, darunter „Ruhetage: …“ mit „+ Tag“; Soll-Zeile „Soll: …“, „seit …“ nur nach einer Änderung) → Plan-Check als Akkordeon → Karte „Plan aktualisieren“ („n Vorschläge · z. B. …“) bzw. „Plan vorschlagen“ (nur online) → **Routinen** (Griffe erst nach „Sortieren“) → Neue Routine (Startpunkte: „Ganzkörper A/B (empfohlen)“ vorgewählt, Kopie der Kraft-Routine, Leer; Standardvorlagen und weitere Kopien unter „Weitere Startpunkte“) → Link Übungen verwalten. Zustände: laden, Standardvorlagen, offline, Entwurf-Badge, leerer Wochenplan („Noch kein Trainingstag“ mit „+ Tag“). Seit 18. 12. 2026 je Routine ein festes Stockfoto nach Art (56 px) statt des Art-Icons (`fotos.md`).
- **Routineneditor:** Editor-Kopf → Entwurf-Banner → leere Routine (Block-Kacheln) bzw. Blockkarten (Typ-Icon, Name, weglassbar, Summe, Items mit Supersatz-Verbindern, „Übung“) → „+ Block“ → Speicherleiste. Zustände: `?id=neu`, laden, nicht gefunden, Feldfehler, offline.
- **Übungen:** Unterseiten-Kopf → **Eigene Übungen** (leer) → Neue Übung → **Katalog** (Suche, Filter-Chips, Liste, keine Treffer).

### 12.2 Geplant

- **Onboarding** (neues Konto): festgelegt im Paket „Einfach & Onboarding“ (4. 12. 2026): Willkommen (seit 18. 12. 2026 mit Stockfoto, `fotos.md`) → Über dich → Training (mit Zielen) → Zustimmung → Gesundheit → Dein Plan (Vorschlag übernehmen, Standardplan nur als Alternative, „Später“ legt nichts an) → Fertig. Theme, Mitteilungen und Installieren gehören **nicht** ins Onboarding (Studio ist Standard; Darstellung in den Einstellungen, Mitteilungen und Installieren nach der ersten Einheit). Der Abschnitt „Seite: Onboarding“ im Musterbuch zeigt noch den früheren Ablauf und wird im Paket „Einfach & Onboarding“ neu gezeichnet.
- **Konto & Freunde:** Kontobereich in Einstellungen; Einladung (Code groß, Kopieren, Teilen, QR); Code eingeben; Registrierung; Passwort ändern/vergessen (Mail gesendet, Link ungültig); Konto löschen (Gefahrenzone → Sicherheitsfrage → Passwort → endgültig); Datenschutz (Langtext-Layout, 65 ch); Zustimmung beim ersten Login (Checkbox, Weiter gesperrt); Datenexport JSON (Fortschritt, Download); E2E (Passphrase mit Stärkeanzeige, Wiederherstellungscode anzeigen/bestätigen, Entsperren, falsche Passphrase, gesperrte Felder „verschlüsselt“ mit `lock`).
- **Fehlerseite** (`+error.svelte`): 404 („Seite nicht gefunden“ + Start), unerwarteter Fehler (+ Neu laden), offline nicht gecacht.
- **Über die App:** Version (Commit), Lizenzen (Inter/Archivo OFL, Lucide ISC), Quellen der Rechnungen, Datenschutz-Link.
- **Plan aktualisieren:** Vergleich bestehend ↔ Vorschlag als Diff-Zeilen (hinzu `--success`, weg `--destructive`, geändert `--info`, jeweils mit Icon `plus`/`minus`/`pencil`), Häkchen je Änderung, „Alle/Keine“; Frage-Karte mit Antwort-Chips; Ergebnis mit Rückgängig.
- **Paket 4:** Aktivität außerhalb (Formular, Listeneintrag mit eigenem KindIcon); Puls-Import (Quelle, Fortschritt, Ergebnis, Fehler); weitere Messwerte; Fortschrittsfotos (Raster 3-spaltig, Vergleich mit Schieber, Upload-Fortschritt, Platzhalter, Löschen, Datenschutzhinweis „nur für dich sichtbar“).
- **Paket 5+6:** Chat (Eingabe unten, Blasen, Streaming-Punkte, Datenbezug als Quellenzeile, Fehler, Datenschutzhinweis, Vorschlagschips); Ernährung (Tagesring, Balken je Makro, Eintrag); Teilen (Sheet, Teilkarte 1080 × 1350 im aktuellen Theme ohne persönliche Daten außer gewählten Werten); Programmgenerator (Wizard); Schlaf (Eintrag, Wochenbalken).
- **Auswertung Paket 3:** Zeitraum Woche/Monat/Jahr, Kalender/Heatmap, Belastung, Muskelkarte, Meilensteine, Wdh-Rekorde, Serie pausieren.

---

## 13. Navigation

- **Tab-Leiste** (5 Tabs, Revision Verschlanken N24, 6. 12. 2026): Start · Plan · Verlauf · Körper · Einstellungen (vorher Start · Einheiten · Körper · Auswertung · Einstellungen, /plan als Unterseite unter Start bzw. Einstellungen). Auf Unterseiten bleibt der zuletzt besuchte Tab hervorgehoben (`aria-current="true"`). „Zurück“ führt dorthin, beim Direktaufruf zum Start. Alte Pfade /einheiten und /auswertung leiten nach /verlauf weiter (Segment „Einheiten“ bzw. Überblick; Push-Wochenrückblick öffnet weiter /auswertung), der Zähler wartender Einheiten steht am Tab „Verlauf“.
- **Hierarchie:** Start → Einheit (Vollbild-Ablauf ohne Tabs) · Plan → Routineneditor, Plan aktualisieren (ohne Tabs), Übungen (mit Tabs) · Verlauf (Segmente Überblick · Übungen · Schulter · Einheiten) → Bearbeiten/Nachtragen (ohne Tabs) · Körper → Fotos (mit Tabs), Aktivität (ohne Tabs) · Einstellungen → Trainingsprofil (ohne Tabs), Darstellung (Akkordeon), Konto → Verschlüsselung, Über die App.
- **Sheets** für Aufgaben im Kontext, **Unterseiten** für längere Formulare mit Speicherleiste, **Wizard** für mehrstufige Abläufe.
- **Chat** (geplant, G): als Eintrag im Verlauf („Frag deine Daten“), kein sechster Tab.
- **Anker** `#studio`, `#tipps`, neu `#darstellung`, `#konto`.

---

## 14. Barrierefreiheit (WCAG 2.2 AA)

| Kriterium | Umsetzung |
|---|---|
| 1.4.3 Kontrast Text | ≥ 4,5 : 1 für jeden Text-Token auf jeder Fläche, auch auf getönten Flächen (geprüft, 4.4) |
| 1.4.11 Nicht-Text-Kontrast | Rahmen von Bedienelementen, Schalter aus, Fokus, Icons, Diagrammlinien ≥ 3 : 1 (`--control-border`, `--ring`, `--icon`, `--chart-*`) |
| 1.4.1 Nicht nur Farbe | aktiver Tab: Farbe + Balken/Pille/Punkt + Strichstärke; Zustände mit Icon; Diagramme mit Strichart/Beschriftung; Puls-Zone als Text |
| 1.4.4 / 1.4.10 Zoom, Umbruch | Layout ab 360 px ohne horizontalen Scroll; Text bis 200 % ohne Abschneiden (Titel umbrechen, `text-wrap: balance`) |
| 1.4.12 Textabstände | keine festen Höhen für Textcontainer |
| 2.4.7 / 2.4.11 Fokus sichtbar, nicht verdeckt | 3 px `--ring`; `scroll-padding` für Kopf, Tab- und Speicherleiste |
| 2.5.7 Ziehen | Umsortieren auch per Tastatur bzw. Nach-oben/unten im Menü; Sheet schließen auch per X/Escape |
| 2.5.8 Zielgröße | Minimum 24 px, hier durchgehend ≥ 44 px |
| 3.3.1 / 3.3.3 Fehler | Fehlertext am Feld mit Icon, Vorschlag zur Behebung |
| 4.1.2 / 4.1.3 Rollen, Status | echte Radios/Checkboxen/Switches, `role=status` für Speicherstatus und Offline-Banner, `role=alert` für Fehler |
| Bewegung | `prefers-reduced-motion`: nur Deckkraft, kein Schimmer, kein Pokal-Sprung |
| Sprache, Screenreader | `lang="de"`, Icons `aria-hidden`, Icon-Knöpfe mit `aria-label`, Sheets mit Titel und Fokusfalle (bits-ui) |

---

## 15. Technik-Architektur

### 15.1 Heutige Kontrastverstöße, die das Konzept behebt

| Kombination (hell) | heute | neu |
|---|---|---|
| `--acc` als Textfarbe auf Hintergrund/Karte/Soft | 2,93 / 3,15 / 2,64 | `--primary-ink` ≥ 4,5 |
| Weiß auf `--acc` (`.primary`, 11 × `#fff`) | 3,15 | `--primary-foreground` aus Kontrast (Studio: dunkel) |
| `--success` als Text auf Karte | 3,68 | `--success-ink` ≥ 4,5 |
| `--line` als Rahmen von Eingaben, Schalter aus | 1,39 (dunkel 1,30) | `--control-border` ≥ 3 |
| `--acc` als Fläche gegen Hintergrund | 2,93 | `--primary` ≥ 3 gegen Hintergrund und Karte |

### 15.2 Umschaltung

- `<html data-theme="studio|puls|klar" data-mode="light|dark">`. In der App ist `data-mode` immer der **aufgelöste** Modus: Das Startskript löst „auto“ über `matchMedia` auf und hängt einen `change`-Listener an. `tokens.css` kennt zusätzlich `data-mode="auto"` mit `prefers-color-scheme` (Musterbuch und Rückfall ohne JS).
- Tailwind: `@custom-variant dark (&:where([data-mode='dark'], [data-mode='dark'] *));`. Die 14 `dark:`-Klassen in `components/ui` bleiben unverändert.
- `color-scheme` je Modus ist Pflicht (native Datumsfelder, Scrollbalken, Farbwähler).
- Beim Wechsel `data-theme-switching` für einen Frame (keine Übergänge).
- Ebenen: `@layer theme, tokens, base, components, utilities;` Die Nutzerfarben stehen ohne Ebene in `<style id="tl-user-colors">` und gewinnen dadurch.
- **Tokens werden erzeugt** (G): `web/scripts/tokens.mjs` (Inhalt wie `gen/generate.mjs`) schreibt den Token-Block in `app.css` bzw. `tokens.css`. Ein Unit-Test prüft, dass die Datei dem Generator entspricht.

### 15.3 Kein Flackern, theme-color, iOS

- Ein Inline-Startskript in `app.html` vor `%sveltekit.head%` (< 1 KB) liest `tl-appearance` (in try/catch), setzt `data-theme`/`data-mode`, hängt den gecachten Nutzer-CSS-Text an und setzt `theme-color` aus der Tabelle 4.3. Der Quelltext liegt als Konstante in `lib/appearanceBoot.js`. Ein Test vergleicht ihn mit `app.html` und führt ihn in `node:vm` aus.
- **Manifest** bleibt statisch (Studio dunkel).
- **iOS-PWA:** `apple-mobile-web-app-status-bar-style` bleibt `default`, weil es nur beim Start gelesen wird. Ob die Statusleiste bei manuellem „Hell“ unter dunklem System passt, **auf dem Gerät prüfen**.
- **Capacitor-App:** neues Swift-Plugin `Appearance` (registriert wie `HeartRate`/`Health`). Es setzt `overrideUserInterfaceStyle` (`.light/.dark/.unspecified`) sowie `webView`/`scrollView.backgroundColor` = Hex des Themes. Damit passen Statusleiste, Tastatur, Datums-Räder und `prefers-color-scheme` im WKWebView. Die Wahl wird zusätzlich in `UserDefaults` gesichert und in `viewDidLoad` angewendet. Keine npm-Abhängigkeit.

### 15.4 Migration der Altnamen

1. Die Theme-Blöcke ersetzen `:root` + `@media`. **Studio** übernimmt die Rolle des heutigen Aussehens: in R1 mit den Farben aus R0 (Signalorange H 52, neutrales Grau) und den Korrekturen aus 15.1, Archivo und die eckigen Formen folgen in R2. Klar und Puls kommen erst in R4 dazu.
2. Altnamen zeigen vorübergehend auf neue Tokens: `--bg → --background`, `--ink → --foreground`, `--mute → --muted-foreground`, `--soft → --muted`, `--line → --border` (in Eingaben/Schaltern/Knöpfen auf `--control-border` umstellen), `--acc → --primary` (27 × `color:` → `--primary-ink`), `--sup → --info` (27 × `color:` → `--info-ink`; Fokus → `--ring`), `--c-z2/--c-line → --chart-1`, `--c-warm → --chart-2`, `--on-color →` passendes `--on-*`.
3. Feste Farben ersetzen: 11 × `#fff` → `--primary-foreground` bzw. `--on-*`; Gruppe A–D `#f4a259/#2a1600` → `--group-*`/`--on-group-*`; `rgba(127,127,127,.35)` → `--border`.
4. Überschriften: `.sec` (8 Kopien), `h2.ct`, `h3.sec` → `SectionTitle.svelte`; Seitentitel → `PageHeader.svelte`.
5. Varianten zusammenführen: `Segment.svelte`, `Chip.svelte`, `ChoiceCard.svelte`, ein Schalter (`input.switch` + Zeile `SettingRow.svelte`), `Message.svelte`, `ConfirmSheet.svelte`, `EmptyState.svelte`, `Skeleton.svelte`.
6. Aufräumen: Altnamen entfernen, sobald kein `var(--acc|--sup|…)` mehr vorkommt (Test mit Verbot).

### 15.5 Speicherung

`localStorage` **`tl-appearance`** = `{ v: 1, theme, mode: 'auto'|'light'|'dark', colors: { <theme>: { accent, info, icon, chart } } }`. Ein Wert ist eine Paletten-ID, `'accent'` (nur Hinweise/Icons) oder `{ custom: '#rrggbb' }`. Dazu der Cache **`tl-appearance-css`** = fertiger CSS-Text (gebaut R5 als reiner Text statt `{ algo, css }`: das Startskript fügt ihn ohne Parsen als `<style id="tl-colors">` ein und bleibt unter 1 KB; gegen einen veralteten Stand rechnet das Layout ihn bei jedem Start neu, sobald eigene Farben gewählt sind, `syncColorCache`). **Beide Schlüssel gehören in `DEVICE_KEYS`** (`account.js`), sonst löscht Abmelden die Darstellung. Begründung für das Gerät: Die Login-Seite erscheint schon im gewählten Theme, das Startskript liest synchron, und der Modus ist gerätetypisch. Später optional „Auf allen Geräten verwenden“ über `users.appearance` (neue Migration + `userField`).

### 15.6 Tests

- `themeColor.test.js` neu als Matrix über 6 Kombinationen: `THEME_BG_HEX` = `--background` je Block; `--on-*` ≥ 4,5; `*-ink`/Text ≥ 4,5 auf allen Flächen inkl. der `-soft`-Flächen **aller** Rollen (Kreuzpaare); `--control-border`/`--ring`/`--icon`/`--chart-*` ≥ 3. Die Ausnahme „success hell“ entfällt. Der Svelte-Scan verbietet `color: var(--acc|--primary)`, Hex/`rgba()` in Komponenten-Styles, `prefers-color-scheme` außerhalb von Boot/Tokens und `light-dark()`.
- Neu: `contrast.test.js` (Referenzwerte), Eigenschaftstest `deriveRoles` (alle Töne × Chroma × Helligkeit × 6, mit allen getönten Flächen), Paletten in allen Rollen, „keine Palettenfarbe erzeugt einen Ähnlich-Hinweis (beide Modi)“, „Standardwahl erzeugt keinen Angepasst-Hinweis“, Normalisierung `tl-appearance`, Boot-Skript im `vm`, `DEVICE_KEYS`.
- Svelte-Scan: Plan-Check, Tipps und Planvorschlag (`PlanCheck`, `CheckItems`, `WhySheet`, `TipCard`, `TipLine`, `SuggestSheet`) enthalten kein `--warning`.
- E2E `appearance.spec.js`: Theme/Modus wählen und neu laden (`data-*` steht bei `DOMContentLoaded`, `theme-color` passt), `auto` mit Systemwechsel, eigene Farbe nachmessen, Abmelden behält die Darstellung. `ui.spec.js` je Theme für Touch-Ziele (Segment-Felder, Chips und Kalenderzellen eingeschlossen) und horizontalen Scroll.

### 15.7 Konflikte mit CLAUDE.md (dort nach der Umsetzung anpassen)

| Stelle | heute | neu |
|---|---|---|
| „dunkel per `prefers-color-scheme`, `dark:`-Variante ebenso“, „kein Umschalter“ | Media Query | `data-mode` (aufgelöst), `@custom-variant` auf das Attribut |
| „`theme-color` und Manifest = Hex von `--background`“ | 2 statische Metas | eine dynamische Meta; statisch nur Rückfall; Manifest = Studio dunkel |
| „Tokens über `prefers-color-scheme`, kein `light-dark()`“ | – | Tokens über `data-theme`/`data-mode`; `light-dark()` bleibt verboten |
| „`--on-color` … außer `--success` hell“ | ein Token + Ausnahme | `--on-*` je Rolle, keine Ausnahme |
| „Farben über `--success`/`--destructive`, keine Hex-Werte“ | 11 × `#fff` | verschärft, Test verbietet Hex in Komponenten |
| `--sup` = `--ring` | gekoppelt | getrennt (`--info` wählbar, `--ring` fest) |
| `DEVICE_KEYS` | ohne Darstellung | + `tl-appearance`, `tl-appearance-css` |
| iPhone-Plugins `HeartRate`, `Health` | – | + `Appearance` |
| „Abschnittsüberschriften … tragen ein Icon“ | 13-px-Versalzeile | `SectionTitle.svelte`, 21–25 px, immer mit Icon (Studio Kachel) |
| Schriften „Inter (400–600) + Barlow Condensed 600/700“ | fest | Inter als 100–900 deklariert, Archivo 800 (Breite 75–125 %) statt Barlow Condensed, `--font-heading`/`--font-display` je Theme |
| „`ui.spec.js` prüft Touch-Ziele“ | ein Theme | je Theme, inkl. Segment-Labels |

---

## 16. Umsetzungsreihenfolge (Pakete)

Jedes Paket ist ein eigener Branch und PR mit Tests im gleichen Commit. Nach jedem Paket ist die App vollständig nutzbar. **R0 ist erledigt.** Studio weicht damit sichtbar vom heutigen Stand ab; die Änderung kommt deshalb in zwei kleinen Schritten (Farben in R1, Schrift und Formen in R2) statt als ein Bruch.

| Paket | Inhalt | Sichtbar für den Nutzer | Tests |
|---|---|---|---|
| **R0 Studio-Recherche** (erledigt, 4. 12. 2026) | Vorbild-Studio ausgewertet (Recherche-Notiz nicht im Repo), Studio-Palette, Standardakzent, Schrift und Formen abgeleitet, Konzept 3.2 belegt; 18.2 entschieden (Studio) | – | – |
| **R1 Token-Fundament** | Generator, Ebenen, Vierer-Rollen, `--control-border`, `--ring` getrennt, Altnamen umgehängt, Hex entfernt, Theme **Studio** mit den Farben aus R0 (Signalorange H 52, Graphit, neutrales Grau), Schrift und Formen noch wie heute | leicht (Orange etwas gelber, Grau statt Braunschwarz, Kontrastkorrekturen) | `themeColor`-Matrix mit Kreuzpaaren, Hex-Verbot, `--warning`-Verbot |
| **R2 Überschriften + Grundbausteine** | `PageHeader`, `SectionTitle`, `Segment`, `Chip`, `ChoiceCard`, `SettingRow`, `Message`, Knopf-Varianten vereinheitlicht; Studio-Schrift Archivo (statt Barlow Condensed) und Studio-Formen (eckig, Hervorhebungskarte, Tab-Leiste) | **ja: auffälligere Überschriften, neue Studio-Schrift** (Rückmeldung zu Einstellungen) | `whitespace`, `ui.spec` |
| **R3 Umschaltung + Darstellung** | Startskript, `data-mode`, `theme-color`, `DEVICE_KEYS`, Abschnitt Darstellung (Modus; die Theme-Karten erscheinen mit R4), Swift-Plugin `Appearance` | Moduswahl | Boot im `vm`, `appearance.spec` |
| **R4 Puls + Klar** (gebaut 6. 12. 2026, Protokoll `docs/protokoll/2026-12-06-redesign-r4.md`) | Token-Blöcke und Formtokens (Zahlen, Kennzahl-Kacheln, Abschnittstitel ohne Kachel), Tab-Leiste/Sheet/Karten-Varianten über Tokens | drei Themes | `ui.spec` je Theme |
| **R5 Eigene Farben** (gebaut 6. 12. 2026, Protokoll `docs/protokoll/2026-12-06-redesign-r5.md`) | Engine (`lib/color.js`), Farbzeilen, Cache-CSS, Hinweise | Farbwahl | Eigenschaftstest, E2E Nachmessen |
| **R6 Logo + Name** (gebaut 6. 12. 2026) | Richtung A umsetzen (entschieden), kleine Variante als Favicon 16/32, PNGs, Splash, Manifest; Name „Valo“ mit Wortmarke VALO (Revision Kapitel 2); iOS-AppIcon und Anzeigename der iPhone-App erst in der iOS-Phase (Web zuerst) | neues Icon, neuer Name | Smoke-Test Manifest, `brand.test.js`, `marke.spec.js` |
| **R7 Querschnitt** (gebaut 6. 12. 2026, Protokoll `docs/protokoll/2026-12-06-redesign-r7.md`) | Skelette, Leerzustände, Offline-Banner, `ConfirmSheet` statt `window.confirm`, `+error.svelte`, Update-Hinweis, Über die App (war seit F3 da) | ruhigere Zustände | E2E je Zustand |
| **R8 Neue Pakete** | Paket 3/4/5+6, Freunde, Plan aktualisieren, Übungsmedien bauen direkt nach Musterbuch | laufend | je Paket |

---

## 17. Musterbuch

- **Eine Datei**, ohne externe Anfragen: `dist/musterbuch.html`. Sie enthält Schriften (base64), Icons (Lucide-Pfade inline), Logos, `tokens.css`, `base.css`, alle Abschnitte und `theme.js`. Kopfleiste mit Theme, Modus und Farben (gleiche Ableitung wie in der App), Inhaltsverzeichnis, Abschnitte, Gerätrahmen mit Bildschirm exakt 390 px (iPhone 12, Safe Areas 47/34) bzw. 360 px; der Rahmen liegt außen.
- **Bau:** `node build.mjs` (Lint: Präfixe, keine Hex-Farben, keine externen Ressourcen, keine Text-Glyphen als Icons). Mit `--strict` brechen Hinweise ab. Reihenfolge = `sections.json` = Kapitel 11 und 12: Grundlagen → Navigation → Bedienelemente → Rückmeldungen → Container → Diagramme → Im Studio → Sheets → Plattform → Seiten heute → Seiten geplant (`--plan` zeigt zum Vergleich die Reihenfolge der Arbeitspakete).
- **Prüfung:** `node check-contrast.mjs` (alle Paare inkl. Kreuzpaare, Paletten-Abstand, keine Angepasst-Hinweise bei Standardwahl) und `node shots.mjs` (Screenshots, horizontaler Scroll bei 360/1280).
- **Ablage im Repo** (4. 12. 2026): gebaute Datei `design/musterbuch.html`, dazu `design/logo/` und `design/licenses/`; dieses Konzept liegt unter `docs/konzepte/design.md`. Die Quellen des Musterbuchs (`gen/`, `sections/`, `build.mjs`, `check-contrast.mjs`) bleiben wegen der Größe außerhalb des Repos; die Token-Erzeugung liegt seit R1 in `web/scripts/tokens.mjs`.
- **Arbeitspakete und Präfixe:**

| Abschnitt (id) | Titel | Paket | Präfix | Bausteine |
|---|---|---|---|---|
| `intro` | Einleitung & Prinzipien | 0 | `mb-intro-` | Prinzipien (Einhand im Studio, schlechter Empfang, Ausdauer zuerst) · Legende Status heute / Branch / geplant / neu · Lesehilfe: Zustände nebeneinander, Verwendungsort |
| `logo` | Logo & App-Icon | 0 | `mb-logo-` | Logo / App-Icon: Richtung A entschieden, B/C zum Vergleich (farbig, einfarbig, auf Akzent, App-Icon 1024 px, maskable, iOS-AppIcon, Splash) · Kleine Variante unter 24 px (Favicon 16/32) · Wortmarke „Trainingslog“ (Login-Titel, Manifest name/short_name) |
| `themes` | Drei Themes | 0 | `mb-themes-` | Theme-Überblick Studio / Puls / Klar × Hell / Dunkel (6 Kombinationen nebeneinander) · Charakter je Theme (Schrift, Form, Radius, Schatten, Bewegung) |
| `farben` | Farben | 0 | `mb-farben-` | Farb-Tokens (Flächen, Text, Linien, Rollen-Dreier Fläche/Schrift/Text) · Systemfarben je Zustand (Erfolg, Fehler, Warnung, Hinweis, Bestwert Gold, Puls-Zonen unter/in/über) – ersetzt die fehlenden semantischen Tokens · Paletten je Theme und Ableitung „Eigene Farbe“ · Kontrastmatrix live (WCAG 2.2 AA, alle 6 Kombinationen) · theme-color / Manifest-Farben je Theme und Modus |
| `typo` | Typografie & Überschriften | 0 | `mb-typo-` | Typografie (Inter variabel, Archivo breit, Skala) · Zahlen-Typo (Timer, Uhr, KPI, Kacheln, Pause; tabellarische Ziffern) · Überschriften-System (Seitentitel, Abschnittsüberschrift mit Icon-Kachel, Kartentitel, Label, Überzeile) · Vorher/Nachher: Abschnittsüberschriften der Einstellungen |
| `raster` | Raster, Form & Bewegung | 0 | `mb-raster-` | Abstände/Raster (max. 760 px, Rand, Abstand zur Tab-Leiste) · Radien je Theme · Schatten/Erhebung · Bewegung (Kurven, Dauern, Druck, Sheet, Pausen-Panel, Toast, Chevron, reduzierte Bewegung) · Fokus-Ring · Safe Areas · Touch/Native-Feeling (Tap-Highlight, Markieren, touch-action) |
| `icons` | Icons | 0 | `mb-icons-` | Icons (Lucide, Größen 16/20/24/32, Strich, Farbe --icon) · Icon-Bestand (alle genutzten und geplanten Symbole mit Bedeutung) · Art-Kachel KindIcon (Kraft, Ausdauer, groß/klein; geplant: Aktivität außerhalb) |
| `nav` | Navigation & Seitenrahmen | 0 | `mb-nav-` | Tab-Leiste (aktiv, Unterseite aria-current=true, unter 390 px) · Seitenkopf Tab-Seite (nur Titel, mit Aktion) · Seitenkopf Startseite (Datum, Gruß, Sync-Badge) · Seitenkopf Unterseite (Zurück + Titel + Unterzeile) · Link-Zeile zu Unterseite · Anker-Sprung (#studio, #tipps) · Stepper-/Wizard-Kopf (Schritt n/m) |
| `buttons` | Knöpfe | 1 | `mb-btn-` | Button (Standard, Primär, Sekundär, Ghost, Gefahr, Gefahr-Kontur, Link, groß, breit; deaktiviert, busy, gedrückt) · Icon-Button (rund 44 px, weich, primär; Budget-Timer) · Sheet-Aktionsliste (Icon + Text, Löschen, Offline-Hinweis) |
| `eingaben` | Eingabefelder | 1 | `mb-input-` | Texteingabe (Text, Zahl, Fehler, Platzhalter „optional“) · Suchfeld (Treffer, keine Treffer) · Select (nativ) · Datum/Zeit (nativ, color-scheme je Modus) · Textarea · Validierung (Grenzen, erste Prüfung nach „Weiter“) |
| `auswahl` | Auswahl & Stepper | 1 | `mb-pick-` | Stepper Satz (−/Eingabe/+, Label oben) · NumStepper · Stepper Formular (ein/mehrere Schritte, Grenzen, ungültig) · Dauer-Stepper Timer (−5/−1/+1/+5) · Segment-Steuerung (2/3/4 Felder, abwählbar) · Tabs · Chips (Filter, Mehrfach, Radio, Scheiben mit Sperre) · Radio-Karten · Schalter (Zeile mit Hilfe, deaktiviert) · Schieberegler Schulter 0–10 · Skalen-Raster Anstrengung 1–10 · RIR-Auswahl (0–4+, Versagen, eingeblendet) · Griff (Umsortieren, gegriffen, Tastatur) · Supersatz-Verbinder · Mehrfachauswahl-Marke |
| `feedback` | Rückmeldungen | 1 | `mb-fb-` | Rückgängig-Hinweis (über Tab-Leiste, Savebar, Pausen-Panel, offenes Sheet) · OkText · Inline-Meldungen (Status, Fehler, Feldfehler, OK, Notiz) · Speicherstatus (Speichert … / Gespeichert / Nicht gespeichert) · Warnbox · Hinweiszeile Steigerung/Rückstufung · Tipp-Karte (5 Kategorien, kompakt) · Tipp-Zeile · Hinweisliste Plan-Check · Badge (Sync, Serie, Heute geplant, noch nicht hochgeladen, Entwurf, Eigene, Vorschlag, weglassbar, pausiert) · Tooltip/Popover |
| `zustaende` | Zustände | 1 | `mb-zst-` | Leerzustand-Muster (klein in Karte, groß als Seite) · Ladeskelette (Liste, Kacheln, Diagramm, Karte, Sheet; ohne Schimmer bei reduzierter Bewegung) · Offline-Banner global (offline, wieder online, Upload läuft, Upload-Fehler mit Wiederholen) · Wartend/Upload · Gesperrt · Fehler beim Laden · Fortschritt (Balken, Punkte, Prozent, unbestimmt) |
| `karten` | Karten & Listen | 2 | `mb-card-` | Karte (Basis, hervorgehoben, leer, Formular, Liste in Karte) · Abschnitt (Überschrift + Intro + Karte) · Listenzeile Einheit · Listenzeile Routine · Listenzeile Start-Routine · Listenzeile Wochentag · Listenzeile Übung (Eigene, Meiden/klären) · Listenzeile Körpereintrag · Einstellungszeile (Schalter, Gerätestatus) · Aufklapp-Bereich (Standard, Info, Snippet, trail) · Banner in der Seite (Entwurf, Konflikt) · Sticky-Speicherleiste · Methoden-Liste „Wie wird gerechnet?“ · Quellenzeile · Avatar/Initialen · Gefahrenzone-Abschnitt |
| `daten` | Kennzahlen & Tabellen | 2 | `mb-data-` | Kennzahl-Kachel (Icon, Zahl, Soll, Balken/Punkte, klickbar, leer) · Wochenkalender Mo–So · Fakten-Zeile · Tabelle (scrollbar, wartende Zeilen) · Volumentabelle (aufklappbar) · Energie-Karte (kcal-Bereich, Quelle „aus Puls“, Methodenwahl) |
| `charts` | Diagramme | 2 | `mb-chart-` | Liniendiagramm (Raster, Ø-Linie, Ziellinie, Endwert, Fadenkreuz, Tooltip, wartend) · Wochen-Säulen (gestapelt, Soll-Treppe, WHO-150-Linie, Legende) · Timer-Ring (läuft, pausiert, Zone 2) · Scheiben-Stapel · Diagrammfarben (wählbar, Strichart) · Zeitraum-Umschalter Woche/Monat/Jahr · Trainingskalender (Monatsraster, Jahres-Heatmap) · Belastungskurve akut/chronisch · Körperkarte Muskelgruppen + Erholung (vorn/hinten, Legende, Liste) · Zwischenziele (Meilenstein-Linie) · Meilensteine/Abzeichen (gesperrt, erreicht, Feier) · Wdh-Rekorde (Tabelle je Gewicht) · Serie pausieren (Badge, Sheet) |
| `studio` | Im Studio | 2 | `mb-studio-` | Einheit-Kopfleiste (Puls mit Zonenfarbe, Uhr, Fortschrittslinie, kompakt) · Schrittnavigation Einheit (Zurück / Übersicht / Weiter, Wischen) · Schrittkarte · Übungskarte · „Letztes Mal“-Zeile · Eingabe je Erfassungsart · Scheiben-Knopf · Satzraster · Aufwärm-Zeile · Drop-Satz-Knopf · Checklisten-Item · Cardio-Timerkarte · Pausen-Panel · Abschluss · Zusammenfassung · Live-Bestwert / Ton / Haptik · Bild-/Medien-Container und Übungsmedien (Medienfläche, Lizenzzeile, Geräte-Piktogramme, Platzhalter) |
| `sheets-einheit` | Sheets in der Einheit | 2 | `mb-sheetx-` | Übersicht (Einheit) · Training (Uhr-Menü, beenden, verwerfen) · Verlauf und Notiz · Satz ändern · Drop-Satz · Scheiben · Picker: Gerät besetzt? / Übung tauschen / Übungen hinzufügen / Auswahl · Übungshilfe · Wenig Zeit? |
| `sheets-plan` | Sheets & Dialoge | 1 | `mb-sheet-` | Basis-Sheet (Griff, Titel, Schließen-X, 88 dvh, ab 640 px schwebend, Ziehen) · Bestätigungsdialog (Standard, destruktiv, mit Liste; ersetzt window.confirm) · Wochentag · Routine-Menü / Umbenennen / Neue Routine · Wochenplan anpassen? · Plan vorschlagen (3 Schritte) · Warum? · Sätze je Gruppe / Alle Hinweise · Optionen zum Tipp · Editor-Sheets (Routine-Menü, Block, Cardio, Übung, Block hinzufügen) · Übung bearbeiten / Neue Übung · Einschränkung · Satz (Bearbeiten) · Körpereintrag / Größe und Ziel · Einheit löschen? / Trotzdem abmelden? |
| `darstellung` | Darstellung (Theme-Einstellungen) | 0 | `mb-darst-` | Theme-Auswahl mit Vorschaukarten · Modus Automatisch / Hell / Dunkel · Farbwähler (Palette, Eigene Farbe, Kontrast-Badge, Nachregel-Hinweis, Zurücksetzen, Live-Vorschau) · App-Icon: eines für alle Themes (entschieden, keine Icon-Wahl) |
| `plattform` | Plattform | 0 | `mb-platt-` | PWA-Manifest, Statusleiste, Startbild je Theme · Installationsanleitung iOS (3 Schritte) · Mitteilungen (Pause, Timer, Erinnerung, Upload, Wochenrückblick, Test) · iOS-Systemdialoge (Erklärung davor) · Update-Hinweis PWA (neu laden, Was ist neu) · Studio-Erkennung (Hinweis, Ortsfreigabe-Erklärung) · Live-Aktivität / Dynamic Island |
| `p-login` | Seite: Login | 0 | `mb-plogin-` | Seite Login (Wortmarke, E-Mail, Passwort, Anmelden) · Login-Zustände (lädt, falsches Passwort, offline, Sitzung abgelaufen) |
| `p-start` | Seite: Start | 2 | `mb-pstart-` | Seite Start (Kopf + Sync, laufende Einheit, Diese Woche, Körper, Heute-Karte, Tipp, Weitere Routinen, Letzte Einheiten; neues Konto, offline, gesperrt) |
| `p-einheit` | Seite: Einheit | 2 | `mb-prun-` | Seite Einheit (Schritt läuft, Pause aktiv, pausiert, Cardio-Timer, Checkliste, Abschluss, Zusammenfassung, mit/ohne Gurt, gekürzt) |
| `p-einheiten` | Seite: Einheiten | 1 | `mb-plist-` | Seite Einheiten (Nachtragen, Monatsgruppen, wartend, offline nur Outbox, leer, laden) |
| `p-bearbeiten` | Seite: Einheit bearbeiten / nachtragen | 1 | `mb-pbearb-` | Seite Einheit bearbeiten / nachtragen (?id, ?pending, ?neu Schritt 1 + 2, Ladefehler, geändert, speichert, Validierung) |
| `p-koerper` | Seite: Körper | 2 | `mb-pbody-` | Seite Körper (Eintragen, Kacheln, Verlauf mit Zeitraum, Einträge, CSV, Methode; leer, ein Eintrag, Ziel erreicht) |
| `p-auswertung` | Seite: Auswertung | 2 | `mb-pstats-` | Seite Auswertung (Woche, Übung, Schulter, Export; laden, offline, leer) mit Paket 3 (Monat/Jahr, Kalender, Belastung, Muskelkarte, Meilensteine) |
| `p-einstellungen` | Seite: Einstellungen | 0 | `mb-pset-` | Seite Einstellungen (Training, Körperprofil, Trainingsprofil, Puls, Apple Health, Im Studio, Tipps, Benachrichtigungen, neu: Darstellung und Konto; Web/App, gesperrt) |
| `p-training` | Seite: Trainingsprofil | 1 | `mb-ptrain-` | Seite Trainingsprofil (Karten mit „Warum fragen wir das?“, Einschränkungen, Speicherleiste; ungespeichert, offline, Fehler, leer) |
| `p-plan` | Seite: Routinen & Wochenplan | 1 | `mb-pplan-` | Seite Routinen & Wochenplan (Woche + Soll, Plan-Check, Plan vorschlagen, Routinen sortierbar, Neue Routine, Übungen verwalten) |
| `p-editor` | Seite: Routineneditor | 1 | `mb-pedit-` | Editor-Kopf (Name als Eingabe, Meta, Mehr, Fehlerzeile, Sätze-je-Gruppe-Knopf) · Seite Routineneditor (Entwurf-Banner, leere Routine mit Kacheln, Blockkarten, + Block, Speicherleiste; nicht gefunden, Feldfehler, offline) |
| `p-uebungen` | Seite: Übungen | 1 | `mb-pex-` | Seite Übungen (Eigene Übungen, Neue Übung, Katalog mit Suche und Filter, keine Treffer) |
| `p-onboarding` | Seite: Onboarding | 0 | `mb-ponb-` | Onboarding (Willkommen, Theme/Modus wählen, Mitteilungen erklären, Installationshinweis, Standardplan übernommen, Trainingsprofil optional) |
| `p-konto` | Seiten: Konto & Freunde | 0 | `mb-pacct-` | Kontobereich (E-Mail, Konto, Sicherheit) · Einladung mit Code (anzeigen, kopieren, teilen, eingeben) · Registrierung · Passwort ändern / vergessen (Mail gesendet, Link ungültig) · Konto löschen (Sicherheitsfrage, Passwort, endgültig) · Datenschutzseite (Langtext) · Zustimmung beim ersten Login · Datenexport JSON (Fortschritt, Download) · Ende-zu-Ende-Verschlüsselung (Passphrase mit Stärke, Wiederherstellungscode, Entsperren, falsche Passphrase, gesperrte Felder) |
| `p-system` | Seiten: Fehler & Über die App | 0 | `mb-psys-` | Fehlerseite (404, unerwarteter Fehler, offline nicht gecacht) · Über die App (Version, Lizenzen OFL/ISC, Quellen, Datenschutz-Link) |
| `p-planupdate` | Seite: Plan aktualisieren | 1 | `mb-pupd-` | Vergleichsansicht Routine bestehend ↔ Vorschlag (Diff-Zeilen hinzu/weg/geändert, Häkchen je Änderung, alle/keine) · Frage-Karte mit Antwort-Chips · Ergebnis + Rückgängig |
| `p-paket4` | Seiten: Körper & Ausdauer (Paket 4) | 1 | `mb-pbody4-` | Aktivität außerhalb des Studios (Formular, Listeneintrag mit Typ-Icon) · Puls-Import (Datei/Health, Fortschritt, Ergebnis, Fehler) · Weitere Messwerte (dynamische Felder) · Fortschrittsfotos (Raster, Vergleich mit Schieber, Upload-Fortschritt, Platzhalter, Löschen, Datenschutzhinweis) |
| `p-extras` | Seiten: Extras (Paket 5+6) | 0 | `mb-pext-` | Chat/Claude-Abfrage (Eingabe, Blasen, Streaming, Datenbezug, Fehler, Datenschutz, Vorschlagschips) · Ernährung (Tagesübersicht, Eintrag, Ring/Balken) · Teilen (Teilen-Sheet, Teilkarte Einheit/Rekord) · Programmgenerator (mehrstufiger Assistent) · Schlaf (Eintrag, Wochenbalken) |


---

## 18. Entscheidungen für den Nutzer

1. Logo-Richtung: **entschieden am 4. 12. 2026: A „Hantel-Puls“**, dazu die kleine Variante unter 24 px (2.1).
2. Standard-Theme: **entschieden am 4. 12. 2026: Studio** für alle; Puls und Klar als Wahl unter Darstellung. Studio ist deutlich kräftiger als der heutige Stand (breite Versalschrift, eckig); wer es ruhiger will, nimmt Klar.
3. Studio-Festlegung: **vorerst abgenommen am 4. 12. 2026** (Archivo statt Barlow Condensed, eckige Formen, Hinweise in Graphit statt Cyan; Wortmarke vorerst weiter in Barlow, 2.1). Feinschliff nach dem ersten Bauen in R1/R2.
4. Farben: **entschieden am 4. 12. 2026: je Theme merken** (G, 5.1, 15.5).
5. Alternative App-Icons je Theme in der iPhone-App: **entschieden am 4. 12. 2026: nein.** Ein App-Icon für alle Themes, kein `setAlternateIconName` (2.2).
6. Name: **entschieden am 6. 12. 2026: Valo** (Revision von „Name bleibt Trainingslog“, Kapitel 2).
