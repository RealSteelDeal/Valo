# 2026-12-06 · Korrektur A1: Befunde A1–A17 der Komplettprüfung (Teil A)

Korrekturpaket aus der Komplettprüfung Teil A, Schwere „mittel“ (A1–A17). Jeder Befund wurde am aktuellen Code nachgeprüft; alle 17 trafen noch zu und sind behoben, jeweils mit einem Test, der vorher scheiterte. Der Abschnitt „Verworfen/gewollt“ der Prüfung bleibt unangetastet.

## Inhalt
- **A1 `sessions.user` umschreibbar:** neue Migration `1797782400_sessions_user_fixed.js` (Update nur ohne `user` im Body oder mit der eigenen ID, `down` = alte Regel). Geprüft: `templates`, `exercises`, `activities`, `body_photos` hatten die Sperre schon, `set_logs`/`cardio_logs` die Sperre auf `session`; nur `sessions` fehlte. Go: `TestSessionUserFixed` (REST gegen echte DB) und `TestUserNotRewritable` (jede Collection mit Relation `user` bzw. `session` und Update-Regel muss die Sperre tragen). Smoke-Test in `image.yml`: Umschreiben auf ein zweites Konto 4xx, eigene ID 200, Löschen 204. E2E-Mock: PATCH mit fremdem `user` → 404.
- **A2 Messwert ab 1000:** `parseInput` (Komma, Punkt, Leer- und geschützte Leerzeichen) in `body.js`, genutzt von `measureValue` und `moreValue`; das Bearbeiten-Sheet belegt mit `inputValue` vor (Komma, ohne Tausenderpunkt).
- **A3 doppelte Sätze bei fehlender Antwort:** Outbox merkt sich Status 0 beim Anlegen (`unsure`) und zählt vor dem nächsten Versuch gleiche Datensätze am Server. Bearbeiten nach Status 0 vergleicht mit dem frisch geladenen Server-Stand (`loadServerForm`).
- **A4 Outbox blockiert:** Abgewiesene Einträge bleiben mit Fehler stehen, die übrigen laufen weiter; nur vorübergehende Fehler (`transientError`, nach `safeSend.js` verschoben) brechen ab. Fehlt die Server-Einheit eines teilweise hochgeladenen Eintrags (404), wird er neu angelegt. Teilweise hochgeladene Einträge lassen sich nicht mehr ändern (`busy` bzw. `partial`), Löschen löscht die Server-Einheit mit.
- **A5 Speicher voll:** `storeOrFree` verwirft erst `tl-stats`, sonst Fehler `full` mit `FULL_TEXT`. Einheit: „Einheit speichern“ hängt nicht mehr, Meldung `.saveerr` an der Leiste, die laufende Einheit bleibt; Nachtragen und Aktivität melden ebenso statt „gespeichert“.
- **A6 Fotos nach Zurücksetzen:** Fotos, die verschlüsselt werden mussten, tragen `sealed`; nach einem Zurücksetzen gehen sie nie still unverschlüsselt hoch, sondern stehen mit `SEALED_RESET_TEXT`, bis „Erneut hochladen“.
- **A7 Schlüsselwechsel und andere Geräte:** `commitKeyChange` liest den Server-Stand direkt vor dem Update neu und führt zusammen (höchstens 3 Runden, sonst `changed`); ein zweites `preparePhotoKeyChange` nach dem Update zieht inzwischen hochgeladene Fotos nach.
- **A8 Phantom-Soll:** Rückfall auf die Phase nur für Bestandskonten, in `goalAt` und in `scheduled.go` (`TestWeeklyNoPhantomGoalForNewAccounts`, E2E „Später“ ohne Soll-Zeile).
- **A9 Ausdauertag wird Krafttag:** `planEntry` übernimmt ohne aufgelöste Routine Art und Verweis des bisherigen Eintrags.
- **A10 Lookbehind:** `cardline.js` teilt Sätze ohne Lookbehind; Unit-Test verbietet `(?<=`/`(?<!` in `web/src`. Das gebaute Bundle enthält keinen (auch nicht aus Abhängigkeiten).
- **A11 Timer „Weiter“:** am abgelaufenen Timer verdoppelt sich die Dauer, die gelaufene Zeit bleibt in Minuten und Zone 2.
- **A12 Kontowechsel in anderem Tab:** `onOtherTabAccount` in `pb.js`, das Layout lädt neu; Einträge von Outbox, Aktivitäten-Warteschlange und Fotos tragen `user`, hochgeladen wird nur mit `tl-owner` = angemeldetes Konto und nur eigene Einträge.
- **A13 „Nicht gespeichert: missing“:** Speichern einer inzwischen hochgeladenen Einheit sucht sie über `client_id` und ändert die Server-Einheit; deutsche Texte für `missing`, `partial`, `busy`, `full`.
- **A14 Verlauf offline:** kein „Noch keine Einheiten“ ohne Serverstand (auch im Überblick ohne Cache-Stand); geleerte Outbox bzw. „online“ holt die Liste neu, bis dahin stehen eben hochgeladene Einheiten mit Server-Link.
- **A15 Einrichten mit abgerissener Antwort:** `commitSetup` prüft über `settleUpdate` und erkennt beim nächsten Versuch den eigenen Stand (`sameCrypt`) statt „anderes Gerät“.
- **A16 Satzpause der Einzelübung:** `nextAfterRest` nach `steps.js` herausgelöst; eine Einzelübung mit offenen Sätzen bleibt dran („Gleich: Beinpresse · Satz 2“).
- **A17 lokale Mitteilungen:** `refreshLocalPlan` rechnet nach einem Aufruf während eines Durchgangs noch einmal und liest die Outbox erst nach dem Abruf.
- **Doku:** `CLAUDE.md` (pb.js, safeSend.js, outbox.js, steps.js, goal.js, notify.js, edit.js, cardline.js, localNotify.js, activityOutbox.js, photos.js, vaultSetup.js, body.js, Verlauf, Einheit, Datenmodell, Benachrichtigungen, Auswertung).

## Entscheidungen mit Grund
- **A1 nur `sessions`:** Die übrigen Collections hatten die Sperre schon; der neue Go-Test hält das für künftige Collections fest.
- **A3 Abgleich statt Batch:** Ein Batch für alle Sätze änderte den bewährten schrittweisen Upload samt Fortschrittszähler (Regel „Offline zuerst“); der Abgleich nach Status 0 ist die kleinere Änderung und betrifft nur den seltenen Fall ohne Antwort.
- **A4 teilweise hochgeladen nicht mehr änderbar, Löschen mit Server-Einheit:** Ein Ändern träfe nur die noch nicht hochgeladenen Teile, die angelegten Sätze blieben alt – ein stiller Widerspruch. Löschen entfernt beides, damit nichts halb am Server bleibt.
- **A5 `tl-stats` wird bei vollem Speicher verworfen:** reiner Cache, wird beim nächsten Abruf neu geladen. Der Puls wird vor dem Ablegen gestoppt (die Werte gehören in den Eintrag) und für einen zweiten Versuch in der Seite gehalten.
- **A6 bestätigen statt verwerfen:** Ein Foto zu löschen, das der Nutzer aufgenommen hat, wäre ein Datenverlust; „Erneut hochladen“ lädt es nach dem Hinweis unverschlüsselt hoch (wie es ein Bestandskonto ohne Verschlüsselung ohnehin tut).
- **A11 verdoppeln:** „Weiter“ heißt weitermachen, nicht neu beginnen; die doppelte Dauer gibt einen sinnvollen Puffer, „von X min“ bleibt änderbar. Am Höchstwert 180 min bleibt es beim Ende (G).
- **A12 neu laden statt nachfragen:** Der andere Tab hat beim Anmelden schon nach Wartendem gefragt und die Kontodaten geleert; dieser Tab verwirft nur seinen Speicherstand. Der Vergleich läuft gegen das zuletzt in diesem Tab bekannte Konto, weil der LocalAuthStore `record` aus dem Speicher liest (der E2E-Test fand das).
- **A14 neu holen statt nur einmischen:** Neu holen liefert die Server-Zeile samt Kennzahlen; die eben hochgeladenen überbrücken die Zeit bis zur Antwort und den Fall ohne Netz.
- **Keine neue Datenschutzfassung:** Alle Korrekturen passen den Code an die bestehenden Aussagen an; kein Text in `privacy.js` ändert sich.

## Alte Clients
- `sessions.user` schickt kein bisheriger Client mit fremder ID; alte Clients schicken höchstens die eigene (200).
- Outbox-, Aktivitäten- und Foto-Einträge älterer Stände ohne `user` gelten als eigene (der Besitzer-Abgleich in `account.js` bleibt die Grenze); ohne `unsure`/`sealed` wie bisher.
- Konten ohne `goal_log`: Bestandskonten unverändert, neue Konten bekamen bisher ein Phantom-Soll, jetzt 0 (Go und JS gleich). Alte iPhone-App zeigt bis zum Update im lokalen Rückblick weiter das alte Soll.

iOS: Kein natives Gegenstück nötig. A10 behebt gerade einen WebKit-Fehler unter iOS 15.0 bis 16.3 (Lookbehind). Das storage-Ereignis (A12) gibt es in WKWebView nur zwischen Fenstern derselben Seite; die App hat eins, dort greift weiter der Besitzer-Abgleich. Lokale Mitteilungen (A17) am Gerät zu prüfen: langsamer Upload, danach kein Upload-Hinweis. Den Gerätetest macht der Nutzer; er ist kein Blocker.

## Prüfung
- **Sichtprüfung** (vite preview auf Port 4278, gemockte API, erfundene Daten) bei 390 und 360 px, hell und dunkel: Abschluss mit „Speicher voll“-Meldung an der Leiste, Bearbeiten einer teilweise hochgeladenen Einheit, Verlauf → Einheiten ohne Netz. Kein waagrechter Überlauf; die Meldungen in `--destructive-ink` über der Hauptaktion, die Hauptaktion bleibt eine.
- **Leitlinie „Einfach“:** Offline-Status bleibt sichtbar, kein Leerzustand ohne Wissen (Regel 7), keine neue gefüllte Fläche.
- **Datenschutz:** keine neuen Daten am Server; `user` in lokalen Einträgen ist die Konto-ID des Geräts. Nichts Neues in Mitteilungen, CSV oder Health.

## Tests
- Go: alle Pakete grün (`go vet`, `go test -count=1 ./...`), neu `ownership_test.go` (2 Tests), `TestWeeklyNoPhantomGoalForNewAccounts`.
- Unit: 1190 von 1190 (neu bzw. erweitert: `outbox.test.js`, `edit.test.js`, `bodyMore.test.js`, `photos.test.js`, `vaultSetup.test.js`, `goal.test.js`, `plan.test.js`, `cardline.test.js`, `activity.test.js`, `steps.test.js`, `localNotify.test.js`).
- Build ohne Fehler.
- E2E neu: `fortschritt.spec.js` (A11, A16), `zustaende.spec.js` (A14), `konto.spec.js` (A12), `edit.spec.js` (A13), `willkommen.spec.js` (A8); jeder scheiterte ohne die Korrektur. Der A12-Test fand einen Fehler der ersten Fassung (Vergleich gegen `pb.authStore.record`, das der LocalAuthStore schon aus dem neuen Speicher las).
- E2E voll (Port 4178, in zwei Läufen, weil der erste an die Zeitgrenze der Sitzung kam): 579 von 580. Fehlgeschlagen nur `push.spec.js` „Aktivieren …“, das fest den Ursprung `127.0.0.1:4173` erwartet (lokal Port 4178). Die neue Prüfung in `willkommen.spec.js` „Später“ erwartete zunächst eine Wochenzeile, die ohne Soll und Einheiten gar nicht erscheint; angepasst (keine Zeile mit „/“, kein „56 min“, Kalender steht) und gegen den alten `goal.js` erneut als scheiternd geprüft.
- Smoke-Schritte von A1 lokal gegen das Go-Programm (eigener Port) nachgespielt: umschreiben 404, eigene ID 200, löschen 204.

## Prüfung der Korrektur (Code- und Design-Review)
- **Befunde:** 7 aus dem Code-Review (1 mittel, 6 niedrig), keiner aus dem Design-Review. Jeder am Code nachgeprüft; alle 7 trafen zu und sind umgesetzt, keiner abgelehnt.
- **A7 Fotos nach dem Update (mittel):** Der zweite `preparePhotoKeyChange` nach dem Update konnte nie greifen: Er hängt `next` an die alte `kid`, der Hook (`vault.ValidPhotoEnc`) verlangt aber `kid` = Kennung des Kontos, die dann schon neu ist; der Batch scheiterte still. Neu `rewrapPhotoKeyChange` in `photos.js`: Foto-Schlüssel mit dem alten DEK auspacken und gleich als `kid`/`wk` mit dem neuen einpacken (Dateien und IVs bleiben), solange der alte Schlüssel im Speicher liegt. Test gegen den Fake, der wie der Hook `kid` = Konto-`kid` durchsetzt (der alte Weg scheitert dort, der neue liefert ein mit dem neuen Schlüssel lesbares Foto ohne `next`).
- **A4 Löschen während eines Uploads:** neu `deletePending(clientId, removeServer)` in `outbox.js`. Läuft ein Upload, `busy`, ohne die Server-Einheit anzufassen; sonst verschwindet der Eintrag zuerst (synchron) und dann die Server-Einheit, sodass ein währenddessen startender Upload nichts über 404 neu anlegt; scheitert das Löschen am Server, kommt der Eintrag unverändert zurück. Die Bearbeiten-Seite nutzt es.
- **A5 Puls bei vollem Speicher:** Die Einheit liest die Messwerte jetzt nur (`samples`) und stoppt die Aufzeichnung erst nach dem Ablegen. Scheitert es, zeichnet der Gurt nach „Zurück“ weiter auf, ein zweiter Versuch hat alle Werte (statt eines in der Seite gehaltenen, abgeschnittenen Stands). Entscheidung: lieber erst nach dem Ablegen stoppen als nach „Zurück“ neu starten und zusammenführen, weil der native Recorder beim Stoppen seine Datei löscht und ein Neuladen dazwischen sonst die ersten Werte verlöre. E2E in `hr.spec.js`.
- **A6 „Erneut hochladen“:** `retryPendingPhoto` hebt `sealed` nur noch bei genau dem Hinweis `SEALED_RESET_TEXT` auf; nach jeder anderen Abweisung (z. B. Grenze 500) bleibt die Marke, und ein späteres Zurücksetzen lädt das Foto wieder nicht still unverschlüsselt hoch (Test schlug mit dem alten Code fehl).
- **A11 Timer am Höchstwert:** Ist ein Timer mit 180 min abgelaufen, ist „Weiter“ gesperrt (`disabled`, `aria-describedby`) und darunter steht „Höchstens 180 min je Teil – die Zeit ist um.“, bei Zone-2-Blöcken mit „Für mehr Zeit: „Weiteres Gerät“.“ E2E in `fortschritt.spec.js`.
- **A12 Fotos mit `user`:** Statt das Protokoll zurückzunehmen, tragen wartende Fotos jetzt wirklich `user` (auch beim Umladen an der Grenze); der Upload überspringt Fotos eines anderen Kontos, ältere ohne `user` gelten als eigene (Unit-Test). Damit stimmt der Satz unter A12 oben.
- **`steps.js`:** Der Kommentar „45 s“, … steht wieder direkt über `pauseLabel`.
- **Tests nach der Prüfung:** Go alle Pakete grün (`go vet`, `go test -count=1 ./...`); Unit 1193 von 1193 (neu: `photos.test.js` Umpacken nach dem Update und Fotos mit `user`, `outbox.test.js` `deletePending`; erweitert: `photos.test.js` A6, `vaultSetup.test.js` A7); Build ohne Fehler; E2E der geänderten Bereiche (Port 4178: `hr.spec.js`, `fortschritt.spec.js`, `edit.spec.js`, `fotos.spec.js`, `fotos-vault.spec.js`, `sicherheit.spec.js`) 77 von 77, darunter neu „Speicher voll beim Speichern: Puls zeichnet weiter auf …“ und „Timer am Höchstwert 180 min …“. Den vollen E2E-Lauf macht die CI.
- **CLAUDE.md** gegen den Code gelesen und nachgezogen (outbox.js `deletePending`, photos.js `rewrapPhotoKeyChange`/`user`/`sealed`, photoQueue.js Felder, vaultSetup.js A7, Einheit Timer-Höchstwert und Puls).

## Offen
- Keine.
