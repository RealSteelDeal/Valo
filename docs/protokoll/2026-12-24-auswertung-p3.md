# Auswertung, Paket 3 (Rest): Zeitraum, Jahresbild, Trainingslast, „Zuletzt belastet“ (24. 12. 2026)

Auftrag: Lukas hat am 24. 12. 2026 den Plan der nächsten Pakete freigegeben („Ja bitte in der Reihenfolge und alle umsetzen …“). Dieses Protokoll gehört zu Paket 3: der offene Rest aus [`docs/konzepte/auswertung-p3.md`](../konzepte/auswertung-p3.md) (Stand 4. 12. 2026). Serie pausieren, Meilensteine und Wdh-Rekorde waren schon gebaut.

## Was gebaut ist

1. **Zeitraum im Überblick.** Über dem Überblick im Verlauf steht „Woche | Monat | Jahr“ mit einer Zeile zum Blättern. Vorwärts endet beim laufenden Zeitraum, rückwärts bei der ersten Einheit. Die Adresse hält den Zeitraum (`z`, `d`), ein Neuladen bleibt dort.
2. **Frühere Woche:** Ringe, Einheiten und Ausdauer, die Einheiten der Woche (öffnen die Einheit), Sätze je Muskelgruppe mit dem Schnitt der Wochen davor, Trainingslast.
3. **Monat:** Einheiten (davon Kraft), Ausdauer-Minuten, „Soll erreicht a von b Wochen“, der Kalender des Monats, Trainingslast, „Wochen im Detail“.
4. **Jahr:** dieselben Kennzahlen, Karte „Trainingstage“ mit dem Jahresbild und einer Tabelle je Monat (Einheiten, Kraft, Ausdauer, Soll), Trainingslast. Ein Monatsname öffnet den Monat.
5. **Trainingslast:** Linie je Woche, gestrichelt „Ø 4 Wochen“, „Werte als Tabelle“. Dazu der Satz „Die App bewertet hohe oder niedrige Wochen nicht.“
6. **Zuletzt belastet:** Akkordeon im Überblick mit Körperkarte (vorn und hinten), Legende, Liste je Muskelgruppe und „Was zeigt das?“.

## Abweichungen vom Konzept (Revisionen)

Das Konzept ist drei Wochen älter als die App. Wo es nicht mehr passt, gilt das hier; jede Zeile ist eine Revision gegenüber dem Konzept und von der App festgelegt (G), solange Lukas nichts anderes sagt.

- **Laufende Woche bleibt, wie sie ist.** Das Konzept wollte eine einheitliche Ansicht je Zeitraum. Der Überblick der laufenden Woche ist seither mit Serienpfad, „Deine Zahlen“ und Plan-Check gewachsen und von Lukas mehrfach abgenommen. Nur die anderen Zeiträume bekommen die neue Ansicht.
- **Kennzahlen nach dem Kalender, Soll nach Wochen.** Einheiten, Kraft und Ausdauer-Minuten eines Monats zählen vom 1. bis zum letzten Tag, wie in „Deine Zahlen“ (sonst stünden im Verlauf zwei verschiedene Zahlen für denselben Monat). „Soll erreicht“ zählt ganze Wochen; eine Woche gehört zu dem Monat, in dem ihr Donnerstag liegt (Konzept A4).
- **Keine zweite Summenzeile im Monat.** Der Kalender zeigt im Monat weder seine Kopfzeile noch die Zeile „Dezember: 9 Einheiten …“, beides stünde doppelt da (Ebene 1, Punkt 8).
- **Meilensteine nicht im Jahr.** Das Konzept sah das Raster in der Jahr-Ansicht vor; es liegt seit dem Erfolge-Paket im Sheet hinter dem Serienpfad.
- **Körperkarte:** Lukas hat drei Varianten als Bild bekommen (Projektdateien `auswertung-2026-12-24/koerperkarte-light.png`): A vorn und hinten, B eine Figur zum Umschalten, C nur Liste mit 7 Tagen. Gebaut ist A (Empfehlung). **Seine Wahl steht aus**; bei B oder C wird nur `RecentLoad`/`BodyMap` getauscht, Logik und Texte bleiben.
- **Zeitraum nur im Überblick.** Übungen, Ausdauer und Schulter haben eigene Zeiträume bzw. Verläufe; ein gemeinsamer Umschalter für alle Bereiche ist nicht Teil dieses Pakets (Backlog).

## Fachliche Grenzen

- Trainingslast bleibt beschreibend: kein Verhältnis akut zu chronisch, kein Band, keine Ampel (Konzept A14–A16). „Ø 4 Wochen“ ist das Mittel der Wochen mit Anstrengung unter den letzten vier, erscheint erst ab vier solchen Wochen und nie für die laufende Woche (G).
- „Zuletzt belastet“ zeigt nur Daten: letzter Tag in 28 Tagen und Sätze in 7 Tagen. Keine Aussage zur Erholung; ein Test schließt „erholt“, „bereit“, „frisch“ aus. Die zwei fachlichen Sätze sind mit [1] ACSM 2026 und [3] ACSM 2011 aus `sources.js` belegt (Wortlaut aus dem Konzept 3.4, „individuell“ durch „von Mensch zu Mensch verschieden“ ersetzt, weil die Textregeln das Füllwort ablehnen).
- Stufen des Jahresbilds (unter 30, ab 30, ab 60, ab 90 Minuten am Tag) und der Körperkarte (heute/gestern, 2–3, 4–7 Tage, länger) sind (G).
- Gesundheitsdaten: Nichts davon geht in Mitteilungen, CSV, Health oder Push; es wird nichts Neues gespeichert (keine Felder, keine `tl-*`-Schlüssel, keine Migration).

## Prüfung

- Unit: 1852 von 1852 (`period.test.js` neu mit 13 Tests, `volume.test.js` ergänzt).
- Bundle (gzip): Skripte gesamt 879,8 kB (main 869,9; für sich allein über dem Budget von 880), Stile 89,2 von 90, Erstaufruf 420,9 von 425, größte Datei 79,5 von 80. Lint und `svelte-check` ohne Meldung.
- Revision 25. 12. 2026 (Sammelzweig mit PR 246, Vite 8): Die zunächst vorgesehene Anhebung „Skripte gesamt“ 880 → 890 ist zurückgenommen, weil Vite 8 kleiner baut. Zusammen gemessen: Skripte gesamt 823,7 von 880 kB, Stile 89,6 von 90, Erstaufruf 404,4 von 425, größte Datei 77,7 von 82. Die Stile liegen knapp unter der Grenze. E2E auf dem Sammelzweig lokal ganz gelaufen: 839 von 839 (Chromium). Dabei `zeitraum.spec.js` gerichtet: Touch-Ziele über das Layoutmaß (`offsetWidth`/`offsetHeight`) statt `boundingBox`, die während der Eingangsbewegung einmal 43,99998 px lieferte; Folgenprüfung: alle drei Messungen des Specs umgestellt, an der App nichts geändert.
- E2E: `zeitraum.spec.js` neu (5 Tests). Voller Lauf in Chromium nach den Korrekturen der Gegenprüfung: 835 von 838. Die drei Ausfälle: (1) echter Rückschritt, bei „Bewegung reduzieren“ zeichnete sich die Diagrammlinie wieder (die neue Regel `.draw .line:not(.avg)` schlug die Ausnahme für reduzierte Bewegung), behoben; (2) `kennzahlen.spec.js` suchte die erste Tabelle der Seite und traf die neue Lasttabelle, jetzt auf `#wochen` begrenzt; (3) `wochenplan.spec.js` hängt am heutigen Datum und scheitert an einem Feiertag (25. 12.: der Name „Christtag“ hängt am Tagesnamen), unabhängig von diesem Paket, Muster erweitert. Ebenso datumsabhängig und repariert: `wochenplan.test.js` (Unit) rief `applyKind` ohne feste Uhr auf und scheitert in der Woche ab 24. 12. 2026. Danach die betroffenen Specs erneut (59 von 59 bzw. 6 von 6); den vollen Lauf auf dem letzten Stand macht die CI. WebKit prüft nur die CI.
- Angesehen bei 390 und 360 px, hell und dunkel: Woche, Monat, Monat mit Trainingslast, Jahr, frühere Woche, „Zuletzt belastet“.
- Zwei Fehler dabei gefunden und behoben: Die Figur stand schief bzw. ohne Drehung, weil die Eingangsanimation (`depth.js`) jedes `svg rect[x]` wie eine Säule wachsen lässt und dabei die Drehung überschreibt (Glieder sind jetzt Pfade); in der Liste lief „nicht in den letzten 4 Wochen“ in den Namen (Zeile umgebaut: Name links, Zeitpunkt und Sätze rechts in einem Stück).

## Gegenprüfung (unabhängig, ohne Kenntnis des ersten Durchgangs)

Kein schwerer Fehler, 6 Punkte „vor dem Merge“, 12 Kleinigkeiten. Behoben:

- Wechsel der Art sprang in den falschen Zeitraum (November zu „Woche“ ergab KW 44, zurück Oktober): jetzt Monat in seine erste Woche, Woche in den Monat ihres Donnerstags.
- Jahresbild und Jahreszahlen deckten verschiedene Tage ab (Raster nach Kalenderwochen, Zahlen nach Kalender; der 1.–3.1.2027 hätte im Bild 2027 gefehlt): Das Raster reicht jetzt vom 1.1. bis 31.12., Tage der Nachbarjahre in den Randspalten bleiben leer.
- Ein Trainingstag ohne bekannte Dauer war im Jahresbild leer: steht jetzt auf der ersten Stufe.
- „Arme · nicht in den letzten 4 Wochen · 0,5 Sätze“ (halbe Sätze als Nebenmuskel): Sätze stehen nur noch bei Gruppen, die in den sieben Tagen als belastet zählen.
- Monatsname in der Monatstabelle war schmaler als 44 px.
- Eine Adresse vor der ersten Einheit (`d=1990-01`) zeigte einen leeren Zeitraum mit hundertfachem Blättern: fällt auf den ersten Zeitraum; Monatsknöpfe vor der ersten Einheit sind gesperrt.
- 28 Tage waren 29; „Ø 4 Wochen“ konnte der Wert einer einzigen Woche sein (jetzt mindestens zwei im Fenster); bei genau einem Ø-Wert widersprachen sich Legende und Tabelle; gewählter Tag im Kalender klappte bei jedem Nachladen zu; Wochentitel eines anderen Jahres ohne Jahr; Tabellen ohne Namen und `scope`; Legende des Jahresbilds war für Screenreader verborgen; Teaser „In diesem Monat“ war eine Wochensumme (heißt jetzt „KW 45–48“).

Bewusst offen (Backlog):

- Rückweg aus einer Einheit, die aus dem Monat oder einer früheren Woche geöffnet wurde: „‹ Verlauf“ führt wie überall zu „Einheiten“, nicht zurück in den Zeitraum (die Zurück-Taste des Browsers stimmt).
- „Ø 4 Wochen“ ohne Vorlauf: Die ersten drei Wochen des gezeigten Fensters haben nie einen Wert, auch wenn davor Daten liegen.
- Stufe „vor 4–7 Tagen“ gegen Sätze „heute und sechs Tage davor“: Eine Gruppe „vor 7 Tagen“ zeigt keine Sätze. Die Zeile unter der Liste nennt das Fenster.
- Ein Monat nur mit einer leeren Einheit (zählt nicht) zeigt keine Kennzahlen, der Kalender aber den Punkt.
- Die Stufen des Jahresbilds unterscheiden sich nur in der Helligkeit; die Zahlen stehen in der Monatstabelle, die Legende ist lesbar.

## Folgenprüfung

- `MonthCalendar` (auch in „Einheiten“) und `LineChart` (Körper, Übungen, Ausdauer, Schulter): ohne die neuen Angaben unverändert, von der Gegenprüfung bestätigt und im vollen E2E-Lauf mitgeprüft.
- `depth.js` und `svg rect[x]`: weitere neue Stellen gesucht, das Jahresbild nutzt keine `rect`; keine weiteren Fundstellen.
- Links nach `/verlauf` und Anker (`#deine-zahlen`, `#wochen`): landen in der laufenden Woche, unverändert.
- Texte: Wortliste, „!“, Füllwörter, geschützte Leerzeichen über `regeln.test.js`, `einfach.test.js`, `whitespace.test.js` (grün).
- Bildnachweise: Die Figur der Körperkarte ist als eigene Zeichnung genannt.
- Doku: `design.md` (vier Stellen „offen“), `docs/konzepte/README.md`, Konzept-Nachtrag, README „Stand“, Backlog, Referenz (`fachliches.md`, `struktur-web-lib.md`, `struktur-web-routes.md`, `struktur-tests-und-rest.md`).
- Speicher, Datenschutz, Export, Mitteilungen: nichts Neues gespeichert oder gesendet; keine Fundstellen.

iOS: Umsetzbar ohne natives Gegenstück. Reines SVG und CSS im gleichen Build; das Jahresbild scrollt in einem `overflow-x`-Rahmen (in WKWebView wie in Safari), kein neuer Speicher, keine neue Anfrage. In der CI prüft WebKit die Spec nicht eigens (nicht in `WEBKIT_SPECS`).
