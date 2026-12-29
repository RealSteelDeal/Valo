# Startanimation „Glut“ in der iPhone-App (29. 12. 2026)

Auftrag Lukas zum Wechsel vom dunklen Startbild zur App: „ja stört, warum haben wir da keine Startanimation?“ Grund: Die Animation war an `display-mode: standalone` gebunden, das gilt nur für die installierte Web-App; für die iPhone-App war die Entscheidung seit 25. 12. offen (Backlog).

## Was gebaut ist

- `web/src/lib/intro.js` (wörtlich in `app.html`): erkennt die iPhone-App am Nachrichtenkanal `valoIntro`, wartet im ersten Bild (`data-intro-wait`), bis die App ihr Startbild weggenommen hat (`__tlIntroGo`) und die Bilder zügig kommen.
- `MainViewController.swift` (`IntroCover`): legt dieselbe Startansicht über die WebView, bis die Seite „shown“ meldet. Bleiben Meldungen aus, geht es nach 10 bzw. 8 s trotzdem weiter.
- Info.plist: `UIStatusBarStyle` hell, damit Uhrzeit und Akku auf dem dunklen Bild lesbar sind; ab dem Ausblenden folgt die Statusleiste wieder der Darstellung.
- Maß nach dem Startbild der App (`INTRO_NATIVE_U`), nicht nach dem der Web-App.

## Entscheidungen

- **Kein `@capacitor/splash-screen`:** Das Paket könnte das Startbild halten, brächte aber eine Abhängigkeit für rund 60 Zeilen Swift, und die Animation müsste trotzdem auf das Entfernen warten.
- **Animation wartet auf die App (Fund der Gegenprüfung):** In der ersten Fassung lief sie mit der Meldung „shown“ los. Im Simulator (iPhone 17 Pro, langsamer CI-Rechner) sprang das Bild vom Startbild fast ins Endbild, der Puls war nicht zu sehen.
- **Reduzierte Bewegung, Antippen, einmal je Start:** wie in der Web-App.

## Prüfung

Messung im Simulator (iPhone 17 Pro, zwei Kaltstarts als Video, 20 Bilder je Sekunde ausgewertet): Nur die erste Fassung ist gemessen (Fund oben). Für die behobene Fassung bekam der Lauf am 29. 12. zweimal keinen ARM-Rechner bei GitHub, die Intel-Rechner sind für die Aufnahme zu langsam. Sie ist im Simulator gebaut und gestartet und in Chromium mit nachgebildetem Nachrichtenkanal geprüft; den Übergang selbst bestätigt erst der Gerätetest (Teil 9).

Unit-Tests `intro.test.js` (Warten, Uhr, Ruckeln, keine Antwort, Neuladen, Maß für 5 Größen samt iPad quer, Gegenstück in Swift), E2E `intro.spec.js` mit nachgestellter App.

Folgenprüfung: 10 Stellen in Doku, Kommentaren und Backlog, die „nur Web-App“ sagten, nachgezogen; App-Texte und `storageInfo.js` ohne Fundstelle. Protokolle vom 13. und 25. 12. bleiben als damaliger Stand.

iOS: Das ist der native Teil. Am Gerät offen: `docs/geraetetest.md` Teil 9 „Name und Symbol“; iPad und Querformat sind gerechnet, nicht angesehen.
