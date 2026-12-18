# Stockfotos von Menschen (18. 12. 2026)

Auftrag (Lukas, 18. 12. 2026): „ein paar Stockfotos generell in die App einbauen von Männern und Frauen, damit das lebendiger wirkt“. Erst Stellen und Fotos als Bilder zeigen (Skizzen in den Projektdateien `stockfotos-2026-12-18/`), dann bauen. Wahl: **1, 2, 3a/3c, 4 und 5**; Heute-Karte und Plan je Art (Kraft, Ausdauer) und Geschlecht eigene Bilder, die Heute-Karte jede Woche ein anderes, der Plan immer dasselbe, gut erkennbare Foto je Routinen-Typ. Zweiter Auftrag: die Festlegung überall vermerken („Stockfotos von echten Menschen beim Training, sofern genug Platz ist“).

Konflikt, vor dem Bau benannt: Das Designkonzept (3.2) und `CLAUDE.md` erlaubten nur Strichzeichnungen und „keine Fotos“; die Festlegung ist eine Revision (Grund: Wunsch nach mehr Leben). Die Übungshilfe bleibt bei Strichzeichnungen.

## Inventar und Abdeckung

**23 von 23 Seiten** (`web/src/routes/**/+page.svelte`) gegen die Regel „genug Platz“ (Hauptaktion bleibt im ersten Blick, nicht in Einheit, Sheets, Formularen, Einstellungen, Rechtsseiten) geprüft:

| Seite | Ergebnis |
| --- | --- |
| `/` Anmelden | Foto unter der Wortmarke (1) |
| `/` Start, Heute-Karte | Foto je Art und Geschlecht, wöchentlich (3a/3c) |
| `/willkommen` | Foto nur im ersten Schritt (2) |
| `/verlauf` ohne Einheit | Leerzustand mit Foto (4) |
| `/plan` | festes Foto je Routine (5) |
| `/einstellungen/bildnachweise` | Nachweis, kein Foto (Rechtsseite) |
| `/einheit`, `/einheiten/bearbeiten`, `/plan/routine`, `/plan/aktualisieren`, `/plan/uebungen`, `/koerper/aktivitaet`, `/registrieren`, `/einwilligung` | kein Foto: Einheit bzw. Formular |
| `/einstellungen`, `/einstellungen/training`, `/einstellungen/sicherheit` | kein Foto: Einstellungen |
| `/datenschutz`, `/ueber`, `/ueber/lizenzen` | kein Foto: Rechts- und Infoseiten |
| `/koerper`, `/koerper/fotos`, `/auswertung` (Weiterleitung), `/einheiten` (Weiterleitung) | kein Foto: Körper hat eigene Fortschrittsfotos bzw. kein freier Platz im ersten Blick; Weiterleitungen ohne Inhalt |

Nicht geprüft: Abschluss der Einheit (läuft im Animations-Thread), iPhone-App am Gerät.

## Gebaut

- 25 Bilddateien aus 19 Fotos von Unsplash (Routinenfotos sind eigene Zuschnitte von Heute-Fotos) (Unsplash-Lizenz, kein Unsplash+, keine KI-Bilder), geladen über `web/scripts/stockphotos.mjs` aus `scripts/stockphotos/selection.json` als WebP nach `web/static/fotos/` (zusammen ca. 1,1 MB, je Datei unter 120 kB); `LICENSES.md` und `stockPhotos.data.js` (nur Pfad und Maße, steckt im Erstaufruf) und `stockPhotos.credits.js` (Nachweis) erzeugt.
- `stockPhotos.js`: `heroPhoto` (Pool je Art und Geschlecht, vier Fotos, Wochenindex ab Montag; ohne Geschlecht im Profil wechselt es wöchentlich zwischen Frau und Mann), `routinePhoto` (fest), `placePhoto`.
- Heute-Karte: in Studio Foto als Hintergrund mit Verlauf in `--card`, Inhalt ab 132 px; in Puls/Klar ist die Karte hell, dort steht das Foto als 132 px hoher Streifen oben (sonst Text auf Foto ohne Kontrast). Hauptaktion „Starten“ bleibt ganz sichtbar (Test).
- Service Worker: `/fotos/` wie `/media/` erst beim Ansehen in den Medien-Cache; Datenschutzseite nennt das.
- Bildnachweise: Abschnitt `#fotos` mit Lizenz und je Foto Fotograf und Link.

## Folgenprüfung

- Regel vermerkt in `CLAUDE.md` („Fotos von Menschen“, Übungsbilder abgegrenzt), `docs/konzepte/fotos.md` (neu), `design.md` (Themes, 3.2 Karten und Energie als Revision, Login, Onboarding, Start, Verlauf, Plan), `medien.md` (Abgrenzung), `konzepte/README.md`, `einfach-onboarding.md` (Regel 7), `pruefkatalog.md` (D7), `referenz/stack.md`, `struktur-web-lib.md`, `struktur-web-routes.md`, `struktur-tests-und-rest.md`, `HANDOFF.md`, README (Stand), Changelog, Backlog.
- Suche nach „keine Fotos“, „Fotos realer“, „ohne Fotos“, „kein Foto“ in allen `*.md`: übrig sind nur Fortschrittsfotos (Körper) und die Übungshilfe, beide richtig; keine weiteren Fundstellen.
- Gesundheitsdaten: das Geschlecht aus dem Körperprofil wählt das Foto nur lokal; keine externe Anfrage, Fotos liegen im eigenen Build (CSP unverändert `img-src 'self'`).
- Lighthouse-Gewicht `/`: das Anmeldefoto kostet ca. 36 kB; Grenze 1,45 MB.

iOS: ohne Besonderheit; Fotos liegen im Build und laden in WKWebView lokal (`capacitor://localhost/fotos/…`).

## Gegenprüfung

Unabhängiger Durchgang (Subagent ohne Kenntnis dieses Protokolls), 8 Funde, alle bearbeitet:

| Fund | Stufe | Erledigt |
| --- | --- | --- |
| Dateiname der Fotos verrät dem Server das Geschlecht aus dem verschlüsselten Profil | P1 | `loadSiblings` lädt dasselbe Foto der anderen Geschlechter mit (Heute-Karte, Plan), Test |
| Ohne Geschlecht nur die Hälfte jedes Pools sichtbar (Woche gerade/ungerade) | P2 | Index wechselt jede zweite Woche, Test über 8 Wochen |
| Fehlendes Foto liefert index.html mit 200 | P2 | `fotos` in `noFallback`, Go-Test |
| Plan zeigt die Art der Routine nicht mehr (Icon ersetzt) | P2 | Unterzeile beginnt mit „Kraft“ bzw. „Ausdauer“ |
| Anmeldefoto wird spät gefunden (LCP) | P3 | `fetchpriority="high"` |
| Anmelden ist ein Formular, Regel sagte „nie in Formularen“ | P3 | einheitlich „Formulare mit vielen Feldern“, Anmelden als erlaubter Fall; Foto weicht bei Hinweisen |
| „Fotos“ doppelt belegt (Fortschrittsfotos) | P3 | Abschnitt heißt „Fotos beim Training“ |
| Link auf `/fotos/LICENSES.md` fehlte | P3 | ergänzt; Marken-Logos der drei Fotos von „Intenza Fitness“ angesehen, im Zuschnitt kein Markenlogo, nur Modellnummern am Gerät („450i2“, „550UBe“; Sichtprüfung 18. 12.) |

## Tests

- `npm run lint`, `npm run check`: ohne Befund. Unit: 1566 bestanden (davon 7 in `stockPhotos.test.js`). Go: `./static` bestanden.
- E2E Chromium, voller Lauf: 740 von 744 bestanden; die 4 Fehler (Doppeltreffer `ul.sources` in `medien.spec`, zu kleiner Textlink „Fotos“ in `ui.spec` ×2, Heute-Foto übernahm das Geschlecht erst nach Neuladen) sind behoben. Danach 191 Tests der betroffenen Specs (medien, stockfotos, ui, desktop, ersterblick, heute, konto, plancheck, routine, wochenplan, zustaende, startsheet, typografie, csp) bestanden; `heute.spec.js:403` scheiterte einmal unter Last und lief einzeln durch.
- Bundle-Budget: Erstaufruf 394,6 von 395 kB (zuerst 396,7; deshalb Nachweise in `stockPhotos.credits.js` ausgelagert). Nach dem Zusammenführen mit #186 395,5; deshalb lädt die Startseite `stockPhotos.js` erst nach dem ersten Rendern (`import()`), die Heute-Karte hält den Platz für das Foto frei (kein Springen): 394,5 von 395 kB. Knapp: beim nächsten Paket beachten.
- Fund beim Testen: Die Startseite übernahm das Geschlecht nach dem Anmelden erst beim Neuladen. Jetzt liest `authStore.onChange` es neu, und `profileField.on` nimmt den gemeldeten Wert.
- CI (Lighthouse, `/` abgemeldet): Das Anmeldefoto wurde das größte Element und lud erst nach dem JavaScript; LCP 6,4 s statt höchstens 3,5 s, Leistung 0,69. Jetzt lädt ein kleines Skript in `app.html` es nur abgemeldet auf `/` vorab (`preload`, `fetchpriority=high`); lokal LCP 6,4 → 2,5 s, Leistung 0,64 → 0,88 (je ein Lauf, gleicher Rechner). `stockphotos.mjs` zieht die Adresse in `app.html` nach, ein Test vergleicht.
- CI nach dem Nachladen: Das Anmeldefoto kam mit dem nachgeladenen Modul zu spät (LCP 6,5 s) und schob den Inhalt nach unten (CLS 0,21). Jetzt steht es in einem eigenen kleinen Modul `stockPhotos.login.js` und ist sofort da; lokal drei Läufe: Leistung 0,84–0,87, LCP 2,5 s, CLS 0. Erstaufruf 394,6 von 395 kB (nach #188/#189: 394,9).
- Zusammengeführt mit #190, #193–#195 (Tiefe 3): Die Bühne und die Parallaxe aus `depth.js` greifen jetzt auf das Foto der Heute-Karte; Sichtprüfung 390 × 844 in Studio dunkel und hell sowie Puls hell in Ordnung (unscharfes Foto hinter dem Kopf, „Starten“ ganz sichtbar). Skripte gesamt lagen danach 0,1 kB über 800; die Prüfsummen stehen deshalb in `scripts/stockphotos/checksums.json` (nur Tests): 798,8 von 800 kB, Erstaufruf 396,9 von 400 kB.
