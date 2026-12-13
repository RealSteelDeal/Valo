# Sicherung und Wiederherstellung

Stand 13. 12. 2026. Was gesichert wird, wo es liegt, wie man prüft, dass es läuft, und wie man zurückspielt.

## 1 Was es gibt

| Sicherung | Rhythmus | Ort | Schützt vor |
| --- | --- | --- | --- |
| PocketBase-Sicherung (`pb_data` als ZIP: Datenbank, Fotos, Bilder der Meldungen) | täglich 02:17 UTC, 7 Stück | ohne S3: `pb_data/backups` auf dem VPS; mit S3: nur im S3-Speicher | Fehler in den Daten, missglückte Migration; mit S3 auch Verlust des VPS oder des Hoster-Kontos |
| VM-Sicherung des Hosters | wöchentlich (gesehen 28. 11. und 6. 12. 2026), Aufbewahrung unbelegt | beim Hoster, im selben Konto | Defekt der VM |

Nicht in der PocketBase-Sicherung: `pb_data/tl_private/` (Lösch-Liste, Server-Geheimnis für Codes). Geht der VPS ganz verloren, sind offene Einladungs- und Reset-Codes ungültig (neu erzeugen), und ein Konto, das nach der letzten Sicherung gelöscht wurde, kommt mit ihr zurück und muss noch einmal gelöscht werden (Dashboard → `users`).

## 2 Sicherung außerhalb des VPS einschalten (einmalig)

Die Zugangsdaten stehen nur in den PocketBase-Einstellungen, nie im Repo und nie in einem Chat.

1. Beim Speicheranbieter einen privaten Bucket in einer EU-Region anlegen und einen Zugangsschlüssel erzeugen, der nur diesen Bucket lesen und schreiben darf.
2. `https://training.schuetters.at/_/` → Settings → Backups → „Store backups in S3 storage“ einschalten, Endpoint, Bucket, Region, Access key und Secret eintragen, speichern. Das Dashboard prüft die Verbindung.
3. Dort „Initialize new backup“ auslösen.
4. `https://training.schuetters.at/api/about` öffnen: `backups.offsite` nennt den Rechnernamen des Speichers, `backups.last` und `backups.verified` tragen die Zeit von eben.

Ab dann legt PocketBase neue Sicherungen nur noch im S3-Speicher ab. Die bisherigen lokalen entfernt der Server selbst, sobald eine jüngere im S3-Speicher liegt und sich zurücklesen ließ.

## 3 Prüfen, dass es läuft

`GET /api/about` → `backups`:

- `last`: Stand der jüngsten Sicherung. Älter als etwa 26 Stunden heißt: Der letzte Lauf ist ausgefallen (Log im Dashboard, „Sicherung fehlgeschlagen“).
- `verified`: Stand der jüngsten Sicherung, die der Server aus dem Speicher zurückgeholt, ganz gelesen und deren Datenbank er geöffnet hat (`PRAGMA integrity_check`, Zahl der Konten). Gleich `last` heißt in Ordnung. Bleibt er zurück, ist die jüngste Sicherung nicht lesbar („jüngste Sicherung nicht lesbar“ im Log).
- `offsite`: Rechnername des S3-Ziels, leer = nur lokal.

Die Prüfung läuft nach jeder Sicherung und bei jedem Start des Servers.

## 4 Zurückspielen

**Einzelner Stand, Server läuft:** Dashboard → Settings → Backups → Sicherung wählen → „Restore“. Der Server startet neu. `tl_private` bleibt stehen, Konten aus der Lösch-Liste löscht der Start erneut.

**VPS verloren:**

1. Neuen VPS mit Docker, Caddy und Netzwerk `web` aufsetzen, Projekt `/docker/trainingslog` mit `docker-compose.yml` und `.env` anlegen (README → Deployment), Container noch nicht starten.
2. Die jüngste Sicherung in der Konsole des Speicheranbieters herunterladen, Namen nicht ändern.
3. Das ZIP nach `/docker/trainingslog/pb_data/` entpacken (`data.db`, `auxiliary.db`, `storage/` liegen dann direkt darin).
4. Container starten. Anmelden mit einem bisherigen Konto, `/api/about` prüfen (`operator_ok`, `ip_header`, `backups.offsite`). Die S3-Einstellung steckt in der Sicherung und gilt sofort wieder.
5. DNS auf den neuen VPS zeigen lassen.

## 5 Geübt

- 13. 12. 2026, lokal mit dem gebauten Server: Konto angelegt, Sicherung über `POST /api/backups`, ZIP in einen leeren Ordner entpackt, Server darauf gestartet, `/api/health` in Ordnung, Anmeldung mit dem Konto aus der Sicherung klappt. Das entspricht Abschnitt 4 „VPS verloren“, Schritte 3 und 4.
- Offen: dieselbe Probe mit einer echten Sicherung aus dem S3-Speicher, sobald er eingerichtet ist.
