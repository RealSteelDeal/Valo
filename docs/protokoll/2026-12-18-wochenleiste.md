# Wochenleiste Start und Plan, 18. 12. 2026

Anlass: Lukas (18. 12.): „Hier haben wir eine abweichende Darstellung, warum?“ (Start und Plan) und „Ist dieser Hinweis notwendig?“ zum Satz „Noch offen: 1× Kraft und 18 min Ausdauer (zügig zählt doppelt).“

## Ursache

Zwei getrennte Bausteine: der Kalender der Wochenkarte auf Start (`+page.svelte`, Variante C) und die Leiste im Plan (`WeekPlan.svelte`, Refresh 8. 12., G15 Variante A am 15. 12.). G15 sollte „wie der Kalender auf Start“ aussehen, bekam aber eigenes CSS. Widersprüche: gestrichelt = geplant (Start) bzw. frei (Plan); erledigt in der Farbe der Art (Start) bzw. grün (Plan); Datum im Kreis (Start) bzw. Symbol und Uhrzeit (Plan).

## Entscheidung

Bilder (Projektdateien `bedienung-2026-12-18/woche/`): heute, neu A (überall mit Uhrzeit), neu B (Start ohne Uhrzeit). Lukas wählte A.

## Umsetzung

- `WeekStrip.svelte` für beide Seiten; WeekPlan nur noch Hülle mit Tag-Sheet. `KindIcon` Größe `xs` entfällt (nur die alte Leiste nutzte sie).
- Start: `weekStatus` ohne `fallback` (kein „Noch offen“; Serie und Pause bleiben), „(zügig zählt doppelt)“ aus dem Satz „Kraft-Soll geschafft …“ entfernt; Info-Knopf „Info: zügig zählt doppelt“ mit Blase an „Ausdauer …“, nur bei Zuschlag. Der Verlauf blendete „Noch offen“ schon vorher aus.

## Folgenprüfung

- Tests: `bausteine.test.js` (Tönung, gestrichelt nur bei geplant, Haken), `quick.test.js` (`weekStatus`), E2E-Selektoren `.dday` → `.dbtn` (sheets, wochenplan, ui, routine, suggest, plancheck, ganzkoerper), „frei“ unter dem Kreis entfällt (`wochenplan.spec`), Datum steht über dem Kreis (`aktivitaet.spec`), kein Satz ohne Serie (`heute.spec`); neu: Start und Plan gleich (`wochenplan.spec`), Info-Knopf zügig (`zuegig.spec`).
- Bildschirmnamen unverändert je Seite (Start nennt „erledigt“/„geplant“, Plan Routine, Uhrzeit, Soll/Bonus).
- Touch-Ziele: ganze Spalte ist der Knopf, auf Start bis in den Kartenrand (≥ 44 px bei 360 px, `ui.spec`).
- Kein neuer Speicher, keine Daten, keine Datenschutz-Fassung.
- Doku: `struktur-web-lib.md`, `struktur-web-routes.md`, `CHANGELOG.md`.

## Gegenprüfung

Unabhängiger Prüfer: 10 Funde, behoben bzw. vermerkt.

- Die Zahl „Ausdauer …“ rollt beim Moment „Ausdauer-Soll erreicht“ (`countUp`) und hätte den Info-Knopf gelöscht: rollt jetzt nur in `.num`.
- Zustand aus dem Termin (`stripState`): durch eine sonstige Aktivität erledigter Termin heißt auch am Namen „erledigt“ und läuft in der Wochen-Feier mit (`data-state='done'`); eine Einheit der anderen Art an einem Tag mit offenem Termin verdeckt den Termin nicht mehr, sondern steht als kleiner Haken daneben (Name „…, Ausdauer erledigt“, Start und Plan). Unit-Test `stripState`.
- `weekStatus` ohne `fallback` (kein Aufrufer mehr); Blase als `div.tl-bubble` wie dokumentiert; Abstand Kreis → Uhrzeit 8 px (Art-Punkt berührt die Uhrzeit nicht), Pfeil `right: -5px`.
- Doku: alte Kalender- und Satzbeschreibung in `struktur-web-routes.md` ersetzt, `ausdauer-anstrengend.md` nachgezogen, BACKLOG.
- Vermerkt, nicht gebaut: Legende ohne „schon erledigt“ und ohne Marke der anderen Art (Backlog).

iOS: reine Web-Oberfläche im gleichen Build, nichts Natives.
