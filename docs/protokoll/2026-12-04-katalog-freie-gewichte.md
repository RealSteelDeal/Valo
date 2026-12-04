# 2026-12-04 · Katalog 3: Lang- und Kurzhantel, Studio-Standards und Training zuhause

Anlass: Viele Übungen fehlten, gerade für das Training zuhause mit und ohne Gewichte. Konzept: `docs/konzepte/katalog.md`.

## Inhalt
- Migration `1797091200_exercise_catalog_3.js`: Feld `exercises.gear` (JSON, benötigte Ausrüstung) für alle globalen Übungen außer warm/z2, 94 neue globale Übungen mit Muskeln, Hauptmuskel, Muster, Belastungen, Erfassungsart, Ausrüstung, Hilfetext und je 2 Alternativen (Langhantel/SZ 17, Kurzhantel 16, Kabel 5, Maschine 11, Eigengewicht 32, Kettlebell 2, Band 11 → 132). `down` archiviert Übungen mit Sätzen oder in Routinen und löscht die übrigen, dann fällt `gear` weg.
- Migration `1797091300_cardio_outdoor.js`: Cardio-Aktivitäten `gehen` und `laufen` („Gehen (draußen)“, „Laufen (draußen)“, nur km/h). `down` schreibt sie erst auf `laufband_gehen`/`laufband_laufen` um.
- Neues reines Modul `web/src/lib/gear.js` (Ausrüstungs-Keys, UND/ODER, verfügbare Ausrüstung aus dem Profil, Texte, Picker-Filter).
- Picker: dritte Chip-Zeile „Gerät“ (Meine Ausrüstung, Ohne Gerät, Kurzhantel, Kettlebell, Band, Stange, Langhantel & SZ, Kabel, Maschine), Gerät in der Meta-Zeile, „Ausrüstung“ in den Details; Suche findet auch Ausrüstungs-Begriffe.
- Eigene Übung: optionale „Ausrüstung“ mit „Ohne Gerät“.
- Trainingsprofil: `coach.gear` mit „Was hast du zuhause?“ bzw. „Was gibt es dort?“; Knopf heißt „Einzelne Übungen ausschließen“, Picker-Titel „Was fehlt dir?“; Kurzfassung „Zuhause · Kurzhanteln, Band“.
- Planvorschlag, Ganzkörper A/B und Plan aktualisieren: Ausrüstungsfilter in `ranking`, `SLOT_ORDER` um 72 neue Keys hinter dem Bestand verlängert, `TARGETS` je Übung, Vorbereitung mit Band statt Kabel (`PREP_SWAP`), Zone 2 „draußen“ ohne Cardiogerät, Hinweis `gear_hint` bei leerem Platz, Begründung „passend zu deiner Ausrüstung“.
- Erfassungsart `bodyweight` heißt „Nur Wiederholungen“ (Eigengewicht oder Band). Gewichtsschritt 4 kg (Kettlebells). Scheibenrechner: Vorbelegung beim Einschalten nach Ausrüstung (`plateDefault`).
- Kalorien für `gehen` und `laufen`.

## Entscheidungen mit Grund
- Alle 31 Entscheidungen E1–E31 des Konzepts wie empfohlen umgesetzt (Umfang, Keys, Namen, Tag-Regeln, 17 × Meiden, Ausrüstung als JSON mit UND/ODER, Profilfrage, kleines Studio ohne Antwort = alles, Ausrüstung vor Vorliebe, Band-Vorbereitung, Zone 2 draußen, Picker ohne Vorauswahl, Migration nur additiv). Grund: Studio-Konten behalten ihre Vorschläge, zuhause wird nichts vorgeschlagen, wofür die Ausrüstung fehlt.
- Kalorien `gehen`: Prüfschritt aus dem Konzept am Original des 2024 Adult Compendium gemacht. Die bisherige Tabelle `WALK` beschreibt das Laufband, deshalb nutzt `gehen` eine eigene Tabelle aus den Einträgen für Gehen auf ebenem, festem Boden (17151–17231) statt der Laufband-Werte. `laufen` nutzt die Lauf-Tabelle `RUN`, die schon Laufen allgemein beschreibt (Kategorie Running).
- Was die Vorbereitung schon macht, kommt im Kraftteil nicht noch einmal, auch nicht als Kabel- bzw. Band-Variante (Abweichung vom Konzept, G). Grund: Sonst stand an Tag „Ziehen“ (5 und 6 Krafttage) „Außenrotation (Band)“ neben der Außenrotation am Kabel der Vorbereitung, und das Studio-Ergebnis hätte sich geändert.
- „Warum fragen wir das?“ der Geräte-Karte als schlichter Hinweis statt als Disclosure: Der Text nennt keine Quelle (Setzung), und `sources.test.js` verlangt Quellen in diesen Bausteinen.
- Ausdauertag zuhause: neue Routine mit „Zone 2 · draußen“, sonst unverändert (45 min).
- Rebase auf „Plan aktualisieren U5“ (#50): `slots` im Ergebnis von `buildDay` und die Cardio-Blöcke draußen zusammengeführt.

## Alte Clients
- Neue Übungen erscheinen in „Alle A–Z“; Clients ohne Tag-Auswertung sehen den Satz „Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären.“ am Anfang von `help.schulter` jeder Meiden-Übung. Nur bekannte Select-Werte und Tags; leeres Muster bei Burpee und Hampelmann wie „kein Muster“.
- `gear` und `coach.gear` werden ignoriert und bleiben erhalten (PocketBase ändert nur gesendete Felder, `validCoach` lässt unbekannte Schlüssel stehen).
- `cardio_logs.device` `gehen`/`laufen`: alte Clients zeigen kein Label, der Wert bleibt gültig.
- `load_steps` 4 kg: alte Clients rechnen dort mit 2,5 kg.
- Routinen, Standardvorlagen, Wochenplan, `alternatives` und Hilfetexte bestehender Übungen bleiben unverändert.

## Prüfung
Sichtprüfung über vite preview (Port 4276), 390 und 360 px, hell und dunkel: Geräte-Karte mit Ausrüstungsfrage, Picker mit drei Chip-Zeilen („Meine Ausrüstung“, „Langhantel & SZ“), Details mit „Ausrüstung“, Planvorschlag zuhause (Vorbereitung mit Band, Zone 2 draußen). Kein horizontaler Scroll, Chips und Zeilen ≥ 44 px (zusätzlich geprüft in `ui.spec.js`). Selbstprüfung des Diffs; gefunden und behoben: doppelte Außenrotation im Ziehen-Tag (siehe Entscheidungen), mehrdeutige Katalog-Suche im Routinen-Test.

## Tests
- Go: 42 Tests bestanden (`routines_test.go`: 132 Übungen, `gear`, Muster außer Burpee/Hampelmann, Belastungen und Erfassung einzelner neuer Übungen, `cardio_logs.device`).
- Unit: 569/569 (29 neu: `gear.test.js` 7; `migration.test.js` 5 für Katalog 3 und Cardio draußen inkl. down; `suggest.test.js` 8 für zuhause, Ausrüstung vor Vorliebe, kleines Studio, Vorbereitung, nie Meiden, `SLOT_ORDER`, Ziele, Studio-Stabilität; `coach.test.js` 2; `exercises.test.js` 3; je 1 in `energy`, `cardio`, `plates`, `volume`; Datenschutz-Tests in `stats`/`health` um die Ausrüstung ergänzt).
- Build ok.
- E2E: 233 bestanden, 1 Fehler (Push-Test erwartet den Ursprung 4173, lokal auf Port 4176; läuft in der CI). Neu `katalog.spec.js` mit 5 Tests, `ui.spec.js` prüft die Profilseite mit Ausrüstungsfrage und den Picker mit drei Chip-Zeilen bei 390/360 px.

## Offen
Keine aus diesem Paket. Nebenbefund außerhalb des Pakets: Die Laufband-Tabelle `WALK` in `energy.js` passt mit ihren Code-Nummern nicht genau zu den Einträgen auf der Compendium-Website (z. B. 17346); das prüft ein eigener Schritt.
