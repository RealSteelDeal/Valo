# Paket 5+6 Extras (#27) – Konzept

Stand 4. 12. 2026 (gegengeprüft am selben Tag, siehe Abschnitt 9). Code-Stand: Branch `claude/dreamy-brown-9juy5t` (Commit `21f69da`, #29 U1 in Arbeit; auf `main` `a49727a`), Redesign-Spur `claude/dreamy-brown-9juy5t-r1` (Commit `359ead9`, R1 gebaut, noch nicht gemergt). Pfade beziehen sich auf `web/src/`, sofern nicht anders angegeben.

Grundlagen: Designkonzept `docs/konzepte/design.md` (5 Eigene Farben, 9 Icons, 12.2 „Paket 5+6“, 13 Navigation „Chat“, 16 Reihenfolge R1–R8), Musterbuch `design/musterbuch.html` (Abschnitt `p-extras`) („Seiten: Extras (Paket 5+6)“ mit Chat, Ernährung, Teilen, Programmgenerator, Schlaf) sowie `daten.html` (Energie-Karte, Fakten-Zeile), `karten.html` (Aufklapp-Bereich, Methoden-Liste, Quellenzeile), `auswahl.html` (Segment, Chips, Schalter), `feedback.html` (Message), `plattform.html`, `charts.html`, `p-auswertung.html`, `p-paket4.html`; `docs/trainer-bericht.md` (4.6 Erholung und Ernährung, 6 Kontrolle in 4–8 Wochen, 7.5 Tipps, 7.7 Paketvorschlag), `lib/sources.js`; laufende Konzepte `einfach-onboarding.md` (E1–E9, Leitlinien „Einfach: drei Ebenen“), `plan-aktualisieren.md` (#29, U1–U6), `auswertung-p3.md` (Paket 3), `koerper-p4.md` (Paket 4), `freunde.md` mit `freunde-e2e.md` (Freunde-Paket, F0–F8, F-E0–F-E5), Rechtsrahmen (nicht im Repo), Backlog-Plan (nicht im Repo).

Kennzeichnung: **[n]** = Quelle aus `sources.js` (Nummern wie im Trainer-Bericht; nie 22, 23, 60 als Beleg). Wörtliche Zitate aus [57][58][59] stammen aus den Zusammenfassungen bei Europe PMC (am 3. 12. 2026 abgerufen); geprüft ist jeweils die Zusammenfassung. **[Qn]** = Fundstelle im Rechtsrahmen (keine Rechtsberatung). **(G)** Gestaltungsentscheidung, **(F)** Faustregel, **(UX)** allgemeines UX-Wissen, **unbelegt** = nicht am Original geprüft. „entschieden (Empfehlung)“ = offene Frage, hier nach der begründeten Empfehlung entschieden; der Nutzer wird nicht mehr gefragt.

---

## 1 Kurzfazit

Von den sechs Bestandteilen aus #27 wird nur **einer als Funktion gebaut** und **zwei als kleine, belegte Ergänzungen**. Der Rest ist durch andere Pakete erledigt oder wird mit Grund verworfen. Nach der Umsetzung bleibt in #27 nichts offen.

| Bestandteil | Ergebnis |
|---|---|
| Claude-Abfrage / Chat „Frag deine Daten“ | **verworfen** (Datenabfluss an einen Drittanbieter in den USA, Gesundheitsdaten im Freitext nicht steuerbar, unbelegte Fachaussagen, Secret und Kosten, nicht offline) |
| Theme | **erledigt durch** Redesign R1 (gebaut), R3 Modus, R4 drei Themes, R5 eigene Farben |
| Ernährung | Tagebuch mit Ring und Makros **verworfen** (keine Datenbasis ohne externe Anfragen, Ziele für kcal, Kohlenhydrate und Fett unbelegt); **gebaut** wird der belegte Teil: Aufklapp-Bereich **„Energie und Eiweiß“** im Körper-Tab (Tagesbedarf nach FAO, aktive kcal aus Training und Aktivitäten, Eiweiß 1,4–2,0 g/kg [58], ~1,6 g/kg [57]) |
| Teilen | **bauen:** Teilkarte als Bild (Einheit oder Bestwert), lokal im Canvas gezeichnet, über die Web Share API; ohne Puls, kcal, Schulterwert, Anstrengung, Körper- und Profildaten |
| Programmgenerator | **erledigt durch** Planvorschlag (Trainer-Paket, PR #39, `suggest.js`), Onboarding E7 (Assistent) und #29 Plan aktualisieren |
| Schlaf manuell | Logbuch **verworfen** (keine belegte Auswertung, Daten ohne Funktion); **gebaut** wird der belegte Satz aus [59] im „Warum?“ der Tipps `fatigue` und `stagnation`, nur bei Mehrgelenksübungen |

Kein Bestandteil braucht eine Migration, einen neuen Server-Endpunkt oder eine neue Abhängigkeit. Umsetzung in **zwei PR-Schnitten** (P56-1 Erholung und Ernährung samt Abschluss der verworfenen Teile, P56-2 Teilen; Abschnitt 7). Paket 5+6 gehört in die Stufe R8 „Neue Pakete“ (Designkonzept 16) und kommt laut Backlog-Plan (nicht im Repo) als Letztes des Rest-Backlogs: nach #29, R1–R7, Einfach & Onboarding, Übungsmedien, Freunde, Paket 3 und Paket 4. P56-2 braucht R2, R4, R5, R6 und das Ergebnis des Freunde-Gerätetests F0 (Web Share in der App, ggf. Plugin `ShareFile` aus F4).

---

## 2 Bestandteile mit Status

| # | Bestandteil | Status | Begründung |
|---|---|---|---|
| X1 | **Chat „Frag deine Daten“** über die Claude-API (Eintrag in der Auswertung, Blasen, Streaming, Quellenzeile „Grundlage: …“, Vorschlagschips; Musterbuch „Chat: Frag deine Daten – geplant“) | **verworfen**, Grund: Abschnitt 3.1. Kurz: Daten gingen an einen Drittanbieter außerhalb der EU; der Freitext der Frage kann Gesundheitsdaten enthalten und ist nicht filterbar; Antworten wären Fachaussagen ohne geprüfte Quelle; Projektregeln „keine externen Anfragen mit Profildaten“, „Fachliche Regeln nur mit geprüfter Quelle“, „Offline zuerst“; untergräbt die geplante E2E-Verschlüsselung des Freunde-Pakets | – |
| X1a | „Claude-Abfrage“ ohne Chat (z. B. wöchentliche KI-Auswertung am Server) | **verworfen**, Grund: dieselben wie X1, dazu ein Server-Job, der Klartext braucht (widerspricht E2E Stufe 1/2) | – |
| X1b | Lokaler Ersatz „Fragen mit festen Antworten“ (Chips wie „Welche Übung stagniert?“ ohne KI) | **erledigt durch** Auswertung (Paket 3: Zeiträume, Wdh-Rekorde, Trainingslast), Tipp `stagnation`, #29 Plan aktualisieren (Abgleich mit den absolvierten Trainings) | eine zweite Oberfläche für dieselben Antworten wäre eine Dublette (G: eine Sache, ein Ort; Einfach-Leitlinie 8 gilt nur innerhalb eines Bildschirms) |
| X2 | **Theme** (hell/dunkel umschaltbar, weitere Themes, eigene Farben) | **erledigt durch** Redesign: R1 Token-Fundament (Branch `…-r1`, Commit `359ead9`, gebaut, Merge in Spur B), R3 Umschaltung und Modus, R4 Themes Puls und Klar, R5 eigene Farben (Designkonzept 5, 16) | im Redesign vollständig geplant, R1 gebaut |
| X2a | App-Icon je Theme | **erledigt durch** Designkonzept 18.5 (entschieden: ein App-Icon für alle Themes) | – |
| X3 | **Ernährungstagebuch** (Einträge mit kcal und Makros, Tagesring „1.650 von 2.500 kcal“, Balken „Eiweiß 95 / 140 g“, Kohlenhydrate, Fett) | **verworfen**, Grund: Abschnitt 3.2. Keine Datenbasis ohne externe Lebensmittel-Datenbank (Anfrage nach außen, Lizenz ungeprüft) oder großen Download; Handeintrag von kcal und Makros widerspricht „Einfach“; Ziele für kcal (Defizit/Überschuss), Kohlenhydrate und Fett ohne geprüfte Quelle | – |
| X3a | Lebensmittel-Datenbank, Barcode-Scan | **verworfen**, Grund: wie X3 | – |
| X3b | **Referenzwerte „Energie und Eiweiß“** (Tagesbedarf ohne Training, aktive kcal aus Training und Aktivitäten der letzten 7 Tage, Eiweiß je Tag und Portion) | **bauen** (P56-1) | belegt: FAO 2004 (schon in `energy.js`), Compendium 2024 (schon in `energy.js`, Aktivitäten aus Paket 4), [57][58]; keine neuen Daten |
| X4 | **Teilen**: Teilkarte 1080 × 1350 (Einheit, Bestwert), Sheet mit Vorschau und Schaltern, „Als Bild teilen“ | **bauen** (P56-2), mit Änderungen gegenüber dem Musterbuch (kein Puls-Schalter, Orte Zusammenfassung und Bearbeiten) | keine Fachaussage, kein Server, nur auf Handlung |
| X4a | Puls als Schalter auf der Teilkarte (Musterbuch: „Vorgabe: Puls aus“) | **verworfen**, Grund: Puls ist wahrscheinlich ein Gesundheitsdatum (Rechtsrahmen 1 c: „wohl auch für Puls und Körperdaten“); Musterbuch-Leitsatz der Extras „ohne Gesundheitsdaten nach außen“ | – |
| X4b | Teilen aus der Einheiten-Liste (Knopf je Zeile) | **verworfen**, Grund (G/UX): eine weitere Aktion je Listenzeile läuft der Vereinfachung der Listenzeile in Einfach 3.3 und der Regel „eine Hauptaktion je Ansicht“ (Einfach-Leitlinie 1) zuwider; erreichbar über Bearbeiten (eine Ebene tiefer) | – |
| X4c | Weitere Kartenarten (Serie, Meilenstein, Wochenbilanz) | **verworfen**, Grund (G): zwei Kartenarten decken die Musterbuch-Fälle; Meilensteine feiert Paket 3 in der App. Eine spätere Kartenart wäre ein eigener kleiner Schnitt auf derselben Grundlage | – |
| X5 | **Programmgenerator** (mehrstufiger Assistent vor dem Planvorschlag) | **erledigt durch** Trainer-Paket, PR #39 (`suggest.js`, `SuggestSheet.svelte`; Trainer-Bericht 7.7, Zeile 5: „ersetzt den ‚Programmgenerator‘ aus Paket 5+6“), Einfach E7 (Onboarding-Schritte „Training“ bis „Dein Plan“ = der Assistent des Musterbuchs, Neustart über /plan), #29 (Vergleich bestehend ↔ Vorschlag) | gebaut bzw. in laufenden Paketen fest geplant |
| X6 | **Schlaf-Logbuch** (Einschlafen/Aufwachen, Gefühl, Wochenbalken) | **verworfen**, Grund: Abschnitt 3.3. Die App zieht daraus laut Musterbuch „keine Schlüsse“; ohne Funktion widerspricht das Erfassen der Datenminimierung; Schlafdauer ist wahrscheinlich ein Gesundheitsdatum; die einzige Schwelle („7 h“) ist unbelegt [60] | – |
| X6a | **Schlaf als Hinweis ohne Eingabe**: belegter Satz aus [59] im „Warum?“ der Tipps `fatigue` und `stagnation` | **bauen** (P56-1) | geprüft [59]; Trainer-Bericht 6 („Kontrolle in 4–8 Wochen“): „Steigt eine Übung 3 Einheiten lang nicht: Schlaf prüfen [59]“ |
| X6b | Schlaf-Tipp „mindestens 7 Stunden“ | **verworfen**, Grund: [60] unbelegt (Trainer-Bericht 4.6, 7.5; CLAUDE.md „nie 22, 23, 60“) | – |

---

## 3 Bestandteile im Einzelnen

### 3.1 Chat / Claude-Abfrage (X1, X1a, X1b) – warum verworfen

**Was gebaut würde:** Eine Frage im Freitext geht vom Client an einen Server-Endpunkt, der mit einem API-Schlüssel die Claude-API aufruft und dabei Trainingsdaten mitschickt (entweder vorab ausgewählt oder über Werkzeuge, die das Modell aufruft). Die Antwort kommt gestreamt zurück.

**Abwägung (je Punkt der Grund, der allein schon gegen den Bau spricht):**

1. **Projektregel „keine externen Anfragen mit Profildaten“** (CLAUDE.md, Regel „Gesundheitsdaten“; dort auch: `users.coach` nie in Push, Mitteilungen, CSV oder Apple Health). Das Musterbuch begrenzt den Versand auf „nur die Trainingswerte, die zur Frage passen“. Das ist nicht durchsetzbar:
   - Der **Freitext der Frage** ist selbst eine Übermittlung. „Warum zieht die Schulter beim Latzug?“ enthält eine Gesundheitsangabe, die kein Filter zuverlässig erkennt (unbelegt, dass ein Filter das leisten kann; (G) wir verlassen uns nicht darauf).
   - Die Trainingswerte enthalten Schulterwert, Puls und Notizen. Puls und Körperdaten sind wohl Gesundheitsdaten (Rechtsrahmen 1 c), Schulterwert und Notizen sind es je nach Inhalt (Art. 4 Z 15 [Q15]). Ohne sie werden die Antworten zu „Wie viele Sätze hatte ich?“ – das zeigt die Auswertung schon.
2. **Drittland und Pflichten für Freunde-Konten.** Sobald andere Personen Konten haben, gilt vorsichtig angenommen die DSGVO (Rechtsrahmen 1 a). Dann müsste der Betreiber über Empfänger und die „Absicht …, die personenbezogenen Daten an ein Drittland … zu übermitteln“ informieren (Art. 13 Abs. 1 lit. e, f [Q15]) und für Gesundheitsdaten eine ausdrückliche Einwilligung einholen (Rechtsrahmen 1 c). Ob ein US-Anbieter dafür als Empfänger zulässig ist, wäre mit einer Fachperson zu klären (**unbelegt**, nicht recherchiert). Das Freunde-Konzept hält bereits fest: „Der geplante Chat … würde entschlüsselte Profildaten nach außen geben. Das widerspricht schon heute CLAUDE.md“ (`freunde-e2e.md` 11).
3. **E2E-Verschlüsselung.** Stufe 1 verschlüsselt `coach`, `profile`, `body_log`, `ex_notes`, `tips`; der Server soll sie nie im Klartext sehen (`freunde-e2e.md` 0). Ein Chat-Endpunkt bräuchte entweder Klartext am Server oder einen Client, der entschlüsselte Daten an den Server zur Weitergabe schickt. Beides hebt den Zweck auf.
4. **Fachaussagen ohne Beleg.** Antworten eines Sprachmodells über Training („schaffen alle Sätze 12 Wdh, schlägt die App den nächsten Schritt vor“) sind Fachaussagen. Die Projektregel verlangt für jede fachliche Regel eine geprüfte Quelle oder die Kennzeichnung (G)/(F). Für frei formulierte Antworten lässt sich das nicht sicherstellen; der Hinweis „Antworten können falsch sein“ ersetzt keine Prüfung.
5. **Offline zuerst und Secret.** Im Studio mit schlechtem Empfang geht es nicht (Musterbuch: „nur online“). Der Server braucht einen API-Schlüssel als Secret und verursacht laufende Kosten. Ohne Schlüssel wäre der Eintrag tot.
6. **Dublette.** Die Musterbuch-Fragen („Was lief diese Woche gut?“, „Welche Übung stagniert?“, „Wie viel Zone 2 im Monat?“) beantworten die Auswertung (Paket 3: Woche/Monat/Jahr, Wdh-Rekorde), der Tipp `stagnation` und #29 („Plan aktualisieren“ wertet Soll, Dauer, Stagnation, Tausch und Schulterwert aus). Eine zweite Oberfläche mit festen Antworten (X1b) wäre eine Dublette (G: eine Sache, ein Ort).

**Entscheidung:** verworfen, auch in der eingeschränkten Form (X1a, X1b). Wer seine Trainingsdaten selbst einer KI zeigen will, kann den vorhandenen CSV-Export nutzen; das ist eine Handlung außerhalb der App, die App bewirbt sie nicht (G). Das CSV enthält schon heute kein Trainingsprofil, keine Tipps und keine Pulsquelle (CLAUDE.md, `stats.test.js`).

**Folgen in Dokumenten (P56-1):**
- CLAUDE.md, Regeln „Gesundheitsdaten“, ergänzen: „Keine Anfragen an KI- oder Sprachmodell-Dienste mit Daten des Kontos (Chat aus Paket 5+6 verworfen, Konzept `docs/konzepte/extras-p56.md`).“
- Designkonzept 9 (Icons, „Neu für geplante Pakete“): `message-circle`/`send`/`bot` (Chat), `utensils` (Ernährung) und `bed` (Schlaf) streichen – keine dieser Flächen wird gebaut, „Energie und Eiweiß“ hat als Ebene-2-Bereich kein Icon; 12.2 „Paket 5+6“ neu: „Teilen (Sheet, Teilkarte Einheit/Bestwert); Energie und Eiweiß im Körper-Tab; Chat, Ernährungstagebuch und Schlaf-Logbuch verworfen, Programmgenerator erledigt durch Planvorschlag und Onboarding“; 13 Navigation: Zeile „Chat … kein sechster Tab“ streichen.
- Musterbuch `p-extras.html`: Abschnitt „Chat“ mit Badge „verworfen“ und Ein-Satz-Grund, Mockups entfernen.
- Backlog-Plan (nicht im Repo), „Braucht zwingend den Nutzer“: Punkt „API-Schlüssel für Claude-Abfrage (falls gebaut)“ entfällt.
- `freunde-e2e.md` 11 („braucht eine eigene Entscheidung“) ist damit entschieden: Verweis auf dieses Konzept.

### 3.2 Ernährung (X3, X3a, X3b)

#### Warum kein Tagebuch (X3, X3a)

- **Datenbasis:** Ein Tagebuch braucht Nährwerte je Lebensmittel. Möglich wären (a) eine externe Datenbank mit Suche bzw. Barcode – das ist eine externe Anfrage mit Daten, die etwas über die Person sagen (was sie isst, wann, IP-Adresse), und geht im Studio ohne Netz nicht; die Lizenzen der in Frage kommenden Datenbanken sind hier nicht geprüft (**unbelegt**); (b) eine mitgelieferte Datenbank – mehrere MB im App-Shell-Cache, Lizenz ebenfalls ungeprüft; (c) Handeintrag von kcal und Makros – die Person muss die Werte selbst nachschlagen. (c) ist mehrmals täglich Arbeit und widerspricht der Leitlinie „Einfach“ (UX).
- **Ziele:** Der Musterbuch-Ring „1.650 von 2.500 kcal“ braucht ein kcal-Ziel. Belegt ist nur der Tagesbedarf als Spanne (FAO, `energy.js`). Ein Ziel mit Defizit oder Überschuss (abnehmen, zunehmen) hat keine geprüfte Quelle; Einfach Z1 lässt das Ziel Gewicht bewusst nur das Ausdauer-Wochenziel heben (`ziele-steuerung.md`). Ziele für Kohlenhydrate und Fett haben keine geprüfte Quelle im Projekt.
- **Daten:** Ernährungsangaben wären weitere, wahrscheinlich gesundheitsnahe Daten (**unbelegt**), die das Freunde-Paket verschlüsseln müsste.

#### Was gebaut wird (X3b): „Energie und Eiweiß“

**Verhalten**
- Körper-Tab (`routes/koerper/+page.svelte`) in der Struktur nach Einfach 3.4 und Paket 4: als letzter Aufklapp-Bereich vor den Einträgen, nach „Weitere Werte“ (Einfach) und den Paket-4-Abschnitten „Aktivitäten“/„Fortschrittsfotos“: `Disclosure` **„Energie und Eiweiß“** (Ebene 2, zugeklappt; Zustand nicht gespeichert). Keine Eingabe, nichts wird gespeichert.
- Inhalt (höchstens 3 Kennzahl-Zeilen, Muster „Energie-Karte“/„Fakten-Zeile“ aus `daten.html`, Bereiche statt Einzelwerte):
  1. **Alltag ohne Training:** „2.250–2.460 kcal am Tag“ = `dailyNeed(profile)` (Schofield × PAL 1,40–1,53, FAO 2004; vorhanden, `lib/energy.js:128`). Dieselbe Funktion und derselbe Text wie die Tagesbedarf-Zeile in Einstellungen → „Über dich“ (Einfach 3.6); zwei Bildschirme, keine Dublette auf einem Bildschirm (Leitlinie 8).
  2. **Training und Aktivitäten:** „im Schnitt + 120–190 kcal am Tag (letzte 7 Tage)“ = Summe von `sessionEnergy(…).low/high` aller Einheiten (Aufruf wie in der Auswertung: `{ kind, duration_min: e.duration, cardio }` aus `buildEntries(cachedStatsData(), readOutbox(), catalog)`, also Cache `tl-stats` + Outbox, offline nutzbar) plus der aktiven kcal der Aktivitäten außerhalb aus Paket 4 (gleiche Rechnung, Compendium 2024; inkl. noch wartender aus deren Warteschlange) der letzten 7 Kalendertage (heute und 6 davor, Ortszeit) geteilt durch 7, gerundet auf 10 (G). Liefert eine Einheit `null` (kein Profil), entfällt die Zeile wie in der Auswertung. Ohne Einheiten und Aktivitäten in 7 Tagen: Zeile entfällt (Einfach 6). Begründung der Addition: die App rechnet schon heute „An Trainingstagen kommen die aktiven Trainings-kcal dazu“ (`einstellungen/+page.svelte:353`); das Wochenmittel ist (G).
  3. **Eiweiß:** „115–165 g am Tag“ = 1,4–2,0 g × aktuelles Gewicht, gerundet auf 5 g (G) [58]. Darunter in `--mute`: „Wer zum Krafttraining Eiweiß ergänzte, legte in Studien über etwa 1,6 g je kg hinaus nicht weiter an fettfreier Masse zu. Am besten über den Tag verteilt, etwa 20–40 g je Portion.“ [57][58].
  4. Fußzeile: „Gilt laut Quelle für die meisten gesunden, trainierenden Menschen. Bei einer Erkrankung oder einer verordneten Ernährung mit dem Behandlungsteam klären.“ (erster Satz [58], zweiter Satz (G), wie der Verweis aufs Behandlungsteam an anderen Stellen).
  5. Aufklapp-Bereich „Wie wird gerechnet?“ (Variante `info`) mit Formeln und Quellen über `CiteText` (Kurznamen statt Nummern), wie die bestehenden Erklärungen.
- **Aktuelles Gewicht:** neuester `body_log`-Eintrag mit kg, sonst `profile.weight_kg` (dieselbe Regel wie Einfach 4.2, Zeile „Gewicht“). Ohne Gewicht: statt Zeile 3 „Trag dein Gewicht ein, dann steht hier die Eiweißmenge.“ mit Textknopf zum Abschnitt „Eintragen“; fehlen Geschlecht, Geburtsjahr oder Gewicht im Körperprofil (alle drei braucht `bmr`, `lib/energy.js:20–24`), entfallen Zeile 1 und 2 mit dem Satz „Für die Rechnung braucht die App Geschlecht, Jahrgang und Gewicht.“ und dem Textknopf „Profil ausfüllen“ (Einstellungen → „Über dich“ nach Einfach E2; Leerzustand der Energie-Karte in `daten.html`).
- **BMI ≥ 30** (nur wenn Größe bekannt, `bmi()` aus `body.js`): Zeile 3 zeigt nur „1,4–2,0 g je kg Körpergewicht“ ohne Gramm-Summe, dazu neutral: „Bei einem BMI ab 30 rechnet die App hier nicht in Gramm, weil die Quelle dazu nichts sagt. Die passende Menge klärst du am besten mit einer Ernährungsfachkraft.“ Grund: Die Quelle sagt nichts zu Adipositas, die Hochrechnung auf das Gesamtgewicht wäre **unbelegt** (G, vorsichtig; Ton neutral wie Einfach E6). Unter 18 Jahren (Geburtsjahr bekannt): der ganze Bereich entfällt, weil `bmr` dort `null` liefert und [57] nur Erwachsene („healthy adults“) untersucht (G).
- Offline voll nutzbar (nur lokale Daten).

**Datenmodell / Migration:** keine. Neue reine Datei `lib/nutrition.js`:
- `PROTEIN_G_PER_KG = [1.4, 2.0]` [58], `PROTEIN_PLATEAU = 1.6` [57], `PROTEIN_PORTION_G = [20, 40]` [58]
- `currentWeight(log, profile)` – entschieden (Empfehlung): eine einzige Funktion in `lib/body.js` (Körperdaten gehören dorthin). Hat Einfach E5/E6 sie schon angelegt (dort „aktuelles Gewicht“ für Z1 und BMI-Automatik), nutzt P56-1 genau diese und legt keine zweite an.
- `proteinRange(kg, { bmi, age })` → `{ low, high }` in g (gerundet auf 5) bzw. `{ perKg: true }` bei BMI ≥ 30 bzw. `null`
- `activeKcalPerDay(entries, activities, profile, now, days = 7)` → `{ low, high } | null` über `sessionEnergy` und die kcal-Funktion der Aktivitäten aus P4-1
- `energyRef(profile, log, entries, activities, now)` fasst alles für die Seite zusammen.

**Oberfläche (Musterbuch):** Der Abschnitt „Ernährung“ in `p-extras.html` wird neu gezeichnet: kein Ring, keine Makrobalken, keine Einträge. Stattdessen die Körper-Seite mit aufgeklapptem „Energie und Eiweiß“ (Zeilen nach „Energie-Karte“/„Fakten-Zeile“ aus `daten.html`, Aufklapp-Bereich, Methoden-Liste und Quellenzeile aus `karten.html`, Erklärung „Wie wird gerechnet?“ wie im Körper-Tab), Zustände: vollständig, ohne Gewicht, ohne Profil, BMI ≥ 30, keine Einheiten in 7 Tagen. Kein Icon-Kachel-Titel (Ebene 2). Hell/dunkel, 390/360 px.

**Fachliche Regeln mit Beleg**

| Aussage in der App | Beleg (wörtlich) | Art |
|---|---|---|
| Eiweiß 1,4–2,0 g je kg und Tag | [58]: „an overall daily protein intake in the range of 1.4-2.0 g protein/kg body weight/day (g/kg/d) is sufficient for most exercising individuals“ | Leitlinie, Zusammenfassung geprüft |
| gilt für gesunde, trainierende Menschen | [58]: „intake of protein for healthy, exercising individuals“ | wie oben |
| etwa 20–40 g je Portion | [58]: „Recommendations regarding the optimal protein intake per serving for athletes to maximize MPS are mixed … General recommendations are 0.25 g of a high-quality protein per kg of body weight, or an absolute dose of 20-40 g.“ („etwa“, weil die Quelle die Lage „mixed“ nennt) | wie oben |
| über den Tag verteilt | [58]: „These protein doses should ideally be evenly distributed, every 3-4 h, across the day.“ | wie oben |
| mit Eiweiß-Ergänzung über etwa 1,6 g/kg kein weiterer Zuwachs an fettfreier Masse | [57]: „With protein supplementation, protein intakes at amounts greater than ~1.6 g/kg/day do not further contribute RET-induced gains in FFM“ (FFM = fettfreie Masse, nicht gleich Muskel; Population „healthy adults“, Krafttraining ≥ 6 Wochen) | Meta-Analyse, Zusammenfassung geprüft |
| Alltag ohne Training, Trainings-kcal | FAO/WHO/UNU 2004 Tab. 5.1–5.3, Compendium 2024 (vorhanden in `energy.js`, am Original geprüft laut CLAUDE.md) | Leitlinie |
| Rundung auf 5 g bzw. 10 kcal, 7-Tage-Mittel, Aktivitäten außerhalb mitgezählt, BMI-Grenze 30 für die Gramm-Angabe, ab 18 Jahren, Verweis aufs Behandlungsteam | – | (G) |

Bewusst **nicht** übernommen: höhere Mengen in Diätphasen (2,3–3,1 g/kg) und über 3,0 g/kg aus [58] – die App gibt keine Diätberatung (G); Leucin-Mengen und Casein vor dem Schlafen aus [58] – zu speziell für die Zielgruppe (G); jede Aussage zu Kohlenhydraten und Fett (keine geprüfte Quelle).

### 3.3 Schlaf (X6, X6a, X6b)

**Warum kein Logbuch:** Das Musterbuch selbst schreibt „Von Hand, ohne Bewertung. Die App zieht daraus keine Schlüsse.“ Eine Eingabe ohne Funktion widerspricht der Datenminimierung (das Paket-3-Konzept verwirft aus demselben Grund das Feld „Grund der Pause“, `auswertung-p3.md` B7a) und der Leitlinie „Einfach“. Die einzige konkrete Schwelle („mindestens 7 Stunden“) ist unbelegt [60]. Die belegte Aussage [59] nennt keine Schwelle, die man an einem Logbuch messen könnte. Wer Schlaf erfassen will, hat dafür die Systemfunktionen des Telefons; die App liest Schlaf nicht aus Apple Health (keine neue Leseberechtigung, (G)).

**Was gebaut wird (X6a):** Im „Warum?“ (`WhySheet.svelte`, Feld `data.note`) zweier bestehender Tipps steht ein zusätzlicher Satz, wenn eine betroffene Übung mehrgelenkig ist:
- **`fatigue`** (`lib/tips.js:405`): wenn mindestens eine Übung aus `declines(...)` ein Muster aus `MULTI_JOINT` hat (`lib/exercises.js:186`).
- **`stagnation`** (`lib/tips.js:432`): wenn die Übung ein Muster aus `MULTI_JOINT` hat.
- Text (in `data.note`, ohne Nummer): „Was die App nicht sieht: Mehrere kurze Nächte hintereinander können die Kraft bei Mehrgelenksübungen senken.“ Quelle [59] erscheint dann in der Quellenliste des Sheets. `data.note` ist ein einzelner Text, den `WhySheet.svelte` unter „Was die App sieht“ zeigt: Bei `fatigue` wird der Satz an die bestehende Notiz („Die Schwellen … sind eine Setzung der App.“) mit Leerzeichen angehängt, `stagnation` hat heute keine Notiz und bekommt nur diesen Satz.
- Technik: `when()` darf zusätzlich `sources: [59]` liefern. Heute übernimmt `pickTips` nur die festen Quellen (`lib/tips.js:561`: `sources: tip.sources`); neu: `sources: [...new Set([...tip.sources, ...(r.sources || [])])]`. Kein neuer Tipp, keine neue Bedingung, keine Änderung an Auslösern, Cooldown oder `users.tips`.

**Beleg:** [59] „Sleep deprivation had little effect on muscle strength during resistance exercise. In contrast, consecutive nights of sleep restriction could reduce the force output of multi-joint, but not single-joint movements.“ Studienqualität laut Zusammenfassung „‚moderate‘ or ‚weak‘“; deshalb nur im „Warum?“ und als „können“, nicht als Tipp-Text (G). Die Bedingung „nur Mehrgelenksübung“ folgt direkt aus „multi-joint, but not single-joint“; die Zuordnung der Muster zu „mehrgelenkig“ (`MULTI_JOINT`) ist die bestehende Setzung (G). Bewusst **nicht** übernommen wird „eine einzelne Nacht kaum“ (so verkürzt im Trainer-Bericht 4.6): „Sleep deprivation“ meint in der Quelle „no sleep“, also eine durchwachte Nacht, nicht eine kurze; die Verkürzung wäre unbelegt.

**Nicht gebaut (X6b):** kein Tipp „7 h“, keine Ziellinie, keine Frage nach dem Schlaf. `sources.test.js` prüft weiter, dass 60 nirgends verwendet wird.

### 3.4 Teilen (X4)

**Verhalten**
- **Einstiege:**
  - **Zusammenfassung** nach dem Speichern (`lib/SessionSummary.svelte`): Knopf „Teilen“ (Outline, Lucide `share-2`, 44 px) in der Kopfzeile neben dem Titel; „Fertig“ bleibt die einzige Primäraktion (Einfach 1).
  - **Bearbeiten** einer Einheit (`routes/einheiten/bearbeiten/+page.svelte`, `?id=` und `?pending=`, nicht `?neu`): Textknopf „Als Bild teilen“ unten über der Gefahrenzone „Einheit löschen“ (Zeile 565). Geteilt wird der **gespeicherte** Stand; bei ungespeicherten Änderungen ist der Knopf gesperrt mit Hinweis „Erst speichern“ (G, damit Bild und Daten übereinstimmen).
- **Sheet „Teilen“** (`lib/ShareSheet.svelte` über `BottomSheet`, Titel „Teilen“):
  1. **Vorschau** oben (das fertige PNG als `<img>`, 4 : 5, Breite des Sheets; `alt` = alle Texte der Karte in Lesereihenfolge).
  2. **Segment** „Einheit | Bestwert“ (R2 `Segment`), nur wenn die Einheit mindestens einen Bestwert der Art `kg`, `reps` oder `time` hat („Zum ersten Mal“ zählt nicht). Bei mehreren Bestwerten darunter Chips je Übung (R2 `Chip`), Vorauswahl der erste in Planreihenfolge.
  3. **Schalter** (nur Kartenart „Einheit“, R2 `SettingRow` mit Switch): „Routinenname“ (Vorgabe an), „Dauer und Sätze“ (an), „Zone 2“ (an, nur wenn > 0), „Bestwert“ (an, nur wenn vorhanden). Datum und Art („Krafttag“/„Ausdauertag“) stehen immer auf der Karte (G).
  4. Satz in `--mute`: „Ohne Puls, Körperdaten und Profil. Das Bild entsteht auf diesem Gerät.“
  5. Fußzeile fest unten: Primärknopf „Als Bild teilen“ (öffnet das System-Teilen). Fallback siehe unten.
- **Teilen:** Beim Öffnen und nach jeder Änderung (150 ms entprellt, (G)) zeichnet die App die Karte neu und hält das Ergebnis als `File` (`trainingslog-einheit-2026-12-04.png` bzw. `trainingslog-bestwert-2026-12-04.png`, ohne Namen). Der Knopf ruft `navigator.share({ files: [file] })` **ohne** vorheriges `await` auf, damit die Nutzeraktivierung erhalten bleibt (F; dass Safari sie nach längerem Warten verliert, ist **unbelegt**, die Datei wird deshalb vorher erzeugt). `AbortError` (abgebrochen) bleibt still; andere Fehler zeigen `Message` „Teilen hat nicht geklappt.“ mit Textknopf „Bild sichern“.
- **Verfügbarkeit (entschieden, Empfehlung):** Laufzeitprüfung `navigator.canShare?.({ files: [file] })`.
  - ja → „Als Bild teilen“.
  - nein, aber Download möglich (Browser außerhalb der App) → Primärknopf heißt „Bild sichern“ (Lucide `download`, `<a download>` mit Object-URL).
  - nein und in der iPhone-App (`isNative()`) → das eigene Plugin `ShareFile` aus dem Freunde-Paket (F4, Swift, `UIActivityViewController`, ohne Abhängigkeit), sofern `Capacitor.isPluginAvailable('ShareFile')`. Das Freunde-Paket baut es nur, wenn sein Gerätetest F0 zeigt, dass Blob-Download bzw. Web Share in WKWebView fehlen; P56 kommt nach Freunde und übernimmt dessen Ergebnis. Gibt es weder `canShare` noch `ShareFile`, werden die Einstiege nicht angezeigt (ein Download ins WKWebView landet nirgends). Damit funktioniert die App in jedem Ausgang von F0. Keine neue Abhängigkeit (`@capacitor/share` bräuchte zusätzlich `@capacitor/filesystem`, (G)).
  - Die Ausgabe einer Datei (teilen bzw. sichern) läuft über **eine** gemeinsame Hilfsfunktion, die schon Freunde-Export (F4) und Fotos „Sichern“ (P4-6) brauchen; liegt sie bei P56-2 schon vor, wird sie genutzt, sonst legt P56-2 sie in `lib/fileOut.js` an und stellt die beiden anderen Aufrufer darauf um (G: eine Sache, eine Stelle).
- **Offline:** voll nutzbar (lokales Zeichnen, System-Teilen braucht kein Netz).

**Kartenaufbau (1080 × 1350 px, Hochformat 4 : 5)**
- Hintergrund `--background`, Fläche `--card`, Text `--foreground`/`--muted-foreground`, Akzent `--primary` des aktuellen Themes und Modus inkl. eigener Farben (Musterbuch: „Hintergrund und Akzent des aktuellen Themes“); nur Farbpaare, die die `themeColor`-Matrix schon prüft (R1). Schrift: Überschriften `--font-heading` (R2: Studio Archivo, sonst laut Theme), Text `--font-sans`; vor dem Zeichnen `document.fonts.load(...)` für beide, damit nicht die Systemschrift erscheint (Schriften liegen lokal, kein Netz nötig).
- Oben links Bildmarke einfarbig in `--primary` (R6, `a-einfarbig.svg`; auf der Karte deutlich über 24 px, deshalb das volle Zeichen und nicht die kleine Variante `a-klein-*`, Designkonzept 2.1). Kein Personenname (Musterbuch).
- **Einheit:** Datum („Fr., 4. 12. 2026“), Art (KindIcon-Form als Kreis mit Lucide-Pfad `dumbbell`/`heart-pulse`), Routinenname (höchstens 2 Zeilen, dann „…“), Kennzahlen groß: „45 min“, „12 Sätze“, „20 min Zone 2“; optional Zeile „Neuer Bestwert: Bankdrücken 80 kg × 8“ mit `trophy` in `--record-ink` (Icon auf Fläche, Designkonzept 9; Fakten-Zeile in `daten.html`).
- **Bestwert:** Datum, „Neuer Bestwert“, Übungsname (höchstens 2 Zeilen), Wert groß („80 kg × 8“), darunter „vorher 77,5 kg“. Texte nach Rekordart (`type` `kg`/`reps`/`time` aus `findRecords`) und Erfassungsart: Gewicht × Wdh „80 kg × 8“, vorher „vorher 77,5 kg“ bzw. bei mehr Wdh am selben Gewicht „vorher 8 Wdh“; Gegengewicht „8 Wdh mit 20 kg Unterstützung“, vorher „vorher 25 kg Unterstützung“; Eigengewicht „16 Wdh“, „vorher 14“; Zeit „50 s“ (mit „mit 5 kg“), „vorher 45 s“. Die bestehenden `recordText`/`recordValue` (`lib/summary.js`) unterscheiden Gegengewicht nicht; `shareCard.js` ergänzt das mit der Erfassungsart (gleiches Format, Test).
- **Sätze:** nur Arbeitssätze (`isWork`), ohne „/geplant“ (G: „12 von 16“ auf einem geteilten Bild wirkt wie eine Bewertung).
- **Nie auf der Karte** (auch nicht über Schalter): Puls (Ø, Max, Zonen, Quelle), aktive kcal (aus Körpergewicht rückrechenbar), Schulterwert, Anstrengung (Session-RPE), RIR/Versagen, Gewicht und Körperdaten, Trainingsprofil, Einschränkungen, Meiden-/Klären-Hinweise, Tipps, Notizen (Einheit und Übung), Kürzung „Gekürzt auf …“, E-Mail/Name des Kontos, Uhrzeit (G: Datum reicht, Uhrzeit verrät Gewohnheiten).
- Farben: Canvas braucht Farben, die `fillStyle` sicher versteht. Die Tokens sind oklch; `shareCard.js` liest die berechneten Werte der CSS-Variablen und wandelt sie mit der Farb-Engine aus R5 (`lib/color.js`, OKLCH → sRGB) in `rgb(...)`. Keine Hex-Werte im Code (Regel „keine Hex-Werte“, `themeColor.test.js`).

**Datenmodell / Migration:** keine. Nichts wird gespeichert oder an den Server geschickt.

**Dateien**
- `lib/shareCard.js` (rein bis auf das Zeichnen): `shareContent(kind, data, options)` → Liste von Textzeilen und Blöcken mit Rolle (nur erlaubte Felder, Whitelist), `fileName(kind, date)`, `altText(content)`, `layout(content, metrics)` (Zeilenumbruch, Ellipse) und `drawCard(ctx, layout, theme)`.
- `lib/ShareSheet.svelte` (Sheet, Zustand nur in der Komponente; Zeichnen in `$effect`, Object-URLs in der Aufräumfunktion freigeben; kein Schreiben in `$state` während des Renderns).
- Daten:
  - Zusammenfassung: aus `readSummary()` (`lib/summary.js`; `name`, `kind`, `started`, `duration_min`, `sets`, `zone2`, `records` mit `name`). Die Erfassungsart je Rekord wird beim Speichern in `saveSummary` mitgegeben (`tracking`, additiv; Aufruf `routes/einheit/+page.svelte:860–873`, `records` in Zeile 871, dort steht `trackingByKey` schon bereit).
  - Bearbeiten: aus dem gespeicherten Stand der Einheit (Server bzw. Outbox) über `buildEntries`; Bestwerte über `findRecords(sätze, verlauf_vor_dem_start, trackingOf)` mit dem Verlauf aller Einheiten, die **vor** dieser begonnen haben (Auswertungs-Cache + Outbox), wie „Vorwerte richten sich nach dem Datum der Einheit“. Neue reine Funktion `recordsAt(entry, entries, trackingOf)` in `lib/records.js`.

**Oberfläche (Musterbuch):** Abschnitt „Teilen“ in `p-extras.html` anpassen: Schalter „Puls“ entfernen, Schalter „Routinenname“ ergänzen, Segment „Einheit | Bestwert“ mit Chips (`auswahl.html`), Fallback „Bild sichern“, Zustand „Erst speichern“ (Bearbeiten), Teilkarten für Studio/Puls/Klar je hell/dunkel (nach R4), lange Namen (2 Zeilen + Ellipse, break-ui), 360 px. Sheet-Aufbau nach `p-einheit.html`/`feedback.html` (Message), Knöpfe nach `buttons.html`.

**Fachliche Regeln:** keine (reine Darstellung vorhandener Werte). Bestwert-Logik unverändert aus `records.js`.

---

## 4 Datenschutz

- **Chat:** verworfen; damit keine Übermittlung an KI-Dienste. Neue Regel in CLAUDE.md (3.1).
- **Energie und Eiweiß:** liest `profile`, `body_log`, die Einheiten und die Aktivitäten (Paket 4) nur im Client; speichert nichts, schickt nichts. Nicht im CSV, nicht in Apple Health, nicht in Mitteilungen. Unter E2E (Freunde) funktioniert es nur entsperrt bzw. mit lokalen Daten – wie Körper-Tab und Pulszonen heute (e2e-konzept 4). Ohne Einwilligung zu Körperdaten (Einfach E7 bzw. Freunde F6) gibt es kein Profil und kein Gewicht; der Bereich zeigt dann die Leerzustände.
- **Schlaf:** keine Erfassung. Der Satz im „Warum?“ nutzt nur Trainingsdaten (Muster der Übung). Tipps gehen weiterhin nie in Mitteilungen (Tests `push.test.js`, `localNotify.test.js` bleiben grün).
- **Teilen:**
  - Das Bild entsteht im Gerät (Canvas). Es verlässt das Gerät nur durch die Handlung der Person im System-Teilen. Kein Upload, kein Server-Endpunkt, keine Analyse.
  - Inhalt per **Whitelist** (`shareContent`): Datum, Art, optional Routinenname, Dauer, Zahl der Arbeitssätze, Zone-2-Minuten, ein Bestwert (Übungsname, Wert, vorher). Alles andere ist ausgeschlossen, auch wenn es im Eingabeobjekt steht (Unit-Test mit „vergifteten“ Feldern: `hr`, `kcal`, `shoulder`, `rpe`, `note`, `profile`, `coach`, `weight`).
  - Routinen- und Übungsnamen sind Freitext und könnten etwas Persönliches enthalten; die Vorschau zeigt genau das Bild, der Routinenname ist abschaltbar (G).
  - PNG aus `canvas.toBlob` enthält keine Ortsdaten oder Kameradaten (**unbelegt** für alle Browser, aber es gibt keine Quelle für solche Daten im Canvas).
  - Dateiname ohne Kontoname.
- **Keine neuen Kontofelder**, keine `tl-*`-Daten, keine Änderung an `account.js`/`DEVICE_KEYS`.

---

## 5 Alte Clients

- Keine Migration, keine neuen Felder in DB, Outbox oder `tl-live`. Alte iPhone-App und alte PWA-Stände merken nichts.
- `tl-last-summary` bekommt je Rekord das Feld `tracking` (additiv). Eine Zusammenfassung eines älteren Stands ohne `tracking` gilt als Gewicht × Wdh (wie `recordText` heute rechnet); die Teilkarte zeigt dann den Text wie bisher.
- Tipps `fatigue`/`stagnation`: gleiche IDs, gleiche Zustände in `users.tips.seen`; alte Clients zeigen das „Warum?“ ohne den Schlaf-Satz.
- iPhone-App: Web-Build und Plugin `ShareFile` kommen im selben App-Build; die Laufzeitprüfung (`isPluginAvailable`) deckt trotzdem einen Build ohne Plugin ab (Einstiege ausgeblendet).

---

## 6 Entscheidungen

| # | Frage | Entscheidung | Grund |
|---|---|---|---|
| E1 | Chat über die Claude-API bauen? | **Nein**, verworfen – entschieden (Empfehlung) | 3.1 Punkte 1–6; jeder einzelne reicht |
| E2 | Eingeschränkter Chat nur mit Trainingswerten, ohne Profil? | **Nein** – entschieden (Empfehlung) | Freitext der Frage nicht filterbar; Fachaussagen unbelegt; Drittland; E2E |
| E3 | Lokale „Fragen mit festen Antworten“ als Ersatz? | **Nein** – entschieden (Empfehlung) | Dublette zu Auswertung, Tipps, #29 |
| E4 | Hinweis in der App „CSV kann man einer KI geben“? | **Nein** (G) | Die App wirbt nicht für Datenweitergabe; der Export bleibt wie er ist |
| E5 | Theme in #27 eigenständig? | **Erledigt durch** R1/R3/R4/R5 | im Redesign vollständig geplant, R1 gebaut |
| E6 | Programmgenerator eigenständig? | **Erledigt durch** PR #39, Einfach E7, #29 | Trainer-Bericht 7.7; Onboarding-Assistent entspricht dem Musterbuch-Assistenten |
| E7 | Ernährungstagebuch mit Datenbank oder Handeintrag? | **Nein** – entschieden (Empfehlung) | keine Datenbasis ohne externe Anfragen, Ziele unbelegt, Aufwand gegen „Einfach“ |
| E8 | Belegte Referenzwerte „Energie und Eiweiß“? | **Ja**, im Körper-Tab als Aufklapp-Bereich – entschieden (Empfehlung) | [57][58] geprüft, FAO/Compendium vorhanden; Trainer-Bericht 4.6: Protein „Gehört eher in ein Ernährungs-Paket.“ |
| E9 | kcal-Ziel bei Zielgewicht (Defizit/Überschuss)? | **Nein** – entschieden (Empfehlung) | keine geprüfte Quelle; Einfach Z1 regelt das Ziel Gewicht nur über Ausdauer |
| E10 | Eiweiß in Gramm bei BMI ≥ 30? | **Nur g/kg** plus neutraler Verweis auf Ernährungsfachkraft – entschieden (Empfehlung, G) | Quelle ohne Aussage zu Adipositas; Hochrechnung unbelegt |
| E11 | Eiweiß-Tipp (z. B. „zu wenig Eiweiß“)? | **Nein** – entschieden (Empfehlung) | die App kennt die Zufuhr nicht; ein Tipp ohne Daten widerspricht `minData` |
| E12 | Schlaf-Logbuch? | **Nein** – entschieden (Empfehlung) | ohne Funktion, Datenminimierung, [60] unbelegt |
| E13 | Schlaf aus Apple Health lesen? | **Nein** – entschieden (Empfehlung, G) | neue Leseberechtigung für Gesundheitsdaten ohne belegte Auswertung |
| E14 | Schlaf-Satz [59] wo? | Nur im „Warum?“ von `fatigue` und `stagnation`, nur bei Mehrgelenksübung; **nicht** in #29 S18/S19 – entschieden (Empfehlung) | Quelle „multi-joint, but not single-joint“; Studienqualität schwach → nicht im Tipp-Text; #29 schlägt Planänderungen vor, die Tipps decken dieselben Auslöser (`sinceBest`, `declines`) schon ab (G: eine Stelle) |
| E15 | Puls auf der Teilkarte (als Schalter)? | **Nein**, ganz weg – entschieden (Empfehlung) | wahrscheinlich Gesundheitsdatum (Rechtsrahmen 1 c); Musterbuch-Leitsatz „ohne Gesundheitsdaten nach außen“ |
| E16 | kcal, Anstrengung, Uhrzeit, „Sätze x/y“ auf der Karte? | **Nein** (G) | kcal rückrechenbar auf Gewicht; Anstrengung subjektiv; Uhrzeit verrät Gewohnheiten; „x/y“ wirkt wertend |
| E17 | Routinenname auf der Karte? | **Ja, abschaltbar**, Vorgabe an (G) | Freitext; Vorschau zeigt alles |
| E18 | Einstiege? | Zusammenfassung und Bearbeiten, **nicht** die Einheiten-Liste – entschieden (Empfehlung, G) | Einfach-Leitlinie 1 und vereinfachte Listenzeile (Einfach 3.3), siehe X4b |
| E19 | Ohne Web Share API für Dateien? | Browser: „Bild sichern“; App: Plugin `ShareFile` aus Freunde F4, falls F0 es nötig machte, sonst Einstiege ausgeblendet; keine neue Abhängigkeit – entschieden (Empfehlung) | App funktioniert in jedem Ausgang von F0; `@capacitor/share` + `filesystem` wären zwei neue Abhängigkeiten |
| E20 | Kartenarten? | Einheit und Bestwert; keine Serie/Meilenstein (G) | Musterbuch-Fälle gedeckt; Paket 3 feiert in der App |
| E21 | Teilen bei ungespeicherten Änderungen in Bearbeiten? | gesperrt mit „Erst speichern“ (G) | Bild = gespeicherter Stand |
| E22 | Icon | Lucide `share-2` (Designkonzept 9), Fallback `download`; P56-2 stellt bestehende Teilen-/Sichern-Knöpfe aus P4-6 und Freunde (dort `share` genannt) auf `share-2` um – entschieden (Empfehlung) | feste Icon-Bedeutungen, ein Icon je Bedeutung |
| E23 | Tagesbedarf zusätzlich zur Zeile in Einstellungen → „Über dich“? | **Ja**, gleiche Funktion und gleicher Text – entschieden (Empfehlung) | im Körper-Tab steht er neben Eiweiß und Trainings-kcal im Zusammenhang; Leitlinie 8 verbietet Dubletten nur auf einem Bildschirm |
| E24 | Aktivitäten außerhalb (Paket 4) in der kcal-Zeile? | **Ja** – entschieden (Empfehlung, G) | ebenfalls aktive kcal nach Compendium 2024; Paket 4 ist vor P56 gemergt (Backlog) |
| E25 | Reihenfolge gegenüber Paket 3 | P56 nach P3 und P4, kein Vorziehen von P56-1 – entschieden (Empfehlung) | P3-5 und P56-1 ändern beide `tips.js`/`pickTips`; Backlog-Reihenfolge #25 → #26 → #27, wie im P3-Konzept angenommen |

---

## 7 PR-Schnitte, Tests, Risiken, Abhängigkeiten

### P56-1 „Erholung und Ernährung“ und Abschluss von #27 (Größe S)

**Inhalt**
- `lib/nutrition.js` (3.2), `currentWeight` in `lib/body.js` (falls nicht schon aus Einfach vorhanden) und Aufklapp-Bereich „Energie und Eiweiß“ im Körper-Tab.
- Tipps `fatigue`/`stagnation`: Schlaf-Satz mit [59] bei Mehrgelenksübungen; `pickTips` führt `r.sources` zusammen.
- Doku: dieses Konzept anonymisiert nach `docs/konzepte/extras-p56.md`; CLAUDE.md (Struktur: `nutrition.js`; Fachliches: „Energie und Eiweiß“ mit Quellen, Chat/Tagebuch/Schlaf-Logbuch verworfen; Regel „keine Anfragen an KI-Dienste mit Kontodaten“; Tipps-Absatz „Nicht eingebaut: Schlaf (Quelle unbelegt), Protein (Ernährungs-Paket)“ ersetzen durch „Schlaf-Tipp ‚7 h‘ nicht (unbelegt [60]); Schlaf nur als belegter Satz im ‚Warum?‘ [59]; Eiweiß als Referenzwert im Körper-Tab, kein Eiweiß-Tipp“); Designkonzept 9/12.2/13 (3.1); Musterbuch `p-extras.html` (Chat und Schlaf als verworfen, Programmgenerator „erledigt durch Planvorschlag und Onboarding“, Ernährung neu gezeichnet); Backlog-Plan, nicht im Repo (API-Schlüssel entfällt); `docs/protokoll.md`.

**Tests**
- Unit `nutrition.test.js`: Spanne 1,4–2,0 × Gewicht, Rundung auf 5 g; Gewicht aus neuestem `body_log`-Eintrag vor Profil; ohne Gewicht `null`; BMI ≥ 30 → nur g/kg; unter 18 → `null`; kcal-Mittel über 7 Kalendertage inkl. Outbox und Aktivitäten außerhalb, eine Einheit ohne Profil → `null`, ohne Einheiten und Aktivitäten `null`; Zeitzone Europe/Vienna für die 7-Tage-Grenze (Einheit 6 Tage zurück zählt, 7 nicht).
- Unit `body.test.js`: `currentWeight` (neuester Eintrag mit kg, Einträge nur mit Taille übersprungen, sonst Profil, sonst `null`).
- Unit `tips.test.js`: `fatigue` mit Rückgang an Beinpresse (Muster `knie`) → Notiz = bestehender Satz + Schlaf-Satz und Quelle 59; Rückgang nur an eingelenkigen Übungen (Bizeps-Curl, Beinstrecker; `fatigue` braucht ≥ 2) → bestehende Notiz unverändert, ohne 59; `stagnation` an mehrgelenkiger vs. eingelenkiger Übung; `sources` ohne Doppelte; Auslöser unverändert (bestehende Fälle grün).
- Unit `sources.test.js`: 60 nie verwendet; 57, 58, 59 jetzt verwendet, auch die dynamisch aus `when()` gelieferten Quellen stehen in `SOURCES`; Nummern nie nackt in Texten (bestehende Prüfung).
- Unit Datenschutz: `stats.test.js`/`health.test.js`/`push.test.js`/`localNotify.test.js` unverändert grün (kein Eiweiß, kein Schlaf in CSV, Health, Mitteilungen).
- E2E `koerper.spec.js` (Zeitzone Europe/Vienna): Aufklappen zeigt Tagesbedarf, Training und Aktivitäten, Eiweiß; Zustände ohne Gewicht (Knopf springt zu „Eintragen“), ohne Profil (Knopf „Profil ausfüllen“), BMI ≥ 30, ohne Einheiten; offline; `ui.spec.js` (Touch ≥ 44 px, kein horizontaler Scroll) bei 390 und 360 px, hell/dunkel; `ersterblick.spec.js` (Einfach) bleibt grün, weil der Bereich zugeklappt auf Ebene 2 liegt.
- `whitespace.test.js` für geänderte Komponenten.

**Risiken:** Der Körper-Tab ist bis dahin durch Einfach (3.4, E3/E9) und Paket 4 (Aktivitäten, Zwischenziele, Fotos-Link) umgebaut → den Bereich in diese Struktur einhängen, nicht davor. Zahlenwand auf Ebene 2 vermeiden: höchstens 3 Kennzahl-Zeilen, Herleitung in „Wie wird gerechnet?“. Formulierung zu Eiweiß darf nicht wie eine Diätanweisung klingen (Review der Texte gegen die Zitate). Merge-Konflikte in `tips.js` mit #29 (ändert `shoulder_rise`, `plan_review`, Link von `soll_missed`) und P3-5 (entfernt `streak`): P56-1 kommt nach beiden und ändert nur `fatigue`, `stagnation` und eine Zeile in `pickTips`.

**Abhängigkeiten:** Einfach (Körper-Tab-Struktur 3.4, „aktuelles Gewicht“ aus E5/E6, Unterseite „Über dich“ aus E2), R2 (`SettingRow`, `SectionTitle`), Paket 4 (Körper-Tab-Struktur, kcal der Aktivitäten außerhalb, P4-1), #29 und Paket 3 (vorher gemergt, siehe Risiken; #29 S18 nutzt `sinceBest` nur lesend).

### P56-2 „Teilen“ (Größe M)

**Inhalt:** `lib/shareCard.js`, `lib/ShareSheet.svelte`, `recordsAt` in `lib/records.js`, `tracking` in `saveSummary`, Einstiege in `SessionSummary.svelte` und Bearbeiten, Ausgabe über die gemeinsame Datei-Hilfsfunktion (Freunde F4/P4-6, sonst neu `lib/fileOut.js`) inkl. Plugin `ShareFile`, falls vorhanden; Icons der bestehenden Teilen-/Sichern-Knöpfe auf `share-2` (E22); Musterbuch-Abschnitt „Teilen“ angepasst; CLAUDE.md (Struktur, Fachliches „Teilen“ mit Whitelist und Ausschlüssen); `docs/protokoll.md`.

**Tests**
- Unit `shareCard.test.js`:
  - Whitelist: Eingabe mit `hr`, `kcal`, `shoulder`, `rpe`, `note`, `weight`, `profile`, `coach`, `budget` → keiner dieser Werte (auch nicht als Zahl) in Zeilen, `altText` oder Dateiname.
  - Schalter: Routinenname aus → Name fehlt; Zone 2 = 0 → Zeile fehlt; ohne Bestwert kein Segment.
  - Texte je Erfassungsart inkl. Gegengewicht „mit 20 kg Unterstützung“, Zeit „50 s mit 5 kg“, Eigengewicht; „Zum ersten Mal“ nie als Bestwert.
  - Umbruch: Name mit 80 Zeichen → 2 Zeilen + „…“; ein Wort ohne Leerzeichen (break-ui).
  - Dateiname `trainingslog-einheit-YYYY-MM-DD.png` in Europe/Vienna; Datum ohne Uhrzeit.
- Unit `records.test.js`: `recordsAt` vergleicht nur mit Einheiten, die **vor** dieser begonnen haben, unabhängig vom Anlagezeitpunkt (eine später nachgetragene Einheit mit früherem Start zählt als „vorher“; eine Einheit mit späterem Start nie, auch wenn sie früher gespeichert wurde); die Einheit selbst nie; nur Arbeitssätze.
- Unit `summary.test.js`: `tracking` je Rekord; alte Zusammenfassung ohne `tracking` → Gewicht × Wdh.
- Unit `themeColor.test.js`: `shareCard.js` und `ShareSheet.svelte` ohne Hex-Werte.
- E2E `share.spec.js` (Zeitzone Europe/Vienna, gemockte API):
  - `navigator.canShare`/`share` per Init-Skript ersetzt, gefangene `File` prüfen: `type image/png`, 1080 × 1350 (über `createImageBitmap`), Name.
  - Zusammenfassung → Teilen → Segment Bestwert → Chips; Schalter ändern die Vorschau (`alt`).
  - Ohne `canShare`: Knopf „Bild sichern“ löst Download aus (Playwright `download`).
  - `window.Capacitor` simuliert, kein `canShare`, Plugin `ShareFile` gemockt: Einstieg sichtbar, Plugin bekommt PNG und Dateinamen; ohne Plugin: keine Einstiege.
  - Bearbeiten mit Änderung: Knopf gesperrt, nach Speichern aktiv; `?pending=` funktioniert offline.
  - `AbortError` → keine Meldung; anderer Fehler → Meldung mit „Bild sichern“.
  - 390/360 px, hell/dunkel, Touch-Ziele, Sheet schließt per Escape/Ziehen, keine gestapelten Sheets.
- `whitespace.test.js` für die neuen Komponenten.

**Risiken**
- Web Share API mit Dateien in WKWebView (App) ist heute **unbelegt**; das klärt der Gerätetest F0 des Freunde-Pakets vor P56. Fällt er negativ aus, nutzt P56-2 `ShareFile`; wird auch das Plugin nicht gebaut, gibt es Teilen nur in der Web-App. Der Code bleibt in jedem Fall korrekt (Laufzeitprüfung).
- Nutzeraktivierung in Safari bei asynchronem Erzeugen → Datei vorher erzeugen (F).
- Canvas und Webfonts: ohne `document.fonts.load` zeichnet der Browser mit Ersatzschrift → vor dem Zeichnen laden, E2E vergleicht nicht pixelgenau, prüft nur Größe und Typ.
- oklch-Farben im Canvas → Umrechnung über R5-Engine; vor R5 nicht mergen.
- Speicher: PNG 1080 × 1350 etwa 0,3–1 MB (**unbelegt**, hängt vom Inhalt ab); Object-URLs freigeben.

**Abhängigkeiten:** R2 (`Segment`, `Chip`, `SettingRow`, `Message`), R4 (Themes für Kartenfarben), R5 (`lib/color.js`), R6 (Bildmarke `a-einfarbig.svg`), Einfach (Layout von Zusammenfassung und Bearbeiten), Freunde-Paket (F0 Ergebnis Web Share in WKWebView, F4 Plugin `ShareFile` und Datei-Hilfsfunktion; Freunde sehen nichts voneinander, es gibt **kein** Teilen zwischen Konten – die Teilkarte geht nur über das System-Teilen der Person), Paket 4 (P4-6 „Sichern“ nutzt dieselbe Datei-Hilfsfunktion). Paket 3 unabhängig (Meilensteine ohne Teilkarte, E20).

### Reihenfolge

Entschieden (Empfehlung, E25): Backlog-Reihenfolge, beide Schnitte als Letztes des Rest-Backlogs nach Paket 3 und Paket 4: **P56-1 → P56-2**. P56-1 braucht Einfach, R2, #29, P3 und P4; P56-2 zusätzlich R4–R6 und Freunde (F0, F4). P56-1 wird nicht vorgezogen, weil P3-5 und #29 dieselbe Datei `tips.js` ändern.

---

## 8 Nutzerhandlungen

Keine zwingenden. Der Chat ist verworfen, deshalb entfällt der API-Schlüssel. Teilen arbeitet mit Laufzeitprüfung und braucht keinen eigenen Gerätetest, damit die App funktioniert; ob die iPhone-App Bilder teilt, entscheidet der Gerätetest F0 des Freunde-Pakets (dort beschrieben), der ohnehin vor P56 läuft.

---

## 9 Gegenprüfung (4. 12. 2026)

Geprüft gegen Code (`claude/dreamy-brown-9juy5t` `21f69da`, R1 `359ead9`), Zusammenfassungen von [57][58][59] (Europe PMC, PMID 28698222, 28642676, 29422383; Zitate wörtlich gefunden), Rechtsrahmen (Q15-Zitat Art. 13, Abschnitt 1 c), Designkonzept, Musterbuch und die laufenden Konzepte. Korrigiert:
- Eiweiß-Text: [57] spricht von fettfreier Masse bei Eiweiß-Ergänzung, nicht von „Muskelzuwachs“ allgemein; „je Mahlzeit“ → „etwa je Portion“ ([58] „per serving“, Lage „mixed“).
- Schlaf-Satz: „eine einzelne kaum“ gestrichen ([59] „sleep deprivation“ = „no sleep“); Fundstelle im Trainer-Bericht ist Abschnitt 6, nicht 5; `pickTips` übernimmt heute nur `tip.sources` (Änderung als neu beschrieben); `data.note` ist ein Text (anhängen bei `fatigue`).
- Leerzustand ohne Profil: `bmr` braucht Geschlecht, Geburtsjahr **und** Gewicht.
- Freunde-Konzept liegt vor: kein Teilen zwischen Konten; Gerätetest F0 und Plugin `ShareFile` lösen den offenen WKWebView-Fall; Chat-Frage aus `freunde-e2e.md` 11 hiermit entschieden.
- Bildmarke auf der Karte: volles Zeichen `a-einfarbig.svg` (kleine Variante nur unter 24 px); Pokal in `--record-ink`.
- Einfach-Leitlinie 8 gilt nur je Bildschirm (X1b, X4b, Punkt 6 umformuliert); Musterbuch-Verweise auf `daten.html`/`karten.html` statt `auswahl.html`.
- #29 ändert `tips.js` doch (`shoulder_rise`, `plan_review`, `soll_missed`), Paket 3 ebenfalls (`streak`) → Reihenfolge P3 → P4 → P56, kein Vorziehen (E25).
- Paket 4 baut den Körper-Tab um und bringt Aktivitäten mit kcal → Einhängen nach dessen Struktur, Aktivitäten in der kcal-Zeile (E24).
- Designkonzept 9: auch `utensils` und `bed` streichen; E22 vereinheitlicht `share`/`share-2`.
- Testbeschreibung `recordsAt` war widersprüchlich (nach Startzeit, nicht nach Anlage).
Offen bleibt nichts.
