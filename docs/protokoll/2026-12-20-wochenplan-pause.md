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

Siehe unten (wird nach dem unabhängigen Durchgang ergänzt).
