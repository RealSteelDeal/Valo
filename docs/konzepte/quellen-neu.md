# Neue Quellen – zusammengeführte Liste (ab 61)

Stand 4. 12. 2026. Grundlage: `bmi-uebungen.md` (Abschnitt 6), `ziele-steuerung.md` (Abschnitt 6), `plan-aktualisieren.md` (Abschnitt 7), abgeglichen mit `web/src/lib/sources.js` (1–21, 24–59) und `docs/trainer-bericht.md` Abschnitt 9. Im Repo ist nichts geändert.

> **Hinweis:** Die Aufnahme in den Trainer-Bericht (Abschnitt 9), in `sources.js` und in `sources.test.js` folgt erst in der Umsetzung. Bis dahin stehen die betroffenen Stellen im Code als **(G)**. Die Nummern hier ersetzen die vorläufigen Nummern der drei Dateien (dort 61–70, 61–70 und 71–77, teils doppelt vergeben).
>
> **Zitierfähig** sind laut B6 nur am Original geprüfte Quellen, sonst gelten sie als **unbelegt** (siehe „Nicht aufnehmen“). Lesart dieser Liste (zu bestätigen): „am Original“ umfasst auch die am Originaldatensatz (Europe PMC bzw. Verlag) gelesene Zusammenfassung, aber nur für Aussagen, die dort wörtlich stehen. So handhaben es `sources.js` ([2] „nur Zusammenfassung geprüft“, viele `abstract`-Links) und der Trainer-Bericht („unbelegt = nicht am Original prüfbar“). Betroffen sind 69, 70, 71, 73, 75, 76, 80, 83, 86. Gilt die Lesart nicht, sind sie unbelegt, und die Werte, die an ihnen hängen, stehen nur als (G): Z1 „bis 250 min“ [71], Z2 2-min-Pause [75][76], S21 [80], die Grundregel „ein einzelner Leistungsabfall löst nichts aus“ [83]. Nie 22, 23, 60.

## Bereits in `sources.js` – keine neue Nummer

Diese Quellen kommen in den drei Dateien vor, gelten aber schon. Sie werden mit ihrer Nummer zitiert: [1] ACSM 2026, [2] ACSM 2009, [3] ACSM 2011, [6] WHO 2020, [9] Schoenfeld 2017 (Volumen), [10] Pelland 2026, [11] Iversen 2021, [12] Kassiano 2022, [13] Helms 2016, [14] Bell 2023, [15] Refalo 2023, [16] Schumann 2022, [18] Smith 2014, [19] Steffens 2016, [21] Andersen 2008, [25] Grgic 2018 (Häufigkeit), [27] Zhang 2025, [28] Baz-Valle 2019, [32] Wilson 2012, [33] Murlasits 2018, [34] Gao 2023, [35] Spiering 2021, [36] Shiri 2018, [37] Saragiotto 2016, [38] Hayden 2021 (Netzwerk), [39] Owen 2020, [45] Kolber 2013, [49] Kolber 2010, [51] Villarreal-Espinosa 2024, [52] Sherrington 2019, [55] Collado-Mateo 2021, [56] Robinson 2024.

Gleichnamige, aber andere Arbeiten bekommen eine neue Nummer und einen unterscheidbaren Kurznamen: Schoenfeld 2017 (Last) ≠ [9], Grgic 2018 (Pausen) ≠ [25], Schoenfeld 2016 (Pausen) ≠ [24], Smith 2017 (Schmerz) ≠ [18], Johnson 2021 (ESSA, Adipositas) ≠ [53] Beck 2017 (ESSA, Osteoporose). Foster 2001 nennt CLAUDE.md schon (Kennzahl Anstrengung), in `sources.js` fehlt die Quelle. Sie ist deshalb neu (80).

## Neue Quellen

Evidenzart = Schlüssel aus `EVIDENCE_HINT`, die genauere Angabe der Quelldatei steht in Klammern. Sortiert nach dem ersten Vorkommen: BMI → Ziele → Plan aktualisieren. „optional“ heißt: Die Quelldatei braucht sie für keine Regel, nur für Info-Texte.

| Nr. | Kurzname | Titel | Jahr | Evidenzart | Prüfstand | Link | Wofür | alt |
|---|---|---|---|---|---|---|---|---|
| 61 | Oppert 2021 (EASO) | Exercise training in the management of overweight and obesity in adults: Synthesis of the evidence and recommendations from the European Association for the Study of Obesity Physical Activity Working Group | 2021 | Leitlinie (Synthese aus 7 systematischen Reviews mit graduierten Empfehlungen) | am Original | https://europepmc.org/article/PMC/PMC8365734 | BMI: „Warum?“ bei B5 (Training an Bedürfnisse, Vorlieben, „corpulence“ anpassen; nennt keine Schwelle, deshalb bleibt 30 (G)). Ziele: Z1 Krafttraining bleibt beim Abnehmen (erhält fettfreie Masse), Ausdauer 150–200 min bevorzugt, Text „im Mittel höchstens 2–3 kg“; kein HIIT im Vorschlag bleibt (G). Population Übergewicht/Adipositas | BMI 61 (EASO 2021), Ziele 62 |
| 62 | Gowers 2026 (WOF) | The Role of Physical Activity in the Prevention and Management of Obesity: A Position Statement From the World Obesity Federation | 2026 | Expertenkonsens (Positionspapier ohne eigene Evidenzbewertung) | am Original | https://europepmc.org/article/PMC/PMC13243338 | BMI, optional: Low-Impact wird oft bevorzugt (Info-Text zu B4 „Stoßbelastung“) | BMI 62 (WOF 2026) |
| 63 | NICE NG246 | Overweight and obesity management (Kapitel „Physical activity and diet“, 1.15) | 2025 | Leitlinie (nationale Leitlinie; 1.15.4 von 2006) | am Original (1.15.4); 1.9.x siehe Korrekturen | https://www.nice.org.uk/guidance/ng246/chapter/Physical-activity-and-diet | BMI: „aktuelle Fitness und Fähigkeit berücksichtigen“ (1.15.4); Gegenbeleg „Treppe/Stepper meiden“. B5-Gegenprobe Taille/Größe < 0,5 (1.9.14) und der Vorbehalt „BMI bei viel Muskelmasse nur mit Vorsicht deuten“ (1.9.12) nur nach Prüfung der Fundstellen 1.9.10–1.9.14 | BMI 63 (NICE NG246 (Bewegung)) |
| 64 | Alexander 2022 (OMA) | Nutrition and physical activity: An Obesity Medicine Association Clinical Practice Statement 2022 | 2022 | Expertenkonsens (Praxisempfehlung) | am Original | https://europepmc.org/article/PMC/PMC10661909 | BMI: Auswahl nach Beweglichkeit, nicht nach BMI (9.2); Gelenkschmerz → Technik prüfen, ggf. ärztlich abklären (5.2). Stützt B4 „Am Boden“ als Vorliebe | BMI 64 (OMA 2022) |
| 65 | Mesinovic 2025 | Exercise and dietary recommendations to preserve musculoskeletal health during weight loss in adults with obesity: A practical guide | 2025 | narratives Review (Praxisleitfaden) | am Original | https://europepmc.org/article/PMC/PMC12534310 | BMI: bei Schmerz andere Übung wählen; Maschine und freie Variante stehen nebeneinander → B5 Leitplanke 1 „nur umsortieren, nie ausschließen“ | BMI 65 |
| 66 | Barrow 2019 | Exercise prescription for weight management in obese adults at risk for osteoarthritis: synthesis from a systematic review | 2019 | Review (systematischer Review, 7 Studien) | am Original | https://europepmc.org/article/PMC/PMC6925458 | BMI: Rad als Option, **wenn Schmerz** andere Formen begrenzt → B4 „Stoßbelastung“ (Rad/Crosstrainer vorziehen). Ohne Schmerz, als reine Vorliebe, bleibt das (G); B5 „Laufband laufen hinter Rad/Crosstrainer“ (G) | BMI 66 |
| 67 | Baillot 2021 | Physical activity motives, barriers, and preferences in people with obesity: A systematic review | 2021 | Review (systematischer Review; Aussage aus der Diskussion, Sekundärzitat von 68) | am Original | https://europepmc.org/article/PMC/PMC8221526 | BMI, optional: bei Schmerz Umfang, Bewegungsweg und Art (stoßfrei) anpassen | BMI 67 |
| 68 | Zdziarski 2015 | Chronic pain management in the obese patient: a focused review of key challenges and potential exercise solutions | 2015 | narratives Review | am Original | https://europepmc.org/article/PMC/PMC4332294 | BMI, optional: an Schmerztagen stoßfreie Geräte (nur bei chronischem Schmerz) | BMI 68 |
| 69 | Kutzner 2012 | Loading of the knee joint during ergometer cycling: telemetric in vivo data | 2012 | Einzelstudie (Messstudie in vivo, n = 9 mit Knieprothese, kein BMI-Bezug) | nur Zusammenfassung | https://europepmc.org/abstract/MED/23346556 | BMI, optional: Rad belastet das Knie weniger als Gehen | BMI 69 |
| 70 | Johnson 2021 (ESSA) | Physical activity in the management of obesity in adults: A position statement from Exercise and Sport Science Australia | 2021 | Leitlinie (Positionspapier) | nur Zusammenfassung | https://europepmc.org/abstract/MED/34531124 | BMI, optional: Ton „Gesundheitsnutzen bei jedem Gewicht“ (Texte zu B5) | BMI 70 (ESSA 2021 (Adipositas)) |
| 71 | Donnelly 2009 | Appropriate physical activity intervention strategies for weight loss and prevention of weight regain for adults | 2009 | Leitlinie (ACSM Position Stand) | nur Zusammenfassung | https://europepmc.org/article/MED/19127177 | Ziele: Z1 Abnehmen Ausdauer bis 250 min/Woche (> 250 min: klinisch bedeutsamer Verlust, nur Zusammenhang); Krafttraining erhält fettfreie Masse. Spanne 150–250 für Z3; Zwischenwert 200 (G). Population Übergewicht | Ziele 61 |
| 72 | Lopez 2021 | Resistance Training Load Effects on Muscle Hypertrophy and Strength Gain: Systematic Review and Network Meta-analysis | 2021 | Netzwerk-Meta-Analyse (28 Studien) | am Original | https://europepmc.org/article/PMC/PMC8126497 | Ziele: Z2 schwererer Bereich (≤ 8 RM bzw. ≥ 80 % 1RM); die Fenster 6–8/8–10 bleiben (F). Zeigt auch: 12–15 Wdh mit der App-Vorgabe 1–3 Wdh Reserve (≈ 13–18 RM) reichen in „leicht“ (> 15 RM) hinein | Ziele 63 |
| 73 | Schoenfeld 2017 (Last) | Strength and Hypertrophy Adaptations Between Low- vs. High-Load Resistance Training: A Systematic Review and Meta-analysis | 2017 | Meta-Analyse (21 Studien) | nur Zusammenfassung | https://europepmc.org/article/MED/28834797 | Ziele: Z2 stützend (1RM steigt mehr mit hoher Last, dort > 60 % 1RM; trägt nicht ≥ 80 %) | Ziele 64 |
| 74 | Schoenfeld 2021 (Kontinuum) | Loading Recommendations for Muscle Strength, Hypertrophy, and Local Endurance: A Re-Examination of the Repetition Continuum | 2021 | narratives Review | am Original | https://europepmc.org/article/PMC/PMC7927075 | Ziele: Z2 Wiederholungs-Kontinuum für Kraft; Muskelaufbau ohne „ideales Fenster“, Wdh-Bereiche bleiben | Ziele 65 |
| 75 | Grgic 2018 (Pausen) | Effects of Rest Interval Duration in Resistance Training on Measures of Muscular Strength: A Systematic Review | 2018 | Review (systematischer Review ohne Meta-Analyse) | nur Zusammenfassung | https://europepmc.org/article/MED/28933024 | Ziele: Z2 2 min Pause nur ab 6 Monaten Erfahrung (Trainierte > 2 min, Untrainierte 60–120 s); „trainiert = ab 6 Monaten“ ist (G) | Ziele 66 |
| 76 | Schoenfeld 2016 (Pausen) | Longer Interset Rest Periods Enhance Muscle Strength and Hypertrophy in Resistance-Trained Men | 2016 | RCT (n = 21, nur trainierte junge Männer) | nur Zusammenfassung | https://europepmc.org/article/MED/26605807 | Ziele: stützt 75 bei Z2 | Ziele 67 |
| 77 | Singer 2024 | Give it a rest: a systematic review with Bayesian meta-analysis on the effect of inter-set rest interval duration on muscle hypertrophy | 2024 | Meta-Analyse (Bayes, 9 Studien) | am Original | https://europepmc.org/article/PMC/PMC11349676 | Ziele: Muskel-Ziel, Gruppenpause ≥ 75 s (G; Vorteil > 60 s unsicher). In Z1–Z3 nicht entschieden, nur zitieren, wenn gebaut | Ziele 68 |
| 78 | Bellicha 2021 | Effect of exercise training on weight loss, body composition changes, and weight maintenance in adults with overweight or obesity: An overview of 12 systematic reviews and 149 studies | 2021 | Umbrella-Review | am Original | https://europepmc.org/article/PMC/PMC8365736 | Ziele, optional: Info-Text Abnehmen (keine Wochenminuten, siehe Korrekturen) | Ziele 69 |
| 79 | Momma 2022 | Muscle-strengthening activities are associated with lower risk and mortality in major non-communicable diseases | 2022 | Meta-Analyse (beobachtende Studien) | am Original | https://europepmc.org/article/PMC/PMC9209691 | Ziele, optional: Info-Text Gesundheit; keine Kappung der Kraftzeit | Ziele 70 |
| 80 | Foster 2001 | A new approach to monitoring exercise training | 2001 | Einzelstudie (Validierung an Rad und Basketball, nicht Krafttraining) | nur Zusammenfassung | https://europepmc.org/abstract/MED/11708692 | Plan aktualisieren: S21 (Session-RPE, Übertragung auf Supersätze ist Annahme). Belegt auch die bestehende Kennzahl Anstrengung/Trainingslast (`metrics.js`) | PA 71 |
| 81 | Coleman 2024 | Gaining more from doing less? The effects of a one-week deload period during supervised resistance training on muscular adaptations | 2024 | RCT (n = 39, Trainierte; Deload = komplette Pause; vom Anbieter Renaissance Periodization finanziert) | am Original | https://europepmc.org/article/PMC/PMC10809978 | Plan aktualisieren: S19 keine Pausenwoche | PA 72 |
| 82 | Halson 2014 | Monitoring training load to understand fatigue in athletes | 2014 | narratives Review (Leistungssport) | am Original | https://europepmc.org/article/PMC/PMC4213373 | Plan aktualisieren: Grundregel „Trend, nie eine Einheit“ (kein einzelner Ermüdungsmarker); S19 | PA 73 |
| 83 | Meeusen 2013 | Prevention, diagnosis, and treatment of the overtraining syndrome: joint consensus statement of the ECSS and the ACSM | 2013 | Expertenkonsens | nur Zusammenfassung | https://europepmc.org/abstract/MED/23247672 | Plan aktualisieren: Grundregel „ein einzelner Leistungsabfall löst nichts aus“ | PA 74 |
| 84 | Teixeira 2012 | Exercise, physical activity, and self-determination theory: a systematic review | 2012 | Review (systematischer Review, überwiegend Beobachtungsstudien) | am Original | https://europepmc.org/article/PMC/PMC3441783 | Plan aktualisieren: S22 informatives Feedback; Optionsmenü ohne Druck (Gestaltung bleibt (G)) | PA 75 |
| 85 | Smith 2017 (Schmerz) | Should exercises be painful in the management of chronic musculoskeletal pain? A systematic review and meta-analysis | 2017 | Meta-Analyse (7 RCTs, chronischer Schmerz, therapeutisches Setting) | am Original | https://europepmc.org/article/PMC/PMC5739826 | Plan aktualisieren: S3 nur neutraler Ton („Anstieg ≠ Schaden“); nicht auf operierte Schultern übertragbar | PA 76 (Smith 2017) |
| 86 | Fyfe 2022 | Minimal-Dose Resistance Training for Improving Muscle Mass, Strength, and Function: A Narrative Review of Current Evidence and Practical Considerations | 2022 | narratives Review | nur Zusammenfassung | https://europepmc.org/abstract/MED/34822137 | Plan aktualisieren, optional: S4 „kürzer statt aufhören“. „Minimaldosis wirkt“ deckt schon [1] | PA 77 |

PA = `plan-aktualisieren.md`. Titel stammen aus Europe PMC bzw. von nice.org.uk. Vor dem Eintragen den Wortlaut am Datensatz abgleichen. Bei 61 nennen die beiden Dateien die Arbeitsgruppe verschieden („EASO“ bzw. ausgeschrieben).

Mindestumfang für die Umsetzung: 61, 63, 64, 65, 66 (BMI und B4/B5), 71–76 (Z1/Z2), 80–85 (Plan aktualisieren). Optional: 62, 67–70, 77–79, 86.

## Zuordnung alt → neu

**`bmi-uebungen.md` (Abschnitt 6)**

| alt | Kurzname alt | neu |
|---|---|---|
| 61 | EASO 2021 | 61 Oppert 2021 (EASO) |
| 62 | WOF 2026 | 62 Gowers 2026 (WOF) |
| 63 | NICE NG246 (Bewegung) | 63 NICE NG246 |
| 64 | OMA 2022 | 64 Alexander 2022 (OMA) |
| 65 | Mesinovic 2025 | 65 |
| 66 | Barrow 2019 | 66 |
| 67 | Baillot 2021 | 67 |
| 68 | Zdziarski 2015 | 68 |
| 69 | Kutzner 2012 | 69 |
| 70 | ESSA 2021 (Adipositas) | 70 Johnson 2021 (ESSA) |

**`ziele-steuerung.md` (Abschnitt 6)**

| alt | Kurzname alt | neu |
|---|---|---|
| 61 | Donnelly 2009 | 71 |
| 62 | Oppert 2021 (EASO) | **61** (doppelt mit BMI 61) |
| 63 | Lopez 2021 | 72 |
| 64 | Schoenfeld 2017 (Last) | 73 |
| 65 | Schoenfeld 2021 (Kontinuum) | 74 |
| 66 | Grgic 2018 (Pausen) | 75 |
| 67 | Schoenfeld 2016 (Pausen) | 76 |
| 68 | Singer 2024 | 77 |
| 69 | Bellicha 2021 (optional) | 78 |
| 70 | Momma 2022 (optional) | 79 |

**`plan-aktualisieren.md` (Abschnitt 7)**

| alt | Kurzname alt | neu |
|---|---|---|
| 71 | Foster 2001 | 80 |
| 72 | Coleman 2024 | 81 |
| 73 | Halson 2014 | 82 |
| 74 | Meeusen 2013 | 83 |
| 75 | Teixeira 2012 | 84 |
| 76 | Smith 2017 | 85 Smith 2017 (Schmerz) |
| 77 | Fyfe 2022 (optional) | 86 |

## Nicht aufnehmen

Unbelegt heißt: nicht geprüft. Solche Quellen nie als Beleg verwenden.

| Quelle | Grund | aus |
|---|---|---|
| Obesity Canada (Kapitel), Wharton 2020 / CMAJ 2020 | nicht abrufbar (Proxy, Europe PMC HTTP 500, reCAPTCHA) → unbelegt | BMI, Ziele |
| ACSM 2009, Volltext | nur Abstract geprüft; gilt weiter als [2] (nur Zusammenfassung) | BMI |
| ACSM GETP (Buch) | nicht abrufbar → unbelegt | BMI |
| WHO-Hauptdokument (iris.who.int) | nicht abrufbar; [6] Bull 2020 deckt die Aussagen ab | BMI |
| OARSI 2019, ACR 2019, EULAR 2025 (Volltexte) | nicht abrufbar → unbelegt | BMI |
| Janney 2010 | nur Abstract, Selbstauskunft, nur Gehen; dient nur als Gegenargument | BMI |
| Vanderburgh 2008 | abgeschwächt: betrifft Tests als Ganzes, nicht einzelne Übungen | BMI |
| Bergmann 2014 | „high body weight“ ist eine Hochrechnung für Prüfnormen | BMI |
| Scand J Med Sci Sports 2026 (Radfahren, Körpermasse) | nur Annahme aus der Einleitung, kein Befund | BMI |
| NICE NG226 | gilt nur für Arthrose, nicht übertragbar | BMI |
| Herstellergrenzen für das Nutzergewicht | nicht geprüft → unbelegt | BMI |
| Huang 2020, de Campos 2021, de Campos 2018, BJSM 2026 (Dosis), van Baak 2021 | keine neue Planregel | Ziele |
| Sardeli 2018 | nur Ältere mit Adipositas | Ziele |
| Ralston 2017 | nur Männer, Vorteil nur marginal | Ziele |
| Willis 2012, Ismail 2012 | nicht gegengeprüft → unbelegt | Ziele |
| Shiri 2018 [36], Steffens 2016 [19] als Volltext | nicht abrufbar; die bestehenden Einträge (Abstract) bleiben | Ziele |
| Rhodes & Kates 2015 | nur korrelativ; [55] und [17] decken das Argument ab | PA |

## Korrekturen an bestehenden Einträgen

Zur Verwendung bestehender Nummern, nicht zu den Einträgen selbst. Umsetzen beim Eintragen in den Trainer-Bericht und in den Begründungstexten.

- **[1] ACSM 2026:** Laut Code-Analyse gilt die Leitlinie für „healthy adults … no defined disease(s), including obesity“. Das ist noch nicht am Original geprüft. Bis dahin [1] nicht als Beleg für Regeln bei Adipositas verwenden. Z1 stützt sich auf 61 und 71, Z2 „schwerer für Kraft“ [1] bleibt davon unberührt. Außerdem: Ab ~2–3 Sätzen sinkt nur der Zusatznutzen, mehr Sätze sind nicht nutzlos.
- **[2] ACSM 2009:** durch [1] relativiert („may be less relevant“, für manche ein „starting point“), aber nicht widerlegt. Die Häufigkeitsstufen nach Trainingsstand und 3–5 min Pause nicht übernehmen.
- **[5] PAR-Q+:** In der Recherche zu Plan aktualisieren war die Quelle nicht abrufbar, im Trainer-Bericht steht sie als geprüft (P-C16). Bestehende Verwendung (Tipp `clearance`, `sources: [4, 5]`) bleibt. Für neue Regeln nicht verwenden, bis sie erneut am Original geprüft ist.
- **[11] Iversen 2021:** Am Volltext PMC8449772 bestätigt (Gegenprüfung in `plan-aktualisieren.md` 9) sind die Zitate bei S7, S14 und S15: Aufwärmen übungsspezifisch, „Only prioritize stretching if the goal of training is to increase flexibility“, „General warm-up should not be prioritized when time is of an essence“, Supersätze halbieren etwa die Zeit, „a minimum of 4 weekly sets per muscle group“, „≥ 10 sets“ bei mehr Muskelmasse. Ungeprüft bleiben „machines may not be well-suited to certain body-types“ und die Pausen-Angaben (1–2 bzw. ≥ 2 min); ebenso die [11]-Aussagen bei S4, S9 und S10 in Plan aktualisieren, solange sie nicht eigens nachgelesen sind. Bestätigt sich der Maschinen-Satz, spricht [11] gegen „Maschine zuerst“ als Pauschalregel. B5 sortiert deshalb nach „ohne Boden“, nicht nach „Maschine“.
- **[12] Kassiano 2022:** meint Variation für denselben Zielmuskel, nicht ein anderes Muster.
- **[16] Schumann 2022:** untersucht die Häufigkeit (≈ 4 gegen 6 Einheiten), nicht die Minuten. „Mehr Ausdauerminuten kosten keinen Muskelaufbau“ ist nur (G).
- **[28] Baz-Valle 2019:** Die Motivationsdaten beruhen auf n = 15, und zufällig gewechselt wurden auch die Wdh-Bereiche. Die Studie trägt **nicht** das Übernehmen einer Tauschübung.
- **[39] Owen 2020:** Ausdauer liegt nur bei der psychischen Gesundheit vorn, beim Schmerz Pilates. Kraft plus Ausdauer ist vertretbar, aber nicht „am besten belegt“.
- **[52] Sherrington 2019:** „Kombiniert senkt Stürze stärker“ ist nur ein indirekter Subgruppenvergleich.
- **[56] Robinson 2024:** explorativ, mit geschätzten RIR. Daraus folgt kein RIR-Ziel je Ziel.
- **NICE NG246 (neu 63):** `body.js` zitiert die Leitlinie schon (1.9.10 BMI-Stufen, 1.9.14 und Box 1 Taille/Größe), `sources.js` führt sie nicht. 63 als Eintrag für die ganze Leitlinie aufnehmen. Die Fundstellen 1.9.10–1.9.14 haben die drei Recherchen nicht gegengeprüft. Vor einem Zitat im „Warum?“ von B5 am Original prüfen. Laut App-Text (`routes/koerper/+page.svelte:283–284`, `body.js:197`) steht der Muskelmasse-Vorbehalt zum BMI in 1.9.12 („nur mit Vorsicht zu deuten“, nicht „überschätzt“), die Einordnung Taille/Größe (< 0,5 ohne erhöhtes Risiko, gilt auch bei viel Muskelmasse, nur bei BMI unter 35) in 1.9.14. Die Schwelle BMI 30 bleibt (G): Belegt ist sie nur als Klassengrenze (WHO, NICE 1.9.10), nicht als Schwelle für die Übungsauswahl.
- **Bellicha 2021 (neu 78):** Die Zahl „150–200 min“ beschreibt nur die eingeschlossenen Studien. Bellicha empfiehlt keinen Wochenumfang.
