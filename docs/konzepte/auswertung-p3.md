# Paket 3 Auswertung (#25) – Konzept

Stand 4. 12. 2026, nach adversarialer Gegenprüfung (Abschnitt 9). Code-Stand: Branch `claude/dreamy-brown-9juy5t` (Commit `0e0c376` = #29 U1 „plan_trace“ auf `main` `a49727a`). Pfade beziehen sich auf `web/src/`, sofern nicht anders angegeben.

Grundlagen: Designkonzept `docs/konzepte/design.md` (9 Icons, 11.6 Diagramme, 12.1 „Heute“ → Seite „Auswertung“, 12.2 „Geplant“ → „Auswertung Paket 3“, 16 Reihenfolge), Musterbuch `design/musterbuch.html` (Abschnitt `p-auswertung`) (Block „Auswertung mit Paket 3 – geplant“) und `charts.html` (Zeitraum-Umschalter, Trainingskalender, Belastungskurve, Körperkarte, Meilensteine, Wdh-Rekorde, Serie pausieren), `docs/trainer-bericht.md`, `lib/sources.js`, die laufenden Konzepte `einfach-onboarding.md` (Schnitte E1–E9), `plan-aktualisieren.md` (#29, U1–U6), `quellen-neu.md` (Quellen 61–86), `freunde.md` mit `freunde-e2e.md` (Schnitte F0–F8, F-E0–F-E5) sowie zum Abgleich `koerper-p4.md` (Paket 4) und `extras-p56.md` (Paket 5+6).

Kennzeichnung: **[n]** = Quelle aus `sources.js` (1–21, 24–59) bzw. aus `quellen-neu.md` (61–86, kommen mit Einfach E4 bzw. #29 U2). **(G)** Gestaltungsentscheidung, **(F)** Faustregel, **(UX)** allgemeines UX-Wissen. **A1–A22** = Entscheidungen dieses Konzepts (Abschnitt 6; eigene Buchstaben, damit sie nicht mit den Einfach-Schnitten E1–E9 verwechselt werden). „entschieden (Empfehlung)“ = offene Frage, hier nach der begründeten Empfehlung entschieden; der Nutzer wird nicht mehr gefragt.

**Nachtrag 24. 12. 2026:** Der Rest (B2–B4, Lastkurve, „Zuletzt belastet“) ist gebaut. Was dabei vom Konzept abweicht und warum, steht in [`docs/protokoll/2026-12-24-auswertung-p3.md`](../protokoll/2026-12-24-auswertung-p3.md); der Text unten bleibt der Stand vom 4. 12. 2026.

---

## 1 Kurzfazit

Paket 3 ergänzt die Auswertung um **Zeiträume (Woche/Monat/Jahr mit Blättern)**, einen **Monatskalender** und eine **Jahres-Heatmap**, eine **Trainingslast-Kurve mit Ø 4 Wochen**, die Ansicht **„Zuletzt belastet“** je Muskelgruppe mit Körperkarte, **Serie pausieren**, **Meilensteine** und **Wdh-Rekorde je Gewicht**. Alles rechnet im Client aus den Daten, die die Auswertung schon lädt (`loadStatsData` + Outbox), funktioniert offline und braucht genau **eine neue Migration** (Kontofeld `users.progress` für Pausen und gefeierte Meilensteine).

Zwei Teile aus der Backlog-Beschreibung werden **fachlich verworfen**, weil sie ohne Beleg nicht verantwortbar sind:
- **ACWR (akut : chronisch-Quotient) mit „üblichem Bereich“/Risikozonen:** Die am Original geprüften Zusammenfassungen sagen ausdrücklich, dass es keinen Beleg für seinen Einsatz in Trainingssteuerung oder Empfehlungen gibt (Abschnitt 3.3). Gebaut wird nur die beschreibende Kurve (Wochenlast und Ø 4 Wochen), ohne Quotient, Band, Ampel oder Bewertungstext.
- **„Erholung“ als Zustand je Muskel (frisch/teilweise/erholt):** Keine geprüfte Quelle nennt Erholungszeiten; die „48 h“-Regel ist am Original nicht prüfbar. Gebaut wird stattdessen „Zuletzt belastet“ (Tage seit der letzten Belastung und Sätze in 7 Tagen) – reine Daten, keine Erholungsaussage.

**Schon gebaut** und damit geschlossen: „Sätze je Muskelgruppe“ (3-M, `volume.js`, Trainer-Paket #39), Trainingslast je Woche nach Session-RPE (`metrics.sessionLoad`, `weekSummary().load`, Diagramm in der Auswertung), Wochenserie (`records.weekStreak`, Badge auf der Startseite), Serien-Meilenstein 4/8/12/26/52 als Tipp (`tips.js` Regel `streak`), Bestwerte je Übung (`records.findRecords`, Zusammenfassung, Live-Pokal).

Umsetzung in **5 PR-Schnitten** (P3-1 … P3-5, Abschnitt 7). Paket 3 ist der erste Punkt des Rest-Backlogs (Backlog-Plan, nicht im Repo: „#25 Paket 3, #26 Paket 4, #27 Paket 5+6“) im Slot „R8 Neue Pakete“ (Designkonzept 16), also nach #29, R1–R7, Übungsmedien, Einfach & Onboarding und Freunde. Es baut auf der vereinfachten Auswertung aus Einfach E3 und den Grundbausteinen aus R2 (`Segment`, `SectionTitle`, `Chip`) auf. Weil `koerper-p4.md` Paket 4 abweichend vor Freunde einordnet, ist Paket 3 so geschnitten, dass es mit und ohne vorher gemergtes Paket 4 funktioniert (A19).

---

## 2 Bestandteile mit Status

| # | Bestandteil | Status | Begründung |
|---|---|---|---|
| B1 | Sätze je Muskelgruppe (3-M): Soll/Ist/Ø je Gruppe und Muskel, Schwerpunkt-Hinweis | **erledigt durch** Trainer-Paket (#39): `volume.js`, `VolumeTable.svelte`, Abschnitt in `routes/auswertung/+page.svelte:250-263` | im Code vorhanden und getestet (`volume.test.js`) |
| B2 | Zeitraum Woche/Monat/Jahr mit Blättern | **bauen** (P3-1) | heute nur „diese Woche“ + 8 Wochen fest (`weekSummary`, Vorgabe `weeks = 8`, `stats.js:188`); Musterbuch „Zeitraum-Umschalter … geplant Paket 3“ |
| B3 | Trainingskalender (Monat) | **bauen** (P3-1) | heute nur die Wochenleiste auf der Startseite (`routes/+page.svelte:239`) |
| B4 | Jahres-Heatmap | **bauen** (P3-1) | neu |
| B5a | Trainingslast (Foster, Anstrengung × Minuten) je Woche | **erledigt durch** Kennzahlen-PR (`metrics.sessionLoad`, `weekSummary().load`, Auswertung „Trainingslast pro Woche“) | im Code vorhanden |
| B5b | Trainingslast im gewählten Zeitraum, mit Ø 4 Wochen als zweite Linie und Tabelle | **bauen** (P3-2) | beschreibend, (G); Beleg für die Kennzahl [80] Foster 2001 |
| B5c | ACWR: Quotient akut (7 Tage) : chronisch (28 Tage), „üblicher Bereich“/„Sweet Spot“, Hinweis „über deinem üblichen Bereich“, Risiko- oder Ampeltexte | **verworfen**, Grund: kein Beleg für Nutzen in Steuerung oder Empfehlungen, statistische Mängel (Abschnitt 3.3); Projektregeln „Fachliche Regeln nur mit geprüfter Quelle“ und „keine Ampel“ | – |
| B6a | Muskelgruppen: „Zuletzt belastet“ (Tage seit letzter Belastung, Sätze in 7 Tagen) mit Körperkarte vorn/hinten und Liste | **bauen** (P3-2) | reine Daten, Stufen (G) |
| B6b | „Erholung“ je Muskel (frisch/teilweise/erholt), Erholungszeiten, „bereit“-Anzeige | **verworfen**, Grund: keine geprüfte Quelle für Erholungszeiten; die bekannte 48-h-Regel ist am Original nicht prüfbar (Abschnitt 3.4) | – |
| B7 | Serie pausieren | **bauen** (P3-4) | neu; ohne Grund-Feld (Abschnitt 3.5; Revision 22. 12. 2026: freiwilliger Grund verschlüsselt, `wochenplan-pause.md` 3.5) |
| B7a | Grund der Pause (Urlaub/Krank/Sonstiges) | **verworfen**, Grund: hat keine Funktion; „Krank“ wäre ein Gesundheitsdatum (Art. 9 DSGVO), Datenminimierung | – |
| B8 | Meilensteine/Abzeichen (Raster, Feier-Moment) | **bauen** (P3-5) | neu; der Serien-Tipp `streak` geht darin auf |
| B8a | Serien-Meilenstein als Tipp `streak` (`tips.js:506-521`) | **erledigt durch** P3-5 (in Meilensteine überführt, Regel aus `TIPS` entfernt, gezeigte Stände übernommen) | eine Sache, ein Ort (Einfach-Leitlinie 8 „Keine Dubletten“) |
| B9 | Wdh-Rekorde je Gewicht | **bauen** (P3-3) | neu; reine Daten |
| B10 | Zwischenziele (Meilenstein-Linie im Gewichtsdiagramm) | **erledigt durch** Paket 4 (#26, P4-4) | Musterbuch ordnet sie „Paket 4 (Körper → Ziel)“ zu; P4 trennt sie ausdrücklich von den Meilensteinen (kein Abzeichen für Gewicht) |
| B11 | Trainingslast-Kachel/Diagramm auf Ebene 1 verkleinern, Kacheln 6 → 2, Export in Einstellungen → Daten | **erledigt durch** Einfach E2/E3 | Paket 3 setzt darauf auf und ändert diese Teile nicht erneut |
| B12 | Kopfzeile „Seit … : n Bestwerte · Soll in x von y Wochen“ | **erledigt durch** #29 (S22 in `plan-aktualisieren.md`) | Meilensteine und Monat/Jahr nutzen dieselben Zählungen (`countRecords`, `weekMet`, Abschnitt 3.1/3.7), damit die Zahlen übereinstimmen |
| B13 | Aktivitäten außerhalb im Kalender | **erledigt durch** Paket 4 (#26, P4-2), mit Übergaberegel A19 | P4 zeigt Aktivitätstage „mit dem Art-Punkt aus P4-2“ in Kalender und Heatmap; Paket 3 baut den Kalender dafür offen (Eintragsart als Daten). Ist P4-2 vor P3-1 gemergt, zeigt P3-1 sie selbst |

---

## 3 Zu bauende Teile

Gemeinsame Grundlage aller Teile: `entries = buildEntries(loadStatsData() | Cache, Outbox, Katalog)` wie heute in `routes/auswertung/+page.svelte:44`. Alle neuen Rechnungen sind reine Funktionen (Unit-Tests mit festem `now`, E2E mit `timezoneId: 'Europe/Vienna'` über `tests/helpers/clock.js`). Kein neuer Server-Endpunkt, keine neue Kind-Tabelle, nichts über die Outbox.

### 3.1 Zeitraum Woche/Monat/Jahr (B2)

**Verhalten**
- Über dem Inhalt des Tabs „Woche“ (wird zu **„Überblick“**, A3) steht ein Segment **Woche | Monat | Jahr** und darunter eine Zeile mit Chevron zurück, Titel und Chevron vor („KW 47 · 16.–22. 11.“, „November 2026 · KW 45–48“, „2026“). „Vor“ ist gesperrt, wenn der nächste Zeitraum in der Zukunft beginnt; „zurück“ ist gesperrt vor dem Zeitraum der ersten Einheit.
- Zeitraum und Datum stehen in der URL über das bestehende `syncUrl` (`+page.svelte:114`): `?tab=ueberblick&z=woche&d=2026-11-16` (Montag), `z=monat&d=2026-11`, `z=jahr&d=2026`; ohne `z`/`d` gilt die laufende Woche. `?tab=woche` leitet auf `ueberblick` (Lesezeichen und von `syncUrl` geschriebene URLs; Tipps und Mitteilungen verlinken nur `/auswertung` ohne `tab`, `tips.js:399`, `scheduled.go:134`).
- **Zuordnung (A4):** Soll und Ist von Monat und Jahr laufen über **ganze Wochen Mo–So**; eine Woche gehört zu dem Monat bzw. Jahr, in dem ihr Donnerstag liegt (ISO-Regel, `isoWeek` in `stats.js:166`). Der Titel nennt die Wochen. Grund: Das Soll ist ein Wochen-Soll (`goal_log`), Anteile einer Woche hätten kein sinnvolles Soll. Der Kalender selbst zeigt den Kalendermonat (Tage 1–30), die Heatmap die ISO-Wochen des Jahres.
- **„Soll erfüllt“ (A20):** eine Woche ist erfüllt, wenn jeder Soll-Teil > 0 erreicht ist (`kraft ≥ kraftSoll` und `zone2 ≥ soll`); Wochen ohne jedes Soll zählen weder als erfüllt noch als Soll-Woche. Gezählt werden abgeschlossene Wochen, die laufende nur, wenn sie schon erfüllt ist (wie `weekStreak`). Neue reine Funktion `weekMet(w)` in `stats.js`, gemeinsam mit #29 S22 („Soll in x von y Wochen“) und den Meilensteinen; ist S22 bei P3-1 schon mit einer anderen Zählung gemergt, stellt P3-1 S22 auf `weekMet` um (eine Sache, ein Wort: Einfach-Leitlinie 5).
- **Woche:** Inhalt wie nach Einfach E3 (2 Kacheln Krafttage und Ausdauer, Tipp, Ausdauer-Säulen der 8 Wochen bis zur gewählten, Sätze je Muskelgruppe, Trainingslast als Aufklapp-Bereich, Aufklapp-Bereich „Alle Wochen als Tabelle“), aber für die gewählte Woche. Soll je Woche über `goalOf(gLog, catalog.templates)(weekStart)` wie heute (`+page.svelte:45`). **Sätze je Muskelgruppe:** Spalte „Soll“ nur für die laufende Woche (der Inhalt früherer Routinen ist nicht gespeichert, ein Soll aus dem heutigen Plan wäre für vergangene Wochen falsch, A7); vergangene Wochen zeigen Ist (`entriesVolume` mit `from`/`to` der Woche) und Ø der 4 Wochen davor (`avgVolume(…, { now: Montag der gewählten Woche })`).
- **Monat:** 2 Kacheln „Krafttage x / Soll“ (Summe der Wochen) mit Unterzeile „Soll in a von b Wochen erfüllt“ und „Zone 2 x / Soll min“ mit „Weiteres Cardio y min“ (Wortliste Einfach E1); darunter Kalender (3.2), Trainingslast als Aufklapp-Bereich (3.3), Aufklapp-Bereich „Alle Wochen als Tabelle“ (gefiltert auf die Wochen des Monats, wie Einfach 3.5).
- **Jahr:** 2 Kacheln „Einheiten n“ (Unterzeile „davon Krafttage k“) und „Soll erfüllt in a von b Wochen“; darunter Heatmap (3.2), Tabelle je Monat (Einheiten, Krafttage, Zone 2 min, Weiteres Cardio min, Wochen mit erfülltem Soll; immer sichtbar, weil sie die Text-Alternative der Heatmap ist), Trainingslast als Aufklapp-Bereich, Meilensteine (3.7).
- WHO 150 bleibt ein reiner Wochenhinweis (nur in „Woche“), ohne Hochrechnung auf Monat/Jahr (G).
- Wartende Outbox-Einheiten zählen mit (Hinweiszeile wie heute).
- Ebene 1 (Einfach-Leitlinie 3): je Ansicht über dem Falz nur Segment, Blättern und die 2 Kacheln; alles Weitere darunter bzw. aufklappbar.

**Datenmodell:** keins. Neu in `lib/stats.js` (rein):
- `periodRange(kind, date)` → `{ kind, from, to, weeks: [Montage], label, prev, next }` (Monat/Jahr über ISO-Donnerstag, KW 53 berücksichtigt).
- `weekSummary` bekommt neben `now`/`weeks` optional `from`/`to` (Montage), bleibt ohne sie für bestehende Aufrufer (Start, Auswertung, Tipp `streak`) byte-gleich.
- `weekMet(w)` (A20), `periodSummary(entries, range, { goal })` → Summen und `metWeeks`/`sollWeeks`.

**Oberfläche:** Musterbuch `charts.html` „Zeitraum-Umschalter (30 T/90 T/1 J/Alle)“, Variante „Auswertung · geplant Paket 3, mit Blättern“; `p-auswertung.html` „Auswertung mit Paket 3“ (Kopf „Zeitraum Woche Monat Jahr / November 2026“; dort „Zeitraum-Segment ersetzt die Woche-Kacheln“ – hier stattdessen Segment über den 2 Kacheln aus Einfach E3). Segment 44 px (R2-`Segment`, Radiogruppe mit `legend`), Chevrons 44 × 44 px (Lucide `chevron-left`/`chevron-right`, `aria-label` „Vorheriger Monat“ …), Icon `calendar-range` im Abschnittstitel. Diagramm-Titel nennt den Zeitraum.

**Fachliche Regeln:** keine neuen. Das Wochen-Soll folgt `goal_log` (bestehend), WHO 150 [6][3] wie heute; `weekMet` und die Zuordnung sind (G).

### 3.2 Trainingskalender und Jahres-Heatmap (B3, B4)

**Monatskalender (Ansicht Monat)**
- Raster Mo–So, höchstens 6 Zeilen, Zellen mindestens 44 × 48 px (Designkonzept 11.6; das Musterbuch nennt 40 × 44, maßgeblich ist die CLAUDE.md-Regel Touch ≥ 44 px). Spalten `repeat(7, minmax(44px, 1fr))` ohne Lücke, Abstand über einen 2-px-Rahmen (Designkonzept 11.6). Breite bei 360 px: Seite 360 − 2 × 16 = 328 px; die Kalenderkarte hat unter 390 px höchstens 8 px Innenabstand je Seite (328 − 16 = 312 ≥ 7 × 44 = 308 px). `ui.spec.js` prüft 360 px.
- Tag mit Einheit: kleines Kind-Icon (`dumbbell` Kraft, `heart-pulse` Ausdauer; zwei Einheiten → Icon + „2“), Fläche `--chart-1` in Deckkraftstufe nach Minuten (Stufen wie Heatmap). Heute als Kontur (2 px). Tage einer pausierten Woche (3.5) tragen in der Zeile die Markierung „pausiert“ (Text + `circle-pause`, nicht nur Farbe). Zukünftige Tage des laufenden Monats zeigen geplante Routinen gestrichelt wie die Startseite (gleiche Funktion `planForDay`); vergangene geplante Tage ohne Einheit bleiben leer (keine Fehlerfarbe, neutral), Tage vor `users.created` ohne Plan-Markierung (wie Einfach 3.1 „Leere Woche“).
- Tag antippen → darunter Liste der Einheiten des Tags (KindIcon, Name aus `title`, Dauer, „Sätze x/y“, wartend mit Wolke `cloud-upload`), Zeile führt zu `/einheiten/bearbeiten?id=` bzw. `?pending=`. Ohne Einheit: „Kein Training an diesem Tag.“
- Tastatur/ARIA: `role="grid"` mit Pfeiltasten (Musterbuch), jede Zelle `aria-label` „Mo 30. November, Krafttag Ganzkörper A, 60 Minuten“.
- Eintragsart als Daten (`kind` + Darstellungs-Map), damit Aktivitäten außerhalb (Paket 4, „Art-Punkt aus P4-2“) ohne Umbau dazukommen (A19).

**Jahres-Heatmap (Ansicht Jahr)**
- Spalten = ISO-Wochen des Jahres (52 oder 53) × 7 Zeilen, Zelle 12 px, 2 px Abstand; die Fläche scrollt **innerhalb ihres Rahmens** waagrecht (die Seite selbst nie, `ui.spec.js` prüft horizontalen Seiten-Scroll), Startposition rechts (laufende Woche). Monatsnamen als Knopfreihe darüber (je 44 px hoch), Antippen springt in die Monatsansicht – Zellen selbst sind keine Touch-Ziele (nur Übersicht, Musterbuch „Details per Monat“).
- **5 Stufen nach Trainingsminuten des Tags** (A5): 0 = kein Training, 1 = 1–29 min, 2 = 30–59, 3 = 60–89, 4 = ≥ 90 min (G). Grund: Dauer ist an jeder Einheit vorhanden; Trainingslast fehlt bei Einheiten ohne Anstrengung, Sätze fehlen bei Ausdauer. Gezählt werden die Minuten der Einheiten; nach P4-2 zusätzlich die Minuten der Aktivitäten, die laut P4 zum WHO-Hinweis zählen (`countsForWho`, A19). Farbe `--chart-1` in 4 Deckkraftstufen plus Rahmen bei Stufe 0; Legende „weniger … mehr“ mit Text; jede Stufe zusätzlich als Zahl im `title`/`aria-label` („12. März: 64 min, 1 Einheit“).
- Text-Alternative: die Monatstabelle aus 3.1 (immer sichtbar) und `role="img"` mit Kurzfassung („2026: 96 Einheiten an 94 Tagen“).

**Datenmodell:** keins. Neu `lib/calendar.js` (rein): `monthGrid(year, month)`, `dayMap(entries, { activities } = {})` → `{ 'YYYY-MM-DD': { minutes, items: [{ id, kind, name, duration, pending }] } }`, `heatLevel(minutes)`, `HEAT_STEPS = [30, 60, 90]` (G), `yearGrid(year)`.

**Oberfläche:** Musterbuch `charts.html` „Trainingskalender“ (Monat · erledigt mit Icon, heute umrandet; Jahr · Heatmap 5 Stufen, scrollt im Rahmen; Tag angetippt · Liste darunter); Komponenten `MonthCalendar.svelte`, `YearHeatmap.svelte`, `PeriodNav.svelte`. Farben nur über Tokens (`--chart-1`, `--chart-grid`, `--foreground`), keine Hex-Werte.

**Fachliche Regeln:** keine (Darstellung von Daten). Stufengrenzen (G).

### 3.3 Trainingslast im Zeitraum (B5b) und warum kein ACWR (B5c)

**Verhalten**
- Aufklapp-Bereich „Trainingslast“ wie nach Einfach E3 (Kopf „Trainingslast · diese Woche 659“), Diagramm „Trainingslast pro Woche“ (Summe Anstrengung × Minuten der Einheiten mit Anstrengung), jetzt mit Zeitraum: Woche → die 12 Wochen bis zur gewählten, Monat → die 12 Wochen bis zur letzten Woche des Monats, Jahr → alle Wochen des Jahres bis heute.
- Die Linie der Wochenlast erscheint wie heute, sobald mindestens eine Woche eine bewertete Einheit hat (`weeks.some((k) => k.load)`, `+page.svelte:263`); ohne jede bewertete Einheit fehlt der Abschnitt wie heute (Einfach „Nichts streichen“).
- Zweite Linie **„Ø 4 Wochen“** (G) = Mittel der Wochenlast der jeweiligen Woche und der 3 Wochen davor, nur über Wochen ab der ersten Einheit und nur über Wochen mit mindestens einer bewerteten Einheit; ein Wert erst, wenn 4 solche Wochen vorliegen. Bis dahin steht unter dem Diagramm „Ø 4 Wochen erscheint ab 4 Wochen mit Anstrengung je Einheit.“ (Musterbuch „Wenig Daten“, angepasst). Umsetzung über die vorhandene `trend`-Option von `LineChart.svelte` (gestrichelt `--chart-trend`, `trendLabel="Ø 4 Wochen"`; `trend` braucht dieselben Datumswerte wie `points`, Wochen ohne Wert bekommen keinen Punkt). Begriff wie im Körper-Tab „Ø 7 Tage“ (Wortliste).
- Werte zusätzlich als Tabelle (Woche, Last, Ø 4 Wochen, bewertete Einheiten).
- **Kein** Quotient, **kein** Band „üblicher Bereich“, **kein** Hinweistext „über/unter deinem üblichen Bereich“, keine Farben je Höhe. Erklärung im Aufklapp-Bereich „Was ist Trainingslast?“: „Anstrengung (1–10) × Dauer in Minuten, summiert pro Woche [Foster 2001]. Eine relative Zahl: nur mit deinen eigenen Wochen vergleichen. Die App bewertet hohe oder niedrige Wochen nicht.“ Einheiten ohne Anstrengung zählen nicht (wie heute). Aktivitäten außerhalb zählen nicht (Paket 4 A7).
- Der Tipp `fatigue` [14] bleibt die einzige Stelle, die aus Anstrengung und Leistung einen Hinweis ableitet; Paket 3 ändert ihn nicht (Paket 5+6 ergänzt dort nur einen Schlaf-Satz im „Warum?“).

**Datenmodell:** keins. Neu in `lib/metrics.js`: `loadTrend(weeks, n = 4)` (rein).

**Oberfläche:** Musterbuch `charts.html` „Belastungskurve“ mit Abweichung: ohne Linien „akut (7 Tage)/chronisch (28 Tage)“, ohne „üblicher Bereich“-Band und ohne Satz „Diese Woche etwas über deinem üblichen Bereich“ (Regel im Musterbuch selbst: „Hinweis nur mit geprüfter Quelle“ – die gibt es nicht; Designkonzept 11.6 „Belastungskurve akut/chronisch, Band“ ist damit überholt). Abschnittstitel mit Icon `activity` (Designkonzept 9 „`activity` Belastung“), Begriff in der App bleibt „Trainingslast“.

**Fachliche Regeln mit Beleg**
- Kennzahl: [80] Foster 2001 (kommt mit #29 U2 in `sources.js`; nur Zusammenfassung geprüft, am Datensatz Europe PMC MED/11708692 am 4. 12. 2026 erneut nachgelesen), wörtlich: „We conclude that the session RPE method is a valid method of quantitating exercise training during a wide variety of types of exercise.“ Untersucht an Rad und Basketball, nicht an Krafttraining – deshalb „eine relative Zahl“.
- Ø 4 Wochen als zweite Linie und das Fenster 4 Wochen: (G), gleich wie `avgVolume`. Keine Quelle als Beleg: [82] Halson 2014 („Trend statt Einzelwert“) stammt aus dem Leistungssport und sagt nichts zur Darstellung; es bleibt Beleg nur für #29.
- **ACWR verworfen.** Am Original der Zusammenfassung geprüft (Europe PMC, 4. 12. 2026, in der Gegenprüfung erneut abgerufen):
  - Impellizzeri FM et al., „Acute:Chronic Workload Ratio: Conceptual Issues and Fundamental Pitfalls“, Int J Sports Physiol Perform 2020, PMID 32502973 – nur Zusammenfassung geprüft, wörtlich: „There is no evidence supporting the use of ACWR in training-load-management systems or for training recommendations aimed at reducing injury risk.“ und „In addition, it adds noise and creates statistical artifacts.“
  - Impellizzeri FM et al., „Training Load and Its Role in Injury Prevention, Part 2: Conceptual and Methodologic Pitfalls“, J Athl Train 2020, PMC7534938 – nur Zusammenfassung geprüft, wörtlich: „These limitations make these studies unsuitable for determining how to use new metrics such as acute workload, chronic workload, and their ratio for reducing injury risk.“
  - Multilevel-Meta-Analyse 2026 „Acute:chronic workload ratio and load management for team sports“ (Front Public Health, PMC13520966) – nur Zusammenfassung geprüft. Sie fand im Teamsport einen kleinen bis mittleren Zusammenhang („g = 0.35“) bei sehr hoher Heterogenität und schließt wörtlich: „current evidence does not support its use as a stand-alone causal or predictive model.“ Sie empfiehlt den Wert nur als Kontextindikator in mehrteiligen Systemen – das trägt keine Anzeige in einer Ein-Personen-App.
  - Alle drei betreffen Leistungs-/Teamsport; für Freizeit-Krafttraining gibt es erst recht keinen Beleg. Diese Quellen begründen nur die Ablehnung im Konzept bzw. Protokoll, sie kommen **nicht** in `sources.js` (die App zitiert sie nirgends) und bekommen deshalb keine Nummer.

### 3.4 Zuletzt belastet je Muskelgruppe mit Körperkarte (B6a) und warum keine „Erholung“ (B6b)

**Verhalten**
- Abschnitt **„Zuletzt belastet“** in der Ansicht Woche, nur wenn die gewählte Woche die laufende ist (der Zustand bezieht sich auf heute). Unter „Sätze je Muskelgruppe“.
- Je Gruppe aus `GROUPS` (`volume.js:13`, sechs Gruppen ohne Ganzkörper: Brust, Rücken, Schultern, Arme, Beine & Gesäß, Rumpf – also mehr als die fünf „großen Gruppen“ `MAJOR_GROUPS`): Tage seit dem letzten Tag, an dem die Gruppe gezählt hat, und gewichtete Sätze der letzten 7 Tage. **Ein Tag zählt für eine Gruppe ab 1 gewichteten Satz, Rumpf nur mit einer Rumpf-Übung** – dieselbe Regel wie in `volume.js` (`isCoreExercise`, `volume.js:77`)/Plan-Check, damit die Zahlen zur Tabelle passen. Nur Arbeitssätze (Server + Outbox).
- Stufen (G), neutral benannt, ohne Erholungsbegriff:
  - „heute“ / „gestern“ (Stufe 1, volle Fläche)
  - „vor 2–3 Tagen“ (Stufe 2, Fläche halb + Schraffur)
  - „vor 4–7 Tagen“ (Stufe 3, blasse Fläche)
  - „länger her“ (8–28 Tage) bzw. „nicht in den letzten 4 Wochen“ (Stufe 4, nur Kontur)
- **Liste immer sichtbar** (Text-Alternative): „Rücken · gestern · 6 Sätze in 7 Tagen“. Körperkarte daneben bzw. darüber (vorn/hinten je 120 px breit, bei 360 px untereinander zur Liste).
- Aufklapp-Bereich „Was zeigt das?“: „Wann du eine Muskelgruppe zuletzt trainiert hast und wie viele Sätze es in den letzten 7 Tagen waren. Wie schnell sich Muskeln erholen, ist individuell – die App schätzt das nicht. Für den Muskelaufbau machte es bei gleicher Zahl an Sätzen pro Woche keinen Unterschied, ob an 1 oder an mehr als 5 Tagen trainiert wurde [ACSM 2026]. Für die Gesundheit empfehlen Leitlinien, jede große Muskelgruppe an 2–3 Tagen pro Woche zu trainieren [ACSM 2011].“ (Der zweite Satz verhindert einen scheinbaren Widerspruch zum Plan-Check `major_twice`.)

**Datenmodell:** keins. Neu in `lib/volume.js`: `lastByGroup(entries, exercises, { now, days = 28 })` → `{ [group]: { daysAgo | null, sets7 } }`, `recencyLevel(daysAgo)` (G).

**Oberfläche:** Musterbuch `charts.html` „Körperkarte (Muskelgruppen)“ mit Abweichungen: Legende „heute/gestern · vor 2–3 Tagen · vor 4–7 Tagen · länger her“ statt „frisch belastet · teilweise · erholt“; Abschnittstitel „Zuletzt belastet“ statt „Muskelgruppen und Erholung“ (Designkonzept 11.6 „Stufen erholt/teilweise/frisch“ ist damit überholt). Eigene SVG-Silhouette `BodyMap.svelte` im Lucide-Stil (2 px Strich, runde Enden), Regionen je Gruppe (vorn: Brust, Schultern, Arme, Rumpf, Beine; hinten: Rücken, Schultern, Arme, Rumpf, Beine), Farbe eine Reihe `--chart-1` in Deckkraftstufen plus Muster für Stufe 2 (Musterbuch „Farbe“), `role="img"` mit Kurzfassung. Icon im Abschnittstitel `person-standing`.

**Fachliche Regeln mit Beleg**
- Am Original geprüft (Europe PMC Volltext PMC12965823, [1] ACSM 2026; in der Gegenprüfung erneut gelesen): „RT did not influence hypertrophy performed with low (1 d/wk) versus high (>5 d/wk) frequency when total volume was equated“.
- [3] ACSM 2011 (Zusammenfassung, am Datensatz MED/21694556 nachgelesen), wörtlich: „On 2-3 d·wk, adults should also perform resistance exercises for each of the major muscle groups“ – schon im Plan-Check (`major_twice`) und in der Spalte „Tage“; hier nur als Erklärsatz, keine neue Regel.
- **Erholungszustand verworfen:** Weder [1] (Volltext nach „recover“, „48 h“, „hours“, „rest days“, „consecutive days“ durchsucht: kein Satz zu Erholungszeiten), [2] noch [3] (Zusammenfassungen; die von [3] nennt keine Stunden oder Tage der Erholung) nennen eine Erholungsdauer. Die verbreitete Angabe „mindestens 48 h zwischen Einheiten derselben Muskelgruppe“ (ACSM 2011, Volltext) ist hier nicht prüfbar (Verlagsseite in dieser Umgebung nicht erreichbar) und bleibt **unbelegt**. Eine Anzeige „erholt/bereit“ würde eine Empfehlung suggerieren, die die App nicht belegen kann.

### 3.5 Serie pausieren (B7)

> Vorgezogen in das Paket „Erfolge“ und gebaut als **EF-1** (6. 12. 2026, [`erfolge.md`](erfolge.md)): Modul `lib/progressField.js` statt `lib/progress.js`, Migration `1797696000_user_progress.js`, Zeile „Serie“ in der Wochenkarte der Auswertung. P3-5 (Meilensteine) folgt als EF-2.

**Verhalten**
- Die Serie (`weekStreak`, `records.js:106`) zählt Wochen mit erfülltem Kraft-Soll; Wochen ohne Kraft-Soll zählen nicht und unterbrechen nicht (bestehend). Neu: **pausierte Wochen** verhalten sich wie Wochen ohne Soll – mit einer Ausnahme: Wird das Soll in einer pausierten Woche trotzdem erfüllt, zählt sie mit (G, „Pause schützt, bestraft aber nicht“).
- **Einstieg (A21):** Zeile **„Serie · 8 Wochen in Folge“** (Icon `flame`, Ebene 2) in Auswertung → Überblick, Ansicht Woche, unter den Kacheln; nur ab Serie ≥ 1 oder bei laufender Pause (ohne Serie gibt es nichts zu schützen, (G)). Antippen öffnet das Sheet **„Serie pausieren“**. Das Badge auf der Startseite ist **nur Anzeige**: Nach Einfach E3 führt die Wochenkarte als Ganzes nach /auswertung, ein eigenes Bedienelement darin wäre verschachtelt.
- Sheet: Satz „Deine Serie von 8 Wochen bleibt stehen, solange die Pause läuft. Schaffst du dein Soll trotzdem, zählt die Woche mit.“ · Dauer als Chips **1 · 2 · 3 · 4 Wochen** (Vorgabe 1) · Primärknopf fest unten „Pausieren bis So 6. 12.“ (Beispiel für Freitag, 4. 12. 2026 mit Vorgabe 1). Kein Grund-Feld (B7a).
- **Regeln (G):** Beginn immer am Montag der laufenden Woche (kein Pausieren älterer Wochen, keine Pause im Voraus; die laufende Woche lässt sich auch am Sonntag noch pausieren – hingenommen, (G)); Dauer 1–4 Wochen am Stück; eine laufende Pause lässt sich verlängern, aber insgesamt höchstens 4 Wochen; eine neue Pause frühestens eine volle Woche nach dem Ende der letzten (damit „pausiert“ nicht zu „dauerhaft ausgesetzt“ wird). „Pause beenden“ im selben Sheet setzt das Ende auf den Sonntag der laufenden Woche (die laufende Woche bleibt pausiert, sonst würde Beenden am Mittwoch die Serie brechen).
- Speichern sofort (lokal zuerst, offline nachgereicht) mit 5 s „Rückgängig“ (`UndoToast`), wie andere umkehrbare Änderungen.
- Anzeige: Badge auf der Startseite „8 Wochen · pausiert bis 6. 12.“ mit `circle-pause` (Text, nicht nur Farbe); Wochen-Tabelle und Kalender markieren pausierte Wochen; Tipp `streak` (bis P3-5) und Meilensteine rechnen mit derselben Serie.
- Wirkt **nur auf die Serie** (A10): Wochen-Soll, „Soll erfüllt“ (`weekMet`), Wochenrückblick (Go und lokal), Erinnerungen und Plan-Check bleiben unverändert (Erinnerungen lassen sich schon heute einzeln abschalten).

**Datenmodell und Migration**
- Neue Migration `backend/pb_migrations/<nächster freier Zeitstempel>_user_progress.js` (nach `1797005000_session_plan_trace.js` und den Migrationen von #29, Einfach E7, Freunde und ggf. Paket 4; Zeitstempel bei der Umsetzung als nächster freier wählen): Feld `users.progress` JSON, `maxSize` 10 000 (wie `load_steps`; 30 Pausen ≈ 2,1 kB plus 25 Meilensteine ≈ 0,8 kB, Reserve für unbekannte Schlüssel; umgesetzt mit höchstens 80 Pausen ≈ 7 kB, Erfolge EF-1); `down` entfernt das Feld. Rein additiv, keine Datenänderung.
- Form (Schema v1, unbekannte Schlüssel bleiben wie bei `coach`):
  ```
  { v: 1,
    pauses: [{ from: 'YYYY-MM-DD' (Montag), to: 'YYYY-MM-DD' (Sonntag), at: ISO-Zeitpunkt der letzten Änderung }],  // ≤ 30, älteste fallen weg
    celebrated: { '<meilenstein-id>': 'YYYY-MM-DD' } }                                                              // nur bekannte IDs (3.7, 25 Stück)
  ```
- `lib/progress.js`: `progress = userField('progress', {}, validProgress, { merge: mergeProgress })` (Signatur wie `userField.js:15`); `validProgress` (Datumsformat, Montag/Sonntag, Länge ≤ 4 Wochen, Anzahl), `mergeProgress(base, local, server)`: `celebrated` als Vereinigung (frühestes Datum gewinnt), `pauses` je `from` (späteres `at` gewinnt); eine Pause, die in `base` stand und lokal fehlt (Rückgängig), bleibt gelöscht und wird nicht vom Server zurückgeholt (Dreiwege-Vergleich wie `mergeLog`/`mergeTips`), damit zwei Geräte nichts verlieren.
- `pausedWeek(progress, monday)`; `weekStreak(weeks, { paused })` mit optionalem zweiten Parameter (ohne ihn byte-gleich, bestehende Tests bleiben grün).
- Seiteneffekt-Import in `routes/+layout.svelte` (CLAUDE.md-Regel „Kontofelder“), `tl-progress` ist Kontodatum (nicht in `DEVICE_KEYS`).
- **Freunde-Paket (schon gemergt):** `users.progress` in die feste Feldliste des JSON-Exports (`GET /api/account/export`, Allowlist mit Go-Test gegen das Schema; `freunde.md` Abschnitt „Regeln in den Routen“ und Entscheidung D17) aufnehmen, sonst schlägt `export_test.go` fehl; in der Feldtabelle von `freunde-e2e.md` 2 als „bleibt Klartext (G): nur Datumswerte und Meilenstein-Kennungen, kein Gesundheitsdatum“ einordnen. „Konto löschen“ entfernt das Feld mit dem Datensatz.

**Oberfläche:** Musterbuch `charts.html` „Serie pausieren“ (Badge aktiv/pausiert, Sheet mit Dauer) **ohne** die Grund-Chips „Urlaub/Krank/Sonstiges“ und ohne die Musterbuch-Regel „Grund bleibt lokal am Konto“ (Designkonzept 11.6 „Sheet mit Grund und Dauer“ ist damit überholt). Bottom-Sheet über `BottomSheet.svelte`, Chips ≥ 44 px, Primärknopf fest unten.

**Fachliche Regeln:** keine; alle Grenzen (G). Kein Bezug zu Gesundheit oder Erholung im Text.

### 3.6 Wdh-Rekorde je Gewicht (B9)

**Verhalten**
- In Auswertung → Übungen, unter Diagramm und Kennzahlen, Abschnitt **„Meiste Wdh je Gewicht“** (Icon `trophy`) für Übungen mit Erfassung **Gewicht × Wdh** und **Gegengewicht**.
- Je verschiedenem Gewicht (auf 0,25 kg gerundet, nur `kg > 0`, nur Arbeitssätze): meiste Wiederholungen und Datum, an dem dieser Wert **zuerst** erreicht wurde. Sortierung nach Gewicht absteigend (Gegengewicht aufsteigend, weniger Unterstützung zuerst) (G; das Musterbuch zeigt aufsteigend, absteigend stellt das Schwerste nach oben).
- Zeilen, die ein schwereres Gewicht (Gegengewicht: weniger Unterstützung) mit mindestens gleich vielen Wdh übertrifft, stehen blass mit dem Wort „übertroffen“ (nicht nur Farbe). Den Pokal (`trophy` in `--record`) trägt die nicht übertroffene Zeile mit dem jüngsten Datum.
- Höchstens 10 Zeilen, Rest im Aufklapp-Bereich „Alle Gewichte“. Wartende Einheiten mit Wolke.
- Eigengewicht und Zeit: Satz „Für diese Erfassungsart gibt es keine Tabelle je Gewicht.“ (Musterbuch „Leer · andere Erfassungsart“); dort zeigen die Kennzahlen schon den Bestwert. Gewicht × Wdh nur mit 0 kg: derselbe Satz.
- Kein Live-Pokal für Wdh-Rekorde in der Einheit (A15): Jedes neue Gewicht wäre sofort ein „Rekord“, das entwertet den bestehenden Bestwert-Hinweis (`liveRecord`).

**Datenmodell:** keins. Neu in `lib/records.js`: `repRecords(entries, key, tracking)` → `[{ kg, reps, date, pending, beaten }]` (rein, filtert selbst auf Arbeitssätze wie `findRecords`).

**Oberfläche:** Musterbuch `charts.html` „Wdh-Rekorde“ und `p-auswertung.html` „Wdh-Rekorde · Beinpresse“. Tabelle wie bestehende Tabellen (`.tablewrap`), Spalten Gewicht | Wdh | Datum.

**Fachliche Regeln:** keine (Darstellung). Kein geschätztes 1RM (CLAUDE.md „Kennzahlen“, bleibt).

### 3.7 Meilensteine (B8, B8a)

> Gebaut als **EF-2** (6. 12. 2026, [`erfolge.md`](erfolge.md)): Zeile „Meilensteine · n erreicht“ in der Wochenkarte der Auswertung mit Sheet `MilestoneSheet.svelte` (der Abschnitt in der Jahresansicht folgt mit P3-1), Feier nach C3 d aus `animationen.md`, „Warum?“ als Info-Knopf mit Blase, `celebrated` mit höchstens 40 Kennungen nach Muster.

**Verhalten**
- Abschnitt **„Meilensteine“** (Icon `award`) im Tab Überblick, Ansicht Jahr (dort passt der lange Blick), dazu eine Zeile „Meilensteine · 7 erreicht“ mit Link in der Ansicht Woche (Ebene 2).
- Raster aus Abzeichen (72 px): erreicht = Medaille `medal` in `--record` mit Datum; gesperrt = grau mit `lock` und Rest („noch 12“). Je Reihe nur die erreichten plus das **nächste** gesperrte (kein Raster voller Schlösser, Einfach-Leitlinie 6).
- **Reihen und Schwellen (G), 25 Meilensteine:**
  - Serie (Wochen in Folge mit Kraft-Soll, mit Pausen nach 3.5): 4 · 8 · 12 · 26 · 52 (wie heute `MILESTONES` in `tips.js:312`)
  - Wochen mit erfülltem Soll (`weekMet`, insgesamt, nicht in Folge): 10 · 25 · 50 · 100
  - Einheiten: 10 · 25 · 50 · 100 · 200 · 300 · 500
  - Bestwerte (`kg`/`reps`/`time` aus `findRecords`, chronologisch je Einheit gegen alle früheren nachgerechnet, ohne „Zum ersten Mal“): 10 · 25 · 50 · 100
  - Zone-2-Minuten gesamt: 500 · 1000 · 2500 · 5000 · 10 000
- Bewusst **keine** Meilensteine für Gewicht/Volumen, Versagen, Anstrengung, Tagesserien oder Training an Folgetagen (G): Sie würden Belastung belohnen statt Regelmäßigkeit; Ruhetage sind Teil des Plans. Auch keine für Körpergewicht (Zwischenziele bleiben in Paket 4).
- **Bedingung wird immer neu gerechnet** (Server + Outbox): Wird eine Einheit gelöscht, kann ein Abzeichen wieder gesperrt sein. `celebrated` verhindert nur, dass dieselbe Feier zweimal erscheint.
- **Erster Start (A22):** Fehlt `progress.celebrated` (erstes Öffnen nach P3-5 an diesem Konto), trägt der Client alle schon erreichten Meilensteine still mit ihrem `reachedAt` ein – keine Feier und kein „Neu“ für Bestandsdaten. Dabei übernimmt er gezeigte Stände: jeder Schlüssel `streak:<n>` in `users.tips.seen` → `celebrated['serie-<n>']` (einmalig, keine Migration; die `seen`-Einträge bleiben unberührt für alte Clients). Ist `tips` nach dem Freunde-Paket verschlüsselt und gesperrt (`userField`-Zustand `locked`, `freunde-e2e.md` 7.1), wartet nur diese Übernahme bis zum Entsperren; der stille Eintrag läuft trotzdem.
- **Feier-Moment:** In der Zusammenfassung nach dem Speichern (`SessionSummary.svelte`), wenn durch die neue Einheit ein Meilenstein erreicht ist, der in `celebrated` fehlt (`newlyReached(before, after, celebrated)`): eine Erfolgszeile „Neuer Meilenstein: 50 Einheiten“ mit Medaille (einmal 0,9 → 1, 300 ms `--ease-out`, reduzierte Bewegung nur Deckkraft, kein Konfetti, keine Schleife) und „Warum?“ (WhySheet mit [55]). Mehrere auf einmal: eine Zeile, „+1 weiterer“. Dazu einmal Haptik `success` (Musterbuch „einmal Haptik success“; die Zusammenfassung löst heute keine Haptik aus, `SessionSummary.svelte` – Bestwerte vibrieren nur live in der Einheit, `einheit/+page.svelte:488`). `markCelebrated` erst in `onMount`/`$effect` (Svelte-Regel). Später erreichte, nicht gefeierte Meilensteine (z. B. durch Nachtragen oder Bearbeiten) tragen im Raster einmal das Badge „Neu“ und werden beim Anzeigen als gefeiert markiert.
- **Serien-Tipp `streak` geht darin auf:** Regel aus `TIPS` entfernen (`tips.js:506-521`, `TIPS` danach 11 Regeln), `streak` aus der Auswahlliste der Auswertung streichen (`routes/auswertung/+page.svelte:100`, `only: ['soll_missed', 'fatigue', 'streak']`), `MILESTONES` aus `tips.js` nach `milestones.js` verschieben. Text „Sichtbarer Fortschritt hilft beim Dranbleiben“ und der Hinweis „Untersucht an chronisch Kranken und Älteren; dass es für dich genauso gilt, ist eine Annahme.“ wandern ins „Warum?“ der Meilenstein-Zeile. **Einfach-Maßnahme 3.2** („Meilensteine als eine Erfolgszeile mit ‚Warum?‘, ohne ‚Verstanden‘“, Zusammenfassung): Ist sie bei P3-5 schon gebaut (für den Tipp `streak`), behält P3-5 ihre Form und tauscht nur die Datenquelle (Meilenstein statt Tipp); sonst baut P3-5 sie und schließt die Maßnahme (A12).
- Nie als Mitteilung (Push oder lokal), nie in CSV oder Apple Health, nicht auf der Teilkarte (Paket 5+6 E20: nur Einheit und Bestwert).

**Datenmodell:** `users.progress.celebrated` (3.5). Neu `lib/milestones.js` (rein): `MILESTONES` (Reihen, Schwellen, Icon, Text), `milestoneState(entries, { goal, progress, now, tracking })` → `[{ id, series, threshold, value, reached, reachedAt, celebrated }]`, `countRecords(entries, tracking, { from })` (gemeinsam mit #29 S22, B12: P3-5 zieht die Bestwert-Zählung von S22 in diese Funktion um, falls S22 sie schon anders umgesetzt hat; ein gemeinsamer Test sichert dieselbe Zahl), `newlyReached(before, after, celebrated)`.

**Oberfläche:** Musterbuch `charts.html` „Meilensteine“ (Raster, Feier-Moment, Maße 72/48 px, Bewegung) und `p-auswertung.html` („4 Wochen Serie · 10 Bestwerte erreicht · 50 Einheiten noch 12“). Abzeichen-Text immer als Text unter dem Icon (nicht nur Farbe), Kontrast über `--record-ink`/`--on-color`-Regeln aus `themeColor.test.js`.

**Fachliche Regeln mit Beleg**
- Rückmeldung und sichtbarer Fortschritt als Faktoren fürs Dranbleiben: [55] Collado-Mateo 2021 (bestehend, wie heute im Tipp `streak`; Umbrella-Review an chronisch Kranken und Älteren; Übertragung ist eine Annahme, steht im „Warum?“). Ergänzend [84] Teixeira 2012 (#29, informative Rückmeldung), sobald #29 U2 es in `sources.js` aufgenommen hat; bis dahin nur [55] (A18).
- Schwellen und Reihen (G).

---

## 4 Datenschutz

- **Neues Kontofeld `users.progress`** enthält nur Datumswerte von Pausen und Meilenstein-Kennungen. **Kein Pausengrund** (B7a): „Krank“ wäre ein Gesundheitsdatum nach Art. 9 DSGVO und hätte keine Funktion. `users` liest nur der Besitzer (`TestUsersPrivate` deckt das neue Feld über die Regeln automatisch ab; Test um einen Fremdzugriff auf `progress` ergänzen, wie für `coach` in `routines_test.go:257`).
- Nichts aus Paket 3 geht in Push-Texte, lokale Mitteilungen, CSV oder Apple Health: Meilensteine, Pausen, Körperkarte, Kalender. Tests: `push.test.js`/`localNotify.test.js` (keine Meilenstein- oder Pausentexte, `progress` wird nicht gelesen), `stats.test.js` (CSV-Kopf `CSV_HEADER` unverändert, kein `progress`), `health.test.js` (Workout unverändert), Go `push_test.go` (`TestScheduledIgnoresCoachAndTips` um `"progress"` und `progress.` erweitern).
- Freunde-Paket: `progress` gehört in den JSON-Export (Recht auf Übertragbarkeit, Allowlist) und bleibt unverschlüsselt (kein Gesundheitsdatum, 3.5). Freunde sehen nichts voneinander (`freunde.md`, „Freunde sehen nichts voneinander“); Paket 3 legt nichts zum Teilen an.
- Keine externen Anfragen: alle Rechnungen im Client aus vorhandenen Daten, Schriften und Icons lokal, SVG-Körperkarte eigen.
- Abmelden: `progress` ist ein `userField` und wird von `syncUserFields()`/`account.js` wie die übrigen Kontofelder hochgeladen bzw. gelöscht (Seiteneffekt-Import im Layout).
- Die Quellen zur ACWR-Ablehnung und die Gegenprüfung der Zitate liefen anonym über die Europe-PMC-API, ohne Projekt- oder Personendaten.

---

## 5 Alte Clients

- `users.progress` ist rein additiv; alte Clients kennen das Feld nicht, lesen es nicht und schreiben es nicht (jedes `userField` aktualisiert nur sein eigenes Feld). Ihre Serie zählt ohne Pausen (kann dort niedriger erscheinen) – nur Anzeige, keine Daten gehen verloren.
- Alte Clients zeigen weiter den Tipp `streak`; seine `seen`-Einträge bleiben unangetastet, der neue Client übernimmt sie nur lesend nach `celebrated`. Feiert ein alter Client einen Serien-Meilenstein als Tipp, den der neue schon als Meilenstein gefeiert hat, ist das eine doppelte Anzeige auf zwei Geräten, kein Datenfehler (hingenommen bis zum TestFlight-Update).
- Keine Änderung an `sessions`, `set_logs`, `cardio_logs`, `templates`, `exercises`, `goal_log`, `notify`, `tips`: Outbox-Einträge, laufende Einheiten und `kompatibel.spec.js` sind nicht betroffen.
- `weekStreak`, `weekSummary` und `findRecords` behalten ihre Signaturen; neue Parameter sind optional und ohne sie byte-gleich (Unit-Tests sichern das).
- URL `?tab=woche` leitet auf `?tab=ueberblick` (Lesezeichen, alte `syncUrl`-Stände).
- Go-Backend unverändert bis auf die Migration (und, falls Freunde gemergt ist, die Export-Allowlist); der Wochenrückblick rechnet weiter ohne Serie und ohne Pausen.

---

## 6 Entscheidungen

Alle „entschieden (Empfehlung)“, dokumentiert für `docs/protokoll.md`.

| Nr. | Frage | Entscheidung | Grund |
|---|---|---|---|
| A1 | ACWR (Quotient, „üblicher Bereich“, Hinweis) bauen? | **verworfen**; nur Wochenlast + Ø 4 Wochen beschreibend | geprüfte Zusammenfassungen: kein Beleg für Nutzen, statistische Artefakte (3.3); Projektregeln „nur mit Quelle“, „keine Ampel“ |
| A2 | „Erholung“ je Muskel anzeigen? | **verworfen**; stattdessen „Zuletzt belastet“ mit neutralen Zeitstufen | keine geprüfte Quelle für Erholungszeiten, 48 h nicht prüfbar (3.4) |
| A3 | Tab „Woche“ umbenennen? | ja, **„Überblick“** mit Segment Woche/Monat/Jahr | „Woche“ als Tab und als Segment wäre eine Dublette (Einfach-Leitlinie 8); Einfach reduziert die Tabs auf drei (Woche, Übungen, Schulter), Export liegt danach unter Einstellungen → Daten |
| A4 | Monat/Jahr: Wochen anteilig oder ganz? | ganze Wochen nach ISO-Donnerstag | Soll ist ein Wochen-Soll; anteilige Wochen hätten kein sinnvolles Soll |
| A5 | Heatmap-Stufen wonach? | Trainingsminuten je Tag, Grenzen 30/60/90 (G) | Dauer ist immer vorhanden; Last und Sätze nicht |
| A6 | Wo stehen Muskelkarte und Belastung? (Musterbuch „Offen“) | Muskelkarte nur in Woche (laufende Woche), Trainingslast in allen drei Ansichten | „Zuletzt belastet“ bezieht sich auf heute; die Last ist eine Zeitreihe |
| A7 | Soll in „Sätze je Muskelgruppe“ für vergangene Wochen? | nein, nur Ist und Ø der 4 Wochen davor | Routinen-Inhalte früherer Wochen sind nicht gespeichert |
| A8 | Pausengrund speichern? | nein | Datenminimierung, „Krank“ = Gesundheitsdatum |
| A9 | Pausenregeln | ab Montag der laufenden Woche, 1–4 Wochen, verlängerbar bis 4, neue Pause frühestens 1 Woche nach Ende, Beenden lässt die laufende Woche pausiert, erfüllte pausierte Woche zählt | Pause soll schützen, nicht die Serie bedeutungslos machen (G) |
| A10 | Wirkt die Pause auf Soll, „Soll erfüllt“, Erinnerungen, Wochenrückblick? | nein, nur auf die Serie | kleinster Eingriff; Erinnerungen sind einzeln abschaltbar; Go und alte Clients bleiben unverändert |
| A11 | Wo speichern? | ein neues Kontofeld `users.progress` (Pausen + gefeierte Meilensteine), `maxSize` 10 000 | `goal_log` würde das Soll verfälschen und wird nur aus dem Plan geschrieben; `notify` darf nur im Plan-Eintrag wachsen; `tips.seen` normalisieren alte Clients auf `{ state, first, until }` und kürzen über 300 Einträge die ältesten „shown“ (`validTips`, `tips.js:52-76`) – Pausen passen nicht in diese Form, Feiern könnten verdrängt werden; ein eigenes Feld ist sicher für alte Clients |
| A12 | Serien-Tipp `streak` behalten? | in Meilensteine überführen und aus `TIPS` entfernen; gezeigte Stände übernehmen; Einfach-Maßnahme 3.2 übernehmen bzw. abschließen | eine Sache, ein Ort; keine doppelte Feier |
| A13 | Meilensteine für Gewicht, Volumen, Versagen, Tagesserien? | nein | würde Belastung statt Regelmäßigkeit belohnen (G) |
| A14 | Abzeichen nach Löschen einer Einheit? | Bedingung neu gerechnet, kann wieder gesperrt sein | keine falschen Angaben; `celebrated` verhindert nur Doppelfeiern |
| A15 | Wdh-Rekorde live in der Einheit? | nein, nur Auswertung | jedes neue Gewicht wäre ein Rekord und entwertet den Bestwert-Hinweis |
| A16 | Wdh-Rekorde für Eigengewicht/Zeit? | nein (Musterbuch) | keine Gewichtsstufen bzw. Bestwert steht schon in den Kennzahlen |
| A17 | Neue Quellen in `sources.js`? | keine; Paket 3 nutzt [1], [3], [6], [14], [55] und aus #29 [80], [84]; die ACWR-Quellen bleiben im Konzept/Protokoll; [82] wird nicht als Beleg der Ø-Linie verwendet | die App zitiert die ACWR-Kritik nirgends; vermeidet Nummernkonflikte mit Einfach E4/#29 U2 (exakte Liste in `sources.test.js`) |
| A18 | Was, wenn [80]/[84] bei P3-2/P3-5 noch nicht in `sources.js` stehen (U2 nicht gemergt oder die Lesart „Zusammenfassung am Original“ nicht bestätigt)? | „Was ist Trainingslast?“ nennt dann „Session-RPE nach Foster“ ohne Klammerzitat wie heute (`+page.svelte:272`), Meilenstein-„Warum?“ nur mit [55] | keine unaufgenommene Nummer in der Oberfläche (CLAUDE.md: „nie nackte Nummern“, `sources.test.js` prüft Klammerzitate) |
| A19 | Reihenfolge zu Paket 4 (Backlog: P3 vor P4; P4-Konzept: P4 vor Freunde)? | Paket 3 funktioniert in beiden Fällen: Ist P4-2 bei P3-1 schon gemergt, zeigt P3-1 Aktivitätstage selbst (Art-Punkt aus P4-2 im Monatskalender, Tagesliste, Heatmap-Minuten aus `countsForWho`); sonst ergänzt P4-2 dies am offen gebauten Kalender. Trainingslast und Meilensteine bleiben in beiden Fällen ohne Aktivitäten | P4 nennt dieselbe Darstellung (`koerper-p4.md`, Abhängigkeit „Paket 3“); keine Doppelarbeit, keine Lücke |
| A20 | Was heißt „Soll erfüllt“ (Monat/Jahr, Meilensteine, #29 S22)? | jeder Soll-Teil > 0 erreicht (Kraft und Zone 2); Wochen ohne Soll zählen nicht; laufende Woche nur, wenn schon erfüllt; eine Funktion `weekMet` | „Soll“ zeigt die App immer als Krafttage und Zone 2; eine Zahl, ein Begriff (Einfach-Leitlinie 5); die Serie bleibt bewusst beim Kraft-Soll (bestehend, Badge-Titel „mit erfülltem Kraft-Soll“) |
| A21 | Wo startet „Serie pausieren“? | nur über die Zeile „Serie“ in Auswertung → Überblick (Woche); das Startseiten-Badge zeigt nur an | die Wochenkarte der Startseite führt nach Einfach E3 als Ganzes nach /auswertung; keine verschachtelten Bedienelemente, eine Hauptaktion je Ansicht |
| A22 | Bestandsdaten beim ersten Start von P3-5? | bereits erreichte Meilensteine still als gefeiert eintragen | sonst stünde beim ersten Öffnen ein Raster voller „Neu“ für längst Erreichtes (Einfach-Leitlinie 6) |

---

## 7 PR-Schnitte, Tests, Risiken, Abhängigkeiten

Jeder Schnitt: eigener Branch + PR, Tests im selben Commit, vor dem Commit `npm run test:unit`, `npm run build`, `npm run test:e2e` (bei P3-4 zusätzlich `cd backend && go vet ./... && go test ./...`), Design-Review 390/360 px hell/dunkel, CLAUDE.md abgleichen, Eintrag in `docs/protokoll.md`.

| PR | Inhalt | Tests | Risiken |
|---|---|---|---|
| **P3-1 Zeitraum, Kalender, Heatmap** | `periodRange`, `periodSummary`, `weekMet`, `weekSummary({ from, to })` in `stats.js`; `lib/calendar.js`; `PeriodNav.svelte`, `MonthCalendar.svelte`, `YearHeatmap.svelte`; Tab „Überblick“ mit Segment und Blättern, URL `z`/`d`, Weiterleitung `?tab=woche`; Monats- und Jahrestabellen; Sätze je Muskelgruppe für gewählte Woche (Soll nur laufende, Ø relativ zur gewählten); ggf. #29 S22 auf `weekMet` umstellen; ggf. Aktivitätstage (A19) | Unit `stats.test.js` (ISO-Donnerstag an Monats-/Jahresgrenzen 2026/2027, KW 53 in 2026, Sommerzeitwechsel, `weekSummary` ohne neue Parameter byte-gleich, `weekMet` mit Kraft-/Zone-2-/ohne Soll, laufende Woche), `calendar.test.js` (Raster, Stufen 0/29/30/59/60/89/90, Outbox-Einheit, zwei Einheiten am Tag, Tage vor `created`); E2E neu `zeitraum.spec.js` mit `timezoneId: 'Europe/Vienna'` (Blättern, „vor“ gesperrt, Tag antippen → Liste → Bearbeiten, Heatmap-Monatsknopf → Monat, offline mit Cache, URL nach Neuladen), `auswertung.spec.js` angepasst (Tab-Name, `?tab=woche`), `ui.spec.js` (Touch-Ziele Kalender ≥ 44 px bei 360 px, kein Seiten-Scroll trotz Heatmap), `ersterblick.spec.js` (Überblick je Ansicht: eine Primäraktion, ≤ 4 Kennzahlen), `whitespace.test.js`, `themeColor.test.js` (keine Hex-Werte in neuen Komponenten) | Zeitzonen (Tests rechnen nur in Europe/Vienna); Leistung bei vielen Einheiten (Map je Tag einmal je `entries`, `$derived`); Konflikt mit Einfach E3 am selben File – P3-1 erst nach E3 |
| **P3-2 Trainingslast und „Zuletzt belastet“** | `loadTrend` in `metrics.js`; Trainingslast im Zeitraum mit Ø 4 Wochen und Tabelle; `lastByGroup`, `recencyLevel` in `volume.js`; `BodyMap.svelte`; Erklärtexte | Unit `metrics.test.js` (Ø nur über bewertete Wochen, inkl. der Woche selbst, < 4 bewertete Wochen → kein Ø-Wert, Linie der Wochenlast schon ab 1), `volume.test.js` (Rumpf nur mit Rumpf-Übung, 0,5-Sätze zählen erst ab 1 je Tag, Aufwärm-/Drop-Sätze nie, Outbox, 28-Tage-Grenze, sechs Gruppen); E2E `auswertung.spec.js` (Liste immer sichtbar, kein Text „erholt“/„Risiko“/„üblicher Bereich“/„akut“/„chronisch“ auf der Seite – Negativprüfung), `sources.test.js` (Klammerzitate nur bekannte Quellen) | Text darf keine Erholungsaussage enthalten (Negativtest); SVG bei 360 px |
| **P3-3 Wdh-Rekorde je Gewicht** | `repRecords` in `records.js`; Abschnitt im Tab Übungen | Unit `records.test.js` (Gegengewicht umgekehrt, kg 0 ausgeschlossen, Datum des ersten Erreichens, „übertroffen“, Pokal an der jüngsten nicht übertroffenen Zeile, nur Arbeitssätze, Drops/Aufwärmen nie, 0,25-Raster); E2E `auswertung.spec.js` (Tabelle, Eigengewicht/Zeit/nur 0 kg → Leertext) | gering |
| **P3-4 Kontofeld `progress` und Serie pausieren** | Migration `<ts>_user_progress.js` (up/down, `maxSize` 10 000); `lib/progress.js` (`validProgress`, `mergeProgress`, Pausenregeln); `weekStreak(weeks, { paused })`; Zeile „Serie“ und Sheet „Serie pausieren“ in Überblick/Woche, Badge-Text Start (nur Anzeige), Markierung in Tabelle/Kalender; Import in `+layout.svelte`; `UndoToast`; Export-Allowlist und Feldtabelle des Freunde-Pakets | Go: Migration läuft durch (alle Tests mit allen Migrationen), `TestUsersPrivate` mit `progress`, `push_test.go` Wortliste um `"progress"`/`progress.`, `export_test.go` (Allowlist enthält `progress`); Unit `progress.test.js` (Montag/Sonntag, ≤ 4 Wochen, Abstand 1 Woche, Verlängern, Beenden, Merge zweier Geräte inkl. Rückgängig über `base`, unbekannte Schlüssel bleiben, Größe ≤ 10 000), `records.test.js` (`weekStreak` ohne Option byte-gleich, pausiert + nicht erfüllt übersprungen, pausiert + erfüllt zählt), `account.test.js` (`tl-progress` Kontodatum, nicht in `DEVICE_KEYS`), `push.test.js`/`localNotify.test.js`/`stats.test.js`/`health.test.js` (nichts aus `progress`); E2E `serie.spec.js` mit `timezoneId: 'Europe/Vienna'` (Pause anlegen, Rückgängig, offline anlegen und nachreichen, Badge-Text, Startseiten-Badge ohne eigenes Bedienelement), CI-Smoke unverändert gültig | Migration ist die einzige Schemaänderung: nach den Migrationen von #29/E7/Freunde/ggf. P4 einsortieren; userField-Merge muss Pausen zweier Geräte vereinen und Gelöschtes gelöscht lassen |
| **P3-5 Meilensteine** | `lib/milestones.js` (`MILESTONES`, `milestoneState`, `countRecords`, `newlyReached`); Raster in Überblick/Jahr, Zeile in Woche; Feier in `SessionSummary.svelte` mit einmal Haptik `success`; erster Start still (A22); Regel `streak` aus `TIPS` und aus `only` der Auswertung entfernen, Übernahme `streak:<n>` → `celebrated`; ggf. S22-Bestwertzählung auf `countRecords`; CLAUDE.md „Tipps: 12 Regeln“ → 11 | Unit `milestones.test.js` (Schwellen genau, Serie mit Pause, Bestwerte chronologisch ohne „erstes Mal“, Neu-Rechnung nach Löschen, erster Start ohne Feier, Übernahme aus `tips.seen`, nie doppelt, gesperrtes `tips` verschiebt nur die Übernahme), `tips.test.js` (11 Regeln, `streak` fehlt, alte `seen`-Einträge bleiben), `summary.test.js`; gemeinsamer Test S22 ↔ Meilenstein (gleiche Bestwertzahl); E2E `tips.spec.js` angepasst, neu `meilensteine.spec.js` (Feier einmal, Haptik einmal über `window.__tlHaptic`, nach Neuladen nicht erneut, reduzierte Bewegung nur Deckkraft, Bestandskonto ohne „Neu“), Datenschutz-Tests wie P3-4 | `countRecords` muss mit #29 S22 dieselbe Zahl liefern (gemeinsame Funktion, gemeinsamer Test); Rechenzeit `findRecords` chronologisch (je Übung einmal sortieren, Ergebnis je `entries` merken); Paket 5+6 ändert `pickTips` – Merge-Konflikt in `tips.js` möglich, Reihenfolge nach Backlog: P3 vor P56 |

**Reihenfolge innerhalb des Pakets:** P3-1 → P3-2 (nutzt Zeitraum) · P3-3 unabhängig (kann parallel zu P3-1) · P3-1 → P3-4 (Markierung im Kalender, Zeile „Serie“ im Überblick) → P3-5 (Meilensteine brauchen `progress.celebrated`, `weekMet` und die Serie mit Pausen).

**Abhängigkeiten zu anderen Paketen**
- **#29 Plan aktualisieren:** U2 bringt die Quellen [80] Foster und [84] Teixeira in `sources.js` (A18 regelt den Fall davor); S22 „Erfolge“, Monat/Jahr und Meilensteine teilen `weekMet` und `countRecords` (P3-1 bzw. P3-5 stellen S22 darauf um, falls nötig). #29 U1 (`plan_trace`) wird von Paket 3 nicht gebraucht.
- **Redesign R1–R7:** Tokens `--chart-1…5`, `--chart-grid`, `--chart-trend`, `--record`/`--record-ink`, `--on-color` (R1; heute in `app.css` nur `--chart-1`/`--chart-2`), `Segment`/`SectionTitle`/`Chip` (R2), Leerzustände und Skelette (R7). Paket 3 kommt als Teil von „R8 Neue Pakete“ danach.
- **Einfach & Onboarding:** E1 (Wortliste: „Weitere Einheiten“, „Weiteres Cardio“, „Anstrengung x/10“, `ersterblick.spec.js`), E2 (Export unter Einstellungen → Daten, damit drei Tabs) und E3 (Kacheln 6 → 2, Trainingslast als Aufklapp-Bereich, Wochenkarte der Startseite als Link, Leerzustand Auswertung) müssen vorher gemergt sein; Paket 3 ändert diese Teile nicht erneut. Maßnahme 3.2 (Meilenstein-Erfolgszeile) übernimmt bzw. schließt P3-5 (A12).
- **Freunde:** Kein Teilen zwischen Konten (Freunde sehen nichts voneinander). P3-4 nimmt `users.progress` in die Export-Allowlist und die Feldtabelle der Verschlüsselung („bleibt Klartext“) auf; P3-5 berücksichtigt den Zustand `locked` von `tips` bei der einmaligen Übernahme.
- **Paket 4 (#26):** Aktivitäten im Kalender und in der Heatmap nach A19 (Übergaberegel je nach Reihenfolge); Belastungskurve und Meilensteine ohne Aktivitäten (P4 A7, „kein Abzeichen für Gewicht“); Zwischenziele liegen dort (B10).
- **Paket 5+6 (#27):** Teilkarte ohne Serie/Meilenstein (P56 E20); P56-1 ergänzt im Tipp `fatigue` einen Schlaf-Satz, P3 ändert `fatigue` nicht; P56 verweist für „Fragen an die Daten“ auf Paket 3 (Zeiträume, Wdh-Rekorde, Trainingslast) – keine Gegenleistung nötig.
- **Migrationen:** genau eine (`users.progress`), Zeitstempel bei P3-4 als nächster freier nach allen bis dahin gemergten.

**Nach dem Paket in CLAUDE.md nachziehen:** Struktur (`calendar.js`, `progress.js`, `milestones.js`, neue Komponenten), Datenmodell (`users.progress`), Fachliches (Zeitraum, „Soll erfüllt“, Kalender, Trainingslast ohne ACWR, „Zuletzt belastet“ ohne Erholung, Serie pausieren, Meilensteine, Wdh-Rekorde), Tipps „11 Regeln“, Kontofelder-Liste in der `userField.js`-Zeile und im Layout-Import, Tests-Liste (`zeitraum.spec.js`, `serie.spec.js`, `meilensteine.spec.js`), Designkonzept 11.6 (Belastungskurve, Körperkarte, Serie pausieren wie hier) und Musterbuch-Abschnitte entsprechend.

---

## 8 Nutzerhandlungen

Keine zwingend. Paket 3 braucht weder Secrets noch Gerätetests: alles läuft in Web-App und iPhone-App gleich, ohne Netz aus dem Cache und ohne neue Berechtigungen (die Haptik der Meilenstein-Feier nutzt den bestehenden Weg `haptic.js`). Die iPhone-App bekommt die Änderungen mit dem nächsten TestFlight-Build; fehlen dort die Apple-Secrets (eigener Backlog-Punkt), funktioniert die Web-App vollständig und die alte App bleibt kompatibel (Abschnitt 5).

---

## 9 Gegenprüfung (4. 12. 2026)

Adversarial gegen Code (`0e0c376`), Konzepte und Quellen geprüft; die Korrekturen sind oben eingearbeitet.

- **Code-Aussagen:** bestätigt `buildEntries` (`auswertung/+page.svelte:44`), `weekSummary` mit `load`/`rated` und Vorgabe `weeks = 8` (`stats.js:188-221`), `isoWeek` (`stats.js:166`), `weekStreak` (`records.js:106`), `sessionLoad` (`metrics.js:16`), `LineChart`-Optionen `trend`/`trendLabel`, `streak` mit `cooldownDays: 1, once: true, sources: [55]` und Schlüssel `streak:<n>`, `validTips` mit `MAX_SEEN`, `avgVolume` (4 Wochen vor `now`), `userField(field, fallback, normalize, { merge })`, Lucide 1.74.0 hat `circle-pause`, `person-standing`, `calendar-range`, `award`, `medal`, `lock`, `activity`, `trophy`, `footprints`. Korrigiert: `goalOf` braucht `catalog.templates`; `GROUPS` hat sechs Gruppen (nicht „große Gruppen“); Zeilen `tips.js:506-521` und `52-76`; Volumen-Abschnitt `+page.svelte:250-263`; Tipps verlinken nicht auf `?tab=woche`; die Zusammenfassung löst heute keine Haptik aus; die Auswertung hat heute keine Serien-Zeile (P3-4 legt sie an); `streak` steht auch in der `only`-Liste der Auswertung.
- **Quellen:** am Datensatz (Europe PMC) wörtlich nachgelesen: Foster 2001 (Zusammenfassung), ACSM 2011 (Zusammenfassung, keine Erholungsdauer), ACSM 2026 (Volltext, Häufigkeitssatz; kein Satz zu Erholungszeiten), Impellizzeri 2020 (zwei Zusammenfassungen), Meta-Analyse 2026 (Zusammenfassung, jetzt mit dem gefundenen kleinen Zusammenhang). Halson [82] nicht mehr als Beleg der Ø-Linie.
- **Widersprüche zu laufenden Paketen behoben:** Freunde-Konzept liegt vor (Export-Allowlist, Verschlüsselungstabelle, kein Teilen); Einfach E3 macht die Wochenkarte zum Link (Pause-Einstieg verlegt), Einfach 3.5 Tabellen als Aufklapp-Bereich, Einfach 3.2 Meilenstein-Zeile; Paket 4 Reihenfolge und Aktivitäten (A19); Paket 5+6 ändert `fatigue` (Formulierung „unverändert“ korrigiert); Designkonzept-Verweise (12.1 ist „Heute“, 12.2 „Geplant“); Decisions-Nummern A statt E.
- **Vorher offen, jetzt entschieden:** „Soll erfüllt“ (A20), Pause-Einstieg (A21), Bestandsdaten bei Meilensteinen (A22), Ø-Fenster inkl. der eigenen Woche, Leerzustand der Trainingslast (Linie ab 1 Woche, Ø ab 4), URL-Format je Zeitraum, Ø der Muskelgruppen für vergangene Wochen, Kalenderbreite bei 360 px, `maxSize` 10 000 statt 4 096 (rechnerisch zu knapp), Löschen im Merge.
