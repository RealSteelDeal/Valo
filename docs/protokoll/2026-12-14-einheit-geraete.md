# Einheit geräteübergreifend fortsetzen (14. 12. 2026)

## Anlass

Lukas hat eine Einheit am iPad gestartet und wollte am iPhone weiter eintragen; das iPhone sah sie nicht. Frage: „Ist das nicht möglich mit einer WebApp geräteübergreifend weiterzumachen?“

## Ursache

Die laufende Einheit lag nur im localStorage des Geräts (`tl-live`, `web/src/lib/live.svelte.js`) und ging erst beim Speichern über die Outbox an den Server. Mit einer Web-App ist das Fortsetzen möglich; es fehlte die Ablage am Server.

## Entscheidung

Karte an Lukas mit drei Wegen; gewählt „Fließend mitnehmen“ (Empfehlung): jedes Gerät holt den neuesten Stand und trägt weiter ein, nur bei echtem Konflikt nach Arbeit ohne Netz fragt die App. Abgestimmt mit dem Thread „KI-Slop in Valo vollständig beheben“: dieser PR belegt Datenschutz Fassung 14, dort folgt die Neufassung der Texte als 15.

## Gebaut

- Server: `backend/live` (GET/PUT `/api/live`, POST `/api/live/end`, Zähler `rev`, 409 bei veraltetem Stand bzw. beendeter Einheit, A-Prüfung, Limit), Migration `1798560100_live_sessions.js`, Export (`live_sessions` ohne `wid`), Löschen über die Kaskade, Smoke-Test.
- App: `liveSync.svelte.js` (Hochladen 1,5 s nach dem letzten Tipp, Holen bei Start/Vordergrund/„online“/alle 15 s), `liveMerge.js` (Drei-Wege-Zusammenführung je Übung, flüchtige Teile still, Entscheidung `planSync`), `LiveSyncSheet.svelte` (Rückfrage, Hinweis „Einheit schon gespeichert“), `live.svelte.js` mit `sid`, `onLive`, `replaceLive`; `tl-live-sync` in `storageInfo.js`; `/api/live` in `OWN_ROUTE` (deutsche Fehler).
- Datenschutz Fassung 14 (Änderungsliste, „Trainings“, „Verschlüsselung“); Einwilligung a1 unverändert.

## Tests

- Go: `live_test.go` (9 Tests, u. a. Ende auf älterem Stand → `stale`), Export- und Löschtests um `live_sessions` erweitert; `go vet` und `go test -count=1 ./...` grün.
- Unit: `liveMerge.test.js` (16 Tests), Fassung 14 in `consentText.test.js`; `npm run test:unit` 1408 von 1408 grün.
- E2E: `geraete.spec.js` (4 Tests, zwei Browser-Kontexte mit gemeinsamem Mock; dreimal wiederholt stabil). Voller Lauf Chromium 678 von 682; die vier Fehlschläge (drei feste Fassungsnummern, ein bekannter Wackler `konto.spec`) behoben bzw. im Einzellauf grün. WebKit nur in der CI.
- `npm run lint`, `npm run check` ohne Warnungen.

## Folgenprüfung

Alle Stellen, die `tl-live` lesen oder die laufende Einheit beenden, durchgesehen: `discardSession` (Speichern und Verwerfen in der Einheit) meldet das Ende; `accountApi.js` (Abmelden mit Wartendem) und `localNotify.js` lesen `tl-live` nur; `claimDevice`/Abmelden entfernen `tl-live-sync` mit allen Kontodaten (`tl-`-Präfix, nicht in `DEVICE_KEYS`). Feste Nummern der Fassung in Mock, Specs (`datenschutz`, `freunde`, `coach`, `katalog`, `willkommen`) und Unit-Tests nachgezogen. Report-Kontext (`report.js`) liest die laufende Einheit unverändert nur grob.

## Gegenprüfung

Unabhängiger Subagent ohne Kenntnis des ersten Durchgangs: 13 Funde, davon 12 behoben (Schleife bei „Diese hier behalten“, Ende auf älterem Stand, `sid` älterer Einheiten, Pulsgurt und Erinnerungen beim Wechsel, Übernehmen über Ungemeldetes, Text „zweite Einheit“, Kontowechsel, Liste beendeter Einheiten, 24-h-Grenze, zwei Hinweise gleichzeitig, Server-Texte, zu großer Stand, Doku). Bewusst offen (im Konzept): zwei Tabs auf einem Gerät, Aufschub bis zur Einwilligung.

CI (WebKit, `session.spec`): Neuladen brach die Anfrage des Hintergrund-Abgleichs ab („access control checks“). Seitdem sendet `flushLiveNow` den Stand direkt per `keepalive` (bis 60 KB, wie `push.js`); Chromium-Lauf von `geraete`, `session`, `kompatibel` grün, WebKit prüft die CI.

## iOS

iOS: gleicher Build in WKWebView, nur `fetch` über `pb.send`, kein natives Gegenstück nötig. Grenze: die Pulsgurt-Aufzeichnung bleibt auf dem Gerät, das sie gestartet hat.
