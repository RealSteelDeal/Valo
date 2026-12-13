# 13. 12. 2026 – Sicherung: Prüfung und verschlüsselte Ablage außerhalb des VPS

Vom Nutzer am 13. 12. 2026 freigegeben (Schritt 1 aus „Valo professionalisieren und optimieren“). Ablauf und Wiederherstellung: [`docs/sicherung.md`](../sicherung.md).

## Ausgangslage

Die tägliche PocketBase-Sicherung (02:17 UTC, 7 Stück) lag bisher nur in `pb_data/backups` auf dem VPS. Daneben macht der Hoster VM-Sicherungen im selben Konto, Aufbewahrung unbelegt. Niemand prüfte, ob eine Sicherung lesbar ist.

## Was gebaut ist

- **`backend/account/backups.go`:** `/api/about` → `backups.offsite` (Rechnername des S3-Ziels, leer ohne S3), `backups.last`, `backups.verified`. Stand beim Start (im Hintergrund) und nach jeder Sicherung (`OnBackupCreate`).
- **`backend/account/backupcheck.go`:** jüngste Sicherung aus dem Backup-Speicher zurückholen, ZIP ganz lesen (CRC), `data.db` öffnen, `PRAGMA integrity_check`, Konten zählen.
- **Übergang zu S3:** Lokale Sicherungen von vor dem Umschalten verwaltet PocketBase nicht mehr. Sie zählen für die Lösch-Liste mit und fallen weg, sobald eine jüngere, geprüfte im S3-Speicher liegt.

## Entscheidungen (alle (G))

- **Eingebaute PocketBase-Sicherung mit S3 statt eigenem Werkzeug:** kein zweiter Dienst am VPS, Zurückspielen über das Dashboard.
- **Zugangsdaten im Dashboard statt als Umgebungswert:** Sie laufen so durch keinen Chat und keine Compose-Datei, und das Projekt am VPS muss nicht neu angelegt werden.
- **Nur der Rechnername in `/api/about`:** genug, um das Ziel zu prüfen und auf der Datenschutzseite gegen den genannten Anbieter zu halten; Bucket und Schlüssel bleiben am Server.
- **`tl_private` bleibt außerhalb der Sicherung** (wie bisher): Folgen bei Verlust des VPS in `docs/sicherung.md` Abschnitt 1.

## Zweiter Schritt (PR 151): verschlüsselt nach Cloudflare R2

- **Nutzer:** Anbieter Cloudflare (13. 12. 2026, „Ich hätte gerne Cloudflare“), danach Karte „Verschlüsselt hochladen“.
- **Revision gegenüber PR 150:** Dort war die eingebaute S3-Ablage von PocketBase vorbereitet (`offsite` aus Settings → Backups → S3, Aufräumen verwaister lokaler Sicherungen). Sie lädt unverschlüsselt hoch; das bräche die Zusage in Einwilligung a1 („keine deiner Angaben lesbar an andere Dienste“). Ersetzt durch das Paket `backend/offsite`; die eingebaute Ablage lehnt der Server jetzt ab.
- **Gebaut:** `offsite.go` (age mit Passphrase, Upload, Aufräumen nach Max keep, Zurückholen und Prüfen, Stand für `/api/about`), `check.go` (aus `account/backupcheck.go`), `names.go` (Stand aus dem Namen, auch `.zip.age`), `cmd.go` (`offsite list|pull|decrypt`), Migration `1798128000_offsite.js` (`tl_offsite`, nur Superuser). Lösch-Liste zählt die Sicherungen bei Cloudflare mit.
- **Datenschutz Fassung 12:** Cloudflare, Inc. als Auftragsverarbeiter unter „Wer Daten bekommt“ (EU-Speicher, nur Chiffrat, DPF und Standardvertragsklauseln laut Cloudflare-DPA), Änderungsliste. Einwilligungstexte unverändert.
- **(G):** Passphrase statt Schlüsselpaar (der Nutzer braucht kein Zusatzwerkzeug, `offsite decrypt` steckt im Server-Programm; `age -d` geht auch); scrypt 2^15 statt 2^18 (32 statt 256 MiB Speicher am VPS, bei einer langen Zufalls-Passphrase ohne Nachteil); Mindestlänge 24 Zeichen; bei Cloudflare so viele Sicherungen wie lokal, damit die Frist auf `/datenschutz` stimmt.

## Einrichtung (13. 12. 2026, ohne Code)

- **Nutzer:** E-Mail bei Cloudflare bestätigt, R2-Abo (Gratisstufe) selbst abgeschlossen, Token erzeugt, Passphrase im Passwortmanager, `tl_offsite` im Dashboard eingetragen. Claude hat im Browser des Nutzers den Bucket `valo-backup` (Jurisdiktion EU) angelegt und das Token-Formular vorbereitet (Object Read & Write, nur dieser Bucket); Geheimnisse liefen nicht durch den Chat.
- **Geprüft:** `/api/about` (`offsite` = EU-Endpoint, `offsite_last` = `offsite_verified` = 2026-12-13T02:17:00Z), im Bucket eine Datei `….zip.age` (1,3 MB); Probe im Terminal des VPS: `offsite list` und `offsite pull` bestanden („Konten: 1“). Die Hostinger-API kann keine Befehle im Container ausführen, deshalb hat der Nutzer die Probe selbst eingegeben.
- **Doku:** `docs/sicherung.md` Abschnitt 2 (E-Mail-Bestätigung, R2-Abo) und 5.

## Offen

- Einspielen einer Sicherung aus R2 auf einem frischen Server mit Anmeldung (bisher nur lokal mit einer lokalen Sicherung geübt).

## Prüfung

- PR 150: Go `go test ./account/ ./push/` grün; Wiederherstellung lokal durchgespielt (`docs/sicherung.md` Abschnitt 5).
- PR 151: `go test ./...` grün (neu `offsite_test.go` gegen gofakes3: Upload nur verschlüsselt, Aufräumen, Prüfung, kaputte Sicherung, falsche Passphrase, Catchup, Sperre der eingebauten Ablage); Ende-zu-Ende mit dem gebauten Server und Test-S3 (`docs/sicherung.md` Abschnitt 5); `npm run test:unit` 1350/1350; E2E `datenschutz`, `fotos`, `freunde`, `coach`, `katalog`, `willkommen` 69/69.

iOS: keine Änderung.
