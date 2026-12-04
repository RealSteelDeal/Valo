# 2026-12-04 · Plan aktualisieren U1: Datenbasis `sessions.plan_trace`

Paket #29 „Plan aktualisieren“, erster PR-Schnitt (Konzept: `docs/konzepte/plan-aktualisieren.md`, Abschnitt 2, 4 und 6).

## Inhalt
- Neue Migration `1797005000_session_plan_trace.js`: JSON-Feld `sessions.plan_trace` (max. 10 kB), mit up/down.
- `plantrace.js` (neu, rein): `routineFingerprint`, `planTrace`, `readPlanTrace`, `traceForUpload`.
- Die Einheit schreibt beim Speichern Routinenstand (`rv`), Zeitbudget (`budget` inkl. `budget.skip`), selbst weggelassene Blöcke (`skip`) und Tausch (`swaps`) im selben Create über die Outbox.
- `stats.js`: `buildEntries` liefert `template`, `setsPlanned`, `prepDone`, `planTrace`.
- Bearbeiten lässt das Feld unverändert (Server und Outbox), nachgetragene Einheiten haben keins.

## Entscheidungen (nach Empfehlung, Nutzer-Freigabe 4. 12. 2026)
- Feld kommt, nur additiv, App-intern; nie CSV, Apple Health, Push oder lokale Mitteilungen.
- `rv` = Fingerabdruck der Routinen-Blöcke vor dem Kürzen, nicht `templates.updated` (ändert sich auch beim Umbenennen, Sortieren, Archivieren).
- Weglassen durch das Zeitbudget getrennt von eigenem Weglassen (`budget.skip` vs. `skip`); Budget eines älteren App-Stands ohne Liste = Herkunft unbekannt, dann kein `skip`.
- Grenzen je Liste 25, IDs 64 Zeichen (G), damit das Feld nie den Upload blockiert.

## Alte Clients
Alte iPhone-App und Outbox-Einträge ohne Feld laden unverändert hoch; laufende Einheiten älterer Stände bekommen `{ v: 1 }` ohne `rv`.

## Prüfung
- Unabhängige Prüfung (Korrektheit/Kompatibilität, Datenschutz/Tests/Doku): 1 Befund (Budget-Weglassen vermischt), behoben. Konzept-Gegenprüfung: `rv` auf Fingerabdruck umgestellt.
- Nebenbei behoben: flakiger Test `health.spec.js` (Überschrift nicht exakt gesucht).

## Tests
Go `go vet` + `go test` grün (u. a. `TestSessionPlanTrace`, `TestPushIgnoresPlanTrace`) · Unit 426/426 · Build ok · E2E 198/198.

## Offen
Keine. Auswertung der Spur folgt in U3 (Signale), Oberfläche in U4.
