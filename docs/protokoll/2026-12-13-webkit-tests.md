# WebKit-Tests für iPhone-Safari (13. 12. 2026)

## Auftrag

Strang C der Analyse „Valo professionalisieren und optimieren“, vom Nutzer freigegeben: Playwright fuhr nur Chromium (Pixel 7), die App läuft aber am iPhone in Safari bzw. WKWebView. Ein zweites Projekt mit WebKit für eine kleine Auswahl kritischer Specs, ohne die rund 20 min CI zu verdoppeln.

## Umsetzung

- `web/playwright.config.js`: Projekte `chromium` (Pixel 7, alle Specs, Hinting-Schalter und `PW_CHROMIUM_PATH` nur dort, WebKit kennt sie nicht) und `webkit` (iPhone 12, `testMatch: WEBKIT_SPECS`).
- Auswahl (52 von 666 Tests): `session`, `einheit-karte`, `motion-einheit` (Einheit), `offline-sw` (Service Worker, Offline-Start), `sheets` (Bottom-Sheets, Lage, Hauptaktion), `motion` (Seitenwechsel, View Transitions, reduzierte Bewegung).
- `motion.spec.js`: Der Test „E4 b … F5 b“ erzwingt `:active` über die DevTools-Schnittstelle von Chromium (CDP) und wird in WebKit übersprungen.
- CI (`image.yml`): installiert `chromium webkit`; `npm run test:e2e` fährt beide Projekte.

## Prüfung

- Chromium: die sechs Specs lokal grün.
- WebKit: lässt sich in der Cloud-Sitzung nicht laden (Download-Hosts gesperrt), daher nur in der CI geprüft; Ergebnis siehe PR.

## Grenzen

Playwright-WebKit unter Linux ist nicht Safari am iPhone: gleiche Engine, aber ohne iOS-Eigenheiten wie die Tastatur, Safe Areas am Gerät oder `standalone`. Am Gerät zu Prüfendes (HANDOFF 2) bleibt bestehen.

iOS: keine Änderung an der App; WebKit-Tests decken den Kern der WKWebView mit ab.
