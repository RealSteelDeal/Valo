# Übergabe an eine neue Sitzung

Stand 28. 12. 2026. Diese Datei ist der Einstieg für eine neue Claude-Code-Sitzung. Sie ergänzt `CLAUDE.md` um das, was dort nicht steht: wo der laufende Stand steht, Arbeitsweise und bekannte Fallen. Pflegen, wenn sich Arbeitsweise oder Fallen ändern; der Stand je PR gehört in `CHANGELOG.md` und `BACKLOG.md`.

## 1 Lesereihenfolge

1. Diese Datei.
2. `BACKLOG.md` (offene Arbeit, Nutzerhandlungen, Ideen).
3. `CHANGELOG.md` (letzte Änderungen, neueste zuerst).
4. `CLAUDE.md` (seit 13. 12. 2026 nur der Kern, Stand 28. 12. 2026 rund 57 KB); Struktur, Datenmodell, Fachliches und der lange Stack stehen unter `docs/referenz/` und werden gezielt per Suche nach Dateiname oder Begriff gelesen (Tabelle „Referenz – wo steht was“ in `CLAUDE.md`).
5. Zum Paket, an dem gearbeitet wird: das Konzept in `docs/konzepte/` (Index `docs/konzepte/README.md`) und der jüngste Eintrag in `docs/protokoll/`.

## 2 Stand jetzt

Der laufende Stand steht nicht mehr hier, sondern dort, wo er ohnehin gepflegt wird (seit 18. 12. 2026; vorher führte dieser Abschnitt eine eigene Liste, die hinter dem Changelog zurückblieb):

- **Was live ist:** `CHANGELOG.md` (neueste zuerst) und live `https://training.schuetters.at/api/about` (`version` = Commit, `policy` = Datenschutz-Fassung, `operator_ok`, `ip_header`, Sicherungen).
- **Was offen ist:** `BACKLOG.md`, Abschnitt „Braucht dich“ für Handlungen des Nutzers (z. B. `TL_HOST_BACKUP_DAYS`, Dependabot-Warnungen, Gerätetests am iPhone), „Geplant“ und „Später“ für Pakete.
- **Offene Pull Requests:** `gh api 'repos/RealSteelDeal/Valo/pulls?state=open' --jq '.[]|"#\(.number) \(.head.ref) \(.title)"'`. Fertige PRs gehen gesammelt live (Abschnitt 5), ein einzelner offener PR ist also oft kein Versäumnis.
- **Warum etwas so ist:** das Protokoll des PRs unter `docs/protokoll/` (Name `<datum>-<thema>.md`).

## 3 Offene Fragen an den Nutzer

Offene Entscheidungen stehen im jeweiligen Backlog-Eintrag („wartet auf Lukas' Antwort“, „mit Lukas klären“) und im Protokoll des Pakets, nicht hier. Erledigt aus der früheren Liste: Crosstrainer mindestens 20, vielleicht 25 Stufen (Feld „Stufe“ bis 40, 9. 12. 2026); Live-Aktivität ist seit 25. 12. 2026 gebaut.

## 4 Nächste Pakete

Reihenfolge und Umfang stehen in `BACKLOG.md` („Geplant“, oben = Vorschlag zur Priorität). Jede Wahl zwischen Varianten trifft der Nutzer, meist nach Skizzen (Bilder in den Projektdateien); gebaut wird erst nach seiner Wahl.

## 5 Arbeitsweise (bewährt)

- **Ablauf je Schritt:** Code + Tests → `docs/referenz/` (Struktur, Datenmodell, Fachliches; Regeln weiter in `CLAUDE.md`) → Protokoll `docs/protokoll/<datum>-<thema>.md` mit Zeile „iOS: …“ → `CHANGELOG.md`, `BACKLOG.md`, ggf. „Stand“ in README und `docs/konzepte/README.md` → Commit → PR → CI → Merge → automatisches Ausrollen → Live-Prüfung.
- **Gestaltung:** Bei UI-Fragen erst Skizzen mit Varianten und Empfehlung zeigen, gebaut wird nach der Wahl des Nutzers. Regeln: `docs/konzepte/design.md` (Designsystem), `animationen.md` (Bewegung), `wording.md` (Ton), `fotos.md`, `medien.md`; Prüfaufträge gegen `docs/pruefkatalog.md`.
- **Branch:** der Branch, den die Sitzung vorgibt (`claude/…`); nie direkt auf `main`, kein Force-Push. `origin/main` nur bei einem Konflikt hineinmergen, nicht vorsorglich (Nutzerentscheidung 18. 12. 2026: jeder Merge startet die CI neu; der Lauf auf `main` prüft vor dem Ausrollen alles zusammen). Während ein PR offen ist, landet jeder Push darin: Neues erst nach dem Merge pushen oder bewusst im selben PR.
- **Sammel-Release** (Nutzerentscheidung 18. 12. 2026): Sind mehrere PRs gleichzeitig fertig, nicht einzeln mergen, sondern einen Zweig von `main` anlegen, alle einmischen, ein PR, eine CI, ein Merge; die Einzel-PRs danach mit Verweis schließen. Pakete liegen einzeln oft knapp unter dem Bundle-Budget und zusammen darüber: nachmessen, bewusst anheben (CHANGELOG). Specs eines PRs prüfen Texte, die ein anderer ändert: E2E auf dem Sammelzweig laufen lassen.
- **GitHub nur über `gh api` (REST):** GraphQL ist gesperrt (`gh pr …` geht nicht).
  - PR anlegen: `gh api repos/RealSteelDeal/Valo/pulls -f title=… -f head=<branch> -f base=main -F body=@pr.md`
  - CI: `gh api repos/RealSteelDeal/Valo/commits/<sha>/check-runs --jq '.check_runs[]|.name+" "+.conclusion'`
  - Merge: `gh api -X PUT repos/RealSteelDeal/Valo/pulls/<n>/merge -f merge_method=squash` (in `.claude/settings.json` freigegeben; Mergen, Pushen und Releasen ohne Rückfrage erlaubt, Nutzer 11. 12. 2026). Der alte Pfad `RealSteelDeal/trainingslog` antwortet beim Schreiben mit 403.
- **CI:** E2E in drei Jobs (`--shard=1/3` … `3/3`) mit je 2 Workern (`workers` in `playwright.config.js`). Vor dem Push `npm run lint && npm run check` (jede Warnung bricht ab).
- **Warten:** kein Vordergrund-`sleep`; Schleifen im Hintergrund (`until …; do sleep 30; done`).
- **Commit-Ende:** die zwei Zeilen `Co-Authored-By` und `Claude-Session` aus der Systemvorgabe der Sitzung; PR-Text endet mit „🤖 Generated with [Claude Code](https://claude.com/claude-code)“ und der Sitzungs-URL.
- **iPhone-Workflow:** `ios.yml` läuft seit 18. 12. 2026 nur von Hand („Run workflow“; die iOS-Phase läuft seit 25. 12. 2026, der Auslöser bei Push kommt erst nach einem grünen Handlauf zurück); nach Änderungen an `web/ios/` oder Capacitor-Plugins selbst starten.
- **Ausrollen:** Merge auf `main` → `image.yml` (Test, Image, Deploy über Secret `HOSTINGER_API_TOKEN`). Ohne Secret über den Hostinger-Connector (`vps_docker_update`, VM 1972658, Projekt `trainingslog`). Live prüfen über WebFetch auf `/version.json` und `/api/about`; `curl` auf die Live-Seite sperrt der Proxy der Cloud-Sitzung.

## 6 Bekannte Fallen

1. **Referenz statt `CLAUDE.md`:** Seit 13. 12. 2026 (Prüfung B1) hält `CLAUDE.md` nur den Kern. Neue Dateien, Felder und fachliche Festlegungen gehören in die passende Datei unter `docs/referenz/`, nicht zurück in `CLAUDE.md`, sonst wächst sie wieder. Die Referenzdateien haben sehr lange Zeilen: mit `grep -n` suchen statt ganz lesen.
2. **E2E nutzt den vorhandenen Build:** `playwright.config` startet nur `vite preview`. Nach Änderungen an `web/src` immer erst `npm run build`. Nie während eines laufenden E2E-Laufs bauen oder Tests ändern (der Lauf wird unbrauchbar, viele Fehlschläge nach 1,2 s). Ein abgebrochener Lauf lässt `vite preview` auf Port 4173 stehen (`reuseExistingServer`): den Prozess beenden, sonst hängen alle Tests am Login.
3. **Voller E2E-Lauf dauert lokal ca. 20 min.** Für Änderungen erst die betroffenen Specs (`-- --project=chromium --trace off`), am Ende einmal voll, im Hintergrund mit langem Zeitlimit. WebKit lässt sich in der Cloud-Sitzung nicht laden, es läuft nur in der CI. Fehlt die Browser-Revision, die Playwright erwartet („Executable doesn't exist“), `PW_CHROMIUM_PATH` auf das vorhandene Chromium setzen (`CLAUDE.md` → Cloud-Sitzungen; gilt seit 28. 12. 2026 auch für Landkarte und Inventar).
4. **Datumsabhängige Tests:** Specs ohne feste Uhr rechnen mit dem heutigen Wochentag (Wochenplan Mo Kraft, Mi Ausdauer, Fr Kraft). Neue Tests mit `page.clock.setFixedTime` oder ausdrücklicher Wahl schreiben. Tests, die gleich nach einer Navigation tippen, erst auf die neue Seite warten lassen (sonst flackernd unter Last).
5. **Neue Datenschutz-Fassung** bricht viele Tests (consent, consentText, freunde, coach, katalog, willkommen, datenschutz, fotos, invite, Mock `policy`). Fassung in JS und Go gleich halten. In `consentText.test.js` den Test der bisherigen Fassung auf `>=` stellen und einen neuen für die neue Fassung schreiben, nicht per Suchen/Ersetzen.
6. **Svelte 5:** kein Schreiben in `$state` während des Renderns (Modi über `$derived`, nicht in `$effect` setzen); weitere Fallen in `CLAUDE.md` → Regeln.
7. **Svelte-Regex-Tests:** Unit-Tests prüfen Quelltext per Regex (`cardline.test.js`, `bausteine.test.js`, `motion.test.js`, `regeln.test.js`). Beim Umbenennen von Texten/Labels diese mitziehen.
8. **Neue Kopfzeile ohne `PageHeader`:** braucht selbst `<ReportButton />` (Melden); `report.test.js` schlägt sonst fehl.
9. **Locator-Fallen:** Der Login-Knopf „Mit Passkey anmelden“ enthält „anmelden“, Locators für „Anmelden“ deshalb mit `exact: true`. Neue eigene Go-Route mit deutschen Texten → Pfad in `OWN_ROUTE` (`safeSend.js`).
10. **Deploy-Warteschritt:** „Warten, bis die neue Version live ist“ lief schon ins Zeitlimit, obwohl die Version live war. Maßgeblich ist die Live-Prüfung über `/api/about`; einen hängenden fremden Lauf bricht der Nutzer selbst ab („Cancel workflow“).

## 7 Lücken für eine vollständige Übergabe

| Lücke | Wirkung | Vorschlag |
| --- | --- | --- |
| A. `CLAUDE.md` zu groß (**erledigt 13. 12. 2026**, Prüfung B1: Kern damals ca. 36 KB, am 28. 12. 2026 wieder 57 KB, Rest 1 : 1 in `docs/referenz/`) | neue Sitzung hat wenig Kontext übrig, Details gehen in der Masse unter | Kern-`CLAUDE.md` auf ca. 30 KB (Stack kurz, Regeln, drei Ebenen, Wortliste, Arbeitsweise); Struktur-Liste und „Fachliches“ nach `docs/referenz/<bereich>.md` (z. B. `einheit.md`, `freunde.md`, `verschluesselung.md`, `ui.md`) mit Verweis je Zeile; Inhalt 1 : 1 verschieben, nichts kürzen |
| B. Laufender Stand nur im Chat | neue Sitzung weiß nichts von offenen PRs und Fragen | seit 18. 12. 2026: `CHANGELOG.md`, `BACKLOG.md` und offene PRs (Abschnitt 2); diese Datei nur für Arbeitsweise und Fallen |
| C. Entscheidungen aus dem Chat | einzelne Festlegungen stehen nur im Gespräch | Regel: jede Nutzerentscheidung sofort in Konzept, Protokoll oder Backlog mit Datum (heute gilt das für alle Entscheidungen dieser Sitzung) |
| D. Private Quellen | Vollfassung des Trainer-Berichts liegt im Obsidian-Vault, nicht im Repo (anonymisiert in `docs/trainer-bericht.md`) | bleibt so; die neue Sitzung braucht den Obsidian-Connector nur für die Vollfassung |
| E. Zugangsdaten | Secrets nur als GitHub-Secrets bzw. `.env` auf dem VPS | nie ins Repo; Liste der Namen steht in README/`CLAUDE.md` → Deployment |
| F. Nutzerpräferenzen | liegen in den Einstellungen des Kontos, nicht im Repo | gelten in jeder Sitzung desselben Kontos automatisch |
| G. Automatischer Einstieg | eine neue Sitzung liest diese Datei nur, wenn man es ihr sagt | Startprompt (8) oder SessionStart-Hook im Repo, der den Pfad nennt |

## 8 Startprompt für eine neue Sitzung

> Projekt Valo (Repo RealSteelDeal/Valo). Lies zuerst `docs/HANDOFF.md`, dann `BACKLOG.md` und `CHANGELOG.md`; `CLAUDE.md` abschnittsweise, `docs/referenz/` gezielt per Suche. Arbeite selbständig bis zum Release: Tests, Doku, Protokoll, Changelog/Backlog, PR, CI, Merge (bei mehreren fertigen PRs als Sammel-Release), Live-Prüfung. Offene Fragen und nächste Pakete stehen in `BACKLOG.md`.

## 9 Plugin-Empfehlung

Geprüft im Plugin-Katalog (9. 12. 2026): Alle Übergabe-Plugins sind von Community-Autoren (`claude-handoff`, `handoff`, `session-handoff`, `claude-context-auto-handoff`, `Project Memory`). Die meisten schreiben auf die lokale Festplatte bzw. in eine SQLite-Datei; in Cloud-Sitzungen ist der Container nach der Sitzung weg, solche Notizen gehen verloren, wenn sie nicht im Repo liegen.

Empfehlung: **kein Plugin**, sondern diese Datei im Repo plus optional ein **SessionStart-Hook im Repo** (`.claude/settings.json`, Skill „session-start-hook“), der beim Start auf `docs/HANDOFF.md` und den offenen PR hinweist. Das ist versioniert, ohne Fremdcode und wirkt lokal wie in der Cloud. Falls doch ein Plugin: am ehesten `claude-handoff` (Übergabenotiz je Branch, lädt sie beim Start), vorher den Code ansehen, weil es Hooks mit erweiterten Rechten setzt.
