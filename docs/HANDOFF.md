# Übergabe an eine neue Sitzung

Stand 9. 12. 2026. Diese Datei ist der Einstieg für eine neue Claude-Code-Sitzung. Sie ergänzt `CLAUDE.md` um das, was dort nicht steht: laufender Stand, offene Fragen, Arbeitsweise und bekannte Fallen. Nach jedem PR aktualisieren (Abschnitte 2 und 3).

## 1 Lesereihenfolge

1. Diese Datei.
2. `BACKLOG.md` (offene Arbeit, Nutzerhandlungen, Ideen).
3. `CHANGELOG.md` (letzte Änderungen, neueste zuerst).
4. `CLAUDE.md` nur abschnittsweise: „Stack“, „Regeln“, „Einfach: drei Ebenen“, „Fachliches“; die Struktur-Liste gezielt per Suche nach dem Dateinamen (siehe 6.1).
5. Zum Paket, an dem gearbeitet wird: das Konzept in `docs/konzepte/` (Index `docs/konzepte/README.md`) und der jüngste Eintrag in `docs/protokoll/`.

## 2 Stand jetzt

- **Live:** https://training.schuetters.at, Stand von PR #139 (`dbccd55`, 9. 12. 2026): Erfolge EF-5, Datenschutz Fassung 10, Einheit („Anpassen“, „Danach“-Karte, „Überspringen | Vorschau | Weiter“, „Fortsetzen“/„Verlängern“, Ring-Ende, iOS-Korrektur der Schrittleiste), diese Übergabe. Live geprüft: `/api/about` `policy` 10, `operator_ok` false, `ip_header` true, `version` = Commit. Prüfen über `/version.json` und `/api/about`.
- **Offen:** kein PR. Branch `claude/dreamy-brown-9juy5t` ist auf dem Stand von `main`.
- **Cardio über die Sollzeit** (Branch `claude/project-thread-tqg1l5`): Timer zählt als Überzeit weiter, Rückfrage im Abschluss, Feld „Stufe“ am Crosstrainer; Protokoll `docs/protokoll/2026-12-09-cardio-ueberzeit.md`.
- **Am Gerät zu prüfen:** ob die Schrittleiste der Einheit nach der Korrektur unten bleibt (in Chromium nicht nachstellbar). Falls nicht: `backdrop-filter` an `.stepnav` entfernen.
- **Server-Sperren:** Registrierung gebaut (F8), bleibt aber gesperrt, bis die Betreiberangaben gesetzt sind (`operator_ok`). Betreiberangaben erst nach Prüfung der Datenschutzerklärung (Nutzerentscheidung).

## 3 Offene Fragen an den Nutzer

- **Crosstrainer:** Skala laut Nutzer (9. 12. 2026) mindestens 20, vielleicht 25 Stufen; `cardio_logs.level` („Stufe“, 1–30) gibt es seit dem PR „Cardio über die Sollzeit“ (Migration `1797955200_cardio_level.js`), das Paket Cardio-Werte baut darauf auf. Offen: Grenze moderat/anstrengend: Vorschlag „ab der Hälfte der Skala bzw. ab ca. 150 Schritten/min“ als (G). Bekannt: Hauptteil Stufe 8, Ein- und Ausrollen Stufe 6, Steigung 6–8.
- **Live-Aktivität (Sperrbildschirm):** Stand: bleibt in der iOS-Phase, solange der Nutzer nichts anderes sagt.

## 4 Nächste Pakete (entschieden, Reihenfolge)

1. **Cardio-Werte und Cardio-Auswertung** (Backlog „Geplant“, alle Entscheidungen dort). Datenmodell: `cardio_logs` braucht neue Felder per neuer Migration (z. B. `rpm`, `steps`, `spm`, `level`; `distance_km` gibt es schon), alte Clients mitdenken (nur additiv). Kalorien nur Compendium (Crosstrainer 02048 moderat, 02049 anstrengend; u/min gehen nicht in die Rechnung). Auswertung im Verlauf als eigener Bereich mit Geräte-Tabs, Bestwerte je Gerät.
2. **Melden (Bug/Idee)** (Backlog „Geplant“). Neue Collection ohne API-Regeln, Go-Route, Export; `consentGuarded` und Export-Allowlist (`exportFields`) einordnen; Datenschutz Fassung 11 (`POLICY_VERSION` in JS und Go, `POLICY_CHANGES`, Tests mit Fassung anpassen).

Danach laut Backlog: Paket 3 (Rest), iOS-Phase, Datei-Ausgabe vereinheitlichen.

## 5 Arbeitsweise (bewährt)

- **Ablauf je Schritt:** Code + Tests → `CLAUDE.md` (Struktur, Fachliches) → Protokoll `docs/protokoll/<datum>-<thema>.md` mit Zeile „iOS: …“ → `CHANGELOG.md`, `BACKLOG.md`, ggf. „Stand“ in README und `docs/konzepte/README.md` → Commit → PR → CI → Merge → automatisches Ausrollen → Live-Prüfung.
- **Branch:** nur `claude/dreamy-brown-9juy5t` (bzw. der Branch, den die Sitzung vorgibt); nie direkt auf `main`, kein Force-Push. Vor dem Push `origin/main` hineinmergen. Während ein PR offen ist, landet jeder Push darin: Neues erst nach dem Merge pushen oder bewusst im selben PR.
- **GitHub nur über `gh api` (REST):** GraphQL ist gesperrt (`gh pr …` geht nicht).
  - PR anlegen: `gh api repos/RealSteelDeal/trainingslog/pulls -f title=… -f head=<branch> -f base=main -F body=@pr.md`
  - CI: `gh api repos/RealSteelDeal/trainingslog/commits/<sha>/check-runs --jq '.check_runs[]|.name+" "+.conclusion'`
  - Merge: `gh api -X PUT repos/RealSteelDeal/trainingslog/pulls/<n>/merge -f merge_method=merge` (in `.claude/settings.json` freigegeben)
- **Warten:** kein Vordergrund-`sleep`; Schleifen im Hintergrund (`until …; do sleep 30; done`).
- **Commit-Ende:** die zwei Zeilen `Co-Authored-By` und `Claude-Session` aus der Systemvorgabe der Sitzung; PR-Text endet mit „🤖 Generated with [Claude Code](https://claude.com/claude-code)“ und der Sitzungs-URL. Keine Modellnamen in Commits/PRs.
- **Ausrollen:** Merge auf `main` → `image.yml` (Test, Image, Deploy über Secret `HOSTINGER_API_TOKEN`). Ohne Secret über den Hostinger-Connector (`vps_docker_update`, VM 1972658, Projekt `trainingslog`).

## 6 Bekannte Fallen

1. **`CLAUDE.md` ist rund 400 KB groß** (320 Zeilen, sehr lange Zeilen). Sie wird ganz in den Kontext geladen und verdrängt viel. Siehe 7, Empfehlung A.
2. **E2E nutzt den vorhandenen Build:** `playwright.config` startet nur `vite preview`. Nach Änderungen an `web/src` immer erst `npm run build`. Nie während eines laufenden E2E-Laufs bauen oder Tests ändern (der Lauf wird unbrauchbar, viele Fehlschläge nach 1,2 s).
3. **Voller E2E-Lauf dauert ca. 20 min** (640+ Tests). Für Änderungen erst die betroffenen Specs, am Ende einmal voll.
4. **Datumsabhängige Tests:** Specs ohne feste Uhr rechnen mit dem heutigen Wochentag (Wochenplan Mo Kraft, Mi Ausdauer, Fr Kraft). Neue Tests mit `page.clock.setFixedTime` oder ausdrücklicher Wahl schreiben (Beispiel: Nachtragen/Health wählt die Art seit 9. 12. 2026 selbst).
5. **Neue Datenschutz-Fassung** bricht viele Tests (consent, consentText, freunde, coach, katalog, willkommen, datenschutz, fotos, invite, Mock `policy`). Fassung in JS und Go gleich halten.
6. **Svelte 5:** kein Schreiben in `$state` während des Renderns (Modi über `$derived`, nicht in `$effect` setzen); weitere Fallen in `CLAUDE.md` → Regeln.
7. **Svelte-Regex-Tests:** Unit-Tests prüfen Quelltext per Regex (`cardline.test.js`, `bausteine.test.js`, `motion.test.js`). Beim Umbenennen von Texten/Labels diese mitziehen.

## 7 Lücken für eine vollständige Übergabe

| Lücke | Wirkung | Vorschlag |
| --- | --- | --- |
| A. `CLAUDE.md` zu groß | neue Sitzung hat wenig Kontext übrig, Details gehen in der Masse unter | Kern-`CLAUDE.md` auf ca. 30 KB (Stack kurz, Regeln, drei Ebenen, Wortliste, Arbeitsweise); Struktur-Liste und „Fachliches“ nach `docs/referenz/<bereich>.md` (z. B. `einheit.md`, `freunde.md`, `verschluesselung.md`, `ui.md`) mit Verweis je Zeile; Inhalt 1 : 1 verschieben, nichts kürzen |
| B. Laufender Stand nur im Chat | neue Sitzung weiß nichts von offenen PRs und Fragen | diese Datei, Abschnitte 2–4 je PR pflegen (Teil der Checkliste in 5) |
| C. Entscheidungen aus dem Chat | einzelne Festlegungen stehen nur im Gespräch | Regel: jede Nutzerentscheidung sofort in Konzept, Protokoll oder Backlog mit Datum (heute gilt das für alle Entscheidungen dieser Sitzung) |
| D. Private Quellen | Vollfassung des Trainer-Berichts liegt im Obsidian-Vault, nicht im Repo (anonymisiert in `docs/trainer-bericht.md`) | bleibt so; die neue Sitzung braucht den Obsidian-Connector nur für die Vollfassung |
| E. Zugangsdaten | Secrets nur als GitHub-Secrets bzw. `.env` auf dem VPS | nie ins Repo; Liste der Namen steht in README/`CLAUDE.md` → Deployment |
| F. Nutzerpräferenzen | liegen in den Einstellungen des Kontos, nicht im Repo | gelten in jeder Sitzung desselben Kontos automatisch |
| G. Automatischer Einstieg | eine neue Sitzung liest diese Datei nur, wenn man es ihr sagt | Startprompt (8) oder SessionStart-Hook im Repo, der den Pfad nennt |

## 8 Startprompt für eine neue Sitzung

> Projekt Valo (Repo trainingslog). Lies zuerst `docs/HANDOFF.md`, dann `BACKLOG.md` und `CHANGELOG.md`; `CLAUDE.md` nur abschnittsweise. Arbeite selbständig bis zum Release: Tests, Doku, Protokoll, Changelog/Backlog, PR, CI, Merge, Live-Prüfung. Offene Fragen stehen in `docs/HANDOFF.md` Abschnitt 3. Nächstes Paket: Abschnitt 4.

## 9 Plugin-Empfehlung

Geprüft im Plugin-Katalog (9. 12. 2026): Alle Übergabe-Plugins sind von Community-Autoren (`claude-handoff`, `handoff`, `session-handoff`, `claude-context-auto-handoff`, `Project Memory`). Die meisten schreiben auf die lokale Festplatte bzw. in eine SQLite-Datei; in Cloud-Sitzungen ist der Container nach der Sitzung weg, solche Notizen gehen verloren, wenn sie nicht im Repo liegen.

Empfehlung: **kein Plugin**, sondern diese Datei im Repo plus optional ein **SessionStart-Hook im Repo** (`.claude/settings.json`, Skill „session-start-hook“), der beim Start auf `docs/HANDOFF.md` und den offenen PR hinweist. Das ist versioniert, ohne Fremdcode und wirkt lokal wie in der Cloud. Falls doch ein Plugin: am ehesten `claude-handoff` (Übergabenotiz je Branch, lädt sie beim Start), vorher den Code ansehen, weil es Hooks mit erweiterten Rechten setzt.
