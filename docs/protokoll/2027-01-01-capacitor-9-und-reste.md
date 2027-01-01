# Protokoll 1. 1. 2027: Capacitor 9, Prüf-Skripte und Code-Reste

Auftrag (Lukas, 1. 1. 2027): „Ja ich sagte doch schon alles aus dem Backlog bauen was du ohne mich machen kannst.“ Dies sind die vier Punkte, die nach dem Paket [Backlog ohne Lukas](2027-01-01-backlog-ohne-lukas.md) noch ohne ihn baubar waren.

## iPhone-App: Capacitor 9 und Xcode 27

- `@capacitor/core`, `ios` und `cli` 9.2.0, `haptics` 9.0.0, `local-notifications` 9.0.0, `push-notifications` 9.0.2.
- **Die iPhone-App läuft ab iOS 16** (vorher 15). Die Web-App bleibt bei iOS 15 (`cssTarget` in `vite.config.js`, Regel zu Lookbehind in `cardline.js`).
- **Gebaut wird nur noch mit Xcode 27** auf dem GitHub-Rechner `xcode-27` (Apple Silicon); Capacitor 9 verlangt es. Die Wahl `macos-26-intel` entfällt, weil es Xcode 27 auf Intel nicht gibt. Damit ist auch Apples Frist vom April 2027 (iOS-27-SDK) erledigt.
- Der Einstieg bleibt bei UIKit (`AppDelegate`, `SceneDelegate`, `MainViewController`); das neue Vorlagenprojekt mit SwiftUI bringt der App nichts und hätte die eigenen Plugins berührt.
- Mitteilungen bei offener App: `presentationOptions` nennt `banner` und `list` statt des abgelösten `alert`.
- `debug.xcconfig` und `CAPACITOR_DEBUG` braucht Capacitor 9 nicht mehr, sie sind entfernt.

Geprüft: Handlauf von `ios.yml` mit `nur_bauen` auf dem Zweig (Lauf 320, Xcode 27.1) grün, samt Swift-Prüfungen und Simulator-Bau. Der erste volle Lauf auf `main` (327) scheiterte beim Signieren: Die App hat mit Capacitor 9 keinen Ordner `Frameworks` mehr, `resign.sh` und `ipa-signature.sh` überspringen ihn jetzt. Der Probe-Bau mit `nur_bauen` endet vor dem Signieren und konnte das nicht zeigen. **Nicht geprüft:** Verhalten am iPhone (Mitteilungen, Haptik, Pulsgurt, Passkeys, Widget).

## Code-Reste

- **Ungenutzte Stile in `routes/einheit/+page.svelte`:** Die Ursache war ein zusammengesetzter Klassenname (`tl-flag--{flag.tone}`). Er könnte auf jeden Selektor passen, deshalb schweigt der Compiler zur ganzen Datei. Jetzt stehen dort feste Namen mit `class:`, und `svelte-check` meldet wieder. Drei tote Regeln (`.add`, `.add svg`, `.discard`) sind weg. `unusedCss.test.js` verlangt das von jeder Komponente ab 400 Zeilen. 30 kleinere Komponenten schweigen aus demselben Grund; ihre Klassen sind einzeln abgeglichen, keine ist tot.
- **„Zurück“ während des Speicherns im Abschluss:** Mit Pulsgurt liest „Speichern“ zuerst die Aufzeichnung (bis zu 3 s). Wer in dieser Zeit „Zurück“ tippte, sah die Einheit wieder offen und verlor sie gleich darauf an die Zusammenfassung mit den alten Werten. „Zurück“, „Einheit wieder öffnen“ und „Einheit verwerfen“ warten jetzt das Speichern ab.
- **Beim Prüfen gefunden: Minutenfeld im Abschluss.** Waren mehrere Ausdauer-Teile nicht gemacht und tippte man in einen davon „0“ (auch am Anfang von „0,5“), verschwand das Feld unter dem Finger. Ein aufgeklappter Teil bleibt jetzt stehen.
- **„Zurück“ sofort nach einem Seitenwechsel zeigte die falsche Seite** (gemeldet, weil `routine-c3.spec.js` „Dein Verlauf“ gelegentlich scheiterte): SvelteKit setzt die Adresse, bevor die gleitende Bewegung des Wechsels beginnt, und prüft danach nicht mehr, ob schon „Zurück“ kam. Die alte Seite landete dann über der neuen: Adresse „Routine bearbeiten“, zu sehen war der Verlauf. Ein Wechsel wartet jetzt in `onNavigate` (`+layout.svelte`), bis der vorige fertig ist; das gilt für jede Seite. Test „Zurück sofort nach …“ mit künstlich später Bewegung: vorher rot, jetzt grün.
- **SW-13** (Tipp auf eine Mitteilung ohne Neuladen) bleibt offen, weil es ein iPhone zum Prüfen braucht.

## Ältere Prüf-Skripte der Einheit

`einheit`, `start-plan`, `element-einheit` und `bedienung-einheit` unter `web/tests/inventar/` nutzen wieder die heutigen Namen und Wege (Menü ⋯, „Beenden“ hinter ✕, Anstrengung als Regler, Scheiben im Menü) und dieselben Helfer wie die Browsertests. Was ein Skript überspringt, nennt es jetzt mit Grund.

## Landkarte

Alle Ansichten sind neu fotografiert, hell und dunkel: 704 (Einheit 141, Start und Plan 176, Verlauf und Körper 182, Konto und Einstellungen 205). Keine Ansicht ist weggefallen, vier sind neu: eine aufgeklappte Übung beim Nachtragen und die Erklärungen vor Pulsgurt, Health und Mitteilungen in der iPhone-App. Das Designsystem „Valo“ zeigt diesen Stand; seine 153 Bausteinkarten sind vom 30. 12. 2026.

Sieben Aufnahmen kamen nicht mehr durch, weil die App seit dem 30. 12. andere Namen und Wege hat („Wie wichtig?“, „Pause ändern“, „Warum dieser Vorschlag?“, zugeklappte Übungen beim Nachtragen, Kontakt des Betreibers). Die Specs unter `web/tests/atlas/` sind nachgezogen, ein Fehler der App war nicht dabei.

iOS: gleicher Build. Keine Datenschutz-Änderung, keine Migration.
