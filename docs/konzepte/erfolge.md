# Erfolge (Gamification) – Recherche, Konzept, Entscheidung

Konzept vom 4. 12. 2026 (Code-Stand `main` `2a1569a`; Zeilenangaben beziehen sich auf diesen Stand), entschieden am 5. 12. 2026, Umsetzung ab EF-1 (6. 12. 2026). Pfade relativ zu `web/src/`, sofern nicht anders angegeben. Anonymisierte Fassung ohne Personen- und Gesundheitsdaten.

**Visuelle Vorschläge:** Auswahlseite mit Bildern je Gruppe (hell/dunkel, 390 px, gemockte API, erfundene Beispieldaten) – nicht im Repo.

**Kennzeichnung:** [n] = Quelle aus `lib/sources.js` bzw. `quellen-neu.md`; **[Q-G1] … [Q-G7]** = neue Quellen dieses Konzepts (Abschnitt 2); **(G)** Gestaltungsentscheidung, **(UX)** allgemeines UX-Wissen, **unbelegt** = keine am Original geprüfte Quelle. Entscheidungs-Kennungen **A, B, C, D, F, G, H, J, K, L** gelten nur hier; E und R sind ausgelassen, damit sie nicht mit Einfach E1–E9 und Redesign R1–R7 verwechselt werden (im Gespräch: „Gamification B3“). Paket-3-Entscheidungen heißen „P3-A…“, die PRs dieses Konzepts „EF-1 … EF-4“ (nicht „G-1“, sonst Verwechslung mit Gruppe G).

Alle Zahlen und Übungswerte in Beispielen sind erfunden.

## Entscheidung 5. 12. 2026

Gewählt vom Nutzer (Auswahlseite, Antwort im Chat): **A2, B3, C1, D2, F1, G2, H2, J3 (Schwelle Schulterwert 4), K1, L2.**

Abweichungen von den Empfehlungen und Ergänzungen:
- **A2 statt A1** in der Kurzfassung der Auswahl (A2 war auch hier die Empfehlung): Paket-3-Teile plus „Woche geschafft“, Bestwert-Moment und „Dein Jahr“; keine Punkte, keine Ranglisten, kein Vergleich.
- **G2 statt G1** (Empfehlung war G1 „keine Herausforderungen“): selbst gewählte Monatsaufgabe als eigener Schnitt **EF-5**, frühestens drei Monate nach „Erfolge“ und mit kurzem eigenem Konzept; Prinzip 9 („Eine Sache, ein Ort“) ist dafür bewusst geändert. Rahmen bleibt: keine Punkte, keine Ranglisten, kein Vergleich, nie über dem Plan.
- **J3** mit Schwelle 4 (G).
- Reihenfolge: **EF-1** (Serie pausieren, Feld `progress`, `weekMet`) → **EF-2** (Meilensteine, P3-5) → **EF-3** (B3, D2, J3, K1 und die Feiern aus dem Animationskonzept M3) → **EF-4** (Dein Jahr, vor dem 31. 1. 2027, sonst Rückfall-Fenster bis 28. 2.) → **EF-5** (G2, später). Erst nach Verschlanken E3 (Startseite V12 b, Auswertung V17 b).
- Datenschutz: `progress` in der Kategorie „Trainings“, `POLICY_VERSION` erhöhen, Export-Allowlist, `TestUsersPrivate`, nie in Push, lokale Mitteilungen, CSV oder Health.
- Animationen: Der Wochenziel-Moment (B3 mit den Lichtern und der Serienzahl in Gold) ist im Animationskonzept als ein Feier-Moment je Woche beschrieben ([`animationen.md`](animationen.md) Abschnitt 14); der Schalter „Erfolge zeigen“ (K1) schaltet auch diese Feiern ab.

## Umsetzung EF-1 (6. 12. 2026)

- **Modulname `lib/progressField.js`** (nicht `lib/progress.js`: der Name gehört dem Fortschritt der Einheit, `sessionProgress`; umbenannt wird nichts, Abschnitt 3.2).
- Migration `backend/pb_migrations/1797696000_user_progress.js`: `users.progress` JSON, `maxSize` 10 000, `down` entfernt das Feld. Form `{ v: 1, pauses: [{ from (Montag), to (Sonntag), at }] }`; spätere Schnitte ergänzen `celebrated`, `show`, `year` – unbekannte Schlüssel bleiben (`validProgress`).
- Regeln wie [`auswertung-p3.md`](auswertung-p3.md) 3.5 (alle (G)): Beginn Montag der laufenden Woche, 1–4 Wochen, verlängerbar bis insgesamt 4, neue Pause frühestens eine volle Woche nach dem Ende der letzten, „Pause beenden“ setzt das Ende auf den Sonntag der laufenden Woche, eine erfüllte pausierte Woche zählt mit; kein Grund-Feld. Höchstens 80 Pausen gespeichert (die jüngsten; Prüfung EF-1: 30 hätten eine lange Serie nach gut einem Jahr rückwirkend brechen können, 80 liegen mindestens 159 Wochen zurück, G). Revision 22. 12. 2026: freiwilliger Grund verschlüsselt (`wochenplan-pause.md` 3.5).
- Abgleich drei Wege (`mergeProgress`): je Montag; hier unverändert → Server; hier geändert → hier, außer der Server hat dieselbe Pause später (`at`) geändert; hier gelöscht (Rückgängig) bleibt gelöscht, solange der Server sie nicht geändert hat.
- Oberfläche: Zeile „Serie · n Wochen in Folge“ unten in der Wochenkarte der Auswertung (Ebene 2, nur ab Serie ≥ 1 oder bei laufender Pause) öffnet das Sheet „Serie pausieren“ (`lib/StreakSheet.svelte`: Band der letzten 8 Wochen mit Häkchen bzw. `circle-pause`, Satz, Dauer-Chips, eine Hauptaktion); speichert sofort mit 5 s Rückgängig. Startseite: Badge „n Wochen · pausiert bis 13.12.“ mit `circle-pause`, nur Anzeige (die Wochenkarte führt als Ganzes zur Auswertung); der Titel bleibt einzeilig, nur das Badge bricht bei Bedarf in zwei Zeilen um. Startseite, Auswertung und Tipp rechnen die Serie gemeinsam über `streakFor` (alle Wochen seit der ersten Einheit).
- Die Pause wirkt nur auf die Serie (P3-A10): Wochen-Soll, `weekMet`, Wochenrückblick, Erinnerungen, Plan-Check bleiben unverändert. Der Tipp `streak` (bis EF-2) rechnet mit derselben Serie.
- `weekMet(w)` (P3-A20) in `lib/stats.js`; S22 in „Plan aktualisieren“ stellt erst EF-2 bzw. P3-1 darauf um.
- Datenschutzseite Fassung 3 („Neu: Serie pausieren …“, Kategorie „Trainings“); `progress` bleibt Klartext (nur Datumswerte, [`freunde-e2e.md`](freunde-e2e.md) Feldtabelle).

## Umsetzung EF-2 (6. 12. 2026)

- `lib/milestones.js` nach [`auswertung-p3.md`](auswertung-p3.md) 3.7: 25 Meilensteine in 5 Reihen, immer neu gerechnet (Server + Outbox + eben hochgeladene). `countRecords` ist die gemeinsame Bestwert-Zählung; S22 in „Plan aktualisieren“ nutzt sie seitdem (B12).
- `progress.celebrated` (Kennung → Tag): Kennungen nach Muster `[a-z0-9-]{1,40}`, höchstens 40 (nicht nur die 25 bekannten, damit C2 bzw. spätere Reihen ohne neue Prüfregel dazukommen; 80 Pausen + 40 lange Kennungen bleiben unter `maxSize` 10 000, Test). Abgleich als Vereinigung, das frühere Datum gewinnt (nie wieder „nicht gefeiert“).
- Feier nur in der Zusammenfassung (C3 d aus [`animationen.md`](animationen.md) statt der Feder 0,9 → 1 aus P3 3.7): Medaille mit Überschwingen, Strahlenkranz 800 ms, Schein in `--record` 900 ms, einmal Haptik; Moment `meilenstein` in `MOMENT_ORDER` nach `wochenziel`. „Warum?“ als Info-Knopf mit Blase (N10) statt WhySheet. Mit Feier kein Tipp in der Zusammenfassung (eine Erfolgszeile, Einfach 3.2).
- Kein doppeltes Feiern: Die Zusammenfassung holt vor der Feier `progress` vom Konto (höchstens 1,5 s; offline mit dem lokalen Stand) und lässt dort schon gezeigte weg.
- Erster Start still (P3-A22): nur auf der Auswertung, erst nach dem Abgleich von `progress` und mit frischem Auswertungsstand; gezeigte `streak:<n>` werden als `serie-<n>` übernommen (gesperrte Tipps: Übernahme wartet).
- Gedämpft (Prinzip 12, `celebrationAllowed`: Schulterwert ab 4 bzw. Tipp „Schulterwert steigt“): keine Feier, nichts gemerkt; der Meilenstein erscheint als „Neu“ im Raster.
- Tipp `streak` entfernt (11 Regeln); die Einstellungen zeigen nur Kategorien mit Regeln (`ACTIVE_TIP_CATS`), `cats.motivation` bleibt gültig.
- Datenschutzseite Fassung 5 (gezeigte Meilensteine, Kennung und Datum, Kategorie „Trainings“).
- Noch nicht: `progress.show` (K1), Karte „Erreicht“ und die übrigen Feiern (EF-3).

## Umsetzung EF-3 (6. 12. 2026)

- `lib/achieve.js` (rein bis auf `tl-moments`): `weekReached`/`weekMoment` (B3, nur beim Übergang, Kraft-Teil und `weekMet` getrennt), `planStart` (Momente der Startseite einmal je Woche bzw. Tag), `startCalm`/`feierLocked`/`avoidedKeys` (J3), `showAchievements`/`withShow` (K1).
- `celebrationAllowed({ shoulder, shoulderRise, locked, avoid })` in `motion.js`; `FEIER_KINDS` (bestwert, wochenziel, meilenstein, zone2) laufen nur bei „Erfolge zeigen“ (`moments.setEnabled` im Layout), Rückmeldungen (erledigt, upload, gewicht, heute) immer.
- Zusammenfassung: Zeile „Kraft-Soll geschafft – Serie jetzt n Wochen“ bzw. „Woche geschafft …“ (Wortlaut seit 18. 12. 2026 laut `wording.md`: „Kraft-Soll geschafft. Serie jetzt n Wochen.“ bzw. Satz aus `weekDoneLine`) (keine eigene Karte, Kartengrenze), Karte „Neue Bestwerte“ in Gold (D2) ohne Meiden-Übungen, Haptik höchstens einmal, mit Feier kein Tipp.
- Startseite: Wochenziel-Folge C2 c → D10 b → C4 c ≤ 2 s, Serien-Badge in Gold; die übrigen M3a-Momente aus [`animationen.md`](animationen.md) 14.5.
- Schalter „Erfolge zeigen“ in Einstellungen → „Tipps & Erfolge“ (`progress.show`); Datenschutzseite Fassung 6.
- Nicht in diesem Schnitt (E8 baut Einheit und Abschluss gleichzeitig um, Rest für M2): `UndoToast`-Variante `record`, Satzknopf-Aufleuchten, Vorher/Nachher in `SessionSummary`, Live-Gating in der Einheit.

## Umsetzung EF-4 (6. 12. 2026)

- `lib/yearReview.js` (rein): `yearReview(entries, year, { goal, progress, tracking, now })` gibt genau die fünf Schlüssel `einheiten`, `soll`, `bestwerte`, `zone2`, `serie` zurück (Unit-Test), `yearOffer` (15. 12.–31. 1., das erste Jahr 2026 bis 28. 2. 2027; ab 10 Einheiten im Jahr; nur bei „Erfolge zeigen“), `yearCards` (Kennzahlen mit 0 entfallen, Einfach-Leitlinie 7). Seit 29. 12. 2026 zählt alles nach Kalenderwoche (Lukas; `yearSpan`: 2026 = 29. 12. 2025 bis 3. 1. 2027), der Zeitraum steht unten im Sheet.
- Zeile „Dein Jahr 2026 ist da“ (`sparkles`, „Neu: deine Zahlen zum Durchtippen“) in Auswertung → Woche unter den Meilensteinen; Öffnen merkt den Tag in `progress.year` (beim Abgleich gewinnt der spätere Tag), danach „Noch einmal ansehen · bis 31.1.“.
- `YearSheet.svelte`: BottomSheet in 88dvh (die Grenze aller Sheets), je Kennzahl eine Karte `.tl-hero` mit Strichen oben, die ganze Karte ist der Knopf (weiter bzw. auf der letzten schließen), nach unten ziehen schließt. Zahl 0,9 → 1 einmal je Karte über den Moment `jahr` in `motion.js` (`popNumber`, 300 ms, `FEIER_KINDS`, also nur bei „Erfolge zeigen“), nicht bei J3 (`startCalm`) und reduzierter Bewegung.
- Datenschutzseite Fassung 7 (Tag des letzten Öffnens in „Trainings“). Kein Teilen (H3), keine Mitteilung, keine Ansicht „Jahr“ (P3-1).

---

## 1 Kurzfazit

- **Die Evidenz trägt Gamification bei körperlicher Aktivität, aber mit kleinem Effekt.** Metaanalysen finden kleine bis mittlere Effekte gegenüber keiner Intervention [Q-G1] und gegenüber nicht gamifizierten Apps nur kleine (Schritte: „trivial“) [Q-G1][Q-G2]; im Mittel 14 Wochen nach dem Ende ist der Effekt nur noch sehr klein bis klein [Q-G1] (die Autoren werten den Rest als mehr als einen Neuheitseffekt). Fast alle untersuchten Programme enthielten soziale Elemente (Teams, Wettbewerb) [Q-G1] – die baut die App bewusst nicht. Eine große Wirkung ist also nicht zu erwarten; Ziel ist Freude und sichtbarer Fortschritt, nicht „Sucht“.
- **Die Form entscheidet.** Informative Rückmeldung („das hast du erreicht“) stärkt Motivation, erwartete Belohnungen für bloßes Mitmachen können sie untergraben [Q-G6]; Kompetenzerleben und innere Motive sagen dauerhaftes Training voraus [84]. In Interviews mit Läufern mit Tagesserien berichteten viele, trotz Schmerz und Verletzung weiterzulaufen [Q-G5] (qualitativ, n = 21, Laufen; kein Nachweis einer Ursache).
- **Viel ist schon da oder geplant:** Bestwert live (Pokal, Haptik), „Neue Bestwerte“ in der Zusammenfassung, Wochenserie mit Badge, Serien-Tipp 4/8/12/26/52, Wochenkalender, Sätze x/y; Paket 3 plant Serie pausieren und 25 Meilensteine mit Feier-Moment. Es fehlt vor allem der **spürbare Moment**: Das Erreichen des Wochen-Solls fühlt sich nach nichts an, ein Bestwert sieht aus wie „Satz erfasst“, und Paket 3 kommt erst spät.
- **Empfehlung (A2 „Informative Erfolge“):** Paket-3-Teile Serie pausieren + Meilensteine als kleines Paket **„Erfolge“ vorziehen** (L2), ergänzt um drei neue, ruhige Momente: **„Woche geschafft“** (B3), **Bestwert-Moment mit Vorher/Nachher** (D2) und **„Dein Jahr“** einmal im Jahr (H2). **Keine** Punkte/Level, keine Ranglisten, keine Tagesserien, keine Aufgaben-Welt. **Sicherheit vor Feier** (J3): bei Schmerz oder steigendem Schulterwert keine Feier. **Ein Schalter** „Erfolge zeigen“ (K1).
- Technisch: **eine** Migration (die schon geplante `users.progress` aus Paket 3), alles im Client aus Server-Daten + Outbox, offline, nichts in Mitteilungen/CSV/Health, alte Clients unverändert.

---

## 2 Recherche

Suche über die Europe-PMC-REST-API (anonym, nur allgemeine Suchbegriffe wie „gamification physical activity meta-analysis“, „self-determination theory exercise review“, „streak exercise“), Volltexte über Europe PMC `fullTextXML`. `selfdeterminationtheory.org` ist aus dieser Umgebung gesperrt (Proxy 403); Deci 1999 und Ntoumanis 2021 sind dort nur als Zusammenfassung prüfbar.

| Nr. | Quelle | Art | Prüfstand | Wofür |
|---|---|---|---|---|
| Q-G1 | Mazeas A, Duclos M, Pereira B, Chalabaev A. Evaluating the Effectiveness of Gamification on Physical Activity: Systematic Review and Meta-analysis of Randomized Controlled Trials. J Med Internet Res 2022;24:e26779. https://doi.org/10.2196/26779 · https://europepmc.org/article/PMC/PMC8767479 | Metaanalyse RCT (16 Studien) | Volltext am Original | Wirkung, Größe, Abklingen; soziale Elemente |
| Q-G2 | Nishi SK et al. Effect of digital health applications with or without gamification on physical activity and cardiometabolic risk factors: a systematic review and meta-analysis of randomized controlled trials. EClinicalMedicine 2024;76:102798. https://doi.org/10.1016/j.eclinm.2024.102798 · PMC11701442 | Metaanalyse RCT (36 Studien, GRADE) | Volltext am Original | Gamifiziert vs. nicht gamifiziert: klein |
| Q-G3 | Xu L et al. The Effects of mHealth-Based Gamification Interventions on Participation in Physical Activity: Systematic Review. JMIR Mhealth Uhealth 2022;10:e27794. https://doi.org/10.2196/27794 · PMC8855282 | Systematischer Review (50 Studien) | Volltext am Original | Häufigste Elemente, gemischte Ergebnisse |
| Q-G4 | Johnson D et al. Gamification for health and wellbeing: A systematic review of the literature. Internet Interv 2016;6:89–106. https://doi.org/10.1016/j.invent.2016.10.002 · PMC6096297 | Systematischer Review (19 Studien) | Volltext am Original | Evidenzqualität |
| Q-G5 | Curran M et al. Look, over there! A streaker! – Qualitative study examining streaking as a behaviour change technique for habit formation in recreational runners. Health Psychol Behav Med 2024;12:2416505. https://doi.org/10.1080/21642850.2024.2416505 · PMC11494719 | Qualitative Interviewstudie (n = 21) | Volltext am Original | Risiko Tagesserie |
| Q-G6 | Deci EL, Koestner R, Ryan RM. A meta-analytic review of experiments examining the effects of extrinsic rewards on intrinsic motivation. Psychol Bull 1999;125:627–668. https://doi.org/10.1037/0033-2909.125.6.627 · https://europepmc.org/abstract/MED/10589297 | Metaanalyse (128 Experimente) | **nur Zusammenfassung geprüft** (Volltext nicht erreichbar) | Überrechtfertigung; positives Feedback |
| Q-G7 | Ntoumanis N et al. A meta-analysis of self-determination theory-informed intervention studies in the health domain. Health Psychol Rev 2021;15:214–244. https://doi.org/10.1080/17437199.2020.1718529 · https://europepmc.org/abstract/MED/31983293 | Metaanalyse (73 Studien) | **nur Zusammenfassung geprüft** | Autonomie statt Kontrolle |
| [84] | Teixeira PJ et al. Exercise, physical activity, and self-determination theory: a systematic review. Int J Behav Nutr Phys Act 2012;9:78. https://doi.org/10.1186/1479-5868-9-78 | Systematischer Review (überw. Beobachtung) | Volltext am Original (schon in `sources.js` und `quellen-neu.md`) | Kompetenz, informatives Feedback, wenig Kontrolle |
| [55] | Collado-Mateo D et al. Key Factors Associated with Adherence to Physical Exercise in Patients with Chronic Diseases and Older Adults: An Umbrella Review. IJERPH 2021;18:2023. https://doi.org/10.3390/ijerph18042023 | Umbrella-Review | Zusammenfassung am Original (schon in `sources.js`) | Rückmeldung, Fortschritt, Zielsetzung |

**Wörtliche Zitate**

- **Q-G1 (Wirkung):** „The main meta-analysis performed on 16 studies and 2407 participants revealed a small to medium summary effect of gamified interventions on PA behavior (Hedges g =0.42, 95% CI 0.14-0.69).“ – „… active control groups that included a nongamified PA intervention (Hedges g =0.23, 95% CI 0.05-0.41).“ – „The long-term effect (measured with follow-up averaging 14 weeks after the end of the intervention) was weaker, with a very small to small effect (Hedges g =0.15, 95% CI 0.07-0.23).“ – Schluss der Autoren: „Additional analyses revealed that this effect persists after the follow-up period, suggesting that it is not just a novelty effect …“
- **Q-G1 (soziale Elemente):** „Almost all studies included social incentives such as team collaboration, social networking, and messaging facilities in their intervention (15/18, 83%…)“ → Die Evidenz gilt überwiegend für Programme **mit** sozialen Anreizen; wie viel ohne sie bleibt, ist offen (eigene Einordnung).
- **Q-G2:** „Use of gamification in apps compared to non-gamified interventions resulted in trivial increases in steps (489 steps/day [64 to 914]; high) …“ – „Current evidence provides a good indication that gamification features in apps targeting physical activity or measures of adiposity results in slight improvements in these outcomes compared to non-gamified versions.“
- **Q-G3:** „The most frequently used game elements were goal-setting, followed by progress bars, rewards, points, and feedback. This review demonstrated that gamification interventions could increase PA participation; however, the results were mixed, and modest changes were attained, which could be attributed to the heterogeneity across studies.“
- **Q-G4:** „59% reported positive, 41% mixed effects, with mostly moderate or lower quality of evidence provided.“ – „Findings need to be interpreted with caution due to the relatively small number of studies and methodological limitations of many studies …“
- **Q-G5:** „Run streaking was reported to lead to several benefits, health improvements and a sense of accomplishment, although many run streakers reported running through injuries and lack of recovery.“ – „To preserve their run streak, many streakers reported enduring pain and some reported furthering their injuries.“ (Tagesserien beim Laufen, keine Krafttrainings-Studie; Übertragung ist eine Annahme.)
- **Q-G6 (Zusammenfassung):** „… engagement-contingent, completion-contingent, and performance-contingent rewards significantly undermined free-choice intrinsic motivation (d = -0.40, -0.36, and -0.28, respectively) …“ – „Positive feedback enhanced both free-choice behavior (d = 0.33) and self-reported interest (d = 0.31).“ (Laborexperimente mit interessanten Aufgaben, oft Kinder und Studierende; Übertragung auf Training ist eine Annahme.)
- **Q-G7 (Zusammenfassung):** „Increases in need support and autonomous motivation (but not controlled motivation or amotivation) were associated with positive changes in health behaviour.“ – „… these effects are modest, heterogeneous …“
- **[84]:** „The results show consistent support for a positive relation between more autonomous forms of motivation and exercise, with a trend towards … intrinsic motivation being more predictive of long-term exercise adherence. The literature is also consistent in that competence satisfaction and more intrinsic motives positively predict exercise participation …“ – Beschreibung umfassender SDT-Programme: „… minimizing controlling influences (e.g., use of pressure, demands, and extrinsic rewards), and promoting competence through optimal challenge and giving informative feedback“ (beschreibt, was Programme enthielten, kein Wirksamkeitsbefund einzelner Bausteine).
- **[55] (Zusammenfassung):** Faktoren u. a. „(j) communication and feedback, (k) available progress information and monitoring, (l) self-efficacy and competence, (m) participant's active role and (n) goal setting.“ (chronisch Kranke und Ältere; Übertragung ist eine Annahme, steht schon so im Tipp `streak`.)

**Was daraus folgt (eigene Einordnung, keine Quelle):**
1. Fortschritt sichtbar machen und Erreichtes zurückmelden ist gestützt ([55], [84], Q-G6 „positive feedback“) – das ist der Kern der Empfehlung.
2. Belohnungen, die das Mitmachen selbst „bezahlen“ (Punkte je Einheit), sind das Muster, vor dem Q-G6 warnt; Punkte/Level werden deshalb nicht empfohlen (A3). Ob Punkte in Apps genauso wirken wie Belohnungen im Labor, ist **unbelegt**.
3. Serien nur in Wochen und mit Pause; keine Tagesserie (Q-G5).
4. Effekte sind klein und werden nach dem Ende kleiner (Q-G1; Q-G2 sagt zur Dauer nichts) – keine fachliche Aussage in der App, dass Abzeichen beim Dranbleiben „helfen“; „Warum?“-Texte bleiben bei [55]/[84] mit dem Übertragungs-Hinweis.
5. **Neue Quellen Q-G1 … Q-G7 stehen nur in diesem Konzept** und begründen Gestaltungsregeln. In der App werden sie nicht zitiert (sonst Aufnahme in `docs/trainer-bericht.md` Abschnitt 9 und `sources.js` mit `sources.test.js`, eigener Schritt). Kein Bestandteil braucht eine neue fachliche Regel.

**Unbelegt (bewusst nicht als Beleg verwendet):** „Abzeichen erhöhen die Trainingshäufigkeit“ als Einzelaussage; Joker/„Streak Freeze“ wirkt gegen Abbruch; „Wieder da“-Botschaften erleichtern den Wiedereinstieg; Jahresrückblicke motivieren. Alles davon ist hier (G).

---

## 3 Bestandsaufnahme

### 3.1 Schon gebaut

| Element | Wo | Beleg im Code | Bewertung |
|---|---|---|---|
| Bestwert live | Einheit, nach dem Erfassen | `routes/einheit/+page.svelte:501–506` (`liveRecord`, Haptik `success`, Hinweis „Neuer Bestwert: …“), Pokal am Satz `:1123`, `recordSetIndex` `:588`; `lib/records.js:84` | gut; Hinweis optisch gleich wie „Satz n erfasst“ (neutraler `UndoToast`) |
| Neue Bestwerte, Zum ersten Mal | Zusammenfassung | `lib/SessionSummary.svelte:13–14, 64–72` | Liste ohne Vorher-Wert, keine Haptik in der Zusammenfassung |
| Wochenserie | Startseite, Badge „n Wochen in Folge“ (`flame`) | `routes/+page.svelte:89, 242`; `lib/records.js:106` `weekStreak` (Wochen ohne Kraft-Soll unterbrechen nicht) | richtige Einheit (Woche), aber ohne Pause; kein Moment beim Erhöhen |
| Serien-Tipp 4/8/12/26/52 | Zusammenfassung, Auswertung | `lib/tips.js:426` `MILESTONES`, Regel `streak` `:632–647`, Kategorie `motivation` `:30`; Auswahl `routes/auswertung/+page.svelte:100` | einmalig je Meilenstein, „Warum?“ mit [55] |
| Wochenkalender | Startseite | `routes/+page.svelte:100–108, 247`, gestrichelt = geplant (`:379–381`) | zeigt Erledigtes, aber das Erreichen des Solls löst nichts aus |
| Kacheln Kraft x/Soll, Zone 2 x/Soll | Startseite, Auswertung | Screenshots des Ist-Stands (nicht im Repo) | Balken voll = Ende; Einfach E3 reduziert Kacheln |
| Sätze x/y | Listen, Abschluss | `lib/metrics.js` | Plan-Treue, gut |
| Wochenrückblick (Mitteilung) | So 19:00 | `backend/push/scheduled.go:132–134` | neutral, keine Serie – so lassen |

### 3.2 Geplant bzw. in Arbeit (nicht doppelt planen)

- **Paket 3** (`docs/konzepte/auswertung-p3.md`): **P3-4** Kontofeld `users.progress` + Serie pausieren (1–4 Wochen, ohne Grund, nur ab Serie ≥ 1, P3-A9/A10/A11/A21); **P3-5** 25 Meilensteine in 5 Reihen (Serie, Wochen mit erfülltem Soll, Einheiten, Bestwerte, Zone-2-Minuten), Raster mit „nur erreicht + nächstes“, Feier-Zeile in der Zusammenfassung (Medaille 0,9 → 1, 300 ms, einmal Haptik), erster Start still (P3-A22), Tipp `streak` geht darin auf (P3-A12), keine Meilensteine für Gewicht/Volumen/Versagen/Tagesserien (P3-A13); P3-1 Jahr-Ansicht, `weekMet` (P3-A20). → Diese Konzeptteile werden **übernommen, nicht neu entworfen**.
- **Einfach & Onboarding** (`einfach-onboarding.md`): E3 Heute-Karte „Heute erledigt: …“ (laut Nutzer vorgezogen vor E1/E2), Wochenkarte als Link nach /auswertung, Badge nur bei Bedarf; Maßnahme 3.2 Meilenstein als **eine** Erfolgszeile mit „Warum?“; E2 Einstellungen in Unterseiten (u. a. „Tipps“); Leitlinien 1–8 (eine Hauptaktion, ≤ 3 Karten, Einblenden nach Bedarf, keine Dubletten).
- **Paket „Fortschritt in der Einheit, Zeitschätzung, Pausen-Hinweise“** (damals in Arbeit, inzwischen gemergt): Segment-Fortschrittsleiste in der Kopfzeile, einmaliges Aufleuchten beim Schrittabschluss (`flash`, 900 ms), „Geschafft: <Schritt>“ im Pausen-Panel. → Das ist die Gamification **in** der Einheit; dieses Konzept fügt dort nur den Bestwert-Moment (D2) hinzu. **Konflikt:** Dort entsteht `web/src/lib/progress.js` (`sessionProgress`), Paket 3 plant unter demselben Namen das Kontofeld-Modul `lib/progress.js`. Empfehlung: das laufende Paket benennt vor dem Merge in `lib/sessionProgress.js` um (Funktion heißt schon so); sonst heißt das P3-Modul `lib/progressField.js`.
- **Animationen (paralleles Konzept):** Kurven, Dauern und reduzierte Bewegung für B3/D2/H2 von dort übernehmen; hier nur Richtwerte aus Musterbuch/P3 (`--ease-out`, 240–600 ms, einmal).
- **Freunde** (`freunde.md`): „Freunde sehen nichts voneinander“; JSON-Export mit Feld-Allowlist (`progress` aufnehmen, P3 3.5).
- **Paket 5+6:** Teilkarte nur Einheit und Bestwert (P56-E20).
- **Paket 4:** Zwischenziele Gewicht, ausdrücklich **kein** Abzeichen für Körperdaten.
- **#29 Plan aktualisieren:** S22 „Erfolge“-Kopfzeile teilt `weekMet`/`countRecords` mit Meilensteinen.
- **Musterbuch:** `design/musterbuch.html` `#chart-meilensteine` (Raster, Feier, 72/48 px), Designkonzept 1 Prinzip 5 „Erfolge dezent in Gold“, Komponenten-Zeile „Don't: Konfetti-Dauerschleife“, Token-Vierer `--record*`.

### 3.3 Lücken

1. **Kein Moment beim Erreichen des Wochen-Solls** – die zentrale Aufgabe der App endet still.
2. **Bestwert verwechselbar** mit „Satz erfasst“; die Zusammenfassung zeigt nicht, wovon aus gesteigert wurde.
3. **Paket 3 kommt spät** (Slot „R8“), dabei sind P3-4/P3-5 fast unabhängig vom Rest.
4. **Keine Sicherheitsregel für Feiern:** Heute zeigt die Zusammenfassung Bestwerte und den Serien-Tipp auch nach einer Einheit mit hohem Schulterwert; die Tipp-Priorität (Sicherheit vor Motivation) gilt nur, wenn beide Tipps sind.
5. **Kein Abschalten** außer über die Tipp-Kategorie „Motivation“ (betrifft nur den Serien-Tipp; Pokal/Badge bleiben).
6. Im Ist-Screenshot zeigt die Auswertung nach erfundenen Daten mit wenigen Sätzen direkt „Weniger geschafft als geplant“ – Rückmeldung auf Lücken ist schon da, auf Erreichtes kaum.

---

## 4 Prinzipien

1. **Regelmäßigkeit nach Plan belohnen, nie Belastung.** Kein Lob für kg-Volumen, Versagen, Anstrengung, Einheiten an Folgetagen, Training über den Plan hinaus. Bestwerte nur aus Arbeitssätzen wie heute (`findRecords`). (P3-A13, G; Q-G5)
2. **Ruhetage und Pausen nie bestrafen.** Serie nur in Wochen; Wochen ohne Soll und pausierte Wochen unterbrechen nicht; kein „Serie in Gefahr“, kein roter Zustand, kein Verlust-Text. Reißt eine Serie, steht einfach die neue Zahl da. (G; Q-G5)
3. **Sicherheit vor Feier.** Bei Schulterwert ≥ Schwelle in dieser Einheit oder aktivem Tipp `shoulder_rise`: keine Feier, keine Haptik, Sicherheitshinweis hat Vorrang (J). Keine Feier für Bestwerte an Übungen mit „Meiden“-Belastung (eigene Einschränkung bzw. `LEGACY_AVOID`, `exerciseFlags`). Was erlaubt ist, entscheidet das Behandlungsteam; die App feiert dann nur nicht. (G)
4. **Keine Belohnung für Körperdaten** (Gewicht, Körperfett, BMI, Umfänge, Puls). (P4, G)
5. **Informativ statt kontrollierend.** Texte beschreiben Erreichtes („Woche geschafft – Serie jetzt 11 Wochen“; Wortlaut seit 18. 12. 2026 nach `wording.md`), keine Befehle, keine Punkte, keine erwarteten Belohnungen. ([84], Q-G6, Q-G7)
6. **Einmal und ruhig.** Jeder Moment einmal je Ereignis, 240–600 ms, nur `transform`/`opacity`, reduzierte Bewegung = nur Deckkraft, kein Konfetti, keine Schleifen, höchstens eine Erfolgszeile je Fläche (Einfach 3.2). Gold (`--record*`) für Bestwerte, Serie-Badge und Meilensteine (Designkonzept Prinzip 5 „Erfolge (Bestwert, Serie) … dezent in Gold“), Erfolg (`--success*`, `OkText`) für „geschafft“-Zeilen. *Revision 18. 12. 2026 (Lukas): Konfetti einmal bei „Einheit fertig“ (nicht beim Meilenstein, der seine Medaille behält), siehe `animationen.md` Abschnitt 17.*
7. **Keine Mitteilungen mit Erfolgen oder Druck.** Nichts davon in Web Push, lokalen Mitteilungen, Wochenrückblick-Text, CSV, Apple Health.
8. **Alles abschaltbar**, an einem Ort (K).
9. **Eine Sache, ein Ort.** Keine zweite Zielwelt neben Plan und Soll (G), keine Dubletten (Einfach-Leitlinie 8).
10. **Offline zuerst, alte Clients mitdenken:** alles aus Server-Daten + Outbox im Client gerechnet; nur additive Kontofelder.

---

## 5 Entscheidungen

Je Gruppe gab es ein Bild auf der Auswahlseite (nicht im Repo). Gewählt ist, was oben unter „Entscheidung 5. 12. 2026“ steht; die Empfehlungen bleiben zur Nachvollziehbarkeit stehen.

### A · Wie viel Spiel? (Rahmen)

| | Option | Kurz |
|---|---|---|
| A1 | Nur Paket 3 wie geplant | Meilensteine + Serie pausieren, sonst nichts |
| **A2** | **Informative Erfolge** | Paket-3-Teile + „Woche geschafft“, Bestwert-Moment, Jahresrückblick; keine Punkte, kein Vergleich |
| A3 | + Punkte und Level | Erfahrungspunkte je Einheit/Bestwert/Serie, Level mit Namen |
| A4 | + Vergleich mit Freunden | Rangliste/Wochenvergleich im Freunde-Paket |

**Empfehlung A2.** Erfüllt den Wunsch nach „mehr“ mit dem, was die Quellen stützen (Rückmeldung, sichtbarer Fortschritt [55][84], positives Feedback Q-G6), ohne Punkte, die Training zur Währung machen (Q-G6: erwartete, an Mitmachen gebundene Belohnungen untergraben innere Motivation) und ohne neue Punkte-Regeln (jede wäre eine Setzung). A4 widerspricht „Freunde sehen nichts voneinander“ und belohnt Menge statt Plan; soziale Elemente sind in der Evidenz zwar häufig (Q-G1), wären aber eine eigene spätere Entscheidung (Abschnitt 8, Punkt 11).

### B · Wochenziel sichtbar machen

| | Option | Kurz |
|---|---|---|
| B1 | Wie heute | Kalender + Kacheln mit Balken |
| B2 | Wochenringe | zwei Ringe Kraft/Zone 2 statt Kacheln, nur Wochen-Soll |
| **B3** | **„Woche geschafft“-Moment** | Kalender-Häkchen und Serie-Badge reagieren einmal; Erfolgszeile in der Zusammenfassung |

**Empfehlung B3.** Kein neues Element auf der Startseite (Einfach-Leitlinie 3), baut auf der Wochenkarte und der „erledigt“-Anzeige aus E3 auf. Auslöser ist nur der **Übergang** durch die gespeicherte Einheit (Ist vor/nach aus Server-Cache + Outbox): Kraft-Ist erreicht das Kraft-Soll → „Kraft-Soll geschafft – Serie jetzt 11 Wochen“ (die Serie hängt nur am Kraft-Soll, `weekStreak`); wird dadurch auch `weekMet` (P3-A20, Kraft **und** Zone 2) wahr → „Woche geschafft – Serie jetzt 11 Wochen“; erreicht erst eine spätere Einheit den Zone-2-Teil → „Woche geschafft“. Jede weitere Einheit derselben Woche löst nichts mehr aus. (Korrektur: Eine Regel „Bonus-Einheiten lösen nichts aus“ ist nicht umsetzbar, weil `weekSummary` jede Kraft-Einheit und alle Zone-2-Minuten zählt, auch an Bonus-Tagen; maßgeblich ist allein der Übergang.) Zusammenfassung: Erfolgszeile (`OkText`, `calendar-check`), einmal Haptik `success`; Startseite danach: einmal Häkchen 0,6 → 1 (240 ms, versetzt), Serie-Badge einmal 0,9 → 1 in `--record-soft`/`--record-ink` (Gold für die Serie nach Designkonzept Prinzip 5); „schon gezeigt“ als Gerätedatum (G). B2 wäre schöner als Bild, ersetzt aber die Kacheln, die E3 gerade neu ordnet, und lädt zum „Schließen“ über das Soll hinaus ein.

### C · Abzeichen und Meilensteine

| | Option | Kurz |
|---|---|---|
| **C1** | **Wie Paket 3 (P3-5)** | 25 Meilensteine, 5 Reihen, nur Erreichtes + nächstes |
| C2 | P3 + „Dabei seit“ und „Wieder da“ | Jahrestage ab der ersten Einheit; „Wieder da“ bei der ersten Einheit nach ≥ 3 Wochen ohne Einheit (G) |
| C3 | Sammelraster mit allen Schlössern | alle 25 sichtbar, gesperrte als „?“ |

**Empfehlung C1.** Gut durchdacht und gegengeprüft; Reihen belohnen Dranbleiben. Einzige Änderung durch das Vorziehen: Bis die P3-Ansicht „Jahr“ existiert, liegt das Raster in einem Sheet „Meilensteine“, geöffnet über die Zeile „Meilensteine · 7 erreicht“ in Auswertung → Woche; P3-1 verlinkt später aus „Jahr“ auf dasselbe Sheet (ein Ort statt zwei). C2 ist eine sympathische Ergänzung für den Moment, in dem eine Serie reißt, aber unbelegt; nachrüstbar ohne Datenmodell-Änderung (IDs additiv in `celebrated`). C3 widerspricht „Einblenden nach Bedarf“.

### D · Bestwerte feiern

| | Option | Kurz |
|---|---|---|
| D1 | Wie heute | neutraler Hinweis, Pokal, Haptik |
| **D2** | **Pokal-Moment + Vorher/Nachher** | Hinweis in Gold, Satzknopf leuchtet einmal (600 ms), Pokal 0,9 → 1; Zusammenfassung „vorher → heute“ |
| D3 | Vollbild mit Konfetti | Overlay mit „Weiter“ |

**Empfehlung D2.** Der Moment bleibt im Satzraster, wo der Blick ist, ohne zusätzlichen Tipp (einhändig, Pause läuft). Hinweis: `UndoToast` mit Variante `record` (`--record` / `--on-record`, Icon `trophy`), Rückgängig bleibt. Zusammenfassung: je Bestwert „vorher (Datum) → heute“ aus derselben `findRecords`-Rechnung (bisheriger Bestwert ist dort schon bekannt). Nicht bei Übungen mit „Meiden“-Belastung (Prinzip 3; Pokal bleibt als Datum in der Auswertung, nur ohne Gold/Haptik) und gedämpft nach J. Schließt derselbe Satz den Schritt ab, leuchtet im laufenden Paket „Fortschritt in der Einheit“ gleichzeitig das Segment auf (700 ms) und es kommt Haptik `success`: dann **ein** Moment – Satzknopf-Glühen und Segment zusammen, Haptik nur einmal (sonst zwei Bewegungen an zwei Orten). D3 unterbricht das Training und widerspricht dem Designkonzept („Don't: Konfetti-Dauerschleife“).

### F · Serie

| | Option | Kurz |
|---|---|---|
| **F1** | **Wochenserie + Pause (P3-4)** | wie heute, dazu „Serie pausieren“ 1–4 Wochen |
| F2 | + automatischer Joker | je 8 Wochen ein Joker, überbrückt eine verpasste Woche selbst |
| F3 | Tagesserie | Tage in Folge |

**Empfehlung F1.** Pausen sind schon gut geregelt (P3-A9), selbst ausgelöst (Autonomie). F2 wäre eine zweite Regel neben der Pause und erzeugt eigenen Druck („Joker nicht verschwenden“, unbelegt). F3 abgeraten: belohnt Training ohne Ruhetag; Tagesserien gehen mit Weitermachen trotz Schmerz und Verletzung einher (Q-G5).

### G · Herausforderungen

| | Option | Kurz |
|---|---|---|
| **G1** | **Keine** | Wochen-Soll aus dem Plan ist die Aufgabe |
| G2 | Selbst gewählte Monatsaufgabe | Auswahl aus ≤ 5 Vorschlägen, nie über dem Plan |
| G3 | Automatische Wochenaufgaben | „3 Bestwerte diese Woche“ o. Ä. |

**Empfehlung G1.** Eine Sache, ein Ort: Plan und Soll sind das Ziel; wer mehr will, ändert den Plan („Plan aktualisieren“). G2 stützt Autonomie ([84], Q-G7), bringt aber eine zweite Zielwelt, Texte und Pflege; frühestens nach drei Monaten mit dem Paket „Erfolge“, wenn der Wunsch bleibt. G3 belohnt Belastung und ist fremdbestimmt.

### H · Jahresrückblick

| | Option | Kurz |
|---|---|---|
| H1 | Nur Ansicht „Jahr“ (P3-1) | Kacheln, Heatmap, Tabelle |
| **H2** | **„Dein Jahr“ einmal im Jahr** | 5 Karten zum Durchtippen, Einstieg als Zeile in der Auswertung |
| H3 | + als Bild teilen | über die Teilkarte aus Paket 5+6 |

**Empfehlung H2.** Ein Moment im Jahr, nur Zahlen, die es ohnehin gibt: Einheiten, Wochen mit erfülltem Soll (`weekMet`), Bestwerte (`countRecords`), Zone-2-Stunden, längste Serie. **Keine** Körperdaten, kein Puls, kein Schulterwert, keine Kalorien. Einstieg: Zeile „Dein Jahr 2026 ist da“ (`sparkles`) in Auswertung → Woche (die Zeile bleibt dort; seit 29. 12. 2026 führt auch die Ansicht „Jahr“ hin), vom 15. 12. bis 31. 1., nur ab 10 Einheiten im Jahr (G); einmal „Neu“ (gemerkt in `progress.year`). Bildschirm: BottomSheet in voller Höhe, Antippen weiter, nach unten ziehen schließt (bestehende Geste), Fortschrittsstriche oben, Zahl 0,9 → 1 einmal. Keine Mitteilung. H3 erst mit Paket 5+6 und nur auf Knopfdruck.

### J · Feiern bei Schmerz

| | Option | Kurz |
|---|---|---|
| J1 | Schulterwert ≥ 4 dämpft | feste Schwelle (G) |
| J2 | Nur bei steigendem Schulterwert | Tipp `shoulder_rise` aktiv (ab 9 Einheiten) |
| **J3** | **Beides** | Schwelle 4 in dieser Einheit **oder** `shoulder_rise` aktiv |

**Empfehlung J3** (Schwelle 4 ist (G), Wahl des Nutzers). „Gedämpft“ heißt: Bestwerte als Liste ohne Gold und ohne Haptik, „Woche geschafft“ als normale Zeile ohne Haptik, ein neuer Meilenstein wird nicht gefeiert, sondern erscheint später im Raster mit „Neu“ (P3-Mechanik); ein Sicherheits-Tipp hat Vorrang vor jeder Erfolgszeile. Live in der Einheit ist der Schulterwert noch nicht bekannt; dort gilt nur die Meiden-Regel aus Prinzip 3. Kein neuer Gesundheitstext (etwa „gut, dass du es notierst“): gedämpft heißt nur „weglassen“, Hinweise kommen ausschließlich aus den bestehenden Tipps (sonst bräuchte der Text eine Quelle). **Unbekannt = gedämpft:** Sind nach dem Freunde-Paket `tips` (für `shoulder_rise`) oder `coach` (für Meiden) gesperrt (`locked`, `freunde-e2e.md`), wird nicht gefeiert (G, sicherer Ausfall). Erfasst wird nur der Schulterwert; Einschränkungen an anderen Bereichen (z. B. Knie) dämpfen nur über die Meiden-Regel.

### K · Abschalten

| | Option | Kurz |
|---|---|---|
| **K1** | **Ein Schalter „Erfolge zeigen“** | Serie-Badge, Meilensteine, Woche geschafft, Bestwert-Gold, Jahresrückblick |
| K2 | Je Teil ein Schalter | vier Schalter |

**Empfehlung K1** in Einstellungen → „Tipps & Erfolge“ (E2-Unterseite „Tipps“), Vorgabe an. Aus heißt: keine Momente, kein Gold, kein Badge, kein Raster-Hinweis; die Daten (Bestwerte in der Auswertung, Serienzahl in der Wochen-Tabelle) bleiben als neutrale Information. Gespeichert am Konto (alle Geräte gleich) als **`users.progress.show`** (Bool, fehlt = an) im ohnehin neuen Feld. **Korrektur:** nicht `users.tips.cats.motivation` – (1) `catOn()` (`lib/tips.js:204`) hängt am Tipps-Hauptschalter, „Tipps aus“ würde also stillschweigend alle Erfolge abschalten; (2) `tips` wird im Freunde-Paket als Ganzes verschlüsselt und kann gesperrt sein (`freunde-e2e.md` Stufe 1, „keine Tipps, bis entsperrt“), der Schalter wäre dann unbekannt; (3) die Kategorie „Motivation“ steht heute schon als eigener Schalter unter „Tipps“ – zwei Bedienelemente für ein Feld. Folge: Alte Clients zeigen ihren Serien-Tipp weiter, bis sie aktualisiert sind (wie P3 es ohnehin hinnimmt); die Kategorie „Motivation“ verschwindet mit P3-A12 aus den Tipp-Einstellungen.

### L · Wann bauen?

| | Option | Kurz |
|---|---|---|
| L1 | Mit Paket 3 wie geplant | nach Redesign, Übungsmedien, Einfach, Freunde |
| **L2** | **Paket „Erfolge“ vorziehen** | nach Einfach E3 und dem laufenden Paket „Fortschritt in der Einheit“ |
| L3 | Sofort, vor Einfach | auf heutiger Startseite/Zusammenfassung |

**Empfehlung L2.** Die Teile sind klein und rechnen nur im Client. L3 wäre Doppelarbeit, weil E3 Startseite und Zusammenfassung gerade umbaut (und die „erledigt“-Anzeige vorgezogen wird). Reihenfolge siehe Abschnitt 6.

---

## 6 Umsetzungsplan (bei den Empfehlungen)

**Paket „Erfolge“** (vier PRs, je eigener Branch + PR, Protokoll in `docs/protokoll/`):

| PR | Inhalt | Tests |
|---|---|---|
| **EF-1 Grundlage + Serie pausieren** (= P3-4 + `weekMet` aus P3-1) | `weekMet(w)` in `lib/stats.js`; Migration `<nächster freier Zeitstempel nach 1797091300>_user_progress.js` (wie P3 3.5, `maxSize` 10 000, up/down); Modul für das Kontofeld (`lib/progress.js` bzw. `lib/progressField.js`, siehe 3.2) mit `validProgress`, `mergeProgress`, Pausenregeln; Seiteneffekt-Import in `+layout.svelte`; `weekStreak(weeks, { paused })` optional; Zeile „Serie“ + Sheet „Serie pausieren“ in Auswertung → Woche; Badge „pausiert“ auf der Startseite. | Unit: `stats.test.js` (`weekMet`), `records.test.js` (ohne `paused` byte-gleich), `progress*.test.js` (Merge drei Wege, Grenzen); Go: `TestUsersPrivate` um `progress`, `push_test.go` liest `progress` nicht; ggf. Export-Allowlist (Freunde); E2E: Pause setzen, Rückgängig, offline nachgereicht |
| **EF-2 Meilensteine** (= P3-5) | `lib/milestones.js` (`MILESTONES`, `milestoneState`, `countRecords`, `newlyReached`), Sheet „Meilensteine“ (Raster) mit Zeile in Auswertung → Woche, Feier-Zeile in `SessionSummary`, erster Start still (P3-A22), Tipp `streak` entfernt (P3-A12) | Unit wie P3; `tips.test.js` (11 Regeln); E2E: Feier einmal, zweites Gerät feiert nicht doppelt, reduzierte Bewegung |
| **EF-3 Momente + Sicherheit + Schalter** (B3, D2, J3, K1) | `weekReached(before, after)` (rein, Kraft-Teil und `weekMet` getrennt), `celebrationAllowed({ shoulder, tips, flags, locked })` (rein, unbekannt = nicht feiern), `progress.show`, `UndoToast`-Variante `record`, Satzknopf-Aufleuchten (CSS, `--record`), Vorher/Nachher in `SessionSummary` (aus `findRecords`), Häkchen-Moment Startseite, Schalter in Einstellungen | Unit: Auslöser nur beim Übergang, nicht bei Bonus; Dämpfung bei Schulter ≥ 4 und `shoulder_rise`; keine Feier für Meiden-Übung; `whitespace.test.js`, `themeColor.test.js` (Verwendung `--record`/`--on-record`); E2E: `ui.spec.js` Touch-Ziele, 360/390 px, Schalter aus blendet alles aus, Datenschutz-Tests (`push.test.js`, `localNotify.test.js`, `stats.test.js`, `health.test.js`) ohne Erfolgs-Texte |
| **EF-4 „Dein Jahr“** (H2) | `yearReview(entries, year, { goal, progress })` (rein, nur 5 Kennzahlen), Zeile in Auswertung, Vollhöhen-Sheet, `progress.year` | Unit: Rückgabe hat genau die 5 Schlüssel (kein Körper-/Pulswert), Zeitfenster 15. 12.–31. 1., Mindestanzahl; E2E mit `timezoneId: 'Europe/Vienna'` und fester Uhr |

**Reihenfolge und Abhängigkeiten:** Einfach E3 (Wochenkarte, „erledigt“, vorgezogen) → Paket „Fortschritt in der Einheit“ (Umbenennung `progress.js` klären, 3.2) → EF-1 → EF-2 → EF-3 (EF-3 braucht `weekMet` und Serie, nicht die Meilensteine; D2/J3/K1 könnten auch direkt nach EF-1) → EF-4. Danach bleibt Paket 3 mit P3-1 (Zeitraum, Kalender, Heatmap, Jahr), P3-2, P3-3 an seinem Platz; P3-1 übernimmt `weekMet` und verlinkt auf das Meilenstein-Sheet. EF-4 vor dem 31. 1. 2027, sonst erster Rückblick im Dezember 2027 (oder für das erste Jahr Fenster bis 28. 2., G).

**Überschneidungen ausdrücklich:** P3-4/P3-5 werden hierher verschoben (nicht doppelt bauen; `auswertung-p3.md` 7 entsprechend nachziehen: Raster-Ort Sheet statt Ansicht Jahr). Einfach 3.2 (eine Erfolgszeile) gilt für alle neuen Zeilen: Mehrere Erfolge einer Einheit stehen in **einer** Karte „Erreicht“ (Woche geschafft, Meilenstein, Bestwerte), höchstens drei Zeilen, Rest „+ n weitere“. Animationen aus dem parallelen Animationskonzept. Paket „Fortschritt in der Einheit“: Segment-Aufleuchten und Bestwert-Glühen als ein Moment (D2). Freunde: `progress` in Export-Allowlist. #29 S22: `countRecords`/`weekMet` gemeinsam.

**Risiken:**
- *Zu viel Lärm* in der Zusammenfassung → Karte „Erreicht“ mit höchstens drei Zeilen, Tipp darunter nur, wenn keine Erfolgszeile (Einfach-Leitlinie 3).
- *Doppelte Feiern auf zwei Geräten bzw. mit alten Clients* → `celebrated` als Vereinigung; „Woche geschafft“ und Bestwert hängen an der gespeicherten Einheit, nicht am Gerät; alter Client zeigt weiter den Serien-Tipp (hingenommen bis TestFlight, wie P3).
- *Falsche Auslöser offline* (Outbox noch nicht hochgeladen, anderes Gerät hat Einheiten) → Rechnung immer aus Server-Cache + Outbox wie heute; nach dem Abgleich wird nichts nachträglich gefeiert (nur Raster „Neu“).
- *Bearbeiten/Löschen* kann Meilensteine wieder sperren (P3-A14) → keine erneute Feier, nur Anzeige.
- *Schwelle Schulterwert* ist eine Setzung → im „Warum?“ als (G) benannt, in Abschnitt 8 zur Wahl.
- *Kontrast Gold* auf hell (Bernstein) → nur bestehende `--record*`-Paare, `themeColor.test.js` prüft.

---

## 7 Datenschutz und alte Clients

**Datenschutz**
- Einziges neues Kontofeld bleibt `users.progress` (aus Paket 3): Pausen (Datumswerte), gefeierte Meilenstein-IDs, `year` (Datum des zuletzt gesehenen Rückblicks), `show` (Schalter K1). Kein Gesundheitsdatum, kein Pausengrund (P3-B7a). `users` liest nur der Besitzer (`TestUsersPrivate`).
- Der Schulterwert wird nur lokal gelesen, um Feiern zu **unterdrücken**; er wird nirgends angezeigt, gespeichert oder übertragen, was es nicht schon gibt.
- Nichts aus Erfolgen geht in Web Push, lokale Mitteilungen, Wochenrückblick-Text, CSV oder Apple Health; der Jahresrückblick enthält keine Körper-, Puls- oder Einschränkungsdaten. Teilen gibt es nicht (H3 später nur auf Knopfdruck).
- Keine externen Anfragen (Icons, Schriften lokal; Rechnungen im Client). Kein Vergleich mit anderen Konten.
- Freunde-Paket: `progress` im JSON-Export, unverschlüsselt (kein Gesundheitsdatum, wie P3).

**Alte Clients**
- `users.progress` additiv; alte Clients lesen und schreiben es nicht. Ihre Serie zählt ohne Pausen (nur Anzeige).
- Der Schalter „Erfolge zeigen“ liegt in `progress.show`; alte Clients kennen ihn nicht und zeigen Badge und Serien-Tipp weiter, bis sie aktualisiert sind (hingenommen wie in P3).
- Keine Änderung an `sessions`, `set_logs`, `cardio_logs`, `templates`, `exercises`, `goal_log`, `notify`; Outbox-Einträge, laufende Einheiten und `kompatibel.spec.js` unberührt. `weekStreak`, `findRecords`, `weekSummary` behalten ihre Signaturen.
- Go-Backend: nur die Migration (und ggf. Export-Allowlist). Wochenrückblick unverändert.

---

## 8 Offene Punkte (Auswahl durch den Nutzer)

Stand vor der Entscheidung; entschieden ist, was oben unter „Entscheidung 5. 12. 2026“ steht.

1. **A Rahmen:** A1 nur Paket 3 · **A2 informative Erfolge (Empfehlung)** · A3 + Punkte/Level · A4 + Vergleich mit Freunden
2. **B Wochenziel:** B1 wie heute · B2 Wochenringe · **B3 „Woche geschafft“-Moment (Empfehlung)**
3. **C Meilensteine:** **C1 wie Paket 3 (Empfehlung)** · C2 + „Dabei seit“/„Wieder da“ · C3 alle Schlösser sichtbar
4. **D Bestwerte:** D1 wie heute · **D2 Pokal-Moment + Vorher/Nachher (Empfehlung)** · D3 Vollbild/Konfetti
5. **F Serie:** **F1 Wochenserie + Pause (Empfehlung)** · F2 + automatischer Joker · F3 Tagesserie
6. **G Herausforderungen:** **G1 keine (Empfehlung)** · G2 selbst gewählte Monatsaufgabe · G3 automatische Wochenaufgaben
7. **H Jahresrückblick:** H1 nur Ansicht „Jahr“ · **H2 „Dein Jahr“ einmal im Jahr (Empfehlung)** · H3 + teilen
8. **J Feiern bei Schmerz:** J1 Schwelle · J2 steigender Schulterwert · **J3 beides (Empfehlung)** – und die Schwelle: **4** (Empfehlung, G) oder ein anderer Wert 3–6
9. **K Abschalten:** **K1 ein Schalter (Empfehlung)** · K2 je Teil
10. **L Zeitpunkt:** L1 mit Paket 3 · **L2 Paket „Erfolge“ vorziehen (Empfehlung)** · L3 sofort vor Einfach
11. **Später, eigene Entscheidung nach dem Freunde-Paket:** ob es überhaupt etwas Soziales geben soll (z. B. freiwilliges „Anfeuern“ ohne Zahlen). Heute: nein (A4).

---

## 9 Gegenprüfung (4. 12. 2026)

**Geprüft und bestätigt:** Code-Stellen `einheit/+page.svelte:501–506, 588, 1123`, `records.js:84/95/106` (`weekStreak`: Wochen ohne Kraft-Soll unterbrechen nicht), `SessionSummary.svelte:13–14, 64–72` (keine Haptik), Startseite `:89, 242` (Badge `flame`, `bg-primary-soft`), Kalender `:100–108, 247, 379–381`, `tips.js` `MILESTONES`/`streak`/`TIP_CATS`, `auswertung/+page.svelte:100`, `scheduled.go` `WeeklyMessage`, Tokens `--record*` in `tokens.css`, Lucide 1.74.0 hat `calendar-check`, `sparkles`, `trophy`, `flame`; letzte Migration `1797091300_cardio_outdoor.js`; laufendes Paket legte tatsächlich `web/src/lib/progress.js` (`sessionProgress`) an, Aufleuchten 900 ms bzw. Segment 700 ms. Paket-3-Verweise (P3-A9 … A22, 3.5, 3.7, `maxSize` 10 000, Slot R8), Einfach (Leitlinien 1–8, E3, Zeile „Meilensteine als eine Erfolgszeile“), Designkonzept Prinzip 5 und Musterbuch-Zeile „Don't: Konfetti-Dauerschleife“, Freunde („Freunde sehen nichts voneinander“), P56-E20, Paket 4 (kein Abzeichen für Gewicht).

**Quellen:** Zitate Q-G1 … Q-G5 und [84] wörtlich in den Volltexten gefunden (abgerufene Volltexte nicht im Repo); Q-G1, Q-G5, Q-G6, Q-G7 und [55] zusätzlich unabhängig über die Europe-PMC-REST-API abgerufen und gegen die Zusammenfassungen geprüft (Titel, Jahr, DOI, Zahlen stimmen).

**Korrigiert:** (1) Abklingen nur mit Q-G1 belegt, Q-G2 sagt zur Dauer nichts; Schluss der Autoren (kein reiner Neuheitseffekt) ergänzt. (2) Q-G5 nicht kausal formuliert. (3) [84] steht schon in `sources.js`. (4) Prinzip 6 widersprach Designkonzept Prinzip 5 (Serie in Gold) – angeglichen. (5) B3: „Bonus-Einheiten lösen nichts aus“ nicht umsetzbar (`weekSummary` zählt alle Einheiten), Auslöser jetzt nur der Übergang; Text getrennt nach Kraft-Soll (Serie) und `weekMet`; Vorschau zeigte „Woche geschafft“, obwohl Zone 2 im Beispiel unter Soll lag, und eine zusätzliche Zeile auf der Startseite – beides korrigiert. (6) K1 nicht in `tips.cats.motivation` (hängt am Tipps-Hauptschalter, wird im Freunde-Paket verschlüsselt/gesperrt, doppeltes Bedienelement), sondern `progress.show`. (7) J: kein neuer Gesundheitstext in der Vorschau, gesperrte Felder = nicht feiern. (8) D2 und das Segment-Aufleuchten des laufenden Pakets als ein Moment. (9) PR-Namen „G-1 … G-4“ kollidierten mit Gruppe G → „EF-1 … EF-4“ (auch in der Vorschau). (10) H2-Einstieg vor P3-1 in Auswertung → Woche. (11) „[Q-G8]“ gab es nicht. (12) Vorschau J2 erfand den Text „Schulterwert steigt – sprich mit dem Behandlungsteam“; ersetzt durch den echten Tipp-Titel „Schulter: zuletzt n“ (`tips.js` `shoulder_rise`).


---

## 10 EF-5 Monatsaufgabe (Kurzkonzept, entschieden 8./9. 12. 2026)

**Revision:** G2 sollte „frühestens drei Monate nach Erfolge“ kommen (Abschnitt 5 G, Entscheidung 5. 12. 2026). Auf Wunsch des Nutzers am 8. 12. 2026 vorgezogen; die Drei-Monats-Frist gilt nicht mehr. Der Rahmen bleibt: keine Punkte, keine Ranglisten, kein Vergleich, nie über dem Plan.

**Entscheidungen des Nutzers (8. 12. 2026):**
- **Aufgaben „Plan-nah“**, höchstens fünf, alle aus dem eigenen Wochenplan: jede Woche das Kraft-Soll · jede Woche das Ausdauer-Soll · bei jeder Einheit die Anstrengung eintragen · bei jedem Arbeitssatz die Reserve notieren · eine neue Übung ausprobieren. Ursprünglich gewählt war „bei jeder Einheit den Schulterwert eintragen“; der Regler hat aber keinen leeren Zustand (immer mindestens 0), die Aufgabe wäre ab der ersten Einheit erfüllt. Ersetzt durch die Anstrengung (Rückfrage, Zustimmung 9. 12. 2026).
- **Ort:** Verlauf → Überblick, Zeile in der Karte bei den Meilensteinen, Sheet zum Wählen. Start bleibt unverändert.
- **Monat in ganzen Wochen (Revision 23. 12. 2026, Prüfung LOG2-01):** Die Aufgabe gehört zu den Wochen, deren Donnerstag im Monat liegt (`taskMonth`), nicht zum Kalendermonat; Ziel und Zählung nutzen dasselbe Raster. Vorher kam das Ziel aus den Wochen, gezählt wurde nach Kalendermonat: Mit Plan Mo + Fr stand im Dezember 2026 „8 von 10“, obwohl jeder Termin gemacht war. Die Zeile heißt vom 1. bis 3. 1. 2027 deshalb noch „Monatsaufgabe Dezember“ (G).
- **Nicht geschafft:** endet still mit dem Monat; kein „verfehlt“, keine Fehlerfarbe; im neuen Monat nur „Neue Monatsaufgabe wählen?“.
- **Geschafft:** einmal in der Zusammenfassung gefeiert wie ein Meilenstein (Medaille, dieselbe Dämpfung J3 und Schalter K1), keine eigene Sammlung.

**Regeln (alle G):**
- Wochen eines Monats nach ISO (der Donnerstag liegt im Monat); pausierte Wochen (Serie pausieren) zählen nicht.
- Kraft- bzw. Ausdauer-Soll: geschafft, wenn jede Woche des Monats mit Soll ihr Soll erreicht. Anstrengung: jede Einheit des Monats mit Anstrengung und mindestens so viele, wie der Wochenplan vorsieht (zählende Einträge × Wochen). Reserve: jeder Arbeitssatz (ohne Zeit-Übungen) mit Reserve oder „Versagen“, bei mindestens so vielen Krafttrainings wie das Kraft-Soll des Monats. Neue Übung: ein Arbeitssatz einer Übung, die vor dem Monat nie gemacht wurde.
- Vorschläge nur, was der Plan hergibt (ohne Kraft-Soll keine Kraft-, Reserve- und Übungs-Aufgabe usw.).
- Gespeichert am Konto nur `progress.month` = `{ m, task, at, done? }` (Klartext, kein Gesundheitsdatum; Datenschutz Fassung 10). Nie in Mitteilungen, CSV, Health oder Push.

**Umsetzung:** `web/src/lib/monthTask.js`, `MonthSheet.svelte`, Zeile in `routes/verlauf`, Feier über `SessionSummary.svelte`; Tests `monthTask.test.js`, `monat.spec.js`. iOS: reine Web-Oberfläche im gleichen Build.
