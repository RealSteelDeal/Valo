# 9. 12. 2026 – Cardio „Von Anfang bis heute“

Wunsch des Nutzers (9. 12. 2026): ein Vergleich je Cardio-Gerät vom Anfang bis heute samt voraussichtlichem Ziel. Werte (Watt, Stufe, Tempo, Distanz) gibt es erst seit heute; die früheren sollen plausibel aus den heutigen Werten und den Körperdaten zurückgerechnet werden. Vorgabe: klar als „geschätzt“ gekennzeichnet, echte Einträge, Bestwerte und Statistik bleiben unberührt.

## Was gebaut ist

- **`web/src/lib/cardioJourney.js`** (rein): je Gerät Anfang, letzter Wert, Veränderung und Ziel für den Hauptwert und, wo er kein Tempo ist, für die Distanz je 10 min.
- **Verlauf → „Ausdauer“:** Karte „Von Anfang bis heute“ über dem Diagramm (`data-testid="cardio-journey"`), je Kennzahl drei Zellen Anfang | Zuletzt | Ziel, Info-Knopf mit der Herleitung, darunter die echte Dauer beim ersten Mal und zuletzt sowie der Satz „Geschätzt ist zurückgerechnet, nicht gemessen, und zählt nicht zu Bestwerten.“

## Entscheidungen

- **Nichts speichern.** Der Schätzwert wird bei der Anzeige gerechnet: kein Eintrag in `cardio_logs`, kein Kontofeld, keine Migration, keine neue Datenschutz-Fassung. Damit kann er echte Daten, Bestwerte, Summen, Diagramm, CSV, Meilensteine und Feiern gar nicht berühren (Test). Ein Schreiben in die Live-Daten des Nutzers entfällt, also auch die Freigabe dafür.
- **Anker ist der erste gemessene Wert**, nicht der jüngste: Der geschätzte Anfang hängt nur an Daten, die sich nicht mehr ändern (erste Einheit am Gerät, erster Wert, Gewichtseinträge), und wandert nicht mit jedem Training.
- **Rechenregel (G, Annahme, keine Quelle):** je Kalenderwoche mit Training am Gerät vor dem ersten Wert 1 % weniger, höchstens 20 %. Bei Geräten, an denen das Körpergewicht getragen wird (Laufband, Gehen, Laufen, Stepper), zusätzlich Gewicht am ersten Wert geteilt durch Gewicht damals (Eintrag höchstens 30 Tage entfernt, Faktor höchstens ±15 %). Rad, Crosstrainer und Rudern ohne Gewicht. Dauer und Datum des ersten Mals sind echt.
- **Ziel (G):** Vorschau 12 Wochen. Ab 3 Werten über 3 Wochen die eigene Ausgleichsgerade (höchstens +15 %, bei fallenden Werten „halten“), vorher die Annahme 0,5 % je Woche. Wird nicht gespeichert, löst nichts aus.
- **Nicht gebaut:** Startwert von Hand korrigieren, eigenes Ziel festlegen (Backlog, bräuchte ein Kontofeld und eine neue Datenschutz-Fassung); Schätzpunkt im Diagramm.

## Prüfungen

- Unit `cardioJourney.test.js` (Rückrechnung, Deckel, Gewicht, min/km, Stufe, Ziel in drei Fällen, Bestwerte unverändert, kein Speicher), E2E `cardio-werte.spec.js` bei 390 und 360 px (geschätzter Anfang, Ziel, Bestwerte nur echt, lange Einheit „Schritte/min“ läuft nicht aus der Zelle).

iOS: reine Web-Rechnung und Darstellung, läuft unverändert in der iPhone-App; kein natives Gegenstück nötig.
