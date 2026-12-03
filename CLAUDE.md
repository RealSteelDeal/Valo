# Trainingslog – Projektkontext für Claude Code

Private Web-App (PWA) von Lukas zum Erfassen und Auswerten seiner Einheiten im Fitnessstudio. Wird im Studio am Handy mit einer Hand bedient, oft mit schlechtem Empfang. Live unter https://training.schuetters.at. Vorerst ein Nutzer, mehrbenutzerfähig angelegt.

## Stack

- **Backend:** PocketBase 0.40.6 (SQLite, Auth, REST, Admin unter `/_/`) als Go-Programm (`backend/main.go`, verhält sich wie das offizielle Binary inkl. JS-Migrationen), ergänzt um Web Push (`backend/push`, VAPID über `webpush-go`). Versionen in `backend/go.mod` gepinnt, Go-Version dort und im `Dockerfile`.
- **Frontend:** SvelteKit 2 + Svelte 5 (Runes), `adapter-static`, `ssr = false`, `prerender = true`. PocketBase liefert den Build aus `pb_public` aus; für unbekannte Pfade kommt die Start-`index.html` (SPA-Fallback). Deshalb `paths.relative = false` (absolute `/_app`-Pfade), sonst bleiben verschachtelte Routen wie `/einheiten/bearbeiten` beim direkten Aufruf leer. Die Vite-Vorschau der E2E-Tests verhält sich anders und deckt das nicht ab; der CI-Smoke-Test prüft es im Container.
- **UI:** shadcn-svelte (Stil „vega“, Komponenten unter `web/src/lib/components/ui/`, Stand Tag `shadcn-svelte@1.8.1`) auf Tailwind CSS 4.3.5 + bits-ui 2.21.0, Icons `@lucide/svelte` 1.74.0 (Einzelimport `@lucide/svelte/icons/<name>`). Die CLI erreicht ihre Registry hier nicht: Komponenten von raw.githubusercontent.com geladen, die `cn-*`-Platzhalter aus `registry/styles/style-vega.css` in Tailwind-Klassen aufgelöst, Buttons/Inputs/Tabs auf ≥ 44 px vergrößert. Theme-Tokens in `web/src/app.css` (oklch, dunkel per `prefers-color-scheme`, `dark:`-Variante ebenso); alte Namen (`--bg`, `--ink`, `--acc` …) zeigen darauf; Kurven `--ease-out` und `--ease-sheet` (iOS-Sheet). `theme-color` (app.html) und Manifest-Farben = Hex von `--background` (Unit-Test `themeColor.test.js`). Schriften Inter (variabel, als 400–600 deklariert) und Barlow Condensed 600/700 selbst gehostet unter `web/static/fonts/` (woff2 latin + latin-ext von Google Fonts, OFL-Texte daneben), damit offline und in der App ohne Netz gleich; in CSS `var(--font-sans)` statt fester Schriftnamen, keine externen Schrift-Anfragen. Tailwind **ohne Preflight**, globale Basis-Styles in `@layer base` (inkl. `.back`-Rundknopf), damit Komponenten-Klassen gewinnen. Dialoge sind Bottom-Sheets über `web/src/lib/BottomSheet.svelte` (shadcn Sheet = bits-ui Dialog, Titel benennt den Dialog, Escape/Hintergrund/Ziehen nach unten schließt, Scroll-Sperre löst sich ~100 ms nach dem Schließen). Ein- und Ausblenden über `data-starting-style`/`data-ending-style` von bits-ui (iOS-Kurve, 500 ms; ab 640 px 200 ms; reduzierte Bewegung nur Deckkraft); damit der Inhalt beim Ausblenden stehen bleibt, liest das Sheet seinen Zustand über `holder()` aus `gesture.js`. Kein Autofokus beim Öffnen; keine nativen `<dialog>` mehr. Eigene CSS-Klassen nie wie Tailwind-Utilities benennen (`ring`, `border`, `shadow`, `hidden` …), Tailwind generiert sie sonst mit. Keine Text-Glyphen als Icons (‹ › ✕ ⇄ ♥ ✓ ○ …), sondern Lucide (Erfolgsmeldungen über `web/src/lib/OkText.svelte`); Farben für erledigt/Fehler über die Tokens `--success`/`--destructive`, keine Hex-Werte; Abschnittsüberschriften der Einstellungen und Kennzahl-Kacheln tragen ein Icon.
- **iPhone-App:** Capacitor 8.6.2 (`web/capacitor.config.json`, Projekt `web/ios/` mit Swift Package Manager, keine CocoaPods), lädt den gleichen Build unter `capacitor://localhost`; API dann absolut `https://training.schuetters.at` (`platform.js`, CORS am Server `*`). Kein Web Push in der App (`pushSupport()` = `'native'`), stattdessen lokale Mitteilungen (`@capacitor/local-notifications` 8.3.1, `localNotify.js`). Bundle-ID `at.schuetters.trainingslog`. iPhone nur Hochformat (Info.plist), iPad alle Ausrichtungen. Eigenes natives Plugin `HeartRate` (`ios/App/App/HeartRatePlugin.swift`, registriert in `MainViewController.swift`) für den Pulsgurt über CoreBluetooth, `Health` (`HealthPlugin.swift`, HealthKit, Entitlement in `App.entitlements`) für Apple Health.
- **Ein Container**, Image `ghcr.io/realsteeldeal/trainingslog`, auf dem Hostinger-VPS hinter Caddy (Netzwerk `web`).

## Struktur

```
backend/pb_migrations/       Schema + Startdaten (JS-Migrationen, PocketBase-API ab 0.23)
backend/main.go              Einstieg: PocketBase + jsvm + Push
backend/push/                Push: Routen /api/push/*, Worker für fällige Jobs (2 s), Minuten-Zeitplan (Erinnerungen, Wochenrückblick), Go-Tests gegen echte DB mit allen Migrationen
web/src/lib/pb.js            PocketBase-Client (Browser: same origin, App: Server-URL)
web/src/lib/platform.js      isNative() (window.Capacitor), apiBase()
web/src/lib/data.js          Katalog-Cache, Vorlagen-Auflösung (resolveTemplate), Vorwerte
web/src/lib/outbox.js        Offline-Warteschlange, schrittweiser Upload mit client_id
web/src/lib/live.svelte.js   laufende Einheit ($state + localStorage), Zeiten über Zeitstempel; `s.step` = aktueller Schritt
web/src/lib/steps.js         Plan → Schritte (Supersatz zusammen, Schulter-Vorbereitung als Block, Timer/Einzelübung einzeln)
web/src/lib/gesture.js       Gesten: Tempo aus den letzten 100 ms, Wechsel nach Weg oder Tempo, Gummiband (×0,2), Sheet nach unten ziehen (`sheetDrag`), `holder()`
web/src/lib/haptic.js        Haptik: App über @capacitor/haptics 8.0.2, Browser navigator.vibrate (Test-Hook window.__tlHaptic)
web/src/lib/phase.js         Phasenwechsel am Konto (users.phase_log), lokal gecacht, offline nachgereicht
web/src/lib/push.js          Gerät an-/abmelden, Pausen-/Timer-/Upload-Meldungen planen und stornieren (nur wenn dieses Gerät angemeldet ist); in der App leitet es an localNotify.js weiter
web/src/lib/localNotify.js   iPhone-App: lokale Mitteilungen planen/stornieren (ID = Hash der ref), Erinnerungen + Wochenrückblick 14 Tage im Voraus (Test-Hook window.__tlLocalNotify)
web/src/lib/notify.js        Einstellungen users.notify (Schalter, Trainingsplan), Standardwerte wie im Go-Backend
web/src/lib/edit.js          Einheit nachträglich bearbeiten: Formularmodell, Prüfung, Änderungen als Batch (eine Transaktion), wartende Outbox-Einträge
web/src/lib/sections.js      Cardio-Teile der Einheit: weitere Geräte (s.extra), Dauer je Timer (s.dur), Weglassen am Ausdauertag (s.skip)
web/src/lib/cardio.js        Cardio-Aktivitäten (Rad, Crosstrainer, Laufband gehen/laufen, Rudern, Stepper), passende Intensitätsfelder, Bezeichnungen
web/src/lib/metrics.js       Kennzahlen: Anstrengung (Session-RPE, Ankertexte), Trainingslast, Sätze x/y und Zone 2 je Einheit
web/src/lib/energy.js        Kalorien: Grundumsatz (Schofield, FAO 2004), MET je Aktivität/Intensität (Compendium 2024, mit Codes), aktive kcal als Bereich, Tagesbedarf
web/src/lib/profile.js       Körperprofil users.profile lesen/prüfen/speichern (inkl. Ruhepuls, HFmax); lokal zuerst über userField, offline nachgereicht
web/src/lib/hr.js            Pulsgurt: Gerät merken, natives Plugin ansprechen (Test-Hook window.__tlHeartRate), 5-s-Reihe, Ø/Max, Zonen, Ruhepuls
web/src/lib/health.js        Apple Health: verbinden, Einheit als Workout schreiben (einmal je client_id), Gewicht lesen (Test-Hook window.__tlHealth)
web/src/lib/planEdit.js      Plan anpassen: Formular ↔ Vorlage, Prüfung, Speichern als eigene Kopie, Zurücksetzen
web/src/routes/plan/         Plan anpassen (Phasen, Blöcke, Übungen wählen/hinzufügen/entfernen/verschieben, Sätze, Wdh, Pause, Supersatz)
web/src/lib/userField.js     JSON-Feld am Konto mit lokalem Cache und Offline-Nachreichen (wie phase.js), Basis für body.js/exNotes.js/profile.js; während des Uploads Geändertes geht gleich hinterher; `syncUserFields()` beim App-Start und bei „online“
web/src/lib/account.js       Lokale Daten (`tl-*`) gehören einem Konto (`tl-owner`): anderes Konto angemeldet → Kontodaten gelöscht, Gerätedaten (Pulsgurt, Health-/Mitteilungs-Schalter) bleiben; Abmelden lädt erst hoch, fragt nach, wenn danach noch etwas nicht am Server ist (wartende/laufende Einheit, offline geänderte Kontofelder), beendet eine Puls-Aufzeichnung, meldet Push/lokale Mitteilungen ab und löscht die Kontodaten – der Besitzer bleibt stehen, damit spät zurückgeschriebene Daten bei einem anderen Konto gelöscht werden; ein Kontowechsel ohne Abmelden beendet das Push-Abo bzw. die geplanten Mitteilungen des alten Kontos (`releaseDevice`)
web/src/lib/body.js          Körpergewicht-Verlauf users.body_log [{ date, kg }], ein Eintrag je Tag, Trend 30 Tage
web/src/lib/exNotes.js       Notiz je Übung users.ex_notes { key: text } und Übungsverlauf (letzte 5 Einheiten)
web/src/lib/stats.js         Auswertungen: Server-Daten + Outbox zusammenführen, Wochen-Soll/Ist, CSV; Cache `tl-stats` gilt nur für das Konto, das ihn geladen hat (Startseite startet damit)
web/src/lib/*Chart.svelte    Diagramme als Inline-SVG, ohne Bibliothek
web/src/lib/ExerciseHelp.svelte  Bottom-Sheet mit Übungshilfe (Gerät, Ausführung, Schulter, Fehler, Alternativen)
web/src/routes/+page.svelte  Login; Start: Gruß, Sync-Status, „Diese Woche“ (Kalender Mo–So mit erledigten/geplanten Tagen, Krafttage, Zone 2, Bonus, Serie), Vorlagen mit „Heute geplant“, letzte 3 Einheiten
web/src/lib/KindIcon.svelte  Icon-Kachel je Einheitsart (Kraft: Hantel, Ausdauer: Puls), Start und Einheiten-Liste
web/src/lib/TabBar.svelte    Navigation unten (Start, Einheiten, Auswertung, Einstellungen); im Layout nur auf diesen vier Seiten, nicht in der Einheit/beim Bearbeiten
web/src/lib/records.js       Bestwerte je Übung (schwerer bzw. weniger Unterstützung, mehr Wdh beim Bestgewicht, erstes Mal), Wochenserie
web/src/lib/summary.js       Zusammenfassung der zuletzt gespeicherten Einheit (localStorage) und Rekord-Texte
web/src/lib/SessionSummary.svelte  Abschlussbildschirm nach dem Speichern (in der Einheit-Seite, damit er offline ohne Nachladen erscheint)
web/src/routes/einheit/      Einheit als Fokus-Ansicht: ein Schritt (`steps.js`) auf einmal, unten ‹ / Übersicht / Weiter, Wischen wechselt (Karte folgt dem Finger, Wechsel ab 25 % Breite oder schnellem Wisch, an den Enden Widerstand; nicht auf Eingaben und Satz-Knöpfen); Satz antippen = erfassen, erfassten Satz antippen = ändern/löschen, Rückgängig-Hinweis 5 s (gleitet mit dem Pausen-Panel); Pause ±15 s (Panel rein 300 ms, raus 200 ms); Timer mit Fortschrittsring (ohne Transition, solange er läuft) (Restzeit, „von X min“); Cardio-Art direkt auf der Timer-Karte; Uhr öffnet die Steuerung (Pause, Beenden, Verwerfen – je mit Sicherheitsfrage); Abschlussfragen erst nach „Training beenden“
web/src/routes/einheiten/    Liste aller Einheiten (inkl. wartender); bearbeiten/ ändert oder löscht eine Einheit (?id= Server, ?pending= Outbox)
web/src/routes/auswertung/   Woche (Soll/Ist), Verlauf pro Übung, Schulterwert, Gewicht (Eintrag, Verlauf, Veränderung), CSV-Export; ohne Einheiten Leerzustand, Tabelle ab der Woche der ersten Einheit, Erklärungen aufklappbar
web/src/routes/einstellungen/ Trainingsphase, Körperprofil mit Grundumsatz/Tagesbedarf, Benachrichtigungen (Aktivieren, Test, Schalter) und Trainingsplan
web/src/service-worker.js    App-Shell-Cache, Anzeige von Push-Meldungen, Antippen öffnet die App
web/tests/unit/              node:test (Vorlagen, Plan anpassen, Schritte, Rekorde, Zusammenfassung, Outbox, Auswertungen, Phase, Push, lokale Mitteilungen, Bearbeiten, Cardio, Kennzahlen, Energie, Puls, Health, Gewicht/Notizen, Konto, Plattform) – liest Startdaten und Hilfetexte aus den Daten-Migrationen
web/tests/e2e/               Playwright gegen gemockte API (tests/helpers/mock-api.js)
web/ios/                     Xcode-Projekt (generiert von `cap add ios`, Icon/Splash aus dem App-Logo, geteiltes Schema „App“, eigene Swift-Dateien im pbxproj eingetragen); `App/App/public` erzeugt `npx cap sync ios`, nicht im Repo
.github/workflows/ios.yml    macOS-Runner: Simulator-Build; auf main mit Secrets Archiv + TestFlight
tools/import-artifact.mjs    Import des JSON-Exports aus dem alten claude.ai-Artefakt
```

## Datenmodell

`users` (+ `ex_notes` JSON { übungs-key: Notiz }, + `body_log` JSON [{ date YYYY-MM-DD, kg }], + `profile` JSON: { sex m|f, birth_year, weight_kg, body_fat_pct?, hr_rest?, hr_max? }, + `phase_log` JSON: [{ phase, from: Montag YYYY-MM-DD }], + `notify` JSON: { tz, rest, reminder, upload, weekly, plan: [{ day 0–6, time HH:MM, kind kraft|ausdauer }] }) · `exercises` (key, name, kind kraft|cardio|schulter, hint, `help` JSON: geraet, ausfuehrung[], schulter, fehler[], alternativen[], assisted?; `alternatives` JSON: Keys der Ersatzübungen) · `templates` (key, kind, `phases` JSON, `blocks` JSON) · `sessions` (user, template, kind, phase, started, duration_min, volume_kg, shoulder 0–10, rpe 1–10 (0 = keine Angabe), sets_planned, note, prep_done, client_id, hr_avg, hr_max (0 = nicht gemessen), hr_series JSON { step: 5, bpm: [Mittel je 5 s ab Start, null = Lücke] }) · `set_logs` (session, exercise, set_no, kg, reps, rpe) · `cardio_logs` (session, phase aufwaermen|ausdauer, device rad|crosstrainer|laufband_gehen|laufband_laufen|rudern|stepper (alt: laufband|gemischt), minutes, speed_kmh, incline_pct, watts, distance_km, avg_hr; 0 = keine Angabe) · `push_subscriptions` (user, endpoint, p256dh, auth, origin) · `push_jobs` (user, kind rest|timer|reminder|upload|weekly, ref, fire_at, title, body, url, sent, cancelled) · `push_keys` (VAPID, beim ersten Bedarf erzeugt; `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` in der Umgebung haben Vorrang). Die drei Push-Collections haben keine API-Regeln, Zugriff nur über `/api/push/*`.

Übungen/Vorlagen ohne `user` sind global. Einheiten und ihre Kind-Datensätze sieht nur der Besitzer (API-Regeln in der Init-Migration; Sätze/Cardio dürfen beim Ändern nur in eine eigene Einheit wechseln, `1796140900_child_update_rule.js`). Löschen einer Einheit löscht ihre Sätze und Cardio-Einträge mit (cascade). Die Batch-API ist eingeschaltet (`1796140800_enable_batch.js`, max. 100 Anfragen). Vorlagen-Werte wie `"phase.sets"` oder `"phase.cardio_min*60"` löst `resolveValue` auf. Eigene Vorlagen sind Kopien mit `user` und Schlüssel `<standard>.u.<nutzer-id>`; `planTemplates()` zeigt sie statt der Standardvorlage (Start, Soll, Phasen), Einheiten verweisen weiter per id/key.

## Regeln

- **Migrationen nie nachträglich ändern.** Jede Schema- oder Datenänderung ist eine neue Datei `backend/pb_migrations/<unix-timestamp>_<name>.js` mit `up` und `down`. Die Live-Datenbank hat die alten schon ausgeführt.
- **Offline zuerst:** Schreibzugriffe aus der Einheit laufen über die Outbox, nie direkt. Neue Kind-Tabellen in `outbox.js` schrittweise mit Fortschrittszähler hochladen, damit ein Abbruch keine Duplikate erzeugt.
- **Svelte-5-Falle:** Bei `$state`-Objekten nie `const x = (s.a[k] ||= [])` – das liefert das rohe Array statt des Proxys, Änderungen gehen verloren. Erst zuweisen, dann `s.a[k]` lesen. Kein Schreiben in `$state` während des Renderns.
- **Mobile:** Referenzgerät iPhone 12 (390 × 844, Safe Areas). Touch-Ziele mindestens 44 px, Eingaben 16 px (kein iOS-Zoom), Layout ab 360 px Breite prüfen, dunkles und helles Theme über `light-dark()`. `tests/e2e/ui.spec.js` prüft Touch-Ziele und horizontalen Scroll.
- **Texte in der App deutsch**, Code-Namen englisch: JS camelCase, Komponenten PascalCase, DB-Felder snake_case. Clean Code, Kommentare nur wo das Warum nicht offensichtlich ist.
- Abhängigkeiten exakt pinnen (`--save-exact`), keine Releases jünger als zwei Wochen.
- Keine Zugangsdaten ins Repo. Secrets nur als GitHub-Secrets.

## Fachliches (vom Nutzer festgelegt)

- 2× pro Woche Ganzkörper-Krafttag (64 min), optional Mittwochvormittag Ausdauertag (59 min).
- Ablauf: 10 min Aufwärmen auf Gerät → Schulter-Vorbereitung am Kabelzug (Außenrotation, Pull-Aparts, Face Pulls) → Kraft in Supersätzen A–D → Ausdauer Zone 2.
- Phase a (Woche 1–2): 2 Sätze, Kraft 22 / Ausdauer 28 min. Phase b (ab Woche 3): 3 Sätze, Kraft 30 / Ausdauer 20 min.
- Schulter zweimal am Labrum operiert. Keine Übungen vorschlagen mit Dips, Nackendrücken/-latzug, Butterfly mit tiefer Dehnung, breitem Bankdrücken bis zur Brust, schwerem Überkopfdrücken. Schulterwert 0–10 wird pro Einheit erfasst.
- Hilfetexte der Übungen (Migration `1795795200_exercise_help.js`) sind allgemeines Trainingswissen, nicht fachlich geprüft; Anpassung nach den ersten Trainings. Stufe 2: eigene SVG-Piktogramme pro Gerät.
- Ziel: Gesundheit und Ausdauer zuerst, dazu Rücken (Ausgleich Bürojob), Brust, Arme.
- Steigerungsvorschlag: Haben beim letzten Mal alle Sätze einer Übung die obere Wdh-Grenze erreicht, schlägt die Karte das schwerste Gewicht + 2,5 kg vor (`progressionHint` in `data.js`). Übernehmen setzt kg und Wdh auf die untere Grenze; nichts wird automatisch geändert.
- Benachrichtigungen (nur installierte App, iOS ab 16.4): Pausen- und Timer-Ende, Trainingserinnerung laut Plan (Standard Mo 16:00 Kraft, Mi 08:00 Ausdauer, Fr 16:00 Kraft; nur wenn an dem Tag noch keine Einheit am Server ist), Upload-Hinweis 12 h nach Start (mind. 3 h nach dem Speichern), Wochenrückblick So 19:00. Jede Art einzeln abschaltbar. Pausen-/Timer-Meldungen werden nach 10 min Verspätung verworfen. Payload im Format Declarative Web Push (`web_push: 8030`), kein `app_badge` (Safari-Absturz).
- Mitteilungen in der iPhone-App (nur lokal, kein Server/APNs): gleiche Arten, Schalter und Texte wie Web Push (Texte aus `push/scheduled.go` übernommen). Pause/Timer/Upload plant die Einheit direkt; Erinnerungen (nicht an Tagen mit Einheit, laufende Einheit zählt) und Wochenrückblick So 19:00 werden für 14 Tage im Voraus geplant und neu berechnet bei App-Start, Start einer Einheit, Outbox-Änderung (Upload, Speichern), Bearbeiten/Löschen und Änderung der Einstellungen. Upload-Hinweise verschwinden, sobald die Einheit nicht mehr in der Outbox ist. Antippen öffnet die Seite aus `extra.url`. Ist auf demselben iPhone auch die Web-App mit Web Push aktiv, kommen Erinnerungen doppelt (Hinweis in den Einstellungen).
- Alternative Kraftübungen (Migration `1796227200_cardio_alternatives.js`): je Plan-Übung zwei schulterschonende Ersatzübungen als eigene Übungen mit eigenem Verlauf. In der Einheit über ⇄ tauschbar, solange für die Übung noch kein Satz erfasst ist (`s.swaps`: Item-ID → Key). Unterstützte Klimmzüge (`help.assisted`): Gewicht = Gegengewicht, Steigerung heißt weniger Unterstützung (−2,5 kg).
- Cardio frei zusammenstellen: Jeder Timer ist ein eigener Cardio-Teil (`fin.parts` je Item-ID), Dauer in der Einheit frei einstellbar (−5/−1/+1/+5 min, 1–180, laufende Zeit bleibt). „+ Weiteres Gerät“ hängt beliebig viele Zone-2-Teile an (in der Einheit und im Abschluss, „Zone 2 · 2“ …), jeder wird ein eigener `cardio_logs`-Eintrag. Am Ausdauertag sind Aufwärmen und Schulter-Vorbereitung weglassbar, am Krafttag bleibt der Ablauf, nur die Dauer ist frei.
- Cardio-Art: Direkt auf jeder Cardio-Karte wählbar und im Abschluss änderbar, je Teil Aktivität, Minuten (leer = gemessen) und optional km/h + Steigung (Laufband) bzw. Watt (Rad, Crosstrainer, Rudern) sowie Ø Puls. Die letzte Wahl wird vorbelegt (`tl-cardio-last`). Grundlage für die Kalorienrechnung.
- Nach dem Speichern: Zusammenfassung (Dauer, Sätze, Zone 2, aktive kcal, Puls, Upload-Status) mit „Neue Bestwerte“ und „Zum ersten Mal“; Vergleich gegen den lokal gecachten Auswertungsstand (`tl-stats`) plus Outbox. Danach „Fertig“ zur Startseite. Abschlussfragen: bereits gewählte Cardio-Teile sind zugeklappt (Kurzzeile, „Ändern“).
- Plan anpassen (Einstellungen → Plan oder Startseite): Speichern legt eine eigene Kopie der Vorlage an bzw. aktualisiert sie (nur online); „Auf Standardplan zurücksetzen“ löscht sie. Gilt ab der nächsten Einheit; vergangene Einheiten bleiben unverändert. Zone-2-Minuten der Phasen bestimmen auch das Wochen-Soll.
- Übungsverlauf und Notiz: Die „Letztes Mal“-Zeile jeder Übung öffnet ein Sheet mit Notiz (z. B. Geräteeinstellung, am Konto, offline nachgereicht) und den letzten 5 Einheiten dieser Übung (Auswertungs-Cache + Outbox). Die Notiz steht danach auf der Karte.
- Körpergewicht: Auswertung → Gewicht (ein Eintrag je Tag, Verlauf, Veränderung seit ~30 Tagen); ein Eintrag aktualisiert auch das Profilgewicht (auch offline), eine Gewichtsänderung im Profil landet im Verlauf – andere Profiländerungen (z. B. Ruhepuls) nicht.
- Kennzahlen: Erfolg wird nicht am kg-Volumen gemessen (dominiert von der Beinpresse, springt beim Phasenwechsel, 0 bei Eigengewicht). Listen zeigen „Sätze erledigt/geplant · Zone 2 min · Anstrengung · Schulter“. Anstrengung = Session-RPE nach Foster 2001 (1–10, im Abschluss und beim Bearbeiten), Trainingslast = Anstrengung × Minuten, in der Auswertung pro Woche. Kein geschätztes 1RM (bei 12–15 Wdh ungenau). Volumen bleibt nur im Verlauf pro Übung und im CSV.
- Puls (Polar H10 o. ä., nur iPhone-App): Gurt in den Einstellungen koppeln (Suche 8 s, nur Heart Rate Service 0x180D), danach verbindet die Einheit automatisch über die gemerkte ID. Aufgezeichnet wird nativ über die ganze Einheit, auch bei gesperrtem Bildschirm (`UIBackgroundModes` bluetooth-central), gesichert alle 30 Werte in eine Datei (übersteht ein Beenden durch iOS). Akku: Benachrichtigungen statt Abfragen, keine Dauersuche (gezielte Suche nach dem gemerkten Gurt höchstens 30 s), Live-Werte an die Oberfläche nur im Vordergrund, Trennen beim Speichern/Verwerfen. Nach Bluetooth aus/an und nach einem fehlgeschlagenen Verbindungsaufbau (nach 3 s) verbindet das Plugin von selbst neu; Listener-Änderungen laufen auf dem Main-Thread. Werte ohne Hautkontakt oder außerhalb 25–240 werden verworfen. Gespeichert: 5-s-Mittel (`hr_series`), Ø und Max daraus; Ø Puls je Cardio-Teil wird aus den Timer-Laufzeiten vorbelegt (ohne Timer: Aufwärmen am Anfang, Zone 2 am Ende), bleibt änderbar.
- Pulszonen (Orientierung, Sprechtest entscheidet): HFmax = eigene Angabe, sonst max(Tanaka 208 − 0,7 × Alter, höchstes gemessenes 5-s-Mittel); Zone 2 = 40–59 % der Herzfrequenzreserve mit Ruhepuls (Karvonen), sonst 64–76 % HFmax. Die ACSM-Prozentwerte sind nur aus Sekundärquellen, nicht am Original geprüft. Ruhepuls manuell oder mit dem Gurt (2 min, niedrigstes 30-s-Mittel). Anzeige: Live-Puls in der Kopfzeile (Farbe unter/in/über Zone 2), im Abschluss und beim Bearbeiten Ø, Max und Minuten je Bereich; Liste „♥ Ø“; CSV zwei Spalten Puls Ø/max der Einheit.
- Apple Health (nur iPhone-App, in den Einstellungen verbinden): Beim Speichern einer Einheit ein Workout (Krafttag = Krafttraining, Ausdauertag = gemischtes Cardio, indoor) mit Start/Ende, geschätzten aktiven kcal (Mittelwert aus `energy.js`) und – mit Gurt – Herzfrequenz-Werten aus `hr_series`; einmal je `client_id` (`tl-health-written`). Spätere Änderungen/Löschen erreichen Health nicht. Gelesen wird nur das neueste Gewicht; weicht es ≥ 0,1 kg vom Profil ab, schlagen die Einstellungen es zum Übernehmen vor (nichts automatisch). Rechte: Schreiben Workout, aktive Energie, Herzfrequenz; Lesen Körpergewicht.
- Kalorien (nur am Original geprüfte Quellen): Grundumsatz nach Schofield (FAO/WHO/UNU 2004, Tab. 5.2, mit Standardfehler); Alltag ohne Training = Grundumsatz × 1,40–1,53 (Tab. 5.3 Untergrenze sitzend bis Büro-Beispiel Tab. 5.1); Training mit MET-Werten des 2024 Adult Compendium (1 MET ≈ 1,0 kcal/kg/h) je Aktivität und Intensität, Codes stehen in `energy.js`. Angezeigt werden **aktive** kcal (Brutto − eigener Grundumsatz im Zeitraum) als Bereich (MET-Spanne ohne Intensität, Standardfehler). Kraft 3,5 MET (02054, bis 5,8 = 02055), Schulter-Vorbereitung 2,8 (02024). Nicht eingebaut, weil am Original nicht prüfbar (PubMed/PMC blocken automatische Abrufe): Mifflin-St Jeor, Harris-Benedict, Keytel (Puls), Formeln mit fettfreier Masse – Körperfett wird gespeichert, aber noch nicht verwendet.
- Einheiten bearbeiten/löschen: Server-Einheiten nur mit Netz, alle Änderungen in einer Transaktion (Batch); Volumen und Ende werden neu berechnet, Sätze pro Übung neu nummeriert. Noch nicht hochgeladene Einheiten werden direkt in der Outbox geändert, aber nicht während eines Uploads (`changePending`). Löschen und Verlassen mit ungespeicherten Änderungen nur nach Nachfrage. Vorwerte („Letztes Mal“) richten sich nach dem Datum der Einheit, nicht nach dem Anlagezeitpunkt der Sätze.
- Auswertung: Wochen-Soll fest 2 Krafttage und Zone 2 = 2 × `cardio_min` der Phase, die in der jeweiligen Woche galt. Ein Phasenwechsel (Einstellungen) gilt ab dem Montag der Woche, in der er eingestellt wird, und liegt am Benutzerkonto (alle Geräte gleich; vergangene Wochen behalten ihr Soll). Vor dem ersten Wechsel gilt Phase a. Mittwoch ist Bonus, nicht im Soll. WHO 150 min (Zone 2 + Aufwärmen) nur als neutraler Hinweis, ohne Ampel. Wartende Outbox-Einheiten zählen mit.

## Skills (Emil Kowalski, MIT)

`.claude/skills/` enthält geprüfte Skills aus `emilkowalski/skills` (Stand `cdc447a`): emil-design-eng, animate, review-animations, find-animation-opportunities, remove-animations, animation-performance, apple-design, gestures, mobile-native, break-ui, write-swift (Swift-Plugins), learn-taste. Nicht übernommen: React/Expo-spezifische (animate-expo, ask-sonner, choreograph, prototype, pick-ui-library) sowie ask-emil, improve-animations, animation-vocabulary. Beim Anwenden gilt: React/Motion-Beispiele in CSS, `svelte/transition`/`svelte/motion` übersetzen, keine neuen Abhängigkeiten ohne Rückfrage, break-ui ohne Demo-Schalter in der App, learn-taste schreibt Regeln in diese Datei statt in eine eigene DESIGN.md.

## Befehle

```
cd web
npm ci
npm run dev                 # Vite, leitet /api und /_/ an PocketBase :8090 weiter
npm run test:unit           # node:test
npm run build && npm run test:e2e   # Playwright; lokal ohne Playwright-Browser: PW_CHROMIUM_PATH=/pfad/zu/chrome
```

PocketBase lokal ohne Push (offizielles Binary 0.40.6 von GitHub-Releases, im Repo-Root):
`./pocketbase serve --dir=backend/pb_data --migrationsDir=backend/pb_migrations` – beim ersten Start Superuser über den Link im Log anlegen, dann im Dashboard einen `users`-Datensatz.

Backend: `cd backend && go vet ./... && go test ./...`; lokal starten mit `go run . serve --dir=<tmp>/pb_data --migrationsDir=pb_migrations --publicDir=../web/build` (Go-Toolchain lädt sich laut `go.mod` selbst).

Vor jedem Commit: `go test ./...` (bei Backend-Änderungen), `npm run test:unit`, `npm run build`, `npm run test:e2e`. Neue Funktionen bekommen Tests im gleichen Commit.

## Cloud-Sitzungen

- PocketBase liegt unter `/usr/local/bin/pocketbase` (0.40.6, ohne Push-Routen): `pocketbase serve --dir=<tmp>/pb_data --migrationsDir=backend/pb_migrations`. Superuser per `pocketbase superuser upsert <mail> <pass> --dir=<tmp>/pb_data`. Mit Push: das Go-Programm aus `backend/` (siehe Befehle); Go ist installiert, `go.mod` lädt die passende Toolchain.
- Docker-Daemon läuft hier nicht; das Image baut erst die CI.
- Kein Xcode: `npx cap add/sync ios` laufen hier (SPM), gebaut wird nur in `ios.yml`. Nach neuen Capacitor-Plugins `npx cap sync ios` ausführen und das geänderte `ios/App/CapApp-SPM/Package.swift` mit committen.
- Playwright-Browser ist vorinstalliert: `npm run test:e2e -- --trace off` läuft ohne `PW_CHROMIUM_PATH` und ohne `playwright install`.
- Arbeitsweise: eigener Branch + Pull Request, nie direkt auf `main`. Der Merge auf `main` baut das Image; ausgerollt wird automatisch nur mit Secret `HOSTINGER_API_TOKEN`, sonst über den Hostinger-Connector (`vps_docker_update`, VM 1972658, Projekt `trainingslog`) und Prüfung von `version.json`.

## Deployment

Push auf `main` → GitHub Actions (`.github/workflows/image.yml`):
1. **test:** Go vet + Tests, Unit-Tests, Build, Playwright
2. **image:** Docker-Build, Smoke-Test im Container (Migrationen laufen durch, 2 Vorlagen, 26 Übungen (12 im Plan + 14 Alternativen), Einheiten ohne Login gesperrt, `version.json` = Commit, Push-Schlüssel abrufbar, `/api/push/schedule` ohne Login 401), Push nach ghcr.io (`latest` + Commit-SHA)
3. **deploy:** Hostinger-API `POST /api/vps/v1/virtual-machines/1972658/docker/trainingslog/update` (Secret `HOSTINGER_API_TOKEN`; fehlt es, wird nur gewarnt und nicht ausgerollt), dann warten, bis `https://training.schuetters.at/version.json` den neuen Commit meldet

Pull Requests laufen nur durch test und image (ohne Push).

iPhone-App (`.github/workflows/ios.yml`, nur bei Änderungen unter `web/`): `npm run build`, `npx cap sync ios`, Simulator-Build ohne Signatur. Auf `main`/manuell zusätzlich Archiv mit automatischer Signatur über den App-Store-Connect-API-Schlüssel (`-allowProvisioningUpdates`) und Upload zu TestFlight, Build-Nummer = `github.run_number`. Secrets: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`; fehlen sie, nur Warnung. Einrichtung in der README. Daten liegen auf dem VPS in `/docker/trainingslog/pb_data`; Backups über PocketBase (Settings → Backups).
