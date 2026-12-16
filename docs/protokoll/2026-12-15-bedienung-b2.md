# Bedienung B2 „Start und Plan“ (15. 12. 2026)

Auftrag: Bauauftrag Bedienung, Paket B2 (`/home/user/bundle/BAUAUFTRAG.md`), Liste B2 aus `bauplan-zuordnung.json` (38 Einträge) und die mit ihnen zusammengelegten (L-T19, L-T23, L-T39, L-T40, L-T41, L-T47, L-T59, L-T75, L-T78), dazu die offenen Stellen für B2 aus `B0-API.md`. Arbeitsbaum `bau-b2`, nicht gepusht.

## Abdeckung

- **Einträge:** 47 von 47 bearbeitet (38 der Liste plus 9 zusammengelegte). 32 gebaut, angepasst oder geprüft (24 gebaut, 3 teilweise, 2 schon erfüllt, 3 unverändert laut Katalog), 15 nicht gebaut (davon 4 in anderen Paketen, 1 iOS-Phase).
- **Offene Stellen aus B0:** `startHints` auf Start gebaut; `bottomBars` nicht (die Leiste „Einheit läuft“ fehlt noch, L-S05). `liveState` auf Start mit dem Hinweis auf eine vergessene Einheit gebaut; im Tag-Sheet sperrt `LIVE_BLOCKED`. `routineLabel` steht im Tag-Sheet, im Hinweis „ausgefallen“, auf der Karte „Schon erledigt“ und im Sheet „Sätze je Gruppe“. Ebenfalls erledigt: der Titel des Rumpf-Befunds (L-S11), „Kürzer“ mit allen Folgestellen, „Krafttraining“ (Test) und `NetOnly` im Tag-Sheet. Umplanen geht nach G15 A im Tag-Sheet auf.
- **Unit-Prüfung planSync (Nr. 563):** liegt nicht im Bereich B2. Ursache: der Test nutzt ein festes `startedAt` (`2026-12-14T11:00:00.000Z`), und das ist seit dem 15. 12. älter als `ADOPT_MAX_MS` (24 h). Damit gilt die Einheit als zu alt zum Übernehmen. Gehört zu B1 (Live-Sync). Vorschlag: `startedAt` relativ zu `Date.now()` setzen. Nicht geändert.

## Einträge

| Eintrag | Stand | Was / Grund |
| --- | --- | --- |
| L-S01 Einheit verschieben oder auslassen | gebaut | Tag-Sheet `DaySheet.svelte`, erreichbar an jedem Tag auf Start und im Plan. Es kann verschieben (Tages-Chips mit Vorschlag und Grund), auslassen, hierher holen, „Zurück auf X“ und „Doch machen“; gespeichert wird nur für diese Woche (`once`). Danach ein Hinweis mit Rückgängig. |
| L-S02 Was „erledigt“ heißt | gebaut | Termin-Modell `weekSlots`/`countsFor` (today.js) und `AssignSlots` (Go). Start zeigt „Schon erledigt (Do)“ und „Trotzdem starten“, der Kalender einen hellen Haken. Erinnerungen fallen für erledigte Termine weg, lokal und per Web Push. Zugeordnet wird Regel für Regel: erst der eigene Tag, dann nachholen, dann vorziehen. Abweichung: die Umschaltung „Aktivität zählt“ fehlt, sie braucht B3 (Aktivitäten). |
| L-S03 „Kopieren“ kaputt | gebaut | `plainClone` statt `structuredClone`. Die Kopie steht unter dem Original, Hinweis „Kopie angelegt“ mit Umbenennen und Rückgängig. `failReason` zeigt Programmfehler als „Unerwarteter Fehler …“ (safeSend.js). |
| L-S04 Wochenplan dauerhaft ändern | gebaut | Im Tag-Sheet „Einheit einplanen“ bzw. „Im Wochenplan ändern“, dann der Schritt „Jeden Montag“ mit Routine, Uhrzeit und Soll. Einmal speichern; der Knopf geht erst nach einer Änderung, `dirty` schützt das Sheet. |
| L-S05 Laufende Einheit auf jedem Tab | teilweise | Gebaut ist nur der Plan-Teil: „Starten“ gesperrt mit „Erst die laufende Einheit beenden“ (im Namen und als Satz unter der Liste). Die Leiste über der Tab-Leiste fehlt: sie betrifft das Layout und alle Tabs und braucht `bottomBars` mit Hochladen und Rückgängig. Backlog. |
| L-S06 Übungssuche über alle Arten | nicht gebaut | ExercisePicker wird auch aus der Einheit (B1) genutzt; den Umbau besser gemeinsam mit B1. Backlog. |
| L-S07 Pause einlegen | gebaut (Empfehlung A) | `PauseSheet.svelte` im Plan, ganze Wochen. Start zeigt die Karte „Pause bis …“; Erinnerungen ruhen (Go `PausedWeek`, lokal `paused`). Nicht gebaut: die Vorwoche nachträglich pausieren (Einzelfrage B). |
| L-S08 „Einheit starten“ auf Start | nicht gebaut | Ein eigenes Sheet mit Routinenwahl und Start ohne Routine. Der Weg über „Andere Routine starten“ (Tab Plan) bleibt. Backlog. |
| L-S09 Neuer Plan und neue Routine | gebaut | Neustart: „Wochenplan ersetzen“, darüber der Satz „Ersetzt deinen Wochenplan. Deine Routinen bleiben im Tab Plan.“ (beginnt wie zuvor bei „Training“). Neue Routine: Name zuerst mit Fokus, dann „Beginnen mit“ Leer · Kopie · Vorschlag A/B; A/B ist nur ohne eigene Kraft-Routine vorgewählt. |
| L-T47 Sheet „Neue Routine“ | gebaut | Der Satz „Umbenennen kannst du sie später.“ ist gestrichen. |
| L-S10 Neue Übung, Pflichtfelder | nicht gebaut | `ExerciseForm` mit Gerätenamen aus `gear.js` und Fokus-Sprung: zu groß für dieses Paket. Backlog. |
| L-S11 Plan-Check eindeutig | teilweise | „Keine Rumpf-Übung (Bauch, Stütz) am Mo und Fr“ steht im Plan-Check und in Plan aktualisieren (`groupGapTitle`). Offen: die Tabelle „Sätze je Muskelgruppe“ mit Rumpf getrennt und der Link „Vorschlag dazu …“. |
| L-S12 Startplan steht | gebaut | Hinweis „Dein Startplan steht“ mit „Plan anpassen“ (Outline), eingeordnet nach Vorrang. |
| L-S13 „Kürzer“ | gebaut (Einstieg) | Outline-Knopf mit Wort auf Start, Menüpunkt „Kürzer“ im Plan, Sheet „Wie viel Zeit hast du?“. Alle Folgestellen (tips, planupdate, suggest, Kommentare) heißen jetzt „Kürzer“. Die Zeile „Rest kürzen“ in der Einheit gehört zu B1. |
| L-S14 Plan aktualisieren: Hauptaktion | gebaut | Der Knopf heißt immer „Änderungen übernehmen“ bzw. „1 Änderung übernehmen“, ohne Auswahl gesperrt, darüber „Hake an, was du übernehmen willst.“ |
| L-S15 Ausblenden mit Rückgängig | gebaut (Plan) | Ein Plan-Check-Hinweis lässt sich mit Rückgängig ausblenden: „Hinweis ausgeblendet. Zurückholen unter Einstellungen“ (`unhide`). Die Tipps auf anderen Seiten bleiben B3/B4. |
| L-S16 „Neu“ und „Übungen“ oben | gebaut | Kopf der Routinen-Liste: Sortieren, Übungen, + Neu. Die Knöpfe unten bleiben (nichts streichen). |
| L-S17 Supersatz angleichen | nicht gebaut | Routine-Editor (ItemSheet), zeitlich nicht mehr möglich. Backlog. |
| L-S18 Editor nur gültige Werte | nicht gebaut | wie L-S17. |
| L-S19 Melden-Symbol im Editor | schon erfüllt | Das Melden-Symbol steht im Editor-Kopf als Zeile unter dem Namen (`tl-report--line`) und überdeckt das Feld nicht. |
| L-S20 Hochladen ein Hinweis | nicht gebaut | Betrifft AppBanner und die Leisten (M-07, `bottomBars`); gehört mit L-S05 zusammen. Backlog. |
| L-S22 Plan teilen | nicht gebaut | Neues Format mit eigener Prüfung auf Gesundheitsangaben. Backlog. |
| L-S23 Kein Text als einziger Einstieg | anderes Paket | Laut Katalog umgesetzt mit L-V09/L-E24 (B3 bzw. B1). |
| L-S24 Wischen in der Einheit | anderes Paket | Einheit (B1). |
| L-S25 Stepper-Baustein | anderes Paket | Einheit und Bearbeiten (B1/B3). |
| L-S26 Teaser in den Einstellungen | anderes Paket | Einstellungen (B4). |
| L-S27 Vorrang auf Start | gebaut | `startHints`: leere Einheit, ausgefallen, Startplan, Willkommen zurück. Sichtbar ist einer, der Rest steht hinter „Noch n Hinweise“. Das Entsperren der Verschlüsselung bleibt an seiner Stelle über der Liste; „Neues Gerät“ gibt es auf Start nicht. |
| L-T18 Start | gebaut | Der Kopf zeigt nur den nächsten Termin, z. B. „Danach: Fr 16:00 · Ganzkörper · Kraft“, oder „Diese Woche ist alles erledigt.“; nie einen Rest mit Zahlen (`headLine`). |
| L-T19 Start Ruhetag | gebaut | „Als Nächstes: …“ im gemeinsamen Format; „Noch offen …“ ist gestrichen. |
| L-T75 Start leer | gebaut | wie L-T18 |
| L-T20 Start mit laufender Einheit | gebaut | „Läuft gerade – oben fortsetzen.“ ist gestrichen. Bei einer anderen Routine steht „Erst die laufende Einheit beenden.“ |
| L-T23 Woche umplanen | gebaut | Geht im Tag-Sheet auf: „Wann passt „Ganzkörper“ noch?“; „Dein Wochenplan bleibt …“ ist gestrichen. `/?umplanen` öffnet das Tag-Sheet. |
| L-T30 Plan | gebaut | Der Kopf hat keine Unterzeile mehr. Die Soll-Zeile hat einen Info-Knopf „Warum X min Ausdauer?“ mit dem WHO-Satz und den Bonus-Tagen. |
| L-T78 Plan leer | gebaut | wie L-T30 |
| L-T38 Plan aktualisieren | gebaut | Rumpf-Befund wie L-S11; der Leitlinien-Satz steht nur im Warum-Sheet. Weitere Texte: „Dauer, Tausch, Weglassen: erst nach n weiteren Einheiten.“ und „Erst „Änderungen übernehmen“ speichert.“ |
| L-T39 Popup Unterarmstütz | gebaut | „Wie im Planvorschlag; die Einheit wird etwa n min länger.“, Leitlinien-Satz im Popup |
| L-T40 Popup Latzug | unverändert | Der Text „Mehr Gewicht schlägt die Karte vor …“ braucht die Wiederholungszahl je Art aus L-T03 (progressionHint, B1); die bisherige Fassung bleibt. |
| L-T41 Popup weniger Sätze | unverändert | Laut Katalog bleiben alle Sätze. |
| L-T42 Schnellzugriff anpassen | gebaut | Nur „Höchstens drei.“ |
| L-T46 Sheet Montag | gebaut | „Nur, wenn der Termin noch nicht erledigt ist.“ (Tag-Sheet) |
| L-T49 Sätze je Gruppe | gebaut | Titel „Sätze je Gruppe: Ganzkörper“ (`routineLabel`) |
| L-T50 Übungen | unverändert | laut Katalog |
| L-T52 Neue Übung | unverändert | laut Katalog |
| L-T58 Anmelden | gebaut | Floskeln gestrichen; „Den Code bekommst du von jemandem, der Valo nutzt.“ |
| L-T59 Anmelden – Fehler | gebaut | wie L-T58 |
| L-N01 Verlauf einer Übung | nicht gebaut | Neue Zeile in ExerciseHelp/ItemSheet mit Daten aus dem Auswertungs-Cache. Backlog. |
| L-N02 Widget | nicht gebaut | iOS-Phase laut Auftrag; im Backlog vorgemerkt. |

## Abweichungen und Entscheidungen

- **Vergessene Einheit (M-11):** Start nennt sie („Seit über 3 Stunden keine Eingabe. Vergessen? In der Einheit kannst du sie beenden.“). „Beenden mit Ende = letzte Eingabe“ fehlt noch: das braucht `s.touched` und den Abschluss in der Einheit (B1).
- **Zählregel (L-S02):** Kraft zählt mit mindestens einem Arbeitssatz, Ausdauer ab 10 min. Eine Einheit unter 10 min ohne beides zählt nicht. Dauer 0 heißt „unbekannt“ (Outbox ohne Ende) und zählt nach Art. Alles (G).
- **Zuordnung Regel für Regel:** Ursprünglich lief die Zuordnung Tag für Tag. Dann nahm die Einheit von gestern den heutigen Termin als „vorgezogen“, und die heutige Einheit stand ohne Termin da. Jetzt gilt der eigene Tag zuerst, in JS und Go gleich (Unit-Test).
- **Wochenkarte auf Start:** Die Tage sind Knöpfe zum Tag-Sheet. Deshalb ist der gestreckte Link über die Karte durch den Titel-Link „Diese Woche ›“ ersetzt (Name „Diese Woche – Verlauf“). Die Tage reichen etwas in den Kartenrand, damit jeder bei 360 px mindestens 44 px breit ist.
- **`net.svelte.js` (B0-Baustein):** Zustand und Listener werden beim Laden des Moduls angelegt. Vorher wurde beim ersten Lesen in einem `$derived` geschrieben; das ergab `state_unsafe_mutation` und leere Sheets.

## Folgenprüfung

- Alte Clients: Am Wochenplan kommen nur `once`-Felder im Eintrag hinzu (wie bisher), keine neuen Felder. Pausen stehen in `users.progress.pauses` (gab es schon). Keine Migration, gespeicherte Werte bleiben unverändert.
- Offline: Das Tag-Sheet speichert nur mit Netz (`NetOnly`, wie das alte Umplanen-Sheet). Die Pause speichert lokal zuerst (Kontofeld).
- Gesundheitsdaten: Pause ohne Grund-Feld. Erinnerungen lesen nur `notify`, `progress` und `sessions`; `push_test.go` ist grün.
- Ebene 1: Auf Start gibt es eine Hauptaktion (STARTEN bzw. keine an Tagen ohne Termin oder mit „Schon erledigt“); „Kürzer“, „Trotzdem starten“ und „Plan anpassen“ sind Outline-Knöpfe.
- Wortliste: „Kürzer“, „Kraft“ (nicht „Krafttraining“), „Einheit“, „Soll“; keine Pfeilketten.

iOS: Alles ist eine reine Web-Änderung im gleichen Build (WKWebView). Lokale Mitteilungen der App folgen dem Termin-Modell und der Pause über `planNotifications`; es braucht kein natives Gegenstück. Das Widget (L-N02) kommt in der iOS-Phase.

## Tests

- Unit: `today.test.js` (Termin-Modell, eigener Tag zuerst), `localNotify.test.js` (offene Termine, Pause), `plancheck.test.js` (Rumpf-Titel, Wortliste), `planupdateView.test.js` (Knopf), `routine.test.js`, `plan.test.js`, `bausteine.test.js`, `progressField.test.js`, `umplanen.test.js`, `safeSend.test.js`.
- Go: `slots_test.go` (`TestAssignSlots`, `TestPausedWeek`, `TestReminderSlotDone`).
- E2E (Chromium): `wochenplan`, `umplanen`, `heute` (u. a. vorgezogen, vergessene Einheit), `ersterblick`, `sheets`, `routine`, `ganzkoerper`, `einstiege`, `ui`, `willkommen`, `update`, `plancheck`, `suggest`, `planupdate`, `typografie`, `studio`.
