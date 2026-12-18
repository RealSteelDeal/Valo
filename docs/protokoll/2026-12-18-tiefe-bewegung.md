# Mehr Tiefe, Eingang und Scrollen (18. 12. 2026)

Auftrag (Lukas, Thread „Mehr Tiefe und Scroll-Animationen gestalten“): der App mehr Tiefe geben, Eingangs- und Scroll-Animationen, erst visuelle Vorschläge. Vorschau als abspielbare Seite (Tiefe 0–3, Eingang 0/A/B/C, Scrollen 0–3, Zeitlupe, reduziert, hell). Wahl: **Tiefe 3 „Glas und Bühne“, Eingang B „Heute zuerst“, Scrollen 3 „Mit dem Finger“**, in Verlauf zusätzlich Zeichnen und Zählen. Geltungsbereich bestätigt: „Einheit, Sheets und Formulare nur mit Tiefe, alles andere mit Tiefe 3, Eingang B und Scrollen 3“, nur Web-App.

## Entscheidungen und Regelbrüche (dem Nutzer vorher genannt)

- Tiefe 1–3 ändern den Studio-Grundsatz `--card-shadow: none` (design.md, revidiert).
- Scrollen 3 koppelt Bewegung an das Scrollen (früher F2 c verworfen; WCAG 2.3.3 AAA). Nur auf Seiten mit Tiefe, nie bei „Bewegung reduzieren“.
- Foto-Parallaxe skaliert eine große Fläche (bis 1,2), sonst entstünde oben eine Lücke.
- Empfehlung war Tiefe 1 + Eingang B + Scrollen 2; Lukas wählte bewusst anders.
- **Revision:** In der Beratung genannt „Blöcke beginnen bei 96 %“. Gebaut ohne Skalieren (nur 24 px tiefer und 40 % Deckkraft), weil verkleinerte Blöcke Knöpfe unter 44 px hätten (`ui.spec.js` misst gerenderte Größen).
- Ausschluss von Einstellungen/Datenschutz/Anmelden war nur eine Handwerksregel (G) und wurde auf Nachfrage zurückgenommen; harte Gründe nur für Einheit (Bedienung mit einer Hand unter Last), Sheets (eigene Bewegung) und Formulare (Eingaben dürfen nicht wandern).

## Abdeckung (Inventar)

Seiten unter `web/src/routes`, **alle zugeordnet**: mit Tiefe, Eingang und Scrollen 11 (`/`, `/plan`, `/plan/uebungen`, `/verlauf`, `/koerper`, `/koerper/fotos`, `/einstellungen`, `/einstellungen/bildnachweise`, `/datenschutz`, `/ueber`, `/ueber/lizenzen`; Anmelden ist `/` ohne Konto); nur Tiefe alle übrigen (Einheit, Abschluss, Nachtragen, Bearbeiten, Routineneditor, Trainingsprofil und andere Formular-Unterseiten, Aktivität, Registrieren, Willkommen (Formular in Schritten), Sicherheit, Fehlerseite) sowie alle Sheets; `/einheiten` leitet nur weiter. Auf den 11 Seiten bewegen sich nur Blöcke ohne Eingabefelder (Anmeldeformular, Eintragen auf Körper, Felder in Einstellungen stehen still). Themes **6 von 6** (Studio, Puls, Klar × hell/dunkel) mit Schatten, Verlauf, Licht, Glas, Bühne.

## Einträge

| Eintrag | Änderung | Folgenprüfung |
| --- | --- | --- |
| Tokens | `SHADOW` je Theme/Modus: `--card-shadow`, `--card-sheen`, `--page-light`, `--hero-shadow`, `--stage-opacity`; Studio dunkel `--btn-shadow` als Lichtkante; Studio/Klar `--tabbar-bg: var(--glass)`, Blur 20 px | `npm run tokens`, `themeColor.test` (Kontraste unverändert: Verlauf ≤ 4,5 % Weiß, Glas = bestehendes `--glass` 0,9) |
| `app.css` | Licht am `body`, Verlauf auf Karten/Akkordeons/Kennzahlen, Schatten der Heute-Karte, `.tl-stage`, Milchglas der Mini-Leiste | kein Hex (`oklch(0 0 0)` in der Maske), `bausteine.test` |
| `TabBar.svelte` | `saturate(1.6)` im Blur | Desktop-Navigation bleibt fest |
| `depth.js` (neu) | Geltungsbereich, Eingang B, Scrollen 3, Parallaxe, Kopf, Bühne, Zeichnen/Zählen in Verlauf (auch beim Aufklappen) | `depth.test.js`, `depth.spec.js`; Animations-IDs `depth-*` (nicht `tl-*`, sonst hält `storageInfo.test` sie für Speicher) |
| Layout | `attachDepth` in `afterNavigate` (nachgeladen per `import()`, nicht im Erstaufruf: nach Merge mit main 396,1 von 400 kB), Abbau beim Seitenwechsel | `motion.spec`, `ersterblick`, `ui.spec` |
| Stockfotos (PR 187, offen) | Bühne und Parallaxe greifen über `.hero-photo img`, `.tl-hero img`, `.login-photo`: ohne Foto passiert nichts | nach dem Merge von PR 187 einmal ansehen |
| Countdown-Thread | `motion.js` unverändert; keine Überschneidung mit Funken/Konfetti | – |

## Gegenprüfung (unabhängig, 18. 12.)

Funde und Umgang: (1) Blöcke am Seitenende blieben blass → Steigstrecke je Block bis zur größten Scrollstelle (`riseFor`), Unterkante über der Tab-Leiste; (2) Akkordeon auf/zu maß nicht neu → `ResizeObserver` auf `main`; (3) Hochzählen konnte eine alte Zahl zurückschreiben, wenn Svelte inzwischen neu setzte → bricht dann ab; (4) Willkommen und Formulare bewegten sich → Willkommen raus, Blöcke mit Feldern stehen still; (5) Fokus/Anker auf verschobenem Block → `:focus-within`/`:target` ganz da; (6) weggeblendeter Kopf blieb antippbar → `pointer-events: none` (fokussierbar bleibt er, `visibility` hätte das h1 für „sichtbar“-Prüfungen versteckt); (8) Warten aufs Laden lief nach dem Seitenwechsel weiter → abgebrochen, Abbau setzt Stile zurück; Linie zeichnete doppelt → eigene Animation vorher beendet; `resize` misst nur verzögert (Adressleiste in Safari). Offen: (7) Kontrast der Tab-Beschriftung auf Milchglas über Foto/Band nur über das bestehende `--glass` (0,9) abgesichert, nicht am Gerät gemessen; Zwischenwerte beim Hochzählen liest ein Screenreader evtl. mit (700 ms).

## Folgenprüfung

- **Bewegungsregeln:** nur `transform`/`opacity`/`stroke-dashoffset`, Eingang `backwards`, keine Schleife; reduziert keine Bewegung (Tiefe, Glas und stille Bühne bleiben) – `motion.test`, `depth.spec`.
- **Touch-Ziele:** keine Skalierung von Blöcken; auch der Eingang verkleinert nichts (Heute-Karte steigt 16 px, Hauptaktion federt 8 px), sonst misst `ersterblick.spec` die Hauptaktion mitten im Eingang unter 48 px.
- **Erster Blick:** Eingang nur beim ersten Öffnen nach dem Start, nach der Startanimation; lädt eine Seite länger als 0,9 s, kein Eingang.
- **Speicher:** keine neuen `tl-*`-Schlüssel (Besuche nur im Speicher der Sitzung).
- **Doku:** `stack.md`, `struktur-web-lib.md`, `struktur-tests-und-rest.md`, `animationen.md` 17 und 14.2, `design.md` (Revision `--card-shadow`), CHANGELOG, BACKLOG.
- iOS: gleicher Build in WKWebView; `backdrop-filter` mit `-webkit-`, Scroll-Ereignisse und Web Animations laufen dort; nichts Natives geändert (Auftrag „nur WebApp“). Am Gerät in der iOS-Phase prüfen (Backlog).

## Nachtrag (18. 12., Wahl Lukas)

Auf Frage nach Formular-Unterseiten gewählt: **Trainingsprofil und Sicherheit** bekommen Eingang und Scrollen (meist gelesen; Blöcke mit Feldern stehen weiter still, `depth.spec` prüft das). Alle übrigen Formular-Unterseiten bleiben bei Tiefe. Damit 13 Seiten mit Bewegung.
