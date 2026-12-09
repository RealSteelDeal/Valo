# Cardio über die Sollzeit, Stufe am Crosstrainer (9. 12. 2026)

Auftrag des Nutzers: Cardio, das länger dauert als eingestellt (z. B. 20 statt 15 min Rad), zählte nach dem Ende des Timers nicht mehr. Der Timer soll weiterlaufen, die ganze Zeit erfassen und am Ende nachfragen. Dazu: Der Crosstrainer hat 20 bis 25 Stufen.

## Überzeit

- Ursache: Der Timer blieb bei 0 stehen; Minuten je Teil kommen aus der gelaufenen Timer-Zeit, alles danach fiel weg. „Weiter“ verdoppelte zwar die Dauer (Korrektur A11), aber nur nach einem Tipp.
- Neu: Der Timer zählt auf dem angezeigten Schritt über die Sollzeit weiter („+5:12“), bis Pause, „Erledigt“, Schrittwechsel, „Training beenden“ oder 180 min. Ton, Mitteilung „Zeit ist um“ und Übergangs-Pause kommen unverändert am Ende der Sollzeit. Ein Timer, dessen Schritt beim Ende nicht angezeigt wird, endet wie bisher bei 0 (sonst liefe ein vergessenes Aufwärmen durch die ganze Einheit).
- Rückfrage: Ab einer Minute mehr steht der Teil im Abschluss offen mit „Der Timer lief länger als geplant. Was soll zählen?“ und den Antworten „gemessen“ | „geplant“; Markierung „20 statt 15 min?“ bis zur Antwort. Ohne Antwort zählt die gemessene Zeit (G).
- Abweichung von N19 („alle Teile zugeklappt“): Ein Teil mit Rückfrage ist offen, weil der Nutzer die Nachfrage ausdrücklich wollte.
- „Verlängern“ (vorher „Weiter“) an einem abgelaufenen Timer zählt in der Überzeit weiter, statt die Dauer zu verdoppeln (Revision von A11: gleicher Zweck, die Sollzeit bleibt stehen).
- Zustand: `t.left` wird in der Überzeit negativ, `t.over` merkt das gemeldete Ende, `s.fin.overOk` die Antwort. Laufende Einheiten älterer Stände (`left` ≥ 0) laufen unverändert weiter.
- Bestehende Einheiten ändert das nicht; sie lassen sich über Verlauf → Einheit → Bearbeiten korrigieren (Minuten des Cardio-Teils). Die App ändert keine Daten von sich aus.
- iOS: reine Web-Logik, gleicher Build in der App; lokale Mitteilung zum Timer-Ende unverändert.

## Stufe am Crosstrainer

- Bisher nur Watt. Neu `cardio_logs.level` (Migration `1797955200_cardio_level.js`, 0–30 ganzzahlig, 0 = keine Angabe), Feld „Stufe“ in Einheit, Abschluss und Bearbeiten, nur am Crosstrainer. Obergrenze 30 (G), damit 20 wie 25 Stufen passen.
- Nur additiv: ältere Clients kennen das Feld nicht und lassen es stehen. Im Datenexport (`exportFields`), nicht im CSV, nicht in der Kalorienrechnung (das Compendium kennt für den Crosstrainer nur einen Wert).
- iOS: kein nativer Teil.

## Tests

- `sections.test.js` (gelaufene Zeit, Überzeit, Rückfrage), `cardio.test.js` (Stufe), `cardline.test.js`, `edit.test.js` angepasst.
- `fortschritt.spec.js`: Überzeit mit Uhr, Pause und Weiter, Rückfrage mit beiden Antworten, gespeicherte Minuten, Ende beim Schrittwechsel; `cardio-alt.spec.js`: Stufe erfassen und ändern.
- Go: `TestExportAllowlistMatchesSchema` mit dem neuen Feld.
