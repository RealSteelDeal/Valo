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

## Nachtrag: Anschluss ans Startbild (14. 12. 2026)

- **Meldung des Nutzers** (iPhone, Web-App vom Home-Bildschirm): erst das alte Startbild, dann ein kurzer Ruckler, dann die neue Animation; „nicht sauber“.
- **Ursache** (oben unter „Am Gerät zu prüfen“ schon vermutet): iOS zeichnet das Startbild über den ganzen Bildschirm, die Web-App beginnt mit `apple-mobile-web-app-status-bar-style` `default` erst unter der Statusleiste. Die Animation stand auf der Mitte des Fensters, also um die halbe Statusleiste (iPhone 12: 23,5 pt, ab iPhone 14 Pro rund 30 pt) tiefer als die Marke im Startbild; dazu wechselte die Statusleiste von #141413 auf die Farbe der Darstellung (hell: fast weiß).
- **Behoben:** `INTRO_HEAD` misst vor dem ersten Bild Bildschirm und Fenster (`screen`, `innerWidth/Height`; passt das Fenster in der Breite zum Bildschirm und ist es höchstens 90 pt niedriger) und setzt am `<html>` `--tl-intro-dy` (halbe Differenz nach oben) und `--tl-intro-u` (1 % der kurzen Bildschirmkante, wie `scripts/brand.mjs`); alle Maße der Animation laufen über `--u`, die Mitten über `--dy`. Ohne passende Messung (Android, geteilte Ansicht) gelten Fenstermitte und `vmin` wie bisher. Solange die Fläche steht, ist `theme-color` #141413 (bisherige Farbe im Wert von `data-intro`), danach wieder die der Darstellung, außer die Darstellung hat inzwischen selbst umgefärbt. `html[data-intro]` hat den Hintergrund des Startbilds. Die Messung sitzt im `<head>`, weil ein Bild schon gemalt werden kann, bevor das Skript hinter der Fläche läuft (im Test so beobachtet).
- **Geprüft:** Unit `intro.test.js` (Messung iPhone 15, Fenster = Bildschirm, iPad quer, unpassende Fenster, Farbe merken und zurück); E2E neuer Fall „Statusleiste default“ (Fenster 390 × 797, Bildschirm 844: Marke bei y = 375, 117 px breit, theme-color dunkel und danach zurück; ohne die Änderung 23,5 px daneben), lint, check.
- **Am Gerät zu prüfen:** ob iOS die Statusleiste der Web-App beim Start nach `theme-color` färbt (iOS 15+ laut WebKit, hier nicht am Gerät prüfbar). „Alter Ladescreen“: das statische Startbild ist Absicht (iOS zeigt es, bis die Seite da ist); ein schon installiertes Symbol kann noch die Startbilder von vor dem Logo-Abstand zeigen, bis es neu zum Home-Bildschirm hinzugefügt wird.

## Nachtrag: Startbild kurz, Animation bis die App bereit ist (14. 12. 2026, zweiter)

- **Meldung des Nutzers:** Das statische Startbild steht sehr lange, die Animation danach nur etwa 1 s; man kann nicht lesen, was geladen wird.
- **Ursachen** (aus dem Code, nicht am Gerät gemessen): Der Service Worker holte Seiten network-first und wartete bei schwachem Empfang bis zu 4 s (`NAV_TIMEOUT_MS`); so lange zeigt iOS das Startbild. Die Animation hatte eine feste Dauer (1,7 s) und blendete aus, auch wenn die App noch lud.
- **Wahl des Nutzers** (Karte): „Seite sofort aus Cache + länger“.
- **Umgesetzt:** `service-worker.js` liefert Seiten sofort aus der Start-Seite dieses Stands, nur ohne sie aus dem Netz. `intro.js`: Fläche bleibt, bis alle Schritte gemeldet erledigt sind (`introBooted()` im Layout nach dem Start der Schritte), mindestens 1350 ms plus Ausblenden, jede Zeile mindestens 500 ms, höchstens 4 s; Balken wächst je Schritt. Ausblenden über Klasse `.o`.
- **Abwägung:** Eine neue Version kommt nicht mehr beim ersten Öffnen, sondern wie bisher über das Update (neuer Service Worker, `appUpdate.js` lädt neu, sobald es sicher ist).
- **Geprüft:** Unit (alle), E2E `intro`, `offline-sw` (Seite kommt vom Service Worker, auch wenn der Server 10 s braucht), `csp`, `update`, `heute` und der ganze Chromium-Lauf; lint, check.
- **Am Gerät zu prüfen:** wie lange das Startbild jetzt steht (Kaltstart der Web-App) und ob die Ladezeile lesbar ist. Der erste Start nach dem Update kann noch einmal den alten Weg nehmen.

## Nachtrag: Ladeschritte sichtbar (14. 12. 2026, dritter)

- Rückmeldung des Nutzers nach dem Ausrollen: in der Ladezeile steht nur „Bereit“, nichts zeigt, was gerade geladen wird.
- Ursache: Seit die Startseite aus dem Speicher kommt, sind Anmeldung, Abgleich und Plan am Gerät nach etwa 200 ms erledigt; die Ladezeile blendet erst nach 300 ms ein. Die Prüfung vor dem Merge lief nur mit gedrosseltem Netz, wo die Schritte lange genug dauerten.
- Lösung: Die Zeile zeigt jeden gemeldeten Schritt der Reihe nach (Anmeldung, Abgleich, Plan) ab 450 ms je mindestens 500 ms, unabhängig davon, wie schnell er fertig war; ein noch laufender Schritt bleibt stehen, bis er fertig ist. Jeder Wechsel steigt 300 ms von unten auf (nur transform/opacity), „Bereit“ in Weiß. Schneller Start: etwa 0,45 Anmeldung, 0,95 Abgleich, 1,45 Plan, 1,95 Bereit, ab 2,45 s Ausblenden. Obergrenze bleibt 4 s.
- Geprüft: Unit-Tests (Reihenfolge, Lesedauer, Klassenwechsel, Balken), E2E `intro.spec.js` mit schnellem Start ohne Drosselung zeichnet alle Texte auf (vier Schritte, je ≥ 480 ms Abstand); Bilder eines schnellen Starts am iPhone-12-Format.
- iOS: nur Web-App (Home-Bildschirm); die iPhone-App zeigt die Animation nicht.
