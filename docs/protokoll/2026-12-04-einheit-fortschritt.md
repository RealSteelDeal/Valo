# 2026-12-04 · Einheit: Fortschritt, realistische Zeitschätzung, Pausen-Hinweise

Konzept: [`docs/konzepte/einheit-fortschritt.md`](../konzepte/einheit-fortschritt.md). Vorgezogen vor E1/E2 aus „Einfach & Onboarding“ („erledigt-Anzeige vorziehen“). Anlass sind drei Rückmeldungen aus dem Training: Der Fortschritt ist nicht zu sehen, die geschätzte Zeit ist zu kurz, und Pausen zwischen Sätzen, Übungen und Bereichen werden nicht angezeigt.

## Inhalt
- **Fortschritt (`web/src/lib/progress.js`, neu, rein):** `sessionProgress(steps, s, now)` gewichtet jeden Schritt nach geschätzter Arbeitszeit. Gezählt werden nur Arbeitssätze, Haken und die gelaufene Timer-Zeit. Weggelassene Blöcke fallen heraus, gekürzte Pläne zählen mit ihren Werten. Dazu `progressText` („8/24 Sätze“, ohne Kraft „40 %“).
- **Kopfzeile der Einheit:**
  - Segmentierter Balken (`role=progressbar`), ein Segment je Schritt, Breite nach Zeit. Fertige Segmente in `--success`, das aktuelle mit Rahmen in `--control-border`.
  - „x/y Sätze“ statt „Schritt n/m“.
  - Ein fertiger Schritt leuchtet einmal auf (700 ms, `--ease-out`, `scaleY`). Bei reduzierter Bewegung nicht.
- **Übergangs-Pausen (`steps.js`):**
  - Neu: `transitionSeconds`, `nextOpenStep`, `pauseLabel`, `TRANSITION_SEC` 60, `BLOCK_CHANGE_SEC` 90.
  - Nach dem letzten Satz bzw. Haken eines Schritts und nach einem frisch abgelaufenen Timer startet eine Pause zum nächsten offenen Schritt.
  - Das Panel zeigt „Geschafft: …“ und „Gleich: …“. Bei einer Satzpause zeigt es „Gleich: <Übung> · Satz n“.
  - „Weiter“ springt nach einer Übergangs-Pause zum nächsten Schritt.
  - Mitteilung „Weiter mit …“ wie jede Pause.
  - Die Zeile „Danach: <Schritt> · erst 90 s Pause“ steht unter dem Schritt. Die Plan-Zeile lautet „danach 75 s Pause“, ohne Umbruch.
  - Der Rückgängig-Hinweis steht über der gemessenen Höhe des Panels.
- **Übersicht:**
  - „· weggelassen“ an weggelassenen Schritten.
  - Anteilsbalken an angefangenen Schritten.
  - Zeilen „Pause · 75 s“ bzw. „Wechsel · 90 s“ zwischen den Schritten.
- **Zeitschätzung (`routine.js`):**
  - `setSeconds`, `runSeconds`, `blockSeconds(b, { tracking })`, `routineSeconds`, `trackingLookup`. Die Werte stehen im Konzept, Abschnitt 5.1, alle als (G) oder (F) markiert.
  - `estimateMinutes`: Cardio bleibt die reine Dauer.
  - `routineStats(r, exercises)` sowie `fromForm`/`saveRoutine` nehmen optional den Katalog für die Erfassungsart.
  - `budget.js` (`planSeconds` = `routineSeconds`, `cutPlan` mit `tracking`), `suggest.js` (`ctx.est`), `planupdate.js` (S7/S8/S9/S25 über `ctx.est`) und `planActions.js` rechnen damit.
  - Startseite „ca. X min“ über `planSeconds`. Editor-Kopfzeile und je Block „ca. X min“ (`BlockCard`, statt der Anzahl der Übungen).
- **`starterAB`:** 75 statt 60 min.
- **`tips.spec.js`:** Wochentag des Wochenplans über `weekdayIn()` (siehe Tests).
- **Doku:**
  - Konzept neu, Index `docs/konzepte/README.md`.
  - In `einfach-onboarding.md` sind E8 („Danach“-Zeile) und die Kopf-Dublette aus E1 als vorgezogen vermerkt.
  - CLAUDE.md: Struktur (`steps.js`, `progress.js`, `routine.js`, `budget.js`, BlockCard, Einheit, Tests) und Fachliches (Zeitbudget, „Ganzkörper A/B“, Planvorschlag).

## Entscheidungen (ohne Rückfrage, nach Empfehlung)
- **Gewichtung nach geschätzter Zeit statt nach Anzahl (G):** 20 min Zone 2 sind mehr Training als drei Haken. Der Zähler daneben bleibt bei den Sätzen, weil das die Zahl ist, die im Studio zählt.
- **„x/y Sätze“ statt „Schritt n/m“ im Kopf:** E1 nennt „Schritt n/m“ im Kopf eine Dublette zur Übersicht unten. Der Schrittzähler bleibt unten. Ohne Kraft zeigt der Kopf Prozent.
- **Kleiner Moment statt Feier (G):** Die App wird mit einer Hand bedient, der nächste Satz geht vor. Deshalb nur ein kurzes Aufleuchten des Segments und die bestehende Haptik, keine Konfetti und keine neuen Töne. Gamification und Animationen sind ein eigener Auftrag mit visuellen Vorschlägen.
- **Übergangsdauer 60 s im Block, mindestens 90 s zum nächsten Block (G):** Die Pause der Übung geht vor. Ohne Pause sind 60 s ein Gerätewechsel. Zwischen Blöcken kommen Weg, Einstellen und Trinken dazu. Die Schätzung rechnet dieselben Werte, damit „ca. X min“ und die Einheit zusammenpassen.
- **Kein automatisches Weiterblättern (G):** Nach der Übergangs-Pause bleibt die Ansicht stehen, „Weiter“ bzw. Wischen entscheiden. Ein Sprung ohne Berührung würde mitten im Eintragen stören, z. B. bei RIR oder Notiz.
- **Übergang nur für ein frisch abgelaufenes Timer-Ende:** Das ist dieselbe Regel wie für Ton und Haptik. Lief der Timer während Sperre oder Hintergrund ab, startet keine nachträgliche Pause.
- **Realistische Schätzung überall:** Zeitbudget, Planvorschlag, Plan aktualisieren, Startseite und Editor rechnen mit derselben Funktion.
  - Folge: Der Krafttag „Aufbau“ steht bei ca. 75 statt 61 min, sein Minimum bei „Wenig Zeit?“ bei ca. 53 min.
  - Der Planvorschlag kürzt bei 60 min auf 18 Sätze je Tag. Bei 45 min entfällt Zone 2 mit der bestehenden Warnung.
  - „Ganzkörper A/B“ rechnet mit 75 min, damit die Sätze der Tabelle 5.5 bleiben.
- **Cardio-`minutes` bleibt die reine Dauer:** Alte Clients und `zone2Minutes`/Soll lesen das Feld als Dauer. Der Wechsel steckt nur in der Schätzung.
- **Nicht aus gemessener Dauer lernen:** S7/S8 vergleichen gemessene Dauer und Schätzung, gelernt würde das zirkulär. Die Schätzung soll auf allen Geräten gleich und erklärbar sein. Als spätere Option ist im Konzept ein reiner Hinweis „Zuletzt brauchtest du ca. X min“ vermerkt.
- **Editor: „ca. X min“ statt Anzahl der Übungen:** Mit beidem wurde der Blockname bei 360 px auf zwei Buchstaben je Zeile gedrückt (Sichtprüfung). Die Anzahl steht in der Liste darunter.
- **E8 übernimmt die Pausen-Zeile nicht noch einmal:** Gebaut ist sie als „Gleich: …“ im Panel und „Danach: … · erst N Pause“ unter dem Schritt.

## Alte Clients
- Kein neues DB-Feld, keine Migration. `s.rest` hat optional `next`, `step` und `done`. Eine laufende Einheit eines älteren Stands mit `{ until, total }` zeigt das Panel ohne die neuen Zeilen, „Weiter“ beendet nur die Pause. Dafür gibt es einen neuen Test in `kompatibel.spec.js`.
- Gespeicherte `blocks[].minutes` ändern sich erst beim nächsten Speichern einer Routine. Cardio behält die reine Dauer. `data.js` (`totalMin`) ist wegen der Migrationsparität unverändert.
- Ältere Clients rechnen weiter mit ihrer alten Schätzung.

## Sichtprüfung
- **Sichtprüfung:** Vite-Vorschau auf Port 4279 mit gemockter API, bei 390 und 360 px, hell und dunkel. Geprüft wurden Startseite, Satzpause („Gleich: Beinpresse · Satz 2“), Übergang nach der Checkliste („Geschafft … Gleich: Beinpresse + Latzug“, Pause 1:30), Schritt mit „Danach“-Zeile, Übersicht mit Pausen- und Wechselzeilen und Routineneditor. Auf keiner Ansicht gibt es horizontalen Scroll. Die Screenshots liegen im Arbeitsverzeichnis der Sitzung (`shots-einheit-fortschritt/`).
- **Befunde der Sichtprüfung, behoben:**
  - Im Editor wurde der Blockname bei 360 px zerdrückt. Jetzt steht dort nur „ca. X min“.
  - „danach 60 s Pause“ brach zwischen Zahl und Einheit um. Jetzt steht ein geschütztes Leerzeichen dazwischen.
- **Reduzierte Bewegung:** Das Segment bekommt die Klasse `flash`, aber ohne Animation. Ein E2E-Test prüft `animationName: none`.

## Tests
- **Unit 604/604.** Neu ist `progress.test.js` mit 5 Tests. `steps.test.js` hat 3 neue Tests (Übergänge, nächster offener Schritt, Pausen-Text), `routine.test.js` einen neuen Test (Zeitschätzung).
- **Angepasst, nicht abgeschwächt** (neue Werte mit Begründung im Test):
  - `budget.test.js`: Standardvorlagen 75/62 min; „Wenig Zeit?“ 60 min statt 45 min; Minimum 53 min.
  - `routine.test.js`: gk 71/75 min; Kennzahlen; `starterAB` 75 min.
  - `suggest.test.js`: Beispiel 1 mit 75 min (Tabelle 5.5 unverändert) und neuer Fall „60 min gekürzt“; Beispiel 2 mit 60/75/90 min; Beispiel 3 mit 45 min ohne Zone 2; Rahmen aus der Routine 75 min. `planSeconds` rechnet dabei mit der Erfassungsart aus dem Katalog.
  - `planupdate.test.js`: S7-Schwelle bei Ziel = Schätzung (85 min nichts, 90 min Vorschlag); die anderen S7-Fälle mit 90 min, damit sie weiter etwas prüfen.
- **Build:** ok.
- **E2E (voller Lauf, Port 4179):** 260/262. Es gab zwei Fehlschläge:
  - `push.spec.js` „Aktivieren, Test senden, Ausschalten“ erwartet fest den Ursprung `127.0.0.1:4173`. In der CI ist er grün.
  - `tips.spec.js` „Startseite: Schulter-Tipp …“ schlug nur zwischen 23 und 24 Uhr UTC fehl, unabhängig von dieser Änderung (beim ersten vollen Lauf um 22:40 UTC war er grün). Der Test rechnete den Wochentag des Wochenplans mit `new Date().getDay()` in UTC, der Browser läuft in Europe/Vienna. Behoben mit `weekdayIn()` aus `tests/helpers/clock.js`, wie es CLAUDE.md für Specs mit `timezoneId` verlangt. `tips.spec.js` danach 4/4 (`--repeat-each 2`).
  - Neu ist `fortschritt.spec.js` mit 5 Tests: Kopfzeile und Übergang, Satzpause und „Danach“, Übersicht, reduzierte Bewegung, Schätzung im Editor. Dazu kommt ein neuer Test in `kompatibel.spec.js`.
  - Angepasst wurden Minutenwerte in `studio.spec.js` („Wenig Zeit?“ 60 statt 45 min, 75/58 bzw. 47 min), `session.spec.js` (Budget 60 min, damit die Vorbereitung eigenes Weglassen bleibt) und `suggest.spec.js` (je ca. 64 min, 18 Sätze).

## Prüfung
Nach dem ersten Commit liefen ein Code-Review und ein Design-Review (Sichtprüfung bei 390/360 px, hell und dunkel). Zusammen 10 Befunde: 4 aus dem Code-Review, 6 aus dem Design-Review. Jeder Befund wurde selbst nachvollzogen. Umgesetzt: 10, abgelehnt: 0. Zwei davon in einer etwas anderen Form als vorgeschlagen (siehe unten).

**Code-Review (4, alle umgesetzt)**
- **Abgehakter Timer läuft weiter (mittel):** Bestätigt. `toggleCheck` stoppte den Timer nicht, sein späteres Ende startete einen zweiten Übergang und ersetzte die Satzpause. Jetzt hält „Erledigt“ einen laufenden Timer an (wie `toggleSkip`). Das Ende eines Timers startet den Übergang nur, wenn er nicht abgehakt ist. Zusätzlich ersetzt ein Übergang eine laufende Pause nur, wenn der fertige Schritt der angezeigte ist, damit ein Timer im Hintergrund nie eine Satzpause überschreibt.
- **Übergang auch an schon erledigten Schritten (niedrig):** Bestätigt. Der Übergang startet jetzt nur beim Wechsel von offen zu erledigt (`was` vor der Änderung) und je Schritt einmal (Menge `celebrated`, nur in der Seite). Haken weg und wieder dran, „Erledigt“ an einem abgelaufenen Timer und Sätze über die geplante Zahl starten keine neue Pause. Nimmt „Rückgängig“ den letzten Satz zurück, startet ein erneut erfasster Satz den Übergang wieder.
- **„Danach“ und Übersicht nennen weggelassene Schritte (niedrig):** Bestätigt. „Danach“ nimmt jetzt dasselbe Ziel wie der Übergang (`nextOpenStep`). Die Übersicht zeigt die Pause bzw. den Wechsel zum nächsten nicht weggelassenen Schritt.
- **Tests fehlen (niedrig):** Neu in `fortschritt.spec.js`: Timer läuft mit der Uhr ab (`page.clock`); abgehakter Timer ersetzt später keine Satzpause; Haken weg und wieder dran lässt die Satzpause stehen; weggelassener Schritt in „Danach“ und Übersicht; Rückgängig-Hinweis in der Übersicht. Gegenprobe mit dem alten Stand der Seite: Die fünf neuen Einheit-Tests schlagen dort fehl.

**Design-Review (6, alle umgesetzt)**
- **Zwei Primärknöpfe während des Übergangs (mittel):** Der untere „Weiter“ ist während einer Übergangs-Pause nicht primär. Hauptaktion bleibt „Weiter“ im Panel. Er springt weiter nur einen Schritt, die Pause läuft weiter, so wie „Später“ während einer Satzpause.
- **Leere Segmente im hellen Modus unsichtbar (mittel):** Jedes Segment hat einen 1-px-Rahmen in `--control-border` (≥ 3 : 1 gegen `--background`), die Füllung deckt ihn. Das aktuelle Segment ist statt des Rahmens höher (10 statt 6 px). Es gibt keine neuen Farben. Neuer Test in `themeColor.test.js`.
- **„Danach“ doppelt zum Panel (niedrig), anders gelöst:** Die Zeile entfällt nur, solange das Panel denselben Schritt als „Gleich: …“ zeigt. Der Befund schlug vor, sie während jeder Übergangs-Pause auszublenden. Ist man während der Pause schon zum nächsten Schritt gewechselt, nennt „Danach“ aber den übernächsten. Das ist keine Dublette und hilft weiter (`ui.spec.js` prüft genau diesen Fall).
- **Blockangaben im Editor ergeben nicht die Kopfzeile (niedrig):** Neu ist `blockMinutesList` in `routine.js`: Minuten je Block inklusive Wechsel zum nächsten Block, nach dem letzten ohne. Gerundet wird nach dem größten Rest, damit die Summe genau „ca. X min“ der Kopfzeile ergibt. Cardio zeigt „ca. 12 min“ (10 min + Wechsel). Ohne Wechsel, also als letzter Block, zeigt es die Dauer ohne „ca.“. Die reine Dauer steht weiter in der Gerätezeile. Das gespeicherte `minutes` ist unverändert. Unit-Test (Summe = Gesamtschätzung), E2E-Test (Summe 75).
- **Rückgängig-Hinweis verdeckt „Training beenden“ (niedrig):** Bei offener Übersicht steht der Hinweis über den Knöpfen des Sheets. Der Abstand kommt aus der gemessenen Höhe der Knopfgruppe plus Innenabstand. Das Pausen-Panel hebt ihn dann nicht.
- **Pausenzeilen als eigene Listeneinträge (niedrig), anders gelöst:** Die Zeile steht im `<li>` des Schritts davor, so hat die Liste wieder je Schritt einen Eintrag (7 statt 13). Sie bleibt für Screenreader lesbar statt `aria-hidden`, weil sie zum Schritt gehört.

## Tests nach der Prüfung
- **Unit 606/606.** Neu: `routine.test.js` (`blockMinutesList`) und `themeColor.test.js` (Rahmen der Segmente).
- **Build:** ok.
- **E2E (Port 4179), nur die geänderten Bereiche:** `fortschritt`, `session`, `studio`, `kompatibel`, `cardio-flex`, `cardio-alt`, `hr`, `sheets`, `ui`, `typografie`, `routine`, `ganzkoerper`, `kennzahlen`, `push`. Ergebnis 144/145.
  - Einziger Fehlschlag: `push.spec.js` „Aktivieren, Test senden, Ausschalten“. Er erwartet fest den Ursprung `127.0.0.1:4173`; in der CI ist er grün.
  - Nach der letzten Änderung an der „Danach“-Zeile liefen `ui` und `fortschritt` noch einmal: 48/48.
  - `fortschritt.spec.js` hat jetzt 10 Tests (vorher 5).
  - Den vollen Lauf macht die CI.

## Offen
Keine.
