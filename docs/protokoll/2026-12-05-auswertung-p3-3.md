# 2026-12-05 · Paket 3 Auswertung, Schnitt P3-3: Meiste Wdh je Gewicht

Paket 3 Auswertung (#25), Schnitt P3-3 nach [`docs/konzepte/auswertung-p3.md`](../konzepte/auswertung-p3.md), Abschnitt 3.6 und Tabelle in Abschnitt 7. Unabhängig von P3-1/P3-2 (Konzept: „P3-3 unabhängig“); P3-1, P3-2, P3-4 und P3-5 sind noch nicht gebaut.

## Inhalt
- **`repRecords(entries, key, tracking)`** in `web/src/lib/records.js` (rein): je Gewicht die meisten Wiederholungen einer Übung aus den Einheiten von `buildEntries` (Server + Outbox). Nur Gewicht × Wdh und Gegengewicht, nur Arbeitssätze (`isWork`, Aufwärm- und Drop-Sätze nie), nur `kg > 0` und Wdh > 0, Gewicht auf 0,25 kg gerundet. Je Gewicht das Datum der Einheit, in der dieser Wert **zuerst** erreicht wurde (gleicher Wert später ändert es nicht, mehr Wdh später schon), `pending` aus dieser Einheit. `beaten` = ein schwereres Gewicht (Gegengewicht: weniger Unterstützung) mit mindestens gleich vielen Wdh; `trophy` = die nicht übertroffene Zeile mit dem jüngsten Datum (genau eine; bei gleichem Datum die erste der Sortierung). Sortiert nach Gewicht absteigend, Gegengewicht aufsteigend. Eigengewicht, Zeit und nur 0 kg liefern `[]`. Die Reihenfolge der übergebenen Einheiten ist egal (sortiert selbst).
- **Auswertung → Übungen:** unter Diagramm, Kennzahlen und „Werte als Tabelle“ Abschnitt **„Meiste Wdh je Gewicht“** (`SectionTitle` Ebene 3 mit Lucide `trophy`, Kurztext darunter). Tabelle Gewicht bzw. Gegengewicht | Wdh | Datum (TT.MM.JJJJ, `fmtDate` wie im Export) im bestehenden `.tablewrap`. Übertroffene Zeilen in `--mute` und mit dem Wort „übertroffen“ (nicht nur Farbe), der Pokal in `--record-ink` mit Text für Screenreader („jüngster nicht übertroffener Wert“), wartende Einheiten mit Lucide `cloud-upload` und „noch nicht hochgeladen“. Höchstens 10 Zeilen, der Rest im Aufklapp-Bereich „Alle Gewichte (n weitere)“ (`Disclosure`).
- **Leertexte:** Eigengewicht und Zeit: „Für diese Erfassungsart gibt es keine Tabelle je Gewicht.“ (Musterbuch „Leer · andere Erfassungsart“). Gewicht × Wdh bzw. Gegengewicht mit Sätzen nur ohne Gewicht: „Bisher nur Sätze ohne Gewicht – die Tabelle erscheint mit dem ersten Satz mit Gewicht.“ (bzw. „Gegengewicht“). Ohne jeden Satz bleibt der bisherige Leertext der Übung, der Abschnitt fehlt.
- Kein Live-Pokal für Wdh-Rekorde in der Einheit (A15), kein geschätztes 1RM.
- Doku: `CLAUDE.md` (Struktur `records.js` und `routes/auswertung/`, Fachliches „Kennzahlen“).

## Entscheidungen mit Grund
- **Leertext bei nur 0 kg anders als im Konzept:** Das Konzept nennt für „Gewicht × Wdh nur mit 0 kg“ denselben Satz wie für Eigengewicht/Zeit. Dort wäre „Für diese Erfassungsart …“ sachlich falsch (die Erfassungsart hat sehr wohl eine Tabelle, es fehlen nur Sätze mit Gewicht). Der eigene Satz sagt, wann die Tabelle erscheint (Leitlinie „Einfach“ (7): ein Satz, der weiterhilft).
- **Gegengewicht 0 kg zählt nicht** (wie im Konzept „nur kg > 0“ und wie `findRecords`, das bei Gegengewicht ebenfalls nur Sätze mit kg > 0 vergleicht): eine Zeile „0 kg“ würde als „wenigste Unterstützung“ alle anderen übertreffen und die Tabelle entwerten; Klimmzüge ohne Unterstützung zeigt das Diagramm über die Wdh.
- **Pokal bei gleichem Datum an der ersten Zeile der Sortierung** (schwerstes bzw. am wenigsten unterstütztes Gewicht) (G): genau ein Pokal, stabil bei Neuladen.
- **Wort „Wert“ statt „Rekord“/„Bestwert“ im Kurztext und im Screenreader-Text:** „Bestwert“ ist in der App schon belegt (schwerer bzw. mehr Wdh beim Bestgewicht, Kachel „Bestwert“ direkt darüber); die Zeile mit dem Pokal ist nicht immer ein solcher Bestwert (z. B. mehr Wdh bei leichterem Gewicht). Eine Sache, ein Wort (Leitlinie (5)).
- **`SectionTitle` statt schlichtem `h3`:** Das Konzept verlangt das Icon `trophy` im Abschnittstitel; die übrigen Abschnitte der Auswertung haben noch schlichte Überschriften, bis Einfach E3 die Seite ordnet. Mit dem Grundbaustein bleibt die spätere Umstellung mechanisch. **Nach E3 umzuziehen:** nichts an der Logik; der Abschnitt bleibt im Tab „Übungen“ unter Diagramm und Kennzahlen. Wird E3 dort einen Aufklapp-Bereich mit Kurzfassung (Akkordeon mit Teaser) einführen, wandert die Tabelle in diesen, die Leertexte bleiben Ebene 1.
- **Datum mit Jahr** (`fmtDate`) statt Wochentag wie in den übrigen Tabellen: Wdh-Rekorde reichen über Jahre zurück.
- **Kurztext unter dem Titel** nur mit Tabelle: erklärt „zuerst geschafft“ und den Pokal ohne Legende; bei den Leertexten wäre er eine Dublette.

## Alte Clients
Keine Migration, kein neues Feld, keine Änderung an Outbox, `tl-live`, Push, lokalen Mitteilungen, CSV oder Apple Health. Nur Anzeige im Client aus vorhandenen Daten; ältere App-Stände zeigen den Abschnitt nicht. `findRecords`, `liveRecord`, `recordSetIndex` und `weekStreak` unverändert (Tests unverändert grün).

iOS: in der iPhone-App ohne natives Gegenstück umsetzbar (reine Web-Oberfläche im selben Build), kommt mit dem nächsten TestFlight-Build.

## Prüfung
Selbstprüfung des Diffs (Grenzfälle: Rundung 60,1/59,9 → 60, 62,4/62,6 → 62,5; gleicher Wert später; Reihenfolge der Einheiten; Gegengewicht; nur 0 kg; leere Erfassungsart; wartende Einheit; Offline über den Auswertungs-Cache wie der übrige Tab). Gefunden und behoben: erster Entwurf ohne Erklärung des Pokals (Kurztext ergänzt); „Rekord“ kollidierte mit „Bestwert“ in derselben Ansicht (Wortwahl „Wert“); der Leertext für nur 0 kg war sachlich falsch (eigener Satz).
Sichtprüfung mit Playwright (vite preview Port 4276, 390 und 360 px, hell und dunkel; Screenshots im Scratchpad `shots-auswertung-p3-3/`): Tabelle mit Pokal, „übertroffen“ und aufgeklapptem „Alle Gewichte“, Leertext bei Zeit. Kein horizontaler Scroll, die Tabelle passt bei 360 px ohne inneren Scroll.
Unabhängige Code-/Design-Review folgt nach dem Release.

## Tests
Unit: `records.test.js` 5 neue Tests (meiste Wdh je Gewicht absteigend, Datum des ersten Erreichens, übertroffen, Pokal an der jüngsten nicht übertroffenen Zeile, Reihenfolge egal; mehr Wdh später verschiebt Datum und Pokal, gleiche Wdh schwerer übertrifft; Gegengewicht umgekehrt; nur Arbeitssätze, kg 0 und Wdh 0 nie, 0,25-kg-Raster, wartende Einheit; Eigengewicht/Zeit/nur 0 kg/leer). Gesamt 690/690.
Build ok.
E2E: `auswertung.spec.js` neuer Test „Meiste Wdh je Gewicht“ (Kopfzeile, 10 Zeilen, Aufwärmsatz nie, Pokal genau einmal, „übertroffen“, Datum, „Alle Gewichte (2 weitere)“, Gegengewicht aufsteigend mit Spaltenkopf, Leertexte für Zeit, Eigengewicht und nur 0 kg, 360 px ohne Scroll) und Ergänzung im Test der wartenden Outbox-Einheit (Wolke und „noch nicht hochgeladen“). Voller Lauf (Port 4176): 313 bestanden / 1 Fehler – `push.spec.js` „Aktivieren, Test senden, Ausschalten“ erwartet fest den Ursprung 127.0.0.1:4173 (nur wegen des Ports, nicht aus diesem Schnitt). Nach den letzten Textänderungen erneut: `auswertung.spec.js`, `ersterblick.spec.js`, `ui.spec.js` 52/52.

## Offen
Keine.

## Nachprüfung nach dem Release
Vier Befunde aus der unabhängigen Review (Code und Design), je geprüft:

1. **Gewicht auf eine Nachkommastelle gerundet (21,25 → „21,3 kg“)** – umgesetzt. `repRecords` rechnet im 0,25-kg-Raster, die Tabelle zeigte aber `fmtNum(r.kg)` (höchstens 1 Nachkommastelle) und damit Gewichte, die nie aufgelegt wurden (kleinster Schritt 1,25, Landmine mit 1,25er-Scheibe). Jetzt `fmtNum(r.kg, 2)`: 62,5 und 60 bleiben ohne Null am Ende, 21,25/61,25 stehen genau.
2. **Dasselbe mit 61,25 → „61,3 kg“** – umgesetzt (gleiche Ursache und Änderung wie 1). Die bestehenden kg-Spalten im Verlauf und die Kachel „Bestwert“ runden weiterhin auf eine Stelle; das war schon vor diesem Schnitt so und betrifft dort auch Mittelwerte, deshalb hier nicht mitgeändert (eigener Schnitt, wenn es stört).
3. **Abschnitt bei Zeit bzw. „Nur Wiederholungen“ nur mit dem Satz „keine Tabelle“** – umgesetzt. Ein Status ohne Handlungsbedarf (Leitlinie Einfach, Ebene 1, Regeln 6/7), und „Wdh je Gewicht“ passt zu einer Halteübung nicht. Der Abschnitt erscheint nur noch bei Gewicht × Wdh und Gegengewicht; der Leertext „Bisher nur Sätze ohne Gewicht …“ bleibt, dort folgt eine Handlung. Abweichung vom Musterbuch-Zustand „Leer · andere Erfassungsart“ bewusst: die Leitlinie geht vor. CLAUDE.md nachgezogen.
4. **„Alle Gewichte“ unter der Spalte „Gegengewicht“** – umgesetzt (Wortliste: eine Sache, ein Wort). Bei Gegengewicht heißt der Aufklapp-Bereich „Alle Gegengewichte (n weitere)“.

Abgelehnt: keiner.

Tests: `auswertung.spec.js` „Meiste Wdh je Gewicht“ erweitert (31,25 kg Gegengewicht und 61,25 kg Gewicht × Wdh genau mit zwei Nachkommastellen, „Alle Gegengewichte (1 weitere)“ und kein „Alle Gewichte“ bei Gegengewicht, bei Zeit und Eigengewicht kein `section.reprec` und keine Überschrift). Unit 721/721, Build ok, `auswertung.spec.js` + `ersterblick.spec.js` 10/10 (Port 4176). Den vollen E2E-Lauf macht die CI.

iOS: unverändert reine Web-Oberfläche, kein natives Gegenstück nötig.
