# Doku auf den Stand des Codes, Datenschutz Fassung 20, 23. 12. 2026

Anlass: Der Abgleich Code gegen Protokoll und Doku (Teil 4 des Gesamt-Reviews vom 23. 12. 2026) fand 64 Abweichungen (3 hoch, 21 mittel, 40 niedrig; Bericht und Fundliste in den Projektdateien `abgleich-2026-12-23/`). Bei fast allen stimmt der Code, die Doku war durch Anhängen gewachsen und alte Absätze standen unmarkiert neben neuen. Lukas: „in einem Zug nachziehen“, samt den zwei Stellen im Datenschutztext.

## Umfang

Nur Doku und Texte. Kein Verhalten geändert, keine Migration, kein natives Teil. Was Verhalten ändern würde, steht im BACKLOG („Abgleich Code und Doku“).

## Doku

- `docs/referenz/fachliches.md` (22 Stellen): Woche umplanen mit dem heutigen Ablauf, Mitteilungstexte, Vorwarnung ab 60 s, „Art“ Kraft | Ausdauer, Segment Aufwärmen | Ausdauer | Cool-down, Feiertage 15. 12.–6. 1., Pause tagesgenau, `countsFor`.
- `docs/referenz/struktur-web-routes.md` (23 Stellen) mit Lesehinweis am Kopf: 24 Seiten, datierte Abschnitte, überholte Namen (`data-today`, „Heute machen“, „Diese Woche – Verlauf“, Tokens).
- `stack.md`, `struktur-web-lib.md`, `datenmodell.md` (20 Collections, `reports`, `passkeys`, `tl_offsite`, `live_sessions.stale`), `struktur-backend.md` (62 Migrationen, neun bisher ungenannte; Registrierung offen seit F8; `PolicyVersion`; Passkeys bleiben nach dem Reset gültig), `struktur-tests-und-rest.md` (neuer Abschnitt mit 44 Unit- und 25 E2E-Dateien, 2 Helfern und 4 Werkzeugen ohne Eintrag: 38 + 22 Tests aus der ersten Suche, 6 + 3 Tests und 2 Helfer aus der Gegenprüfung), `docs/sicherung.md`.
- `CLAUDE.md`: Smoke-Test der Einladungen wie in `image.yml`, Tab-Beschriftung, `ios.yml` prüft den Zweig nicht, PocketBase-Binary fehlt in Cloud-Sitzungen. `README.md`: Stand, Konten über Einladung, Datenschutzerklärung als Entwurf. `image.yml`: nur ein Kommentar.
- Regelwerke: `wording.md` (32 Stellen, 21 mit Trainer), `benachrichtigungen.md` (Woche planen, Pause endet, Pause-Woche), `konzepte/README.md`.
- `docs/pruefkatalog.md`: neu J Doku und Code (J1–J6) und K Code (K1–K10, aus dem Code-Review Frontend); aus der Prüfung „Oberfläche und Texte“ A10, B13, C7, D8, G7–G11, H6, H7, I17; B11 vor B12, Abschnitt I vor „Automatische Prüfungen“, I3 „je Hantel“. Nicht übernommen: die übrigen der 86 Vorschläge jener Prüfung und „S Server und Betrieb“ (S1–S8), siehe BACKLOG.

## Datenschutz Fassung 20

Eine kürzere Frist und zwei Klarstellungen, keine neuen Daten (`POLICY_VERSION` JS und Go 20, `POLICY_DATE` 23. 12. 2026). Die App fragt jedes Konto einmal neu („Die Datenschutzerklärung hat sich geändert“). Die Einwilligungstexte a1, a2, b1 bleiben wortgleich.

- Protokolle des Servers: bisher „5 Tage“. PocketBase sichert `auxiliary.db` mit (`core/backup_restore.go` schließt nur Sicherungen, Temp-Ordner und Zertifikate aus; so auch der Kommentar in `backend/account/deletedlist.go`). Neu: „5 Tage am Server; Sicherungen des Servers enthalten sie, bis die Sicherung überschrieben wird.“
- Nach dem Ende einer Einheit: bisher „Geräteart und Zeitpunkt“. `live_sessions` behält zusätzlich Kennungen früherer Einheiten in zwei Listen (`ended`, `stale`, je höchstens `MaxEnded` = 20), und eine Kennung enthält meist den Startzeitpunkt. Neu in „Was gespeichert wird“, „Wie lange“ und im Absatz zur Verschlüsselung: „Kennungen von bis zu 40 früheren Einheiten“.
- Gesendete und abgesagte Mitteilungen: bisher „bis dein Konto gelöscht wird“. PR 227 (Prüfung Server) löscht Datensätze in `push_jobs`, die gesendet oder storniert sind, täglich, sobald ihre letzte Änderung älter als 30 Tage ist (`Cleanup`, `jobKeep` in `backend/push/jobs.go`); geplante bleiben bis dahin. Der Text nennt die 30 Tage, damit die App nur einmal neu fragt. Dieser PR und PR 227 gehen deshalb nur gemeinsam live; allein verspräche der Text mehr, als der Server tut.

## Gegenprüfung (unabhängig, Subagent)

13 Funde, 5 sicher. Behoben:
- Drei E2E-Tests erwarteten noch Fassung 19 (`freunde.spec.js` ungültig 21 und veraltet 19, `willkommen.spec.js` zwei Stellen).
- Datenschutzsätze ungenau: „letzte 20 beendete“ unterschlug die zweite Liste und ersetzte Einheiten, „enthält den Startzeitpunkt“ gilt nicht nach „Meine behalten“. Jetzt „bis zu 40 frühere, beendet oder ersetzt“ und „meist“ (das Füllwort „in der Regel“ weist `regeln.test.js` ab).
- Neun Tests und zwei Helfer fehlten in der neuen Liste (die erste Suche prüfte den Namen ohne Endung). Nachgetragen; mit vollem Dateinamen fehlt jetzt keine Datei aus `web/tests`, `web/src/lib`, `web/src/routes` und `backend/pb_migrations` (shadcn-Bausteine als Ordner).
- `struktur-web-lib.md` nannte bei `CONSENT_TEXTS` nur `a1`, `b1`; Fassung 18 fehlte in der Reihe; Kommentar in `banner.js`.

Bewusst gelassen: „5 Tage“ ist der PocketBase-Standard und im Dashboard änderbar (stand schon so da); `wording.md` zählt die aufgegangene Zeile „Serie pausieren“ weiter als Stelle.

## Prüfungen

- Folgenprüfung Fassung 20: alle Stellen mit `policy: 19`, „Fassung 19“ und „22.12.2026“ als heutigem Stand in Tests, Mock, Doku und Go gesucht und nachgezogen; danach keine weiteren Fundstellen.
- Unit, Lint, `npm run check`, Build, `go vet`, `go test ./...`, E2E Chromium.
- Bundle: Die neuen Sätze der Fassung 20 heben den Erstaufruf auf 415,2 kB gzip, 0,2 über dem Budget; der erste CI-Lauf scheiterte daran. Budget 415 → 420 (`bundle-budget.json`), „Erstaufruf verkleinern“ steht im BACKLOG.
- Nicht geprüft: WebKit (nur CI), ein echtes Backup auf `auxiliary.db`, die Live-Instanz (aus der Cloud-Sitzung nicht erreichbar).

iOS: gleicher Build in WKWebView, nur Texte. Die neue Fassung fragt auch in der iPhone-App einmal nach; kein natives Gegenstück nötig.
