# Anstrengende Ausdauer-Minuten zählen doppelt (Konzept, 15. 12. 2026)

> Stand: **gebaut am 15. 12. 2026** (PR 182, Kurzfassung der Regel in `docs/referenz/fachliches.md` „Zügig zählt doppelt“). **E1–E7 am 15. 12. 2026 vom Nutzer wie empfohlen entschieden** („Ja bitte“); Darstellung am selben Tag gewählt: Kennzahl A und Diagramm A (Abschnitt 4, E5). Auftrag des Nutzers vom 15. 12. 2026: „15 min am Laufband laufen zählen nach der WHO wie 30 min – soll die App das berücksichtigen und in der Auswertung klar zeigen?“ Antwort: „Ja planen.“ Entscheidungen E1–E7 in Abschnitt 4. Gegenprüfung durch einen unabhängigen Durchgang am 15. 12. 2026 eingearbeitet (Abschnitt 9).

**Revision:** Dieses Konzept ersetzt die Festlegung „Gewichtung 1 : 1“ (G) aus [`koerper-p4.md`](koerper-p4.md) 3.1.4 und Entscheidung 5 dort, und es ergänzt den Satz „Jede Cardio-Minute zählt zur Ausdauer“ in [`docs/referenz/fachliches.md`](../referenz/fachliches.md) um die Gewichtung. Grund: Der Nutzer will, dass die App der WHO-Empfehlung folgt, und für die meisten Geräte lässt sich die Intensität aus Werten bestimmen, die er beim Cardio ohnehin einträgt (Tempo, Steigung, Watt, Schritte/min). Das Argument von damals („ohne Puls ist die Stufe eine Selbsteinschätzung“) gilt für diese Werte nicht.

## 1. Ausgangslage (Code-Stand `main`, 15. 12. 2026)

- Ausdauer der Woche = Summe aller Cardio-Minuten der Einheiten plus Minuten zählender sonstiger Aktivitäten, 1 : 1 (`weekSummary` in `web/src/lib/stats.js`, `SummarizeWeek` in `backend/push/scheduled.go`).
- Erklärt ist das im Info-Text auf `/koerper/aktivitaet` („Anstrengende Minuten zählen einfach, nicht doppelt.“) und im Erklärtext unter der Wochentabelle im Verlauf („Zur Ausdauer zählen alle Cardio-Minuten …“). Kennzahl, Diagramm, Start und Wochenrückblick sagen nichts dazu.
- Gespeichert wird je Cardio-Teil (`cardio_logs`): Gerät, Rolle, Minuten, `speed_kmh`, `incline_pct`, `watts`, `level`, `rpm`, `spm`, `steps`, `distance_km`, `avg_hr`. Aktivitäten (`activities`): Art, Dauer, Stufe leicht/mittel/anstrengend.
- `cardioMet` (`web/src/lib/energy.js`) bestimmt daraus heute schon einen MET-Wert nach dem 2024 Adult Compendium, genutzt nur für die Kalorien.

## 2. Fachliche Regel und Beleg

- **[6] WHO 2020** (Bull et al., Glossar, am Original geprüft am 4. 12. 2026, Zitat in `koerper-p4.md` 3.1.4): „vigorous intensity refers to physical activity that is performed at 6.0 or more METs“ (absolute Skala) bzw. „VPA is usually a 7 or 8 on a rating scale of perceived exertion scale of 0–10“ (relative Skala).
- **[6] Empfehlung:** „150–300 min of moderate intensity or 75–150 min of vigorous intensity, or an equivalent combination of MVPA“ (am Original geprüft). Der Faktor 2 folgt aus dem Verhältnis 150 : 75 bzw. 300 : 150; das Wort „doppelt“ steht so nicht in der Leitlinie. In Erklärtexten deshalb: „75 min anstrengend entsprechen nach der WHO 150 min mittel“.
- **MET-Werte:** 2024 Adult Compendium, wie für die Kalorien. Das Compendium steht nicht in `sources.js`; die Zuordnung in `energy.js` enthält eigene Setzungen (G), die die Schwellen erben: Steigungswerte aus „Climbing hills, no load“ aufs Laufband übertragen, zwischen zwei Einträgen gilt der untere, Crosstrainer „vigorous“ ab 150 Schritten/min. Belegt ist also die Schwelle 6 MET [6]; die Schwelle je Gerät ist (G) auf Grundlage des Compendiums. So im Code und in Texten markieren.
- **Puls nicht als Kriterium** (G, siehe E6): Die Pulszonen in `hr.js` stammen aus Sekundärquellen, die ACSM-Leitlinien sind nicht am Original geprüft.

## 3. Regel (Vorschlag, Empfehlungen aus E1–E2 eingesetzt)

**Cardio im Studio:** Ein Cardio-Teil mit Rolle „Ausdauer“ zählt doppelt, wenn sein **Messwert** eingetragen ist und `cardioMet` damit mindestens 6 MET ergibt. Messwert je Gerät (nur diese Felder gelten als „eingetragen“; die Regel prüft das Feld, nicht die Spanne von `cardioMet`):

| Gerät | Messwert | zählt doppelt ab (errechnet aus `cardioMet`, G) |
|---|---|---|
| Laufband laufen, Laufen (draußen) | Tempo | 6,4 km/h (12028 · 6,5 MET); Steigung geht nicht ein |
| Laufband gehen, Altwert `laufband` | Tempo oder Steigung | Steigung über 5 % (ab 5,1 %: 17035 · 7,0 MET). Ist eine Steigung ab 1 % eingetragen, zählt nur sie, nicht das Tempo (7,5 km/h mit 2 % = 5,3 MET, einfach). Ohne Steigung: Tempo ab 7,2 km/h (17364 · 6,8 MET) |
| Gehen (draußen) | Tempo | 7,2 km/h (17230 · 7,0 MET) |
| Rad | Watt | 90 W (01220 · 6,0 MET); U/min geht nicht ein |
| Rudern | Watt | 100 W (02072 · 7,5 MET) |
| Crosstrainer | Schritte/min | 150 (02049 · 9,0 MET, Grenze selbst G, Backlog); Stufe, Steigung, Watt gehen nicht ein |
| Stepper, Altwert `gemischt`, leeres oder unbekanntes Gerät | keiner | nie |

Rundung wie in `cardioMet`: Tempo auf 0,1 km/h, Watt und Schritte/min auf ganze Zahlen (89,6 W gilt als 90 W). Aufwärmen und Cool-down zählen immer einfach (G: die App nennt sie locker); Altzeilen ohne Rolle über `phase` wie `cardioRole` in `stats.js`.

Eigenheiten, die die Regel von `cardioMet` erbt und die beim Bau im Info-Text stehen: „Laufband laufen“ unter 6,4 km/h ergibt 3,3 MET (12026, weniger als Gehen bei gleichem Tempo); Laufen mit Steigung zählt nur nach dem Tempo. Ein altes Joggen unter dem Altwert `laufband` zählt nach der Geh-Tabelle.

**Sonstige Aktivitäten:** Stufe „anstrengend“ zählt doppelt (relative Skala der WHO: 7–8 von 10 = Ankertext der Stufe). Der MET-Wert der Art entscheidet hier nicht. Folge: „Gehen anstrengend“ (4,8 MET) zählt als Aktivität doppelt, „Gehen (draußen)“ als Cardio-Teil erst ab 7,2 km/h. Das ist gewollt (eigene Einschätzung gegen Messwert), steht aber im Info-Text.

**Gezählte Minuten** = echte Minuten + Minuten der doppelt zählenden Teile. Nichts davon wird gespeichert; alles wird aus vorhandenen Feldern berechnet (keine Migration, kein neues Feld).

## 4. Entscheidungen (entschieden 15. 12. 2026: jeweils die Empfehlung)

- **E1 Was zählt im Studio doppelt?** (a) nur mit eingetragenem Messwert ab 6 MET, nur Rolle Ausdauer – *empfohlen*: nachvollziehbar („weil 9 km/h“), unterschätzt eher. (b) auch ohne Wert nach der Spanne: „Laufband laufen“ (6,5–9,3 MET) und Stepper (9,3 MET) zählten immer doppelt, auch beim lockeren Traben.
- **E2 Aktivitäten:** (a) nach der gewählten Stufe, nur „anstrengend“ – *empfohlen*. (b) nach MET ab 6: dann zählten schon „Rad mittel“ (7,0), „Laufen leicht“ (6,0), „Wandern anstrengend“ (6,0) und „Schwimmen anstrengend“ (8,0) doppelt, „Gehen anstrengend“ (4,8) dagegen nie; widerspricht der Stufe, die du gewählt hast.
- **E3 Wo gelten gezählte, wo echte Minuten?** *Empfohlen:* gezählt überall, wo gegen ein Soll oder die WHO verglichen wird; echt überall, wo Trainingszeit gezählt wird. Zuordnung je Stelle in Abschnitt 6. Alternative: alles gezählt – dann wüchsen Meilensteine „min Ausdauer“ und „Dein Jahr“ rückwirkend.
- **E4 Rückwirkend?** (a) alle Wochen neu bewerten – *empfohlen*, weil alles berechnet ist. Folge: Vergangene Wochen können nachträglich „Soll erfüllt“ werden, damit auch Meilensteine der Reihe „Wochen mit erfülltem Soll“; diese beim ersten Laden des neuen Stands still als gesehen markieren (wie „erster Start still“, P3-A22), damit keine Feier für Altes kommt. Die Serie ändert sich nicht (sie zählt nur Kraft, Entscheidung 14. 12. 2026). (b) erst ab dem Tag der Auslieferung.
- **E5 Darstellung:** als Bild-Varianten vorgelegt (Projektordner `ausdauer-zuegig-2026-12-15/bilder/`, nicht im Repo) und am 15. 12. 2026 gewählt: **Kennzahl A** („40 min“, „von 76 min“, „davon 15 min zügig ×2“ mit Info-Knopf; verworfen B „25 trainiert + 15 zügig“ und C „25 min“ mit Marke „+15 zügig“) und **Diagramm A** (Zuschlag schraffiert auf dem Balken, Legende „Zügig, zählt doppelt“; verworfen B gestrichelt umrandet). Info-Blatt „Zügig zählt doppelt“, Einheit („15 min · 9 km/h“, Marke „zügig ×2“, Satz „Zählt für dein Soll als 40 min …“) und Start („Ausdauer 40/76 min“) wie in den Bildern. Ursprünglicher Vorschlag:
  - Verlauf, Kennzahl Ausdauer: „165 min“, darunter „von 150 min“ und „davon 15 min doppelt gezählt“, Info-Knopf „Warum: doppelt“ mit Regel, Schwelle des Geräts und WHO-Satz. Wochentabelle wie die Kennzahl; Erklärtext unter der Tabelle angepasst.
  - Diagramm: Balken in gezählten Minuten, der Zuschlag als eigener Abschnitt (Muster, nicht nur Farbe), Kurzfassung für Screenreader nennt ihn; „davon sonstige“ bleibt in echten Minuten.
  - Abschluss und Zusammenfassung der Einheit: Die Ausdauer-Kachel bleibt bei den echten Minuten, die Wochenkarte darunter („Ausdauer x/Soll min“) rechnet gezählt. Damit 15 min neben einem um 30 gewachsenen Balken nicht verwirren: Satz „15 min zügig · zählen für dein Soll doppelt“.
  - Fehlt am Laufband, Rad, Rudern, Crosstrainer oder draußen der Messwert, ein Hinweis im Akkordeon des Teils („Mit Tempo kann das doppelt zählen.“, je Gerät das passende Feld). Mit dem Tipp `cardio_values` („Werte am Gerät eintragen“, `tips.js`) zusammenlegen statt doppelt zeigen; dessen Text für den Crosstrainer („Stufe oder Steigung“) auf Schritte/min ändern.
  - Start: „noch 20 min Ausdauer“ meint gezählte Minuten; „zügig zählt doppelt“ seit 18. 12. 2026 als Info-Knopf an „Ausdauer …“ (vorher Zusatz im Satz), nur, wenn in der Woche schon ein Zuschlag war.
  - Sonstige Aktivität: „Zählt doppelt zur Ausdauer.“ bei „anstrengend“, Info-Text angepasst.
  - Wochenrückblick: „Ausdauer 165/150 min“ ohne Zusatz.
- **E6 Puls, Distanz und Anstrengung der Einheit?** (a) nur die Messwerte aus Abschnitt 3 – *empfohlen* für den ersten Schnitt. (b) zusätzlich Tempo aus Distanz ÷ Minuten, wenn kein Tempo eingetragen ist (Laufen, Gehen, Laufband): belegt wie Tempo, kleiner Mehraufwand, als eigener Schnitt möglich. (c) Puls ab einem Anteil der Herzfrequenzreserve: erst mit geprüfter Quelle (ACSM am Original). Die Anstrengung der Einheit (`sessions.rpe`, 7/10) gilt für die ganze Einheit inkl. Kraft und eignet sich nicht für einzelne Cardio-Teile (G).
- **E7 Wort:** „anstrengend“ würde mit „Anstrengung 7/10“ (Session-RPE) und der Monatsaufgabe „Anstrengung“ kollidieren: Eine Einheit mit 8/10 und langsamem Laufband wäre „nicht anstrengend“. Vorschlag: im Studio „zügig“ („15 min zügig · zählen doppelt“), bei Aktivitäten bleibt die Stufe „anstrengend“. In die Wortliste aufnehmen.

## 5. Umsetzung (Schnitte)

1. **Regel, rein:** `vigorousCardio(part)` (Messwert-Prüfung je Gerät, dann `cardioMet` ≥ 6) und `countedMinutes` in `energy.js` bzw. neuem `intensity.js`, `isVigorousActivity` in `activity.js`; (G)-Markierungen. Tabellen-Test mit Grenzwerten: 6,3/6,4 km/h, 7,1/7,2 km/h, 5,0/5,1 %, Steigung 2 % mit 7,5 km/h, 89/89,6/90 W, 99/100 W, 149/149,5/150 Schritte/min, ohne Wert, leeres Gerät, Altwerte `laufband`/`gemischt`, Rollen, Altzeilen ohne Rolle.
2. **Auswertung:** `weekSummary` liefert `zone2` = gezählt, dazu `real` und `extra` (Zuschlag); `outside` bleibt echt. `milestones.js` `weekRows` rechnet die Soll-Erfüllung gezählt (heute eigene echte Summe `zone2Of`), die Reihe `zone2` bleibt echt. Alle Stellen aus Abschnitt 6 einzeln umstellen.
3. **Lokale Mitteilungen:** `localNotify.js` lädt `cardio_logs` mit `speed_kmh,incline_pct,watts,spm` zusätzlich und schreibt sie in den Cache `tl-local-week` (`storageInfo.js`-Eintrag prüfen); der E2E-Mock beachtet `fields` bei `cardio_logs` künftig, damit ein fehlendes Feld auffällt.
4. **Go:** `SummarizeWeek` liest zusätzlich `device`, `role`, `phase`, `speed_kmh`, `incline_pct`, `watts`, `spm`; die Schwellen aus Abschnitt 3 als kleine Tabelle in Go (gleiche Rundung, Steigung vor Tempo, Rolle aus `phase`), Aktivitäten „anstrengend“ doppelt. Gemeinsame Testtabelle `backend/push/testdata/weekly_vigorous.json` für JS und Go (wie `weekly_activities.json`); `testdata/messages.json` prüfen.
5. **Oberfläche** nach der Bildwahl aus E5; Texte über humanizer und Wortliste.

Gebaut (15. 12. 2026) unter anderen Namen als oben geplant: `brisk.js` (`isBriskCardio`, `briskExtra`, `isBriskActivity`, `briskHint`, `briskWhy`) statt `vigorousCardio`/`countedMinutes`/`intensity.js`; Go `BriskCardio`/`ActivityBrisk`; Tabelle `backend/push/testdata/weekly_brisk.json` statt `weekly_vigorous.json`. Marke „zügig ×2“ in der Einheit-Ansicht als ruhige Fläche (`--primary-soft`) statt voll in `--primary` wie im Bild, damit sie nicht wie die Hauptaktion aussieht (Ebene 1 (1)).
6. **Doku und Texte nachziehen:** `fachliches.md` (Cardio-Blöcke, Sonstige Aktivitäten, Auswertung „Ist“), `koerper-p4.md` 3.1.4 und Entscheidung 5 (Verweis auf die Revision), Wortliste in `CLAUDE.md` („Ausdauer“: Summe mit Gewichtung; „zügig“), `struktur-web-lib.md` (`energy.js`, `stats.js`, `activity.js`, `localNotify.js`, `milestones.js`, `tips.js`), `struktur-backend.md` (push), Info-Text `/koerper/aktivitaet`, Erklärtext Verlauf, `privacy.js` prüfen (keine neuen Daten, voraussichtlich keine neue Fassung), CHANGELOG, BACKLOG, README „Stand“, Konzept-Übersicht.

## 6. Inventar: wer Ausdauer-Minuten zählt oder zeigt (nach E3)

**Gezählt (gegen Soll oder WHO):**
- `stats.js` `weekSummary`, `weekMet`
- `today.js` (Wochenzeile, „noch x min Ausdauer“), `routes/+page.svelte` (Ringe, Moment `zone2`)
- `achieve.js` (Feier „Ausdauer erreicht“), `monthTask.js`
- `WeekChart.svelte` (Balken, WHO 150, Kurzfassung; `outside` echt)
- `routes/verlauf/+page.svelte` (Kennzahl, Teaser Ø, Wochentabelle, Erklärtext)
- `routes/einheit/+page.svelte` `weekCardOf` und Wochenkarte in `SessionSummary.svelte`
- `milestones.js` `weekRows` (Reihe „Wochen mit erfülltem Soll“)
- `yearReview.js` Wert `soll` (über `weekMet`)
- `notifyText.js`, `localNotify.js` (Wochenrückblick der App), `backend/push/scheduled.go` und `texts.go` (Web Push)
- `planupdate.js` Regel S6 (Ist gegen Soll, Kürzungsvorschlag unter 70 %; rechnet heute eigene echte Minuten ohne Aktivitäten) und die Zeile „Woche ab …: Ausdauer x von y min“

**Echt (Trainingszeit):**
- `metrics.js`, `SessionList.svelte` (je Einheit), Ausdauer-Kachel in `summary.js`/`SessionSummary.svelte`
- `milestones.js` Reihe `zone2` („500 min Ausdauer“), `yearReview.js` Wert `zone2`
- `shareCard.js`/`ShareSheet.svelte`, CSV in `stats.js`, `energy.js` (kcal), Trainingslast, Apple Health, `cardioFeedback.js`

**Unverändert (Planung, nominal):** `coachGoals.js`, `plancheck.js` (Hinweis „WHO 150–300 min“ nach geplanten Minuten; kann „unter WHO“ sagen, während der Verlauf die WHO-Linie erreicht – bewusst, im Info-Text des Plan-Checks erwähnen), `routine.js`, `budget.js`, `suggest.js`, `goal.js`.

**Nicht betroffen (nur Kraft):** `records.js` `weekStreak` (Serie), `StreakSheet.svelte`, `progressField.js`.

## 7. Folgen und Risiken

- **Zone 2 bleibt das Ziel der Routinen.** Die Gewichtung belohnt zügiges Cardio; Ausdauer-Puls-Hinweis, Sprechtest-Erklärung und Anstoß „Nächstes Mal“ bleiben, kein Text fordert zu mehr Tempo auf. Bei „ärztlich klären: Ja“ oder Schulter-Dämpfung (J3) kein Lob für den Zuschlag (G).
- **Soll aus dem Plan:** Das Soll stammt aus den geplanten Minuten der Routinen (nominal). Mit Gewichtung erfüllen 15 min zügig einen 30-min-Block. Gewollt (WHO-Äquivalenz); das Soll selbst ändert sich nicht.
- **Alte Clients:** Die iPhone-App bis zum TestFlight-Update zeigt weiter 1 : 1; Web Push (Go) und neue Web-App zeigen gezählt. Keine Daten betroffen, keine Migration.
- **Gesundheitsdaten:** Es fließen nur Cardio-Werte, die schon in Auswertung und Kalorien stecken; nichts aus `coach`, `body_more` oder Puls. Mitteilungen enthalten weiter nur Minuten.
- **iOS:** reine Berechnung und Anzeige im gleichen Build (WKWebView), kein natives Gegenstück; lokale Mitteilungen brauchen die zusätzlichen Felder (Schnitt 3).

## 8. Prüfung beim Bau

Gegen `docs/pruefkatalog.md`: Wortliste, Ebene 1 (höchstens 4 Kennzahlen, keine Zahl ohne Soll oder Einheit, keine Dublette mit dem Tipp `cardio_values`), Info-Knopf statt Fließtext, Barrierefreiheit (Muster statt nur Farbe, Kurzfassung), helles und dunkles Theme, 360 px. Tests: JS/Go-Tabelle, `weekSummary` mit und ohne Zuschlag, `weekRows`, Wochenrückblick-Text in JS und Go, E2E Verlauf und Abschluss. Bestehende Tests, die Werte über den Schwellen anlegen und Wochenminuten 1 : 1 erwarten könnten, durchsehen: E2E `routine.spec.js`, `cardio-alt.spec.js`, `cardio-werte.spec.js`, `kalorien.spec.js`, `cardio-lob.spec.js`, `inventar/verlauf-koerper.spec.js`; Unit `edit.test.js`, `cardioStats.test.js`, `cardioJourney.test.js`. Danach Gegenprüfung durch einen unabhängigen Durchgang.

## 9. Gegenprüfung des Konzepts (15. 12. 2026)

Ein unabhängiger Durchgang hat das Konzept gegen Code und Regeln geprüft (Inventar über `web/src` und `backend`, Schwellen durch Abtasten von `cardioMet` inkl. Rundung, Aktivitätswerte JS gegen Go, CLAUDE.md). 19 Funde, alle eingearbeitet, u. a.: Steigung am Laufband überdeckt das Tempo, und die Schwelle liegt über 5 % statt ab 6 %; „untere Grenze ≥ 6“ allein hätte Stepper und Laufen ohne Tempo doppelt gezählt (jetzt Messwert je Gerät); lokale Mitteilungen laden die nötigen Felder nicht; die Serie zählt nur Kraft; fehlende Stellen (Wochenkarte im Abschluss, `weekRows`, „Dein Jahr“ gemischt, Wochentabelle, Erklärtext, Regel S6); rückwirkende Meilensteine; Wortkonflikt „anstrengend“; (G)-Erbe aus `energy.js`. Ohne Befund: Schwellen und Codes der übrigen Geräte, MET-Werte der Aktivitäten in JS und Go, WHO-Zitate, Datenfluss in `stats.js`, Regeln zu alten Clients und Gesundheitsdaten.
