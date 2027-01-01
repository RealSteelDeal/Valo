# Fotos von Menschen beim Training (Stand 28. 12. 2026)

> Festlegung des Nutzers (Lukas, 18. 12. 2026): Valo zeigt Stockfotos von echten Menschen (Frauen und Männern) beim Training, damit die App lebendiger wirkt, **überall dort, wo genug Platz ist**. Das ergänzt die Bildsprache aus Signalorange, Versalschrift und Strichzeichnungen; es ersetzt keine Übungsbilder. Maßgeblich sind Code und `CLAUDE.md`. Protokoll: [`docs/protokoll/2026-12-18-stockfotos.md`](../protokoll/2026-12-18-stockfotos.md).

**Revision:** Das Designkonzept (`design.md` 3.2) hielt bis dahin „keine Fotos“ fest, die Energie sollte allein aus Schrift, Farbe und Form kommen. Lukas hat das am 18. 12. 2026 geändert (Grund: die App wirkte ihm zu leblos). Die Regel „Übungsbilder nur als Strichzeichnung, keine Fotos oder Videos realer Personen“ (`medien.md`, `CLAUDE.md`) bleibt für die **Anleitung** (Übungsseite, bis 18. 12. 2026 „Übungshilfe“) bestehen: Dort zeigt ein Bild die Ausführung, und dafür sind geprüfte Zeichnungen besser als Fotos.

## Grundsatz

1. **Wo Platz ist, ein Foto.** Neue Bildschirme und Umbauten prüfen, ob ein Foto von Menschen beim Training passt. Platz heißt: Die Hauptaktion bleibt im ersten Blick ganz sichtbar (Ebene 1, Regel 2), höchstens 3 Karten im ersten Blick (Regel 3), keine Liste und kein Formular wird dadurch länger, als der Inhalt verlangt.
2. **Nicht, wo gearbeitet wird.** Keine Fotos in der laufenden Einheit (Satzraster, Timer, Pausen), in Sheets, in Formularen mit vielen Feldern (Anmelden mit zwei Feldern ist erlaubt; dort weicht das Foto, sobald ein Hinweis „Sitzung abgelaufen“ oder „Konto gelöscht“ steht), in Einstellungen und auf Rechtsseiten. Dort zählt jeder Pixel für die Bedienung mit einer Hand.
3. **Stimmung, keine Information.** Ein Foto sagt nichts, was nicht auch als Text dasteht: `alt=""`, kein Text im Bild, keine Bildunterschrift; der Nachweis steht auf der Seite „Bildnachweise“.
4. **Passend zur Person.** Wo die App das Geschlecht aus dem Körperprofil kennt, zeigt sie Fotos von Frauen bzw. Männern; ohne Angabe gemischt oder abwechselnd (G).
5. **Passend zum Inhalt.** In der Pause ruht sich jemand aus (Revision 30. 12. 2026, Lukas: einzige Ausnahme von „beim Training“). Kraft zeigt Hanteln, Langhantel, Liegestütz; Ausdauer zeigt Laufband, Rad, Rudergerät, Laufen draußen. Gut erkennbar auch klein.
6. **Echte Menschen, kein Glanz.** Studio-Alltag statt Werbeposen; keine Fotos, die vor allem Körperteile in Szene setzen; Frauen und Männer gleich oft; keine KI-generierten Bilder.

## Stellen (gebaut 18. 12. 2026)

| Stelle | Foto | Wechsel |
|---|---|---|
| Anmelden (`/`, abgemeldet) | über dem Formular, 780 × 420, Mann und Frau | fest |
| Willkommen (Onboarding, erster Schritt) | über dem Titel, 780 × 420 | fest |
| Start, Heute-Karte (geplante Einheit) | Studio: Hintergrund, nach unten in die Kartenfläche verlaufend; Puls und Klar: Streifen oben (132 px), weil die Karte dort hell ist | je Art (Kraft, Ausdauer) und Geschlecht ein Pool aus mindestens 10 Fotos (Stand 28. 12. 2026: Kraft 13 Frau / 11 Mann, Ausdauer 17 / 13), nach jeder gespeicherten Einheit das nächste (bis 19. 12. 2026 jede Woche); Ausdauer passend zum geplanten Gerät |
| Start, Pausen-Karte (seit 30. 12. 2026, Lukas, Variante A) | Mensch beim Ausruhen statt beim Training; Studio: oben 220 px, in die Kartenfläche verlaufend; Puls und Klar: Streifen oben (132 px) | `pause_f` / `pause_m`, fest je Geschlecht, ohne Angabe nach Zähler; beide Adressen gehen immer mit (`pauseSrcs`). Nie nach dem Grund der Pause: Die Anfrage würde sonst z. B. „krank“ verraten |
| Plan, Routinen-Liste | 56 × 56 statt des Symbols der Art | fest je Art und Geschlecht |
| Verlauf ohne Einheit | statt des Symbols im Leerzustand | fest |
| Verlauf ▸ Einheiten ohne Einheit (seit 29. 12. 2026, Lukas) | statt des Symbols im Leerzustand | fest, dasselbe Krafttraining-Foto wie „Willkommen“ |
| Einheit, Schritt 1 (seit 19. 12. 2026, E1) | Streifen 112 px über der ersten Karte mit „Los geht's · Schritt 1 von n“ und dem Ablauf (`PhotoBackdrop`); ab Schritt 2 und in der Vorschau nicht; entfällt, wenn der Schritt darunter nicht ganz über der Schrittleiste Platz hat (seit 29. 12. 2026, vorher zählte nur die Hauptaktion; bei 390 × 844 z. B. am Aufwärm-Schritt und wenn die Einheit mit Kraft beginnt); dann liegt das Foto stattdessen hinter der Kopfzeile (Name, Zeit, Fortschritt) mit Verlauf zur Hintergrundfarbe (Lukas 19. 12. 2026, „Foto hinter der Kopfzeile“) | dasselbe Foto wie die Heute-Karte vor dem Start |
| Zusammenfassung nach dem Speichern (seit 19. 12. 2026, F1) | hinter Häkchen und Titel, 340 px, nach unten in den Hintergrund verlaufend (`PhotoBackdrop`) | dasselbe Foto wie beim Start der Einheit, Ausdauer passend zum tatsächlich genutzten Gerät |
| Intervall-Timer, Einstellen (seit 1. 1. 2027) | Streifen über den drei Zeilen (`PhotoBackdrop`, Ausdauer); läuft der Timer, kein Foto | fest |

Revision 19. 12. 2026 (Lukas, Skizzen E1/F1 in den Projektdateien `abschluss-2026-12-19/`): Schritt 1 der Einheit und die Zusammenfassung bekommen ein Foto, obwohl Grundsatz 2 die laufende Einheit ausschließt; Satzraster, Timer, Pausen und der Abschluss-Bogen bleiben ohne. Nicht gebaut, bewusst: „Als Nächstes“ am Ruhetag (Karte mit Übungsliste, kein Platz ohne Scrollen), Körper, Einstellungen, Sheets.

## Quelle und Lizenz

- **Unsplash**, nur Fotos unter der Unsplash-Lizenz (https://unsplash.com/license, geprüft 18. 12. 2026): Nutzung frei, auch gewerblich, Nennung nicht Pflicht; verboten nur, Fotos zu einem ähnlichen oder konkurrierenden Dienst zusammenzustellen. Keine „Unsplash+“-Fotos (eigene, kostenpflichtige Lizenz), keine Fotos von KI-Konten.
- Model-Releases nennt die Lizenzseite nicht (unbelegt, ob die gezeigten Personen eingewilligt haben). Deshalb: keine Fotos, die Personen in ein schlechtes Licht rücken, keine Verwendung als Werbung mit einer erkennbaren Person.
- Valo nennt trotzdem jede Fotografin und jeden Fotografen: Seite „Bildnachweise“, Abschnitt „Fotos“ (Anker `#fotos`), und `web/static/fotos/LICENSES.md`.
- Pexels kam nicht in Frage (Abruf aus der Cloud-Sitzung gesperrt, 403), Pixabay und Wikimedia sind im Netz der Sitzung gesperrt.

## Technik

- Erzeugung: `web/scripts/stockphotos.mjs` liest `web/scripts/stockphotos/selection.json` (Schlüssel, Unsplash-ID, Fotograf, Seite, Titel, Größe, Bildausschnitt) und lädt jedes Foto von `images.unsplash.com` zugeschnitten als WebP (Heute-Karte 720 × 640, breit 780 × 420, Routine 192 × 192). Es schreibt `web/static/fotos/<key>.webp`, `LICENSES.md` und `web/src/lib/stockPhotos.data.js` (Pfad mit Prüfsumme `?v=`, Maße; klein, weil er im Erstaufruf steckt) und `web/src/lib/stockPhotos.credits.js` (Nachweis; nur Bildnachweise) und `web/scripts/stockphotos/checksums.json` (Prüfsumme, Größe; nur Tests). Nie von Hand ändern.
- Auswahl zur Laufzeit: `web/src/lib/stockPhotos.js` – `heroSet(kind, { turn, device })` und `heroPhoto(kind, sex, { turn, device })` (Pool `hero_<art>_<f|m>_<n>`, Index = Zähler der gespeicherten Einheiten modulo Pool; Ausdauer nur unter den Fotos mit dem Gerät, falls es welche gibt), `heroSrcs` (Adressen aller Geschlechter derselben Wahl), `routinePhoto(kind, sex)` (`routine_<art>_<f|m|x>`), `placePhoto(key)`.
- Laden: Dateien liegen im Build und im Bundle der iPhone-App, keine Anfrage an fremde Server (CSP unverändert). Der Service Worker lädt `/fotos/` wie `/media/` erst beim ersten Ansehen in den Cache `media` (`isMediaPath`), nicht vorab (das Vorabladen seit 23. 12. 2026, seit 25. 12. 2026 auch der übrigen Routinen im Wochenplan, seit 1. 1. 2027 aller Übungen, gilt nur Übungsbildern, nie Fotos). Alle Fotos zusammen rund 1,1 MB, einzeln 5–110 kB; je Bildschirm höchstens eines der großen.
- Größe auf der Seite: `width`/`height` am `<img>` (kein Springen beim Laden), `decoding="async"`, in Listen `loading="lazy"`, Fläche `--muted` bis zum Laden.
- Lesbarkeit (Studio): Verlauf aus `--card` über dem Foto (ab 40 % der Kartenhöhe 82 %, ab 55 % 94 %, ab 75 % deckend); Text, Symbol und Knöpfe stehen auf der ruhigen Fläche.
- Tests: `tests/unit/stockPhotos.test.js` (Dateien, Prüfsummen, Nachweise, Pools ≥ 10, Gerät je Ausdauer-Foto, Wechsel je Einheit, Wahl nach Gerät, Service Worker), `tests/e2e/abschluss.spec.js` (Schritt 1 und Zusammenfassung zeigen dasselbe Foto, Zähler zählt weiter), `tests/e2e/stockfotos.spec.js` (Stellen, `alt=""`, Starten ganz sichtbar, Bildnachweise).

**iOS:** gleicher Build in WKWebView, Fotos liegen im Bundle; WebP kann WebKit seit iOS 14. Kein natives Gegenstück nötig.

## Neue Fotos

Kandidaten über die Suchseiten von Unsplash finden (in der Cloud-Sitzung über WebFetch der Suchseite, die Bilder direkt von `images.unsplash.com`), als Skizze auf den echten Seiten zeigen, nach Freigabe in `selection.json` eintragen und `node scripts/stockphotos.mjs --only=<schlüssel>` laufen lassen (ohne `--only` lädt es alle neu, und Unsplash kodiert alte Fotos anders). Zu dunkle Fotos meldet der Test (alle Fotos der Heute-Karte mindestens 60 von 255, `light` in `checksums.json`); `exp` im Eintrag hellt auf. Jedes Foto vorher ansehen: Person gut erkennbar beim Training (Pausen-Karte: beim Ausruhen), Art eindeutig, kein Logo im Mittelpunkt, kein Text im Bild.

## Datenschutz der Fotoauswahl

Das Geschlecht steht im Körperprofil, einer verschlüsselten Gesundheitsangabe. Damit die Anfrage `/fotos/hero_kraft_f_2.webp` es dem Server nicht verrät, lädt die App zu jedem Foto der Heute-Karte, der Einheit, der Zusammenfassung und des Plans dieselbe Wahl für die anderen Geschlechter mit (`heroSrcs` bzw. `loadSiblings` in `stockPhotos.js`, Test `stockPhotos.test.js`); da die Pools verschieden groß sind, ist „dieselbe Wahl“ der gleiche Zähler und dasselbe Gerät, nicht dieselbe Nummer. Der Service Worker hält alle danach im Medien-Cache. Ohne Angabe wechselt die Heute-Karte von Einheit zu Einheit zwischen Frau und Mann, der Index im Pool nur jede zweite Einheit (sonst sähe man bei gerader Poolgröße die Hälfte); `heroSrcs` lädt deshalb die Wahl für Frau, Mann und „ohne Angabe“ (höchstens vier Fotos). Seit 23. 12. 2026 (Code-Review KRYPT-03) gilt das auch für die Reihenfolge: Die Aktion `photoSrc` lädt erst alle Varianten sortiert und setzt dann das sichtbare Foto, ohne `loading="lazy"`.

Wechsel je Einheit (Lukas 19. 12. 2026, „es soll nach jeder Einheit wechseln … immer zur Einheit oder Aktivität passen“): `tl-photo-turn` (Gerätedaten, `photoTurn.js`) zählt die auf diesem Gerät gespeicherten Einheiten; die Einheit liest ihn beim Öffnen, zählt nach dem Speichern weiter und merkt den alten Stand in der Zusammenfassung (`photo: { turn, device }`), damit Heute-Karte, Schritt 1 und Zusammenfassung dasselbe Foto zeigen. Das Gerät kommt vor dem Start aus dem ersten Ausdauer-Hauptteil der Routine (`plannedDevice`, „zuletzt gewählt“ über `tl-cardio-last`), in der Zusammenfassung aus dem tatsächlich genutzten Gerät; „Laufband gehen“ und „Laufband laufen“ teilen sich die Laufband-Fotos. Ein Gerät ohne eigenes Foto (z. B. Schwimmen) nimmt den ganzen Pool. Gerätedaten statt Konto: auf einem zweiten Gerät (auch beim Fortsetzen einer Einheit dort) kann ein anderes Foto dran sein, dafür bleibt der Zähler ohne Netz und ohne Hochladen. Wechselt das Gerät in der Einheit („Gerät ändern“), zeigt die Zusammenfassung das Foto zum genutzten Gerät, Schritt 1 zeigte das geplante (G). Eine vor diesem Stand gespeicherte Zusammenfassung ohne `photo` zeigt das erste Foto des Pools. Hat ein Gerät nur ein passendes Foto (Stand 19. 12. 2026: Mann am Laufband, Crosstrainer, Stepper, Gehen; Frau Gehen), bleibt es dort gleich; Lücke im Backlog. Das Anmeldefoto lädt ein Skript in `app.html` abgemeldet auf `/` vorab, sonst wird es spät zum größten Element (Lighthouse LCP); `stockphotos.mjs` hält die Adresse dort aktuell. Fehlt eine Datei unter `/fotos/` (alter Stand), antwortet der Server mit 404 statt der App-Seite (`noFallback` in `backend/static`). Im Plan nennt die Unterzeile die Art („Kraft · ca. 45 min · …“), weil das Foto das Art-Icon ersetzt.

Ausschnitt (1. 1. 2027): `focus` in `selection.json` nimmt `[x, y]` oder `[x, y, Zoom]`, wenn der Mensch im Original klein steht. Neu sind drei Ausdauer-Fotos (Mann am Rudergerät, Mann und Frau beim Gehen draußen). Lücke: ein zweiter Mann am Crosstrainer, bei Unsplash mit freier Lizenz nicht gefunden.

