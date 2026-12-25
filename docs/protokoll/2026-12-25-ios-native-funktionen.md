# iPhone-App: Passkeys, Widget „Valo heute“, Live-Aktivität, Studio-Erkennung (25. 12. 2026)

Auftrag: Lukas hat am 25. 12. 2026 die iOS-Phase gestartet („Passkeys, Widget „Valo heute“, Studio-Erkennung und Live-Aktivität sind geplant, aber noch nicht fertig. … Bitte machen, vorbereiten und umstzen.“) und nach der Anmeldung bei Apple ergänzt: „Ok, bis dahin müssen wir alles picobello vorbereitetet haben.“. Entschieden per Karte: Studio-Erkennung **nur beim Öffnen der App**, nicht im Hintergrund. Grundlage ist das Konzept [`studio-ios-p17.md`](../konzepte/studio-ios-p17.md) (PR C), dazu die Backlog-Einträge „Widget „Valo heute““ und „Passkeys in der iPhone-App“.

Abgestimmt mit zwei Threads, die gleichzeitig an `web/ios/` arbeiten: „iPhone-App für TestFlight vorbereiten“ (Name, Icon, Capacitor, `PrivacyInfo.xcprivacy` der App) und „Server-Mitteilungen in die iPhone-App bringen“ (APNs, Ziel `ValoNotify`; führt die Datenschutz-Fassung 22 und hat die drei Sätze zu Studio-Erkennung, Widget/Live-Aktivität und Passkeys aufgenommen). Dieser PR fasst deshalb `privacy.js`, `consent.js`, `account.go` und `AppDelegate.swift` nicht an.

## Inventar

| Teil | Web | Swift | Server | Tests |
| --- | --- | --- | --- | --- |
| Passkeys in der App | `passkey.js` (nativer Weg, Fehlertext), `PasskeySettings` (Kommentar) | `PasskeyPlugin.swift`, `PasskeyFormat.swift`, Entitlement `webcredentials:` | `backend/passkey/assoc.go`, Route in `Bind`, `TL_APPLE_TEAM_ID` | `passkey.test.js`, `assoc_test.go`, Swift-Prüfungen, Smoke „Grenzen“ (kein E2E für den nativen Weg) |
| Widget „Valo heute“ | `widgetData.js`, Start (`pushWidget`), `account.js` (`clearNative`) | `WidgetPlugin.swift`, `Shared/AppGroup.swift`, `Shared/WidgetPayload.swift`, `ValoWidgets/TodayWidget.swift` | – | `widgetData.test.js`, `account.test.js`, Swift-Prüfungen, `ios-nativ.spec.js` |
| Live-Aktivität | `liveActivity.js`, `LiveBridge.svelte`, Schalter in `StudioExtras.svelte`, Layout (Aufräumen beim Start) | `LiveActivityPlugin.swift`, `Shared/LiveFormat.swift`, `Shared/WorkoutActivityAttributes.swift`, `ValoWidgets/WorkoutLiveActivity.swift`, `HeartRateRecorder.onLiveHeartRate` | – | `liveActivity.test.js`, Swift-Prüfungen, `ios-nativ.spec.js` |
| Studio-Erkennung | `studio.js`, `place.js`, `StudioExtras.svelte`, `StudioHint.svelte`, `StudioAsk.svelte`, `liveMerge.js` (`DEVICE_ONLY`) | `PlacePlugin.swift`, Info.plist-Texte | – | `studio.test.js`, `liveMerge.test.js`, `ios-nativ.spec.js` |
| Projekt | `storageInfo.js`, `account.js` (`DEVICE_KEYS`) | `project.pbxproj` (5 neue Dateien im App-Ziel, Ziel `ValoWidgets`, `Shared/` in beiden Zielen), Entitlements, `ValoWidgets/PrivacyInfo.xcprivacy` | `docker-compose.yml`, `image.yml` | `storageInfo.test.js`, Simulator-Bau |

## Entscheidungen

- **Logik in JS, Swift reicht durch.** Zustand der Live-Aktivität (`liveState`), Stand des Widgets (`widgetPayload`), Abstand und Hinweise (`studio.js`) sind reine Funktionen mit Unit-Tests. Swift lässt sich in der Cloud-Sitzung nicht bauen; reine Swift-Logik (`PasskeyFormat`, `LiveFormat`, `WidgetLogic`) prüft `web/ios/checks/main.swift` im Schritt „Swift-Prüfungen“.
- **Live-Aktivität ohne Sekundentakt und ohne Server:** Die App meldet Start- bzw. Endzeiten, iOS zählt selbst. Ein Aufruf nur bei geändertem Zustand (`sameState`). Kein Push-Token, keine Aktualisierung vom Server (G).
- **Puls in der Live-Aktivität** nur vom Gurt, nur mit eigenem Schalter (Vorgabe an, weil der Gurt selbst schon eine bewusste Wahl ist; der Hilfetext nennt, dass der Sperrbildschirm für andere sichtbar ist) (G). Gedrosselt in Swift: frühestens alle 10 s und nur bei ≥ 3 Schlägen Unterschied, bei Zonenwechsel oder nach 60 s (G). Das Zonenwort folgt der Wortliste („Ausdauer-Puls“).
- **Widget rechnet selbst weiter:** Die App legt die geplanten Tage der nächsten 8 Tage ab; das Widget zeigt daraus auch ohne geöffnete App den richtigen Tag. Den Stand zum Soll zeigt es nur bis zum Sonntag der abgelegten Woche. Inhalt nur Routinenname, Uhrzeit, Art, Soll-Stand.
- **Passkeys:** gleiche Relying Party (`training.schuetters.at`), der Server bleibt unverändert; die App reicht die Optionen an AuthenticationServices durch. Ohne `TL_APPLE_TEAM_ID` liefert der Server die Zuordnung nicht (404) und die App sagt „Passkeys sind für diese App noch nicht eingerichtet. Die Anmeldung mit Passwort geht weiter.“
- **`s.studioAsked` gerätegebunden** (`DEVICE_ONLY`): Die Antwort auf „Nicht mehr im Studio?“ gilt für den Ort dieses Geräts, geht nicht an den Server und löst auf zwei Geräten keine Rückfrage aus.

## Abweichungen vom Konzept

1. „Routine wählen“ öffnet das Sheet „Einheit starten“ statt zum Abschnitt „Weitere Routinen“ zu springen: Den Abschnitt gibt es seit dem Refresh vom 7. 12. nicht mehr.
2. Wortliste: „Heute ist keine Einheit geplant.“ und „Einheit beenden“ statt „Training“.
3. Kein Hinweis auf Start während einer Pause (die Karte „Pause bis …“ hat Vorrang) (G).
4. Die Erklärkarte vor dem Systemdialog ist nur für den Standort gebaut, nicht auch für Pulsgurt, Health und Mitteilungen (Entscheidung 20 im Konzept): Das hätte drei bestehende Abläufe umgebaut, die dem Gerätetest noch bevorstehen. Steht im Backlog.
5. Die Erweiterung heißt `ValoWidgets` (Konzept: `WorkoutWidget`), weil sie Widget und Live-Aktivität trägt.
6. Standort-Texte der Info.plist beginnen mit „Valo“ (Regel aus dem TestFlight-Paket, das die App am iPhone in „Valo“ umbenennt und vor diesem PR nach `main` geht); das Konzept ist nachgezogen. Texte der Web-Seite, die den Namen in iOS meinen, nehmen `NATIVE_APP_NAME`.
7. Technik anders als in Konzept 3.2.2: Der Zustand der Live-Aktivität trägt `startedAt`/`endsAt`/`elapsed` (statt `since`/`pausedAt`), `studioAsked` ist `'end' | 'stay'` (statt Bool) und gerätegebunden, kein `-weak_framework ActivityKit` (die Erweiterung hat ein eigenes Ziel ab iOS 16.2, die App prüft mit `#available`).
8. Die Frage in der Einheit kommt nur beim Öffnen bzw. Zurückkehren in die App, nicht während sie offen liegt (Lukas: „nur beim Öffnen“).

## Gegenprüfung

Unabhängiger Durchgang ohne Kenntnis des ersten (Subagent, 25. 12. 2026): kein schwerer Fehler, 22 Funde. Behoben: Puls fehlte in der Live-Aktivität nach einem Neustart der App mitten in der Einheit (Rückruf nur beim Neuanlegen gesetzt); die Akzentfarbe wurde zweimal je Sekunde neu gerechnet; ein abgelehnter Aufruf (iOS-Schalter aus, iOS unter 16.2) wurde im Takt der Uhr wiederholt; mit „Genauer Standort“ aus war „Ort merken“ nicht erreichbar; Freigaben wurden nach der Rückkehr aus den iOS-Einstellungen nicht neu gelesen; „Ort gemerkt am“ nahm den Tag in UTC; Karte „Im Studio?“ stand neben „Schon erledigt“; Schalter „Live-Aktivität“ aus beendete eine laufende nicht sofort; eine vom System beendete Aktivität wurde nicht neu gestartet; zwei Uhrablesungen im Countdown; der Hinweis auf die fehlende Zuordnung der Domain wird jetzt auch im Fehlergrund gesucht (am Gerät unbelegt); mehrere Doku-Stellen. Nicht geändert: ein zweites `locate` während eines laufenden übernimmt dessen Wert (selten, beim Merken folgen bis zu zwei weitere Versuche); die Karte „Im Studio?“ steht am Ruhetag zusätzlich zu „Als Nächstes“ (Konzept, Entscheidung 7).

## Folgenprüfung

- Jeder neue `tl-*`-Schlüssel steht in `storageInfo.js` (`tl-studio`, `tl-studio-later` als Kontodaten nur auf dem Gerät; `tl-live-activity`, `tl-live-activity-hr` als Gerätedaten, auch in `DEVICE_KEYS`; der gemeinsame Bereich von App und Widget als eigener Eintrag). Abmelden und Kontowechsel leeren das Widget und beenden die Live-Aktivität (`clearNative`, `accountCleared` wartet darauf).
- Gesundheitsdaten: Widget und Live-Aktivität bekommen weder Gewichte noch Profil; der Zustand der Live-Aktivität enthält keinen Puls (der kommt nur nativ vom Gurt). Tests prüfen das am Inhalt.
- Texte gegen Wortliste und Tonlage (T3 bzw. T2 in der Einheit, kein „!“): `regeln.test.js`, `einfach.test.js`, `whitespace.test.js` laufen grün.
- Alte Clients: keine Schema-Änderung, kein neues Kontofeld. `studioAsked` in `tl-live` ist additiv und verlässt das Gerät nicht.
- Doku: `CLAUDE.md`, `docs/referenz/` (Stack, Backend, Lib, Routen, Tests, Fachliches), `docs/geraetetest.md` Teil 9, README „Native Funktionen“, Konzept-Übersicht, CHANGELOG, BACKLOG.

## Geprüft und nicht geprüft

- Geprüft: Unit-Tests, ESLint, svelte-check, Build mit Bundle-Budget, Go-Tests, die neuen E2E-Tests mit gemockten Modulen und die E2E-Tests der berührten Seiten in Chromium, Simulator-Bau samt Swift-Prüfungen über `ios.yml` auf dem Zweig.
- **Nicht prüfbar ohne Apple-Konto und iPhone:** Signatur der Erweiterung und der App Group beim Upload; Passkeys (brauchen die Team-ID am Server und ein signiertes Build); Aussehen von Widget und Live-Aktivität am Gerät; Genauigkeit des Standorts im Studio; ob Safari die Standort-Freigabe der installierten Web-App als erteilt meldet. Alles steht in `docs/geraetetest.md`, Teil 9.

iOS: Kern dieses Pakets. Vier neue Plugins im App-Ziel, eine Erweiterung (ab iOS 16.2), App bleibt ab iOS 15 lauffähig (Schalter der Live-Aktivität fehlen dort, das Widget erscheint nicht). Web Push bleibt unberührt; die Server-Mitteilungen baut der Thread „Server-Mitteilungen“.
