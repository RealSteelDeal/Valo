# 2026-12-05 · Verschlanken, Schnitt S3: Bausteine (V5 a, V6 b, V7 a, V8 b, V9 b)

Dritter Schnitt nach [`docs/konzepte/verschlanken.md`](../konzepte/verschlanken.md), Abschnitt 7 („S3“). Entscheidung des Nutzers vom 5. 12. 2026: „Verschlanken wie empfohlen“, hier V5 a, V6 b, V7 a, V8 b und V9 b. S3 baut die Bausteine, die E2, E3, E8 und E9 danach auf den Seiten einsetzen: Akkordeon mit Teaser, Info-Knopf statt „Warum?“, abgehobener Tipp, gleiche Feldhöhe mit Datums-Chip und die Kennzahlenzeile. Der Körper-Tab nutzt sie schon jetzt, weil V8 b und V9 b dort ihren einzigen Einsatz in S3 haben. Die Regeln N8–N13 stehen jetzt in `design.md` und `CLAUDE.md`.

## Inhalt
- **Tokens (`web/scripts/tokens/themes.mjs` → `npm run tokens` → `web/src/tokens.css`), Studio, neu:**
  - `--control-h` 44 px, `--control-h-lg` 48 px (N12)
  - `--acc-row-min` 60 px, `--acc-icon` 20 px, `--acc-title-font` `600 16px/1.25 var(--font-sans)`, `--acc-teaser-size` 13 px (N8)
  - `--info-dot` 22 px, `--info-dot-sm` 20 px, `--info-dot-surface` `var(--info-soft)` (N10)
  - `--tip-edge` 4 px, `--tip-icon` 32 px (N11)
  - `--kpi-label-font` `600 12px/1.2 var(--font-sans)`, `--kpi-value-size` 20 px, `--kpi-sub-size` 13 px (N13)
- **`app.css`:**
  - Base: `input` (außer Checkbox, Radio, Regler, Datei, Farbe) und `select` mit `height: var(--control-h)` und `line-height: 1.2`; Datumsfelder mit `appearance: none`, linksbündig, ohne WebKit-Innenmaße (`::-webkit-date-and-time-value`, `::-webkit-datetime-edit`).
  - Components: `.tl-info` (Trefferfläche 44 × 44 um den Punkt), `.tl-info-dot`, `.tl-bubble` (Blase in `--muted`), `.tl-flags`/`.tl-flag--avoid|ask`, `.tl-acc` (Akkordeon-Gruppe mit Trennlinien), `.tl-kpi*`.
- **V5 a, `Disclosure.svelte`:** Variante `teaser` mit `title`, `teaser` (Text oder Snippet, Werte in `<b>`, höchstens 2 Zeilen), optional `icon`, `flags` (Meiden bzw. klären als Schild-Markierung, nie abgeschnitten) und `level` (Überschrift für Vorleser). Neu für alle Varianten: Ein Anker auf die `id` (beim Laden und bei `hashchange`) und ein Feldfehler (`invalid`) im Inhalt öffnen den Bereich.
- **V6 b, `InfoButton.svelte` (neu):** Punkt 22 px (`small` 20 px) mit eigenem „i“. Name „Warum?“ bzw. „Warum: <Titel>“. Zwei Wege:
  - Blase: `controls` = id einer `.tl-bubble` unter der Zeile, `aria-expanded`, Escape schließt die Blase (nicht das Sheet) und gibt den Fokus zurück.
  - WhySheet: `onclick`, `aria-haspopup="dialog"`, gefüllt, solange das Sheet offen ist.
  - Eingesetzt in `ShoulderField` (Blase, Beschriftung jetzt `label for` am Regler), `TipCard`, `TipLine`, `CheckItems`, `ChangeList`, `SuggestSheet` (drei Stellen), Plan aktualisieren (Kopfzeile), `RestrictionSheet` (Blase „Warum fragen wir das?“ an „Belastungen“, im Sheet), Trainingsprofil (8 Karten als `action` am `SectionTitle` plus „Was fällt schwer?“, Blase mit `CiteText` am Kartenende) und Körper (BMI, Taille/Größe).
  - Texte in Einstellungen → Tipps und auf /ueber verweisen auf den „i-Knopf“ statt auf „Warum?“.
- **V7 a, `TipCard.svelte`/`TipLine.svelte`:** keine Kartenfläche mehr, Kante 4 px in `--info`, Überzeile „Tipp · <Kategorie>“ mit Glühbirne, Kategorie-Kachel 32 px `--info`/`--on-info`, Text in `--foreground`, Info-Knopf am Titel, „Verstanden“ als Textknopf und „⋯“ wie bisher. Die Tipp-Zeile in der Einheit trägt nur die Kante.
- **V8 b und V9 b, Körper (`routes/koerper/+page.svelte`):**
  - Eintragen: Kopfzeile „Gewicht“ mit Datums-Chip („Heute, 5.12.“, „Gestern, 4.12.“, „Do, 3.12.“). Darunter liegt das echte `input type=date` unsichtbar über dem Chip (Name „Tag“, `showPicker` beim Tippen). Darunter das Gewicht mit Einheit im Feld und die Hauptaktion „Eintragen“, beide 48 px.
  - „Körperfett, Umfänge und mehr“ ist ein Textknopf mit `aria-expanded` (Plus/Minus) statt einer Disclosure. Ein Feldfehler darin blendet die Felder ein.
  - Kennzahlen über `KpiRow` (neu): Gewicht mit Ø 7 Tage, 30 Tage, Ziel als Knopf zum Sheet; ohne Ziel steht die Handlung „Ziel festlegen“.
  - Akkordeon „Weitere Werte“ (`#weitere-werte`, nur mit Einträgen): Teaser mit den Werten fett bzw. „… eintragen“. Zeilen BMI und Taille/Größe mit Einordnung und Info-Knopf, Körperfett, Prognose („≈ 14.01.27 bei −0,7 kg/Woche“), nächstes Zwischenziel. Fehlendes steht als Handlung da („Größe eintragen“ öffnet das Sheet, „Taille messen“/„Körperfett eintragen“ blendet das Feld ein und setzt den Fokus darauf).
- **Tests:**
  - `bausteine.test.js`: 5 neue Tests (Teaser N8/N9, Info-Knopf N10, Tipp N11, Feldhöhe und Körper N12, Kennzahlenzeile N13); N1-Test auf `KpiRow` angepasst.
  - `themeColor.test.js`: neu „Info-Knopf (N10) und Tipp (N11)“: Regeln nur mit Rollen-Tokens; je Modus `--info-ink` auf `--info-soft`, `--card`, `--background`, `--muted` ≥ 4,5 : 1, `--on-info` auf `--info` ≥ 4,5 : 1, Rand `--control-border` ≥ 3 : 1, Kante `--info` auf `--background`/`--card` ≥ 3 : 1, Blase und Tipp-Text ≥ 4,5 : 1.
  - `einfach.test.js`: Schulter mit `InfoButton`, Blase und `label for`.
  - E2E:
    - `disclosure.spec.js`: neuer Test „Akkordeon mit Teaser“ (Teaser-Text und Werte, keine Frage, höchstens 2 Zeilen, Zeile ≥ 60 px, Anker beim Laden und per `hashchange`, leerer Zustand ohne Akkordeon); im Körper-Abschnitt ist „Körperfett …“ jetzt ein Knopf mit `aria-expanded`.
    - `session.spec.js` und `edit.spec.js`: Info-Knopf „Warum: Schulter“, `aria-expanded`, Blase, Escape, Fokus.
    - `tips.spec.js`, `ui.spec.js`: Knopf „Warum: Schulter: zuletzt 5“.
    - `coach.spec.js`: Blase `#why-exp` über den Info-Knopf „Warum: Erfahrung“.
    - `koerper.spec.js`, `zwischenziele.spec.js`, `messwerte.spec.js`, `sheets.spec.js`, `update.spec.js`: Kennzahl über `.tl-kpi-cell`, weitere Werte über `.xrow`, Hauptaktion „Eintragen“ statt „Speichern“; die Zwischenziel-Zeile wird vor dem Messen der Zeilen aufgeklappt.
- **Doku:**
  - `design.md`: Kurzfassung Punkt 9 neu, 3.1 Kennzahlen, Token-Tabelle, Hinweis-Rolle, 6 Regeln (N12), 9 Icons (`circle-help` → eigenes „i“), 11.4 (Hinweiszeile, Tipp-Karte, Tipp-Zeile, Info-Knopf, Plan-Check), 11.5 (Akkordeon mit Teaser, Kennzahlenzeile statt Kachel).
  - `CLAUDE.md`: UI (Kennzahlenzeile statt „Kennzahl-Kacheln tragen ein Icon“, Feldhöhe, Info-Knopf und Blase bei „Keine gestapelten Sheets“, Disclosure-Varianten, Tipp-Karte), Struktur (Disclosure, InfoButton, KpiRow, TipCard, ShoulderField, Körper), „Mobile“, Ebene 2, „Nie verstecken“ (N9), Wortliste Schulter.
  - `einfach-onboarding.md`: Revisionsvermerk zu Entscheidung 3 und B5 („Warum?“ jetzt als Info-Knopf).
  - `verschlanken.md`: Stand S3.

## Entscheidungen mit Grund
- **Teaser-Icon ohne Kachel, in `--icon`.** N8 nennt „optional Icon-Kachel 32 px“, V5 a im selben Konzept „Icon 20 px frei, keine Kachel (die Kachel bleibt Icons, die eine Art unterscheiden)“. Gewählt ist die genauere Variantenbeschreibung: 32 px breite Spalte ohne Fläche, Icon 20 px. Die Farbe ist `--icon` statt `--muted-foreground`, wie bei den Abschnittstiteln seit N4.
- **Eigenes „i“ statt Lucide `info`.** N10 verlangt einen Strich, der den Punkt füllt (Stärke 3). Lucide zeichnet Kreis und „i“ mit Strich 2 im selben Rahmen; bei 22 px wäre das „i“ zu dünn für 3 : 1. Das SVG hat nur Kreis und Pfad in `currentColor`.
- **`open` am Info-Knopf ohne Vorgabe (`$bindable()`).** Mit `$bindable(false)` scheitert `bind:open={whyOpen[key]}` an einem noch leeren Zustand (Svelte `props_invalid_value`), das Trainingsprofil lädt dann nicht. `undefined` gilt als zu; `aria-expanded` ist immer ein Wahrheitswert. Ein Unit-Test sichert das.
- **Blase oder WhySheet nach Inhalt.** Kurze Erklärungen ohne Daten (Schulterwert, BMI, Taille/Größe, „Warum fragen wir das?“) öffnen eine Blase. Tipps, Plan-Check, Plan aktualisieren und Planvorschlag haben Daten und Quellen: Dort bleibt das WhySheet (keine gestapelten Sheets). Die Blase im `RestrictionSheet` lässt das Sheet offen.
- **„Warum fragen wir das?“ im Trainingsprofil direkt unter dem Kartentitel.** Zuerst stand die Blase am Kartenende (dort stand bisher die Disclosure), damit sie die Fragen nicht verschiebt. Das Design-Review zeigte: In langen Karten (Ziele, Einschränkungen) liegt sie dann nach dem Antippen außerhalb des Bildschirms. Jetzt steht sie unter dem Titel, wie es `InfoButton` als Regel nennt („direkt unter der Zeile“). Ein Anker auf `#why-<key>` gibt es nicht mehr; nichts verwies darauf.
- **Prognose und nächstes Zwischenziel aus der Ziel-Zelle nach „Weitere Werte“.** Die Zelle der Kennzahlenzeile ist bei 360 px rund 100 px breit, zwei Unterzeilen passen nicht ohne Umbruch. Die Liste „Zwischenziele“ unter dem Verlauf zeigt das nächste Zwischenziel ohnehin; die Zeile im Akkordeon bleibt für den Stand zugeklappt.
- **Leerer Zustand:** Ohne Einträge gibt es kein Akkordeon „Weitere Werte“ (Ebene 1, Regel 7). Die Kennzahlenzeile bleibt mit „Ziel festlegen“, weil das Sheet „Größe und Ziel“ sonst keinen Einstieg hätte (nichts streichen). Ist ein Ziel gesetzt, aber kein Gewicht im Verlauf (noch keins oder alle gelöscht), zeigt die Zelle „Ziel 80 kg · erst Gewicht eintragen“ und öffnet ebenfalls das Sheet (Befund aus dem Review).
- **„Eintragen“ statt „Speichern“ auf Körper.** N12 nennt die Zeile „Körper → Eintragen“, die Startseite benutzt dasselbe Wort; eine Sache, ein Wort. Bearbeiten- und Ziel-Sheet behalten „Speichern“, dort wird ein Stand gespeichert.
- **`select` behält den nativen Pfeil.** N12 nennt `-webkit-appearance: none` für alle Eingaben. Ohne Pfeil wäre ein Auswahlfeld nicht mehr als solches erkennbar, und ein eigener Pfeil wäre neue Optik außerhalb von S3. Die Höhe gilt trotzdem (`height: var(--control-h)`); `appearance: none` bekommen nur Datumsfelder, bei denen WebKit sonst die Höhe sprengt.
- **Datumsfeld über dem Chip mit `inset: -1px`.** Mit `inset: 0` war die Trefferfläche wegen des Chip-Rands nur 42 px hoch (`ui.spec.js` meldete es). Jetzt deckt das Feld den Rand mit ab und ist 44 px hoch.
- **Der Kategorie-Kachel im Tipp die Rollenfläche `--info`.** In Studio ist `--info` Graphit; der Tipp wirkt dadurch ruhig. `themeColor.test.js` prüft `--on-info` auf `--info` und die Kante gegen `--background` je Modus.
- **Seiten außer Körper behalten ihre Kacheln.** Start, Auswertung und Einheiten bauen E3 bzw. E8 um (Konzept Abschnitt 7). `KpiRow` ist dafür fertig; die Regel N13 steht schon in `CLAUDE.md` mit diesem Vermerk.
- **Keine Bewegung geändert.** Der Chevron dreht wie bisher, sonst kommen keine Übergänge dazu. Animationen gehören zum eigenen Paket (Branch `claude/dreamy-brown-9juy5t-anim`). R4–R7 unberührt; Puls und Klar übernehmen die neuen Tokens bis R4 wie Studio.

## Alte Clients
- Nur Darstellung: keine Daten, keine Migration, keine Server-Änderung. Ältere Web- und App-Stände zeigen bis zum Update die bisherigen Kacheln, Disclosures und „Warum?“-Knöpfe.

iOS: kein natives Gegenstück nötig, gleicher Build in WKWebView. `details/summary` mit `hashchange` und `invalid` läuft in WebKit; die feste Speicherleiste im Trainingsprofil ist unverändert. Feldhöhe: WebKit gibt Datumsfeldern mit `appearance: none` die gesetzte Höhe; das unsichtbare Datumsfeld über dem Chip öffnet in iOS die Datumsauswahl beim Antippen (`showPicker` fehlt in älterem Safari, dann öffnet das Feld selbst). Am Gerät prüfen (Nutzeraktion, kein Blocker): Datums-Chip auf Körper öffnet die Auswahl, die Zeile Gewicht/„Eintragen“ bleibt mit offener Tastatur gleich hoch, Blase und Info-Knopf bei Sonne lesbar.

## Prüfung
- Sichtprüfung mit Playwright (vite preview Port 4276) bei 390 und 360 px, hell und dunkel: Körper (mit Daten, Akkordeon und Felder offen samt BMI-Blase, Ziel erreicht, leer), Start mit Tipp, Trainingsprofil mit Blase, Plan, Abschluss mit Schulter-Blase. 32 Screenshots im Scratchpad `shots-verschlanken-s3/` (nicht im Repo), keine Fehler in der Konsole.
  - Körper: Datum, Gewicht und „EINTRAGEN“ in einer klaren Zeile, Kennzahlen ohne Icons, Ziel „erreicht“ passt bei 360 px in die Zelle, Teaser zweizeilig ohne Abschneiden.
  - Tipp: abgehoben mit Kante, Überzeile „TIPP · SICHERHEIT“, Info-Knopf rechts, in beiden Modi lesbar.
  - Kein Überlauf bei 360 px.
- Beim ersten Gesamtlauf fiel der Fehler mit `$bindable(false)` auf (Trainingsprofil und Körper luden nicht, viele Folgefehler in `coach`, `ersterblick`, `einstiege` u. a.); behoben wie oben.

### Code- und Design-Review
7 Befunde: 2 aus dem Code-Review, 5 aus dem Design-Review (einer davon deckt sich mit einem Code-Befund). Alle selbst nachgeprüft, alle umgesetzt; ein Teilvorschlag abgelehnt.
- **Ziel ohne Gewicht ohne Einstieg** (Code und Design, mittel): bestätigt, die Ziel-Zelle fiel bei gesetztem Ziel ohne Gewicht weg, „Weitere Werte“ fehlte bzw. hatte keinen Weg zum Sheet. Umgesetzt wie oben; E2E-Fall in `koerper.spec.js` (nur Taille im Verlauf, Zelle öffnet „Größe und Ziel“, Ziel leeren → „Ziel festlegen“).
- **Escape mit Blase hinter einem Sheet** (Code, niedrig): bestätigt, der Capture-Listener am `window` fing Escape vor bits-ui ab. Jetzt behandelt `InfoButton` Escape nur, wenn der Fokus bei Knopf oder Blase liegt oder kein Dialog offen ist, der den Knopf nicht enthält (eine Blase im Sheet behält das bisherige Verhalten). E2E-Fall: BMI-Blase offen, „Größe und Ziel“ öffnen, Escape schließt das Sheet, die Blase bleibt; ein zweites Escape am Knopf schließt sie.
- **Blase im Trainingsprofil außerhalb des Bildschirms** (Design, mittel): bestätigt; Blase direkt unter den Kartentitel. Abgelehnt ist der Teilvorschlag, die langen Begründungen (Ziele, „Was fällt schwer?“) ins WhySheet zu legen: N10 erlaubt im Trainingsprofil ausdrücklich die Blase mit Quellnamen; das WhySheet ist für Begründungen mit Daten gedacht, die es hier nicht gibt. Seit die Blase am Titel beginnt, liest man sie ab der ersten Zeile. Im Test steht sie nach dem Antippen im Bild und beginnt höchstens 80 px unter dem Knopf.
- **Kennzahlen-Zellen uneinheitlich** (Design, niedrig): bestätigt, die Knopf-Regel zentrierte das Raster der Knopfzelle. `.tl-kpi-cell` mit einer Spalte `minmax(0, 1fr)`, `justify-content: start` und `height: 100%`, `.tl-kpi-item` als Raster. Bei einer Handlung, die die Beschriftung schon nennt („Ziel festlegen“), entfällt die Beschriftung. Test: Abstand der Beschriftung zum Zellrand und Zellhöhe gleich.
- **„kg“ allein in einer Zeile** (Design, niedrig): bestätigt; Unterzeilen der Kennzahlen mit geschütztem Leerzeichen vor „kg“ (Unit- und E2E-Test).
- **Felder springen im Fehlerzustand** (Design, niedrig): bestätigt. Der Vorschlag `align-items: start` allein hätte die Regel „unten bündig“ für zweizeilige Namen (Badge „Eigener“) gebrochen; deshalb `subgrid`: Name, Eingabe und Fehlertext sind je eine Zeile von `.grid2`, der Name sitzt unten in seiner Zeile, der Fehlertext wächst nur nach unten (Formular und Bearbeiten-Sheet). `.grid2` dazu `align-items: start` für Von/Bis im Sheet „Neuer Messwert“. Test: Taille und Körperfett mit Fehler unter Taille auf gleicher Höhe; der bestehende Test für umbrechende Namen bleibt grün.
- Angepasst (keine Abschwächung): Tests, die die Ziel-Zelle ohne Ziel über die Beschriftung „Ziel“ fanden (`zwischenziele.spec.js`, `sheets.spec.js`, `koerper.spec.js`), suchen jetzt den Knopf „Ziel festlegen“; ein Regex in `koerper.spec.js` erlaubt das geschützte Leerzeichen.

## Tests
- `npm run test:unit`: 891 Tests, 891 bestanden (neu 5 in `bausteine.test.js`, 1 in `themeColor.test.js`).
- `npm run build`: ok; `node scripts/tokens.mjs --check`: `tokens.css` aktuell.
- Playwright (Port 4176), Gesamtlauf: 373 Tests, 370 bestanden, 3 fehlgeschlagen:
  - `push.spec.js:41` erwartet den Ursprung `127.0.0.1:4173` fest, lokal läuft Port 4176; in CI grün.
  - `ui.spec.js:321` bei 390 und 360 px: Datumsfeld über dem Chip 42 px hoch. Behoben (`inset: -1px`); danach `ui.spec.js:321`, `koerper.spec.js` und `disclosure.spec.js` 11 von 11 bestanden.
- Nach dem Review: `npm run test:unit` 891 von 891, `npm run build` ok; Playwright (Port 4176) für die geänderten Bereiche (`koerper`, `coach`, `sheets`, `zwischenziele`, `disclosure`, `messwerte`, `ersterblick`, `ui`, `typografie` und die Specs mit Info-Knopf `session`, `plancheck`, `tips`, `suggest`, `planupdate`, `edit`): 144 von 144 bestanden (neu 2 in `koerper.spec.js`). Den Gesamtlauf macht die CI.
- `ersterblick.spec.js` im Gesamtlauf grün (Körper: eine Hauptaktion „Eintragen“, höchstens 3 Karten; der Tipp ist keine `.card` mehr).

## Offen
- E3 setzt `KpiRow` und „Weitere Werte“ auf Start, Auswertung und Einheiten ein; E2 nutzt das Akkordeon mit Teaser in den Einstellungen und im Trainingsprofil (N9-Markierungen über `flags`).
- Gerätetest am iPhone (siehe iOS).
