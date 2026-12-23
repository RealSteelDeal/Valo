# Prüfung Server und Sicherheit, Umsetzung (23. 12. 2026)

Auftrag Lukas 23. 12. 2026: kompletter Code-Review. Der Teil Backend und Betrieb ergab 0 hohe, 6 mittlere und 13 niedrige Funde sowie 9 Abweichungen der Doku (Stand `main` 13bb259; alle 43 Go-Dateien ohne Tests, 62 Migrationen, Dockerfile, Compose, beide Workflows; unabhängige Gegenprüfung mit laufendem Server). Lukas wählte am 23. 12. „ja“ zu: erst das Ausrollen (P3), dann Push (P1), dann Obergrenzen (P2).

## P3 Ausrollen und CI

- **M6:** „Run workflow“ auf einem Arbeitszweig veröffentlichte dessen Image als `latest`; das nächste Update am VPS hätte ungemergten Code ausgerollt. Anmelden und Veröffentlichen sind jetzt an `refs/heads/main` gebunden, ebenso der TestFlight-Upload in `ios.yml`.
- **N1:** Veröffentlicht wurde ein zweiter Bau, nicht das geprüfte Image. Jetzt `docker tag`/`docker push` von `valo:test`. `deploy` schreibt die vorher laufende Version in die Zusammenfassung; der Rückweg steht in der README („Zurück auf die vorige Version“). Nicht umgesetzt: `IMAGE` auf dem VPS auf den Commit festlegen (Eingriff am Server, Backlog).
- **N13:** Nach dem Ausrollen prüft der Lauf `/api/about` (`operator_ok`, `ip_header`, `version`), wie es `CLAUDE.md` verlangt.
- **N3 (Teil):** `packages: write` nur noch im Job `image`, Zeitlimit je Job (25/50/10/40/20 min). Nicht umgesetzt: Actions auf Commit-SHA und Basis-Images mit Digest (aus der Cloud-Sitzung nicht nachschlagbar, Backlog).

Folgenprüfung: `grep` nach `event_name != 'pull_request'` in beiden Workflows: drei Stellen, zwei geändert, die dritte (`deploy`) prüfte `main` schon. README „Automatisches Ausrollen“, `CLAUDE.md` (Deployment 2 und 3), `struktur-tests-und-rest.md` nachgezogen.

## P1 Push härten

- **M1:** `/api/push/subscribe` prüfte nur `https://`; `/api/push/test` gab den Fehler des HTTP-Clients zurück (`dial tcp 127.0.0.1:1: connect: connection refused`). Jetzt: Liste der Push-Dienste (`pushHosts`: `fcm.googleapis.com`, `jmt17.google.com`, `android.googleapis.com`, `*.push.services.mozilla.com`, `*.push.apple.com`, `*.notify.windows.com`), Rechnername nur in einer Schreibweise (klein, ohne Port und Schlusspunkt), eigener HTTP-Client ohne Weiterleitungen, der beim Verbinden nur öffentliche Adressen zulässt (auch keine Carrier-NAT-, Test-, NAT64- und 6to4-Bereiche), feste deutsche Antworten (T4). Die Liste ist von der App festgelegt (G); ein unbekannter Dienst steht mit Rechnernamen im Log.
- **M2:** `push_jobs.error` fasst 500 Zeichen; ein längerer Text ließ das Speichern still scheitern, der Job lief alle 2 s erneut. Der Text wird gekürzt; scheitert das Speichern trotzdem, steht es im Log, der Job wird ohne Text abgeschlossen. Gelöscht wird er nicht, sonst plante der Zeitplan eine schon verschickte Erinnerung neu.
- **N10:** Der gespeicherte Fehlertext enthielt die volle Adresse des Abos und landete im Export. Gespeichert wird nur noch „Push-Dienst nicht erreichbar“, „Push-Dienst antwortet <Status>“ bzw. bei Fehlern am eigenen Server „Serverfehler“ (Einzelheiten im Log). Bereits gespeicherte Texte bleiben (keine Datenänderung nebenbei).
- **M3 a/d:** je Konto höchstens 10 Abos (zuerst weicht das mit den meisten Fehlern in Folge, dann das älteste), Limits je Minute (5 Tests, 120 geplante Mitteilungen, 20 Abo-Anfragen), höchstens 200 offene Jobs, Körper 16 kB; `RunDue` läuft nur einmal zugleich.
- **N6:** Ein zweites VAPID-Schlüsselpaar entsteht nur noch, wenn `push_keys` leer ist.
- **Abweichung vom Vorschlag (M3 b):** Nach zehn Fehlern gelöscht wird nur ein Abo, dessen Dienst nicht in der Liste steht. Alle anderen Fehler zählen weiter nur in `failures`. Grund: Der Client meldet ein am Server gelöschtes Abo erst wieder an, wenn der Browser es erneuert (`refreshPush`); 401/403 kommen auch vom eigenen Server (VAPID-Schlüssel, Uhr) und hätten dann die Mitteilungen aller Konten still abgeschaltet. Offen im Backlog: Der Client meldet sein Abo regelmäßig neu, dann darf der Server abgelehnte löschen.
- **M3 c:** Erledigte Jobs (gesendet oder storniert) löscht der Server täglich 03:27 UTC, 30 Tage nach ihrer letzten Änderung (`Cleanup`, `jobKeep`, G); offene bleiben. Der Zeitplan erkennt schon Verschicktes an der `ref` des Tages bzw. der Kalenderwoche, 30 Tage reichen dafür. Die Datenschutzerklärung nannte „bis dein Konto gelöscht wird“; den neuen Satz bringt Fassung 20 im Doku-Abgleich (PR 229). Beide PRs gehen deshalb nur gemeinsam live.

Folgenprüfung: Gleiches Muster „Server ruft eine vom Konto genannte Adresse auf“: nur noch der S3-Endpunkt der Sicherung, den allein der Betreiber im Dashboard einträgt; keine weiteren Fundstellen. `err.Error()` in Antworten der eigenen Routen (`grep` in `backend/`): keine weiteren Fundstellen in `push`; Client: `actionError` zeigt Texte der Push-Routen unverändert (`OWN_ROUTE`), deshalb ganze deutsche Sätze. E2E-Mock unverändert (er prüft keine Abo-Adressen).

## P2 Obergrenzen

- **M5:** `1798992401_batch_body_size.js` setzt `batch.maxBodySize` auf 5 MB. Größte Anfrage der App: Einheit mit Pulsreihe (200 kB) und bis zu 100 Sätzen; Dateien gehen nie über Batch. **Revision** gegenüber dem Bericht: kein `request_body`-Limit in Caddy, weil das Hochladen einer Sicherung im Dashboard größer ist als jede sinnvolle Grenze.
- **M4:** Hook `account/keys.go`: Ein Konto legt Übungen und Routinen nur ohne `key` oder mit `<name>.u.<eigene ID>` an und ändert `key` nicht. Der Client bildet die Schlüssel schon so (`exerciseKey`, `routineKey`, Kopien `gk.u.<ID>`). Am Bestand nicht prüfbar (Live-Daten sind aus der Cloud-Sitzung nicht erreichbar); bestehende Datensätze bleiben deshalb unberührt, auch mit anderem Schlüssel, solange er sich nicht ändert.
- **N8:** eigener Deckel je Weg (Einladung, Reset), Warnung im Log, wenn er erreicht ist. Unverändert (G): fünf falsche Reset-Codes entwerten die offenen Codes des Kontos.
- **N4:** „E-Mail schon vergeben“ je Einladungscode höchstens 5-mal je Stunde, danach 429 für jede E-Mail; der Platz wird vor der Prüfung belegt, damit gleichzeitige Anfragen nicht vorbeikommen.
- **N9:** `/api/account/reset` liest bei unbekannter E-Mail Geheimnis und Datenbank wie bei bekannter. Rest: Bei bekanntem Konto folgt nach einem falschen Code der Zähler je Konto und ab dem fünften Fehlversuch das Widerrufen der offenen Codes (Datenbank); nicht gemessen.

Folgenprüfung: Weitere frei wählbare, global eindeutige Felder: `sessions.client_id` und `activities.client_id` sind je Konto eindeutig, `hr_keys` und `invites` schreibt nur Go; keine weiteren Fundstellen. Smoke-Test der CI um einen zweiten Schritt „Grenzen“ ergänzt (Batch 6 MB 413, Abo auf `127.0.0.1` 400 und bei Apple 200, fremder Schlüssel `key_owner`). Falle: Im ersten Schritt eingefügt, wurde dessen `run` länger als 21 000 Zeichen; GitHub lehnte den ganzen Workflow ab, ohne einen Job zu starten (Lauf „failure“ mit dem Dateinamen als Titel). Der erste Schritt liegt bei rund 20 450 Zeichen; neue Prüfungen gehören in den zweiten.

Alte Clients: Keine Antwort ändert ihr Format. Wer mehr als 120 Mitteilungen je Minute plant, bekommt 429; der Client versucht das nicht erneut (`post` in `push.js` stellt nur Netzfehler in die Warteschlange), die eine Mitteilung entfiele. Beim Tippen ist die Grenze nicht erreichbar.

iOS: Alles liegt im Server und in der CI. Die iPhone-App nutzt kein Web Push; die Web-App am iPhone meldet Abos bei `web.push.apple.com` an, das in der Liste steht.

## Gegenprüfung

Unabhängiger Durchgang ohne Kenntnis der Umsetzung, mit laufendem Server: kein hoher Fund, die Sperren ließen sich nicht umgehen (26 Schreibweisen der Abo-Adresse, Schlüssel über Batch, Update und Schreibweisen, Batch-Körper). 3 mittlere und 12 niedrige Funde, eingearbeitet: Löschregel der Abos (siehe oben), Reihenfolge beim Verdrängen, „E-Mail vergeben“ bei gleichzeitigen Anfragen (30 gleichzeitig: höchstens 5), Limit vor der Log-Warnung, eine Warnung je Stunde am Deckel, „Serverfehler“ statt roher Texte, offene Jobs ohne den ersetzten gezählt, eine Schreibweise je Adresse, weitere gesperrte Adressbereiche, Länge 2000 wie im Schema, kein Löschen von Jobs, Texte in README und Protokoll. Nicht umgesetzt (Backlog): Der Client hält `key_owner`/`key_fixed` für einen doppelten Schlüssel (`uniqueKeyError`, heute nicht erreichbar).

## Geprüft

`go vet ./...`, `go test ./...` (12 Pakete), neuer Server lokal von außen: anonymer Batch mit 6 MB 413, Abo auf `https://127.0.0.1:1/intern` 400, Übung mit Schlüssel `zukunft_global` `key_owner`, Abo bei `web.push.apple.com` 200, Testmitteilung ohne erreichbaren Dienst mit festem Text. Nicht geprüft: das Ausrollen selbst (läuft erst auf `main`), Docker-Bau und Smoke-Test (erst in der CI), echte Zustellung über die Push-Dienste (am Gerät).
