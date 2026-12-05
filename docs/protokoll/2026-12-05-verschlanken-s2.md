# 2026-12-05 · Verschlanken, Schnitt S2: Knöpfe und Gewählt (V4 b)

Zweiter Schnitt nach [`docs/konzepte/verschlanken.md`](../konzepte/verschlanken.md), Abschnitt 7 („S2“). Entscheidung des Nutzers vom 5. 12. 2026: „Verschlanken wie empfohlen“, hier V4 b. S2 setzt zwei Regeln um. Großschrift (`--btn-case`) gibt es nur noch an der Hauptaktion, Nebenaktionen stehen in Satzschrift. Gewählte Zustände sind getönt und keine Aktionsfläche mehr (Chip, Segment, Wochenkalender, Satzraster, RIR). Die Regeln N6 und N7 stehen jetzt in `design.md` und `CLAUDE.md`.

## Inhalt
- **Regel N6 (G), eine Hauptaktion:** gefüllt in `--primary`, versal, 48 px. Nebenaktionen haben einen 1-px-Rahmen in `--control-border`, Inter 600 15 px in Satzschrift und 44 px Höhe. Textknöpfe stehen in `--primary-ink`, in Hinweisen und Tipps in `--info-ink`. „Gefährlich“ ist außerhalb der Rückfrage ein Rahmen in `--destructive-ink`, in der Rückfrage gefüllt. Ist nichts zu tun, gibt es höchstens eine Hauptaktion.
- **Regel N7 (G), Gewählt ≠ Aktion:** Gewählt heißt Fläche `--primary-soft`, Rand 2 px `--primary`, Text `--primary-ink`, dazu Haken bzw. Auswahlmarke. Für Ausdauer gilt dasselbe mit den `--info`-Tokens.
- **Tokens (`web/scripts/tokens/themes.mjs` → `npm run tokens` → `web/src/tokens.css`), Studio:**
  - `--btn-secondary-border` 1 px (vorher 2 px), `--btn-secondary-fg` `var(--foreground)` (vorher `--primary-ink`).
  - Neu: `--btn-secondary-line` `var(--control-border)`, `--btn-secondary-font` `600 15px/1.2 var(--font-sans)`, `--btn-secondary-height` 44 px.
- **`app.css`:**
  - Versal nur noch `.primary`, `.danger` und shadcn-`Button` `default`.
  - `.secondary`, `.danger-out`, `outline` und `destructive` in Satzschrift (`--btn-secondary-font`, `text-transform: none`). Mindesthöhen über `:where(...)`: Hauptaktion `max(--touch, --btn-height)`, Nebenaktion `max(--touch, --btn-secondary-height)`. `.secondary` als Rahmen.
  - Gewählt getönt:
    - die globale Regel `[aria-pressed='true']`
    - `.tl-chip` (gedrückt bzw. als Radio, Rand 2 px über `inset`-Schatten ohne Layoutsprung)
    - `.tl-seg` (Rand 2 px innen)
  - Neue Klasse `.tl-textbtn` (+ `--info`), ein Textknopf 44 px in Satzschrift.
- **Start (`routes/+page.svelte`):**
  - „Eintragen“ bei „Gewicht heute“ ist jetzt `.secondary` statt Hauptaktion.
  - „Starten“ ist gefüllt nur ohne laufende Einheit. Läuft eine andere Einheit, ist „Einheit fortsetzen“ die Hauptaktion und „Starten“ wird ein gesperrter Rahmen.
  - Erledigte Tage im Kalender sind getönt: Kraft `--primary-soft`/`--primary-ink`/Rand `--primary`, Ausdauer `--info-*`. Der Haken bleibt.
- **Tipp-Karte (`TipCard.svelte`):** „Verstanden“ ist ein Textknopf in `--info-ink` (`.tl-textbtn--info`), keine Aktionsfläche mehr.
- **Einheit (`routes/einheit/+page.svelte`):**
  - Erfasste Sätze (`.set`), abgehakte Checklisten-Items (`.box`), Anstrengung (`.rpegrid`) und Cardio-Art (`.acts`) sind getönt statt gefüllt.
  - `RirPicker.svelte`: Die Reserve ist getönt (`--primary-*`), „Versagen“ getönt in `--destructive-soft`/`--destructive-ink`.
  - Bearbeiten (`.rpegrid`) ebenso.
- **`Chip.svelte`:** nur der Kommentar. Gewählt ist getönt mit 2-px-Rand, Mehrfachauswahl behält den Haken.
- **Tests:**
  - `bausteine.test.js`, neu „Großschrift nur an der Hauptaktion (N6)“: Regeln, `--btn-case` genau einmal in `app.css` und in keiner Komponente, Höhen, Tokens, `.tl-textbtn`, TipCard „Verstanden“, Start „Eintragen“.
  - `bausteine.test.js`, neu „Gewählt ist nie eine Aktionsfläche (N7)“: Keine Regel für `aria-pressed/checked/selected='true'` bzw. `data-kind` hat eine Fläche in einer Aktions- oder Rollenfarbe. Die getönten Regeln sind vorhanden, Haken an Kalender, Sätzen und Mehrfach-Chips.
  - `themeColor.test.js`, neu „Gewählt getönt (N7)“, je Modus für `primary`, `info` und `destructive`:
    - Rand (Fläche) auf der eigenen Tönung ≥ 3 : 1
    - `-ink` auf der Tönung ≥ 4,5 : 1
    - Rand auf allen Flächen ≥ 3 : 1
  - `themeColor.test.js`, Art-Punkt: zusätzlich ≥ 3 : 1 auf `--primary-soft`, `--info-soft` und `--muted`.
  - `ersterblick.spec.js`, Start ohne `many`: höchstens eine Hauptaktion. Neu „Erster Blick (Trainingstag, 390/360 px)“ prüft vier Dinge:
    - genau eine Hauptaktion „Starten“, versal
    - „Eintragen“ und „Wenig Zeit?“ in Satzschrift
    - beide ≥ 44 px
    - der erledigte Tag nicht in `--primary`
- **Doku:** `design.md` (Kurzfassung Punkt 8 neu als Revision N6/N7, Studio-Übersicht und 3.2 Knöpfe, Token-Tabelle, 6.2 Haupt-/Neben-/Textknopf, 11.3 Button/Segment/Chips/Skalen/RIR, 11.5 Wochenkalender, 11.7 Satzraster), `CLAUDE.md` (UI-Knöpfe mit N6/N7, Chip, TipCard, Start-Kalender und „Eintragen“, Ebene-1-Regel (1), `ersterblick.spec.js`), `verschlanken.md` (Stand S2).

## Entscheidungen mit Grund
- **Haken nur an Mehrfach-Chips.** Radio- und Filter-Chips stehen in engen Rastern (Scheiben, Zeitbudget, Gewichtsschritt). Ein Haken bräche dort die Beschriftung um. Gewählt ist trotzdem eindeutig: Tönung plus 2-px-Rand, dazu `aria-pressed`/`aria-checked`. Kalender und Sätze behalten ihren Haken.
- **Keine eigenen `--chosen-*`-Tokens.** Die Vierer-Rollen (`--primary`/`-ink`/`-soft`, ebenso `--info` und `--destructive`) decken Gewählt schon ab. `themeColor.test.js` prüft die Paare jetzt ausdrücklich; ein zweiter Namensraum wäre eine Dublette.
- **2-px-Rand über `inset`-Schatten** bei Chips, RIR, Anstrengung und Cardio-Art. Der Rand bleibt 1 px, der Schatten ergänzt 1 px innen. So springt das Layout beim Wählen nicht. Satz- und Checklisten-Kacheln haben schon 2 px und tauschen nur die Farbe.
- **Die globale Regel `[aria-pressed='true']` hat keinen Schatten.** Sie träfe sonst auch Aufwärm-, Griff- und Auswahl-Knöpfe, die eigene Zustände haben. Die getönten Bausteine setzen den Ring selbst.
- **„Versagen“ getönt in der Gefahr-Rolle.** Es ist eine Markierung, keine Aktion (Fachliches: „Versagen ist nur eine Markierung“). Die Tönung unterscheidet es trotzdem von der Reserve.
- **`.danger` bleibt in Rückfragen versal.** Dort ist Löschen bzw. Verwerfen die eine Hauptaktion der Ansicht (N6: „in der Rückfrage gefüllt“).
- **„Starten“ während einer anderen laufenden Einheit als Rahmen.** Er ist gesperrt, die Hauptaktion ist „Einheit fortsetzen“. Zwei gefüllte Flächen widersprächen N6.
- **Ohne Trainingstag höchstens eine Hauptaktion.** Das `many` an Start entfällt. Am Trainingstag ist es genau „Starten“, sonst keine gefüllte Fläche. `ersterblick.spec.js` prüft für alle Seiten ≤ 1.
- **Eingeordnet, nicht offen:**
  - Die Einstellungen haben noch mehrere `.primary` („Test senden“, „Gewicht übernehmen“ …). Sie werden mit E2 neu (V10 a) zur gruppierten Liste mit Unterseiten; jede Unterseite bekommt dort ihre eine Hauptaktion. Bis dahin bleiben sie gefüllt; `ersterblick.spec.js` führt die Einstellungen schon heute mit ihrem Schnitt in `PAGES`.
  - Die Reihenfolge-Marke `.ord` im Übungs-Picker baut E9 (V18 b, V19 b) um.
  - „Verstanden“ im WhySheet bleibt ein Rahmen, jetzt in Satzschrift. Der Umbau der Tipp-Karte (V7 a) kommt mit S3.
  - Erledigte Aufwärmsätze bleiben neutral getönt (`--muted`), weil sie nicht zählen und nicht mit Arbeitssätzen verwechselt werden sollen.
  - Laufende bzw. angehaltene Uhr und Stoppuhr sind Zustände, nicht „gewählt“. Sie bleiben, wie sie sind.
- **`.secondary` war vorher ungenutzt** (Konzept). Jetzt nutzt „Eintragen“ es; damit hat die Klasse einen Verwender und einen Test.
- **Keine Bewegung geändert.** Animationen gehören nicht zu dieser Serie, sondern zum eigenen Paket (Branch `claude/dreamy-brown-9juy5t-anim`). R4–R7 unberührt.

## Alte Clients
- Nur Darstellung: keine Daten, keine Migration, keine Server-Änderung. Ältere Web- und App-Stände zeigen bis zum Update die bisherigen Knöpfe.

iOS: kein natives Gegenstück nötig. Gleicher Build in WKWebView; nur Token-Werte und CSS (`box-shadow: inset`, `text-transform`, `:where()` laufen in WebKit seit Langem). Am Gerät bei Gelegenheit ansehen (Nutzeraktion, kein Blocker): getönte Sätze und Kalendertage bei Sonne im Studio.

## Prüfung
- Sichtprüfung mit Playwright (vite preview Port 4276) bei 390 und 360 px, hell und dunkel (`prefers-color-scheme`): Start (Trainingstag mit erledigtem Vortag), Trainingsprofil, Einstellungen, „Im Studio“ (Scheiben-Chips), Einheit (Satzraster mit erfassten Sätzen und RIR-Zeile). 20 Screenshots im Scratchpad `shots-verschlanken-s2/` (nicht im Repo).
  - Start: genau eine gefüllte Fläche („STARTEN“), „Eintragen“ als Rahmen in Satzschrift, erledigter Tag getönt mit Haken.
  - Einheit: erfasste Sätze getönt mit Haken bzw. Pokal, lesbar in beiden Modi.
  - Scheiben-Chips getönt mit 2-px-Rand, auch dunkel klar von den nicht gewählten unterscheidbar.
  - Kein Überlauf bei 360 px.
- Ebene-1-Regeln (`ersterblick.spec.js`) und Touch-Ziele (`ui.spec.js`) grün.
- Review nach dem ersten Commit: 4 Befunde (Code-Review 1, Design-Review 3; zwei davon betreffen denselben Fehler im Satzknopf). Alle 4 nachgeprüft und umgesetzt, keiner abgelehnt.
  1. **Erledigter und geplanter Tag gestrichelt** (Code-Review, mittel): richtig. `weekDays()` setzt `planned` auch an erledigten Tagen, die Regel `data-planned` setzt `border-style: dashed`, die `data-kind`-Regeln gleicher Spezifität setzten nur die Farbe. Vorher fiel es nicht auf (Rand und Fläche `--primary`), auf der Tönung schon. Jetzt `border-style: solid` in beiden `data-kind`-Regeln. Neuer E2E-Test mit fester Uhr (Mittwoch), damit in der Woche sicher ein erledigter, geplanter Tag liegt (vorher übersprang der Test am Montag die Prüfung): erledigt durchgezogen und nicht `--primary`, offen geplant gestrichelt; ohne die Änderung schlägt er an. Die Auswahl im bisherigen Test (`li[data-kind]`) traf auch Tage mit `data-kind=""`; jetzt nur `kraft`/`ausdauer`.
  2. und 3. **Satzknopf: abgeschwächte Zeilen unter 4,5 : 1** (Code- und Design-Review, je mittel, derselbe Fehler): richtig. `-ink` auf der Tönung hat nur 4,55–4,74 : 1, `opacity: .9`/`.85` an `small` bzw. `.eff` drückt das unter 4,5 : 1. Jetzt `.set[aria-pressed='true'] small, .set[aria-pressed='true'] .eff { opacity: 1 }`; im Grundzustand (Text auf `--card`) bleibt die Abschwächung, dort ist genug Reserve. Neuer Test in `themeColor.test.js`: In Komponenten und `app.css` darf Text unter einem getönten Gewählt-Zustand (`[aria-pressed|checked|current|selected='true']` mit `--*-soft`) nicht über `opacity` < 1 abgeschwächt sein, ohne dass der Zustand ihn auf 1 setzt; vor der Änderung meldet er genau die zwei Regeln des Satzknopfs.
  4. **Ziele: „–“ gewählt in Akzentfarbe** (Design-Review, niedrig): richtig, die Tönung zeigte das Fehlen einer Wahl (Ebene 1, Regel 6). Entscheidung (Empfehlung des Reviews, Variante 1): `Segment` kennt je Feld `neutral`; ein gewählter Leerwert steht neutral wie eine Karte (`--card`, Schrift `--foreground`, Rand 1 px `--control-border`), nur echte Gewichtungen sind getönt. `aria-checked` bleibt richtig gesetzt, damit Pfeiltasten und Vorlesen unverändert ein gewähltes Feld finden; die zweite Variante (Leerwert ohne `aria-checked`) hätte die Radiogruppe ohne gewähltes Feld gelassen. Nur das Ziele-Segment im Trainingsprofil nutzt es (`GOAL_OPTIONS`); die übrigen abwählbaren Segmente dort haben keinen Leerwert als Feld. Tests: `bausteine.test.js` (Regel neutral ohne Tönung, Attribut, Nutzung), `coach.spec.js` („–“ gewählt auf `--card`, „wichtig“ auf `--primary-soft`).

## Tests
- `npm run test:unit`: 884 Tests, 884 bestanden (neu 2 in `bausteine.test.js`, 1 in `themeColor.test.js`).
- Nach der Prüfung: `npm run test:unit` 885 Tests, 885 bestanden (neu 1 in `themeColor.test.js`, `bausteine.test.js` erweitert); `npm run build` ok. Playwright (Port 4176) nur die berührten Bereiche: `studio`, `appearance`, `heute`, `ersterblick`, `coach` – 54 von 54 bestanden (neu je 1 in `ersterblick.spec.js` und `coach.spec.js`). Den vollen Lauf macht die CI.
- `npm run build`: ok; `node scripts/tokens.mjs --check`: `tokens.css` aktuell.
- Playwright (Port 4176), Gesamtlauf: 370 Tests, 369 bestanden, 1 fehlgeschlagen. Das ist `push.spec.js:41`: Der Test erwartet den Ursprung `127.0.0.1:4173` fest, die lokale Konfiguration läuft auf Port 4176; in CI ist er grün. `ersterblick.spec.js` hat 6 von 6 bestanden (neu 2).

## Offen
- Keine.
