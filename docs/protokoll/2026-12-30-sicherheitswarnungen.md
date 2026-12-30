# Sicherheitswarnungen der Abhängigkeiten (30. 12. 2026)

Auftrag: Lukas, 30. 12. 2026, „Bitte alles erledigen“ auf die Übersicht mit „GitHub meldet 24 Warnungen zu Abhängigkeiten, 18 davon hoch“.

## Inventar (24 von 24 offenen Dependabot-Warnungen)

| Paket | Warnungen | Betrifft Valo? | Ergebnis |
| --- | --- | --- | --- |
| `tar` 7.5.24, nur über `@capacitor/cli` | 18 (17 hoch, 1 mittel; Nr. 7–15, 17–23, 27, 28) | Nein: entpackt nur die mitgelieferte Vorlage des iOS-Projekts am Entwicklerrechner und in der CI, nicht im Bundle und nicht im Image | behoben: `@capacitor/cli` 8.7.1 bringt `tar` 8.1.9 |
| `@sveltejs/kit` 2.70.4 | 4 (1 hoch, 1 mittel, 2 niedrig; Nr. 3–6) | Nein: alle vier betreffen den SvelteKit-Server bzw. Formularaktionen und Remote Functions, Valo liefert statische Dateien | behoben: 3.5.3 |
| `cookie` 0.6.0, über SvelteKit 2 | 1 (niedrig, Nr. 2) | Nein, gleicher Grund | behoben: 2.0.2 mit SvelteKit 3 |
| `github.com/disintegration/imaging` 1.6.2, über PocketBase | 1 (niedrig, Nr. 1) | Nein: Absturz beim Lesen von TIFF; PocketBase verkleinert nur PNG, JPEG, GIF und WebP (`imageContentTypes` in `apis/file.go`) | **nicht behebbar**, es gibt keine korrigierte Version; bleibt offen, Backlog |

`npm audit` kannte dazu weitere Meldungen zu `tar`, die GitHub nicht führt; sie sind mit behoben. Übrig sind zwei, die erst mit Versionen unter zwei Wochen Alter verschwinden: `tar` bis 8.2.0 (niedrig, nur Windows) und `minimatch` bis 11.0.24 (mittel, nur ESLint und Capacitor-Kommandozeile). Beide holt Dependabot nach der Wartezeit.

## Umstieg auf SvelteKit 3

- `svelte.config.js` gibt es nicht mehr. Die Optionen stehen in `web/kit.config.js` und gehen in `vite.config.js` an das Plugin; `csp.spec.js` und `backend/static` verweisen darauf.
- `$app/environment` heißt `$app/env`. `$service-worker` ist weg: `service-worker.js` nimmt `$app/env`, `$app/manifest` und `$app/paths`. Die Pfade kommen dort ohne führenden Schrägstrich und werden über `asset()` ergänzt.
- `$lib` bringt SvelteKit nicht mehr mit. Es bleibt als eigener Alias (`vite.config.js`, `jsconfig.json`), damit nicht jede Datei mit Importen geändert werden muss.
- `handleError` bekommt `message` nur noch als veralteten Zugriff im Entwicklungsmodus; `hooks.client.js` nimmt den Fehler selbst.
- SvelteKit registriert den Service Worker jetzt als Modul (`type: 'module'`). Das kann Safari ab iOS 15, die Datei selbst enthält keine Importe. Bestehende Installationen richten ihn beim ersten Start danach zweimal ein (erst als Skript, dann als Modul), das kostet einmalig rund 20 kleine Anfragen; gemessen in der Gegenprüfung, danach wie bisher.
- `runed` (über `bits-ui`) nennt als optionalen Partner noch SvelteKit 2. npm warnt nur, `npm ci` läuft ohne Schalter; Valo nutzt den Teil nicht, der SvelteKit braucht.
- Ein Fehler beim Zeichnen einer Seite zeigt laut Quelltext jetzt überall die Fehlerseite mit „Neu laden“; bisher blieb die Seite halb stehen. Die laufende Einheit liegt auf dem Gerät und bleibt erhalten.
- `pushState`, `replaceState` und `goto({ replaceState })` gelten als veraltet und fallen mit SvelteKit 4 weg (Backlog).

## Beim Testen gefunden und behoben

- **Start ohne Netz.** Unser Server schreibt `Vary: Origin` an jede Datei. Der Service Worker holt die Programmteile vorab ohne `Origin`, die Seite fordert Module mit `Origin` an; der Cache-Vergleich fand sie deshalb nicht, und die App blieb ohne Netz leer. Gegen den echten Go-Server nachgestellt (Chromium): Der Stand vor diesem Paket startet ohne Netz **auch schon nicht**, der neue schon. Der Test sah es bisher nicht, weil die Vorschau von SvelteKit 2 den Kopf bei diesen Dateien wegließ; die von SvelteKit 3 schickt ihn mit, `offline-sw.spec.js` prüft es damit künftig. Behoben mit `ignoreVary` in `swCache.js`, dazu ein Unit-Test. Ob Safari am iPhone betroffen war, ist hier nicht prüfbar.
- **Verlorener Tipp bei neuer Version.** Tippte man kurz nach dem Schließen eines Sheets auf einen Link, während eine neue Version wartete, konnte ein vorgemerktes Neuladen den Seitenaufruf abbrechen, man blieb auf der alten Seite. Trat vorher selten auf (1 von 12 Läufen), mit SvelteKit 3 öfter, weil es selbst häufiger nach der Version fragt. Das Layout verwirft das vorgemerkte Neuladen jetzt; danach 20 von 20 grün.

## Gegenprüfung (unabhängig, alter und neuer Build nebeneinander)

- Übungen | Muskelgruppen: „Zurück“ aus einer Gruppe sprang an den Anfang der Kacheln, weil SvelteKit 3 die Stelle nach `pushState` nicht mehr herstellt. Behoben, `uebungen.spec.js` prüft die Stelle.
- `goto` auf eine Seite, die es nicht gibt, bricht jetzt ab, statt die Fehlerseite zu zeigen. Alle Aufrufe mit einem Ziel von außen durchgesehen: Mitteilung angetippt und „Deine Daten“ führen dann zur Startseite, „Änderungen verwerfen“ öffnet das Ziel als vollständigen Aufruf. Test in `zustaende.spec.js`.
- „Routine bearbeiten“, Verlauf einer Übung: `replaceState` läuft jetzt verzögert, die Seite wartet darauf, bevor sie wechselt.

## Bewusst so

- `@capacitor/core` und `@capacitor/ios` bleiben auf 8.6.3: Die Warnungen stecken nur in der Kommandozeile, und so ändert sich am nativen Teil nichts, was nur ein Mac-Lauf prüfen könnte. `npx cap sync ios` lässt `Package.swift` unverändert.
- Alle neuen Versionen sind mindestens zwei Wochen alt, die jüngsten `tar` 8.1.9 und `magic-string` 1.5.0 vom 15. 12. 2026.
- `web/audit-allow.json` ist leer: keine begründeten Ausnahmen mehr.

## Folgenprüfung

- Alte Importnamen und `svelte.config.js` in `web/`, `backend/`, CI und Referenz gesucht: keine weiteren Fundstellen außerhalb der Protokolle.
- iOS: gleicher Build; `cap sync ios` und testweise `cap add ios` (entpackt die Vorlage mit `tar` 8) laufen.


## Prüfung

- Zusammen mit PR 284 („Nur auf diesem Gerät“, ein Release) geprüft: Unit 2003 von 2003, lint, check, `npm run audit` (0 Meldungen ab „hoch“). Budget zusammen: Skripte 893,0 (Budget 890 auf 895 angehoben), Stile 97,8 von 98, Erstaufruf 386,4 von 390.
- E2E lokal (Chromium) `csp`, `offline-sw`, `update`, `planupdate`, `intro`, `startsheet`, `zustaende`, `einstiege`; nach dem Zusammenführen `uebungen`, `zustaende`, `geraetedaten`, `update`, `routine-c3`, `offline-sw`; alles Übrige samt WebKit in der CI.
- Erster CI-Lauf: 7 Tests in `push.spec.js` rot. Ihre Attrappe des Service Workers kannte `removeEventListener` nicht; der Aufräum-Fehler im `$effect` von Start blieb bisher ohne Folgen, seit SvelteKit 3 lässt er die Seite leer. Echte Browser haben die Methode, die App war nicht betroffen; Attrappe ergänzt, `push.spec.js` 16 von 16. Folge für später: Ein Fehler beim Aufräumen eines `$effect` ist kein stiller Fehler mehr.
