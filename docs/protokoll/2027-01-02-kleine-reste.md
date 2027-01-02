# Protokoll 2. 1. 2027: Kleine Reste aus dem Backlog

Auftrag (Lukas, 1. 1. 2027, Dauerauftrag): „Ja ich sagte doch schon alles aus dem Backlog bauen was du ohne mich machen kannst.“ Vier Punkte: npm-Update, wacklige Browsertests, Landkarte, überholte Backlog-Einträge.

## npm-Update

`@playwright/test` 1.66.1 und `@lucide/svelte` 1.94.0, beide vom 17. 12. 2026. Der Vorschlag von Dependabot (#308) war rot, und das zu Recht: Playwright bringt Chrome 161 mit, und darin lud Start das sichtbare Foto zweimal. Das unscharfe Licht hinter dem Kopf (`stage()` in `depth.js`) war ein zweites `<img>` mit derselben Adresse. Weil das Foto vom Geschlecht im verschlüsselten Körperprofil abhängt, lädt die App die Fotos der anderen Geschlechter immer mit; eine zweite Anfrage nur für das sichtbare hätte dem Server die Angabe verraten. Das Licht wird jetzt von dem schon geladenen Foto auf ein kleines `<canvas>` abgemalt. Im Bildvergleich alt gegen neu sieht es gleich aus. Mit Chrome 161 nachgestellt, danach dort und im bisherigen Chromium grün.

## Wacklige Browsertests

Die zwei Tests aus dem Backlog (`startsheet.spec.js:101`, `fotos-vault.spec.js:64`) liefen 28- und 24-mal unter Last, immer grün. In den letzten rund zwölf CI-Läufen fielen sie nicht auf. Eine Ursache ist **nicht gefunden**, der Eintrag bleibt deshalb mit Ablaufdatum stehen.

Aufgefallen waren in diesen Läufen andere, deren Ursache feststeht:

- **`willkommen.spec.js`, neue Fassung der Datenschutzerklärung (Fehler der App):** Anmeldung und Layout fragen den Stand der Einwilligung beide ab. Kam die zweite Antwort, während `/einwilligung` noch lud, brach eine zweite Navigation die erste ab und Start blitzte auf. `checkGate` wartet jetzt, solange die erste läuft. Der Test verzögert die Antworten absichtlich und scheitert am alten Stand jedes Mal.
- **Abgleich beim „wieder Netz“ (Fehler der App, `konto.spec.js:75`):** Lief gerade ein Abgleich, der noch ohne Netz begonnen hatte, ging der Anlass verloren. Der Handler verlangt jetzt danach einen zweiten (`syncUserFields({ rerun: true })`). Dazu stellt der Test das Netz vor dem Eintrag ab statt danach.
- **`katalog.spec.js:210` (Fehler im Test):** Das Testkonto hatte das Onboarding noch offen, Start leitete manchmal weiter, bevor der Test tippte.

## Landkarte

Alle Ansichten sind neu aufgenommen, hell und dunkel: 740 (Einheit 142, Start und Plan 189, Verlauf und Körper 191, Konto und Einstellungen 218). 36 sind neu, keine ist weggefallen. Die Pakete vom 1. 1. 2027 stehen in `web/tests/atlas/seit-1-januar.spec.js`: E-Mail ändern, Kraftziel samt Zusammenfassung, Intervall-Timer, Einheiten übernehmen, übliche Uhrzeit und Kalender beim Planen, Ø Puls aus Health. Die 153 Bausteinkarten sind weiter vom 30. 12. 2026.

**Dabei gefunden (Fehler der App): leere Kacheln unter „Fotos“.** In 4 von 10 Aufrufen luden nur die ersten vier Vorschaubilder. Kam der Kontoabgleich beim Start an, während sie luden, leerte die Seite ihre Warteschlange, und jede Kachel meldet sich nur einmal. Die Warteschlange bleibt jetzt stehen, und gescheiterte Kacheln laden nach. Danach 20 von 20 vollständig. Der neue Test in `fotos.spec.js` stellt den Ablauf fest nach und scheitert am alten Stand.

## Backlog

Jeder Eintrag ist gegen den heutigen Stand geprüft, abgehakt oder gekürzt ist nur, was sich belegen lässt. Ein vermeintlich erledigter ist offen: Der Schlüssel für Mitteilungen über Apple fehlt am Server (`/api/push/key` meldet `"apns": false`). Bis er eingetragen ist, plant die iPhone-App ihre Mitteilungen selbst.

Der automatische Start des iPhone-Baus wäre möglich, bleibt aber aus: Er hieße bei jeder Änderung unter `web/` einen neuen TestFlight-Build. Das entscheidet Lukas.

iOS: gleicher Build, keine nativen Änderungen; `<canvas>` und der Abgleich laufen in WKWebView wie in Safari, am Gerät nicht geprüft. Keine Datenschutz-Änderung, keine Migration.
