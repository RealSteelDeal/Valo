# 2026-12-04 · Plan aktualisieren U4: Oberfläche

Paket #29 „Plan aktualisieren“, Schritt U4. Konzept: `docs/konzepte/plan-aktualisieren.md`. Logik aus U3 (`planupdate.js`) bleibt unverändert. Einstiege von /plan, Tipps und Einstellungen sind nicht Teil dieses Schritts (U5); die Seite ist vorerst nur per URL erreichbar.

## Inhalt
- **Seite `/plan/aktualisieren`** (neu, ohne TabBar):
  - Kopfzeile S22 („Seit …: n Bestwerte · Soll in x von y Wochen“).
  - Je Routine mit Vorschlägen eine Karte „<Name> · n Vorschläge“, dazu die Karte „Woche“ mit Soll vorher → nachher.
  - „Ohne Vorschläge: …“ nennt Routinen ohne Änderung; der Hinweis zur Vorauswahl steht darunter.
  - Leiste unten mit genau einem Primärknopf „n Änderungen übernehmen“.
  - Ebene 2 aufklappbar:
    - Plan-Check vorher/nachher (`compareChecks`),
    - Sätze je Gruppe Aktuell | Auswahl (`VolumeTable`),
    - „Was die App ausgewertet hat“.
  - Leerzustand:
    - „Noch zu wenig Trainings seit der letzten Änderung.“ mit fehlenden Einheiten je Routine, sonst „Nichts zu ändern – deine Routinen passen zu deinen Trainings.“
    - Link „Ganz neuen Plan vorschlagen“ (`/plan?vorschlagen` öffnet das bestehende `SuggestSheet`).
- **`ChangeList.svelte`** (neu): eine Zeile je Änderung mit:
  - Häkchen (`role=checkbox`, 44 px), Icon + Wort, Titel, Begründung, Soll-Zeile,
  - „Warum?“, „Im Editor öffnen“ (Auswahl-Zeilen), „Nicht jetzt“, „Nicht mehr vorschlagen“.
  - Höchstens 3 Zeilen sichtbar, der Rest unter „Weitere Vorschläge (n)“.
- **`planupdateView.js`** (neu, rein):
  - Auswahl: `selectable`, `isChecked`, `selectedRows`, `groupForSave`,
  - Darstellung: `splitRows`, `opOf`, `goalLine`,
  - Vorschau: `previewOf` (Routinen über `applyChanges`, Woche über `applyPlanChanges`),
  - Texte: `applyLabel`, `outcomeLine`, `doneText`, `waiting`, `dataLines`.
- **„Warum?“** über `WhySheet`: Begründung, Daten (`data.lines`, `note`) und Quellen mit Evidenzart.
- **Ablehnen:** „Nicht jetzt“ (8 Wochen) und „Nicht mehr vorschlagen“ über `dismissChange` in `tips.seen['upd:<key>']`, je mit 5 s Rückgängig. Dafür sind `changeEntries` und `restoreChanges` neu in `tips.js`.
- **Speichern:** `applyPlanUpdate` (neu in `planActions.js`).
  - Je Routine `saveRoutineChanges` mit Konfliktprüfung, danach die Woche über `applyPlanChanges` + `changePlan`.
  - Bei Erfolg `coach.plan_applied` (nur mit Trainingsprofil) und die Ruhe-Marken aus `appliedMarks`.
  - Ein `undo` nimmt alles in umgekehrter Reihenfolge zurück, auch `plan_applied` und die Marken.
- **Ergebnis:** je Routine bzw. Wochenplan eine Zeile:
  - „übernommen“ (mit Anzahl veralteter oder nicht möglicher Vorschläge),
  - Entwurf, inzwischen geändert, veraltet, nicht möglich, unvollständig,
  - kein Netz bzw. Serverfehler.
  - „Erneut speichern“ wiederholt nur die fehlgeschlagenen Routinen; „Neu prüfen“ lädt neu.
  - Rückgängig-Hinweis 5 s („3 Änderungen übernommen“ bzw. „1 Änderung übernommen, 1 Teil nicht“).
- **Offline:** Ansehen geht. Der Knopf ist gesperrt, der Hinweis „Übernehmen nur mit Netz“ steht nur in der Leiste (nach der Prüfung: kein zweiter Hinweis oben). Im Leerzustand ersetzt „Ganz neuen Plan vorschlagen · Nur mit Netz“ den Link.
- **`nav.js`:** keine Tab-Leiste auf `/plan/aktualisieren` (nicht in `SUB_PATHS`, Kommentar ergänzt).

## Entscheidungen mit Grund
- **Vorauswahl nach A4:** nur S1/S2 mit Änderung angehakt. Grund: keine stillen Planänderungen.
- **Sicherheit nie unter „Weitere“ (G):** S1–S3 sind immer sichtbar. Grund: Nichts Vorab-Angehaktes darf verdeckt sein (Konzept „Nie verstecken“).
- **Reihenfolge nach Kategorie, dann Zeilen mit Änderung vor reinen Hinweisen (G):** Sicherheit (S1–S3) steht immer oben, auch als reiner Hinweis; erst innerhalb einer Kategorie geht Übernehmbares vor Erklärungen. Grund: Konzept Ebene 1 (Sicherheit → Plan → Leistung → Komfort), Übernehmbares soll trotzdem nicht hinter Erklärungen verschwinden (nach der Prüfung angepasst).
- **Icons neutral (G):** plus/minus/Stift/Info in `--info-ink`; nur S1 trägt `shield-exclamation-point` in `--destructive-ink` wie im Plan-Check. Grund: CLAUDE.md-Neutralität und das Konzept („Farbe nie allein, keine Ampel“) gehen der Musterbuch-Färbung (Erfolg/Fehler) vor.
- **„Nicht jetzt“/„Nicht mehr vorschlagen“ im Fuß des Warum-Sheets (G, nach der Prüfung):** In der Zeile stehen nur „Warum?“ und ggf. „Im Editor öffnen“. Grund: Zeilen werden bei 390/360 px deutlich kürzer, das dauerhafte „Nicht mehr vorschlagen“ ist nicht so prominent wie „Warum?“, und das Muster „Verstanden“/„Nicht mehr zeigen“ der Tipps gibt es dort schon (kein Menü, kein gestapeltes Sheet).
- **Halteplan (A3):** nur über den Knopf „Nur halten? Halteplan mit 1 Krafttag zeigen“. Er hängt an `planUpdate().holdOffer` (S4 hat ausgelöst, Soll ≥ 2, unter 65, Halteplan nicht abgelehnt), nicht an Wochen-Zeilen: Bei Soll 2 erzeugt S4 nur Routinen-Zeilen („Kürzen“) oder gar keine. Nie ab 65 (Logik U3).
- **Leerzustand nennt die fehlende Anzahl Einheiten, kein Datum.** Grund: keine falsche Genauigkeit.
- **„Nicht jetzt“ mit 5 s Rückgängig.** Grund: wie Löschen in /plan, Antippen aus Versehen bleibt folgenlos.
- **Teilfehler (G):** Gespeichertes bleibt stehen.
  - „Erneut speichern“ gibt es nur bei Netz-/Serverfehlern und nur für die fehlgeschlagenen Routinen.
  - Bei Konflikt oder veralteten Vorschlägen gibt es „Neu prüfen“, weil ein Wiederholen dort dasselbe Ergebnis brächte.
- **`plan_applied` nur mit Trainingsprofil.** Grund: Ohne Profil soll kein Profil-Datensatz nebenbei entstehen. Rückgängig setzt den alten Wert zurück.
- **S10 „im Profil als fehlend markieren“ nicht in U4.** Grund: Einschränkungen und Profil nur mit eigener Handlung im Profil. Die Zeile tauscht nur, das „Warum?“ nennt die Ausgangsübung.
- **Ebene 2 rechnet nur mit den angehakten Änderungen** (`previewOf`), damit Plan-Check und Sätze je Gruppe zeigen, was „Übernehmen“ wirklich bewirkt.
- **Leerzustand-Link `/plan?vorschlagen`:** öffnet das bestehende `SuggestSheet` (nur online) und entfernt den Parameter aus der Adresse. Grund: kein zweiter Weg zum Planvorschlag.
- **Keine Tab-Leiste:** Die Seite ist ein Arbeitsschritt wie Routineneditor und Trainingsprofil; „Zurück“ führt per Verlauf zurück, sonst zu /plan.

## Alte Clients
- Kein neues DB-Feld, keine Migration.
- Routinen-Updates über `saveRoutineChanges` immer mit `format: 2`; Item-IDs und Block-Alt-IDs bleiben, Blöcke werden nicht verschoben.
- Wochenplan-Einträge nur über `planEntry` (`routine`/`optional` im Eintrag).
- `upd:`-Schlüssel in `users.tips.seen` behalten ältere Clients (`validTips`), `mergeTips` führt sie je Schlüssel zusammen.
- `coach.plan_applied` ist ein bestehendes Feld.

## Prüfung
- Gesundheitsdaten: Die Seite schreibt nur Routinen, Wochenplan, `tips.seen` und `coach.plan_applied`. Es gibt keine Mitteilung, kein CSV, keinen Health-Eintrag und keine externe Anfrage.
- Svelte 5: Kontofelder als `$state`-Spiegel über `.on()`; vor dem Speichern `$state.snapshot` der Gruppen; kein Schreiben während des Renderns.
- Farben nur über Tokens. `--primary-ink` statt `--primary` als Textfarbe, weil `themeColor.test.js` das prüft.
- Sichtprüfung (Playwright gegen `vite preview` auf Port 4273, iPhone 12, 390 und 360 px, hell und dunkel). Geprüft wurden Liste, alles aufgeklappt, „Warum?“-Sheet, Ergebnis nach dem Übernehmen und Leerzustand.
  - `scrollWidth` entspricht in allen Fällen der Breite; keine Seitenfehler.
  - Vor dem Review brach die Zeile „Warum? · Nicht jetzt · Nicht mehr vorschlagen“ bei 390/360 px auf zwei Zeilen um; nach dem Review steht dort nur noch „Warum?“ (ggf. „Im Editor öffnen“).

### Code- und Design-Review
- 12 Befunde: 4 aus dem Code-Review, 8 aus dem Design-Review. Davon sind 2 Paare inhaltlich gleich (Reihenfolge Sicherheit in `splitRows`; toter Link „Ganz neuen Plan vorschlagen“ offline). Alle 12 geprüft und umgesetzt, keiner abgelehnt.
- Umgesetzt:
  - **Halteplan bei Soll 2 nicht erreichbar, ab 65 Knopf ohne Wirkung:** neues Feld `holdOffer` im Ergebnis von `planUpdate`; der Knopf steht unter den Karten (und im Leerzustand), nicht mehr in der Wochenkarte. Unit-Test (Soll 2 ohne Wochen-Zeile, ohne S4, ab 65, nach dem Wunsch, abgelehnt), E2E für Soll 2 und ab 65.
  - **Sicherheit hinter Plan-Zeilen (2 Befunde):** `splitRows` sortiert erst nach Kategorie. Unit-Test mit S1/S3 ohne Änderung zwischen S4, S8, S17, S10, S18.
  - **Rückgängig nach „Erneut speichern“ deckte nur den zweiten Durchgang:** Steht der Hinweis des ersten Durchgangs noch, nimmt das neue Rückgängig beide zurück (zuletzt Gespeichertes zuerst), Text zählt beide. E2E: Teilfehler, Erneut speichern, Rückgängig → beide Routinen wieder wie vorher.
  - **Zwei Wege nach einem Teilfehler:** Fehlgeschlagene Zeilen werden nicht wieder vorab angehakt; „Erneut speichern“ ist der einzige Weg (E2E prüft „Nichts ausgewählt“).
  - **Toter Link offline (2 Befunde):** Im Leerzustand offline Text „Nur mit Netz“ statt Link; `/plan?vorschlagen` offline zeigt „Plan vorschlagen geht nur mit Netz“. E2E für beides.
  - **Knopfreihe je Zeile:** „Nicht jetzt“/„Nicht mehr vorschlagen“ ins Warum-Sheet (`WhySheet` mit `okLabel`/`neverLabel`).
  - **Erfolgszeile mit Nullen:** S22 nennt nur Erreichtes; ohne Bestwert und ohne erfülltes Soll keine Kopfzeile. Unit-Test für 0 Bestwerte bzw. 0 erfüllte Wochen, E2E ohne Kopfzeile.
  - **Doppelte Angaben:** S4 „Kürzen“ heißt in der Routinenkarte „Je Übung 1 Satz weniger“ (Routine steht als erste Zeile im Warum-Sheet); S24 und S4-Bonus nennen den Tag nur, wenn der Routinenname ihn nicht schon enthält („Mittwoch · Ausdauer zählt zum Soll“, sonst „<Routine> am Donnerstag als Bonus“).
  - **Fachbegriffe:** „Plan-Spur“ → „ohne Angaben zum Ablauf (nachgetragen oder mit einer älteren App-Version)“, „Item und Verlauf bleiben“ → „Platz in der Routine und (bisheriger) Verlauf bleiben“.
  - **Offline-Hinweis doppelt, Rückgängig-Hinweis auf der Leistenkante:** nur noch der Hinweis in der Leiste; Rückgängig-Hinweis und Seitenende richten sich nach der gemessenen Leistenhöhe (E2E prüft offline mindestens 8 px Abstand).
- Den Routinennamen für Zeilen außerhalb der Karte (Onboarding) setzt erst U5, wenn `ChangeList` dort eingesetzt wird.
- CLAUDE.md gegen den Code gelesen und nachgezogen (planupdate.js, /plan, /plan/aktualisieren, ChangeList, WhySheet).

## Tests
Nach dem Review: Unit 523/523 (neue Prüfungen in bestehenden Tests), Build ok, E2E der geänderten Bereiche: `planupdate.spec.js` 9/9 (+3), `ui.spec.js`, `tips.spec.js`, `suggest.spec.js`, `plancheck.spec.js` zusammen 44/44; den vollen E2E-Lauf macht die CI.

Stand vor dem Review:
- Unit: 523/523.
  - Neu `planupdateView.test.js`: 7 Tests (Auswahl, sichtbare Zeilen, Art der Zeile, Soll-Zeile, Vorschau rein, Texte, Wartende/Daten).
  - `plan.test.js`: +2 (`applyPlanUpdate`: Teilfehler, Woche, `plan_applied`, Rückgängig, Wiederholen, Ruhe-Marken; insgesamt 14).
  - `tips.test.js`: +1 (`changeEntries`/`restoreChanges`; insgesamt 28).
  - `nav.test.js`: Seite ohne Tabs.
- Build ok.
- E2E: 218/218.
  - Neu `planupdate.spec.js`, 6 Tests:
    - Vorschläge je Routine und Woche, Vorauswahl, „Warum?“ mit Quelle, keine Tab-Leiste,
    - Übernehmen mit `format: 2`, gleichen Item-IDs, Woche und `plan_applied`, ein Rückgängig für alles,
    - Teilfehler (503 an einer Routine) mit „Erneut speichern“,
    - „Nicht jetzt“/„Nicht mehr vorschlagen“ übersteht Neuladen,
    - offline gesperrt,
    - Leerzustand mit Link zum Planvorschlag.
  - `ui.spec.js` +2: Plan aktualisieren bei 390/360 px; alles aufgeklappt, kein Querscrollen, Touch-Ziele ≥ 44 px, „Warum?“-Sheet.
- Go: unverändert, nicht betroffen.

## Offen
Keine. Einstiege (Karte auf /plan, Tipp, Einstellungen) folgen in U5.
