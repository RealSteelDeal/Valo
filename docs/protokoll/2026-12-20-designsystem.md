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
