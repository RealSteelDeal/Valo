# Statistik „Deine Zahlen“ und Wochenstatus zweizeilig, 18. 12. 2026

Anlass: Lukas (18. 12.) wollte auf einen Blick sehen, wie viele Einheiten er im Schnitt pro Woche macht, wie viele im letzten und im laufenden Monat, dazu weitere sinnvolle Kennzahlen, als visuelle und animierte Vorschläge passend zu Design- und Wording-Konzept.

## Entscheidungen (Lukas)

- Abspiel-Seite mit drei Varianten (A Vier Zahlen, B Monate im Vergleich, C Rhythmus): **B**.
- Sonstige Aktivitäten zählen **nicht** als Einheit.
- Drei Momente außerhalb des Verlaufs statt der ganzen Karte auf Start: Abschluss, Start nach erreichtem Soll, Monatsanfang. Monatsanfang **kein Popup**, sondern Hinweis auf Start mit Link in den Verlauf.
- Wortlaut: Vergleich einzeilig „Bis 18.11. waren es 6.“ (überall), Monatsname statt „Monat“: „9. Einheit im Dezember“, „8 Einheiten im Dezember“, „11 Einheiten im November“ mit einzeiligem Trainersatz.
- Start-Wochenkarte: „Woche geschafft“ und „6 Wochen in Folge“ als zwei Zeilen mit Icon; Karte „Zwei Zeilen, Flamme aus Ring“: die Serie steht nicht mehr in der Ringmitte.
- „Ja das ist gut“ (12:46 UTC) als Freigabe für den Bau, nur Web-App.

## Umsetzung

- `monthStats.js` (rein): Monate, Vergleich bis zum gleichen Tag, Schnitt pro Woche, Wochentage, Trainersätze, Zeile, Hinweis am Monatsanfang. Regeln (G) in `docs/referenz/fachliches.md`.
- `MonthStatsCard.svelte` unter „Diese Woche“ im Verlauf; `MonthBars.svelte` für die kleinen Balken.
- Abschluss: `weekCardOf` liefert `month`, `SessionSummary` zeigt die Zeile (Zahl rollt einmal).
- Start: `weekStatus` liefert Zeilen mit Icon, `WeekRings` ohne Mitte, Zeile „8 Einheiten im Dezember“ nach `weekMet`, Hinweis `month_review` (letzter Rang in `START_HINTS`, gemerkt in `tl-moments.month`).
- „Wochen im Detail“: Teaser ohne „Kraft-Soll … erreicht“.

## Abweichungen von der Vorschau (mit Grund)

- Kennzahl „Soll erreicht“ heißt **„Woche geschafft“** (Gegenprüfung): sie zählt Kraft und Ausdauer, die Serie darüber nur das Kraft-Soll; „Woche geschafft“ ist in der App das Wort dafür.
- „Ausdauer“ in „Mehr Zahlen“ heißt **„Ausdauer im Studio“**: ohne sonstige Aktivitäten und ohne „zügig ×2“, also nicht der Wert gegen das Soll.
- „Längste Serie“ entfällt (zählte in der Vorschau anders als die Karte „Serie“).
- Nicht gezeigte Statuszeilen hat Lukas nicht einzeln entschieden; gleiches Muster angewandt: „Kraft-Soll geschafft, noch 20 min Ausdauer“ + Serie als zwei Zeilen, „Noch 2× Kraft – dann 6 Wochen in Folge“ und die Pause je eine Zeile.
- In der Karte zählen nur die große Zahl (`countUp`) und die Säulen; die drei Kennzahlen stehen still (`KpiRow` hat keinen Zähler).

## Folgenprüfung

- Läufe: Unit 1590/1590, lint, check, volle E2E (Chromium) 750/750 vor den Korrekturen der Gegenprüfung, danach die betroffenen Specs 132/132.
- Tests: neu `monthStats.test.js`, `statistik.spec.js`; angepasst `quick.test.js` (`weekStatus` als Zeilen), `achieve.test.js` (`month`), `muster.test.js` (`month_review`), `serie.spec.js` und `erfolge.spec.js` (Serie aus `week-status` statt `.week .streak`).
- `playWeek` (Soll-Moment) lässt die Flamme der Serienzeile schlagen und zählt deren Zahl, statt `.rflame`/`.rcount` der Ringmitte.
- Speicher: kein neuer Schlüssel; `tl-moments` hat das Feld `month`, Zweck in `storageInfo.js` ergänzt. Keine Datenschutz-Fassung nötig (keine neuen Daten, nur Gerät).
- Keine Gesundheitsdaten in den neuen Texten; nichts geht in Mitteilungen, CSV, Health oder Push.
- Bundle: Skripte 797,3/800 kB, Stile 81,6/82 kB, Erstaufruf 399,0/400 kB, größte Datei 77,2/80 kB. Knapp; mit den offenen PRs (Wording, Countdown, Tiefe) gemeinsam prüfen.
- Doku: `struktur-web-lib.md`, `struktur-web-routes.md` (alte Sätze zur Ringmitte ersetzt), `struktur-tests-und-rest.md`, `fachliches.md`, `CHANGELOG.md`, `BACKLOG.md`.

## Gegenprüfung

Unabhängiger Prüfer: 13 Funde, behoben bzw. vermerkt.

- P1: Ohne Einheit (nur sonstige Aktivitäten) stand „0 Einheiten seit “: Karte nur mit Einheiten.
- P1: Vergleich „Bis 18.11. keine.“ und Trainersatz, obwohl die erste Einheit erst am 25.11. war: verglichen wird erst, wenn die erste Einheit spätestens am Vergleichstag lag.
- P2: Trainersätze auch gedämpft (Schulterwert, gesperrt): jetzt nur ungedämpft (`startCalm`), in Karte und Hinweis.
- P2: „Soll erreicht“ neben der Serie missverständlich, „Ausdauer“ anders als die Wortliste: siehe Abweichungen.
- P2: Protokoll fehlte: dieses.
- P3: Doku zur Ringmitte ersetzt; Hinweis führt auf `#deine-zahlen` und die Karte scrollt sich ins Bild; „stärkster Monat bisher“ gegen alle früheren Monate; Ø-Linie ohne angefangenen ersten Monat; „Meist trainiert“ nur größter Rang (zweiter ab 75 %), dieselben Wochen wie der Schnitt; „Seit Beginn“ nicht doppelt zur großen Zahl; „Woche geschafft“ ab der ersten Einheit statt der ersten Aktivität.
- Die kleinen Balken auf Start wachsen bei jedem Öffnen der Startseite, solange die Woche geschafft ist (kurz, 300 ms). Lukas 18. 12. 2026: bleibt so („Bei jedem Öffnen“).

## iOS

iOS: gleicher Build in WKWebView; IntersectionObserver (ab iOS 12.2), `repeating-linear-gradient`, `inline-grid` und `Array.prototype.at` (ab iOS 15.4, wird im Code schon genutzt) laufen; kein natives Gegenstück nötig.

## Zusammenführen mit Tiefe/Bewegung (PR 193)

- `depth.js` löst die `section.card` der Karte wie die anderen Verlauf-Karten in ihre Teile auf: Überschrift, Zahl, Diagramm, Kennzahlen und „Mehr Zahlen“ steigen beim Scrollen einzeln auf; `drawBlock` zählt die Kennzahlen (`.tl-kpi-value`). Die Säulen sind `div`s (kein SVG) und die große Zahl ist keine `.tl-kpi-value`: beide animiert nur die Karte selbst. Keine Eigenschaft wird doppelt animiert.
- Bundle danach: Skripte gesamt 801,2/800, Stile 82,3/82, Erstaufruf 400,0/400. Budgets bewusst angehoben: Skripte 810, Stile 84 (`bundle-budget.json`). Erstaufruf bleibt bei 400 und ist ausgeschöpft.
