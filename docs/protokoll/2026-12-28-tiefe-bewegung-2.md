# Relief, Raum und Leben (28. 12. 2026)

Auftrag (Lukas, Thread „Mehr Tiefe und Bewegung in Valo“): „Wie können wir noch mehr Tiefe und 3D-Effekt in die App bringen? … über alle Bereiche, alle Seiten, alle Funktionen hinweg. Vielleicht auch mehr Animationen, nicht nur Eingangs- und Scroller-Animationen, sondern auch, wo sich einfach was bewegen kann.“ Vorschau zum Ausprobieren mit 57 Ansichten und 25 Ideen in drei Stufen. Wahl: **Stufe 3 „Lebendig“** ohne „Handy neigen“. Werte und Regeln: `docs/konzepte/animationen.md`, Abschnitt 19.

## Regelbrüche und Revisionen

Vor der Wahl genannt: Bewegung in Einheit, Sheets und Formularen; Reiter wechseln nicht mehr sofort; Kippen beim Scrollen macht Ziele am Rand etwas kleiner als 44 px (gemessen 40 bis 43 px); mehrere Lichter nacheinander; das Umdrehen ersetzt den Kreis vom Tipp-Punkt. Die Liste mit Gründen steht in 19.3.

**Revision gegenüber der Vorschau:** Die zurücktretende Seite kippt nicht zusätzlich um 3°. Auf der langen Übungsliste verbreiterte das Kippen das Layout und schob das Sheet aus dem Bild; Tests in Plan und Einheit scheiterten daran. Sie wird jetzt nur kleiner und rückt nach unten.

## Einträge

| Teil | Änderung |
| --- | --- |
| Tokens | `themes.mjs`: `--edge-*`, `--dial-*`, `--key-*`, `--plate-*`, Schatten; gemischte Farben nur in `relief.css`, weil `tokens.css` ohne `color-mix` bleiben muss (Safari vor 16.2) |
| `relief.css` (neu) | Tasten, Mulden, Satzkacheln, Zifferblatt, Symbole, Kennzahlen |
| `space.js` (neu) | Zurücktreten, Neigen, Umblättern, Rollen, Bewegung nach dem Öffnen; mit `depth.js` nachgeladen |
| `fx.js`, `motion.js`, `depth.js` | Umdrehen, Münze, Körperkarte, Fotofächer; Momente mit `yields`; Kippen beim Scrollen; `fillFrom` entfernt |
| `PlateBar3d.svelte` (neu) | Hantel in 3D im Scheiben-Sheet |
| Komponenten | `BottomSheet`, `Disclosure`, `UndoToast`, `AppBanner`, `Celebrate`, `ExerciseSheet`, `SessionSummary`, `SortList`, `WeekAgenda`, `BodyMap`, Einheit, Fotos, Verlauf, Willkommen |

## Abdeckung

- **Relief** wirkt über gemeinsame Klassen auf jeder Seite. **Bewegung nach dem Öffnen, Kippen und Eingang** auf allen Seiten in `DEPTH_PATHS`, seit dem Zusammenführen mit PR 264 auch auf den elf neuen Seiten der Einstellungen.
- **Angesehen** (390 px): Start, Plan, Verlauf, Körper, Einstellungen, Einheit mit Timer, Satz, Pause, Scheiben, Anleitung und Abschluss, in Studio dunkel, Puls hell, Klar hell und dunkel, Studio hell mit reduzierter Bewegung; nach dem Zusammenführen Start, Körper und fünf Seiten der Einstellungen (Liste, Puls, Darstellung, Körper, Scheiben) in Studio.
- **Nicht angesehen:** echtes iPhone und Safari, Fotofächer mit eigenen Bildern, die Drehung der Körperkarte, die Medaille im laufenden Bild, Willkommen mit allen Schritten.

## Gegenprüfung (unabhängig, ohne Kenntnis des ersten Durchgangs)

Elf Seiten und die Einheit, 360, 390 und 1280 px, Timer in allen sechs Farbwelten. Vier Fehler und fünf sichtbare Schwächen gefunden und behoben, dazu kleinere Punkte. Offen und bewusst so: Kommt bei offenem Sheet eine feste Leiste dazu oder ändert sich die Fenstergröße, springt die Seite sofort gerade; `overflow-x: clip` fehlt vor iOS 16.

## Folgenprüfung

- **Knöpfe:** alle Klassen von Tasten in `web/src` durchgesehen, fehlende ins Relief aufgenommen; Zeilen, Akkordeon-Köpfe, Textknöpfe und gestrichelte Flächen bleiben bewusst flach.
- **Bewegungsregeln:** keine Schleife, Schatten nie animiert, reduziert nur Relief (`motion.test`, `space.test`, `raum.spec`).
- **Größen-Tests:** Tests, die Größen messen, laufen mit reduzierter Bewegung, damit sie die ruhende Größe prüfen.
- **Bilder für heute (`/`):** Übernimmt der Service Worker beim ersten Aufruf erst nach 1,5 s, holte Start die Bilder bisher nicht nach und zeigte auch den Hinweis nicht. Mit dem größeren Start fiel das im Test auf; jetzt läuft das Vorladen, sobald er übernimmt.
- **Speicher:** keine neuen `tl-*`-Schlüssel, Animations-IDs heißen `depth-*`.
- **Budget:** Stile 95 → 98 kB (gemessen 96,1), Skripte 872,3 von 880, Erstaufruf 422,4 von 425.
- **Doku:** `animationen.md` 19 und die revidierten Stellen, `design.md` Kapitel 10, `stack.md`, `struktur-web-lib.md`, `struktur-web-routes.md`, `struktur-tests-und-rest.md`, `konzepte/README.md`, README, CHANGELOG, BACKLOG.
- **iOS:** gleicher Build in WKWebView, nichts Natives nötig, ab dem nächsten TestFlight-Build enthalten. Am Gerät ansehen (Backlog).

## Nachtrag: wackelnde WebKit-Tests nach dem Ausrollen

Nach dem Merge war `einheit-karte.spec.js` „Abschluss N19“ auf `main` rot, im Neustart grün, und in PR 266 (ohne App-Code) wieder rot; `motion.spec.js` „Seitenwechsel gleitet“ brauchte mehrmals einen zweiten Versuch.

- **Gemessen** mit einem vorübergehenden CI-Lauf in WebKit, neuer Stand gegen 3c82fda und einzelne Teile weggelassen. Werte in `animationen.md` 19.2.
- **Ursache:** kein Fehler im Ablauf. Der Runner zeichnet ohne Grafikchip; der Seitenwechsel war dort schon vorher langsam und ist mit Relief und Schatten langsamer. Im ersten Test eines Workers überschreitet er die 5 s, die Playwright einer einzelnen Prüfung gibt.
- **Verworfen:** Neigen der Karte beim Tipp und Unschärfe nur während des Wechsels abschalten (beides ohne messbare Wirkung).
- **Geändert:** `expect.timeout` im Projekt `webkit` 15 s (`playwright.config.js`). Chromium behält 5 s. Aussehen und Bewegungen bleiben wie gewählt.
- **Folgenprüfung:** Die Grenze gilt für alle sechs WebKit-Specs; keine weitere Stelle mit demselben Muster nötig.
- **iOS:** am Gerät nicht gemessen, steht im Backlog.
