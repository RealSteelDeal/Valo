# Mitteilungen vom Server in der iPhone-App (APNs, 25. 12. 2026)

Auftrag: Lukas am 25. 12. 2026: „Mitteilungen vom Server kommen in der iPhone-App noch nicht an, nur lokale. Bitte machen, vorbereiten und umsetzen.“ Das Apple-Developer-Konto ist beantragt, der APNs-Schlüssel fehlt noch; gebaut ist alles so, dass nur er fehlt („bis dahin müssen wir alles picobello vorbereitet haben“).

## Ausgangslage und Entscheidung

Web Push ist Ende-zu-Ende verschlüsselt (der Push-Dienst sieht nur Zeitpunkt und Größe). Apples Push-Dienst für native Apps ist das nicht: Klartext über Apple hätte die Zusage der Einwilligung A („keine deiner Angaben lesbar an andere Dienste“) und den Satz der Datenschutzerklärung „In der iPhone-App entstehen Mitteilungen nur auf dem Gerät“ gebrochen. Karte an Lukas (drei Wege: verschlüsselt mit vollem Text, neutraler Text, Klartext); gewählt: **„Verschlüsselt, voller Text“**.

- Der Server verschlüsselt Titel, Text, Ziel und Kennung je Gerät mit AES-256-GCM. Den Schlüssel erzeugt die App, er liegt im iOS-Schlüsselbund und am Abo des Geräts am Server.
- Apple bekommt nur den Ersatztext „Valo meldet sich“ / „Tippen, um die App zu öffnen.“, dazu Zeitpunkt und Größe. Die Erweiterung `ValoNotify` (Notification Service Extension) entschlüsselt vor der Anzeige; scheitert das, bleibt der Ersatztext.
- Nicht Ende-zu-Ende im strengen Sinn: Der Server kennt Text und Schlüssel (er schreibt die Mitteilung ja). Die Texte sagen deshalb „mit einem Schlüssel, den nur dein iPhone und der Server haben“.

## Eine Quelle je Art (kein Doppel)

| Art | Browser und Web-App | iPhone-App, am Server angemeldet | iPhone-App sonst |
| --- | --- | --- | --- |
| Erinnerung Kraft und Ausdauer, Umplanen, Woche planen, „Morgen geht’s weiter“, Wochenrückblick | Server (Web Push) | Server (Apple) | App, 14 Tage im Voraus |
| Testmitteilung | Server | Server | App |
| Wiegen | Server | App (nur sie kennt die Einträge) | App |
| Pause, Timer, Countdown, Hochladen | Gerät | Gerät | Gerät |

„Angemeldet“ heißt: Mitteilungen in der App eingeschaltet, der Server hat den Schlüssel von Apple (`/api/push/key` meldet `apns: true`), Apple hat ein Geräte-Token geliefert und der Server hat es angenommen (`remoteActive()`). Fehlt etwas davon, plant die App wie bisher lokal. Der Server schickt die Arten der letzten beiden Zeilen nie über Apple (`deviceOnly`). (G): Die Aufteilung ist von der App festgelegt.

## Inventar

| Bereich | Stelle | Änderung |
| --- | --- | --- |
| Server | `backend/push/apns.go` (neu) | Versand an Apple, Anmelde-Token, Verschlüsselung, Ersatztext, `deviceOnly` |
| Server | `backend/push/push.go`, `routes.go` | `Service.APNs`, `POST /api/push/apns`, `apns` in `/api/push/key`, `/subscribe` weist Apples Adresse ab, Gültigkeit 10 min |
| Server | `backend/account/account.go` | Fassung 22 |
| Web | `apnsPush.js` (neu), `push.js`, `localNotify.js`, `platform.js`, `hr.js` | anmelden, abmelden, eine Quelle je Art, `systemPlugin()` |
| Web | `+layout.svelte`, `einstellungen/+page.svelte` | Tipp auf die Mitteilung öffnet das Ziel; Testmitteilung vom Server, wenn angemeldet |
| Web | `privacy.js`, `consent.js`, `storageInfo.js`, `licenses.js` | Fassung 22, Speicherorte, Lizenz des Plugins |
| Nativ | `ValoNotify/` (neu), `Shared/PushCrypto.swift`, `Shared/PushKey.swift` (neu) | Erweiterung, Entschlüsseln, Schlüsselbund |
| Nativ | `AppDelegate.swift`, `SystemPlugin.swift`, `App.entitlements`, `Package.swift`, `project.pbxproj`, `capacitor.config.json`, `PrivacyInfo.xcprivacy` | Token weiterreichen, `pushKey`, `aps-environment`, Plugin, Target, Anzeige im Vordergrund, Gerätekennung |
| Betrieb | `docker-compose.yml`, `image.yml` (Smoke „Grenzen“), `ios.yml`, `ios/checks/main.swift` | Platzhalter, fünf Prüfungen, Swift-Prüfung des Vektors |
| Tests | `apns_test.go`, `apnsPush.test.js`, `iosPush.test.js` (neu); `consentText.test.js`, `consent.test.js`, `iosUpload.test.js`, `mock-api.js`, Testdaten mit `policy` | siehe unten |
| Doku | `CLAUDE.md`, README, `docs/referenz/` (6 Dateien), `benachrichtigungen.md`, `geraetetest.md`, `pruefkatalog.md` (H8), CHANGELOG, BACKLOG | nachgezogen |

Abdeckung: 9 von 9 Bereichen.

## Entscheidungen im Bau

- **Keine Migration:** Das Abo liegt in `push_subscriptions` (`endpoint` = Adresse bei Apple, `p256dh` = `apns`, `auth` = Geräteschlüssel). Alte Clients kennen die Route nicht und sind nicht betroffen.
- **Schlüssel nur aus der Umgebung** (`TL_APNS_KEY_ID`, `TL_APNS_TEAM_ID`, `TL_APNS_KEY`), das Repo ist öffentlich. Ein unlesbarer Schlüssel legt den Server nicht lahm: Fehler im Log, Betrieb ohne APNs.
- **Nur Apples Produktionszugang:** TestFlight und App Store nutzen ihn; ein Entwicklungsbau vom Mac (Sandbox) bekäme nichts. So gibt es keinen Schalter, der falsch stehen kann.
- **`apns-collapse-id` als HMAC der Kennung:** Eine neue Mitteilung derselben Art ersetzt die alte, ohne dass Apple die Art erfährt.
- **Gültigkeit 10 min:** Eine Erinnerung, die Stunden später ankommt, stimmt nicht mehr (gilt auch für Web Push).
- **Plugin `@capacitor/push-notifications` 8.1.3** (8.1.4 ist jünger als zwei Wochen), exakt gepinnt.
- **Datenschutz Fassung 22** führt dieser Zweig allein; die drei Sätze zu Studio-Erkennung, Widget mit Live-Aktivität und Passkeys kommen vom Paket „Native Funktionen“ (abgestimmt, damit nicht zwei Zweige erhöhen). Die Einwilligungstexte a1, a2, b1 bleiben wortgleich.

## Folgenprüfung

- „nur auf dem Gerät“ für Mitteilungen der iPhone-App: `privacy.js` (Empfänger, Kategorie Mitteilungen), `storageInfo.js`, `fachliches.md`, README, `benachrichtigungen.md`, Backlog „Wochenplanung, iOS-Phase“ angepasst; der Hinweis in den Einstellungen zu Web-App und iPhone-App auf demselben Gerät (Erinnerungen doppelt) gilt weiter.
- `policy: 21` in Testdaten: alle Stellen auf 22.
- Export: `push_subscriptions.auth` und `endpoint` stehen schon unter `exportOmitted` (Zugangsdaten); der Geräteschlüssel geht damit nicht in den Export.
- Konto löschen und Abmelden: Das Abo hängt am Konto und fällt mit ihm; Abmelden und „Mitteilungen ausschalten“ löschen es über `dropRemote()`.
- Mitteilungstexte: unverändert (dieselben drei Stellen), keine neue Art.
- Gesundheitsdaten: keine neue Angabe in einer Mitteilung; der Server liest für Apple nichts anderes als für Web Push.

## iOS

iOS: Kern des Pakets. Braucht am Gerät iOS 15 (Erweiterung), die Fähigkeiten „Push Notifications“ und „App Groups“ an der Bundle-ID und eine zweite Kennung für die Erweiterung. Ohne das Plugin (älterer Build) oder ohne Schlüssel am Server verhält sich die App wie bisher.

## Nicht geprüft

Hier gibt es weder Xcode noch ein Gerät noch den Schlüssel von Apple.

- Ob das Xcode-Projekt mit dem von Hand eingetragenen Target baut (zeigt erst `ios.yml`).
- Ob die automatische Signatur die zweite Kennung, die App-Gruppe und Push selbst anlegt.
- Ob die Erweiterung den Schlüssel aus dem Schlüsselbund liest (Zugriffsgruppe der App-Gruppe) und wie sie sich vor dem ersten Entsperren verhält.
- Der Weg zu Apple selbst (Anmelde-Token, Antworten); getestet gegen einen nachgebauten Dienst.
- Der Gerätetest steht in `docs/geraetetest.md`, Teil 9 „Server-Mitteilungen“.
