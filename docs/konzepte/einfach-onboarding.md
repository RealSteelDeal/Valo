# Einfach & Onboarding – Konzept

Stand 4. 12. 2026, gesamthaft überarbeitet nach den Entscheidungen vom 4. 12. 2026 (Abschnitt 6). Eigenes Paket in der Reihenfolge **#29 Plan aktualisieren → Redesign R1–R8 → Übungsmedien → Einfach & Onboarding → Freunde**.

Grundlage:
- 146 Screenshots im Format 390 × 844 (iPhone 12), hell und dunkel, in den Zuständen „neu“ (Konto ab Stichtag, ohne Daten) und „aktiv“ (Bestandskonto mit 11 Einheiten). Alle Daten stammen aus der Mock-API und sind fiktiv.
- das Inventar der Bedienelemente
- fünf Seitenprüfungen
- eine Analyse des heutigen Einstiegs
- die Recherchen `ziele-steuerung.md` (Ziele) und `bmi-uebungen.md` (Körpergewicht/BMI), das Konzept `plan-aktualisieren.md` (#29) und die zusammengeführte Quellenliste `quellen-neu.md`, alle im selben Ordner. Ihr Inhalt wird hier nicht wiederholt, nur die entschiedenen Regeln stehen knapp in 4.2.

Vorrang: Wo die Recherchen von den Entscheidungen abweichen, gelten die Entscheidungen (Abschnitt 6). `bmi-uebungen.md` Abschnitt 5 beschreibt B5 (automatisch umsortieren mit Leitplanken). Alle Quellennummern in den Hilfsdateien folgen `quellen-neu.md` (neue Nummern 61–86); dort steht auch, welche davon zitierfähig sind.

Ablage:
- Screenshots: lokale Arbeitskopie, nicht im Repo. In den Tabellen steht nur der Dateiname.
- Code: Pfade beziehen sich auf `web/src/`. Zeilennummern = Stand `main` (Commit `a49727a`, Puls-Branch als #40 gemergt; `web/src` ist identisch mit dem früher genannten Puls-Commit `7391e41`). Eine ältere lokale Kopie des Codes (nicht im Repo) weicht in einigen Dateien um bis zu ~45 Zeilen ab.
- Grenzen der Grundlage: nur Web-App (keine Capacitor-Zustände: Pulsgurt, Apple Health, lokale Mitteilungen), nur 390 px (360 px nicht geprüft), „neu“ nur hell, keine Offline- und Upload-Fehler-Zustände fotografiert (siehe 3.10). Onboarding, Ziel- und BMI-Wirkung gibt es noch nicht, also auch keine Screenshots davon.

Kennzeichnung:
- **(UX)** = allgemeines UX-Wissen, unbelegt
- **(G)** = Gestaltungsentscheidung, **(F)** = Faustregel
- **[n]** = Quelle in `sources.js`. **[61]–[86]** sind neu (`quellen-neu.md`) und stehen noch nicht in `sources.js`. Bis zu ihrer Aufnahme (61–79 in PR E4, 80–86 mit #29) stehen die betroffenen Stellen im Code als (G).

---

## 1 Kurzfazit

Die App bietet nicht zu viele Funktionen. Sie überfordert, weil alles **gleichrangig** auf der ersten Ebene steht. Einstellungen (4,4 Bildschirme), Trainingsprofil (4,2), „Einheit bearbeiten“ und „Nachtragen“ (4,4–4,5) sowie die Vorschau des Planvorschlags (3,6 Bildschirme) zeigen alles auf einmal. Startseite und Auswertung beginnen mit Kennzahl-Wänden, und die Hauptaktion steht unten am Rand oder unter der TabBar.

Am härtesten trifft es **neue Konten**:
- Der Standardplan wird still angelegt, ohne Frage.
- Die Startseite zeigt Kacheln mit Nullen.
- Beim Nachtragen sind sofort 28 Felder rot.
- Das Einschränkungs-Sheet ist mit einer Schulter-OP vorbelegt.
- Es gibt kein Onboarding.

Vieles ist schon vorbildlich:
- RIR-Zeile erst nach dem Satz
- „Aufwärmsätze“ nur vor dem ersten Satz
- Tipps erst mit Mindestdaten
- „Warum?“ und „Wie wird gerechnet?“ als Aufklapp-Bereich
- sofort speichern mit 5 s Rückgängig
- die Zusammenfassung nach der Einheit

Der Umbau ist deshalb vor allem **Umordnen, Zusammenlegen und Einblenden nach Bedarf**. Keine Funktion fällt weg. Nur reine Dubletten sind als „entfernen“ markiert.

Neu dazu kommen drei Bausteine:
- **Onboarding** (`/willkommen`): Zustimmung, Über dich, Training, Gesundheit, Dein Plan. „Plan übernehmen“ legt Routinen und Wochenplan in einem Schritt an, mit 5 s Rückgängig. Der Standardplan ist nur noch Alternative, „Später“ legt nichts an. Der Ablauf lässt sich über das Trainingsprofil und /plan erneut starten; wer schon eigene Routinen hat, kommt dabei zu „Plan aktualisieren“ (#29).
- **Ziele steuern den Vorschlag** (Z1–Z3): Ausdauer-Wochenziel innerhalb belegter Spannen, beim Abnehmen bis 250 min; schwererer Wdh-Bereich an der ersten Hauptübung, wenn Kraft vorne liegt; Vorrang beim Kürzen. Ohne Ziele bleibt der Vorschlag wie heute.
- **Körperdaten steuern die Übungsauswahl** (B4, B5): Die Vorliebe „Was fällt schwer?“ (Am Boden, Stoßbelastung) sortiert um. Ab BMI ≥ 30 geschieht das automatisch, aber nur umsortierend, sichtbar, mit „Nicht nötig“ abschaltbar und mit der Gegenprobe Taille/Größe. Nichts fällt weg.

---

## 2 Leitlinien (Entwurf für einen Abschnitt in CLAUDE.md)

### Einfach: drei Ebenen

**Ebenen**
- **Ebene 1 „Erster Blick“:** was am iPhone 12 (390 × 844) ohne Scrollen über der TabBar bzw. Safe Area sichtbar ist.
- **Ebene 2 „Bei Bedarf“:** Aufklappen (`Disclosure.svelte`), Sheet (`BottomSheet.svelte`), „Warum?“, Unterseite.
- **Ebene 3 „Für Kenner“:** Unterseiten der Einstellungen und dort Aufklapp-Bereiche „Genauer einstellen“ bzw. „Wie wird gerechnet?“.

**Ebene 1, prüfbar** (Prüfung in `tests/e2e/ersterblick.spec.js`, je Hauptseite in den Zuständen neu und aktiv):
1. **Genau eine Hauptaktion je Ansicht** in Primärfarbe. Alle anderen Aktionen sind Outline- oder Textknöpfe. (UX)
2. **Die Hauptaktion ist ganz sichtbar** über TabBar bzw. Safe Area. Ist der Inhalt länger als ein Bildschirm, steht sie fest unten: Speicherleiste bzw. Fußzeile im Sheet. (UX)
3. **Höchstens 3 Karten und höchstens 4 Kennzahlen** im ersten Bildschirm. (G)
4. **Keine Zahl ohne Bezug.** Jede Kennzahl hat ein Soll oder eine Einheit. Formeln, MET-Werte, Compendium-Codes, Standardfehler und Quellenlisten gehören auf Ebene 2 oder 3. (G)
5. **Fachbegriffe stehen im Alltagswort** (siehe Wortliste). Wo der Fachbegriff bleibt, ist eine Erklärung mit einem Tipp erreichbar („?“ oder Aufklapp-Bereich). Eine Sache hat überall dasselbe Wort. (UX)
6. **Einblenden nach Bedarf.** Ein Element erscheint erst, wenn es gilt: nach der Handlung, sobald Daten da sind, oder wenn etwas zu tun ist. Ein Status ohne Handlungsbedarf erscheint nicht (z. B. „Online“). (UX)
7. **Leere Zustände:** ein Satz, wofür die Fläche da ist, und eine Aktion. Keine Kacheln mit 0 oder „–“, keine Fehlerfarben vor dem ersten Versuch. (UX) Seit 18. 12. 2026 steht in großen Leerzuständen mit Platz ein Foto von Menschen beim Training statt des Symbols (Konzept `fotos.md`).
8. **Keine Dubletten** auf einem Bildschirm, z. B. denselben Text als Titel und als Unterzeile. (UX)

**Ebene 2**
- Im Sheet kommt die Entscheidung zuerst („was ändert sich, ist es besser?“), die Details danach in Aufklapp-Bereichen. (UX)
- Ist der Inhalt höher als die sichtbare Sheet-Höhe, steht die Hauptaktion fest unten.
- Sheets werden nicht gestapelt.

**Ebene 3 und Einstellungen**
- Die Startansicht `/einstellungen` ist eine gruppierte Liste. Jede Zeile hat Icon, Titel und eine einzeilige Kurzfassung bzw. einen Status. Die Liste passt in einen Bildschirm.
- Die Inhalte stehen auf Unterseiten.
- Ein Sammelbecken „Erweitert“ entfällt.
- Kenner-Schalter, die nur das Gerät betreffen, sind Gerätedaten (`DEVICE_KEYS`), alles andere sind Kontodaten.

**Nie verstecken**

Diese Punkte stehen immer auf Ebene 1, höchstens auf Ebene 2 mit sichtbarem Einstieg, nie auf Ebene 3:
- Markierung „Meiden“ und Hinweise „Mit Behandlungsteam klären“
- Hinweis „ärztlich klären“
- Abfrage des Schulterwerts und Tab „Schulter“ (seit 31. 12. 2026 beides nur mit Schulter-Einschränkung im Profil)
- Rückfragen zu Verwerfen, Löschen, Abmelden und Schlüssel widerrufen
- Offline- bzw. Upload-Status, solange Einheiten warten
- Warnung beim Weglassen der Schulter-Vorbereitung
- Rückgängig-Hinweise. Sie dürfen keine Aktion in einem Sheet verdecken.
- **Automatische Anpassungen des Vorschlags aus Körperdaten** (Zeile „Übungen ohne Boden zuerst, weil BMI ≥ 30“ mit „Warum?“ – seit Verschlanken N10 als Info-Knopf – und „Nicht nötig“). Sie stehen auf Ebene 1 der Vorschau, nie nur im „Warum?“ (Entscheidung B5).

**Nichts streichen.** Erlaubt ist Umordnen. Entfernt wird nur, was ausdrücklich als „entfernen“ markiert und begründet ist (Dublette).

**Wortliste** (eine Sache, ein Wort)

| Heute | Künftig |
|---|---|
| „Extra“ (Start), „Weitere“ (Tabelle), „Weitere Einheiten“ | **Weitere Einheiten** (Ist). Im Wochenplan bleibt „Bonus“ mit dem Zusatz „zählt nicht zum Soll“. |
| Diagramm „Aufwärmen“, Kachel „Weiteres Cardio“, Tabelle „Cardio“ (dieselbe Größe) | **Weiteres Cardio** |
| „RIR 2“ auf Satzknöpfen und im Verlauf | **„2 in Reserve“**. „RIR“ steht nur in Erklärungen in Klammern. |
| „Zone 2“ ohne Erklärung | **Zone 2** mit Erklärung „locker, du kannst noch in ganzen Sätzen sprechen; der Sprechtest entscheidet“ (G, wie bei den Pulszonen) |
| „Anstrengung 7“ | **Anstrengung 7/10** |
| Schulterwert: Abschluss „Schulter heute“ mit Skala „0 keine Beschwerden … 10 stark“, Bearbeiten „Schulter 3 / 10“ ohne Anker | **Schulter (0 = keine, 10 = stark)** mit „Warum?“ in Abschluss und Bearbeiten (Entscheidung 3; seit Verschlanken N10, 5. 12. 2026, als Info-Knopf „i“ mit Blase statt sichtbarem „Warum?“). Listen bleiben unverändert („Schulter 2“). |
| „Gerät frei“ | **Gerät nach Wahl** |

**Vorbilder aus der App** (so weitermachen):
- RIR-Zeile erst nach dem Satz, „Aufwärmsätze“ nur vor dem ersten Satz
- „Zählt als“ nur ohne Routine
- Fehler im Nachtragen-Schritt 1 erst nach „Weiter“
- „Wie wird gerechnet?“ mit Quellen als Aufklapp-Bereich
- umkehrbare Änderungen sofort speichern mit 5 s Rückgängig
- Speicherleiste nur bei Änderungen
- Vorschläge ändern nichts ohne „Übernehmen“
- Meiden- und Klären-Hinweis direkt an der Zeile im Picker
- die Zusammenfassung nach der Einheit als Muster für Ebene 1

---

## 3 Maßnahmen je Seite

Innerhalb jeder Tabelle stehen die Maßnahmen nach Wirkung sortiert.
- Ebene = Zielebene.
- Aufwand: k = klein, m = mittel, g = groß.

Kein Vorschlag ändert bestehende Datenformate (`set_logs`, `drops`, `cardio_logs`, `plan.budget.changes`). Alte Clients sind deshalb nicht betroffen. Neu und nur additiv sind:
- das Kontofeld `users.onboarding` (neue Migration, Abschnitt 4.7),
- zwei Schlüssel in `users.coach.prefs` (`floor`, `impact`, Abschnitt 4.2). Ältere Clients behalten unbekannte `prefs`-Schlüssel (`lib/coach.js:139-147, 289-295`).

### 3.0 Seitenübergreifend (Dubletten aus mehreren Prüfungen zusammengeführt)

| Element | heute | Vorschlag | Ebene | Wirkung | Aufwand | Beleg |
|---|---|---|---|---|---|---|
| Begriffe | Für eine Sache stehen 3–4 Wörter. Im Diagramm heißt Cardio ohne Zone 2 inhaltlich falsch „Aufwärmen“. | Wortliste aus Abschnitt 2 app-weit umsetzen | 1 | mittel | k | aktiv-auswertung-hell-view, aktiv-start-hell-view; `lib/WeekChart.svelte:42,94`, `lib/sets.js:31` |
| Rückgängig-Hinweis über offenem Sheet | verdeckt 5 s lang Knöpfe im Sheet; im Steuerungs-Sheet liegt er genau auf „Einheit verwerfen“ (zwischen „Training beenden“ und „Schließen“, `routes/einheit/+page.svelte:1403-1407`) | Hinweis über der Oberkante des Sheets platzieren, oder das Sheet bekommt unten Platz in Hinweishöhe. Rückgängig bleibt bei offenem Sheet möglich. | 1 | mittel | m | aktiv-sheet-steuerung-hell-view, aktiv-einheit-uebersicht-hell-view; `lib/UndoToast.svelte`, `lib/BottomSheet.svelte` |
| Kalorien-Herleitung | MET-Teilzeilen, Codes, Brutto, Standardfehler auf Ebene 1; kcal in jeder Listenzeile | Ebene 1 zeigt eine Zeile „≈ 237 kcal aktiv (214–377)“. Der Rest steht im Aufklapp-Bereich „Wie gerechnet?“. Listen zeigen keine kcal mehr (verschieben, nicht entfernen; die Werte stehen weiter in „Bearbeiten“ und in der Zusammenfassung). | 2 | mittel | k | aktiv-einheit-bearbeiten-hell-full, aktiv-einheiten-hell-view; `routes/einheiten/bearbeiten/+page.svelte:540-556` |
| Exporte | Tab „Export“ in der Auswertung, Körper-CSV getrennt auf /koerper | Beide unter Einstellungen → „Daten“ (Ebene 3). Am Ort bleibt ein Textlink. `?tab=export` leitet weiter, wie heute `?tab=gewicht`. | 3 | mittel | m | `routes/auswertung/+page.svelte:384-392`, `routes/koerper/+page.svelte:261-277` |
| Beschriftung Schulterwert | Der Abschluss zeigt die Skala („Schulter heute“, „0 keine Beschwerden … 10 stark“). Bearbeiten zeigt nur „Schulter 3 / 10“, die Listen nur „Schulter 2“. | Abschluss und Bearbeiten: „Schulter (0 = keine, 10 = stark)“ mit „Warum?“ (Disclosure `info`: „Der Wert zeigt Veränderungen über Wochen – im Tab ‚Schulter‘ und als Hinweis, wenn er steigt. Keine Diagnose.“). Listen bleiben unverändert. Gilt für jedes Konto, auch ohne Schulterbezug (Entscheidung 3; Revision 19. 12. 2026, Lukas: nur mit Schulter-Einschränkung im Profil). | 1 | gering | k | aktiv-einheit-abschluss-hell-full; `routes/einheit/+page.svelte:1174-1178`, `routes/einheiten/bearbeiten/+page.svelte:436-439` |

### 3.1 Startseite und Login

| Element | heute | Vorschlag | Ebene | Wirkung | Aufwand | Beleg |
|---|---|---|---|---|---|---|
| Reihenfolge | Woche → Körper → Heute. „Starten“ liegt bei y ≈ 732–780 und stößt an die TabBar (Oberkante ≈ 778), „Wenig Zeit?“ liegt darunter. Es gibt zwei orange Hauptknöpfe („Eintragen“, „Starten“). | Heute-Karte direkt unter den Kopf, dann Woche, dann Körper. „Eintragen“ wird Outline-Knopf, Primärfarbe nur für „Starten“. „Wenig Zeit?“ ist dadurch sichtbar. | 1 | hoch | k | neu-start-hell-view, aktiv-start-hell-view; `routes/+page.svelte:233-306` |
| Heute-Karte nach erledigter Einheit | zeigt weiter „Heute geplant“ und ein großes „Starten“ | „Heute erledigt: Ganzkörper · 62 min · 21/21 Sätze“ mit Haken (`OkText`). „Nochmal starten“ als Outline-Knopf. Erledigt zählt auch aus Outbox und Nachtragen. **Vorgezogen und umgesetzt (Paket heute-erledigt, `docs/protokoll/2026-12-04-heute-erledigt.md`).** | 1 | hoch | m | aktiv-start-nach-einheit-hell-view |
| Karte „Plan einrichten“ (neu) | – (heute wird still angelegt) | Bei `onboarding.state = later` bzw. ohne Entscheidung (offline beim ersten Start): schließbare Karte „Plan einrichten“ an der Stelle der Heute-Karte, führt zum gespeicherten Schritt. „Starten“ der globalen Standardvorlagen bleibt darunter erreichbar. Schließen blendet sie aus, „Plan einrichten“ bleibt auf /plan und im Trainingsprofil. | 1 | hoch | k | Abschnitt 4.4 |
| Wochenkarte | Kalender und 3 Kacheln sagen dasselbe. „Extra“ ist unerklärt, die Farben haben keine Legende. | Kalender plus eine Zeile „Kraft 2/2 · Zone 2 50/40 min“. Die Karte als Ganzes führt zu /auswertung. „Weitere Einheiten“ steht dort (zusammenlegen). | 1 | mittel | k | aktiv-start-hell-view; `+page.svelte:233-266` |
| Laufende Einheit | Knopf „Laufende Einheit fortsetzen“ (Primär) über der Woche, dazu bleibt „Starten“ der Heute-Karte als großer, gesperrter Primärknopf („Andere Einheit läuft“) | „Fortsetzen“ ist die einzige Primäraktion und steht ganz oben. Die Heute-Karte zeigt statt des gesperrten Knopfs eine Textzeile „Läuft gerade – erst abschließen“, „Wenig Zeit?“ ausgeblendet. Bei `live.s.ended` heißt der Knopf weiter „Einheit abschließen“. | 1 | mittel | k | `routes/+page.svelte:226-231, 300-303` (kein Screenshot) |
| Leere Woche (neues Konto) | 3 Kacheln mit 0. Plantage vor der Kontoerstellung sind gestrichelt und wirken wie verpasst. | Bis zur ersten Einheit: „Diese Woche geplant: 2 Krafttage · 1 Ausdauertag“. Tage vor `users.created` neutral darstellen. **Nicht** `goal_log[0].from`: `adoptStandardPlan` schreibt dort `2000-01-03` (`lib/onboard.js:49`). | 1 | mittel | k | neu-start-hell-view; `+page.svelte:89-106, 247-264` |
| Badge „Online“ | immer sichtbar | Nur offline oder bei wartenden Einheiten zeigen | 1 | mittel | k | aktiv-start-hell-view; `+page.svelte:213-223` |
| Letzte Einheiten | Zeilen voller Zahlen, doppelt zum Tab „Einheiten“ (11 Zeilen sind ein Mock-Artefakt) | Eine Zeile „Zuletzt: Mi 02.12. · Kraft · 62 min · Schulter 2“ (Schulterwert bleibt) plus Link „Alle Einheiten“ | 2 | mittel | k | aktiv-start-hell-full; `+page.svelte:329-351` |
| „Wenig Zeit?“ | volle Breite unter „Starten“, heute verdeckt | Timer-Icon-Knopf (44 × 44) neben „Starten“, gleiches Muster wie unter „Weitere Routinen“ | 1 | mittel | k | aktiv-start-hell-view |
| Sheet „Wenig Zeit?“ | Vorschau mit 4 fast gleichen Zeilen „Weniger Sätze: Supersatz …“ | Zusammengefasst „Kraft: je Supersatz 1 Satz weniger (4×)“, Einzelzeilen im Aufklapp-Bereich „Details“. Die Warnung zur Schulter-Vorbereitung bleibt immer sichtbar. Das gespeicherte `changes`-Format bleibt unverändert. | 2 | gering | m | aktiv-sheet-wenig-zeit-hell-view; `lib/budget.js` |
| Block-Chips der Heute-Karte | 4 Chips auf 2 Zeilen | eine Zeile „Aufwärmen → Schulter → Kraft → Ausdauer“ | 1 | gering | k | aktiv-start-dunkel-view |
| Login | kein Hinweis, woher ein Konto kommt | eine Zeile „Zugang bekommst du von der Person, die dich eingeladen hat.“, Aufklapp-Bereich „Passwort vergessen?“ (für das Freunde-Paket) | 1/2 | gering | k | neu-login-hell-view; `+page.svelte:199-208` |

### 3.2 Einheit (im Studio)

| Element | heute | Vorschlag | Ebene | Wirkung | Aufwand | Beleg |
|---|---|---|---|---|---|---|
| Partner im Supersatz | Nach Satz 1 an der Beinpresse liegt der Latzug unter dem Falz. Man scrollt bei jedem Satz mit einer Hand. | Nach dem Erfassen die Partnerkarte in den Blick scrollen, bei reduzierter Bewegung ohne Animation. **Konflikt:** Die RIR-Zeile erscheint unter dem Raster der *gerade erfassten* Übung; ein sofortiges Scrollen schiebt sie aus dem Blick. Daher scrollen erst nach der RIR-Wahl bzw. beim nächsten Tipp, oder nur so weit, dass RIR-Zeile und Kopf der Partnerkarte zusammen sichtbar sind (Variante im E2E-Test festlegen). Wisch-Geste und Pausen-Panel bleiben bedienbar. | 1 | hoch | m | aktiv-einheit-satz-erfasst-hell-full; `routes/einheit/+page.svelte:473-495` |
| Abschluss „Einheit speichern“ | erst nach 1,8 Bildschirmen | Leiste fest unten mit Safe Area. Bei Fokus in einem Eingabefeld ausblenden. „Zurück zum Training“ als Outline-Knopf daneben. | 1 | hoch | k | aktiv-einheit-abschluss-hell-full; `+page.svelte:1219-1220` |
| Cardio-Teile im Abschluss | Ohne gewähltes Gerät komplett offen: 6 Knöpfe, Minuten, Ø Puls | Immer zugeklappt mit Kurzzeile „Aufwärmen · Gerät wählen · 10 min“. Ø Puls nur aufgeklappt. | 2 | mittel | k | aktiv-einheit-abschluss-hell-full |
| Timer-Schritt | 6 Aktivitätsknöpfe vor dem Ring, dazu dauerhaft −5/−1/+1/+5 | Mit Vorbelegung einzeilig „Crosstrainer · Ändern“. Die Dauer-Knöpfe erscheinen nach Tipp auf „von 10 min“. | 2 | mittel | m | neu-einheit-schritt1-hell-full; `+page.svelte:1106-1144` |
| Dubletten im Schritt | Crumb = Titel, Block- und Item-Hinweis fast gleich, „Schritt 1/7“ steht doppelt (Kopf und Navigation) | **entfernen** (Begründung: dieselbe Information zweimal, keine Funktion betroffen). Im Kopf steht nur der Routinenname, der Zähler unten in „Übersicht“. Erledigt für den Kopf: dort steht jetzt „x/y Sätze“ ([einheit-fortschritt.md](einheit-fortschritt.md)). | 1 | mittel | k | neu-einheit-schritt1-hell-full; `+page.svelte:952, 965-967, 998` |
| „Drop-Satz“ | nach jedem ersten Arbeitssatz für alle sichtbar | Ebene 2: „Drop-Satz hinzufügen“ im Satz-Sheet. Ebene 3: Schalter „Drop-Sätze direkt anbieten“ unter Im Studio (Gerätedaten). Vorgabe **an**, sobald im Auswertungs-Cache oder in der Outbox ein Drop-Satz vorkommt, sonst aus – sonst wird eine Studio-Aktion für Konten, die sie nutzen, unbemerkt um einen Tipp schwerer (einhändig: Satz antippen → Sheet → Drop). | 2/3 | mittel | m | aktiv-einheit-satz-erfasst-hell-view; `+page.svelte:1102-1104` |
| „RIR 2“ auf dem Satzknopf | Abkürzung ohne Erklärung | „2 in Reserve“ (Platz auf dem Satzknopf bei 360 px prüfen, notfalls „2 Res.“ nur dort). In der RIR-Zeile „Was heißt das?“ (ein Satz, Quelle [13] Helms 2016). Gespeichertes `rpe` bleibt; die CSV-Spalte „RIR“ nutzt `rirLabel`, nicht `effortText`, und bleibt unverändert. | 1 | mittel | k | `lib/sets.js:31`, `lib/stats.js:242` |
| Erster Satz ohne kg (neues Konto) | wird still als „0 kg × 15“ erfasst | Hinweis „Satz 1 ohne Gewicht erfasst – antippen zum Ändern“. 0 kg bleibt erlaubt. | 1 | mittel | k | neu-einheit-satz-erfasst-hell-view |
| Erklärtext zum Supersatz | steht in jedem Supersatz-Schritt | nur im ersten Supersatz-Schritt der Einheit. Eigene Block-Hinweise erscheinen weiter immer. | 2 | gering | k | aktiv-einheit-satz-erfasst-hell-view |
| „Verlauf und Notiz“ ohne Verlauf | öffnet „Noch keine früheren Sätze“ | als „Notiz und Gewichtsschritt“ bzw. bei Scheiben-Übungen „Notiz und Scheiben“ beschriften (`aria-label` bleibt). Nicht nur „Notiz“: Das Sheet trägt auch Scheibenrechner bzw. „Kleinster Gewichtsschritt“, die sonst unauffindbar würden (`routes/einheit/+page.svelte:1000-1001`). | 2 | gering | k | neu-einheit-satz-erfasst-hell-view |
| Pausen-Panel | „Danach“ steht unter dem Falz (nur aus dem Code) | Zeile „Danach: Latzug, Satz 1“ im Panel (vorgezogen als „Gleich: …“, siehe [einheit-fortschritt.md](einheit-fortschritt.md)) | 1 | gering | k | `+page.svelte:1225-1237` |
| Sheet „Übersicht“ | Unterzeile wiederholt den Titel. „Training beenden“ ist Primärknopf. | Unterzeile nur mit Mehrwert (**entfernen** der Dublette). „Training beenden“ als Outline-Knopf. | 2 | gering | k | aktiv-einheit-uebersicht-hell-view |
| „+ Weiteres Gerät“ | Text-Plus | Lucide `plus` | 2 | gering | k | `+page.svelte:1147, 1216` |
| Zusammenfassung | Meilenstein-Tipp mit 4 Bedienelementen, „Dauer 0 min“ | Meilensteine als eine Erfolgszeile mit „Warum?“, ohne „Verstanden“. Unter 1 min „< 1 min“. | 2 | gering | k | aktiv-zusammenfassung-hell-view; `lib/SessionSummary.svelte:53,74` |

### 3.3 Einheiten, Bearbeiten, Nachtragen

| Element | heute | Vorschlag | Ebene | Wirkung | Aufwand | Beleg |
|---|---|---|---|---|---|---|
| Fehleranzeige Schritt 2 | `show = (k) => (tried \|\| form) && errors[k]` – da `form` immer gesetzt ist, wirkt `tried` nicht. Beim neuen Konto sind alle 28 kg- und Wdh-Felder (7 Übungen × 2 Sätze × 2) sofort rot. | Fehler erst nach dem ersten Speicherversuch bzw. nach Verlassen des Feldes. Datum und Dauer weiter sofort. | 1 | **hoch** | k | neu-nachtragen-2-hell-full; `routes/einheiten/bearbeiten/+page.svelte:60, 455-475` |
| Nicht gemachte Übungen beim Nachtragen | jeden Satz einzeln per X löschen | A: Knopf „Nicht gemacht“ je Übung mit 5 s Rückgängig. B: leere Zeilen beim Speichern überspringen, mit Hinweis. Empfehlung A (kein Eingriff in `validate`). | 1 | hoch | m | neu-nachtragen-2-hell-full; `lib/edit.js:151-162` |
| Vorbelegte Übungen (Nachtragen) | 7 volle Satzraster, 4,4 Bildschirme | Kurzzeile „Beinpresse · 3 × 42,5 kg × 12“, aufklappbar. Übungen mit Fehler oder ohne Vorwert sind offen. Nur bei `?neu`. | 2 | mittel | m | aktiv-nachtragen-2-dunkel-full |
| Detailfelder Ausdauer | Watt, km/h, Steigung und Ø Puls immer offen, meist leer | Aufklapp-Bereich „Intensität und Puls“, offen, sobald ein Wert gesetzt ist | 2 | mittel | m | aktiv-einheit-bearbeiten-hell-full; `+page.svelte:487-509` |
| Listenzeile | 4 Textzeilen, kcal bricht um | Zeile ohne kcal (siehe 3.0), „Anstrengung 7/10 · Schulter 2“ (Schulter unverändert) | 1 | mittel | k | aktiv-einheiten-hell-view; `routes/einheiten/+page.svelte:110` |
| Liste leer | „Noch keine Einheit erfasst.“ | „Hier erscheinen deine Trainings. Starte eins auf der Startseite – oder trag ein vergangenes nach.“ mit Knopf „Zur Startseite“ | 1 | mittel | k | neu-einheiten-hell-view |
| Energie ohne Profil (Nachtragen) | Knopf führt nach /einstellungen und damit aus dem Formular | Grau gesetzte Zeile ohne Knopf. Das Profil kommt künftig aus dem Onboarding. | 2 | mittel | k | neu-nachtragen-2-hell-full |
| Volumen | im Abschnittskopf, ohne Werte „Volumen –“ | Kontrollzeile am Ende der Sätze, ohne Werte nicht anzeigen | 2 | gering | k | aktiv-einheit-bearbeiten-hell-view |
| Letzte Satzzeile löschen | Übung verschwindet still | 5 s Rückgängig | 1 | gering | k | `+page.svelte:186-189` |
| Satzknopf | nicht als bedienbar erkennbar | Chevron oder einmaliger Hinweis „Satznummer antippen: Art und Reserve“ | 2 | gering | k | aktiv-einheit-bearbeiten-hell-full |
| „Andere Routine“ | eingerückter Link | im Untertitel „Ganzkörper · Krafttag · Ändern“ | 1 | gering | k | neu-nachtragen-2-hell-view |
| Schritt 1 ohne Routinen | (künftig möglich durch „Später“ im Onboarding) | direkt „Ohne Routine“ mit „Zählt als“ | 1 | gering | k | `+page.svelte:396-413` |

### 3.4 Körper

| Element | heute | Vorschlag | Ebene | Wirkung | Aufwand | Beleg |
|---|---|---|---|---|---|---|
| 6 Kennzahl-Kacheln | Zahlenwand, BMI- und Taillen-Einordnung im ersten Blick. Beim neuen Konto 6 Kacheln mit Strich. | Ebene 1: Gewicht (Ø 7 Tage) und 30 Tage, Ziel nur wenn gesetzt (sonst Link „Ziel festlegen“). Ebene 2: „Weitere Werte“ mit BMI, Taille/Größe und Körperfett, jede Kachel nur mit Daten. Weg zu „Größe und Ziel“ bleibt. | 2 | hoch | m | aktiv-koerper-hell-view, neu-koerper-hell-full; `routes/koerper/+page.svelte:199-235` |
| Eintragen nach heutigem Eintrag | volles Formular plus 2 Zeilen Ersetzen-Hinweis | kompakt „Heute: 84,2 kg · Ändern“. Der Hinweis erscheint erst im Formular. | 2 | mittel | m | aktiv-koerper-hell-view |
| Einträge | 20 Zeilen, Seite 3,4 Bildschirme | 5 Zeilen, „Alle Einträge“ klappt in der Seite auf (kein Sheet, weil „Bearbeiten“ ein Sheet ist). CSV siehe 3.0. | 2 | mittel | k | aktiv-koerper-hell-full |
| Auswahl „Wert“ | Auswahl mit nur „Gewicht“ | nur ab 2 Werten zeigen | 2 | gering | k | neu-koerper-hell-full |
| Messanleitung Taille | steht zweimal | im Formular eine Zeile mit Verweis auf „Wie wird gerechnet?“ (zusammenlegen) | 2 | gering | k | `+page.svelte:191, 285` |

Der BMI bleibt hier eine reine Anzeige auf Ebene 2. Seine neue Wirkung auf den Vorschlag (B5) zeigt nur die Vorschau selbst, nicht der Körper-Tab.

### 3.5 Auswertung

| Element | heute | Vorschlag | Ebene | Wirkung | Aufwand | Beleg |
|---|---|---|---|---|---|---|
| Leerzustand | 6 Kacheln mit 0 über der Karte. „Training starten“ liegt bei y ≈ 775 unter der TabBar. | Leerzustand zuerst. Statt der Kacheln die Zeile „Dein Wochenziel: 2 Krafttage · 56 min Zone 2“ mit Link /plan. | 1 | hoch | k | neu-auswertung-hell-view |
| Kacheln „Diese Woche“ | 6 gleichrangige Kacheln, das Diagramm liegt unter dem Falz | 2 Kacheln: Krafttage mit Unterzeile „+ 1 weitere Einheit“; Ausdauer „Zone 2 50/40 min · gesamt 70 · WHO 150“. Trainingslast und kcal unter „Mehr Kennzahlen“. | 2 | hoch | m | aktiv-auswertung-hell-view; `+page.svelte:190-226` |
| Trainingslast | Kachel und volles Diagramm | ein Aufklapp-Bereich „Trainingslast · diese Woche 659“ mit Diagramm und Erklärung (bleibt Ebene 2, der Tipp `fatigue` bezieht sich darauf) | 2 | mittel | k | aktiv-auswertung-hell-full |
| „Wochen im Detail“ | Tabelle mit 7 Spalten | Aufklapp-Bereich „Alle Wochen als Tabelle“, Spaltenköpfe ausgeschrieben | 2 | mittel | k | aktiv-auswertung-hell-full |
| Erklärung | „Wie wird das Soll berechnet?“ | „Was zählt hier?“ mit dem Satz zu Zone 2 (G) | 2 | mittel | k | `+page.svelte:241-247` |
| Tab „Übungen“ | Vorgabe Bankdrücken, ob trainiert oder nicht | Vorgabe ist die zuletzt trainierte Übung. Gruppen „Trainiert“ und „Weitere Übungen“. | 1 | mittel | k | `+page.svelte:35, 61, 301-305` |
| Tab „Export“ | gleichrangig mit Woche, Übungen und Schulter | siehe 3.0 (3 Tabs) | 3 | mittel | m | `+page.svelte:25, 144` |
| Legende Ausdauer | 4 Einträge auf 2 Zeilen | 2 Farbflächen, die Linien beschriften sich selbst (UX) | 1 | gering | k | `lib/WeekChart.svelte:40-45` |
| Sätze je Muskelgruppe | „Ø 4 Wo.“, halbe Sätze unerklärt, Klammerzitat | „Ø 4 Wochen“, Unterzeile „halbe Sätze = mitbeteiligte Muskeln“. Schwerpunkt-Hinweis mit „Warum?“ statt Klammerzitat. | 1 | gering | k | aktiv-auswertung-hell-full |
| Tab „Schulter“ leer | „Noch keine Einheit erfasst.“ | ein Satz zur Skala („0 = keine, 10 = stark“, wie 3.0). Der Tab bleibt für jedes Konto auf Ebene 1. | 1 | gering | k | `+page.svelte:352-383` |

### 3.6 Einstellungen

> **Revision (28. 12. 2026, Lukas „A: Kurze Liste“):** wieder eine Liste mit einer Seite je Thema, siehe Protokoll `2026-12-28-einstellungen-liste.md`. Der folgende Absatz ist damit überholt.
>
> **Revision (5. 12. 2026, Verschlanken V10 a / N14, gebaut in E2):** Statt der gruppierten Liste mit Unterseiten sind die Einstellungen eine Seite mit vier Gruppen (Training · Über dich · In der App · Konto) und Akkordeons mit Kurzfassung; Links nur für Routinen & Wochenplan, Trainingsprofil und Über die App. Die Zuordnung der Inhalte unten gilt weiter, nur liegen sie in Akkordeons statt auf Unterseiten. Grund und Entscheidungen: `docs/protokoll/2026-12-05-einfach-e2.md`.

| Element | heute | Vorschlag | Ebene | Wirkung | Aufwand | Beleg |
|---|---|---|---|---|---|---|
| Aufbau | 9 Abschnitte untereinander, rund 60 Bedienelemente, 4,4 Bildschirme. Der erste Blick ist ein Formular. | Gruppierte Liste mit Unterseiten (Vorbild iOS-Einstellungen, UX): **Über dich** (Körperprofil, Trainingsprofil) · **Training** (Routinen & Wochenplan) · **Mitteilungen** · **Im Studio** · **Tipps** · **Puls & Verbindungen** · **Daten** · Abmelden. Alle Inhalte bleiben, nur ihr Ort ändert sich. | 1/2 | **hoch** | g | aktiv-einstellungen-hell-full; `routes/einstellungen/+page.svelte:321-552` |
| Körperprofil | füllt den ersten Bildschirm, mit Zahlenwand zum Grundumsatz | Zeile „Mann · 38 J. · 180 cm · 84 kg“ (Beispiel). Formular auf der Unterseite und **als Komponente `ProfileFields.svelte` für das Onboarding**. Tagesbedarf als eine Zeile, Standardfehler und Herleitung auf Ebene 3. Unter den Feldern ein Satz, wofür die Werte dienen, inklusive „Gewicht und Größe können die Reihenfolge der Übungen im Planvorschlag ändern“ (B5). | 2 | hoch | m | aktiv-einstellungen-hell-view; `+page.svelte:331-368` |
| Zeile „Trainingsprofil“ (neues Konto) | unter der TabBar verdeckt | an zweiter Stelle. Solange leer, hervorgehoben: „2 Minuten · macht den Planvorschlag genauer“. | 1 | hoch | k | neu-einstellungen-hell-view |
| „Puls aus Apple Health“ | einziger Primärknopf der Seite („Import-Schlüssel erzeugen“) | Auf die Unterseite „Puls & Verbindungen“ (Ebene 3) als Sekundärknopf. **Offene Importe** erscheinen als Zähler in der Zeile auf Ebene 1. (Der Puls-Branch ist als #40 gemergt.) | 3 | hoch | k | neu-einstellungen-hell-full; `lib/HrImportSettings.svelte:91-105` |
| Puls | HFmax, Tanaka und Herzfrequenzreserve auf Ebene 1 | Zeile „Zone 2: 108–131 /min“. Unterseite mit Klartextsatz und Ruhepuls. HFmax und Methode unter „Genauer einstellen“. | 2/3 | mittel | m | `+page.svelte:377-427` |
| Mitteilungen | zwei Abschnitte; die Schalter wirken aktiv, obwohl das Gerät „Erst installieren“ meldet | eine Unterseite: oben der Gerätezustand, darunter die Schalter. Solange das Gerät nicht aktiv ist, stehen die Schalter in einem Aufklapp-Bereich (sie gelten am Konto, daher nicht ausblenden). | 2 | mittel | m | `+page.svelte:506-549` |
| Scheiben-Raster | 11 Chips für alle | Aufklapp-Bereich, solange keine Scheiben-Übung eingerichtet ist. Gewählte Chips mit Lucide `check`. | 3 | mittel | k | `+page.svelte:464-484` |
| Tipps | 6 Schalter | Zeile „Tipps · An“. Die Kategorien unter „Welche Tipps?“ (Ebene 3). | 3 | mittel | k | `+page.svelte:487-504` |
| Kurzfassung des Wochenplans | 2 Zeilen, schwer zu trennen | „Mo · Mi · Fr – 2 Krafttage, 1 Ausdauer“ (eigene Funktion, `planSummary` bleibt) | 1 | gering | k | `+page.svelte:195, 328` |
| Text Wochenrückblick | nennt immer „Schulter“ | „… und Schulterwert der Woche“. Der Text der Mitteilung bleibt. | 2 | gering | k | `+page.svelte:35` |

### 3.7 Trainingsprofil und Sheet „Einschränkung“

> **Ergänzt (5. 12. 2026, Verschlanken V11 b / N15, gebaut in E2):** Die drei Stufen bleiben; jede Frage ist zusätzlich ein Akkordeon mit der Antwort bzw. „Noch offen“ im Teaser, der Info-Knopf ersetzt „Warum fragen wir das?“, die Speicherleiste erscheint nur bei einer Änderung. `ProfileFields`/`CoachFields` als Komponenten folgen mit E7 (Onboarding), nicht in E2.

| Element | heute | Vorschlag | Ebene | Wirkung | Aufwand | Beleg |
|---|---|---|---|---|---|---|
| Vorbelegung im `RestrictionSheet` | Neu anlegen beginnt mit Schulter, operiert, 5 × Meiden, auch beim neuen Konto | Ohne Bereich und ohne Art beginnen. Seite, Art und Belastungen erscheinen nach der Wahl des Bereichs, dann vorgewählt wie heute (G). „Übernehmen“ bleibt bis zur Wahl gesperrt. | 2 | **hoch** | k | neu-sheet-einschraenkung-hell-view; `lib/RestrictionSheet.svelte:16-35` |
| 10 gleichrangige Karten (9 Fragen-Karten plus „Daten“) | 4,2 Bildschirme, Sicherheitsfragen erst an 7. und 8. Stelle | **Das Wichtigste:** Erfahrung, Tage und Zeit, Ziele, Gesundheit, Einschränkungen. **Genauer:** Alltag, Schwerpunkt, Geräte. **Vorlieben:** Aufteilung, Supersätze, Lieblingsübungen, „Was fällt schwer?“. Ziele stehen bei „Das Wichtigste“, weil sie den Vorschlag künftig steuern (Z1–Z3). Zugeklappte Bereiche zeigen ihre Kurzfassung im Titel. | 1/2 | hoch | m | aktiv-trainingsprofil-hell-full; `routes/einstellungen/training/+page.svelte:157-298` |
| Ziele | 24 Segmentknöpfe (6 Ziele × 4 Stufen). Heute wirkt nur „muskel gewählt“ als Bedingung des Tipps `far_from_failure` (`lib/tips.js:449`), das Gewicht nirgends. | Mehrfach-Chips. Ein gewählter Chip bekommt Gewicht 2 (G). Feinere Gewichtung im Aufklapp-Bereich „Gewichten“ mit einem Satz, was das Gewicht bewirkt: Wert innerhalb der Spanne (Ausdauer, Abnehmen), Vorrang beim Kürzen, Kraft vor Muskelaufbau (Z2, Z3). Ist „Gewicht“ gewählt, erscheint eine Zeile zum Zielgewicht: ohne Zielgewicht „Ohne Zielgewicht bringt das Ziel Gewicht nur das Gesundheits-Minimum ein“ (andere Ziele wirken weiter) mit Link „Zielgewicht festlegen“ (Sheet „Größe und Ziel“), mit Zielgewicht die Richtung („Abnehmen: mehr Ausdauer, Kraft bleibt“). Das Schema bleibt. | 1 | hoch | m | `+page.svelte:199-212`; `lib/coach.js:30-33` |
| „Was fällt schwer?“ (neu) | – | Zwei Schalter unter „Vorlieben“: „Am Boden (Hinlegen, Aufstehen, Stütz auf den Händen)“ und „Stoßbelastung (z. B. Laufen)“ → `coach.prefs.floor`/`impact`. Drei Zustände: an, aus, nicht festgelegt. Jedes Umschalten speichert sofort über `saveCoach` mit 5 s Rückgängig (wie Einschränkungen); zurück auf „nicht festgelegt“ geht nur über Rückgängig. `fromCoachForm` lässt `floor`/`impact` aus `base.prefs` unberührt (anders als `supersets`, `lib/coach.js:289-295`), damit „Speichern“ unten sie nicht setzt. Solange nicht festgelegt und die BMI-Automatik greift, steht dort „Automatisch an (BMI ≥ 30) · Nicht nötig“. Eine eigene Wahl gilt unabhängig vom BMI (B4, B5). | 2 | mittel | k | Abschnitt 4.2 |
| „Plan neu vorschlagen“ (neu) | – | Zeile bzw. Outline-Knopf oben in der Unterseite. Startet die Verzweigung aus 4.6: mit eigener Kraft-Routine „Plan aktualisieren“ (#29), sonst die Onboarding-Schritte Training bis Dein Plan, vorbelegt. Bei offenen Änderungen erst „Speichern?“ fragen. | 1 | hoch | k | Entscheidung „Neustart“; `plan-aktualisieren.md` 3 |
| Aktionen im Sheet „Einschränkung“ | „Übernehmen“ eine Bildschirmhöhe unter dem Falz | Fußzeile fest im Sheet. Notiz und „Warum?“ gemeinsam in einem Aufklapp-Bereich. | 1 | mittel | m | aktiv-sheet-einschraenkung-hell-full |
| Speichern | Leiste immer aktiv, drei Speicherregeln im Bereich „Über dich“ | A: Leiste nur bei Änderungen („Änderungen speichern“). B: automatisch speichern wie beim Körperprofil. Einschränkungen und „Was fällt schwer?“ bleiben „sofort mit Rückgängig“. Empfehlung A in diesem Paket. | 2 | mittel | m | aktiv-trainingsprofil-hell-view |
| Karte „Daten“ | Satz zur Vorschlagskarte auch bei neuen Konten. „Einschränkungen löschen“ auch ohne Einschränkungen. `window.confirm` | Satz nur bei `showLegacyCard`. Löschen nur mit Inhalt. Rückfragen als Bottom-Sheet (nicht über offenem `RestrictionSheet`, keine Stapel). Die Rückfrage beim Verlassen (`beforeNavigate`, Zeile 55; ebenso `einheiten/bearbeiten/+page.svelte:63-66`) bleibt `window.confirm`, weil `cancel()` synchron entscheiden muss. | 2 | mittel | k | neu-trainingsprofil-hell-full; `+page.svelte:103-115, 291-298` |
| Karte „Einschränkungen“ | an 7. Stelle | direkt nach „Gesundheit“, nie eingeklappt | 1 | mittel | k | `+page.svelte:235-267` |
| Fachbegriffe | Supersätze, Schwerpunkt, „Kleines Studio“ ohne Erklärung | je Begriff eine Unterzeile, z. B. Supersätze „zwei Übungen im Wechsel, spart Zeit“. Fachregeln bleiben im „Warum?“. | 1 | mittel | k | `+page.svelte:226-233, 276-289` |
| Zeilen der Belastungen | lange Labels brechen auf zwei Zeilen um | Kurzlabel, das volle Label als zweite, kleinere Zeile | 1 | gering | k | `RestrictionSheet.svelte:57-66` |

### 3.8 Plan, Planvorschlag, Neue Routine

| Element | heute | Vorschlag | Ebene | Wirkung | Aufwand | Beleg |
|---|---|---|---|---|---|---|
| Plan-Check-Karte | 3 Hinweise voll ausgeschrieben, rund 600 px. „Info“ steht gleichrangig. | Ein Hinweis plus „Alle Hinweise (n)“. **Meiden-Hinweise (`regel`) stehen immer alle und zuerst. Der Klären-Hinweis wird nie hinter „Alle Hinweise“ versteckt.** Info-Hinweise nur im Sheet. Keine Plan-Check-Regel zu BMI oder Körpergewicht (B5). | 1/2 | hoch | k | aktiv-plan-hell-full; `lib/PlanCheck.svelte`, `lib/plancheck.js:230` |
| Einstieg „Plan vorschlagen“ | Knopf „Plan vorschlagen“ öffnet `SuggestSheet` (`routes/plan/+page.svelte:384`) | Nach #29 heißt er „Plan prüfen & anpassen“ und verzweigt: mit eigener Kraft-Routine `/plan/aktualisieren`, sonst Neustart des Onboardings ab „Training“ (4.6). Der Textknopf „Ganz neuen Plan vorschlagen“ in „Plan aktualisieren“ führt ebenfalls zum Neustart. `SuggestSheet` geht damit im Onboarding auf (siehe nächste Zeile). | 1 | hoch | m | `plan-aktualisieren.md` 3 |
| Vorschau „Plan vorschlagen“ | Screenshot 3060 px hoch (3,6 Bildschirme), Entscheidung und „Anlegen“ am Ende | Als gemeinsame Komponente `PlanPreview.svelte` für Onboarding und Neustart: oben Kopf mit Ziel-Zeile (Z1–Z3) und ggf. BMI-Zeile (B5), Warnungen, Woche, Plan-Check-Kurzzeile und die Routinen zugeklappt („Ganzkörper A · ca. 62 min · 8 Übungen“). Die Hauptaktion steht fest unten. Übungen mit „Warum?“, Sätze je Gruppe und Regeln in Aufklapp-Bereichen. | 1/2 | hoch | m | aktiv-sheet-planvorschlag-vorschau-hell-full; `lib/SuggestSheet.svelte:186-252` |
| Neues Konto auf /plan | Plan-Check kritisiert den still angelegten Standardplan, „Plan vorschlagen“ erst bei ca. 1310 px | Fällt mit dem Onboarding weitgehend weg. Für den Zustand „Später“ dieselbe Karte „Plan einrichten“ wie auf der Startseite, oben. | 1 | hoch | m | neu-plan-hell-full |
| Zeile „Sätze je Woche“ | Zahlenwand ohne Maßstab | „Sätze je Muskelgruppe ›“ mit Einordnung aus den vorhandenen Prüfungen („Alle großen Gruppen dabei“). Die Zahlen stehen im Sheet. | 2 | mittel | k | aktiv-plan-hell-view |
| Einleitung der Vorschau | 3 Regeln mit Quellen vor dem Plan | Aufklapp-Bereich „So trainierst du mit diesem Plan“, Quellen bleiben | 2 | mittel | k | `SuggestSheet.svelte:188-193` |
| Schritt 2 und 3 des Sheets | Woche und Schalter doppelt | Entfällt mit dem Neustart: „Plan übernehmen“ legt Routinen und Woche in einem Schritt an. Bei Konten mit bestehendem Plan zeigt „Dein Plan“ nur die geänderten Tage als Vergleich (`ChangeList.svelte` aus #29). | 2 | mittel | m | `SuggestSheet.svelte:241-268` |
| Startpunkte „Neue Routine“ | 7 gleichrangig, vorgewählt ist „Leer“ | „Ganzkörper A/B (empfohlen)“ vorgewählt, dann „Kopie von <Kraft-Routine>“ und „Leer“. Der Rest unter „Weitere Startpunkte“. Namensfeld bei A/B ausblenden. | 2 | mittel | k | aktiv-sheet-neue-routine-hell-view |
| Rahmen des Vorschlags | „Aus deinem Trainingsprofil: nichts angegeben“ | „Mit Trainingsprofil wird der Vorschlag genauer“. Änderungen am Rahmen (Tage, Minuten, Aufteilung, Schwerpunkt, Ziele) werden ins Trainingsprofil zurückgeschrieben (Entscheidung 5). | 1 | mittel | k | neu-sheet-planvorschlag-rahmen-hell-view |
| Soll-Zeile | Zusatzsatz dauerhaft, „Zone 2“ ohne Erklärung | Zusatzsatz erst bei einer Änderung, Zone 2 nach der Wortliste | 2 | gering | k | `routes/plan/+page.svelte:372-378` |
| Ruhetage, Griffe | Ruhetage 57 px hoch, Griff immer sichtbar | Ruhetage 48 px (mindestens 44 px). Griff erst ab 3 Routinen. | 1 | gering | k | `lib/WeekPlan.svelte:49-60` |

### 3.9 Routineneditor, Picker, Übungen

| Element | heute | Vorschlag | Ebene | Wirkung | Aufwand | Beleg |
|---|---|---|---|---|---|---|
| Kopf „Sätze je Gruppe: Brust 3 · Rücken 7,5 …“ | Zahlenwand mit halben Sätzen | Knopf „Sätze je Gruppe ›“, Zahlen im Sheet. Bei einem Meiden-Hinweis Icon in `--destructive` (bleibt Ebene 1). | 2 | mittel | k | aktiv-routine-editor-hell-full; `routes/plan/routine/+page.svelte:444-446` |
| Supersatz-Kodierung | Buchstabe, Leiste, Kette und Erklärtext; graue Kette zwischen allen Übungen | Buchstabe und Leiste bleiben. Verbinden im Item-Sheet bzw. beim Antippen. Erklärtext als Info-Bereich. | 2 | mittel | m | `lib/BlockCard.svelte` |
| „Gerät frei“ | missverständlich | „Gerät nach Wahl“ | 1 | gering | k | `BlockCard.svelte:43` |
| Routinenname | nicht als Eingabefeld erkennbar | Stift-Icon | 1 | gering | k | `+page.svelte:436-439` |
| Griffe | 13 sichtbar | dezent bzw. Sortiermodus im Menü (niedrige Priorität) | 2 | gering | m | aktiv-routine-editor-hell-full |
| Schulter-Vorbereitung im Editor | offen, der Kraftblock beginnt erst bei 660 px | zugeklappt „3 Übungen“ (nur Anzeige, in der Einheit unverändert) | 2 | gering | m | aktiv-routine-editor-hell-view |
| Filter im Picker | zwei Chip-Reihen | Chip „Muskel“ in der Art-Reihe, der die Gruppen aufklappt | 2 | gering | m | aktiv-sheet-picker-hell-view; `lib/ExercisePicker.svelte:126-137` |

Die Vorliebe „Was fällt schwer?“ und die BMI-Automatik wirken nur im Vorschlag und in „Plan aktualisieren“, nicht im Picker und nicht im Editor (B5: nur umsortieren im Vorschlag).

### 3.10 Nicht geprüft (Lücken der Gegenprüfung)

Ohne Screenshot und ohne Maßnahme; vor E8/E9 nachholen:
- **Seite** `/plan/uebungen` (Screenshots `*-uebungen-*` liegen vor, aber keine Maßnahme außer dem Picker-Filter).
- **Sheets:** Verlauf und Notiz mit Scheibenrechner bzw. Gewichtsschritt, `PlateSheet`, `DropSheet`, `SetDetailSheet`, `CardioBlockSheet`, `ItemSheet`, `WhySheet`, `ExerciseHelp`, `HrShortcutGuide`, „Wochenplan anpassen?“ (nach A/B), Rückfragen „Training beenden?“, „Einheit verwerfen?“, Abmelden mit Datenverlust, Puls entfernen/ersetzen.
- **Zustände:** offline mit wartenden Einheiten und Upload-Fehler (Badge-Text „Fehler: …“), laufende Einheit auf der Startseite (siehe 3.1), beendete, nicht gespeicherte Einheit (`live.s.ended`), Pause läuft, gekürzte Einheit, Bestandskonto mit offener Vorschlagskarte `LEGACY_SHOULDER`, Konto mit Einschränkung (Meiden-Markierung im Picker, Plan-Check-Regel), Tipp sichtbar, „neu“ im dunklen Theme.
- **App (Capacitor):** Pulsgurt koppeln, Live-Puls in der Kopfzeile, Apple Health, lokale Mitteilungen, Safe Areas am Gerät.
- **Breite 360 px** (CLAUDE.md verlangt es): v. a. „2 in Reserve“ auf Satzknöpfen, Fußzeilen in Sheets, Timer-Knopf neben „Starten“.
- **Neu, noch nicht gebaut:** Onboarding-Bildschirme, Vorschau mit Ziel- und BMI-Zeile, „Was fällt schwer?“. Sie werden in E7 bzw. E5/E6 mit `ersterblick.spec.js` und `ui.spec.js` (Touch-Ziele, 360 px) geprüft.

---

## 4 Onboarding

### 4.1 Heute

Ein neues Konto (`created` ab 2026-12-04) wird nach nichts gefragt:
- Beim ersten Login legen `load()` → `adoptStandardPlan()` → `ensureRoutines` still an (`lib/onboard.js:35-54`, `lib/routine.js:467-497`):
  - Kopien der globalen Vorlagen `gk` und `mi` mit deren Namen „Ganzkörper · Krafttag“ (Werte der Phase a = Einstieg, inklusive Schulter-Vorbereitung) und „Mittwoch · Ausdauer“. „Standard Krafttag – Einstieg“ ist nur die Beschriftung des Startpunkts im Sheet „Neue Routine“.
  - Der Wochenplan Mo 16:00 / Mi 08:00 / Fr 16:00 ist die Vorgabe von `users.notify`; `linkPlan` verknüpft ihn nur mit den neuen Routinen (Mi als Bonus).
  - das Soll in `goal_log`, gültig ab `2000-01-03`
- Die Startseite meldet „Standardplan übernommen“ unter dem Falz.
- Körperprofil und Trainingsprofil bleiben leer. Dadurch gibt es keine kcal, keine Pulszonen und keinen BMI.
- Mitteilungen, Installation und Theme werden nicht angeboten.
- Offline nach dem Login springt die App auf die globalen Standardvorlagen zurück. Das Anlegen holt sie bei „online“ nach.

Damit ist der Standardplan heute faktisch Pflicht und keine Alternative.

### 4.2 Was die Eingaben bewirken

**Heute** wirkt vom Körperprofil nur das Geburtsjahr auf den Plan (ab 65 Gleichgewicht [6][52]; `lib/suggest.js:501`, `lib/plancheck.js:362`). Gewicht, Geschlecht und Größe wirken nur auf kcal, Pulszonen und BMI-Anzeige. Ziele sind nur Bedingung des Tipps `far_from_failure` (`lib/tips.js:449`).

**Künftig** (Entscheidungen Z1–Z3, B4, B5) steuern auch Ziele, Zielgewicht, Gewicht, Größe und Taille den Vorschlag, in engen, sichtbaren Grenzen. Der Plan entsteht weiter aus dem **Trainingsprofil**; Tage und Minuten aus dem Profil gehen immer vor.

| Eingabe | Feld | heute (Code) | künftig (dieses Paket) |
|---|---|---|---|
| Geburtsjahr | `profile.birth_year` | ab 65 Gleichgewicht (Plan-Check, Vorschlag, Tipp); Grundumsatz, kcal, HFmax (Tanaka) → Zone 2 | unverändert |
| Geschlecht | `profile.sex` | Zeile der Schofield-Tabelle (ohne Angabe keine kcal) | unverändert |
| Gewicht | `profile.weight_kg` (+ `body_log`) | Grundumsatz, kcal, erster Wert im Körper-Tab, BMI-Anzeige | zusätzlich **BMI-Automatik** (B5) und **Richtung des Ziels Gewicht** (Z1). „Aktuelles Gewicht“ = neuester `body_log`-Eintrag mit kg, sonst Profilgewicht |
| Größe | `profile.height_cm` | BMI, Taille/Größe (Anzeige) | zusätzlich BMI-Automatik (B5) |
| Taille | `body_log.waist` | Taille/Größe (Anzeige) | **Gegenprobe** der BMI-Automatik (B5); neu im Onboarding auf Ebene 2 |
| Zielgewicht | `profile.goal_kg` | Prognose und Ziellinie im Körper-Tab | Richtung des Ziels Gewicht (Z1), nur wenn „Gewicht“ gewählt ist |
| Ruhepuls, HFmax | `profile.hr_rest`, `hr_max` | Zone 2 (Karvonen bzw. eigene HFmax) | unverändert |
| Körperfett | `profile.body_fat_pct` | gespeichert, nicht gerechnet | unverändert, **nicht ins Onboarding** |
| Erfahrung | `coach.experience` | Vorgabe Krafttage: 2 bei Einsteigern [2], ab 6 Monaten 3 (G); Tipps | zusätzlich Wdh-Fenster beim Kraft-Ziel (Z2) |
| Krafttage, Ausdauertage, Minuten | `coach.days`, `coach.minutes` | Aufteilung, Ausdauertage im Vorschlag [6][3], Kürzen über `cutPlan` (mindestens 2 Sätze [1]), übrige Zeit an Zone 2 (G) | gehen den Zielen immer vor (Z3). Ohne Angabe zu Ausdauertagen kommt die Vorgabe aus dem Ausdauer-Wochenziel |
| Schwerpunkt | `coach.focus` | etwa 10 Sätze, zuletzt gekürzt [1] | unverändert |
| Geräte, Lieblingsübungen, „Lieber nicht“ | `coach.missing`, `prefs` | Kandidaten je Platz im Vorschlag | unverändert; Lieblingsübungen bleiben vor „Was fällt schwer?“ |
| **Was fällt schwer?** | `coach.prefs.floor`, `prefs.impact` (neu) | – | Umsortieren (B4); ohne eigene Wahl ab BMI ≥ 30 automatisch (B5) |
| Einschränkungen | `coach.restrictions` | Meiden nimmt aus dem Vorschlag und markiert, Klären ergibt einen Hinweis, Schulter-Einschränkung bringt die Standard-Vorbereitung | unverändert; zusätzlich vom schwereren Bereich ausgenommen (Z2) |
| Arbeit sitzend | `coach.work` | Plan-Check „Hüfte/Rumpf“, Tipp „Sitzen unterbrechen“ | unverändert (300 min bei sitzender Arbeit ist nicht entschieden, siehe 6) |
| Ärztlich klären | `coach.medical_clearance` | nur „Ja“ → Hinweis bzw. Tipp, keine Sperre [4][5] | unverändert |
| Ziele | `coach.goals` | nur Tipp-Bedingung | **steuern den Vorschlag** (Z1–Z3) |
| Studio-Art, Aktivität, Sitzstunden | `coach.equipment`, `activity`, `sit_hours` | ohne Wirkung | unverändert, **nicht ins Onboarding** |

**Regeln: Ziele** (Details, Zitate und Gegenprüfung in `ziele-steuerung.md` 2–5; Nummern nach `quellen-neu.md`)

Ziele werden nur in `suggestPlan` gelesen (rein, lokal) und verschieben nur Vorgaben in der Vorschau. Nichts wird gesperrt oder automatisch übernommen.

- **Z1 Ziel Gewicht.** Die Richtung kommt aus dem Zielgewicht gegen das aktuelle Gewicht (siehe Tabelle). Es gibt kein eigenes Ziel „Abnehmen“ und keine Zusatzfrage.
  - Zielgewicht mehr als 0,3 kg unter dem aktuellen Gewicht → **Abnehmen:** Ausdauer bis 250 min pro Woche [71][61]. Krafttraining bleibt (erhält die fettfreie Masse) [61][71]: Krafttage und Sätze werden nie zugunsten der Ausdauer gekürzt. Begründungstext ehrlich: im Mittel höchstens 2–3 kg durch Training [61].
  - Zielgewicht darüber → keine eigene Stellschraube (G).
  - innerhalb ±0,3 kg → gilt als erreicht (Spanne wie `goalForecast`, `lib/body.js:160`), keine eigene Stellschraube (G).
  - ohne Zielgewicht oder ohne aktuelles Gewicht → nur das Gesundheits-Minimum 150 min [6].
  - Die Belege stammen aus Studien an Menschen mit Übergewicht/Adipositas; die Übertragung auf jedes Konto ist (G). [1] wird hierfür nicht zitiert (Korrektur in `quellen-neu.md`).
- **Z2 Ziel Kraft.** Schwererer Bereich nur an der **ersten Hauptübung des Tages** (erstes Item der Gruppe A jedes Krafttags, also der erste Platz der Tages-Vorlage, in allen Vorlagen mehrgelenkig; G) und nur, wenn Kraft gewählt und **höher gewichtet als Muskelaufbau** ist. Bei Gleichstand bleibt der heutige Bereich.
  - ab 6 Monaten Erfahrung (`6m_2y`, `gt2y`): 6–8 Wdh und 2 min Pause an dieser Gruppe,
  - Einsteiger bzw. ohne Angabe: 8–10 Wdh, Pause unverändert.
  - Ausgenommen sind Übungen mit offener Klären-Frage oder Meiden-Tag, außerdem Zeit- und Eigengewichtsübungen; Gegengewicht gilt mit (G). Kein Weiterreichen an eine andere Übung (G).
  - Belegt ist nur „schwerer für Kraft“ [1] (gestützt von [72][73][74]); die Fenster 6–8/8–10 sind (F). Die 2 min Pause sind (G), angelehnt an [75][76] („trainiert = ab 6 Monaten“ ist eine Zuordnung).
- **Z3 Gewichtung 1–3.** Das Gewicht wählt nur den Wert innerhalb einer belegten Spanne und bestimmt den Vorrang beim Kürzen; sonst wirkt es nicht (Ausnahme: der Vergleich Kraft gegen Muskelaufbau in Z2).
  - Ausdauer-Wochenziel je Ziel: Gesundheit 150 [6]; Ausdauer 150 / 225 / 300 bei Gewicht 1 / 2 / 3 [6]; Abnehmen (Z1) 150 / 200 / 250 [71][61]. Zwischenwerte (G).
  - Je Stellschraube gilt das **Maximum** der Ziele, keine Summe (G).
  - Umsetzung (G, `ziele-steuerung.md` 5): Zone 2 an den Krafttagen über die bestehende +5-min-Logik bis 30 min; fehlt `coach.days.ausdauer`, Vorgabe der Ausdauertage aus der Lücke (`ceil(Lücke / 45)`, höchstens 7 − Krafttage), Dauer je Ausdauer-Routine 30–60 min. Wird das Ziel nicht erreicht, neutraler Hinweis „Ausdauer: x von y min pro Woche – mit einem weiteren Ausdauertag erreichbar“ [6], ohne Ampel.
  - Vorrang beim Kürzen: Ausdauer-Seite A = Maximum der Gewichte von Ausdauer, Gesundheit und Gewicht (nur bei Abnehmen); Kraft-Seite K = Maximum von Kraft und Muskelaufbau. Bei K > A kürzt `cutPlan` Zone 2 bis 15 min vor den Sätzen (neue Option `zone2First`); sonst Reihenfolge wie heute. Untergrenzen bleiben: ≥ 2 Sätze je Übung [1], ≥ 2 Krafttage [6].
  - Profilangaben zu Tagen und Minuten gehen immer vor. **Ohne Ziele** bleibt der Vorschlag byte-gleich mit heute; `starterAB` übergibt keine Ziele.
- **Sichtbar:** Kopfzeile der Vorschau „Deine Ziele: Ausdauer (sehr wichtig), Kraft (wichtig). Der Vorschlag verschiebt nur Vorgaben, du kannst alles ändern.“ Je betroffener Stelle ein Grund mit „Warum?“ (Beispieltexte in `ziele-steuerung.md` 5, Nummern nach `quellen-neu.md`).

**Regeln: Körperdaten und Übungsauswahl** (Details in `bmi-uebungen.md` 2–4; B5 beschreibt `bmi-uebungen.md` 5)

- **B4 „Was fällt schwer?“** – zwei Kategorien, beide nur Umsortieren:
  - **Am Boden:** Hinlegen und Aufstehen sowie Stütz auf den Händen. Zählt, wenn die Übung in der Bodenliste steht (Client-Konstante, G: `gb`, `bd`, `db`, `plk`, `dh_ge`, `dh_hb`, `dh_bb`, `lse`) **oder** `hand_support` in `stressOf` trägt (dadurch auch `kr`, Hand auf der Bank; `kr` steht in `SLOT_ORDER.zug_h` ohnehin zuletzt). Eigene Übungen zählen nur über `hand_support` (G). Eigengewicht ist über die Erfassungsart Gegengewicht abgedeckt (z. B. `kz` unterstützt), keine eigene Kategorie. Gleiche Regel wie `bmi-uebungen.md` 5.3.
  - **Stoßbelastung:** Laufband laufen kommt hinter Rad und Crosstrainer. In vorgeschlagenen Cardio-Blöcken wird `activity: 'rad'` vorbelegt statt `''` (heute `lib/suggest.js:235`), aber nur, wenn die letzte Wahl (`tl-cardio-last`, als Option an `suggestPlan`, damit es rein bleibt) `laufband_laufen` ist oder fehlt; sonst bleibt die eigene letzte Wahl. Laufband laufen bleibt wählbar (G). Belegt ist Rad als Option nur bei Schmerz [66]; als Vorliebe ohne Schmerz ist es (G). Eine Einschränkung mit `impact` stellt nichts auf Rad (nicht entschieden, `bmi-uebungen.md` 5.3).
  - Daten: `coach.prefs.floor` bzw. `prefs.impact` = `true` (lieber seltener), `false` (ausdrücklich nicht nötig), fehlt (nicht festgelegt). Kein neuer `STRESS_TAGS`-Eintrag.
  - Wirkung: neuer Sortierschlüssel in `ranking` (`lib/suggest.js:202`): selbst gesetzte Vorliebe `liked → asks → floor → hist → idx`, Automatik (B5) `liked → asks → hist → floor → idx`, damit sie keine Übung mit Verlauf ersetzt. **Nie ausschließen:** Bleibt nur eine Bodenübung (z. B. Rumpf), bleibt sie, mit Satz im „Warum?“. Gilt im Planvorschlag (also auch im Onboarding) und in der Kandidatenwahl von „Plan aktualisieren“ (#29: S1, S2, S11, S13, S18 (c)). Nicht im Picker, nicht im Plan-Check, kein Tausch-Signal „BMI hoch“.
- **B5 BMI-Automatik.** Greift für eine Kategorie, wenn **alle** Bedingungen gelten:
  1. Gewicht (wie Z1) und Größe sind vorhanden, `bmi()` ≥ 30 (`lib/body.js:170`, nicht neu rechnen). Die Schwelle ist (G); belegt ist 30 nur als Klassengrenze (WHO, NICE NG246 1.9.10), nicht als Schwelle für die Übungsauswahl.
  2. **Gegenprobe Taille:** Ist eine Taille eingetragen (neuester Wert in `body_log`) und `waistToHeight` < 0,5 (`lib/body.js:191`), wird nicht umsortiert (G; fängt muskulöse Menschen ab, bei denen der BMI wenig aussagt). Gilt bei jedem BMI ≥ 30, ab 35 ganz als (G). Laut App-Text deutet NICE NG246 1.9.12 den BMI bei viel Muskelmasse „nur mit Vorsicht“ und 1.9.14 nutzt Taille/Größe unter BMI 35; beides bleibt unbelegt, bis die Fundstellen am Original geprüft sind (Korrektur in `quellen-neu.md`).
  3. Die Vorliebe der Kategorie ist nicht festgelegt.

  Leitplanken:
  1. **Nur umsortieren, nie ausschließen:** Übungen ohne Boden zuerst (nicht „Maschine zuerst“), Laufband laufen hinter Rad/Crosstrainer (G); nur umsortieren, angelehnt an [65].
  2. **Sichtbar statt still:** In der Vorschau steht auf Ebene 1 die Zeile „Übungen ohne Boden zuerst, weil BMI ≥ 30 · Warum? · Nicht nötig“, nur wenn die Automatik einen Kandidaten oder die Cardio-Vorbelegung ändert. Maßgeblicher „Warum?“-Text: `bmi-uebungen.md` 5.4.
  3. **Abschaltbar:** „Nicht nötig“ speichert beide noch nicht festgelegten Vorlieben als `false` (sofort, mit 5 s Rückgängig, G); Rückgängig stellt die Automatik wieder her, danach gibt es keine Automatik mehr. Eine selbst gesetzte Vorliebe gilt unabhängig vom BMI.
  4. **Gegenprobe Taille** wie oben.
- **Datenschutz:** BMI und Taille/Größe werden nur lokal gerechnet und nicht gespeichert. `prefs.floor`/`impact` gehören zu `users.coach` und unterliegen dessen Regeln: nie in Push, lokale Mitteilungen, CSV oder Health, keine externen Anfragen.

### 4.3 Ablauf

Rahmen:
- eigene Seite **`/willkommen`**, vorgerendert, ohne TabBar (`nav.js`)
- (Revision UX-Prüfung 14. 12. 2026, G-W7/K6: eine Zählung „Etappe n von N“ mit Balken je Etappe statt Etappe und „Schritt n von 6“ nebeneinander; „Später einrichten“ statt „Später“.) Kopf mit Zurück, Etappe (Über dich · Training · Gesundheit · Dein Plan), Fortschritt „Schritt n von 6“ (zählt die Bildschirme 2–7) samt Balken und „Später“
- je Bildschirm 1–4 Fragen, Hauptknopf „Weiter“, zweiter Knopf „Überspringen“
- Ebene 2 je Schritt: „Warum fragen wir das?“ (`Disclosure` info + `CiteText`). Ebene 3: alles Übrige in den Einstellungen.
- Eine Vorgabe, die nur angezeigt und nicht geändert wurde, wird nicht gespeichert (G). So bleiben z. B. die Ausdauertage „ohne Angabe“, und das Ausdauer-Wochenziel kann die Vorgabe bestimmen (Z3).

**Länge (nachgezählt):** 8 Bildschirme, davon 6 gezählte Schritte; 11 Fragen auf Ebene 1 (dazu die Zustimmung und das eingeblendete Zielgewicht), 6 auf Ebene 2, **0 Pflichtfragen**. Gegenüber der Fassung vor den Entscheidungen (6 Bildschirme) kommen die Zustimmung und ein zweiter Trainings-Bildschirm für die Ziele dazu. Die Ziele bekommen einen eigenen Bildschirm, weil Erfahrung (4 Karten), Tage und Minuten zusammen schon an der Grenze von 390 × 844 liegen (siehe 7); die Ausdauertage stehen bei den Zielen, weil ihre Vorgabe aus dem Ausdauer-Wochenziel folgt.

| Schritt | Ebene 1 | Ebene 2 | Gespeichert | Überspringbar / offline |
|---|---|---|---|---|
| 1 Willkommen | „Ein paar freiwillige Fragen, dann schlägt dir die App einen Plan vor.“ Etappen: Über dich · Training · Gesundheit · Dein Plan. Knopf „Los geht’s“. Textlink **„Ohne Fragen: Standardplan nehmen“** → Standardplan (4.4) | – | `onboarding.state = started` | ja / ja |
| 2 Deine Daten (Zustimmung) | Kurz, was gespeichert wird (Körperdaten, Trainingsprofil, Einschränkungen), wo (am eigenen Konto, nur du liest es), wofür (Plan, kcal, Pulszonen) und was nie passiert (keine Mitteilungstexte, kein CSV, kein Apple Health, keine externen Anfragen); Löschen unter Einstellungen → Daten. Knöpfe „Einverstanden“ und „Ohne Angaben zu Körper und Gesundheit weiter“. Der verbindliche Text kommt aus dem Freunde-Paket; bis dahin dieser Entwurf (keine Rechtsberatung). | „Warum fragen wir das?“ | `onboarding.consent = { v, at }` nur bei „Einverstanden“. Ohne Zustimmung entfallen die Schritte 3 und 6 und das Feld Zielgewicht in Schritt 5; der Plan entsteht nur aus „Training“, ohne BMI-Automatik und ohne Richtung für das Ziel Gewicht (G) | ja / ja |
| 3 Über dich | Geburtsjahr, Geschlecht (Mann · Frau · Keine Angabe), Gewicht, Größe. Zeile „Wofür? Kalorien, Pulszonen, BMI. Gewicht und Größe können die Reihenfolge der Übungen im Vorschlag ändern; ab 65 schlägt der Plan Gleichgewicht vor.“ | Taille (für die Gegenprobe, mit Messhinweis wie im Körper-Tab), Ruhepuls | bei „Weiter“ `saveProfile` (lokal zuerst); Gewicht und Taille als `body_log`-Eintrag für heute (`saveProfile` schreibt `body_log` nicht selbst). Leere Felder werden nicht gespeichert. Komponente `ProfileFields` aus 3.6 | ja / ja |
| 4 Training: Erfahrung und Zeit | Erfahrung (4 Karten, keine Vorauswahl); Krafttage 1–6 (Vorgabe folgt live der Erfahrung: 2 ohne Angabe bzw. Einsteiger [2], 3 ab 6 Monaten (G)); Minuten 30 · 45 · 60 · 75 · 90 (Vorgabe 60). Bei 1 Krafttag der neutrale Hinweis „Leitlinien nennen mindestens 2“ [3][35] wie im Planvorschlag | „Arbeit überwiegend sitzend?“ | `saveCoach` (mit `$state.snapshot`): `experience`, geänderte `days.kraft`, `minutes`, ggf. `work` | ja / ja |
| 5 Training: Ziele | Ziele als Chips (Gesundheit, Ausdauer, Muskelaufbau, Kraft, Rücken, Gewicht; keine Vorauswahl, gewählt = Gewicht 2). Ist „Gewicht“ gewählt, wird das Feld Zielgewicht eingeblendet (mit dem Satz zur Richtung aus Z1). Ausdauertage 0–6 (Vorgabe wie `frameOf`: 1 bzw. aus dem Ausdauer-Wochenziel, live). Eine Zeile, was Ziele bewirken: „Ziele verschieben Vorgaben im Vorschlag, mehr nicht.“ | „Gewichten“ (1–3 je gewähltem Ziel), „Etwas besonders trainieren?“ (Schwerpunkt, höchstens 3, Vorgabe keiner; etwa 10 Sätze/Woche [1]), „Was fällt dir schwer?“ (Am Boden, Stoßbelastung; B4) | `saveCoach`: `goals`, geänderte `days.ausdauer`, ggf. `focus`, `prefs.floor`/`impact`; Zielgewicht über `saveProfile` (`goal_kg`) | ja / ja |
| 6 Gesundheit | a) ärztlich klären? Nein · Ja · Ja, ist geklärt. Bei „Ja“ sofort der neutrale Hinweis. b) Einschränkungen: **„Keine“** speichert `[]` nur durch Antippen; **„Hinzufügen“** öffnet `RestrictionSheet` ohne Vorbelegung. Bei Bestandskonten (nur im Neustart) zusätzlich die Vorschlagskarte `LEGACY_SHOULDER` wie im Profil. | Warum | Einschränkungen sofort je Handlung mit Rückgängig, Klärung bei „Weiter“ | ja (dann „nicht entschieden“, bei neuen Konten ohne Regel) / ja |
| 7 Dein Plan | `PlanPreview` (3.8): Kopf „2 Krafttage · Ganzkörper A/B · je ca. 60 min“, Ziel-Zeile (Z1–Z3), ggf. BMI-Zeile mit „Warum?“ und „Nicht nötig“ (B5), Woche Mo–So, je Routine die Blockfolge, Warnungen, Meiden markiert. Hauptknopf fest unten **„Plan übernehmen“** · Outline **„Lieber den Standardplan“** · „Später“ | Übungen je Routine mit „Warum?“ (die Seite ist kein Sheet; „Warum?“ und Picker öffnen je ein einzelnes Sheet, nichts gestapelt), Sätze je Gruppe, Plan-Check, „Rahmen ändern“ (Tage, Minuten, Aufteilung, Schwerpunkt, Ziele), „Übung gibt es in deinem Studio nicht?“ (Picker `select` → `coach.missing`) | „Rahmen ändern“ schreibt sofort ins Trainingsprofil (Entscheidung 5). Sonst nichts bis „Plan übernehmen“ bzw. Standardplan, siehe unten | ja / Vorschau ja, Anlegen nur online: „Zum Anlegen brauchst du Netz – deine Antworten sind gespeichert“ |
| 8 Fertig | „Dein Plan steht“, kompakte Woche, Rückgängig-Hinweis (5 s). „Erste Einheit starten“ (an Trainingstagen), sonst „Zur Startseite“ mit dem nächsten Training | – | `state = done` bzw. `standard` | – |

**„Plan übernehmen“ in einem Schritt** (Entscheidung 5):
1. `createRoutines` legt alle Routinen an; scheitert eine, werden die schon angelegten archiviert, und es bleibt beim Schritt „Dein Plan“ mit Fehlerhinweis.
2. Danach der Wochenplan über `planEntry`/`changePlan` (Plan-Einträge nur mit `routine` String und `optional` Bool), `refreshGoal`, `coach.plan_applied = heute` nur, wenn schon ein Trainingsprofil besteht (`hasCoach`, wie heute in `routes/plan/+page.svelte:288-293`; wer alles übersprungen hat, bekommt dadurch kein `coach`), `refreshPush`.
3. **Rückgängig (5 s):** neue Routinen archivieren (`format: 2`), alten Wochenplan wiederherstellen, `refreshGoal`, alten Wert von `plan_applied`, `refreshPush`; `state = started`, zurück zu „Dein Plan“. Gleiches Muster wie „Übernehmen“ in „Plan aktualisieren“ (#29).

Technische Bedingungen für Schritt 7:
- `suggestPlan` bekommt beim neuen Konto `current = { plan: [], list: [gk] }`. So kommt die Schulter-Vorbereitung als Standardablauf aus `gk`.
- `suggestPlan` bekommt zusätzlich die Körperdaten für Z1/B5 (`body: { kg, waist }` aus `body_log`, `profile` wie heute); alles bleibt rein und lokal.
- Es wird eine **eigene** Routine „Ausdauer“ angelegt. Der Wochenplan verweist nie auf die globale Format-1-Vorlage `mi`.
- Nach einem Neuladen wird die Vorschau aus den gespeicherten Antworten (Profil, Trainingsprofil) neu gerechnet.
- Alles wird mit Unit-Tests abgesichert (E5–E7).

### 4.4 Standardplan als Alternative

Der Standardplan wird nie mehr still angelegt. Er bleibt an zwei Stellen erreichbar:
1. Textlink auf dem Willkommen-Bildschirm, für alle, die sich überfordert fühlen.
2. Outline-Knopf in Schritt 7 mit kurzer Vorschau (Einstieg Mo/Fr, Ausdauer Mi als Bonus).

Beide rufen `adoptStandardPlan()` (nur online), danach 5 s Rückgängig wie bei „Plan übernehmen“ (G) und `state = standard`.

**„Später“ bzw. offline beim ersten Start:** Es wird nichts angelegt (Entscheidung 1). `state = later` (offline: keine Entscheidung, siehe 4.6). Die Startseite startet die globalen Standardvorlagen wie heute offline. Die Karte „Plan einrichten“ (3.1, 3.8) führt zum gespeicherten Schritt zurück.

### 4.5 Was kontextuell später kommt

Erlaubnis-Dialoge erst, wenn der Nutzen spürbar ist (UX). Bewusst nicht im Onboarding (Entscheidung 4):

- **Mitteilungen:** nach der ersten gespeicherten Einheit eine Karte in der Zusammenfassung: „Pausen-Ende und Erinnerungen auch bei gesperrtem Bildschirm?“.
  - Web nur bei `pushSupport() = 'ok'`, in der App für lokale Mitteilungen.
  - Der System-Dialog kommt erst nach Antippen, nie während der Einheit.
  - Dabei die Rückfrage „Passen die Uhrzeiten?“ mit Link /plan.
- **Installieren (nur iOS-Safari):** mit dem Mitteilungs-Hinweis kombiniert, danach höchstens eine schließbare Karte. In der App nie.
- **Theme:** keine Frage. Vorgabe „Automatisch“, Einstellung im Redesign unter Einstellungen → Darstellung.
- **Apple Health (App):** Angebot nach der ersten Einheit.
- **Pulsgurt (App):** höchstens eine dezente Zeile beim ersten Zone-2-Teil.
- **Puls aus Apple Health (Web):** bleibt Knopf bzw. Einstellung.
- **Ebene 3 des Profils** (HFmax, Körperfett, weitere Umfänge, Sitzstunden, Aktivität, Studio-Art, Aufteilung, Supersätze, Lieblingsübungen) bleibt in den Einstellungen. Den Weg dorthin zeigen die Kurzfassung und der Tipp `plan_review` nach 8 Wochen.
- **Im Studio, Tipps:** wie heute, im Kontext bzw. in den Einstellungen.

### 4.6 Auslöser und Neustart

Ein Konto bekommt das Onboarding automatisch nur, wenn **alle** Bedingungen gelten:
1. `isLegacyAccount(record) = false`. Ein fehlendes oder unlesbares `created` gilt als Bestandskonto. Das eigene Konto (vor dem Stichtag) wird nie durchgeschickt.
2. Der Katalog ist online geladen, und es gibt **keine eigene Vorlage**, auch keine archivierte und keine im Format 1.
3. Es gibt **keine Einheit**: weder am Server noch in der Outbox noch laufend.
4. `users.onboarding.state` ist leer.
5. `coach` hat weder `cleared` noch `plan_applied`.

Anzeige:
- Die Startseite leitet einmal mit `goto(..., { replaceState: true })` nach `/willkommen`, nie während einer Einheit.
- Bei `started` geht es mit dem gespeicherten Schritt weiter.
- **Offline beim ersten Start fällt keine Entscheidung.** Die Startseite nutzt den Rückfall, legt aber nichts an.

`adoptStandardPlan` begrenzen:
- `ensureRoutines` wird aufgeteilt: Das Umwandeln eigener Format-1-Vorlagen läuft weiter für alle Konten, das Anlegen nicht mehr (`create: false`) für Konten, die die Regel erfüllen oder `later` gewählt haben.
- Das Anlegen startet nie vor der Entscheidung „neu?“, damit kein Wettlauf entsteht.

**Neustart** (Entscheidung „nachträglich startbar“), für alle Konten:
- Einstiege: Einstellungen → Trainingsprofil → **„Plan neu vorschlagen“** (3.7) und /plan → **„Plan prüfen & anpassen“** (3.8, Knopf aus #29), dazu die Karte „Plan einrichten“ bei `later`.
- **Verzweigung** (aus #29, `plan-aktualisieren.md` 3, dort U5 gebaut): mit eigener Kraft-Routine → `/plan/aktualisieren` (Abgleich mit den absolvierten Trainings); ohne → Onboarding-Schritte „Training“ bis „Dein Plan“ (4–7), vorbelegt aus Profil und Trainingsprofil. Von `/plan/aktualisieren` führt „Ganz neuen Plan vorschlagen“ ebenfalls dorthin.
- Davor kommen nur bei Bedarf die Zustimmung (Schritt 2, solange `onboarding.consent` fehlt) und „Über dich“ (Schritt 3, wenn das Profil leer ist) (G).
- Bei bestehendem Plan ersetzt „Plan übernehmen“ alle bisherigen Kraft- und Ausdauertage (fehlende werden Ruhetag), wie heute im `SuggestSheet`; bisherige Routinen bleiben. „Dein Plan“ zeigt dann die geänderten Tage als Vergleich (`ChangeList.svelte` aus #29).
- Bestandskonten sehen in Schritt 6 die Vorschlagskarte `LEGACY_SHOULDER` wie im Profil; die Regeln für Bestandskonten bleiben unverändert.
- Der Neustart ersetzt das Sheet `SuggestSheet`; dessen Vorschau lebt als `PlanPreview` weiter (3.8).

### 4.7 Regeln und Risiken

**Gesundheitsdaten**
- Profil, `coach` (inklusive Ziele, `prefs.floor`/`impact`), BMI und Taille/Größe nie in Mitteilungen, lokale Mitteilungen, CSV oder Health.
- BMI wird lokal gerechnet und nicht gespeichert. Keine externen Anfragen, kein Tracking.
- Die bestehenden Datenschutz-Tests bleiben grün und werden erweitert (E5, E6).

**Zustimmung**
- Steht vor „Über dich“, also auch vor „Gesundheit“ (Entscheidung 4), weil Körperdaten jetzt den Plan steuern (B5).
- Der verbindliche Text und die Frage, ob Freunde-Konten ohne Zustimmung überhaupt Körper- und Gesundheitsangaben machen dürfen, gehören ins Freunde-Paket. Das ist eine Reihenfolge-Abhängigkeit, keine Rechtsberatung.

**Einschränkungen**
- nur mit eigener Handlung speichern, keine Vorbelegung
- neue Konten nie mit `LEGACY_SHOULDER` oder `legacy_open`
- „Was fällt schwer?“ ist eine Vorliebe, keine Einschränkung: Sie schließt nichts aus und erzeugt keinen Plan-Check-Hinweis.

**Statusfeld `users.onboarding`**
- `{ v: 1, state: started|later|done|standard, step, at, consent?: { v, at } }` als neue Migration `<ts>_user_onboarding.js` mit `up`/`down` und Größengrenze (z. B. 2 kB)
- als `userField` mit Seiteneffekt-Import in `+layout.svelte`
- Kontodaten, nicht in `DEVICE_KEYS`
- `TestUsersPrivate` deckt es mit ab
- Es liegt bewusst nicht in `coach`, weil der Grabstein `coach` ganz ersetzt.

**Alte Clients**
- Eine ältere iPhone-App legt bei einem neuen Konto weiter still den Standardplan an. Danach greift das Onboarding nicht mehr, weil eigene Routinen da sind.
- Für Freunde deshalb die Web-App bzw. die aktuelle App vorgeben.
- Plan-Einträge nur über `planEntry`, Routinen mit `format: 2`, Archivieren statt Löschen (auch beim Rückgängig).
- Ältere Clients behalten `prefs.floor`/`impact` beim Speichern des Trainingsprofils (`lib/coach.js:289-295`) und ignorieren sie.

**Svelte 5:** `$state.snapshot` vor `saveCoach`, `saveProfile` und `createRoutines`; Kontofelder über einen Spiegel; kein `markShown` im Rendern; Leerraum mit `{' '}`.

---

## 5 Umsetzungsplan

**Paketreihenfolge:** #29 Plan aktualisieren → Redesign R1–R8 → Übungsmedien → **Einfach & Onboarding** → Freunde.

**Abhängigkeiten**
- **#29 kommt vorher.** Es liefert `sessions.plan_trace`, `/plan/aktualisieren`, `ChangeList.svelte`, `changePlan` in `planActions.js` und die Verzweigung „Plan prüfen & anpassen“. Abstimmung: Die Teile von #29 U6 (`prefs.floor` in der Kandidatenwahl, zielabhängige Signale) baut dieses Paket in E5/E6 bzw. danach, damit Ziel- und Vorlieben-Logik je nur einmal entsteht.
- **Redesign R1–R8 kommt vorher.** Es liefert die Optik: Tokens, Karten, Knopf-Varianten, Typografie, Darstellung.
- Dieses Paket liefert die **Struktur**: Reihenfolge, Ebenen, Unterseiten, Zustände, Texte, Onboarding, dazu die Ziel- und BMI-Logik im Vorschlag.
- Wo beide dieselben Dateien berühren (Start, Einstellungen, Einheit), baut es auf den Redesign-Komponenten auf. Die einzige gestalterische Vorgabe hier ist die Regel „eine Primärfarbe je Ansicht“.
- Der Puls-Branch ist gemergt (#40); die Puls-Teile in E2 haben keine Wartebedingung mehr.

**Testgrundlage für alle Schnitte**
- In `mock-api.js` eine Variante „neues Konto“: `created` nach dem Stichtag, keine eigenen Routinen.
- Neue Spec `ersterblick.spec.js` (390 × 844, neu und aktiv) prüft je Hauptseite:
  - genau eine sichtbare Primäraktion, ganz über der TabBar
  - höchstens 3 Karten im ersten Bildschirm
  - keine Fehlerfarbe vor einer Eingabe

Primärknöpfe tragen dafür ein Datenattribut, z. B. `data-primary`.

| PR | Inhalt | Tests | Risiken |
|---|---|---|---|
| **E1 Leitlinien + Schnellkorrekturen** | **Umgesetzt (`docs/protokoll/2026-12-04-einfach-e1.md`).** Abschnitt „Einfach: drei Ebenen“ in CLAUDE.md, Wortliste; Fehler erst nach Versuch (Nachtragen/Bearbeiten); Dubletten in der Einheit; „Weiteres Cardio“/„Weitere Einheiten“, „2 in Reserve“, „Anstrengung x/10“; Schulter-Beschriftung „Schulter (0 = keine, 10 = stark)“ mit „Warum?“ in Abschluss und Bearbeiten, Listen unverändert; Rückgängig-Hinweis über Sheets | `ersterblick.spec.js` (anfangs nur bestehende Seiten), Unit `sets`/`exNotes` (`effortText`), nachtragen-, studio-, sheets-, auswertung-Specs; Text „Schulter (0 = keine, 10 = stark)“ in session- und bearbeiten-Specs, Listenzeile unverändert | Textprüfungen in vielen E2E-Tests; `effortText` wird auch in `historyLine` genutzt |
| **E2 Einstellungen und Profil-Bausteine** | (gebaut 5. 12. 2026 mit Revision V10 a/V11 b: eine Seite mit Akkordeons statt Unterseiten, siehe 3.6) gruppierte Liste mit Unterseiten (Über dich, Training, Mitteilungen, Im Studio, Tipps, Puls & Verbindungen, Daten); `ProfileFields` und Kernfragen des Trainingsprofils als Komponenten; Trainingsprofil in drei Stufen, Ziele als Chips unter „Das Wichtigste“ mit Zielgewicht-Zeile; `RestrictionSheet` ohne Vorbelegung und mit fester Fußzeile; Exporte unter „Daten“ | Routen in `nav.js` + Unit; Anker `#tipps`/`#studio`/`#health-puls` umleiten; 13 Specs auf /einstellungen, coach.spec (Bereich wählen, Ziele als Chips, Gewicht 2 als Vorgabe), auswertung.spec (Export) | groß; Speicherstatus Profil/Puls getrennt halten |
| **E3 Startseite und leere Zustände** | **Umgesetzt als „E3 neu“ nach Verschlanken V12 b, V13 b, V14 a, V17 b (`docs/protokoll/2026-12-06-einfach-e3.md`); Auswertung statt „Kacheln 6 → 2“ als Satz, Kennzahlenzeile und Akkordeons (N20), Körper mit Zustand „heute eingetragen“ (N17).** Heute-Karte zuerst, Zustand „erledigt“ (**vorgezogen: Zustand erledigt vorgezogen (Paket heute-erledigt), nicht doppelt bauen**; `lib/today.js`), Wochenkarte, Badge nur bei Bedarf, leere Woche; Leerzustände Einheiten, Auswertung (Kacheln 6 → 2), Körper (Kacheln nach Daten), Schulter-Tab | goal-, kennzahlen-, kalorien-, auswertung-, koerper-Specs; `ersterblick.spec.js` für alle Tabs | Erkennung „heute erledigt“ inklusive Outbox/offline; Zeitzone Europe/Vienna in den Tests |
| **E4 Quellen** | Neue Quellen aus `quellen-neu.md` in `docs/trainer-bericht.md` (Abschnitt 9) und `sources.js`: 61–79 (BMI, Ziele; Mindestumfang 61, 63–66, 71–76, optional 62, 67–70, 77–79); 80–86 bringt #29 (U2) mit. Vor dem Eintragen Wortlaut am Datensatz abgleichen. Korrekturen klären: NICE NG246 1.9.10–1.9.14 am Original prüfen (1.9.12 „mit Vorsicht“, 1.9.14 nur unter BMI 35), Zitierfähigkeits-Lesart für Quellen mit nur geprüfter Zusammenfassung bestätigen lassen, Geltung von [1] bei Adipositas prüfen, [5] nur in bestehender Verwendung | `sources.test.js`: erwartete Liste 1–21, 24–59, 61–86 ohne die nicht aufgenommenen optionalen Nummern (nie 22, 23, 60; Lücken sind erlaubt, die Liste wird exakt aufgezählt), https-Links, Evidenzart in `EVIDENCE_HINT`, Kurznamen eindeutig (Schoenfeld 2017 (Last) ≠ [9] usw.) | Nummern mit #29 abstimmen (die Testliste ist exakt); bleibt eine Fundstelle ungeprüft, steht die Stelle im Code als (G) |
| **E5 Ziele-Steuerung** | **Umgesetzt (`docs/protokoll/2026-12-05-einfach-e5.md`; Ziel-Zeile vorerst in `SuggestSheet`, Tests in `ziele.test.js`).** Z1–Z3 in `suggestPlan`: Ausdauer-Wochenziel (Maximum der Ziele, Spannen nach Gewicht, Abnehmen aus `goal_kg` gegen aktuelles Gewicht mit ±0,3 kg), Vorgabe der Ausdauertage in `frameOf`, Ausdauer-Routinen 30–60 min, neutraler Hinweis „x von y min“; Kraft-Hauptübung 6–8 + 120 s bzw. 8–10; `cutPlan(…, { zone2First })`; Ziel-Zeile und Gründe in `PlanPreview`; `starterAB` übergibt keine Ziele | Unit `suggest.test.js`: ohne Ziele byte-gleich; monoton im Gewicht; Maximum statt Summe; `days.ausdauer`/`minutes` schlagen das Ziel; Gewicht ohne `goal_kg` → 150; Ziel darüber bzw. ±0,3 → keine Stellschraube; Abnehmen → 150/200/250 und Krafttage/Sätze unverändert; Kraft = Muskel → Wdh unverändert; nur erste Hauptübung, Klären/Meiden/Zeit/Eigengewicht ausgenommen; Einsteiger ohne Pausenänderung; Untergrenzen nie verletzt. Unit `budget.test.js` (`zone2First`). `sources.test.js` Planvorschlag-Test mit Zielen. Datenschutz: `push.test.js`/`localNotify.test.js`/`stats.test.js`/`health.test.js` ohne `goals`/`goal_kg`. E2E `suggest.spec.js` (Ziel-Zeile, „Warum?“) | Population der Gewichts-Belege (G); Byte-Gleichheit ohne Ziele muss halten; Gewichtung nur innerhalb Z3 |
| **E6 BMI-Umsortierung mit Gegenprobe** | Modul `lib/ease.js` (rein): Bodenliste (G), `easeOf({ coach, profile, body })` → `{ floor, impact, auto }` mit BMI ≥ 30, Gegenprobe Taille/Größe < 0,5 und eigener Vorliebe; Bodenregel „Liste oder `hand_support`“; Sortierschlüssel in `ranking`, Rad-Vorbelegung in Cardio-Blöcken nur bei letzter Wahl `laufband_laufen` oder ohne letzte Wahl (`tl-cardio-last` als Option); `starterAB` reicht `prefs.floor`/`impact` durch (heute ohne `prefs`, `lib/suggest.js:554-557`); `fromCoachForm` lässt `floor`/`impact` aus `base.prefs` unberührt; BMI-Zeile mit „Warum?“ und „Nicht nötig“ (sofort, Rückgängig) in `PlanPreview`; „Was fällt schwer?“ im Trainingsprofil (3.7); dieselbe Funktion in der Kandidatenwahl von `planupdate.js` (#29) | Unit `ease.test.js`: BMI < 30 → nichts; ≥ 30 ohne Taille → umsortiert; Taille/Größe < 0,5 → nicht; ≥ 0,5 → umsortiert; ohne Gewicht oder Größe → nichts; `false` → nie, `true` → immer, unabhängig vom BMI. Unit `suggest.test.js`: keine Übung fällt weg, einzige Bodenübung bleibt, ohne Vorliebe und BMI < 30 byte-gleich, Lieblingsübung bleibt vorn, Automatik ersetzt keine Übung mit Verlauf, Rad nur bei passender letzter Wahl, `starterAB` mit `true` sortiert um und ohne Vorliebe nicht. Unit `coach.test.js`: `validCoach` behält `floor`/`impact` als Bool, unverändertes Formular schreibt sie nicht. Unit `planupdate.test.js`: Kandidatenwahl gleich sortiert, kein Signal „BMI“. Datenschutz: `push.test.js` (auch `scheduled.go` über `push_test.go`), `localNotify.test.js` nutzen `bmi`/`ease` nicht; CSV ohne BMI, `floor`, `impact`; Health ohne. E2E `suggest.spec.js` (Zeile sichtbar, „Nicht nötig“ speichert `false` und Rückgängig), coach.spec (Vorliebe setzen, „Automatisch an“) | Stigma-Risiko des Textes (neutral halten); NICE-Zitat erst nach Prüfung (E4); die Gegenprobe gilt bei jedem BMI ≥ 30, ab 35 ganz als (G), weil 1.9.14 laut `body.js` nur unter 35 gilt |
| **E7 Onboarding** | **Umgesetzt (`docs/protokoll/2026-12-06-einfach-e7.md`): Einwilligungen nur über die Route statt `onboarding.consent`, B für den Onboarding-Schritt vorgezogen.** Migration `users.onboarding`, `userField`, `/willkommen` mit 8 Bildschirmen inkl. Zustimmung, Auslöser, `ensureRoutines(create:false)`, `suggestPlan` für leere Konten (gk-Vorbereitung, eigene Ausdauer), `PlanPreview` aus `SuggestSheet` herausgelöst, „Plan übernehmen“ in einem Schritt mit 5 s Rückgängig, „Rahmen ändern“ ins Trainingsprofil, Standardplan mit Rückgängig, „Später“ ohne Anlegen, Karte „Plan einrichten“ (Start, /plan), Neustart über Trainingsprofil und /plan mit Verzweigung zu „Plan aktualisieren“; Mitteilungs-/Install-Angebot nach der ersten Einheit | Unit: Auslöser (Bestandskonto, ohne `created`, Routinen, Einheiten, Outbox, `state`, `cleared`, `plan_applied`), `suggestPlan` leer, Begrenzung `adoptStandardPlan`, `body_log` aus Schritt 3, nicht geänderte Vorgaben werden nicht gespeichert, Rückgängig (archiviert, Plan zurück, `plan_applied` zurück), alles übersprungen und „Plan übernehmen“ → kein `coach` angelegt (`plan_applied` nur mit `hasCoach`). E2E `willkommen.spec.js`: ganzer Ablauf online, ohne Zustimmung (Schritte 3 und 6 entfallen), Standardplan, „Später“ (nichts angelegt, Karte sichtbar), Neuladen, offline, Rahmen-Änderung landet in `coach`, Bestandskonto nie automatisch, Neustart mit Kraft-Routine → `/plan/aktualisieren`, ohne → Schritt 4; `wochenplan.spec.js:116` (Bestandskonto ohne Routinen bleibt gültig) plus Fall „neues Konto ohne Routinen: nichts angelegt“; `ersterblick.spec.js` je Bildschirm (Bildschirm 4 ohne Scrollen); Go `TestUsersPrivate` und Smoke-Test (Migration läuft durch) | Wettlauf Startseite/Weiterleitung; alte App legt weiter an; Rückgängig über mehrere Routinen bei Teilfehler; Text der Zustimmung kommt erst im Freunde-Paket |
| **E8 Im Studio** | Supersatz-Partner in den Blick, Abschluss mit fester Speicherleiste, Cardio-Teile zugeklappt, Aktivität/Dauer im Timer einklappen, Drop-Satz ins Satz-Sheet + Schalter (Gerätedaten), kg-0-Hinweis, Pausen-Zeile „Danach“ (vorgezogen, [einheit-fortschritt.md](einheit-fortschritt.md)) | session-, studio-, cardio-flex-, kompatibel-Specs; `ersterblick.spec.js` für Einheit-Schritt und Abschluss | Scrollen gegen Wisch-Geste/Pausen-Panel; iOS-Tastatur gegen feste Leiste; neuer Geräteschlüssel in `DEVICE_KEYS` |
| **E9 Übrige Seiten** | Plan-Check (1 Hinweis, Meiden immer), Startpunkte; Editor-Kopf, Ketten, „Gerät nach Wahl“; Nachtragen („Nicht gemacht“, Kurzzeilen); Körper-Einträge; Picker-Filter | plancheck-, sheets-, ui-, nachtragen-Specs, Editor-Tests | „Warum?“ schließt das Sheet kurz: Aufklapp-Zustand muss das überstehen |

**Reihenfolge:**
- E1 → E2 → E3.
- E4 → E5 → E6. E4 kann parallel zu E1–E3 laufen. E5 und E6 ändern beide `suggest.js` und kommen deshalb nacheinander; E6 braucht für die Profilzeile die Struktur aus E2.
- E7 nach E2, E3, E5 und E6 (Komponenten, leere Zustände, Ziel- und BMI-Zeile in der Vorschau).
- E8 und E9 danach, parallel.

Jeder Schnitt wird geprüft mit `npm run test:unit`, `npm run build`, `npm run test:e2e`, bei E6 und E7 zusätzlich mit `go test ./...`.

---

## 6 Entscheidungen (4. 12. 2026, vom Nutzer)

**Paket**
- Eigenes Paket in der Reihenfolge #29 Plan aktualisieren → Redesign R1–R8 → Übungsmedien → Einfach & Onboarding → Freunde.
- **Standardplan:** nur Alternative, nie mehr still.
- **Körperdaten** gehören ins Onboarding und steuern die Übungsauswahl (Regeln nur mit geprüfter Quelle oder als (G)/(F); umgesetzt über B4/B5).

**Onboarding (Fragen 1–5)**
1. Kontofeld `users.onboarding` (neue Migration); „Später“ legt nichts an, Karte „Plan einrichten“. → 4.4, 4.7, E7
2. Ziele steuern den Vorschlag und gehören in den Onboarding-Schritt Training. → 4.2, 4.3 (Schritt 5), E5
3. Schulterwert-Beschriftung „Schulter (0 = keine, 10 = stark)“ mit „Warum?“, Liste unverändert. → 2, 3.0, E1
4. Mitteilungen, Installieren und Theme nicht im Onboarding; Zustimmungsschritt in diesem Paket vor „Gesundheit“. → 4.3 (Schritt 2), 4.5, 4.7
5. „Plan übernehmen“ legt Routinen und Wochenplan in einem Schritt an, 5 s Rückgängig; Rahmen-Änderungen im Onboarding werden ins Trainingsprofil zurückgeschrieben. → 4.3, E7
- **Neustart:** Onboarding nachträglich startbar über Einstellungen → Trainingsprofil → „Plan neu vorschlagen“ und über /plan, mit Verzweigung zu „Plan aktualisieren“ (Abgleich mit absolvierten Trainings, `plan-aktualisieren.md`). → 3.7, 3.8, 4.6

**Ziele (Z1–Z3)** → 4.2, E5
- **Z1 Ziel Gewicht:** Richtung aus `profile.goal_kg` gegen aktuelles Gewicht (neuester Eintrag bzw. Profilgewicht), kein eigenes Ziel „Abnehmen“, keine Zusatzfrage. Darunter → Abnehmen: Ausdauer bis 250 min/Woche, Krafttraining bleibt. Darüber → keine Stellschraube (G). Ohne Zielgewicht → nur 150 min. „Erreicht“ = ±0,3 kg wie in `body.js`.
- **Z2 Ziel Kraft:** schwererer Bereich nur an der ersten Hauptübung des Tages und nur, wenn Kraft höher gewichtet ist als Muskelaufbau: ab 6 Monaten 6–8 Wdh und 2 min Pause, Einsteiger bzw. ohne Angabe 8–10 Wdh (Pause unverändert). Übungen mit offener Klären-Frage oder Meiden-Tag ausgenommen. Bereiche (F), belegt nur „schwerer für Kraft“ [1].
- **Z3 Gewichtung 1–3:** wählt nur den Wert innerhalb einer belegten Spanne (Ausdauer 150–300, Abnehmen 150–250) und bestimmt den Vorrang beim Kürzen. Je Stellschraube das Maximum; Profilangaben zu Tagen/Minuten gehen vor; ohne Ziele unverändert.

**Körperdaten (B4–B6)** → 4.2, E4, E6
- **B4 Was fällt schwer:** „Am Boden“ (Hinlegen/Aufstehen, Stütz auf den Händen) und „Stoßbelastung“ (Laufband laufen → Rad/Crosstrainer vorziehen). Eigengewicht über die Erfassungsart Gegengewicht, keine eigene Kategorie.
- **B5 BMI:** automatisch umsortieren ab BMI ≥ 30 mit vier Leitplanken: nur umsortieren, sichtbar mit „Warum?“ (seit Verschlanken N10 als Info-Knopf „i“ an der sichtbaren Zeile, das WhySheet bleibt), mit „Nicht nötig“ abschaltbar (eigene Vorliebe gilt unabhängig vom BMI), Gegenprobe Taille/Größe < 0,5. Schwelle und Gegenprobe (G). Keine Plan-Check-Regel, kein Tausch-Signal, gilt auch in „Plan aktualisieren“. BMI lokal, nie in Push/CSV/Health.
- **B6 Quellen:** eine Liste ab 61 ohne Doppelte (`quellen-neu.md`, 61–86), Aufnahme in Trainer-Bericht und `sources.js` in der Umsetzung; zitierfähig nur Geprüftes, sonst „unbelegt“.

**Noch offen** (vor bzw. in der Umsetzung klären)

Durch die Entscheidungen erledigt (nicht mehr offen): Gegenprobe ab BMI 35 (B5 nennt keine Obergrenze; sie gilt bei jedem BMI ≥ 30, ab 35 ganz als (G)); Z2 ohne Nachrücken (Z2 sagt „nur an der ersten Hauptübung“, eine ausgenommene Übung behält den heutigen Bereich, G); Hilfsdateien (alle Nummern nach `quellen-neu.md`, `bmi-uebungen.md` 5 beschreibt B5).

1. **Weitere Stellschrauben aus `ziele-steuerung.md` 5** sind nicht entschieden und werden deshalb nicht gebaut: Muskelaufbau 10 Sätze je große Gruppe und Gruppenpausen ≥ 75 s, optionaler Dehnblock (Gesundheit, Rücken), 300 min bei sitzender Arbeit, Zone 2 bis 40 min, geänderte Bedingung des Tipps `far_from_failure`. Muskelaufbau, Rücken und Gesundheit wirken bis dahin nur über Z2/Z3 und die Texte; Zone 2 bleibt bei höchstens 30 min.
2. **Zustimmung vor „Über dich“:** hier so angeordnet, weil Körperdaten jetzt steuern; bestätigen. Verhalten ohne Zustimmung (Schritte 3 und 6 entfallen) ist (G).
3. **`SuggestSheet` geht im Neustart auf** (Folge aus Entscheidung 5 und „Neustart“): bestätigen.
4. **„Nicht nötig“** setzt beide nicht festgelegten Kategorien auf `false` (G): bestätigen.
5. **Quellen 80–86:** kommen mit #29 (U2). Alternative: die ganze Liste 61–86 schon dort aufnehmen, damit `sources.test.js` nur einmal umgestellt wird.
6. **Korrekturen aus `quellen-neu.md`:** [5] PAR-Q+ (im Trainer-Bericht geprüft, in der Recherche nicht abrufbar), NICE NG246 1.9.10–1.9.14 (nicht am Original geprüft; 1.9.12 „mit Vorsicht“, nicht „überschätzt“), [1] ACSM 2026 bei Adipositas (vorerst kein Beleg dafür).
7. **Zitierfähigkeit (B6):** Zählt eine am Originaldatensatz gelesene Zusammenfassung als „geprüft“ (nur für wörtliche Aussagen)? Sonst sind [69][70][71][73][75][76][80][83][86] unbelegt, Z1 250 min und die Z2-Pause bleiben dann nur (G) (`quellen-neu.md`).
8. **Bodenliste:** `kr` (Hand auf der Bank) zählt über `hand_support` mit; bestätigen.
9. **Einschränkung mit `impact` → Rad:** nicht entschieden, wird nicht gebaut (`bmi-uebungen.md` 5.3).
10. **„Trainingsprofil löschen“:** Der Grabstein enthält kein `prefs`; danach greift die BMI-Automatik wieder, auch nach früherem „Nicht nötig“. So lassen oder `prefs` im Grabstein behalten?

---

## 7 Gegenprüfung

Unabhängige Prüfung am 4. 12. 2026 gegen Code (Puls-Branch, Commit `7391e41`, nur gelesen) und Screenshots. Nichts im Repo geändert.

**Stichproben (22, davon 6 mit Befund):**

| # | Aussage | Ort | Ergebnis |
|---|---|---|---|
| 1 | Reihenfolge Woche → Körper → Heute, zwei Primärknöpfe | `routes/+page.svelte:233-303` | stimmt |
| 2 | Badge „Online“ immer sichtbar | `routes/+page.svelte:213-223` | stimmt |
| 3 | Kachel „Extra“ | `routes/+page.svelte:260` | stimmt |
| 4 | `show()` wertet `tried` faktisch nicht aus | `einheiten/bearbeiten/+page.svelte:60` | stimmt; Zeilenbereich der Felder war falsch (463-473 → 455-475) |
| 5 | 28 rote Felder beim neuen Konto | neu-nachtragen-2-hell-full | stimmt (7 × 2 × 2) |
| 6 | kcal-Herleitung mit MET und Codes | `einheiten/bearbeiten/+page.svelte:545-554` | stimmt |
| 7 | Schrittzähler doppelt | `routes/einheit/+page.svelte:952, 1159` | stimmt |
| 8 | „Drop-Satz“ ab erstem Arbeitssatz | `routes/einheit/+page.svelte:1102` | stimmt |
| 9 | Schulterwert im Abschluss ohne Skala | `routes/einheit/+page.svelte:1174-1178` | **falsch**: Abschluss hat „0 keine Beschwerden … 10 stark“ |
| 10 | 4 Tabs, Vorgabe Bankdrücken, 6 Kacheln, 7 Tabellenspalten | `routes/auswertung/+page.svelte:25, 35, 190-226, 281` | stimmt |
| 11 | Diagramm nennt Nicht-Zone-2-Cardio „Aufwärmen“ | `lib/WeekChart.svelte:42, 94` | stimmt |
| 12 | Einschränkung beginnt mit Schulter/operiert/Meiden | `lib/RestrictionSheet.svelte:15-35` | stimmt |
| 13 | 9 Karten im Trainingsprofil | `einstellungen/training/+page.svelte:157-298` | **ungenau**: 10 Karten (inkl. „Daten“) |
| 14 | 24 Ziel-Knöpfe, Ziele steuern den Vorschlag nicht | `lib/coach.js:30-34`, `lib/suggest.js`, `lib/tips.js:449` | stimmt |
| 15 | Nur Geburtsjahr (ab 65) wirkt auf den Plan | `lib/suggest.js:501`, `lib/plancheck.js:362` | stimmt |
| 16 | Studio-Art, Aktivität, Sitzstunden ohne Wirkung | `lib/coach.js`, `suggest.js`, `plancheck.js`, `tips.js` | stimmt |
| 17 | Kopien heißen „Standard Krafttag – Einstieg“ / „Standard Ausdauertag“ | `lib/routine.js:479-488`, Seed `1764230500_seed_plan.js:29, 52` | **falsch**: „Ganzkörper · Krafttag“ / „Mittwoch · Ausdauer“ |
| 18 | `goal_log[0].from` als Grenze der leeren Woche | `lib/onboard.js:49` | **untauglich**: neue Konten bekommen `2000-01-03` |
| 19 | „Import-Schlüssel erzeugen“ einziger Primärknopf | `lib/HrImportSettings.svelte:91-105` | stimmt |
| 20 | Klären-Hinweis nie ausblendbar | `lib/plancheck.js:230` | stimmt |
| 21 | „Gerät frei“ | `lib/BlockCard.svelte:43` | stimmt |
| 22 | Seitenhöhen (Einstellungen 4,4; Profil 4,2; Bearbeiten 4,5; Nachtragen 4,45; Körper 3,4; Abschluss 1,8; /plan neu „Plan vorschlagen“ bei 1310 px) | PNG-Höhen ÷ 844 | stimmt; Vorschau Planvorschlag **3060 px**, nicht 2600 px |

**Korrekturen in dieser Datei (erste Prüfung):**
1. **Grundlage:** Stand der Zeilennummern und Grenzen der Screenshots ergänzt (nur Web, nur 390 px, „neu“ nur hell). Warum: Zeilenangaben waren sonst nicht reproduzierbar.
2. **Schulterwert (3.0, Wortliste):** Ist-Aussage korrigiert; der Abschluss hat die Skala, nur Bearbeiten und Listen nicht. Wirkung von „mittel“ auf „gering“. Warum: Stichprobe 9.
3. **Rückgängig über Sheet (3.0):** präzisiert, dass im Steuerungs-Sheet „Einheit verwerfen“ verdeckt wird. Warum: Screenshot aktiv-sheet-steuerung.
4. **Startseite (3.1):** Zustand „laufende Einheit“ ergänzt. Leere Woche: Grenze `users.created` statt `goal_log[0].from`. Pixelangabe „Starten“ korrigiert. Warum: Vollständigkeit, Stichprobe 18.
5. **Supersatz-Scroll (3.2):** Konflikt mit der RIR-Zeile benannt und Lösungsvarianten vorgegeben.
6. **Drop-Satz (3.2):** Vorgabe des Schalters „an, sobald Drop-Sätze im Verlauf sind“.
7. **„RIR 2“ (3.2):** Erklärung mit Quelle [13]; CSV nutzt `rirLabel` und bleibt unverändert; Platzprüfung bei 360 px.
8. **„Verlauf und Notiz“ (3.2):** nicht in „Notiz“ umbenennen, weil das Sheet auch Scheibenrechner und Gewichtsschritt trägt.
9. **Nachtragen-Fehler (3.3):** Ursache genau benannt, Zeilen korrigiert, Rechnung 7 × 2 × 2 = 28 ergänzt.
10. **Trainingsprofil (3.7):** 10 statt 9 Karten; Rückfragen-Sheet nicht über `RestrictionSheet`; Verlassen-Rückfrage bleibt `window.confirm`. (Die damalige Einordnung der Ziele unter „Genauer“ ist durch Entscheidung 2 überholt, siehe unten.)
11. **Planvorschlag (1, 3.8):** Höhe 3060 px / 3,6 Bildschirme statt 2600 px / 3,5 Sheet-Höhen.
12. **3.10 „Nicht geprüft“:** fehlende Sheets, Zustände, App-Teile und 360 px ergänzt.
13. **Onboarding heute (4.1):** Namen der angelegten Kopien, Herkunft des Wochenplans und `goal_log` ab `2000-01-03` korrigiert. Warum: Stichprobe 17/18.
14. **Onboarding-Ablauf (4.3):** damals von 8 auf 6 Bildschirme gekürzt, Quelle beim 1-Tag-Hinweis an den Planvorschlag angeglichen ([3][35], `suggest.js:378`), Hinweis, dass `saveProfile` `body_log` nicht selbst schreibt. (Länge und Ausdauertage-Obergrenze durch die Überarbeitung geändert, siehe unten.)
15. **E4-Tests (5):** `wochenplan.spec.js:116` läuft mit einem Bestandskonto und bleibt gültig; zusätzlich ein Fall für neue Konten (jetzt E7). Warum: `mock-api.js:8` hat `created` 2025.
16. **Leitlinien (2):** unbelegte Aussagen mit (UX) bzw. (G) gekennzeichnet.

**Ohne Befund geprüft:** Kein Vorschlag ändert bestehende Datenformate oder löscht hart; Einschränkungen nur mit eigener Handlung (Onboarding „Keine“/„Hinzufügen“, kein `LEGACY_SHOULDER` für neue Konten); Meiden/Klären bleiben Ebene 1 (Plan-Check, Picker, Vorschau); Gesundheitsdaten nicht in Mitteilungen/CSV/Health; neues Kontofeld mit Migration, `userField`-Import und `TestUsersPrivate`; Ebene-3-Verschiebungen betreffen keine Sicherheitsfunktion.

### Überarbeitung nach den Entscheidungen (4. 12. 2026)

Gesamthaft nachgezogen auf die Entscheidungen 1–5, Neustart, Z1–Z3 und B4–B6 (Abschnitt 6). Code am Stand `main` `a49727a` gelesen, nichts im Repo geändert.

**Geändert:**
1. **Kopf, Grundlage, Kennzeichnung:** Paketreihenfolge mit #29; Verweise auf die Recherchen und `quellen-neu.md`, Vorrang der Entscheidungen; Zeilennummern auf `main` (Puls-Branch als #40 gemergt, `web/src` identisch mit `7391e41`, per `git diff --stat` geprüft).
2. **Kurzfazit (1):** Onboarding, Ziel- und BMI-Wirkung ergänzt.
3. **Leitlinien (2):** Wortliste Schulter nach Entscheidung 3 (Liste unverändert); „Nie verstecken“ um die BMI-Zeile ergänzt.
4. **Maßnahmen (3):** 3.0 Schulter-Beschriftung mit „Warum?“; 3.1 Karte „Plan einrichten“; 3.6 Puls-Merge erledigt, Satz zur BMI-Wirkung beim Körperprofil; 3.7 Ziele unter „Das Wichtigste“ (ersetzt Korrektur 10), Ziele-Zeile mit Zielgewicht, neu „Was fällt schwer?“ und „Plan neu vorschlagen“; 3.8 Einstieg mit Verzweigung, `PlanPreview`, Rahmen ins Profil, Schritt 2/3 des Sheets entfällt, Karte „Plan einrichten“ statt „Plan an dich anpassen“; 3.9 Geltungsbereich von B4/B5; 3.10 neue, ungeprüfte Bildschirme.
5. **4.2:** Tabelle mit „heute“ und „künftig“, Regeln Z1–Z3 und B4/B5 knapp, mit neuen Quellennummern.
6. **4.3:** Zustimmung als Schritt 2 (vor „Über dich“ und damit vor „Gesundheit“), Training auf zwei Bildschirme (Ziele mit Ausdauertagen und eingeblendetem Zielgewicht), Taille auf Ebene 2, Ausdauertage 0–6 statt 0–3 (ersetzt Korrektur 14, weil das Ausdauer-Wochenziel mehr Tage vorgeben kann), nicht geänderte Vorgaben werden nicht gespeichert, „Plan übernehmen“ in einem Schritt mit Rückgängig. Nachgezählt: 8 Bildschirme, 6 gezählt, 11 Fragen auf Ebene 1, 6 auf Ebene 2, 0 Pflicht.
7. **4.4–4.7:** Standardplan an zwei Stellen mit Rückgängig, „Später“ ohne Anlegen; „Ziele“ aus Ebene 3 von 4.5 gestrichen; Neustart mit Verzweigung; Zustimmung, `consent` im Statusfeld, BMI-Datenschutz.
8. **Umsetzungsplan (5):** neun Schnitte; Quellen (E4), Ziele (E5), BMI mit Gegenprobe (E6) und `users.onboarding` (E7) je einem PR zugeordnet, mit Tests; Abstimmung mit #29 U2/U6.
9. **Entscheidungen (6):** vollständig, mit Verweis auf die Umsetzungsstelle; Satz „noch auf dem Stand vor …“ entfernt; ursprüngliche Fragen durch die Entscheidungen ersetzt; offene Punkte gesammelt.
10. **Quellennummern:** nur noch nach `quellen-neu.md` (61–86); keine vorläufigen Nummern 61 ff./71 ff. mehr in dieser Datei. [1] nicht als Beleg für Z1, NICE 1.9.14 erst nach Prüfung.

**Neue Stichproben (alle stimmen):**

| Aussage | Ort |
|---|---|
| „erreicht“ bei ±0,3 kg | `lib/body.js:160` (`goalForecast`) |
| `bmi()`, `bmiClass()`, `waistToHeight()`, Taille/Größe < 0,5 = „gesund“; Kommentar: 1.9.14 gilt bei BMI unter 35 | `lib/body.js:170-203` |
| Ziel-Schlüssel gesundheit, ausdauer, muskel, kraft, ruecken, gewicht; Gewicht 1–3 | `lib/coach.js:30-33, 130` |
| unbekannte `prefs`-Schlüssel bleiben erhalten | `lib/coach.js:139-147, 289-295` |
| Cardio-Blöcke im Vorschlag mit `activity: ''` | `lib/suggest.js:235` |
| `frameOf` und `ranking` | `lib/suggest.js:162, 202` |
| `suggestPlan` bekommt heute `profile`, aber keine `body_log`-Werte | `lib/suggest.js:360` |
| Aktivität `laufband_laufen` | `lib/cardio.js:8` |
| Bodenübungen `gb`, `bd`, `db`, `plk`, `dh_*`, `lse` vorhanden; `kz` mit Erfassung Gegengewicht; `hand_support` trägt `lse`, `kr`, `bd`, `plk` (Regel deshalb „Liste oder `hand_support`“, `kr` zählt bewusst mit) | `1796745700_exercise_catalog.js:20`, `1796918400_exercise_traits.js:26-39` |
| `sources.test.js` erwartet die Nummernliste exakt | `tests/unit/sources.test.js:28-31` |

**Verbleibende Unsicherheiten:**
- Pixel- und Höhenangaben stammen aus Mock-Daten (u. a. 11 Einheiten in „Letzte Einheiten“, Mock-Artefakt); echte Konten können abweichen.
- Ob Bildschirm 4 (Erfahrung, Krafttage, Minuten) und Bildschirm 5 (6 Ziel-Chips, Ausdauertage, ggf. Zielgewicht) bei 390 × 844 ohne Scrollen passen, ist geschätzt, nicht gemessen – im E2E-Test (`ersterblick.spec.js`) prüfen.
- Supersatz-Scroll: welche Variante sich mit Wisch-Geste, Pausen-Panel und RIR-Zeile verträgt, nur am Gerät entscheidbar.
- „2 in Reserve“ auf schmalen Satzknöpfen (360 px) nicht gemessen.
- Ob ältere iPhone-App-Stände ein neues Konto vor dem ersten Web-Login schon still einrichten (dann greift das Onboarding nie), hängt vom TestFlight-Stand der Freunde ab.
- Die Ausdauertage-Vorgabe aus der Ziel-Lücke kann bei Abnehmen mit Gewicht 3 hoch ausfallen (z. B. 250 min − 2 × 30 min Zone 2 = 190 min → 5 Tage); die Formel stammt aus `ziele-steuerung.md` 5 (G) und sollte mit echten Profilen geprüft werden.
- Die offenen Punkte in Abschnitt 6.


---

**Nachtrag 4. 12. 2026:** Alle hier noch offenen Fragen sind in `entscheidungen.md` nach Empfehlung entschieden; diese Liste ist maßgeblich.
