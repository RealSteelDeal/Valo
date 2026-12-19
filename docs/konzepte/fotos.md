# Fotos von Menschen beim Training (Stand 18. 12. 2026)

> Festlegung des Nutzers (Lukas, 18. 12. 2026): Valo zeigt Stockfotos von echten Menschen (Frauen und Männern) beim Training, damit die App lebendiger wirkt, **überall dort, wo genug Platz ist**. Das ergänzt die Bildsprache aus Signalorange, Versalschrift und Strichzeichnungen; es ersetzt keine Übungsbilder. Maßgeblich sind Code und `CLAUDE.md`. Protokoll: [`docs/protokoll/2026-12-18-stockfotos.md`](../protokoll/2026-12-18-stockfotos.md).

**Revision:** Das Designkonzept (`design.md` 3.2) hielt bis dahin „keine Fotos“ fest, die Energie sollte allein aus Schrift, Farbe und Form kommen. Lukas hat das am 18. 12. 2026 geändert (Grund: die App wirkte ihm zu leblos). Die Regel „Übungsbilder nur als Strichzeichnung, keine Fotos oder Videos realer Personen“ (`medien.md`, `CLAUDE.md`) bleibt für die **Anleitung** (Übungsseite, bis 18. 12. 2026 „Übungshilfe“) bestehen: Dort zeigt ein Bild die Ausführung, und dafür sind geprüfte Zeichnungen besser als Fotos.

## Grundsatz

1. **Wo Platz ist, ein Foto.** Neue Bildschirme und Umbauten prüfen, ob ein Foto von Menschen beim Training passt. Platz heißt: Die Hauptaktion bleibt im ersten Blick ganz sichtbar (Ebene 1, Regel 2), höchstens 3 Karten im ersten Blick (Regel 3), keine Liste und kein Formular wird dadurch länger, als der Inhalt verlangt.
2. **Nicht, wo gearbeitet wird.** Keine Fotos in der laufenden Einheit (Satzraster, Timer, Pausen), in Sheets, in Formularen mit vielen Feldern (Anmelden mit zwei Feldern ist erlaubt; dort weicht das Foto, sobald ein Hinweis „Sitzung abgelaufen“ oder „Konto gelöscht“ steht), in Einstellungen und auf Rechtsseiten. Dort zählt jeder Pixel für die Bedienung mit einer Hand.
3. **Stimmung, keine Information.** Ein Foto sagt nichts, was nicht auch als Text dasteht: `alt=""`, kein Text im Bild, keine Bildunterschrift; der Nachweis steht auf der Seite „Bildnachweise“.
4. **Passend zur Person.** Wo die App das Geschlecht aus dem Körperprofil kennt, zeigt sie Fotos von Frauen bzw. Männern; ohne Angabe gemischt oder abwechselnd (G).
5. **Passend zum Inhalt.** Kraft zeigt Hanteln, Langhantel, Liegestütz; Ausdauer zeigt Laufband, Rad, Rudergerät, Laufen draußen. Gut erkennbar auch klein.
6. **Echte Menschen, kein Glanz.** Studio-Alltag statt Werbeposen; keine Fotos, die vor allem Körperteile in Szene setzen; Frauen und Männer gleich oft; keine KI-generierten Bilder.

## Stellen (gebaut 18. 12. 2026)

| Stelle | Foto | Wechsel |
|---|---|---|
| Anmelden (`/`, abgemeldet) | über dem Formular, 780 × 420, Mann und Frau | fest |
| Willkommen (Onboarding, erster Schritt) | über dem Titel, 780 × 420 | fest |
| Start, Heute-Karte (geplante Einheit) | Studio: Hintergrund, nach unten in die Kartenfläche verlaufend; Puls und Klar: Streifen oben (132 px), weil die Karte dort hell ist | je Art (Kraft, Ausdauer) und Geschlecht ein Pool aus 4 Fotos, jede Woche (Mo–So) das nächste |
| Plan, Routinen-Liste | 56 × 56 statt des Symbols der Art | fest je Art und Geschlecht |
| Verlauf ohne Einheit | statt des Symbols im Leerzustand | fest |
| Einheit, Schritt 1 (seit 19. 12. 2026, E1) | Streifen 112 px über der ersten Karte mit „Los geht's · Schritt 1 von n“ und dem Ablauf (`PhotoBackdrop`); ab Schritt 2 und in der Vorschau nicht; entfällt, wenn er die Hauptaktion des Schritts unter die Schrittleiste schieben würde (bei 390 × 844 z. B. am Aufwärm-Schritt mit „Start“); dann liegt das Foto stattdessen hinter der Kopfzeile (Name, Zeit, Fortschritt) mit Verlauf zur Hintergrundfarbe (Lukas 19. 12. 2026, „Foto hinter der Kopfzeile“) | je Art wie die Heute-Karte |
| Zusammenfassung nach dem Speichern (seit 19. 12. 2026, F1) | hinter Häkchen und Titel, 340 px, nach unten in den Hintergrund verlaufend (`PhotoBackdrop`) | je Art wie die Heute-Karte |

Revision 19. 12. 2026 (Lukas, Skizzen E1/F1 in den Projektdateien `abschluss-2026-12-19/`): Schritt 1 der Einheit und die Zusammenfassung bekommen ein Foto, obwohl Grundsatz 2 die laufende Einheit ausschließt; Satzraster, Timer, Pausen und der Abschluss-Bogen bleiben ohne. Nicht gebaut, bewusst: „Als Nächstes“ am Ruhetag (Karte mit Übungsliste, kein Platz ohne Scrollen), Körper, Einstellungen, Sheets.

## Quelle und Lizenz

- **Unsplash**, nur Fotos unter der Unsplash-Lizenz (https://unsplash.com/license, geprüft 18. 12. 2026): Nutzung frei, auch gewerblich, Nennung nicht Pflicht; verboten nur, Fotos zu einem ähnlichen oder konkurrierenden Dienst zusammenzustellen. Keine „Unsplash+“-Fotos (eigene, kostenpflichtige Lizenz), keine Fotos von KI-Konten.
- Model-Releases nennt die Lizenzseite nicht (unbelegt, ob die gezeigten Personen eingewilligt haben). Deshalb: keine Fotos, die Personen in ein schlechtes Licht rücken, keine Verwendung als Werbung mit einer erkennbaren Person.
- Valo nennt trotzdem jede Fotografin und jeden Fotografen: Seite „Bildnachweise“, Abschnitt „Fotos“ (Anker `#fotos`), und `web/static/fotos/LICENSES.md`.
- Pexels kam nicht in Frage (Abruf aus der Cloud-Sitzung gesperrt, 403), Pixabay und Wikimedia sind im Netz der Sitzung gesperrt.

## Technik

- Erzeugung: `web/scripts/stockphotos.mjs` liest `web/scripts/stockphotos/selection.json` (Schlüssel, Unsplash-ID, Fotograf, Seite, Titel, Größe, Bildausschnitt) und lädt jedes Foto von `images.unsplash.com` zugeschnitten als WebP (Heute-Karte 720 × 640, breit 780 × 420, Routine 192 × 192). Es schreibt `web/static/fotos/<key>.webp`, `LICENSES.md` und `web/src/lib/stockPhotos.data.js` (Pfad mit Prüfsumme `?v=`, Maße; klein, weil er im Erstaufruf steckt) und `web/src/lib/stockPhotos.credits.js` (Nachweis; nur Bildnachweise) und `web/scripts/stockphotos/checksums.json` (Prüfsumme, Größe; nur Tests). Nie von Hand ändern.
- Auswahl zur Laufzeit: `web/src/lib/stockPhotos.js` – `heroPhoto(kind, sex, now)` (Pool `hero_<art>_<f|m>_<n>`, `weekIndex` ab Montag), `routinePhoto(kind, sex)` (`routine_<art>_<f|m|x>`), `placePhoto(key)`.
- Laden: Dateien liegen im Build und im Bundle der iPhone-App, keine Anfrage an fremde Server (CSP unverändert). Der Service Worker lädt `/fotos/` wie `/media/` erst beim ersten Ansehen in den Cache `media` (`isMediaPath`), nicht vorab. Alle Fotos zusammen rund 1,1 MB, einzeln 5–110 kB; je Bildschirm höchstens eines der großen.
- Größe auf der Seite: `width`/`height` am `<img>` (kein Springen beim Laden), `decoding="async"`, in Listen `loading="lazy"`, Fläche `--muted` bis zum Laden.
- Lesbarkeit (Studio): Verlauf aus `--card` über dem Foto (ab 40 % der Kartenhöhe 82 %, ab 55 % 94 %, ab 75 % deckend); Text, Symbol und Knöpfe stehen auf der ruhigen Fläche.
- Tests: `tests/unit/stockPhotos.test.js` (Dateien, Prüfsummen, Nachweise, Pools, Wochenwechsel, Service Worker), `tests/e2e/stockfotos.spec.js` (Stellen, `alt=""`, Starten ganz sichtbar, Bildnachweise).

**iOS:** gleicher Build in WKWebView, Fotos liegen im Bundle; WebP kann WebKit seit iOS 14. Kein natives Gegenstück nötig.

## Neue Fotos

Kandidaten über die Suchseiten von Unsplash finden (in der Cloud-Sitzung über WebFetch der Suchseite, die Bilder direkt von `images.unsplash.com`), als Skizze auf den echten Seiten zeigen, nach Freigabe in `selection.json` eintragen und `node scripts/stockphotos.mjs` laufen lassen. Jedes Foto vorher ansehen: Person gut erkennbar beim Training, Art eindeutig, kein Logo im Mittelpunkt, kein Text im Bild.

## Datenschutz der Fotoauswahl

Das Geschlecht steht im Körperprofil, einer verschlüsselten Gesundheitsangabe. Damit die Anfrage `/fotos/hero_kraft_f_2.webp` es dem Server nicht verrät, lädt die App zu jedem Foto der Heute-Karte und des Plans dasselbe Foto für die anderen Geschlechter mit (`loadSiblings` in `stockPhotos.js`, Test `stockPhotos.test.js`). Der Service Worker hält alle danach im Medien-Cache. Ohne Angabe wechselt die Heute-Karte jede Woche zwischen Frau und Mann; das Foto innerhalb eines Pools wechselt dann jede zweite Woche, damit alle vier vorkommen. Das Anmeldefoto lädt ein Skript in `app.html` abgemeldet auf `/` vorab, sonst wird es spät zum größten Element (Lighthouse LCP); `stockphotos.mjs` hält die Adresse dort aktuell. Fehlt eine Datei unter `/fotos/` (alter Stand), antwortet der Server mit 404 statt der App-Seite (`noFallback` in `backend/static`). Im Plan nennt die Unterzeile die Art („Kraft · ca. 45 min · …“), weil das Foto das Art-Icon ersetzt.

