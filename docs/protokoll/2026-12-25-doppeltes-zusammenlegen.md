# Größere Umbauten im App-Code, Teil 2: Doppeltes zusammenlegen, ungenutzte Funktionen (25. 12. 2026)

Auftrag: wie Teil 1 ([`2026-12-25-einheit-aufteilen.md`](2026-12-25-einheit-aufteilen.md)). Dieser Teil nimmt aus dem Code-Review die Funde LOG1-05, LOG2-13/14, TEST-12, BAUST-16 (dieselbe Rechnung an mehreren Stellen ausgeschrieben) und TEST-11 b, TEST-20, LOG1-03 (Exporte, die nur Tests nutzen).

Kein Verhalten und kein Aussehen soll sich ändern. Zwei Stellen ändern sich doch, beide sind unten unter „Was sich ändert“ genannt.

## Inventar

| Muster | Fundstellen vorher | jetzt |
| --- | --- | --- |
| Wochentag ab Montag, `(getDay() + 6) % 7` | 12 Dateien (`planRemind`, `schedule`, `cardioJourney`, `pause`, `monthStats`, `monthCalendar`, `RangeCalendar`, `DaySheet`, `today`, `progressField`, Start, Plan) | `weekdayMon(d)` in `dates.js` |
| Montag 0:00 der Woche | `stats.js` und eigene Fassungen daneben | `weekStart(d)` in `dates.js`, `stats.js` gibt ihn weiter |
| Zeit vom Server lesen, `replace(' ', 'T')` oder rohes `new Date(x.started)` | rund 135 Stellen in 40 Dateien | `serverDate(v)` in `dates.js` |
| Zahl mit Komma | `edit.js` (`numIn`), `PlateSheet`, `GearSheet`, `WarmupRow`, `NumStepper`, `activity.js`, `summary.js` (dreimal), `strengthTrend.js`, `MilestoneSheet`, Einheit (`kgIn`, `k`) | `numDe` aus `num.js` |
| Teilen-Bild zeichnen | `ShareSheet` und `PlanShareSheet`, wortgleich | `renderShareImage` in `shareImage.js` |

Exporte ohne Nutzung in der App: 56 Kandidaten vor dem Umbau (Abgleich aller Exporte der `.js`-Dateien in `web/src` gegen alle anderen Dateien dort). Nach dem Umbau und dem Umsetzen auf den Stand des Sammel-Release #253 nachgezählt: 46 Namen ohne direkten Import in einer anderen Datei der App, jeder eingeordnet.

| Entscheidung | Anzahl | Was |
| --- | ---: | --- |
| entfernt samt Test | 12 | `verlaufHref`, `deriveKind`, `planSummary`, `editsLine`, `pauseLabel`, `downloadCsv`, `defaultPair`, `pickPair`, `nextFreeDay`, `summaryKpis`, `isFree`, `isMediaGap` |
| Export weg, Wert bleibt in der Datei | 1 | `DEFAULT_SETUP` |
| bleibt: liest SvelteKit selbst | 3 | `handleError`, `prerender`, `trailingSlash` |
| bleibt: die App erreicht es über `import * as` bzw. `await import()` | 9 | `attachDepth`, `samplesWithin`, `startErrorOf`, `startRecording`, `missingTitle`, `routineMediaUrls`, `saveData`, `warmMedia`, `clearWidget` |
| bleibt: Griff für Tests (Zustand zurücksetzen, Tabelle abfragen) | 8 | `resetVisits`, `resetPersistAsked`, `resetTries`, `clearErrors`, `forgetFileToken`, `b64url`, `entryFor`, `secretUserFields` |
| bleibt: Tabelle oder Wert, den ein Test gegen eine Regel prüft | 11 | `ICON_KEYS`, `LUCIDE_ICONS`, `BOOT`, `LIGHT`, `STRENGTH`, `BELT_STATES`, `QUICK_DEFAULT`, `CONTEXT_KEYS`, `FIXED_KEYS`, `SCOPES`, `YEAR_KEYS` |
| bleibt vorerst: nur Tests rufen sie (dieselbe Klasse wie die zwölf entfernten; Einzeiler über einer genutzten Funktion bzw. eine Regel, die ihr Test festhält; im Backlog) | 8 | `textContrast`, `photoViewOf`, `gearName`, `pausedDay`, `volumeLine`, `sameHint`, `isHidden`, `doneLine` |
| bleibt: neu aus anderen Paketen, nicht meine Entscheidung | 2 | `siblingSrcs`, `widgetSupported` |
| bleibt: Muster-Helfer ohne Nutzung, gehören zum Paket Oberfläche (Backlog) | 5 | `canStart`, `blockedLabel`, `notSaved`, `submitState`, `WORD_SKIP_TODAY` |

Summe der Zeilen „bleibt“: 3 + 9 + 8 + 11 + 8 + 2 + 5 = 46.

Entfernt wurde nur, was weder die App noch eine Regel braucht: Die Funktion hatte einen Test, aber keine Seite rief sie auf, und eine andere Funktion deckt denselben Zweck ab.

## Was sich ändert

- Fehlt der Zeitpunkt einer Einheit ganz, liefert `serverDate` ein ungültiges Datum. Vorher ergab `new Date(null)` den 1. 1. 1970. Der Server liefert `started` immer, und keine Stelle der App schreibt es leer (Gegenprüfung). Käme doch einmal ein leerer Wert an, fiele die Einheit in `buildEntries` (`stats.js`) aus Auswertung und CSV heraus, statt als 1. 1. 1970 mitzuzählen; Listen, die roh aus der Outbox lesen (`SessionList`), zeigten dann „Invalid Date“ statt 1970.
- `serverDate` macht aus dem ersten Leerzeichen immer ein „T“. Texte wie „Sun Dec 20 2026 …“ oder „12/20/2026 18:00“, die rohes `new Date()` vorher las, sind damit ungültig; die App schreibt und der Server liefert kein solches Format. Umgekehrt nehmen Helfer, die vorher nur Text lasen, jetzt auch Zahl und Datum an.
- Der Dateiname des Teilen-Bilds entsteht vor dem Zeichnen statt danach (anders nur, wenn währenddessen Mitternacht ist).
- kg-Texte in `summary.js`, `strengthTrend.js` und `MilestoneSheet.svelte` runden jetzt wie überall auf höchstens zwei Stellen (vorher ungerundet).

## Prüfung

| Prüfung | Ergebnis |
| --- | --- |
| eslint, svelte-check | ohne Meldung |
| Unit-Tests | 1937 von 1937 |
| Neue Tests | `num.test.js`: `weekStart`/`weekdayMon` (Woche ab Montag in Ortszeit), `serverDate` (Leerzeichen, ISO, Zahl, Datum, fehlend = ungültig) und eine Quelltext-Prüfung: keine eigene Schreibweise von `(getDay() + 6) % 7` oder `replace(' ', 'T')` außerhalb von `dates.js` und `legacy.js` |
| Build und Budgets | Skripte 841,0 von 880 kB, Stile 89,7 von 90, Erstaufruf 411,9 von 425, größte Datei 77,7 von 82 |
| E2E Chromium | 851 von 853 im ganzen Lauf; `konto.spec.js:78` (nach dem Abmelden fehlte `tl-zone` in der Liste der bleibenden Schlüssel) und `routine.spec.js:418` (bekannter Wackler unter Last) fielen je einmal, einzeln je 10 von 10 |

## Folgenprüfung

- Dieselben Muster nach dem Umsetzen auf den Stand des Sammel-Release #253 noch einmal gesucht: eine neue Stelle (`routes/+page.svelte`, `lastEnd`), mitgezogen.
- `Date.parse(x.started)` an sechs Stellen (`health.js`, `FinishView.svelte`, `loadRefReview.js`, `sections.js` zweimal, Bearbeiten): gelassen, dort kommt immer die ISO-Zeit der App an; die Quelltext-Prüfung in `num.test.js` erfasst nur die beiden wörtlichen Schreibweisen.
- Rohes `new Date(x.ended)`: bewusst gelassen. `ended` schreibt die App selbst als ISO-Zeit, bevor die Einheit hochgeht (`FinishView.svelte`).
- `legacy.js` liest zusätzlich mit `trim` und bleibt, wie es ist (alte Daten).
- Doku: `docs/referenz/struktur-web-lib.md` (zwölf Namen entfernt, `dates.js`, `shareImage.js`). Alte Konzepttexte bleiben stehen, wie sie sind: `docs/spec-paket1-plan-umbau.md` (`deriveKind`), `docs/konzepte/einfach-onboarding.md` (`planSummary`), `docs/spec-paket2-im-studio.md` (`DEFAULT_SETUP` als Export).
- Tests der entfernten Funktionen entfernt bzw. auf die verbleibende Funktion umgestellt: `nav`, `routine`, `plan`, `liveEdit`, `steps`, `photos`, `push`, `summary`, `freeSession`, `media`.

## Gegenprüfung

Ein zweiter Prüfer ohne Kenntnis des ersten Durchgangs hat alle 82 Dateien des Diffs gelesen und Ersetzungen mit Beispielwerten alt gegen neu gerechnet. Kein Fehler. 16 Punkte, alle eingearbeitet oder oben genannt: drei harmlose Abweichungen (siehe „Was sich ändert“), `shareCard.test.js` prüft jetzt auch `shareImage.js` und `PlanShareSheet.svelte` auf feste Farbwerte, ein Rest von `downloadCsv` in `fileOut.test.js` entfernt, die Einordnung der acht nur von Tests gerufenen Funktionen berichtigt. Nicht prüfbar hier: WebKit. Rund 100 Stellen lasen den Text vom Server vorher roh und bekommen jetzt „T“ statt Leerzeichen; das ist das Format, das WebKit sicher liest (das Leerzeichen war dort die unsichere Schreibweise), die WebKit-Tests der CI laufen darüber.

iOS: gleicher Build in der iPhone-App, keine nativen Teile berührt. `serverDate` gibt WebKit überall die Schreibweise mit „T“, die vorher nur 38 Stellen erzeugten.
