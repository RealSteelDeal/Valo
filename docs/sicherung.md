# Sicherung und Wiederherstellung

Stand 13. 12. 2026. Was gesichert wird, wo es liegt, wie man prüft, dass es läuft, und wie man zurückspielt.

## 1 Was es gibt

| Sicherung | Rhythmus | Ort | Schützt vor |
| --- | --- | --- | --- |
| PocketBase-Sicherung (`pb_data` als ZIP: Datenbank, Fotos, Bilder der Meldungen) | täglich 02:17 UTC, 7 Stück (Settings → Backups) | `pb_data/backups` auf dem VPS | Fehler in den Daten, missglückte Migration |
| Dieselbe Sicherung verschlüsselt (age, Passphrase) | gleich danach, ebenso viele | Cloudflare R2, Bucket in der EU-Jurisdiktion | Verlust des VPS oder des Hoster-Kontos |
| VM-Sicherung des Hosters | wöchentlich (gesehen 28. 11. und 6. 12. 2026), Aufbewahrung unbelegt | beim Hoster, im selben Konto | Defekt der VM |

Verschlüsselt wird, weil die App zusagt: „keine deiner Angaben lesbar an andere Dienste“ (`ONBOARDING_FACTS` in `privacy.js`, gezeigt im Onboarding; nicht der Wortlaut der Einwilligung a1) (Entscheidung des Nutzers 13. 12. 2026). Cloudflare sieht nur Chiffrat. Die eingebaute S3-Ablage von PocketBase lädt unverschlüsselt hoch und ist deshalb gesperrt (Settings → Backups → S3 lehnt der Server ab).

Nicht in der Sicherung: `pb_data/tl_private/` (Lösch-Liste, Server-Geheimnis für Codes). Geht der VPS ganz verloren, sind offene Einladungs- und Reset-Codes ungültig (neu erzeugen), und ein Konto, das nach der letzten Sicherung gelöscht wurde, kommt mit ihr zurück und muss noch einmal gelöscht werden (Dashboard → `users`).

**Ohne Passphrase ist jede Sicherung bei Cloudflare wertlos.** Sie liegt im Passwortmanager des Betreibers, zusammen mit den R2-Zugangsdaten, und zusätzlich in `tl_offsite` am Server.

## 2 Einrichten (einmalig)

1. **Cloudflare:** Konto anlegen bzw. anmelden und die E-Mail-Adresse bestätigen (vorher zeigt R2 nur „Verify your account“), dann R2 aktivieren: „Add R2 subscription to my account“ (bis 10 GB kostenlos; das Abo nimmt die Bedingungen an und braucht ein hinterlegtes Zahlungsmittel, deshalb klickt das der Nutzer selbst).
2. **Bucket:** R2 → Create bucket, Name `valo-backup`, Location „Specify jurisdiction“ → **EU** (nachträglich nicht änderbar).
3. **Schlüssel:** R2 → Manage API tokens → Create API token, Berechtigung „Object Read & Write“, nur für `valo-backup`. Access Key ID und Secret Access Key notieren; Endpoint für die EU: `https://<ACCOUNT_ID>.eu.r2.cloudflarestorage.com`.
4. **Passphrase:** im Passwortmanager eine Zufalls-Passphrase mit mindestens 32 Zeichen erzeugen und dort mit den Werten aus 3 speichern.
5. **Eintragen:** `https://training.schuetters.at/_/` → Collections → `tl_offsite` → New record: `enabled` an, `endpoint`, `bucket` (`valo-backup`), `region` leer lassen (= `auto`), `access_key`, `secret`, `passphrase`. Speichern. Nie in einen Chat, ins Repo oder als Umgebungswert.
6. **Prüfen:** Nach etwa einer Minute `https://training.schuetters.at/api/about` öffnen: `backups.offsite` nennt den Anbieter (seit Prüfung C2 nur „Cloudflare R2 (EU)“, ohne Konto-Kennung aus dem Rechnernamen), `backups.offsite_last` und `backups.offsite_verified` tragen die Zeit der jüngsten Sicherung. Der Server hat sie dafür hochgeladen, zurückgeholt, entschlüsselt und geprüft.

## 3 Prüfen, dass es läuft

`GET /api/about` → `backups`:

- `last` / `verified`: jüngste lokale Sicherung bzw. die zuletzt geprüfte (Archiv ganz gelesen, Datenbank geöffnet, `PRAGMA integrity_check`, Konten gezählt).
- `offsite_last` / `offsite_verified`: dasselbe für Cloudflare; geprüft wird nach Zurückholen und Entschlüsseln.
- Gleiche Zeiten = in Ordnung. `last` älter als etwa 26 Stunden = Lauf ausgefallen. `verified` bleibt zurück = jüngste Sicherung nicht lesbar. Log im Dashboard: „Upload fehlgeschlagen“, „jüngste Sicherung nicht lesbar“, „Prüfung fehlgeschlagen“. Seit 25. 12. 2026 schickt der Server außerdem allen Superusern eine Mail „Sicherung außerhalb des Servers fehlgeschlagen“, wenn Upload oder Prüfung nach einer Sicherung scheitern (braucht den Mail-Versand); alte Sicherungen im Speicher fallen erst weg, wenn die neue geprüft ist.

Geprüft wird nach jeder Sicherung und bei jedem Start. Bei Cloudflare bleiben so viele Sicherungen wie lokal (Max keep), damit die Frist auf `/datenschutz` für beide gilt.

## 4 Zurückspielen

**Einzelner Stand, Server läuft:** Dashboard → Settings → Backups → Sicherung wählen → „Restore“. Der Server startet neu. `tl_private` bleibt stehen, Konten aus der Lösch-Liste löscht der Start erneut.

**Stand von Cloudflare, Server läuft** (z. B. lokal beschädigt): im Terminal des VPS

```
docker exec trainingslog /pb/pocketbase offsite list --dir=/pb/pb_data
docker exec trainingslog /pb/pocketbase offsite pull --dir=/pb/pb_data            # jüngste
docker exec trainingslog /pb/pocketbase offsite pull <name> --dir=/pb/pb_data     # bestimmte
```

`pull` holt, entschlüsselt, prüft und legt das ZIP nach `pb_data/backups`; danach im Dashboard „Restore“.

**VPS verloren:**

1. Neuen VPS mit Docker, Caddy und Netzwerk `web` aufsetzen, Projekt `/docker/trainingslog` mit `docker-compose.yml` und `.env` anlegen (README → Deployment), Container starten.
2. In der Cloudflare-Konsole die jüngste Sicherung (`….zip.age`) herunterladen, Namen nicht ändern, nach `/docker/trainingslog/pb_data/` kopieren.
3. Entschlüsseln (fragt nach der Passphrase; ohne Eingabe liest `offsite decrypt` sie aus dem Umgebungswert `TL_BACKUP_PASSPHRASE`):
   `docker exec -it trainingslog /pb/pocketbase offsite decrypt /pb/pb_data/<name>.zip.age /pb/pb_data/backups/<name>.zip`
   Alternativ am eigenen Rechner mit dem Werkzeug `age -d`.
4. Superuser anlegen: `docker exec trainingslog /pb/pocketbase superuser upsert <mail> <passwort> --dir=/pb/pb_data`, im Dashboard Settings → Backups → „Restore“.
5. Anmelden mit einem bisherigen Konto, `/api/about` prüfen (`operator_ok`, `ip_header`, `offsite_verified`). `tl_offsite` steckt in der Sicherung und gilt sofort wieder. DNS auf den neuen VPS zeigen lassen.

## 5 Geübt

- 13. 12. 2026, lokal mit dem gebauten Server: Sicherung in einen leeren Ordner entpackt, Server darauf gestartet, Anmeldung mit dem Konto aus der Sicherung klappt (Abschnitt 4 „VPS verloren“, Schritte 3–5 ohne Verschlüsselung).
- 13. 12. 2026, lokal mit Test-S3: `tl_offsite` eingetragen, Upload, Prüfung, `offsite list`, `offsite pull` in einen frischen Ordner, `offsite decrypt` einer heruntergeladenen Datei, falsche Passphrase wird abgewiesen, eingebaute S3-Ablage abgewiesen.
- 13. 12. 2026, live: R2 eingerichtet (Bucket `valo-backup`, EU), `/api/about` meldet `offsite_last` = `offsite_verified` = jüngste Sicherung (02:17 UTC). Im Terminal des VPS `offsite list` (eine Datei `@auto_pb_backup_trainingslog_20261213021700.zip.age`) und `offsite pull`: geholt, entschlüsselt, geprüft, „Konten: 1“. Das Einspielen samt Anmeldung ist nur lokal geübt (erster Punkt).
