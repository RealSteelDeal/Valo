# Betrieb und Abhängigkeiten (25. 12. 2026)

Auftrag: Lukas hat am 24. 12. 2026 die Reihenfolge der nächsten Pakete freigegeben („in der Reihenfolge und alle umsetzen“). Paket 6 nimmt die zwei offenen Server-Pakete aus der [Prüfung Server](2026-12-23-pruefung-server.md) (P4 Container und Sicherung, P5 Anmeldung), „`IMAGE` auf dem VPS festlegen“ und die offenen Dependabot-PRs (238, 159, 164 bis 167). SvelteKit 3 und Capacitor 9 gehören nicht dazu.

## Inventar

| Punkt | Herkunft | Ergebnis |
| --- | --- | --- |
| Container läuft als root, ohne Grenzen | N2 | gebaut (Image, Compose, Smoke-Test); Compose-Teil wirkt live erst nach einem Schritt am VPS |
| Healthcheck ohne `start-period` | Vorschlag im Bericht | gebaut |
| Erinnerung entfällt bei Neustart in ihrer Minute | N7 | gebaut |
| Gescheiterter Upload nach R2 meldet niemand | N11 | gebaut (Mail) |
| Alte Sicherungen fallen vor der Prüfung der neuen weg | N12 a | gebaut |
| Lösch-Liste fragt beim Start R2 ab | N12 b | gebaut |
| Kein `X-Content-Type-Options: nosniff` | N12 c | gebaut, Smoke-Zeile |
| Limit-Aufräumen erst ab 10 000 Schlüsseln | N12 d | gebaut |
| Metadaten-Prüfung ohne COM und APP2 | N12 e | gebaut, Server und Client |
| Verwaiste Dateien nur bei Fotos aufgeräumt | N12 f | gebaut für „Melden“ |
| `live_sessions.state` ohne Ablauf | N12 g | **nicht gebaut**, Backlog (siehe unten) |
| Wiederherstellung aus R2 auf frischem Server üben | Vorschlag im Bericht | **nicht möglich** aus der Cloud-Sitzung (braucht einen zweiten Server und die Passphrase), Backlog |
| Passkeys nach Passwort-Reset | N5 | schon erledigt (PR 244) |
| `IMAGE` auf dem VPS auf den Commit festlegen | Rest von N1 | **Entscheidung Lukas**, siehe unten |
| PR 238 kleine npm-Updates (9 Pakete) | Dependabot | 5 übernommen, 4 bewusst nicht (Capacitor ×3, Lucide) |
| PR 166 Vite 8.4.2, PR 165 Svelte-Plugin 7.3.3 | Dependabot | übernommen (gehören zusammen) |
| PR 159 Node 26 | Dependabot | übernommen, auch in der CI |
| PR 167 TypeScript 7.0.2 | Dependabot | **nicht übernommen**: SvelteKit 2.70.4 erlaubt nur TypeScript 5 und 6, svelte-check erst ab 7.1 |
| PR 164 adapter-static 4.0.1 | Dependabot | **nicht übernommen**: verlangt SvelteKit 3 |

Abdeckung: 4 von 4 Funden aus P4/P5 (N2, N7, N11, N12) bearbeitet, bei N12 6 von 7 Teilpunkten gebaut; 6 von 6 Dependabot-PRs geprüft, 3 ganz, 1 teilweise, 2 nicht übernommen.

## 1 Container (N2)

- Das Image legt den Nutzer `valo` (Nummer 10001) an. `/pb/pocketbase` ist jetzt `backend/pocketbase.sh`: Läuft es als root, stellt es den Besitz von `pb_data` um, falls dort etwas nicht `valo` gehört, und startet das Programm (`/pb/pocketbase-bin`) über `su-exec` als `valo`. Damit laufen auch `docker exec trainingslog /pb/pocketbase superuser upsert …` und `offsite …` als `valo` und hinterlassen nichts root-Eigenes; die Befehle in README und `docs/sicherung.md` bleiben gleich.
- Die Umstellung am VPS braucht keinen Handgriff: Beim ersten Start des neuen Images gehört `pb_data` root, der Start stellt es um. Rückweg auf ein älteres Image geht (root liest alles); danach wieder vor stellt der Start erneut um.
- `docker-compose.yml`: `no-new-privileges`, alle Rechte weg bis auf CHOWN, DAC_OVERRIDE, SETGID, SETUID (nur für den Start; der Prozess als `valo` hat danach keine), `mem_limit` 1 GB, `pids_limit` 256, `GOMEMLIMIT` 800 MiB ((G), von der App festgelegt; am VPS liegen daneben Caddy und Vaultwarden).
- Healthcheck mit `--start-period=60s`.
- CI: Der Smoke-Container startet mit denselben Schaltern (`HARDEN`). Neuer Schritt „Container ohne root, Besitz von pb_data“: Prozess 1 gehört `valo`, nichts in `pb_data` gehört root, ein vorher root-eigenes, eingehängtes `pb_data` gehört nach dem Start `valo`.
- Nicht prüfbar in der Cloud-Sitzung: Docker läuft hier nicht. Das Skript und die Schalter prüft erst die CI (Job `image`).
- Aus der Gegenprüfung: Das Image startet mit `--automigrate=false`. Ohne root kann der Server keine Migrationsdatei mehr in `/pb/pb_migrations` schreiben; eine Collection-Änderung im Dashboard wäre gespeichert worden und hätte trotzdem einen Fehler gemeldet. Der Start stellt nur Dateien um, die nicht `valo` gehören, und bricht nicht ab, wenn währenddessen eine verschwindet (`docker exec` bei laufendem Server). `pids_limit: 256` ist (G) ohne Messung unter Last; im Smoke-Test läuft der Server damit.

Wirkung live: Das Image rollt mit dem Merge aus (Server ohne root). Die Zeilen aus `docker-compose.yml` gelten erst, wenn sie im Compose-Inhalt des Projekts am VPS stehen (über den Hostinger-Connector, mit Snapshot vorher).

## 2 Erinnerungen nach einem Neustart (N7)

`RunScheduledSince` (`backend/push/since.go`) ruft den Minuten-Zeitplan für jede Minute seit dem letzten Lauf auf, höchstens 9 Minuten zurück ((G): unter `staleAfter` 10 min). Der Stand steht in `pb_data/push_last_run` (ein Zeitstempel, keine Kontodaten). Doppelte Erinnerungen verhindert wie bisher die Kennung `ref`. Ohne lesbaren Stand läuft nur die aktuelle Minute. Test `since_test.go`.

## 3 Sicherung (N11, N12 a, b)

- Scheitern Upload oder Prüfung nach einer Sicherung, bekommen alle Superuser eine Mail „Sicherung außerhalb des Servers fehlgeschlagen“ (T4, im Stil der anderen Mails, Fehlertext HTML-sicher und gekürzt). `offsite.Service.Alert`, gesetzt in `main.go` auf `admin.OffsiteAlert`.
- `Push` prüft erst, räumt dann auf.
- Beim Start löscht der Server wieder aufgetauchte Konten wie bisher vor dem ersten Request; das Kürzen der Lösch-Liste (mit Abfrage des S3-Speichers) läuft daneben.

## 4 Kleineres (N12 c bis f)

- `X-Content-Type-Options: nosniff` an jeder Antwort. Geprüft: Go setzt den Typ von Skripten und Stilen nach der Endung; Bilder und das Manifest sind von `nosniff` nicht betroffen.
- Limiter räumt abgelaufene Schlüssel einmal je Fenster weg.
- JPEG: Kommentar (COM) und APP2 ohne Farbprofil zählen als Metadaten, am Server (`HasMetadata`) und in der App (`stripMetadata` entfernt sie, `hasMetadata` prüft). Das Farbprofil bleibt erlaubt, sonst scheiterten Fotos von Geräten mit weitem Farbraum. Alte Clients entfernen COM/APP2 nicht; die Kodierer der Browser schreiben beides nicht ((G), allgemeines Wissen, nicht an jedem Gerät geprüft). Träte es doch auf, meldet die App „Foto enthält Metadaten“ statt hochzuladen.
- Bildordner ohne Meldung räumt der Start auf wie bei den Fotos.

Nicht gebaut, N12 g (`live_sessions.state` ohne Ablauf): Leert der Server den Stand einer liegengebliebenen Einheit, übernimmt ein Gerät, das sie noch hat, beim nächsten Abgleich womöglich den leeren Stand (`adopt` in `liveSync.svelte.js`). Das braucht erst eine Regel im Client und einen Test auf zwei Geräten. Backlog.

## 5 Abhängigkeiten

| Paket | vorher | jetzt | Veröffentlicht |
| --- | --- | --- | --- |
| vite | 7.3.8 | 8.4.2 | 8. 12. |
| @sveltejs/vite-plugin-svelte | 6.2.4 | 7.3.3 | 3. 12. |
| svelte | 5.59.2 | 5.60.2 | 4. 12. |
| bits-ui | 2.21.0 | 2.24.0 | 5. 12. |
| @playwright/test | 1.63.0 | 1.65.2 | 1. 12. |
| tailwind-merge | 3.7.0 | 3.7.3 | 1. 12. |
| tailwind-variants | 4.0.2 | 4.1.0 | 26. 11. |
| Node (Image und CI) | 22 | 26 | |

- Regel „keine Releases jünger als zwei Wochen“: Alle neuen oder geänderten Einträge im Lockfile sind am 24. 12. mindestens 14 Tage alt (jüngster: `@rolldown/pluginutils` 1.1.2 vom 9. 12.).
- Vite 8 baut mit Rolldown statt Rollup. Gemessen (gzip): Skripte gesamt 871,0 → 814,9 kB, Erstaufruf 421,9 → 404,1 kB, größte Datei 80,3 → 77,7 kB, Stile 88,2 → 88,5 kB. Budgets bleiben, wie sie sind (PR 245 ändert dieselbe Datei).
- Folge von Vite 8, im Browser-Test gefunden: Stile verkleinert jetzt Lightning CSS. Stand `backdrop-filter` vor `-webkit-backdrop-filter`, blieb im Build nur die Form mit Präfix, Chrome und Firefox hätten kein Milchglas mehr gezeigt (Tab-Leiste, Speicherleisten, Köpfe). An 16 Stellen in 12 Dateien steht jetzt erst die Form mit Präfix, dann die ohne; `cssPrefix.test.js` hält die Reihenfolge fest. Folgenprüfung der anderen Paare mit Präfix: `user-select`, `hyphens`, `mask`, `line-clamp` bleiben im Build vollständig.
- Dritte Folge, im Browser-Test gefunden: Scheitert ein Seitenwechsel ohne Netz, meldet Vite 8 zuerst „Unable to preload CSS …“. Die Fehlerseite hielt das nach „online“ für einen unerwarteten Fehler und lud nicht von selbst neu; `errorPage.js` kennt die Meldung jetzt (wie `appUpdate.js` schon vorher), Fall in `zustaende.test.js`.
- Zweite Folge, von der Gegenprüfung gefunden: Mit dem Ziel der Vorgabe (Safari 16.4) schrieb Lightning CSS alle `min-width`/`max-width`-Abfragen in die Bereichs-Schreibweise um (`width<=389px`), strich `-webkit-appearance` und den Ersatzwert `overflow: hidden` vor `overflow: clip`. Safari vor 16.4 hätte damit die Regeln für schmale Geräte übergangen; die iPhone-App läuft ab iOS 15. `vite.config.js` legt deshalb `build.cssTarget` mit Safari und iOS 15 fest und lässt die Farben (oklch) unverändert (`css.lightningcss.exclude: Features.Colors`); der Ersatzwert für `.tl-dots` steht in einem eigenen `@supports`-Block. `lightningcss` 1.33.0 ist dafür als eigene Abhängigkeit eingetragen (war schon im Lockfile). iOS: betrifft die App in WKWebView genauso, damit behoben.
- **Lucide bleibt bei 1.74.0.** 1.89.0 zeichnet 16 der 146 genutzten Icons anders, darunter sichtbar `bike` (jetzt eine Figur auf dem Rad mit gefülltem Kopf), `person-standing` (Tab-Leiste), `accessibility`, `link`, `unlink`, `smartphone`. Das ändert das Aussehen und passt nicht mehr zu den eigenen Piktogrammen (hohle Köpfe). Entscheidung Lukas.
- **Capacitor bleibt bei 8.6.2.** 8.6.3 verlangt dieselbe Version in `web/ios/App/CapApp-SPM/Package.swift` (dort fest `8.6.2`); das ist ein nativer Teil und wartet auf die iOS-Phase (Regel „Web zuerst“).
- TypeScript 7 und adapter-static 4 kommen mit SvelteKit 3.

iOS: Der Build der iPhone-App nutzt denselben Vite-Build; `ios.yml` baut mit Node 26. Nicht gebaut und nicht geprüft (Workflow nur von Hand, kein Xcode hier). Vor dem nächsten TestFlight-Build einmal „Run workflow“ starten. Die Metadaten-Regel für Fotos gilt auch in der App (gleicher Code). Server-Teile berühren die iPhone-App nicht.

## 6 `IMAGE` auf dem VPS festlegen (Rest von N1)

Heute zieht das Update am VPS `latest`. Fest auf den Commit ginge nur, wenn die CI bei jedem Ausrollen das Projekt am VPS mit neuem Compose-Inhalt anlegt (`IMAGE=…:<sha>`); die Hostinger-API ändert Umgebungswerte nur so. Dafür müssten die Betreiberangaben als GitHub-Secrets vorliegen, und jeder Lauf ersetzte den Compose-Inhalt am Server. Gegenwert: Ein Neustart des Containers kann nie eine andere Version holen als die geprüfte. Das geschieht heute praktisch auch nicht (gezogen wird nur beim Update, und die CI prüft danach `version` in `/api/about`). Vorschlag: bei `latest` bleiben und den Punkt schließen. Entscheidung Lukas.

## Tests

- Go: `go vet ./...`, `go test ./...` grün (neu: `TestRunScheduledSince`, `TestOffsiteAlert`, `TestSweepExpiredKeys`, `TestSweepOrphanImages`, Fälle in `TestHasMetadata`, `TestPushVerifyPrune`, `TestSecurityHeaders`).
- Web: `npm run lint`, `npm run check`, Unit-Tests 1848 von 1848 (auch unter Node 26.15.1), Build, Bundle-Größe im Budget.
- E2E Chromium lokal mit dem vorinstallierten Browser (Playwright 1.65.2 gegen Chromium der Sitzung über `PW_CHROMIUM_PATH`): erster voller Lauf mit Vite 8: 830 von 834 bestanden, 3 Fehler (zweimal Milchglas, einmal Fehlerseite ohne Netz; alle drei Folgen von Vite 8 und behoben, siehe 5) und 1 Test erst im zweiten Versuch (Foto ohne Netz). Stand nach den Korrekturen: siehe PR (die CI ist maßgeblich, sie prüft auch WebKit).
- Nur in der CI: WebKit, Docker-Build mit Node 26, Smoke-Test mit Härtung, Trivy, Lighthouse.
