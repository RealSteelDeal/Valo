# 2026-12-04 · Plan aktualisieren U5: Einstiege

Paket #29 „Plan aktualisieren“, Schritt U5. Konzept: `docs/konzepte/plan-aktualisieren.md` (Abschnitt 3 „Einstiege“, Tabelle in Abschnitt 6). Die Seite `/plan/aktualisieren` aus U4 ist jetzt von /plan, aus zwei Tipps und aus dem Trainingsprofil erreichbar. Dazu kommt der Plan-Regel-Diff (S25).

## Inhalt
- **Verzweigung `planentry.js`** (neu, rein):
  - `planEntry(list, { from })`: Mit eigener aktiver Kraft-Routine (`hasOwnKraft`) geht es nach `/plan/aktualisieren`, vom Tipp „Weniger geschafft als geplant“ mit `?von=soll`.
  - Ohne eigene Kraft-Routine: „Plan neu vorschlagen“ → `/plan?vorschlagen` (bisheriges `SuggestSheet`, bis das Onboarding kommt).
  - `updateCount`: Zeilen aller Routinenkarten und der Woche, auch reine Hinweise (wie die Karten der Seite zählen).
  - `isOwnRoutine` liegt jetzt hier; `planupdate.js` exportiert es weiter.
- **/plan:** Karte „Plan aktualisieren“ zwischen Plan-Check und „Plan vorschlagen“.
  - Nur mit eigener Kraft-Routine und mindestens einem Vorschlag.
  - Zeigt die Anzahl („7 Vorschläge aus deinen Trainings“) und die erste Zeile in der Reihenfolge der Seite (Sicherheit zuerst), mit Routinennamen davor („Ganzkörper · Krafttag: Latzug … → …“).
  - Gerechnet aus Auswertungs-Cache + Outbox wie die Seite.
  - Offline bleibt sie antippbar, mit „· Übernehmen nur mit Netz“. „Plan vorschlagen“ bleibt unverändert (offline gesperrt).
- **Tipps (`tips.js`):**
  - `plan_review` „Plan prüfen“ gilt auch ohne „Übernehmen“. Neu `lastPlanChange`: späteste von `coach.plan_applied`, letztem `goal_log`-Eintrag und inhaltlicher Routinenänderung (erste Einheit mit dem aktuellen `plan_trace.rv` nach einer mit anderem; geändert, aber noch nicht trainiert = jetzt).
  - Der `goal_log`-Anker zählt frühestens ab der ersten bekannten Einheit (`by: 'start'`).
  - Ohne „Übernehmen“ nur mit mindestens 3 Einheiten in den letzten 8 Wochen.
  - Texte: „Dein Plan läuft seit 8 Wochen.“ bzw. „Dein Plan ist seit mindestens 8 Wochen unverändert.“ und je nach Verzweigung „„Plan aktualisieren“ gleicht deine Routinen mit deinen Trainings ab.“ oder „Ein neuer Vorschlag aus deinem Trainingsprofil kann sich lohnen.“; im Warum-Sheet die Zeile mit dem Anker („Plan übernommen vor 60 Tagen“, „Keine Planänderung erkennbar seit der ersten Einheit vor 70 Tagen“, „Letzte erkennbare Planänderung vor 70 Tagen“).
  - `soll_missed` und `plan_review` tragen den Link aus `planEntry` (`TipCard` zeigt ihn schon).
- **`/plan/aktualisieren?von=soll`:** oben eine Einleitung „Weniger geschafft als geplant“ (Sätze je Muskelgruppe; mit S14 Verweis auf die Karte „Woche“, sonst „dafür braucht es 4 Wochen mit Training“), die Karte „Woche“ steht vor den Routinenkarten, S14 darin vorn (`focusFirst`).
- **Trainingsprofil:** neue Karte „Plan“ (Icon `refresh-cw`) vor „Daten“, mit Link „Plan aktualisieren“ bzw. „Plan neu vorschlagen“ und dem Hinweis „Vorher speichern, damit neue Angaben zählen.“ Offline ohne Kraft-Routine steht statt des Links „Nur mit Netz“. Verlassen mit ungespeicherten Änderungen fragt wie bisher nach.
- **S25 Plan-Regel-Diff (`planupdate.js`):**
  - Nur wo der Plan-Check `leg_pull_push` (Bein/Zug/Druck fehlt) oder `major_twice` (große Gruppe an < 2 Tagen) auslöst.
  - `suggestPlan` läuft mit dem aktuellen Plan; `buildDay` gibt dafür je Item den Platz aus (`slots`, nur im Ergebnis, nie in der DB).
  - Je Lücke eine Übung „Hinzu“ (Titel „<Übung> hinzu (2 × 10–12)“, bei Zeit mit „s“), Kategorie Plan, nicht vorab angehakt.
  - Ziel: Kraft-Routinen mit Soll-Tagen, nach dem ersten Wochentag geordnet (Vorschlags-Tag A zu A, B zu B), nicht zu lang oder gekürzt (wie die Zusätze S15/S18).
  - Eine Grundübung kommt vor die erste Runde ohne Grundübung, sonst ans Ende; neue Item-ID `i<6>`, bestehende IDs bleiben, nichts wird verschoben.
  - Jede Ergänzung wird mit dem Plan-Check nachgerechnet, sie muss die Lücke kleiner machen.
  - Quellen: Bein/Zug/Druck [11], große Gruppen [3][6], dazu G.
  - `applyChanges` kennt den Edit `add` (Ausgangswert: Übung noch nicht im Block; schon da = erledigt).
- **Routinennamen außerhalb einer Karte (Hinweis aus U4):** `rowTitle(row, names)` in `planupdateView.js` setzt den Namen davor, wenn der Titel ihn nicht schon nennt; die Karte auf /plan nutzt ihn, `ChangeList` hat dafür den Parameter `names` (fürs Onboarding). Dazu `topRow` und `focusFirst`.

## Entscheidungen mit Grund
- **Karte auf /plan offline antippbar statt gesperrt.** Der Auftrag nennt „offline gesperrt mit Hinweis“, das Konzept (Abschnitt 4 „Offline“) und U4 erlauben das Ansehen offline; gesperrt ist dort nur „Übernehmen“. Deshalb: Karte offen, Hinweis „Übernehmen nur mit Netz“ schon auf der Karte. Gesperrt bleibt „Plan vorschlagen“, das offline nichts kann.
- **Karte nur mit Vorschlägen, gezählt wie auf der Seite.** Eine Karte mit „0 Vorschläge“ wäre Rauschen; die Zahl stimmt mit den Kartenköpfen der Seite überein (auch Hinweise ohne Häkchen).
- **Bisheriger Knopf „Plan vorschlagen“ bleibt.** Grund: Ganz neuer Plan ist ein anderer Weg (neue Routinen) als der Abgleich; die Karte ersetzt ihn nicht. Dubletten vermeiden die Einstiege selbst: Tipps und Trainingsprofil führen mit Kraft-Routine nie ins Anlegen.
- **Verzweigung an der eigenen Kraft-Routine (`hasOwnKraft`).** Grund: Nur sie bekommt Vorschläge; ohne sie ist „Plan aktualisieren“ leer, ein neuer Vorschlag ist dann der sinnvolle Weg (Konzept Abschnitt 3).
- **`plan_review` ohne „Übernehmen“: Anker frühestens ab der ersten Einheit (G).** Migrierte und neue Konten starten mit `goal_log.from` 2000-01-03; das sagt nichts über das Alter des Plans. Ohne diese Grenze wäre der Tipp bei einem neuen Konto nach drei Einheiten erschienen („seit mindestens 8 Wochen unverändert“ wäre falsch). Nach der Selbstprüfung ergänzt.
- **Der Tipp kommt nicht häufiger:** Cooldown 30 Tage unverändert, ohne „Übernehmen“ nur mit ≥ 3 Einheiten in 8 Wochen (G), eine noch nicht trainierte Routinenänderung gilt als frisch.
- **`soll_missed` mit `?von=soll`, S14 zuerst.** Konzept: Der Tipp zählt Sätze je Muskelgruppe; passend ist S14 (Sätze je Gruppe), nicht S4 (Krafttage). Die Einleitung erklärt, dass die App dafür keine zusätzlichen Sätze vorschlägt.
- **S25 nur eine Übung je Lücke, kein Tausch, keine Blockverschiebung.** Grund: minimaler Diff (Konzept „Plan-Regel-Diff“), alte Clients (Item- und Alt-IDs bleiben), Nachrechnen mit dem Plan-Check verhindert Vorschläge, die nichts bewirken. Nicht an zu langen oder gekürzten Routinen, weil dort S7/S9 kürzen.
- **S25 auch ohne Einheiten.** Grund: Die Lücke ist eine Eigenschaft des Plans wie im Plan-Check; im Standardplan erscheint dadurch „Unterarmstütz hinzu“ für den Rumpf. Der Leerzustand „Noch zu wenig Trainings“ greift weiter, wenn der Plan-Check ruhig ist.
- **Trainingsprofil verlinkt, speichert nicht selbst.** Grund: Speichern bleibt eine eigene Handlung; der Hinweis sagt, dass neue Angaben erst nach dem Speichern zählen.

## Alte Clients
- Keine Migration, kein neues DB-Feld. `slots` bleibt im Vorschlags-Ergebnis (`createRoutine` übernimmt nur Name, Art und Blöcke).
- S25 speichert über `saveRoutineChanges` mit `format: 2`; neue Items haben eine feste ID, bestehende Item- und Block-Alt-IDs bleiben, kein Block wird verschoben.
- `tips.seen['upd:S25:…']` wie die übrigen `upd:`-Schlüssel (`validTips`, `mergeTips`).
- Ältere Clients sehen keine Karte und keinen Link; der Tipp `plan_review` erscheint dort weiter nur nach „Übernehmen“.

## Prüfung
Selbstprüfung von `git diff` (unabhängige Code- und Design-Review folgt nach dem Release):
- Grenzfälle:
  - Konto ohne eigene Routinen bzw. ohne Kraft-Routine: Verzweigung in den Planvorschlag, keine Karte (Unit + E2E).
  - Archivierte Routine zählt weder für die Verzweigung noch für `lastPlanChange`.
  - S25 nur an Bonus-Tagen: keine Zeile; zu lange Routine: S7 statt S25.
  - Nach dem Übernehmen von S25 keine Zeile mehr, zweites Übernehmen ist ein `noop`.
- Befunde der Selbstprüfung, behoben:
  - `plan_review` hätte bei neuen und migrierten Konten (Soll-Verlauf ab 2000) schon nach drei Einheiten ausgelöst → Anker frühestens ab der ersten Einheit (Unit-Test, `tips.spec.js` deckte es auf).
  - Titel einer Halteübung ohne Einheit („2 × 30–45“) → „2 × 30–45 s“ (Unit-Test).
- Offline: Karte und Seite ansehbar, Übernehmen gesperrt (E2E); Trainingsprofil ohne toten Link (E2E).
- Gesundheitsdaten: keine neuen Mitteilungen, kein CSV, kein Health, keine externe Anfrage; Tipps nur in der App.
- Svelte 5: Kontofelder über die bestehenden `$state`-Spiegel; die Karte rechnet in `$derived.by`, schreibt nichts beim Rendern. Leerraum über `{' · '}`.
- Sichtprüfung (Playwright gegen `vite preview` auf Port 4273, iPhone 12, 390 und 360 px, hell und dunkel): Startseite mit Tipp-Link, Karte auf /plan, `/plan/aktualisieren?von=soll`, Karte „Plan“ im Trainingsprofil. Kein Querscrollen, Texte umbrechen sauber, Icons in `--icon`, Link-Farben über Tokens. Keine Befunde.

## Tests
- Unit: 532/532.
  - `planupdate.test.js` +3 (S25: Lücke Zug und Rumpf mit Übernehmen, idempotent, IDs, Plan-Check danach ruhig; nicht an Bonus-Tagen, nicht an zu langen Routinen, Ablehnen je Übung; Titel bei Halteübungen), „ohne Einheiten“ erwartet jetzt die S25-Zeile im Standardplan.
  - `planupdateView.test.js` +3 (Verzweigung `planEntry`, `updateCount` inkl. Standardplan = 1, `rowTitle`/`topRow`/`focusFirst`).
  - `suggest.test.js` +1 (`slots` je Tag A/B, nie im Item).
  - `tips.test.js` +2 (`plan_review` ohne „Übernehmen“ mit `lastPlanChange`; `soll_missed`-Link), Link-Erwartungen in `plan_review` angepasst.
- Build ok, ohne Warnungen.
- E2E: 229/229.
  - Neu `einstiege.spec.js`, 6 Tests: Karte auf /plan (Anzahl, erste Zeile mit Routinennamen, offline), keine Karte ohne Kraft-Routine, Tipp „Plan prüfen“ → Seite, Tipp „Weniger geschafft als geplant“ → `?von=soll` mit Woche zuerst (direkt geöffnet Woche zuletzt), Trainingsprofil mit und ohne Kraft-Routine (offline nur Hinweis).
  - `ui.spec.js` +2: Einstiege bei 390/360 px, Touch-Ziele ≥ 44 px, kein Querscrollen.
  - `coach.spec.js`: 11 Karten mit Icon (neu „Plan“); `planupdate.spec.js`: Leerzustand mit Unterarmstütz in der Routine, damit der Plan-Check ruhig ist.
- Go: unverändert, nicht betroffen.

## Offen
Keine.

## Nachprüfung nach dem Release
Unabhängige Code- und Design-Review nach dem Merge von #50: zwölf Befunde, zwei davon gleich (Karte „aus deinen Trainings“). Alle geprüft und zutreffend, keiner abgelehnt. Alle sind umgesetzt, der Radius-Befund ohne neues Zeilenmuster (Grund unten).

### Umgesetzt
- **S25 rechnete die Zeilen kumulativ** (mittel). Die Zeilen sind einzeln wählbar, Begründung und „Danach“ setzten aber voraus, dass die früheren übernommen werden. Eine abgelehnte Zeile verbrauchte die Lücke trotzdem.
  - Abgelehnte bzw. ruhende Schlüssel (`changeResting`) überspringt die Kandidatenwahl jetzt; es kommt der nächste Kandidat.
  - Gewählt wird weiter nacheinander, damit zwei Zeilen nicht dieselbe Lücke doppelt füllen. Begründung („Brust an 0 von 2 Tagen“) und „Danach“ rechnen aber gegen den Ausgangsplan mit nur dieser einen Ergänzung. Was erst zusammen mit einer anderen Zeile reicht, steht als eigene Zeile dabei („Zusammen mit „Brustpresse …“: Brust an 2 von 2 Tagen“).
  - „Danach“ nennt alle Lücken, die die Ergänzung allein schließt (z. B. Rudermaschine: Zugübung und Rücken), die Quellen entsprechend.
  - Die Einfügestelle (`before`) kommt aus dem Ausgangsblock, damit jede Zeile auch allein an die richtige Stelle kommt.
- **S14 vorn beim Einstieg über den Tipp** (mittel). `focusFirst` wirkte nicht, weil `splitRows` neu sortiert. Neu: Parameter `first` an `splitRows`/`ChangeList`. Das Signal steht direkt nach der Sicherheit (die nach dem Konzept immer zuerst kommt) und bleibt wie diese immer sichtbar. `focusFirst` ist entfernt.
- **`lastPlanChange`: Routine außerhalb des Plans blockierte den Tipp für immer** (mittel). Routinen-Anker zählen nur noch für Routinen im Wochenplan oder mit einer Einheit in den letzten 56 Tagen. Ohne Einheit mit dem neuen Stand gilt `templates.updated`; nur ohne dieses Feld bleibt „jetzt“.
- **Text „Dein Plan ist seit mindestens 8 Wochen unverändert“** (niedrig). Jetzt „Seit mindestens 8 Wochen ist keine Planänderung erkennbar.“ wie im Warum-Sheet. Dazu das späteste `updated` der eigenen aktiven Routinen als untere Schranke (`by: 'saved'`, Zeile „Zuletzt eine Routine gespeichert vor … Tagen“).
  - Abweichung vom Konzept (Abschnitt 3: „nicht `updated`“): Dort geht es um den Anker, ab dem die Daten zählen. Hier ist `updated` nur Schranke: Umbenennen oder Sortieren verzögert den Tipp höchstens um 8 Wochen, er kommt nie häufiger. Dafür sieht er Änderungen vor `plan_trace` und noch nicht trainierte.
- **Einleitung `?von=soll` ohne S14** (niedrig). „Dafür braucht es 4 Wochen mit Training“ nur noch, wenn wirklich weniger als 4 Wochen mit Einheit da sind (neu `planUpdate(...).trainedWeeks`). Sonst neutral: „Ein Vorschlag je Muskelgruppe steht gerade nicht an; meist fehlt eher Zeit, oder Einheiten fallen aus.“ Das passt auch, wenn S14 abgelehnt wurde.
- **Karte auf /plan „aus deinen Trainings“** (zwei Befunde, mittel/niedrig). Jetzt „n Vorschläge für deinen Plan“; S25, S1 und S2 entstehen auch ohne Einheit.
- **S25 ohne „je Seite“** (niedrig). `slotItems` liest es über `defaultTarget` des Planvorschlags. Der Titel endet dann auf „je Seite“, der Edit `add` schreibt „<Übung>: 8 je Seite.“ in den Hinweis des Blocks wie `sideNote` im Planvorschlag. Das geschieht nur einmal und nur, solange der Hinweis höchstens 300 Zeichen lang bleibt.
- **Verzweigung auf /plan** (niedrig). Mit eigener Kraft-Routine steht die Karte jetzt immer da, ohne Vorschläge als „Gerade keine Vorschläge“; so bleibt „Nichts zu ändern“ bzw. „Noch zu wenig Trainings“ erreichbar. Der Knopf heißt dann „Ganz neuen Plan vorschlagen“ wie im Leerzustand der Seite. Ohne Kraft-Routine bleibt „Plan vorschlagen“ der einzige Weg. Die frühere Entscheidung „Karte nur mit Vorschlägen“ ist damit zurückgenommen, denn das Konzept verlangt einen Einstieg mit Verzweigung.
- **S25-Titel „+ Hinzu“ über „… hinzu (2 × 30–45 s)“** (niedrig). Neu „Unterarmstütz (Plank): 2 × 30–45 s“ wie bei S15/S17. Die Dosis steht mit geschützten Leerzeichen und einem Wortverbinder nach dem Gedankenstrich, damit sie nicht umbricht.
- **`.planlink` mit `border-radius: 12px`** (niedrig). Jetzt `var(--btn-radius)` wie die Knöpfe. Ein Zeilenmuster für Links gibt es noch nicht: `SettingRow` ist ein Schalter, `.rlink` ist randlos in einer Liste.
- **„Nur online“ neben „Übernehmen nur mit Netz“** (niedrig). Der Knopf zeigt jetzt „Nur mit Netz“.

### Tests
- Unit: 546/546.
  - `planupdate.test.js` +4: S25 gegen den Ausgangsplan mit „Zusammen mit …“, jede Zeile allein übernehmbar; Ablehnen und „Nicht jetzt“ bringen den nächsten Kandidaten, die Rücken-Zeile nennt 0 Tage; „je Seite“ in Titel und Block-Hinweis (einmal, ≤ 300); `trainedWeeks`.
  - Angepasst: Quellen und „Danach“ der Zug-Zeile, Titel ohne „hinzu“.
  - `planupdateView.test.js`: `splitRows` mit `first` (S14 vor S4/S24/S5, alle S14 sichtbar) statt `focusFirst`.
  - `tips.test.js` +1: Routine außerhalb des Plans blockiert nicht; Speichern als untere Schranke, auch für eine geänderte, nicht trainierte Routine im Plan; Text vorsichtig.
- Build ok.
- E2E, betroffene Specs (`einstiege`, `suggest`, `planupdate`, `tips`, `coach`, `ui`, `sheets`): grün.
  - `einstiege.spec.js` +2: ohne Einheiten „1 Vorschlag für deinen Plan“; ohne Vorschläge „Gerade keine Vorschläge“ mit Weg zur Seite. Dazu „Ganz neuen Plan vorschlagen“, offline „Nur mit Netz“ und `?von=soll` mit Bonus-Ausdauer: S24 wählbar, die S14-Zeilen trotzdem zuerst und sichtbar.
  - `suggest.spec.js`: „Nur mit Netz“.
