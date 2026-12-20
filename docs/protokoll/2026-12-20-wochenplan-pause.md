# Wochenplanung und Pause neu, 20. 12. 2026

Anlass: Lukas (20. 12., Bild vom Pausen-Sheet): Den Wochenplan „innovativer und cooler“ gestalten. Das Pausen-Sheet ist zu unübersichtlich, besser wären zwei Vorschläge und ein eigener Zeitraum. Für vergangene Zeiträume, in denen trainiert wurde, soll Valo keine Pause anbieten. Eine Erinnerung zum Planen der Woche soll es geben, der Tag frei wählbar. Dazu mindestens 3–5 weitere Vorschläge und ein ausführliches Konzept.

## Entscheidungen

Konzept: `docs/konzepte/wochenplan-pause.md` (Claude Doc und Ansichten in den Projektdateien `wochenplan-2026-12-20/`, Ampel-Übersicht `v2/empfehlung.png`). Zweite Fassung der Ansichten nach Lukas' Rückmeldung (9:15 Uhr UTC): echter App-Stil, die Mitteilung nach Wording-Konzept und mit Emoji.

Wahl Lukas (10:24 Uhr UTC): „Ja bitte alles in Grün bauen“.

- Plan-Tab: die nächste Woche ab Freitag sichtbar, mit „Woche planen“ (Mo–Do als Textknopf „Nächste Woche planen“).
- Ritual „Deine neue Woche“ (`/plan/woche`), mit Wochenart „Wie immer | Wenig Zeit | Feiertage | Pause“ und der Hauptaktion „Woche festlegen“.
- Einen Termin einer künftigen Woche verschieben oder „In KW n auslassen“.
- In der Wochenleiste ziehen (halten 350 ms), danach 5 s Rückgängig.
- Pausen-Sheet mit zwei Vorschlägen und „Eigener Zeitraum“ (Kalender, bis 8 Wochen, keine Wartezeit).
- „Ausgefallenes pausieren“ nur für echte Ausfälle.
- Mitteilung „Woche planen“ als Anhang am Wochenrückblick (So 19:00), Art „Plan“ mit 🗓️; auf Wunsch eigener Tag und eigene Uhrzeit.
- W2: österreichische Feiertage im Plan und im Ritual.
- W4: „🏋️ Morgen geht's weiter“ nach einer Pause, als Teil der Trainings-Erinnerung.
- Eine Pause nimmt Termine aus dem Soll; eine ganz pausierte Woche ist für die Serie neutral.

Ausdrücklich nicht gebaut: zweite eigene Sonntags-Mitteilung, Emoji 📝, W3 (ohne Quelle), das Wort „nachtragen“ für eine Pause. Gelb (später): A Wochenbrett, C Kalender, W5–W7 (Backlog).

## Umsetzung

- Daten (Migration `1798819801_week_plan.js`, nur additiv): `progress.breaks` `[{from,to,at,off}]` tagesgenau (1–56 Tage, rückwirkend bis 14 Tage, im Voraus bis 56 Tage, ohne Überschneidung). Ganze Wochen (Mo–So) spiegelt die App in `pauses` (alte Clients sehen die Pause weiter). Im Plan-Eintrag `ahead` `[{week, day?, skip?, budget?}]` (höchstens 8, `once` geht vor). Neues Kontofeld `users.plan_remind` `{on, mode, day, time, done}`, eigenes Feld statt eines Schlüssels in `notify` (`saveNotify` löscht unbekannte Schlüssel). Export ist eingeordnet (`export.go`).
- Logik: `pause.js` (Vorschläge, Echte Ausfälle, `breakGoal`), `holidays.js` (Ostern nach Gauß, feste und bewegliche Feiertage AT), `weekRitual.js`, `planRemind.js`, `schedule.js`/`today.js` (ahead, Pausen).
- Oberfläche: `PauseSheet` neu (Vorschläge, Eigener Zeitraum mit `RangeCalendar`). `WeekStrip` hat eine statische Form ohne Knöpfe und eine zum Ziehen (Pointer-Events, `touch-action: pan-y`, `haptic('light')`). `/plan/woche` als neue Seite, in `GUARDED_PATHS` und `GATE_LATER`. Plan-Tab mit Abschnitt „Nächste Woche“, Start mit dem Hinweis `plan_week` („KW n planen“, Fr–So). „Woche planen“ als Zeile in den Einstellungen.
- Backend: `push/weekplan.go` und `slots.go` lesen `progress`, `plan_remind` und `ahead`. `scheduled.go` bleibt ohne Gesundheitsdaten (`TestScheduledIgnoresCoachAndTips`). Catch-up und Umplanen beachten jetzt Pausen. Texte gleich in `texts.go`, `notifyText.js` und `testdata/messages.json`.

## Regelbrüche und Revisionen (vorher genannt)

- Revision Serie-Pause (`fachliches.md`): Eine Pause wirkte bisher nur auf die Serie und begann immer am Montag dieser Woche, mit Wartezeit danach. Jetzt ist sie tagesgenau, wirkt aufs Soll und auf die Erinnerungen, und es gibt keine Wartezeit. Die alte Regel ist als „bis 20. 12. 2026“ markiert.
- Das Angebot „Letzte Woche pausieren“ entfällt. Nachträglich gibt es nur noch „Ausgefallenes pausieren“ für Tage ohne Einheit.
- Reihenfolge der Start-Hinweise: `away` steht jetzt nach `new_device`.
- Wortliste ergänzt (CLAUDE.md): „pausieren“, „Woche planen“, „Woche festlegen“, Wochenart, „Termin verschieben“, „In KW n auslassen“, „Eigener Zeitraum“.
- Fachregeln sind als (G) markiert: zwei Vorschläge, 8 Wochen, 14 Tage rückwirkend, Ritual ab Freitag.

iOS: Die Erinnerung läuft am iPhone über `localNotify` (ohne Web Push), wie die Trainings-Erinnerung. Das Haptik-Feedback beim Ziehen kommt über Capacitor. Ob das lange Halten in WKWebView das Kontextmenü bzw. die Textauswahl auslöst, ist am Gerät noch zu prüfen (`-webkit-touch-callout: none` und `user-select: none` sind gesetzt). Es gibt keine nativen Änderungen.

## Folgenprüfung

- Tests: Unit `wochenplan.test.js` (Pause, Feiertage, ahead, Ritual, Erinnerung), `progressField.test.js`, `today.test.js`, `notifyText.test.js`, `localNotify.test.js`, `regeln.test.js`, `bausteine.test.js`. Go: `weekplan_test.go`, `slots_test.go`, `texts_test.go`, `push_test.go`. E2E: `wochenritual.spec.js` neu. Angepasst wurden `serie.spec.js`, `pause-c3.spec.js`, `ersterblick.spec.js` und `heute.spec.js`.
- Doku: CLAUDE.md (Wortliste), `fachliches.md`, `datenmodell.md`, `struktur-web-lib.md`, `struktur-web-routes.md`, `struktur-backend.md`, `wording.md` (Tonkarte), `konzepte/README.md`, CHANGELOG, BACKLOG.
- Speicher auf dem Gerät: `tl-plan_remind` (Kontofeld, `storageInfo.js`, Import in `+layout.svelte`); keine Gerätedaten.
- Datenschutz: Mitteilungstexte ohne Gesundheitsangaben, Pausen ohne Grund.

## Gegenprüfung

Ein unabhängiger Prüfer ohne Kenntnis des ersten Durchgangs hat 12 Funde gemeldet.

Behoben:
- Nachholen und Verschieben schlagen nie einen pausierten Tag vor (`moveChoices` mit `why: 'pausiert'`, Go `CatchUpDay.Paused`).
- Trainierte Tage lassen sich nicht pausieren (`trainedDays`, `hasTrained`). „Ausgefallenes pausieren“ beginnt erst nach dem letzten trainierten Tag. Im Kalender sind Tage mit Einheit gesperrt und heißen „trainiert“.
- „Länger nicht da?“ kommt nur, wenn seit mindestens 7 Tagen keine Einheit war und dabei mindestens 2 Kraft-Termine ausgefallen sind (Konzept Abschnitt 4).
- „Jeden X“ im Tag-Sheet und „Plan aktualisieren“ (nur Bonus/Soll) behalten `ahead` und `once`.
- Scheitert das Ziehen in der Wochenleiste (etwa ohne Netz), zeigt die Seite „Wochenplan nicht gespeichert …“ an (`onfail`).
- „Nächste Woche planen“ öffnet auch am Montag die nächste Woche.
- Datenschutz Fassung 18 (20. 12. 2026): nennt die Erinnerung „Woche planen“ und die tagesgenauen Pausen mit Abzügen; `tl-progress` und die Kategorie „Trainings“ ebenso. `POLICY_VERSION` ist in JS und Go erhöht, deshalb fragt die App einmal nach.
- Über der Grenze von 8 vorgeplanten Wochen bleibt immer die neueste Änderung; weg fällt die fernste andere Woche.
- Ritual mitten in der laufenden Woche: Ziel ist nur ein Tag ab heute.
- Wochenrückblick: Bleibt nach Abzug der Pause kein Soll, ist die Woche eine „Pause-Woche“ (JS und Go).
- Doku: `fachliches.md` (Zeitbudget je Woche), Konzept (`/plan/woche`, kein `ahead[].time`), Kurzfassung der Erinnerung bei ausgeschaltetem Rückblick („So um 19:00“), Datumsform der Ritual-Zeilen „Mo., 21.12.“.

Bewusst offen:
- Die eigene Variante „🗓️ Pause endet Sonntag“ für die letzte Pausenwoche (Konzept Abschnitt 6) ist nicht gebaut. Wie bisher kommt „🏋️ Morgen geht's weiter“ am letzten Pausentag. Steht im Backlog.
- Zwei Geräte, die gleichzeitig verschiedene Pausen mit überlappenden Tagen anlegen, ergeben beim Zusammenführen beide Einträge. Die Abzüge zählen dann doppelt, das Soll fällt aber nie unter 0. Das ist selten und steht im Backlog.
- Langes Halten in WKWebView wird erst am Gerät geprüft (iOS-Zeile oben).
