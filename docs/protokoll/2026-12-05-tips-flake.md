# 2026-12-05 · Wackelnde Tests in `tips.spec.js`: abgerissene Antworten

Ursachensuche für zwei wackelnde Fälle im ersten Test von `web/tests/e2e/tips.spec.js` („Startseite: Schulter-Tipp …“): (a) am Ende steht der Login statt der Startseite, (b) der Schalter „Tipps anzeigen“ wird beim Klick ausgetauscht („element was detached“). Kein Konzept nötig.

## Inhalt
- **Ursache (App, nicht Test):** Das PocketBase-SDK (0.29.0) fängt einen Fehler beim Lesen des Antwortkörpers ab und macht bei Status 2xx `{}` daraus (`send`: `try { s = await e.json() } catch {}` – nur Abbrüche werden weitergereicht). Der Test ruft `page.goto` schnell hintereinander auf; die alte Seite liest dann gerade noch Antworten, ihr Körper reißt ab, und die alte Seite schreibt mit den leeren Daten noch in `localStorage`. Die schon geladene neue Seite bekommt das als `storage`-Ereignis:
  - `authRefresh` → `authStore.save(undefined, {})` → in `localStorage` steht `{"record":{}}`; der `LocalAuthStore` der neuen Seite übernimmt es, `onChange` → Login. Fall (b) ist derselbe Fehler: Der Login ersetzt die Einstellungen, während Playwright klickt (beide Fehlerbilder zeigen im Snapshot den Login).
  - `getFullList` → `items: []` → `loadStatsData` schreibt einen Auswertungs-Cache **ohne Einheiten** mit neuerem `at`; die nächste Startseite wählt den Tipp beim Öffnen aus diesem Cache und zeigt keinen (dritter Fehlerbefund nach Behebung von (a), Zeilen „Ausgeblendete Tipps zurücksetzen“ bzw. „Nicht mehr zeigen“).
  - Das kann auch am Gerät passieren (Seitenwechsel bzw. Neuladen während einer Antwort, z. B. beim vollständigen Seitenaufruf nach einem Update); betroffen wären außerdem `getOne` der Kontofelder (leerer Datensatz) und Schreibzugriffe der Outbox (leere Antwort statt Fehler).
- **Beleg:** Instrumentierter Lauf (Init-Skript protokolliert `storage`-Ereignisse und `localStorage` beim Laden, nicht committet): in jedem Login-Fehlschlag `storage-event pocketbase_auth new={"record":{}}` direkt nach dem Wechsel auf `/einstellungen`, in jedem Fehlschlag ohne Karte `storage-event tl-stats sessions=0`; ohne Fehlschlag nie. Unit-Test „Ursache“ zeigt das SDK-Verhalten ohne Schutz (leere Liste, Anmeldung überschrieben).
- **Fix:** neues `web/src/lib/safeSend.js`, in `pb.js` über `guardSend(pb)` eingehängt:
  - `wholeBody`: jedes `send` bekommt ein `fetch`, das den Körper ganz liest, bevor das SDK ihn sieht. Reißt er ab, scheitert der Aufruf mit Status 0 (wie ohne Netz): Cache und Kontofelder bleiben, die Outbox versucht es später wieder (Fehlertext leer wie offline). Leerer Körper (204) wie bisher `{}`.
  - Anmelde-Endpunkte (`auth-refresh`, `auth-with-password`, `-oauth2`, `-otp`): eine Antwort ohne Token oder ohne Datensatz-ID ist ebenso ein Fehler mit Status 0; die gespeicherte Anmeldung bleibt. 401 meldet weiter ab.
- Nebenbefund beim Gesamtlauf: `tests/unit/stats.test.js` „Auswertungs-Cache: `at` = Beginn des Abrufs …“ wackelte auch auf main (2 von 12 Läufen): `Date.parse(b.at) < Date.now()` scheitert, wenn Abruf und Antwort in derselben Millisekunde liegen. Prüft jetzt genauer, dass `at` nicht vor dem Start **dieses** Abrufs und nicht nach seiner Antwort liegt (`>= t1`, `<= Date.now()`).
- Doku: `CLAUDE.md` (Struktur `pb.js`, neu `safeSend.js`, Unit-Tests).

## Entscheidungen mit Grund
- **In der App beheben, nicht im Test warten:** Ein Warten auf „alle Anfragen fertig“ im Test hätte den Fehler versteckt; die Seite meldet sich am Gerät genauso ab bzw. verliert den Cache. Der Test bleibt unverändert.
- **Zentral im Client statt je Aufruf:** Der Fehler steckt in jedem `send` des SDK; eine Prüfung an `loadStatsData` und am Login allein ließe Kontofelder und Outbox offen. Ein eigenes `fetch` je Aufruf nutzt die vorgesehene Option des SDK, ohne es zu patchen; ohne eigenes `fetch` wird das globale erst zur Aufrufzeit genommen (Tests, Capacitor).
- **Status 0 statt eines neuen Fehlertyps:** Die App behandelt Status 0 überall als „keine Verbindung“ (Outbox, Bearbeiten, Layout meldet nur bei 401 ab). Kein `isAbort`, weil kein bewusster Abbruch vorliegt.
- **Zusätzlich Token-Prüfung bei Anmelde-Antworten:** schützt auch gegen eine vollständig gelesene, aber leere 200-Antwort (z. B. Proxy-Fehlerseite ohne JSON), die sonst die Anmeldung überschriebe; beim Anmelden erscheint dann die Fehlermeldung statt einer leeren Anmeldung.
- Kein Update des SDK: keine neuen bzw. geänderten Abhängigkeiten (Projektregel); das Verhalten besteht in der gepinnten Version.

## Alte Clients
Keine Migration, keine Änderung an Datenformaten, Outbox-Einträgen, `tl-live`, Push oder Mitteilungen. Ältere App-Stände behalten das SDK-Verhalten. Die iPhone-App nutzt denselben Client (WKWebView-`fetch`, kein CapacitorHttp).

## Prüfung
Selbstprüfung des Diffs: Antworten ohne Körper (204 bei `delete`, Realtime-Abos) bleiben `{}`; 4xx/5xx unverändert mit Status und Daten; Login mit unvollständiger Antwort zeigt den Fehler statt einer leeren Anmeldung; Schreibzugriffe der Outbox mit abgerissener Antwort gelten als „offline“ und werden mit `client_id` erneut versucht (kein Duplikat, siehe Outbox-Regel). Oberfläche unverändert; Sichtprüfung (vite preview Port 4279, 390 und 360 px, hell und dunkel, Screenshots im Scratchpad `shots-tips-flake/`): Einstellungen und Startseite bleiben bei leerer Antwort auf `auth-refresh` angemeldet. Unabhängige Code-/Design-Review folgt nach dem Release.

## Tests
- Vorher (origin/main, Port 4179): `tips.spec.js --repeat-each 10` 1 von 20 fehlgeschlagen; nur Test 1 `--repeat-each 10` 1/10; mit 4 Workern `--repeat-each 24` 2/24 (Login), instrumentiert 4/24 und 2/24 (Login bzw. keine Karte).
- Nachher: instrumentiert `--repeat-each 80 --workers 4` 80/80; **`tips.spec.js --repeat-each 20` 40/40 bestanden**.
- Unit 663/663 (neu `safeSend.test.js` mit 9 Tests: `validAuthData`; Ursache ohne Schutz; abgerissener Körper bei Liste, Datensatz und Anlegen = Status 0; `authRefresh` ohne Körper bzw. unvollständig lässt die Anmeldung unverändert, ohne `onChange`; vollständige Antworten, 204, 404 und 401 wie bisher; `authWithPassword`; globales `fetch` zur Aufrufzeit; `pb.js` schützt Anmeldung und Auswertungs-Cache über `loadStatsData`). `stats.test.js` 30/30 Wiederholungen nach der Korrektur.
- E2E neu in `konto.spec.js`: „Anmelde-Auffrischung ohne lesbare Antwort meldet nicht ab (auch nicht in der nächsten Seite)“ – ohne den Fix reproduzierbar rot, mit Fix grün; `konto.spec.js` 7/7.
- Build ok. Voller E2E-Lauf (Port 4179): 299 bestanden, 1 Fehler: `push.spec.js` erwartet den Ursprung `127.0.0.1:4173` (nur wegen des Ports).

## Offen
Keine.

## Nachtrag: main-Lauf nach dem Merge (#70)
- Der `test`-Job auf main scheiterte an `update.spec.js` „Eingetippt, aber nicht gespeichert …“ (auch in der Wiederholung): Nach „Speichern“ auf /koerper wartete der Test nur auf das erste PATCH an `users`. Es sind zwei (`body_log` und, weil sich das Gewicht ändert, `profile` über `profileFromLog`); lief das zweite beim Zurückkehren noch, sperrte `saving` (`pendingWrites()`) das Neuladen zu Recht, und danach kam kein weiterer Anlass. Im PR-Lauf und lokal (30/30) grün, also Zeitfrage auf dem Runner.
- Fix im Test (keine Abschwächung): Er zählt alle Schreibzugriffe an `/api/` und kehrt erst zurück, wenn keiner mehr offen ist (lokal geprüft: genau 2). Die Erwartung bleibt „der nächste Moment im Vordergrund lädt neu“. `update.spec.js --repeat-each 10` 60/60.
