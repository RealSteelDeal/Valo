# 20. 12. 2026 – Designsystem vollständig, Funde behoben

Auftrag (Lukas, 20. 12.): alle Ansichten mit Bild und für jeden Baustein eine eigene Karte im Designsystem „Valo“; danach „Ja bitte beheben“ für die Funde dabei.

## Designsystem

- Inventar: 652 Ansichten (649 − 4 Einträge ohne echte Ansicht + 7 fehlende), 114 Bausteine aus `web/src/lib`, `badge`, 8 Muster. Ergebnis: 652 von 652 mit Bild, 123 Karten, 115 davon mit echten Ausschnitten hell und dunkel.
- Werkzeug: `tests/atlas/shot.js` schneidet mit `ATLAS_PARTS=1` gegen `vite dev` jeden sichtbaren Baustein aus (Herkunft über `__svelte_meta`).
- 8 bisher unerreichbare Ansichten im Test nachgestellt (Pulsgurt, Apple Health, Teilen-Blatt, Web Push, Fehlerseite mit Details, Zustände von „Alle Fotos sichern“). Neu ins Inventar kamen 7 Ansichten, u. a. Halte-Timer (bereit, läuft), Aufwärmsatz ändern, Tag verschieben ohne Netz, Kurzbefehl-Anleitung, „Alle Einschränkungen löschen?“ und die Ziel-Info für das Rad.
- Ohne Ausschnitt: 6 der 8 Muster, WhySheet, RunIcon (nichts einzeln Ausschneidbares).

## Funde behoben

- Datum mit führender Null in Bestwerte („Zuerst am“) und „Daten“ (Zeitraum): `fmtDate` in `stats.js` zeigt jetzt „1.12.2026“, das CSV nutzt das private `csvDate`. Der Regex in `einfach.test.js` (B19) übersah `pad(d.getDate())` mit verschachtelten Klammern; jetzt erkannt (geprüft: alter Stand schlägt an).
- Revision eines Befunds: Gemeldet war „Gedankenstrich und ‚bitte‘“ in der Kopier-Meldung des Wiederherstellungscodes. „Bitte“ ist in T4 erlaubt (`wording.md`). Der eigentliche Mangel war die uneinheitliche Bauart der fünf Kopier-Meldungen; jetzt überall „Kopieren ging nicht.“ plus nächster Schritt in der Du-Form (RecoveryCode, HrImportSettings, `invite.js` ×2, PlanShareSheet).
- `docs/referenz/struktur-web-lib.md`: 114 von 114 Bausteinen geprüft, rund 40 Einträge korrigiert, 7 fehlende ergänzt (InviteSettings, CodeSheet, ForgotSheet, WeekRings, OkText, SessionList, ThemePicker).

## Folgenprüfung

- Andere Datumsanzeigen: alle `padStart(2)`/`pad()` in `src` geprüft, nur Schlüssel (ISO, Monatsschlüssel) und Uhrzeiten – keine weiteren Fundstellen.
- Kopier-/Teilen-Meldungen: „Teilen ging nicht. …“ folgt schon derselben Bauart. Tests mit den alten Texten: keine. Neuer Test in `einfach.test.js` prüft jede „Kopieren ging nicht“-Meldung.

## Gegenprüfung (unabhängig)

- Gefunden und behoben: `auswertung.spec.js` erwartete „Zuerst am“ zweistellig (wäre ab einstelligem Tag gescheitert); Fehlerseite „Technische Details“ scheiterte beim Kopieren still; Einladungs-/Reset-Code nannte „Teilen“ auch ohne Teilen-Knopf und verschluckte Teilen-Fehler; Puls-Schlüssel und Plan ließen eine alte Fehlermeldung neben „Kopiert“ stehen; B19-Test kannte `"2-digit"` in doppelten Anführungszeichen nicht; Zahlen in BACKLOG/CHANGELOG/Protokoll angeglichen.
- Offen (keine Regel, für Lukas): Uhrzeiten stehen teils mit („09:05“), teils ohne führende Null („9:05“).

iOS: nur Texte und Datumsformat, gleiches Verhalten in WKWebView.

## Uhrzeiten (Lukas 20. 12., 12:14Z: „immer gleich sein mit 09:05“)

- Revision L-T17/L-T83 („Uhrzeit ohne führende Null“ in „Als Nächstes“), vorher genannt. 8 Stellen umgestellt (banner.js, liveMerge.js, einheit clockText, SessionList, bearbeiten, editDraft, weighRemind, today.js), dazu Plan teilen (Gegenprüfung). Server-Texte waren schon zweistellig (Eingaben `HH:MM` geprüft).
- Tests: L-T17, deleteWait, weighRemind, planShare, push.spec angepasst; neue Prüfung in `einfach.test.js`; lockere Muster `\d{1,2}` in 6 Specs auf `\d\d` geschärft. CLAUDE.md und Prüfkatalog B7 nennen die Regel.
- Gegenprüfung: Plan teilen übernahm „7:30“ ungeändert, 6 Kommentare veraltet, Tests zu locker; eingearbeitet.

## Auffälligkeiten aus der Landkarte (Lukas 20. 12., 13:51Z: „Ja bitte“)

Inventar: 4 gemeldete Stellen, je hell und dunkel bei 390 × 844 nachgestellt. Geprüft gegen den Prüfkatalog (P1, A9, D4, D6, E4, E6, F4).

- Katalog, eigene Übung ohne Bild: Platzhalter war das Symbol der Bewegung, für „Ziehen senkrecht“ ein Pfeil nach unten, für Drücken Pfeile nach oben bzw. zur Seite. Ein Pfeil im Kasten wirkt wie ein Knopf (P1). Jetzt Drücken = Hantel, Ziehen = Griff (`patternIcons.js`), gilt in Katalog-Vorschau und Anleitung gleich (A9). Test in `media.test.js`.
- Einstellungen, Gruppenbeschriftung unter dem Kopf: die Mini-Titelleiste ist bewusst Milchglas (`--glass` mit Unschärfe, Tiefe 3, Lukas 18. 12.). Kein Mangel, unverändert.
- „Kein Netz“ verdeckt Inhalt: beim Scrollen liegt die Leiste wie die Tab-Leiste über dem Inhalt (gewollt). Am Seitenende hält `.space` in `AppBanner.svelte` (Höhe des Stapels + 16 px) den Inhalt frei, auch bei drei Leisten. Kein Mangel. Revision: eine erste Korrektur (`--banner-lift` im Seitenrand von `body`) hat die Gegenprüfung als doppelten Platz erkannt (bis 201 px Leerraum); zurückgenommen. Mein Nachweis davor war ein Zeitfehler im Test (gescrollt, bevor die Seite fertig war). Geblieben ist ein E2E-Schutz in `einheit-c1.spec.js` (L-S20): Einstellungen und Körper mit drei Leisten, Ende über dem Stapel.
- Trainingsprofil „Noch offen“ + „geändert“: Widerspruch mit L-Z03 (Teaser zeigt den gespeicherten Stand). Vor der Änderung als Karte an Lukas, Bilder in den Projektdateien `trainingsprofil-geaendert-2026-12-20/`. Lukas wählte A (16:48Z; ein versehentliches B davor nahm er zurück): Teaser zeigen die aktuelle Antwort aus dem Formular (`coachTeasers(form)`), „geändert“ bleibt. Revision von L-Z03 (gilt nur im Trainingsprofil; das Körperprofil speichert Feld für Feld und bleibt beim gespeicherten Stand). `coach.spec.js` angepasst (Erfahrung zeigt sofort „6 Monate bis 2 Jahre“, Ziele schon vor dem Speichern). Gegenprüfung: ein ungültiger Wert (z. B. „9“ bei Kraft-Tagen) wäre roh im Teaser gestanden („9× Kraft“, „NaN× Kraft“); jetzt zeigt der Teaser dort den gespeicherten Wert, „Eingabe prüfen“ steht daneben (Test in `coach.spec.js`). Keine weiteren Fundstellen; Körperprofil bleibt bewusst beim gespeicherten Stand.

Folgenprüfung: andere Pfeil-Symbole in `src` stehen in Knöpfen mit Text, zwischen zwei Werten („vorher → nachher“), vor „Nächstes Mal: …“ in der Zusammenfassung und als Marke „verschoben“ im Wochenstreifen; kein weiterer Platzhalter. Gegenprüfung: „Nächstes Mal“ (600, `--info-ink`, Pfeil) kann wie ein Link wirken, und die Hantel steht jetzt auch für Drücken, sonst für „Kraft“ – beides als Frage an Lukas, nicht geändert.

iOS: nur CSS und Symbole, gleiches Verhalten in WKWebView.
