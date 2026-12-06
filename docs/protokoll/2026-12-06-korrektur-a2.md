# 2026-12-06 · Korrektur A2: Befunde A18–A52 der Komplettprüfung (Teil A)

Korrekturpaket aus der Komplettprüfung Teil A, Schwere „niedrig“ (A18–A52). Jeden Befund habe ich am aktuellen Code nachgeprüft. Alle trafen noch zu; A23 nur zum Teil (siehe unten). Wo es sinnvoll war, gibt es einen Test, der ohne die Korrektur scheiterte. Doku-Befunde haben keinen Test. Der Abschnitt „Verworfen/gewollt“ der Prüfung bleibt unangetastet.

## Inhalt
- **A18 eben hochgeladene Einheiten:** Neu ist `knownEntries` in `stats.js`, also `buildEntries` mit `recentUploads`. Es wird genutzt in der Einheit (Verlauf und Notiz, Bestwert live, Rückstufung, Tausch), in der Auswertung (`/verlauf`, auch für die stille Übernahme der Meilensteine) und in `localNotify.js`.
- **A19 Pause vor der letzten Runde im Supersatz:** `restDue` in `steps.js`. Die Satzpause startet auch, wenn die eigene Übung fertig ist, ein Partner der Gruppe aber noch offen ist.
- **A20 „Weglassen“ nach erfasstem Satz:** Die Zeile erscheint nur noch, solange im Block kein Arbeitssatz erfasst ist. „Doch machen“ bleibt.
- **A21 Mitteilung nach ±15 s:** `s.rest.body` merkt sich den Text der Pause. ±15 s plant mit demselben Text neu („Weiter mit …“ statt des Rückfalltexts).
- **A22 Aktivitäten bei Serverfehlern:** `flushActivities` bricht bei 401/408/429/5xx ab wie ohne Netz (`transientError`) und markiert den Eintrag nicht als abgewiesen.
- **A23 Passwortlänge beim Zurücksetzen:** `reset.go` prüft höchstens 71 Zeichen und zusätzlich höchstens 72 Bytes (bcrypt). Die Meldung lautet „Zu lang – Umlaute und Sonderzeichen zählen dabei mehrfach.“.
- **A24 Meldung bei zu langem Passwort:** `passwordLengthText` in `accountApi.js` meldet 71 Zeichen (`validation_max_text_constraint`) bzw. die Byte-Grenze (`validation_invalid_value`) statt „Mindestens 10 Zeichen“.
- **A25 Sicherungsfrist beim Konto löschen:** `DeleteAccountSheet` zeigt den Satz aus `/api/about` über `backupRetention` (`[data-backups]`).
- **A26 ohne einladende Person:** `ForgotSheet` sagt jetzt: „Ohne einladende Person setzt der Betreiber der App dein Passwort zurück – seine Kontaktangaben stehen unter „Datenschutz“.“
- **A27 doppelte Aussage:** `ConsentSettings` ohne den zweiten Satz „Ohne Einwilligung bleibt … wie bisher“.
- **A28 Fotos an der Größengrenze:** `preparePhoto` kodiert um das 16-Byte-Tag von AES-GCM kleiner (`ENCODE_FILE_BYTES`, `ENCODE_THUMB_BYTES`). Beim Umladen gilt: Ein Foto, das verschlüsselt zu groß wäre oder das der Server abweist, bleibt unverschlüsselt. `conversionRejected()` zählt solche Fotos, und die Fotos-Seite nennt ihre Zahl (`PHOTO_VAULT.notConverted`).
- **A29 Sicherheitsseite:** Der Satz lautet jetzt „… bleibt es in der Regel entsperrt, bis du dich abmeldest.“
- **A30 „Optional:“ nur an Bonus-Tagen:** Go `PlanDay.Optional`; ein fehlender Wert gilt bei Ausdauer wie in JS (`isOptional`) als Bonus. Der Standardplan setzt am Mittwoch `Optional: true`. `ReminderMessage` und `reminderMessage` setzen „Optional: “ nur bei `optional`.
- **A31 Neu planen bei Rückkehr:** `refreshIfNewDay` in `localNotify.js`; das Layout ruft es in der App beim Wechsel in den Vordergrund auf.
- **A32 Reihenfolge beim Rückgängig (Onboarding):** Erst wird der Wochenplan zurückgenommen. Scheitert das, bleibt alles stehen und der Hinweis lautet „Kein Netz – nicht zurückgenommen“. Danach folgen Soll, `plan_applied` und Stand, zuletzt das Archivieren. Lässt sich eine Routine nicht archivieren, sagt der Hinweis das. `chooseStandardPlan` gibt bei `undo()` `{ kept }` zurück.
- **A33 Grabstein nach Rückgängig:** `restrictionsState` und `restoreRestrictions` nehmen `cleared` mit.
- **A34 Wortliste:** „mit dem Behandlungsteam klären“ statt „Arzt oder Physio“ in `tips.js` und `ExerciseInfo.svelte`.
- **A35 „Erledigt“ nur einmal:** `doneId` = Start als ISO (`startIso`). Schon gemerkte Werte im PocketBase-Format werden ebenso normalisiert. `records.js` sortiert gemischte Formate über `Date.parse`.
- **A36 Aktive kcal bei gesperrtem Profil:** Teaser „Auf diesem Gerät gesperrt“ und `LockedNote` statt „Profil ausfüllen“.
- **A37 Widerruf B und `upd:S1:`:** `B_DERIVED_KEYS` um `upd:S1` ergänzt. Die Präfixprüfung trennt `upd:S1:…` von `upd:S10:…`. Konzept D30 nachgetragen.
- **A38 User-Agent beim Push-Abo:** Der Client schickt ihn nicht mehr, der Server speichert `ua` immer leer. Die neue Migration `1797868800_push_ua_cleared.js` leert die schon gespeicherten Werte (`down` ändert nichts). Das Feld bleibt im Schema.
- **A39 Rechte: Foto-Export:** In `RIGHTS` heißt es jetzt „bei Fotos nur die Angaben dazu – Datum, Ansicht, Bildmaße, Zeitpunkte und ob verschlüsselt –, ohne die Bilder“. `JsonExport` nennt die Bildmaße ebenso.
- **A40 Seitentitel:** `onNavigate` im Layout setzt `document.title = APP_NAME`. Seiten mit eigenem Titel setzen ihn beim Einhängen danach.
- **A41 „Offline“ doppelt:** `DataExport` sagt „Stand vom …“ bzw. „Ohne Netz noch keine Einheiten geladen“. Die Fotos sagen „Das Foto wartet auf diesem Gerät …“. Aktivitäten auf Körper und Einheiten sagen „Aktivität gespeichert – wird später hochgeladen.“
- **A42 englische Texte:** `failReason`, `serverReason` und `ownServerText` in `safeSend.js` erzeugen die Meldung nach dem Status (wie `uploadErrorText`). Den Servertext übernehmen sie nur bei eigenen Codes (`vault_*`, `consent_*`, `photo_*`) und eigenen Go-Routen (`/api/push|hr|account|invite`). Umgestellt sind `/plan`, `/plan/routine`, `/willkommen`, Bearbeiten/Nachtragen, Aktivität, `ExerciseForm`, `planActions.js` (Plan aktualisieren) und `actionError`.
- **A43 ConfirmSheet:** „Trainingsprofil löschen?“, „Alle Einschränkungen löschen?“, „Schlüssel widerrufen?“ und „Neuen Schlüssel erzeugen?“ laufen über `ConfirmSheet`. Beim Löschen und Widerrufen liegt der Fokus auf „Abbrechen“, „Abbrechen“ ist `secondary`.
- **A44 CSV-Dateiname:** `csvName(prefix)` in `download.js` nimmt den Kalendertag in Ortszeit, für beide CSV-Dateien.
- **A45 Wortliste „Ausdauer zusammen“:** Erklärung auf der Aktivitätsseite und in CLAUDE.md (Fachteil).
- **A46 Kurzdatum:** `summary.js` `shortDay` nutzt `shortDay` aus `progressField.js` („3.12.“, aus einem anderen Jahr „3.12.2025“).
- **A47 CLAUDE.md:** Dateinamen `valo-export-…`, `valo-foto-…`, `valo-wiederherstellung.txt`. Das Format `trainingslog-export` bleibt.
- **A48 Ausnahme „Trainingslog“:** richtig verortet als „Wofür“ auf „Deine Daten“ (`ONBOARDING_FACTS`, /willkommen und /einwilligung), in CLAUDE.md, `brand.test.js`, design.md und im R6-Protokoll.
- **A49 Kurzbefehl-Anleitung:** „Valo“ statt „Trainingslog“ (außer beim Namen des Kurzbefehls), Weg Einstellungen → „Puls & Verbindungen“ → „Puls aus Apple Health“.
- **A50 und A51 Kommentare:** `summary.js` (Abschlussbildschirm, SessionSummary) und `PasswordSheet.svelte` (Zurücksetzen mit dem Code bzw. über den Betreiber).
- **A52 Testlücken der Einheit:** A10, A11 und A16 sind mit Korrektur A1 getestet. A18 hat hier Unit-Tests (`stats.test.js` samt Quelltextprüfung der Einheit, `localNotify.test.js`). Die übrigen Einheiten-Befunde dieses Pakets haben eigene Tests (A19 Unit, A20 und A21 E2E).

## Entscheidungen mit Grund
- **A23 Befund berichtigt:** Die Prüfung nahm an, PocketBase lasse Passwörter bis 71 Zeichen auch mit Umlauten zu. Tatsächlich weist bcrypt Passwörter über 72 Bytes ab (`validation_invalid_value`). Ein 51-Zeichen-Passwort aus Umlauten scheiterte im ersten Test. Deshalb gelten zwei Grenzen mit eigener Meldung: 71 Zeichen und 72 Bytes. Ein Passwort aus 36 „ü“ (72 Bytes) geht durch.
- **A30 Vorgabe in Go:** Go konnte ein fehlendes `optional` nicht von `false` unterscheiden und schrieb deshalb vor jeden Ausdauertag „Optional:“. `ParseSettings` löst die Vorgabe jetzt wie JS auf (fehlt = Ausdauer ist Bonus). So bleiben Altpläne ohne das Feld unverändert, und ein ausdrücklich zählender Ausdauertag bekommt kein „Optional:“ mehr.
- **A37 S1 als Spur von B:** S1 entsteht aus einer gemiedenen Belastung, also aus einer Einschränkung (B). Bei Bestandskonten kann S1 auch aus dem Rückfall `LEGACY_AVOID` stammen. Ein Widerruf entfernt die Ablehnung trotzdem. Das ist vorsichtig: Der Vorschlag erscheint höchstens noch einmal.
- **A38 leeren statt grob speichern:** Der User-Agent hatte keinen Zweck (Mitteilungen gehen über den Endpunkt). Ihn nicht mehr zu speichern ist ehrlicher als eine neue Nennung in der Datenschutzerklärung, und eine neue Fassung ist damit nicht nötig. Die Migration räumt die alten Werte auf, damit die Aussage auch für bestehende Abos gilt.
- **A39 ohne neue Fassung:** Der Text steht unter `RIGHTS`, dem Weg in der App. Er beschreibt nur genauer, was die eigene Datei enthält (keine neue Verarbeitung, kein neuer Empfänger). Bei F4 und F6 wurde `RIGHTS` ebenso ohne neue Fassung angepasst. Den Export einzuschränken, damit er zum alten Text passt, hätte das Auskunftsrecht verkürzt und kam nicht in Frage. Eine neue Fassung hätte alle Konten erneut gefragt (D9). Damit ändert dieses Paket **keine** Fassung der Datenschutzerklärung (`POLICY_VERSION` bleibt 7).
- **A42 eigene Routen behalten ihren Text:** Die Go-Routen (Push, Puls-Import, Konto, Einladungen) liefern deutsche Meldungen, z. B. „Abo konnte nicht gespeichert werden“. Englisch kommt nur von PocketBase-Collections und vom SDK. Deshalb entscheidet der Pfad der Anfrage (`e.url`) bzw. ein eigener Code. Fehler der App selbst (ohne HTTP-Status) behalten ihren deutschen Text.
- **A43 „Neuen Schlüssel erzeugen?“ ohne Gefahr-Stil:** Der Schlüssel wird ersetzt, nicht widerrufen. Die Hauptaktion bleibt deshalb gefüllt (`danger={false}`). „Löschen“ und „Widerrufen“ laufen im Gefahr-Stil mit dem Fokus auf „Abbrechen“. Ausnahmen im Test sind die zweistufigen Sheets „Konto löschen?“ und „Foto löschen?“. Beide fragen im selben Sheet nach und setzen den Fokus schon selbst auf „Abbrechen“.
- **A41 Aktivitäten:** „Aktivität gespeichert – wird später hochgeladen.“ statt „Gespeichert – …“, passend zu „Aktivität gespeichert.“ daneben.
- **A46 ohne Leerzeichen:** Die App schreibt „13.12.“ (Serie, Startseite, StreakSheet). Die Zusammenfassung übernimmt das, nicht umgekehrt.

## Alte Clients
- Ältere Clients schicken `ua` beim Push-Abo weiter mit. Der Server verwirft ihn, das Abo klappt.
- Wochenpläne ohne `optional` behalten ihr Verhalten (Ausdauer = Bonus). Alte Clients reichen das Feld unverändert durch.
- `tl-moments` mit gemerkten Startzeiten im PocketBase-Format wird beim Lesen normalisiert. Die Rückmeldung „Erledigt“ läuft dadurch nicht noch einmal.
- Alte iPhone-App: Sie schickt den User-Agent bei lokalen Mitteilungen nicht (kein Push). Erinnerungstexte zeigt sie bis zum Update in der alten Form.

iOS: A31 ist nur der Web-Teil. Das Layout ruft `refreshIfNewDay` in der App beim Wechsel in den Vordergrund (`visibilitychange`) auf. Dazu ist kein natives Gegenstück nötig, weil WKWebView `visibilitychange` beim Wechsel aus dem Hintergrund meldet. Am Gerät zu prüfen: App über Nacht im Hintergrund lassen, morgens öffnen, die Erinnerungen der nächsten 14 Tage stehen. Die übrigen Korrekturen laufen im gleichen Build ohne natives Teil. Bei A40 (Titel) wirkt der Titel in der App nicht sichtbar.

## Prüfung
- **Sichtprüfung** mit `vite preview` auf Port 4278, gemockter API und erfundenen Daten, bei 390 und 360 px, hell und dunkel. Geprüft: „Passwort vergessen?“ mit dem Satz zum Betreiber, „Konto löschen?“ mit „Sicherungen: …“, „Trainingsprofil löschen?“ als ConfirmSheet (eine gefüllte Gefahr-Aktion, „Abbrechen“ als Rahmen), „Aktive kcal“ gesperrt mit `LockedNote`, „Daten“ ohne Netz (nur die Hinweisleiste sagt „Offline“). Kein waagrechter Überlauf, Titel umbrechen sauber.
- **Leitlinie „Einfach“:** Keine Dubletten (A27, A41), Fehler erst nach dem Versuch unverändert, Rückfragen einheitlich (A43), kein Status ohne Handlungsbedarf.
- **Datenschutz:** Am Server liegen weniger Daten (A38). Die Texte versprechen nichts Neues. A39 beschreibt den eigenen Export genauer. Nichts Neues in Mitteilungen, CSV oder Health.
- **Migration** `1797868800_push_ua_cleared.js` lokal gegen PocketBase 0.40.6 geprüft: Migrationen bis davor, ein Abo mit `ua` eingefügt, danach die neue Migration ausgeführt. `ua` war leer.

## Tests
- Go: alle Pakete grün (`go vet ./...`, `go test -count=1 ./...`). Neu sind `TestAccountResetMaxLength` (A23) und `TestSubscribeStoresNoUA` (A38, über die echte Route; ein schon gespeicherter Wert wird beim nächsten Abo geleert). Erweitert ist `push_test.go` (A30: Standardplan mit `Optional`, Text mit und ohne „Optional:“).
- Unit: 1221 von 1221. Neu bzw. erweitert: `stats.test.js` (A18), `localNotify.test.js` (A18, A30, A31), `steps.test.js` (A19), `activity.test.js` (A22), `account.test.js` (A24), `photos.test.js` (A28), `onboarding.test.js` (A32), `coach.test.js` (A33), `einfach.test.js` (A34, A45), `achieve.test.js` und `records.test.js` (A35), `consent.test.js` (A37), `push.test.js` (A38), `consentText.test.js` (A39 gleicht den Text mit `exportFields.body_photos` in `export.go` ab), `zustaende.test.js` (A41, A43), `safeSend.test.js` (A42, samt Quelltextprüfung), `download.test.js` (A44, Europe/Vienna 00:30), `summary.test.js` (A46), `brand.test.js` und `plan.test.js` (Erwartungen an die neuen Texte angepasst). Vor der Korrektur geprüft, dass die neuen Tests scheitern, mit `git stash` der Quelle bei A18, A22, A23, A38 und A40 bzw. am ursprünglichen Code.
- Build ohne Fehler.
- E2E neu bzw. erweitert (Texte angepasst auch in `session.spec.js` und `motion-einheit.spec.js`, A46): `fortschritt.spec.js` (A20), `push.spec.js` (A21), `konto.spec.js` (A25), `passwort.spec.js` (A26), `coach.spec.js` (A27, A43 Fokus), `sicherheit.spec.js` (A36), `willkommen.spec.js` (A32: Wochenplan scheitert mit 503, nichts archiviert), `marke.spec.js` (A40; scheiterte vor der Korrektur), `hrimport.spec.js` (A43 Fokus). Texte angepasst in `aktivitaet.spec.js`, `fotos.spec.js` und `konto.spec.js` (A41) sowie in `ganzkoerper.spec.js` und `planupdate.spec.js` (A42).
- E2E voll (Port 4178): 590 von 594 im ersten Lauf.
  - `session.spec.js` und `motion-einheit.spec.js` erwarteten noch das alte Kurzdatum „3. 12.“ (A46) und sind angepasst.
  - `fotos.spec.js` „Offline aufnehmen …“ scheiterte einmal, während parallel die Sichtprüfung lief; einzeln wiederholt grün. Die drei Dateien zusammen danach: 33 von 33.
  - Offen bleibt nur `push.spec.js` „Aktivieren …“, das fest den Ursprung `127.0.0.1:4173` erwartet (lokal Port 4178, wie bei Korrektur A1). Der Test prüft `ua` nicht.

## Offen
- **A26 (Produktfrage):** Wer setzt das Passwort eines Kontos zurück, das niemand eingeladen hat (z. B. vom Betreiber im Dashboard angelegt)? Gebaut ist die kleinste ehrliche Lösung: Der Hinweis nennt den Betreiber und den Weg zu seinen Kontaktangaben. Ob es dafür später einen eigenen Weg gibt (z. B. Reset-Codes vom Betreiber über das Dashboard), entscheidet der Nutzer.
