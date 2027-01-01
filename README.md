# Valo

Valo (bis 6. 12. 2026 „Trainingslog“; seit 9. 12. 2026 heißen auch Repository, Go-Modul und Kurzbefehl so, nur Bundle-ID, Image, Container und VPS-Projekt heißen weiter `trainingslog`): Web-App zum Erfassen und Auswerten von Trainingseinheiten. Läuft im Browser und lässt sich als App installieren (PWA). Mehrbenutzerfähig, vorerst ein Konto.

**Stack:** PocketBase 0.40.6 als Go-Programm (Backend, SQLite, Login, REST-API, Admin-Oberfläche, Web Push) · SvelteKit 3 + Svelte 5 als statische PWA · Docker.

PocketBase liefert das gebaute Frontend selbst aus. Ein einziger Container reicht; HTTPS macht der vorhandene Caddy auf dem VPS.

## Aufbau

```
backend/pb_migrations/      Datenbankschema + Startdaten (Übungen mit Muster, Hauptmuskel und Belastung, Standardvorlagen, Hilfetexte) + Umstellung auf Routinen
backend/main.go, push/      PocketBase + Push-Versand (Pausen, Timer, Erinnerungen, Wochenrückblick)
web/src/lib/                Datenzugriff, Routinen, Wochenplan und Soll, Übungskatalog, Offline-Outbox, laufende Einheit, Push,
                            Sätze je Muskelgruppe, Trainingsprofil, Plan-Check, Tipps mit Quellen, Planvorschlag, Gewichtsschritte
web/src/routes/             Start (/), Einheit (/einheit), Einheiten bearbeiten und nachtragen (/einheiten/bearbeiten), Verlauf (/verlauf; alte Pfade /auswertung und /einheiten leiten dorthin), Körper (/koerper),
                            Einstellungen (/einstellungen, Trainingsprofil /einstellungen/training), Plan mit Wochenplan und Routinen (/plan, Editor /plan/routine, Übungen /plan/uebungen)
tools/import-artifact.mjs   Import der Daten aus dem claude.ai-Artefakt
docs/                       Spezifikationen und Trainer-Bericht mit Quellen (anonymisiert, Planungsstand vor der Umsetzung)
Dockerfile                  baut Frontend und PocketBase in ein Image
docker-compose.yml          Container im Netzwerk "web" hinter dem vorhandenen Caddy
caddy-snippet.txt           Eintrag für /docker/caddy/Caddyfile
.github/workflows/image.yml testet (inkl. Lint, svelte-check, Audits, Secret-Scan, Trivy, Lighthouse) und baut das Image bei jedem Pull Request; auf main zusätzlich Push nach ghcr.io und Ausrollen
.github/dependabot.yml      wöchentliche Updates für npm, Go, Actions und Docker-Basis-Images
.github/workflows/ios.yml   iPhone-App, nur von Hand: Simulator-Build; mit Secrets Archiv und Upload zu TestFlight
```

## Offline-Verhalten

- Die laufende Einheit liegt im Browser-Speicher. Neuladen, Bildschirmsperre oder Funkloch verlieren nichts; Timer rechnen mit Zeitstempeln und laufen im Hintergrund weiter.
- „Speichern“ im Abschluss legt die Einheit in eine Outbox. Sie wird hochgeladen, sobald Netz und Anmeldung da sind. Jeder Schritt wird gemerkt, ein Abbruch mittendrin erzeugt keine Duplikate (`client_id`). Nachgetragene Einheiten (/einheiten → „Nachtragen“) gehen wie gespeicherte über die Outbox, auch offline.
- Übungen, Routinen und Vorwerte werden zwischengespeichert, damit eine Einheit auch offline startet. Die Einheit kopiert den Plan beim Start; Änderungen an der Routine wirken erst bei der nächsten.
- Kontoeinstellungen wie Notizen, Körperdaten, Profil, Scheibenrechner, Gewichtsschritte, Trainingsprofil und Tipp-Zustand werden lokal zuerst gespeichert und mit Netz nachgereicht.
- Routinen, eigene Übungen und der Wochenplan werden nur mit Netz gespeichert, ebenso Routinen aus „Plan vorschlagen“. Im Routineneditor bleibt ein lokaler Entwurf, bis wieder Netz da ist.

## Datenmodell

| Collection | Inhalt | Zugriff |
|---|---|---|
| `exercises` | Übungen (`key`, Name, Art inkl. Dehnen, Hinweis, Muskelgruppen mit Hauptmuskel, Bewegungsmuster, Belastungen wie „Arm über Schulterhöhe“, Erfassungsart Gewicht × Wdh / Gegengewicht / Nur Wiederholungen / Zeit, benötigte Ausrüstung, archiviert) | global oder eigene |
| `templates` | Routinen: Blöcke (Cardio, Übungen, Checkliste, Dehnen; `format` 2), archiviert. Die globalen Standardvorlagen haben noch Phasen und dienen als Startpunkt | global oder eigene |
| `sessions` | Einheit: Routinenname, Start, Dauer, Volumen, Schulter 0–10, Anstrengung, Notiz, Puls (Ø, Max, 5-s-Verlauf, Quelle Gurt oder Apple Health) | nur eigene |
| `set_logs` | Satz: Übung, Satznummer (fortlaufend inkl. Aufwärm- und Drop-Sätzen), kg, Wdh oder Sekunden, Satzart (`type`: Arbeitssatz, Aufwärmen, Drop), Versagen (`failure`), Reserve (`rpe` = 10 − RIR) | über die Einheit |
| `cardio_logs` | Cardio: Rolle (Aufwärmen/Ausdauer/Cool-down), Merkmal Zone 2 (nur noch für alte Clients), Gerät, Minuten, Distanz, Watt, Tempo, Stufe, U/min, Schritte, kcal, Höhenmeter, Stockwerke, Puls | über die Einheit |
| `users` | Konto, dazu `profile` (Körper, Ruhepuls, HFmax), `body_log` (Gewicht, Umfänge), `ex_notes` (Notiz je Übung), `goal_log` (Wochen-Soll ab Montag), `notify` (Benachrichtigungen, Wochenplan mit Routine je Tag), `plates` (Scheibenrechner: verfügbare Scheiben, Leergewicht je Übung), `load_steps` (kleinster Gewichtsschritt je Übung), `lift_goals` (Kraftziel je Übung), `coach` (Trainingsprofil: Erfahrung, Alltag, Tage und Zeit, Ziele, Schwerpunkt, Geräte, Einschränkungen, Vorlieben), `tips` (Tipps an/aus, gesehen/ausgeblendet); `phase_log` nur noch als Rückfall | nur eigenes; anlegen nur der Admin |
| `push_subscriptions`, `push_jobs`, `push_keys` | Geräte (Web Push und iPhone-App), geplante Meldungen, VAPID-Schlüssel | nur über `/api/push/*` |
| `hr_imports` | Puls aus Apple Health, vom Kurzbefehl gesendet und noch keiner Einheit zugeordnet (höchstens 14 Tage) | lesen/löschen nur eigene; anlegen nur über `/api/hr/import` |
| `hr_keys` | Import-Schlüssel für den Kurzbefehl (nur als SHA-256-Hash) | nur über `/api/hr/key` |

Die Tabelle zeigt den Kern. Alle 20 Collections mit Feldern (dazu `activities`, `body_photos`, `consent_log`, `invites`, `inviters`, `live_sessions`, `reports`, `passkeys`, `tl_offsite`) stehen in [`docs/referenz/datenmodell.md`](docs/referenz/datenmodell.md).

## Datenschutz

Das Trainingsprofil (`users.coach`) enthält Gesundheitsangaben (Einschränkungen, ärztliche Klärung). Es liegt nur am eigenen Konto – `users` darf nur der Besitzer lesen und ändern (Go-Test) – und lokal auf dem Gerät als Kontodaten, die beim Abmelden und Kontowechsel gelöscht werden. Es geht nie in Mitteilungen (Web Push, lokale Mitteilungen), den CSV-Export oder Apple Health; Tipps erscheinen nur in der App. Einschränkungen werden nur mit einer eigenen Handlung gespeichert (bei Konten, die vor dem 4. 12. 2026 angelegt wurden, steht die bisherige Schulterregel als Vorschlag, bis sie übernommen oder abgelehnt wird; neuere Konten starten ohne). Löschbar in den Einstellungen: einzelne Einschränkung, alle Einschränkungen oder das ganze Profil; danach bleibt nur ein leerer Eintrag, damit der Vorschlag nicht wiederkommt. Quellen-Links öffnen nur die Quelle, ohne Profildaten.

Puls aus Apple Health (Web-App): Der Kurzbefehl sendet die Messungen mit einem Import-Schlüssel, der nur zum Senden berechtigt, am Server nur als Hash liegt und in den Einstellungen widerrufen werden kann. Die Antwort enthält nur Anzahlen. Rohwerte liegen höchstens 14 Tage am Server, bis die App sie einer Einheit zuordnet oder man sie verwirft; importierter Puls geht nicht zurück nach Apple Health und die Quelle nicht ins CSV. Den Kurzbefehl nie mit eingetragenem Schlüssel teilen. Anleitung: [`docs/kurzbefehl-puls.md`](docs/kurzbefehl-puls.md).

## Deployment auf dem VPS (srv1972658, Ubuntu 24.04, Docker, Caddy im Netzwerk `web`)

1. Repo nach GitHub pushen. Der Workflow baut das Image `ghcr.io/<owner>/trainingslog:latest`. Ist das Repo privat, das Paket auf GitHub öffentlich stellen oder auf dem VPS `docker login ghcr.io` ausführen.
2. DNS: A-Record `training` → VPS-IP (bei Hostinger gesetzt).
3. Auf dem VPS: Projekt unter `/docker/trainingslog/` mit `docker-compose.yml` und `.env` (`IMAGE=…`) anlegen, `docker compose up -d`. Alternativ über den Docker Manager im hPanel mit dem Inhalt der Compose-Datei (ohne `build:`). Die `.env` trägt auch die Umgebungswerte für die Datenschutzseite (`TL_OPERATOR_NAME`, `TL_OPERATOR_CONTACT`, `TL_OPERATOR_PLACE`, `TL_SERVER_LOCATION`, `TL_HOST_BACKUP_DAYS` = Tage, die der Hoster VM-Sicherungen aufbewahrt, `0` = keine, optional `TL_CODE_PEPPER`); sie stehen nie im Repo. Fehlen sie, meldet `GET /api/about` `operator_ok: false` und die Datenschutzseite „Angaben folgen“; nach jedem Ausrollen dort prüfen, dass `operator_ok` und `ip_header` gleich geblieben sind. Achtung: Das automatische Ausrollen (Image-Update über die Hostinger-API bzw. `vps_docker_update`) tauscht nur das Image und übernimmt die `docker-compose.yml` des Repos nicht. Seit 25. 12. 2026 läuft der Server im Container als Nutzer `valo` (Nummer 10001, `backend/pocketbase.sh` gibt die root-Rechte beim Start ab und stellt den Besitz von `pb_data` einmal um; `docker exec trainingslog /pb/pocketbase …` läuft ebenfalls als `valo`). Die Härtung in `docker-compose.yml` (`security_opt`, `cap_drop`/`cap_add`, `mem_limit`, `pids_limit`, `GOMEMLIMIT`) gilt live erst, wenn sie im Compose-Inhalt des Projekts auf dem VPS steht. Umgebungswerte ändert die Hostinger-API nur, indem sie das Projekt mit Compose-Inhalt und Werten neu anlegt (`vps_docker_create` mit gleichem Namen); am 11. 12. 2026 so gemacht, der Container wurde dabei nur neu erstellt und `pb_data` blieb. Vorher trotzdem einen VPS-Snapshot anlegen. Fehlt im Compose-Inhalt des Live-Projekts der `environment:`-Block, kommen Werte aus der `.env` nie im Container an (`/api/about` meldet weiter `null` bzw. `operator_ok: false`). Deshalb bei neuen Umgebungswerten zuerst den Compose-Inhalt des Live-Projekts um den `environment:`-Block aus `docker-compose.yml` ergänzen (Docker Manager bzw. Hostinger-Connector: Projekt mit dem neuen Compose-Inhalt aktualisieren bzw. neu anlegen, `pb_data` bleibt als Volume), danach die `.env` setzen und in `/api/about` prüfen.
4. Den Block aus `caddy-snippet.txt` in `/docker/caddy/Caddyfile` ergänzen und Caddy neu laden. Die echte Client-IP (Rate-Limit des Puls-Imports, Server-Protokoll) liest PocketBase aus dem rechten Eintrag von `X-Forwarded-For`; das setzt die Migration `1797005100_trusted_proxy.js` (ein im Dashboard unter Settings → Application → „User IP proxy headers“ schon gesetzter Wert bleibt). Caddy braucht dafür nichts, solange es die Anfragen direkt annimmt. Steht Caddy einmal hinter einem CDN oder weiteren Proxy, dort in Caddy `trusted_proxies` setzen, sonst ist der rechte Eintrag die IP des CDN. Der Container darf keinen Port nach außen haben (nur Caddy erreicht ihn), sonst könnte ein Absender den Header selbst setzen. Prüfen nach dem Ausrollen: `GET /api/health` mit Superuser-Token liefert in `data.realIP` die eigene IP, nicht die des Caddy-Containers. Die Anmelde-Warnungen von PocketBase („Login von neuem Ort“, bei `users` und Superusern an) sehen damit echte IPs statt der Caddy-IP: Nach dem Ausrollen meldet sich die erste Passwort-Anmeldung je Konto und Gerät als neuer Ursprung, im Mobilfunk mit wechselnder IP auch später. Ohne SMTP steht stattdessen eine Warnung im Server-Log, die Anmeldung klappt trotzdem. Für `users` schaltet die Migration `1797264300_users_auth_hardening.js` sie ab (Freunde-Paket: sonst englische Mails an Freunde, sobald SMTP gesetzt ist); für Superuser bleiben sie an. Dieselbe Migration begrenzt Anmeldeversuche auf 5 je Minute und Client-IP (nur, wenn im Dashboard noch keine Rate-Limits eingeschaltet sind).
5. Admin anlegen: `docker exec trainingslog /pb/pocketbase superuser upsert ADMIN_EMAIL PASSWORT --dir /pb/pb_data`
6. Unter `https://training.schuetters.at/_/` anmelden, in `users` dein Konto anlegen. Eine Selbstregistrierung gibt es nicht (`users.createRule` = nur Superuser, Migration `1796918800_users_no_signup.js`); weitere Konten entstehen seit F8 über einen Einladungscode und die Seite /registrieren (dort mit Einwilligung; ein im Dashboard angelegtes Konto hat keine Einwilligung und lädt erst nach dem Bildschirm /einwilligung hoch; Passwort mindestens 10 Zeichen). Löschen kann ein Konto sich nicht über die Records-API (`users.deleteRule` null), nur über die eigene Route `POST /api/account/delete` mit Passwort (Oberfläche ab F4) oder durch den Admin hier. Der Admin-Weg schreibt keine Lösch-Liste: Ein so gelöschtes Konto käme mit einer älteren Sicherung zurück. Die Sperre wirkt nur nach vorne: Konten, die sich vor dem Ausrollen dieser Migration selbst registriert haben, bleiben bestehen und können sich weiter anmelden. Nach dem ersten Ausrollen deshalb die `users`-Liste auf fremde Konten prüfen und diese hier löschen.
7. **Backups:** Ablauf, Prüfung (`backups.last`/`verified`/`offsite*` in `/api/about`), die verschlüsselte Sicherung bei Cloudflare R2 (`tl_offsite`, nie die eingebaute S3-Ablage) und Zurückspielen stehen in [`docs/sicherung.md`](docs/sicherung.md). Ist im Dashboard unter Settings → Backups noch kein Zeitplan eingetragen, setzt die Migration `1797264300_users_auth_hardening.js` täglich 02:17 mit 7 Sicherungen. Der Ordner `pb_data/tl_private/` (Lösch-Liste, Server-Geheimnis für Codes) ist absichtlich nicht in den PocketBase-Sicherungen und bleibt beim Zurückspielen stehen; wer `/docker/trainingslog/pb_data` von Hand sichert, hat ihn mit drin. Nach dem Zurückspielen einer PocketBase-Sicherung löscht der Server beim Start Konten aus der Lösch-Liste (`tl_private/deleted_accounts.jsonl`, nur IDs und Zeitpunkte) erneut. Wird die ganze VM aus einer Sicherung des Hosters zurückgespielt, ist auch die Liste alt: vorher eine Kopie der Datei nehmen, danach zurücklegen und den Container neu starten. Einträge der Liste laufen erst ab, wenn jede PocketBase-Sicherung mindestens 7 Tage jünger ist als das Löschen; den Stand einer Sicherung liest der Server aus ihrem Namen (`pb_backup_…_YYYYMMDDHHMMSS.zip`, auch nach dem Herunter- und wieder Hochladen). Eine Sicherung mit anderem Namen hat einen unbekannten Stand: Solange sie im Backup-Speicher liegt, läuft kein Eintrag ab. Darum eine heruntergeladene Sicherung nicht umbenennen.
8. **Meldungen lesen (Bug/Idee):** Im Dashboard `/_/` die Collection `reports` öffnen (Text, technische Angaben, Bild) und Erledigtes dort löschen. Alles als JSON: `curl -H "Authorization: <Superuser-Token>" https://training.schuetters.at/api/report/export` (Token über `POST /api/collections/_superusers/auth-with-password`). Die Datei enthält Konto-IDs, keine E-Mail-Adressen und keine Bilder.
9. Daten aus dem Artefakt übernehmen: im Artefakt „Daten kopieren (JSON)“, in `export.json` speichern, dann
   `PB_URL=https://training.schuetters.at PB_EMAIL=… PB_PASSWORD=… node tools/import-artifact.mjs export.json`
   (mehrfach ausführbar, schon importierte Einheiten werden übersprungen).

## Lokal entwickeln und testen

```
(cd backend && go run . serve --dir=pb_data --migrationsDir=pb_migrations)   # Go lädt die Toolchain laut go.mod
(cd backend && go test ./...)          # Backend-Tests gegen echte Datenbank
cd web && npm ci && npm run dev        # leitet /api und /_/ an :8090 weiter
npm run test:unit                       # Logik (Routinen, Soll, Migration, Outbox, Auswertungen, Push, Satztypen, Zeitbudget, Scheiben, Sätze je Gruppe, Plan-Check, Tipps, Planvorschlag)
npm run build && npm run test:e2e       # Browser-Tests mit gemockter API
```

## Automatisches Ausrollen

Jeder Push auf `main` testet, baut das Image, prüft es im Container und rollt es über die Hostinger-API auf dem VPS aus. Voraussetzung: Repo-Secret `HOSTINGER_API_TOKEN` (hPanel → Profil → API). Fehlt es, wird nur gebaut. Details in `CLAUDE.md`.

Veröffentlicht wird nur von `main` und genau das Image, das Smoke-Test, Trivy und Lighthouse im selben Lauf geprüft haben, unter `latest` und unter dem Commit (`ghcr.io/realsteeldeal/trainingslog:<sha>`). Ein händischer Lauf („Run workflow“) auf einem anderen Zweig prüft nur. Nach dem Ausrollen wartet der Lauf auf den neuen Commit in `version.json` und prüft `/api/about` (`operator_ok` und `ip_header` true, `version` = Commit); stimmt eines nicht, schlägt er fehl.

**Zurück auf die vorige Version:** Die Zusammenfassung des Laufs nennt unter „Vorher live“ den Commit, der davor lief. Auf dem VPS in `/docker/trainingslog/.env` `IMAGE=ghcr.io/realsteeldeal/trainingslog:<dieser Commit>` setzen und `docker compose up -d` ausführen (oder im Docker Manager des hPanel das Image des Projekts so ändern); `version.json` meldet danach wieder den alten Commit. Danach `IMAGE` wieder auf `latest` stellen, sobald `main` korrigiert ist, sonst rollt der nächste Lauf nichts aus. Das geht nur ohne Weiteres, wenn die zurückgenommene Version keine neue Migration enthielt: Ein älteres Image nimmt Schema- und Datenänderungen nicht zurück. Mit Migration erst die PocketBase-Sicherung von vor dem Ausrollen einspielen ([`docs/sicherung.md`](docs/sicherung.md)).

**Umstellung auf Routinen (Migrationen `1796745600`–`1796745800`):** Vor dem Ausrollen ein PocketBase-Backup anlegen (Dashboard → Settings → Backups). Die Migration legt je Konto eigene Routinen aus dem bisherigen Plan an (mit der Phase, die beim Ausrollen gilt), überträgt das Wochen-Soll nach `goal_log` und verknüpft den Wochenplan. Server-Deployment und TestFlight-Build am selben Tag machen: Die alte iPhone-App erfasst Halteübungen als Wiederholungen, zeigt Dehn- und Checklisten-Blöcke als Haken und kann Routinen nicht mehr speichern (Hinweis in den Release-Notes). Das `down` der Daten-Migration stellt die alten Vorlagen, den Plan und die Phasen wieder her; nach dem Ausrollen neu angelegte Routinen bleiben dabei stehen, Einheitstitel und `goal_log` gehen verloren.

## iPhone-App (TestFlight)

Die gleiche Oberfläche als native App (Capacitor, Projekt in `web/ios/`), mit Puls vom Brustgurt per Bluetooth (eigenes Swift-Modul), Mitteilungen (Pause und Timer direkt am iPhone, Erinnerungen und Wochenrückblick vom Server über Apples Push-Dienst, verschlüsselt für das Gerät; ohne Schlüssel am Server plant die App alles selbst) und Apple Health (Workouts eintragen, Gewicht vorschlagen, Ø Puls einer sonstigen Aktivität holen). Gebaut wird ohne Mac in GitHub Actions (`.github/workflows/ios.yml`): Der Workflow läuft nur von Hand (Actions → „iPhone-App“ → „Run workflow“): Er baut für den Simulator und archiviert, signiert und lädt zu TestFlight hoch, sobald die Secrets da sind. Automatisch läuft er vorerst nicht (wieder eingeschaltet wird der Auslöser erst nach einem grünen Handlauf, Backlog), weil GitHub oft keinen freien macOS-Runner hatte und jeder gescheiterte Lauf eine Fehler-Mail schickte.

**Voraussetzungen** (Stand 4. 12. 2026, Quellen: developer.apple.com/programs/enroll, /support/compare-memberships, /help/app-store-connect/get-started/app-store-connect-api, /help/account/manage-your-team/roles):

- **Apple Developer Program** (kostenpflichtig, 99 USD im Jahr in Landeswährung). Ohne Mitgliedschaft gibt es weder TestFlight noch App-Store-Connect-API-Schlüssel; die CI baut dann nur für den Simulator und meldet „App-Store-Connect-Secrets fehlen“.
- **Zugang zur App Store Connect API:** einmalig unter Benutzer und Zugriff → Integrationen „Request Access“ stellen; Apple prüft das im Einzelfall, erst danach lassen sich Team-Schlüssel anlegen.
- **Ohne Mitgliedschaft nur mit Mac:** Xcode mit kostenlosem „Personal Team“ installiert die App per Kabel direkt aufs eigene iPhone (Entwicklermodus am iPhone einschalten). Das Profil läuft nach 7 Tagen ab, danach neu installieren; Bluetooth-Hintergrundmodus und HealthKit gehen auch so. Eignet sich zum ersten Test des Pulsgurts, nicht auf Dauer.

Einmalig einrichten, in dieser Reihenfolge (jede Stelle nur einmal anfassen; die Schritte 2, 3 und 5 sollte die automatische Signatur der CI auch selbst erledigen, das ist aber nicht geprüft, von Hand ist es sicher):

**A. developer.apple.com** (Certificates, Identifiers & Profiles)

1. **Team-ID notieren:** Account → Membership details (10 Zeichen). Sie wird in den Schritten 8 und 9 gebraucht.
2. **App-Gruppe anlegen:** Identifiers → „+“ → App Groups → `group.at.schuetters.trainingslog`, Beschreibung „Valo“ (gemeinsamer Speicher von App, Widget und Mitteilungs-Erweiterung).
3. **Bundle-ID der App registrieren:** Identifiers → „+“ → App IDs → App → Explicit `at.schuetters.trainingslog` (die Kennung behält den alten Namen), Beschreibung „Valo“. In einem Durchgang anhaken: **HealthKit**, **Push Notifications**, **Associated Domains** (für Passkeys) und **App Groups** (über „Configure“ die Gruppe aus Schritt 2 wählen).
4. **Zwei Bundle-IDs für die Erweiterungen**, jeweils Explicit und mit **App Groups** (Gruppe aus Schritt 2): `at.schuetters.trainingslog.ValoWidgets` (Widget „Valo heute“ und Live-Aktivität) und `at.schuetters.trainingslog.NotificationService` (Erweiterung „ValoNotify“, entschlüsselt die Mitteilungen).
5. **APNs-Schlüssel:** Keys → „+“ → Name „Valo Push“, „Apple Push Notifications service (APNs)“ anhaken, Umgebung „Sandbox & Production“, anlegen und `AuthKey_<Key-ID>.p8` laden (geht nur einmal). Key-ID notieren. Das ist ein anderer Schlüssel als der in Schritt 7.

**B. appstoreconnect.apple.com**

6. **App anlegen:** Apps → „+“ → Neue App: iOS, Name „Valo“ (der Name muss im App Store einmalig sein; falls vergeben z. B. „Valo Training“, auf dem iPhone steht trotzdem „Valo“), Sprache Deutsch, Bundle-ID aus Schritt 3, SKU beliebig (`trainingslog`).
7. **API-Schlüssel:** Benutzer und Zugriff → Integrationen → App Store Connect API → Zugang anfordern, dann Team-Schlüssel → „+“, Zugriff **Admin** empfohlen (damit die CI Zertifikat und Profil selbst anlegen darf; laut Apple-Rollenübersicht nicht zwingend, mit einer kleineren Rolle ist das Signieren in der CI aber ungeprüft). Die `.p8`-Datei lässt sich nur einmal laden; Schlüssel-ID und Aussteller-ID notieren.

**C. GitHub**

8. **Secrets** (Repo → Settings → Secrets and variables → Actions): `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (kompletter Inhalt der `.p8`-Datei aus Schritt 7 inkl. BEGIN/END-Zeilen), `APPLE_TEAM_ID`.

**D. Server** (nie ins Repo, nie in einen Chat)

9. **Vier Werte am VPS, ein Neustart:** Im Compose-Inhalt des Live-Projekts stehen die Zeilen `TL_APPLE_TEAM_ID`, `TL_APNS_KEY_ID`, `TL_APNS_TEAM_ID`, `TL_APNS_KEY` aus `docker-compose.yml` (wie die Betreiberangaben, siehe „Deployment“); in die `.env` unter `/docker/trainingslog/` kommen die Team-ID (zweimal), die Key-ID aus Schritt 5 und als `TL_APNS_KEY` der Inhalt der `.p8` aus Schritt 5 in einer Zeile (die Zeilen zwischen BEGIN und END ohne Umbrüche aneinander, bei Apple 200 Zeichen; BEGIN und END dürfen in derselben Zeile mit dabei sein. Unter Windows legt `(Get-Content "<Pfad zur .p8>") -join '' | Set-Clipboard` in PowerShell genau das in die Zwischenablage). Danach den Container einmal neu starten.
10. **Prüfen:** `https://training.schuetters.at/api/push/key` meldet `"apns": true` (bei `false` fehlt ein Wert; ist der Schlüssel unlesbar, steht der Grund im Log des Containers unter „APNs“ samt Zeichenzahl und der Server läuft ohne weiter; `true` heißt nur, dass der Schlüssel lesbar ist, ob Key-ID und Team-ID stimmen, zeigt erst die Testmitteilung in Schritt 13, bei Ablehnung steht im Log „push: Apple lehnt ab“, z. B. `InvalidProviderToken`). `https://training.schuetters.at/.well-known/apple-app-site-association` antwortet mit JSON und nennt `<Team-ID>.at.schuetters.trainingslog` (ohne den Wert 404, die App meldet beim Passkey dann „noch nicht eingerichtet“; Apple holt die Datei über sein eigenes Netz und merkt sie sich, wie schnell eine Änderung am Gerät ankommt, ist nicht geprüft, im Zweifel die App neu installieren).

**E. Bauen und installieren**

11. **Bauen:** Actions → „iPhone-App“ → Run workflow auf `main`. Bricht der Lauf nach 15 Minuten ohne einen einzigen Schritt ab, war bei GitHub kein Mac-Rechner frei: noch einmal starten. Seit Capacitor 9 (1. 1. 2027) baut nur noch `xcode-27` (Apple Silicon); die Intel-Rechner haben kein Xcode 27. Scheitert der Lauf mit „No profiles for …“ oder an einer Fähigkeit, die Schritte 2 bis 4 prüfen und neu starten. Jeder Lauf legt im Apple-Konto ein Zertifikat „Apple Distribution“ und drei Profile „Valo CI …“ an und widerruft die des vorigen Laufs (Apple schickt dazu womöglich Mails; schon hochgeladene Builds bleiben). Nötig, weil Xcode den Umlaut im Kontonamen falsch in die Signatur schreibt und Apple den Upload sonst mit „Invalid Signature“ ablehnt.
12. **TestFlight:** Nach 10–30 min Verarbeitung erscheint der Build in App Store Connect → TestFlight; dort unter „Interne Tests“ eine Gruppe mit dir selbst anlegen und am iPhone über die TestFlight-App installieren.
13. **Am iPhone:** anmelden, in den Einstellungen Mitteilungen einschalten und „Testmitteilung senden“, einen Passkey anlegen, das Widget „Valo heute“ auf den Home-Bildschirm legen. Prüfliste in [`docs/geraetetest.md`](docs/geraetetest.md), Teil 9.

Ohne die Schritte 5, 9 und 10 läuft die App auch: Mitteilungen plant sie dann wie bisher selbst, Passkeys melden „noch nicht eingerichtet“. Ohne Schritt 4 scheitert dagegen der Bau, weil die Erweiterungen im Projekt liegen.

Was der Upload voraussetzt und schon im Projekt liegt: die Datenschutz-Datei `web/ios/App/App/PrivacyInfo.xcprivacy` (Apple nimmt seit 1. 5. 2024 keinen Upload ohne Gründe für die genutzten Pflicht-APIs an), `ITSAppUsesNonExemptEncryption` = `false` (die App verschlüsselt nur über das System: HTTPS und Web Crypto mit AES-GCM, PBKDF2, HKDF; damit fragt App Store Connect nicht bei jedem Build nach; die Einordnung verantwortet der Kontoinhaber), Erlaubnis-Texte für Bluetooth, Health und Kamera, gebaut mit Xcode 27 (Rechner `xcode-27`; Apple verlangt das iOS-27-SDK ab April 2027).

Nur Builds aus TestFlight und dem App Store bekommen Mitteilungen vom Server; ein Entwicklungsbau direkt aus Xcode nutzt Apples Testumgebung und sollte Mitteilungen ausgeschaltet lassen.

APNs-Schlüssel tauschen: neuen anlegen (Schritt 5), die drei Werte `TL_APNS_…` ersetzen, Container neu starten, alten bei Apple widerrufen. Die Geräte müssen nichts tun.

Apple Health: Die App braucht dafür die HealthKit-Fähigkeit an der Bundle-ID. Die automatische Signatur in der CI sollte sie selbst eintragen (nicht geprüft); scheitert der Upload deswegen, unter developer.apple.com → Identifiers → `at.schuetters.trainingslog` HealthKit anhaken und den Workflow neu starten.

**Native Funktionen (seit 25. 12. 2026): Passkeys, Widget „Valo heute“, Live-Aktivität, Studio-Erkennung.** Gebaut und im Simulator-Bau geprüft; am Gerät noch nicht (Liste in [`docs/geraetetest.md`](docs/geraetetest.md), Teil 9). Was sie im Apple-Konto und am Server brauchen, steht oben in den Schritten 2 bis 4, 9 und 10.

Live-Aktivität und Widget brauchen iOS 16.2; die App selbst läuft ab iOS 16 (seit Capacitor 9, vorher iOS 15; unter 16.2 fehlen die Schalter). Die Web-App läuft weiter ab iOS 15.

Jeder Lauf schreibt die Xcode-Version des Runners ins Protokoll (`xcodebuild -version`, keine feste Version, damit ein Update des Runner-Images den Bau nicht bricht) und prüft die reine Swift-Logik des Pulsgurts mit einem kleinen Prüfprogramm (`web/ios/checks/main.swift`, über `swiftc`, ohne Xcode-Test-Target).

**Pulsgurt am iPhone prüfen** (nur am Gerät möglich): Gurt in den Einstellungen koppeln, Einheit starten, auf die Puls-Anzeige oben tippen (Sheet „Pulsgurt“ mit Status). Gurt abnehmen → nach etwa 15 s „Verbunden, aber keine Werte“ mit „Neu verbinden“; trennt sich der Gurt danach, steht „Verbinde …“ ohne Knopf da, und die App verbindet von selbst, sobald er wieder angelegt ist (der Puls kommt zurück, Status „Verbunden“). „Nicht gefunden“ mit „Erneut suchen“ gibt es nur, wenn iOS den Gurt nicht (mehr) kennt und die gezielte 30-s-Suche nichts findet. Bluetooth aus („Bluetooth ist aus“) und wieder an (verbindet von selbst). Beendet iOS die App während einer Einheit im Hintergrund selbst (Speicherbedarf, z. B. nach mehreren großen Apps), startet es sie für den Gurt neu und die Pulsreihe läuft weiter (Wiederherstellung über die Restore-ID); verloren sind höchstens die letzten rund 30 Werte vor dem Beenden (gesichert wird alle 30 Werte und beim Wechsel in den Hintergrund). Beenden über den App-Umschalter zählt nicht dazu – Apple beschreibt die Wiederherstellung nur für das Beenden durch das System –: Dann fehlt die Zeit bis zum nächsten Öffnen, danach zeichnet die App weiter auf. Polar Beat/Flow während der Einheit schließen.

Hinweise: Die App meldet sich separat an (eigener Speicher, nicht der der Web-App). Vor dem Umstieg in der Web-App prüfen, dass nichts mehr auf den Upload wartet. TestFlight-Builds laufen 90 Tage; einen neuen liefert seit 18. 12. 2026 nur ein Start des Workflows von Hand („Run workflow“), nicht mehr jeder Merge.

## Stand (1. 1. 2027)

Details je Änderung im [Changelog](CHANGELOG.md), Offenes und Ideen im [Backlog](BACKLOG.md).

- [x] Schema, Startdaten, Docker, PWA-Grundgerüst, Import aus dem alten Artefakt
- [x] Einheit als Fokus-Ansicht: Schritt für Schritt, Sätze mit Vorwerten und Sollwerten je Satz, Timer, Supersatz- und Übergangs-Pausen, Fortschritt als Balken, Rückgängig, Haptik, Ton; Offline-Outbox
- [x] Ruhige Einheit (18. 12. 2026): Kopf nur mit Zeit und ✕, Fuß nur mit Symbolen, Bild an jeder Übung, Supersatz als Reiter, Hinweiszeile „Letztes Mal Satz n: …“, Seltenes im Menü ⋯; Übungsseite mit den Reitern Anleitung · Verlauf · Bestwerte überall gleich; Countdown am Ausdauer-Timer mit Hinweisen ab 5 min; Verlauf mit „Deine Zahlen“ (Monat im Vergleich)
- [x] Im Studio: Steigerungs- und Rückstufungshinweis, Bestwert live, Reserve (RIR) je Satz, Aufwärm- und Drop-Sätze, Zeitbudget „Wenig Zeit?“, Scheibenrechner und kleinster Gewichtsschritt (Sheet „Gewicht“), Tauschen mit drei Vorschlägen, Einheit nachtragen, bearbeiten, löschen
- [x] Routinen frei aus Blöcken (Cardio, Übungen mit Supersätzen, Checkliste, Dehnen), Wochenplan mit „Bonus“, Wochen-Soll aus dem Plan; Tab „Plan“
- [x] Woche umplanen: ausgefallener Krafttag mit Vorschlag nur für diese Woche, auf Wunsch als Mitteilung am Morgen danach
- [x] Relief, Raum und Leben (28. 12. 2026): Tasten mit Kante, Felder als Mulden, die Seite tritt hinter ein Sheet zurück, Sätze drehen sich um, Reiter blättern, nach dem Öffnen einmal rund 5 s Bewegung; mit „Bewegung reduzieren“ nur das Relief
- [x] Wochenplanung und Pause (20. 12. 2026): Ritual „Deine neue Woche“ mit Wochenart (Wie immer, Wenig Zeit, Feiertage, Pause), Termin für eine Woche verschieben oder auslassen, Pause mit Zeitraum und freiwilligem Grund (22. 12. 2026, nur verschlüsselt), Pausen im Verlauf
- [x] Einheiten aus Strong oder Hevy übernehmen (1. 1. 2027): Exportdatei lesen, Übungen zuordnen, Vorschau, gesammelt zurücknehmen
- [x] Bereit fürs Studio, Kraft von Anfang bis heute, Dauer lernt mit (23. 12. 2026): Start lädt die Übungsbilder der Routine von heute vorab; im Verlauf zeigt eine Karte je Übung den ersten und den heutigen besten Satz; die Dauer einer Routine kommt aus den eigenen letzten Einheiten
- [x] Übungskatalog mit 132 Übungen (Studio und zuhause), Ausrüstung, Gerätefilter, eigene Übungen, Übungsbilder mit Nachweis, Piktogramme der Cardio-Geräte
- [x] Trainer: Trainingsprofil mit Einschränkungen („Meiden“, „mit Behandlungsteam klären“), Sätze je Muskelgruppe, Plan-Check, Tipps mit Quellen, Planvorschlag, Plan aktualisieren, Ziele als Stellschrauben, „Was fällt schwer?“
- [x] Onboarding für neue Konten mit Plan-Vorschlag
- [x] Kraft und Ausdauer als ein Topf (alle Cardio-Minuten und sonstige Aktivitäten gegen das Soll, zügige Minuten nach der WHO doppelt)
- [x] Cardio-Werte je Gerät (zwei Hauptwerte und drei weitere aus Stufe, U/min, Schritte/min, Steigung, km/h, Watt, Distanz, Schritte, kcal laut Gerät, Höhenmeter, Stockwerke; dazu Ø Puls) mit Vorschlag „Letztes Mal, … · Übernehmen“, Verlauf „Ausdauer“ mit Bestwerten je Gerät
- [x] Intervall-Timer: Belastung und Pause im Wechsel als Werkzeug, ohne Einheit und ohne Soll
- [x] Melden: Sprechblase auf jeder Seite für Fehler oder Idee mit Text und optionalem Bild; liegt nur am eigenen Server
- [x] Startseite: Heute bzw. „Als Nächstes“, Woche mit Ringen und Serie, Schnellzugriff; Verlauf mit Serienpfad, Kennzahlen, Übungen, Schulter, Einheiten; CSV- und JSON-Export
- [x] Auswertung nach Zeitraum (24. 12. 2026): Überblick im Verlauf als Woche, Monat oder Jahr zum Blättern, Kalender im Monat, Jahresbild der Trainingstage, Trainingslast mit Ø 4 Wochen, „Zuletzt belastet“ mit Körperkarte
- [x] Erfolge: Serie pausieren, Meilensteine, „Woche geschafft“, Bestwerte in Gold, „Dein Jahr“; abschaltbar
- [x] Kraftziel je Übung mit Balken bis zum Ziel, gesammelt unter „Deine Ziele“ im Verlauf
- [x] Körper: Gewicht, Umfänge, eigene Messwerte, Ø 7 Tage, Ziel mit Zwischenzielen, BMI, Fortschrittsfotos, sonstige Aktivitäten
- [x] Mitteilungen: Web Push, in der iPhone-App vom Server über Apple (verschlüsselt) bzw. lokal (Pause, Timer, Erinnerung, Hochladen, Wiegen, Wochenrückblick, Ausgefallenes nachholen, Woche planen)
- [x] Puls: Brustgurt in der iPhone-App, Import aus Apple Health per Kurzbefehl (Web-App, am iPhone noch nicht getestet); Einheiten als Workout in Apple Health
- [x] Kennzahlen: Anstrengung, Trainingslast, aktive kcal als Bereich (Compendium 2024), Grundumsatz (FAO)
- [x] Konten und Datenschutz: Einladungs- und Reset-Codes (Einladen und Registrieren frei, seit die Betreiberangaben gesetzt sind), Einwilligungen, Datenschutzseite (Entwurf), Export, Konto löschen, Ende-zu-Ende-Verschlüsselung der Gesundheitsangaben und Fotos
- [x] Name Valo, Logo, drei Themes hell und dunkel, eigene Farben, Animationen, Desktop-Fassungen; Fotos von Menschen beim Training (Unsplash), wo genug Platz ist
- [x] Tests (Unit, Go, Playwright), automatisches Ausrollen; iPhone-App mit TestFlight-Upload ohne Mac
- [x] Betreiberangaben gesetzt (11. 12. 2026; die Datenschutzerklärung ist in der App weiter als „Entwurf ohne Rechtsberatung“ gekennzeichnet, die Prüfung durch eine Fachperson steht im BACKLOG); die Registrierung für Freunde (F8) ist damit frei. Offen: `TL_HOST_BACKUP_DAYS`
- [x] iOS-Phase, erster Schritt (25. 12. 2026): iPhone-App heißt „Valo“, mit neuem App-Icon und Startbild, Capacitor 8.6.3
- [x] iOS-Phase, native Teile (25. 12. 2026): Passkeys, Widget „Valo heute“, Live-Aktivität, Studio-Erkennung, Mitteilungen vom Server; Widget auch für den Sperrbildschirm (29. 12. 2026); über TestFlight installiert (27. 12. 2026)
- [ ] iOS-Phase: Gerätetests ([Checkliste](docs/geraetetest.md)), APNs-Schlüssel am Server
- [ ] Pulsbasierte kcal
