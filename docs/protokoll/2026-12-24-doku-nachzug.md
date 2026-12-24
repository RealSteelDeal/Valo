# Doku nachgezogen, 24. 12. 2026

Anlass: Lukas fragte am 24. 12. 2026, ob Backlog, README, Protokolle und Dokumentation am neuesten Stand sind. Die Prüfung gegen `main` (Stand #240) fand acht veraltete Stellen; Lukas: Ja zum Nachziehen, die Fließtexte vom 24. 12. dabei mitlesen.

## Umfang

Nur Doku. Kein Code, kein Test, keine Migration geändert.

## Die acht Stellen

1. BACKLOG „Erstaufruf verkleinern“: 420,6 kB am 24. 12. (im Sammel-Release 421,6), Budget 425.
2. `struktur-backend.md`: 63 Migrationen (neu `1798992401_batch_body_size.js`).
3. `struktur-tests-und-rest.md`: `statsFresh.test.js`, `pbFilter.test.js`, `pruefung-p1.spec.js` eingetragen.
4. `struktur-web-lib.md`: `csvBlob` und der Weg über `saveFile`.
5. Kopfzeilen auf 24. 12.: BACKLOG, README, `docs/README.md`, Konzept-Index.
6. README „Stand“: Bereit fürs Studio, Kraft von Anfang bis heute, Dauer lernt mit.
7. CHANGELOG: PR-Nummern für alle Zeilen seit 23. 12. (Prüfkatalog J5).
8. Prüfkatalog: Abschnitt „S Server und Betrieb“ (S1–S8) aus der Prüfung Server.

## Fließtexte gegengelesen (unabhängig, Subagent)

Der Diff `a21d1cb..main` für `backend`, `web/src/lib` und `web/src/routes` wurde ganz gelesen und jede Text-, Namens- und Zahlenänderung in der Referenz gesucht. 35 Punkte, davon korrigiert:

- Wortlaut: Netz-Sätze („Ändern geht nur mit Netz.“, „Konto löschen geht nur mit Netz.“, „Einwilligen geht nur mit Netz. …“, „Übernehmen“ und „Anlegen geht nur mit Netz.“), Rückfragen („Konto endgültig löschen“, „Einladung widerrufen“ bzw. „Code widerrufen“, „Einschränkung verwerfen“, „Angaben zurücksetzen?“, „Wochenplan anpassen“), „In die Routine übernehmen“, „Routine löschen?“ mit dem Text aus `removeQuestion` (drei Stellen), „Stand vom …“ ohne „Kein Netz ·“, `UNDO_NOTE`, „Kopieren ging nicht. Schreib den Code ab.“
- Verhalten: Hauptaktion bei zwei laufenden Einheiten ist „Einheit von diesem Gerät fortsetzen“; JSON- und CSV-Export speichern über `saveFile`; ID eines hinzugefügten Geräts mit drei Zufallsbuchstaben.
- `CLAUDE.md` „Deployment“: Artefakt `e2e-dauer-<n>`, Vorlagen-Prüfung im Schritt „Grenzen“, 14 Tage Wartezeit bei Dependabot.
- BACKLOG: `/registrieren` in `GUARDED_PATHS` ist erledigt.

Nicht übernommen:
- Zwei erledigte Reste in den BACKLOG-Zeilen „Reste zu Paket E“ (getippte Werte im Stepper) und „Reste zu Paket C“ (eindeutige ID für ein hinzugefügtes Gerät): Diese Zeilen ändert gerade der PR mit den drei Festlegungen; dorthin gemeldet.
- Sieben Lücken ohne falschen Satz (Sheet „Einheit beendet“, „Puls ersetzen“, Teaser „n von 7 Arten an“, `LEAK_HINT`, `photosUnknown`, `cutMin`, Reihenfolge in `removeRoutine`) und drei ungenaue Stellen (Passkey entfernen, „Routine speichern“, Beschriftungen in `RemoveSheet`): im BACKLOG vermerkt.

## Abdeckung

- Mechanisch: jede Datei in `web/src/lib`, `web/src/routes`, `web/tests`, alle Migrationen und Go-Pakete mit vollem Dateinamen in der Referenz; entfernte und neue Exporte seit `a071f85`; Fassung, Budgets, Lighthouse-Grenzen.
- Fließtexte: über gezielte Suche nach altem Wortlaut und Namen, nicht jede Zeile der Referenz einzeln. `wording.md`, `benachrichtigungen.md`, `datenmodell.md` nur gestreift.
- Nicht geprüft: die Live-Instanz; der noch offene PR mit den drei Festlegungen.

iOS: nur Doku, keine Wirkung auf die iPhone-App.
