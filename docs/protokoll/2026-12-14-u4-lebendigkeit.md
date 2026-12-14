# UX-Prüfung, Paket U4 Lebendigkeit (14. 12. 2026)

Grundlage: Mängelliste der Prüfung „KI-Slop“ (Protokoll `2026-12-14-ux-pruefung.md`), Gruppe T6 „Statisch: Rückmeldung, Übergänge, Kontext“. Geprüft gegen `docs/pruefkatalog.md` (C2 Übergänge, C4 Erfolgsmomente, C6 Kontext, A1/A3/A4/A6/A7 Klarheit und Dubletten, B Texte, G Barrierefreiheit).

## Inventar (12 Funde in T6, 12 von 12 bearbeitet)

| Fund | Stelle | Ergebnis |
| --- | --- | --- |
| K40 | Onboarding: Schrittwechsel, Balken | Inhalt gleitet 10 px aus der Richtung des Wechsels (200 ms, `--ease-out`), Balken füllt sich über `transform`; reduziert ohne Bewegung |
| G-W7, K6 | Onboarding: zwei Zählungen | eine Zählung „Etappe n von N · Etappe“, Balken in Abschnitten je Etappe (`stageProgress`), Willkommen zählt dieselben Etappen (`stagesIn`); „Später einrichten“ statt „Später“ (Neustart: „Abbrechen“) |
| G-W6 | Onboarding: Rückgängig des vorigen Schritts über „Dein Plan“ | `go()` leert den Hinweis; „Wochenplan zurückgenommen …“ (A32) erscheint nach dem Wechsel |
| K42 | Onboarding „Dein Plan steht“ | „Routinen und Wochenplan angelegt: 2× Kraft pro Woche, dazu 1× Ausdauer als Bonus. Heute ist … dran.“ |
| G-W10 | Zusammenfassung: Wochenkarte | `weekCardOf` über `weekDays` wie Start: Datum, geplant gestrichelt nach Art, Ruhetage, Tage vor der Kontoerstellung, Punkt für sonstige Aktivitäten, `aria-label` wie Start |
| G-W23 | Start am Abend | ab 2 h nach der Planzeit (G) „Heute · geplant 16:00“ und „Schaffst du es heute noch? Sonst …“ (`lateToday`); „morgen auf einen anderen Tag legen“ nur, wenn Start es morgen wirklich anbietet (`catchUp`) |
| S29 | Start: Legende, leerer Ring | Legende nur ohne Einheit vor dieser Woche; Ring nur mit Wert dieser Woche oder Serie |
| V45 | Körper: Zwischenziel | „Zwischenziel 80 kg erreicht – noch 1,7 kg bis 78 kg.“, Ring-Karte (ohne Ring die Zeile) leuchtet einmal als Moment `meilenstein` (Schalter „Erfolge zeigen“) |
| V7 | Verlauf: Serie ohne Serie | „Diese Woche“ zuerst, die Serie darunter mit „Schaffst du diese Woche 2× Kraft, startet deine Serie.“ |
| G-W15 | Alte Einheit öffnet sofort das Formular | Leseansicht „Einheit“ mit Hauptaktion „Bearbeiten“; Puls holen/entfernen erst im Formular; Datum in der Unterzeile des Formulars (V48) |
| E16 | Erste Übung ohne Einstiegshilfe | schon in U2 erledigt (`lastLabel` „Erstes Mal: … für 12–15 Wdh wählen“) |
| V8 (Teil) | Ring „jetzt“ doppelt | nicht Teil von U4, bleibt in U5 (Dubletten) |

Nicht geprüft: echtes iPhone und WebKit (nur CI), Haptik, Anmutung der Bewegung am Gerät.

## Folgenprüfung

- `progressOf` entfernt, `STAGES` entfernt (keine weiteren Nutzer); Unit-Test `onboarding.test.js` auf `stageProgress`/`stagesIn`.
- E2E: „Schritt 1 von 6“, „Später“, Kicker-Prüfung (`ui.spec.js`), Standardplan-Text, Wochenkarte (`erfolge.spec.js`), Zwischenziel-Text, zwei Tests mit fester Planzeit am Morgen (jetzt 23:30/23:59, sonst je nach Uhrzeit „geplant“). Alle Tests, die eine gespeicherte Einheit bearbeiten, klicken erst „Bearbeiten“ (Helfer `startEditing` in `mock-api.js`, 12 Specs).
- Neue Tests: `lateToday` (Unit), Leseansicht (`edit.spec.js`), Abend auf Start und Legende/Ring (`heute.spec.js`), Serie ohne Serie (`erfolge.spec.js`).
- Doku: `struktur-web-routes.md` (Onboarding, Start, Körper, Verlauf, Bearbeiten), `struktur-web-lib.md` (onboarding.js, today.js, SessionSummary), `fachliches.md` (Zwischenziel-Text), Konzept Onboarding (Revision vermerkt).
- Weitere Stellen mit demselben Muster: Links auf `/einheiten/bearbeiten?id=` (Einheiten-Liste, Start „Erledigt“) führen alle auf dieselbe Seite und bekommen die Leseansicht; keine weiteren Fundstellen.

## Gegenprüfung (Subagent ohne Kenntnis des ersten Durchgangs)

Geprüft: der ganze Diff (19 Dateien) samt Umfeld (today.js, onboarding.js, motion.js, app.css, Start-Kalender, Bearbeiten, Mock). Gefunden 2 × P1, 6 × P2, 9 × P3.

- Behoben: alle E2E-Tests vor der Leseansicht (P1); Hinweis „Wochenplan zurückgenommen“ wurde gleich wieder geleert (P1); „Abbrechen“ statt „Später einrichten“ beim Neustart; Fokus nach „Bearbeiten“ auf den Titel; Datum nicht doppelt; Puls holen/entfernen nicht in der Leseansicht; Test der Leseansicht; Doku; Glühen auch ohne Ring; „erreicht“ statt „geschafft“ (Wortgleichheit auf der Seite); kein Doppelpunkt ohne Planzeile; Abendsatz ohne „Noch drin?“; Wochenkarte mit Punkt und `aria-label` wie Start; Tests für Legende und Serie; Ausdauer ohne Minuten „Dauer keine Angabe“.
- Bewusst so: „Ersetzen“ beim Puls-Import bleibt auch in der Leseansicht (eine offene Frage, die von außen kommt); Zwischenziel ohne Prinzip-12-Prüfung, weil Körperdaten keinen Schulterwert haben; kein Weg zurück zur Leseansicht außer Verlassen (wie andere Formulare).

iOS: nur Web-Code, gleicher Build in der iPhone-App; Bewegung über CSS mit reduziertem Zweig, keine nativen Teile.
