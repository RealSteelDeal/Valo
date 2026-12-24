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

## Paket C: Zwei Geräte

Auftrag Lukas 23. 12. 2026: „den kompletten App-Code nachziehen und die Empfehlungen auch bauen“. Paket C ist das erste der übrigen Pakete.

- **SYNC-05 (P2):** Ein offline geändertes Kontofeld ohne eigenes Zusammenführen überschrieb beim nächsten Abgleich den neueren Stand eines anderen Geräts als Ganzes (Schritt einer Übung am iPhone geändert, am iPad ohne Netz ein anderer: einer von beiden war weg). `mergeKeys` führt Objekt-Felder je oberstem Schlüssel gegen den zuletzt gemeinsamen Stand zusammen; haben beide denselben Schlüssel geändert, gilt dieses Gerät ((G), wie bisher für das ganze Feld). Gilt für `load_steps`, `ex_notes`, `plan_remind`, `onboarding`, `coach`, `profile`, `weigh_remind` und `plates` (dort `ex` je Übung). Listen (`goal_log`) und Einzelwerte (`remind_lead`) bleiben, wie sie sind.
- **SYNC-10 (P2):** Die laufende Einheit fragte „Auf zwei Geräten geändert“, sobald zwei Geräte verschiedene Ausdauer-Teile im Abschluss ausfüllten oder je einen Teil hinzufügten. `fin.parts` wird je Teil zusammengeführt, `extra` als Menge. Fügen beide Geräte ohne Netz je ein Gerät hinzu, vergeben sie heute dieselbe ID; dieser Fall fragt weiter (Backlog).
- **GEGEN-03 (P2):** Eine Einwilligung mit einer Kennung, die dieser App-Stand nicht kennt (künftig `a3`), galt als „keine“; das Gerät hielt dann alles an. Kennungen nach dem Muster der Art gelten jetzt als Einwilligung dieser Art. Für die schon verteilte iPhone-App hilft das erst mit dem nächsten Build (iOS-Phase).
- **GEGEN-06 (P2):** Die Zeitzone des Kontos stand nur beim Speichern der Mitteilungen. Nach einer Reise kamen Erinnerungen zur alten Ortszeit. Sie folgt jetzt dem Gerät (Start und zurück im Vordergrund, jeweils nach dem Auffrischen der Anmeldung); die iPhone-App plant lokale Mitteilungen neu, wenn sich die Zeitverschiebung geändert hat.
- **SEITEN-03/04/05 (P2):** Routineneditor: Speichern fragt, wenn die Routine anderswo geändert wurde; Eingaben während des Speicherns bleiben; scheitert das Nachladen nach dem Speichern, steht nicht mehr der alte Stand im Formular.
- **SEITEN-06 (P2):** Ein Schalter der Mitteilungen, kurz vor dem Verlassen der Einstellungen umgelegt, wurde nicht gespeichert (500 ms Wartezeit, beim Verlassen verworfen). Jetzt sofort, auch wenn die App in den Hintergrund geht.
- **SEITEN-07 (P2):** Trainingsprofil und Onboarding speicherten das ganze Formular vom Stand beim Öffnen. Ein neuerer Stand fließt jetzt ins offene Formular; hier geänderte Antworten bleiben.
- **SEITEN-08 (P3):** „Deine neue Woche“ holt beim Öffnen den Kontostand, bevor „Woche festlegen“ alle Einstellungen der Mitteilungen schreibt.
- **Bundle:** Erstaufruf 415 → 420 kB (gemessen 415,4, `main` 414,7): Zusammenführen und Zeitzone laufen im Erstaufruf.
- **Nicht umgesetzt:** Einschränkungen im Trainingsprofil je Kennung vereinigen (Vorschlag aus SYNC-05): Die Liste bleibt ein Schlüssel, bei Änderungen auf beiden Geräten gilt dieses Gerät. Ein Vereinigen brächte eine gelöschte Einschränkung zurück oder legte eine an, die auf diesem Gerät niemand eingetragen hat; das widerspricht „Einschränkungen nur mit eigener Handlung“. `client_id` aus der laufenden Einheit (zwei Geräte ohne Netz speichern dieselbe Einheit doppelt) ändert die Festlegung „zwei Geräte ohne Netz = zwei Einheiten“ aus `einheit-geraete.md` und bleibt Lukas' Entscheidung. Schalter und Plan der Mitteilungen getrennt speichern (SEITEN-08, langfristig) braucht das Backend.

Gegenprüfung (unabhängig, ohne Kenntnis des ersten Durchgangs): kein P1, 5 P2, 4 P3. Behoben: (1) ein entfernter Zusatzteil fiel still weg, obwohl das andere Gerät ihn schon lief (jetzt zählen auch Timer, Haken, Dauer, Eingaben); (2) der Grabstein `cleared` von „Trainingsprofil löschen“ überlebte das Zusammenführen, eine danach eingetragene Einschränkung wirkte nicht (`mergeCoach` nimmt ihn weg, wenn hier danach gespeichert wurde); (3) leere Antworten (`null`, `''`) galten gegen einen fehlenden Schlüssel als Änderung und löschten Werte des anderen Geräts, `prefs` und `days` des Trainingsprofils werden eine Ebene tiefer zusammengeführt; (4) zwei Geräte in verschiedenen Zeitzonen hätten abwechselnd ihre Zone geschrieben: geschrieben wird nur, wenn dieses Gerät selbst gewechselt hat (`tl-zone`, Gerätedaten, in `storageInfo.js`); (5) die Konfliktfrage im Editor kam auch nach bloßem Umsortieren (jetzt nur bei anderem Namen, anderer Art oder anderen Blöcken); (6) `cacheTemplate` legt ohne Cache nichts an; (7) Speichern beim Verlassen mit `keepalive`. Offen bleiben (Backlog): Beide Geräte vergeben ohne Netz dieselbe ID für ein hinzugefügtes Gerät (`nextExtraId`), dann fragt die App weiter; „Deine neue Woche“ übernimmt den frischen Stand nicht, wenn vor der Antwort schon etwas geändert wurde; nach „Meinen Stand speichern“ in eine anderswo archivierte Routine fehlt ein Hinweis.

Folgenprüfung: `userField(` ohne `merge`: nur noch `goal_log` (Liste), `remind_lead` (Zahl) und Felder mit eigenem Zusammenführen (`tips`, `body_log`, `body_more`, `progress`, `break_notes`). `saveNotify(`: 6 Aufrufer, alle lesen `readNotify()` unmittelbar davor; frisch ist der Stand nach `refreshAuthOrLeave` auf /plan, /plan/aktualisieren, /einstellungen und jetzt /plan/woche, das Onboarding schreibt nur beim Anlegen. Wartezeiten vor dem Speichern (`setTimeout` mit Speichern) in Seiten: nur die zwei in /einstellungen. `onclick={save}` im Editor auf `() => save()` umgestellt (sonst gälte das Klick-Ereignis als „trotzdem speichern“). `einfach.test.js` prüft die geänderte Zeile im Layout.

iOS: gleicher Build. `syncNotifyZone` schreibt nur am Konto; die lokalen Mitteilungen der iPhone-App rechnen ohnehin in Ortszeit und planen jetzt nach einem Zonenwechsel neu. Kein natives Gegenstück nötig.

## Paket D: Update und Service Worker

- **SW-01 (P2):** Mit Service Worker öffnete ein Link auf eine Datei („Lizenztext“ unter Bildnachweise, ein Bild in neuem Tab) die Start-Seite der App. Navigationen auf Dateien des Stands oder mit Dateiendung gehen jetzt wie andere Dateien an Cache bzw. Netz (`isFilePath`).
- **SW-02 (P2):** Das automatische Neuladen lief unter dem alten Service Worker, der wieder die alte Start-Seite lieferte; danach sperrte die 5-Minuten-Grenze. Vor dem Neuladen holt die App den neuen Service Worker und wartet auf seine Übernahme (`swFresh`, höchstens 10 s (G); beim Knopf „Neue Version“ 3 s). Hält nur ein laufender Schreibzugriff das Neuladen auf, versucht es das Layout nach 1,5 s noch einmal; `update.spec.js` rechnet damit.
- **SW-03 (P2):** Ein gescheitertes Nachladen außerhalb eines Seitenwechsels (Sheet „Einheit starten“, `depth.js`) blieb stumm. `vite:preloadError` stößt jetzt die Versionsprüfung an; neu geladen wird nur über den üblichen Weg, also nie mitten in einer Eingabe. „Einheit starten“ zeigt einen Hinweis.
- **SW-06 (P2):** Hatte der Browser das Web-Push-Abo verworfen, schaltete die App das Gerät still ab. Mit bestehender Erlaubnis abonniert sie neu.
- **SW-07 (P3):** Ein voller oder gesperrter Bilder-Cache kostete das Bild. **SW-12 (P3):** `/registrieren` ist vor dem automatischen Neuladen geschützt. **SW-14 (P3):** Wartende Push-Aufträge gehen auch beim Start hinaus, nicht nur beim Ereignis „online“.
- **Nicht umgesetzt, SW-15 (P3):** Fehlerseite „Ohne Netz nicht verfügbar“ trotz Netz. `navigator.onLine` meldet im Funkloch des Studios oft „online“; „Failed to fetch“ heißt dort wirklich kein Netz, der Text stimmt dann. Den Fall „neue Version“ fängt seit SW-03 das Neuladen ab. Eine eigene Art brächte im häufigeren Fall den falschen Text.
- **Offen (Backlog):** Markierung im Teaser „Mitteilungen“, wenn das Neu-Abonnieren scheitert; `pushsubscriptionchange` im Service Worker; Test mit zwei echten Ständen für SW-02 (in `offline-sw.spec.js` gibt es nur einen Build).

Gegenprüfung (unabhängig): kein P1, 5 P2, 4 P3. Behoben: (1) der erste Wurf lud bei `vite:preloadError` sofort neu, ohne die Schutzregeln (laufende Einheit, ungespeicherte Eingaben) und im Funkloch ohne Service Worker in die Fehlerseite des Browsers: jetzt nur Versionsprüfung; (2) kam der neue Service Worker nicht rechtzeitig (`late`) oder scheiterte seine Installation (`failed`, wird jetzt über `statechange` erkannt), lud die App trotzdem neu und setzte die Sperre: jetzt gilt die Version erst als bereit, wenn `swFresh` „none“, „current“ oder „taken“ meldet (`swReady`), sonst prüft die nächste Runde wieder; das gilt auch für die volle Navigation beim nächsten Link, die deshalb kein eigenes Warten mehr braucht; (3) der Lizenztext unter `/media/` und `/fotos/` wäre für immer im Bilder-Cache geblieben: geöffnete Dateien gehen am Bilder-Cache vorbei; (4) Neu-Abonnieren meldet das Gerät nur ab, wenn die Erlaubnis fehlt oder der Server ablehnt, nicht bei fehlendem Netz. Offen: Tests für die Verdrahtung im Layout und für `refreshPush` (brauchen einen Service Worker im Test).

Folgenprüfung: `location.reload()` wegen einer neuen Version: Layout (über `appUpdater`) und die volle Navigation im Layout erst mit `swReady`, der Knopf im `AppBanner` wartet selbst bis zu 3 s auf `swFresh`; die übrigen Aufrufe (Fehlerseite, Kontowechsel) laden nicht wegen einer Version. Dynamische `import()` in Seiten und Komponenten laufen alle über Vite und damit über `vite:preloadError`. Cache-Zugriffe im Service Worker: `cachedResponse` wirft bei gesperrtem Cache weiter (dann antwortet der Browser mit dem Netzfehler; unverändert, selten).

iOS: Die iPhone-App hat keinen Service Worker und lädt nie wegen einer Version neu (`native`); `swFresh` meldet dort „none“. Web Push gibt es dort nicht. Kein natives Gegenstück.

## Paket F: Verschlüsselung und Fotos

Auftrag Lukas 23. 12. 2026 („kompletten App-Code nachziehen“). Acht Funde: BAUST-04, BAUST-05, KRYPT-01 bis -05, KRYPT-09.

| Fund | Was | Lösung |
| --- | --- | --- |
| KRYPT-01 | „Verschlüsselte Angaben zurücksetzen“ löschte erst die Fotos; scheiterte danach das Update, meldete die App „nichts geändert“ | eigener Fehler `photos_gone` mit Text, was schon gelöscht ist und dass ein zweiter Tipp reicht |
| KRYPT-02 | Fotos zeigten „nicht mehr lesbar, nur noch löschen“, obwohl nur der Stand der Verschlüsselung auf dem Gerät alt war | Fotos-Seite holt den Stand (`refreshVaultStatus`) und zeigt bis dahin „gesperrt“ (`vaultFresh`); auch beim Zurückkehren in den Vordergrund |
| KRYPT-03 | Stockfotos: Menge der Anfragen war gleich, die Reihenfolge und `loading="lazy"` verrieten das Geschlecht trotzdem | Aktion `photoSrc` (stockPhotos.js): erst alle Varianten in fester (sortierter) Reihenfolge, dann das sichtbare Foto; Heute-Karte, `PhotoBackdrop`, Routinenliste; kein `lazy` mehr |
| KRYPT-04 | Abmelden zählte wartende Fotos als 0, wenn sich die Warteschlange nicht lesen ließ | `pendingPhotoCountOrNull`, `devicePending().photosUnknown`; Abmelden und Passwort ändern fragen mit „vielleicht Fortschrittsfotos (ließ sich gerade nicht prüfen)“ |
| KRYPT-05 | „Passphrase ändern“ und „Neuer Code“ tauschen den Datenschlüssel nicht | ehrlich benannt: Konzept `freunde-e2e.md` 7.7 und ein Satz in beiden Abläufen mit dem Weg zu „Schlüssel neu erzeugen“ |
| KRYPT-09 | „Schlüssel neu erzeugen“: Scheiterte das Umpacken, war ein Foto eines anderen Geräts aus dem Zwischenfenster endgültig unlesbar | alter Schlüssel bleibt als eigener Eintrag `<uid>:old` in `tl-vault` (nicht extrahierbar), `retryPhotoRewrap` holt nach; auch der Wiederholungsweg packt um |
| BAUST-04 | Teilen-Sheets gaben kurz das alte Bild hinaus, während das neue entstand | `file = null`, bis das neue Bild steht |
| BAUST-05 | `safeSvg` ließ `"onload=` ohne Leerzeichen und CSS-Verweise nach außen durch | Regex erweitert (`url(` außer `#`, `@import`, `image-set(`, Zeichen-Verweise `&#`, Backslash) |

**Gegenprüfung** (unabhängiger Prüfer, nur der Diff): kein P1, 2 P2, 5 P3. Behoben: rettbares Foto sah während des Nachholens verloren aus (Seite wartet auf `retryPhotoRewrap`, zeigt „gesperrt“, solange `<uid>:old` liegt, lädt danach neu); `vaultFresh` blieb in der iOS-Web-App hängen (jetzt auch bei „sichtbar“); `safeSvg` mit Zeichen-Verweisen, CSS-Escapes und `image-set`; fehlende Tests für `photoGroup`/`photoSrc`. Offen im BACKLOG: Teilen-Sheet ohne Hinweis, wenn das Bild nicht entsteht; `<uid>:old` bei gesperrtem Gerät bzw. zweitem gescheiterten Neu-Erzeugen; eigener Text „wird geprüft“ statt „gesperrt“.

**Folgenprüfung:** Weitere Stellen mit `src` aus `heroPhoto`/`routinePhoto`: keine (Anmelden, Willkommen, Verlauf nutzen feste Fotos über `placePhoto`). Weitere Aufrufer von `pendingPhotoCount` beim Verlassen des Geräts: nur `accountApi.js`. `safeSvg` gegen alle 281 SVGs (270 Übungsbilder, 11 eigene): keins abgelehnt. `tl-vault` steht schon in `storageInfo.js` (Kontodaten, Abmelden und Zurücksetzen löschen auch `<uid>:old`), kein neuer Schlüssel. `photos.test.js` prüfte den alten Quelltext von `accountApi.js`: nachgezogen.

**Prüfung:** Unit 1745/1745, Lint und svelte-check ohne Meldung, Build im Budget (Zahlen im PR), Playwright (Chromium) stockfotos, fotos, sicherheit, konto, share.

iOS: gleicher Build in der WKWebView, keine nativen Änderungen. `new Image()` und IndexedDB für den zweiten Schlüssel-Eintrag gibt es dort; ohne IndexedDB bleibt der alte Schlüssel nur bis zum Neuladen (wie der Hauptschlüssel).

## Paket G: Tests ehrlich

Auftrag Lukas 23. 12. 2026 („kompletten App-Code nachziehen“). Acht Funde: SYNC-15, TEST-02 bis -06, TEST-08, TEST-10. Nur Tests, Testhelfer und ein Smoke-Schritt der CI; kein App-Code.

| Fund | Was | Lösung |
| --- | --- | --- |
| TEST-02 | Testdaten liefen ohne die Migrationen `routine_names` und `cardio_five`: Tests prüften „Ganzkörper · Krafttag“ und 28 min, am Server stehen „Ganzkörper · Kraft“ und 30 min | beide in `FILES` (`seed.js`), Erwartungen in Unit- und E2E-Tests nachgezogen; `seedComplete.test.js` vergleicht die Testdaten mit allen Migrationen; `loadSeed({ before })` für Tests, die eine Migration selbst ausführen; Smoke-Test im Image prüft Namen und Minuten der Vorlagen |
| TEST-03 | Mock lieferte bei Listen immer alles: Filter, Sortierung und Seiten blieben ungeprüft (gilt für Einheiten, Sätze, Ausdauer-Teile; Übungen, Vorlagen, Aktivitäten und Fotos haben eigene Wege) | `pbFilter.js` (Vergleiche, `&&`, `||`, Klammern, Punkt-Pfade über Beziehungen), `sort`, `page`/`perPage`; ein Filter, den der Nachbau nicht versteht, gibt 400 (`db.badFilters`); `sessions.client_id` eindeutig |
| TEST-04 | weitere Abweichungen Mock ≠ Server | unbekanntes Feld beim Schreiben lässt den Test scheitern (Feldliste aus den Migrationen, `schema.js`, `db.unknownFields`); Batch als Transaktion (unbekannte ID 404, doppelte `client_id`); Schreiben über Records, Batch und Push nur mit gültiger Anmeldung |
| TEST-05 | `userFieldSecret.test.js` lief ohne eine ausgeführte Prüfung durch | erst synchronisieren, dann `updates().length > 0` als Vorbedingung |
| TEST-06 | Vertrag Client ↔ Server ungeprüft | Stufe 1: `schemaContract.test.js` prüft Collections, Kontofelder (mit `enc_*` bei geheimen), `fields:` und `sort:` des Clients gegen das Schema aus den Migrationen. Stufe 2 (Client gegen den echten Go-Server) im Backlog |
| TEST-08, SYNC-15 | `liveSync.svelte.js` und `live.svelte.js` ohne Unit-Test | `svelteModule.js` übersetzt `.svelte.js` mit `svelte/compiler` für Node; `liveState.test.js` (6) und `liveSync.test.js` (13: Hochladen, Übernehmen, Zusammenführen bei 409, ohne Netz, 413, Ende hier und woanders, verlorene Antwort, Kontowechsel) |
| TEST-10 | Regel „Gesundheitsdaten nie in Mitteilungen“ nur am Quelltext geprüft | `importGraph.test.js`: von `push.js`/`localNotify.js` aus sind `coach.js`, `body.js`, `profile.js` nur über drei begründete Wege erreichbar, von `notifyText.js` und `health.js` gar nicht |

**Was der strengere Mock gefunden hat:** Im App-Code nichts: Kein Schreibzugriff sendet ein Feld, das es im Schema nicht gibt, kein Filter und keine Sortierung nennt ein unbekanntes Feld, kein Test schrieb ohne Anmeldung (830 von 830 mit den neuen Prüfungen). Gefunden hat der Umbau zwei Dinge in den Tests: 12 Erwartungen hingen am alten Stand der Testdaten, und „Vergessene Einheit“ (`heute.spec.js`) war wacklig, weil der Test den Stand änderte, während die Einheit beim Verlassen noch einmal sicherte.

**Gegenprüfung** (unabhängiger Prüfer, nur der Diff): kein P1, 6 P2, 6 P3. Behoben: Die neuen Mock-Prüfungen blieben wirkungslos, wenn der Client die 400 schluckt (Warteschlangen fangen Fehler ab), jetzt scheitert der Test über `expect.soft` sichtbar; Filter und Sortierung prüfen auch die Feldnamen; `seedComplete.test.js` führt eine feste Liste der 17 Migrationen, die der Nachbau nicht ausführen kann; der Test „Routine mit Wochentag im Namen“ hatte mit den neuen Namen seinen Sinn verloren und legt die Routine jetzt selbst so an; `svelteModule.js` schreibt die übersetzte Datei erst daneben und benennt um (zwei Testprozesse zugleich); `importGraph.test.js` prüft, dass unter `src/lib` nur die Importform vorkommt, die der Graph erkennt. Bewusst offen (Backlog): Listen von Übungen, Vorlagen und Fotos laufen im Mock weiter über eigene Wege ohne Filter und Seiten; Datumsvergleich als Text; ohne `sort` liefert der Mock „neueste zuerst“; Batch-Grenze von 100 Anfragen.

**Folgenprüfung:** Alte Namen und Minuten in `tests/e2e`, `tests/helpers`, `tests/unit`, `tests/atlas`: nachgezogen. `tests/inventar` (Werkzeug der Prüfungen, läuft nicht in der CI) nennt die alten Namen noch in 17 Dateien, steht im Backlog. Weitere Tests ohne ausgeführte Prüfung wie TEST-05: nicht systematisch gesucht (Zähler „kein Test ohne Assertion“ im Backlog). Doku: `struktur-tests-und-rest.md` nennt die neuen Helfer und Tests.

**Prüfung:** Unit 1795/1795, Lint und svelte-check ohne Meldung, Playwright (Chromium) 830/830 mit dem strengen Mock; kein App-Code geändert, Build und Budget wie main.

iOS: nur Tests und Testhelfer, kein App-Code; nichts zu übertragen.

## Paket H: Tempo

Auftrag Lukas 23. 12. 2026 („kompletten App-Code nachziehen“). 13 Funde: EINHEIT-05 bis -07, SEITEN-01, SEITEN-02, LOG1-06, LOG1-07, LOG2-12, BAUST-08, BAUST-09, BAUST-14, TEST-07, TEST-13.

| Fund | Was | Lösung |
| --- | --- | --- |
| SEITEN-01, LOG1-07 | Der Verlauf lud den ganzen Verlauf doppelt: einmal für die Auswertung, einmal für die Liste (Einheiten, Aktivitäten, ab 31 Einheiten alle Sätze und Ausdauer-Teile) | `SessionList` nimmt den Auswertungsstand (`loadStatsData`), zwei Aufrufer zugleich teilen sich einen Abruf; `loadSessionStats` entfällt. 4 statt 8 Abrufe beim Öffnen des Verlaufs (`einstiege.spec.js` zählt sie), solange dazwischen kein Schreibzugriff endet |
| EINHEIT-06 | Start lud bei jedem Öffnen den ganzen Verlauf | Start, Verlauf und Pausen-Sheet nehmen 30 s lang (`STATS_FRESH_MS`, von der App festgelegt) den zuletzt geladenen Stand, wenn in diesem Tab seitdem nichts geschrieben wurde (`lastWriteAt` in `writes.js`). Ein Neuladen der Seite lädt immer |
| SEITEN-02, EINHEIT-07 | `cachedStatsData()` las den ganzen Verlauf bei jedem Aufruf neu aus dem Text (32 Stellen, auch in `$derived`) | der gelesene Stand bleibt im Speicher, solange der Text gleich ist; die Einheit nimmt an vier Stellen `pastEntries` statt neu zu bauen |
| EINHEIT-05 | Start hängte bei jedem Besuch einen Listener an den Auth-Store, der nie wegging | in `onMount` mit Abmelden beim Verlassen |
| LOG2-12 | Wochenübersicht und Serie filterten je Woche den ganzen Verlauf | Einheiten und Aktivitäten einmal nach Wochenstart geordnet (`byWeek`) |
| LOG1-06 | „Letzte Bestwerte“ verglich jede Einheit mit allen früheren Sätzen (quadratisch) | frühere Sätze je Übung in einer Map |
| BAUST-08 | Rückgängig-Hinweis maß jeden Frame das Sheet, bis zu 30 s lang, auch ohne Sheet | misst nur, solange ein Sheet offen ist (MutationObserver startet die Schleife) |
| BAUST-09 | je Vorschaubild ein eigener IntersectionObserver (132 im Katalog) | ein gemeinsamer; ohne Bild gar keiner |
| BAUST-14 | Tiefe beim Scrollen: je Frame DOM-Suche und Layout-Lesen nach dem Schreiben | Unterkante, Foto und Fotohöhe misst `scan`, der Frame rechnet und schreibt nur |
| TEST-13 | Bundle-Messung sah Service Worker und Schriften nicht | zwei Zeilen ohne Budget in `bundle-size.mjs` |
| TEST-07 | E2E-Dauer: keine Messung je Test | CI schreibt die Dauer je Test (`e2e-dauer-<n>` als Artefakt, die 15 langsamsten in der Zusammenfassung). Die Maßnahmen selbst (Anmeldung vorbelegen, `networkidle` ersetzen, Build einmal bauen) stehen im Backlog, sie brauchen diese Zahlen |

**Nicht umgesetzt:** Verlauf nur noch in Änderungen laden und der Cache in IndexedDB (SEITEN-01 Punkte 1 und 2): eigenes Paket, braucht einen Abgleich für Löschungen. Startseite (Lighthouse-Leistung lag auf main einmal bei 0,79 an der Grenze 0,8): Gemessen liegt es nicht am Web-Code, der Container liefert das Frontend ungepackt aus (1,44 MB statt 0,66 MB mit gzip; lokal 0,90 gegen 0,96). Das ist ein eigenes kleines Paket im Server (folgt). Die Anmeldung und die Übersicht getrennt zu laden steht im Backlog.

**Gegenprüfung** (unabhängiger Prüfer, nur der Diff): kein P1, 2 P2, 6 P3. Behoben: „frisch“ gilt nur, wenn der Stand auch im Speicher liegt (bei vollem Speicher kam sonst beim zweiten Aufruf ein alter Stand); die 30 s messen mit beiden Uhren (`performance.now()` steht in WebKit, solange das Gerät schläft); ohne Netz laut Browser kein Frische-Treffer (sonst fehlte „Kein Netz · Stand vom“, das zeigte auch `edit.spec.js`); Vorschaubild wird immer beobachtet; der geteilte Stand liegt in Start, Verlauf, Pausen-Sheet und „Plan aktualisieren“ in `$state.raw`; jq in der CI verträgt Tests ohne Ergebnis; zwei Tests mehr (Speicher voll, ohne Netz). Der Differenztest des Prüfers alt gegen neu für `weekSummary` und `recentRecords` (300 Zufallsläufe mit beiden Zeitumstellungen): 0 Abweichungen. Bewusst so: Scheitert nur der Abruf der Sätze oder Ausdauer-Teile, zeigt die Liste jetzt den letzten Stand mit „Kein Netz“ statt der Server-Liste ohne Kennzahlen; Zeilen tragen auch mit Netz den eigenen Titel der Einheit (vorher nur aus dem Cache).

**Folgenprüfung:** Weitere Dauer-Listener am Auth-Store ohne Abmelden: `+layout.svelte` und `pb.js` (leben so lang wie die App, richtig so), `vaultSetup.js`, Einstellungen, Körper, Fotos melden sich ab. Weitere Aufrufer von `loadStatsData` ohne Frist bleiben bewusst bei einem frischen Abruf: Einheit (nach dem Speichern), Einstellungen (nach „Alte Einträge prüfen“), Export, „Plan aktualisieren“. Weitere eigene IntersectionObserver je Zeile: keine (`ExerciseMedia`, `PageHeader`, `MonthStatsCard` je Seite einmal). Tests, die `loadSessionStats` nutzten: `metrics.test.js`, angepasst.

**Prüfung:** Unit 1803/1803 (8 neue in `statsFresh.test.js`), Lint und svelte-check ohne Meldung, Build im Budget (Skripte 865,3 von 870 kB, Stile 88,9 von 90, Erstaufruf 418,9 von 420, größte Datei 78,9 von 80). Playwright (Chromium): voller Lauf 828/830, die zwei Abweichungen waren der Hinweis „Kein Netz“ (behoben) und die Zählung der Abrufe (Erwartung angepasst); danach auf dem neuen Build 14 betroffene Specs 137/137. Den vollen Lauf auf dem Endstand macht die CI.

iOS: gleicher Build in der WKWebView, keine nativen Änderungen. `performance.now()`, MutationObserver und IntersectionObserver gibt es dort.

## Zusatz zu Paket H: Frontend gepackt ausliefern

Anlass: Auf main lag die Lighthouse-Leistung der Startseite einmal bei 0,79 (Grenze 0,8). Gemessen (24. 12. 2026, lokal, Go-Server mit dem Build, je drei Läufe): Der Container liefert das Frontend ungepackt aus, Lighthouse misst deshalb 1,44 MB für die Startseite.

| | ungepackt | mit gzip |
| --- | ---: | ---: |
| Startseite, Gesamtgewicht | 1,44 MB | 0,66 MB |
| Startseite, Leistung (drei Läufe) | 0,90 · 0,92 · 0,89 | 0,96 · 0,93 · 0,93 |
| Startseite, FCP / LCP | 2,4 s / 2,6 s | 1,5 s / 2,0 s |
| /datenschutz, Gesamtgewicht | (CI: 1,455 MB) | 0,68 MB |

**Lösung:** `static.Compress` (backend/static), eine Middleware nur an der Static-Route: gzip ab 1024 Bytes für Seiten, Skripte, Stile, JSON, SVG und Textdateien (`.txt`, `.md`, `.webmanifest`, `.map`), wenn der Browser es annimmt. Fotos, Schriften und Icons (schon gepackt), Teilabrufe (Range), HEAD und die API bleiben unberührt. Budget „Gesamtgewicht“ in `web/lighthouserc.json` von 1,48 auf 0,75 MB.

**Was das live bringt, ist ungewiss:** Die Vorlage `caddy-snippet.txt` enthält `encode zstd gzip`. Folgt das Caddyfile am VPS ihr (von hier nicht einsehbar), packt live schon Caddy und für Nutzer ändert sich die Größe nicht. Sicher ist der Gewinn in der CI: Lighthouse misst den Container ohne Caddy und damit jetzt das, was Nutzer bekommen. Caddys `encode` lässt Antworten mit gesetztem `Content-Encoding` unverändert (Quelltext Caddy 2.10, `modules/caddyhttp/encode/encode.go`: nur wenn der Header leer ist), doppelt gepackt wird nicht. Nebenwirkung: Browser, die zstd annehmen, bekommen live gzip statt zstd von Caddy.

**Folgenprüfung:** Service Worker und `fetch` entpacken selbst, die Cache-Regeln (`Cache-Control` je Pfad) gelten unverändert (Test). 304-Antworten bleiben ohne Inhalt, ein fehlender Chunk bleibt 404. Die iPhone-App lädt ihr Frontend aus dem Paket (`capacitor://localhost`), nicht vom Server. Geschützte Dateien (Fortschrittsfotos über `/api/files`) laufen nicht über diese Route.

**Prüfung:** `go vet`, `go test ./...` grün (neu `TestCompress`, `TestCompressible`); Smoke-Test im Image prüft Einstiegs-Chunk und Startseite mit gzip, Schrift ohne; lokal gegen den gebauten Server nachgestellt (auch 304 und `/api/health` ohne gzip).

**Gegenprüfung** (unabhängiger Prüfer, nur der Diff): kein P1, 1 P2, 8 P3. Er hat alle 576 Text-Dateien des Builds gepackt abgerufen und mit dem Original verglichen (574 gleich, 2 sind die Weiterleitung von `/index.html`, nicht aus diesem Paket), dazu 304, 404, Range, 200 gleichzeitige Abrufe und die API: ohne Befund. Behoben: Die Smoke-Prüfung bestand auch ohne gefundenen Einstiegs-Chunk (jetzt `test -n`, Vergleich entpackt gegen ungepackt, Schrift mit Typ `font/woff2`, `/api/about` ohne gzip); HEAD bleibt ungepackt und behält `Content-Length` (Test); `.md` wird gepackt (die Bildnachweis-Liste hat 164 kB); CLAUDE.md nennt die Prüfung im richtigen Smoke-Schritt. Bewusst so: `Accept-Encoding: gzip;q=0` bekommt gzip (PocketBase prüft nur das Wort, kein Browser sendet das). Nebenbei gesehen, nicht aus diesem Paket: `manifest.webmanifest` kommt als `text/plain` (Backlog).

iOS: nichts zu übertragen (die App lädt das Frontend nicht vom Server).

## Paket I: iOS-Phase (Web-Teil)

Auftrag wie oben (Lukas 23. 12. 2026). Inventar: 9 Funde (SW-04, -05, -08, -09, -11, -16, -17, -18, -20). Gebaut ist, was ohne native Änderung geht (Regel „Web zuerst, iOS danach“); der Rest steht mit Fundnummer im Backlog für die iOS-Phase.

| Fund | Was | Stand |
| --- | --- | --- |
| SW-05 | CSV, Datenexport und Datei mit dem Wiederherstellungscode taten in der iPhone-App nichts (Download im WKWebView). Jetzt über `saveFile` (`fileOut.js`): im Browser Download wie bisher, in der App das Teilen-Blatt; ohne Weg ein Hinweis statt eines Knopfs ohne Wirkung | gebaut |
| SW-08 | `localCancel` schrieb seine alte Kopie des Registers zurück und verlor, was währenddessen geplant wurde | gebaut |
| SW-09 | Neuplanen stornierte erst alles und plante dann einzeln (rund 90 Brückenaufrufe). Jetzt ein `schedule` für alle, danach ein `cancel` nur für Entfallenes; der Tag gilt erst nach dem Erfolg als geplant | gebaut |
| SW-11 | Ton blieb nach Anruf oder Siri stumm (`interrupted`): `resume()` bei jedem Zustand außer laufend und geschlossen | gebaut |
| SW-16 | Englische Capacitor-Meldung bei fehlendem Modul: `failReason` nennt jetzt „Diese App-Version kann das noch nicht – App aktualisieren.“ Die Texte aus `HealthPlugin.swift` (`localizedDescription`) bleiben | Web-Teil gebaut, Rest iOS-Phase |
| SW-17 | `ios.scheme` in `capacitor.config.json` nannte ein Xcode-Schema, das es nicht gibt (`cap run ios` scheiterte); Zeile entfernt, Standard ist `App` | gebaut |
| SW-18 | TestFlight nur von `main`: war seit der Server-Prüfung (M6) schon im Workflow, CLAUDE.md sagte noch das Gegenteil | Doku nachgezogen |
| SW-20 | Verwaiste Puls-Aufzeichnung: beim Start der App ohne laufende Einheit mit Puls fragt `stopOrphanRecording` den Status und beendet sie. Die Datei vom Geräte-Backup ausnehmen ist Swift | Web-Teil gebaut, Rest iOS-Phase |
| SW-04 | Workout wird nicht in Health gespeichert, wenn nur Puls oder Energie abgelehnt ist (nur `HealthPlugin.swift`) | iOS-Phase |

**Folgenprüfung:** Weitere direkte Aufrufe von `downloadBlob`/`downloadCsv` in Komponenten: keine (Test hält das fest). Gleiches Muster mit eigenem Download-Zweig: `shareFiles` der Fortschrittsfotos (meldete in der App „gesichert“, ohne dass eine Datei entstand; jetzt `'failed'`, die Sicherung bleibt bei der Gruppe und zeigt „Teilen ging nicht. Bitte noch einmal versuchen.“) und „Bild sichern“ im Teilen-Sheet der Einheit (in der App ausgeblendet). `PlanShareSheet` und die Zusammenfassung liefen schon über `fileOutMode`; `window.open` kommt nicht vor. „Teilen“ neben „Herunterladen“ im Datenexport erscheint in der App nicht doppelt. Registerzugriffe in `localNotify.js`: `localSchedule` las schon nach dem Warten, `cancelAllLocal` ersetzt das Register bewusst ganz. `c.state === 'suspended'` kam an zwei Stellen vor, beide umgestellt. `UNIMPLEMENTED` fing `startErrorOf` (Gurt) schon ab. Im Browser ändert sich nichts außer dem Weg über `saveFile` (gleicher Download).

Nicht prüfbar von hier: alles am Gerät (Teilen-Blatt im WKWebView, ob iOS eine gleiche Mitteilungs-ID wirklich ersetzt, Ton nach einem Anruf, Gurt). Apple dokumentiert das Ersetzen bei gleicher Kennung für `UNUserNotificationCenter.add`; am Gerät in der iOS-Phase gegenprüfen.

iOS: Das Paket ist der Web-Teil für die iPhone-App; nativ offen bleiben SW-04, SW-16 (Texte im Health-Plugin), SW-20 (Backup-Ausschluss).

**Gegenprüfung** (unabhängiger Prüfer, nur der Diff): kein P1, 2 P2, 9 P3. Behoben: die Foto-Sicherung und „Bild sichern“ (oben, von der ersten Folgenprüfung übersehen); das Register wird vor dem Planen geschrieben, weil das Modul die Mitteilungen einzeln anlegt und bei einem Fehler mittendrin abbricht (sonst lägen Erinnerungen am Gerät, die kein Storno mehr findet); wird während des Planens ausgeschaltet oder abgemeldet, storniert der Durchgang gleich wieder; ein Storno trifft nie die ID einer gewünschten Mitteilung; ein gescheitertes Teilen heißt „Teilen ging nicht. Bitte noch einmal versuchen.“ statt „keine Datei“; die Hinweise beim Wiederherstellungscode verweisen nicht mehr im Kreis; `stack.md` und der Kopf von `fileOut.js` nachgezogen; Tests ergänzt (Fehler beim Teilen, halb geplanter Stapel, Meldungen der Einheit überstehen das Neuplanen). In einer Kopie nachgestellt: Mit dem alten Code schlagen die Tests zu SW-08 und SW-09 fehl. Ohne Befund: Nutzeraktivierung (kein `await` vor `share`), Verhalten im Browser unverändert, `stopOrphanRecording` trifft keine frisch gestartete Aufzeichnung, `ios.scheme`.

Nach dem Zusammenführen mit #236 aufgefallen (E2E `konto.spec.js:507`, 2 von 8 Läufen): `stopOrphanRecording` lud das Puls-Modul bei jedem Start der App; jetzt nur mit gemerktem Gurt (ohne ihn gab es nie eine Aufzeichnung). Bewusst so: „Als Datei sichern“ öffnet in der App das Teilen-Blatt auch für den Wiederherstellungscode (dort steht „In Dateien sichern“ neben Nachrichten und Mail); `UNAVAILABLE` meldet wie beim Gurt „App aktualisieren“. Für die Geräteprüfung vorgemerkt (Backlog): Beim Neuplanen liegen kurz alte und neue Erinnerungen zugleich am Gerät, iOS hält höchstens 64.

**Prüfung:** Unit 1810/1810 (7 neue, dazu erweiterte Fälle in `photos`, `sound`, `localNotify`), Lint und svelte-check ohne Meldung, Build im Budget (Skripte 866,0 von 870 kB, Stile 88,9 von 90, Erstaufruf 419,2 von 420, größte Datei 78,9 von 80). Playwright (Chromium) für die betroffenen Specs (fotos, share, konto, sicherheit, koerper, auswertung, csp): 107/107; den vollen Lauf macht die CI.

## Aufräumen Teil 1 (24. 12. 2026)

Auftrag wie oben (Lukas 23. 12. 2026). Inventar: 85 Funde P3 ohne Paket und die Reste der Pakete A bis I im Backlog. Dieser Teil nimmt 17 kleine Punkte, die ohne neue Festlegung gehen; Teil 2 (toter Code, doppelte Helfer, Test-Lücken, übrige Punkte) folgt. Was eine Festlegung braucht (Gegengewicht bis 0 kg, voller Speicher SYNC-06, `client_id` aus der laufenden Einheit), liegt Lukas als eine Frage vor und ist nicht Teil dieses Pakets.

| Fund | Was |
| --- | --- |
| Rest E | Stepper rechnet mit dem getippten Wert (`stepperValue.js`): leer ist kein Wert, Kommazahl bleibt; bei leerem Feld beginnen beide Knöpfe beim kleinsten Wert |
| Rest C | `nextExtraId` mit drei zufälligen Zeichen: zwei Geräte vergeben für ein hinzugefügtes Gerät nicht mehr dieselbe ID (alte IDs bleiben gültig) |
| GEGEN-08 | Ziel nach der Einwilligung über `safeTarget` (`target.js`): „/\\fremd“ ging durch die alte Prüfung |
| GEGEN-09 | `/einstellungen#%` warf; Name jetzt über `hashId` und `Object.hasOwn` |
| LOG2-11 | CSV: Freitext, der mit = + - @ beginnt, bekommt ein Hochkomma; Zahlen bleiben |
| LOG2-03, KRYPT-06 | Dateiname der Plan-Karte mit dem Datum des Geräts statt UTC |
| SW-10 | Wake Lock: keine zweite Anforderung, solange eine läuft |
| BAUST-11 | Linien- und Wochendiagramm: Auswahl gilt nur, solange es den Punkt gibt |
| SEITEN-12 | DaySheet: eindeutige Schlüssel mit Trenner und Routine |
| SEITEN-18 | „Plan aktualisieren“: `save` fängt Fehler ab; ein gescheiterter Neuversuch behält „Erneut versuchen“ und ein offenes Rückgängig |
| SEITEN-19 | „Ruhepuls messen“: scheitert das Anmelden am Modul, endet die Messung mit Meldung |
| SEITEN-20 | Planvorschau: Kopfzeile ohne Kraft-Routine ohne „Infinity“ (`minutesSpan`) |
| EINHEIT-08 | Puls-Listener, der erst nach dem Verlassen der Einheit antwortet, wird abgemeldet |
| EINHEIT-09 | Anmeldung: `try/finally` um die Schritte nach dem Login |
| EINHEIT-10 | Start und „Ohne Routine starten“ überschreiben keine laufende Einheit; Bearbeiten speichert nicht doppelt |
| KRYPT-07 | Fortschrittsfotos: Object-URL des alten Entwurfs wird freigegeben, wenn ein neuer kommt (nach dem Speichern bleibt er bis zum Ausblenden stehen, wie festgelegt) |
| TEST-15, SW-19, SEITEN-25 | Dependabot wartet bei npm und Go 14 Tage; Doku: `/registrieren` in der Liste der geschützten Seiten, `+error.svelte` in der Seitenstruktur |

**Folgenprüfung:** `decodeURIComponent` ohne Schutz: keine weitere Stelle (`invite.js` fängt schon ab). Weitere Ziele aus der Adresse: keine (die übrigen Parameter sind Kennungen, kein Pfad). UTC-Datum in Dateinamen: keine weitere Stelle; `loadRefReview.js` stempelt „geprüft am“ in UTC (kein Dateiname, bleibt). CSV: beide Erzeuger (`stats.js`, `body.js`) gehen über `csvCell`. Wake Lock: nur `wakeLock.js`. Parser der ID „-x-“: `extraBlockId` und `parseInt`, beide lesen alte und neue IDs; ein alter Client liest neue als 0 und vergibt „-x-1“, das stößt nicht zusammen.

**Gegenprüfung** (unabhängiger Prüfer, nur der Diff): kein P1, 2 P2, 4 P3. Behoben: Bei leerem Feld sprang „−“ auf den größten Wert (jetzt kleinster Wert in beide Richtungen); `safeTarget` verglich mit `location.origin`, das hätte in der iPhone-App vermutlich jedes Ziel verworfen (`URL.origin` ist bei `capacitor://` „null“), jetzt feste Basis; gescheiterter Neuversuch in „Plan aktualisieren“ ließ Rückgängig und „Erneut versuchen“ verschwinden; Doku und Changelog. Bewusst offen: `stepBase` kann nur ganzzahlige Schritte (es gibt keinen anderen Aufrufer); Dependabot-Wartefrist nur bei npm und Go, nicht bei Actions und Docker.

Nicht prüfbar von hier: ob Dependabot `cooldown` annimmt (zeigt erst GitHub auf `main`; die Dokumentation war aus der Sitzung nicht erreichbar); Verhalten in der iPhone-App.

iOS: gleicher Build, kein natives Gegenstück nötig. `safeTarget` ist für `capacitor://localhost` gebaut, am Gerät nicht geprüft.

**Prüfung:** Unit 1831/1831 (13 neue Tests in `target`, `csv`, `wakeLock`, `stepperValue`, dazu Fälle in `planShare`, `routine`, `sections`), Lint und svelte-check ohne Meldung, Build im Budget (Skripte 869,6 von 870 kB, Stile 89,5 von 90, Erstaufruf 421,8 von 425, größte Datei 79,3 von 80). E2E lokal (Chromium) nur die betroffenen Specs: 200/200 vor der Gegenprüfung, danach 49/49 für die geänderten Stellen; der volle Lauf ist die CI.

## Aufräumen Teil 2 (24. 12. 2026)

Auftrag wie oben. Dieser Teil nimmt den toten Code und zwei Abläufe; der Rest der 85 Funde steht mit Kennung im Backlog.

| Fund | Was |
| --- | --- |
| TEST-11 (a), BAUST-15, KRYPT-10 | 15 Exporte ohne jeden Aufrufer entfernt (vor dem Löschen je Name über `src`, `tests`, `scripts` gesucht): `uploadingActivities`, `resetBadgeCache`, `ALGO`, `PROGRESSION_STEP_KG`, `revealFirst`, `healthConsentOn`, `RESET_MINUTES`, `TASK_IDS`, `PROTEIN_PLATEAU`, `lastServerCount`, `VARIANT_DAYS`, `EMPTY_PROFILE`, `weekHasPlan`, `ritualSource`, `WORD_SKIP_REST`. `DEFAULT_SETUP` bleibt (in der eigenen Datei genutzt) |
| TEST-11 (c), TEST-21 | sechs ungenutzte übernommene Bausteine entfernt (`components/ui/input`, `label`, `progress`, `separator`, `switch`, `tabs`, 15 Dateien); `web/edit-toast.png` (304 kB, nirgends verwiesen) entfernt |
| LOG2-09 | `removeRoutine`: erst der Wochenplan, dann archivieren; scheitert der Plan, ist nichts geändert und die Seite zeigt den Fehler; scheitert das Archivieren, geht der Plan zurück |
| SEITEN-15 | Verlauf: ein Laden zur Zeit, ein zweiter Aufruf lädt danach noch einmal |

**Folgenprüfung:** Erwähnungen der entfernten Namen in `docs/referenz/struktur-web-lib.md` nachgezogen (sechs: `RESET_MINUTES`, `lastServerCount`, `healthConsentOn`, `WORD_SKIP_REST`, `revealFirst`, `ritualSource`); ältere Konzepte und Protokolle nennen einzelne Namen als Stand ihrer Zeit und bleiben. Nach dem Entfernen ungenutzte Importe (vier) mit entfernt. `VARIANT_DAYS` und `PROTEIN_PLATEAU` hielten Zahlen fest, die kein Code auswertet; die Regeln selbst stehen in `fachliches.md` bzw. im Konzept `extras-p56.md`. Gleiches Muster wie LOG2-09 (zwei Schreibzugriffe, Fehler des zweiten verschluckt): `chooseStandardPlan` hat die Reihenfolge schon, weitere Stellen mit `.catch(() => {})` nach einem Schreibzugriff in `planActions.js`: keine. Gleiches Muster wie SEITEN-15: `DataExport.load()` hat die Sperre schon; Start lädt nur einmal je Besuch.

**Gegenprüfung** (unabhängiger Prüfer, nur der Diff): kein P1, 2 P2, 5 P3. Behoben: vier weitere Namen standen in der Referenz noch als vorhanden (das Protokoll behauptete, sie sei nachgezogen); ein `@deprecated`-Kommentar und vier Kommentare hingen nach dem Löschen an der falschen Zeile; kam die Antwort des Archivierens nicht an, obwohl der Server archiviert hat, rollte der Rückweg den Plan auf eine gelöschte Routine zurück (jetzt bleibt der Plan ohne die Tage); nach einem Fehler liest `/plan` den Wochenplan neu; Test setzt den Mock auch bei einem Fehlschlag zurück. Bewusst offen: Scheitern Archivieren und Rückweg zugleich, sagt der Hinweis „nichts geändert“, obwohl die Tage schon Ruhetage sind (die Seite zeigt den wahren Stand); hängt im Verlauf ein Abruf, warten weitere `load()` auf ihn (vorher startete ein eigener); `design/musterbuch.html` und zwei ältere Konzepte nennen entfernte Bausteine als Stand ihrer Zeit.

Nicht geprüft: die 51 Exporte, die nur Tests nutzen (je Funktion zu entscheiden, Backlog).

iOS: nichts zu übertragen.

**Prüfung:** Unit 1832/1832 (ein neuer Test zu `removeRoutine`), Lint und svelte-check ohne Meldung, Build im Budget (Skripte 869,7 von 870 kB, Stile 88,2 von 90, Erstaufruf 420,4 von 425, größte Datei 79,3 von 80). E2E lokal (Chromium) nur betroffene Specs: 118/118; der volle Lauf ist die CI.

## Aufräumen Teil 3 (24. 12. 2026)

Auftrag wie oben; der Koordinator hat am 24. 12. bestätigt, dass der Rest des Backlogs ohne Festlegung dazugehört. Dieser Teil nimmt weitere kleine Punkte und den Anfang der doppelten Helfer.

| Fund | Was |
| --- | --- |
| LOG1-05, TEST-12 (Teil) | `num.js`: `round2`, `numDe`, `gridNext` an einer Stelle; zwölf Kopien in neun Dateien entfernt. Verhalten gleich (dieselbe Formel), `gridNext` gab es zweimal |
| LOG2-13 (Teil) | `dates.js`: `dayKey` an einer Stelle statt vier |
| LOG2-05 | `enduranceMet`: Monatsaufgabe „Ausdauer“ rundet wie „Woche geschafft“ |
| SEITEN-17 | Übung löschen: Marke auch im Katalog-Cache, Doppeltipp zählt einmal |
| BAUST-19 | Schlüssel mit Index in Diagramm-Marken, Akkordeon-Markierungen und Quellenliste |
| EINHEIT-13 | Fehlt der laufenden Einheit eines älteren Stands die Vorgabe einer Übung, legt der erste Tipp sie an und zeigt sie; erfasst wird mit dem nächsten |
| SYNC-13 (Teil) | `readOutbox` gibt nur eine Liste zurück |
| TEST-14, KRYPT-11 (Teil) | Kommentar in `audit.mjs` und Kopf von `vault.js` an den Code angepasst |
| GEGEN-07 | erledigt durch Paket H: Nach einem Schreibzugriff lädt die Auswertung neu (`lastWriteAt`), kein eigener Umbau |

Nicht gebaut und warum: TEST-18 (`npm run inventar` ohne Bedienungs- und Element-Specs) würde den im Prüfkatalog beschriebenen Lauf ändern, bleibt offen. BAUST-13 (Rückfrage bei „Zurück“ im Tages-Sheet) gehört zu den Rückfragen, die der Thread „Oberfläche und Texte“ vereinheitlicht hat. SEITEN-14 („Zurück“ nach „Kopieren“) braucht eine Entscheidung zum Entwurf.

**Folgenprüfung:** weitere Kopien von `round2` als Funktion: keine; derselbe Formatierer (Komma, zwei Stellen) steht noch in `edit.js` (`numIn`, mit eigener Behandlung leerer Werte), `PlateSheet.svelte`, `GearSheet.svelte`, `NumStepper.svelte` und zweimal in `einheit/+page.svelte` (Backlog); einzelne `Math.round(x * 100) / 100` in Ausdrücken (Körper, Cardio, Bericht) bleiben, dort ist es keine Dublette einer Funktion. Weitere Tagesschlüssel: `schedule.js` `mondayKey` baut den Montag (andere Aufgabe), Zeitstempel mit Uhrzeit in `activity.js`, `edit.js`, `hrImport.js` sind ein anderes Format. Weitere Vergleiche gegen das Ausdauer-Soll ohne Runden: keine in `monthTask.js`, `achieve.js`, `milestones.js` (gehen über `weekMet`). Andere Stellen, die den Katalog-Cache nach einem Schreibzugriff nicht nachziehen: Routinen gehen seit Paket A über `cacheTemplate`; Übung anlegen und bearbeiten laden den Katalog neu.

**Gegenprüfung** (unabhängiger Prüfer, nur der Diff): kein P1, 1 P2, 6 P3. Zurückgenommen: SW-13 (Tipp auf eine Mitteilung ohne Neuladen). Der Vergleich lief über `WindowClient.url`; ob WebKit in der installierten Web-App diese Adresse nach einem Seitenwechsel nachzieht, ist von hier nicht prüfbar, im schlechten Fall täte ein Tipp nichts. Der Punkt bleibt mit dieser Begründung im Backlog. Behoben: EINHEIT-13 erfasste mit dem ersten Tipp Werte vom letzten Mal, die niemand gesehen hat (jetzt nur anlegen und zeigen); die Folgenprüfung nannte „keine weiteren Kopien“, es gibt sechs (oben, eine davon in `plates.js` mit umgestellt); Budget im Changelog und hier; zwei Kommentare. Bewusst offen: Ein vor dem Löschen gestartetes Laden des Katalogs kann die Marke im Cache noch einmal überschreiben (heilt beim nächsten Laden).

**Budget:** „Skripte gesamt“ 870 → 880 kB, gemessen 869,8. Die Summe zählt alle nachgeladenen Seiten; Erstaufruf (420,6 von 425) und größte Datei (79,5 von 80) bleiben im Budget.

iOS: gleicher Build, nichts zu übertragen.

