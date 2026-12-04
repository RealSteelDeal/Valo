# 2026-12-04 · Plan aktualisieren U2 + U3: Quellen und Logik

Paket #29 „Plan aktualisieren“. Zwei Commits in einem PR. Konzept: `docs/konzepte/plan-aktualisieren.md`. Die Entscheidungen A2–A4, A19–A22 stammen aus der Empfehlungsliste vom 4. 12. 2026.

## Inhalt

### U2: Quellen 61–86
- `sources.js`: 26 neue Quellen (Ziele, BMI, Plan aktualisieren). Die Titel sind am Datensatz abgeglichen.
- Evidenzart mit Vermerk: „nur Zusammenfassung geprüft“ bzw. bei PAR-Q+ [5] „Original nicht geprüft, nur ergänzend“ (A20, nach dem Design-Review in Alltagssprache). Der Vermerk ist im „Warum?“ (`WhySheet`) und in `CiteText` sichtbar, in `CiteText` als eigene Zeile unter dem Link.
- Trainer-Bericht Abschnitt 9: Einträge 61–86 und ein Nachtrag zum Prüfstand.
  - NICE NG246 1.9.10–1.9.14 am Original geprüft.
  - ACSM 2026 gilt nicht als Beleg bei Adipositas.
  - Pelland 2026 stützt den Faktor 0,5 (Kommentar in `volume.js`).
- `sources.test.js` prüft:
  - die Nummernliste exakt (1–21, 24–86; nie 22, 23, 60),
  - dass Kurznamen und Links eindeutig sind,
  - dass PAR-Q+ nie alleiniger Beleg ist.

### U3: Logik
- `planupdate.js` (neu, rein): `planUpdate(input)` vergleicht eigene Routinen und Wochenplan mit den absolvierten Einheiten (Server + Outbox, `planTrace`).
  - Signale S1–S18 und S21–S24; die Ziel-Steuerung (S19/S20) ist nicht Teil dieses Schritts.
  - Je Zeile: Schlüssel, Kategorie, Text, Daten, Quellen-Nummern und Änderungen (`edits`; leer = nur Hinweis).
  - Kopfzeile S22.
  - Zähler je Routine (Einheiten, mit Spur, unbekannt, älterer Stand).
- `applyChanges(routine, changes, exercises)`:
  - prüft je Änderung den Ausgangswert („veraltet“ statt überschreiben) und ist idempotent,
  - behält Item- und Alt-IDs und verschiebt keine Blöcke,
  - entfernt einen Block nur, wenn dabei keine Alt-ID wandert,
  - prüft das Ergebnis mit der Editor-Validierung und gibt es mit `format: 2` zurück.
- `applyPlanChanges(plan, changes, list)`: Bonus ↔ Soll und Tag verschieben über `planEntry`; ebenfalls mit Prüfung des Ausgangswerts.
- `planActions.js`:
  - `changePlan` (aus /plan herausgelöst): Wochenplan-Änderungen laufen nacheinander, das Ergebnis enthält `undo`. /plan nutzt es unverändert.
  - `saveRoutineChanges`: nur online, nicht bei offenem Entwurf oder neuerem Serverstand, mit `undo`.
- `tips.js`:
  - Ablehnen über `tips.seen['upd:<key>']`: „Nicht jetzt“ 56 Tage, „Nie“ dauerhaft, ohne `first`.
  - `pruneUpd`: höchstens 60 Einträge, abgelaufene fallen weg.
  - `changeResting`.
  - `shoulderRise` und `SHOULDER_TAGS` teilen Tipp und S3.
- Exporte für die Wiederverwendung: `makeCtx`/`ranking` (suggest.js), `legacyId` (routine.js).
- Keine Oberfläche (U4) und keine Einstiege (U5).

## Entscheidungen (nach Empfehlung, Nutzer-Freigabe 4. 12. 2026)
- **A2 Schwellen wie vorgeschlagen (G):**
  - „3 von 4“ Einheiten bzw. Wochen mit Einheit, mindestens 3 Einheiten je Routine.
  - „Ziel + 10 min“, „Nicht jetzt“ 8 Wochen.
  - Grund: vorsichtig genug, Trend statt Einzelwert.
- **A3 Soll verfehlt (S4):**
  - Ab 3 Krafttagen wird ein Tag zum Bonus; bei 2 Krafttagen je Routine −1 Satz bis 2. Das Soll fällt nie unter 2 [WHO 2020][ACSM 2011].
  - Halteplan mit 1 Tag nur auf ausdrücklichen Wunsch (`hold`), nie ab 65 [Spiering 2021].
- **A4 Vorauswahl:** Nur S1/S2 mit Änderung sind vorab angehakt. Grund: keine stillen Planänderungen.
- **Spur:** Einheiten ohne `rv` bzw. mit einem Budget ohne `budget.skip` gelten für Weglassen und Tausch als unbekannt und werden gezählt (`skipped.unknown`). Einheiten mit anderem `rv` zählen als „älterer Stand“.
- **S9 vor S7 (G):** Das Zeitbudget ist der ausdrückliche Wunsch, die Kürzung folgt `cutPlan`.
- **Zusätze entfallen bei gekürzten oder zu langen Routinen (G):** Schwerpunkt +1 Satz (S15), Stagnation +1 Satz (S18b). Grund: sonst widersprechen sich Kürzen und Erweitern.
- **S4 Bonus-Tag (G):** der im Fenster am seltensten trainierte Tag, bei Gleichstand der spätere in der Woche.
- **Supersatz und Pause (G):** Wird ein Item entfernt oder ein Gegenspieler-Supersatz gebildet, gilt die Pause wie im Editor nur am letzten Item der Gruppe.
- **S3 ohne betroffene Übung:** Wochen-Hinweis statt Änderung. Quelle wie Tipp `shoulder_rise`; der Tipp prüft jetzt auch `behind_neck` (gleiche Tags wie S3).
- **S15 nur für geplante Routinen; S16 nie doppelt zu S7** (gleiches Item).
- **S18:** +1 Satz bis höchstens 4 (G). Höchstens eine Variante je Routine; danach ruht sie über `upd:S18v:<rid>` („ok“ 56 Tage, `appliedMarks`).
- **S21 heuristisch und nur als Erklärung:** nur bei Routinen mit Supersätzen; Anstrengung +1 und kürzer [27][80].
- **S10 liefert die Ausgangsübung als `missing`:** U4 kann sie auf Wunsch als „fehlt im Studio“ ins Profil schreiben, nie still.
- **S22:** Die Kopfzeile zählt Wochen erst ab der ersten Einheit [84].
- **Ablehnen-Schlüssel:** `upd:` ohne `first` und höchstens 60, damit `users.tips` unter 20 kB bleibt (Test: 60 Einträge < 6000 Byte).

## Alte Clients
- Kein neues DB-Feld, keine Migration.
- Routinen-Updates immer mit `format: 2`. Item-IDs, Block-Alt-IDs (`warm`, `cardio`, `prep`, `kraft`) und Dehn-Items ohne `seconds` bleiben, Pausen und Blockreihenfolge bleiben.
- Wochenplan-Änderungen nur über `planEntry` (Felder `routine`/`optional` im Eintrag).
- `upd:`-Schlüssel in `users.tips.seen`: Ältere Clients behalten unbekannte Schlüssel (`validTips`), `mergeTips` führt sie je Schlüssel zusammen, „Ausgeblendete Tipps zurücksetzen“ löscht sie mit.

## Prüfung
- Tests je Signal mit Grenzfällen:
  - Pause-Wochen, Budget-Weglassungen, Ortszeit kurz nach Mitternacht,
  - „vergessen zu beenden“,
  - Bestandskonto gegenüber neuem Konto,
  - Ruhen nach Ablehnen.
- `applyChanges`:
  - Idempotenz, veraltete Ausgangswerte,
  - IDs bleiben, wandernde Alt-ID wird abgewiesen,
  - Pause am Supersatz-Ende.
- Datenschutz: Das Ergebnis enthält keine Körper- oder Profilwerte. `plan_trace` bleibt außerhalb von Mitteilungen, CSV und Health (bestehende Tests).
- Sichtprüfung (Playwright, 390 und 360 px, hell und dunkel): /plan nach dem Herauslösen von `changePlan` (Wochenplan ändern, Rückgängig) und das „Warum?“-Sheet mit Evidenz-Vermerk. Keine Auffälligkeiten.

### Code- und Design-Review
8 Befunde (Code-Review 6, Design-Review 2), alle selbst nachgeprüft: 8 umgesetzt, 0 abgelehnt.

Code-Review:
1. **S9 kürzte bis 1 Satz** (`cutPlan` ohne `minSets`), danach schlug S17 sofort 1 → 2 vor. Umgesetzt: `cutPlan(…, { minSets: MIN_SETS })` wie im Planvorschlag, Hinweistext nennt die Untergrenze. Test: Routine mit 2 Sätzen, kein Satz unter 2, nach dem Übernehmen kein S17.
2. **S4 (Soll 2) und S18 (+1 Satz) schlugen nach dem Übernehmen sofort die nächste Stufe vor**, auf denselben Daten. Umgesetzt mit beiden vorgeschlagenen Wegen, weil keiner allein reicht:
   - Daten: Routinen-Signale zählen nur Einheiten seit der letzten erkennbaren inhaltlichen Änderung (`routineData().changed` = Start der letzten Einheit mit anderem `rv`). S4 bei Soll 2 zählt nur Wochen danach, S18 nur Einheiten danach (Anzahl und 21 Tage ab der Änderung).
   - Sperre: Einheiten vor U1 haben keine Spur, dann ist die Änderung nicht erkennbar. Zeilen mit `rest` (S4 kürzen, S18 +1 Satz) ruhen nach dem Übernehmen über `appliedMarks` selbst (wie die Varianten-Sperre, „ok“ 8 Wochen).
   - Gleiche Lücke selbst gefunden bei **S6**: Kürzen ändert das Zone-2-Soll, die alten Wochen zählten weiter. S6 zählt jetzt wie S4 nur Wochen nach der letzten Planänderung (`goal_log`, `plan_applied`).
   - Tests: zweiter Lauf nach `applyChanges` ohne Folgestufe (S4, S6, S18), ohne Spur ruht S4 über die Sperre, neue verfehlte Wochen nach der Änderung lösen wieder aus.
3. **S6 unter 15 min** bei 16–19 min Zone 2 (`min` vor `max`). Umgesetzt: `max(ZONE2_FLOOR, min(from − 5, …))`, Test für 16–19 min.
4. **[11] als Beleg bei S9, S10 und S12 (andere Blöcke):** laut Konzept (Korrekturen) nicht am Original geprüft. Umgesetzt: S9 und S10 nur (G); S12 nennt [11] nur bei Aufwärm- und Dehnblöcken, sonst (G). [12]/[28] bei S10 nicht ergänzt, weil das Konzept sie nur als schwache Stütze führt.
5. **CLAUDE.md beschrieb S2 als „Klären“.** Umgesetzt: „S2 archivierte oder fehlende Übung“; dazu Datenregel, Sperre und Untergrenzen ergänzt.
6. **`saveRoutineChanges` verschwieg abgewiesene Änderungen.** Umgesetzt: `rejected` im Ergebnis; nur Abgewiesenes ergibt `reason: 'rejected'` statt `'stale'`. Test in `plan.test.js`.

Design-Review:
7. **Vermerk an PAR-Q+ [5] zu lang und Fachsprache, mitten im Linktext.** Umgesetzt: Text „Original nicht geprüft, nur ergänzend“ (Sinn von A20, ohne „Nachprüfung“ und ohne den Widerspruch „nicht abrufbar“ neben dem Link). `CiteText` setzt den Vermerk als eigene Zeile (14 px, `--mute`) unter den Link; der Linkname bleibt kurz.
8. **Segment „Ober-/Unterkörper“ lief in den Nachbarknopf** (schon auf `main`). Umgesetzt, weil klein und auf derselben Seite: Umbruchstelle nach „/“ im Label (`\u200b`) und `overflow-wrap: anywhere` als Rückfall für alle Segmente der Seite. Sichtprüfung 360 px dunkel und 390 px hell: kein Überlauf (`scrollWidth` ≤ Breite), Vermerk ohne Überlappung.

## Tests
Nach dem Rebase auf Redesign R1 (#42, #43): Go `go vet` + `go test` grün · Unit 497/497 (davon `planupdate.test.js` 46, neu in `tips.test.js` 4, `plan.test.js` 2) · Build ok · E2E 198/198.

Nach dem Review (final): Go `go vet` + `go test -count=1` grün · Unit 501/501 (`planupdate.test.js` 49, `plan.test.js` 12) · Build ok · E2E 198/198.

Im ersten E2E-Lauf schlug `tips.spec.js` „Startseite: Schulter-Tipp …“ einmal fehl: `tips.on` kam innerhalb von 5 s nicht am Mock-Server an. Der Fehler tritt auch auf `main` ohne diese Änderungen auf (1 von 12 Wiederholungen). Er hängt nicht an `tips.js`; dort sind `setTipsOn` und `userField` unverändert. Der zweite volle Lauf war grün.

## Offen
Keine. Oberfläche folgt in U4, Einstiege in U5.
