# 13. 12. 2026 – Startanimation „Puls“

Wunsch des Nutzers: ein animiertes Bild beim Start der Web-App, vorher mehrere visuelle Vorschläge. Drei Varianten als laufende Vorschau (Design-Canvas „Valo Startanimation – drei Vorschläge“): A „Puls“, B „Wiederholung“, C „Öffnen“. Gewählt: **A** (Entscheidungskarte, 13. 12. 2026).

## Was gebaut ist

- `web/src/lib/intro.js`: Stil, Entscheidung im Kopf und Fläche samt Aufräumen; wörtlich in `web/src/app.html`.
- Ablauf und Regeln: `docs/konzepte/animationen.md` 16.
- `storageInfo.js`: neuer Eintrag `tl-intro` (Speicher dieses Tabs) für „Auf deinem Gerät“ auf /datenschutz.

## Entscheidungen (G)

- **Nur installierte Web-App, einmal je Sitzung:** im Browser-Tab gibt es kein Startbild, eine dunkle Fläche käme dort aus dem Nichts; ein Neuladen nach einem Update zeigt unter iOS kein Startbild, deshalb dann auch keine Animation.
- **In `app.html` statt im Svelte-Layout:** läuft ab dem ersten Bild, auch bevor das JavaScript der App geladen ist, und wartet auf nichts.
- **Feste Markenfarben** (`#141413`, `#f97d14`, `#f7f7f7`) wie App-Icon und Startbild, nicht die Farben des gewählten Themes: der Anschluss an das Startbild zählt.
- **Antippen überspringt**, Sicherheits-Timer 2,5 s entfernt die Fläche auch ohne `animationend` (z. B. Start im Hintergrund).

## Prüfung

- Unit `intro.test.js` (6 Tests), E2E `intro.spec.js` (4 Tests: installiert, Antippen, Browser-Tab, reduziert), volle Suiten.

## Am Gerät zu prüfen

- iOS: ob die Marke ohne Versatz an das Startbild anschließt. Mit `apple-mobile-web-app-status-bar-style` `default` kann die Web-Fläche unter der Statusleiste beginnen; dann säße die Marke um die halbe Statusleistenhöhe tiefer als im Startbild. Falls sichtbar: Mitte über `env(safe-area-inset-top)` ausgleichen.

iOS: betrifft nur die Web-App vom Home-Bildschirm; die iPhone-App (Capacitor) zeigt sie nicht.

## Nachtrag: Verfeinerung „Glut“ (13. 12. 2026, abends)

- **Auftrag:** Animation „verfeinern und professionalisieren, mit Schatten, Lichteffekten“, Name der App und Anzeige, was gerade geladen wird. Vorab genannt: Die Animation liegt über der schon geladenen App, es gibt kein echtes Warten; Licht und Schatten nur als feste Ebenen (Bewegungsregeln).
- **Vorschau:** drei Verfeinerungen (Glut, Studiolicht, Herzschlag); Wahl des Nutzers: Glut. Dazu vorher/nachher der Linienenden (Hinweis des Nutzers: die weiße Linie ragt in die inneren Scheiben).
- **Umgesetzt:** `intro.js` neu (Ebenen, Wortmarke, Ladezeile), `introTrack` in Layout (Anmeldung, Abgleich) und Startseite (Plan); Linie unter den Scheiben. Auf Frage („überall oder nur in der Animation?“) entschied der Nutzer: überall. Danach auf seine Frage nach einem Abstand wie zwischen den Scheiben drei Fassungen verglichen (ohne Abstand, Abstand 8 gerade, Abstand 8 rund; Empfehlung war „ohne“, Abstand gerade als vertretbar genannt); Wahl des Nutzers: **Abstand 8, gerade Enden**. Darum alle Fassungen der Bildmarke A (`design/logo/a-*.svg`, `wortmarke-a.svg` samt `wortmarke.py`, Musterbuch, `Wordmark.svelte`, `static/icon.svg`/`favicon.svg`) umgestellt und mit `npm run brand` Icons, Favicons und Startbilder neu erzeugt; `brand.test.js` prüft Linie, gerade Enden und Reihenfolge.
- **Geprüft:** Unit-Tests (alle), E2E `intro.spec.js` (Chromium; WebKit in der CI), Bildfolge bei 0/300/750/1200 ms am iPhone-12-Profil angesehen.
- **Am Gerät zu prüfen:** wie zuvor der Anschluss ans Startbild; dazu, ob die Ladezeile auf echtem Netz lesbar lange steht; das neue App-Symbol zeigt iOS erst nach erneutem „Zum Home-Bildschirm“.
