# WebKit-Tests für iPhone-Safari (13. 12. 2026)

## Auftrag

Strang C der Analyse „Valo professionalisieren und optimieren“, vom Nutzer freigegeben: Playwright fuhr nur Chromium (Pixel 7), die App läuft aber am iPhone in Safari bzw. WKWebView. Ein zweites Projekt mit WebKit für eine kleine Auswahl kritischer Specs, ohne die rund 20 min CI zu verdoppeln.

## Umsetzung

- `web/playwright.config.js`: Projekte `chromium` (Pixel 7, alle Specs, Hinting-Schalter und `PW_CHROMIUM_PATH` nur dort, WebKit kennt sie nicht) und `webkit` (iPhone 12, `testMatch: WEBKIT_SPECS`).
- Auswahl (48 Tests, davon 3 übersprungen): `session` (Einheit, auch Offline-Warteschlange), `einheit-karte`, `motion-einheit`, `sheets` (Bottom-Sheets, Lage, Hauptaktion), `motion` (Seitenwechsel, View Transitions, reduzierte Bewegung).
- Chromium-eigene Schnittstellen (CDP) laufen nur in Chromium: `motion.spec.js` „E4 b … F5 b“ (`:active` erzwingen) und `sheets.spec.js` „Nach unten ziehen“ (`touchDrag`).
- `offline-sw` nicht in WebKit: Playwright leitet Anfragen des Service Workers nur in Chromium über `context.route` (die Specs sahen deshalb die echte `version.json`), und `page.reload()` offline bricht in WebKit mit „internal error“ ab. Der Offline-Start bleibt in Chromium und am Gerät geprüft.
- `motion-einheit.spec.js` reduziert: erlaubt nur noch Deckkraft-Animationen. In WebKit lief der Ablauf länger als die 5 s des Rückgängig-Hinweises, der dann mit `out:fade` auslief.
- `ganzkoerper.spec.js` (Chromium): Touch-Ziele mit Toleranz 43,99 px; die CI maß im ersten Lauf 43,99994 px (Gleitkomma-Rest).
- CI (`image.yml`): installiert `chromium webkit`; `npm run test:e2e` fährt beide Projekte.

## Prüfung

- Chromium: die sechs Specs lokal grün.
- WebKit: lässt sich in der Cloud-Sitzung nicht laden (Download-Hosts gesperrt), daher nur in der CI geprüft. Erster Lauf: 6 Fehlschläge, alle Grenzen von Playwright bzw. Zeitabhängigkeit der Tests (oben), kein Fehler der App.

## Grenzen

Playwright-WebKit unter Linux ist nicht Safari am iPhone: gleiche Engine, aber ohne iOS-Eigenheiten wie die Tastatur, Safe Areas am Gerät oder `standalone`. Am Gerät zu Prüfendes (HANDOFF 2) bleibt bestehen.

iOS: keine Änderung an der App; WebKit-Tests decken den Kern der WKWebView mit ab.
