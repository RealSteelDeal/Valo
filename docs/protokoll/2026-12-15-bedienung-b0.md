# Bedienung B0 „Fundament“ (15. 12. 2026)

Auftrag: Bauauftrag Bedienung, Paket B0 (`/home/user/bundle/BAUAUFTRAG.md`). Grundlage: Muster M-01–M-14 und Einträge aus `bericht2/data.json`, Zuordnung `bauplan-zuordnung.json` (B0: 24 Einträge). Eigener Branch `bau-b0`, kein Push. Bereichsumbauten (Einheit, Start/Plan, Verlauf/Körper, Einstellungen) gehören zu B1–B4.

## Abdeckung

- **Einträge:** 24 von 24 bearbeitet: 14 gebaut bzw. angepasst, 10 geprüft und unverändert („bleibt“).
- **Muster:** 11 von 14 als Baustein bzw. zentrale Logik gebaut (M-01, M-03, M-05, M-06, M-07, M-08, M-09, M-11, M-12, M-13, M-14, dazu G08 Mischregel C); M-10 erfüllt (nur Satzzeichen in L-T74, keine neue Fassung nötig); M-02 und M-04 nicht gebaut (Einheit, B1).

## Muster

| Muster | Stand | Wo |
| --- | --- | --- |
| M-01 Rückgängig nach Uhrzeit | gebaut, Einheit umgestellt | `undoClock.js`, `toast.svelte.js`, `UndoToast.svelte`; `einheit/+page.svelte` nutzt `toaster()`. 30 s für Sätze (`UNDO_SET_MS`) schaltet B1 |
| M-02 Zustand nach Pausen-/Timer-Ende | nicht gebaut | Einheit-Umbau B1; `sinceText` liegt bereit |
| M-03 Info-Symbol | gebaut | `InfoButton.svelte` (Titel, „Warum:“/„Info:“, eine Blase, Tipp daneben schließt), `WhyContent.svelte` |
| M-04 Beenden-Sheet | teilweise | nur Knopfnamen („Einheit beenden“, „Einheit verwerfen“, M-14); drei Zustände B1 |
| M-05 Kopf von Sheets | gebaut, Fuß-„Schließen“ überall entfernt | `BottomSheet.svelte` (×, Zurück/Abbrechen, `dirty` → „Änderungen verwerfen?“ im selben Sheet), `gesture.js` |
| M-06 Ohne Netz | gebaut, in PasswordSheet genutzt | `words.js` `netOnly`, `NetOnly.svelte`, `net.svelte.js` |
| M-07 Vorrang | gebaut | `undoClock.js` `admit` (in der Einheit aktiv), `priority.js` `startHints`/`bottomBars` (Start B2) |
| M-08 Gewichtsbezug | Wörter gebaut | `words.js` `LOAD_REF_UNIT` (Anzeige B1) |
| M-09 Wörter für „nicht machen“ | Wörter gebaut | `words.js` (Umstellung „Überspringen“ in B1/B2) |
| M-10 Datenschutztexte | erfüllt | L-T74 nur Satzzeichen; `privacy.js` unverändert |
| M-11 Kein zweiter Start | Logik gebaut | `liveGate.js` (3 h (G)); Start/Tag-Sheet B2, `s.touched` B1 |
| M-12 Auffällige Sätze | Logik gebaut | `suspicious.js` (Schwellen (G)); Einheit B1 |
| M-13 Routinenname | gebaut | `routineName.js`; `today.js` umgestellt |
| M-14 Knopf sagt die Handlung | umgestellt | alle „Ja, …“-Knöpfe (ControlSheet, Bearbeiten, Plan, Aktivität, Fotos, Körper); einzige Ausnahme „Ja, ist geklärt“ (Antwort auf eine Frage, keine Rückfrage) |
| G08 Mischregel C | Logik gebaut | `fieldCheck.js` (Körper/Aktivität B3) |

## Einträge

| Eintrag | Ergebnis | Änderung |
| --- | --- | --- |
| L-T00 Info-Symbol | gebaut | siehe M-03; Blase 14 px mit Titel |
| L-T01 Aufwärmen | bleibt | `suggest.js` „Puls langsam hochfahren, locker bleiben.“ geprüft |
| L-T02 Schulter-Vorbereitung | bleibt | `suggest.js` und Hinweise der Vorlagen geprüft |
| L-T05 Kraft Einzelübung | bleibt | Hinweis „Langsam, oben nicht ins Hohlkreuz“ geprüft |
| L-T06 Ausdauer | angepasst (Mock) | App-Text kommt schon aus `1798473600_texts_wortliste.js`; der E2E-Mock lädt die Migration jetzt (`seed.js`), zeigt also „Locker: …“ wie live |
| L-T08 Menü Beinpresse | bleibt | „Knie in Linie mit den Füßen“ geprüft |
| L-T09 Statt Beinpresse | bleibt | `ExercisePicker` geprüft |
| L-T10 Seit 5 Einheiten gleich | gebaut | `tips.js`: Satz mit Zielwert „Erst in allen Sätzen n Wdh schaffen, dann 2–10 % mehr. …“, Kurzfassung in der Zeile, Datum ohne Jahr, Hinweis auf Schlaf als eigener Satz |
| L-T11 Hilfe zur Übung | gebaut | Hinweis „Allgemeines Trainingswissen, nicht fachlich geprüft. Im Zweifel mit dem Behandlungsteam klären.“; eigenes × entfernt (BottomSheet) |
| L-T12 Aufwärmen-Sheet | gebaut | neue Migration `1798646400_texts_help_punct.js` (Gedankenstrich → Komma, nur bei unverändertem Text, `down` ebenso) |
| L-T22 Wenig Zeit? | gebaut | Titel „Wie viel Zeit hast du?“; Einstiegsknopf „Kürzer“ gehört zu B2 |
| L-T31 Teilen | gebaut | „Ohne Puls, Körperdaten und Profil.“ + Info „Wo entsteht das Bild?“ |
| L-T32 Weniger Sätze | gebaut | Quelle `soll_missed` nur [35], ohne (G) |
| L-T33 Meilensteine | bleibt | geprüft |
| L-T35 Rumpf-Befund | bleibt (Teil) | Grundlage „Von der App festgelegt, ohne Studie“ bleibt; neuer Titel folgt L-S11 in B2 |
| L-T37 Monatsaufgabe | gebaut | Hinweise mit Zahlen aus dem Plan (`monthNumbers`, `taskHint`), Info „Woher kommen die Zahlen?“ |
| L-T43 Melden | gebaut | „Geht nur an den Betreiber, ohne Daten zu Einheiten, Körper und Gesundheit.“ |
| L-T53 Passwort ändern | gebaut | Satz zum Hochladen nur, wenn etwas wartet; ohne Netz `netOnly` |
| L-T56 Über die App | gebaut | Satz zum Hilfetext sichtbar, Quellen im Aufklapper „Quellen“ |
| L-T57 Lizenzen | bleibt | geprüft |
| L-T61 Konto löschen | bleibt | geprüft; Fuß-„Abbrechen“ wird in B4 zum Kopf |
| L-T64 Registrieren | gebaut | „Code aus deiner Einladung eingeben.“ |
| L-T74 Einwilligung Angebot | gebaut | Gedankenstrich entfernt („Erst ein Häkchen setzen oder „Nicht jetzt“.“); nur Satzzeichen, keine neue Fassung (M-10) |
| L-T82 Ansichten ohne Fließtext | bleibt | geprüft |

## Nicht gebaut (Grund)

- M-02, M-04 (Zustände), Satz-Frist 30 s, verdächtiger Satz in der Einheit, Gewichtsbezug in der Anzeige: Einheit-Umbau (B1).
- Vorrang auf Start, laufende Einheit sperrt Start, „Kürzer“, L-S11 Rumpf-Titel: Start/Plan (B2).
- Feldprüfung in Körper/Aktivität, `format.js` in Verlauf: B3.
- Übrige Sheets mit Fuß-„Abbrechen“ und Rückfragen mit `dirty`: B4.
- Wortliste in `CLAUDE.md`: nicht geändert (Konfigurationsdatei); Ergänzung steht in `docs/referenz/fachliches.md` und muss in `CLAUDE.md` nachgetragen werden.

## Folgenprüfung

- × in jedem Sheet (außer `ConfirmSheet`): Sheets mit Fuß-„Abbrechen“ haben bis B1–B4 zwei Ausgänge; alle Fuß-„Schließen“ entfernt (PlateSheet, ReportSheet, StreakSheet, Overview/More/Control der Einheit, Verlauf- und Gurt-Sheet der Einheit), `YearSheet` letzte Tippzone heißt „Rückblick schließen“ (kein Doppelname).
- Info-Blase: Schließen beim Tipp daneben ändert Abläufe, die eine Blase offen ließen (Studio „Steigern auf“, Körper „Ziel festlegen“); Specs angepasst.
- Rückgängig: Restzeit-Balken startet mit der Restzeit (`--undo-delay`), reduzierte Bewegung unverändert (`motion.test.js`).
- Knopfnamen: Mock, Unit- und rund 20 E2E-Specs nachgezogen; `tests/inventar` (nicht im E2E-Verzeichnis) nennt noch alte Namen.
- Mock-Daten: `seed.js` lädt jetzt auch die Text-Migrationen (Folge: Hinweistexte im Mock wie live).
- Tests: `muster.test.js` (13), `muster.spec.js` (3).

## Testergebnis

- `npm run lint`, `npm run check` (0 Fehler, 0 Warnungen), `npm run build`: grün; `go vet ./... && go test ./...`: grün.
- `npm run test:unit`: 1433 bestanden, 1 Fehler `planSync: ohne Einheit hier wird die laufende des anderen Geräts übernommen` – scheitert genauso ohne B0 (vorher geprüft).
- E2E Chromium, voller Lauf (692): 690 bestanden. `push.spec.js` erwartet Port 4173 im `origin` (lokale Konfiguration auf Port 4301, kein Fehler der App); `intro.spec.js` (Zeitabstände der Ladeschritte) scheiterte unter Last mit 4 Workern, allein 5 von 5 grün.

iOS: alles Web (WKWebView), keine nativen Teile; `visibilitychange` feuert in WKWebView beim Wechsel in den Hintergrund, die Frist nach Uhrzeit ist daher auch in der App richtig; × und Blasen ohne Hover.
