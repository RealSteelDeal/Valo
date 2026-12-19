# Abschluss der Einheit leichter, 19. 12. 2026

Anlass: Lukas (19. 12., Bilder vom iPhone): Der Abschluss fragt Zahlen in Rastern ab („wäre doch besser, wenn es ein Slider ist“), die Zusammenfassung nach dem Speichern hat „viel zu viel zu lesen“. Dazu: Stockfotos zu Beginn der Einheit und im Abschluss, und ob die Schulter-Abfrage nicht ganz wegsollte.

## Entscheidungen

Skizzen bei 390 px in den Projektdateien `abschluss-2026-12-19/`.

- Abfrage **B · Slider mit Vorschlag** (statt A zwei leere Regler, C Farbleiste).
- Zusammenfassung **S1 · Ein Blick** (statt S2 Karten zum Wischen).
- Foto **E1 · Fotostreifen auf Schritt 1** (statt E2 Einstiegsbild mit eigenem Tipp) und **F1 · Foto hinter dem Titel** der Zusammenfassung (statt F2 Foto als Karte).
- Schulter **„Nur mit Schulter im Profil“** (statt „Ganz entfernen“ bzw. „Für alle lassen“). Im Repo stand bis dahin das Gegenteil („gilt für jedes Konto, auch ohne Schulterbezug“, Entscheidung 3 in `einfach-onboarding.md`); das ist jetzt revidiert.

## Umsetzung

- `ScaleSlider.svelte`: eigener Regler, weil WebKit beim Tipp auf die Spur eines `input type=range` nichts tut. Tipp setzt beim Loslassen, waagrechtes Ziehen ab 6 px folgt dem Finger, senkrecht scrollt die Seite (`touch-action: pan-y`). Das Range-Feld bleibt unsichtbar für Tastatur und Screenreader (`aria-valuetext`, leer „Noch nicht angegeben“).
- `EffortField.svelte` (Abschluss und Bearbeiten), `ShoulderField.svelte` auf dem Regler.
- `effortSuggestion` in `sets.js` (F): Mittel der Reserve-Angaben der Arbeitssätze (Versagen = 10), ab zwei Angaben; beim Beenden nur gesetzt, solange kein eigener Wert steht (`s.fin.rpeSug`, liegt in `fin`, kein neuer Schlüssel auf oberster Ebene von `live.s`).
- `asksShoulder` in `coach.js`: Schulter-Einschränkung im Profil oder Meiden-Rückfall des offenen Vorschlags (Bestandskonten); gesperrtes Profil zählt als ja. Abschluss und Bearbeiten zeigen das Feld außerdem, wenn schon ein Wert da ist.
- Abschluss: Ø Puls je Ausdauer-Teil in das Akkordeon des Teils (Teaser nennt ihn), „Heute anders“ und „Als Routine speichern“ unter „Notiz und mehr“.
- Zusammenfassung: siehe `struktur-web-lib.md` (`SessionSummary`).
- `PhotoBackdrop.svelte`: Foto je Art und Geschlecht wie die Heute-Karte, lädt die Fotos der anderen Geschlechter mit (`loadSiblings`).

## Regelbrüche (vorher genannt)

- Fotos in der laufenden Einheit (Schritt 1) und in der Zusammenfassung: Revision von „nie in der laufenden Einheit“ (CLAUDE.md, `fotos.md`).
- Ø Puls nicht mehr als offene Zeile unter dem Teil (L-E03), sondern im Akkordeon mit Teaser.
- Schulterwert-Abfrage gehört zu „Nie verstecken“; sie bleibt dort, gilt aber nur noch für Konten mit Schulter-Einschränkung.
- Der Vorschlag der Anstrengung ist eine Faustregel (F), nicht fachlich geprüft.

## Folgenprüfung

- Tests: Unit `sets.test.js` (`effortSuggestion`), `coach.test.js` (`asksShoulder`), `einfach.test.js`, `cardline.test.js`, `bausteine.test.js`; E2E-Helfer `setEffort`/`setShoulder`, angepasst u. a. `session`, `edit`, `nachtragen`, `kennzahlen`, `einheit-karte`, `erfolge`, `auswertung` und die Specs der Zusammenfassung.
- Doku: CLAUDE.md (Fotos, Nie verstecken, Wortliste), `fotos.md`, `fachliches.md`, `struktur-web-lib.md`, `struktur-web-routes.md`, `einfach-onboarding.md`.
- Kein neuer Speicher auf dem Gerät, keine Datenfelder, keine Datenschutz-Fassung (Schulterwert und Anstrengung wie bisher).
- Nicht angeglichen: Segment „Schulter“ im Verlauf und „Schulter n“ in Listen (zeigen vorhandene Werte; Backlog).

## Gegenprüfung

Unabhängiger Prüfer ohne Kenntnis des ersten Durchgangs: 9 Funde.

- Behoben: leerer Regler per Tastatur (Pfeil links/Pos1 am Anfang löste kein `input` aus, Schulter 0 war nicht direkt wählbar); Name des Anstrengungs-Reglers ist jetzt die sichtbare Frage (`aria-labelledby`); Bearbeiten liest das Profil reaktiv (`coach.on`); „Wert entfernen“ bleibt nach erneutem Beenden (`rpeSug = -1`); Zahl nicht doppelt (Daumen der Anstrengung ohne Zahl); Bestwert-Schein trifft bei zugeklapptem Akkordeon die Zeile; Doku-Reste (`struktur-web-routes.md`, `wording.md`, `verschlanken.md`, Kopf von `ShoulderField`).
- Fotostreifen: der volle Lauf zeigte, dass er bei 390 × 844 „Start“ am Aufwärm-Schritt unter die Schrittleiste schiebt. Jetzt wird erst gemessen und der Streifen entfällt dann (Regel „Fotos“). Folge: bei der Standard-Routine erscheint er am iPhone 12 meist nicht; an Lukas als Frage weitergegeben. Seine Wahl (19. 12. 2026): „Foto hinter der Kopfzeile“; wo der Streifen entfällt, liegt das Foto auf Schritt 1 hinter Name, Zeit und Fortschritt (Verlauf aus `--bg`, hell und dunkel lesbar geprüft).
- Offen gelassen: bis zu vier Karten in der Zusammenfassung (Bestwerte, Woche, Angebot Mitteilungen, „Alles zur Einheit“; Tipp nur ohne Feier) wie vorher; Teaser von „Notiz und mehr“ nennt „Heute anders“ als Markierung und im Text.

Schleier am iPad (Lukas 19. 12. 2026, Screenshot): iPadOS/iOS 26 legt in Web-Apps vom Home-Bildschirm einen dunklen Schleier unter die Statusleiste (WebKit-Bug 301994, kein Weg zum Abschalten außer „Transparenz reduzieren“). Vergleichsbild (nachgestellt) in den Projektdateien `abschluss-2026-12-19/schleier-ipad-vergleich.png`; Wahl „Ja, tiefer setzen“: `--veil-pad` 16 px nur bei `display-mode: standalone` mit `-webkit-touch-callout` (iOS/iPadOS), genutzt von `.bar`, `.tl-mini-bar`, `.ehead`, Reitern im Verlauf und `scroll-padding-top`. Folgenprüfung: alle Stellen mit `env(safe-area-inset-top)` in klebenden/festen Kopfleisten gesucht; Seiten ohne festen Kopf (Fehlerseite, Navigation links am Desktop) haben genug Abstand, keine weiteren Fundstellen. Im Chromium der Tests ist `--veil-pad` 0, geprüft per Unit-Test (`bausteine.test.js`); am Gerät prüfen.

iOS: Der Regler braucht kein natives Gegenstück; die eigene Zeigerbehandlung ersetzt gerade das fehlende Tipp-Verhalten des Range-Felds in WebKit. Haptik über `switchTick` wie bisher. Fotos liegen im Bundle der App. Auf dem iPhone mit dem Finger prüfen (Backlog).
