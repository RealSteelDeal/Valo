# 2026-12-05 · Animationen, Schnitt M1: gemeinsame Bausteine

Erster Schnitt nach [`docs/konzepte/animationen.md`](../konzepte/animationen.md), Abschnitt 14. Entscheidung des Nutzers vom 5. 12. 2026 über die Auswahlseite, danach die Antwort auf die Rückfragen der Prüfung: „1 ja, 2 ja, 3 b, 4 a, 5 ja“. Das heißt A3 **b** statt c (Inhalt blendet ein, Höhe springt), D16 **a** mit einmaligem Leuchten, E2 **a** (Stepper sofort); 1 und 5 betreffen das Erfolge-Paket. M1 baut nur Bausteine, die Kette V (E2, E3, E7, E8, E9, N) nicht mehr umbaut. Seiten werden höchstens mit einer Zeile berührt; die übrigen Varianten sind in Abschnitt 14.5 je Seitenumbau zugeordnet.

## Inhalt
- **Tokens (`web/scripts/tokens/themes.mjs` → `npm run tokens` → `web/src/tokens.css`), für alle Themes gleich:**
  - Dauern `--dur-slow` 300 ms, `--dur-page` 300 ms, `--dur-tab` 280 ms, `--dur-draw` 260 ms, `--dur-celebrate` 700 ms, `--dur-glow` 900 ms, `--dur-theme` 550 ms
  - Kurven `--ease-in-out` `cubic-bezier(0.77, 0, 0.175, 1)`, `--ease-spring` `cubic-bezier(0.34, 1.56, 0.64, 1)`
  - Leuchten `--glow-spread` 3 px, `--glow-blur` 16 px
- **`web/src/lib/motion.js` (neu):**
  - `reducedMotion`, `play` (Web Animations mit Rückfall), `EASE_OUT`/`EASE_SHEET`/`EASE_IN_OUT`, `canViewTransition`. `gesture.js` übernimmt die Kurven von dort (Re-Export, Aufrufer unverändert).
  - Seitenwechsel: `navTransition({ from, to, type, willUnload, supported })` → `fwd` | `back` | `null` (nie bei popstate, zwischen Tabs, auf derselben Seite, beim Verlassen der App oder ohne View Transitions; zurück, wenn das Ziel eine Tab-Seite oder flacher ist) und `tabsStay`.
  - Listen: `listOut`/`listIn`/`listFlip` (A2 c).
  - Leuchten: `glowOnce`, die Aktion `glowWhen` und `traceBorder` (`run`, `two`, `fill`).
  - Zählen: `countUp` (Zähltext in einem `aria-hidden`-Span, Endwert daneben als verborgener Text; seit der Prüfung, siehe unten), `countValue`.
  - Weiteres: `staggerDelay`, `celebrationAllowed` (Prinzip 12: keine Feier ab Schulterwert 4), `offlinePlacement`, `circleRadius`, `installSwitchGlow`.
  - Momente: `MOMENT_ORDER` Bestwert > Wochenziel > Erledigt > Upload fertig > Gewicht, `MOMENT_GAP` 150 ms, Warteschlange `createMoments({ schedule, cancel, enabled })` mit `add({ kind, play, end })` und `clear()`, Instanz `moments`. Das Layout leert sie bei jedem Seitenwechsel.
- **`app.css`:**
  - Abschnitt „Bewegung“: Keyframes der View Transition, `html[data-vt]`, `html[data-vt-tabs] nav.tabbar` mit `view-transition-name: tl-tabbar`.
  - In `@layer components`: `tl-draw`, `.tl-glow` (Ton ok/error/record), Schalter-Leuchten, `.tl-spring`, `.tl-ok-mark`, Feldfehler (`[aria-invalid='true']`, `.tl-msg--error`, `small.perr`), Druck auf Karten (F5 b), `.tl-mini-bar`, `.tl-trace`, `.tl-skeleton`, `.tl-stagger`.
  - Zu jedem davon ein Zweig für reduzierte Bewegung.
- **Varianten:**
  - **A1 c, `+layout.svelte`:** `onNavigate` mit `document.startViewTransition`; Gleiten wie iOS (300 ms `--ease-sheet`, neu von rechts, alt −30 % mit Deckkraft 0,6, zurück umgekehrt). Die Tab-Leiste steht still, wenn beide Seiten sie zeigen.
  - **A2 c, `/plan/uebungen`:** eigene Übungen gleiten beim Löschen hinaus, die Lücke schließt sich, Rückgängig gleitet zurück.
  - **A3 b, `Disclosure.svelte`:** von Hand geöffnet blendet der Inhalt mit 10 px Weg ein (220 ms), die Höhe springt; Schließen, Anker und Feldfehler öffnen sofort.
  - **A4 c, `.tl-skeleton`:** erst nach 300 ms sichtbar, Schimmer genau dreimal (noch ohne Einsatz).
  - **D7 b, `TabBar.svelte`:** Balken und Icon-Fläche sind ein Anzeiger, der 280 ms `--ease-in-out` zum neuen Tab gleitet (nur `transform`); erste Lage und Größenänderung springen; bis zur Messung zeigt der aktive Tab beides selbst.
  - **D8 b, `OkText.svelte` `saved`:** Häkchen zeichnet sich 260 ms, Ring in `--success` leuchtet 900 ms; gesetzt in `HrImportSettings` und `SuggestSheet`.
  - **D13 b, `Chip.svelte`:** Radio-Chip leuchtet beim Wählen einmal (650 ms); `glow={false}` in der Einheit (Gewichtsschritt) und bei „Gerät im Bild“.
  - **D14 b, `BeltStatus.svelte`:** „verbunden“ leuchtet einmal in `--success` (`glowWhen`).
  - **E3 c:** Einschalten eines Schalters von Hand leuchtet 700 ms (`installSwitchGlow` im Layout, nur echte Eingaben).
  - **E4 b, `ChoiceCard.svelte`:** Auswahlmarke federt beim Antippen (90 → 108 → 100 %, 300 ms).
  - **E5 c:** ungültiges Feld mit Umriss `--destructive` (800 ms, einmal), Meldung gleitet 8 px herein.
  - **E6 c, `LineChart.svelte`:** Linie zeichnet sich einmal je Instanz (800 ms, `pathLength` 1), Punkte folgen.
  - **E9 b, `UndoToast.svelte`:** Restzeit 5 s als Balken (`scaleX`).
  - **F1 c, `appearance.js`:** Theme-Wechsel als Kreis vom Tipp-Punkt (550 ms, `clip-path` des View-Transition-Bilds).
  - **F2 b, `PageHeader.svelte`:** auf Tab-Seiten blendet oben eine schmale Leiste mit dem Titel ein, sobald das `h1` oben anstößt (Start: „Start“; Höhe `--mini-bar-h`, Reiter der Auswertung und Sprungziele darunter, seit der Prüfung).
  - **F4 c, `BottomSheet.svelte`:** Hintergrund 4 px unscharf, fest; nur die Deckkraft blendet (bestand über `backdrop-blur-xs`, jetzt festgeschrieben).
  - **F5 b:** gedrückte Karten-Links bekommen 2 px `--primary` innen und einen Hauch `--primary-soft`, nur Deckkraft.
  - **Bausteine ohne Einsatz:** `traceBorder`, `countUp`, `.tl-stagger` (E7 b), `offlinePlacement` (F6 c), `createMoments`, `celebrationAllowed`. Eingesetzt werden sie mit E3 (M3a) bzw. E8 (M2).
- **Doku:**
  - `docs/konzepte/animationen.md` (neu, anonymisierte Fassung des Konzepts mit Abschnitt 14: Wahl, harte Grenzen, Regeländerungen, M1, Zuordnung nach E3, E8 und EF-2); Index in `docs/konzepte/README.md`.
  - `design.md` 10 und `design/musterbuch.html`: Seitenwechsel, Tab-Leiste, Theme-Kreis, Lade-Gerüst, reduzierte Bewegung (Regeländerungen mit Datum und Grund).
  - `CLAUDE.md`: UI (Bewegung), Struktur (`motion.js`, TabBar, Disclosure, OkText, Chip, ChoiceCard, PageHeader, UndoToast, LineChart, BeltStatus, BottomSheet), Testlisten.

## Entscheidungen mit Grund
- **Seitenwechsel nicht bei popstate.** Safari animiert die Wischgeste zurück selbst; ein zweiter Übergang darüber flackert. Zurück-Links (`.back`, Tab-Seiten, flachere Ebene) gleiten rückwärts.
- **Kein Seitenübergang zwischen Tabs.** Der Inhalt wechselt sofort, nur der Anzeiger der Tab-Leiste gleitet (D7 b). So bleibt die Rückmeldung im selben Frame.
- **A3 b schließt sofort.** Die Wahl b lässt die Höhe springen; beim Schließen gibt es nichts einzublenden, eine Ausblendung würde nur den Klick verzögern. Ein Anker oder ein Feldfehler öffnet ohne Bewegung (der Inhalt soll sofort lesbar sein).
- **E4 b bewegt nur die Auswahlmarke, nicht die ganze Karte.** Eine federnde Karte verschiebt die Nachbarn optisch und widerspricht „Gewählt ist nie eine Aktionsfläche“ (N7).
- **E9 b in `--background` statt Orange.** Der Hinweis ist eine Umkehrfläche (`--foreground`); `--primary` hätte darauf nur etwa 2,5 : 1. `themeColor.test.js` prüft ≥ 3 : 1 je Modus.
- **E9 b läuft auch bei reduzierter Bewegung.** Die Restzeit ist Information, nicht Schmuck (Konzept 14.2).
- **D13 b nicht in der Einheit.** Der Gewichtsschritt wird zwischen zwei Sätzen gewählt; ein Leuchten dort konkurriert mit dem Satz (ein Leuchten je Moment). „Gerät im Bild“ ändert nur das Bild.
- **`--ease-spring` als `cubic-bezier`, nicht `linear()`.** `linear()` fehlt in älterem Safari; die Kurve mit Überschwinger reicht für 300 ms.
- **Theme-Kreis nur mit einem Ursprung.** Ohne Tipp in den letzten 2 s und ohne fokussiertes Element (z. B. Systemwechsel unter „Automatisch“) wechselt der Modus sofort.
- **Leuchten nur über eine feste Schattenebene.** `.tl-glow::after` trägt den Schatten fertig, animiert wird nur die Deckkraft (keine `box-shadow`-Animation, kein Layout).
- **Kein `tl-*`-Schlüssel für Momente in M1.** Welche Momente schon liefen, merkt die Seite selbst, wenn sie gebaut wird (Eintrag in `storageInfo.js` dann mit dem Einsatz).
- **D8 b nur an gemeinsamen Komponenten.** Einstellungen, Trainingsprofil, Körper und der Routineneditor werden in Kette V umgebaut; dort setzt der jeweilige Schnitt `saved` an die Speicherbestätigung (Konzept 14.4/14.5).
- **Einmalige Animationen mit `backwards` statt `both`.** Jede Keyframe-Animation endet im natürlichen Zustand des Elements. Mit `both` bliebe sie nach dem Ende in `getAnimations()` stehen (und als Ebene im Compositor); der Gesamtlauf zeigte das an `ui.spec.js` (Sheet „Plan vorschlagen“ wurde nie „still“, weil `OkText saved` dort weiterlief). `motion.test.js` verbietet `both`/`forwards` jetzt, ausgenommen die Restzeit am Rückgängig-Hinweis (endet mit ihm) und die Bilder der View Transition.
- **Specs angepasst, nicht abgeschwächt:** `appearance.spec.js` wartet nach dem Antippen mit `expect.poll` auf den Modus, weil die View Transition ihn im nächsten Frame setzt; `ui.spec.js` misst die Trefferflächen nach dem Aufklappen erst, wenn `main` still ist. Die Prüfungen und Grenzen selbst sind gleich.

## Alte Clients
- Nur Darstellung: keine Daten, keine Migration, keine Server-Änderung. Ältere Stände zeigen bis zum Update die bisherigen sofortigen Wechsel.

iOS: kein natives Gegenstück nötig, gleicher Build in WKWebView. View Transitions gibt es ab iOS 18 (Seitenwechsel, Theme-Kreis), darunter bleibt der sofortige Wechsel (Feature-Test). Web Animations ab iOS 13.4, `backdrop-filter` mit `-webkit-`-Präfix. Die Wischgeste zurück animiert WebKit selbst (popstate ohne eigenen Übergang). In der App setzt `appearance.js` den nativen Modus wie bisher über das Plugin `Appearance`; der Kreis läuft nur im Web-Inhalt. Am Gerät prüfen (Nutzeraktion, kein Blocker): Seitenwechsel ruckelfrei, Tab-Anzeiger, Theme-Kreis und Statusleiste im Gleichschritt.

## Prüfung
- Sichtprüfung mit Playwright (vite preview Port 4278) bei 390 und 360 px, hell und dunkel: Start, Tab-Wechsel zu Körper (Anzeiger mitten im Gleiten und danach), Einstellungen gescrollt (Mini-Titel), Seitenwechsel /plan → /plan/uebungen mitten im Gleiten und danach, Theme-Wechsel mitten im Kreis und danach. 32 Screenshots im Scratchpad `shots-animationen-m1/` (nicht im Repo), keine Fehler in der Konsole, kein horizontaler Scroll.
  - Seitenwechsel: neue Seite schiebt von rechts über die alte, die Tab-Leiste steht still.
  - Tab-Leiste: Balken und Icon-Fläche bewegen sich gemeinsam, liegen danach genau über dem Tab (auch bei 360 px über „Einstellungen“).
  - Mini-Titel: schmale Leiste mit „Einstellungen“ oben, Trennlinie `--border`, in beiden Modi lesbar.
  - Theme-Kreis: wächst vom gewählten Segment aus, danach ohne Rest des alten Modus.
- Lint und Reduziert-Zweige prüft `motion.test.js`; Endzustände mit und ohne reduzierte Bewegung `motion.spec.js`.

## Tests
- `npm run test:unit`: 943 Tests, 943 bestanden (neu `motion.test.js` mit 15 Tests, 1 neuer Test in `themeColor.test.js`).
- `npm run build`: ok; `node scripts/tokens.mjs --check`: `tokens.css` aktuell.
- Playwright (Port 4178), erster Gesamtlauf: 410 Tests, 406 bestanden, 4 fehlgeschlagen:
  - `push.spec.js:41` erwartet den Ursprung `127.0.0.1:4173` fest, lokal läuft Port 4178; in CI grün.
  - `appearance.spec.js:102` (390 px): Modus erst im nächsten Frame (View Transition). Behoben mit `expect.poll` (siehe oben).
  - `ui.spec.js:443` bei 390 und 360 px: Animation mit `fill: both` blieb in `getAnimations()`. Behoben (`backwards`, Lint-Test).
- Danach `ui`, `appearance`, `motion`, `sheets`, `ersterblick`, `disclosure`, `medien`, `koerper`: 104 von 104 bestanden.
- Zweiter Gesamtlauf: 410 Tests, 408 bestanden, 2 fehlgeschlagen: `push.spec.js:41` (Port, wie oben) und `ui.spec.js:750` (390 px): eine Zeile maß während der Einblendung eines Aufklapp-Bereichs 43,99997 px. Behoben, indem `ui.spec.js` an dieser Stelle und beim Trainingsprofil (`:378`) vor dem Messen wartet, bis `main` still ist (`still`, wie schon bei Sheets); die Grenze 44 px bleibt. Danach `ui` und `motion` je zweimal: 116 von 116 bestanden.
- `ersterblick.spec.js`, `sheets.spec.js` und `appearance.spec.js` im Gesamtlauf grün (`appearance` nach der Anpassung).

### Review (6. 12. 2026)
Code-Review 5 Befunde, Design-Review 3 Befunde; zwei davon (Code 1, Design 1) beschreiben dasselbe Problem. Alle 8 umgesetzt, keiner abgelehnt:
- **Titelleiste verdeckt die klebenden Reiter der Auswertung** (Code, mittel; Design, hoch): Token `--mini-bar-h` (40 px, generiert, für alle Themes), die Leiste ist genau so hoch (plus Safe Area), `nav.tabs` klebt bei `calc(env(safe-area-inset-top) + var(--mini-bar-h))`. Die Leiste erscheint jetzt, sobald das `h1` oben anstößt (Anteil < 1 statt ganz weg), damit die Reiter nie ohne Leiste darunter kleben. Entscheidung: Leiste behalten statt `bar={false}` auf der Auswertung, weil das Konzept sie gerade für lange Seiten wie die Auswertung gewählt hat. Test `motion.spec.js` „F2 b: Titelleiste verdeckt weder …“ (390 und 360 px; `elementFromPoint` taugt hier nicht, weil die Leiste `pointer-events: none` hat, daher Lage der Rechtecke).
- **Sprungziele unter der Titelleiste** (Design, mittel): `html { scroll-padding-top: calc(env(safe-area-inset-top) + var(--mini-bar-h) + 8px) }` in `@layer base`; gilt für `#tipps`, `#darstellung`, `#studio`, `#pulsgurt`, `#weitere-werte` und Fokus-Sprünge. Test: `/einstellungen#tipps` liegt unter der Leiste. Beide Testfälle schlagen ohne die Änderung fehl (gegengeprüft).
- **Gruß in der Titelleiste von Start** (Design, niedrig): Prop `bar` an `PageHeader` (Text der Leiste, `false` = keine), Start übergibt „Start“ wie die Tab-Leiste. Konzept 14.3 ergänzt.
- **Unbehandelte Zurückweisung bei abgebrochener Navigation** (Code, niedrig): `nav.complete.catch(() => {})` im Update-Callback, `vt.finished.then(done, done)` im Layout und in `appearance.js` statt `.finally`. Unit-Test mit zurückweisendem `finished` ohne `unhandledRejection`.
- **Zwei schnelle Wechsel hell/dunkel** (Code, niedrig): `appearance.js` vergleicht mit dem Ziel des noch offenen Kreises (`pendingTo`), und der Callback wendet den zuletzt gewählten Modus an (`wanted`), auch wenn der zweite Wechsel sofort lief. Zwei Unit-Tests mit verzögertem Fake-`startViewTransition`; der erste scheitert mit dem alten Code (Seite hell, gespeichert dunkel).
- **Tab-Anzeiger nach dem Schriftwechsel versetzt** (Code, niedrig): Der ResizeObserver beobachtet auch die Tabs selbst, dazu einmal `document.fonts.ready`. Am Kaltstart nicht nachstellbar (Schrift ist im Test sofort da), daher ohne eigenen Test; bestehende Prüfung des Anzeigers in `motion.spec.js` grün.
- **`countUp` mit `aria-label` an generischen Elementen** (Code, niedrig): Zähltext in einem `aria-hidden`-Span, Endwert daneben als `.sr-only`-Text, am Ende bzw. beim Entfernen nur der Endwert. Der Quelltext-Test prüfte vorher `setAttribute('aria-label', label)`; er prüft jetzt diese Struktur (und dass `countUp` kein `aria-label` setzt), dazu ein Verhaltenstest mit Fake-DOM.

### Testzahlen nach dem Review
- `npm run test:unit`: 946 Tests, 946 bestanden (3 neu: 2 in `appearance.test.js`, 1 in `motion.test.js`); `node scripts/tokens.mjs --check`: aktuell; `npm run build`: ok.
- Playwright (Port 4178) für die berührten Bereiche: `motion`, `appearance`, `ui`, `auswertung`, `ersterblick`, `typografie`, `tips`, `studio-settings`, `nachtragen`, `messwerte`, `aktivitaet`, `sheets`, `heute`: 139 von 139 bestanden; `koerper`, `disclosure`, `hr`, `coach`, `zwischenziele` (Sprungziele, Scrollen zu Feldern): 43 von 43 bestanden. Den vollen Lauf macht die CI.

## Offen
- Keine. Die übrigen Varianten baut der jeweilige Seitenumbau nach Abschnitt 14.5 des Konzepts (M3a nach E3, M2 nach E8, C3 d mit EF-2); Gerätetest am iPhone siehe iOS.

### CI-Befunde nach dem Merge mit E2 (6. 12. 2026)
Die CI scheiterte an `cardio-bilder.spec.js:144` (fest, auch im Wiederholungslauf) und meldete `motion.spec.js` „A3 b“ und `suggest.spec.js:195` als flaky. Alle drei Ursachen lagen in den Tests, nicht im Produkt:
- **Vier h2 auf /einheit** (`cardio-bilder`): SvelteKit 2.70 schreibt die neue Adresse vor den `onNavigate`-Callbacks; mit dem Seitenübergang (A1 c) wechselt der Inhalt erst, wenn der Browser den alten Stand erfasst hat (ein Frame, in der CI länger). In dieser Lücke steht die Startseite noch da („Diese Woche“, „Körper“, „Training starten“, „Letzte Einheiten“), und `toHaveText('Aufwärmen')` an einem unbenannten Locator bricht im Strict Mode sofort ab, statt zu warten. Nachgestellt mit einem verzögerten `startViewTransition` (gleicher Fehler wie in der CI). Keine falsche Überschrift: Die Mini-Leiste (F2 b) ist ein `aria-hidden`-`div`, kein h2, und die Einheit hat genau ein h2. Locator jetzt als Liste `toHaveText(['Aufwärmen'])`: wartet auf die Einheit und verlangt weiter genau ein h2; ebenso in `ui.spec.js` (Fokus) und `cardio-flex.spec.js` (Ausdauertag) mit demselben Muster.
- **A3 b (220 ms)** (`motion`): Die Abfrage von `document.getAnimations()` nach dem Klick kam auf einer langsamen Maschine erst nach dem Ende der Einblendung an. `motion.spec.js` schreibt gestartete Animationen jetzt mit (`animationstart` für CSS, `Element.animate` für Web Animations und View Transitions, `recordAnims`/`resetAnims`) und liest nach zwei Frames; auch die Prüfungen „keine Animation“ werden dadurch strenger (alles seit dem Zurücksetzen bzw. Seitenaufruf).
- **Fuß des Warum-Sheets leer** (`suggest`, ebenso `planupdate`): `footFrames` startete seine Frame-Schleife parallel zum Escape; überholte der Tastendruck den ersten Frame, war der Dialog schon weg. Jetzt mit Handschlag (`await footFrames(…)` erst nach dem ersten erfassten Frame mit offenem Sheet) und Aufzeichnung, bis der Dialog weg ist.
- Beim Wiederholen fiel `ui.spec.js:370` (Einschränkung-Sheet, 360 px) einmal mit 43,9999 px auf: gemessen während der Einblendung von „Weitere Belastungen“ (A3 b). `smallIn` in `ui.spec.js` misst jetzt erst, wenn an den Elementen und ihren Vorfahren keine Animation mehr läuft; die Grenze 44 px bleibt.

Tests: `npm run test:unit` 950/950, `npm run build` ok; `cardio-bilder`, `motion`, `suggest`, `planupdate`, `cardio-flex`, `ui` je dreimal (`--repeat-each 3`) grün (ui nach der Änderung an `smallIn` 144/144); voller Lauf (Port 4178) 415 von 416 bestanden, nur `push.spec.js:45` (fester Port 4173, in CI grün).
