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
