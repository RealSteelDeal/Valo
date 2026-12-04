# Wie ein Personal Trainer planen würde – und was das für den Nutzer und die App heißt

> Anonymisierte Fassung für das Repository. Planungsstand vor der Umsetzung – maßgeblich ist der Code; Abweichungen stehen im jeweiligen Pull Request.

Stand 3. 12. 2026. Grundlage sind drei Recherche-Teile (Planung, Split, Besonderes; Zitate gegen Europe PMC geprüft), die Analyse des Standard-Krafttags aus dem Repo (Stand `02fec87`) und ein Entwurf, wie die App das abbilden kann. Im Repo wurde nichts geändert.

**Lesehilfe**
- `[n]` verweist auf die Quellenliste in Abschnitt 9. Dort steht bei jeder Quelle, welche geprüften Aussagen aus der Recherche sie trägt.
- **(unbelegt)** = Aussage konnte nicht am Original geprüft werden. Daraus wird nichts wörtlich zitiert.
- **(Faustregel)** bzw. **(Gestaltungsentscheidung)** = meine Setzung, kein Beleg dahinter.
- Wörtliche Zitate stehen auf Englisch in Anführungszeichen, nur aus geprüften Stellen.

---

## 1. Kurzfassung

Ein Personal Trainer baut den Plan um den Nutzer herum: Ziele, Erfahrung, Gesundheit, Alltag und Vorlieben bestimmen Häufigkeit, Intensität, Umfang, Übungsauswahl und Steigerung, und weil individuelle, angenehme Pläne eher durchgehalten werden, zählt das Dranbleiben genauso viel wie die Trainingslehre [1][3]. Die Belege sind klar, dass Split und Ganzkörper bei gleichem Wochenumfang gleich viel Kraft und Muskel bringen – die Aufteilung kann nach Vorliebe gewählt werden [8][7]. Entscheidender sind Wochensätze je Muskel, Steigerung und Regelmäßigkeit [1][9][10]. Bei nur 2 Krafttagen hat „Beine + ein Bereich / zwei andere Bereiche“ aber einen Haken: Jeder Muskel käme nur 1× pro Woche dran, das passt nicht zu ACSM 2011 („2–3 Tage für jede große Muskelgruppe“), für genau dieses Schema gibt es keine direkte Studie, und fällt ein Tag aus, pausiert die halbe Muskulatur zwei Wochen [3][30][31]. Die Variante „alle 2 Wochen andere Bereiche“ würde ganze Muskelgruppen zwei Wochen aussetzen und widerspricht den Leitlinien [3][6]. Meine ehrliche Einschätzung: Ganzkörper A/B – zwei verschiedene Tage mit eigenem Schwerpunkt und anderen Geräten, aber jeder Muskel weiter 2× pro Woche; ein echter Split lohnt sich erst ab einem dritten Krafttag (Einschätzung). Für Sitzarbeit sind allgemeines Kraft- plus Ausdauertraining und weniger Sitzen belegt, ein spezielles Bauchprogramm nicht – ein kurzer Rumpf-Slot gehört trotzdem rein, damit alle großen Muskelgruppen drin sind [36][19][6][18]. In der App lässt sich das als Trainingsprofil, Plan-Check, Tipps mit „Warum?“-Quelle und später als Planvorschlag abbilden, in der Reihenfolge Satz-Zählung → Datenbasis → Plan-Check → Tipps → Vorschlag (Gestaltungsentscheidung).

---

## 2. Wie ein Personal Trainer vorgeht

### 2.1 Bedarfsanalyse und Erstgespräch

- **Individuell statt Schablone.** ACSM 2026 definiert Individualisierung als Anpassung an „the unique goals, needs, and characteristics of each individual, such as their experience and performance level“; individuelle Programme können Aufnahme und Durchhalten verbessern [1].
- **Woran angepasst wird:** gewohnte Aktivität, körperliche Funktion, Gesundheit, Reaktion auf das Training und genannte Ziele [3].
- **Gesundheits-Screening:** ACSM 2015 stützt das Screening auf drei Faktoren – aktuelle Aktivität, Beschwerden bzw. bekannte Herz-, Stoffwechsel- oder Nierenerkrankung, gewünschte Intensität [4]. Ein Belastungstest für alle wird nicht empfohlen [3]. Ein verbreitetes Werkzeug ist der PAR-Q+ (4 Seiten, rund 5 Minuten): Bei einem Ja folgen Fragen zu bestimmten Erkrankungen, danach gegebenenfalls ePARmed-X+ oder eine Fachkraft [5].
- **Trainingsstand:** ACSM 2009 unterscheidet Anfänger (ohne bzw. seit Jahren ohne Krafttraining), Fortgeschrittene (rund 6 Monate regelmäßig) und Erfahrene (Jahre) mit 2–3, 3–4 bzw. 4–5 Tagen pro Woche [2]. ACSM 2026 relativiert das: Die alte Anfänger-Empfehlung (2–3 Ganzkörper-Einheiten) beruhte auf nur drei kleinen Studien mit 59 Teilnehmern, das neue Papier unterstützt ausdrücklich „a much broader range of RT programs“ [1].
- **Tests und Wiederholung:** Laut NSCA werden Bedürfnisse und Fähigkeiten im Erstgespräch und Fitnesstest erhoben und alle 4–6 Trainingswochen aktualisiert (unbelegt) [22]; Tests dienen als Ausgangsbasis und Grundlage für Ziele und Programm (unbelegt) [23]. Beide NSCA-Texte waren nicht abrufbar.

### 2.2 Welche Daten ein Trainer nutzt

| Datum | Warum | Beleg |
|---|---|---|
| Ziele (Gesundheit, Ausdauer, Muskel, Kraft …) | Spezifität: Anpassungen entsprechen dem Reiz | [1] |
| Erfahrung | Vorgabe für Häufigkeit, Steuerung über RIR | [2][13] |
| Aktuelle Aktivität, Beschwerden, Diagnosen | Screening | [4][5] |
| Alter | Ältere brauchen mehr zum Erhalt; ab 65 Gleichgewicht | [35][6][52] |
| Tätigkeit (sitzend …) | Sitzzeit senken, mehr Bewegung | [6][3] |
| Zeitbudget, Tage | Wochenvolumen vor Häufigkeit | [11] |
| Vorlieben, Abneigungen | Freude fördert Dranbleiben | [3][17][38] |
| Verletzungen, Einschränkungen | Übungsauswahl, Grenzen setzt das Behandlungsteam | [51] |

Zum Dranbleiben: Mit Krafttraining hängen (korrelativ) das eigene Gefühl dafür, Selbstwirksamkeit, Selbststeuerung, soziale Normen und Anleitung zusammen [17]. Ein Umbrella-Review nennt u. a. Erfassen von Hindernissen und Vorlieben, Freude, Einbau in den Alltag, Rückmeldung, sichtbaren Fortschritt und Zielsetzung – untersucht an chronisch Kranken und Älteren, die Übertragung auf den Nutzer ist eine Annahme [55].

### 2.3 Prinzipien, nach denen er plant

- **FITT-VP:** Pläne entstehen über Häufigkeit, Intensität, Dauer, Art, Umfang, Muster und Steigerung [1].
- **Spezifität:** „training adaptations are specific to the training stimulus applied“ [1].
- **Steigerung:** Für längerfristigen Fortschritt nötig; ACSM 2026 sagt aber auch „progression is not necessary to achieve beneficial outcomes“, weiteres Steigern kann eine persönliche Entscheidung sein [1]. Konkrete Regel: +2–10 % Last, wenn 1–2 Wdh über dem Ziel gehen; Einsteiger 2–3 Tage, Lasten im Bereich 8–12 RM [2].
- **Umfang:** Mindestens 2 Sätze pro Übung; Muskelaufbau profitiert von ≥ 10 Sätzen je Muskelgruppe und Woche, der Zusatznutzen flacht ab etwa 18–20 Sätzen ab [1]. Darunter passiert trotzdem etwas: Jeder zusätzliche Wochensatz brachte im Schnitt rund 0,37 % mehr Zuwachs [9]. Für Gesundheitsendpunkte fand die WHO keinen Beleg, dass mehr Krafttraining als empfohlen noch mehr bringt [6].
- **Intensität:** Bis zum momentanen Muskelversagen ist nicht nötig [1][15]; über alle Definitionen von „Versagen“ gab es nur einen sehr kleinen Vorteil (ES 0,19) [15]. Kraft wächst über einen weiten Bereich an Reserve ähnlich, Muskelaufbau eher näher am Versagen (explorative Analyse) [56]. Daraus der Tipp: nahe ans Versagen, aber nicht zwingend bis dahin. RIR-Steuerung: Anfänger schätzen ungenau, sollen RIR üben, Last und Steigerung aber noch nicht allein danach richten [13].
- **Reihenfolge:** Große vor kleinen Muskelgruppen, mehrgelenkig vor eingelenkig, intensiv vor weniger intensiv [2].
- **Periodisierung:** Bei guter Steigerung nicht deutlich besser als ohne, „less important than previously hypothesized“ [1]. Bei gleichem Volumen bringt sie etwas mehr Maximalkraft (ES 0,31), aber nicht mehr Muskel; wellenförmig schlägt linear nur bei Trainierten [29].
- **Variation:** Systematisch und anatomisch begründet wechseln, nicht zufällig und zu oft – Basis: 8 Studien, nur junge Männer [12]. Eine kleine Studie (21 trainierte Männer) zeigt mehr Motivation bei wechselnden Übungen und gleiche Zuwächse [28].
- **Entlastung (Deload):** Konsens ist nur die Definition (Phase mit weniger Belastung gegen Ermüdung) und dass sie geplant, nach Bedarf oder beides sein kann, Häufigkeit je nach Reaktion. Der Rhythmus „alle 4–6 Wochen, etwa 7 Tage“ steht nur in der Einleitung, befragt wurden Trainer aus Kraft- und Physique-Sport, nicht Freizeitsportler [14].

### 2.4 Kontrolle und Anpassung

Der Trainer schaut auf die Reaktion: Fortschritt, Beschwerden, Ermüdung, Dranbleiben, und passt eine Größe nach der anderen an [3][1]. Wann neu bewertet wird, ist in den geprüften Quellen nicht festgelegt; die NSCA-Angabe „alle 4–6 Wochen“ ist (unbelegt) [22]. Für die Split-Wahl siehe Abschnitt 3.

---

## 3. Splits und Frequenz bei 2–3 Tagen – was die Belege sagen

### 3.1 Split oder Ganzkörper

- Meta-Analyse mit 14 Studien und 392 gesunden Erwachsenen: Split und Ganzkörper bringen bei gleichem Volumen gleiche Kraft- und Muskelzuwächse; „individuals are free to confidently select a resistance training routine based on their personal preferences“ [8].
- Laut ACSM 2009 (Volltext) Ganzkörper 2–3× für Anfänger, Ober-/Unterkörper- oder Muskelgruppen-Split für Fortgeschrittene (unbelegt) [2]. Belegt ist davon nur die Ganzkörper-Empfehlung für Anfänger, in der Wiedergabe durch ACSM 2026 [1].

### 3.2 Wie oft je Muskel

- **Muskelaufbau:** Bei gleichem Volumen ist die Häufigkeit je Muskel praktisch egal, „individuals can choose a weekly frequency per muscle groups based on personal preference“ [7]; auch 1 Tag gegen mehr als 5 Tage macht keinen Unterschied [1]. Ohne Volumenausgleich gibt es einen kleinen Vorteil für 3+ gegenüber 1 Tag [7]. Die ältere Analyse von 2016 sah 2× besser als 1× [24], die größere von 2019 relativiert das [7].
- **Kraft:** Mehr Häufigkeit bringt mehr Kraft, vor allem über mehr Volumen; bei gleichem Volumen kein signifikanter Effekt [25][26]. Die neueste Meta-Regression (67 Studien, im Mittel 25 Jahre, 79 % Männer) zeigt für Kraft einen Häufigkeitseffekt mit abnehmendem Zusatznutzen, für Muskelaufbau ist er mit „vernachlässigbar“ vereinbar [10].

### 3.3 Was die Leitlinien verlangen

- WHO 2020: Muskelkräftigung „that involve all major muscle groups on 2 or more days a week“ [6].
- ACSM 2011: „On 2-3 d·wk, adults should also perform resistance exercises for each of the major muscle groups“ [3].
- ACSM 2026: „at least twice weekly, with all major muscle groups being engaged“ [1].

Ein Split mit 1× pro Woche je Muskel erfüllt ACSM 2011 nicht. Beim WHO-Wortlaut ist das eine Auslegung, kein wörtlicher Widerspruch.

### 3.4 Direkte Studien zur Frage des Nutzers

- **Pedersen 2022** (50 untrainierte Frauen, 12 Wochen): Ganzkörper 2× gegen Ober-/Unterkörper 4× mit gleichen Wochensätzen – gleiche Ergebnisse. Aber: In beiden Gruppen war jeder Muskel 2× pro Woche dran [30].
- **Schoenfeld 2015** (20 gut trainierte junge Männer): Split mit 2–3 Gruppen je Einheit (jede 1×/Woche) gegen Ganzkörper 3×: Kraft gleich, Unterarmbeuger wuchsen mit Ganzkörper stärker [31].
- **Fazit:** Für „2 Tage, jeder Muskel 1×“ gibt es keine direkte Studie.

### 3.5 Zeit sparen und Erhalten

- Zeitsparendes Minimum: mehrgelenkig zuerst, mindestens je eine Beinpress-, Zug- und Druckübung, mindestens 4 Sätze je Muskelgruppe und Woche im Bereich 6–15 RM; „Weekly training volume is more important than training frequency“ [11]. Aufwärmen übungsspezifisch, Dehnen nur bei Ziel Beweglichkeit [11] – für die Gesundheit empfiehlt ACSM 2011 aber Beweglichkeitsübungen an ≥ 2 Tagen [3].
- Supersätze (19 Studien): gleiches Volumen in kürzerer Zeit, gleiche Langzeit-Zuwächse, aber mehr empfundene Anstrengung; Gegenspieler-Paare halten das Volumen am besten, Paare für denselben Muskel senken es [27]. Laut Iversen eher für Muskelaufbau als für Maximalkraft, nicht bei schweren freien Grundübungen [11].
- Erhalt: Bei Jüngeren halten 1 Einheit pro Woche und 1 Satz pro Übung Kraft und Muskel bis zu 32 Wochen, wenn die Intensität bleibt; Ältere brauchen eventuell 2 Einheiten und 2–3 Sätze. Ausdauer hält sich mit 2 Einheiten pro Woche bei gleicher Herzfrequenz [35].

### 3.6 Übersicht für den Nutzer

| Krafttage | Sinnvolle Aufteilung | Jeder Muskel |
|---|---|---|
| 1 | Ganzkörper (erhält, baut wenig auf) [35] | 1× |
| **2** | **Ganzkörper A/B mit unterschiedlichem Schwerpunkt** (Gestaltungsentscheidung, gestützt auf [3][8]) | 2× |
| 2 | Schwerpunkt-Split „Beine + X / Y + Z“ (möglich, aber unter ACSM 2011) [3] | 1× |
| 3 | A/B/A im Wechsel oder Ober/Unter/Ganzkörper | ~2× |
| 4 | Ober/Unter ×2 [30] | 2× |

---

## 4. Besondere Punkte

### 4.1 Sitzende Tätigkeit, Rumpf, Rücken – Mythos oder belegt?

| Annahme | Stand der Belege |
|---|---|
| „Sitzen bei der Arbeit verursacht Rückenschmerzen.“ | Vermutlich keine eigenständige Ursache; starke, einheitliche Belege gegen einen Zusammenhang (24 Studien) [40]. Zu Haltung und Belastung als Ursache gibt es keinen Konsens [41]. |
| „Man muss gerade sitzen.“ | Nicht stark belegt; eine ganze Haltungsindustrie lebt davon (Meinungsbeitrag) [42]. |
| „Wer viel sitzt, muss vor allem den Bauch trainieren.“ | **Nicht belegt** – die Recherche fand weder einen Beleg noch einen Gegenbeleg [37][18]. |
| Training beugt Kreuzschmerz vor | Training allein senkte das Risiko um 33 %; Empfehlung Kräftigung plus Dehnen oder Ausdauer, 2–3× pro Woche [36]. Training mit Aufklärung: mäßige Evidenz; Training allein dort nur niedrige bis sehr niedrige; Aufklärung allein, Rückengurte und Einlagen helfen nicht [19]. |
| Core-/Stabilisationstraining ist besser | Bei bestehendem Rückenschmerz: „There is strong evidence stabilisation exercises are not more effective than any other form of active exercise in the long term.“ [18] Cochrane: nicht klinisch wirksamer als andere Übungen [37]. |
| Training hilft bei chronischem Kreuzschmerz | Wahrscheinlich gegen Schmerz (mittlere Sicherheit), bei der Funktion klein [20]. Netzwerk-Analysen sind uneinig: Hayden sieht Pilates, McKenzie und funktionelles Aufbautraining vorn und rät zu der Übung, die Freude macht [38]; Owen sieht je nach Ziel Pilates, Stabilisation, Kraft- und Ausdauertraining vorn, McKenzie und Dehnen nicht besser als Kontrolle (niedrige Qualität) [39]. |
| Sitzzeit senken | WHO: Sitzzeit begrenzen, jede Bewegung statt Sitzen nützt, bei viel Sitzen mehr als das Mindestmaß an Bewegung anstreben [6]. Für Grenzwerte und Pausenrhythmus fand die WHO keine ausreichenden Belege [6]. ACSM: Sitzphasen oft durch kurze Steh- und Bewegungspausen unterbrechen, auch bei Aktiven [3]. Sitz-Steh-Tische senken Sitzzeit kurz- bis mittelfristig, Belege niedriger Qualität [44]. |
| „Kurze Hüftbeuger“ vom Sitzen | Querschnittsstudie: etwa 6° weniger passive Hüftstreckung bei viel Sitzen; ob das Schmerzen macht, ist ungeklärt [43]. |
| Nacken bei Bildschirmarbeit | Bei 48 Frauen mit diagnostizierter Trapezius-Myalgie in monotonen Tätigkeiten linderte gezieltes Krafttraining die Schmerzen deutlich, Radfahren nur kurz [21]. Behandlung, nicht Vorbeugung, nicht an Männern. |

**Was daraus folgt:** Bei sitzender Tätigkeit sind belegt: alle großen Muskelgruppen kräftigen, ausreichend Ausdauer, Sitzzeit unterbrechen. Ein Rumpf-Slot gehört in den Plan, weil der Rumpf zu „allen großen Muskelgruppen“ zählt und wenig Zeit kostet – nicht, weil ein Bauchprogramm wegen Sitzarbeit Pflicht wäre (Gestaltungsentscheidung).

### 4.2 Schulter-Einschränkung

- Bei gesunden, nicht operierten Männern hingen Übungen in der „High-Five“-Position (Latzug und Drücken hinter dem Nacken) mit Zeichen vorderer Instabilität zusammen, Kräftigung der Außenrotatoren mit weniger solchen Zeichen (Querschnitt) [45].
- In einer Fallserie von 1993 hatten Kraftsportler mit Instabilität Schmerzen in der Position abgespreizt und außenrotiert; 13 von 23 Schultern besserten sich mit Reha und Technik, die diese Position meidet [46].
- Für den Wiedereinstieg: Griff, Griffweite, Stangenbahn und Start-/Endposition anpassen (Expertenmeinung) [47].
- Bankdrücken: Griff unter 1,5 × Schulterbreite und zurückgezogene Schulterblätter senkten in einer Modellrechnung die Scherkräfte (10 gesunde Kraftsportler) [48].
- Bis zu 36 % der Verletzungen im Krafttraining betreffen die Schulter; Risikofaktoren: Ungleichgewichte und Technik [49].
- Rotatorenmanschette und Schulterblattmuskeln sind die aktiven Stabilisatoren [50].
- Reha-Protokolle nach stabilisierenden Schulteroperationen unterscheiden sich stark (Außenrotation, Abspreizen plus Außenrotation, Vorheben über 90°) [51]. **Was im Einzelfall erlaubt ist, entscheidet das Behandlungsteam** – keine dieser Studien betrifft genau einen bestimmten Einzelfall.

Die bestehenden Regeln der App (keine Dips, kein Nackendrücken/-latzug, kein Butterfly mit tiefer Dehnung, kein breites Bankdrücken bis zur Brust, kein schweres Überkopfdrücken) passen zu dieser Richtung [45][46][48].

### 4.3 Alter

- Ältere brauchen zum Erhalt der Muskelmasse eventuell 2 Einheiten und 2–3 Sätze pro Woche [35].
- Ab 65 empfiehlt die WHO an ≥ 3 Tagen gemischtes Training mit Gleichgewicht und Kraft [6]; Sturzprävention gelingt vor allem mit Gleichgewichts- und Funktionsübungen [52].
- Bei Osteoporose: Knochen sprechen auf Stoß- und intensives Krafttraining an, Rumpfbeugen unter Last wird nicht empfohlen [53].
- Krafttraining wirkt laut NSCA stark gegen altersbedingten Kraft- und Muskelverlust [54].
- Für einzelne Altersgruppen unter 65 gibt es in der Recherche keine eigenen Zahlen. Der Jahrgang steht schon im Profil (`profile.birth_year`).

### 4.4 Vorlieben und Dranbleiben

Untrainierte profitieren von sehr verschiedenen Plänen, solange Steigerung und Dranbleiben stimmen [1]. Angenehmes, freudvolles Training und gute Anleitung fördern das Durchhalten [3][17]. Bei Rückenschmerz soll man die Übung machen, die Freude macht [38]. Abwechslung kann motivieren [28] – aber systematisch, nicht wahllos [12].

### 4.5 Ausdauer und Kraft in einer Einheit

- Kombiniert schaden sie Muskelaufbau und Maximalkraft nicht; nur die Schnellkraft leidet, vor allem in derselben Einheit (43 Studien; verglichen nur untrainiert gegen aktiv) [16].
- Eine ältere Analyse fand eine Beeinträchtigung durch Laufen, nicht durch Radfahren [32] – das widerspricht Schumann 2022 [16] und ist für Laufband/Rad offen.
- Kraft vor Ausdauer bringt etwas mehr Beinkraft (im Mittel +3,96 kg [33]; SMD 0,19 [34]), die VO2max hängt nicht von der Reihenfolge ab [33][34]. Der Ablauf „Kraft, dann Zone 2“ passt.
- WHO: 150–300 min moderate Ausdauer pro Woche [6]; ACSM 2011: ≥ 150 min [3].

### 4.6 Erholung und Ernährung (Randnotiz)

- Mehrere kurze Nächte können die Kraft bei Mehrgelenksübungen senken, eine einzelne Nacht kaum (Studien mäßiger bis schwacher Qualität) [59]. „Mindestens 7 Stunden Schlaf“ ist (unbelegt) [60].
- Protein-Ergänzung verstärkt Kraft- und Muskelzuwachs; über etwa 1,6 g/kg/Tag Gesamtzufuhr kein weiterer Zuwachs an fettfreier Masse [57]. ISSN: 1,4–2,0 g/kg/Tag, Portionen von 20–40 g [58]. Gehört eher in ein Ernährungs-Paket.

---

## 5. Analyse des aktuellen Plans

**Grundlage:** Nur der Standardplan aus dem Repo (Vorlage `gk`, Phase a „Einstieg“, Phase b „Aufbau“). Eigene Routinen am Server waren nicht sichtbar – wurde dort schon etwas geändert, gilt die Analyse nur für die Ausgangsform.

### 5.1 Bestandsaufnahme

Ablauf, Montag und Freitag gleich: 10 min Aufwärmen → 4 min Schulter-Vorbereitung (Außenrotation, Pull-Aparts, Face Pulls, je 1 × 15, sehr leicht) → Kraft in Supersätzen → Zone 2.

| Supersatz | Übungen | Wdh | Pause |
|---|---|---|---|
| A | Beinpresse + Latzug eng/neutral | 12–15 | 75 s |
| B | Brustpresse neutral + Kabelrudern | 12–15 | 75 s |
| C | Bizeps am Kabel + Trizeps-Pushdown | 12–15 | 60 s |
| D | Hyperextension | 12 | 60 s |

Sätze je Übung: Phase a 2, Phase b 3. Zeit je Krafttag in beiden Phasen 64 min (Phase a: 22 min Kraft + 28 min Zone 2; Phase b: 30 min Kraft + 20 min Zone 2).

**Bewegungsmuster:** knie-dominant (Beinpresse), hüft-dominant (Hyperextension), horizontal drücken (Brustpresse), horizontal ziehen (Rudern), vertikal ziehen (Latzug). Es fehlen: vertikal drücken (gewollt wegen der Schulter-Regeln), Beinbeuger über das Knie, Rumpf vorne bzw. gegen Drehung, Waden, Tragen und einbeinige Übungen.

**Direkte Sätze pro Woche** (aus dem Repo gezählt; in Klammern mitarbeitend):

| Muskelgruppe | Phase a | Phase b |
|---|---|---|
| Oberschenkel vorne | 4 | 6 |
| Gesäß (Beinpresse + Hyperextension) | 8 | 12 |
| Beinbeuger (nur Hyperextension, nur über die Hüfte) | 4 | 6 |
| Unterer Rücken | 4 | 6 |
| Brust | 4 | 6 |
| Latissimus (Latzug + Rudern) | 8 | 12 |
| Oberer Rücken | 4 | 6 |
| Bizeps | 4 (+8) | 6 (+12) |
| Trizeps | 4 (+4) | 6 (+6) |
| Vordere Schulter | nur über Brustpresse | nur über Brustpresse |
| Bauch, Waden, Hüftbeuger | 0 | 0 |
| **Summe** | **28** | **42** |

Drücken zu Ziehen (Phase b): ohne Arme 6 : 12, mit Armen 12 : 18, dazu 6 sehr leichte Vorbereitungssätze. Ein Sollverhältnis fand die Recherche nicht. Ausdauer pro Woche: Phase b 85 min Zone 2 (2 × 20 + 45 am Mittwoch als Bonus), mit Aufwärmen etwa 115 min; Phase a 101 bzw. 131 min.

### 5.2 Stärken

- Jede trainierte Gruppe ist 2× pro Woche dran – wie in den Leitlinien [6][3][1].
- Mehrgelenkig vor Isolation [2].
- Supersätze B und C sind Gegenspieler-Paare, das hält das Volumen am besten [27][11]; A (Beine + Latzug) konkurriert nicht um dieselben Muskeln.
- Kraft vor Zone 2 [33][34]; die Kombination schadet nicht [16].
- Schulter: neutrale Griffe, kein Überkopfdrücken, Außenrotation als Vorbereitung [45][46][48] – mit dem allgemeinen Vorbehalt, dass diese Studien Gruppen ohne Schulter-Operation untersuchen; wer operiert wurde, klärt das mit dem Behandlungsteam [51].
- Das zeitsparende Minimum (≥ 4 Sätze je Gruppe und Woche) erreicht schon Phase a [11].

### 5.3 Lücken

1. **Rumpf vorne fehlt ganz.** Unterarmstütz und Bird-Dog sind im Katalog, werden aber nicht genutzt. Begründung siehe 4.1: wegen „alle großen Muskelgruppen“, nicht wegen eines Bauch-Mythos [6][36][18].
2. **Beine einseitig:** nur eine Übung je Muster, keine Kniebeugung gegen Last; eine Beinbeuger-Maschine fehlt im Katalog.
3. **Volumen ungleich:** ≥ 10 Sätze erreichen in Phase b nur Rücken und Gesäß [1]. Brust und Arme – Ziele des Standardplans (Setzung) – liegen bei 6 direkten Sätzen. Darunter wächst trotzdem etwas [9], für das Ziel Gesundheit reicht es.
4. **Nur 12–15 Wdh:** Für Kraft helfen schwerere Lasten [1]. Ein Wechsel der Wiederholungsbereiche bringt nachweislich nur Trainierten mehr [29] – Vorliebe, kein Muss.
5. **Beide Tage gleich:** Geplanter Übungswechsel kann einzelnen Muskelabschnitten helfen [12], Abwechslung kann motivieren [28].
6. **Ausdauer unter der WHO-Spanne** (150–300 min) [6][3], obwohl „Ausdauer zuerst“ das Ziel des Standardplans (Setzung) ist; bei viel Sitzen empfiehlt die WHO sogar mehr [6].
7. **Steigerungsvorschlag der App:** `progressionHint` schlägt fest +2,5 kg vor, sobald die obere Wdh-Grenze erreicht ist. ACSM empfiehlt +2–10 %, wenn 1–2 Wdh über dem Ziel gehen [2]. Bei Kabel-Isolation mit 10–15 kg sind 2,5 kg 17–25 %.

---

## 6. Vorschlag: zwei unterschiedliche Krafttage A und B

**Rahmen je Tag:** 10 min Aufwärmen + 4 min Schulter-Vorbereitung (wie bisher) + etwa 30 min Kraft + 20 min Zone 2 = 64 min. Kraftzeit mit der App-Formel gerechnet (Sätze × 45 s + Pause je Runde), Umbauzeit kommt dazu. Alle Übungen stammen aus dem Katalog; die Auswahl ist nicht fachlich geprüft.

**Intensität:** Sätze mit 1–3 Wdh Reserve beenden, nicht bis zum Versagen [1][15][56]; die Reserve dient anfangs nur zur Orientierung [13].

### Tag A (z. B. Montag): Knie-Schwerpunkt, Maschinen, etwas schwerer

| Supersatz | Übungen (Key) | Sätze × Wdh | Pause nach der Runde |
|---|---|---|---|
| A | `bp` Beinpresse + `lz` Latzug eng, neutral | 3 × 8–12 / 3 × 10–12 | 90 s |
| B | `br` Brustpresse neutral + `ru` Kabelrudern neutral | 3 × 10–12 | 75 s |
| C | `hy` Hyperextension + `plk` Unterarmstütz | 2 × 12–15 / 2 × 30–45 s | 60 s |
| D | `tr` Trizeps-Pushdown + `bi` Bizeps-Curls am Kabel | 3 × 12–15 | 60 s |

22 Sätze, etwa 30 min.

### Tag B (z. B. Freitag): Hüft- und Rücken-Schwerpunkt, andere Geräte, 12–15 Wdh

| Supersatz | Übungen (Key) | Sätze × Wdh | Pause nach der Runde |
|---|---|---|---|
| A | `gs` Goblet-Squat + `rmb` Rudermaschine mit Brustpolster | 3 × 12–15 / 3 × 10–12 | 90 s |
| B | `bpk` Brustpresse am Kabelturm, stehend + `lzk` Latzug am Kabelturm, V-Griff | 3 × 12–15 | 75 s |
| C | `hy` Hyperextension + `bd` Bird-Dog | 3 × 12–15 / 2 × 8 je Seite | 60 s |
| D | `trm` Trizeps-Maschine + `kc` Kurzhantel-Curls | 2 × 12–15 | 60 s |

21 Sätze, etwa 29 min.

### Pro Woche im Vergleich zu Phase b (direkte Sätze)

| Muskelgruppe | Vorschlag A/B | Phase b |
|---|---|---|
| Oberschenkel vorne | 6 | 6 |
| Hüftstreckung | 5 | 6 |
| Brust | 6 | 6 |
| Rücken (Lat + oberer) | 12 | 12 |
| Bizeps | 5 | 6 |
| Trizeps | 5 | 6 |
| Rumpf vorne | 4 | 0 |
| **Summe** | **43** | **42** |

Jeder Muskel bleibt 2× pro Woche dran [3], dazu 4 Rumpf-Sätze, jedes Muster mit 2 verschiedenen Geräten. Der Wechsel ist geplant und bleibt über Wochen gleich [12]. Umsetzbar sofort ohne Code: Routine kopieren und im Editor anpassen.

**Hinweise zur Auswahl**
- **Goblet-Squat:** leichte freie Hantel, im Supersatz noch vertretbar; für schwere freie Grundübungen raten die Autoren von Supersätzen ab [11]. Reicht die schwerste Kurzhantel nicht mehr oder stört das Halten die Schulter: Beinpresse mit 15–20 Wdh.
- **Brustpresse am Kabelturm stehend** verlangt mehr Stabilität; Hände vor der Körperlinie. Bei Unsicherheit erhöhter Liegestütz mit engen Händen oder die Brustpresse.
- **Bewusst nicht drin:** unterstützte Klimmzüge (langes Hängen mit Arm über dem Kopf) und jedes Überkopf- oder Dip-Muster. Auch Latzug hebt den Arm über 90° – das sollte bei einer Schulter-Einschränkung mit dem Behandlungsteam geklärt werden [51].
- **Optional neu (nicht im Katalog):** Beinbeuger-Maschine für die Kniebeugung, z. B. statt Hyperextension an Tag B. Waden haben niedrige Priorität.
- **Dehnen, optional, außerhalb der 64 min:** Hüftbeuger- und Beinbeuger-Dehnung, 2 × 30 s. Grundlage nur eine Querschnittsstudie [43]; ACSM 2011 empfiehlt Beweglichkeitsübungen an ≥ 2 Tagen [3], Iversen nur bei Ziel Beweglichkeit [11].
- **Ausdauer:** Für die 150 min den Mittwoch mit 45 min fest einplanen (nicht mehr Bonus) und im Alltag mehr gehen – das bringt mehr als längere Krafttage [6][3].
- **Steigerung:** Erst wenn alle Sätze 1–2 Wdh über der oberen Grenze liegen, dann +2–10 % [2]. Bei Kabel und Kurzhanteln: erst Wdh steigern, dann den kleinsten Gewichtsschritt.

### Kontrolle in 4–8 Wochen

**Ausgangswerte in Woche 1** (erfasst die App schon): Gewichte und Wdh je Übung, Schulterwert, Anstrengung, Taille und Gewicht, Ruhepuls.

**Jede Woche prüfen**
1. Erledigte Krafttage zum Soll. Fällt öfter ein Tag aus: Tage kürzen statt durchziehen – Minimum 4 Sätze je Gruppe und Woche [11], zum Erhalt reicht 1 Einheit pro Woche [35].
2. Erledigte zu geplanten Sätzen.
3. Zone 2 plus weiteres Cardio gegen 150 min [6].
4. Schulterwert je Einheit: Steigt er zweimal hintereinander um 2 oder mehr, oder zieht eine Übung, diese gegen ihre Alternative tauschen (Kabelturm-Brustpresse → Brustpresse, Kabel-Latzug → Latzug), nicht die Last erhöhen (Faustregel). Bei anhaltenden Beschwerden zum Behandlungsteam [51].

**Nach 4 Wochen**
- Steigt eine Übung 3 Einheiten lang nicht: Schlaf prüfen [59], Last um 5–10 % senken und neu aufbauen (Faustregel).
- Entlastungswoche geplant oder nach Bedarf [14]; „alle 4–6 Wochen“ ist kein Konsens und für Freizeitsportler nicht untersucht.

**Nach 8 Wochen**
- Nur eine Größe auf einmal ändern (Faustregel).
- Für mehr Muskel an Brust und Armen dort auf 8–10 Sätze pro Woche gehen [1], dafür eine Isolationsübung kürzen oder einen 3. Tag dazunehmen.
- Übungen nur gezielt tauschen, höchstens alle 8–12 Wochen (Faustregel); ständiger Wechsel kann bremsen [12].
- Läuft alles schmerzfrei: Tag A auf 6–10 Wdh senken für mehr Kraft [1] – bei Schulter-Einschränkung vorsichtig.

---

## 7. Wie die App das abbilden kann

### 7.1 Zusätzliche Personendaten: neues Feld `users.coach`

Eigenes JSON-Feld über `userField('coach')`, offline nachgereicht, **nicht** in `users.profile` – `profile.js` schreibt eine feste Schlüsselliste, ein alter iPhone-Client würde neue Profilschlüssel beim Speichern löschen (Gestaltungsentscheidung). Der Cache `tl-coach` zählt automatisch zu den Kontodaten.

```
coach: {
  v: 1, updated,
  experience: 'none'|'lt6m'|'6m_2y'|'gt2y',
  activity: 'inaktiv'|'etwas'|'regelmaessig',
  work: 'sitzend'|'gemischt'|'stehend'|'koerperlich', sit_hours?: 0–16,
  days: { kraft: 1–6, ausdauer: 0–6 }, minutes: 30|45|60|75|90,
  equipment: 'studio'|'studio_klein'|'zuhause', missing?: [exercise keys],
  goals: [{ key: 'gesundheit'|'ausdauer'|'muskel'|'kraft'|'ruecken'|'gewicht', weight: 1–3 }],
  focus: [MUSCLE_GROUPS-Keys],
  restrictions: [{ area, side: 'l'|'r'|'beide', kind: 'op'|'chronisch'|'akut', avoid: [stress-Tags], note? }],
  medical_clearance: 'nein'|'ja'|'geklaert',
  prefs: { split?: 'ganzkoerper'|'ober_unter'|'egal', supersets: bool, likes: [keys], dislikes: [keys] }
}
```

| Feld | Begründung |
|---|---|
| `experience` | ACSM-Stufen als Vorgabe [2], keine Sperre [1] |
| `activity`, `medical_clearance` | Screening-Faktoren, eine Frage statt PAR-Q+-Kopie [4][5] |
| `work`, `sit_hours` | Sitzzeit-Tipps [6][3] |
| `goals`, `focus`, `prefs` | Individualisierung und Freude fördern Dranbleiben [1][3][38] |
| `restrictions` | Die heute im Code verankerte Schulterregel wird zu Daten; Grenzen setzt das Behandlungsteam [51] |
| Alter | Kein Geburtsdatum nötig, `profile.birth_year` reicht für die Altersregel ab 65 [6][52] (Datensparsamkeit) |

Keine Pflichtfelder, jede Frage mit „Warum fragen wir das?“.

### 7.2 Übungskatalog erweitern

- **`pattern`** (`knie | huefte | druck_h | druck_v | zug_h | zug_v | rumpf | arm | schulterpflege | bein_iso | cardio | dehnen`): nötig, weil Muskelgruppen waagrecht und senkrecht nicht unterscheiden. Eine Einteilung nach Bewegungsmustern hat keine Primärquelle; belegt ist nur das Minimum Bein/Zug/Druck [11].
- **`primary`** (Hauptmuskel): nötig, weil `saveExercise` die Muskeln sortiert speichert; ohne Angabe zählt der erste Eintrag.
- **`stress`** (Belastungsstellungen): `abd_er` („High-Five“) [45][46], `overhead` (Arm über 90°) [51], `behind_neck` [45], `wide_press` (> 1,5 × Schulterbreite) [48], `deep_chest_stretch` und `dips` (Setzung (G)), `loaded_flexion` (nur Osteoporose-Kontext) [53], dazu `hand_support`, `axial_load`, `deep_knee`, `impact` (Gestaltungsentscheidung). Für die Schulter-Tags gilt: Übertragung von nicht operierten Schultern.
- **Katalog-Lücken** in eigener Migration (Hilfetexte „nicht fachlich geprüft“): Beinbeuger-Maschine, Wadenheben, Hip Thrust/Glute Bridge, Split Squat mit Kurzhanteln, Pallof Press, Dead Bug, Reverse Fly. Der CI-Smoke-Test erwartet genau 31 Übungen und muss mit angepasst werden.
- Alte Clients: Ein Update ohne die neuen Felder lässt sie stehen.

### 7.3 Vorschlagslogik (`suggest.js`, regelbasiert, erklärbar, nichts automatisch)

`suggestPlan({ coach, profile, exercises, history })` liefert fertige Routinen im Format 2 plus Begründungen, Satzbilanz und Warnungen.

1. **Split:** 1 Krafttag Ganzkörper mit Hinweis auf „≥ 2 Tage“ [3] und Erhalt [35]; **2 Tage Ganzkörper A/B (Vorgabe)**, Schwerpunkt-Split nur als Option mit Hinweis „jede Gruppe 1× pro Woche“ [3][8]; 3 Tage A/B/A oder Ober/Unter/Ganzkörper; 4 Tage Ober/Unter ×2 [30]; 5+ Push/Pull/Beine. Erfahrung bestimmt nur die Vorgabe [2][1].
2. **Slots je Tag:** Pflicht Bein, Zug, Druck [11]; dazu Rumpf, Schwerpunkt-Slots und bei Schultereinschränkung Schulterpflege [45]. Im A/B-Wechsel bekommt A `knie`, B `huefte` als Hauptübung.
3. **Übungswahl:** Filter nicht archiviert, verfügbar, kein gesperrter `stress`-Tag, nicht unter Abneigungen. Rangfolge: Vorlieben → schon Verlauf vorhanden (kein unnötiger Wechsel [12]) → Katalogreihenfolge. Jede Wahl mit „Warum?“, z. B. „Zug senkrecht · ohne Überkopf (Schulter) · 12 Einheiten Verlauf“.
4. **Reihenfolge und Supersätze:** groß vor klein, mehrgelenkig vor eingelenkig [2]; Kraft vor Zone 2 [33]; Supersätze nur Gegenspieler oder fachfremd [27], nicht bei schweren freien Grundübungen [11].
5. **Umfang:** 2–3 Sätze pro Übung [1]; je Gruppe mindestens 4 Wochensätze [11], Schwerpunkt mindestens 10 [1], über 20 ohne Zusatznutzen [1]. Kürzen bei zu wenig Zeit zuerst bei Gruppen ohne Schwerpunkt.
6. **Steigerung:** `progressionHint` bleibt, besser prozentual statt fest +2,5 kg [2]; bei wenig Erfahrung RIR üben, nicht steuern [13].
7. **Rotation:** keine feste Periodisierung [1][29]; Hauptübungen bleiben, Varianten wechseln systematisch [12]; „Plan prüfen“ nach etwa 8 Wochen (Gestaltungsentscheidung; NSCA 4–6 Wochen ist unbelegt [22]); Deload nur als Tipp bei Bedarf [14].
8. **Altersregel:** ab 65 Gleichgewichts- und Funktionsübungen an ≥ 3 Tagen [6][52].

**Oberfläche:** Auf /plan „Plan vorschlagen“ → Sheet: Rahmen bestätigen → Vorschau je Tag mit „Warum?“, Satzbilanz je Gruppe und Plan-Check neben dem aktuellen Plan → „Als neue Routinen anlegen“ (nur online). Bestehende Routinen bleiben, der Wochenplan wird von Hand oder per „Übernehmen“ mit 5 s Rückgängig zugeordnet.

### 7.4 Plan-Check (`volume.js` + `planCheck`)

`setsByMuscle` zählt Sätze und Tage je Gruppe – als **Soll** aus Routinen und Wochenplan, als **Ist** aus den erfassten Arbeitssätzen (Hauptmuskel 1, Nebenmuskel 0,5; Gestaltungsentscheidung). Darstellung als neutrale Hinweise mit Lucide-Icons statt Ampel, weil Rot/Grün eine Sicherheit vortäuschen würde, die die Quellen nicht hergeben (Gestaltungsentscheidung).

| Prüfung | Grundlage |
|---|---|
| Jede große Gruppe an mindestens 2 Tagen | [3][6] (Auslegung) |
| Bein-, Zug- und Druckübung vorhanden | [11] |
| Schwerpunktgruppe mindestens 10 Sätze/Woche | [1] |
| Gruppe über 20 Sätze/Woche | [1] |
| Weniger als 2 Sätze pro Übung | [1] |
| Eingelenkig vor mehrgelenkig | [2] |
| Zone 2 vor Kraft (Info, kleiner Effekt) | [33][34] |
| Supersatz mit demselben Muskel | [27] |
| Sitzend und kein Hüft-/Rumpf-Slot (Hinweis „allgemein, kein Bauchprogramm“) | [36] |
| Druck/Zug-Verhältnis (nur Info, kein Soll) | ohne Beleg |
| Übung mit gesperrtem Belastungs-Tag im Plan | Angabe im Trainingsprofil, [45] |
| Ausdauer im Wochenplan unter 150 min (neutral) | [6] |

Orte: Karte „Plan-Check“ auf /plan, Kopfzeile „Sätze je Gruppe“ (live) im Routineneditor, „Soll und Ist je Gruppe“ in der Auswertung.

### 7.5 Tipp-Funktion (`tips.js` + `sources.js`)

Reine Regeln `{ id, cat, surface, when(ctx), priority, cooldownDays, minData, sources }`; `sources.js` erlaubt nur geprüfte Quellen, ein Unit-Test sichert das.

**Wo:** Startseite höchstens 1 Karte, Zusammenfassung nach dem Speichern höchstens 1, in der Einheit nur übungsbezogen als Zeile (nie modal, nie in der Pause), Auswertung im jeweiligen Abschnitt, /plan über den Plan-Check. **Kein Push für Tipps** (Spam, Datenschutz).

**Gegen Spam** (Gestaltungsentscheidung): Priorität Sicherheit > Plan > Leistung > Alltag > Motivation; Mindestdatenmenge je Regel; Cooldown 14 Tage, nach „Verstanden“ 30 Tage, „Nicht mehr zeigen“ dauerhaft; Bedingung muss bei der nächsten Prüfung noch gelten; Einstellungen mit Hauptschalter, Schalter je Kategorie, „Ausgeblendete zurücksetzen“. „Warum?“ öffnet ein Sheet mit Quelle, Evidenzart, Link und den auslösenden Daten.

| Regel | Auslöser | Kern des Texts | Quelle |
|---|---|---|---|
| Schulterwert steigt | letzte Einheit ≥ 3 und ≥ Median der 8 davor + 2, oder 3× steigend | „Was war anders?“, neue Übungen mit `abd_er`/`overhead` nennen, bei anhaltenden Beschwerden Arzt/Physio | [49][45][46] |
| Stagnation | Bestwert ≥ 4 Einheiten und ≥ 3 Wochen gleich | „1–2 Wdh über Ziel ausreizen, dann 2–10 % mehr; Übung nicht vorschnell wechseln“ | [2][12] |
| Weit weg vom Versagen | ≥ 2/3 der Sätze mit RIR ≥ 4 in 3 Einheiten, nur ab 6 Monaten Erfahrung | „Sätze näher ans Versagen führen“ | [56][13] |
| Oft Versagen | ≥ 50 % Versagen in 3 Einheiten | „Bis zum Versagen ist nicht nötig“ | [1][15] |
| RIR üben | Anfänger | „RIR notieren, Gewicht noch nach Wdh steuern“ | [13] |
| Ermüdung | Rückgang bei ≥ 2 Übungen in 14 Tagen und Anstrengung ≥ 2 über dem 4-Wochen-Mittel | „Leichtere Woche erwägen“ | [14] |
| Soll verfehlt | < 70 % der geplanten Sätze über 3 Wochen | „Wenig Zeit? Kurzfassung; 1×/Woche erhält“ | [35] |
| Sitzzeit | sitzend, Tag ohne Einheit, alle 14 Tage | „Sitzen öfter unterbrechen, jede Bewegung zählt“ (ohne Zahl) | [6][3] |
| Rücken im Plan | sitzend und Plan ohne Hüfte/Rumpf | allgemeines Kraft- und Ausdauertraining beugt vor | [36][19][40] |
| Serie, Meilenstein | Auswertung | Lob mit Fortschritt | [55] |
| Freigabe | `medical_clearance = ja` | „Vor intensivem Training ärztlich klären“ | [4][5] |
| Plan prüfen | 8 Wochen nach Übernahme | Plan-Check öffnen | Gestaltungsentscheidung |

Bewusst nicht eingebaut: Schlaf-Tipp „7 h“ [60] (unbelegt) und Protein-Tipps [57][58] (geprüft, gehören aber zur Ernährung).

### 7.6 Datenschutz

Verletzungen und Beschwerden sind Gesundheitsdaten (Art. 9 DSGVO): nur in PocketBase auf dem eigenen VPS, `users` nur für den Besitzer sichtbar (Regel vor der Umsetzung prüfen), nicht nach Apple Health, nicht in die CSV, **nie in Push-Texte** (Web Push läuft über Apple- und Google-Server). Freitext kurz und optional, jeder Teil in den Einstellungen löschbar. Beim Kontowechsel löscht `account.js` den lokalen Cache.

### 7.7 Paketvorschlag mit Reihenfolge

| # | Paket | Inhalt | Größe |
|---|---|---|---|
| 1 | **3-M** (Teil von Paket 3) | `volume.js`: Soll/Ist je Gruppe, Haupt-/Nebenmuskel, Tage; Auswertung „Sätze je Gruppe“ | M, Voraussetzung für alles Weitere |
| 2 | **A Datenbasis** | Migrationen `exercises.pattern/primary/stress` samt Befüllung, Katalog-Ergänzung (CI-Smoke anpassen), `users.coach`, `users.tips`; `coach.js`; Einstellungen „Trainingsprofil“; `ExerciseForm` mit Hauptmuskel und Muster; Tests | M |
| 3 | **B Plan-Check** | `planCheck`, Karte auf /plan, Kopfzeile im Editor, Soll/Ist in der Auswertung | M |
| 4 | **C Tipps** | `tips.js`, `sources.js`, 4 Anzeigeorte, Einstellungen, Zustand je Konto, Unit- und E2E-Tests | M |
| 5 | **D Planvorschlag** | `suggest.js` und Vorschau-Sheet; ersetzt den „Programmgenerator“ aus Paket 5+6 | L |

B und C bringen schon ohne D Nutzen. Das A/B-Beispiel aus Abschnitt 6 geht sofort mit dem bestehenden Editor. Danach in `CLAUDE.md` unter „Fachliches“ ergänzen: kein Bauchprogramm als Pflicht, Hauptmuskel über `primary`, Tipps nie in Push-Texten, nur geprüfte Quellen.

---

## 8. Offene Fragen

1. **Schulter:** Ob Arm über 90° (Latzug) und Außenrotation unter Last erlaubt sind, entscheidet das Behandlungsteam; die App fragt das im Trainingsprofil ab. Danach richten sich die gesperrten Belastungs-Tags [51].
2. **Aktuelle Routinen:** Wurde am Server schon etwas am Standardplan geändert? Dann ist die Analyse gegen den echten Stand zu prüfen.
3. **Geräte:** Hat das Studio eine Beinbeuger- und eine Wadenmaschine?
4. **Zeit und Tage:** Wäre ein dritter Krafttag möglich – oder ist es wichtiger, den Mittwoch mit 45 min Ausdauer fest einzuplanen statt als Bonus?
5. **Vorliebe:** Passt Ganzkörper A/B, oder soll trotz der Abstriche ein Schwerpunkt-Split ausprobiert werden? Die App kann beides anbieten.
6. **Umsetzung:** Ist die Reihenfolge 3-M → A → B → C → D passend, und darf das Trainingsprofil Gesundheitsdaten wie Einschränkungen am Konto speichern?

---

## 9. Quellen

Format: Quelle – Evidenzart – geprüft ja/nein – Aussagen der Recherche (P = Planung, S = Split, B = Besonderes).

1. Currier BS et al., ACSM Position Stand: Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults, Med Sci Sports Exerc 2026;58(4):851–872. https://europepmc.org/article/PMC/PMC12965823 – Leitlinie – geprüft – P-C01, P-C02, P-C03, P-C04, P-C05, P-C06, P-C07, P-C08, S-C04, S-C05, S-C06, S-C07, S-C08, S-C09
2. ACSM Position Stand: Progression models in resistance training for healthy adults, Med Sci Sports Exerc 2009;41(3):687–708. https://europepmc.org/article/MED/19204579 – Leitlinie – Abstract geprüft (P-C09, P-C10, P-C11, S-C10, B-T1); Volltext-Aussage zu Splits **nicht geprüft** (S-C11, unbelegt)
3. Garber CE et al., ACSM Position Stand: Quantity and quality of exercise …, Med Sci Sports Exerc 2011;43(7):1334–1359. https://europepmc.org/article/MED/21694556 – Leitlinie – geprüft – P-C12, P-C13, P-C14, S-C12, B-S4, B-S5
4. Riebe D et al., Updating ACSM's Recommendations for Exercise Preparticipation Health Screening, Med Sci Sports Exerc 2015. https://europepmc.org/article/MED/26473759 – Leitlinie – geprüft – P-C15
5. Bredin SS et al., PAR-Q+ and ePARmed-X+, Can Fam Physician 2013. https://pmc.ncbi.nlm.nih.gov/articles/PMC3596208/ – Praxis/Werkzeugbeschreibung – geprüft – P-C16; bei der Nachprüfung am 4. 12. 2026 nicht abrufbar, deshalb nie alleiniger Beleg (siehe Nachtrag)
6. Bull FC et al., WHO 2020 guidelines on physical activity and sedentary behaviour, Br J Sports Med 2020;54:1451–1462. https://europepmc.org/article/PMC/PMC7719906 – Leitlinie – geprüft – P-C17, S-C01, S-C02, S-C03, B-S1, B-S2, B-S3, B-A1
7. Schoenfeld BJ, Grgic J, Krieger J, How many times per week should a muscle be trained …?, J Sports Sci 2019;37(11):1286–1295. https://europepmc.org/article/MED/30558493 – Meta-Analyse – geprüft – P-C18, S-C14
8. Ramos-Campo DJ et al., Efficacy of Split Versus Full-Body Resistance Training …, J Strength Cond Res 2024;38(7):1330–1340. https://europepmc.org/article/MED/38595233 – Meta-Analyse – geprüft – P-C19, S-C13
9. Schoenfeld BJ, Ogborn D, Krieger JW, Dose-response relationship between weekly resistance training volume and increases in muscle mass, J Sports Sci 2017;35(11):1073–1082. https://europepmc.org/article/MED/27433992 – Meta-Analyse – geprüft – P-C20, S-C19
10. Pelland JC et al., The Resistance Training Dose Response, Sports Med 2026;56(2):481–505. https://doi.org/10.1007/s40279-025-02344-w – Meta-Regression – geprüft – S-C18 (auch Teil von P-C20)
11. Iversen VM et al., No Time to Lift?, Sports Med 2021;51(10):2079–2095. https://europepmc.org/article/PMC/PMC8449772 – narratives Review – geprüft – P-C21, S-C20, S-C21
12. Kassiano W et al., Does Varying Resistance Exercises Promote Superior Muscle Hypertrophy and Strength Gains?, J Strength Cond Res 2022;36(6):1753–1762. https://europepmc.org/article/MED/35438660 – Review – geprüft – P-C22, S-C23
13. Helms ER et al., Application of the Repetitions in Reserve-Based RPE Scale, Strength Cond J 2016. https://europepmc.org/article/PMC/PMC4961270 – narratives Review – geprüft – P-C23
14. Bell L et al., Integrating Deloading into Strength and Physique Sports Training Programmes: Delphi Consensus, Sports Med Open 2023. https://europepmc.org/article/PMC/PMC10511399 – Expertenkonsens – geprüft – P-C24
15. Refalo MC et al., Influence of Resistance Training Proximity-to-Failure on Skeletal Muscle Hypertrophy, Sports Med 2023. https://europepmc.org/article/PMC/PMC9935748 – Meta-Analyse – geprüft – P-C25, B-T2
16. Schumann M et al., Compatibility of Concurrent Aerobic and Strength Training …, Sports Med 2022;52(3):601–612. https://europepmc.org/article/PMC/PMC8891239 – Meta-Analyse – geprüft – P-C26, S-C28
17. Rhodes RE et al., Factors associated with participation in resistance training, Br J Sports Med 2017. https://europepmc.org/article/MED/28404558 – Review – geprüft – P-C27
18. Smith BE, Littlewood C, May S, An update of stabilisation exercises for low back pain, BMC Musculoskelet Disord 2014. https://europepmc.org/article/PMC/PMC4295260 – Meta-Analyse – geprüft – P-C28
19. Steffens D et al., Prevention of Low Back Pain, JAMA Intern Med 2016;176(2):199–208. https://europepmc.org/article/MED/26752509 – Meta-Analyse – geprüft – P-C29, S-C34, B-R5
20. Hayden JA et al., Exercise therapy for chronic low back pain, Cochrane Database Syst Rev 2021. https://europepmc.org/abstract/MED/34580864 – Cochrane-Review – geprüft – B-R1 (auch Teil von P-C29)
21. Andersen LL et al., Effect of two contrasting types of physical exercise on chronic neck muscle pain, Arthritis Rheum 2008. https://europepmc.org/article/MED/18163419 – RCT – geprüft – P-C30
22. NSCA, Foundations of Fitness Programming, 2015. https://www.nsca.com/contentassets/8323553f698a466a98220b21d9eb9a65/foundationsoffitnessprogramming_201508.pdf – Lehrbuch – **nicht geprüft** (nicht abrufbar) – P-C31 (unbelegt)
23. NSCA's Essentials of Personal Training, 2nd ed., „Purposes of Assessment“. https://www.nsca.com/education/articles/kinetic-select/purposes-of-assessment – Lehrbuch – **nicht geprüft** (nicht abrufbar) – P-C32 (unbelegt)
24. Schoenfeld BJ, Ogborn D, Krieger JW, Effects of Resistance Training Frequency on Measures of Muscle Hypertrophy, Sports Med 2016;46(11):1689–1697. https://doi.org/10.1007/s40279-016-0543-8 – Meta-Analyse – geprüft – S-C15
25. Grgic J et al., Effect of Resistance Training Frequency on Gains in Muscular Strength, Sports Med 2018;48(5):1207–1220. https://doi.org/10.1007/s40279-018-0872-x – Meta-Analyse – geprüft – S-C16
26. Ralston GW et al., Weekly Training Frequency Effects on Strength Gain, Sports Med Open 2018;4:36. https://doi.org/10.1186/s40798-018-0149-9 – Meta-Analyse – geprüft – S-C17
27. Zhang X et al., Superset Versus Traditional Resistance Training Prescriptions, Sports Med 2025;55(4):953–975. https://doi.org/10.1007/s40279-025-02176-8 – Meta-Analyse – geprüft – S-C22
28. Baz-Valle E et al., The effects of exercise variation in muscle thickness, maximal strength and motivation in resistance trained men, PLoS One 2019;14(12):e0226989. https://doi.org/10.1371/journal.pone.0226989 – Einzelstudie – geprüft – S-C24
29. Moesgaard L et al., Effects of Periodization on Strength and Muscle Hypertrophy in Volume-Equated Programs, Sports Med 2022;52(7):1647–1666. https://doi.org/10.1007/s40279-021-01636-1 – Meta-Analyse – geprüft – S-C25
30. Pedersen H et al., A randomized trial on the efficacy of split-body versus full-body resistance training in non-resistance trained women, BMC Sports Sci Med Rehabil 2022;14:87. https://doi.org/10.1186/s13102-022-00481-7 – RCT – geprüft – S-C26
31. Schoenfeld BJ et al., Influence of Resistance Training Frequency on Muscular Adaptations in Well-Trained Men, J Strength Cond Res 2015;29(7):1821–1829. https://doi.org/10.1519/jsc.0000000000000970 – RCT – geprüft – S-C27
32. Wilson JM et al., Concurrent training: a meta-analysis examining interference of aerobic and resistance exercises, J Strength Cond Res 2012;26(8):2293–2307. https://doi.org/10.1519/jsc.0b013e31823a3e2d – Meta-Analyse – geprüft – S-C29
33. Murlasits Z, Kneffel Z, Thalib L, The physiological effects of concurrent strength and endurance training sequence, J Sports Sci 2018;36(11):1212–1219. https://doi.org/10.1080/02640414.2017.1364405 – Meta-Analyse – geprüft – S-C30
34. Gao J, Yu L, Effects of concurrent training sequence on VO2max and lower limb strength performance, Front Physiol 2023;14:1072679. https://doi.org/10.3389/fphys.2023.1072679 – Meta-Analyse – geprüft – S-C31
35. Spiering BA et al., Maintaining Physical Performance: The Minimal Dose of Exercise Needed …, J Strength Cond Res 2021;35(5):1449–1458. https://doi.org/10.1519/jsc.0000000000003964 – narratives Review – geprüft – S-C32
36. Shiri R, Coggon D, Falah-Hassani K, Exercise for the Prevention of Low Back Pain, Am J Epidemiol 2018;187(5):1093–1101. https://europepmc.org/abstract/MED/29053873 – Meta-Analyse – geprüft – S-C33, B-R6
37. Saragiotto BT et al., Motor control exercise for chronic non-specific low-back pain, Cochrane Database Syst Rev 2016 (CD012004). https://europepmc.org/abstract/MED/26742533 – Cochrane-Review – geprüft – S-C35, B-R3
38. Hayden JA et al., Some types of exercise are more effective than others in people with chronic low back pain: a network meta-analysis, J Physiother 2021. https://europepmc.org/abstract/MED/34538747 – Netzwerk-Meta-Analyse – geprüft – B-R2
39. Owen PJ et al., Which specific modes of exercise training are most effective for treating low back pain?, Br J Sports Med 2020. https://europepmc.org/abstract/MED/31666220 – Netzwerk-Meta-Analyse – geprüft – B-R4
40. Roffey DM et al., Causal assessment of occupational sitting and low back pain, Spine J 2010. https://europepmc.org/abstract/MED/20097618 – Review – geprüft – B-P1
41. Swain CTV et al., No consensus on causality of spine postures or physical exposure and low back pain, J Biomech 2020. https://europepmc.org/abstract/MED/31451200 – Umbrella-Review – geprüft – B-P2
42. Slater D et al., „Sit Up Straight“: Time to Re-evaluate, J Orthop Sports Phys Ther 2019. https://europepmc.org/abstract/MED/31366294 – Meinungsbeitrag – geprüft – B-P3
43. Boukabache A, Preece SJ, Brookes N, Prolonged sitting and physical inactivity are associated with limited hip extension, Musculoskelet Sci Pract 2021. https://europepmc.org/abstract/MED/33188982 – Querschnittsstudie – geprüft – B-P4
44. Shrestha N et al., Workplace interventions for reducing sitting at work, Cochrane Database Syst Rev 2018. https://europepmc.org/abstract/MED/30556590 – Cochrane-Review – geprüft – B-P5
45. Kolber MJ, Corrao M, Hanney WJ, Characteristics of anterior shoulder instability and hyperlaxity in the weight-training population, J Strength Cond Res 2013. https://europepmc.org/abstract/MED/22836608 – Querschnittsstudie – geprüft – B-SH1
46. Gross ML et al., Anterior shoulder instability in weight lifters, Am J Sports Med 1993. https://europepmc.org/abstract/MED/8368423 – Fallserie – geprüft – B-SH2
47. Fees M et al., Upper extremity weight-training modifications for the injured athlete, Am J Sports Med 1998. https://europepmc.org/abstract/MED/9784824 – Expertenmeinung – geprüft – B-SH3
48. Noteboom L et al., Effects of bench press technique variations on musculoskeletal shoulder loads and potential injury risk, Front Physiol 2024. https://europepmc.org/article/PMC/PMC11224528 – Modellstudie – geprüft – B-SH4
49. Kolber MJ et al., Shoulder injuries attributed to resistance training: a brief review, J Strength Cond Res 2010. https://europepmc.org/abstract/MED/20508476 – Review – geprüft – B-SH5
50. Goldenberg BT et al., Rehabilitation Following Posterior Shoulder Stabilization, Int J Sports Phys Ther 2021. https://europepmc.org/article/PMC/PMC8168996 – Praxisartikel – geprüft – B-SH6
51. Villarreal-Espinosa JB et al., Rehabilitation Protocol Variability Following Arthroscopic Bankart Repair and Remplissage, Int J Sports Phys Ther 2024. https://europepmc.org/article/PMC/PMC11446737 – Review – geprüft – B-SH7
52. Sherrington C et al., Exercise for preventing falls in older people living in the community, Cochrane Database Syst Rev 2019. https://europepmc.org/abstract/MED/30703272 – Cochrane-Review – geprüft – B-A2
53. Beck BR et al., ESSA position statement on exercise prescription for the prevention and management of osteoporosis, J Sci Med Sport 2017. https://europepmc.org/abstract/MED/27840033 – Leitlinie – geprüft – B-A3
54. Fragala MS et al., Resistance Training for Older Adults: NSCA Position Statement, J Strength Cond Res 2019. https://europepmc.org/abstract/MED/31343601 – Leitlinie – geprüft – B-A4
55. Collado-Mateo D et al., Key Factors Associated with Adherence to Physical Exercise in Patients with Chronic Diseases and Older Adults, Int J Environ Res Public Health 2021. https://europepmc.org/abstract/MED/33669679 – Umbrella-Review – geprüft – B-AD1
56. Robinson ZP et al., Exploring the Dose-Response Relationship Between Estimated Resistance Training Proximity to Failure …, Sports Med 2024. https://europepmc.org/abstract/MED/38970765 – Meta-Regression – geprüft – B-T3
57. Morton RW et al., Protein supplementation and resistance training-induced gains in muscle mass and strength, Br J Sports Med 2018. https://europepmc.org/abstract/MED/28698222 – Meta-Analyse – geprüft – B-T4
58. Jäger R et al., ISSN Position Stand: protein and exercise, J Int Soc Sports Nutr 2017. https://europepmc.org/abstract/MED/28642676 – Leitlinie – geprüft – B-T5
59. Knowles OE et al., Inadequate sleep and muscle strength: Implications for resistance training, J Sci Med Sport 2018. https://europepmc.org/abstract/MED/29422383 – Review – geprüft – B-T6
60. Watson NF et al., Recommended Amount of Sleep for a Healthy Adult (AASM/SRS), J Clin Sleep Med 2015. https://europepmc.org/abstract/MED/25979105 – Konsens – **nicht geprüft** (Volltext nicht abrufbar) – B-T7 (unbelegt)

61. Oppert JM et al., Exercise training in the management of overweight and obesity in adults: Synthesis of the evidence and recommendations from the European Association for the Study of Obesity Physical Activity Working Group, Obes Rev 2021. https://europepmc.org/article/PMC/PMC8365734 – Leitlinie (Synthese aus 7 systematischen Reviews) – geprüft – BMI (Training an Bedürfnisse und Vorlieben anpassen, nennt keine BMI-Schwelle), Ziele (Krafttraining beim Abnehmen erhält fettfreie Masse; Ausdauer 150–200 min bevorzugt)
62. Gowers Z et al., The Role of Physical Activity in the Prevention and Management of Obesity: A Position Statement From the World Obesity Federation, Obes Rev 2026. https://europepmc.org/article/PMC/PMC13243338 – Expertenkonsens (Positionspapier) – geprüft – BMI, nur Info-Text (stoßarme Bewegung oft bevorzugt)
63. NICE guideline NG246, Overweight and obesity management, 2025. https://www.nice.org.uk/guidance/ng246 – Leitlinie – geprüft am Original (4. 12. 2026): 1.9.10 BMI-Klassen, 1.9.11 niedrigere Schwellen für bestimmte Herkunftsgruppen, 1.9.12 BMI bei hoher Muskelmasse mit Vorsicht deuten, 1.9.13 BMI ab 65 mit Vorsicht deuten, 1.9.14 Taille/Größe (0,4–0,49 ohne erhöhtes Risiko, 0,5–0,59 erhöht, ab 0,6 weiter erhöht; gilt bei BMI unter 35, auch bei hoher Muskelmasse), Box 1 Messen der Taille, 1.15.4 aktuelle Fitness und Fähigkeit berücksichtigen
64. Alexander L et al., Nutrition and physical activity: An Obesity Medicine Association (OMA) Clinical Practice Statement 2022, Obes Pillars 2022. https://europepmc.org/article/PMC/PMC10661909 – Expertenkonsens (Praxisempfehlung) – geprüft – BMI (Auswahl nach Beweglichkeit, nicht nach BMI; Gelenkschmerz: Technik prüfen, ggf. ärztlich abklären)
65. Mesinovic J et al., Exercise and dietary recommendations to preserve musculoskeletal health during weight loss in adults with obesity: A practical guide, Rev Endocr Metab Disord 2025. https://europepmc.org/article/PMC/PMC12534310 – narratives Review (Praxisleitfaden) – geprüft – BMI (bei Schmerz andere Übung wählen; Maschine und freie Variante stehen nebeneinander)
66. Barrow DR et al., Exercise prescription for weight management in obese adults at risk for osteoarthritis: synthesis from a systematic review, BMC Musculoskelet Disord 2019. https://europepmc.org/article/PMC/PMC6925458 – Review (systematisch, 7 Studien) – geprüft – BMI (Rad als Option, wenn Schmerz andere Formen begrenzt)
67. Baillot A et al., Physical activity motives, barriers, and preferences in people with obesity: A systematic review, PLoS One 2021. https://europepmc.org/article/PMC/PMC8221526 – Review (systematisch) – geprüft – BMI, nur Info-Text (bei Schmerz Umfang, Bewegungsweg und Art anpassen; Aussage aus der Diskussion)
68. Zdziarski LA et al., Chronic pain management in the obese patient: a focused review of key challenges and potential exercise solutions, J Pain Res 2015. https://europepmc.org/article/PMC/PMC4332294 – narratives Review – geprüft – BMI, nur Info-Text (an Schmerztagen stoßfreie Geräte; nur chronischer Schmerz)
69. Kutzner I et al., Loading of the knee joint during ergometer cycling: telemetric in vivo data, J Orthop Sports Phys Ther 2012. https://europepmc.org/abstract/MED/23346556 – Einzelstudie (Messstudie, n = 9 mit Knieprothese) – nur Zusammenfassung geprüft – BMI, nur Info-Text (Rad belastet das Knie weniger als Gehen)
70. Johnson NA et al., Physical activity in the management of obesity in adults: A position statement from Exercise and Sport Science Australia, J Sci Med Sport 2021. https://europepmc.org/abstract/MED/34531124 – Leitlinie (Positionspapier) – nur Zusammenfassung geprüft – BMI, nur Info-Text (Gesundheitsnutzen bei jedem Gewicht)
71. Donnelly JE et al., American College of Sports Medicine Position Stand: Appropriate physical activity intervention strategies for weight loss and prevention of weight regain for adults, Med Sci Sports Exerc 2009. https://europepmc.org/article/MED/19127177 – Leitlinie – nur Zusammenfassung geprüft – Ziele (Abnehmen: Ausdauer bis 250 min/Woche, über 250 min klinisch bedeutsamer Verlust nur als Zusammenhang; Krafttraining erhält fettfreie Masse)
72. Lopez P et al., Resistance Training Load Effects on Muscle Hypertrophy and Strength Gain: Systematic Review and Network Meta-analysis, Med Sci Sports Exerc 2021. https://europepmc.org/article/PMC/PMC8126497 – Netzwerk-Meta-Analyse (28 Studien) – geprüft – Ziele (schwererer Bereich für Kraft)
73. Schoenfeld BJ et al., Strength and Hypertrophy Adaptations Between Low- vs. High-Load Resistance Training: A Systematic Review and Meta-analysis, J Strength Cond Res 2017. https://europepmc.org/article/MED/28834797 – Meta-Analyse (21 Studien) – nur Zusammenfassung geprüft – Ziele (1RM steigt mit hoher Last mehr)
74. Schoenfeld BJ et al., Loading Recommendations for Muscle Strength, Hypertrophy, and Local Endurance: A Re-Examination of the Repetition Continuum, Sports (Basel) 2021. https://europepmc.org/article/PMC/PMC7927075 – narratives Review – geprüft – Ziele (Wiederholungs-Kontinuum für Kraft; Muskelaufbau ohne ideales Fenster)
75. Grgic J et al., Effects of Rest Interval Duration in Resistance Training on Measures of Muscular Strength: A Systematic Review, Sports Med 2018. https://europepmc.org/article/MED/28933024 – Review (systematisch, ohne Meta-Analyse) – nur Zusammenfassung geprüft – Ziele (Trainierte über 2 min, Untrainierte 60–120 s Pause)
76. Schoenfeld BJ et al., Longer Interset Rest Periods Enhance Muscle Strength and Hypertrophy in Resistance-Trained Men, J Strength Cond Res 2016. https://europepmc.org/article/MED/26605807 – RCT (n = 21, trainierte junge Männer) – nur Zusammenfassung geprüft – Ziele (stützt 75)
77. Singer A et al., Give it a rest: a systematic review with Bayesian meta-analysis on the effect of inter-set rest interval duration on muscle hypertrophy, Front Sports Act Living 2024. https://europepmc.org/article/PMC/PMC11349676 – Meta-Analyse (Bayes, 9 Studien) – geprüft – Ziele, nur Zitat (Vorteil über 60 s Pause unsicher)
78. Bellicha A et al., Effect of exercise training on weight loss, body composition changes, and weight maintenance in adults with overweight or obesity: An overview of 12 systematic reviews and 149 studies, Obes Rev 2021. https://europepmc.org/article/PMC/PMC8365736 – Umbrella-Review – geprüft – Ziele, nur Info-Text (empfiehlt keinen Wochenumfang)
79. Momma H et al., Muscle-strengthening activities are associated with lower risk and mortality in major non-communicable diseases: a systematic review and meta-analysis of cohort studies, Br J Sports Med 2022. https://europepmc.org/article/PMC/PMC9209691 – Meta-Analyse (Beobachtungsstudien) – geprüft – Ziele, nur Info-Text
80. Foster C et al., A new approach to monitoring exercise training, J Strength Cond Res 2001. https://europepmc.org/abstract/MED/11708692 – Einzelstudie (Validierung an Rad und Basketball, nicht Krafttraining) – nur Zusammenfassung geprüft – Plan aktualisieren (Session-RPE; Übertragung auf Supersätze ist Annahme), Kennzahl Anstrengung/Trainingslast
81. Coleman M et al., Gaining more from doing less? The effects of a one-week deload period during supervised resistance training on muscular adaptations, PeerJ 2024. https://europepmc.org/article/PMC/PMC10809978 – RCT (n = 39, Trainierte; Deload = komplette Pause; vom Anbieter Renaissance Periodization finanziert, am Studiendesign beteiligt) – geprüft – Plan aktualisieren (keine Pausenwoche)
82. Halson SL, Monitoring training load to understand fatigue in athletes, Sports Med 2014. https://europepmc.org/article/PMC/PMC4213373 – narratives Review (Leistungssport) – geprüft – Plan aktualisieren (kein einzelner verlässlicher Ermüdungsmarker, Trend statt Einzelwert)
83. Meeusen R et al., Prevention, diagnosis, and treatment of the overtraining syndrome: joint consensus statement of the European College of Sport Science and the American College of Sports Medicine, Med Sci Sports Exerc 2013. https://europepmc.org/abstract/MED/23247672 – Expertenkonsens – nur Zusammenfassung geprüft – Plan aktualisieren (ein kurzer Leistungsabfall gehört zur normalen Anpassung)
84. Teixeira PJ et al., Exercise, physical activity, and self-determination theory: a systematic review, Int J Behav Nutr Phys Act 2012. https://europepmc.org/article/PMC/PMC3441783 – Review (systematisch, überwiegend Beobachtungsstudien) – geprüft – Plan aktualisieren (informatives Feedback)
85. Smith BE et al., Should exercises be painful in the management of chronic musculoskeletal pain? A systematic review and meta-analysis, Br J Sports Med 2017. https://europepmc.org/article/PMC/PMC5739826 – Meta-Analyse (7 RCTs, chronischer Schmerz) – geprüft – Plan aktualisieren (nur neutraler Ton beim Schulterwert; nicht auf operierte Schultern übertragbar); nicht zu verwechseln mit 18
86. Fyfe JJ et al., Minimal-Dose Resistance Training for Improving Muscle Mass, Strength, and Function: A Narrative Review of Current Evidence and Practical Considerations, Sports Med 2022. https://europepmc.org/abstract/MED/34822137 – narratives Review – nur Zusammenfassung geprüft – Plan aktualisieren (kürzer statt aufhören)

**Nachtrag 4. 12. 2026 (Quellen 61–86 und Prüfstand):**
- 61–86 stammen aus den Recherchen zu „Plan aktualisieren“, Zielen und BMI; Titel am Datensatz (Europe PMC bzw. nice.org.uk) abgeglichen. „Nur Zusammenfassung geprüft“ heißt: Nur die am Originaldatensatz gelesene Zusammenfassung trägt die Aussage; das „Warum?“ der App zeigt diesen Vermerk. Nicht aufgenommen: Rhodes & Kates 2015 (nur korrelativ) und die in der Recherche als nicht abrufbar oder ungeprüft geführten Arbeiten.
- **5 (PAR-Q+):** Bei der Nachprüfung war das Original nicht abrufbar. Der Eintrag bleibt (bestehende Verwendung zusammen mit 4), dient aber nie als alleiniger Beleg.
- **1 (ACSM 2026):** Am Volltext bestätigt: „Healthy adults“ heißt dort ausdrücklich ohne definierte Erkrankung, „including obesity“. 1 ist deshalb kein Beleg für Regeln bei Adipositas; dafür gelten 61 und 71.
- **10 (Pelland 2026):** stützt den Zählfaktor 0,5 für Nebenmuskeln („fractional“, Abstract); die Zuordnung der Muskeln bleibt Gestaltungsentscheidung.
- **27 (Zhang 2025) und 51 (Villarreal-Espinosa 2024):** inzwischen am Volltext gelesen; 27 zusätzlich: „potentially necessitating extended recovery times between sessions“, Vorzug für Gegenspieler-Supersätze.
- **11 (Iversen 2021):** Am Volltext bestätigt sind die Aussagen zu Aufwärmen, Dehnen, Supersätzen, „a minimum of 4 weekly sets per muscle group“ und „≥ 10 sets“. Ungeprüft bleiben die Pausen-Angaben und „machines may not be well-suited to certain body-types“.
- **12 (Kassiano 2022)** meint Variation für denselben Zielmuskel; **28 (Baz-Valle 2019)** trägt nicht das Übernehmen einer Tauschübung (Motivation nur n = 15).

**Bilanz (Quellen 1–60, Stand 3. 12. 2026):** 102 Recherche-Aussagen verarbeitet, davon 98 geprüft (verified=true) und 4 unbelegt (P-C31, P-C32, S-C11, B-T7), im Text jeweils als „(unbelegt)“ markiert. Dazu kommen einige ausdrücklich gekennzeichnete Faustregeln und Gestaltungsentscheidungen ohne Beleg.
