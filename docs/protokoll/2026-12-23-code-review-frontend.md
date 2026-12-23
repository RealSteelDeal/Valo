# Code-Review Frontend, Umsetzung (23. 12. 2026)

Auftrag Lukas 23. 12. 2026: kompletter Code-Review. Der Teil Frontend (`web/`) ergab 172 Funde (5 P1, 48 P2, 119 P3) aus neun Prüfern je Bereich und einer Gegenprüfung ganzer Abläufe; Belege je Fund in den Projektdateien `code-review-2026-12-23/frontend/`. Lukas wählte per Karte „B sofort, dann A und E“.

## Paket B: Jahreswechsel

- **TEST-01 (P1):** `loadRefReview.js` ließ das Jahr weg, wenn es das laufende ist, und las dafür die echte Uhr; `loadRefReview.test.js` erwartete „14.12.“. Ab 1. 1. 2027 wäre der Job `test` rot gewesen, damit kein Image und kein Ausrollen. `reviewRows(entries, key, before, now)` nimmt die Uhr als Parameter, der Test gibt sie mit und prüft auch das Folgejahr („14.12.2026“). `altdaten.spec.js` hält die Uhr des Browsers im Jahr der Testdaten fest.
- **LOG2-01 (P2):** Monatsaufgaben „Anstrengung“ und „Reserve“ nahmen das Ziel aus den Wochen des Monats (ISO, Donnerstag), zählten aber nur Einheiten des Kalendermonats. Bei der Umsetzung zeigte sich dasselbe für „Kraft“ und „Ausdauer“: Die fünfte Dezember-Woche endet am 3. 1., die Zeile sprang aber am 1. 1. auf Januar. **Festlegung (G), Revision von „je Kalendermonat“:** Die Aufgabe gehört zu den Wochen, deren Donnerstag im Monat liegt (`taskMonth`); Wahl, Zeile, Ziel und Zählung nutzen dieses Raster. Folge: Vom 1. bis 3. 1. 2027 steht noch „Monatsaufgabe Dezember“, am 30. 11. schon „Dezember“.
- **TEST-09 (P3):** Der Zeittest in `plates.test.js` (20 ms) scheiterte unter Last in 4 von 12 Läufen; Grenze 250 ms.
- **LOG2-15 (P3), nicht geändert:** „Dein Jahr“ zählt Einheiten nach Kalenderjahr und Wochen nach ISO-Jahr (gewollt laut Test). Bleibt im Backlog.

Folgenprüfung: `grep` nach `new Date().getFullYear()` in `web/src/lib` und den Seiten: weitere Stellen (`summary.js`, `quick.js`, `tips.js`) bekommen die Uhr schon als Parameter; `koerper/+page.svelte` und `einheiten/bearbeiten/+page.svelte` lesen die echte Uhr nur für die Anzeige, ihre Specs prüfen ohne Jahr. `monthKey(now)` als Monat der Aufgabe: keine weiteren Fundstellen außerhalb von `monthTask.js` (Aufrufer nutzen `monthRow`, `chooseTask`, `monthCelebration`).

iOS: gleicher Build, kein natives Gegenstück.

## Paket A: Nichts geht verloren

- **SYNC-01 (P1):** Die Outbox merkte sich die unsichere Stelle erst im `catch`. Starb die Seite während der Anfrage (iOS beendet den Tab), lief beim nächsten Start derselbe Satz noch einmal. `created()` speichert `unsure` jetzt vor dem Senden; der nächste Versuch zählt am Server nach.
- **SYNC-02 (P1):** Sätze, deren Übung der Katalog im Speicher nicht kannte, fielen ohne Meldung weg, der Eintrag galt als hochgeladen. Jetzt holt der Upload den Katalog einmal frisch; bleibt die Übung unbekannt, steht der Eintrag mit Fehler in der Liste, die folgenden laufen weiter.
- **SYNC-03 (P2):** Zwei Tabs luden dieselbe Outbox gleichzeitig hoch. `flush()` läuft über `navigator.locks` (`ifAvailable`); ohne Web Locks wie bisher.
- **GEGEN-01 (P1), GEGEN-04 (P2):** Die Startseite rief `loadLastValues()` vor dem Hochladen: Der Serverstand ohne die eben gespeicherte Einheit überschrieb „Letztes Mal“. `overlayLocal` legt wartende und gerade hochgeladene Einheiten darüber. Kommt die Abfrage abgeschnitten zurück, bleiben die Werte seltener Übungen stehen.
- **SYNC-04 / GEGEN-02 (P2):** Ein vorgemerktes Löschen ging beim Abmelden verloren, der Eintrag stand nach dem Anmelden wieder da. `uploadAll` führt Löschen zuerst aus, „Trotzdem abmelden?“ nennt, was davon noch aussteht („n gelöschte Einträge, die am Server noch stehen“, T4).
- **EINHEIT-01 (P1):** Nach dem Speichern eines neuen Satzes im Bearbeiten kannte der gemerkte Stand seine Server-ID nicht; das zweite Speichern schickte ein Löschen ohne ID und der ganze Batch scheiterte. `buildChanges` rechnet nur mit Einträgen mit ID, und die Seite rechnet nach einem Create gegen den Stand am Server (neue Sätze werden in einem Schritt ersetzt, nichts doppelt).
- **SYNC-08 (P2):** „Bitte prüfen“ an einem Satz überlebt das Bearbeiten einer wartenden Einheit, bis sein Wert geändert wird.
- **EINHEIT-02 / SYNC-07 (P2):** Alles, was nach dem Ablegen in der Outbox rechnet (Bestwerte, Meilensteine, Verlauf aus dem Speicher), steht in einem eigenen `try`: Scheitert es, zeigt die Zusammenfassung die Kerndaten statt „Nicht gespeichert“. Das Lesen des Verlaufs liegt jetzt hinter dem Ablegen (vorher hätte ein beschädigter `tl-stats` das Speichern ganz verhindert). Ein zweiter Tipp nutzt dieselbe `client_id` und ersetzt den wartenden Eintrag.
- **EINHEIT-03 (P2):** Die Zusammenfassung kommt aus dem Rückgabewert von `saveSummary`, nicht aus dem Speicher.
- **EINHEIT-04 (P2):** `samplesWithin` (3 s, (G)) statt `samples()` beim Speichern.
- **SYNC-09 (P3):** Zurück im Vordergrund laufen auch Kontofelder und Löschen (höchstens einmal je Minute, mit dem Auffrischen der Anmeldung); ein endgültig abgelehntes Löschen kommt zurück in die Listen.
- **Nicht umgesetzt, bleibt im Backlog:** SYNC-06 (voller Speicher bei Kontofeldern, laufender Einheit und Abgleich-Stand meldet weiter nichts; braucht eine Meldung in der Einheit und damit eine Gestaltungsentscheidung). Die `client_id` aus `s.sid` (Vorschlag aus EINHEIT-02) habe ich nicht übernommen: Zwei Geräte ohne Netz hätten dann dieselbe Kennung, die zweite Einheit fiele still weg; das ändert die Festlegung aus `einheit-geraete.md` Abschnitt 5 und gehört zu Paket C.

Gegenprüfung (unabhängig, nur der Diff und die Regeln): kein P1. Eingearbeitet: `enqueue` legt nichts mehr an, wenn die `client_id` schon ganz hochgeladen ist (sonst alle Sätze doppelt in derselben Einheit); `buildChanges` legt einen am Server inzwischen gelöschten Satz neu an, statt zu werfen; bei gleichem Beginn gilt für schon Hochgeladenes der Stand des Servers; nur das Abmelden erzwingt Löschen innerhalb der 5 s Rückgängig (`uploadAll({ leaving: true })`), Export und Passwort ändern nicht; lehnt der Browser die Sperre ab, lädt der Tab wie ohne Web Locks. Offen im Backlog: Markierung „Bitte prüfen“ am Server beim Bearbeiten (`buildChanges` sendet `unsure` nicht), Hinweis bei abgelehntem Löschen, Text und Katalog-Abruf beim Eintrag mit unbekannter Übung, Hinweis, wenn der Puls wegen des Zeitlimits fehlt.

Folgenprüfung: `devicePending` hat drei Verbraucher (`LogoutSheet`, `PasswordSheet`, `DeleteAccountSheet` über `hasPending`), alle drei kennen `deletes`; `registerPrecheck`/`decideAuth` zählen es über `hasPending` mit. `saveSummary` hat einen Aufrufer, `readSummary` in der Einheit keinen mehr. `hrm.samples()` ohne Zeitlimit bleibt an zwei Stellen ohne Sperre (`endTraining`, nach dem Neuladen), dort fehlt bei einem Hänger höchstens die Puls-Zusammenfassung. `structuredClone(f)` als neuer Stand nach dem Speichern: nur im Bearbeiten. Muster „erst im `catch` merken“: `activityOutbox.js` und die Foto-Warteschlange nutzen eine eindeutige `client_id` am Server, keine weiteren Fundstellen. `einfach.test.js` prüft die Zeile im Layout und wurde nachgezogen.

iOS: gleicher Build. Web Locks gibt es in WKWebView ab iOS 15.4; die App hat dort ohnehin nur eine Instanz. Das Zeitlimit beim Puls zielt auf das native Plugin, am Gerät zu prüfen (Backlog iOS-Phase).

## Paket E: Rechenfehler

- **LOG1-01 (P2):** Der Steigerungsvorschlag rechnete ohne eigenen Schritt immer im 2,5-kg-Raster, Stepper und Rückstufung dagegen mit dem Standard der Übung. Kurzhantel 20 kg: „Erst mehr Wdh“ statt 22 kg; 30 kg: Vorschlag 32,5 kg, die der Stepper nicht anfährt. `loadStep`/`nextLoad` bekommen den Standard (`def`), ebenso der Tipp „Leistung fällt“ (`tips.js`).
- **LOG1-02 (P2):** Bei Gegengewicht galt 0 kg nie als Bestwert und nie als Vergleich. Der erste Klimmzug ohne Unterstützung bekam keinen Pokal; nach 0 kg galt 8 kg als „Bestwert“. `best` nimmt bei Gegengewicht alle Sätze, `repRecords` lässt dort 0 kg zu.
- **GEGEN-05 (P3):** Die kcal der Zusammenfassung rechnen mit denselben Eingaben wie Verlauf und Apple Health (gespeicherte Art, Vorbereitungs-Haken).
- **BAUST-01 (P2):** `countUp` ersetzte den Textknoten von Svelte; die Wochenzeile auf Start blieb nach dem Zählen auf dem alten Wert stehen, bis die Seite neu eingehängt wurde. Der Knoten wird jetzt nur umgehängt.
- **BAUST-07 (P3):** `NumStepper` liest streng („12abc“ ist keine Zahl). Mit `clamp` (Leergewicht im GearSheet, eigene Zeit im BudgetSheet) wird Getipptes begrenzt und zurückgeschrieben. „Satz ändern“ bleibt bei L-V19: Der Wert bleibt stehen, der Fehler nennt Feld und Bereich (der erste Wurf begrenzte überall und brach `edit.spec.js:93`).
- **LOG2-02 (P3):** „Zuletzt genutzt“ sortiert nach Zeit. **LOG2-04 (P3):** Feiertags-Vorschlag nie auf einen vergangenen Tag. **LOG2-07 (P3):** leere Einheiten zählen in „Plan aktualisieren“ (Kraft-Soll je Woche) und im Tipp „Weniger Sätze“ nicht mehr. **LOG2-08 (P3):** „Sitzen unterbrechen“ kennt verschobene Termine.
- **LOG1-08 (P3):** Gemessener Höchstpuls nur bis 230 ((G), wie die Grenze der eigenen HFmax im Profil); ein früher gemerkter höherer Wert gilt nicht mehr. **LOG1-09 (P3):** Ruhepuls wertet kein Fenster mit weniger als 20 s Messzeit ((G)).
- **Nicht umgesetzt:** Steigerung bei Gegengewicht von 2,5 kg auf „ohne Unterstützung“ (Nebenfund zu LOG1-02, braucht einen eigenen Hinweistext); Pausentage im Tipp „Sitzen unterbrechen“; `Stepper.svelte` (Formulare mit eigener Prüfung). Stehen im Backlog.

Folgenprüfung: `loadStep(` ohne `def`: nur noch dort, wo die Seite vorher selbst zwischen eigenem Schritt und Standard unterscheidet (`einheit`, `bearbeiten`, `GearSheet`). `e.kind === 'kraft'` als Zählung: `planupdate.js:436` zählt Ausdauer-Minuten (leere Einheit = 0 min, keine Wirkung); übrige Zähler nutzen `countsFor`. `planForDay`: nur noch im Onboarding (dort gibt es keine Verschiebung). `countUp`-Aufrufer: Start (2), `MonthStatsCard`, `SessionSummary`, alle mit einzelnem Textknoten bzw. festem Wert. `NumStepper`: 6 Verwendungen, 2 mit `clamp`.

iOS: gleicher Build, kein natives Gegenstück.
