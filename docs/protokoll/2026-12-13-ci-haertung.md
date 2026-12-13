# 13. 12. 2026 – CI mit Sicherheits- und Qualitätschecks

Vom Nutzer am 13. 12. 2026 freigegeben (Strang B aus „Valo professionalisieren und optimieren“). Nicht Teil davon: CSP-Header, Umbau von `CLAUDE.md`, Datenschutzdateien.

## Ausgangslage

`image.yml` prüfte Go (vet, Tests), Unit- und E2E-Tests und den Container (Smoke-Test). Es gab keinen Linter, keine Typprüfung der Svelte-Dateien, keine Prüfung der Abhängigkeiten auf bekannte Lücken, keinen Image-Scan, keine Leistungs- und Größenbudgets und keine automatischen Updates. Secret-Scanning mit Push-Schutz war in den Repo-Einstellungen schon an.

## Was gebaut ist

- **Dependabot** (`.github/dependabot.yml`): montags npm, Go, Actions und Docker-Basis-Images; Minor/Patch je Bereich als eine PR, Majors einzeln, Capacitor-Major ausgenommen (iOS-Phase). Dependabot-Warnungen und -Sicherheitsupdates in den Repo-Einstellungen schaltet der Nutzer ein (die Sitzung hat dafür keine Admin-Rechte, 403); Label `abhaengigkeiten` angelegt.
- **govulncheck** im Job `test` (nur Lücken in erreichbarem Code, Version fest).
- **npm audit** über `scripts/audit.mjs`: bricht ab „high“ ab; Ausnahmen nur begründet und befristet in `web/audit-allow.json`. Abgelaufene Ausnahmen brechen ab, nicht mehr gebrauchte melden eine Warnung (damit eine Dependabot-PR, die eine Lücke schließt, nicht rot wird).
- **ESLint** (`web/eslint.config.js`) und **svelte-check** (`web/jsconfig.json`, `--fail-on-warnings`) im Job `test`.
- **Secret-Scan** als eigener Job `secrets`: gitleaks über die ganze Historie, Ausnahmen für feste Testdaten in `.gitleaks.toml`. `image` (und damit das Ausrollen) wartet darauf.
- **Trivy** über das gebaute Image nach dem Smoke-Test (ab HIGH, nur mit verfügbarer Korrektur, Ausnahmen in `.trivyignore`).
- **Lighthouse CI** gegen den Smoke-Container (`web/lighthouserc.json`), Berichte als Artefakt.
- **Bundle-Größe:** `rollup-plugin-visualizer` (nur mit `ANALYZE=1`, Baumkarte als Artefakt) und `scripts/bundle-size.mjs` gegen `web/bundle-budget.json`, Tabelle in der Zusammenfassung des Laufs.

## Was die neuen Prüfungen gefunden haben (behoben)

- **Go:** `golang.org/x/net` 0.61.0 mit einer HIGH-Lücke (DoS in `x/net/html`, Trivy-Fund) → 0.62.0; govulncheck in der CI fand danach vier im Code erreichbare Lücken (GO-2026-7052, -7051, -7049, -7039 in `x/net/http2`, `net/http`, `mime/multipart`, u. a. über Web Push und den Server) → `x/net` 0.64.0 und Go 1.27.5 (`go.mod` und `Dockerfile`).
- **Image (Trivy):** veraltete Alpine-Pakete (busybox, OpenSSL; 7 HIGH mit Korrektur) → `apk upgrade` in der Laufzeitstufe des `Dockerfile`.
- **svelte-check:** 15 Fehler (fehlende Typ-Helfer der shadcn-Komponenten, jetzt als JSDoc in `utils.js`), 49 Warnungen. Behoben: ungenutzte CSS-Regeln (10 Selektoren in 7 Dateien), `aria-pressed` an Radio-Knöpfen (Anstrengung und Cardio-Aktivität in Einheit und Bearbeiten, jetzt nur `aria-checked`), `nav` mit `role="tablist"` im Verlauf (jetzt `div`), begründete `svelte-ignore` an den Diagrammen und am Foto-Vergleich. 33-mal `state_referenced_locally` (Props bewusst mit dem Startwert gelesen) ist abgeschaltet.
- **ESLint:** ungenutzte Variablen, Importe und Funktionen (u. a. `isNow`/`nowItem` in der Einheit, `step` im Bearbeiten), unnötige Startwerte, ein Setter mit Rückgabe im Test, ein `{#each}` ohne Schlüssel. Zwei `{@html}` mit SVG sind über `safeSvg` geprüft und begründet freigegeben.
- **npm audit:** 22 Meldungen ab „high“, alle begründet ausgenommen bis 31. 3. 2027 (siehe unten). `minimatch` über `npm audit fix` aktualisiert.

## Entscheidungen (alle (G))

- **SvelteKit-Lücke ausgenommen statt Kit 3:** GHSA-3r8g-jcqq-3p5j betrifft Remote Functions am SvelteKit-Server; Valo baut statisch ohne Server. 2.70.4 ist die letzte 2.x, behoben erst in Kit 3 (eigener Umstieg, Backlog).
- **`tar` ausgenommen:** kommt nur über `@capacitor/cli` 8 (Werkzeug am Entwicklerrechner), nicht ins Bundle und nicht ins Image; behoben mit Capacitor 9 in der iOS-Phase.
- **gitleaks und Trivy als Release-Binary mit Prüfsumme statt Marketplace-Action:** keine Fremd-Action mit Tag, der sich verschieben lässt; Version und SHA-256 stehen in `env` von `image.yml`. Nachteil: Dependabot hebt sie nicht an.
- **Lighthouse ohne öffentlichen Upload:** Berichte bleiben Artefakte des Laufs. Geprüft werden nur Seiten ohne Anmeldung (`/`, `/datenschutz`); SEO zählt nicht (private App).
- **Budgets mit rund 10 % Luft über dem Stand:** Skripte gesamt 674 kB gzip (Budget 740), Stile 70 (78), Erstaufruf 354 (390), größte Datei 61 (68). Lokal mit Lighthouse: Leistung 0,92–0,95, Barrierefreiheit und Best Practices 1, LCP 2,1–2,2 s, TBT 150–250 ms. Die CI-Rechner sind etwa halb so schnell (Lighthouse bremst fest um das Vierfache): dort lag TBT auf `/datenschutz` einmal bei 516 ms, daher Budget 800 ms statt 500 – fängt eine Verdopplung weiterhin.
- **Prüfreihenfolge im Job `test`:** Audit, Lint und svelte-check vor den Tests, damit ein schneller Fehler nicht erst nach dem langen E2E-Lauf auffällt.

## Offen

- Erstaufruf lädt 354 kB gzip (102 vorgeladene Module) – Kandidat für ein späteres Paket (Startseite aufteilen).
- Die abgeschalteten `state_referenced_locally`-Stellen einzeln prüfen, wenn eine der Dateien ohnehin angefasst wird.
- Ausnahmen in `audit-allow.json` laufen am 31. 3. 2027 ab: bis dahin Kit 3 bzw. Capacitor 9 oder neu bewerten.

## Prüfung

- Lokal: `npm run lint`, `npm run check` (0 Fehler, 0 Warnungen), `npm run audit`, `npm run test:unit` (1349 grün), Build mit `ANALYZE=1`, `scripts/bundle-size.mjs`, `go vet`/`go test` grün, gitleaks über die Historie ohne Fund, Trivy über `backend` nach dem Update ohne Fund, Lighthouse CI gegen den lokal gestarteten Server mit allen Budgets grün, `actionlint` ohne Befund, voller E2E-Lauf.
- govulncheck und der Trivy-Scan des fertigen Images laufen nur in der CI (Datenbank-Hosts in der Cloud-Sitzung gesperrt, kein Docker-Daemon).

iOS: keine Änderung (nur Web-Quellen ohne sichtbare Wirkung; Capacitor unverändert).
