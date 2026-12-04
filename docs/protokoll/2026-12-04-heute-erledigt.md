# 2026-12-04 · Heute erledigt (vorgezogener Teil von E3)

Paket „Einfach & Onboarding“, Konzept `docs/konzepte/einfach-onboarding.md` Abschnitt 3.1 (Zeile „Heute-Karte nach erledigter Einheit“) und Abschnitt 5 Zeile E3, nur der Teil „Zustand erledigt“. Auf Wunsch vor E1 und E2 ausgerollt; E3 trägt im Konzept den Vermerk, damit es nicht doppelt gebaut wird.

## Inhalt
- **Neues Modul `web/src/lib/today.js`** (rein bis auf Importe): `entriesOn` (Einheiten am Kalendertag in Ortszeit), `dayKind`, `weekDays` (Wochenkalender, vorher Inline-Code der Startseite), `todayPlan({ entries, plan, list, now })` → `{ slots, next, done }`, `doneParts`/`doneLine`, `entryHref`. Kalender und Heute-Karte lesen dieselben Einträge aus `buildEntries` (Server + Outbox) über dieselbe Tagesfunktion.
- **Startseite:** Ist die heute geplante Einheit schon gespeichert, steht statt „Heute · 16:00“ mit „Starten“ die Karte „Heute erledigt“ (`.today-done`): Haken (`OkText`), Name, „62 min · Sätze 14/14 · Zone 2 20 min“ (Teile brechen nicht in sich um), bei wartenden Einheiten „noch nicht hochgeladen“, die Zeile führt zur Einheit (wartend `/einheiten/bearbeiten?pending=…`, sonst `?id=…`). Darunter „Nochmal starten“ als Outline-Knopf mit Timer-Knopf („Wenig Zeit?“); „Weitere Routinen“ bleibt darunter.
- **Mehrere Plan-Einträge am Tag** (Altdaten, „+1“): erledigte oben in der Karte, der nächste offene Eintrag darunter als gewohnte Heute-Karte mit „Starten“.
- **Laufende Einheit:** zählt nie als erledigt. Läuft gerade die heutige Routine, zeigt die Heute-Karte statt des gesperrten „Andere Einheit läuft“ einen Outline-Link „Weiter“ (bzw. „Abschließen“) nach /einheit; „Laufende Einheit fortsetzen“ oben bleibt die Hauptaktion. Während einer laufenden Einheit kein „Nochmal starten“.
- **Kein Rücksprung nach dem Upload:** Die Outbox merkt hochgeladene Einträge in `tl-outbox-done` (höchstens 10, 2 Tage, Kontodaten). `recentUploads(list, statsAt)` liefert die, die der Auswertungsstand noch nicht kennen kann (hochgeladen nach `tl-stats.at`); `buildEntries` zählt sie wie Server-Einheiten (Server-ID, ohne „wartet“). Vorher fiel eine eben hochgeladene Einheit auf der Startseite aus Kalender und Woche, bis `loadStatsData` zurück war – mit der neuen Karte wäre „erledigt“ kurz auf „Starten“ zurückgesprungen.
- Konzept: Vermerk in 3.1 und in Zeile E3. CLAUDE.md: `today.js`, Outbox-Absatz, Startseite, Unit-/E2E-Liste.

## Entscheidungen
- **Erkennung (G):** Jeder Plan-Eintrag des Tags bekommt höchstens eine Einheit desselben Kalendertags (Ortszeit, Start der Einheit): zuerst eine der geplanten Routine (`template`), dann eine gleicher Art („zählt als“ der Routine, sonst Art des Eintrags). Grund: Wer statt A die Routine B trainiert, hat den Krafttag trotzdem erledigt; eine Ausdauer-Einheit erledigt keinen Krafttag. Bonus-Einträge werden gleich behandelt (Auftrag).
- **Start entscheidet den Tag:** Eine um 23:50 begonnene Einheit gehört zum Vortag – wie im Kalender, in `weekSummary` und in den Mitteilungen.
- **Nur gespeicherte Einheiten** (Server, Outbox, gerade hochgeladen); die laufende nie, auch nicht nach „Training beenden“ vor dem Speichern.
- **Kurzzeile wie in den Listen** („Sätze 14/14“ statt „14/14 Sätze“ aus dem Konzept-Beispiel): gleiche `summaryParts` wie Startseite „Letzte Einheiten“ und /einheiten, nur Arbeitssätze. Dauer 0 als „< 1 min“ (wie Konzept 3.2 für die Zusammenfassung).
- **„Nochmal starten“ statt eines Texts „Trotzdem noch eine Einheit?“:** Wortlaut aus dem Konzept (3.1); Outline, damit die Karte keine zweite Hauptaktion trägt. Angeboten wird die Routine des erledigten Eintrags (sonst die der Einheit); sie fehlt dafür unter „Weitere Routinen“, damit sie nicht doppelt steht.
- **Keine Hervorhebungskarte (`tl-hero`) für „erledigt“:** Musterbuch „höchstens eine Hero-Karte“; ohne offene Aufgabe gibt es keine Hauptaktion. Bausteine aus R1/R2: `SectionTitle`, shadcn-Karte, `KindIcon`, `OkText`, `Badge`, Knopf-Varianten; Farben nur über Tokens (`--success-ink` für die Überzeile).
- **Brücke über `tl-outbox-done` statt eines Eingriffs in den `tl-stats`-Cache:** Der Cache bleibt der reine Serverstand; die Brücke gilt nur, bis ein neuerer Stand geladen ist (danach gilt der Server allein, auch für spätere Änderungen oder Löschungen).
- Ohne Plan-Eintrag für heute keine Heute-Karte, auch wenn trainiert wurde (wie bisher; der Kalender zeigt den Tag).

## Alte Clients
Keine Daten- oder Schemaänderung, kein neues Kontofeld. `tl-outbox-done` ist ein lokaler Schlüssel (Kontodaten, beim Kontowechsel gelöscht wie alle `tl-*` außer `DEVICE_KEYS`); ältere App-Stände kennen ihn nicht und brauchen ihn nicht. Alte Outbox-Einträge und laufende Einheiten älterer Stände (ohne `plan`) funktionieren: Erkennung über `kind`, laufende über `tplKey`.

## Prüfung
Selbstprüfung des eigenen Diffs (`git diff origin/main...HEAD`) wie ein strenger Reviewer; unabhängige Code-/Design-Review folgt nach dem Release.
- Grenzfälle: Mitternacht und Zeitzone (UTC-Zeitstempel und PocketBase-Format mit Leerzeichen), zwei Plan-Einträge (Kraft + Bonus-Ausdauer, zwei Krafttage), Eintrag ohne Routine, andere Art, gestern, laufende Einheit, Aufwärm- und Drop-Sätze in der Satzzahl.
- Offline: wartende Einheit zählt, Badge „noch nicht hochgeladen“, Link auf den Outbox-Eintrag; nach dem Upload bleibt die Karte „erledigt“, obwohl der Auswertungsstand noch lädt (Gegenprobe: ohne Brücke schlägt der E2E-Test fehl).
- Gefunden und behoben: Kurzzeile brach bei 360 px in „Zone 2 20 / min“ um (jetzt je Teil `nowrap`); Login-/Start-Helfer der E2E-Tests nahmen an, dass „Ganzkörper · Krafttag starten“ immer sichtbar ist – an Plantagen mit schon gespeicherter Einheit steht dort jetzt „nochmal starten“ (Helfer akzeptieren beides, keine Prüfung abgeschwächt).
- Sichtprüfung mit Playwright (vite preview, Port 4278) bei 390 und 360 px, hell und dunkel: Server-Einheit, wartende Outbox-Einheit, zwei Plan-Einträge (erledigt + offener Bonus). Kein horizontaler Scroll, Ziele ≥ 44 px, Überzeile in `--success-ink`.

## Tests
- Unit 606/606 (neu `today.test.js` mit 12 Tests: heute erledigt, gestern, andere Routine/andere Art, nur in der Outbox, laufende Einheit, Zeitzone Europe/Vienna, Mitternacht, mehrere Einträge und Bonus, Eintrag ohne Routine, Kalender aus derselben Quelle, Kurzzeile/Link, Brücke nach dem Upload).
- Build ok.
- E2E (Port 4178, 4 Worker): 262 Tests, 260 grün im Gesamtlauf; `tips.spec.js` „Startseite: Schulter-Tipp …“ lief dort in eine Zeitüberschreitung beim Einstellungs-Schalter (Last), allein zweimal wiederholt grün; 1 rot nur wegen des Ports (`push.spec.js` „Aktivieren, Test senden, Ausschalten“ erwartet den Ursprung 127.0.0.1:4173, auf `main` hier ebenso rot, läuft in der CI). Neu `heute.spec.js` mit 6 Tests (Server-Einheit hell/dunkel, Outbox-Einheit mit Upload hell/dunkel, je 390/360 px; andere Art und gestern; laufende Einheit → „Weiter“).

## Offen
Keine.
