# 2026-12-04 · Plan aktualisieren U2 + U3: Quellen und Logik

Paket #29 „Plan aktualisieren“. Zwei Commits in einem PR. Konzept: `docs/konzepte/plan-aktualisieren.md`. Die Entscheidungen A2–A4, A19–A22 stammen aus der Empfehlungsliste vom 4. 12. 2026.

## Inhalt

### U2: Quellen 61–86
- `sources.js`: 26 neue Quellen (Ziele, BMI, Plan aktualisieren). Die Titel sind am Datensatz abgeglichen.
- Evidenzart mit Vermerk: „nur Zusammenfassung geprüft“ bzw. bei PAR-Q+ [5] „Original nicht abrufbar“. Der Vermerk ist im „Warum?“ (`WhySheet`) und in `CiteText` sichtbar.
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

## Tests
Nach dem Rebase auf Redesign R1 (#42, #43): Go `go vet` + `go test` grün · Unit 497/497 (davon `planupdate.test.js` 46, neu in `tips.test.js` 4, `plan.test.js` 2) · Build ok · E2E 198/198.

Im ersten E2E-Lauf schlug `tips.spec.js` „Startseite: Schulter-Tipp …“ einmal fehl: `tips.on` kam innerhalb von 5 s nicht am Mock-Server an. Der Fehler tritt auch auf `main` ohne diese Änderungen auf (1 von 12 Wiederholungen). Er hängt nicht an `tips.js`; dort sind `setTipsOn` und `userField` unverändert. Der zweite volle Lauf war grün.

## Offen
Keine. Oberfläche folgt in U4, Einstiege in U5.
