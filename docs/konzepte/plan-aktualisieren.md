# Plan aktualisieren – mit Abgleich der absolvierten Trainings (Konzept, Task #29)

Stand 4. 12. 2026, nach Gegenprüfung (Abschnitt 9) und abgeglichen mit den Entscheidungen vom selben Tag (Ziele Z1–Z3, BMI B4–B6). Im Repo ist U1 (Datenbasis `sessions.plan_trace`) als Commit 0e0c376 auf dem Arbeitsbranch (nicht auf `main`, nicht ausgerollt); die Trennung `budget.skip`/`skip` liegt dort im Arbeitsbaum, noch nicht committet. Sonst ist nichts geändert. Grundlagen: die Code-Analyse, zwei Quellensuchen („Leistung“, „Alltag“) mit Gegenprüfung am Original, `einfach-onboarding.md`, `bmi-uebungen.md` (B4/B5 entschieden, Abschnitt 5 dort), `ziele-steuerung.md` (Z1–Z3 entschieden, Abschnitt 5 dort) und die zusammengeführte Quellenliste `quellen-neu.md`. Wie diese Dokumente hier eingehen, steht in Abschnitt 5.
Kennzeichnung: `[n]` = Nummer in `sources.js` (1–59) bzw. in `quellen-neu.md` (61–86, noch nicht in `sources.js`, siehe Abschnitt 7), **(G)** = Gestaltungsentscheidung, **(F)** = Faustregel.

---

## 1. Kurzfazit

„Plan aktualisieren“ vergleicht die **bestehenden Routinen** mit dem, was tatsächlich trainiert wurde, und schlägt **wenige, einzelne Änderungen** vor. Dazu gehören zum Beispiel: Tauschübung fest übernehmen, oft weggelassenen Block weglassbar machen, Aufwärmen kürzen, wenn die Einheit dauerhaft zu lang ist, einen Krafttag weniger, wenn das Soll seit Wochen verfehlt wird. Jede Änderung hat eine Begründung mit „Warum?“, wird einzeln an- oder abgewählt und mit 5 s Rückgängig übernommen. Belegt sind vor allem die **Richtungen**: kürzer statt aufhören, mindestens 2 Sätze je Übung, mindestens 4 Sätze je Muskel, Aufwärmen und Dehnen zuerst kürzen, Wahl nach Verfügbarkeit und Vorliebe. **Alle Schwellen** (wie oft, wie lange, wie viel) sind (G). Größte Lücke: Tausch, Weglassen und Zeitbudget werden heute nicht **eindeutig** gespeichert. Es gibt nur indirekte Spuren: Sätze an einer Übung, die nicht im Plan steht (Tausch oder Zusatz?), `prep_done` (abgehakte Checklisten-Items) und ein kleineres `sets_planned` (gekürzt oder Block weggelassen?). Ein kleines additives Feld an `sessions` sollte deshalb **zuerst** ausgeliefert werden, damit Daten anfallen, bevor die Oberfläche fertig ist. Ziele und BMI wirken nur wie im Planvorschlag (Abschnitt 5): Ziele stellen Zone-2-Minuten (bis 30 min) und Kürz-Vorrang ein (ein Sätze-Ziel für alle großen Gruppen ist nicht entschieden), der BMI sortiert nur die Kandidaten beim Tauschen um und schließt nichts aus.

---

## 2. Signale und Regeln

**Grundregeln für alle Signale (G):**
- **Nur Daten seit der letzten inhaltlichen Änderung der Routine** zählen (neues Feld `plan_trace.rv` = Fingerabdruck der `blocks` beim Start, siehe unten). **Nicht** `templates.updated`: das ändert sich auch beim Umbenennen (`renameRoutine`, routine.js:450), beim Sortieren der Routinenliste (`saveRoutineOrder` schreibt `sort` per Update, routine.js:453–455) und beim Archivieren/Wiederherstellen (routine.js:448–449). Mit `updated` würde schon ein Umsortieren alle Daten verwerfen.
- **Trend, nie eine Einheit:** mindestens 3 Einheiten bzw. 3 abgeschlossene Wochen. Tagesform schwankt [13]; ein kurzer Leistungsabfall kann zur normalen Anpassung gehören („short-term performance decrement … functional overreaching will eventually lead to an improvement“, [83] Meeusen 2013, Abstract) und es gibt keinen einzelnen verlässlichen Ermüdungsmarker („a single definitive tool that is accurate and reliable is not evident“, [82] Halson 2014, Conclusions; ebenso Meeusen: „none of them meet all the criteria“). Die Mindestzahl selbst ist (G).
- **Minimaler Diff:** Geändert wird nur, wo ein Signal oder eine Plan-Check-Regel auslöst. Keine Übung wird getauscht, nur weil die Rangfolge im Planvorschlag anders wäre. Zu häufiger Wechsel könnte ungünstig sein [12] (nur Abstract, junge Männer); dass Variation wirkt, ist laut [1] für Kraft und Muskel nicht bestimmbar.
- **Nie geändert:** Pausen, die Schulter-Vorbereitung (Produktregel), Einschränkungen (nur eigene Handlung).
- **Nachgetragene Einheiten** zählen für Soll und Volumen, aber nicht für Dauer, Tausch und Weglassen (dort fehlt `plan_trace`). Achtung: Ein fehlendes `plan_trace` heißt nicht „nachgetragen“, sondern auch „vor U1 erfasst“ oder „alter Client“.
- **Nur aktive Routinen** werden verglichen (nicht archiviert, Format 2, eigene). Einheiten mit archivierter oder fehlender Vorlage (`sessions.template` leer, z. B. nach Löschen einer Format-1-Vorlage) zählen nur für Wochen-Signale (S4, S6, S14, S22). Eine Kopie einer Routine (neue id) beginnt ohne Verlauf (G).
- **Routinen außerhalb des Wochenplans** (nur über „Weitere Routinen“ gestartet) bekommen nur S1, S2, S15, S17 und S7 (G); Wochen-Signale beziehen sich auf den Plan.

| # | Signal | Datenquelle | Mindestdaten | Auslöser/Schwelle | vorgeschlagene Änderung | Beleg |
|---|---|---|---|---|---|---|
| S1 | Übung mit gemiedener Belastung in einer Routine | `planCheck` (`avoid_tag`), `coach.restrictions` bzw. `LEGACY_AVOID` | keine | Übung trägt Meiden-Tag | tauschen gegen den nächsten passenden Kandidaten, Item-ID bleibt. `SLOT_ORDER` ist nach Plätzen geordnet (suggest.js:19, `slot()` suggest.js:42); bestehende Items haben keinen Platz, deshalb braucht es `slotOf(exercise)` aus Muster und Hauptmuskel (neu, (G)); ohne passenden Platz nur „Im Editor tauschen“ (Picker). Reihenfolge der Kandidaten wie im Planvorschlag inkl. BMI-Umsortierung (Abschnitt 5) | eigene Angabe des Nutzers (Produktregel); Kandidatenwahl (G) |
| S2 | Übung archiviert oder als fehlend markiert | `exercises.archived`, `coach.missing` | keine | – | tauschen wie S1 | (G) |
| S3 | Schulterwert steigt (seit 31. 12. 2026 nur mit Schulter-Einschränkung im Profil) | `sessions.shoulder`, Logik von `shoulder_rise` | 9 Einheiten (wie Tipp) | wie der Tipp (tips.js:321–330): letzter Wert ≥ 3 und ≥ Median der 8 davor + 2, **oder** drei Werte in Folge steigend bis ≥ 3 (beides (G)) | Übungen mit `abd_er`/`behind_neck` (zuerst), dann `overhead`, die seit dem Anstieg neu sind oder gesteigert wurden: Alternative vorschlagen. Der Tipp prüft heute nur `abd_er`/`overhead` (tips.js:331); beide Stellen angleichen. Text: „Klingt es nicht ab, mit dem Behandlungsteam klären.“ Keine Diagnose, keine Freigabe, keine Einschränkung anlegen (höchstens Link „Einschränkung eintragen“ als eigene Handlung) | [49] trägt nur „Schulter häufig betroffen, Risikofaktoren u. a. Technik“ (Abstract: „Trends that increased the likelihood of injury … improper attention to exercise technique“), **nicht** „bei steigendem Wert tauschen“; Tauschen statt Steigern ist (F) wie im Tipp; [45] nur für `abd_er`/`behind_neck` (Querschnitt, gesunde Männer), `overhead` über [51] wie in `coach.js`; Klären [51]; neutraler Ton („Anstieg ≠ Schaden“) [85] Smith 2017 (Schmerz) (chronischer Schmerz, nicht auf operierte Schultern übertragbar) |
| S4 | Kraft-Soll wiederholt verfehlt | `weekSummary`, `goal_log`, `coach.plan_applied` | 3 abgeschlossene Wochen nach der letzten Planänderung | Krafttage < Soll in ≥ 3 der letzten 4 Wochen (G) | **Soll ≥ 3:** einen Krafttag zu „Bonus“ (Soll bleibt ≥ 2). Nebenwirkung zeigen: `goalFromPlan` zählt Bonus-Tage gar nicht (goal.js:84–90), also sinkt auch das **Zone-2-Soll** um die Zone-2-Minuten dieser Routine. **Soll 2:** Routine kürzen (Sätze je Übung bis mindestens 2, Hinweis „Gewicht halten“). **Halteplan mit 1 Tag** nur auf ausdrücklichen Wunsch, mit Hinweis „unter der Leitlinie“, nie ab 65. Wochen ohne jede Einheit zählen als Pause, nicht als verfehlt (siehe Grenzfälle) | [6] „some physical activity is better than none“, Leitlinie ≥ 2 Krafttage; [35] (Abstract): „Strength and muscle size (at least in younger populations) can be maintained for up to 32 weeks with as little as 1 session of strength training per week and 1 set per exercise, as long as exercise intensity (relative load) is maintained; whereas, in older populations, maintaining muscle size may require up to 2 sessions per week and 2-3 sets per exercise“; [1] ≥ 2 Sätze je Übung; [11] Erhaltungsblöcke nach verfügbarer Zeit; Einschränkung: Kraftzuwachs steigt mit der Häufigkeit, mit abnehmendem Zusatznutzen [10] – deshalb nur Angebot; Senkung selbst, „ab 65“ und 3/4 (G) |
| S5 | Training an anderen Tagen als geplant | `sessions.started` (Ortszeit), `sessions.template`, `notify.plan` | 4 Wochen | dieselbe Routine in ≥ 3 von 4 Wochen an einem anderen Wochentag (G); nur Einheiten mit `plan_trace` (nachgetragene haben eine geschätzte Startzeit) | Plan-Tag verschieben; Uhrzeit = Median der Startzeiten, auf 15 min gerundet (G). Kein Vorschlag, wenn der Zieltag schon eine Routine hat | (G); [55] Flexibilität und Einbindung in den Alltag (chronisch Kranke/Ältere, Übertragung ist Annahme) |
| S6 | Zone 2 wiederholt unter Soll | `cardio_logs` (`phase ausdauer`), `plan_trace.skip` | 3 Wochen | Ist < 70 % des Solls in ≥ 3 von 4 Wochen (G) | Zone-2-Block **kürzen** (nicht unter 15 min) statt streichen. Im „Warum?“ offen sagen: Das Zone-2-Soll folgt dem Plan und sinkt mit (sonst verschwindet das Signal nur, weil das Soll kleiner wird), dazu die WHO-150-min-Zeile wie in der Auswertung | [6] Abschnitte jeder Länge zählen, entscheidend ist das Gesamtvolumen; [35] (Abstract): „endurance performance can be maintained for up to 15 weeks when … exercise volume is reduced by 33-66% (as low as 13-26 minutes per session), as long as exercise intensity … is maintained“ (Erhalten, nicht Steigern); 70 % und 15 min (G) |
| S7 | Einheit dauerhaft zu lang | `duration_min` (nur Einheiten mit `plan_trace` und passendem `rv`, ohne Zeitbudget), `planSeconds` | 3 Einheiten der Routine | Median > Ziel + 10 min; Ziel = `coach.minutes`, sonst die Schätzung (G). Einheiten über 2 × Schätzung gelten als „vergessen zu beenden“ und zählen nicht (G) | in dieser Reihenfolge, jeweils eine Zeile: Aufwärm-Cardio 10 → 5 min; Dehnblock weglassbar bzw. 1 Satz; Einzelübungen zu Gegenspieler-Supersätzen (verschiedener Hauptmuskel, keine schweren freien Grundübungen); −1 Satz (mindestens 2). Bei Kraft-Vorrang aus den Zielen (K > A, Abschnitt 5) steht vor „−1 Satz“ die Zeile „Zone 2 kürzen“ (bis 15 min). Pausen nie | [11] Key Points: „Restrict the warm-up to exercise-specific warm-ups. Only prioritize stretching if the goal of training is to increase flexibility“; Tabelle: „General warm-up should not be prioritized when time is of an essence“; „Supersets, drop sets and rest-pause training roughly halves training time“ (Vorbehalt dort bei „heavy compound, free-weight exercises such as the squat and bench press“); [27] Abstract: „reducing session duration without compromising … chronic adaptations“, aber „increased perceived exertion, potentially necessitating extended recovery times between sessions“, „agonist-antagonist supersets are more suitable for maintaining training volume“; [1] ≥ 2 Sätze; Reihenfolge und +10 min (G) |
| S8 | Einheit deutlich kürzer als geplant | wie S7 | 3 | Median < Schätzung − 15 min und Ausdauer-Ziel nicht erreicht: ohne Ziele das Zone-2-Soll (wie heute), mit Zielen das Ausdauer-Wochenziel W aus Abschnitt 5; nicht, wenn S6 für die Routine auslöst (G) | Zone 2 +5 min, wie im Planvorschlag; Obergrenze 30 min (40 min mit Zielen ist nicht entschieden, Abschnitt 5) | (G); W über [6], beim Abnehmen [71][61] |
| S9 | „Wenig Zeit?“ oft genutzt | `plan_trace.budget` | 3 Einheiten der Routine | Zeitbudget in ≥ 3 von 4 Einheiten (G) | „Routine dauerhaft auf X min“: die Kürzungen aus `cutPlan(blocks, X)` als einzelne Zeilen (X = häufigstes Budget); bei K > A mit `{ zone2First: true }` (Abschnitt 5) | [11] Zeitaufwand als Kriterium; Reihenfolge wie `cutPlan` (G) |
| S10 | Übung oft gegen **dieselbe** getauscht | `plan_trace.swaps` | 3 Einheiten mit diesem Item | X → Y in ≥ 3 von 4 (G) | Y fest in die Routine (Item-ID bleibt, `exercise` = Y; wechselt die Erfassung zwischen Zeit und Wdh, auch `reps` neu wie im Editor, routine/+page.svelte:289–298); daneben Angebot „X im Profil als fehlend markieren“ (eigene Handlung, `coach.missing` ist keine Einschränkung) | [11] Abstract: „Exercises can be performed with machines and/or free weights based on training goals, availability, and personal preferences“; [1] nur allgemein: Programme „tailored to an individual’s needs and goals“, Adhärenz „of paramount importance“, aber „beyond the scope“ – **kein** Beleg für „Freude“; [12] stützt nur schwach; [28] nur „Tauschen schadet nicht erkennbar“; Schwelle (G) |
| S11 | Übung oft gegen **wechselnde** getauscht | `plan_trace.swaps` | 3 | X in ≥ 3 von 4 getauscht, Ziel verschieden | keine Änderung; Zeile „Gerät oft besetzt? Ausweichübung festlegen“ öffnet den Picker | (G) |
| S12 | Block oft weggelassen | `plan_trace.skip` (enthält nur selbst Weggelassenes; die vom Zeitbudget weggelassenen stehen getrennt in `plan_trace.budget.skip` und zählen nicht, sonst doppelt mit S9; Einheiten mit Budget ohne `budget.skip` zählen nicht); Checklisten zusätzlich über `prep_done` (schon heute gespeichert) | 3 Einheiten der Routine | in ≥ 3 von 4 weggelassen (G) | nicht weglassbar → „weglassbar“; weglassbares Aufwärmen/Dehnen → kürzen, entfernen nur, wenn dadurch keine Block-Alt-ID auf einen anderen Block wandert (siehe Abschnitt 4); Zone 2 → wie S6; **Schulter-Vorbereitung nie entfernen** (nur Hinweis) | [11] Aufwärmen/Dehnen (Zitate bei S7); [55] Vorlieben (Übertragung Annahme); Schwelle (G); Schulter-Vorbereitung Produktregel |
| S13 | Plan-Übung ohne Arbeitssatz (weder getauscht noch weggelassen) | `set_logs` + `plan_trace` | 3 | in ≥ 3 von 4 ohne Arbeitssatz (G) | entfernen oder tauschen (Picker); der Plan-Check vorher/nachher zeigt, ob dadurch eine große Gruppe < 2 Tage fällt | (G) |
| S14 | Sätze je Gruppe: Ist dauerhaft unter Plan | `entriesVolume` je Woche gegen `planVolume` (nicht `avgVolume`: das mittelt Pause-Wochen mit 0 ein, volume.js:201–222) | 4 abgeschlossene Wochen mit mindestens 1 Einheit | Ist < 4 bei Plan ≥ 4, bzw. Schwerpunkt Ist < 10 bei Plan ≥ 10 | **keine** zusätzlichen Sätze; die Ursache zeigen (S4/S9/S12) und dorthin verweisen | [11] „a minimum of 4 weekly sets per muscle group“; [1] ≥ 10 als Orientierung; [9] Abstract: „three-level categorical variable (<5, 5-9 and 10+ per muscle) showed a trend … (P = 0.074)“; Ableitung (G) |
| S15 | Schwerpunkt im Plan < 10 Sätze | `planVolume`, `coach.focus` (alle großen Gruppen mit Muskel-Ziel nur nach Entscheidung, Abschnitt 5) | keine | wie Plan-Check | +1 Satz an einer Schwerpunkt-Übung, **nur** wenn S7 nicht auslöst | [1], [9], [11] („preferably more if additional muscle mass is desired and the necessary additional time can be expended (≥ 10 sets)“); Zählfaktor 0,5 gestützt durch [10] (Abstract: „0.5 for 'fractional' … The relative evidence for the 'fractional' quantification method was strongest“), Zuordnung der Muskeln (G) |
| S16 | Muskel > 20 Sätze **und** Einheit zu lang | `planVolume` + S7 | 3 | beides | −1 Satz (mindestens 2) | [1] abnehmender Zusatznutzen (kein Schaden); Ableitung (G) |
| S17 | Übung mit 1 Satz | Routine | keine | `sets = 1` | +1 Satz | [1] |
| S18 | Stagnation | `sinceBest` (wie Tipp `stagnation`) | ≥ 4 Einheiten und ≥ 21 Tage ohne Bestwert, nur Gewicht × Wdh | – | Reihenfolge (G): (a) Hat die Steigerungsregel nie ausgelöst (Wdh nie über der Obergrenze), keine Planänderung, Verweis auf die Karte in der Einheit; (b) +1 Satz, wenn die Gruppe < 10 und S7 nicht auslöst; (c) höchstens **eine** Variante für denselben Hauptmuskel mit anderem Gerät/Winkel, gleiches Muster, Text „Wirkung unklar“. Die Hauptübung des Schwerpunkts bleibt. Höchstens 1 Variante je Routine und 8 Wochen. Kandidaten für (c) in derselben Reihenfolge wie im Planvorschlag inkl. BMI-Umsortierung (Abschnitt 5). Ein Zusatz „Halten ist auch in Ordnung“ ist nicht belegt (siehe Gegenprüfung) und entfällt | [2] Steigerungsregel (Abstract); [1] „Untrained individuals will benefit from various RT programs, provided that progression, the variables outlined here as affecting outcomes, and adherence are core principles“; [1] „insufficient data to determine if strength was affected by … varied exercise selection“; [12] Abstract: „exercise variation should be approached systematically with a focus on applied anatomical and biomechanical constructs … excessive rotation of different exercises … may actually hinder muscular adaptations“ (nur junge Männer, N = 241); Reihenfolge (a)–(c) und „1 je 8 Wochen“ (G) |
| S19 | Ermüdung (Rückgang + höhere Anstrengung) | Tipp `fatigue` | wie Tipp | wie Tipp | **keine Planänderung**, bleibt Tipp. Später optional „leichtere Woche“ einmalig (−1 Satz je Übung, Schritt 5 von `cutPlan`), keine Pausenwoche | [14] Konsens: „Deloading could be pre-planned“ und „could be autoregulatory“ (je 100 %; Leistungssport), die Bedarfs-Variante ist also eine Wahl (G); [81] Coleman 2024 (Abstract/Results): eine Woche komplette Pause zur Hälfte → „TRAD showed greater improvements in both isometric and dynamic“ Kraft der Beine, Muskeldicke gleich; [82] Halson 2014 |
| S20 | Viel Reserve / oft Versagen | Tipps `far_from_failure`, `often_failure`, `rir_practice` | wie Tipps | wie Tipps | **keine Planänderung**, bleibt bei den Tipps (keine Dublette) | [13], [15], [56], [1] |
| S21 | Anstrengung steigt nach Umstellung auf Supersätze | `sessions.rpe` | 3 | – | keine Änderung; Erklärung im „Warum?“: höhere RPE, aber kürzere Einheit | [27] Volltext (Diskussion, zu Weakley et al.): „supersets had a lower session perceived load compared with traditional sets due to the shorter session duration“ (eine Studie); Übertragung auf Session-RPE nach [80] Foster 2001 ist eine Annahme |
| S22 | Erfolge (Bestwerte, Soll erfüllt) | `findRecords`, `weekSummary` (mit `goal` als Funktion je Woche aus `goal_log`, stats.js:190) | 1 Einheit | – | keine Änderung; Kopfzeile z. B. „Seit 23. 10.: 6 Bestwerte · Soll in 4 von 5 Wochen“ (6 Wochen vor dem 4. 12. = 23. 10.; abgeschlossen sind die 5 Wochen ab 26. 10., 2. 11., 9. 11., 16. 11., 23. 11.) | [84] Teixeira 2012: informatives Feedback; Darstellung (G) |
| S23 | Erfahrung wächst | erste Krafteinheit ≥ 26 Wochen her, Soll in ≥ 80 % der Wochen (G) | 26 Wochen | – | nur ein Angebot „3. Krafttag möglich“, wenn `coach.days.kraft` fehlt, und nur als Option, keine Fortschrittsregel | [2] nannte Tage nach Trainingsstand; [1] fand bei gleichem Volumen keinen Einfluss der Häufigkeit auf **Muskelaufbau** („RT did not influence hypertrophy performed with low (1 d/wk) versus high (>5 d/wk) frequency when total volume was equated“), [10] dagegen für **Kraft** einen Zuwachs mit der Häufigkeit („strength gains increase with increasing frequency, albeit with diminishing returns“); deshalb nur Option (G) |
| S24 | Bonus-Ausdauertag wird regelmäßig gemacht | Einheiten mit `kind ausdauer` am Bonus-Tag, `notify.plan` (`optional`) | 4 Wochen | in ≥ 3 von 4 Wochen gemacht (G) | „Zählt zum Wochen-Soll“ einschalten (Wochenplan, wie der bestehende Plan-Check-Hinweis „Zum Soll zählen“ über `changePlan`) | [6] 150–300 min/Woche; Schwelle (G) |

**Bewusst nicht als Planänderung:** RIR und Versagen (S20), Ermüdung (S19) und dauerhaft verfehlte bzw. übertroffene Wdh (das regeln `progressionHint`/`regressionHint` in der Einheit; die Routine kennt keine kg).

### Grenzfälle (alle (G), je ein Unit-Test)
- **Urlaub/Pause:** Wochen ganz ohne Einheit zählen bei S4, S6, S14, S24 weder als erfüllt noch als verfehlt; das Fenster „3 von 4“ wird über die letzten 4 Wochen **mit** Einheit gebildet, höchstens 8 Wochen zurück. Nach 2 und mehr Pause-Wochen am Stück ruhen S4, S6 und S18 zwei Wochen (Wiedereinstieg). `sinceBest` zählt Einheiten, die 21 Tage enthalten die Pause; S18 deshalb erst, wenn ≥ 21 Tage **Trainingszeit** ohne Bestwert vergangen sind (Tage mit Pause-Wochen abziehen).
- **Wenig Daten:** unter den Mindestdaten nichts, auch keine „vorläufigen“ Vorschläge. Die Erfolgszeile (S22) erscheint ab 1 Einheit.
- **Nachgetragene Einheiten:** zählen für S4, S6, S14, S22, nicht für S5, S7–S13; beim Schulterwert (S3) wie im Tipp mit (Vorgabe im Formular 0, edit.js:317 – ein nicht eingetragener Wert kann einen Anstieg verdecken; hingenommen, im „Warum?“ als Datenzeile).
- **Outbox:** wartende Einheiten zählen überall mit (über `buildEntries`); Übernehmen ist unabhängig von der Outbox.
- **Getauschte Übungen:** Sätze gehören zur neuen Übung (Key), das Item zur Plan-Übung; S13 wertet ein getauschtes Item nicht als „ohne Arbeitssatz“; S18 läuft je Übungs-Key, nicht je Item.
- **Archivierte Routinen/Übungen:** archivierte Routinen bekommen keine Vorschläge, ihre Einheiten zählen nur für Wochen-Signale; archivierte Übungen in aktiven Routinen löst S2 aus.
- **Vergessen zu beenden:** `duration_min` ist gedeckelt, aber eine über Stunden offene Einheit verfälscht Mittelwerte; deshalb Median und Ausschluss über 2 × Schätzung (S7).
- **Zwei Routinen am selben Tag / zwei Einträge je Tag (Altdaten):** S5 vergleicht nur Routinen mit genau einem Plan-Tag.
- **Zeitzone:** Wochentage und Wochen in Ortszeit (wie `weekStart`), Tests mit `timezoneId: 'Europe/Vienna'`.

### Was minimal gespeichert werden müsste (nur additiv)

Neues JSON-Feld **`sessions.plan_trace`** (Migration `1797005000_session_plan_trace.js`, `up`/`down`, `maxSize` 10000; in U1 umgesetzt, siehe Kopf):

```
{ v: 1, rv?: "<Routinenstand beim Start>",
  budget?: { minutes, from, to, skip?: ["<blockId>"] },  // aus s.plan.budget (ohne changes-Texte); skip = vom Zeitbudget weggelassen (cutPlan)
  skip?: ["<blockId>"],                                   // selbst weggelassen: s.skip-Einträge mit true, ohne die aus budget.skip
  swaps?: [{ item: "<itemId>", from: "<key>", to: "<key>" }] }   // aus s.swaps
```

- **Ist-Stand im Code:** `s.skip` ist ein Objekt `{ blockId: true|false }`, nur Block-IDs, „Doch machen“ setzt `false` (einheit/+page.svelte:426–427); das Zeitbudget schreibt seine Weglassungen in **dasselbe** Objekt (live.svelte.js, `skip = cut.skip`). Deshalb merkt `startSession` die Budget-Weglassungen zusätzlich als `plan.budget.skip` (Arbeitsbaum, siehe Kopf), sonst sind S9 und S12 nicht zu trennen. Fehlt bei einem Budget `budget.skip` (laufende Einheit eines älteren Stands), ist die Herkunft unbekannt; dann fehlt auch `skip`. Listen höchstens 25 Einträge, IDs höchstens 64 Zeichen (`plantrace.js`, G). `s.swaps` ist ein Objekt `{ itemId: key }` (einheit/+page.svelte:347–354), `from` kommt aus der Plan-Kopie.
- **`rv` im Code (U1):** heute `templates.updated` der Routine beim Start (`live.svelte.js`, `plan.rv = routine.updated`). Das ändert sich auch beim Umbenennen, Sortieren und Archivieren. Dieses Konzept verlangt den Fingerabdruck (nächster Punkt); die Umstellung muss vor dem Merge von U1 fallen, weil danach geschriebene Werte bleiben (Frage an den Nutzer, Abschnitt 8).
- **`rv` als Fingerabdruck** (z. B. FNV-1a über das kanonische JSON von `blocks` ohne `name`, `hint`, `minutes`): bleibt bei Umbenennen, Sortieren und Archivieren gleich, ändert sich nur bei inhaltlichen Änderungen. Berechnet auf den Blöcken der Vorlage, wie sie die Einheit beim Start hatte (auch offline aus dem Katalog-Cache), **vor** `cutPlan`.
- Geschrieben nur von der Einheit (`finish`, einheit/+page.svelte:833–850) im selben `sessions`-Create über die Outbox (outbox.js:89 sendet `...it.session`). Es gibt keine neue Kind-Tabelle und damit keinen neuen Fortschrittsschritt.
- Fehlt das Feld, gilt „unbekannt“. Das betrifft **alle Einheiten vor U1**, alte Outbox-Einträge, alte Clients, laufende Einheiten älterer Stände und nachgetragene Einheiten. Solche Einheiten zählen für S5 und S7–S13 nicht.
- `rv` muss beim Start in die Plan-Kopie (`s.plan.rv`). Laufende Einheiten älterer Stände haben es nicht, dann fehlt `rv`.
- Bearbeiten verliert das Feld nicht: Server-Einheiten werden per Batch nur mit den Feldern aus `sessionFields` geändert (edit.js:186–198), wartende über `applyToPending` mit `...entry.session` (edit.js:264–268). Hier ist keine Code-Änderung nötig, nur ein Test. Alte Clients ändern ebenfalls nur einzelne Felder (zu prüfen an der alten App, siehe Unsicherheiten).
- Wird eine Einheit nachträglich bearbeitet (Übung hinzugefügt, Dauer geändert), passt `plan_trace` evtl. nicht mehr zu den Sätzen. Das ist hinnehmbar (G), weil S7 den Median nimmt und S10–S13 Mehrheiten brauchen.
- `plan_trace` steht nie im CSV, nie in Health, nie in Push oder lokalen Mitteilungen. Es sind keine Gesundheitsdaten, aber es gilt dieselbe Linie.
- `buildEntries` gibt heute weder `template` noch `sets_planned` weiter (stats.js:62–115). `loadStatsData` lädt `template` und `sets_planned` schon (stats.js:32), `plan_trace` und `prep_done` müssen in `fields` dazu. Für wartende Einträge kommen `tplId` (bzw. `tplKey`) aus dem Outbox-Eintrag und `plan_trace`/`prep_done` aus `o.session`. Der Cache `tl-stats` wird dadurch etwas größer (Größenordnung 100–300 Byte je Einheit).

---

## 3. Ablauf und Oberfläche

### Einstiege (eine Verzweigung, ein Ziel)
- **/plan:** Der Knopf heißt „Plan prüfen & anpassen“. Mit eigener Kraft-Routine geht es in den Vergleich, ohne eigene in den Anlege-Pfad: bis zum Onboarding der bisherige Planvorschlag, danach die Onboarding-Schritte „Training“ bis „Dein Plan“ (`einfach-onboarding.md` 4.6). So entstehen keine Dubletten.
- **Tipp `plan_review`:** Er führt hierher. Neu (G): Er löst auch ohne `plan_applied` aus, und zwar 56 Tage nach dem letzten `goal_log`-Eintrag bzw. der letzten inhaltlichen Routinenänderung (nicht `updated`, siehe Abschnitt 2; z. B. der neueste `upd:`-Zeitstempel oder ein Fingerabdruck-Wechsel). Sonst sieht ein Bestandskonto ohne `plan_applied` ihn nie (`minData` verlangt es, tips.js:391). Der Tipp `soll_missed` verlinkt ebenfalls hierher. Achtung: `soll_missed` misst **Sätze** (< 70 % der Soll-Sätze in 3 Wochen, tips.js:376–381), S4 misst **Krafttage**; beide können getrennt auslösen. Die Seite zeigt deshalb beim Einstieg über `soll_missed` die S14-Erklärung (Ursache), nicht S4.
- **Einstellungen → Trainingsprofil → „Plan neu vorschlagen“:** dieselbe Verzweigung. Das Onboarding (`einfach-onboarding.md` E7) ruft beim Neustart nur noch diese Verzweigung auf.
- **Onboarding:** Bestandskonten nie automatisch. Neue Konten ohne Routinen nehmen den Anlege-Pfad.
- Keine Mitteilung, kein Badge, kein Start-Popup.

### Seite `/plan/aktualisieren` (statt Sheet; ohne TabBar wie der Editor)
Der Vergleich ist bei mehreren Routinen länger als ein Sheet. Auf einer Seite bleibt „Warum?“ das einzige Sheet, so werden keine Sheets gestapelt.

**Ebene 1 (erster Blick, 390 × 844):**
- Kopf: „Aus deinen letzten 6 Wochen“ + Erfolgszeile (S22), eine Zeile.
- Danach je Routine eine Karte „Ganzkörper A · 3 Vorschläge“. Darin höchstens 3 Zeilen, der Rest unter „Weitere Vorschläge (n)“.
- **Eine Zeile pro Änderung:** Icon + Wort („Tauschen“, „Kürzen“, „Hinzu“, „Weg“, „Weglassbar“), dazu Vorher → Nachher („Aufwärmen 10 → 5 min“), ein Satz Begründung mit Daten („in 4 von 5 Einheiten über 70 min“), Checkbox, „Warum?“. Ein Zeilenmenü bietet „Nicht jetzt“ und „Nicht mehr vorschlagen“. Farbe nie allein, keine Ampel, kein `--warning`.
- Reihenfolge der Zeilen: Sicherheit (S1, S2, S3) → Plan (S4–S9, S12–S17, S24) → Leistung (S10, S18) → Komfort (S11). S1 und S3 stehen nie hinter „Weitere“ (Leitlinie „Nie verstecken“).
- **Wochenplan-Änderungen** (S4, S5, S23, S24) haben eine eigene Karte „Woche“. Jede Zeile, die das Soll ändert, nennt Soll vorher → nachher (Krafttage **und** Zone 2).
- **Hauptaktion fest unten:** „3 Änderungen übernehmen“, als einzige Primärfarbe. Offline ist sie gesperrt mit dem Hinweis „Speichern nur mit Netz“.
- Vorauswahl (G, offene Frage 4): Zeilen, die nur Routinen-Inhalt ändern, angehakt; **nicht** vorab angehakt sind Zeilen, die das Soll senken oder den Wochenplan ändern (S4, S5, S6, S23, S24), Varianten (S18 c) und Sicherheits-Tausche (S1, S3: der Nutzer soll die Alternative bewusst wählen). Abgewählte Zeilen gelten **nicht** als abgelehnt. Auch angehakt wird nichts ohne „Übernehmen“ gespeichert.

**Ebene 2 (Aufklapp-Bereiche unter den Karten):**
- „Sätze je Gruppe: Aktuell | Vorschlag“ (`VolumeTable`, Spalten wie im Planvorschlag). Das Ist steht nur im „Warum?“ von S14.
- „Plan-Check vorher/nachher“ (`compareChecks`, nur `regel`/`plan` zählen).
- „Was die App ausgewertet hat“: Zeitraum, Anzahl der Einheiten, ausgelassene Einheiten (nachgetragen, ältere App, vor der letzten Änderung).
- „Warum?“ (WhySheet): Daten, Regel, Quelle mit Evidenzart und Grenzen (z. B. „nur junge Männer“, „Leistungssport“, „Schwelle ist eine Setzung“).

**Zustände:**
- **Leer:** „Deine Routinen passen zu deinen Trainings.“ + Erfolgszeile + Textknopf „Ganz neuen Plan vorschlagen“.
- **Zu wenig Daten:** „Noch zu wenig Trainings seit der letzten Änderung, ab etwa <Datum> mehr.“ Es erscheinen nur Zeilen ohne Mindestdaten (S1, S2, S15, S17).
- **Ergebnis:** In einem Hinweis steht je Routine „übernommen“. Bei einem Teilfehler gibt es „Erneut speichern“ nur für die fehlende Routine, ohne `--warning`-Fläche (neutral, Icon `info`).

### Übernehmen, Rückgängig, Ablehnen
- **Übernehmen:** je Routine ein Update, die Woche über `changePlan`. Danach `refreshGoal` (bei Routinen-Änderungen ohne Wochenplan-Änderung eigens aufrufen, `savePlan` tut es nur für den Plan, planActions.js:12–16), `refreshPush` und `coach.plan_applied = heute` – wie heute beim Planvorschlag **nur mit ausgefülltem Trainingsprofil** (plan/+page.svelte:288–293), damit kein Profil nebenbei entsteht und ein Grabstein (`cleared`) bleibt. Das startet die Fristen von `soll_missed` und `plan_review` neu. Ein Hinweis mit 5 s Rückgängig deckt **alle** Routinen und die Woche ab.
- **Rückgängig:** alte `blocks` je Routine mit `format: 2` zurückschreiben, den alten Plan wieder speichern, den alten Wert von `plan_applied` wiederherstellen, danach erneut `refreshGoal` und `refreshPush`.
- **„Nicht jetzt“:** `users.tips.seen['upd:<signal>:<routineId>:<itemId|blockId>']` = `{ state: 'ok', until: +56 Tage }`. Die 8 Wochen ruhen wie `plan_review` (G).
- **„Nicht mehr vorschlagen“:** dasselbe mit `state: 'never'`.
- Es gibt **kein neues Feld**: `validTips` behält unbekannte Schlüssel, und `mergeTips` führt zwei Geräte je Schlüssel zusammen.
- Die Schlüssel enthalten keine Werte, ein neuer Vorher/Nachher-Wert hebt die Sperre also nicht auf.
- „Ausgeblendete Tipps zurücksetzen“ setzt auch diese zurück (`resetHidden` löscht alles außer `shown`, tips.js:146–147). `hiddenCount` (tips.js:152) zählt sie mit; die Beschriftung in den Einstellungen sollte „Ausgeblendete Tipps und Vorschläge“ heißen.
- **Größe:** `users.tips` hat `maxSize` 20 000 Byte (1796918600_user_coach_tips.js:10). Ein Eintrag wie `"upd:S10:<15 Zeichen>:kraft-bp-0":{"state":"never","first":"…Z","until":"…Z"}` braucht rund 120–130 Byte; 300 solche Einträge (`MAX_SEEN`) wären etwa 37 kB und würden am Server abgewiesen. Deshalb (G): kurze Schlüssel (Signal-Nummer, Routinen-id, Item-/Block-id), bei `upd:` kein `first`, höchstens 60 `upd:`-Einträge (älteste `ok` zuerst entfernen), und beim Schreiben `upd:`-Schlüssel archivierter Routinen und nicht mehr vorhandener Items abräumen. `validTips` verdrängt nur `shown` (tips.js:69–73), räumt diese also nicht selbst ab.

---

## 4. Technik

**Neues Modul `lib/planupdate.js` (rein, ändert nichts)**
- `planUpdate(ctx)` → `{ head, routines: [{ id, name, changes }], week: changes, skipped }`.
- `ctx` = Routinen, Katalog, `coach`, `goal_log`, Wochenplan, `entries` (`buildEntries` inkl. Outbox), `tips`, `now`, `legacy`, dazu `profile` und `body_log` (nur für Z1 und die BMI-Umsortierung, Abschnitt 5; nur lokal gerechnet, nichts davon im Ergebnis gespeichert).
- Je Signal eine Funktion `sN(ctx) → changes[]`. Schwellen stehen als benannte Konstanten mit (G)/(F)-Kommentar.

**Diff-Modell**
```
{ key: 'S10:<routineId>:<itemId>', signal, routineId, op: 'sets'|'swap'|'add'|'remove'|'z2min'|'warmMin'|'optional'|'link'|'planDay'|'bonus',
  at: { blockId, itemId? }, from, to, reason, data, sources: [nr], mark: 'G'|'F'|null, cat: 'sicherheit'|'plan'|'leistung'|'komfort' }
```
- `applyChanges(routine, changes)` ist rein und idempotent und arbeitet auf dem **Formular** (`toForm`, routine.js:207), weil `validateRoutine(form, exercises)` nur Formulare prüft (routine.js:286). Jede Änderung prüft ihre Vorbedingung `from` und meldet sonst „veraltet“ statt zu überschreiben. Danach `validateRoutine`, dann derselbe Weg wie der Editor: `fromForm` (normalisiert Gruppen über `normalizeGroups`, schätzt `minutes`, routine.js:243–281) und `assignBlockIds`.

**Regeln für bestehende Routinen (alte Clients)**
- Update über `saveRoutine(routine, form)` (routine.js:438–445: `templates.update(id, { name, kind, blocks: assignBlockIds(...), format: 2 })`), nicht nach dem Muster von `renameRoutine` (das schickt nur den Namen).
- **Item-IDs bleiben**, auch beim Tausch (so macht es auch der Editor). Neue Items bekommen `newItem` (`i<6>`, routine.js:354).
- **Block-Alt-IDs:** `assignBlockIds` vergibt `warm`/`cardio`/`prep`/`kraft` immer dem **ersten** Block der jeweiligen Rolle neu (routine.js:105–121). Entfernt oder verschiebt eine Änderung diesen ersten Block, wandert die Alt-ID auf einen anderen Block. Regel (G): Plan aktualisieren verschiebt keine Blöcke und entfernt einen Block nur, wenn kein anderer Block derselben Rolle existiert; sonst nur „weglassbar“. Test: Alt-IDs aller verbleibenden Blöcke unverändert.
- Dehn-Items nie mit `seconds`, Cardio-Dauer über die Minuten im Formular (`fromForm` setzt `items[].seconds` = Minuten × 60, Bereich 1–180 min) und `block.minutes`.
- `validateRoutine` läuft vor jedem Speichern; ein Fehler macht nur diese Routine „nicht übernehmbar“ mit Hinweis.
- Entfernen heißt aus `items` nehmen. Übungen und Routinen werden nie hart gelöscht.
- **Verlauf je Übungs-Key bleibt**, weil `set_logs.exercise` unverändert bleibt. Ein Tausch fängt für die neue Übung mit deren eigenem Verlauf an.

**Konflikte**
- Vor dem Übernehmen jede Routine neu laden. Weicht `updated` ab, wird die Routine übersprungen („inzwischen geändert, bitte neu prüfen“). Hier ist `updated` richtig (jede Server-Änderung, auch ein Umbenennen, soll neu geprüft werden); nur für die Datenauswahl gilt der Fingerabdruck.
- Ein offener Editor-Entwurf (`tl-routine-draft:<id>`) gilt als Konflikt, mit dem Hinweis „Entwurf im Editor offen“.

**Wochenplan und Soll**
- `changePlan` wandert aus `plan/+page.svelte` (Zeile 87, mit `toast` und Rückgängig) nach `planActions.js`, damit Seite und Vergleich es teilen; den Toast-Teil als Rückgabe (Rücknahme-Funktion) statt als Seiteneffekt.
- Plan-Einträge nur über `planEntry` (`routine` String, `optional` Bool).
- `refreshGoal` schreibt den Eintrag der laufenden Woche (`withGoal`), vergangene Wochen behalten ihr Soll.

**Offline**
- Der Vergleich lässt sich offline aus `tl-stats` und der Outbox berechnen und ansehen.
- Übernehmen geht nur online, wie bei Routinen. Kein lokaler Entwurf.

**Svelte 5**
- Vor `templates.update` und `coach.set` immer `$state.snapshot`.
- `markShown` des Tipps nur in `onMount`.
- Leerraum mit `{' '}`.

**Tests (im selben PR wie der Code)**
- **Unit `planupdate.test.js`, je Signal:**
  - unter den Mindestdaten → nichts
  - genau an der Schwelle → Vorschlag
  - Daten vor `rv` und ohne `plan_trace` werden ignoriert
  - wartende Outbox-Einheiten zählen mit
  - Grenzfälle: S4 nie unter 2 Krafttage, ab 65 nie unter 2 Einheiten bzw. 2 Sätze, Zone-2-Soll-Änderung im Text; S7/S12 nie an der Schulter-Vorbereitung oder an Pausen; S1 mit `LEGACY_AVOID` (Bestandskonto ohne Entscheidung) bzw. ohne (neues Konto); S10 nur bei gleichem Ziel, `reps` bei Wechsel Zeit ↔ Wdh; S12 zählt Budget-Weglassungen (`budget.skip`) nicht; S18 nur Gewicht × Wdh, höchstens 1 Variante
  - alle Punkte aus „Grenzfälle“ (Abschnitt 2): Pause-Wochen, Wiedereinstieg, nachgetragene Einheiten, getauschte Items, archivierte Routinen, vergessene Einheit, Zeitzone
  - Fingerabdruck: Umbenennen, Sortieren, Archivieren ändern `rv` nicht; Sätze/Übung ändern ihn
- **Unit `applyChanges`:** Item-IDs unverändert, neue `i<6>`, Alt-IDs aller verbleibenden Blöcke unverändert (auch wenn ein Block entfernt wird), `format: 2`, Gruppen normalisiert, Dehnen ohne `seconds`, idempotent, Vorbedingung verletzt → „veraltet“, `validateRoutine` ohne Fehler.
- **Unit für Ablehnen und Speichern:** `tips.seen` `upd:`-Ruhezeit, `never`, Zusammenführen zweier Geräte, Aufräumen, Obergrenze 60 `upd:`-Einträge und serialisierte Größe von `tips` unter 20 000 Byte bei vollem Bestand.
- **Unit `outbox`/`stats`/`live`:** `plan_trace` im Create; alter Eintrag ohne das Feld lädt hoch; `buildEntries` gibt `template` (bzw. `tplId`), `sets_planned`, `prep_done` und `plan_trace` weiter, auch für wartende Einträge; `startSession` mit Budget merkt `plan.budget.skip`; `skip` enthält nur `true`-Einträge ohne die aus `budget.skip`; Budget ohne `budget.skip` (älterer Stand) → kein `skip`; `edit.js` (Server und wartend) lässt `plan_trace` stehen.
- **E2E `planupdate.spec.js`** (`mock-api` mit `presetSessions` inkl. `plan_trace`, `timezoneId: 'Europe/Vienna'`):
  - Vergleich zeigt Zeilen mit „Warum?“
  - abwählen → nur ausgewählte Änderungen im `templates`-Update-Body, mit `format: 2` und unveränderten Item-IDs
  - Rückgängig stellt Blöcke, Plan und `plan_applied` wieder her
  - „Nicht jetzt“ übersteht Neuladen
  - offline → Übernehmen gesperrt
  - Leerzustand
  - 360 px ohne horizontales Scrollen (`ui.spec.js`), genau eine Primäraktion (`ersterblick.spec.js` gibt es noch nicht, er kommt mit E1 aus `einfach-onboarding.md`; bis dahin die Prüfung in `planupdate.spec.js`)
  - Pause-Wochen in `presetSessions` erzeugen keinen S4-Vorschlag
- **E2E `kompatibel.spec.js`:** alte laufende Einheit ohne `rv`, alter Outbox-Eintrag ohne `plan_trace`.
- **Datenschutz:**
  - `push.test.js`/`localNotify.test.js`: `planupdate.js` wird dort nicht importiert, `plan_trace` und Begründungstexte erscheinen in keinem Mitteilungstext.
  - `stats.test.js`: CSV ohne `plan_trace`.
  - `health.test.js`: Workout ohne diese Daten.
  - Go `push_test.go`: `scheduled.go` liest `plan_trace` nicht.
  - Smoke-Test: Migration läuft durch.

---

## 5. Abstimmung mit Zielen, BMI und „Einfach & Onboarding“ (entschieden 4. 12. 2026)

Grundlage: `ziele-steuerung.md` Abschnitt 5 (Z1–Z3) und `bmi-uebungen.md` Abschnitt 5 (B4/B5). Dort steht die Logik, hier nur, wie Plan aktualisieren sie nutzt. Gebaut wird beides einmal im Paket „Einfach & Onboarding“ (`einfach-onboarding.md` E5 Ziele, E6 BMI) und hier wiederverwendet (siehe U6). Alles in diesem Abschnitt ist (G), soweit keine Nummer dabei steht.

### 5.1 Ziele (Z1–Z3)

**Grundsatz wie im Planvorschlag:** Ziele verschieben nur Vorgaben. Je Stellschraube gilt das Maximum der Ziele. Profilangaben (`days.kraft`, `days.ausdauer`, `minutes`, `focus`, `prefs`, Einschränkungen, fehlende Geräte) gehen immer vor. Krafttage, Aufteilung und Übungsauswahl bleiben unberührt. **Ohne Ziele** (`goals` fehlt oder `[]`) bleibt Plan aktualisieren genau wie in Abschnitt 2 beschrieben.

**`goalWeights(coach, { weight, goalKg })`** (Name vorläufig): ein reiner Helfer, gebaut in E5 für `suggestPlan`, hier nur aufgerufen. Er liefert:
- `w(key)`: 0 (nicht gewählt) oder 1–3 (`GOALS`/`GOAL_WEIGHTS`, coach.js:30–34).
- **Richtung aus Z1:** aktuelles Gewicht = neuester `body_log`-Eintrag mit `kg`, sonst `profile.weight_kg`; Ziel = `profile.goal_kg`. Mehr als 0,3 kg darunter → Abnehmen; innerhalb ±0,3 kg → erreicht; darüber → Zunehmen (keine eigene Stellschraube); ohne Zielgewicht oder ohne aktuelles Gewicht → keine Richtung. Die Spanne als gemeinsame Konstante mit `goalForecast` (body.js:160), nicht neu schreiben.
- **Ausdauer-Wochenziel W** (Maximum, Werte (G)): gesundheit ≥ 1 → 150 [6]; ausdauer 1 / 2 / 3 → 150 / 225 / 300 [6]; gewicht → beim Abnehmen 150 / 200 / 250 [71][61], sonst 150.
- **Kürz-Vorrang:** Ausdauer-Seite A = max(w ausdauer, w gesundheit, w gewicht nur beim Abnehmen); Kraft-Seite K = max(w kraft, w muskel).

**Wirkung je Signal:**
- **S8 (mehr Zone 2):** Mit Zielen ersetzt W das Zone-2-Soll im Auslöser. Verglichen wird die geplante Ausdauer der Woche (Zone 2 an Krafttagen plus Ausdauer-Routinen an Soll-Tagen, gezählt wie `goalFromPlan`) mit W. Vorschlag: Zone 2 an Krafttagen in +5-min-Schritten bis 30 min (`ZONE2_MAX_SEC`, suggest.js:120). Eine Obergrenze von 40 min mit Zielen ist nicht entschieden (`ziele-steuerung.md`, „Nicht entschieden“) und wird ohne Entscheidung nicht gebaut. Mehrminuten kommen nur aus übriger Zeit (das ist der Auslöser von S8), `coach.minutes` geht vor, Sätze werden dafür nie gekürzt. S8 entfällt für eine Routine, bei der S6 auslöst (Zone 2 wird dort ohnehin nicht gemacht; sonst stünden Kürzen und Verlängern nebeneinander). Reicht das nicht, steht im „Warum?“ der neutrale Hinweis „Ausdauer: x von y min pro Woche – mit einem weiteren Ausdauertag erreichbar [6]“, ohne eigene Wochenplan-Zeile. Texte nennen keine Körperwerte. Beim Abnehmen: „Mehr Ausdauer, Kraft bleibt, um Muskelmasse zu halten [71][61].“
- **S15 (Schwerpunkt):** wie heute nur für `coach.focus` (etwa 10 Sätze [1][9]). Ein Sätze-Ziel 10 für alle großen Gruppen mit Muskel-Ziel ist nicht entschieden und wird ohne Entscheidung nicht gebaut. Plan aktualisieren bleibt bei „+1 Satz“ (bis 3 je Übung wie die Schwerpunkt-Schleife, suggest.js:417; nur wenn S7 nicht auslöst); ein Zusatz-Item gibt es nur über „Ganz neuen Plan vorschlagen“ (minimaler Diff).
- **Kürzen (S7, S9):** A ≥ K oder keine Ziele: Reihenfolge wie in Abschnitt 2. K > A: S7 setzt die Zeile „Zone 2 kürzen“ (bis 15 min) vor „−1 Satz“, S9 rechnet mit `cutPlan(blocks, X, { zone2First: true })` (neue Option aus E5). Untergrenzen bleiben: ≥ 2 Sätze je Übung [1], Zone 2 ≥ 15 min (G), Pausen nie.
- **Zielunabhängig bleiben:**
  - S4: Ziele ändern keine Krafttage.
  - S6: Kürzen bei verfehltem Zone-2-Soll bleibt; mit Zielen nennt das „Warum?“ zusätzlich W.
  - S18: Übungsauswahl; der Zusatz „Halten ist auch in Ordnung“ entfällt, weder [1] noch `ziele-steuerung.md` decken ihn.
  - S23: nur Option, nur ohne `coach.days.kraft`.
  - S24.
- **Z2 (schwerer Bereich an der ersten Hauptübung) wird in Plan aktualisieren nicht nachgezogen.** Z2 hebt dort die Pause auf 120 s, und Pausen ändert Plan aktualisieren nie (Abschnitt 2). Außerdem ist ein Ziel kein Signal aus den Trainings. Z2 wirkt nur über „Ganz neuen Plan vorschlagen“. Der Hinweis in `ziele-steuerung.md` Z2 („relevant für vorhandene Übungen in Plan aktualisieren“) greift erst, wenn das anders entschieden wird.

### 5.2 BMI-Umsortierung (B4/B5)

**Kandidatenwahl wie im Planvorschlag.** Wo Plan aktualisieren eine Übung vorschlägt, gilt dieselbe Reihenfolge wie `ranking` (suggest.js:202):
1. Ausschlüsse wie heute: archiviert, fehlendes Gerät, „Lieber nicht“, gemiedene Belastung.
2. Sortierung: bei selbst gesetzter Vorliebe `liked → asks → floor → hist → idx`, bei der Automatik `liked → asks → hist → floor → idx`. Eine Übung mit Verlauf ≥ 3 Einheiten bleibt also vorn (kein unnötiger Wechsel [12]).

Ob die Automatik greift, entscheidet dieselbe Funktion wie im Vorschlag (`easeOf` aus `lib/ease.js`, `einfach-onboarding.md` E6 und `bmi-uebungen.md` 5.2). Sie greift, wenn die Vorliebe `true` ist, oder wenn sie fehlt und alle drei Bedingungen gelten:
- BMI ≥ 30 (Gewicht wie bei Z1, Größe `profile.height_cm`)
- Gegenprobe greift nicht: Taille fehlt oder Taille/Größe ≥ 0,5 (bei jedem BMI ≥ 30, ab 35 ganz als (G))
- Plan aktualisieren zählt ausdrücklich zu den Flächen mit Automatik (`bmi-uebungen.md` 5.2)

**Je Signal:**
- **S1, S2:** vorgeschlagene Ersatzübung.
- **S18 (c):** Variante.
- **S11, S13 (tauschen):** Die Kandidaten, die über dem Picker als Vorschlag stehen, kommen in dieser Reihenfolge. Der Picker selbst (Alternativen → Zuletzt → Eigene → Alle A–Z) bleibt unverändert.
- **S10:** Die Übernahme betrifft Y, also die eigene Wahl aus den Tauschdaten. Die Sortierung ändert daran nichts. Ist Y inzwischen ausgeschlossen (archiviert, fehlend, gemieden, „Lieber nicht“), gibt es keinen S10-Vorschlag, X bleibt.

**Leitplanken hier:**
1. **Nur umsortieren:** Die Menge der Kandidaten bleibt gleich. Ist nur eine Bodenübung übrig, bleibt sie, und das „Warum?“ sagt: „Hier gab es keine passende Übung ohne Boden.“
2. **Sichtbar:** Eine Zeile, deren Kandidat sich durch die Automatik ändert, trägt in der Begründung „ohne Boden zuerst, weil BMI ≥ 30“. Ihr „Warum?“ zeigt den maßgeblichen Text aus `bmi-uebungen.md` 5.4: neutral, ohne BMI-Wert, Taillen-Satz ohne Nummer, bis NICE NG246 1.9.14 geprüft ist. Dazu steht auf Ebene 1 eine Kopfzeile „Übungen ohne Boden zuerst, weil BMI ≥ 30 · Warum? · Nicht nötig“ als Textzeile ohne Primärfarbe (die Hauptaktion bleibt „Übernehmen“), nur wenn die Automatik mindestens einen Kandidaten ändert.
3. **Abschaltbar:** In der Kopfzeile und im „Warum?“ steht „Nicht nötig“, mit demselben Verhalten wie im Vorschlag (E6): `prefs.floor`/`prefs.impact` = `false`, nur für fehlende Felder, über `saveCoach`, mit 5 s Rückgängig. Danach rechnet der Vergleich neu. Die Abschaltung gilt dann auch im Planvorschlag. Eine selbst gesetzte Vorliebe gilt unabhängig vom BMI.
4. **Gegenprobe Taille:** wie oben.

**Weitere Regeln:**
- **Stoßbelastung (`impact`):** Plan aktualisieren ändert keine Cardio-Aktivität, deshalb wirkt hier nur `floor`.
- **Was es nicht gibt:**
  - kein Signal „BMI hoch → tauschen“
  - keine Plan-Check-Regel
  - kein BMI in Kopf- oder Erfolgszeile
  - S3 bleibt an den Schulterwert gebunden, nicht an Körperdaten
- **Z1 und B5 sind getrennt:** Beide lesen dasselbe aktuelle Gewicht. Abnehmen löst kein Umsortieren aus, BMI ≥ 30 kein Abnehmen.
- **Datenschutz:** BMI und Taille/Größe nur lokal rechnen, nie speichern; Gewicht, Größe, Taille und Zielgewicht werden nur gelesen. Nichts davon in Push, lokale Mitteilungen, CSV oder Health. Begründungstexte ohne Körperwerte.

### 5.3 `einfach-onboarding.md`

- Leitlinien beachtet: eine Hauptaktion, Details auf Ebene 2, keine gestapelten Sheets, Sicherheit nie versteckt.
- Die Vergleichszeilen (`ChangeList.svelte`) einmal bauen und im Onboarding wiederverwenden („Dein Plan“ zeigt bei bestehendem Plan nur die geänderten Tage, E7).
- Die Verzweigung anlegen/aktualisieren entsteht hier (U5). Das Onboarding (E7) und „Plan neu vorschlagen“ (Einstellungen → Trainingsprofil, /plan) rufen sie nur auf.

### 5.4 Musterbuch `p-planupdate.mjs`

- Zeile „Beinstrecker weg“ auf (G) setzen bzw. nur über S13 auslösen.
- Teilfehler ohne `--warning-soft`.
- Um Abgleich-Zeilen (S7, S10, S12) und die Erfolgszeile ergänzen.

---

## 6. PR-Schnitte

| PR | Inhalt | Tests | Risiken |
|---|---|---|---|
| **U1 Datenbasis (sofort)** | Migration `sessions.plan_trace` (umgesetzt: Commit 0e0c376 mit `rv = templates.updated`; `plan.budget.skip` im Arbeitsbaum; vor dem Merge `rv` auf den Fingerabdruck umstellen oder `updated` bewusst hinnehmen, Abschnitt 8); `s.plan.rv` (Fingerabdruck) und `plan.budget.skip` beim Start; `finish` und Outbox schreiben das Feld; `loadStatsData` lädt `plan_trace` und `prep_done`; `buildEntries` mit `template`/`tplId`, `sets_planned`, `prep_done`, `plan_trace` (`edit.js` braucht keine Änderung, nur Tests) | outbox-, stats-, live-, edit-Unit; `kompatibel.spec`; `session.spec` (Tausch, Weglassen, Budget landen im Create, Budget-Weglassungen getrennt); Datenschutz CSV/Health; Go-Smoke | alte Clients beim Bearbeiten (Feld darf nicht verloren gehen); `maxSize`; ohne U1 sammeln sich keine Daten, deshalb zuerst |
| **U2 Quellen** | 80–85 und 86 (optional) aus `quellen-neu.md` in den Trainer-Bericht (Abschnitt 9) und `sources.js`, Wortlaut am Datensatz abgleichen; 61–79 trägt `einfach-onboarding.md` E4 ein. Status-Korrekturen: [27] und [51] jetzt am Volltext gelesen, [10] stützt den Faktor 0,5 in `volume.js`, Kommentar (G) → [10] + (G) für die Zuordnung | `sources.test.js` (keine 22/23/60, Nummern eindeutig, Kurznamen eindeutig: Smith 2017 (Schmerz) ≠ [18]) | Die erwartete Liste in E4 ist exakt: Jede nicht aufgenommene optionale Nummer (62, 67–70, 77–79, 86) dort weglassen. Offene Punkte vor dem Eintragen: [5] PAR-Q+, NICE NG246, [1] bei Adipositas (Abschnitt 7) |
| **U3 Logik** | `planupdate.js` (S1–S18, S21–S24), `slotOf`, Fingerabdruck, `applyChanges`; `changePlan` nach `planActions.js`; Ablehnen über `tips.seen` mit Größenbegrenzung | Unit je Signal und Grenzfall (Abschnitt 2 und 4) | Schwellen-Feintuning; Matching bei S13/S18; `tips`-Größe |
| **U4 Oberfläche** | `/plan/aktualisieren`, `ChangeList.svelte`, Speichern je Routine mit Konfliktprüfung, ein Rückgängig für alles, Ergebnis/Teilfehler | `planupdate.spec.js`, `ui.spec` (Touch-Ziele, 360 px), `ersterblick` | Rückgängig über mehrere Routinen bei Teilfehler; Entwurf im Editor |
| **U5 Einstiege** | Verzweigung auf /plan, Tipp `plan_review` (auch ohne `plan_applied`) und `soll_missed` mit Link, Einstellungen → Trainingsprofil „Plan neu vorschlagen“; Plan-Regel-Diff aus `suggestPlan` (`buildDay` gibt `slot` aus, nur wo der Plan-Check auslöst) | tips-Unit, plancheck-/suggest-Specs, coach.spec | Dubletten durch alten Anlege-Pfad; der Tipp soll nicht häufiger erscheinen |
| **U6 Ziele und BMI** (gebaut im Paket „Einfach & Onboarding“, E5/E6; **Ziele umgesetzt mit E5**, `docs/protokoll/2026-12-05-einfach-e5.md`, BMI folgt mit E6) | nach Abschnitt 5: `goalWeights` und `cutPlan(…, { zone2First })` aus E5 in S7, S8, S9 (S15 nur, falls das Sätze-Ziel entschieden wird); `easeOf` (`lib/ease.js`) aus E6 in der Kandidatenwahl von S1, S2, S11, S13, S18 (c); „Nicht nötig“ im „Warum?“ | Unit `planupdate.test.js`: ohne Ziele und ohne Automatik identisch zu U3; S8 mit W (Abnehmen 150/200/250, darüber, ±0,3 kg und ohne `goal_kg` 150; nie über 30 min, 40 min nur nach Entscheidung; `minutes` geht vor); S15 nur `focus` (alle großen Gruppen nur nach Entscheidung); K > A „Zone 2 kürzen“ vor „−1 Satz“; Z2 ändert keine Wdh und Pausen; Kandidatenmenge gleich mit/ohne Automatik, einzige Bodenübung bleibt, Verlauf ≥ 3 bleibt vorn, `false` nie, `true` immer, Gegenprobe; kein Signal „BMI“; Begründungstexte ohne Körperwerte | bis E5/E6 läuft Plan aktualisieren wie ohne Ziele und ohne Automatik; Ziel- und BMI-Logik nur einmal bauen |

Reihenfolge: U1 → (U2 parallel) → U3 → U4 → U5; U6 erst mit E5/E6 im Paket „Einfach & Onboarding“ (Paketreihenfolge #29 → Redesign → Übungsmedien → Einfach & Onboarding → Freunde). Vor jedem Commit `npm run test:unit`, `npm run build`, `npm run test:e2e`, bei U1 zusätzlich `go test ./...`.
Allgemeines Risiko: Die Signale S5 und S7–S13 liefern erst nach U1 Ergebnisse: Bei Ganzkörper A/B läuft jede Routine einmal pro Woche, also 3 Wochen für S7 (3 Einheiten) und 4 Wochen für „3 von 4“; jede inhaltliche Routinenänderung setzt das zurück. Bis dahin zeigt U4 vor allem S1, S2, S3, S4, S6, S14, S15, S17, S18 und S24 (sie brauchen kein `plan_trace`).

---

## 7. Neue Quellen (Nummern aus `quellen-neu.md`)

Maßgeblich ist die zusammengeführte Liste **`quellen-neu.md`** (61–86, ohne Doppelte, keine davon schon in `sources.js`). Dort stehen Titel, Evidenzart, Prüfstand und Link; hier nur, wofür Plan aktualisieren sie braucht. Die früheren Platzhalter dieses Dokuments sind ersetzt: 71 → 80, 72 → 81, 73 → 82, 74 → 83, 75 → 84, 76 → 85, 77 → 86. Aufnahme in den Trainer-Bericht (Abschnitt 9), `sources.js` und `sources.test.js` erst in der Umsetzung (U2); bis dahin stehen die Stellen im Code als (G). Nie 22, 23, 60.

**Eigene Quellen von Plan aktualisieren (80–86).** Laut Recherche geprüft, am Original bzw. nur als Zusammenfassung. In der Gegenprüfung mit Zitat nachgelesen: Foster 2001 (Abstract: „the session RPE method is a valid method of quantitating exercise training during a wide variety of types of exercise“; untersucht: Rad und Basketball), Coleman 2024 (Volltext), Halson 2014 (Conclusions), Meeusen 2013 (Abstract); die Zitate stehen bei S19 bzw. in Abschnitt 2. Teixeira 2012, Smith 2017 (Schmerz) und Fyfe 2022 hat die Gegenprüfung **nicht** erneut gelesen.

| Nr. | Kurzname | Prüfstand | Evidenzart (Kurzform) | Wofür |
|---|---|---|---|---|
| 80 | Foster 2001 | nur Zusammenfassung | Einzelstudie (Validierung an Rad und Basketball, nicht Krafttraining) | S21; belegt auch die bestehende Kennzahl Anstrengung/Trainingslast (CLAUDE.md nennt sie, `sources.js` nicht) |
| 81 | Coleman 2024 | am Original | RCT (n = 39, Trainierte; Deload = komplette Pause; nur das Beintraining betreut; vom Anbieter Renaissance Periodization finanziert, „had a role in the study design and preparation of the manuscript“) | keine Pausenwoche (S19) |
| 82 | Halson 2014 | am Original | narratives Review (Leistungssport) | kein einzelner Ermüdungsmarker, Trend statt Einzelwert (Abschnitt 2, S19) |
| 83 | Meeusen 2013 | nur Zusammenfassung | Expertenkonsens | einzelner Leistungsabfall löst nichts aus (Abschnitt 2) |
| 84 | Teixeira 2012 | am Original | Review (systematisch, überwiegend Beobachtungsstudien) | S22 informatives Feedback; Optionsmenü ohne Druck (Gestaltung bleibt (G)) |
| 85 | Smith 2017 (Schmerz) | am Original | Meta-Analyse (7 RCTs, chronischer Schmerz, therapeutisches Setting) | nur neutraler Ton bei S3 (nicht auf operierte Schultern übertragbar); unterscheidet sich von [18] Smith 2014 |
| 86 | Fyfe 2022 (optional) | nur Zusammenfassung | narratives Review | „kürzer statt aufhören“ bei S4 (Adhärenz); „Minimaldosis wirkt“ deckt schon [1] (zitiert Fyfe als Ref. 177) |

**Aus den anderen Recherchen hier verwendet** (über Abschnitt 5): [71] Donnelly 2009 und [61] Oppert 2021 (EASO) für S8 beim Abnehmen. Für die BMI-Umsortierung zitiert Plan aktualisieren selbst nichts Neues; das „Warum?“ übernimmt den Text aus `bmi-uebungen.md` 5.4 mit dessen Nummern ([61], [70]; [63] erst nach Prüfung, siehe unten).

**Nicht aufnehmen:**
- **Rhodes & Kates 2015:** nur korrelativ; [55] und [17] decken das Argument schon ab.

**Vor der Umsetzung zu klären** (`quellen-neu.md`, „Korrekturen“):
- **[5] PAR-Q+:** Der Trainer-Bericht führt die Quelle als geprüft (P-C16), in der Recherche zu Plan aktualisieren war sie nicht abrufbar. Die bestehende Verwendung (Tipp `clearance`) bleibt. Hier wird sie nicht als Beleg verwendet, bis sie erneut am Original geprüft ist.
- **NICE NG246 (neu 63):** `body.js` zitiert die Leitlinie schon, in `sources.js` fehlt sie. Die Fundstellen 1.9.10–1.9.14 haben die Recherchen nicht am Original geprüft. Hier betrifft das nur das „Warum?“ der BMI-Umsortierung (Taillen-Satz bis dahin ohne Nummer, Abschnitt 5.2).
- **[1] ACSM 2026:** Laut Code-Analyse gilt die Leitlinie nicht bei Adipositas; das ist am Original noch nicht geprüft. Plan aktualisieren nutzt [1] nur für allgemeine Regeln (≥ 2 Sätze, etwa 10 Sätze, Häufigkeit, Variation), nicht als Beleg für Regeln bei Adipositas. S8 beim Abnehmen stützt sich auf [71][61].

**Korrekturen an bestehenden Einträgen:**
- **[11] Iversen:** `quellen-neu.md` führt die Zitate aus der Code-Analyse als ungeprüft. Die bei S7, S14 und S15 verwendeten Zitate hat die Gegenprüfung hier am Volltext bestätigt (Abschnitt 9). Nicht geprüft sind die [11]-Aussagen bei S4, S9 und S10 sowie „machines may not be well-suited to certain body-types“ (betrifft nur B5); bis zur Prüfung stehen diese Stellen im Code als (G).
- **[28] Baz-Valle:** Motivationsdaten nur n = 15, zufällig gewechselt wurden auch die Wdh-Bereiche. Die Studie trägt **nicht** das Übernehmen einer Tauschübung.
- **[12] Kassiano:** meint Variation für denselben Zielmuskel, nicht ein anderes Muster.
- **[2] Häufigkeitsstufen:** durch [1] relativiert (nur für Muskelaufbau; für Kraft zeigt [10] einen Häufigkeitseffekt).
- **[1] „progression is not necessary“** (stand vorher bei S18): steht so nicht in [1]. Gefunden wurde nur „not necessary“ zum Training bis zum Versagen und das Gegenteil zur Progression („provided that progression … and adherence are core principles“). Ebenso nicht gefunden: „höherer Reiz über Last, Volumen, Häufigkeit, Übungsauswahl oder Dauer“. Beides entfernt.
- **[1] als Beleg für „Freude“** (stand vorher bei S10): [1] nennt Individualisierung und Adhärenz nur allgemein und erklärt Adhärenz für „beyond the scope“. Entfernt; [11] trägt „availability, and personal preferences“.
- **[49]** trägt bei S3 nur „Schulter häufig betroffen, Risikofaktoren“; die Tausch-Regel bleibt (F), wie im Tipp `shoulder_rise` (`sources: [49, 45, 46, 'F']`).

---

## 8. Offene Fragen (am 4. 12. 2026 nach Empfehlung entschieden, siehe `entscheidungen.md` A1–A5)

1. **Neues Feld `sessions.plan_trace`** (Tausch, Weglassen, Zeitbudget, Routinenstand; nur App-intern, nicht im CSV): einverstanden? Ohne das Feld entfallen S5 und S7–S13 bzw. sind nur geschätzt. Das Feld ist in U1 schon gebaut (Commit 0e0c376 auf dem Arbeitsbranch, nicht auf `main`); ohne Zustimmung wird U1 nicht gemergt. Ab U1 sind neue live erfasste Einheiten von nachgetragenen unterscheidbar; ältere Einheiten haben das Feld nie. Ein Feld „nachgetragen“ gibt es weiterhin nicht.
2. **Schwellen (G):** „3 von 4 Einheiten bzw. Wochen“, „Ziel + 10 min“, „Nicht jetzt ruht 8 Wochen“: passt das, oder lieber vorsichtiger (seltener Vorschläge)?
3. **Soll verfehlt (S4):** Darf der Vorschlag einen Krafttag zu „Bonus“ machen (Soll bleibt ≥ 2)? Und soll ein Halteplan mit 1 Krafttag (unter der Leitlinie) auf Wunsch angeboten werden oder nie?
4. **Vorauswahl:** Vorschlag jetzt: Routinen-Inhalt vorab angehakt, Soll-/Wochenplan-Änderungen, Varianten und Sicherheits-Tausche nicht (Abschnitt 3). Oder lieber gar nichts vorab angehakt?
5. **Quellen – entschieden (4. 12. 2026, B6):** Ja, über die zusammengeführte Liste `quellen-neu.md` (61–86, ohne Doppelte). Plan aktualisieren bringt 80–85 und optional 86 mit (U2), bis dahin stehen die Stellen im Code als (G). Vor dem Eintragen zu klären: [5] PAR-Q+, NICE NG246, [1] bei Adipositas (Abschnitt 7) und die Zitierfähigkeits-Lesart (`quellen-neu.md`).
6. **Routinenstand `rv` (neu):** U1 speichert heute `templates.updated`. Das Konzept verlangt einen Fingerabdruck der `blocks`, weil `updated` sich auch beim Umbenennen, Sortieren und Archivieren ändert (Abschnitt 9 Nr. 1). Vor dem Merge von U1 umstellen (Empfehlung) oder `updated` bewusst hinnehmen?

---

## 9. Gegenprüfung (4. 12. 2026)

Unabhängig gegen den Code (Stand `HEAD` a49727a; Zeilenangaben dort) und die Quellen geprüft. Hinweis (Stand nach der Gegenprüfung): U1 ist inzwischen als Commit 0e0c376 auf dem Arbeitsbranch (`plantrace.js`, Migration `1797005000_session_plan_trace.js`, `edit.js`, `live.svelte.js`, `outbox.js`, `stats.js`, `einheit/+page.svelte`; nicht auf `main`). Punkt 2 (Budget-Trennung `budget.skip`/`skip`) liegt im Arbeitsbaum, noch nicht committet. Punkt 1 ist offen: der Commit speichert `rv = templates.updated` (Abschnitt 8 Frage 6).

**Stichproben im Code (Datei:Zeile, Ergebnis)**
| # | Aussage im Konzept | Code | Ergebnis |
|---|---|---|---|
| 1 | `rv` = `templates.updated` trennt „Routine geändert“ | routine.js:450 (`renameRoutine`), 453–455 (`saveRoutineOrder` schreibt `sort`), 448–449 (archivieren) | **falsch**: `updated` ändert sich auch ohne Inhaltsänderung → Fingerabdruck der `blocks` |
| 2 | `skip` = `["<blockId>" \| "<itemId>"]` aus `s.skip` | einheit/+page.svelte:427 (Objekt, nur Block-IDs, Umschalten auf `false`), live.svelte.js:34–35 (Budget schreibt in dasselbe `skip`, `changes` nur Texte) | **ungenau**: nur Block-IDs, `false`-Einträge filtern, Budget-Weglassungen getrennt (umgesetzt als `budget.skip`) |
| 3 | `swaps` als Liste | einheit/+page.svelte:347–354 (`s.swaps` = Objekt Item-ID → Key) | stimmt in der Sache; `from` kommt aus der Plan-Kopie (ergänzt) |
| 4 | „Neues `edit.js` reicht `plan_trace` durch“ (muss geändert werden) | edit.js:186–197 (`sessionFields` nur bekannte Felder, Batch-Update), 264–268 (`...entry.session`) | Feld bleibt schon heute erhalten → keine Änderung nötig, nur Test |
| 5 | `buildEntries` gibt `template`, `sets_planned` weiter, „werden schon geladen“ | stats.js:32 (`fields` mit `template`, `sets_planned`, ohne `prep_done`), stats.js:62–115 (beide nicht weitergegeben, wartende ohne `tplId`) | **teilweise**: geladen ja, weitergegeben nein; `prep_done`/`plan_trace` fehlen in `fields` |
| 6 | Update „nach dem Muster von `renameRoutine`“, `validateRoutine` vor dem Speichern | routine.js:450 (nur Name), 286 (`validateRoutine(form, …)` prüft Formulare), 438–445 (`saveRoutine`) | **korrigiert**: über `toForm` → `validateRoutine` → `saveRoutine` |
| 7 | „Block-Alt-IDs werden nie umbenannt“, danach `assignBlockIds` | routine.js:105–121 (erster Block je Rolle bekommt die Alt-ID neu) | **Widerspruch**: Entfernen/Verschieben des ersten Blocks lässt die Alt-ID wandern → Regel „nicht verschieben, nur entfernen, wenn kein zweiter Block der Rolle“ + Test |
| 8 | S3 „Anstieg gegen den Median der 8 davor (bestehende Regel)“, Tags `abd_er`/`behind_neck`/`overhead` | tips.js:327–328 (`jump` **oder** `rising`), 330 (nur `abd_er`/`overhead`) | **ergänzt**: zweite Bedingung, Tag-Liste angleichen |
| 9 | `soll_missed` verlinkt hierher „statt S4 doppelt zu erklären“ | tips.js:366–386 (misst Sätze, 70 %), S4 misst Krafttage | **verschiedene Größen** → Einstieg zeigt S14 |
| 10 | `plan_review` ohne `plan_applied` nie sichtbar | tips.js:391 (`minData` verlangt `plan_applied`) | stimmt |
| 11 | `coach.plan_applied = heute` nach Übernehmen | plan/+page.svelte:288–293 (nur mit ausgefülltem Profil) | **ergänzt**: gleiche Bedingung |
| 12 | Krafttag zu „Bonus“ senkt nur das Kraft-Soll | goal.js:84–90 (Bonus zählt gar nicht, auch nicht für Zone 2) | **Nebenwirkung** ergänzt: Zone-2-Soll sinkt mit |
| 13 | `validTips` behält unbekannte Schlüssel, `MAX_SEEN` verdrängt nur `shown`, Zurücksetzen löscht alle | tips.js:52–74, 146–147 | stimmt; **neu**: `tips` hat `maxSize` 20 000 (1796918600_user_coach_tips.js:10), 300 `upd:`-Einträge ≈ 37,5 kB → Begrenzung |
| 14 | S10 „Item-ID bleibt, nur `exercise`“ | routine/+page.svelte:289–298 (Editor tauscht so, passt `reps` bei Zeit ↔ Wdh an) | **ergänzt**: `reps` wie im Editor |
| 15 | S14 über `avgVolume` | volume.js:201–222 (Pause-Wochen gehen mit 0 ins Mittel) | **korrigiert**: Wochen mit Einheit |
| 16 | Nachgetragene Einheit: Schulterwert | edit.js:317 (Vorgabe 0) | Grenzfall ergänzt |
| 17 | `SLOT_ORDER`-Logik für S1 | suggest.js:19, 42 (nach Plätzen; bestehende Items haben keinen Platz) | **Lücke**: `slotOf` nötig |
| 18 | `ersterblick`-Spec | `web/tests/e2e/` enthält sie nicht; Vorschlag aus `einfach-onboarding.md` (E1) | korrigiert |

**Quellen (am Original nachgelesen)**
- **[1] ACSM 2026** (Volltext PMC12965823): „progression is not necessary“ und „höherer Reiz über Last, Volumen, Häufigkeit, Übungsauswahl oder Dauer“ **nicht gefunden**; gefunden „provided that progression … and adherence are core principles“ (Gegenteil) → S18 korrigiert. „Individualisierung für Freude“ nicht gedeckt → S10 korrigiert. Bestätigt: „at least two sets per exercise“, „insufficient data to determine if strength was affected by … varied exercise selection“, „RT did not influence hypertrophy … low (1 d/wk) versus high (>5 d/wk) frequency when total volume was equated“.
- **[11] Iversen 2021** (Volltext PMC8449772): alle bei S7/S14/S15 genannten Aussagen bestätigt, Zitate eingefügt.
- **[27] Zhang 2025** (Abstract und Volltext PMC12011898): bestätigt, zusätzlich „potentially necessitating extended recovery times between sessions“ und Vorzug für Gegenspieler-Supersätze.
- **[35] Spiering 2021** (Abstract): bestätigt (Kraft 1 Einheit/1 Satz bei Jüngeren, Ältere bis 2/2–3; Ausdauer 13–26 min). Die alte Formulierung „nur Muskelmasse“ für Ältere stimmt.
- **[12] Kassiano 2022** (Abstract): bestätigt (systematisch nach Anatomie/Biomechanik, zu häufiger Wechsel kann schaden; nur junge Männer).
- **[9] Schoenfeld 2017** (Abstract): P = 0,074 bestätigt.
- **[10] Pelland 2026** (Abstract): Faktor 0,5 („fractional“) bestätigt; neu relevant: Kraftzuwachs steigt mit der Häufigkeit → bei S4 und S23 ergänzt.
- **[14] Bell 2023** (Volltext): geplant und nach Bedarf je 100 % Zustimmung → Bedarfs-Variante bleibt (G).
- **[49] Kolber 2010** (Abstract): „Trends“ meint Risikofaktoren, nicht Verläufe eines Schmerzwerts → S3 präzisiert.
- **Neu 80–83** (Foster, Coleman, Halson, Meeusen; früher Platzhalter 71–74): Aussagen bestätigt; Coleman: Geldgeber war am Studiendesign beteiligt (ergänzt); der „einzelne Marker“ steht wörtlich bei Halson und sinngemäß bei Meeusen.

**Weitere Korrekturen**
- Kopf und Abschnitt 5: abgeglichen mit den Entscheidungen Z1–Z3 (`ziele-steuerung.md`) und B4/B5 (`bmi-uebungen.md`): S8, S15, Kürz-Vorrang (S7, S9), S18, S23 sowie BMI-Umsortierung in der Kandidatenwahl.
- Nummern: zusammengeführt in `quellen-neu.md` (61–86); die Platzhalter 71–77 hier sind jetzt 80–86.
- Beispiel S22 nachgerechnet: „Seit 3. 11.“ passt nicht zu „letzte 6 Wochen“ (6 Wochen vor dem 4. 12. = 23. 10.) und „4 von 5 Wochen“ (seit 3. 11. sind nur 3 Wochen abgeschlossen: ab 9., 16., 23. 11.) → „Seit 23. 10.“ (5 abgeschlossene Wochen ab 26. 10.).
- Rechnung `tips`-Größe: Eintrag mit `first` und `until` ≈ 125 Byte, × 300 ≈ 37,5 kB > 20 kB; ohne `first` ≈ 87 Byte, × 60 ≈ 5,2 kB.
- Datenbedarf je Signal nachgerechnet: Bei A/B (je Routine 1 × pro Woche) braucht S7 3 Wochen, „3 von 4“ 4 Wochen ab U1 bzw. ab der letzten inhaltlichen Änderung.
- Neu: Abschnitt „Grenzfälle“ (Pause/Urlaub, wenig Daten, nachgetragen, Outbox, getauscht, archiviert, vergessene Einheit, Zeitzone), Signal S24 (Bonus-Ausdauer regelmäßig gemacht → „Zählt zum Soll“), Regel „nur aktive Routinen“.
- Keine Automatik: Vorauswahl entschärft (Soll-/Wochenplan-Änderungen, Varianten und Sicherheits-Tausche nicht vorab angehakt).
- Unverändert geprüft und in Ordnung: keine Einschränkung wird nebenbei gespeichert (S10 schreibt nur `coach.missing` als eigene Handlung), `plan_trace` und Begründungen nie in CSV/Health/Mitteilungen, Routinen nur mit `format: 2`, nie hart löschen, Item-IDs bleiben.

**Verbleibende Unsicherheiten**
- Ob die **alte iPhone-App** beim Bearbeiten einer Einheit nur einzelne Felder schickt, ist am Code dieses Stands nicht prüfbar (älterer Build); PocketBase-Updates sind partiell, ein Verlust wäre nur bei vollständigem Überschreiben mit `plan_trace: null` möglich.
- [84] Teixeira 2012, [85] Smith 2017 (Schmerz) und [86] Fyfe 2022 wurden in der Gegenprüfung nicht erneut gelesen; [55], [6] und [51] nur über die bestehenden Einträge, nicht neu am Original.
- `slotOf(exercise)` (S1/S2) ist noch nicht entworfen; ohne guten Platz-Treffer bleibt nur der Picker.
- Alle Schwellen und die Pause-Regel sind (G) und erst mit echten Daten einzustellen.


---

**Nachtrag 4. 12. 2026:** Alle hier noch offenen Fragen sind in `entscheidungen.md` nach Empfehlung entschieden; diese Liste ist maßgeblich.
