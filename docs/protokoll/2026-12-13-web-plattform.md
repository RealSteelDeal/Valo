# 13. 12. 2026 – Web-Plattform ausschöpfen, Paket W1

Auftrag des Nutzers (13. 12. 2026): „Wie können wir die Möglichkeiten einer WebApp bis zum Maximum ausnutzen?“, nach der Bestandsaufnahme „Alles was möglich ist.“ Der animierte Startbildschirm läuft in einem eigenen Thread.

## Bestandsaufnahme (Stand main nach #151)

Schon genutzt: Declarative Web Push (`web_push: 8030`) mit Pausen-, Timer- und Upload-Mitteilungen vom Server, Screen Wake Lock in der Einheit, Web Share mit Dateien, View Transitions, Service Worker mit Offline-Start und Warteschlangen, Web Audio mit `audioSession 'ambient'`, Clipboard, Manifest (Hochformat, Icons, Startbilder).

iOS-Stand laut firt.dev „iOS PWA Compatibility“ (Stand 13. 10. 2026) und WebKit-Blog (Safari 26.0, WWDC26): Badging 16.4 (nur installiert), Wake Lock 16.4 (installiert ab 18.4), Storage `persist()` 15.2, Media Session 15.0, Web Authentication 14.5, Speech Synthesis 7.0. Nicht unterstützt: Vibration, Background Sync, Periodic Background Sync, Web Share Target, Manifest-Shortcuts (nur macOS), Web Bluetooth. Diese bleiben Aufgabe der iPhone-App (Capacitor).

## Was gebaut ist (W1)

- **Dauerhafter Speicher** (`persistStorage.js`): `navigator.storage.persist()` einmal je Start, angemeldet.
- **Haptik in iOS-Safari** (`haptic.js` → `switchTick`): Ohne `navigator.vibrate` wird ein unsichtbarer Schalter (`<input type=checkbox switch>`, iOS 18+) über sein Label umgeschaltet und sofort entfernt; der Fokus bleibt, wo er war.
- **Zahl am App-Symbol** (`badge.js`): wartende Einheiten + Aktivitäten + Fotos; Abmelden löscht.
- **Sprachansage** (`sound.js` → `say`): Schalter „Ansage am Pausenende“ in Einstellungen → Im Studio, Gerätedaten `tl-speech`, Vorgabe aus.
- **Wake Lock hält** (`wakeLock.js`): Korrektur. Bisher wurde die Sperre nur beim Öffnen der Einheit angefordert; nach Bildschirmsperre oder App-Wechsel gibt der Browser sie frei, danach ging der Bildschirm wieder aus. Jetzt neu angefordert bei jeder Rückkehr in den Vordergrund.

## Entscheidungen (alle (G))

- **Ansage nur mit Gerätestimmen** (`localService`): Online-Stimmen (Chrome am Computer, „Google Deutsch“) schicken den Text an einen anderen Dienst; das bräche die Zusage der Einwilligung a1. Ohne Gerätestimme bleibt es still. Damit keine neue Datenschutz-Fassung nötig; `tl-speech` steht als Gerätedatum in der Tabelle „Auf deinem Gerät“.
- **Ansage Vorgabe aus:** Ton bleibt das Hauptsignal; die Ansage ist für Kopfhörer gedacht.
- **Ansagetext = Mitteilungstext** („Weiter mit <Schritt>.“, Timer „<Name>: Zeit ist um.“), keine Gewichte, damit Ansage und Mitteilung gleich lauten.
- **Badge zählt Wartendes statt „heute Training“:** Die Zahl bedeutet dann immer „hier ist etwas nicht am Server“; ein Trainingstag wäre eine Aufforderung ohne Handlung am Symbol. Die Erinnerung kommt weiter als Mitteilung.
- **Haptik-Trick nur ohne Vibration:** Android und App unverändert. Wirkt nur innerhalb einer Berührung (Abhaken, Sortieren); am Pausenende ohne Tipp bleibt es still, dort meldet sich der Ton.
- **Nicht gebaut: Media Session** (Pausentimer auf dem Sperrbildschirm). Braucht laufendes Audio als Träger, das sich mit Musik und dem Stummschalter beißt; die Mitteilung am Pausenende leistet das schon. Gehört zur Live-Aktivität der iOS-Phase.
- **Nicht gebaut: Spracheingabe** (Sätze ansagen statt tippen): im Studio zu laut, und die Erkennung in Safari kann je nach Einstellung über Apple-Server laufen.
- **Als Nächstes: Passkeys (W2)**, eigener PR mit Go-Routen, weil PocketBase 0.40 keine Passkeys mitbringt (vor dem Bau gegen die aktuelle Doku prüfen).

## Tests

- Unit `tests/unit/webPlatform.test.js` (Ansage, Gerätestimmen, Haptik-Schalter, Wake Lock neu anfordern, Badge, dauerhafter Speicher).
- E2E `studio.spec.js` (Ansage am Pausenende), `studio-settings.spec.js` (Schalter, Hörprobe, Gerätedaten).

iOS: am iPhone prüfen – Tick beim Abhaken im Browser bzw. in der Home-Bildschirm-App (iOS 18+), Ansage über Kopfhörer und mit Stummschalter, Zahl am App-Symbol bei einer wartenden Einheit (Flugmodus), Bildschirm bleibt nach Sperren und Entsperren in der Einheit an.

# Paket W2 – Passkeys

PocketBase 0.40.6 bringt keine Passkeys mit (Doku v0.43: nur Passwort, OTP, OAuth2). Deshalb eigene Go-Routen über go-webauthn v0.18.2 (`backend/passkey`), Collection `passkeys`.

## Was gebaut ist

- **Anmelden mit Passkey:** Knopf „Mit Passkey anmelden“ unter „Anmelden“ (nur im Browser bzw. in der Home-Bildschirm-App). Face ID bzw. Touch ID bestätigt; danach wie eine Anmeldung mit Passwort, auch die Rückfrage „Daten eines anderen Kontos“. Abbrechen bleibt still.
- **Einstellungen → Konto → Anmeldung:** Liste der Passkeys mit „Zuletzt benutzt am …“, „Passkey hinzufügen“ (Name aus dem Gerät, etwa „iPhone“), „Entfernen“ mit Rückfrage. Nur mit Netz.
- **Datenschutz Fassung 13:** Kategorie Konto nennt je Passkey öffentlichen Schlüssel, Kennung, Name und letzte Benutzung; Löschung unter Einstellungen; Export ohne Schlüssel.

## Entscheidungen (alle (G))

- **Passwort bleibt gültig:** Passkeys sind ein zweiter Weg, kein Ersatz. Wer alle Geräte verliert, kommt weiter mit Passwort bzw. Reset-Code an sein Konto.
- **Nur auffindbare Passkeys mit Nutzerprüfung** (resident key + UV Pflicht): Anmelden ohne E-Mail-Eingabe, immer mit Face ID/Touch ID/Gerätecode.
- **Nicht in der iPhone-App:** `capacitor://localhost` ist keine Web-Domain; dafür bräuchte die App Associated Domains und eine `apple-app-site-association`-Datei – Teil der iOS-Phase.
- **Höchstens 10 je Konto, Versuche begrenzt** (Anlegen 20 je Konto und Stunde, Anmelden 30 je IP und 10 min).
- **Clone-Warnung (Zähler zurück) = abgewiesen.** Apple-Passkeys zählen nicht (immer 0), das löst keine Warnung aus.
- **Kein Autofill-Passkey im E-Mail-Feld** (Conditional Mediation): erst, wenn der Knopf sich bewährt hat; der Knopf funktioniert auf allen Browsern gleich.
- **Entfernen löscht nur am Server:** Der Passkey bleibt im Schlüsselbund des Geräts, bis man ihn dort löscht; die Rückfrage sagt das.

## Tests

- Go `backend/passkey/passkey_test.go` mit Software-Authenticator: Registrieren und Anmelden, falsche Signatur, fremde Herkunft, abgelaufene/doppelte Sitzung, unbekannter Passkey, Limits, Höchstzahl, Kaskade beim Konto löschen, Regeln der Collection; `account` (Export ohne `cred_id`/`data`, Löschen).
- Unit `tests/unit/passkey.test.js` (Umwandlung, Ablauf, Fehlertexte, Zeilen), `consentText.test.js` (Fassung 13).
- E2E `tests/e2e/passkey.spec.js` (Hinzufügen/Entfernen, Abbrechen, Fehler, Anmelden), Mock `passkeyRoute`.

iOS: am iPhone prüfen – Passkey in Safari und in der Home-Bildschirm-App anlegen (Face ID), abmelden, „Mit Passkey anmelden“; Passkey im iCloud-Schlüsselbund am Mac verwenden; nach „Entfernen“ meldet der alte Passkey „kennt Valo nicht (mehr)“.
