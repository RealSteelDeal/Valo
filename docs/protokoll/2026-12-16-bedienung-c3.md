# Bedienung C3 „Start und Plan“ (16. 12. 2026)

Auftrag: zweite Bauwelle, Paket C3 (`/home/user/bundle/BAUAUFTRAG-C.md` mit `BAUAUFTRAG.md`), Einträge aus `bericht2/data.json`: L-S08, L-S10, L-S17, L-S18, L-Z02 Teil 3, L-S11 Rest, L-S07 Variante B, L-S22, L-N01. Arbeitsbaum `bau-c3` auf `main` 96ef6b5. Keine Migration.

## Abdeckung

**9 von 9** Einträgen bearbeitet: 7 gebaut, 2 gebaut mit Anpassung (L-S11 Rest, L-Z02 Teil 3 mit Teil 4 als Regel). Nicht gebaut: nichts ganz; die Teilpunkte ohne Bau stehen in der Tabelle.

## Einträge

| Eintrag | Stand | Was / Grund |
| --- | --- | --- |
| L-S08 „Einheit starten“ auf Start | gebaut | Sheet `StartSheet.svelte` aus „Andere Routine starten“ und über `/?starten` (Leerzustände im Verlauf führen dorthin, `START_SHEET_HREF`): Routinen als Zeilen „<Name> starten“, darunter „Ohne Routine starten“; läuft eine Einheit, oben „Fortsetzen“ und die Zeilen gesperrt (`LIVE_BLOCKED`). Ohne Routine: `freeSession.js` (Plan `free: true`, Block `frei`, Name „Freie Einheit“), Karte „Was machst du zuerst?“ mit „Übung hinzufügen“ (Picker, Mehrfachauswahl) und „Ausdauer hinzufügen“; geht ohne Netz, speichert über die Outbox ohne Vorlage. Im Plan zusätzlich „Ohne Routine starten“ unter den Routinen. |
| L-S10 Neue Übung, Pflichtfelder | gebaut | `ExerciseForm`: „(Pflicht)“ an Name, Art, Muskelgruppen; „Bewegung“ statt „Muster“ (vorbelegt aus der Muskelgruppe, `patternFromMuscle`, bis zur eigenen Wahl) und „Belastung“ mit Info-Knopf; Fuß „n Angaben fehlen“, „Anlegen“ springt zum ersten Fehler und setzt den Fokus. Gerätenamen aus einer Quelle (`gear.js` `name`, auch die Picker-Filter). Übungshilfe zeigt „Bewegung: …“. |
| L-S17 Supersatz angleichen | gebaut | Im Übungs-Sheet des Editors bei ungleicher Satzzahl die Zeile „X hat 2 Sätze“ mit „Auf 3 angleichen“ (`groupMismatch`/`alignGroupSets`), mit Rückgängig. |
| L-S18 Editor nur gültige Werte | gebaut | Kopf und Blockliste zeigen den letzten gültigen Wert (`validView`), das ungültige Feld bleibt rot mit Bereich; leere Routine ohne „ca. 0 min“, Hauptaktion „Block hinzufügen“, Speichern als Rahmen mit „Noch leer“. |
| L-Z02 Teil 3 Routine löschen gleich | gebaut | Editor-⋯ fragt wie der Plan über `removeQuestion` („„Name“ löschen? Sie steht im Wochenplan (Mo, Fr); diese Tage werden Ruhetage.“, Knopf „Routine löschen“), sonst sofort mit Rückgängig. Teil 4 (Regel) steht in `stack.md` („Speicherregel“). Teile 1–2 lagen bei B4. |
| L-S11 Rest Plan-Check | gebaut, angepasst | Tabelle „Sätze je Muskelgruppe“ (überall umbenannt) mit eigener Zeile „Rumpf-Übungen (Bauch, Stütz)“, gezählt wie die Tage (Arbeitssätze der Rumpf-Übungen); „Sätze je Woche“ im Plan-Check als Zeilenliste; Link „Vorschlag dazu in Plan aktualisieren ›“ an Rumpf-/Bein-Zug-Druck-Hinweisen, solange Plan aktualisieren Vorschläge hat (Annäherung: nicht je Hinweis geprüft); Vorschlag als Satz „Unterarmstütz (Plank) ergänzen (2 × 30–45 s)“; Spalten „Jetzt | Mit Auswahl“. Angepasst: „unterer Rücken“ bleibt Muskelzeile unter Rücken (eine zweite Zeile wäre eine Dublette); die Spaltenköpfe sind keine `<table>`-Köpfe, weil die ganze Zeile tippbar bleibt (`VolumeTable`); der WHO-Satz steht seit B2 in einer Blase mit 14 px. |
| L-S07 Variante B Vorwoche | gebaut | In der Woche nach einer Woche mit verfehltem Kraft-Soll bietet „Pause einlegen“ einmal den Chip „Letzte Woche“ (`lastWeekOption`/`pauseLastWeek`, (G)); nicht in oder direkt nach einer Pause; danach gilt die Wartezeit. Hinweis „Letzte Woche pausiert“ mit Rückgängig. |
| L-S22 Plan teilen | gebaut | `planShare.js` + `PlanShareSheet.svelte`: Wochenplan (Kopf im Plan) und Routine (Editor-⋯) als Bild oder Text; Whitelist ohne Hinweise, Einschränkungen, Trainingsprofil, Körperdaten (Test). |
| L-N01 Verlauf einer Übung | gebaut | Zeile „Zuletzt: … am 12.12. · Bestwert …“ bzw. „Noch nicht gemacht.“ mit Link „Dein Verlauf“ im Übungs-Sheet des Editors und in der Katalog-Hilfe (`exerciseLast.js`); Rückweg in den Editor über `&weiter`, der Entwurf kommt zurück. Quelle: Auswertungs-Zwischenspeicher, auch ohne Netz. |

## Folgenprüfung

- Wortliste: „Bewegung“, „Sätze je Muskelgruppe“, „Rumpf-Übungen (Bauch, Stütz)“, „Ohne Routine starten“ in `CLAUDE.md` ergänzt; alle sichtbaren „Sätze je Gruppe“ umbenannt (Editor, PlanPreview, Plan aktualisieren, Übungsformular).
- Alte Clients: keine neuen Felder. Freie Einheit speichert ohne `template` (wie nachgetragene Einheiten); Pause der Vorwoche ist ein normaler Eintrag in `users.progress.pauses`.
- Gesundheitsdaten: Teilen nur über die Whitelist (Test `planShare.test.js`), nie `coach`/`body_*`.
- Ebene 1: Start-Sheet ohne zweite Hauptaktion (Test), Editor leer mit genau einer Hauptaktion.
- Screenshots 390 × 844 hell/dunkel und 360 hell unter `/home/user/bundle/bau/c3/` (nachher; vorher = Belege in `bericht2`).

iOS: ohne Besonderheit. Teilen nutzt `fileOut` (in der App wie bei der Teilkarte bis zur iOS-Phase der Weg über Sichern/Text); Start-Sheet und freie Einheit sind reine Web-Teile.

## Querbezüge (fremde Dateien, klein gehalten)

`routes/einheit/+page.svelte` und `live.svelte.js` (freie Einheit; C1 baut dort `s.added` – beim Zusammenführen prüfen, ob „Übung hinzufügen“ der freien Einheit über C1s Weg laufen soll), `ExerciseHelp.svelte`/`ExerciseInfo.svelte` (Zeile „Zuletzt“, „Bewegung:“; C2 arbeitet an Übungsbildern), `volume.js`/`VolumeTable` (Rumpf-Zeile erscheint auch in der Satz-Tabelle des Verlaufs, C4), `gear.js` (Filterbeschriftungen im ExercisePicker, C1), `backTarget.js` (`START_SHEET_HREF`), `PlanPreview.svelte`, `coach.js` (Erklärtext Belastung), `exercises.js`, `planupdate.js` (S25-Titel).

## Tests

`npm run lint`, `npm run check` ohne Befund; Unit 1506 bestanden. E2E (Chromium) der betroffenen Specs bestanden: startsheet, routine-c3, pause-c3 (neu) sowie zustaende, wochenplan, auswertung, heute, willkommen, ersterblick, ui, routine, fortschritt, share, uebungen, sheets, katalog, umplanen, plancheck, planupdate, suggest, einstiege, typografie.
