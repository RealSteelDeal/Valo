# Übergabe an eine neue Sitzung

Stand 9. 12. 2026. Diese Datei ist der Einstieg für eine neue Claude-Code-Sitzung. Sie ergänzt `CLAUDE.md` um das, was dort nicht steht: laufender Stand, offene Fragen, Arbeitsweise und bekannte Fallen. Nach jedem PR aktualisieren (Abschnitte 2 und 3).

## 1 Lesereihenfolge

1. Diese Datei.
2. `BACKLOG.md` (offene Arbeit, Nutzerhandlungen, Ideen).
3. `CHANGELOG.md` (letzte Änderungen, neueste zuerst).
4. `CLAUDE.md` (seit 13. 12. 2026 nur der Kern, ca. 36 KB); Struktur, Datenmodell, Fachliches und der lange Stack stehen unter `docs/referenz/` und werden gezielt per Suche nach Dateiname oder Begriff gelesen (Tabelle „Referenz – wo steht was“ in `CLAUDE.md`).
5. Zum Paket, an dem gearbeitet wird: das Konzept in `docs/konzepte/` (Index `docs/konzepte/README.md`) und der jüngste Eintrag in `docs/protokoll/`.

## 2 Stand jetzt

- **Live:** https://training.schuetters.at, Stand main nach dem Merge von #147 „Melden (Bug/Idee)“ (9. 12. 2026; davor #143 Überzeit, #145 Cardio-Lob, #144 „Von Anfang bis heute“, #141 Cardio-Werte, #142 Name „Valo“ auch technisch). Prüfen über `/version.json` (Commit) und `/api/about` (`policy` 13 nach dem Ausrollen von Fassung 13 (Passkeys), `operator_ok` true seit 11. 12. 2026, `ip_header` true).
- **Zuletzt gebaut (9. 12. 2026, alle gemerged):** Cardio-Werte und Cardio-Auswertung (`cardioStats.js`, Segment „Ausdauer“), „Von Anfang bis heute“ (`cardioJourney.js`), Lob und Anstoß (`cardioFeedback.js`), Timer über die Sollzeit; Protokolle `docs/protokoll/2026-12-09-*.md`.
- **Melden (Bug/Idee)** (9. 12. 2026, #147, Protokoll `docs/protokoll/2026-12-09-melden.md`): Sprechblase auf jeder Seite, `backend/report`, `report.js`, Datenschutz Fassung 11. Meldungen lesen: Dashboard `/_/` → `reports` oder `GET /api/report/export` mit Superuser-Token.
- **Nachtrag (Branch `claude/project-thread-328kbc`):** Einheit lädt einen fehlenden Auswertungsstand einmal nach (Rest aus dem Cardio-Lob-Protokoll).
- **Mitteilungen mit neuem Ton** (11. 12. 2026, Protokoll `docs/protokoll/2026-12-11-benachrichtigungen.md`): Texte in `backend/push/texts.go` und `web/src/lib/notifyText.js`, Vorlage `backend/push/testdata/messages.json`; Rotation über das Datum.
- **Sicherung** (13. 12. 2026, Protokoll `docs/protokoll/2026-12-13-sicherung.md`, Ablauf `docs/sicherung.md`): Server prüft die jüngste Sicherung selbst (`backups.last`/`verified` in `/api/about`) und lädt sie verschlüsselt nach Cloudflare R2 (Paket `backend/offsite`, Datenschutz Fassung 12). Seit 13. 12. 2026 eingerichtet (Bucket `valo-backup`, EU) und live geprüft: `offsite_verified` = jüngste Sicherung, `offsite pull` am VPS bestanden.
- **CI-Härtung** (13. 12. 2026, Protokoll `docs/protokoll/2026-12-13-ci-haertung.md`): `image.yml` prüft zusätzlich govulncheck, `npm run audit` (Ausnahmen in `web/audit-allow.json`, laufen 31. 3. 2027 ab), `npm run lint`, `npm run check`, Bundle-Budget, gitleaks (Job `secrets`), Trivy und Lighthouse CI; Dependabot montags. Neue Warnungen von ESLint oder svelte-check brechen die CI ab: vor dem Push `npm run lint && npm run check`.
- **Startanimation „Glut“** (13. 12. 2026, Protokoll `docs/protokoll/2026-12-13-startanimation.md`): `web/src/lib/intro.js`, nur installierte Web-App, einmal je Sitzung; Ladezeile über `introTrack` (Layout, Startseite); seit 14. 12. steht sie auf der Bildschirmmitte des Startbilds (Statusleiste ausgeglichen, `theme-color` dunkel während der Animation); seit dem zweiten Nachtrag 14. 12. kommt die Startseite sofort aus dem Service-Worker-Cache und die Animation bleibt, bis die App bereit ist (1,7–4 s); seit dem dritten Nachtrag zeigt die Ladezeile jeden Schritt der Reihe nach je mindestens 500 ms (am iPhone stand vorher nur „Bereit“).
- **Web-Plattform W1** (13. 12. 2026, Protokoll `docs/protokoll/2026-12-13-web-plattform.md`): Ansage (`sound.js` `say`), Haptik-Schalter für iOS-Safari (`haptic.js`), Badge (`badge.js`), `persistStorage.js`, `wakeLock.js`.
- **Web-Plattform W2 Passkeys** (13. 12. 2026, gleiches Protokoll): `backend/passkey` (go-webauthn), Collection `passkeys`, `passkey.js`, `PasskeySettings.svelte`, Login-Knopf; Datenschutz Fassung 13. Offen: Passkeys in der iPhone-App (Associated Domains, iOS-Phase).
- **Prüfdurchgang** (13. 12. 2026, #168, #170 und B1, Protokoll `docs/protokoll/2026-12-13-pruefung.md`): CSP (Meta aus `svelte.config.js`) und Sicherheits-Header (`static.SecurityHeaders`), MFA fürs Dashboard (`backend/admin`, greift erst mit SMTP; `admin_mfa` in `/api/about`), deutsche Fehlertexte über `failReason`, `radioGroup`-Aktion, Schriftstufen `--fs-*`, Einheit-Sheets als eigene Dateien. B1: `CLAUDE.md` auf den Kern verkleinert, Rest 1 : 1 nach `docs/referenz/`. SMTP seit 14. 12. 2026 eingetragen (Port 587, StartTLS), Mails deutsch im Stil der App (`backend/admin/mails.go`).
- **Prüfung „KI-Slop“** (14. 12. 2026, Protokoll `docs/protokoll/2026-12-14-ux-pruefung.md`, Katalog `docs/pruefkatalog.md`, Inventar `npm run inventar`): Mängelliste 196 Funde unter `/mnt/project-files/pruefung-2026-12-14/maengelliste.md`. U1 (Zahlen), U2 (Einheit), U3 (Texte nach Wortliste), U4 (Lebendigkeit), U5 (Gestaltung, Fehlertexte), U6 (Barrierefreiheit), U7 (Regeln als Tests in `web/tests/unit/regeln.test.js`) und Datenschutz Fassung 15 gebaut (Protokoll `docs/protokoll/2026-12-14-u5-u7.md`); neue Fehlertexte über `failedText(was, e)` (`safeSend.js`), Tab-Leiste über `parentTab()` (`nav.js`), Seitentitel über `PageHeader` `docTitle`; `goal_log`-Einträge von `adoptPlanGoal` tragen `auto: true`, Zeitfenster für „Plan aktualisieren“ und Tipps über `lastPlanGoal`. Melden heißt sichtbar „Fehler oder Idee“.
- **Einheit geräteübergreifend** (14. 12. 2026, Konzept `docs/konzepte/einheit-geraete.md`, Protokoll `docs/protokoll/2026-12-14-einheit-geraete.md`): laufende Einheit auch am Server (`backend/live`, Collection `live_sessions`, `liveSync.svelte.js`, `liveMerge.js`), Datenschutz Fassung 14. Am Gerät zu prüfen: iPad + iPhone (Backlog).
- **Stockfotos von Menschen** (18. 12. 2026, Konzept `docs/konzepte/fotos.md`, Protokoll `docs/protokoll/2026-12-18-stockfotos.md`): Fotos nur über `web/scripts/stockphotos.mjs` aus `scripts/stockphotos/selection.json` (Unsplash-Lizenz), Auswahl in `stockPhotos.js`; jede neue Seite prüft „wo genug Platz ist“ (Regel in `CLAUDE.md`, Katalog D7).
- **Deploy-Warteschritt:** hing am 13. 12. 2026 zweimal über eine Stunde, obwohl die Version live war (curl ohne Zeitlimit); seither `--max-time` je Anfrage und `timeout-minutes: 12` am Schritt.
- **Am Gerät zu prüfen:** Anschluss der Startanimation an das iOS-Startbild (Versatz um die Statusleiste?), Ladezeile auf echtem Netz (jetzt 1,7–4 s, statisches Startbild nur noch kurz?), neues Symbol (Linie mit Abstand und geraden Enden) erst nach erneutem Hinzufügen zum Home-Bildschirm; Emojis der neuen Mitteilungstitel auf dem Sperrbildschirm; ob die Schrittleiste der Einheit nach der Korrektur unten bleibt (in Chromium nicht nachstellbar; falls nicht: `backdrop-filter` an `.stepnav` entfernen); fünf Segmente im Verlauf bei kleiner Breite.
- **Server-Sperren:** Seit 11. 12. 2026 sind die Betreiberangaben am VPS gesetzt (`operator_ok` true, Nutzer hat die Datenschutzerklärung vorher geprüft); Einladen und Registrieren (F8) sind frei. Die Live-Compose-Datei trägt seither den `environment:`-Block, die Werte stehen in der `.env` des VPS-Projekts. Offen: `TL_HOST_BACKUP_DAYS` (Aufbewahrung beim Hoster unbelegt).

## 3 Offene Fragen an den Nutzer

- **Crosstrainer:** Wie viele Stufen hat das Gerät (Skala)? Gebaut ist die Grenze moderat/anstrengend „ab 150 Schritten/min“ (G); „ab der Hälfte der Skala“ folgt erst mit der Antwort. Bekannt: Hauptteil Stufe 8, Ein- und Ausrollen Stufe 6, Steigung 6–8. Antwort des Nutzers (9. 12. 2026): mindestens 20, vielleicht 25 Stufen; genaue Zahl noch offen.
- **Live-Aktivität (Sperrbildschirm):** Stand: bleibt in der iOS-Phase, solange der Nutzer nichts anderes sagt.

## 4 Nächste Pakete (entschieden, Reihenfolge)

1. **Prüfung „KI-Slop“, Reste** (Backlog): 22-px-Titel-Token, Radiogruppen statt `aria-pressed` bei Filter-Chips, geschützte Leerzeichen hinter Platzhaltern (`EXPR_LEGACY`), E31/E39. Jeder Schritt nach `docs/pruefkatalog.md` mit Abdeckung, Folgenprüfung und Gegenprüfung; `regeln.test.js` fängt neue Verstöße.
2. **Paket 3 Auswertung (Rest)** (Backlog „Geplant“): Zeiträume Monat/Jahr, Kalender und Jahres-Heatmap, Trainingslast-Kurve, „Zuletzt belastet“ mit Körperkarte. Konzept `docs/konzepte/auswertung-p3.md`.

Erledigt: Cardio-Werte und Cardio-Auswertung, „Von Anfang bis heute“, Lob und Anstoß, Überzeit, Melden (Bug/Idee) (alle 9. 12. 2026).

Danach laut Backlog: iOS-Phase, Datei-Ausgabe vereinheitlichen.

## 5 Arbeitsweise (bewährt)

- **Ablauf je Schritt:** Code + Tests → `docs/referenz/` (Struktur, Datenmodell, Fachliches; Regeln weiter in `CLAUDE.md`) → Protokoll `docs/protokoll/<datum>-<thema>.md` mit Zeile „iOS: …“ → `CHANGELOG.md`, `BACKLOG.md`, ggf. „Stand“ in README und `docs/konzepte/README.md` → Commit → PR → CI → Merge → automatisches Ausrollen → Live-Prüfung.
- **Branch:** nur `claude/dreamy-brown-9juy5t` (bzw. der Branch, den die Sitzung vorgibt); nie direkt auf `main`, kein Force-Push. `origin/main` nur bei einem Konflikt hineinmergen, nicht vorsorglich (Nutzerentscheidung 18. 12. 2026: jeder Merge startet die ~30-min-CI neu; der Lauf auf `main` prüft vor dem Ausrollen alles zusammen). Während ein PR offen ist, landet jeder Push darin: Neues erst nach dem Merge pushen oder bewusst im selben PR.
- **GitHub nur über `gh api` (REST):** GraphQL ist gesperrt (`gh pr …` geht nicht).
  - PR anlegen: `gh api repos/RealSteelDeal/trainingslog/pulls -f title=… -f head=<branch> -f base=main -F body=@pr.md`
  - CI: `gh api repos/RealSteelDeal/trainingslog/commits/<sha>/check-runs --jq '.check_runs[]|.name+" "+.conclusion'`
  - Merge: `gh api -X PUT repos/RealSteelDeal/trainingslog/pulls/<n>/merge -f merge_method=merge` (in `.claude/settings.json` freigegeben)
- **Warten:** kein Vordergrund-`sleep`; Schleifen im Hintergrund (`until …; do sleep 30; done`).
- **Commit-Ende:** die zwei Zeilen `Co-Authored-By` und `Claude-Session` aus der Systemvorgabe der Sitzung; PR-Text endet mit „🤖 Generated with [Claude Code](https://claude.com/claude-code)“ und der Sitzungs-URL. Keine Modellnamen in Commits/PRs.
- **Ausrollen:** Merge auf `main` → `image.yml` (Test, Image, Deploy über Secret `HOSTINGER_API_TOKEN`). Ohne Secret über den Hostinger-Connector (`vps_docker_update`, VM 1972658, Projekt `trainingslog`).

## 6 Bekannte Fallen

1. **Referenz statt `CLAUDE.md`:** Seit 13. 12. 2026 (Prüfung B1) hält `CLAUDE.md` nur den Kern. Neue Dateien, Felder und fachliche Festlegungen gehören in die passende Datei unter `docs/referenz/`, nicht zurück in `CLAUDE.md`, sonst wächst sie wieder. Die Referenzdateien haben sehr lange Zeilen: mit `grep -n` suchen statt ganz lesen.
2. **E2E nutzt den vorhandenen Build:** `playwright.config` startet nur `vite preview`. Nach Änderungen an `web/src` immer erst `npm run build`. Nie während eines laufenden E2E-Laufs bauen oder Tests ändern (der Lauf wird unbrauchbar, viele Fehlschläge nach 1,2 s).
3. **Voller E2E-Lauf dauert ca. 20 min** (640+ Tests). Für Änderungen erst die betroffenen Specs, am Ende einmal voll.
4. **Datumsabhängige Tests:** Specs ohne feste Uhr rechnen mit dem heutigen Wochentag (Wochenplan Mo Kraft, Mi Ausdauer, Fr Kraft). Neue Tests mit `page.clock.setFixedTime` oder ausdrücklicher Wahl schreiben (Beispiel: Nachtragen/Health wählt die Art seit 9. 12. 2026 selbst).
5. **Neue Datenschutz-Fassung** bricht viele Tests (consent, consentText, freunde, coach, katalog, willkommen, datenschutz, fotos, invite, Mock `policy`). Fassung in JS und Go gleich halten. In `consentText.test.js` den Test der bisherigen Fassung auf `>=` stellen und einen neuen für die neue Fassung schreiben, nicht per Suchen/Ersetzen (so standen dort vier gleiche Tests).
8. **Neue Kopfzeile ohne `PageHeader`:** braucht selbst `<ReportButton />` (Melden); `report.test.js` schlägt sonst fehl.
6. **Svelte 5:** kein Schreiben in `$state` während des Renderns (Modi über `$derived`, nicht in `$effect` setzen); weitere Fallen in `CLAUDE.md` → Regeln.
7. **Svelte-Regex-Tests:** Unit-Tests prüfen Quelltext per Regex (`cardline.test.js`, `bausteine.test.js`, `motion.test.js`). Beim Umbenennen von Texten/Labels diese mitziehen.

## 7 Lücken für eine vollständige Übergabe

| Lücke | Wirkung | Vorschlag |
| --- | --- | --- |
| A. `CLAUDE.md` zu groß (**erledigt 13. 12. 2026**, Prüfung B1: Kern ca. 36 KB, Rest 1 : 1 in `docs/referenz/`) | neue Sitzung hat wenig Kontext übrig, Details gehen in der Masse unter | Kern-`CLAUDE.md` auf ca. 30 KB (Stack kurz, Regeln, drei Ebenen, Wortliste, Arbeitsweise); Struktur-Liste und „Fachliches“ nach `docs/referenz/<bereich>.md` (z. B. `einheit.md`, `freunde.md`, `verschluesselung.md`, `ui.md`) mit Verweis je Zeile; Inhalt 1 : 1 verschieben, nichts kürzen |
| B. Laufender Stand nur im Chat | neue Sitzung weiß nichts von offenen PRs und Fragen | diese Datei, Abschnitte 2–4 je PR pflegen (Teil der Checkliste in 5) |
| C. Entscheidungen aus dem Chat | einzelne Festlegungen stehen nur im Gespräch | Regel: jede Nutzerentscheidung sofort in Konzept, Protokoll oder Backlog mit Datum (heute gilt das für alle Entscheidungen dieser Sitzung) |
| D. Private Quellen | Vollfassung des Trainer-Berichts liegt im Obsidian-Vault, nicht im Repo (anonymisiert in `docs/trainer-bericht.md`) | bleibt so; die neue Sitzung braucht den Obsidian-Connector nur für die Vollfassung |
| E. Zugangsdaten | Secrets nur als GitHub-Secrets bzw. `.env` auf dem VPS | nie ins Repo; Liste der Namen steht in README/`CLAUDE.md` → Deployment |
| F. Nutzerpräferenzen | liegen in den Einstellungen des Kontos, nicht im Repo | gelten in jeder Sitzung desselben Kontos automatisch |
| G. Automatischer Einstieg | eine neue Sitzung liest diese Datei nur, wenn man es ihr sagt | Startprompt (8) oder SessionStart-Hook im Repo, der den Pfad nennt |

## 8 Startprompt für eine neue Sitzung

> Projekt Valo (Repo trainingslog). Lies zuerst `docs/HANDOFF.md`, dann `BACKLOG.md` und `CHANGELOG.md`; `CLAUDE.md` ganz, `docs/referenz/` gezielt per Suche. Arbeite selbständig bis zum Release: Tests, Doku, Protokoll, Changelog/Backlog, PR, CI, Merge, Live-Prüfung. Offene Fragen stehen in `docs/HANDOFF.md` Abschnitt 3. Nächstes Paket: Abschnitt 4.

## 9 Plugin-Empfehlung

Geprüft im Plugin-Katalog (9. 12. 2026): Alle Übergabe-Plugins sind von Community-Autoren (`claude-handoff`, `handoff`, `session-handoff`, `claude-context-auto-handoff`, `Project Memory`). Die meisten schreiben auf die lokale Festplatte bzw. in eine SQLite-Datei; in Cloud-Sitzungen ist der Container nach der Sitzung weg, solche Notizen gehen verloren, wenn sie nicht im Repo liegen.

Empfehlung: **kein Plugin**, sondern diese Datei im Repo plus optional ein **SessionStart-Hook im Repo** (`.claude/settings.json`, Skill „session-start-hook“), der beim Start auf `docs/HANDOFF.md` und den offenen PR hinweist. Das ist versioniert, ohne Fremdcode und wirkt lokal wie in der Cloud. Falls doch ein Plugin: am ehesten `claude-handoff` (Übergabenotiz je Branch, lädt sie beim Start), vorher den Code ansehen, weil es Hooks mit erweiterten Rechten setzt.
