# Vier neue Bildfolgen (30. 12. 2026)

Auftrag (Lukas, Bedienfragen vom 29. 12. 2026, Frage 7, Wahl B): vier Übungen mit stark ungleicher Strichstärke neu zeichnen lassen. Freigaben: „Ja, bis 10 Credits“ und nach dem Vergleich alt gegen neu „Ja, alle vier einbauen“.

## Inventar

| Übung | Vorher | Jetzt |
| --- | --- | --- |
| Latzug eng (`lz`) | Workout Guide, Start und Ende fast gleich, zweites Bild viel dicker | eigene Zeichnung, V-Griff über und vor dem Kopf, dann an der oberen Brust; „genau“ |
| Latzug am Kabelturm kniend (`lzk`) | teilt den Ordner `lz` | teilt ihn weiter, „ähnlich“ mit demselben Hinweis |
| Klimmzüge (`eg_klimmzug`) | wie Latzug eng | hängend mit gestreckten Armen, dann Kinn über der Stange; „genau“ |
| Crossover (Kabel) (`kb_crossover`) | Rollen oben, Oberkörper vorgebeugt, „ähnlich“ | Rollen auf Schulterhöhe, Schrittstellung, Hände vor der Brust; „genau“, Hinweis entfällt |
| Crunch kniend (Kabel) (`kb_crunch`) | drei Bilder in zwei Stilen, zwei davon nicht kniend | aufrecht kniend, dann Rumpf eingerollt; „genau“, zwei Bilder |

## Weg

- Nano Banana 3 über Higgsfield, 11 Bilder für 5,5 Credits; Stilvorlage Everkinetic 0206 und 0086, Endstellung mit der Ausgangsstellung als Bezugsbild. Die Anfragen enthielten nur die Beschreibung der Übung.
- Verworfen: die erste Ausgangsstellung des Crunch (Seilende vor dem Gesicht) und zwei Endstellungen (zu wenig eingerollt; Kopf mit Ohr).
- Nachbearbeitung wie am 18. 12. 2026 (`medien.md`, „Eigene KI-Zeichnungen“): Schwelle, Linien je Seite um 1 px verstärkt, gemeinsamer Ausschnitt. Bei den Klimmzügen beide Bilder so verschoben, dass die Stange still steht, und den Kopf der Endstellung um 25 px angehoben (Kopf aus der Ausgangsstellung), weil die Stange das Kinn verdeckte. Beim Crossover eine kleine Kerbe am Kopf entfernt. Strich 8,4–10,6 ‰ der Figurhöhe.

## Folgenprüfung

- Erzeugt mit `media.mjs`: 129 Ordner, 269 Bilder (vorher 270), alle übrigen Bilder unverändert.
- Nachweise in `LICENSES.md`, auf der Seite Bildnachweise und in den SVG-Metadaten entstehen aus der Auswahl; Prüfsummen eingetragen.
- Hilfetexte der vier Übungen passen zu den Bildern, keine Textänderung. Negative Klimmzüge und Latzug (Band) haben eigene Folgen und bleiben.
- Alte Clients: nur Dateien und Daten im Build. Speicher, CSP, Datenschutztexte unberührt. Das alte Bild 3 des Crunch entfällt; ältere geladene Stände zeigen es aus dem Cache oder ihren Platzhalter bis zum Update.

iOS: gleiche Dateien im Build der App, keine native Änderung; sie kommen mit dem nächsten TestFlight-Build.

## Gegenprüfung

Subagent ohne Kenntnis des ersten Durchgangs: kein schwerer Fund. Behoben: Kinn der Klimmzüge nicht klar über der Stange; veraltete Zahl (8 statt 4 Folgen mit Everkinetic-Vorlage) und Regel 5 in `medien.md`, `CLAUDE.md`, Testbeschreibung, Changelog, Backlog. Bleibt: Satz „Einige wenige … hat die App selbst mit KI erzeugt“ auf der Seite Bildnachweise (10 von 129 Ordnern, stimmt weiter), Überschrift mit Datum in `medien.md`, fast gestreckter vorderer Arm beim Crossover (perspektivisch).

Geprüft: Unit-Tests, ESLint, svelte-check, Build und Bundle-Budget, E2E in Chromium für Medien, Katalog, Cardio-Bilder, Tauschhinweis, Datenschutz und CSP. Nicht am iPhone angesehen.
