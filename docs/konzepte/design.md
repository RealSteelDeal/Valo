# Valo – Designsystem

**Stand 30. 12. 2026.** Dieses Dokument gilt laufend: Logo, drei Themes mit Hell- und Dunkelmodus, eigene Farben, Schrift, Überschriften, Bewegung und alle Bausteine der App. Es entstand am 4. 12. 2026 als Designkonzept vor dem Umbau (Pakete R0–R8, Kapitel 16) und ist seitdem auf den gebauten Stand nachgezogen; der Planungsstand von damals steht in der Git-Geschichte und im Musterbuch.

**Was maßgeblich ist**
- **Werte:** Farb-, Form-, Schrift- und Bewegungs-Tokens erzeugt `web/scripts/tokens/themes.mjs` (`npm run tokens` → `web/src/tokens.css`). Weichen Zahlen hier davon ab, gilt der Generator; die Tabellen in Kapitel 4 sind seine Ausgabe (Farben zuletzt abgeglichen am 28. 12. 2026, unverändert seit 18. 12.; Schatten, Kanten und Scheibenfarben stehen nur im Generator).
- **Seiten im Einzelnen:** [`docs/referenz/struktur-web-routes.md`](../referenz/struktur-web-routes.md) (Aufbau, Verhalten, Texte je Seite); Bausteine und Logik: [`struktur-web-lib.md`](../referenz/struktur-web-lib.md); Kurzregeln für die Arbeit am Code: [`stack.md`](../referenz/stack.md).
- **Bewegung im Einzelnen:** [`animationen.md`](animationen.md); **Texte und Tonlage:** [`wording.md`](wording.md); **Fotos von Menschen:** [`fotos.md`](fotos.md); **Übungsbilder:** [`medien.md`](medien.md); **Ebenen und Hauptaktion:** [`einfach-onboarding.md`](einfach-onboarding.md) und `CLAUDE.md` („Einfach: drei Ebenen“).
- **Musterbuch** `design/musterbuch.html`: Planungsstand 4. 12. 2026, wird nicht mehr gepflegt (Kapitel 17).

**Lesehilfe**
- **(G)** = von der App festgelegt: eine Gestaltungsentscheidung ohne äußeren Beleg, bewusst getroffen und jederzeit änderbar.
- **Revision** nennt eine spätere Entscheidung, die eine frühere ersetzt; der Grund steht dabei.
- Beispieldaten sind erfunden („Alex“, runde Werte).

---

## 0. Kurzfassung

1. **Drei Themes, je hell und dunkel.** *Studio* ist kraftvoll und kontrastreich: breite, schwere Versal-Überschriften (Archivo 800), eckige Formen, ein Signalorange auf neutralem Grau. Es ist angelehnt an die Bildsprache eines regionalen Fitnessstudios (Recherche R0, Kapitel 3.2), ohne dessen Logo, Namen, Fotos oder Texte. Eigene Stockfotos von Menschen beim Training zeigt die App seit 18. 12. 2026 überall, wo genug Platz ist (Konzept [`fotos.md`](fotos.md)). *Puls* ist modern (sehr große, enge Zahlen, getönte Kennzahl-Flächen, runde Formen, Tiefe). *Klar* ist schlicht (Schwarz-Weiß mit einer Hinweisfarbe, feine Linien, Icons ohne Kachel). Der Modus ist wählbar: „Automatisch (System) | Hell | Dunkel“.
2. **Eigene Farben** für Akzent, Hinweise, Icons und Diagramme. Wählbar ist eine kuratierte Palette je Theme oder „Eigene Farbe“. Den Kontrast sichert die App automatisch, je Modus nachgeregelt in OKLCH. Erfolg, Fehler, Warnung, Bestwert und Pulszonen bleiben fest. Keine Palettenfarbe liegt nahe an Erfolg oder Fehler. Die Wahl wird **je Theme** gemerkt (entschieden 4. 12. 2026, Kapitel 18).
3. **Überschriften klar, aber nicht lauter als der Inhalt** (Revision Verschlanken N4, 5. 12. 2026; vorher „deutlich auffälliger“ mit Akzentkachel und Balken). Titeltreppe mit drei Stufen: Seitentitel 24 px (auch auf Unterseiten ≥ 1,25 × Abschnitt), Abschnitts- und Kartentitel 18 px (Abschnitte immer mit Icon, in Studio frei 20 px in `--icon`, ohne Kachel, Linie und Balken), Gruppenbeschriftung 12 px versal grau über Listen und Zeilengruppen; dazu Label und Überzeile.
4. **Logo:** entschieden (4. 12. 2026): **A „Hantel-Puls“**. Eine Hantel, deren Stange ein Herzschlag ist, steht für Kraft und Ausdauer in einem Zeichen. Unter 24 px gilt eine kleine, vereinfachte Variante. Es gibt **ein** App-Icon für alle Themes, keine alternativen App-Icons. **Name** seit 6. 12. 2026 **Valo** mit der Wortmarke „VALO“ in Barlow Condensed (Revision, Kapitel 2; gebaut in R6). Seit 13. 12. 2026 endet die Pulslinie in allen Fassungen gerade, mit 8 Einheiten Abstand zu den inneren Scheiben wie die Fuge zwischen den Scheiben (Hinweis des Nutzers: ihre runden Enden schnitten sonst einen Halbkreis in die Scheiben; Wahl nach Vergleich; `brand.test.js`).
5. **Eine neue Schrift für Studio, sonst keine.** Inter (variabel, jetzt 100–900 genutzt) trägt Fließtext überall sowie Puls und Klar. Studio bekommt **Archivo** 800 mit Breitenachse 75–125 % (SIL OFL 1.1, selbst gehostet, ca. 70 KB) als Ersatz für die breite Werbeschrift des Vorbild-Studios; Barlow Condensed entfällt in der App und bleibt nur als Pfade in der Wortmarke.
6. **WCAG 2.2 AA in allen 6 Kombinationen und für jede Palettenfarbe** ist rechnerisch geprüft, auch jede Textfarbe auf jeder getönten Fläche anderer Rollen (Kreuzpaare). Dazu kommt ein Eigenschaftstest über 5 400 „eigene Farben“ (Ergebnis in Kapitel 4.4). Die fünf Kontrastverstöße des Stands vor dem Umbau sind seit R1 behoben.
7. **Bewegung mit Zweck** (`animationen.md`). Bewegung erklärt einen Zustandswechsel oder feiert einen seltenen Moment einmal kurz; häufige Handgriffe in der Einheit bleiben sofort. Seit 18. 12. 2026 außerdem Tiefe (Schatten, Milchglas), Eingang und Scrollen auf ausgewählten Seiten sowie Countdown, Funken und Konfetti an wenigen Momenten, seit 28. 12. 2026 dazu Relief, Raum und Leben (Tasten mit Kante, Seite tritt hinter das Sheet zurück, einmal Bewegung nach dem Öffnen; Kapitel 10).
8. **Eine Hauptaktion, Gewählt ≠ Aktion** (Revision Verschlanken N6/N7, 5. 12. 2026; vorher alle Aktionsknöpfe versal, gewählt = Akzentfläche). Je Ansicht genau eine Hauptaktion gefüllt in `--primary`, versal (`--btn-case`), 48 px; Nebenaktionen als Rahmen in Satzschrift 44 px, leichte Aktionen als Textknopf. Gewählte Chips, Segmente, erledigte Kalendertage, erfasste Sätze und gewählte Werte in Rastern sind getönt (`--primary-soft`, 2 px `--primary`, Schrift `--primary-ink`), nie gefüllt.
9. **Bausteine verschlankt** (Revision Verschlanken N8–N13, 5. 12. 2026). Akkordeons zeigen zugeklappt Stand und Werte (`Disclosure` Variante `teaser`), „Nie verstecken“-Inhalte darin nur mit Markierung im Teaser. Ein kleiner i-Knopf (`InfoButton`) ersetzt das sichtbare „Warum?“: kurze Erklärung als Blase, Begründung mit Daten oder Quelle im WhySheet. Tipps stehen abgehoben ohne Kartenfläche (Kante 4 px `--info`). Felder einer Zeile sind gleich hoch (`--control-h` 44, `--control-h-lg` 48). Kennzahlen stehen als Zeile ohne Icons (`KpiRow`), leere nur als Handlung, weitere Werte im Akkordeon.
10. **Einstellungen als Liste mit Seiten, Trainingsprofil als Akkordeons** (Einstellungen: Revision 28. 12. 2026, Lukas „A: Kurze Liste“, Protokoll `2026-12-28-einstellungen-liste.md`; vorher seit E2 eine lange Seite mit Akkordeons, Verschlanken N14). `/einstellungen` ist eine kurze Liste in drei Gruppen (Dein Training · App · Konto), darunter „Abmelden“; je Thema eine Zeile `SettingLink` mit dem Stand in einem Wort rechts und dahinter eine eigene Seite, Handlungsbedarf als Markierung an seiner Zeile, alte Anker leiten weiter. Im Trainingsprofil (N15) ist jede Frage ein Akkordeon mit der Antwort bzw. „Noch offen“ im Teaser (Stufen „Das Wichtigste“ → Einschränkungen offen → „Genauer“ → „Vorlieben“ → Plan und Löschen); die Leiste „Verwerfen · Speichern“ erscheint erst bei einer Änderung, ein Prüffehler markiert sein Akkordeon („Eingabe prüfen“).
11. **Start, Körper und Verlauf verschlankt** (Revision Verschlanken N16, N17, N20, N25, 6. 12. 2026, gebaut in E3). Start: Heute zuerst (Heute-Karte mit „Starten“ 48 px und Timer-Knopf, Ablauf als Textzeile), Woche als Wochenleiste mit einer Satzzeile (die ganze Karte führt zum Verlauf; seit 18. 12. 2026 dieselbe Leiste `WeekStrip` wie im Plan, mit Uhrzeit), Gewicht als eine Zeile mit Feld, Tipp, Routinenzeilen mit zwei Symbol-Zielen 44 px (Zeitbudget, Starten im Rahmen), „Zuletzt“ als eine Zeile; Zeilen und Zeilengruppen sind keine Karten. Körper: ist heute eingetragen, steht statt des Formulars „Heute 78,4 kg · Ändern · + Tag“ ohne Hauptaktion; „Einträge“ als Akkordeon. Verlauf (Überblick): Satz aus Soll und Ist, darunter Kennzahlenzeile (Kraft, Ausdauer mit Soll; zügige Minuten zählen doppelt, sonstige Aktivitäten zählen mit), Tipp, ein Diagramm, der Rest als Akkordeons mit Teaser; seit 18. 12. 2026 die Karte „Deine Zahlen“. Wiederholtes wird zu einer Zeile (N25).
12. **Einheit und Abschluss verschlankt** (Revision Verschlanken N18, N19, 6. 12. 2026, gebaut in E8). Übungskarte kompakt: Kopf mit Buchstabe, Name, rechts Tauschen und ⋯, darunter die Planzeile mit der Markierung Meiden/Klären als Kurzwort am Ende (volles Label in der Blase; nach der Prüfung, damit die Karte nicht höher wird); genau eine Hinweiszeile fester Höhe (Reserve-Frage → Steigerung/Rückstufung → Tipp → „zuletzt …“, Text hinter „i“); Stepper 44 px mit Einheit im Feld; „+“ am Satzraster für Aufwärm- und Drop-Satz. Beide Übungen eines Supersatzes samt Satzraster stehen bei 390 × 844 über der Schrittnavigation. Abschluss: Kennzahlenzeile, Anstrengung und Schulter auf Ebene 1, Cardio-Teile und Notiz als Akkordeons, feste Leiste „Zurück“ · „Speichern“. Seit der Bedienung C1–C4 und D (16.–18. 12. 2026): „Übung hinzufügen“ mit und ohne Routine, Übungsseite als Sheet mit Reitern Anleitung · Verlauf · Bestwerte, Sollwerte je Satz („zuletzt“), Ausdauer-Teil mit Ø Puls. Seit der ruhigen Einheit (18. 12. 2026, Lukas „Alles an die Skizze angleichen“, mit der Prüfung vom selben Tag) gilt statt der Karte oben: Kopf nur Routinenname, Zeit und ✕, Fuß nur ‹ · Liste · ›; Titel mit Vorschaubild links und Name in einer Zeile (`fitLine`), im Supersatz Reiter A/B; Regler nebeneinander mit Beschriftung darunter; Satzkacheln nur mit Werten; darunter die Hinweiszeile („Letztes Mal Satz n: …“, Reserve-Frage „Wie viele hättest du noch geschafft?“, Steigern als getönte Zeile); Scheiben, Tauschen, Aufwärm-/Drop-Satz und Weglassen im ⋯; runde Haken bei Dehnen und Vorbereitung; Übersicht mit Haken und „n von m“; Pausen-Panel nur Zeit und „Gleich: …“. Einzelheiten in `struktur-web-routes.md` (einheit, Abschnitt „Stand „Ruhige Einheit““).
13. **Plan und Tauschen verschlankt** (Revision Verschlanken N21, N22, N23, N25, 6. 12. 2026, gebaut in E9). Wochenplan: eine Zeile je Trainingstag (≥ 56 px), Ruhetage zusammengefasst in einer Zeile „Ruhetage: Di · Do · …“ mit „+ Tag“; Plan-Check als Akkordeon „n Hinweise · zuerst: …“, Meiden und Mit Behandlungsteam klären immer mit Anzahl als Markierung im Teaser. Griffe zum Sortieren erst nach „Sortieren“ (Textknopf, „Fertig“ beendet), in Routinenliste und Editor. Tauschen in der Einheit zeigt „Statt <Übung>“ mit höchstens drei Vorschlägen, je i für Details, „Andere Übung suchen“ führt im selben Sheet zum Picker. Wiederholtes wird zu einer Zeile (N25, z. B. Ruhetage).
13a. **Tab-Leiste mit Plan** (Revision Verschlanken N24, 6. 12. 2026, gebaut im Schnitt N). Tabs Start · Plan · Verlauf · Körper · Einstellungen. „Verlauf“ vereint Auswertung und Einheiten-Liste als Segmente Überblick · Übungen · Ausdauer · Schulter · Einheiten („Ausdauer“ seit 9. 12. 2026; „Schulter“ bleibt sichtbar), „Nachtragen“ oben rechts. Die Zeilen „Routinen & Wochenplan“ auf Start und in den Einstellungen entfallen als Dublette; /plan hat keinen Zurück-Knopf mehr. Alte Pfade /einheiten und /auswertung leiten weiter, Push-Links bleiben gültig.
14. **Gebaut** in den Paketen R1–R7 (4.–6. 12. 2026, Kapitel 16) nach der Recherche R0 zum Vorbild-Studio (Kapitel 2.3, 3.2). **Entschieden:** Logo A mit kleiner Variante, Studio als Standard-Theme, Farben je Theme, ein App-Icon, Name Valo (Kapitel 18). **Offen:** die Statusleiste der iOS-PWA bei manuellem Modus (Prüfung auf dem Gerät, Kapitel 15.3).

---

## 1. Ziele und Prinzipien

| # | Prinzip | Was es im Design heißt |
|---|---|---|
| 1 | **Einhand im Studio** | Primäraktionen sitzen unten im Daumenbereich: Weiter, Satz erfassen, Speichern, Starten. Touch-Ziele sind mindestens 44 px, Primärknöpfe 48–56 px. Jede Geste hat einen Knopf als Alternative (Wischen ↔ Zurück/Weiter). Wichtige Zahlen stehen oben, die Bedienung unten. |
| 2 | **Schlechter Empfang** | Kein Netz ist sichtbar, aber ruhig: eine Leiste über der Tab-Leiste („Kein Netz“, „Netz ist wieder da“, „Hochladen“ solange Einheiten warten, Fehler mit „Erneut versuchen“; `banner.js`). Skelette statt leerer Seiten, nie ein blockierender Spinner. Schriften, Icons und Logo liegen lokal. „… geht nur mit Netz“ steht direkt am gesperrten Knopf. |
| 3 | **Ausdauer zuerst** | Ausdauer ist visuell gleichrangig mit Kraft und hat eine eigene Farbrolle (`--chart-1`, Puls-Zonen). Die Kennzahlzeile ist „Sätze x/y · Ausdauer min · Anstrengung · Schulter“. Volumen ist nie eine Heldenzahl. |
| 4 | **Lesbar unter Last** | Große, tabellarische Ziffern (Timer 60–76 px, Pause 36–48 px je Theme) und hohe Kontraste. Der Dunkelmodus blendet nicht. Wenig Text je Schritt. |
| 5 | **Ruhig statt bunt** | Eine Akzentfarbe je Bildschirm. Erfolge (Bestwert, Serie, Meilenstein) zeigt die App in Gold und feiert sie einmal kurz (Konzept `erfolge.md`); „Erfolge zeigen“ aus und `celebrationAllowed` false dämpfen jede Feier. Keine Ampeln bei Gesundheitswerten (WHO-Hinweis bleibt neutral). |
| 6 | **Sicherheit sichtbar** | Schulter-Warnung, „Meiden“, Löschen und Fehler haben feste Farben und Icons. Eine Nutzerfarbe kann sie nie imitieren: Warnhinweis bei ähnlicher Wahl in jeder Rolle (Akzent, Hinweis, Icon, Diagramm), gegen Erfolg/Fehler ΔE_OK < 0,08 und gegen Warnung/Bestwert < 0,05. |
| 7 | **Gleiches Verhalten, neue Haut** | Das Redesign (R1–R7) hat keine Abläufe geändert; neue Muster (Bestätigungsdialog, Skelette, Hinweisleiste) ersetzten nur Notlösungen (`window.confirm`, „… geladen …“). Abläufe ändern sich seitdem nur in eigenen Paketen (Verschlanken, Bedienung B0–D). |
| 8 | **Ein System statt Kopien** | Eine Komponente je Muster, gesteuert über Tokens (`Segment`, `Chip`, `SectionTitle`, `PageHeader`, `Disclosure`, `BottomSheet`, `ConfirmSheet` …); vor dem Umbau gab es 8 Kopien von `.sec`, 5 Segment- und 3 Chip-Varianten. Wiederkehrende Bedienmuster tragen Nummern M-01–M-14 (`words.js`, `fachliches.md`). |

---

## 2. Markenkern und Logo

**Markenkern (G):** *Dein Logbuch fürs Studio. Kraft und Ausdauer, ehrlich gezählt.* Die Werte: verlässlich (offline), klar (wenig Text), kräftig (Sport), privat (eigene Daten).

**Name (Revision 6. 12. 2026, R6):** **Valo** (von lat. *valere* = stark sein und gesund sein; finnisch „Licht“). Vorher hieß es hier „Name bleibt Trainingslog, Kurzname Training“. Grund der Revision: „Trainingslog“ ist zu generisch und beschreibt nur eine Funktion; „Valo“ ist kurz, passt zu Kraft und Gesundheit und ist als Kurzname vollständig (Manifest `name` = `short_name` = „Valo“). Grobe Vorprüfung ohne Treffer bei Fitness-Apps; eine Markenrecherche (DPMA/EUIPO) steht vor einer App-Store-Veröffentlichung aus (Nutzeraktion).

Was sich ändert und was bleibt (G): Sichtbar heißt die App überall „Valo“ (Manifest, Seitentitel, Wortmarke, Texte, Datenschutz/Über/Lizenzen, Mitteilungen in Web Push und lokal, Dateinamen beim Herunterladen `valo-…`). Technische Kennungen bleiben `trainingslog` (Domain, Bundle-ID, `tl-*`-Schlüssel, Export-Format `trainingslog-export` im JSON, Cache-Namen, Collections, Image, Container und VPS-Projekt), damit Konten, Geräte, Exporte und alte Clients unverändert weiterlaufen. Ebenso bleibt der unterschriebene Einwilligungstext a1. In der iPhone-App blieben Anzeigename, AppIcon und Startbild bis zur iOS-Phase; seit 25. 12. 2026 heißt auch sie „Valo“ und trägt Bildmarke A (Protokoll `2026-12-25-ios-name-icon.md`). Die Zweckangabe „Wofür“ auf „Deine Daten“ nennt seit Datenschutz-Fassung 15 den Zweck ohne Namen. Seit 9. 12. 2026 heißen auch Repository, Go-Modul, npm-Paket, der Kurzbefehl („Valo Puls“) und der Änderungsvermerk in den Übungsbildern „Valo“; welche Kennungen `trainingslog` behalten, steht in `CLAUDE.md`.

### 2.1 Logo: Richtung A (entschieden)

Zur Wahl standen drei Richtungen; **entschieden ist A** (4. 12. 2026, 18.1), B und C bleiben nur zum Vergleich. Alle drei sind auf einem 1024-Raster gezeichnet. Der maskable-Sicherheitskreis (r = 409 px, 80 %) ist eingehalten. Es gibt keine Schrift im Zeichen und keine Verläufe, deshalb sind alle Richtungen auch einfarbig tragfähig. Dateien unter `logo/`:

| Richtung | Idee | Stärken | Schwächen | Dateien |
|---|---|---|---|---|
| **A „Hantel-Puls“** (entschieden) | Zwei Scheibenpaare, die Stange ist ein Herzschlag | erzählt Kraft **und** Ausdauer, entwickelt das heutige Icon (Hantel) weiter, eindeutig auf allen Themes | sehr klein (< 24 px) wird der Herzschlag fein → kleine Variante (siehe unten) | `a-farbig.svg`, `a-einfarbig.svg`, `a-auf-akzent.svg`, `a-app-icon.svg`, `a-klein-farbig.svg`, `a-klein-einfarbig.svg`, `a-klein-favicon.svg` |
| **B „Tempo-Stapel“** (nicht gewählt) | Drei nach vorn geneigte Balken (Sätze, Tempo, Fortschritt) | sehr schlicht, passt zu *Klar*, skaliert gut | abstrakt, erinnert an „Menü“/„Liste“, wenig Fitnessbezug | `b-*.svg` |
| **C „Monogramm T“** (nicht gewählt) | Ein T, dessen Querbalken eine Langhantel ist, der Schaft schräg angeschnitten | kräftig, passt zu *Studio* | nur Kraft, Ausdauer fehlt; das T ist schwach als Kurzzeichen ohne Wortmarke | `c-*.svg` |

Je Richtung gibt es: **farbig** (Akzent + `currentColor`), **einfarbig** (`currentColor`, für Mitteilungs-Badge, Prägung, Druck), **auf Akzent** (1024 px, Akzentfläche, Zeichen in `--primary-foreground`) und **App-Icon** (1024 px, randlos, ohne Transparenz, iOS rundet selbst).

**Entschieden: A** (4. 12. 2026). Begründung: Das Zeichen bildet den fachlichen Kern ab (Kraft + Zone 2), funktioniert in allen drei Themes und hält den Wiedererkennungswert des heutigen Hantel-Icons.

**Kleine Variante (G)** für Größen unter 24 px (Favicon 16/32, Browser-Tab, kleine Badges): nur das innere Scheibenpaar, Scheiben breiter (144 × 576 statt 88 × 320), Linie dicker (100 statt 56) und nur ein Herzschlag (hoch, tief, zurück). So bleibt bei 16 px zwischen den Strichen etwa 1 px Luft. Dateien `logo/a-klein-farbig.svg`, `logo/a-klein-einfarbig.svg` und `logo/a-klein-favicon.svg` (Fläche wie das App-Icon, Ecken gerundet, Zeichen 15 % größer), von einem Skript aus der Entwurfszeit erzeugt, das nicht im Repo liegt. Ab 24 px gilt immer das volle Zeichen.

**Wortmarke:** „VALO“ (bis 6. 12. 2026 „TRAININGSLOG“) in Barlow Condensed 700, Versalien, Laufweite 0,02 em, mit der Unterschneidung der Schrift (VA), in Pfade umgewandelt (`logo/wortmarke-text.svg`, keine Schriftabhängigkeit; erzeugt von `logo/wortmarke.py` aus der Schriftdatei mit festem Commit, die nicht im Repo liegt). Sie bleibt vorerst in Barlow, obwohl Studio jetzt Archivo nutzt; eine Wortmarke in Archivo wäre eine eigene Logo-Entscheidung, nicht Teil von 18.1 (Bildmarke A); bei der Abnahme 18.3 (4. 12. 2026, „passt vorerst so“) bleibt sie in Barlow. Lockup mit Bildmarke A: `logo/wortmarke-a.svg`. Abstand zwischen Zeichen und Wortmarke = 0,375 × Zeichenhöhe. Die Schutzzone rundum ist die Höhe einer inneren Scheibe.

### 2.2 App-Icon, PWA-Icons, Startbild

- **iOS AppIcon 1024:** `a-app-icon.svg` → PNG ohne Alpha. Hintergrund ist der Studio-Dunkelton `#141413` (neutrales Fast-Schwarz), Scheiben in Signalorange `#f97d14`, Puls-Linie hell `#f7f7f7`. Das bisherige `web/static/icon.svg` (dunkle Fläche, orange Scheiben) wird damit fortgeführt.
- **PWA:** `icon-192/512.png` aus derselben Quelle. `maskable` hält den Sicherheitskreis ein. `apple-touch-icon` = App-Icon.
- **Favicon:** 16 und 32 px aus `a-klein-favicon.svg` (kleine Variante), nicht aus dem vollen Zeichen.
- **Ein App-Icon für alle Themes** (entschieden 4. 12. 2026, 18.5): keine alternativen App-Icons je Theme, kein `UIApplication.setAlternateIconName`, keine Icon-Wahl unter Darstellung. Das App-Icon ist dasselbe, egal ob in der App Studio, Puls oder Klar gewählt ist: Studio dunkel wie das Manifest (Studio ist Standard, 18.2). Theme und Farben wirken nur innerhalb der App.
- **Startbild/Splash:** bleibt statisch, dunkler Hintergrund des Standard-Themes Studio (18.2), Bildmarke mittig mit 30 % der kurzen Kante. Kein Text. Seit 13. 12. 2026 schließt in der installierten Web-App die Startanimation „Glut“ nahtlos daran an, seit 29. 12. 2026 auch in der iPhone-App (`animationen.md` 16).
- **Gebaut in R6 (6. 12. 2026):** `npm run brand` (`web/scripts/brand.mjs`) rendert aus `logo/` mit dem Chromium von Playwright: `icon-192/512.png` (randlos, ohne Alpha), `icon-maskable-192/512.png` (eigene Einträge mit `purpose: maskable`; das Zeichen reicht bis r = 379 von 409,6 und liegt damit im Sicherheitskreis), `apple-touch-icon.png` 180, `favicon-16/32.png` und `favicon.ico` aus `a-klein-favicon.svg`, `favicon.svg` (kleine Variante) und `icon.svg` (volles App-Icon fürs Manifest), `badge-96.png` aus `a-klein-einfarbig.svg` (Mitteilungs-Badge unter Android) und 13 Startbilder `apple-touch-startup-image` für die iPhone-Größen ab SE 2 im Hochformat (iPad ohne Startbild, G; nicht im Vorab-Cache des Service Workers). `logo/a-app-icon-1024.png` (ohne Alpha) ist das iOS-AppIcon; seit der iOS-Phase (25. 12. 2026) schreibt `npm run brand` es byte-gleich ins Xcode-Projekt, dazu das Startbild der iPhone-App (Quadrat 2732 px, Fläche Studio dunkel, Zeichen auf dem iPhone 12 so breit wie im Startbild der Web-App, damit beide Starts gleich aussehen; die Startanimation setzt seit 29. 12. 2026 auch dort an; G). Auf dem Login steht das Lockup aus Bildmarke und Wortmarke (`Wordmark.svelte` mit `mark`), die Scheiben im Akzent des Themes wie im Musterbuch.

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
| Überschriften | Archivo 800, VERSALIEN, breit (Seitentitel, Kartentitel und Abschnitt 112,5 %, Seitenkopf mit Zurück 100 %) | Inter 750, eng gesetzt (−0,025 em) | Inter 650, normal |
| Fließtext | Inter 400–700 | Inter 400–650 | Inter 400–600 |
| Zahlen | Archivo 700, tabellarisch · 52/32/22 px (Timer/Pause/Kennzahl, wie gebaut, R4) | Inter 800, tabellarisch, −0,03 em · 56/36/26 px (R4) | Inter 600, tabellarisch, −0,02 em · 50/32/22 px (R4) |
| Kennzahlen | Zeile ohne Icons (Verschlanken N13, `KpiRow`): Beschriftung Inter 600 12 px, Wert 20 px in Archivo, Bezug 13 px; bis 3 Werte, ab 390 px 4; vorher Umkehrfläche mit Icon | Zeile wie Studio, Zellen auf `--muted` ohne Rand (R4; nicht auf `--primary-soft`, das heißt „gewählt“, N7) | Zeile wie Studio, Zellen auf `--card` mit 1-px-Rand (R4) |
| KindIcon, Hinweis-Callout | volle Kachel (Kraft `--icon-bg`, Ausdauer `--info`) bzw. getönte Fläche | getönte Kachel bzw. Fläche | ohne Kachel; Callout auf `--muted` |
| Grundradius | 0 px (Eingaben 2 px, Karten 4 px, Hervorhebungskarte 20 px) | 20 px (Knöpfe Pille) | 12 px (Knöpfe 10 px) |
| Karten | 1 px Rand mit Lichtkante oben und weichem Schatten (seit 18. 12. 2026, „Tiefe 3“), dunkel leichter Verlauf; hervorgehoben (Heute-Karte) als dunkle Umkehrfläche mit 20-px-Radius und Akzentband mit schräger Schnittkante oben, Starten-Knopf orange mit dunkler Schrift | ohne Rand, weicher Schatten | 1 px Rand, leiser Schatten (seit 18. 12. 2026) |
| Knöpfe | Hauptaktion 48 px, eckig, Inter 700 versal +0,04 em, mit Lichtkante und Seitenkante (Relief, `relief.css`, seit 28. 12. 2026); Nebenaktion 44 px, 1-px-Rahmen `--control-border`, Inter 600 15 px in Satzschrift, Schrift `--foreground` (Verschlanken N6) | 48 px, Pille, Satzschrift (`--btn-case: none`, R4) | 48 px (N6 statt 46), Radius 10 px, Satzschrift (R4) |
| Abschnittstitel | 18 px, Icon 20 px frei in `--icon`, ohne Kachel, Linie und Balken (Verschlanken N4; bis dahin 21 px mit Akzentkachel 40 px und Akzentbalken) | 18 px (N4, R4), Icon 22 px frei in `--icon` (ohne Kachel) | 18 px (N4, R4), Icon 20 px frei in Schriftfarbe, ohne Linie (N4) |
| Seitentitel Unterseite | 24 px (Breite 100 %; Tab-Seiten ebenfalls 24 px, 112,5 %; N3) | 24 px (N3, R4) | 24 px (N3, R4) |
| Tab-Leiste | Milchglas (Blur 20 px, seit 18. 12. 2026) mit Linie, aktiver Tab mit 3-px-Balken oben und Icon in `--primary-ink`, Beschriftung Inter 700 11 px (fließend, ab 360 px ≥ 10,3 px; Inter-Versalien passen in 5 Tabs nicht) | Glas (Blur), aktiver Tab als getönte Pille | Milchglas (Blur 20 px, seit 18. 12. 2026), aktiver Tab dunkler + Punkt |
| Sheet | Radius 16 px, Schatten, ohne Akzentkante | Radius 28 px, tiefer Schatten | Radius 16 px |
| Druck-Feedback | `translateY(2px)` (nach unten drücken) | `scale(.97)` | `scale(.97)` |
| Standardfarben | Akzent Signalorange (R0), Hinweise Graphit (R0), Diagramm Orange/Graphit | Akzent Violett, Hinweise Türkis, Diagramm Violett/Koralle | Akzent Tinte (schwarz/weiß), Hinweise Blau, Diagramm Blau/Kupfer |
| Neutraltöne | neutrales Grau, Hauch warm (H 106,5, C ≤ 0,003); Text hell `#4a4a49`, dunkel Fast-Schwarz `#141413` (R0) | bläulich (H 280), dunkel = Nachtblau | neutralgrau (H 250, kaum Chroma) |

**Standard-Theme: Studio** (entschieden 4. 12. 2026, 18.2) für alle Konten; Puls und Klar sind wählbar. Studio blieb in der Farbe nah am Stand vor dem Umbau (Orange), wich aber in Schrift und Form sichtbar ab (Archivo statt Barlow Condensed, eckige Formen, neutrales Grau statt Braunschwarz); deshalb kamen Farben, Schrift und Formen getrennt in R1 und R2 (Kapitel 16). Modus-Vorgabe: Automatisch.

### 3.2 Studio – angelehnt an die Bildsprache eines regionalen Fitnessstudios

**Grundlage:** Recherche R0 vom 4. 12. 2026 (nicht im Repo; Startseite und drei Unterseiten, 390 und 1280 px, hell und dunkel; Belege als gezählte Stilwerte, berechnete Stile und Bildschirmabschnitte). Übernommen ist der Stil, nicht die Marke (Kapitel 2.3). Was die Seite zeigt und was Studio daraus macht:

| Merkmal | Vorbild-Studio (Beleg in R0) | Studio |
|---|---|---|
| Signalfarbe | ein warmes Orange `#ed8d00` (`oklch 0.729 0.165 64`, 139× in den Stylesheets), auf Knöpfen, Links, aktiver Navigation | *Signalorange* hell `oklch(0.72 0.18 50)`, dunkel `oklch(0.72 0.168 60)`: hell um 14° Richtung Rot verschoben, dunkel nur um 4° (dort liegen Warnung und Bestwert heller, der Abstand reicht schon), damit ΔE_OK ≥ 0,05 zu `--warning` und `--record` (Kapitel 5.1). Die Engine regelt hell auf `#da6703` nach (Fläche ≥ 3 : 1 auch gegen `--muted` und alle Tönungen), dunkel `#ef8604`, nah am Vorbild `#ed8d00`. Nur auf Aktionen, aktiven Zuständen, Kennzahlen |
| Schrift auf Orange | Weiß (2,5 : 1, kein AA); das eigene Token `--color-link-contrast:#171716` ist dunkel | dunkel `#161615` hell bzw. `#141413` dunkel, ≥ 4,5 : 1 |
| Neutraltöne | Text `#4a4a49` (121×), dunkle Flächen `#4a4a49`/`#40403f`/`#2d2e2e`, Grautöne `#f5f5f5`, `#e0e0dd`; kaum Chroma (C ≤ 0,004, H ≈ 106) | hell: Grund `#fcfcfc`, Karte Weiß, Text `#4a4a49`, Linie `#e0e0dd`; dunkel: Grund `#141413`, Karte `#2e2e2d`, Linie `#4a4a49` (das Vorbild hat keinen Dunkelmodus, deshalb tiefer für OLED). Alle Neutraltöne auf H 106,5 |
| Zweitfarbe | Magenta `#d8356e`, Verlauf Magenta → Orange | nur als Palettenfarbe *Magenta* wählbar; kein Verlauf (Verläufe nie unter Text, 3.3) |
| Hinweise | – (Status nur in Formularen) | *Graphit* (`#4a4a49` hell, `#d1d1cf` dunkel): Orange bleibt die einzige Signalfarbe, Hinweise sind neutral (Regel aus CLAUDE.md) |
| Überschriften | Annonce (kommerziell), sehr breit (Breite/Höhe 1,37), 700–900 versal, −0,01 bis −0,02 em, Zeilenhöhe 1,0–1,125 | **Archivo** 800 (OFL), versal, −0,01 em, Zeilenhöhe 1,0; Breite: Seitentitel, Kartentitel und Abschnitt 112,5 % (`--heading-stretch`, `--title-stretch`, `--card-title-stretch`), Seitenkopf mit Zurück-Knopf und Zahlen 100 % (`--page-title-sub-stretch`); die Schriftdatei deckt 75–125 % ab, genutzt werden nur 100 und 112,5 %; lange Komposita bekommen weiche Trennstellen (`&shy;`, z. B. „Benach&shy;richtigungen“), Titel brechen mit `overflow-wrap: break-word` nur im Notfall mitten im Wort |
| Knöpfe | Radius 0, flach Orange, Roboto 700 versal +1,4 px (≈ 0,085 em), 48–60 px, Druck `translateY(2px)`; Zweitknopf Umriss | Radius 0, Hauptaktion 48 px, Inter 700 15 px versal +0,04 em, mehrzeilig erlaubt (`text-wrap: balance`, „Gekürzt starten“ / „ca. 45 min“ zweizeilig), Druck `translateY(2px)`; Nebenaktion 44 px, 1-px-Umriss in Satzschrift (Verschlanken N6: nur eine versale Hauptaktion je Ansicht) |
| Kacheln, Listen | quadratische randlose Farbflächen ohne Radius, weißes Linien-Icon; Listenbalken fast eckig | Abschnittskachel, KindIcon und Kennzahl-Kachel eckig (Radius 0), Icons Lucide (Linien, passt) |
| Karten | Foto-Karten Radius 20 px, sonst Basis 4 px | Karten 4 px, nur die Hervorhebungskarte (Heute) 20 px; seit 18. 12. 2026 mit Stockfoto von Menschen beim Training (Revision von „keine Fotos“, Konzept [`fotos.md`](fotos.md)) |
| Diagonalen | Schnittkanten per `clip-path` mit ≈ 3,7°, kein `skew`; schräges Laufband | Akzentband oben an der Hervorhebungskarte mit schräger Schnittkante (`--hero-band-clip`, Gefälle 5,2 % der Kartenbreite über `padding-top` in Prozent ≈ 3°, ohne Container-Query, etwas flacher als die 3,7° der Vorlage, bei jeder Breite gleich), dekorativ, kein Inhalt darin. Kein Laufband, keine Schräge an Eingaben, Knöpfen und Sheets (`clip-path` schneidet den Fokusring) |
| Akzentbalken | 3 × 88 px unter Überschriften, auf 1-px-Haarlinie | bis Verschlanken N4 (5. 12. 2026) 3 × 56 px in `--primary` unter jedem Abschnittstitel; seitdem Abschnittstitel ohne Linie und Balken (Kapitel 7) |
| Navigation | Orange für aktiv, Versal 700 | Tab-Leiste: aktiver Tab mit 3-px-Balken und Icon in `--primary-ink`, Beschriftung Inter 700 11 px in Satzschrift (Inter-Versalien passen in fünf Tabs nicht) |
| Schatten | sparsam, weich | Karten mit Lichtkante und weichem Schatten, Licht von oben auf der Seite, Sheet `0 −12px 40px` (seit 18. 12. 2026, vorher Karten ohne Schatten) |
| Fokus | 2–3 px Orange bzw. Weiß | `--ring` bleibt fest blau, damit er nicht mit dem orangen Auswahlrand verwechselt wird |

**Energie** entsteht über die breite schwere Versalschrift, das flache Signalorange auf ruhigem Grau, eckige Formen und die schräge Schnittkante, ohne Muster oder Dauerbewegung. **Revision 18. 12. 2026 (Lukas):** dazu Stockfotos von echten Menschen beim Training, überall wo genug Platz ist (Anmelden, Willkommen, Heute-Karte, Routinen, leerer Verlauf); vorher stand hier „ohne Fotos“. Grund: Die App wirkte ohne Menschen zu leblos. Regeln, Stellen und Lizenz in [`fotos.md`](fotos.md); Übungsbilder bleiben Strichzeichnungen. Seit 18. 12. 2026 kommen außerdem Tiefe (Schatten, Milchglas; ein unscharfes Foto hinter dem Kopf, sobald die Heute-Karte ein Foto hat) sowie Eingang und Scrollbewegung dazu (`animationen.md` 17).

**Grenzen der Anlehnung:** Annonce ist nicht frei und wird nicht nachgebaut; Archivo kommt ihr in Breite, Strichstärke und flachen Rundungen am nächsten (R0). Das Vorbild hat keinen Dunkelmodus; Studio dunkel ist eine Ableitung (G) aus den dunklen Sektionen.

### 3.3 Puls – modern

Tiefe statt Linien: Karten ohne Rand mit weichem, zweistufigem Schatten. Im Dunkelmodus kommt ein Lichtsaum oben dazu (`inset 0 1px 0 oklch(1 0 0 / .06)`). Große Radien (20 px Karten, 28 px Sheets, Pillen-Knöpfe). Die Tab-Leiste ist aus Glas (`backdrop-filter: blur(18px)`, 80 % Karte), der aktive Tab hat eine Pille (seit 19. 12. 2026 in voller Akzentfarbe mit hellem Icon statt getönt, damit sie sich ≥ 3 : 1 von der Leiste abhebt). Überschriften in Inter 750 mit negativer Laufweite. Zahlen groß und eng (Inter 800, −0,03 em; Timer 56, Pause 36, Kennzahl 26 px). Kennzahlen stehen als Zeile auf `--muted` ohne Rand (nicht auf `--primary-soft`, das heißt „gewählt“, N7). Abschnittstitel ohne Kachel: Icon 22 px frei in `--icon` vor 18-px-Schrift (N4). Standardakzent *Violett* `oklch(0.55 0.23 290)` mit weißer Schrift, Hinweise *Türkis*. Verläufe nur dekorativ (Fortschrittsringe), **nie unter Text**, weil der Kontrast sonst nicht über die ganze Fläche gesichert ist.

### 3.4 Klar – schlicht

Schwarz-Weiß mit einer Hinweisfarbe. Der Akzent ist *Tinte*: hell fast schwarz `oklch(0.25 0.02 260)`, dunkel fast weiß `oklch(0.93 0.01 260)`. Knöpfe, Schalter und aktive Zustände bleiben dadurch neutral. *Blau* markiert nur Hinweise, Links in Fließtext und die Diagramm-Hauptreihe. Haarlinien (1 px `--border`) gliedern; Abschnittstitel seit N4 ohne Linie. Icons stehen ohne Kachel (Abschnittstitel in Schriftfarbe, KindIcon frei), Hinweis-Callouts und Kennzahlen sind nicht getönt (`--muted` bzw. Karte mit Haarlinie). Zahlen Inter 600 (Timer 50, Pause 32, Kennzahl 22 px). Leiser Schatten an Karten (seit 18. 12. 2026, Revision von „keine Schatten“, `animationen.md` 17), Radius 12 px. Klar eignet sich für alle, die die App möglichst unauffällig wollen, und ist am nächsten an iOS-Systemoptik.

### 3.5 Modus

- Wahl „**Automatisch (System)** | Hell | Dunkel“, Vorgabe Automatisch. Automatisch folgt `prefers-color-scheme` live, auch während die App offen ist.
- Der Modus gehört dem Gerät, nicht dem Konto (Kapitel 15.5).
- Die Theme-Farbe der Browserleiste (`theme-color`) folgt Theme und aufgelöstem Modus (Tabelle 4.3).

---

## 4. Farben und Tokens

### 4.1 Ebenen

1. **Rohwerte** (nur in `themes.mjs`): neutrale Flächen je Theme × Modus, Paletten, feste Semantikfarben.
2. **Semantische Tokens** (Komponenten benutzen nur diese): Flächen, Text, Linien, Rollen. Jede Rolle ist ein **Vierer**: Fläche (`--x`), Schrift auf der Fläche (`--on-x`), Text/Icon in der Farbe (`--x-ink`), getönte Fläche (`--x-soft`). Der Grund: Eine einzelne Farbe kann nicht zugleich Fläche gegen den Hintergrund (≥ 3 : 1), Schriftgrund (≥ 4,5 : 1 für die Schrift darauf) und Textfarbe (≥ 4,5 : 1 gegen alle Flächen) sein. Vor R1 scheiterte das alte `--acc` genau daran.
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
| Warnung | `--warning`, `--on-warning`, `--warning-ink`, `--warning-soft` | fest |
| Bestwert | `--record`, `--on-record`, `--record-ink`, `--record-soft` | fest (Gold) |
| Puls-Zonen | `--zone-below` (blau), `--zone-in` (= Erfolg), `--zone-above` (= Warnung) | fest |
| Diagramme | `--chart-1 … 5` (≥ 3 : 1), `--on-chart-1 … 5`, `--chart-grid`, `--chart-trend`; Supersatz-Gruppen `--group-a … d` | Reihe 1 wählbar |
| Altnamen | `--bg --ink --mute --line --soft --acc --sup --disp --on-color --c-line --c-z2 --c-warm` | Übergangsnamen, in Komponenten noch verbreitet (`--mute`, `--line`, `--ink` …); neue Stellen nutzen die semantischen Namen (Kapitel 15.4) |

### 4.2 Warum Erfolg, Fehler und Warnung fest bleiben

- Sie tragen Bedeutung (erledigter Satz, Löschen, Fehlermeldung, Schulter-Warnung, „Meiden“). Diese Bedeutung muss in jedem Theme gleich lesbar sein.
- Ein frei wählbares Rot als Akzent würde „Starten“ und „Löschen“ verwechselbar machen. Ein grüner Akzent würde „erledigt“ entwerten. Deshalb warnt die Farbwahl bei ΔE_OK < 0,08 zu Erfolg oder Fehler. Die kuratierten Paletten halten diesen Abstand selbst ein (in beiden Modi, Test); die Warnung betrifft nur „Eigene Farbe“.
- Rot und Grün sind bei Rot-Grün-Sehschwäche heikel. Die festen Werte sind geprüft und erscheinen **immer mit Lucide-Icon** (circle-check, triangle-exclamation-point, trash), nie nur als Farbe (SC 1.4.1).
- Der Fokusring (`--ring`) bleibt ebenfalls fest. Er ist von `--info` getrennt (bis R1 gekoppelt), damit eine Hinweisfarbe den Fokus nicht unsichtbar machen kann.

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

Mindestwerte: Text ≥ 4,5 : 1 (SC 1.4.3). Schrift auf Farbflächen ≥ 4,5 : 1. Flächen von Bedienelementen gegen den Hintergrund, Icons, Diagrammlinien, Rahmen und Fokus ≥ 3 : 1 (SC 1.4.11). Eine Ausnahme wie früher „`--success` hell“ gibt es nicht.

### 4.5 Tokens je Theme

Werte im Format `oklch(L C H)`, dazu das sRGB-Hex. Hex-Werte sind nur für `theme-color`, App-Icon und Favicon sowie Swift (Live-Aktivität) gedacht. CSS nutzt OKLCH.

Nicht in den Tabellen, weil sie aus anderen Tokens bzw. festen Werten abgeleitet werden (`web/src/lib/color.js`, `web/scripts/tokens.mjs`, `themes.mjs`): Countdown-Stufen `--count-1` … `--count-3` je mit `-ink` (Text, ≥ 4,5 : 1), `-bright` und `-on` sowie `--count-track` (Kapitel 10, `animationen.md` 18); Pausen-Akzent `--rest-accent`/`--on-rest-accent`; Schalter `--switch-track-on` (= `--primary`), `--switch-track-off` (= `--control-border`), `--switch-thumb` (immer weiß); Milchglas `--glass` (Karte mit 90 % Deckkraft, Tab- und Titelleiste); sonstige Aktivität `--kind-outside-bg`/`--kind-outside-fg` (Kapitel 9).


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
| `--ring` | oklch(0.6 0.19 262) | #3c79f0 | oklch(0.633 0.19 262) | #4683fb |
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

Seit R4 (6. 12. 2026) gebaut, Quelle `web/scripts/tokens/themes.mjs` (`FORM.studio/puls/klar`, jedes Theme legt jeden Token fest; Test in `themeColor.test.js`). Die Werte für Puls und Klar folgen dem Entwurf, außer wo das Verschlanken-Konzept (N1–N15) später entschieden hat: Titeltreppe 24/18 px für alle Themes (N3–N5), keine Linie unter Abschnittstiteln (N4), Hauptaktion 48 px (N6), Kennzahlen nie auf der Akzenttönung (N7: getönt = gewählt). Bewusst abweichend von N1 (dort 12 px, Studio) und kleiner als der Entwurf (G): Kartenpolster 16/14 px statt 18/16, dazu Kennzahl `--num-md` 26/22 px und `--kpi-value-size` 22/20 px. Die Tabelle nennt nur gebaute Tokens (abgeglichen 18. 12. 2026); Entwurfszeilen ohne Token (z. B. `--num-stretch`, `--kpi-radius`) sind entfallen. Protokoll `docs/protokoll/2026-12-06-redesign-r4.md`.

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
| `--tab-label-tracking` | `-0.01em` | `-0.01em` | `-0.01em` |
| `--press-scale` | `1` | `0.97` | `0.97` |
| `--press-shift` | `2px` | `0px` | `0px` |
| `--num-font` | `var(--font-display)` | `var(--font-display)` | `var(--font-display)` |
| `--num-weight` | `700` (R4, wie gebaut) | `800` | `600` |
| `--num-tracking` | `0` (R4, wie gebaut) | `-0.03em` | `-0.02em` |
| `--num-xl` | `52px` (R4, wie gebaut) | `56px` | `50px` |
| `--num-lg` | `32px` (R4, wie gebaut) | `36px` | `32px` |
| `--num-md` | `22px` (R4, wie gebaut) | `26px` | `22px` |
| `--kpi-bg` | `var(--card)` (R4, wie gebaut) | `var(--muted)` | `var(--card)` |
| `--kpi-border` | `var(--card-border-width)` (R4, wie gebaut) | `0px` | `var(--card-border-width)` |
| `--kind-bg` | `var(--icon-bg)` | `var(--icon-soft)` | `transparent` |
| `--kind-fg` | `var(--on-icon)` | `var(--icon)` | `var(--foreground)` |
| `--kind-ausdauer-bg` | `var(--info)` | `var(--info-soft)` | `transparent` |
| `--kind-ausdauer-fg` | `var(--on-info)` | `var(--info-ink)` | `var(--info-ink)` |
| `--callout-info-bg` | `var(--info-soft)` | `var(--info-soft)` | `var(--muted)` |
| `--card-shadow` (hell / dunkel) | Lichtkante + weicher Schatten / Lichtsaum + Verlauf + tiefer Schatten (Werte in `SHADOW`) | `0 1px 2px var(--shadow-color), 0 8px 24px -10px var(--shadow-color)` / `inset 0 1px 0 oklch(1 0 0 / 0.06), 0 10px 28px -12px var(--shadow-color)` | leiser Schatten / Lichtsaum + Schatten (Werte in `SHADOW`) |

Revision 18. 12. 2026 (Wahl des Nutzers „Tiefe 3“, `animationen.md` 17): `--card-shadow` ist in allen Themes gesetzt (Lichtkante oben + weicher Schatten, Studio nicht mehr `none`); neu `--card-sheen`, `--page-light`, `--hero-shadow`, `--stage-opacity`; Studio und Klar haben eine Milchglas-Tab-Leiste. Werte in `SHADOW` (`themes.mjs`).

Revision 28. 12. 2026 (Wahl des Nutzers „Stufe 3: Lebendig“, `animationen.md` 19): In allen Themes haben Karten, Heute-Karte und Sheets eine sichtbare Kante; `--card-shadow`, `--hero-shadow` und `--sheet-shadow` setzen sich aus Lichtkante (`--edge-hi`), Seitenkante (`--edge`, `--hero-side`) und Schatten (`--edge-lo`, `--shadow-strong`) zusammen. Die Zeile `--card-shadow` oben beschreibt damit nur noch den Charakter. Neu: `--edge-mix`, `--dial-light`, `--dial-dark`, `--dial-rim` (Drehregler-Flächen), `--key-sheen`, `--key-h`, `--key-h-sm` (Tasten) und die Scheibenfarben `--plate-*` (seit 25. 12. 2026). Mischfarben mit `color-mix()` stehen in `web/src/relief.css`, nicht in den Tokens.


**Gemeinsam (alle Themes, `COMMON`):** Schriftskala `--fs-*` (Prüfung B3, nie unter 12 px), Kurven und Dauern der Bewegung (Kapitel 10), Fokus, Beschriftungen und abgeleitete Radien.

| Token | Wert |
|---|---|
| `--fs-xs` | `12px` |
| `--fs-sm` | `13px` |
| `--fs-md` | `14px` |
| `--fs-base` | `15px` |
| `--fs-lg` | `16px` |
| `--fs-xl` | `17px` |
| `--fs-2xl` | `18px` |
| `--fs-3xl` | `20px` |
| `--font-sans` | `'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif` |
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` |
| `--ease-sheet` | `cubic-bezier(0.32, 0.72, 0, 1)` |
| `--dur-press` | `160ms` |
| `--dur-base` | `200ms` |
| `--dur-slow` | `300ms` |
| `--dur-page` | `300ms` |
| `--dur-tab` | `280ms` |
| `--dur-draw` | `260ms` |
| `--dur-glow` | `900ms` |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` |
| `--glow-spread` | `3px` |
| `--glow-blur` | `16px` |
| `--mini-bar-h` | `40px` |
| `--touch` | `44px` |
| `--label-size` | `14px` |
| `--label-weight` | `600` |
| `--eyebrow-size` | `12px` |
| `--eyebrow-tracking` | `0.08em` |
| `--focus-width` | `3px` |
| `--focus-offset` | `2px` |
| `--radius-sm` | `calc(var(--radius) * 0.6)` |
| `--radius-md` | `calc(var(--radius) * 0.8)` |
| `--radius-lg` | `var(--radius)` |
| `--radius-xl` | `calc(var(--radius) * 1.2)` |
| `--radius-2xl` | `calc(var(--radius) * 1.5)` |

Abstände (4er-Schritte), Seitenbreite 760 px, Seitenrand `max(4vw, 16px)` und Tab-Leiste 64 px stehen als Werte in `app.css` und den Komponenten, nicht als eigene Tokens.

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
| **Diagramme** | `--chart-1`: Hauptreihe (Ausdauer, Verlauf je Übung), Supersatz A. Die Reihen 2–5 sind fest je Theme und tauschen automatisch, wenn sie Reihe 1 zu ähnlich sind (ΔE_OK < 0,08) | Signalorange / Violett / Blau |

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

**Wo gerechnet wird:** Paletten zur Build-Zeit (Unit-Test prüft jede Farbe in jeder Rolle). Eigene Farben zur Laufzeit beim Wählen (gebaut R5: etwa 5 ms je Modus in Node; Swatches und `computeMode` gemerkt, daher beim Ziehen im Farbwähler etwa 12 ms je Frame (nur Swatches und Vorschau, höchstens einmal je Frame) und beim Übernehmen samt Hinweisen und Cache etwa 18 ms; gespeichert erst bei `change`). Generator und Browser nutzen dieselbe Datei `web/src/lib/color.js` (`scripts/tokens/engine.mjs` reicht sie weiter; die Vorgaben ergeben byte-gleich `tokens.css`). Das Ergebnis wird für **beide** Modi als fertiger CSS-Text gespeichert (`tl-appearance-css`), damit das Startskript nichts rechnen muss und „Automatisch“ ohne JS-Rechnung umschaltet. Relative Farbsyntax `oklch(from …)` ist kein Ersatz: CSS kann keinen Kontrast messen, und Safari kann sie erst ab 18.

### 5.3 Bedienung (Einstellungen → Darstellung)

Seit 28. 12. 2026 eigene Seite; die Wahl heißt dort „Design“, die Farbzeilen liegen eine Seite tiefer unter „Farben anpassen“.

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
| **Archivo 2.001** | SIL OFL 1.1 (ohne reservierten Namen) | Teil-Instanz: Gewicht 800, Breite 75–125 % | Studio: Überschriften, Kartentitel, Zahlen |

**Eine neue Schrift, nur für Studio.** Puls und Klar brauchen nur stärkere Inter-Gewichte, die in der vorhandenen Datei stecken. Studio braucht nach R0 eine *breite*, schwere Versal-Grotesk: das Vorbild-Studio setzt Annonce (kommerzielle Monotype-Webschrift, sehr breit), keine schmale Schrift – Barlow Condensed ging genau in die Gegenrichtung. Ersatz mit offener Lizenz ist **Archivo** (Omnibus-Type, Google Fonts): in R0 gegen den Bildausschnitt verglichen, kommt sie Annonce in Breite, Strichstärke, flachen Rundungen und dem kräftigen Q am nächsten (H-Dickte 1,01 em bei 125 %, Annonce 0,957 em); Anybody war zu breit, Unbounded zu rund, Krona One und Syncopate zu dünn. Die Breitenachse ersetzt zugleich die schmale Fassung (Tabs 75 %), `tnum` ist dabei.

**Laden:** Mit `fontTools.varLib.instancer` auf Gewicht 800 und Breite 75–125 % begrenzt, je eine woff2 für latin (36 KB) und latin-ext (34 KB) mit den Unicode-Bereichen von Google Fonts, `@font-face` mit `font-stretch: 75% 125%`. Barlow Condensed (2 × 2 Dateien) entfällt, der Service-Worker-Vorabcache bleibt damit etwa gleich groß. Weil die `font`-Kurzform `font-stretch` zurücksetzt, gibt es eigene Breiten-Tokens (`--heading-stretch`, `--title-stretch`, `--card-title-stretch`; Zahlen nutzen die Breite ihrer Schrift). Selbst gehostet, Lizenztext `OFL-archivo.txt` daneben; im Musterbuch als base64 eingebettet, keine externen Anfragen. Fließtext bleibt Inter (das Vorbild nutzt Roboto; gleiche Funktion, ein Wechsel brächte nur Ladegewicht).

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

Vor dem Umbau war die Abschnittsüberschrift der Einstellungen eine 13-px-Versalzeile in Grau, kleiner als der Fließtext; es gab fünf Überschriftenarten und acht Kopien von `.sec`. Seit R2 und Verschlanken N3–N5 gilt: **fünf Ebenen, eine Komponente je Ebene.**

| Ebene | Element / Komponente | Wirkung | Regel |
|---|---|---|---|
| 1 Seitentitel | `h1.tl-page-title` (`PageHeader.svelte`) | größte Schrift der Seite | genau einer je Seite, Studio 24 px fest; auf Unterseiten mit Zurück-Knopf und Unterzeile, dort ebenfalls 24 px (`--page-title-sub-size`, alle Themes) |
| 2 Abschnitt | `h2.tl-section-title` (`SectionTitle.svelte`: `icon`, `title`, optional `intro`, `action`) | 18 px in allen Themes (`--section-title-size`), **immer mit Icon**, frei ohne Kachel, Linie und Balken (N4): Studio Icon 20 px in `--icon`, Puls 22 px in `--icon`, Klar 20 px in `--foreground` (`--section-title-tile`, `--section-title-tile-fg`) | gliedert Seiten und Einstellungen; immer mit Icon; Abstand oben 24 px (`--section-gap`), unten 8 px (`--section-head-gap`) |
| 3 Kartentitel | `h3.tl-card-title` | 17–18 px, ohne Icon (Studio gleich groß wie der Abschnitt, Abgrenzung über die Lage in der Karte) | innerhalb von Karten und Sheets |
| – Gruppenbeschriftung | `.tl-group-label` | 12 px VERSAL 700, `--muted-foreground` (Titeltreppe Stufe 3, N5) | nur über Listen, Zeilengruppen und Akkordeon-Gruppen; das Icon steht in der Zeile |
| 4 Label | `.tl-label` | 14 px 600 | Felder, Kacheln, Einstellungszeilen |
| – Überzeile | `.tl-eyebrow` | 12 px VERSAL, grau | Kontext über einem Titel (Datum, „Heute · 16:00“), nie allein als Überschrift |

Größenverhältnis Abschnitt : Fließtext seit Verschlanken 1,125 (Studio 18 : 16; vorher 1,3 bis 1,75). Das Icon trägt die Icon-Farbe: in Studio frei in `--icon` (≥ 3 : 1; bis N4 als Kachel `--icon-bg`/`--on-icon`), in Puls frei in `--icon` (≥ 3 : 1), in Klar frei in `--foreground` (Klar zeigt die Icon-Farbe nur in Listen und Kacheln). Das Icon ist `aria-hidden`, der Titel ist ein echtes `h2`.

---

## 8. Raster, Abstände, Radien, Erhebung

- **Abstandsskala** in 4er-Schritten: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 (als Werte, keine eigenen Tokens).
- **Seite:** Inhalt max. 760 px, Seitenrand `max(4vw, 16px)`; Desktop (18. 12. 2026, `app.css`, Einzelheiten `stack.md`): ab 1024 px Navigation links (220 px) statt unten, Inhalt bis 1064 px; ab 1068 px teilen Seiten ihren Inhalt über `.tl-cols`/`.tl-col` in zwei Spalten (je mindestens 380 px), darunter bleiben die Hüllen unsichtbar. Abschnitte überall im Abstand von 24 px (`--section-gap`), Titel → Inhalt 8 px (`--section-head-gap`) (Verschlanken N1, G; vorher 32 px in den Einstellungen). Unten Tab-Leiste 64 px + Safe Area + 16 px Luft.
- **Karten:** Innenabstand 12 px (`--card-pad`, Studio seit N1); Puls 16 px, Klar 14 px (R4, bewusste Abweichung von N1, G; Tabelle 4.5). Listen-, Einstellungs- und Auswahlzeilen mindestens 48 px (`--row-min`), mit Untertitel 52 px (`--row-min-sub`); Hauptaktion außerhalb der Einheit 48 px (auch „Starten“), Kalendertag 34 px (`--day-size`). Trefferflächen nie unter 44 px, Eingaben 16 px. Trennlinie 1 px `--border` zwischen Zeilen.
- **Im Training groß** (N2): Einheit und Abschluss behalten die großen Ziele (Satzraster 56 px, „Weiter“ 48 px, Timer-Zahl XL); die Hauptaktion steht dort fest unten. Ausnahme V15 b (seit E8, N18): Regler der Übungskarte mit −/+ je 44 px (seit der ruhigen Einheit 18. 12. 2026 56 px hoch, nebeneinander mit Beschriftung darunter, vorher Einheit im Feld); die feste Leiste unten trägt im Abschluss „Zurück“ und „Speichern“ (N19).
- **Raster ab 640 px:** Kacheln zwei- bzw. dreispaltig (`auto-fill minmax(160px, 1fr)`), Sheets schweben (480 px, 16 px über dem Rand).
- **Radien:** siehe Formtokens. Abgeleitet sind `--radius-sm/md/lg/xl/2xl` = 0,6 / 0,8 / 1 / 1,2 / 1,5 × `--radius`, sodass shadcn-Komponenten automatisch passen.
- **Erhebung:**

| Stufe | Verwendung | Studio | Puls | Klar |
|---|---|---|---|---|
| 0 | Seite | – | – | – |
| 1 | Karte, Liste | Rand 1 px + Lichtkante + Schatten | Schatten weich, dunkel mit Lichtsaum | Rand 1 px + leiser Schatten |
| 2 | Tab-Leiste, Speicherleiste | Glas + Blur + Linie | Glas + Blur | Glas + Blur + Linie |
| 3 | Sheet, Popover, Toast | Schatten (Radius 16 px) | Schatten tief | Schatten mittel |

Seit 28. 12. 2026 tragen Karten, Tasten und Sheets in allen Themes dazu eine Licht- und eine Seitenkante (Relief, Kapitel 4.5 und 10); neue Tasten nehmen die vorhandenen Klassen aus `relief.css`.

Schatten nur über Tokens (`SHADOW`). Keine festen `rgba()`.

---

## 9. Icons

- **Nur Lucide** (`@lucide/svelte` 1.89.0, exakt gepinnt, ISC-Lizenz), Einzelimport. Keine Text-Glyphen als Icons (‹ › ✕ ✓ ⇄ ♥ ○ …).
- **Größen:** 16 (in Badges, Feldfehlern), 20 (Standard, Knöpfe, Listen), 22 (Tab-Leiste, Abschnittskachel), 24 (Zurück, KindIcon), 32 (Leerzustand klein), 48 (Leerzustand groß, Zusammenfassung).
- **Strich:** 2 px. In Abschnittskacheln 2,25, im aktiven Tab 2,4 (zusätzliches Merkmal neben der Farbe).
- **Farbe:** standardmäßig `currentColor`. Akzentuierte Icons nutzen `--icon` (≥ 3 : 1). Semantische Icons die `-ink`-Farbe ihrer Rolle.
- **Bedeutungen (fest):** `circle-check` erledigt/OK · `triangle-exclamation-point` Warnung (bis 1.74 `triangle-alert`) · `circle-exclamation-point` Fehler (Lucide 1.x, früher `circle-alert`) · `trash` Löschen · `undo-2` Rückgängig · `cloud-check/-upload/-off` Sync · `wifi-off` Kein Netz · `trophy` Bestwert · `flame` Serie · `lightbulb` Tipp · eigenes „i“ im `InfoButton` = „Warum?“ (Verschlanken N10, vorher `circle-help`; kein Lucide-Icon, weil der Strich den Punkt füllen soll) · `dumbbell` Kraft · `heart-pulse` Ausdauer/Puls · `shield-exclamation-point` Meiden · `shield-question-mark` klären · `timer` Zeitbudget/Pause · `grip-vertical` Griff.
- **Weitere feste Bedeutungen (G):** `palette` Darstellung · `sun-moon` Modus · `swatch-book` Farben · `image`/`images`/`camera` Fotos · `share-2` Teilen · `key-round`/`lock`/`lock-open`/`fingerprint` Sicherheit und E2E · `mail`/`user-plus`/`qr-code` Einladung · `refresh-cw` Update · `map-pin` Studio-Erkennung (iPhone-App) · `award`/`medal` Meilensteine · `activity` Belastung · `calendar-range` Zeitraum · `bike`/`footprints` sonstige Aktivität · `loader-circle` Laden · `file-down`/`upload` Export/Import · `cloud-exclamation-point` Upload-Fehler · `git-compare-arrows` Plan-Vergleich · `party-popper` Feier. Chat, Ernährungstagebuch und Schlaf-Logbuch sind verworfen (`extras-p56.md`), ihre Icons entfallen. Vorgemerkt, im Code noch nicht genutzt (Stand 28. 12. 2026): `swatch-book`, `image`, `fingerprint`, `mail`, `qr-code`, `calendar-range`, `loader-circle`, `upload`, `git-compare-arrows`, `party-popper`.
- **KindIcon:** Kraft = `dumbbell` in `--icon` auf `--icon-soft`, Ausdauer = `heart-pulse` auf `--info-soft`, sonstige Aktivität = eigenes Piktogramm der Aktivität (`activityIcons.js`) auf `--muted` (`--kind-outside-bg`/`--kind-outside-fg`, G). Kachel 48 px (klein 40 px), Radius 0,9 × `--radius`. Studio als volle Kachel (Kraft `--icon-bg`/`--on-icon`, Ausdauer `--info`/`--on-info`, eckig). Klar ohne Kachel (Icon frei in `--foreground`).
- **Aktivitäts- und Geräte-Piktogramme:** eigene SVGs im Lucide-Stil in `activityIcons.js` (24er-Raster, 2 px Strich, runde Enden, `currentColor`, keine fremde Vorlage), damit sie neben Lucide nicht auffallen; jede Aktivität in `cardio.js` hat eines (Test). Übungsbilder sind Strichzeichnungen nach `medien.md`, Fotos von Menschen nach `fotos.md`.

---

## 10. Bewegung

Überblick der gebauten Bewegung; Herleitung, Varianten und Grenzen je Moment stehen in [`animationen.md`](animationen.md) (entschieden 5. 12. 2026, Abschnitt 14; Nachträge 15–19). Dauern und Kurven sind Tokens (Kapitel 4.5, `COMMON`).

| Was | Dauer | Kurve | Reduzierte Bewegung |
|---|---|---|---|
| Druck auf Knopf | 160 ms zurück, 60 ms hinein; Tasten mit Relief geben um ihre Kante nach (`--key-h`, `--key-h-sm`, `relief.css`, seit 28. 12. 2026), übrige `translateY(var(--press-shift)) scale(var(--press-scale))` | `--ease-out` `cubic-bezier(.23,1,.32,1)` | keine Bewegung, nur der Schatten |
| Bottom-Sheet ein/aus | 500 ms (ab 640 px 200 ms) | `--ease-sheet` `cubic-bezier(.32,.72,0,1)` (iOS) | nur Deckkraft |
| Sheet ziehen | 1 : 1 am Finger, Gummiband × 0,2, Schließen nach Tempo/Weg | – | unverändert (direkte Manipulation) |
| Pausen-Panel | rein 300 ms, raus 200 ms | `--ease-out` | nur Deckkraft |
| Rückgängig-Hinweis | wächst 380 ms aus dem näheren Bildschirmrand (b13) | `backOut` (Svelte) | erscheint sofort |
| Disclosure-Chevron | 200 ms, 180° | `--ease-out` | ohne Drehung-Animation |
| Schalter | 200 ms | `--ease-out` | sofort |
| Schrittwechsel Einheit | Karte folgt dem Finger, Wechsel ab 25 % oder schnellem Wisch | wie heute (`gesture.js`) | Wechsel ohne Gleiten |
| Theme-Wechsel | **seit 5. 12. 2026:** Kreis vom Tipp-Punkt über View Transition, 550 ms (F1 c); Flächen selbst ohne Übergänge (1 Frame `data-theme-switching`); ohne View Transitions sofort | `--ease-in-out` | sofort |
| Skelett | **seit 5. 12. 2026:** sichtbar ab 300 ms, Schimmer 1,6 s genau dreimal (≈ 5 s), dann ruhig (A4 c; vorher Endlosschleife) | `--ease-in-out` | ohne Schimmer, statisch |
| Seitenwechsel | Gleiten wie iOS 300 ms, vorwärts von rechts, zurück umgekehrt; Tab ↔ Tab und popstate sofort (A1 c) | `--ease-sheet` | sofort |
| Tab-Leiste | Balken und Icon-Fläche gleiten 280 ms zum gewählten Tab, Inhalt sofort (D7 b; ersetzt „keine Wanderanimation“) | `--ease-in-out` | springt |
| Bestwert-Moment (G) | Pokal `scale(.6→1)` 300 ms + Haptik `success` | `--ease-out` | nur Haptik + Text |
| Timer-Ring, Countdown | ohne Transition, solange er läuft; gegen Ende feste Farbstufen Orange, Gelb, Grün nach Dauer und Art, Übergang 600 ms, je Marke ein Puls (`countdown.js`, `animationen.md` 18) | `--ease-in-out` | kein Puls, Farben bleiben |
| Startanimation „Glut“ | installierte Web-App und iPhone-App, einmal je Start; bleibt, bis die App bereit ist (frühestens 1,35 s, spätestens 4 s, jeder Ladeschritt mindestens 0,5 s lesbar), Antippen überspringt (`intro.js`, `animationen.md` 16) | – | nur Ausblenden |
| Seite hinter dem Sheet | tritt am Handy zurück (92,8 %, 440 ms) und wird abgedunkelt; ab 640 px Breite Unschärfe (`space.js`, `animationen.md` 19) | `--ease-sheet` | Unschärfe statt Bewegung |
| Karte neigt sich | höchstens 4° bzw. 9° zum Finger, zurück 520 ms (`space.js`) | `--ease-out`, `EASE_SPRING` (`motion.js`) | keine |
| Satz erfasst | dreht sich in 340 ms um, Haken auf der Rückseite (`fx.js`) | `--ease-out` | nur Farbe |
| Umblättern, Aufklappen, Rollen | Reiter und Schritte 300 ms, Akkordeon 420 ms, Kennzahlen 340 ms | `--ease-out` | sofort |
| Nach dem Öffnen | einmal rund 5 s: Licht, Foto, heutiger Tag, höchstens 6 Symbole | `ease-in-out` | keine |
| Eingang „Heute zuerst“ | erstes Öffnen einer Seite nach dem Start: Hauptkarte steigt 34 px, klappt aus 22° auf und blendet ein (520 ms), Inhalt nacheinander, Hauptaktion federt 8 px nach; nur Seiten in `DEPTH_PATHS` (`depth.js`, `animationen.md` 17) | `--ease-out`, `EASE_SPRING` (`motion.js`) | keine |
| Scrollen „Mit dem Finger“ | Blöcke unter dem Rand steigen 34 px, kippen aus 8° (seit 28. 12. 2026) und blenden von 40 % herein, oben kippen sie hinaus; Foto der Heute-Karte mit 30 % Parallaxe; nur Seiten mit Tiefe, nie in Einheit, Sheets, Formularen | an den Finger gekoppelt | keine |
| Zeichnen und Zählen | Linien zeichnen sich, Balken wachsen, Kennzahlen zählen hoch, einmal je Block (Verlauf; Zusammenfassung zählt ihre Zahlen) | `--dur-draw`, `--ease-out` | Endwert sofort |
| Funken, Konfetti | Funken beim Abschluss eines Bereichs (620 ms), Konfetti einmal bei „Einheit fertig“ (höchstens 2,2 s; `fx.js`, `animationen.md` 18) | – | Funken werden zum kurzen Schein, kein Konfetti |

Regeln (`animationen.md` 14.2, 14.3, 17): Animiert werden nur `transform` (auch einzeln als `translate`, `rotate`, `scale`), `opacity` und `stroke-dashoffset` (Ausnahmen: Umriss eines gerade ungültigen Felds, `clip-path` des Theme-Kreises). Alles ist unterbrechbar. Tastatur- und Hochfrequenzaktionen (±15 s, Stepper) bekommen keine weitere Bewegung, nur Rückmeldung (Haptik, Text, Ton). Daten bewegen sich nur einmal beim Erscheinen (Zeichnen und Zählen), nie bei Zeitraumwechsel oder neuen Daten (Ausnahme seit 28. 12. 2026: Kennzahlen rollen an den geänderten Stellen). Leuchten ist eine **einmalige** Ausnahme (nur Deckkraft einer festen Schattenebene, höchstens eines je Bildschirm und Moment, Reihenfolge Bestwert > Woche geschafft > Erledigt > Upload fertig > Gewicht). Eine Feier dämpfen „Erfolge zeigen“ aus und `celebrationAllowed` false (Schmerz, Schulter); dann bleiben nur Text und Haptik. Bewusste Regelbrüche seit 18. 12. 2026 (Wahl des Nutzers): ans Scrollen gekoppelte Bewegung und die mitwachsende Foto-Fläche, nur auf den Seiten mit Tiefe und nie bei „Bewegung reduzieren“. „Bewegung reduzieren“ = keine Bewegung; Tiefe, Milchglas und Farben bleiben, Leuchten nur als kurzer Schein.

Weitere gebaute Bewegungen (Entscheidung 5. 12. 2026, `animationen.md` 14): Satz erfassen zeichnet ein Häkchen (B1 c, seit 28. 12. 2026 beim Umdrehen); Theme-Wechsel als Kreis (F1 c); auf Tab-Seiten blendet eine schmale Titelleiste ein, sobald der große Titel weggescrollt ist (F2 b); Skelett höchstens dreimal (A4 c). Tokens: `--dur-slow`, `--dur-page`, `--dur-tab`, `--dur-draw`, `--dur-celebrate`, `--dur-glow`, `--dur-theme`, `--ease-in-out`, `--ease-spring`, `--glow-spread`, `--glow-blur`.

---

## 11. Komponenten

Je Baustein: **Anatomie · Varianten/Zustände · Maße · Do / Don't**. Die Reihenfolge folgt dem Musterbuch (Kapitel 17). Alle Bausteine nutzen nur Tokens. Maße gelten für alle Themes, sofern nicht anders angegeben.

### 11.1 Grundlagen

| Baustein | Anatomie | Varianten · Zustände | Maße | Do / Don't |
|---|---|---|---|---|
| Logo / App-Icon | Bildmarke (Scheiben + Linie), optional Wortmarke | farbig, einfarbig, auf Akzent, App-Icon (eines für alle Themes), maskable, iOS-AppIcon, Splash, kleine Variante (< 24 px, Favicon) | 1024er Raster, Schutzzone = Scheibenhöhe, min. 24 px (kleiner: kleine Variante `a-klein-*`) | Do: auf ruhigem Grund. Don't: verzerren, Verlauf, Schatten, Text ins Zeichen |
| Wortmarke | „VALO“ Barlow Condensed 700 in Pfaden (2.1) | mit/ohne Bildmarke | Höhe Versalien = 0,75 × Zeichenhöhe | Don't: in anderer Schrift setzen |
| Farb-Tokens | Vierer je Rolle (Kapitel 4) | hell/dunkel, Nutzerfarbe | – | Do: `--primary-ink` für Text. Don't: `color: var(--primary)`, Hex in Komponenten |
| Systemfarben je Zustand | Erfolg, Fehler, Warnung, Hinweis, Bestwert, Zonen | Fläche, Text, getönt | – | Do: immer mit Icon. Don't: Farbe allein als Bedeutung |
| Typografie, Zahlen-Typo | Kapitel 6 | je Theme | Skala 6.2 | Don't: Eingaben < 16 px |
| Überschriften-System | Kapitel 7 | 5 Ebenen | 7 | Don't: Abschnitt ohne Icon, zwei `h1` |
| Radien, Schatten, Raster, Safe Areas | Kapitel 8 | je Theme | 8 | Do: `env(safe-area-inset-*)` an Tab-Leiste, Sheet, Speicherleiste, Body oben |
| Bewegung, Fokus | Kapitel 10; Fokus 3 px `--ring`, Abstand 2 px | `:focus-visible` | – | Don't: `outline: none` ohne Ersatz, `clip-path` an fokussierbaren Elementen |
| Touch/Native-Feeling | `tap-highlight` aus, `user-select: none` an Steuerelementen, `touch-action: manipulation`, `:active` per `touchstart`-Noop | – | – | Do: Druck-Feedback sofort (60 ms) |
| Icons, KindIcon | Kapitel 9 | Kraft, Ausdauer, sonstige Aktivität; groß/klein | 48/40 px | Don't: Icon ohne Text als einzige Bedeutung, außer mit `aria-label` |

### 11.2 Navigation und Seitenrahmen

| Baustein | Anatomie | Varianten · Zustände | Maße | Do / Don't |
|---|---|---|---|---|
| Tab-Leiste | 5 Tabs: Icon in Pille + Beschriftung; Studio Balken oben, Puls getönte Pille, Klar Punkt | aktiv (`aria-current="page"`), Unterseite (`aria-current="true"`, gleiche Optik), gedrückt, < 390 px (10 px) | 64 px + Safe Area, Ziel je Tab ≥ 54 × 54 px | Do: auf Tab-Seiten und /plan, /plan/uebungen. Don't: in Einheit, Bearbeiten, Editor, Trainingsprofil |
| Seitenkopf Tab-Seite | `h1`, optional Aktion rechts („Nachtragen“) | mit/ohne Aktion | Titel nach 6.2, Aktion als `tl-btn` | Don't: Aktion als Icon ohne Text |
| Seitenkopf Startseite | Überzeile Datum, Gruß- bzw. „Ruhetag“-`h1`, Satz aus dem Wochenplan, Upload-Stand nur solange Einheiten warten | ohne Netz, Einheiten warten | Zeile 24 px hoch | Do: Status nur mit Handlungsbedarf (Einfach Regel 6) |
| Seitenkopf Unterseite | Zurück-Rundknopf (Chevron) + `h1` (24 px) + Unterzeile | mit Unterzeile (Routinenname · „noch nicht hochgeladen“) | Zurück 44 px | Do: Zurück führt zum zuletzt besuchten Tab |
| Editor-Kopf | Zurück, Name als Eingabe, Meta-Zeile, „Mehr“, Fehlerzeile, Knopf „Sätze je Muskelgruppe“ | Name ungültig, Entwurf, offline | Eingabe 16 px im Titel-Stil | Don't: Speichern im Kopf (gehört in die Speicherleiste) |
| Einheit-Kopfleiste | seit der ruhigen Einheit (18. 12. 2026): Routinenname (`h1.rn`, klein), „Kein Netz“ und Live-Puls mit Zonenfarbe (`--zone-*`) als runde Pillen, Zeit als Knopf (pausiert/setzt fort; nach dem Ende öffnet sie die Steuerung), ✕ „Beenden“, darunter der Fortschrittsbalken in Segmenten; kein Zurück-Knopf und keine Zahl „x/y Sätze“ mehr | läuft, pausiert, beendet, ohne Gurt „–“, kompakt beim Scrollen | 56 px, kompakt 44 px; Linie 3 px | Do: Zone zusätzlich als Text („im Ausdauer-Puls“) für Screenreader. Aufbau im Einzelnen: `struktur-web-routes.md` (einheit) |
| Schrittnavigation | nur Symbole: ‹ · Liste (Übersicht, Name „1/7 Übersicht …“) · › (Name „Weiter“ bzw. „Vorschau: nächster Schritt“; gefüllt, sobald erledigt); am letzten Schritt öffnet › die Übersicht, beendet wird dort bzw. über ✕ | Anfang (Zurück aus), erledigt, letzter Schritt | Leiste 72 px + Safe Area, Knöpfe ≥ 48 px | Do: Wischen und Knöpfe gleichwertig |
| Link-Zeile (Einstellungen: `SettingLink`, seit 28. 12. 2026 mit dem Stand in einem Wort rechts) | Titel, Kurzfassung bzw. Stand, Chevron | alle Themen der Einstellungen, Verschlüsselung, Übungen, „Übung bearbeiten“ (1. 1. 2027); mit Markierung bei Handlungsbedarf | ≥ 48 px (28. 12. 2026; vorher 52, N1) | Don't: nackter Textlink für Navigation |
| Anker-Sprung | Ziel-Abschnitt mit `id`, `scroll-margin-top` | z. B. `#plan-check` | Abstand = Kopfhöhe + 16 px | Do: kurz hervorheben (Hintergrund `--primary-soft` 1 s, G) |
| Wizard-Kopf | „Schritt n von m“, Fortschrittspunkte, Zurück | Nachtragen, Planvorschlag, Willkommen, Neue Übung (drei Schritte), Verschlüsselung einrichten | Punkte 8 px, aktiv 24 px breit | Do: Titel je Schritt als `h2` |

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
| Stepper (`Stepper.svelte`, Formulare und Sheets) | Label oben, −, Zahlenfeld mit Einheit im Feld, + | Sätze, Halten, Pause, Dauer; Grenze erreicht (Knopf aus), ungültig | Knöpfe und Feld 48 px, Zahl Inter 600 18 px | Do: große Ziele (Einhand). In der Einheit eigene Felder, siehe 11.7 |
| NumStepper | Label, −, Eingabe, + | dezimal/ganz | 44 px | – |
| Stepper (Formular) | −/+ oder −5 −1 +1 +5, Wert mit Einheit | Grenze (deaktiviert), ungültig | 44 px | – |
| Dauer-Stepper | −5 · −1 · „20 min“ · +1 · +5 | Grenzen 1–180 | 44 px | – |
| Segment | Gruppe mit Radio-Semantik, gewähltes Feld getönt (`--primary-soft`, 2 px `--primary` innen, Schrift `--primary-ink`; N7) | 2/3/4 Felder, abwählbar (Trainingsprofil), gesperrt (Grund als Zeile, siehe 11.4) | 44 px Feld in 50 px Gruppe | Do: eine Komponente `Segment.svelte` statt `.seg/.seg2/.seg3/.seg4/.sg-seg` |
| Tabs | `role=tablist`, Unterstrich bzw. Pille je Theme | Woche/Übung/Schulter/Export | 44 px | Don't: Tabs für Aktionen |
| Chips | Label + Input (Radio/Checkbox) oder `aria-pressed` | Filter (einfach, abwählbar), Mehrfach, Radio (Minuten, Pausen 15–120 s, Gewichtsschritt), Scheiben-Chips (letzter gesperrt) | 44 px, Radius `--chip-radius` | Do: gewählt = getönt (`--primary-soft`, 2 px `--primary`, Schrift `--primary-ink`; Verschlanken N7, vorher Akzentfläche) **und** Häkchen bei Mehrfach; Radio- und Filter-Chips markiert der Rand (schmale Raster). Don't: gefüllte Akzentfläche für Gewählt, `.chip/.mchip/.sg-chip` getrennt |
| Radio-Karten | Karte mit Titel, Hinweis, Auswahlmarke | Starten mit, Erfassungsart, Erfahrung, Aktivität, Routine je Tag, Ruhetag | ≥ 52 px (N1) | Do: gewählt = 2 px Akzentrand + `circle-check` |
| Schalter | Titel + Hilfe links, `input role=switch` rechts | an (Spur `--switch-track-on` = `--primary`), aus (`--switch-track-off` = `--control-border`, ≥ 3 : 1), Knopf immer weiß (`--switch-thumb`), deaktiviert mit Grund | 52 × 32 px in 60-px-Zeile | Don't: `label.toggle` mit nacktem `role=switch` neben `input.switch` – eine Variante |
| Schieberegler | Schulter 0–10, Skala unter dem Regler | Wert, ohne Angabe | Daumen 28 px, Spur 6 px | Do: Wert als Zahl daneben |
| Skalen-Raster | 1–10 als Radio-Raster, Ankertexte | gewählt (getönt, N7), abwählbar | 44 px je Feld, 5 × 2 bei 360 px | – |
| RIR-Auswahl | „Satz n: Wie viele hättest du noch geschafft?“ (`RIR_ASK`, seit 18. 12. 2026; vorher „Satz n · Wdh in Reserve?“), 0 · 1 · 2 · 3 · 4+, „Versagen“ | eingeblendet nach Satz, ohne Versagen; gewählt getönt (N7), „Versagen“ getönt in `--destructive-soft` | Chips 44 px | Don't: als Pflicht darstellen |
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
| Warnbox | Callout `--warning-soft`, `triangle-exclamation-point`, Titel, Liste | nur Schulter-Warnung (Übungsformular) und Budget („Wenig Zeit?“: Vorbereitung weggelassen) | Radius `--radius-control` | Don't: Warnung in Nutzerfarbe; `--warning` in Plan-Check, Tipps oder Planvorschlag |
| Neutrale Hinweiszeile | Callout `--muted`, Lucide `info`/`lightbulb`, Titel in `--foreground`, Text `--muted-foreground`, Info-Knopf | Planvorschlag (z. B. „Ober/Unter bei 2 Tagen – jede Gruppe nur 1×“), Plan-Check-Info | Radius `--radius-control` | Don't: Ampel, Prozentbalken, `--warning` (Regel aus CLAUDE.md, Test) |
| Hinweiszeile Steigerung/Rückstufung | `trending-up/-down`, Vorschlag mit Wert, „i“ (Begründung in der Blase), darunter „Übernehmen“ (Rahmen) / „übernommen“; in der Einheit in der einen Hinweiszeile der Übungskarte (11.7, N18) | Steigern, Leichter | ≥ 44 px | – |
| Tipp-Karte (Verschlanken N11) | keine Kartenfläche: auf `--background`, links Kante `--tip-edge` 4 px in `--info`; Überzeile „Tipp · <Kategorie>“ (12 px versal, `--info-ink`, `lightbulb`); Kategorie-Icon in Kachel `--tip-icon` 32 px `--info`/`--on-info`, Titel, Info-Knopf am Titel, Text `--foreground`, Link, „Verstanden“ als Textknopf `--info-ink`, „⋯“ | voll, kompakt | Innenabstand links 14 px | Don't: `--warning`, Ampel; Sicherheits-Tipps nie zugeklappt |
| Tipp-Zeile | nur Kante `--info` links, `lightbulb`, fetter Titel, Text, Info-Knopf | nicht in der Pause | – | – |
| Info-Knopf (`InfoButton`, N10) | Punkt `--info-dot` 22 px (klein 20) in `--info-soft`, Rand 1 px `--control-border`, eigenes „i“ (Strich 3) in `--info-ink`; offen gefüllt `--info`/`--on-info`; Name „Warum?“ bzw. „Warum: <Titel>“ | Blase (`controls`, `aria-expanded`, `.tl-bubble` unter der Zeile, Escape schließt, Sheet bleibt offen) oder WhySheet (`onclick`, `aria-haspopup=dialog`) | Trefferfläche 44 × 44 | Do: Blase nur für kurze Erklärungen ohne Daten; mit Daten oder Quelle immer das WhySheet (keine gestapelten Sheets). Don't: sichtbares „Warum?“ als Text |
| Hinweisliste Plan-Check | Icon (`info`/`lightbulb` neutral, nur Meiden `shield-exclamation-point` in `--destructive-ink`), Titel, Text, Link, Aktion, „Ausblenden“, Info-Knopf | „Keine Hinweise“ mit Häkchen | Zeile ≥ 60 px | – |
| Badge | Pille 24 px, optional Icon 14 px | neutral, Akzent, Hinweis, Erfolg, Warnung, Fehler, Bestwert, solid; Kein Netz, wartet aufs Hochladen, Serie (Flamme), Heute geplant, noch nicht hochgeladen, Entwurf, Eigene, Vorschlag, weglassbar, pausiert | 12 px 700 | Don't: Badge als Knopf ohne 44-px-Ziel |
| Tooltip/Popover | Fläche `--surface-raised`, Pfeil, Text | Diagramm-Tooltip, Info | max. 280 px | Do: per Tippen öffnen (kein Hover auf Touch) |
| Leerzustand | Icon 32/48 px in `--muted`-Kreis, Titel, Text, Aktion | klein (in Karte), groß (Seite) | – | Do: immer mit nächstem Schritt |
| Ladeskelett | Blöcke in `--muted`, Schimmer | Liste, Kacheln, Diagramm, Karte, Sheet | wie Endform | Do: Form wie das Ergebnis. Don't: „… geladen …“ als einziger Hinweis |
| Hinweisleiste (`AppBanner`, `banner.js`) | Leiste über der Tab-Leiste: Icon + Text + Aktion, immer nur ein Zustand | „Kein Netz“, „Netz ist wieder da“ (2 s, dann weg), Hochladen (solange Einheiten warten), Hochladen fehlgeschlagen + „Erneut versuchen“, neue Version + „Neu laden“, „Einheit läuft“ (nicht auf Start) | 44 px | Do: `role=status`. Don't: blockierend |
| Wartend/Upload | `cloud-upload` + „n Einheiten warten“ / „noch nicht hochgeladen“ | in Liste, Diagramm (hohler Punkt), Tabelle (kursiv + Icon) | – | – |
| Gesperrt | deaktiviertes Element: nur Titel und Auswahlmarke blass (0,45); Grund als eigene Zeile mit `lock` in `--muted-foreground` bei voller Deckkraft (≥ 4,5 : 1), per `aria-describedby` verbunden | Radio-Karte, Chip, Segment, Knopf; „Andere Einheit läuft“, „Nur online“, „Übung hat schon Sätze“ | – | Don't: deaktiviert ohne Grund; ganze Karte abblenden |
| Fehler beim Laden | Callout Fehler + „Erneut versuchen“ | Einheit nicht ladbar, Routine nicht gefunden | – | – |
| Fortschritt | Balken 8 px, Punkte, Prozent, unbestimmt (Streifen) | Kopfleiste, Pause, Kraft, Hochladen/Export | – | Do: `role=progressbar` mit Werten |

### 11.5 Container, Listen und Daten

| Baustein | Anatomie | Varianten · Zustände | Maße | Do / Don't |
|---|---|---|---|---|
| Karte | Fläche `--card`, Rand/Schatten je Theme | Basis, hervorgehoben (2 px Akzent; Studio zusätzlich 20-px-Radius und Akzentband mit Schnittkante oben), flach, leer, Formular, Liste in Karte | Radius `--card-radius`, Innenabstand `--card-pad` (Studio 12, Puls 16, Klar 14 px) | Don't: Karte in Karte |
| Abschnitt | `SectionTitle` + Intro + Inhalt | mit/ohne Intro, mit Aktion rechts | Abstand 24/32 | – |
| Listenzeile Einheit | KindIcon, Titel, Datum/Uhrzeit, Kennzahlzeile, Anstrengung/Schulter/Puls, Badge, Chevron | wartend, ohne Routine | ≥ 72 px | – |
| Listenzeile Routine | KindIcon bzw. Foto, Name, Meta, Badge „Entwurf“, Mehr; Revision 20. 12. 2026 (Lukas, Variante B): in „Im Wochenplan“ Tagesspalte statt Griff, in „Nicht im Wochenplan“ Griff immer sichtbar | gegriffen | ≥ 64 px | Don't: geplante Routinen ziehbar machen (ihr Platz ist der Wochentag); andere Listen behalten den Modus „Sortieren“/„Fertig“ (N22) |
| Listenzeile Start-Routine | KindIcon klein, Name, „ca. X min · n Blöcke“, Budget-Knopf, „Starten“ | gesperrt | ≥ 64 px | – |
| Listenzeile Trainingstag (N21) | Tag, KindIcon, Name, „+1“, Uhrzeit · Bonus, Chevron | heute | ≥ 56 px | Do: Ruhetage als eine Zeile „Ruhetage: Di · Do · …“ mit Textknopf „+ Tag“ (N25); Don't: eine Zeile je Ruhetag |
| Listenzeile Übung | Zeichnung als Vorschau (64 px im Katalog, 48 px im Picker, seit 18. 12. 2026), Name, Gerät, „Eigene“, „Letztes Mal“, Meiden/klären-Zeile, Chevron | eigene mit Bearbeiten/Löschen, „Wird verwendet in …“ | ≥ 52 px (N1), im Picker ≥ 56 px (E9) | – |
| Listenzeile Körpereintrag | Datum, Werte, Chevron | „Alle n anzeigen“ | ≥ 56 px | – |
| Einstellungszeile | Titel + Hilfe + Schalter bzw. Gerätestatus mit Punkt | verbunden/aktiv, deaktiviert | ≥ 52 px (N1) | – |
| Plan-Check (N21) | `Disclosure variant="teaser"` (`#plan-check`) mit Icon `clipboard-check`, Teaser „n Hinweise · zuerst: <Titel>“, Markierungen „n × Meiden“ / „n × mit Behandlungsteam klären“; aufgeklappt Hinweisliste und Zeile „Sätze je Woche ›“ | „Keine Hinweise“ | Zeile ≥ 60 px | Do: Meiden und Klären immer mit Anzahl im Teaser (N9) |
| Aufklapp-Bereich | `details/summary`, Chevron rechts 180° | Standard, Info (dezent `--info-ink`), Snippet-Summary, `trail` („Ändern“) | ≥ 44 px | Don't: nacktes `summary` |
| Akkordeon mit Teaser (Verschlanken N8) | `Disclosure variant="teaser"`: optional Icon `--acc-icon` 20 px frei in `--icon`, Titel `--acc-title-font` 16/600, Teaser `--acc-teaser-size` 13 px `--muted-foreground` mit Werten fett in `--foreground`, höchstens 2 Zeilen, keine Frage; Markierungen (`flags`: Meiden `--destructive-ink`, klären `--info-ink`) nie abgeschnitten; Chevron rechts | allein als Karte, in `.tl-acc` als Gruppe mit Trennlinien; mehrere offen; Anker `#id` und Feldfehler öffnen | Zeile ≥ `--acc-row-min` 60 px | Don't: Hauptaktion, Fehler, Rückfragen, Upload-Status darin; „Nie verstecken“ nur mit Markierung (N9); „Wie wird gerechnet?“ bleibt Standard |
| Banner in der Seite | Callout mit Aktionen | Entwurf „Weiter/Verwerfen“, Konflikt mit anderem Gerät | – | – |
| Sticky-Speicherleiste | Fehler/OK/„Kein Netz“-Hinweis + Speichern (primär, breit) | sauber (deaktiviert), geändert, speichert, offline | 64 px + Safe Area | – |
| Methoden-Liste | „Wie wird gerechnet?“ in Disclosure Info, fette Begriffe | – | – | – |
| Quellenzeile | Kurzname · Evidenzart, „Quelle öffnen“ (`external-link`) | – | – | Do: Link mit `rel=external` |
| Avatar/Initialen (nicht gebaut) | Kreis `--icon-soft` mit Initialen bzw. Bild | 32/40/56 px | – | Don't: Farbe als einzige Unterscheidung |
| Gefahrenzone | Karte mit 2 px `--destructive`, Titel, Erklärung, Gefahr-Kontur-Knopf | Profil löschen, Konto löschen | – | Do: zweistufige Bestätigung |
| Kennzahlenzeile (`KpiRow`, Verschlanken N13; ersetzt die Kennzahl-Kachel) | Beschriftung `--kpi-label-font` 12/600, Wert `--kpi-value-size` 20 px in der Überschriftenschrift (ohne Umbruch) + Einheit, Bezug `--kpi-sub-size` 13 px (Soll, Zeitraum, Ø); keine Icons | bis 3 Werte, ab 390 px 4; Zelle als Knopf (Ziel); leerer Wert nur als Handlung in `--primary-ink` („Ziel festlegen“), nie „–“; weitere Werte und Einordnungen (BMI-Kategorie) im Akkordeon „Weitere Werte“ mit Info-Knopf | Zelle ≥ 44 px | Do: Kacheln mit Icon nur, wo die Kachel selbst Ziel einer Handlung ist |
| Wochenleiste (`WeekStrip`, seit 18. 12. 2026 auf Start und im Plan gleich) | 7 Tage Mo–So mit Uhrzeit, heute markiert; erledigt getönt in der Farbe der Art mit Häkchen, geplant gestrichelt, frei ohne Rahmen (N7: getönt statt gefüllt) | Name als `title` | Tag ≥ 44 px Ziel | Do: Status nicht nur per Farbe |
| Fakten-Zeile | Letztes Mal / Bestwert / Einheiten | – | – | – |
| Tabelle | Kopf, Zeilen, Zahlen rechtsbündig tabellarisch | wartende Zeilen markiert, horizontal scrollbar im Wrapper | Zeile 44 px | – |
| Volumentabelle | Gruppenzeilen aufklappbar mit Muskeln, 1–3 Zahlenspalten | flach | – | – |
| Energie und Eiweiß (Körper, P56-1) | Akkordeon: Tagesbedarf, aktive kcal aus Training und Aktivitäten (letzte 7 Tage), Eiweiß je kg | ohne Profil entfällt, BMI ≥ 30 ohne Gramm-Summe | – | Do: Bereich statt Scheingenauigkeit (`extras-p56.md`) |

### 11.6 Diagramme

| Baustein | Anatomie | Varianten · Zustände | Maße | Do / Don't |
|---|---|---|---|---|
| Liniendiagramm | Raster `--chart-grid`, Achsen, Linie `--chart-1` 2,5 px, Punkte, Ø-Linie gestrichelt `--chart-trend` + Beschriftung, Ziellinie, Endwert, Fadenkreuz + Tooltip, Tastatur | wartend (hohler Punkt), blass bei Trend, y-Grenzen | Höhe 200 px | Do: Werte auch als Tabelle |
| Wochen-Säulen | Säulen gestapelt Ausdauer (`--chart-1`)/Aufwärmen (`--chart-2`), Soll-Treppe, WHO-150-Linie, Legende | Hervorhebung, Tooltip, wartend | Säule ≥ 16 px | Don't: Ampelfarben für WHO |
| Timer-Ring | Spur `--muted`, Füllung in der Farbstufe des Countdowns (Kapitel 10), Restzeit `tl-num--xl`, „von X min“ | läuft, pausiert, Ausdauer, letzte Sekunden | 148 bis 196 px nach Bildschirmhöhe (ohne Gerät und mit allen sechs Werten ab 140 px), Strich 6 px (letzte Stufe 7,5 px) | Do: ohne Transition, solange er läuft |
| Scheiben-Stapel (`PlateBar3d`, seit 28. 12. 2026) | räumlich gezeichnete Hantel, Scheiben nach Gewicht hoch in den Farben `--plate-*` | je Seite | – | Do: Beladung immer auch als Text |
| Diagrammfarben | `--chart-1…5` | Reihe 1 wählbar | – | Do: Strichart/Punktform zusätzlich |
| Zeitraum-Umschalter | Segment im Verlauf je Bereich (z. B. Ausdauer je Gerät) | – | 44 px | Woche/Monat/Jahr im Überblick seit 24. 12. 2026 (`PeriodNav`); „30 T, 90 T, 1 J, Alle“ bei Ausdauer, seit 29. 12. 2026 auch bei Übungen und Schulter (dort erst, wenn etwas älter als 30 Tage ist) |
| Trainingskalender (`MonthCalendar`) | Monatsraster in der Einheiten-Liste, Tag antippen → Einheiten des Tages; Monatsbalken und -zahlen (`MonthBars`, `MonthStatsCard`) | leer, heute | Zelle ≥ 44 px, heute als Kontur | Jahresbild `YearHeatmap` seit 24. 12. 2026 (Jahr-Ansicht im Überblick) |
| Trainingslast | Akkordeon „Trainingslast“ im Verlauf mit Wochenwerten und Kurve gegen den Ø der letzten 4 Wochen (`LoadTrend`, seit 24. 12. 2026; akut/chronisch als Verhältnis verworfen, `auswertung-p3.md`) | wenig Daten | – | Don't: Ampel, nur neutraler Hinweis |
| Körperkarte (`BodyMap`, seit 24. 12. 2026) | SVG vorn/hinten, Stufen, Liste als Text-Alternative („Zuletzt belastet“, `auswertung-p3.md`) | – | – | Do: Liste immer mit anzeigen |
| Zwischenziele (Körper, P4) | Meilenstein-Linie im Gewichtsdiagramm (`LineChart`), Liste | erreicht | – | – |
| Meilensteine (`MilestoneSheet`) | Abzeichen, erreicht in `--record`, Feier einmal in der Zusammenfassung (Medaille) | – | – | Don't: Dauerschleife |
| Bestwerte je Gewicht (`ExerciseRecords`) | Tabelle im Reiter „Bestwerte“ der Übungsseite | – | – | – |
| Serie pausieren (`StreakSheet`) | Badge „pausiert“, Band der letzten 8 Wochen; „Pause einlegen“ öffnet dasselbe `PauseSheet` wie im Plan (zwei Vorschläge, eigener Zeitraum, freiwilliger Grund, seit 20./22. 12. 2026) | – | – | – |

### 11.7 Im Studio (Einheit)

| Baustein | Anatomie | Varianten · Zustände | Maße | Do / Don't |
|---|---|---|---|---|
| Schrittkopf | seit der ruhigen Einheit: Vorschaubild links (öffnet die Anleitung, ohne Kurz-Nachweis), Name in Zeile 1 (`fitLine` bis 18 px, Ergänzung kleiner in Zeile 2), ⋯; darunter je Schrittart eine Zeile (Dehnen/Vorbereitung „1 von 3 · <Hinweis>“, Ausdauer „<Block> · n min“ mit „Gerät ändern“, Kraft ohne); im Supersatz Reiter A/B über dem Titel; Weglassen des Blocks im ⋯ | weglassbar, heute weggelassen („Doch machen“, Warnung der Vorbereitung bleibt sichtbar) | keine eigene Karte, wenn der Schritt nur eine Übung hat | Do: so knapp, dass das Satzraster oben bleibt |
| Übungskarte (N18, ruhige Einheit) | Planzeile „Satz 1 von 3 · 10–12 Wiederholungen“ mit Meiden/Klären als Symbol (volles Label „Meiden (…)“/„… – mit Behandlungsteam klären“ in der Blase), Regler, Satzkacheln, Hinweiszeile; Tauschen, Aufwärm-/Drop-Satz, Scheiben im ⋯ „Mehr zu …“ (bis 18. 12. 2026 Gruppenbuchstabe 28 px, Tauschen und ⋯ an der Karte) | erledigt (Häkchen), getauscht | Polster 10/12 px | Do: Tauschen nur ohne Arbeitssatz. Don't: Meiden/Klären in der Hinweiszeile |
| Hinweiszeile (N18, ruhige Einheit) | genau eine, unter den Satzkacheln: Reserve-Frage „Satz n: Wie viele hättest du noch geschafft?“ nach einem Satz (während der Pause im Pausen-Panel) → Steigerung/Rückstufung als getönte Zeile „Steigern auf … ›“ → Tipp → „Letztes Mal Satz n: …“ (sonst „Letztes Mal: …“, ohne Verlauf „Erstes Mal: …“ bzw. „Notiz zur Übung“; eigene Notiz einzeilig darunter, Übungshinweis nur in der Anleitung) | rir, load, tip, last | – | Do: Warum hinter dem Tipp auf die Zeile |
| Eingabe je Erfassungsart | Regler nebeneinander, Beschriftung unter dem Feld (Gewicht mit Bezug, z. B. „Gewicht mit Stange (kg)“, „Wiederholungen“, „Sekunden“; bis 18. 12. 2026 Einheit im Feld) | kg + Wdh, Gegengewicht + Wdh, nur Wdh, Sekunden mit Stoppuhr und „+ Gewicht“ als Rahmen darunter (Zusatzgewicht dann als zweiter Regler) | 56 px hoch, −/+ je 44 px | – |
| Scheiben (im ⋯) | Zeile „Scheiben“ mit der Beladung rechts („je Seite 20 + 1,25“, „nicht genau“), daneben „Scheiben und Gewicht“ (Sheet „Gewicht: <Übung>“); bis 18. 12. 2026 ein Knopf unter den Steppern | nur eingerichtete Scheiben-Übungen, solange die Übung offen ist | 52 px Zeile | – |
| Satzraster | 1–4 Spalten, Kacheln nur mit Werten („62,5 × 14“, ohne „kg“; offene mit dem Sollwert), „+ Satz“ darunter, sobald die geplanten Sätze stehen; Aufwärm- oder Drop-Satz über ⋯ (bis 18. 12. 2026 „+“ rechts am Raster); nur der nächste Satz in Supersatz-Reihenfolge trägt „antippen“ und den Rahmen `--primary`, erfasst (getönt `--primary-soft`, Rand `--primary`, Häkchen, Werte, Drop-Zeile; RIR/Versagen nur im Namen; N7), Bestwert (Pokal `--record`) | – | Feld ≥ 64 × 64 px | Do: Bestwert nur an einem Satz. **Abnahme (N18):** bei 390 × 844 stehen beide Übungen eines Supersatzes samt Satzraster vollständig über der Schrittnavigation, auch mit offener Reserve-Frage |
| Aufwärm-Zeile | Raster „Aufw. n“, „Entfernen“ (angelegt über „+“) | offen/erfasst | 44 px | – |
| Checklisten-Item | runder Haken (offen leer, erledigt getönt mit Haken), Name, Halten/Wdh; die Zeile selbst öffnet das Menü (kein eigenes ⋯) | erledigt (Zeile getönt `--primary-soft`), nicht gemacht | 56 px | – |
| Cardio-Timerkarte | Titel = Gerät, darunter „<Block> · n min“ mit „Gerät ändern“ (draußen „Aktivität ändern“), ohne Gerät „Welches Gerät?“ mit Kacheln samt Bild; Ø Puls und zwei Hauptwerte, „Weitere Werte (3)“ bzw. „Weniger Werte“ (dann START neben dem Ring); Ring ohne ✓ (Tipp auf die Mitte = Anpassen), Start/Pause, Countdown-Hinweise ab 5 min; „Ohne Timer erledigt“, „Weiteres Gerät“, „Rest auf anderem Gerät“, „Entfernen“ im ⋯ | läuft, pausiert, erledigt, Aktivität/Dauer offen | – | – |
| Pausen-Panel | Zeit (`tl-num--lg`), Balken, −15 s / +15 s / Weiter, Zeile „Gleich: <Übung> · Satz n“ (nur, wenn der Satz nicht schon auf der Karte steht), während der Pause die Reserve-Frage | rein/raus | 120 px + Safe Area | Do: Rückgängig-Hinweis gleitet mit |
| Abschluss (N19) | Titel 22 px, Kennzahlenzeile „64 min · 21/21 Sätze · Ausdauer 20 min“, Kürzung, Puls, Anstrengung 5 × 2 mit Satz „Anstrengung 7/10 · …“, Schulter mit „i“, Akkordeons je Cardio-Teil (Teaser „Rad · 10 min“ mit Piktogramm, Markierung „Gerät wählen“) und Notiz, „Weiteres Gerät“, feste Leiste „Zurück“ · „Speichern“ | – | Leiste 48 px + Safe Area | Do: Speichern immer sichtbar |
| Zusammenfassung | großes Häkchen, „Einheit gespeichert“, Upload-Status, Kacheln, Neue Bestwerte (Pokal), Tipp kompakt, Zum ersten Mal, Fertig/Alle Einheiten | gekürzt | Häkchen 64 px | – |
| Live-Bestwert / Ton / Haptik | „Neuer Bestwert: 62,5 kg × 12“ statt „Satz n erfasst“, Pokal-Moment | – | – | Do: visuelle Rückmeldung immer zusätzlich zu Ton/Haptik |
| Übungsbilder (`ExerciseMedia`, `ExerciseThumb`) | Strichzeichnung bzw. Bildfolge, spielt im Sheet von selbst, anhaltbar (Tipp und Knopf), Kurz-Nachweis darunter im Sheet; klein als Vorschau in Katalog, Picker und links am Titel der Einheit, dort ohne Kurz-Nachweis (von Lukas bestätigt 18. 12. 2026) | lädt, offline, Lücke mit Platzhalter, reduzierte Bewegung stehend mit „Abspielen“ | – | Do: Nachweis immer erreichbar (`medien.md`) |

### 11.8 Sheets und Dialoge

Alle Sheets laufen über `BottomSheet.svelte` (Verhalten unverändert). Gestaltung: Fläche `--surface-raised`, Radius `--sheet-radius`, Griff 40 × 5 px in `--control-border`, Titel nach 6.2, optional Schließen-X (44 px, weich), max. 88 dvh, Inhalt scrollt, Aktionen unten. Ab 640 px schwebt das Sheet (480 px, 16 px über dem Rand, Radius rundum). Keine Akzentkante, auch nicht in Studio.

| Sheet | Inhalt · Zustände |
|---|---|
| Übersicht (Einheit) | Zeile je Schritt mit Haken bzw. leerem Kreis, kurzem Name und Stand rechts („4 von 4“, „10 min“, „offen“, „weggelassen“), „gekürzt“ zugeklappt, „Übung hinzufügen“, „Einheit beenden“ (am letzten Schritt Hauptaktion); keine Pausen- und Wechselzeilen |
| Einheit beenden? (✕) | Zeile „Zeit · Fortschritt“, offene Schulter-Vorbereitung als Warnung, Hauptaktion „Einheit beenden“, Rahmenknopf „Zum Start“ mit „Einheit läuft weiter“ darunter, „Einheit verwerfen“ rot als Textknopf, „Fehler oder Idee melden“ ohne Rahmen (seit 29. 12. 2026; Weitermachen über ×); ohne Satz gleich „Einheit verwerfen?“; nach dem Ende öffnet die Uhr die Steuerung (bis 18. 12. 2026 Uhr-Menü mit „Noch offen“) |
| Mehr zu <Übung> (⋯) | Liste mit Trennlinien, ohne Notizfeld und ohne Übungshinweis: Anleitung, Verlauf und Notiz, Scheiben, Scheiben und Gewicht, Aufwärm-/Drop-Satz, Übung tauschen, im Wechsel, Heute weglassen, „<Block> heute weglassen“ bzw. „Rest weglassen“, Nicht mehr in meinen Routinen; Ausdauer: Ohne Timer erledigt, Rest auf anderem Gerät, Weiteres Gerät, Entfernen; Blockhinweis als letzte Zeile |
| Aufwärm- oder Drop-Satz (⋯) | Aufwärmsätze (Vorschlag bzw. Grund), Drop-Satz („nach Satz n“ bzw. „nach dem ersten Satz“) klappt im selben Sheet auf; Ausgang nur das × (seit 19. 12. 2026), mit Eingaben im Drop-Satz fragt es „Änderungen verwerfen?“ |
| Gewicht: <Übung> (`GearSheet`, ⋯ „Scheiben und Gewicht“) | „Scheiben | Fester Schritt“, Leergewicht, Seiten bzw. kleinster Gewichtsschritt, speichert sofort (bis 18. 12. 2026 im Sheet „Verlauf und Notiz“; Notiz und letzte Einheiten stehen jetzt im Reiter Verlauf der Übungsseite) |
| Satz ändern | Regler je Erfassungsart mit Beschriftung darunter (Gewicht mit Bezug), Reserve-Frage „Satz n: Wie viele hättest du noch geschafft?“, Drops, Fehler, Speichern/Löschen; Ausgang nur das × (seit 19. 12. 2026), mit Änderungen fragt es „Änderungen verwerfen?“ |
| Drop-Satz | kg/Wdh, Versagen, Erfassen/Speichern/Löschen; mit Änderungen fragt das × „Änderungen verwerfen?“ |
| Scheiben | Zielgewicht, exakt (Stapel je Seite), darunter/darüber, unter Leergewicht |
| Picker (Gerät besetzt? / Tauschen / Hinzufügen / Auswahl) | *Tauschen (N23, E9):* Titel „Statt <Übung>“, höchstens drei Vorschläge (Zeile ≥ 56 px, i für die Anleitung („Anleitung: X“), Klären-Markierung), „Andere Übung suchen“ (Rahmen) wechselt im selben Sheet zur Suche, von dort „Zurück“ im Sheet-Kopf zu den Vorschlägen (seit 19. 12. 2026, vorher „Zurück zu den Vorschlägen“ im Inhalt); ohne Vorschlag gleich die Suche. Suche, Filterknopf mit Filter-Ansicht im selben Sheet (Muskelgruppe, Art, Gerät wie im Katalog; Zustand am Knopf, seit 18. 12. 2026), „Zurück zu X“, Abschnitte, Neue Übung. *Hinzufügen:* Mehrfachauswahl mit Reihenfolgenummer, untere Leiste mit Supersatz-Schalter, Zähler „n gewählt“ und „Hinzufügen“. *Auswahl (`select`, fehlende Geräte):* Häkchen, Vorauswahl, „Übernehmen“ auch leer, ohne Supersatz und Anlegen. *Detail* im selben Sheet mit Zurück |
| Übungsseite (`ExerciseSheet`, seit 18. 12. 2026) | Reiter Anleitung · Verlauf · Bestwerte, überall gleich; Anleitung mit Bild, Art, Muskeln, Belastung, Gerät, So geht's, Schulter, Fehler, Alternativen, Erfassungsart |
| Wenig Zeit? | Chips 30/45/60/Eigene, NumStepper, Vorschau mit Icons und Warnung, Starten-Varianten |
| Wochentag | Routinen als Radio-Karten, Ruhetag, Uhrzeit, Zählt zum Soll, Hinweis Erinnerung |
| Routine-Menü / Umbenennen / Neue Routine | Aktionsliste; Formular; Startpunkte, A/B-Namen, Fehler, Anlegen (busy) |
| Wochenplan anpassen? | Tag alt → neu, Mittwoch-Schalter, Soll-Vorschau, Übernehmen/Nicht jetzt |
| Plan vorschlagen | Wizard 3 Schritte (Rahmen, Vorschau, Übernehmen?) |
| Warum? (`WhySheet`) | Was die App sieht, Grundlage (Quellenzeilen), Verstanden/Nicht mehr zeigen |
| Sätze je Muskelgruppe / Alle Hinweise | Volumentabelle, „Wie wird gezählt?“; vollständige Hinweisliste |
| Optionen zum Tipp | Nicht mehr zeigen, Tipps einstellen |
| Editor-Sheets | Routine-Menü (Zählt als, Kopieren, Verwerfen, Löschen), Block (Name, Hinweis, weglassbar), Cardio (Rolle, Aktivität, Dauer, Intensität optional), Übung (Sätze, Halten, je Seite, Wdh, Pause + Chips, Supersatz), Block hinzufügen (Kacheln) |
| Übung bearbeiten / Neue Übung (Neu seit 18. 12. 2026 in drei Schritten: Name und Art, Muskelgruppe als Kacheln, Gerät; Bearbeiten seit 1. 1. 2027 als Übersicht, je Angabe eine Zeile) | Name, Schulter-Warnung, Art, Muskeln, Hauptmuskel, Bewegung, Erfassung, Belastung, Hinweis, Ausführung |
| Pause einlegen (`PauseSheet`, seit 20. 12. 2026) | zwei Vorschläge, „Eigener Zeitraum“ mit Kalender (`RangeCalendar`), freiwilliger Grund (`ReasonPicker`), Wirkung aufs Soll |
| Rest kürzen (seit 25. 12. 2026) | „Wie viel Zeit hast du noch?“, Vorschau, Hinweis „Rest gekürzt“ |
| Einschränkung | Bereich, Seite, Art, Belastungen je „– / Hinweis / Meiden“, weitere, Notiz |
| Satz (Bearbeiten) | Art (Arbeit/Aufwärmen/Drop), Versagen, RIR, Fertig |
| Körpereintrag / Größe und Ziel | Messwerte, „Wirklich löschen?“ zweistufig; Größe, Zielgewicht |
| Einheit löschen? / Trotzdem abmelden? | Bestätigung Gefahr + Abbrechen; Liste des nicht Hochgeladenen |
| **Bestätigungsdialog** | `ConfirmSheet` statt `window.confirm` (R7): Titel als Frage („Änderungen verwerfen?“), ein Satz Folge, Bestätigung nennt Verb und Gegenstand („Einheit löschen“, M-14), Gegenknopf („Weiter bearbeiten“ bzw. „Abbrechen“); Variante mit Liste. Als Sheet, Fokus auf „Abbrechen“ bei destruktiv |

Do: Titel benennt den Dialog, Escape/Hintergrund/Ziehen schließt, kein Autofokus. Don't: native `<dialog>`, `window.confirm`.

### 11.9 Plattform und Darstellung

| Baustein | Inhalt |
|---|---|
| Manifest / Statusleiste / Startbild | Kapitel 4.3, 2.2, 15.3 |
| Installationsanleitung iOS | 3 nummerierte Schritte mit Icons (`share`, `square-plus`, App öffnen), Hinweis iOS ≥ 16.4 |
| Mitteilungen | Muster für Pause, Timer, „Heute: <Routine>“, Upload, Wochenrückblick, Test; App-Icon einfarbig als Badge |
| iOS-Systemdialoge | nicht gestaltbar; davor eine Erklärkarte (Bluetooth, Health, Mitteilungen, Ort) mit „Weiter“ |
| Update-Hinweis | Leiste „Neue Version bereit · Neu laden“ (nie während einer laufenden Einheit; seit R7 in der Hinweisleiste der Tab-Seiten). „Was ist neu“ als Sheet entfällt (R7, G): es gibt keine gepflegte Änderungsliste, und ein Hinweis ohne Handlung widerspräche Einfach Regel 6 |
| Studio-Erkennung (iPhone-App, gebaut 25. 12. 2026) | Hinweis auf Start (`StudioHint`) und Frage „Nicht mehr im Studio?“ in der Einheit (`StudioAsk`), Erklärung vor der Ortsfreigabe (`StudioExtras`); geprüft wird nur beim Öffnen der App |
| Live-Aktivität und Widget „Valo heute“ (iPhone-App, gebaut 25. 12. 2026) | Sperrbildschirm/Dynamic Island: Routine, Schritt, Pause-Countdown, Puls nur mit eigenem Schalter; Widget mit Routine, Uhrzeit und Stand zum Soll; nie Gewichte oder Körperwerte; Farben als Hex aus den Token-Tabellen (SwiftUI), Schrift System (SF), Akzent des Themes |
| Darstellung | Kapitel 5.3 |

---

## 12. Seiten

Aufbau, Zustände und Texte jeder Seite stehen in [`docs/referenz/struktur-web-routes.md`](../referenz/struktur-web-routes.md) und werden dort gepflegt; die Fassung „Seiten heute und geplant“ vom 4. 12. 2026 steht in der Git-Geschichte und im Musterbuch. Für jede Seite gelten:

- **Ebenen** (`CLAUDE.md` „Einfach: drei Ebenen“, `ersterblick.spec.js`): genau eine Hauptaktion, ganz sichtbar im ersten Blick, höchstens 3 Karten und 4 Kennzahlen, leere Zustände mit einem Satz und einer Aktion.
- **Fotos von Menschen** dort, wo genug Platz ist (Anmelden, Willkommen, Heute-Karte, Routinen, leerer Verlauf), nie in Einheit, Sheets, Formularen mit vielen Feldern, Einstellungen oder Rechtsseiten ([`fotos.md`](fotos.md)).
- **Tiefe, Eingang und Scrollen** nur auf den Seiten in `DEPTH_PATHS` (Kapitel 10); Einheit, Sheets und Formulare nur Tiefe.
- **Texte** nach [`wording.md`](wording.md) (Tonlage je Stelle, Wortliste in `CLAUDE.md`).
- **Nicht gebaut** und bewusst offen (Zeiträume Woche/Monat/Jahr, Jahresbild, Lastkurve und Körperkarte im Verlauf sind seit 24. 12. 2026 gebaut, `auswertung-p3.md`; Studio-Erkennung und Live-Aktivität in der iPhone-App seit 25. 12. 2026, `studio-ios-p17.md`): Avatar bzw. Initialen. **Verworfen:** Chat, Ernährungstagebuch, Schlaf-Logbuch; der Programmgenerator ist durch Planvorschlag und Onboarding erledigt (`extras-p56.md`).

---

## 13. Navigation

- **Tab-Leiste** (5 Tabs, Revision Verschlanken N24, 6. 12. 2026): Start · Plan · Verlauf · Körper · Einstellungen (vorher Start · Einheiten · Körper · Auswertung · Einstellungen, /plan als Unterseite unter Start bzw. Einstellungen). Auf Unterseiten bleibt der zuletzt besuchte Tab hervorgehoben (`aria-current="true"`). „Zurück“ führt dorthin, beim Direktaufruf zum Start. Alte Pfade /einheiten und /auswertung leiten nach /verlauf weiter (Segment „Einheiten“ bzw. Überblick; Push-Wochenrückblick öffnet weiter /auswertung), der Zähler wartender Einheiten steht am Tab „Verlauf“. Ab 1024 px Breite steht die Tab-Leiste als feste Navigation links.
- **Hierarchie:** Start → Einheit (Vollbild-Ablauf ohne Tabs) · Plan → Routineneditor, Plan aktualisieren (ohne Tabs), Übungen (mit Tabs) · Verlauf (Segmente Überblick · Übungen · Ausdauer · Schulter · Einheiten) → Bearbeiten/Nachtragen (ohne Tabs) · Körper → Fotos (mit Tabs), Aktivität (ohne Tabs) · Einstellungen → je Thema eine Seite (`SETTINGS_PAGES` in `settingsRoutes.js`), Trainingsprofil (ohne Tabs), Konto und Sicherheit → Verschlüsselung, Hilfe und Info.
- **Sheets** für Aufgaben im Kontext, **Unterseiten** für längere Formulare mit Speicherleiste, **Wizard** für mehrstufige Abläufe.
- **Alte Anker** der Einstellungen (z. B. `#studio`, `#tipps`, `#darstellung`) leiten auf die Seite des Themas weiter (`settingsTarget`, seit 28. 12. 2026). „Zurück“ führt dort fest zur Elternseite.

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
| 4.1.2 / 4.1.3 Rollen, Status | echte Radios/Checkboxen/Switches, `role=status` für Speicherstatus und Hinweisleiste, `role=alert` für Fehler |
| Bewegung | `prefers-reduced-motion`: nur Deckkraft, kein Schimmer, kein Pokal-Sprung |
| Sprache, Screenreader | `lang="de"`, Icons `aria-hidden`, Icon-Knöpfe mit `aria-label`, Sheets mit Titel und Fokusfalle (bits-ui) |

---

## 15. Technik-Architektur

### 15.1 Kontrastverstöße vor dem Umbau (behoben in R1)

Vor R1 erreichten `--acc` als Textfarbe (2,6–3,2 : 1), Weiß auf `--acc` (3,15), `--success` als Text (3,68), `--line` als Rahmen von Eingaben (1,39) und `--acc` als Fläche (2,93) die Mindestwerte nicht. Seitdem gelten die Vierer-Rollen (`--primary-ink`, `--primary-foreground`, `--success-ink`, `--control-border`, Kapitel 4.1) und die Prüfung in Kapitel 4.4.

### 15.2 Umschaltung

- `<html data-theme="studio|puls|klar" data-mode="light|dark">`. In der App ist `data-mode` immer der **aufgelöste** Modus: Das Startskript löst „auto“ über `matchMedia` auf und hängt einen `change`-Listener an. `tokens.css` kennt zusätzlich `data-mode="auto"` mit `prefers-color-scheme` (Musterbuch und Rückfall ohne JS).
- Tailwind: `@custom-variant dark (&:where([data-mode='dark'], [data-mode='dark'] *));`. Die `dark:`-Klassen in `components/ui` (shadcn) bleiben unverändert.
- `color-scheme` je Modus ist Pflicht (native Datumsfelder, Scrollbalken, Farbwähler).
- Beim Wechsel `data-theme-switching` für einen Frame (keine Übergänge).
- Ebenen: `@layer theme, tokens, base, components, utilities;` Die Nutzerfarben stehen ohne Ebene in `<style id="tl-colors">` und gewinnen dadurch.
- **Tokens werden erzeugt** (G): `npm run tokens` (`web/scripts/tokens.mjs` mit den Werten aus `scripts/tokens/themes.mjs`) schreibt `web/src/tokens.css`; nie von Hand ändern. Ein Unit-Test prüft, dass die Datei dem Generator entspricht.

### 15.3 Kein Flackern, theme-color, iOS

- Ein Inline-Startskript in `app.html` vor `%sveltekit.head%` (< 1 KB) liest `tl-appearance` (in try/catch), setzt `data-theme`/`data-mode`, hängt den gecachten Nutzer-CSS-Text an und setzt `theme-color` aus der Tabelle 4.3. Der Quelltext liegt als Konstante in `lib/appearanceBoot.js`. Ein Test vergleicht ihn mit `app.html` und führt ihn in `node:vm` aus.
- **Manifest** bleibt statisch (Studio dunkel).
- **iOS-PWA:** `apple-mobile-web-app-status-bar-style` bleibt `default`, weil es nur beim Start gelesen wird. Ob die Statusleiste bei manuellem „Hell“ unter dunklem System passt, **auf dem Gerät prüfen**.
- **Capacitor-App:** Swift-Plugin `Appearance` (registriert wie `HeartRate`/`Health`). Es setzt `overrideUserInterfaceStyle` (`.light/.dark/.unspecified`) sowie `webView`/`scrollView.backgroundColor` = Hex des Themes. Damit passen Statusleiste, Tastatur, Datums-Räder und `prefers-color-scheme` im WKWebView. Die Wahl wird zusätzlich in `UserDefaults` gesichert und in `viewDidLoad` angewendet. Keine npm-Abhängigkeit.

### 15.4 Altnamen

Die Namen aus der Zeit vor dem Umbau (`--bg`, `--ink`, `--mute`, `--line`, `--soft`, `--disp`, `--c-line`, `--c-z2`, `--c-warm`, davor schon `--acc`, `--sup`, `--on-color`) gibt es seit 19. 12. 2026 nicht mehr; ein Test hält sie draußen. Ersatz siehe [`stack.md`](../referenz/stack.md).

Erledigt in R1–R7: feste Farben (`#fff`, Gruppenfarben, `rgba()`) durch Tokens ersetzt, Überschriften über `SectionTitle.svelte` und `PageHeader.svelte`, Varianten zusammengeführt (`Segment`, `Chip`, `ChoiceCard`, `SettingRow`, `Message`, `ConfirmSheet`, `EmptyState`, `Skeleton`).

### 15.5 Speicherung

`localStorage` **`tl-appearance`** = `{ v: 1, theme, mode: 'auto'|'light'|'dark', colors: { <theme>: { accent, info, icon, chart } } }`. Ein Wert ist eine Paletten-ID, `'accent'` (nur Hinweise/Icons) oder `{ custom: '#rrggbb' }`. Dazu der Cache **`tl-appearance-css`** = fertiger CSS-Text (gebaut R5 als reiner Text statt `{ algo, css }`: das Startskript fügt ihn ohne Parsen als `<style id="tl-colors">` ein und bleibt unter 1 KB; gegen einen veralteten Stand rechnet das Layout ihn bei jedem Start neu, sobald eigene Farben gewählt sind, `syncColorCache`). **Beide Schlüssel gehören in `DEVICE_KEYS`** (`account.js`), sonst löscht Abmelden die Darstellung. Begründung für das Gerät: Die Login-Seite erscheint schon im gewählten Theme, das Startskript liest synchron, und der Modus ist gerätetypisch. Später optional „Auf allen Geräten verwenden“ über `users.appearance` (neue Migration + `userField`).

### 15.6 Tests

- `themeColor.test.js` als Matrix über 6 Kombinationen: `theme-color` im Startskript (`app.html`) = `--background` je Block; `--on-*` ≥ 4,5; `*-ink`/Text ≥ 4,5 auf allen Flächen inkl. der `-soft`-Flächen **aller** Rollen (Kreuzpaare); `--control-border`/`--ring`/`--icon`/`--chart-*` ≥ 3. Keine Ausnahme (früher „success hell“). Der Svelte-Scan verbietet `color: var(--acc|--primary)`, Hex/`rgba()` in Komponenten-Styles, `prefers-color-scheme` außerhalb von Boot/Tokens und `light-dark()`.
- Dazu Referenzwerte und Eigenschaftstest `deriveRoles` (alle Töne × Chroma × Helligkeit × 6, mit allen getönten Flächen), Paletten in allen Rollen, „keine Palettenfarbe erzeugt einen Ähnlich-Hinweis (beide Modi)“, „Standardwahl erzeugt keinen Angepasst-Hinweis“, Normalisierung `tl-appearance`, Boot-Skript im `vm`, `DEVICE_KEYS`.
- Svelte-Scan: Plan-Check, Tipps und Planvorschlag (`PlanCheck`, `CheckItems`, `WhySheet`, `TipCard`, `TipLine`) enthalten kein `--warning`.
- E2E `appearance.spec.js`: Theme/Modus wählen und neu laden (`data-*` steht bei `DOMContentLoaded`, `theme-color` passt), `auto` mit Systemwechsel, eigene Farbe nachmessen, Abmelden behält die Darstellung. `ui.spec.js` je Theme für Touch-Ziele (Segment-Felder, Chips und Kalenderzellen eingeschlossen) und horizontalen Scroll.

---

## 16. Umsetzung (Pakete, erledigt)

Gebaut in eigenen PRs vom 4. bis 6. 12. 2026, je mit Protokoll unter `docs/protokoll/` (`2026-12-04-redesign-r1.md` … `2026-12-06-redesign-r7.md`):

| Paket | Inhalt |
|---|---|
| R0 Studio-Recherche (4. 12.) | Vorbild-Studio ausgewertet (Recherche-Notiz nicht im Repo), Studio-Palette, Schrift und Formen abgeleitet |
| R1 Token-Fundament | Generator, Ebenen, Vierer-Rollen, `--control-border`, `--ring` getrennt, Altnamen umgehängt, Hex entfernt, Studio-Farben |
| R2 Überschriften und Grundbausteine | `PageHeader`, `SectionTitle`, `Segment`, `Chip`, `ChoiceCard`, `SettingRow`, `Message`, Knöpfe; Archivo und eckige Formen in Studio |
| R3 Umschaltung und Darstellung | Startskript, `data-mode`, `theme-color`, Moduswahl, Swift-Plugin `Appearance` |
| R4 Puls und Klar | Token-Blöcke und Formtokens der beiden weiteren Themes |
| R5 Eigene Farben | Engine `lib/color.js`, Farbzeilen, Cache-CSS, Hinweise |
| R6 Logo und Name | Bildmarke A, kleine Variante, PNGs, Startbilder, Manifest, Name „Valo“ |
| R7 Querschnitt | Skelette, Leerzustände, Hinweisleiste, `ConfirmSheet`, `+error.svelte`, Update-Hinweis |
| R8 Neue Pakete | laufend: jedes Paket baut nach diesem Designsystem (seitdem u. a. Verschlanken, Bedienung B0–D, Tiefe, Stockfotos, Übungskatalog) |

---

## 17. Musterbuch

`design/musterbuch.html` (eine Datei ohne externe Anfragen, mit Theme-, Modus- und Farbwahl, Gerätrahmen 390/360 px) zeigt den **Planungsstand vom 4. 12. 2026**: alle Bausteine und Seiten wie damals geplant, mit Logo-Richtungen B und C zum Vergleich und der alten Wortmarke. Es wird nicht mehr gepflegt; wo es von der App abweicht, gilt die App und dieses Dokument. Die Quellen (`gen/`, `sections/`, `build.mjs`, `check-contrast.mjs`) liegen nicht im Repo; die Token-Erzeugung liegt seit R1 in `web/scripts/tokens.mjs`. Logo-Dateien und Lizenzen: `design/logo/`, `design/licenses/` ([`design/README.md`](../../design/README.md)).

---

## 18. Entscheidungen des Nutzers

Die Grundsatzentscheidungen zum Designsystem; spätere Einzelentscheidungen stehen im jeweiligen Konzept bzw. Protokoll.

1. Logo-Richtung: **entschieden am 4. 12. 2026: A „Hantel-Puls“**, dazu die kleine Variante unter 24 px (2.1).
2. Standard-Theme: **entschieden am 4. 12. 2026: Studio** für alle; Puls und Klar als Wahl unter Darstellung. Studio ist deutlich kräftiger als der heutige Stand (breite Versalschrift, eckig); wer es ruhiger will, nimmt Klar.
3. Studio-Festlegung: **vorerst abgenommen am 4. 12. 2026** (Archivo statt Barlow Condensed, eckige Formen, Hinweise in Graphit statt Cyan; Wortmarke vorerst weiter in Barlow, 2.1). Feinschliff nach dem ersten Bauen in R1/R2.
4. Farben: **entschieden am 4. 12. 2026: je Theme merken** (G, 5.1, 15.5).
5. Alternative App-Icons je Theme in der iPhone-App: **entschieden am 4. 12. 2026: nein.** Ein App-Icon für alle Themes, kein `setAlternateIconName` (2.2).
6. Name: **entschieden am 6. 12. 2026: Valo** (Revision von „Name bleibt Trainingslog“, Kapitel 2).
7. Fotos von Menschen: **entschieden am 18. 12. 2026: ja, wo genug Platz ist** (Revision von „keine Fotos“, 3.2; `fotos.md`).
8. Tiefe, Eingang und Scrollen: **entschieden am 18. 12. 2026: Tiefe 3, Eingang B, Scrollen 3** (Kapitel 10, `animationen.md` 17).
9. Countdown, Funken und Konfetti: **entschieden am 18. 12. 2026** (Kapitel 10, `animationen.md` 18).
10. Tonlage der Texte: **entschieden am 18. 12. 2026: vier Tonlagen je Stelle** (`wording.md`).
