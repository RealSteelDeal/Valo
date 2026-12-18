# Cardio-Karte je Gerät und Bildfolge hin und zurück (18. 12. 2026)

Auftrag (Lukas, Thread „Cardio-Werte je Gerät ordnen“, 18. 12. 2026): Auf der Cardio-Karte immer drei Werte sichtbar (Ø Puls und zwei Gerätewerte in der Reihenfolge der Konsole, Steigung links), drei weitere je Gerät aufklappbar, Bezeichnungen recherchiert. Kartentitel = Gerät statt „Crosstrainer, Rad oder Laufband, locker“, Skizze links statt Icon, „Ändern“ rechts, kein zusätzlicher grauer Hinweis (doppelt mit dem Block-Hinweis). „Zuletzt … Übernehmen“ deutlicher: Variante 3 (eigene Fläche), kleiner, ohne Umbruch. Crosstrainer „Schritte gesamt“ darf weg. Bildfolge: „Immer B“ (hin und zurück, weich), schneller, ohne verzögerten Start.

## Recherche

Deutsche Anleitung der Life-Fitness-Discover-Konsole und Concept2-Monitor: Crosstrainer Steigung + Widerstand (Stufe), dazu Watt; Rad Stufe + U/min, dazu Watt, kcal, Distanz; PowerMill (Stepper) Stufe + Schritte/min, Stockwerke, Schritte; Laufband Steigung + Geschwindigkeit, kcal, Distanz; Concept2 Tempo/500 m, Schläge/min, Watt, kcal. Tempo/500 m nicht als Feld: das Zahlenfeld am iPhone hat keinen Doppelpunkt. Watt zeigt nicht jede Konsole, deshalb unter „Weitere Werte“.

## Abdeckung (Inventar)

Stellen mit Cardio-Werten, **9 von 9** geprüft: Timer-Karte der Einheit, Abschluss je Teil, Einheit bearbeiten (Formular und Leseansicht `cardioRead`), Verlauf ▸ Ausdauer (Hauptwert, Tabelle, „Von Anfang bis heute“), Tipp „Werte am Gerät eintragen“, „Zuletzt“-Vorschlag (`lastCardioValues`), CSV, Datenexport (Go), Outbox/Live (`cardioDetails`). Bildfolge: `ExerciseSheet` (Einheit, Plan, Verlauf) über `ExerciseMedia`, **1 von 1** Komponente. Nicht geprüft: WebKit (nur CI).

## Einträge

| Eintrag | Änderung | Folgenprüfung |
| --- | --- | --- |
| Werte je Gerät | `ACTIVITIES` mit `main` (2), `more` (3), `legacy`; `splitFields(device, part, open)`; gerätebezogene Beschriftungen (Rudern „Widerstand“, „Schläge/min“) | ersetzt L-E18 „zwei zuletzt genutzte Werte“ (**Revision**, Grund: Lukas will feste Reihenfolge der Konsole) und `cardFields`/`RESULT_FIELDS`; Tests `cardio.test`, `bedienungC2.test`, `cardio-werte.spec` |
| Neue Felder | Migration `1798819601_cardio_values_2.js` (kcal, elev_m, floors), `exportFields`, CSV (drei Spalten am Ende), `stats.js`, `cardioStats.js` | alte Clients schicken die Felder nie; CSV-Tests (Unit, `auswertung.spec`, `aktivitaet.spec`), `edit.test`, `cardio-alt.spec` |
| Schritte am Crosstrainer | nicht mehr abgefragt, `legacy`; Bearbeiten und Abschluss zeigen alte Werte weiter (`editFields`) | „Nichts streichen“: Lukas hat das Weglassen ausdrücklich freigegeben |
| Kopf der Karte | Titel = Gerät (`cardTitle`), `ActivityThumb` links, Textknopf „Ändern“ rechts (`.devchange`), Zeile `.actline` mit Gerät entfällt | `cardline.test`, `katalog.spec` |
| „Zuletzt“ | Fläche `.lastbox` (Verlaufsuhr, „Zuletzt am 14.12.“, Textknopf „Übernehmen“, Werte darunter), auf der Karte und im Abschluss über den Feldern | Farbe `--primary-ink` (`themeColor.test`); `cardio-lob.spec` |
| Zügig doppelt | Messwert (Watt bzw. Schritte/min) liegt bei Rad, Rudern, Crosstrainer unter „Weitere Werte“: der Hinweis „Mit Watt kann das doppelt zählen.“ trägt „Watt eintragen“ und klappt auf | Gegenprüfung Fund 2 |
| Verlauf | `MAIN` in `cardioStats.js`: Rad ohne Watt über Stufe bzw. U/min, Rudern über Widerstand (Stufe) | Gegenprüfung Fund 3; `cardioStats.test` |
| Bildfolge | `bounceFrame` (1 → 2 → 3 → 2 → 1), `FRAME_MS` 600, Überblenden `FADE_MS` 200 über gestapelte Ebenen, bei reduzierter Bewegung ohne Überblenden | `bedienungC2.test`, `medien.spec`; Doku `medien.md`, `struktur-web-lib.md` |

## Folgenprüfung

- **Alte Clients:** nur neue Felder, Migration additiv mit `down`; `steps` am Crosstrainer bleibt gespeichert und beim Bearbeiten erhalten.
- **Offline/Live:** `cardioDetails` nimmt `storedFields`, keine neuen `tl-*`-Schlüssel, `moreOpen` ist flüchtig (nicht in `live.s`).
- **Gesundheitsdaten:** kcal, Höhenmeter, Stockwerke sind Gerätewerte, nicht in Mitteilungen, Push oder Health; Datenschutz-Fassung unverändert (gleiche Art Daten wie die bestehenden Gerätewerte).
- **Doku:** `datenmodell.md`, `fachliches.md`, `struktur-backend.md`, `struktur-web-lib.md`, `struktur-web-routes.md`, `medien.md`, README, CHANGELOG, BACKLOG.

## Gegenprüfung

Unabhängiger Prüfer ohne Kenntnis des ersten Durchgangs: 11 Funde. Behoben: veraltete E2E-Tests (1), „doppelt“-Hinweis bei eingeklapptem Messwert (2), Verlauf ohne Hauptwert bei Rad/Rudern (3), Tipp nennt Werte, die nicht doppelt zählen (4), fehlendes Protokoll (5), Doku-Drift (6), Abschluss: „Zuletzt“ über den Feldern und alte Werte sichtbar (7), kcal als „kcal laut Gerät“ (8), „Zuletzt“ von Summen verdrängt (9), CSV-Spalte Schläge/min als (G) in `fachliches.md` (10), Ausdruck in Bearbeiten als `editFields` (11). Offen (Backlog): Abschluss zeigt alle fünf Werte statt 2 + 3; Verlauf beschriftet den Widerstand am Rudergerät als „Stufe“.

iOS: reine Web-Oberfläche im gleichen Build; Überblenden über `opacity` läuft in WKWebView; `inputmode="decimal"` wie bisher (deshalb kein Feld für Tempo/500 m). Kein natives Gegenstück nötig.
