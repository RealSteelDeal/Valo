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
- **Keine Bewegung geändert.** S1 ändert nur Größen und Abstände; Übergänge, Kurven und Dauern sind unberührt.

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

## Animationen

Animationen aus diesem PR herausgelöst (Auswahl des Nutzers steht aus), gesichert auf Branch `claude/dreamy-brown-9juy5t-anim`.

Der dort gesicherte Stand baute die Empfehlungen des Animations-Konzepts; die Auswahl des Nutzers liegt noch nicht vor. Die Animationen kommen deshalb als eigenes Paket, das erst nach der Auswahl gebaut wird (Ausgangspunkt der genannte Branch). Auf diesem Branch zurückgenommen: der Commit „Animationen nach dem Bewegungskonzept (Abschnitt 5)“ (per `git revert`, samt Konzept `docs/konzepte/animationen.md`, `motion.js`, Bewegungs-Tokens, `tl-moments` in `storageInfo.js`, `motion.test.js`, `motion.spec.js` und den Einträgen in `CLAUDE.md`, `design.md` und `docs/konzepte/README.md`) sowie die nur wegen der Animationen nötigen Test-Anpassungen: `appearance.spec.js` prüft den Modus wieder sofort nach dem Wechsel (ohne Überblendung setzt `setMode` ihn im selben Aufruf), `ui.spec.js` misst die Touch-Ziele im Trainingsprofil und in „Plan aktualisieren“ wieder direkt nach dem Aufklappen (kein Warten auf eine Einblendung mehr). Geblieben ist `medien.spec.js` mit beiden Maßen im selben Frame: Das Sheet gleitet auch ohne dieses Paket herein (bits-ui, 500 ms), die Prüfung ist dieselbe.

## Prüfung (Code- und Design-Review)

4 Befunde: 3 umgesetzt (Commit 89d5fc6), 1 herausgelöst:
1. Animationen nach Konzept Abschnitt 5 bauen – herausgelöst (siehe „Animationen“), gesichert auf `claude/dreamy-brown-9juy5t-anim`.
2. Abschnittsabstände auf `var(--section-gap)` – umgesetzt.
3. `bausteine.test.js` prüft gegen `--touch` – umgesetzt.
4. Gruppenüberschriften der Einstellungen als `.tl-group-label` statt `h3` – umgesetzt.

## Release (Merge mit main)

- `main` mit F-E3 (`userField` mit `secret`) und danach mit P4-3 (eigene Messwerte) zusammengeführt; Konflikte in `CLAUDE.md` (Testlisten) und `koerper/+page.svelte`, beide Seiten erhalten. Beim Herauslösen der Animationen blieb in `koerper/+page.svelte` der Stand von P4-3 (Import `tick`, Einträge über `days`), ohne Ausblenden und Nachrücken.
- `medien.spec.js` vergleicht Bild und Gerätewahl im selben Frame (das hereingleitende Sheet verschob sonst zwischen beiden Messungen das zweite Maß).

## Tests (Endstand)
- `npm run test:unit`: 881 Tests, 881 bestanden (892 nach dem Merge mit P4-3, ohne die 11 aus `motion.test.js`).
- `npm run build`: ok; `node scripts/tokens.mjs --check`: `tokens.css` aktuell.
- Playwright (Port 4176), Gesamtlauf: 368 Tests, 367 bestanden, 1 fehlgeschlagen – `push.spec.js:41` erwartet den Ursprung `127.0.0.1:4173` fest (Port der lokalen Konfiguration, in CI grün). `appearance.spec.js` und `ui.spec.js` mit den zurückgenommenen Anpassungen grün.

## Offen
- Animationen: eigenes Paket nach der Auswahl des Nutzers (Branch `claude/dreamy-brown-9juy5t-anim`).
