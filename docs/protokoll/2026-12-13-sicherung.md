# 13. 12. 2026 – Sicherung: Prüfung und Vorbereitung für ein Ziel außerhalb des VPS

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

## Offen

- Wahl des Speicheranbieters (Nutzer), Bucket und Schlüssel eintragen.
- Danach Datenschutz Fassung 12 (Anbieter als Empfänger) und Probe mit einer echten Sicherung.

## Prüfung

- Go: `go test ./account/ ./push/` grün (neu `TestOffsiteHost`, `TestSupersededLocalBackups`, `TestBackupStateLocal`, `TestCheckBackupZip`).
- Wiederherstellung lokal durchgespielt (`docs/sicherung.md` Abschnitt 5).

iOS: keine Änderung.
