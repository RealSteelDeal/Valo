# 2026-12-05 · Verschlanken, Schnitt S1: Größen (V1 b, V2 b, V3 b)

Erster Schnitt nach [`docs/konzepte/verschlanken.md`](../konzepte/verschlanken.md), Abschnitt 7 („S1 Größen“). Entscheidung des Nutzers vom 5. 12. 2026: „Verschlanken wie empfohlen“ (V1 b · V2 b · V3 b · V4 b · V5 a · V6 b · V7 a · V8 b · V9 b · V10 a · V11 b · V12 b · V13 b · V14 a · V15 b · V16 b · V17 b · V18 b · V19 b · V20 b). S1 setzt davon die Grundstufe (V1 b), den Seitentitel (V2 b) und die Abschnittstitel (V3 b) um – nur über Tokens und `app.css`, Seiten nutzen die neuen Tokens statt fester Werte. Regeln N1–N5 stehen jetzt in `design.md` und `CLAUDE.md`.

## Inhalt
- **Konzept im Repo:** `docs/konzepte/verschlanken.md` (anonymisiert, nur erfundene Beispielwerte; Arbeitsdateien wie Auswahlseite, Messungen und Teile g1–g4 als „nicht im Repo“ markiert), oben „Entscheidung 5. 12. 2026“ mit der Liste, den Zusatzfragen und der Revision von E2 durch V10 a. Index `docs/konzepte/README.md` ergänzt.
- **Tokens (`web/scripts/tokens/themes.mjs` → `npm run tokens` → `web/src/tokens.css`), Studio:**
  - Titeltreppe (N3/N4): `--page-title-size` und `--page-title-sub-size` 24 px fest, `--heading-stretch` 112,5 % (Unterseiten weiter `--page-title-sub-stretch` 100 %), `--heading-leading` 1,05; `--section-title-size` 18 px; Abschnittstitel ohne Kachel, Linie und Balken (`--section-title-tile` 20 px, `-tile-bg` transparent, `-tile-fg` `var(--icon)`, `-line` 0, `-bar-w/-h` 0); neu `--section-title-gap` 8 px und `--section-title-pad` 0 (bisher feste 12 px bzw. 10 px in `app.css`).
  - Sheet-Titel als eigene Größe `--sheet-title-size` 23 px (bisher `--section-title-size + 2px`), damit er mit dem kleineren Abschnittstitel nicht schrumpft (N4: Sheet-Titel bleiben).
  - Grundstufe (N1): `--section-gap` 24 px, `--section-head-gap` 8 px, `--card-pad` 12 px (vorher 16), `--row-min` 48 px, `--row-min-sub` 52 px, `--num-md` 22 px, `--day-size` 34 px.
- **`app.css`:** `.card` mit `--card-pad` (vorher fest 14 px), `.tl-section`/`.tl-section-head` mit den Abstands-Tokens, `.tl-section-title` mit Gap- und Pad-Token, `.tl-choice` und `.tl-setting` mit `--row-min-sub` (vorher 60 px; `.tl-setting` Polster 8 px), neue Klasse `.tl-group-label` (Stufe 3: Inter 700 12 px versal in `--muted-foreground`; genutzt ab E2/E3).
- **Seiten und Bausteine (nur Token statt fester Werte):**
  - Abschnittsabstände 32 px → `--section-gap` (Start, Einstellungen, /plan, /plan/uebungen, `HrImportSettings`, `PlanCheck`, Abmelden-Knopf), Abschnittskopf beim Bearbeiten → `--section-gap`/`--section-head-gap`.
  - Start: „Starten“, „Weiter“ und „Einheit fortsetzen“ 48 px statt 56 px (`h-12`, Knopfschrift des Themes statt 17 px), Wochenkarte und Heute-Karte mit `--card-pad`, Kalendertag `--day-size`, Kennzahl `--num-md`, Zeilen der Routinen, „Erledigt“ und „Letzte Einheiten“ `--row-min-sub`, Körper-Zeile `--row-min`, Anmelde-Knopf `--btn-height`.
  - Kennzahl 22 px auch in Körper, Auswertung (vorher 30 px) und Zusammenfassung.
  - Auswertung: Kartentitel „Diese Woche“ in `--card-title-size` (vorher 24 px, so groß wie der neue Seitentitel).
  - Listenzeilen mit Untertitel `--row-min-sub` (Einheiten-Liste, `ActivityRow`, Link-Zeilen in Einstellungen und „Über die App“, Karte „Plan aktualisieren“, Wochenplan-Zeilen, eigene Übungen), einzeilige Zeilen und Schalterzeilen `--row-min` (Katalog, Körper-Einträge, Schalterzeilen in Sheets und Editor).
  - `SectionTitle.svelte`: nur der Kommentar (Markup unverändert: echtes `h2`, Icon Pflicht).
- **Tests:** `bausteine.test.js` (60 px → `--row-min-sub`; neu „Grundstufe (N1)“ und „Titeltreppe (N3–N5)“), `typografie.spec.js` (Seitentitel gegen die gemessene Abschnittsgröße statt `1.25 * 21`; neu „Titeltreppe bei 360/390 px“: 24 px, 18 px, Icon 20 px in `--icon`, ohne Kachel und Linie, Abstände 24/8 px). Token-Gleichstand über den bestehenden Test.
- **Doku:** `design.md` (Kurzfassung Punkt 3 als Revision, Studio-Übersicht, 6.2 Skala, 7 Hierarchie mit Stufe 3, 8 Abstände/Zeilen und „Im Training groß“, Form-Token-Tabelle mit den neuen Tokens, Bausteintabellen 60 → 52 px), `CLAUDE.md` (UI: Titeltreppe, Grundstufe, PageHeader 24 px, Token-Liste; Struktur `docs/konzepte/`).

## Entscheidungen mit Grund
- **Nur Studio-Werte.** `themes.mjs` kennt bisher nur Studio; Puls und Klar setzt R4. In `design.md` stehen deren Spalten für die neuen Tokens mit den heutigen Werten (Abstände gleich, Zahl M 38/26 px), damit R4 nur abweicht, wo gewollt (Konzept 7, „R4–R7“).
- **Seiten bekommen die Tokens jetzt, nicht erst mit E2/E3.** Die Regel N1 („Abschnitte überall 24 px“) wäre sonst nur in `.tl-section` wahr; die meisten Seiten setzen ihre Abstände selbst. Ersetzt wurden nur feste Werte durch Tokens, nichts umgebaut. Ein Unit-Test verbietet `section { margin-top: 32px }` und Zeilen mit 60/64 px außerhalb der Ausnahmen.
- **Ausnahmen (N2 bzw. spätere Schnitte):** Die Einheit (`routes/einheit/`) und das Scheiben-Sheet bleiben groß (N2, „im Training groß“). Editor-Zeilen mit Griff (`BlockCard`) und die Picker-Zeilen (56 px) baut E9 (V18 b, V19 b) ohnehin um; sie bleiben bis dahin, damit E9 nicht zweimal an denselben Zeilen dreht. Das ist eingeordnet, nicht offen.
- **Sheet-Titel eigenes Token** (G): Er hing rechnerisch am Abschnittstitel und wäre sonst von 23 auf 20 px gefallen; N4 sagt ausdrücklich, dass Sheet-Titel bleiben.
- **Kartentitel und Abschnittstitel gleich groß (18 px)** wie im Konzept (V3 b „Nervt“): Abgrenzung über die Lage außerhalb bzw. innerhalb der Karte; die Heute-Karte behält 22 px.
- **`withUnit` (Zahl und Einheit zusammen, V1 b „Tut“) kommt mit S3/E3** (Kennzahlenzeile V9 b, `KpiRow`), weil dort die Kennzahlen neu gesetzt werden; heute halten Seiten Zahl und Einheit bereits mit geschütztem Leerzeichen bzw. `nw`-Spannen zusammen (`typografie.spec.js` prüft es). Kein neuer Baustein ohne Verwender in S1.
- **Musterbuch** (`design/musterbuch.html`) bleibt der Entwurfsstand von R0–R3; maßgeblich sind Code, `design.md` und `CLAUDE.md` (wie bei R1–R3).
- **Bewegung als eigener Schnitt auf demselben Branch** (siehe „Animationen“ unten): S1 selbst ändert nur Größen und Abstände.

## Alte Clients
- Nur Darstellung: keine Daten, keine Migration, keine Server-Änderung. Ältere Web- und App-Stände zeigen bis zum Update die bisherigen Größen.

iOS: kein natives Gegenstück nötig. Gleicher Build in WKWebView; nur Token-Werte und CSS (keine neuen CSS-Funktionen, `details`/feste Leisten unberührt). Am Gerät bei Gelegenheit ansehen (Nutzeraktion, kein Blocker): Seitentitel einzeilig neben dem Zurück-Knopf bei 360 px und „Starten“ über der Tab-Leiste mit echter Status- und Home-Leiste.

## Prüfung
- Sichtprüfung mit Playwright (vite preview Port 4276) bei 390 und 360 px, hell und dunkel (`prefers-color-scheme`): Start (Trainingstag), Einstellungen, Trainingsprofil, /plan, Körper, Auswertung, Einheiten – 28 Screenshots im Scratchpad `shots-verschlanken-s1/` (nicht im Repo). Ergebnis: Seitentitel einzeilig, auch „Trainingsprofil“ neben dem Zurück-Knopf bei 360 px; Abschnittstitel mit freiem Icon ohne Kachel; am Trainingstag steht „Starten“ auf Start bei 360 px über der Tab-Leiste (vorher teils verdeckt); Kennzahlen und Kalender ohne Überlauf.
- Ebene-1-Regeln (`ersterblick.spec.js`) und Touch-Ziele (`ui.spec.js`) unverändert grün.

## Tests
- `npm run test:unit`: 846 Tests, 846 bestanden (neu 2 in `bausteine.test.js`).
- `npm run build`: ok; `node scripts/tokens.mjs --check`: `tokens.css` aktuell.
- Playwright (Port 4176): 360 Tests, 358 bestanden, 2 fehlgeschlagen. `push.spec.js:41` erwartet den Ursprung `127.0.0.1:4173` fest (Port der lokalen Konfiguration, in CI grün). `push.spec.js:85` lief im Gesamtlauf einmal in eine Zeitüberschreitung beim Seitenwechsel über die Übersicht (Einheit, von S1 nicht berührt), allein danach 7 von 7 grün (`--repeat-each 6` plus Einzellauf). `typografie.spec.js` 11 von 11 (neu 2).


## Animationen (zweiter Schnitt auf diesem Branch)

Auftrag des Nutzers: „Baust du die Animationen auch schon, die sind auch schon entschieden.“ Gebaut nach den Empfehlungen des Animations-Konzepts (Abschnitte 5 und 11), offene Fragen aus Abschnitt 8 wie empfohlen (1, 2, 3, 4, 6 = Ja; 5 entfällt mit A0 a). Konzept jetzt im Repo: [`docs/konzepte/animationen.md`](../konzepte/animationen.md) (anonymisiert, Vorschauseite und Filmstreifen „nicht im Repo“), Abschnitt 13 mit der Tabelle, was wo gebaut ist.

**Entscheidungen:** A0 a · A1 b · A2 b · A3 b · A4 c (nur Regel) · B1 b · B2 b · B3 b · C1 c · C2 b + C4 b + D10 c · C3 zurückgestellt · D1 c · D2 b · D3 b · D4 b · D5 b · D6 b · D8 b · D9 b · D12 b · D14 b · D15 b · D16 a · E1 b · E4 b · E5 c · E8 nicht gebaut · E9 b · F1 b · F2 b · F5 b · F6 b; unverändert D7, D11, D13, E2, E3, E6, E7, F3, F4.

**Entscheidungen mit Grund:**
- **Rand-Licht ohne `@property`** (D3, D10, G): eine SVG-Linie über dem Kartenrand mit `stroke-dashoffset` (`traceBorder`) statt `conic-gradient` mit animierter Eigenschaft; bleibt bei „nur transform/opacity/Zeichnen“ und läuft ab iOS 15. Reduziert leuchtet nur der Rand.
- **E5 mit Umriss** (G): Ein Eingabefeld hat kein Pseudo-Element; der rote Umriss läuft einmal 800 ms ohne `fill`, danach gilt wieder der Fokusring. Einzige Ausnahme im Test (`tl-invalid`).
- **Prinzip 12 ohne Gamification-Schalter** (G, K1 nicht gebaut): keine Feier ab Schulterwert 4 oder bei steigendem Schulterwert (`shoulderRise`), kein Glanz an einer Übung mit gemiedener Belastung. Dafür steht der Schulterwert in `tl-last-summary` (nur auf dem Gerät, wie die übrige Zusammenfassung).
- **Einmal-Momente über `tl-moments`** (Kontodaten, nur Tag, Woche und IDs von Einheiten; in `storageInfo.js`, damit `/datenschutz` ihn nennt). Ohne gespeicherten Stand (neues Gerät, frisch aktualisiert) gilt alles schon Erledigte als gesehen, damit nichts Altes feiert; das Wochenziel verdrängt das Zone-2-Leuchten (D16 a).
- **„Wochenziel erreicht“ bleibt als Text** für den Besuch (`role=status`), damit der Moment nicht nur aus Bewegung besteht (reduziert die einzige Rückmeldung).
- **D1 an „Starten“**: Die Welle startet beim Loslassen, der Seitenwechsel deckt sie fast ganz zu; bewusst kein Warten vor der Navigation. Sichtbar ist sie an „Einheit speichern“.
- **B3 Balken als CSS-Animation** mit negativer Verzögerung (Restzeit), neu aufgesetzt bei ±15 s; läuft auch reduziert (Fortschrittsanzeige, linear, wie bisher die Breite).
- **F1 setzt den Modus im Rückruf der View Transition** (nächster Frame), der Rückgabewert von `setMode` steht trotzdem sofort fest; ohne Unterstützung bzw. reduziert sofort wie bisher.
- **A2 nicht in `SortList`** (Prüfung aus Konzept Abschnitt 5): Eine ausblendende Zeile bliebe 150 ms im DOM; SortList misst seine Zeilen für die Zielpositionen, und der Routineneditor las direkt nach „Block löschen“ noch den alten Block (`routine.spec.js:13`). Routinen- und Blocklisten wechseln deshalb sofort; Ausblenden und Nachrücken gibt es bei Körper-Einträgen und Scheiben-Übungen.
- **`reducedMotion` wohnt jetzt in `motion.js`**, `gesture.js` exportiert es weiter (keine doppelte Abfrage).
- **Nicht gebaut, weil der Auslöser fehlt:** A4 (kein Skelett bis R7), C3 (Meilensteine Paket 3), E8 (kein Zähler am Tab).

**Tests:** `tests/unit/motion.test.js` (11: reine Regeln, `tl-moments`, Prüfung über alle Komponenten und `app.css`), `tests/e2e/motion.spec.js` (10, je normal und reduziert), `storageInfo.js` um `tl-moments` ergänzt.

iOS: CSS-Animationen, Web Animations (ab iOS 13.4) und SVG laufen in WKWebView ab iOS 15; View Transitions (A1, F1) erst ab iOS 18, davor sofort wie bisher. Kein natives Gegenstück; Haptik unverändert. Am Gerät bei Gelegenheit ansehen (kein Blocker): Seitenwechsel in der installierten Web-App, Licht um die Heute-Karte, Pausenende.

## Prüfung (Code- und Design-Review)

4 Befunde, 4 umgesetzt, 0 abgelehnt:
1. Animationen nach Konzept Abschnitt 5 bauen, mit Tests, CLAUDE.md, Konzept in `docs/konzepte/` und Protokoll – umgesetzt (Abschnitt „Animationen“ oben).
2. Abschnittsabstände auf `var(--section-gap)` – umgesetzt (Commit 89d5fc6).
3. `bausteine.test.js` prüft gegen `--touch` – umgesetzt (Commit 89d5fc6).
4. Gruppenüberschriften der Einstellungen als `.tl-group-label` statt `h3` – umgesetzt (Commit 89d5fc6).

Beim Gegenprüfen selbst gefunden und behoben: `routine.spec.js:13` (A2 in `SortList`, siehe oben) und `ui.spec.js:369` (Touch-Ziele im Trainingsprofil wurden gemessen, während die aufgeklappten Bereiche noch 220 ms über `transform` hineinglitten – 43,99 px; der Test wartet jetzt wie bei Sheets mit `still` auf das Ende, die 44-px-Regel bleibt unverändert). CLAUDE.md gegen den Code gelesen: `motion.js`, Tokens, `tl-moments` in `storageInfo.js`, `motion.spec.js` stimmen; ergänzt um die SortList-Ausnahme und die Messregel.

**Tests (Endstand):**
- `npm run test:unit`: 858 Tests, 858 bestanden (neu 11 in `motion.test.js`, 1 in `bausteine.test.js`).
- `npm run build`: ok; `node scripts/tokens.mjs --check`: `tokens.css` aktuell.
- Playwright (Port 4176), Gesamtlauf: 370 Tests, 367 bestanden, 3 fehlgeschlagen – `push.spec.js:41` (Ursprung `127.0.0.1:4173` fest erwartet, nur lokal), `routine.spec.js:13` und `ui.spec.js:369` (beide behoben). Danach erneut: `routine.spec.js`, `motion.spec.js`, `plan.spec.js` 22 von 22; `ui.spec.js` und `coach.spec.js` 56 von 56.


## Release (Merge mit main)

- `main` mit F-E3 (`userField` mit `secret`) und danach mit P4-3 (eigene Messwerte) zusammengeführt; Konflikte in `CLAUDE.md` (Testlisten) und `koerper/+page.svelte` (Import `tick` neben `listOut`/`listFlip`, Einträge über `days` mit `out:listOut animate:listFlip`), beide Seiten erhalten.
- Drei Specs prüften mitten in einer Animation dieses Pakets und waren dadurch unzuverlässig; behoben, ohne eine Regel zu lockern: `appearance.spec.js` wartet nach dem Wechsel auf `data-mode` (F1 setzt ihn im Rückruf der View Transition), `ui.spec.js` „Plan aktualisieren“ misst Touch-Ziele erst nach der Einblendung der Aufklapp-Bereiche (44 px bleibt), `medien.spec.js` vergleicht Bild und Gerätewahl im selben Frame (das Sheet glitt sonst zwischen beiden Messungen).
- `npm run test:unit`: 879 Tests, 879 bestanden; `npm run build`: ok. Nach dem zweiten Merge (P4-3): 892 von 892, Build ok; `koerper`, `zwischenziele`, `motion`, `ui`, `aktivitaet`, `appearance`, `typografie`, `ersterblick` 109 von 109, `disclosure`, `messwerte`, `coach` 21 von 21.
- Playwright (Port 4176), Gesamtlauf: 372 Tests, 370 bestanden, 2 fehlgeschlagen – `push.spec.js:41` (Ursprung `127.0.0.1:4173` fest erwartet, nur lokal) und `medien.spec.js:145` (behoben, danach 8 von 8); `appearance.spec.js` 25 von 25 (5 Wiederholungen), `ui.spec.js:751` 6 von 6.
