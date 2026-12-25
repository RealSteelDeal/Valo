# Größere Umbauten im App-Code, Teil 3: Start, Bearbeiten und Einstellungen aufteilen (25. 12. 2026)

Auftrag: wie Teil 1 ([`2026-12-25-einheit-aufteilen.md`](2026-12-25-einheit-aufteilen.md)), Fund SEITEN-27 des Code-Reviews (große Seiten schneiden). Kein Verhalten und kein Aussehen soll sich ändern; geprüft wird alt gegen neu.

## Inventar

Die drei größten Seiten nach der Einheit. Markup zieht wortgleich in Teile um, Zustand, Laden, Abläufe und alle Effekte bleiben in der Seite.

| Seite | Zeilen vorher | jetzt | Teile |
| --- | ---: | ---: | --- |
| Start `routes/+page.svelte` | 1480 | 959 | `lib/start/LoginView.svelte` (183), `TodayCards` (239), `StartHints` (109), `WeekCard` (113), `QuickSection` (157), `context.js` |
| Bearbeiten `routes/einheiten/bearbeiten/+page.svelte` | 1440 | 1142 | `ReadView.svelte` (114), `SetsEdit` (153), `CardioEdit` (85), `PulseCard` (61), `EnergyCard` (56), `context.js` |
| Einstellungen `routes/einstellungen/+page.svelte` | 1171 | 930 | `ProfileSettings.svelte` (87), `PulseSettings` (145), `GearSettings` (76), `NotifySettings` (145), `context.js` |

Bauweise wie in der Einheit: Die Seite reicht Zustand als Getter und Funktionen fest über den Svelte-Kontext, die Teile lesen mit `const x = $derived(st.x)` und schreiben nur über Setter (`st.dayOpen = i`, bei `bind:` als Funktionspaar). Der Kontext heißt in den Teilen `st` bzw. `cfg`, nicht mehr `e`: Beim Umzug verdeckte ein Ereignis-Parameter `(e) =>` in `QuickSection` den Kontext, das wäre ein stiller Fehler geworden.

Ausnahme `LoginView`: Die Anmeldung bringt ihren eigenen Zustand mit (E-Mail, Passwort, Fehler, „Passwort vergessen?“, Rückfrage bei wartenden Daten) und bekommt nur `gone`, `outbox`, `online` und drei Rückrufe. Sie ist die einzige Stelle, an der auch Skript umzieht (99 Zeilen).

Bewusst in den Seiten geblieben: auf Start der Kopf, „Einheit läuft“, „Plan einrichten“, „Zuletzt“ und alle Sheets; im Bearbeiten Kopfdaten, Routinenwahl beim Nachtragen, Speicherleiste, Rückfragen; in den Einstellungen die kleinen Akkordeons (Im Studio, Tipps & Erfolge, Darstellung, Anmeldung, Datenschutz, Daten, Konto löschen) und „Freunde“.

## Was sich ändert

- Stile: Regeln, die Seite und Teil brauchen, stehen in beiden (rund 3 kB ungepackt). Stil-Budget 90 → 91 kB (gemessen 90,4).
- Tote Regeln entfernt: `.nolink` (Bearbeiten, schon vorher ohne Element), `.ex h3` in zwei Teilen.
- Die Rückfrage „Wartende Daten verwerfen“ hängt jetzt an der Anmeldung statt an der ganzen Startseite. Angemeldet war sie nie offen. Nach „Wartende Daten verwerfen“ kann ihr Hinausgleiten kürzer ausfallen, weil die Anmeldung mit dem Ende des Anmeldens abgebaut wird.
- Die getippte E-Mail lebt in der Anmeldung. Fällt die Anmeldung weg, während Start offen ist, und kommt das Formular wieder, ist es leer; vorher blieb die Adresse stehen.

## Prüfung

| Prüfung | Ergebnis |
| --- | --- |
| eslint, svelte-check | ohne Meldung |
| Unit-Tests | 1937 von 1937 |
| Build und Budgets | Skripte 845,7 von 880 kB, Stile 90,4 von 91, Erstaufruf 414,9 von 425, größte Datei 77,7 von 82 |
| Aufbau und Stile alt gegen neu | Landkarte (`start-plan`, `einstellungen-konto`, `verlauf-koerper`) mit `ATLAS_DOM=1` auf altem und neuem Stand, je hell, dunkel und 360 px: 1486 Zustände, 1353 gleich, 98 nur in einer laufenden Animation anders (Deckkraft, Verschiebung, Rest der Rückgängig-Leiste), 5 im neuen Lauf nicht aufgenommen (Fotos sichern, eine Info-Blase im Verlauf; Seiten außerhalb des Umbaus, ein Test fiel einmal), 30 mit anderem Unterschied. Die 30 sind Zeitpunkte der Aufnahme: das Leuchten des Startknopfs (in beide Richtungen, derselbe Zustand hell an und dunkel aus), Lage während Einblenden oder Rollen, ein schon verschwundener Hinweis, der Übergang der Netz-Leiste; 17 davon liegen auf Seiten, die der Umbau nicht berührt. Kein Unterschied an Schrift, Farbe, Abstand oder Aufbau eines umgezogenen Elements; der Fehler an den Kartentiteln aus der Gegenprüfung ist damit als behoben belegt. 12 Tests der Landkarte scheitern auf beiden Ständen gleich (schon auf main veraltet, steht im Backlog). |
| E2E Chromium | ganzer Lauf 853 von 853 (31 min, 2 Worker), nach dem Einarbeiten der Gegenprüfung |

22 Unit-Tests in 8 Dateien lasen den Quelltext einer der drei Seiten, dazu die Ausnahmelisten in `regeln.test.js` und die Konstante `edit` in `einfach.test.js`. Sie lesen jetzt die Seite samt Teilen (`tests/helpers/startSource.js`, `editSource.js`, `settingsSource.js`) bzw. den Teil, in dem die Stelle liegt.

## Folgenprüfung

- Dasselbe Muster (Seite über 900 Zeilen): `koerper` (1196), `verlauf` (1108), `willkommen` (930), `plan` (982), `plan/routine` (887) bleiben, wie sie sind; im Backlog.
- Doku: `docs/referenz/struktur-web-routes.md` (drei Seiten), `struktur-web-lib.md` (`lib/start/`), `struktur-tests-und-rest.md` (drei Helfer).
- `GUARDED_PATHS`, `data-unsaved`, `storageInfo.js`: unberührt, keine neuen Schlüssel, keine neuen Seiten.

## Gegenprüfung

Unabhängiger Durchgang ohne Kenntnis des ersten, nur lesend, über `git diff p2..p3`: 5 der 14 Teile Zeile für Zeile, 9 über Markup-Abgleich gegen den alten Stand, Kontext-Abgleich, Suche nach verdeckten Namen und Compiler-Meldungen; dazu die drei Seiten, die drei `context.js`, die Helfer, alle Test-Änderungen und die Doku. Nicht geprüft hat er im Browser.

Zwei echte Fehler, beide behoben:

- Die Kartentitel der Heute-Karten („Pause bis …“, „Schon erledigt“, Routinenname heute und „Als Nächstes“) hatten ihre Regel verloren: `:global(.tpl) h3` stand nur noch in der Seite und traf die `<h3>` in `TodayCards` nicht. Die Regel steht jetzt in beiden. Der Titeltreppen-Test blieb grün, weil der Helfer alle Stile zusammenlegt; der Vergleich von Aufbau und Stilen fängt genau das (siehe Prüfung).
- „Abbrechen“ der Ruhepuls-Messung griff ab der zweiten Messung auf das Ende der ersten: `stopMeasure` ist in der Seite ein einfaches `let`, ein `$derived` darüber rechnet nie neu. Der Knopf liest jetzt `cfg.stopMeasure` beim Tipp. Folgenprüfung: Von den 128 Gettern der drei Kontexte war das der einzige über einem nicht reaktiven Wert; im Kontext der Einheit (Paket 1) per Skript geprüft, dort keiner.

Dazu: ein versehentlich eingetragener Verweis `web/node_modules` ist wieder draußen. `[aria-invalid='true']` und die `label`-Regeln stehen jetzt auch in `SetsEdit` und `CardioEdit` (sichtbar war kein Unterschied, weil `app.css` dieselbe Umrandung setzt). Drei Verbots-Tests lasen nur die Seite und sahen die Teile nicht mehr (`einfach.test.js` L-Z21, `zustaende.test.js` „Kein zweites Offline“, `bausteine.test.js` „kein eigenes h1“): Sie lesen die Teile jetzt mit. Zahlen im Protokoll berichtigt (22 statt 17 Tests, „Freunde“ in der Liste des Gebliebenen).

iOS: gleicher Build in der iPhone-App, keine nativen Teile berührt. `LiveBridge`, `StudioAsk` und die Studio-Hinweise der iPhone-Pakete bleiben in den Seiten bzw. ziehen wortgleich mit (`StudioHint` in `TodayCards`).
