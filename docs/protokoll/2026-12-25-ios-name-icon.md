# iPhone-App: Name „Valo“, App-Icon, Startbild, Capacitor 8.6.3 (25. 12. 2026)

Auftrag: Lukas am 25. 12. 2026: „Die App heißt am iPhone noch ‚Trainingslog‘, das neue Icon ist noch nicht drin, und Capacitor braucht ein kleines Update. Bitte korrigieren.“ Er eröffnet zugleich das Apple-Developer-Konto. Damit beginnt die iOS-Phase (Regel „Web zuerst, iOS danach“ in `CLAUDE.md` nachgetragen). Passkeys, Widget, Studio-Erkennung, Live-Aktivität und Mitteilungen vom Server bauen zwei andere Pakete, die auf diesem Stand aufsetzen.

## Inventar

| Stelle | Vorher | Jetzt |
| --- | --- | --- |
| `web/ios/App/App/Info.plist` `CFBundleDisplayName` | Trainingslog | Valo |
| Info.plist, Erlaubnis-Texte Bluetooth, Health lesen, Health schreiben (3) | „Trainingslog verbindet …“ | „Valo verbindet …“ |
| `web/capacitor.config.json` `appName` | Trainingslog | Valo |
| `web/src/lib/brand.js` `NATIVE_APP_NAME` | 'Trainingslog' | `APP_NAME` |
| Texte mit `NATIVE_APP_NAME` (3): Health „Kein Schreibzugriff“ (`health.js`), Bluetooth nicht erlaubt (`hr.js`), „Blockiert“ in Einstellungen → Mitteilungen | nennen „Trainingslog“ | nennen „Valo“, Code unverändert |
| `Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png` | alte Hantel (Balken, zwei Scheiben) | Bildmarke A, byte-gleich `design/logo/a-app-icon-1024.png` |
| `Assets.xcassets/Splash.imageset` (3 Dateien, 1x/2x/3x gleich) | alte Hantel auf `#1b1d20` | Bildmarke A auf Studio dunkel `#141413` |
| `@capacitor/core`, `/cli`, `/ios` und `CapApp-SPM/Package.swift` | 8.6.2 | 8.6.3 |

Abdeckung: 8 von 8 Stellen. Bewusst unverändert: Bundle-ID `at.schuetters.trainingslog` samt Restore-ID und Queue-Name in `HeartRateRecorder.swift` (Kennungen, Entscheidung „Sicher umbenennen“ 9. 12. 2026), `PRODUCT_NAME` (`App`, unsichtbar), `project.pbxproj`, `LaunchScreen.storyboard`, `ios.yml`.

## Entscheidungen

- **`NATIVE_APP_NAME` bleibt als Name bestehen** und zeigt auf `APP_NAME`: Die drei Texte meinen weiter „so heißt die App in iOS“; ein zweiter Wert ist nicht mehr nötig. Eine ältere iPhone-App mit dem alten Namen war nie verteilt (kein Developer-Konto bis heute), deshalb kein Hinweis auf zwei Namen wie bei der Web-App.
- **Icon und Startbild aus dem Generator** (`npm run brand`, `IOS_APP_ICON`, `IOS_SPLASH` in `scripts/brand/assets.mjs`) statt von Hand kopiert: eine Quelle (`a-app-icon.svg`), der Test prüft die Gleichheit.
- **Startbild (G):** Capacitor legt ein Quadrat mit 2732 px an, das die Startansicht füllend zuschneidet. Das Zeichen ist 379 px breit (`iosSplashMark`): auf dem iPhone 12 sind vom Quadrat 1262 px sichtbar, davon 30 % wie im Startbild der Web-App, damit die Startanimation der App ohne Sprung anschließt. Auf anderen Seitenverhältnissen weicht die Größe leicht ab (iPad: Zeichen kleiner).
- **Keine dunkle oder getönte Icon-Variante** (iOS 18): Das Icon ist schon dunkel; eigene Varianten wären eine Gestaltungsfrage, nicht Teil des Auftrags.
- **Capacitor 8.6.3 statt 8.7.x:** 8.6.3 ist vom 25. 11. 2026; 8.7.1 (11. 12.) ist durch 8.7.2 (22. 12.) abgelöst, das jünger als zwei Wochen ist (Regel „keine Releases jünger als zwei Wochen“). Die Plugins `haptics` 8.0.2 und `local-notifications` 8.3.1 bleiben (neuere sind vom 21. und 18. 12.).
- **Auslöser von `ios.yml` bleibt von Hand:** Lukas ließ ihn am 18. 12. wegen der Fehler-Mails abschalten; eingeschaltet wird er erst nach einem grünen Handlauf mit Node 26 und Vite 8 (Backlog).

## Folgenprüfung

- „Trainingslog“ in `web/ios`: nur noch Bundle-ID, Restore-ID und Queue-Name. In `web/src`: nur noch der Einwilligungstext a1 (`consent.js`); die Ausnahme für `brand.js` im Test ist entfernt.
- Doku mitgezogen: `CLAUDE.md` (Name, Regel „Web zuerst“, Hinweis `PW_CHROMIUM_PATH`), `docs/referenz/stack.md`, `struktur-web-lib.md`, `struktur-tests-und-rest.md`, `docs/konzepte/design.md` (2 Stellen), README (Einrichtung nennt „Valo“, Stand), `docs/geraetetest.md` (Teil 9 „Name und Symbol“), BACKLOG, CHANGELOG.
- Nicht geändert, gehört dem Paket der nativen Funktionen: die Erlaubnis-Texte für den Standort in `docs/konzepte/studio-ios-p17.md` nennen noch „Trainingslog“ (abgestimmt: dort mit „Valo“ gebaut).
- Übrige Bilder von `npm run brand` (Web-Icons, Startbilder der Web-App, Mail-Kopf): byte-gleich geblieben.

## Prüfung

Siehe Pull Request (Unit-Tests, Lint, Check, Build, E2E in Chromium). Der Bau der iPhone-App selbst läuft nur auf macOS: `ios.yml` von Hand auf dem Zweig (Simulator-Build), Ergebnis im Pull Request.

iOS: Diese Änderung ist der native Teil. Am Gerät zu prüfen, sobald es einen TestFlight-Build gibt: Name und Symbol auf dem Home-Bildschirm, Übergang Startbild → Startanimation, Name in den iOS-Einstellungen und in Health (`docs/geraetetest.md`, Teil 9).
