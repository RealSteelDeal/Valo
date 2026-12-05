# Ziele im Trainingsprofil als Steuerung für den Planvorschlag

Stand 4. 12. 2026, mit den Entscheidungen Z1–Z3 vom selben Tag (Abschnitt 7). Grundlage sind drei Recherchen (Kraft/Muskel, Ausdauer/Gewicht, Gesundheit/Rücken), eine Code-Analyse von `suggest.js` und eine unabhängige Gegenprüfung am Original. Als **belegt** gilt hier nur, was die Gegenprüfung bestätigt hat; abgeschwächte Aussagen stehen nur in ihrer korrigierten Form drin. Nummern in eckigen Klammern: 1–59 stehen in `sources.js`, **61–86** sind neu und stehen in der zusammengeführten Liste `quellen-neu.md` (noch nicht in `sources.js`, siehe Abschnitt 6). Bis zur Aufnahme gelten die betroffenen Stellen im Code als (G). Abrufe liefen über Europe PMC. **Nicht abrufbar** waren: academic.oup.com und jamanetwork.com (Proxy 403, deshalb von Shiri 2018 und Steffens 2016 nur die Abstracts), außerdem Wharton 2020 bzw. Obesity Canada (kein Abstract, PMC mit reCAPTCHA, cmaj.ca gesperrt). Aus diesen Quellen wurde nichts übernommen, sie gelten als unbelegt.

---

## 1. Kurzfazit

- **Belegt ist je Ziel vor allem, welche Stellschraube zählt, nicht wie stark sie zu drehen ist.**
  - Kraft: schwerere Lasten (≥ 80 % 1RM), 2–3 Sätze je Übung, Hauptübung früh in der Einheit [1].
  - Muskelaufbau: Wochensätze, also ≥ 10 je Muskelgruppe, mit abnehmendem Zusatznutzen ab etwa 18–20 [1][9]. Häufigkeit bei gleichem Volumen, Last zwischen 30 und 100 % 1RM und Reihenfolge ändern den Muskelaufbau nicht [1].
  - Ausdauer und Gesundheit: 150–300 min moderat pro Woche, mehr bringt zusätzlichen Nutzen [6].
  - Gewicht (Abnehmen): Ausdauer über 150 min, für einen deutlichen Verlust > 250 min; Kraft bleibt, sie erhält die fettfreie Masse [71][61]. Belegt nur für Menschen mit Übergewicht bzw. Adipositas.
  - Rücken: allgemeines Training reicht (Kraft plus Ausdauer oder Dehnen, 2–3-mal pro Woche) [36][19]. Ein Rumpf- bzw. Stabilisationsprogramm ist nicht besser [18][37].
- **Nicht belegt ist alles, was die Gewichtung 1–3 und das Zusammenspiel mehrerer Ziele angeht.** Ebenso die genauen Wdh-Fenster wie „6–8“ (Umrechnung von %1RM in Wdh ist je Übung uneinheitlich [1]) und jeder Zwischenwert wie 200 oder 225 min. Das alles ist (G) bzw. (F).
- **Einige Ziel-Regeln dürfen wir nicht behaupten.** Für das Kraft-Ziel gibt es keine eigene Pausenregel aus ACSM 2026; nur Trainierte brauchen > 2 min [75]. Es gibt kein eigenes RIR-Ziel je Ziel, keinen Rückenschwerpunkt mit mehr Zugsätzen, kein „Rad statt Laufen“ aus einem Ziel und keine Kraftzeit-Obergrenze für die Gesundheit.
- **Entschieden (4. 12. 2026): Ziele verschieben nur Vorgaben in der Vorschau.**
  - **Z1 Gewicht:** Die Richtung kommt aus Zielgewicht gegen aktuelles Gewicht, ohne eigenes Ziel „Abnehmen“ und ohne weitere Frage. Nur ein Zielgewicht unter dem aktuellen Gewicht hebt das Ausdauer-Wochenziel (bis 250 min), Kraft bleibt. Zunehmen hat keine eigene Stellschraube. Ohne Zielgewicht gilt das Gesundheits-Minimum 150 min.
  - **Z2 Kraft:** schwererer Bereich nur an der ersten Hauptübung jedes Krafttags und nur, wenn Kraft höher gewichtet ist als Muskelaufbau: ab 6 Monaten Erfahrung 6–8 Wdh und 2 min Pause, sonst 8–10 Wdh. Übungen mit offener Klären-Frage oder Meiden-Tag sind ausgenommen.
  - **Z3 Gewichtung:** wählt nur den Wert innerhalb einer belegten Spanne und den Vorrang beim Kürzen. Je Stellschraube gilt das Maximum der Ziele, Profilangaben zu Tagen und Minuten gehen vor.
  - Krafttage, Aufteilung und Übungsauswahl bleiben unberührt. Die Reihenfolge der Kandidaten ändert nur die BMI-Umsortierung (B5, `bmi-uebungen.md`), nie ein Ziel. Ohne Ziele bleibt der Vorschlag wie heute.

---

## 2. Belegte Regeln je Ziel

Spalte „Plan“ = was sich im Vorschlag ändert. Was dort mit (G) markiert ist, ist die App-Umsetzung, nicht die Quellenaussage. „Gewichtung“ meint die Stufe 1–3 eines Ziels, „Gewicht“ das Ziel bzw. das Körpergewicht.

### Kraft

| Regel | gilt für | Plan | Quelle, Fundstelle, Kernzitat | Evidenzart |
|---|---|---|---|---|
| Maximalkraft steigt mehr mit schweren Lasten, 2–3 Sätzen, Übung am Anfang, ≥ 2 Einheiten/Woche | gesunde Erwachsene (meist Unerfahrene) | erste Hauptübung je Tag schwerer (Z2); 2–3 Sätze (heute schon 3) | [1] ACSM 2026, Abstract/Results, Table 6: „voluntary strength was enhanced by lifting heavier loads (≥80% one-repetition maximum) … for 2–3 sets, at the beginning of training sessions, and ≥2 sessions/wk.“ | Leitlinie |
| Abnehmender Zusatznutzen ab ~2–3 Sätzen je Übung; mindestens 2 Sätze. Mehr Sätze sind nicht nutzlos, nur weniger ergiebig. | gesunde Erwachsene | Kraft-Ziel braucht keine Zusatzsätze; ≥ 2 Sätze bleibt Untergrenze | [1] Discussion: „diminishing returns beyond ~2–3 sets/exercise for strength … at least two sets per exercise. Completing more than two sets per exercise may provide additional benefits“ | Leitlinie (zitiert Meta-Regression) |
| Schwere (≤ 8 RM) und mittlere Lasten (9–15 RM) besser für Kraft als leichte (> 15 RM); hoch gegen mittel nicht signifikant (p = 0,068), die Schlussfolgerung bevorzugt aber hoch. Die RM-Kategorien gelten bis zum Versagen. Die App-Vorgabe 12–15 Wdh mit 1–3 Wdh Reserve (`RESERVE`, suggest.js:40 und 526) entspricht etwa 13–18 RM und reicht damit in „leicht“ (> 15 RM) hinein. | gesunde Erwachsene, Ø 23 J. | Kraft-Ziel: erste Hauptübung „6–8“ bzw. „8–10“ (F) | [72] Lopez 2021, Abstract + Discussion: „a high-load resistance training program (≥80% of 1-RM, or ≤8 RM) can target both outcomes in shorter periods of training, whereas a moderate range of repetitions (9–15 RM) should be part of the resistance training program for those who do not tolerate … higher loads“ | Netzwerk-Meta-Analyse (28 Studien) |
| 1RM steigt mehr mit hoher als mit niedriger Last („hoch“ heißt hier > 60 % 1RM) | gesunde Teilnehmende | stützt den schwereren Bereich, aber nicht ≥ 80 % | [73] Schoenfeld 2017 (Last), Abstract (nur Zusammenfassung): „Gains in 1RM strength were significantly greater in favor of high- vs. low-load training“ | Meta-Analyse (21 Studien) |
| Wiederholungs-Kontinuum für 1RM-Kraft belegt | Erwachsene | wie oben | [74] Schoenfeld 2021 (Kontinuum), Abschnitt 5 Conclusions: „Evidence supports the repetition continuum in regard to muscular strength as determined by 1RM testing“ | narratives Review |
| Einsteiger 8–12 RM; Fortgeschrittene 1–12 RM periodisiert mit Schwerpunkt 1–6 RM und 3–5 min Pause. Laut [1] nur ein möglicher Startpunkt, für die meisten Erwachsenen „may be less relevant“. | nach Trainingsstand | Einsteiger mit Kraft-Ziel: oberes Ende höchstens 12, also „8–10“ (F) | [2] ACSM 2009, Abstract: „For novice … 8-12 repetition maximum (RM). For intermediate … to advanced … 1 to 12 RM in a periodized fashion with eventual emphasis on heavy loading (1-6 RM) using 3- to 5-min rest periods“; Einordnung [1] Discussion: „may be an appropriate starting point for some individuals“ | Leitlinie (nur Zusammenfassung) |
| Pause < 1 min gegen > 1 min ändert die Kraft nicht (ACSM 2026). Trainierte brauchen aber > 2 min für maximale Kraftzuwächse, Untrainierten reichen 60–120 s. | Untrainierte vs. Trainierte | nur bei Kraft-Ziel und ≥ 6 Monaten Erfahrung: erste Hauptübung 120 s (G; „trainiert“ = ≥ 6 Monate ist eine Zuordnung) | [1] Results Strength: „Strength was not affected by … short (<1 min) versus long (>1 min) between-set rest intervals“; [75] Grgic 2018 (Pausen), Abstract: „longer duration RIs (> 2 min) are required to maximize strength gains in resistance-trained individuals … untrained individuals … short to moderate RIs (60-120 s) are sufficient“; gestützt von [76] Schoenfeld 2016 (Pausen), RCT n = 21, nur trainierte junge Männer: „Maximal strength was significantly greater for both 1RM squat and bench press for LONG compared to SHORT“ | Leitlinie; syst. Review; RCT |
| Häufigkeit hilft der Kraft, bei gleichem Volumen aber nicht signifikant: Sie dient vor allem dazu, Volumen unterzubringen | überwiegend Untrainierte | Ziel ändert die Krafttage nicht | [25] Abstract: „volume-equated studies showed no significant effect (p = 0.421) … greater training frequencies can be used for additional RT volume“; [10] Abstract: „strength gains increase with increasing frequency, albeit with diminishing returns“ | Meta-Analyse; Meta-Regression |
| Kraft vor Ausdauer bringt mehr Beinkraft | Erwachsene, gleiche Einheit | Zone 2 nach der Kraft bleibt (heute schon so) | [33] Abstract: „Lower body 1RM was significantly higher when strength training preceded endurance“; [34] ebenso (SMD 0,19) | Meta-Analysen |

### Muskelaufbau

| Regel | gilt für | Plan | Quelle, Fundstelle, Kernzitat | Evidenzart |
|---|---|---|---|---|
| Wichtig ist das Volumen: ≥ 10 Sätze je Muskelgruppe und Woche; außerdem exzentrische Betonung | gesunde Erwachsene | nur wenn gebaut (nicht entschieden, Abschnitt 5): Sätze-Ziel 10 je großer Gruppe; heute und mit Z1–Z3 gilt die 10 nur für den Schwerpunkt (`focus`) | [1] Results „Improving hypertrophy“: „hypertrophy was enhanced by … higher volume (≥10 sets/muscle group/wk)“ | Leitlinie |
| Last 30–100 %, Häufigkeit bei gleichem Volumen, Versagen und Reihenfolge ohne Einfluss | gesunde Erwachsene | Wdh-Bereiche und Aufteilung bleiben | [1] ebd.: „RT did not influence hypertrophy performed with low (1 d/wk) versus high (>5 d/wk) frequency when total volume was equated; low (30% 1RM) to high (100% 1RM) loads; contractions to muscle failure/fatigue; … or exercise order“ | Leitlinie |
| Abnehmender Zusatznutzen ab ~18–20 Wochensätzen | gesunde Erwachsene | Obergrenze bleibt `MAX_USEFUL = 20` | [1] Discussion: „~18–20 weekly sets for hypertrophy“ | Leitlinie (eine zitierte Meta-Regression) |
| Abgestufte Dosis-Wirkung: +0,37 % je zusätzlichem Wochensatz | Erwachsene | Kürz-Vorrang: bei K > A erst Zone 2, dann Sätze kürzen (G, Z3) | [9] Abstract: „Each additional set was associated with … an increase in the percentage gain by 0.37%“ | Meta-Analyse (nur Zusammenfassung) |
| Kein ideales „Hypertrophie-Fenster“ ab ~30 % 1RM; mittlere Lasten am effizientesten, schwere Lasten brauchen mehr Sätze | Erwachsene, unabhängig von Alter und Trainingsstand | Wdh 10–12/12–15 bleiben | [74] Schoenfeld 2021 (Kontinuum), Conclusions: „there is no ideal ‚hypertrophy zone.‘ … moderate loads provide the most efficient means“ | narratives Review |
| Pausen > 60 s eventuell mit kleinem Vorteil, der unsicher ist (Credible Intervals schließen null ein); über 90 s kein Unterschied. 60 s fällt dort unter „kurz“. | gesunde Erwachsene | nur wenn gebaut (nicht entschieden, Abschnitt 7): Gruppenpausen mindestens 75 s, höchstens 90 s (G) | [77] Singer 2024, Abstract: „a small hypertrophic benefit to employing inter-set rest interval durations >60 s … did not detect appreciable differences … when resting >90 s“ | Bayes-Meta-Analyse (9 Studien) |
| Versagen nicht nötig; 2–3 RIR reichen | gesunde Erwachsene | kein RIR-Ziel je Ziel; höchstens ein neutraler Kopftext | [1] Discussion: „Completing sets to fatigue … does not enhance gains … ‚near-failure‘ or a target of 2–3 repetitions in reserve (RIR)“; [15] Abstract: „no evidence to support that resistance training performed to momentary muscular failure is superior“ | Leitlinie; Meta-Analyse |

### Ausdauer

| Regel | gilt für | Plan | Quelle, Fundstelle, Kernzitat | Evidenzart |
|---|---|---|---|---|
| 150–300 min moderat (oder 75–150 intensiv) pro Woche; Kraft an ≥ 2 Tagen | Erwachsene 18–64 | Ausdauer-Wochenziel 150 / 225 / 300 min nach Gewichtung (Zuordnung G); Krafttage bleiben | [6] WHO 2020, Recommendations Adults: „at least 150–300 min of moderate-intensity aerobic physical activity … Adults should also do muscle-strengthening activities … on 2 or more days a week“ (Strong) | Leitlinie |
| > 300 min bringt zusätzlichen Nutzen, 300 ist keine Obergrenze | Erwachsene | 300 nur als Vorgabe-Ende, nicht als Deckel | [6] ebd.: „Adults may increase … to >300 min … for additional health benefits“ (Conditional) | Leitlinie |
| Ausdauer zusätzlich zur Kraft beeinträchtigt Maximalkraft und Muskelaufbau nicht. Untersucht wurde die Häufigkeit (≈ 4 vs. 6 Einheiten), nicht der Umfang in Minuten. | gesunde Erwachsene | Ausdauer-Ziel kostet keine Krafttage; dass mehr Minuten unschädlich sind, ist nur (G) | [16] Schumann 2022, Key Points: „concurrent training does not interfere with adaptations in maximal strength and muscle hypertrophy, regardless of the type of aerobic training (cycling vs. running), frequency …“ | Meta-Analyse (43 Studien) |
| VO2max hängt nicht von der Reihenfolge ab | Erwachsene | Zone 2 bleibt nach der Kraft, auch beim Ausdauer-Ziel | [33] Abstract: „the training sequence had no impact on aerobic capacity“; [34] Abstract: SMD 0,02 | Meta-Analysen |
| Ziele beeinflussen das Programm (ohne Rechenregel) | gesunde Erwachsene | Grundlage, dass Ziele steuern dürfen | [3] ACSM 2011, Abstract: „modified according to an individual's … stated goals“ | Leitlinie (nur Zusammenfassung) |

### Gesundheit

| Regel | gilt für | Plan | Quelle, Fundstelle, Kernzitat | Evidenzart |
|---|---|---|---|---|
| ≥ 2 Krafttage, alle großen Muskelgruppen, mindestens moderat; keine Wdh- oder Pausenregel | Erwachsene | Untergrenze, heute schon so (`major_twice`) | [6] Adults: „muscle-strengthening activities at moderate or greater intensity that involve all major muscle groups on 2 or more days a week“ | Leitlinie |
| Ausdauer 150–300 min | Erwachsene | Ausdauer-Wochenziel 150 (Gesundheits-Minimum) | [6], siehe oben | Leitlinie |
| Bei viel Sitzen „mehr als die empfohlene Menge“ (gemeint ist der ganze Bereich 150–300) anstreben | Erwachsene | nur wenn gebaut (nicht entschieden, Abschnitt 7): sitzende Arbeit (`coach.work`/`sit_hours`) → Ausdauer-Ziel 300 (G) | [6] Sedentary behaviour: „adults should aim to do more than the recommended levels of moderate-to-vigorous physical activity“ | Leitlinie |
| Ab 65: an ≥ 3 Tagen vielseitiges Training mit Gleichgewicht und funktioneller Kraft | ab 65 | Hinweis (heute Plan-Check); ein Block nur mit passenden Katalogübungen (G) | [6] Older adults: „varied multicomponent physical activity that emphasises functional balance and strength training … on 3 or more days a week“ | Leitlinie |
| Gleichgewichts- und Funktionsübungen senken die Sturzrate um ~24 % (hohe Vertrauenswürdigkeit); reines Krafttraining unsicher | ab 60, Ø 76 J. | Gleichgewicht als eigener Baustein, nicht über Kraftübungen | [52] Abstract: „balance and functional exercises reduce the rate of falls by 24% … we are uncertain of the effect of resistance exercise (without balance and functional exercises)“ | Cochrane-Review |
| Kraft und neuromotorisches Training an 2–3 Tagen; Dehnen an ≥ 2 Tagen, 60 s je Übung | gesunde Erwachsene | nur wenn gebaut (nicht entschieden): optionaler, weglassbarer Dehnblock an 2 Tagen (G) | [3] Abstract: „flexibility exercises for each the major muscle-tendon groups (a total of 60 s per exercise) on ≥2 d·wk is recommended“ | Leitlinie (nur Zusammenfassung) |

### Rücken (Vorbeugung von Kreuzschmerzen)

| Regel | gilt für | Plan | Quelle, Fundstelle, Kernzitat | Evidenzart |
|---|---|---|---|---|
| Kräftigung plus Dehnen oder Ausdauer, 2–3-mal pro Woche | Allgemeinbevölkerung | ≥ 2 Krafttage mit Zone 2 erfüllen das schon; Dehnblock ohne Zone 2 nur wenn gebaut (nicht entschieden, G) | [36] Shiri 2018, Abstract: „a combination of strengthening with either stretching or aerobic exercises performed 2-3 times per week can reasonably be recommended“ | Meta-Analyse |
| Training (allein oder mit Wissensvermittlung) beugt vor; Gurte und Einlagen nicht | Erwachsene | kein Sonderprogramm | [19] Steffens 2016, Abstract: „exercise alone or in combination with education is effective for preventing LBP“ | Meta-Analyse |
| Stabilisation bzw. Core ist langfristig nicht besser als anderes aktives Training. Untersucht wurde die Behandlung; die Übertragung auf Vorbeugung ist (G). | Erwachsene mit Kreuzschmerz | keine Pflicht-Rumpfübung aus dem Ziel; der Rumpf-Platz bleibt (G) | [18] Smith 2014, Conclusion: „cannot recommend stabilisation exercises … in preference to other forms of general exercise“ | Meta-Analyse |
| Übungswahl nach Vorlieben, Kosten und Sicherheit | chronischer Kreuzschmerz (Behandlung) | Lieblingsübungen bleiben vorn (heute schon in `ranking`) | [37] Authors' conclusions: „the choice of exercise … should probably depend on patient or therapist preferences“; [38] „encouraged to perform the exercise that they enjoy“ | Cochrane-Review; Netzwerk-MA |

### Gewicht (Abnehmen)

| Regel | gilt für | Plan | Quelle, Fundstelle, Kernzitat | Evidenzart |
|---|---|---|---|---|
| 150–250 min moderat bringen nur wenig Gewichtsverlust; > 250 min gehen mit einem klinisch bedeutsamen Verlust einher (Zusammenhang, kein Wirkungsnachweis) | Erwachsene mit Übergewicht | nur bei Zielgewicht unter dem aktuellen Gewicht (Z1): Ausdauer-Wochenziel 150 / 200 / 250 nach Gewichtung (G) | [71] Donnelly 2009, Abstract: „Moderate-intensity PA between 150 and 250 min wk(-1) will provide only modest weight loss. Greater amounts of PA (>250 min wk(-1)) have been associated with clinically significant weight loss.“ | Leitlinie (nur Zusammenfassung) |
| Krafttraining bringt keinen zusätzlichen Gewichtsverlust, erhält bzw. erhöht aber die fettfreie Masse | dto. | Krafttage und Sätze nie zugunsten der Ausdauer kürzen | [71]: „Resistance training does not enhance weight loss but may increase fat-free mass“; [61] Oppert 2021 (EASO), Table 3, Rec. 3 (Grade A): „resistance training at moderate‐to‐high intensity“; Evidence statement 1.6 (moderat): „Resistance training, but not aerobic training … decreases the loss of lean body mass“ | Leitlinien |
| Bevorzugt aerobes Training, „150 to 200 min“ mindestens moderat (Grade A). Der Wochenbezug steht in dieser Zeile nicht wörtlich, ist aber naheliegend. HIIT nur nach Abklärung und unter Aufsicht (B). | dto. | kein HIIT im Vorschlag, Zone 2 (G) | [61] Table 3: „Advise preferentially an exercise training program based on 150 to 200 min of aerobic exercise at least at moderate intensity. A … HIIT (i) only after thorough assessment of cardiovascular risk and (ii) with supervision. B“ | Leitlinie |
| Erwartbarer Gewichtsverlust durch Training im Mittel höchstens 2–3 kg | dto. | ehrlicher Begründungstext | [61] Table 3 (A): „expected weight loss is on average not more than 2 to 3 kg“ | Leitlinie |
| Für Kraft braucht es Krafttraining (hoch); Ausdauer allein verbessert die Kraft nicht (moderat) | dto. | Gewicht- und Ausdauer-Ziel ersetzen keine Krafttage | [61] Evidence statements 3.3/3.4 | Leitlinie |

**Hinweis zur Population:** Die Gewichts-Belege stammen aus Studien an Menschen mit Übergewicht/Adipositas. Z1 knüpft an das Zielgewicht an, nicht an den BMI; die Übertragung auf jedes Zielgewicht unter dem aktuellen Gewicht ist (G). [1] ACSM 2026 wird für Regeln bei Adipositas nicht als Beleg verwendet (siehe Abschnitt 6, Korrekturen); Z1 stützt sich nur auf [71] und [61].

---

## 3. Nicht belegt, aber vertretbar (ausdrücklich gekennzeichnet)

| Setzung | Art | Anlehnung |
|---|---|---|
| Wdh-Fenster der Kraft-Hauptübung: „6–8“ ab 6 Monaten Erfahrung, „8–10“ für Einsteiger und ohne Angabe | (F) | ≤ 8 RM bzw. ≥ 80 % 1RM [1][72]; Einsteiger 8–12 RM [2]. Mit der App-Vorgabe 1–3 Wdh Reserve liegt „6–8“ etwa bei 7–11 RM, also nur teilweise im belegten Bereich ≤ 8 RM; „8–10“ etwa bei 9–13 RM. Heute steht der erste Platz von `full_a` schon auf 8–12, von `full_b` auf 12–15 (suggest.js:61, 70) |
| Nur die erste Hauptübung des Tages (erstes Item der Gruppe A) bekommt den schweren Bereich | (G) | „at the beginning of training sessions“ [1] trägt „früh“, nicht „nur eine Übung“ |
| Ausnahme Übungen mit offener Klären-Frage oder Meiden-Tag; kein Weiterreichen an eine andere Übung | (G) | – |
| „Trainiert“ = Erfahrung `6m_2y` oder `gt2y` | (G) | angelehnt an „intermediate ≈ 6 Monate“ [2] |
| 120 s Pause an der Kraft-Hauptübung (nur Trainierte), Einsteiger behalten die Pause | (G) | [75], [76]; ACSM 2026 sieht keinen Pauseneffekt |
| Muskel-Ziel: Gruppenpause ≥ 75 s (nicht entschieden) | (G) | [77] (unsicherer Vorteil > 60 s) |
| Muskel-Ziel: 10 Sätze je große Gruppe mit Zusatz-Items (nicht entschieden) | (G) | [1][9] |
| Zone 2 an Krafttagen bis 40 min, wenn das Ausdauer-Wochenziel sonst nicht erreicht wird (nicht entschieden; entschieden bleibt die heutige Obergrenze 30 min) | (G) | – |
| Ausdauer-Ziel 150 / 225 / 300 min für Gewichtung 1 / 2 / 3 | (G) | Spanne aus [6], Zwischenwert gesetzt |
| Abnehmen 150 / 200 / 250 min für Gewichtung 1 / 2 / 3 | (G) | Spanne aus [71]; 150–200 [61] |
| „Zone 2 = moderat“ | (G) | App-Zone 64–76 % HFmax überschneidet sich nur teilweise mit „moderat“ = 50–70 % HFmax ([61], Glossar Table 1) |
| Richtung des Ziels „Gewicht“ aus `profile.goal_kg` gegen das aktuelle Gewicht (neuester `body_log`-Eintrag mit `kg`, sonst `profile.weight_kg`); ±0,3 kg gilt als erreicht wie in `body.js`; Zunehmen ohne eigene Stellschraube; ohne Zielgewicht nur das Gesundheits-Minimum | (G), entschieden Z1 | – |
| Optionaler Dehnblock (weglassbar) bei Gesundheit bzw. bei Rücken ohne Zone 2 (nicht entschieden) | (G) | [3] (Dehnen ≥ 2 Tage), [36] |
| Rücken und sitzende Arbeit: eine Schultergürtel- bzw. Zugübung bevorzugen, z. B. Reverse Fly (nicht in der Empfehlung) | (G), schwach | [21] Andersen 2008 gilt nur für Frauen mit bestehender Trapezius-Myalgie (Behandlung, nicht Vorbeugung); Einschränkungen gehen vor |
| Gewichtung 1–3 wählt nur den Wert innerhalb einer belegten Spanne und den Vorrang beim Kürzen; Verrechnung mehrerer Ziele über das Maximum; Gleichstands-Reihenfolge | (G), entschieden Z3 | keine Quelle gefunden; [1] Discussion: „individualizing programs to increase RT participation is, from our perspective, more important than conforming to specific RTx criteria“ (Gremiumsmeinung) |
| Ziele ändern nie die Reihenfolge der Kandidaten; das tut nur die BMI-Umsortierung (B5) | (G) | – |

**Ungeprüft:** In dieser Runde nicht gegengeprüft und deshalb nicht als Beleg verwendet:
- aus [11] Iversen 2021 die Pausen-Angaben (1–2 min bzw. ≥ 2 min) und „machines may not be well-suited to certain body-types“. Die Aussagen zu Aufwärmen, Dehnen („Only prioritize stretching if the goal of training is to increase flexibility“), Supersätzen und Mindestsätzen hat die Gegenprüfung von `plan-aktualisieren.md` (Abschnitt 9) am Volltext PMC8449772 bestätigt,
- Willis 2012,
- Ismail 2012.

---

## 4. Widerlegt bzw. abgeschwächt: was wir nicht behaupten dürfen

- **„Kraft-Ziel braucht nicht mehr als 2–3 Sätze.“** Belegt ist nur ein abnehmender Zusatznutzen; mehr Sätze „may provide additional benefits“ [1].
- **„Bei Einsteigern ist die Feinsteuerung vernachlässigbar.“** [1] meint damit nur Spezialtechniken (BFR, Flywheel, exzentrische Überlast). Progression, Dranbleiben und die belegten Einflussgrößen gelten auch für Einsteiger.
- **„12–15 Wdh sind mittlere Last (9–15 RM).“** Das stimmt nur nahe am Versagen. Mit der App-Vorgabe 1–3 Wdh Reserve entspricht der Bereich etwa 13–18 RM und reicht in „leicht“ hinein [72].
- **„Kraft-Ziel heißt längere Pausen.“** [1] findet keinen Effekt. Nur für Trainierte gibt es Hinweise auf > 2 min ([75]: „it seems“; dazu ein einzelnes RCT an jungen Männern [76]). 3–5 min [2] nicht übernehmen.
- **„60–90-s-Pausen sind für Muskelaufbau optimal.“** 60 s zählt bei [77] als „kurz“, der Vorteil über 60 s ist unsicher.
- **„Muskel-Ziel: RIR 0–2.“** Robinson 2024 [56] ist explorativ und arbeitet mit geschätzten RIR-Werten; [1] und [15] sehen keinen Vorteil des Versagens. Kein RIR-Ziel je Ziel.
- **„ACSM 2009 ist widerlegt.“** Auch das wäre falsch. [1] nennt die alten Vorgaben für die meisten Erwachsenen „may be less relevant“, für manche einen „starting point“. Kritisiert werden vor allem die 2–3 Ganzkörper-Einheiten für Einsteiger zum Muskelaufbau (3 Studien, n = 59).
- **„Mehr Ausdauerminuten kosten keinen Muskelaufbau.“** [16] untersuchte die Häufigkeit, nicht die Minuten; die Aussage ist nur (G).
- **„Rad statt Laufen beim Muskel- oder Kraft-Ziel.“** [32] fand Nachteile beim Laufen, [16] in der Subgruppe keinen Unterschied. Die Lage ist uneinheitlich, deshalb kein Ziel-Effekt. Rad vorziehen gibt es nur über B4/B5 (`bmi-uebungen.md`), nicht über ein Ziel.
- **„300 min Ausdauer sind die Obergrenze.“** Mehr bringt laut [6] zusätzlichen Nutzen (bedingte Empfehlung).
- **„Kombiniert (Gleichgewicht + Kraft) senkt Stürze stärker.“** Das ist nur ein indirekter Subgruppenvergleich [52].
- **„Für die Gesundheit reichen 30–60 min Kraft pro Woche, mehr ist unnötig“ [79].** Die Daten sind beobachtend und selbst angegeben; größere Mengen nennen die Autoren „unclear“, nicht schädlich. Keine Kappung, höchstens ein Info-Text.
- **„Ziel Rücken → mehr Rücken- bzw. Zugsätze“ oder „Rumpfprogramm“.** Beides ist nicht belegt [18][37]. Die App-Gruppe „Rücken“ (Lat/oberer Rücken) ist nicht dasselbe wie Kreuzschmerz-Vorbeugung.
- **„Owen 2020: Kraft- plus Ausdauertraining ist das Beste bei Kreuzschmerz.“** Ausdauer liegt dort nur bei der psychischen Gesundheit vorn, beim Schmerz Pilates [39]. Der Plan ist damit vertretbar, aber nicht „am besten belegt“.
- **„EASO verbietet HIIT.“** [61] knüpft HIIT an Abklärung und Aufsicht. „Kein HIIT im Vorschlag“ ist (G).
- **„Training hält das Gewicht nach dem Abnehmen.“** Dafür gibt es keine RCTs [71]. [61] stuft 200–300 min dafür nur als Expertenmeinung ein (Grade E). Höchstens als Info.
- **„Bellicha 2021 empfiehlt 150–200 min.“** Die Zahl beschreibt nur die eingeschlossenen Studien; den Wochenumfang hat [78] nicht ausgewertet.
- **„ACSM 2026 belegt Regeln bei Adipositas.“** Laut Code-Analyse schließt [1] Adipositas aus; am Original noch nicht geprüft. Bis dahin nicht als Beleg für Abnehmen- oder BMI-Regeln verwenden. „Schwerer für Kraft“ (Z2) bleibt davon unberührt.

---

## 5. Empfehlung für `suggest.js` (entschieden 4. 12. 2026)

### Grundsatz: Ziele als Gewichtung auf wenige, voneinander getrennte Stellschrauben; je Stellschraube das Maximum der Ziele (G)

- Gewichtung `w(key)` ist 0 (nicht gewählt) oder 1–3 (`GOALS`/`GOAL_WEIGHTS` in `coach.js`).
- Ziele werden nur in `suggestPlan` gelesen (rein, lokal).
- Die Gewichtung wählt nur den Wert innerhalb einer belegten Spanne und bestimmt den Vorrang beim Kürzen (Z3). Dazu kommt der Vergleich Kraft gegen Muskelaufbau in Z2. Sonst wirkt sie nicht.
- Ausdrückliche Profilangaben gehen immer vor: `days.kraft`, `days.ausdauer`, `minutes`, `focus`, `prefs` (auch `floor`/`impact` aus B4), Einschränkungen und fehlende Geräte.
- Nichts wird gesperrt, nichts automatisch übernommen.
- Ohne Ziele (`goals` fehlt oder `[]`) bleibt der Vorschlag wie heute. Die BMI-Umsortierung (B5) hängt nicht an Zielen und wirkt davon getrennt.

| Stellschraube | Beiträge der Ziele | Verrechnung |
|---|---|---|
| **Ausdauer-Wochenziel** (Zone 2 an Krafttagen + Ausdauertage) | gesundheit ≥ 1: 150 [6]; ausdauer 1 / 2 / 3: 150 / 225 / 300 [6] (Werte G); gewicht: Abnehmen (Z1) 1 / 2 / 3: 150 / 200 / 250 [71][61] (Werte G), sonst 150 | **Maximum**, nicht Summe |
| **Sätze je großer Gruppe** | kein Beitrag der Ziele; es bleibt wie heute (4 je Gruppe mit Platz, Schwerpunkt `focus` 10). Ein Sätze-Ziel 10 je große Gruppe aus dem Muskel-Ziel ist **nicht entschieden** (siehe „Nicht entschieden“) | unverändert; das Muskel-Ziel wirkt nur über Z2 (Vergleich mit Kraft) und den Kürz-Vorrang |
| **Wdh und Pause der ersten Hauptübung** (Z2) | `w(kraft) > w(muskel)` (nicht gewählt = 0): ab 6 Monaten „6–8“ und 120 s; Einsteiger und ohne Angabe „8–10“, Pause unverändert (F/G; [1][72], Pause [75]) | nur bei echtem Vorsprung von Kraft, jede Gewichtung zählt; bei Gleichstand bleibt der heutige Bereich |
| **Vorrang beim Kürzen** | Ausdauer-Seite A = max(w ausdauer, w gesundheit, w gewicht nur bei Abnehmen); Kraft-Seite K = max(w kraft, w muskel) | A ≥ K oder keine Ziele: Reihenfolge wie heute. K > A: neue Option `cutPlan(…, { zone2First: true })`, also Zone 2 bis zur Untergrenze 15 min vor dem Sätze-Kürzen. Untergrenzen bleiben: ≥ 2 Sätze je Übung [1], ≥ 2 Krafttage [1][6] |
| **Kopftext und Gründe** | je Ziel eine Zeile (siehe unten) | alle zutreffenden |

### Z1: Ziel Gewicht – Richtung aus dem Zielgewicht

- **Aktuelles Gewicht:** neuester `body_log`-Eintrag mit `kg`, sonst `profile.weight_kg`. Das ist dieselbe Quelle wie beim BMI in B5 (`bmi-uebungen.md` 5.2). **Ziel:** `profile.goal_kg`.
- **Richtung:** `rest = goal_kg − aktuell`. Für „erreicht“ gilt dieselbe Spanne wie in `body.js` (`goalForecast`: |rest| ≤ 0,3 kg); die Grenze als gemeinsame Konstante nutzen statt neu zu schreiben.

| Lage | Wirkung im Vorschlag | Text |
|---|---|---|
| Ziel mehr als 0,3 kg **unter** dem aktuellen Gewicht → Abnehmen | Ausdauer-Wochenziel 150 / 200 / 250 nach `w(gewicht)` [71][61] (Werte G); Kraft bleibt unverändert; `w(gewicht)` zählt zur Ausdauer-Seite A | „Mehr Ausdauer (Ziel 200 min), Kraft bleibt, um Muskelmasse zu halten [71][61]. Training allein bringt im Mittel höchstens 2–3 kg [61].“ |
| Ziel innerhalb ±0,3 kg → erreicht | wie ohne Zielgewicht | „Zielgewicht erreicht – das Ziel Gewicht bringt nur das Gesundheits-Minimum (150 min) ein.“ |
| Ziel **über** dem aktuellen Gewicht → Zunehmen | keine eigene Stellschraube (G); nur das Gesundheits-Minimum 150 | „Für ein höheres Zielgewicht ändert der Vorschlag nichts (Gestaltungsentscheidung).“ |
| kein Zielgewicht oder kein aktuelles Gewicht | nur Gesundheits-Minimum 150 [6] | „Ohne Zielgewicht bringt das Ziel Gewicht nur das Gesundheits-Minimum (150 min pro Woche) ein [6]. Zielgewicht im Körper-Tab eintragen.“ |

- Die Texte beschreiben nur den Beitrag des Ziels Gewicht. Die geplante Wochenzahl steht in der Ausdauer-Zeile; sie kann höher sein, wenn ein anderes Ziel mehr einbringt (Maximum, Z3).

- **Lesart (G):** „nur Gesundheits-Minimum“ heißt, das Ziel Gewicht trägt 150 min zum Maximum bei. Nur Abnehmen hebt den Wert. `w(gewicht)` zählt nur beim Abnehmen zur Ausdauer-Seite des Kürz-Vorrangs.
- Z1 knüpft nicht an den BMI. BMI ≥ 30 löst kein Abnehmen aus, und Abnehmen löst kein Umsortieren aus.
- Texte nennen keine Körperwerte (kein kg, kein BMI) (G).

### Z2: Ziel Kraft – schwererer Bereich an der ersten Hauptübung

- **Auslöser:** `w(kraft) > w(muskel)`. Muskelaufbau nicht gewählt zählt als 0, also wirkt auch „Kraft: wichtig“ allein. Bei Gleichstand bleibt alles wie heute.
- **Welche Übung:** das erste Item der Gruppe A jedes Krafttags, also die Übung, die `ranking` für den ersten Platz der Tages-Vorlage gewählt hat. In allen Vorlagen ist das ein mehrgelenkiger Platz (`knie`, `zug_v` oder `druck_h`; geprüft in `DAY_TEMPLATES`). Gemeint ist der erste Platz, nicht `tpl.focus`: Bei `full_b` ist der erste Platz `knie` (Variante 2, heute 12–15), der Fokus aber `huefte`.
- **Bereich (F):**
  - Erfahrung `6m_2y`/`gt2y`: Wdh „6–8“; Pause 120 s an dieser Übung. Im Supersatz ist das die Pause der Gruppe A am letzten Item, heute 90 s (gilt dann auch für den Partner), ohne Supersätze nur das Item selbst. Die Pause wird nur angehoben, nie gesenkt.
  - Einsteiger (`none`, `lt6m`) und ohne Angabe: Wdh „8–10“, Pause unverändert.
- **Nur Gewicht × Wdh und Gegengewicht** (G). Eigengewicht und Zeit behalten `defaultTarget`.
- **Ausgenommen** (G): Die gewählte Übung hat einen Belastungs-Tag aus `askTags` (offene Klären-Frage) oder `avoidTags` (Meiden; im Vorschlag filtert `ranking` sie schon aus, die Prüfung ist nur eine Absicherung). „Plan aktualisieren“ zieht Z2 nicht nach (`plan-aktualisieren.md` 5.1). Dann bleibt an diesem Tag der heutige Bereich; der schwere Bereich wandert nicht an eine andere Übung. Bei Bestandskonten ohne Entscheidung gilt `LEGACY_AVOID` (nur Meiden, keine Klären-Tags), wie überall.
- Übrige Übungen bleiben unverändert. Sätze bleiben bei 3 (2–3 [1]); `cutPlan` darf wie heute bis 2 kürzen.
- Begründung je betroffener Übung: „6–8 Wdh mit 1–3 Wdh Reserve, weil du Kraft vor Muskelaufbau gewichtet hast: Maximalkraft steigt mehr mit schweren Lasten und wenn die Übung früh in der Einheit kommt [1][72]. Das ist schwerer als bisher, den belegten Bereich (≥ 80 % 1RM) erreicht es aber nur teilweise; das genaue Fenster ist eine Faustregel.“ Pause: „2 min Pause: Mit Trainingserfahrung braucht maximale Kraft eher längere Pausen [75].“ Ausnahme: „Hier bleibt der übliche Bereich, weil die Übung eine Belastung hat, die du mit deinem Behandlungsteam klären willst.“
- Pausen werden beim Kürzen nie verkürzt. Die 120 s kosten also eher Sätze anderer Gruppen. Das steht in der Vorschau-Begründung.

### Z3: Gewichtung 1–3

- **Werte innerhalb belegter Spannen** (Werte G):

| Gewichtung | Ausdauer (150–300 [6]) | Abnehmen (150–250 [71]) |
|---|---|---|
| 1 wichtig | 150 | 150 |
| 2 sehr wichtig | 225 | 200 |
| 3 am wichtigsten | 300 | 250 |

- Je Stellschraube gilt das **Maximum** der Ziele. Der Wdh-Bereich aus Z2 wird nicht abgestuft.
- **Vorrang beim Kürzen** über A und K (Tabelle oben). Gleichstand A = K: Reihenfolge wie heute, das entspricht der Setzung „Gesundheit und Ausdauer zuerst“.
- **Profilangaben gehen vor:** `days.ausdauer` und `minutes` schlagen jedes Ziel. Wird ein Ziel dadurch nicht erreicht, gibt es einen neutralen Hinweis statt einer längeren Einheit.

**Ausdauer-Wochenziel umsetzen (G), in dieser Reihenfolge:**
1. Zone 2 an allen Krafttagen über die bestehende +5-min-Logik verlängern (Schritt 7b, 10 min Luft je Tag bleiben), Obergrenze wie heute 30 min (`ZONE2_MAX_SEC`). Eine Obergrenze 40 min ist nicht entschieden (siehe „Nicht entschieden“).
2. Fehlt `coach.days.ausdauer`: Vorgabe der Ausdauertage in `frameOf` = `ceil(Lücke / 45)`, höchstens 7 − Krafttage. Eine eigene Angabe schlägt das Ziel. Diese abgeleitete Vorgabe ist nur Vorbelegung. Gespeichert werden im Onboarding nur Werte, die der Nutzer geändert hat (Schritte 4/5 und „Rahmen ändern“); eine nur angezeigte Vorgabe wird nicht gespeichert (`einfach-onboarding.md` 4.3).
3. Dauer der neuen Ausdauer-Routine = Lücke / Tage, begrenzt auf 30–60 min. Eine vorhandene Ausdauer-Routine bleibt, wie sie ist.
4. Wird das Ziel nicht erreicht: neutrale Warnung „Ausdauer: x von y min pro Woche – mit einem weiteren Ausdauertag erreichbar“ mit Quelle [6], ohne Ampel. (Nachtrag E5-Prüfung: „erreichbar“ nur, wenn ein freier Tag mit der Zone 2 der neuen bzw. vorhandenen Ausdauer-Routine die Lücke wirklich schließt; sonst „mehr geht mit weiteren oder längeren Ausdauertagen“.) Ausdauertage zählen im Vorschlag wie heute zum Soll.
5. Mehrminuten aus Zielen kommen nur aus übriger Zeit. Sätze werden nie gekürzt, um sie unterzubringen (Kraft erhält die fettfreie Masse [71][61]).

### Zusammenspiel mit der BMI-Umsortierung (B4/B5, `bmi-uebungen.md` Abschnitt 5)

**Reihenfolge je Platz:**
1. **Ausschlüsse wie heute:** archiviert, fehlendes Gerät, „Lieber nicht“, gemiedene Belastung.
2. **Sortierung:** selbst gesetzte Vorliebe `liked → asks → floor → hist → idx`, Automatik ab BMI ≥ 30 `liked → asks → hist → floor → idx`.
3. **Wahl der Variante:** Tag A die erste, Tag B die zweite passende Übung.
4. **Erst danach die Ziele:** Wdh und Pause an der gewählten ersten Hauptübung (Z2), Zone-2-Minuten (Z1/Z3), Kürzen. Zusatz-Items der Schwerpunkt-Schleife laufen wie heute durch `ranking`, B5 gilt also auch für sie.

**Ziele ändern keine Umsortierung:**
- Kein Ziel schaltet B5 ein oder aus. Ein Ziel ändert weder `floorRank` noch die Schlüsselfolge.
- B5 ändert umgekehrt keine Minuten, Wdh oder Pausen.
- Z2 greift an der Übung, die nach B5 vorne steht. Die ersten Plätze (`knie`, `zug_v`, `druck_h`) haben in der Regel keine Bodenübung, deshalb ändert B5 dort selten etwas.

**Ausdauer und Stoßbelastung:**
- B4/B5 entscheiden die Vorbelegung der Aktivität (`rad` statt Laufband laufen).
- Z1/Z3 entscheiden die Minuten. Zusammen heißt das zum Beispiel mehr Zone-2-Minuten, vorbelegt mit Rad. Das gilt auch für eine neue „Ausdauer“-Routine.

**Gemeinsame Gewichtsquelle:** Z1 und B5 lesen dasselbe aktuelle Gewicht. B5 braucht zusätzlich die Größe, Z1 das Zielgewicht. Fehlt eines davon, entfällt nur die jeweilige Wirkung.

**Weitere Flächen:**
- „Plan aktualisieren“: Die Kandidatenwahl dort sortiert wie hier (B5). Zielabhängig sind dort nur S7, S8 und S9 (`goalWeights`, `zone2First` in U6); S15 nur, falls das Sätze-Ziel entschieden wird. S18 und S23 bleiben zielunabhängig (`plan-aktualisieren.md` 5.1).
- `starterAB` übergibt kein `goals`, die Ziele wirken dort nicht. B4 wirkt dort nur bei selbst gesetzter Vorliebe, die Automatik nicht (keine Vorschau für die Zeile). Dafür muss `starterAB` `prefs.floor`/`prefs.impact` durchreichen; heute baut es das Profil nur aus `days`, `minutes`, `missing` und Einschränkungen neu (suggest.js:554–557). Änderung in E6 mit Test.

**Testfälle:**
- ohne Ziele identisch zu heute (bei inaktiver B5-Automatik: ohne Größe, BMI < 30 oder Vorlieben `false`)
- mit und ohne Ziele dieselben Übungen auf denselben Plätzen (bei gleichem B5-Zustand)
- monoton in der Gewichtung; Untergrenzen nie verletzt
- Muskel-Ziel allein ändert keine Sätze und keine Übungen (nur Kürz-Vorrang und Z2-Vergleich); Zone 2 nie über 30 min
- Z2:
  - Kraft = Muskel → Wdh unverändert
  - Kraft 1 ohne Muskel → schwer
  - Einsteiger: „8–10“ ohne Pausenänderung
  - ab 6 Monaten: „6–8“ und 120 s
  - nur das erste Item der Gruppe A, auch an Tag B
  - Übung mit Klären-Tag ausgenommen, kein Weiterreichen
  - Eigengewicht und Zeit unverändert
- Z1:
  - ohne `goal_kg` → 150
  - Ziel darunter → 150 / 200 / 250
  - Ziel darüber → 150
  - ±0,3 kg → 150
  - neuester `body_log`-Eintrag vor `profile.weight_kg`
- `days.ausdauer` schlägt das Ziel
- K > A kürzt Zone 2 vor Sätzen, A ≥ K wie heute
- alle Quellennummern in `SOURCES` (nach Aufnahme von 61–86)

**Schwerpunkt und Minuten:**
- **Schwerpunkt (`focus`):** bleibt eigene Angabe und wirkt wie heute (etwa 10 Sätze, zuletzt gekürzt). Das Muskel-Ziel ändert daran nichts; eine Ausdehnung auf alle großen Gruppen ist nicht entschieden.
- **Minuten:** gewinnen immer. Ziele verteilen nur die Zeit.

**Beispieltexte** (Gründe mit Nummern, in der Oberfläche über `cite` als Kurznamen):
- Kopf: „Deine Ziele: Ausdauer (sehr wichtig), Muskelaufbau (wichtig). Der Vorschlag verschiebt nur Vorgaben, du kannst alles ändern.“
- Muskel (nur wenn das Sätze-Ziel entschieden wird): „Ziel etwa 10 Sätze pro Woche je große Gruppe, Muskelaufbau hängt vor allem an der Satzzahl [1][9]. Der Wdh-Bereich ist dafür zweitrangig [1].“ Mit Z1–Z3 allein: „Muskelaufbau: Beim Kürzen kommen die Sätze zuletzt dran.“ (nur bei K > A)
- Ausdauer: „Zone 2 an jedem Krafttag 30 min plus ein Ausdauertag, zusammen etwa 225 von 150–300 empfohlenen Minuten [6].“
- Rücken (nur Info, keine Planwirkung): „Für den Rücken reicht allgemeines Training: Kraft plus Ausdauer oder Dehnen, 2–3-mal pro Woche [36][19]. Ein eigenes Rumpfprogramm ist nicht besser [18].“
- Nicht erreicht: „Ausdauer: 160 von 225 min – mit einem weiteren Ausdauertag erreichbar [6].“ (Nachtrag E5-Prüfung: nur richtig, wenn ein Tag mindestens 65 min bringt; mit einer 45-min-Routine heißt es „mehr geht mit weiteren Ausdauertagen oder einer längeren Ausdauer-Routine“.)
- Kraft und Gewicht: siehe Z1 und Z2.

### Nicht entschieden (nicht Teil von Z1–Z3, nur nach Rückfrage bauen)

- Muskel-Ziel: 10 Sätze je große Gruppe [1][9] über die Schwerpunkt-Schleife (erst 3 Sätze, dann Zusatz-Item, nur wenn es an allen Krafttagen passt) (G). Ändert die Übungsauswahl (Zusatz-Items) und geht damit über Z3 hinaus.
- Zone 2 an Krafttagen bis 40 min statt 30 min, nur wenn das Ausdauer-Wochenziel sonst nicht erreicht wird (G).
- Muskel-Ziel: Gruppenpausen unter 75 s auf 75 s anheben, nie über 90 s [77] (G).
- Optionaler, weglassbarer Dehnblock an 2 Krafttagen bei Ziel Gesundheit bzw. bei Ziel Rücken ohne Zone 2 [3][36] (G).
- Sitzende Arbeit → Ausdauer-Ziel 300 [6] (G).
- Tipp `far_from_failure` (`tips.js`, heute bei jedem Muskel-Ziel): nur bei `w(muskel) ≥ w(kraft)` (G).

Ohne Entscheidung entfallen sie. Ihre Quellen werden dann nicht zitiert.

### Alternativen (kurz)

- **Gewichtete Summe bzw. Punktesystem über alle Ziele:** Das würde eine Genauigkeit vortäuschen, die keine Quelle trägt, und wäre schwer erklärbar. Abgelehnt.
- **Nur das höchstgewichtete Ziel zählt:** einfach, ignoriert aber Ziele, die sich gar nicht stören, z. B. Muskel und Ausdauer [16]. Abgelehnt.
- **Ziele nur als Begründungstext ohne Planwirkung:** sicherster Weg, beantwortet aber die Frage nicht. Abgelehnt mit Z1–Z3.
- **Eigenes Ziel „Abnehmen“ bzw. Zusatzfrage zur Richtung:** abgelehnt mit Z1.
- **Kraft-Bereich an allen mehrgelenkigen Übungen bzw. Weiterreichen bei Klären-Tag:** abgelehnt mit Z2.

### Datenschutz

- Ziele, `goal_kg`, aktuelles Gewicht und BMI fließen nur in die lokale Vorschau. Gerechnet wird nur lokal.
- Nichts davon geht in Push, lokale Mitteilungen, CSV oder Health; `coach` ist dort schon ausgeschlossen.
- Begründungstexte nennen keine Körperwerte.
- Es gibt keine externen Anfragen.

---

## 6. Quellen

Maßgeblich ist die zusammengeführte Liste **`quellen-neu.md`** (Nummern 61–86, ohne Doppelte, keine davon schon in `sources.js`). Die vorläufigen Nummern dieser Datei (früher 61–70) sind ersetzt. Aufnahme in den Trainer-Bericht (Abschnitt 9), `sources.js` und `sources.test.js` erst in der Umsetzung; bis dahin gelten die Stellen im Code als (G). Nie 22, 23, 60.

| Nr. | Kurzname | Prüfstand | hier verwendet für | früher hier |
|---|---|---|---|---|
| 61 | Oppert 2021 (EASO) | am Original | Z1: Kraft bleibt beim Abnehmen, 150–200 min, „höchstens 2–3 kg“, kein HIIT (G). Dieselbe Quelle wie BMI 61 | 62 |
| 71 | Donnelly 2009 | nur Zusammenfassung | Z1/Z3: Abnehmen 150–250 min, > 250 min klinisch bedeutsam (Zusammenhang) | 61 |
| 72 | Lopez 2021 | am Original | Z2: schwererer Bereich (≤ 8 RM) | 63 |
| 73 | Schoenfeld 2017 (Last) | nur Zusammenfassung | Z2 stützend (> 60 % 1RM) | 64 |
| 74 | Schoenfeld 2021 (Kontinuum) | am Original | Z2 Kontinuum; Muskel ohne „ideales Fenster“ | 65 |
| 75 | Grgic 2018 (Pausen) | nur Zusammenfassung | Z2: 120 s nur für Trainierte | 66 |
| 76 | Schoenfeld 2016 (Pausen) | nur Zusammenfassung | stützt 75 | 67 |
| 77 | Singer 2024 | am Original | nur wenn die Muskel-Pause gebaut wird (nicht entschieden) | 68 |
| 78 | Bellicha 2021 | am Original | optional, Info-Text Abnehmen | 69 |
| 79 | Momma 2022 | am Original | optional, Info-Text Gesundheit, keine Kappung | 70 |

- Titel, Jahr, Evidenzart und Links stehen in `quellen-neu.md`.
- Kurznamen unterscheiden sich von [9] Schoenfeld 2017, [24] Schoenfeld 2016 und [25] Grgic 2018.
- Bei Quellen mit „nur Zusammenfassung“ wird nur zitiert, was dort steht. Dass eine am Originaldatensatz gelesene Zusammenfassung als „am Original geprüft“ im Sinn von B6 gilt (wie bei [2] und vielen Einträgen in `sources.js`), muss der Nutzer bestätigen (`quellen-neu.md`, Hinweis). Sonst sind [71], [73], [75], [76] unbelegt, und Z1 „bis 250 min“ sowie die 2-min-Pause in Z2 stehen nur als (G).

**Für dieses Dokument relevante Korrekturen** (`quellen-neu.md`, „Korrekturen“):
- [1] ACSM 2026: nicht als Beleg für Regeln bei Adipositas, bis am Original geprüft. Z2 ist davon nicht betroffen.
- [2] ACSM 2009: nicht widerlegt, nur relativiert. 3–5 min Pause und die Häufigkeitsstufen werden nicht übernommen.
- [16] Schumann 2022: betrifft die Häufigkeit, nicht die Minuten.
- [56] Robinson 2024: kein RIR-Ziel je Ziel.

Die offenen Punkte zu [5] PAR-Q+ und NICE NG246 (63) betreffen dieses Dokument nicht. Die Spanne „erreicht“ (±0,3 kg) ist eine Setzung aus `body.js`, kein NICE-Zitat.

**Nicht aufnehmen bzw. unbelegt:**
- Wharton 2020 bzw. Obesity Canada: nicht abrufbar.
- Willis 2012, Ismail 2012: nicht gegengeprüft.
- Keine neue Planregel: Huang 2020, de Campos 2021, de Campos 2018, BJSM 2026 (Dosis), Sardeli 2018 (nur Ältere mit Adipositas), van Baak 2021, Ralston 2017 (nur Männer, Vorteil nur marginal).

---

## 7. Entschiedene Fragen (4. 12. 2026)

1. **Ziel „Gewicht“ – entschieden (Z1):** Die Richtung kommt aus `profile.goal_kg` gegen das aktuelle Gewicht (neuester Eintrag bzw. Profilgewicht); es gibt kein eigenes Ziel „Abnehmen“ und keine Zusatzfrage. Ziel darunter: Ausdauer bis 250 min/Woche, Kraft bleibt. Ziel darüber: keine eigene Stellschraube (G). Ohne Zielgewicht: Gesundheits-Minimum 150 min. „Erreicht“ wie in `body.js` (±0,3 kg). → Abschnitt 5, Z1.
2. **Kraft-Ziel – entschieden (Z2):** schwererer Bereich nur an der ersten Hauptübung des Tages und nur bei `w(kraft) > w(muskel)`. Ab 6 Monaten 6–8 Wdh und 2 min Pause, Einsteiger bzw. ohne Angabe 8–10 Wdh, Pause unverändert. Übungen mit offener Klären-Frage oder Meiden-Tag sind ausgenommen. Die Bereiche sind (F), belegt ist nur „schwerer für Kraft“ [1]. Die frühere Variante „mit Schulter-Einschränkung nur an Bein- bzw. Hüftübungen“ entfällt. → Abschnitt 5, Z2.
3. **Gewichtung 1–3 – entschieden (Z3):** wählt nur den Wert innerhalb einer belegten Spanne (Ausdauer 150–300 min, Abnehmen 150–250 min) und bestimmt den Vorrang beim Kürzen, sonst keine Wirkung. Je Stellschraube gilt das Maximum der Ziele, Profilangaben zu Tagen und Minuten gehen vor, ohne Ziele bleibt der Vorschlag wie heute. → Abschnitt 5, Z3.
4. **Quellen – entschieden (B6):** eine gemeinsame Liste ab 61 ohne Doppelte (`quellen-neu.md`). → Abschnitt 6.

**Noch offen:** die sechs Punkte unter „Nicht entschieden“ in Abschnitt 5 (Sätze-Ziel für alle großen Gruppen, Zone 2 bis 40 min, Muskel-Pause, Dehnblock, Sitzen → 300 min, Tipp `far_from_failure`), gleichlautend mit `einfach-onboarding.md` 6 „Noch offen“.


---

**Nachtrag 4. 12. 2026:** Alle hier noch offenen Fragen sind in `entscheidungen.md` nach Empfehlung entschieden; diese Liste ist maßgeblich.
