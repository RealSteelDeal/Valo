# 9. 12. 2026 – Cardio-Werte und Cardio-Auswertung

Paket aus `docs/HANDOFF.md` 4.1 (entschieden vom Nutzer am 9. 12. 2026, Backlog „Geplant“).

## Was gebaut ist

- **Datenmodell (nur additiv):** Migration `1797955200_cardio_values.js` ergänzt `cardio_logs` um `level` (Stufe, 0–40), `rpm` (U/min, 0–250), `spm` (Schritte/min, 0–300), `steps` (Schritte gesamt, 0–100 000). `distance_km` gab es schon. Die Steigung des Crosstrainers nutzt das vorhandene `incline_pct` und heißt dort „Steigung“ (Stufe des Geräts, kein Prozentwert). Export-Allowlist ergänzt.
- **Felder je Gerät** (`cardio.js`): Distanz bei allen; Rad Watt, U/min; Crosstrainer Stufe, Steigung, Watt, Schritte/min, Schritte gesamt; Laufband km/h, Steigung %; Rudern Watt; draußen km/h. Auf der Timer-Karte stehen vor dem Start nur die Einstellungen; Ergebnisse vom Display (U/min, Schritte/min, Schritte, Distanz) fragt sie erst, wenn der Timer gelaufen ist, der Abschluss immer.
- **Vorschlag „Zuletzt …“:** aus dem letzten Teil am selben Gerät (bekannte Einheiten: Auswertungsstand + Outbox, kein neuer Speicher), nur für leere Felder, nie Schritte oder Distanz, eingetragen erst mit „Übernehmen“. Timer-Karte vor dem Start und in der Pause, Abschluss.
- **Kalorien:** Crosstrainer 02048 (5,0 MET) bzw. ab 150 Schritten/min 02049 (9,0 MET, am 9. 12. 2026 auf pacompendium.com abgeglichen). U/min, Stufe und Steigung gehen nicht in die Rechnung.
- **Verlauf → „Ausdauer“** (`cardioStats.js`, fünftes Segment): Geräte als Chips (meist genutzt zuerst), Zeitraum (4 Wochen, 3 Monate, 1 Jahr, Alle), Wert (Hauptwert je Gerät, Distanz je 10 min u. a.), Diagramm, Summen, „weniger Puls bei gleicher Leistung“, Bestwerte je Gerät mit Pokal, Werte als Tabelle, Hinweis bei einem Gerät ohne Werte, Leerzustand.
- **Bestwerte:** neue Cardio-Bestwerte in der Zusammenfassung unter „Neue Bestwerte“ (höchstens 3, gleiche Dämpfung wie Kraft).
- **Tipp „Werte eintragen“** (`cardio_values`, 12. Regel): Gerät mit mindestens 3 Teilen ohne jeden Wert; Start und Segment „Ausdauer“.
- **CSV:** Spalten Stufe, U/min, Schritte/min, Schritte am Ende; Cardio-Distanz in „Strecke km“. Bearbeiten und Nachtragen kennen die neuen Felder.

## Entscheidungen (alle (G), soweit nicht vom Nutzer festgelegt)

- Grenze moderat/anstrengend am Crosstrainer nur über Schritte/min (≥ 150). Die Stufe geht nicht ein, solange die Skala des Geräts offen ist (Frage an den Nutzer, HANDOFF 3).
- Tempo-Bestwerte (Watt, km/h, Schritte/min …) zählen erst ab 10 min je Teil; Summen (Distanz, Schritte, Dauer) immer.
- „Gleiche Leistung“ = Hauptwert innerhalb ±5 %.
- Kein Pokal live in der Einheit, keine Meilensteine, keine Teilkarte für Cardio-Bestwerte.
- Vorgaben eines Cardio-Blocks in der Routine bleiben km/h, Steigung % und Watt (`presetFields`).

## Alte Clients

Neue Felder nur additiv; alte Clients schreiben sie nicht und lassen sie beim Bearbeiten stehen (nur geänderte Felder). `cardio_logs.phase`/`role` unverändert. Keine neue Datenschutz-Fassung: keine neue Datenkategorie (Trainings), kein neuer Speicher auf dem Gerät.

## Prüfungen

- Go: `go vet ./...`, `go test ./...` grün.
- Unit: 1314 Tests grün (neu `cardioStats.test.js`, ergänzt `cardio`, `energy`, `edit`, `stats`, `tips`, `nav`, `hrImport`).
- E2E: neue Spec `cardio-werte.spec.js` (Timer-Karte, Abschluss, Verlauf bei 390/360 px, Leerzustand); voller Lauf siehe PR.

iOS: umsetzbar ohne natives Gegenstück – gleicher Build in WKWebView, nur Formulare, Inline-SVG und vorhandene Bausteine; keine neuen Plugins, keine Info.plist- oder pbxproj-Änderung. Cardio-Werte gehen nicht nach Apple Health.

## Offen

- Skala des Crosstrainers (Stufen), danach ggf. Grenze über die Stufe.
- Am Gerät prüfen: fünf Segmente im Verlauf bei kleiner Breite, Eingabe der Werte während der Pause.
