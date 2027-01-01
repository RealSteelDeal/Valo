# Bewegung – Regeln und Bestand

**Stand 28. 12. 2026.** Dieses Dokument gilt laufend für jede Bewegung in der App. Gültig sind der Abschnitt **„Auf einen Blick“** hier oben, die Entscheidung mit harten Grenzen und Zuordnung (**Abschnitt 14**) und die Nachträge (**Abschnitte 16–19**). Die Abschnitte 1–13 sind Recherche, Plan und Auswahlrunden vom 4. und 5. 12. 2026 (Archiv): Sie erklären, warum etwas so entschieden ist, und beschreiben die Varianten, auf die 14.1 verweist; Abschnitt 15 ist durch 18 ersetzt. Werte (Dauern, Kurven) stehen als Tokens in `web/scripts/tokens/themes.mjs`, der Überblick je Moment in [`design.md`](design.md) Kapitel 10.

Die Vorschauseiten (`vorschlaege.html`, Filmstreifen, Gamification-Vorschau, Vorschauen zu Tiefe und Countdown) waren Arbeitsstände und liegen nicht im Repo. Alle Zahlen und Namen in Beispielen sind erfunden.

## Auf einen Blick (gilt)

- **Zweck:** Bewegung erklärt einen Zustandswechsel oder feiert einen seltenen Moment einmal kurz. Häufige Handgriffe in der Einheit bleiben sofort (−/+, Reserve; ±15 s gibt nur beim Drücken nach); ein erfasster Satz dreht sich einmal um (19).
- **Eigenschaften:** nur `transform` (auch einzeln als `translate`, `rotate`, `scale`), `opacity` und `stroke-dashoffset`; Ausnahmen der Umriss eines gerade ungültigen Felds und `clip-path` des Theme-Kreises (14.2). Keine Höhen-Animation, alles unterbrechbar.
- **Keine Dauerbewegung:** nichts in Schleife; begrenzte Wiederholungen nur beim Lade-Schimmer (genau dreimal) und bei den Countdown-Pulsen (je Marke einer, 18). Ans Scrollen gekoppelte Bewegung nur auf den Seiten mit Tiefe (17).
- **Daten:** zeichnen und zählen einmal beim Erscheinen (Verlauf, Zusammenfassung), Diagramme nie beim Zeitraumwechsel oder mit neuen Daten (14.3, 17); Kennzahlen rollen dabei nur an den geänderten Stellen (19).
- **Leuchten und Feiern:** Leuchten einmalig, höchstens eines je Bildschirm und Moment, Reihenfolge über `MOMENT_ORDER` (`motion.js`). Feiern nur mit `celebrationAllowed` und „Erfolge zeigen“ an; Funken beim Abschluss eines Bereichs, Konfetti einmal bei „Einheit fertig“ (18), Medaille beim Meilenstein.
- **Tiefe, Eingang, Scrollen** (17): Karten mit Lichtkante und Schatten, Milchglas; Eingang „Heute zuerst“ und Scrollen „Mit dem Finger“ nur auf Seiten in `DEPTH_PATHS` (`depth.js`), nie in Einheit, Sheets und Formularen; in Ruhe sind Ziele ≥ 44 px, gekippte Blöcke am Rand der Seite kurz etwas kleiner (19).
- **Relief, Raum und Leben** (19): Was man drückt, steht mit einer Kante vor, Felder sind Mulden; die Seite tritt hinter ein Sheet zurück, Karten neigen sich zum Finger, Reiter und Schritte blättern um. Von selbst bewegt sich nur Einmaliges: die Lichtfolge nach dem Öffnen der App (rund 5 s), der Eingang beim ersten Öffnen einer Seite und einzelne Teile beim Erscheinen; dazu die Füllung im Timer.
- **Startanimation „Glut“** (16): installierte Web-App und iPhone-App (16.2), einmal je Start; bleibt, bis die App bereit ist (frühestens 1,35 s, spätestens 4 s, jeder Ladeschritt mindestens 0,5 s lesbar), Antippen überspringt.
- **Bewegung reduzieren** = keine Bewegung: Endzustand sofort, Leuchten höchstens als kurzer Schein; Tiefe, Relief, Milchglas, Farben und Text bleiben.
- **iOS:** alles Web, gleicher Build im WKWebView; View Transitions erst ab iOS 18, darunter sofort; kein natives Gegenstück nötig.
- **Bausteine und Tests:** `motion.js`, `fx.js`, `depth.js`, `space.js`, `relief.css`, `countdown.js`, `intro.js`; Tests `motion.test.js`, `motion.spec.js`, `motion-einheit.spec.js`, `depth.spec.js`, `raum.spec.js`, `countdown.spec.js`, `intro.spec.js`, `erfolge.spec.js` (Übersicht in `docs/referenz/struktur-web-lib.md`).

---

## 1. Kurzfazit

- **Die App bewegt sich heute nur an wenigen Stellen, diese sind aber sauber gelöst:**
  - Bottom-Sheets (iOS-Kurve 500 ms)
  - Schrittwechsel per Wischen
  - Pausen-Panel
  - Rückgängig-Hinweis
  - Druck-Zustand
  - Schalter
  - Disclosure-Pfeil
  - Umsortieren

  Reduzierte Bewegung wird fast überall beachtet. Vier Momente haben dagegen keine oder kaum Bewegung:
  - Seitenwechsel
  - Aufklappen von Inhalten
  - Ende einer Pause (das Panel gleitet nur weg, dazu Ton und Haptik)
  - die „Belohnungsmomente“: Einheit gespeichert, Wochenziel erreicht, Bestwert, Serie
- **Die Empfehlung ist zurückhaltend:** Bewegung erklärt einen Zustandswechsel oder feiert einen seltenen Moment einmal kurz. Sie wiederholt sich nie und läuft nie im Hintergrund weiter.
  - Häufige Handgriffe im Studio bleiben sofort: Satz erfassen, ±15 s, Stepper, RIR.
  - Das deckt sich mit dem Designkonzept (`docs/konzepte/design.md` Kapitel 10) und mit den Emil-Kowalski-Skills im Repo.
- **Drei Stufen, getrennt entscheidbar:**
  - **A, Grundbewegungen:** Unterseiten, Löschen und Rückgängig, Aufklappen, Skelett
  - **B, Rückmeldung im Training:** Satz erfasst, Bestwert, Pausenende
  - **C, Feiern:** Einheit gespeichert, Wochenziel, Meilenstein, Serie
- **Abgrenzung zur Gamification:** *Ob* und *wann* gefeiert wird (Schalter „Erfolge zeigen“, keine Feier bei Schmerz, „Woche geschafft“, Bestwert-Moment), entscheidet der Gamification-Vorschlag (Gruppen B, D, F, J, K in `../gamification/vorschau.html`). Dieses Konzept legt nur fest, *wie* es sich bewegt.
- **Aufwand:** Jede Stufe ist ein eigener PR ohne neue Abhängigkeiten (nur CSS, `svelte/transition`, `svelte/motion`, Web Animations API), ohne Datenänderung und ohne Server.
- **Technische Grenze:** Die Web-App läuft ab iOS 15, die iPhone-App seit 1. 1. 2027 ab iOS 16. View Transitions (Safari 18), `@starting-style` (17.5) und CSS `linear()` (17.2) gibt es dort erst später. Alles wird deshalb als Verbesserung gebaut: Ohne Unterstützung bleibt der heutige sofortige Wechsel.
- **Zu entscheiden sind 43 Gruppen, A0 bis F6:** A0–C4 in Abschnitt 5, D1–D7 in Abschnitt 10, D8–D16, E1–E9 und F1–F6 in Abschnitt 11 (C4 läuft nur zusammen mit C2). Dazu sechs Ja/Nein-Fragen (Abschnitt 8); eine Frage zählt nur, wenn eine gewählte Variante sie braucht. Die Empfehlungen sind in der Vorschauseite orange umrandet.

---

## 2. Recherche

Prüfstand: „Original geprüft“ heißt, der Wortlaut wurde in der Primärquelle nachgelesen, die über den Git-Proxy als Repository geklont wurde (Commit und Datum stehen dabei). Die Websites `www.w3.org` und `webkit.org` sind im Netzwerk dieser Sitzung gesperrt (ENOTFOUND). Darum wurden die Quell-Repositories gelesen; es sind dieselben Texte, aus denen die Websites erzeugt werden. Apple HIG war nicht erreichbar.

### 2.1 Barrierefreiheit und Vestibularsystem

| Quelle | Wörtliches Zitat | Link | Prüfstand |
|---|---|---|---|
| WCAG 2.2, SC 2.3.3 Animation from Interactions (AAA) | „Motion animation triggered by interaction can be disabled, unless the animation is essential to the functionality or the information being conveyed.“ | https://www.w3.org/TR/WCAG22/#animation-from-interactions | Original geprüft (Repo w3c/wcag `2766fae`, 16. 11. 2026, `guidelines/sc/21/animation-from-interactions.html`) |
| Understanding 2.3.3 | „Vestibular (inner ear) disorder reactions include dizziness, nausea and headaches. Another animation that is often non-essential is parallax scrolling.“ Dazu als Lösung: „Take advantage of the reduce motion feature in the user agent or operating system.“ | https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html | Original geprüft (ebd., `understanding/21/animation-from-interactions.html`) |
| WCAG 2.2, SC 2.2.2 Pause, Stop, Hide (A) | „For any moving, blinking or scrolling information that (1) starts automatically, (2) lasts more than five seconds, and (3) is presented in parallel with other content, there is a mechanism for the user to pause, stop, or hide it …“ | https://www.w3.org/TR/WCAG22/#pause-stop-hide | Original geprüft (ebd., `guidelines/sc/20/pause-stop-hide.html`) |
| Understanding 2.2.2 | „Five seconds was chosen because it is long enough to get a user's attention, but not so long that a user cannot wait out the distraction if necessary to use the page.“ | https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html | Original geprüft (ebd., `understanding/20/pause-stop-hide.html`) |
| WCAG 2.2, SC 2.3.1 Three Flashes or Below Threshold (A) | „Web pages do not contain anything that flashes more than three times in any one second period …“ | https://www.w3.org/TR/WCAG22/#three-flashes-or-below-threshold | Original geprüft (ebd.) |
| MDN `prefers-reduced-motion` | „Animations such as scaling or panning large objects can be vestibular motion triggers.“ – iOS: „Settings > Accessibility > Motion.“ | https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion | Original geprüft (Repo mdn/content `72ea5f7`, 4. 12. 2026) |

**Folgerungen:**
- Alles, was eine Handlung auslöst, wird bei „Bewegung reduzieren“ zur Überblendung oder fällt weg (2.3.3).
- Nichts darf neben bedienbarem Inhalt länger als 5 s automatisch laufen (2.2.2). Das betrifft jede Dauerschleife und ein Skelett-Schimmern, das neben anderem Inhalt steht. Ausgenommen ist laut Note zu 2.2.2 eine Lade-Animation, während der keine Bedienung möglich ist: „An animation that occurs as part of a preload phase or similar situation can be considered essential if interaction cannot occur during that phase for all users and if not indicating progress could confuse users or cause them to think that content was frozen or broken.“ (Original geprüft, `guidelines/sc/20/pause-stop-hide.html`).
- Konfetti und Funken dürfen nicht blinken (2.3.1).
- Große Flächen nicht skalieren und nicht verschieben (MDN). Darum gibt es keinen iOS-Seitenschub als Pflicht und keine Parallaxe.

### 2.2 Plattformen und Bewegungssysteme

| Quelle | Wörtliches Zitat | Link | Prüfstand |
|---|---|---|---|
| Material Design 3, Motion (Android-Doku) | „In general, duration should increase as the area/traversal of an animation increases.“ Federn für Farbe/Deckkraft: „the property's value should not be overshot“. Kurve für Eintreten: „cubic-bezier: 0.05, 0.7, 0.1, 1“. Dauern-Tokens 50–1000 ms. | https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md | Original geprüft (Repo `2dd36cd`, 1. 12. 2026) |
| MDN View Transition API | „View transitions are a popular design choice for reducing users' cognitive load, helping them stay in context, and reducing perceived loading latency as they move between states or views of an application.“ | https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API | Original geprüft (mdn/content `72ea5f7`) |
| MDN, CSS and JavaScript animation performance | „Like CSS transitions and animations, `requestAnimationFrame()` pauses when the current tab is pushed into the background.“ (Dass eine unterbrochene CSS-Transition vom aktuellen Wert aus weiterläuft, steht nicht in dieser Seite; das ist eine Handwerksregel aus dem Skill `animate`.) | https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/CSS_JavaScript_animation_performance | Original geprüft (ebd.) |
| MDN Browser Compat Data | iOS-Safari: `Document.startViewTransition` ab 18, `@starting-style` ab 17.5, `linear()` ab 17.2, `prefers-reduced-motion` ab 10.1 (Desktop) bzw. iOS 10.3, `interpolate-size` nur Technology Preview, `navigator.vibrate` **nicht unterstützt** | https://github.com/mdn/browser-compat-data | Original geprüft (Repo `2818339`, 4. 12. 2026) |
| Svelte `prefersReducedMotion` (svelte/motion, ab 5.7) | Doku-Beispiel: `transition:fly={{ y: prefersReducedMotion.current ? 0 : 200 }}` | https://svelte.dev/docs/svelte/svelte-motion#prefersReducedMotion | Im installierten Paket nachgelesen (`web/node_modules/svelte/src/motion/index.js`, Svelte 5.59.2) |
| SvelteKit `onNavigate` | Hook vor jeder Client-Navigation, der ein Promise zurückgeben darf. Damit lässt sich `document.startViewTransition` einbinden. | https://svelte.dev/docs/kit/$app-navigation#onNavigate | Im installierten Paket nachgelesen (`@sveltejs/kit/src/runtime/client/client.js:2291`) |
| Apple HIG Motion; WWDC 2018 „Designing Fluid Interfaces“ | – | https://developer.apple.com/design/human-interface-guidelines/motion | **Nicht am Original geprüft** (Host gesperrt). Nur als Sekundärquelle über den Skill `apple-design` im Repo: Bild, Ton und Haptik im selben Frame, Gesten 1 : 1 und unterbrechbar, bei reduzierter Bewegung Überblendung statt Bewegung, ohne Überschwingen. Wird hier nur als Gestaltungsentscheidung (G) genutzt. |
| Emil-Kowalski-Skills (`.claude/skills/`, MIT, Stand `cdc447a`) | Prüfreihenfolge Häufigkeit → Zweck → Tempo → Umsetzung. Oberfläche unter 300 ms, Sheets bis 500 ms. Kein `ease-in` beim Eintreten, kein `scale(0)`. Stagger 30–80 ms. Federn nur bei Gesten oder spielerischen Momenten. Reduzierte Bewegung heißt „sanfter, nicht null“. | `.claude/skills/animate`, `emil-design-eng`, `remove-animations`, `animation-performance` | Projekt-Skills, gelesen. Handwerksregeln, keine Fachquelle. |

**Haptik im Browser:** iOS-Safari kennt `navigator.vibrate` nicht. In der Web-App trägt deshalb nur die sichtbare (und hörbare) Rückmeldung. Die iPhone-App hat über `@capacitor/haptics` die Taptic Engine (`web/src/lib/haptic.js`). Das spricht für Rückmeldungen, die auch ohne Vibration klar erkennbar sind (B1, B3).

### 2.3 Motivation und Belohnung

Aussagen wie „Feiern steigert die Motivation“ oder „variable Belohnung bindet“ sind in dieser Recherche **unbelegt**. Die Quellen dazu waren nicht am Original prüfbar: Zum einen sind die Verlagsseiten gesperrt, zum anderen ist das Thema Gamification einem anderen Teilauftrag zugeordnet. Das Projekt führt zwei Quellen dazu, die projektseitig bereits geprüft sind ([55] Collado-Mateo 2021, [84] Teixeira 2012 in `web/src/lib/sources.js`, nur für Paket 3 und Gamification). Diese Recherche stützt sich nicht auf sie. Alle Feier-Momente in Stufe C sind deshalb **Gestaltungsentscheidungen (G)**: selten, einmalig, nie mit Druck („Serie in Gefahr“), nie als Mitteilung. „Bewegung reduzieren“ nimmt nur die Bewegung weg, nicht die Feier; abschalten lässt sich die Feier über den Schalter aus Gamification K. Bei Schmerz wird nicht gefeiert (Gamification J, Prinzip 12).

---

## 3. Bestandsaufnahme

### 3.1 Tokens

- `web/src/tokens.css:163–167`:
  - `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`
  - `--ease-sheet: cubic-bezier(0.32, 0.72, 0, 1)`
  - `--dur-press: 160ms`, `--dur-fast: 150ms`, `--dur-base: 200ms`
  - dazu `--press-scale` und `--press-shift`
- `design.md` Kapitel 10 nennt weitere Werte (Panel 300 ms, Sheet 500/200 ms), die noch hart im Code stehen.
- Es fehlen: ein langsamer Wert (300 ms), ein Feier-Wert (500–800 ms), eine Feder und eine Kurve für Bewegung im Bild (`ease-in-out`).

### 3.2 Was sich heute bewegt

| Stelle | Datei:Zeile | Was | Dauer, Kurve | Reduzierte Bewegung |
|---|---|---|---|---|
| Druck auf Knöpfe | `web/src/app.css:88–90` | `translateY`/`scale` | 160 ms zurück, 60 ms hinein, `--ease-out` | `:244–246` nur `brightness(.94)` |
| Schalter | `app.css:126/128` | Knopf gleitet | 200 ms | ohne Transition |
| Bottom-Sheet | `web/src/lib/BottomSheet.svelte:50/61/62` | von unten, Hintergrund blendet | 500 ms `--ease-sheet` | `:77–81` nur Deckkraft 150 ms |
| Sheet ab 640 px | `BottomSheet.svelte:72–75` | 24 px + Deckkraft | 200 ms | wie oben |
| Sheet ziehen | `web/src/lib/gesture.js:92/97` | 1 : 1, Gummiband, Schließen bzw. Zurückschnellen | 300 ms `EASE_SHEET` | Geste bleibt, Ausklingen kürzer (`reducedMotion()` `:7`) |
| Rückgängig-Hinweis | `web/src/lib/UndoToast.svelte:13/25/30` | `fly` y 16 px 200 ms `quintOut`, aus `fade` 150 ms; `.toast.up` gleitet mit dem Pausen-Panel (300 ms `--ease-sheet`) | | `fly` mit Dauer 0 (erscheint sofort), Ausblenden bleibt 150 ms; `:34` ohne Gleiten |
| Disclosure | `web/src/lib/Disclosure.svelte:47` | nur der Pfeil dreht sich (200 ms), **der Inhalt springt** | | |
| Tabelle „Sätze je Gruppe“ | `web/src/lib/VolumeTable.svelte:75` | Pfeil 200 ms | | |
| Tab-Leiste | `web/src/lib/TabBar.svelte:57/60/63` | Balken `scaleX` `--dur-base`, Pille Farbe `--dur-fast`, Druck `scale(.94)` | | `:63` |
| Übungs-Picker Details | `web/src/lib/ExercisePicker.svelte:241/250–253` | `page-in` 200 ms, `translateX(24px)` | | nur Einblenden |
| Umsortieren | `web/src/lib/SortList.svelte:46–126` | Ausweichen 200 ms, Ablegen 150 ms, Finger 1 : 1 | | |
| RIR-Zeile | `web/src/lib/RirPicker.svelte:18/52` | `scrollIntoView` smooth, Deckkraft 150 ms | | `auto` |
| Schrittwechsel Einheit | `web/src/routes/einheit/+page.svelte:181–245` | WAAPI `translateX(±24px)` + Deckkraft .4 → 1, 180 ms `EASE_OUT`; Wischen mit Gummiband, Ausklingen 100–220 ms | | `:183` ohne Bewegung |
| Pausen-Panel | `einheit/+page.svelte:1694–1696` | rein 300 ms `--ease-sheet`, raus 200 ms `--ease-out` | | `:1705–1707` |
| Timer-Ring | `einheit/+page.svelte:1628` | nur im Stillstand `stroke-dasharray` 300 ms, solange er läuft ohne Transition | | |
| Fortschrittsbalken | `einheit/+page.svelte:989/1515` | `transition: width .3s` (**Layout-Eigenschaft**) | | `:1706` ohne Transition |
| Pausenbalken | `einheit/+page.svelte:1260–1271` | Breite im 500-ms-Takt (`setInterval` `:952–961`), **springt** | | |
| Wochenkarte Startseite | `web/src/routes/+page.svelte:258/263`, (Baustein `progress` seit 1. 1. 2027 entfernt) | Balken über `transform: translateX`, ohne Transition (springt) | | |

### 3.3 Was heute still ist

- **Seitenwechsel:** keine Übergänge (`+layout.svelte` hat `beforeNavigate`/`afterNavigate` bei `:55/:63`, aber kein `onNavigate` und keine View Transition).
- **Satz erfasst:** Fläche und Häkchen bzw. Pokal schalten um (`einheit/+page.svelte:1118–1130`). Rückmeldung über Haptik (`:323/504/632/669`) und Text.
- **Bestwert live:** Rückmeldung über Toast „Neuer Bestwert …“ und Haptik `success` (`:501–506`). Der Pokal erscheint ohne Bewegung; `design.md` plant `scale(.6→1)` 300 ms.
- **Pausenende:** Ton und Haptik (`:945`), Vorwarnton (`:950`). Im Bild endet der Balken im Takt, dann gleitet das Panel weg (`s.rest = null` `:955`, 200 ms `--ease-out`). Ohne Ton und ohne Vibration erkennt man das Ende nur am Verschwinden.
- **Zusammenfassung:** statisches Häkchen im 72-px-Kreis (`web/src/lib/SessionSummary.svelte:46/93`), Kacheln, „Neue Bestwerte“; keine Bewegung, keine Haptik.
- **Startseite:** Wochenkarte mit Tagen, zwei Balken (Kraft, Zone 2, kein Ring) und Serien-Abzeichen mit Flamme (`web/src/routes/+page.svelte:239–265`, Flamme `:242`). Alles statisch. Die Serie steigt genau dann, wenn das Kraft-Soll der laufenden Woche erfüllt ist (`weekStreak`, `web/src/lib/records.js:106–111`): Wochenziel und Serie ändern sich also im selben Moment.
- **Laden:** nur „Lädt …“ (`web/src/routes/plan/routine/+page.svelte:455`), Skelette gibt es nur im Musterbuch (R7).
- **Musterbuch:** `design/musterbuch.html` zeigt Spinner (0,8 s, reduziert 2,4 s), Skelett-Schimmer und die Bewegungstabelle (`:5337` ff.) sowie bei der Navigationspille „keine Wanderanimation“ (`:5648`).

### 3.4 Befunde am Bestand (unabhängig von neuen Animationen)

1. Der Fortschrittsbalken der Einheit animiert `width` (`einheit/+page.svelte:1515`). Das ist eine Layout-Eigenschaft (bei reduzierter Bewegung aus, `:1706`). Besser `transform: scaleX()` mit `transform-origin: left`. Das Paket „Fortschritt in der Einheit“ (Arbeitsstand, noch nicht auf `main`) baut den Balken zu Segmenten um, animiert dort aber wieder `width .3s` (`.prog .seg i`) und bringt schon einen eigenen Moment „Schritt erledigt“ (`seg-done`: `scaleY(1.8)`, 700 ms, reduziert aus) sowie die Zeilen „Geschafft: …“ und „Gleich: …“ im Pausen-Panel. Bitte dort auf `scaleX` umstellen; diese Bewegungen gehören zu jenem Paket und werden hier nicht noch einmal geplant.
2. Der Pausenbalken springt im 500-ms-Takt. Eine durchgehende lineare Bewegung (`scaleX` von Restzeit bis 0, Dauer = Restzeit) wäre ruhiger und braucht keinen Takt (B3).
3. Das Pausen-Panel verwendet beim Hereinfahren `--ease-sheet`, laut `design.md` `--ease-out`. Das ist ein kleiner Widerspruch; der Code ist stimmig mit dem Rückgängig-Hinweis, der mitgleitet. Empfehlung: `design.md` an den Code anpassen.

---

## 4. Prinzipien

Die ersten fünf gelten schon (`design.md` Kapitel 10), die übrigen sind neu.

1. **Nur `transform` und `opacity`** (sowie `clip-path`/`stroke-dashoffset` für Zeichnen). Kein `width`, `height` oder `top`. Listen rücken über FLIP nach (`animate:flip` aus `svelte/animate`, das nur `transform` setzt), nicht über `slide`.
2. **Unterbrechbar:** Transitions statt Keyframes, wo man mitten drin wieder umschalten kann. Keyframes nur für einmalige Feiern.
3. **Häufige Handgriffe bleiben sofort:** Stepper ±, ±15 s, RIR, Tastatur, Tab-Wechsel. Rückmeldung über Zustand, Text, Ton, Haptik.
4. **Keine Animation auf Daten:** Diagramme, Kurven und Tabellen springen nicht ein. *(Revision: Linie zeichnet sich einmal, E6 c, 14.3; seit 18. 12. 2026 zeichnen und zählen Verlauf-Blöcke einmal, 17.)*
5. **Theme-Wechsel ohne Übergang.**
6. **Tempo (G):** Oberfläche 150–250 ms, Unterseiten bis 300 ms, Sheets bis 500 ms, Feiern einmalig 500–800 ms. Nie länger als 1 s, nie in Schleife, nie länger als 5 s automatisch [WCAG 2.2.2].
7. **Reduzierte Bewegung = sanfter, nicht null:** Überblendung statt Weg, kein Skalieren, kein Überschwingen, kein Konfetti, keine Funken. Die Information bleibt vollständig (Text, Zahl, Häkchen) [WCAG 2.3.3][MDN]. Geprüft wird jede Animation mit `page.emulateMedia({ reducedMotion: 'reduce' })`.
8. **Ein Moment, ein Signal (G):** Bild, Ton und Haptik im selben Frame. Ist der Moment vorbei, endet er still (wie heute bei Ton und Pausenende).
9. **Selten feiern (G):** Feiern nur bei echten Ereignissen (Einheit gespeichert, Soll erreicht, Bestwert, Meilenstein), je Ereignis einmal. Nie bei Rückschritt, nie als Druck, nie in Mitteilungen.
10. **Verbesserung, nicht Voraussetzung:** iOS 15–17 bekommt den heutigen Stand. Kein Polyfill, keine neue Abhängigkeit.
11. **Nicht blinken:** höchstens 3 Wechsel pro Sekunde [WCAG 2.3.1], Funken und Konfetti nur als Weg plus Ausblenden.
12. **Sicherheit vor Feier (G, Regel aus Gamification J):** Kein Feier-Moment (C1–C4, Glanz aus B2) und keine Feier-Haptik, wenn in dieser Einheit ein hoher Schulterwert notiert ist oder der Tipp „Schulterwert steigt“ (`shoulder_rise`) gilt; Schwelle und Ausgestaltung entscheidet Gamification J. Kein Bestwert-Glanz bei Übungen mit einer Belastung unter „Meiden“ (wie Gamification D2). Die Information (Text, Pokal, Zahl) bleibt.

---

## 5. Entscheidungen

Je Gruppe 2–4 Optionen, „a“ ist meist der heutige Stand. **Fett** = Empfehlung. Alle Optionen lassen sich in `vorschlaege.html` auslösen, auch in Zeitlupe und reduziert. Die Filmstreifen unter `shots/` gibt es nur für A1–C4 (Stand 4. 12.).

### A0 Steuerung

- a) **Nur Systemeinstellung „Bewegung reduzieren“** (`prefers-reduced-motion`), kein eigener Schalter.
- b) Zusätzlich ein Schalter „Feier-Animationen“ in Einstellungen → „Im Studio“ (Gerätedaten wie `tl-sound`, in `DEVICE_KEYS`).

Empfehlung **a**: Das passt zur Vereinfachung der Oberfläche (Einfach-Paket) und folgt dem empfohlenen Weg über die Systemeinstellung [WCAG Understanding 2.3.3]. **Überschneidung Gamification K:** Dort wird ein Schalter „Erfolge zeigen“ am Konto empfohlen (K1), der Serie, Meilensteine und Bestwert-Feier abschaltet. Wird K1 gewählt, ist b überflüssig (zwei Schalter für fast dasselbe) und entfällt; b ist nur sinnvoll, wenn K abgelehnt wird.

### Stufe A – Grundbewegungen

**A1 Unterseite öffnen** (z. B. Einstellungen → Trainingsprofil; Tab-Wechsel bleiben in allen Varianten sofort, wie in iOS)
- a) sofort (heute)
- b) **Überblendung 220 ms, die neue Seite kommt 16 px von unten, über View Transitions (iOS 18+), sonst sofort**
- c) iOS-Schieben 300 ms (Seite kommt von rechts, alte rückt nach links)

Empfehlung **b**: Der Übergang hält den Kontext [MDN View Transitions], ohne große Flächen zu verschieben [MDN reduced motion], und ist richtungslos: Er passt auch, wenn „Zurück“ technisch eine Vorwärts-Navigation ist (`PageHeader.svelte:12`, `<a class="back" href>`). Bei c kollidiert der Schub im Safari-Tab mit der Zurück-Wischgeste (doppelte Animation). In der installierten Web-App (`display: standalone`) und in der iPhone-App (Capacitor, `allowsBackForwardNavigationGestures` nicht gesetzt) ist diese Geste nicht eingeschaltet bzw. nicht nachgewiesen; dort geht Zurück über den Knopf, oft per `history.back()` (`plan/+page.svelte:317`, `einstellungen/training/+page.svelte:93`). Deshalb: `popstate` nur im Safari-Tab ohne Übergang, sonst gleich wie vorwärts, damit Hin und Zurück zusammenpassen. Die Tab-Leiste bekommt einen eigenen `view-transition-name`, damit sie stehen bleibt. Reduziert: reine Überblendung 120 ms. **Gegenargument:** Der Skill `remove-animations` streicht Routenwechsel, die „100+ times a day“ vorkommen; hier sind es eher einige Dutzend am Tag, darum bleibt b vertretbar, a ist eine echte Alternative.

**A2 Löschen und Rückgängig** (Routine archivieren, Block im Editor, Körper-Eintrag, Scheiben-Übung)
- a) Zeile verschwindet sofort, Liste springt (heute)
- b) **Zeile blendet aus und klappt zu, 200 ms; Rückgängig klappt sie mit derselben Bewegung wieder auf**
- c) Zeile schiebt nach links weg, dann klappt die Liste zu

Empfehlung **b**: Man sieht, *was* verschwunden ist und wohin Rückgängig es zurückbringt. Umsetzung: die Zeile `out:fade` 150 ms, die übrigen rücken über `animate:flip` (nur `transform`) in 200 ms nach; Rückgängig umgekehrt mit `in:fade`. `slide` (animiert `height`) widerspräche Prinzip 1. Wo die Liste in `SortList.svelte` liegt (Routinen auf /plan), setzt SortList selbst Inline-`transform`; dort ist zu prüfen, ob `flip` und Umsortieren sich stören, sonst nur Deckkraft. c ist mehr Weg ohne mehr Information und sieht aus wie Wischen-zum-Löschen, das es in der App nicht gibt. Reduziert: nur Deckkraft, Liste schließt sofort.

**A3 Aufklappen** (`Disclosure.svelte`, z. B. „Warum fragen wir das?“)
- a) nur der Pfeil dreht sich, Inhalt springt (heute)
- b) **Inhalt blendet ein und rückt 10 px nach, 220 ms (Zuklappen: ausblenden 150 ms); die Höhe springt weiterhin**
- c) Höhe gleitet auf, 250 ms (JS-Messung)

Empfehlung **b**: Das ist billig und kollidiert nicht mit `details`/`summary`. Technik: am `toggle`-Ereignis von `details` eine kurze Web-Animations-Animation des Inhalts (läuft schon unter iOS 15). `@starting-style` (wie in `RirPicker.svelte:53`) ginge nur ab iOS 17.5, und ob es beim Öffnen von `details` greift, ist in Safari ungeprüft; deshalb nicht als einziger Weg. c braucht JS-Messung, animiert die Höhe (Prinzip 1) und ruckelt bei langen Texten. Reduziert: nur Einblenden.

**A4 Ladezustand / Skelett** (R7)
- a) ruhiges Skelett ohne Schimmer
- b) Schimmer 1,6 s endlos (R7-Konzept)
- c) **Schimmer erst nach 300 ms, höchstens 3 Durchläufe (≈ 5 s), dann ruhig**

Empfehlung **c**: Endloser Schimmer neben bedienbarem Inhalt (z. B. eine ladende Karte auf der Startseite) fällt unter WCAG 2.2.2, sobald Laden länger als 5 s dauert, und schlechter Empfang im Studio ist hier der Normalfall. Ein ganzseitiges Skelett ohne Bedienung wäre laut Note zu 2.2.2 ausgenommen; c ist trotzdem ruhiger und einheitlich (G). Die 300-ms-Schwelle verhindert ein Aufblitzen bei schnellem Laden (G). Reduziert: kein Schimmer (wie R7). **Überschneidung R7:** Das ändert das R7-Konzept („Endlosschleife“); bitte dort mitentscheiden.

### Stufe B – Rückmeldung im Training

**B1 Satz erfasst** (Satzknopf im Raster)
- a) Fläche und Häkchen schalten um (heute)
- b) **Fläche sofort und hellt einmal kurz auf (helle Ebene, nur Deckkraft, 320 ms), das Häkchen zeichnet sich in 250 ms**
- c) Fläche wächst als Kreis von der Tippstelle über die ganze Kachel (`clip-path`, 300 ms)

Empfehlung **b**: Der Zustand wechselt im selben Frame wie heute, es gibt also keine Wartezeit. Nur das Zeichen „schreibt sich“ (`stroke-dashoffset`). Das bestätigt den Tipp auch in der Web-App ohne Vibration. **Regeländerung:** `design.md` sagt „Satz erfassen … keine Animation“. b hält den Geist dieser Regel (nichts verzögert, nichts wandert), muss dort aber als Ausnahme eingetragen werden. Wer das nicht will, wählt a. c ist auffälliger, als ein Handgriff verdient, der 20-mal pro Einheit vorkommt. Der Skill `animate` erlaubt bei „Tens of times/day“ nur „Near-imperceptible only — fast and subtle, or nothing“; b liegt an dieser Grenze, c darüber. Reduziert: Häkchen erscheint sofort.

**B2 Bestwert live** (Satz, der den Pokal bekommt)
- a) Pokal `scale(.6 → 1)` 300 ms (Plan aus `design.md`)
- b) **wie a, dazu ein breiter Glanz, der einmal schräg über den Knopf streicht (650 ms)**
- c) wie a, dazu kurze Funken in Rollenfarben
- d) wie b, dazu ein goldener Rand am Bestwert-Satz (nur mit Frage 4)

Empfehlung **b**: Bestwerte sind selten und verdienen einen eigenen Moment. Der Glanz bleibt im Knopf und stört die Nachbarn nicht. c wirkt verspielt und lenkt im Studio vom nächsten Satz ab. Haptik `success` wie heute im selben Frame (`einheit/+page.svelte:504`). Reduziert: nur Pokal und Text, ohne Skalierung und Glanz. Kein Glanz bei Übungen mit Belastung unter „Meiden“ (Prinzip 12). **Überschneidung Gamification D2** („Satzknopf leuchtet einmal auf (600 ms)“, Hinweis in Gold, „vorher → heute“ in der Zusammenfassung): B2b ist die Bewegung dazu; beide zusammen entscheiden, nicht doppelt bauen.

**B3 Pausenende** (Pausen-Panel)
- a) Balken springt im 500-ms-Takt, am Ende Ton und Haptik, Panel gleitet sofort weg (heute)
- b) **Balken läuft durchgehend linear (`scaleX`); am Ende 600 ms Fläche in `--primary` mit „Weiter geht’s“, dann gleitet das Panel weg**
- c) wie b, dazu hüpft die Zahl in den letzten 3 Sekunden
- d) wie b, das Panel strahlt am Ende einmal (nur mit Frage 4)

Empfehlung **b**: Das Ende ist auch ohne Ton sichtbar (stummgeschaltet, Musik, Web-App ohne Vibration). Der Balken braucht keinen Sekundentakt mehr. c ist eine Bewegung im Sekundentakt kurz vor dem Satz, also unruhig; die Vorwarnung erledigt das schon der Ton (`tl-sound-warn`). Regel aus dem Ton-Konzept: Nur ein gerade erreichtes Ende (< 2 s) zeigt den Moment; ist es im Hintergrund abgelaufen, endet es still. Reduziert: Farbwechsel als Überblendung, Panel blendet aus. Das Panel bleibt während der 600 ms sichtbar, aber nicht bedienbar (heute wird es mit dem Ende sofort `inert`); „Weiter“ ist dann nicht mehr nötig. **Überschneidung:** Das Paket „Fortschritt, Zeitschätzung, Pausen-Hinweise“ (Arbeitsstand) bringt Übergangs-Pausen zwischen Schritten, im Panel „Geschafft: …“/„Gleich: …“ und als Mitteilung „Weiter mit <Name>.“; der Endtext von B3 sollte dazu passen („Weiter mit <Name>“ statt „Weiter geht’s“, wenn ein nächster Schritt bekannt ist). E8 bringt die Zeile „Danach“. B3 ändert nur Balken und Endmoment und baut auf deren Stand auf.

### Stufe C – Feiern

**C1 Einheit gespeichert** (`SessionSummary.svelte`)
- a) statisch (heute)
- b) ruhig gestaffelt: Kreis, Häkchen zeichnet sich, Titel, Kacheln nacheinander (50 ms Versatz)
- c) **wie b, dazu zählen die Zahlen in den Kacheln einmal hoch (700 ms)**
- d) wie c, dazu Konfetti einmal
- e) wie b, dazu ein grüner Schein hinter dem Häkchen (nur mit Frage 4)

Empfehlung **c**, mit Vorbehalt: Das ist der eine Moment pro Training, der feiern darf, und du wünschst dir mehr Belohnung. Das Hochzählen lenkt den Blick auf die Werte, ohne zu blinken (G). **Aber:** Es ist eine Ausnahme von „Keine Animation auf Daten“ (`design.md` Kap. 10), und der Skill `remove-animations` nennt Zahlen, die beim Erscheinen neu animiert werden, Dekoration; erlaubt sei nur „a number ticking from old to new on user action“. Wer die Regel nicht aufweichen will, wählt b (Frage 3 in Abschnitt 8). Screenreader lesen sofort den Endwert (Zahl nur optisch zählen, Endwert als verborgener Text daneben). Konfetti (d) wäre der lauteste Effekt der App, käme nach *jeder* Einheit und nutzt sich so ab; außerdem hat Paket 3 Konfetti für Meilensteine ausdrücklich ausgeschlossen (`auswertung-p3.md:200`, `design.md:822`). **Keine Haptik** in C1: Die Zusammenfassung löst heute keine aus, und Paket 3 sieht Haptik `success` nur für einen neuen Meilenstein vor (`auswertung-p3.md:200`); Gamification B3 für „Woche geschafft“. Käme sie nach jeder Einheit, verlöre dieses Signal seinen Wert. Bei Schmerz nur b ohne Kreis-Feier (Prinzip 12). Reduziert: alles steht sofort, ohne Zählen.

**C2 Wochenziel erreicht** (Wochenkarte auf der Startseite, einmal je Woche)
- a) statisch (heute)
- b) **Der neue Tag federt auf und bekommt ein Häkchen, die Zahl rollt, der Kraft-Balken füllt sich, darunter erscheint „Wochenziel erreicht“, zuletzt rollt die Serie (insgesamt ≈ 1 s)**
- c) wie b, dazu eine Welle über die erledigten Tage

Empfehlung **b**: Das ist der Moment, auf den sich die Woche ausrichtet. „Wochenziel“ heißt hier Kraft-Soll erfüllt (wie die Serie). Er kommt einmal pro Woche, beim ersten Öffnen der Startseite nach dem Erreichen. Gemerkt wird das über ein lokales Flag `tl-week-celebrated` (Kontodaten, nicht in `DEVICE_KEYS`; auf einem zweiten Gerät sieht man es noch einmal, das ist harmlos) – es sei denn, Gamification/Paket 3 führen ohnehin einen Feier-Stand am Konto (`users.progress.celebrated`); dann dort mit eintragen statt einen zweiten Mechanismus zu bauen. c wiederholt nur. Reduziert: Endzustand sofort, Zeile blendet ein. Die Vorschau zeigt einen Ring; die App hat einen Balken (`+page.svelte:258`), gebaut wird b am Balken. Ringe wären ein eigener Umbau (Gamification B2 „Wochenringe“). **Überschneidung E3:** Die Heute-Karte bekommt den Zustand „erledigt“, die Wochenkarte wird zum Link. C2 animiert nur den Wechsel in deren Endzustand. **Überschneidung Gamification B3** („Woche geschafft“-Moment: Kalender und Serien-Badge reagieren einmal, Erfolgszeile in der Zusammenfassung): C2 + C4 sind die Bewegung dazu und laufen als **eine** Folge (Tag → Balken → Serie), nicht als zwei Feiern.

**C3 Meilenstein** (Paket 3, Zusammenfassung)
- a) Stand Paket 3: Medaille 0,9 → 1, 300 ms, kein Konfetti
- b) **Medaille mit Feder (leichtes Überschwingen) und einem Strahlenkranz, der einmal aufgeht und verblasst (800 ms)**
- c) Konfetti einmal
- d) wie b, dazu ein goldener Schein hinter der Medaille (nur mit Frage 4)

Empfehlung **b**: Das ist eine Stufe mehr als a, weil Meilensteine seltener sind als Bestwerte, aber ohne Konfetti; so bleibt es bei der P3-Entscheidung. c würde die P3-Entscheidung ändern. Das leichte Überschwingen geht schon mit `cubic-bezier` und y-Werten über 1 (z. B. `cubic-bezier(.34, 1.56, .64, 1)`, auch unter iOS 15); `linear()` (iOS 17.2+) braucht es nur für eine echte Federkurve. Reduziert: nur Einblenden. **Überschneidung Paket 3 (P3-5):** Die Logik (`newlyReached`, `celebrated`) bleibt dort; dieses Konzept liefert nur die Komponente `Celebrate.svelte`.

**C4 Serie** (Serien-Abzeichen „n Wochen in Folge“)
- a) Zahl wechselt (heute)
- b) **Die Zahl rollt einmal hoch (450 ms), die Flamme wächst einmal 1 → 1,35 → 1, das neue Feld in der Wochenreihe springt mit leichtem Überschwingen voll (420 ms) – nur, wenn die Serie gerade gewachsen ist**
- c) wie b, dazu ein oranger Schein hinter der Flamme (1 s) und das neue Feld glüht einmal (nur mit Frage 4)

Empfehlung **b**. Abgelehnt ist eine dauerhaft flackernde Flamme (WCAG 2.2.2, lenkt ab). Keine Bewegung beim Abbruch einer Serie (Prinzip 9). Reduziert: Zahl wechselt sofort. Weil die Serie genau dann steigt, wenn das Wochenziel erreicht ist (`records.js:106–111`), läuft C4 nur als letzter Teil der C2-Folge und braucht kein eigenes Flag. **Überschneidung Paket 3 / Gamification F:** „Serie pausieren“ ändert die Zählung, nicht diese Darstellung.

### Bewusst ohne Bewegung (in der Vorschauseite als eigener Abschnitt)

| Stelle | Warum nicht |
|---|---|
| Stepper ±, kg/Wdh-Eingabe, ±15 s | Hochfrequenz, oft mehrmals pro Sekunde (`design.md` Kap. 10, Skill `remove-animations`); E2 b/c brechen das |
| RIR-Auswahl | Handgriff nach jedem Satz, die Zeile verschwindet ohnehin |
| Tastatur, Fokus | Bewegung bei Tastaturbedienung verzögert nur |
| Tab-Wechsel | iOS wechselt Tabs sofort; Musterbuch: Pille „keine Wanderanimation“ (`musterbuch.html:5648`). Empfohlen bleibt D7a; D7b (Leiste gleitet, Inhalt sofort) passt zu den Regeln, widerspricht aber dem Musterbuch. Ein Zähler am Tab (E8) bewegt sich nur, wenn sich die Zahl ändert, nicht beim Tab-Wechsel; sein Schein (E8c) nur mit Frage 4 |
| Diagramme, Tabellen, Kennzahlen in der Auswertung | Daten springen nicht ein (`design.md` Kap. 10); C1/C2 zählen nur im einmaligen Feier-Moment (C1c nur mit Frage 3), E6 b/c nur mit Frage 5 |
| laufender Timer-Ring | läuft schon flüssig über die Zeit, darüber hinaus keine Effekte (`einheit/+page.svelte:1628`) |
| Dauerbewegung (pulsierende Knöpfe, Flackern, Hintergründe) | WCAG 2.2.2, Akku, Ablenkung im Studio; D16 b/c zeigen das als Gegenbeispiel (rot). Einmalige Flächen-Effekte (F3 b/c) sind keine Dauerbewegung, aber grenzwertig (große Fläche, Alltags-Moment) |
| Scrollen, Parallaxe, Kopfzeile, die beim Scrollen schrumpft | WCAG Understanding 2.3.3 nennt Parallaxe ausdrücklich; deshalb F2c rot. F2b ist erlaubt: Die Leiste blendet einmal ein, wenn eine Schwelle überschritten ist (Zustandswechsel), und folgt nicht dem Scrollweg |
| Theme-Wechsel | `design.md`: ohne Übergang. Aufheben nur mit Frage 6: F1b (Überblenden) passt dann, F1c (Kreis über die ganze Fläche) bleibt grenzwertig |
| Übungsmedien (Videos, Animationen von Übungen) | kein Autoplay in Schleife ohne Stopp (WCAG 2.2.2); gehört zum Paket Übungsmedien |

---

## 6. Umsetzungsplan

### 6.1 PR-Schnitte

**M1 – Grundlagen und Stufe A** (klein bis mittel, ≈ 1 PR)
- Tokens über `web/scripts/tokens/themes.mjs` → `npm run tokens`:
  - `--dur-slow: 300ms`, `--dur-celebrate: 700ms`
  - `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`
  - `--ease-spring` als `linear(…)` mit `@supports`-Rückfall auf `--ease-out`
  - die harten Werte aus `design.md` (Panel 300/200, Sheet 500/200) als Tokens
- `web/src/lib/motion.js` (rein):
  - `reducedMotion()` wandert aus `gesture.js` hierher (`gesture.js` exportiert es weiter, damit bestehende Importe gelten)
  - `prefersReducedMotion` aus `svelte/motion` für Komponenten
  - `canViewTransition()`
  - Helfer `countUp(from, to, ms)` für C
- A1: `onNavigate` in `+layout.svelte` mit `document.startViewTransition` (nur vorwärts, nicht bei `popstate`, nicht zwischen Tabs, nicht bei reduzierter Bewegung → `::view-transition-*` nur Überblendung).
- A2: `fade` + `animate:flip` an den Listen in `/plan`, Routineneditor, `/koerper`, Einstellungen „Im Studio“ (in `SortList` vorher prüfen).
- A3: `Disclosure.svelte` mit WAAPI am `toggle`-Ereignis.
- A4: Skelett-Komponente erst mit R7. M1 legt nur die Regel fest (Schimmer ab 300 ms, höchstens 3 Durchläufe).
- Befund 3.4.1: `.prog` auf `scaleX` umstellen, falls das Fortschritt-Paket es nicht schon tut.
- Lint-Test `web/tests/unit/motion.test.js`, der alle `.svelte` und `app.css` prüft:
  - kein `transition: all`
  - keine Transition oder Animation auf `width`, `height`, `top`, `left`, `margin`
  - jede `@keyframes`/`animation`/`.animate(` in einer Datei mit Zweig für `prefers-reduced-motion` bzw. `reducedMotion()`
  - kein `animation-iteration-count: infinite` außer an einer Ausnahmeliste (Spinner)
  - Vorbild ist der bestehende Hex-Verbot-Test

**M2 – Stufe B (Einheit)** (mittel, nach dem Paket „Fortschritt, Zeitschätzung, Pausen-Hinweise“ und E8)
- B1 Häkchen-Zeichnen im Satzraster (`einheit/+page.svelte:1118–1130`), B2 Pokal und Glanz (an `recordSetIndex` gebunden, nur beim gerade erfassten Satz), B3 Pausenbalken linear und Endmoment (am bestehenden `endFresh` aus `sound.js` festgemacht, damit Bild, Ton und Haptik dieselbe Regel haben).
- Die Haptik bleibt unverändert, nur der Zeitpunkt wird mit dem Bild gekoppelt.

**M3 – Stufe C (Feiern)** (mittel)
- `web/src/lib/Celebrate.svelte` (Kreis/Medaille, Strahlen, optional Funken, alles mit Rollenfarben `--success`, `--record`, `--chart-*`, nur Tokens).
- C1 in `SessionSummary.svelte` (Hochzählen über `Tween` aus `svelte/motion`, nur bei Wahl c; keine Haptik).
- C2 + C4 als eine Folge an der Wochenkarte (`+page.svelte:239–265`) mit `tl-week-celebrated` (Kontodaten) bzw. dem Feier-Stand aus Gamification/Paket 3.
- Alle Feiern hinter dem Schalter aus Gamification K und der Schmerz-Regel aus Gamification J (Prinzip 12).
- C3 wird in P3-5 eingesetzt, sobald Meilensteine gebaut sind; M3 liefert nur die Komponente und die Musterbuch-Seite.

### 6.2 Tests

- **Unit:** `motion.test.js` (Lint wie oben), `countUp` (rein), Flag-Logik für C2 (einmal je Woche und Konto, Kontowechsel löscht), Feier-Sperre bei Schmerz (Prinzip 12), Token-Test (`tokens.mjs --check` deckt die neuen Tokens ab).
- **E2E** (Playwright, neuer Spec `motion.spec.js`, bei 390 px):
  - je Moment ein Lauf normal und einer mit `page.emulateMedia({ reducedMotion: 'reduce' })`
  - Prüfung über `document.getAnimations()`: reduziert keine Animation mit `transform` und Endzustand sofort sichtbar (Text, Häkchen, Zahl); normal nach `await Promise.all(document.getAnimations().map(a => a.finished))` derselbe Endzustand
  - zur Sicherheit gegen Wackeltests: keine Pixelvergleiche während der Animation, nur Endzustände und Eigenschaften
- **Bestehende Specs:** `ui.spec.js` (Touch-Ziele, horizontaler Scroll), `sheets.spec.js`, `session.spec.js`, `studio.spec.js` müssen grün bleiben. Wo Specs direkt nach einem Klick Text prüfen, helfen Playwright-Auto-Waits; wo nötig die Spec mit `reducedMotion: 'reduce'` starten.
- **Sichtprüfung:** hell und dunkel, 390 und 360 px, Zeitlupe über die DevTools; auf einem echten iPhone mit „Bewegung reduzieren“ an und aus (Skill `mobile-native`: auf echter Hardware testen).

### 6.3 Risiken

| Risiko | Gegenmittel |
|---|---|
| iOS 15–17 ohne View Transitions, `@starting-style`, `linear()` | Erkennung per Feature-Test bzw. `@supports`; Rückfall = heutiger Stand |
| Ruckeln auf älteren iPhones, besonders beim Hochzählen und im Satzraster | nur `transform`/`opacity`, kein `will-change` auf Dauer, Zählen über `Tween` (rAF, pausiert im Hintergrund [MDN]) |
| Wackelnde E2E-Tests | Endzustände prüfen, reduziert laufen lassen, keine festen Wartezeiten |
| Doppelte Animation mit der Safari-Zurück-Geste | A1 nur vorwärts, nicht bei `popstate` |
| Feier nutzt sich ab | je Ereignis einmal, C1 ohne Konfetti, C2 einmal je Woche |
| Akku | keine Dauerschleifen; Skelett höchstens 5 s |
| Konflikt mit laufenden Paketen | Reihenfolge in 6.4 |

### 6.4 Abhängigkeiten zu laufenden Paketen

| Paket | Überschneidung | Folge |
|---|---|---|
| Fortschritt in der Einheit, Zeitschätzung, Pausen-Hinweise (läuft) | Segment-Balken (`.prog .seg`, wieder `width`), Moment „Schritt erledigt“ (`seg-done`), Übergangs-Pausen, „Geschafft“/„Gleich“ im Pausen-Panel | M2 erst danach; Befund 3.4.1 (`scaleX`) bitte dort mitnehmen; „Schritt erledigt“ wird hier nicht neu geplant |
| Einfach & Onboarding E1–E9 | E3 Heute-Karte „erledigt“ und Wochenkarte als Link; E8 Supersatz-Partner in den Blick scrollen (ohne Animation bei reduzierter Bewegung) und Pausen-Zeile „Danach“ | C2 animiert den Endzustand von E3; B3 baut auf E8 auf; A0 folgt der Einfach-Leitlinie (kein zusätzlicher Schalter) |
| Redesign R3–R7 | R3/R4 Darstellung und `--press-scale` je Theme; R7 Skelette | Bewegungs-Tokens in denselben Generator; A4 ändert die R7-Regel „Schimmer endlos“ |
| Paket 3 (Meilensteine, Serie pausieren) | P3-5 Feier-Moment, Konfetti-Entscheidung, Haptik in der Zusammenfassung | C3 liefert nur die Darstellung, Logik bleibt in P3; Haptik `success` in der Zusammenfassung nur an einer Stelle einbauen |
| Gamification / Belohnungssystem (anderer Teilauftrag, `../gamification/vorschau.html`) | B „Woche geschafft“ ↔ C2/C4, D2 Bestwert-Moment ↔ B2, F Serie ↔ C4, J Feiern bei Schmerz ↔ Prinzip 12, K Schalter „Erfolge zeigen“ ↔ A0 | Gamification entscheidet *ob/wann*, dieses Konzept *wie*; je Paar gemeinsam entscheiden und einmal bauen |
| Übungsmedien | Videos/GIFs | kein Autoplay in Schleife ohne Stopp (WCAG 2.2.2), reduziert nur Standbild |
| Freunde | – | keine |

---

## 7. Datenschutz und alte Clients

- **Datenschutz:** Animationen laufen nur im Gerät. Es gibt keine neuen Anfragen, keine externen Bibliotheken oder Schriften und keine Telemetrie. Das einzige neue Flag `tl-week-celebrated` (entfällt, wenn der Feier-Stand aus Gamification/Paket 3 genutzt wird) liegt lokal als Kontodaten (wird beim Kontowechsel gelöscht) und enthält nur eine Wochenkennung, keine Gesundheitsdaten. Der Schulterwert wird für Prinzip 12 nur lokal gelesen, nie weitergegeben. Feiern erscheinen nie in Push, lokalen Mitteilungen, CSV oder Apple Health. Die Vorschauseite verwendet nur erfundene Beispielwerte.
- **Alte Clients:** Es gibt keine Schema- oder Datenänderung und kein neues Kontofeld. Alte iPhone-App-Stände, laufende Einheiten und Outbox-Einträge sind nicht betroffen. Ältere iOS-Versionen bekommen den heutigen sofortigen Wechsel.
- **Offline zuerst:** Alle Animationen brauchen kein Netz. Feiern hängen nur an lokal bekannten Daten (Zusammenfassung aus `tl-stats` + Outbox wie heute).

---

## 8. Offene Punkte – Auswahl durch dich

Bitte je Gruppe einen Buchstaben wählen (Empfehlung in Klammern). Ansehen: `vorschlaege.html` („Auslösen“, „In Zeitlupe auslösen“, „Reduziert“) oder die Filmstreifen in `shots/` (nur A1–C4, Stand 4. 12.).

| Gruppe | Thema | Optionen | Empfehlung |
|---|---|---|---|
| A0 | Steuerung | a nur Systemeinstellung · b eigener Schalter „Feier-Animationen“ | a (b entfällt bei Gamification K1) |
| A1 | Unterseite öffnen | a sofort · b Überblendung 220 ms mit 16 px · c iOS-Schieben 300 ms | b |
| A2 | Löschen und Rückgängig | a sofort · b ausblenden und zuklappen · c nach links wegschieben | b |
| A3 | Aufklappen | a nur Pfeil · b Inhalt blendet ein · c Höhe gleitet | b |
| A4 | Skelett | a ruhig · b Schimmer endlos · c Schimmer höchstens 5 s | c |
| B1 | Satz erfasst | a sofort · b Fläche hellt auf, Häkchen zeichnet sich · c Kreis von der Tippstelle | b (mit Frage 1) |
| B2 | Bestwert live | a Pokal wächst · b plus Glanz · c plus Funken · d plus goldener Rand (Frage 4) | b (zusammen mit Gamification D) |
| B3 | Pausenende | a heute · b linearer Balken plus Endmoment „Weiter mit …“ (600 ms) · c plus Hüpfen · d Panel strahlt (Frage 4) | b (nach Paket „Fortschritt“) |
| C1 | Einheit gespeichert | a statisch · b gestaffelt · c plus Hochzählen · d plus Konfetti · e grüner Schein (Frage 4) | c (mit Frage 3), sonst b; seit 18. 12. 2026 c plus Konfetti (Abschnitt 17) |
| C2 | Wochenziel erreicht | a statisch · b Tag, Zahl, Balken, Zeile · c plus Welle | b (zusammen mit Gamification B) |
| C3 | Meilenstein | a P3-Stand · b Feder plus Strahlen · c Konfetti · d goldener Schein (Frage 4) | b |
| C4 | Serie (nur als Teil von C2) | a heute · b Zahl rollt, Flamme und neues Feld einmal · c plus Schein (Frage 4) | b |
| D1–D7 | Leuchten und Glanz | siehe Abschnitt 10 | D1c, D2b, D3b, D4b, D5b, D6c, D7a |
| D8–D16, E1–E9, F1–F6 | weitere Leucht-Ideen, Mikrointeraktionen, Flächen | siehe Abschnitt 11.2–11.4 | je Gruppe dort |

Dazu sechs Ja/Nein-Fragen. Jede zählt nur, wenn eine gewählte Variante sie braucht (blauer Punkt bzw. „braucht zudem Frage N“ in der Zeile „Regeln“); sonst steht in der Antwortzeile „entfällt“:
1. B1b/B1c, E1b/E1c: Soll die Ausnahme „Häkchen zeichnet sich“ in die Bewegungsregeln von `design.md` aufgenommen werden?
2. A4c: Soll die R7-Regel „Schimmer endlos“ auf „höchstens 3 Durchläufe“ geändert werden?
3. C1c, C1d: Soll „Zahlen zählen im einmaligen Feier-Moment hoch“ als Ausnahme von „Keine Animation auf Daten“ in `design.md` stehen?
4. Alle Leucht-Varianten mit blauem Punkt (B2d, B3d, C1e, C3d, C4c, D1c–D16a, E3c, E5c, E8c …): Leuchten – fester Schein auf eigener Ebene, nur Deckkraft bzw. Drehung, einmalig – als Ausnahme aufnehmen?
5. E6 b/c: Diagramme beim Öffnen einmal einwachsen bzw. zeichnen lassen?
6. F1 b/c: Regel „Theme-Wechsel ohne Übergang“ aufheben?

Gemeinsam mit dem Gamification-Vorschlag entscheiden: A0 ↔ K, B2 ↔ D, C2/C4 ↔ B und F, Prinzip 12 ↔ J.

---

## 9. Gegenprüfung (4. 12. 2026)

Geprüft: alle Datei:Zeile-Angaben im Code-Stand `2a1569a`, die Zitate in den geklonten Quell-Repositories (`quellen/`), die Browser-Daten (BCD), die Projekt-Skills, die Konzepte P3, Einfach, Design und den Gamification-Vorschlag sowie den Arbeitsstand des Pakets „Fortschritt“. Die Websites selbst waren auch bei der Gegenprüfung nicht erreichbar.

Korrigiert:
1. Fortschrittsbalken hat einen Zweig für reduzierte Bewegung (`einheit/+page.svelte:1706`); „ohne Zweig“ war falsch.
2. Pausenende heute: Das Panel gleitet sofort weg (`s.rest = null`), es „bleibt“ nicht (B3a); der Balken läuft im 500-ms-Takt, nicht je Sekunde.
3. Die Wochenkarte hat Balken, keinen Ring (C2); Ringe wären Gamification B2.
4. Haptik in der Zusammenfassung: Paket 3 plant sie nur für neue Meilensteine, nicht nach jeder Einheit; C1 ohne Haptik.
5. Serie und Wochenziel ändern sich im selben Moment (`weekStreak`): C2 und C4 laufen als eine Folge.
6. A2 nutzte `slide` (animiert Höhe) gegen Prinzip 1; jetzt `fade` + `animate:flip`.
7. A1: Die Zurück-Wischgeste gibt es im Safari-Tab, in der installierten Web-App und der iPhone-App nach Code-Stand nicht; „Zurück“ ist oft `history.back()`. `popstate` deshalb nur im Safari-Tab ohne Übergang.
8. A3: `@starting-style` am `details`-Inhalt ist in Safari ungeprüft und erst ab iOS 17.5; jetzt WAAPI am `toggle`-Ereignis.
9. A4: WCAG 2.2.2 nimmt reine Lade-Animationen ohne Bedienung aus (Note zitiert); die Begründung ist entsprechend eingeschränkt.
10. C3: Überschwingen geht auch mit `cubic-bezier` unter iOS 15.
11. MDN-Performance-Seite: Die Aussage zur unterbrochenen Transition steht dort nicht; als Skill-Regel gekennzeichnet.
12. Zahl der Gruppen: zwölf, nicht elf. C1b: 50 ms Versatz wie in der Vorschau.
13. Neu: Prinzip 12 (keine Feier bei Schmerz, kein Glanz bei „Meiden“-Übungen) aus Gamification J/D2; Überschneidungen mit Gamification B, D, F, J, K und dem Paket „Fortschritt“ benannt.
14. Neu: Gegenargumente aus den Projekt-Skills zu A1 (Routenwechsel), B1 (Häufigkeit) und C1c (Zahlen beim Erscheinen).

Bestätigt: Tokens (`tokens.css:163–167`), Druck-Zustand und Schalter (`app.css`), Bottom-Sheet und Ziehen, Rückgängig-Hinweis, Disclosure- und Tab-Leisten-Bewegung, Schrittwechsel, Pausen-Panel-Kurven, Timer-Ring, iOS-Ziel 15.0 (`project.pbxproj`, `Package.swift`), Svelte 5.59.2 mit `prefersReducedMotion` seit 5.7.0, `onNavigate` (`client.js:2291`), alle WCAG-, MDN- und Material-Zitate wörtlich, BCD-Werte (Safari: `startViewTransition` 18, `@starting-style` 17.5, `linear()` 17.2, `interpolate-size` nur Preview, `navigator.vibrate` nicht unterstützt), P3-Konfetti-Ausschluss (`auswertung-p3.md:200`, `design.md:822`), E3/E8 (`einfach-onboarding.md:524/529`).

Kein Verstoß gefunden bei: Datenschutz (keine neuen Anfragen, keine personenbezogenen Werte in Konzept und Vorschau; Beispielwerte gekennzeichnet), alten Clients (keine Daten- oder Schemaänderung), Offline zuerst, Tokens statt Hex in der App (die Vorschau bindet die erzeugten Tokens ein), Abhängigkeiten (keine neuen).

---

## 10. Stand 5. 12. 2026: Auslöser je Variante

Anlass: In der Vorschau war oft nicht zu sehen, ob und wann eine Animation läuft, und Effekte wie Leuchten fehlten. Geändert hat sich nur die Vorschau (`vorschlaege.html`), nicht die Empfehlungen der Abschnitte 1–9. Ausnahmen sind die vergrößerten Werte unten und die neue Stufe D.

- **Auslöser:** Unter jedem Handy steht ein großer Knopf „Auslösen“. Jedes Tippen startet den Ablauf von vorn. Ein Balken im Knopf und oben im Handy zeigt den Fortschritt, die Insel im Handy den Stand (Vorher, Läuft mit Stichwort, Nachher). Seit Abschnitt 13 steht „Vorher“ schon vor dem Auslösen da, „Nochmal auslösen“ zeigt es erst 0,6 s lang wieder; die erste Bewegung kommt 350 ms nach dem Auslösen.
- **Wiederholen:** Je Karte „Wiederholen: aus/an“ für eine Schleife, nur auf Wunsch, mit 1,8 s Pause zwischen den Läufen.
- **Im Handy tippen:** Varianten, die auf eine Handlung reagieren (A1, A2, A3, B1, B2, C1, D1, D2, D5, D6, D7), lassen sich auch im Handy antippen. Ein gestrichelter Rahmen mit „hier tippen“ zeigt die Stelle. Der Ablauf beginnt dann im Moment des Tippens, bei D1c wächst der Kreis von der Tippstelle aus.
- **Kein Autoplay:** Ohne Zutun läuft nichts. „Automatisch“ (seit Abschnitt 12 in der Steuerleiste oben) ist standardmäßig aus und spielt dann einmal je Eintritt ins Bild.
- **Volle Bewegung als Vorgabe:** Die Vorschau zeigt die volle Bewegung auch dann, wenn das Gerät „Bewegung reduzieren“ meldet. Ein Hinweis nennt das, und der Schalter „Reduziert“ oben zeigt die reduzierte Fassung (seit Abschnitt 13 schaltet der Schalter im Handy bei A0 die Seite nicht mehr um, sondern ist Teil des A0-Ablaufs). Die Regel für die App (Abschnitt 4) bleibt unverändert.
- **Steuerleiste oben:** Zeitlupe ×1/×4, Reduziert, Automatisch (seit Abschnitt 12) und Darstellung (Auto, Hell, Dunkel). Die Leiste bleibt beim Scrollen sichtbar; seit „Automatisch“ dazukam, hat sie bei 360 und 390 px zwei Zeilen.
- **Vergleichen:** Je Gruppe „Im selben Handy vergleichen“, standardmäßig zugeklappt. Ein Buchstabe spielt die Variante sofort ab, die Empfehlung trägt einen Punkt. „a → b → c nacheinander“ spielt alle Varianten hintereinander.
- **„Was du siehst“:** Je Variante ein Satz dazu, was passiert und wie lange es dauert.
- **Größer und deutlicher:**
  - Satzknöpfe 104 px hoch
  - A1b 16 px statt 8 px, 220 ms
  - A3b 10 px, 220 ms, Zuklappen 150 ms
  - A4 mit 6 s Laden; der Schimmer ist kräftiger, A4c zählt die Durchläufe
  - B2c zwölf Funken in 600 ms
  - B3c 1,15×
  - C2c 10 px plus Leuchten, 80 ms Versatz
  - C4b Zahl rollt 350 ms, Flamme 1,35× (seit Abschnitt 12: 450 ms und Wochenreihe)
  - A2 und C1 jetzt mit echtem Vorher → Nachher (Rückgängig bzw. „Speichern“)
- **Neue Varianten mit Leuchten:**
  - B2d: goldener Rand am Bestwert-Satz
  - B3d: Pausen-Panel strahlt am Ende
  - C1e: grüner Schein hinter dem Häkchen
  - C3d: goldener Schein hinter der Medaille
  - C4c: oranger Schein hinter der Flamme
- **Stufe D · Effekte (neu, Frage 4):** Der Schein steht fest auf einer eigenen Ebene und wird nur über Deckkraft bzw. Drehung animiert. Er leuchtet einmalig, nie dauerhaft. Empfehlung je Gruppe in Klammern:
  - D1 Hauptaktion drücken (c: Leuchtwelle beim Loslassen, nur Starten/Speichern)
  - D2 Knopf wird bereit (b: Schein 700 ms)
  - D3 Lichtlauf um die Heute-Karte (b: einmal 1 s, reduziert nur Schein)
  - D4 Heute → Erledigt (b: Überblenden plus grüner Schein)
  - D5 Schritt fertig im Fortschrittsbalken (b: helle Kante über die erledigten Segmente)
  - D6 Darstellung umschalten (c: Fläche gleitet 320 ms, langsam an und aus)
  - D7 Tab-Leiste (a: wie heute)

  iOS: `conic-gradient` ab iOS 12.1, `@property` ab 16.4 (nicht nötig, die Drehung läuft über `transform`), alles andere über `transform`/`opacity` ab iOS 15. Kein natives Gegenstück nötig.
- **Antwortvorlage:** Sie enthält D1–D7 und Frage 4. (Seit Abschnitt 12 hängt jede Frage an den gewählten Karten, nicht mehr an „überall a“.)
- **Seitenvertrag:**
  - Doctype
  - Tokens auf `:root`, dunkel über `prefers-color-scheme` und `data-theme`
  - Schriften Inter und Archivo eingebettet, keine externen Anfragen
  - `localStorage` nur in `try/catch` (die Seite läuft auch ohne), kein Zugriff auf `top`
  - läuft im Sandbox-iframe (`allow-scripts`)
- **Prüfung (Playwright, 390 × 844 normal, mit `reducedMotion: 'reduce'`, im Sandbox-iframe sowie 360 px dunkel mit „Reduziert“ an):**
  - Alle 59 Auslöser erreichen „Nachher“.
  - Bei jedem unterscheidet sich das Handy zwischen Start und Mitte des Ablaufs, und die Bühne selbst ändert sich sichtbar.
  - Tippen im Handy startet bei allen 36 Varianten mit „hier tippen“.
  - Keine Fehler in der Konsole, keine externen Anfragen, kein waagrechtes Scrollen.

## 11. Stand 5. 12. 2026, zweiter Durchgang: mehr Leuchten, Mikrointeraktionen, Flächen

Rückmeldung: Bei vielen Animationen war kaum ein Unterschied zu sehen, und es fehlten Ideen wie Leuchteffekte an Knöpfen, Rahmen und Hintergründen. Neu sind 24 Ideen mit je drei Varianten (D8–D16, E1–E9, F1–F6). A–C und D1–D7 hat dieser Durchgang nicht angefasst; die Prüfrunde danach (Abschnitt 12) hat sie vergrößert und ihnen dieselben Zeilen „Regeln“ und „iOS“ gegeben.

### 11.1 Aufbau und Technik

- **Gleiche Bedienung wie bisher:**
  - je Variante ein Handy, „Auslösen“, Zeitlupe ×4, „Reduziert“ und „Im selben Handy vergleichen“
  - bei Eingaben tippst du auch direkt im Handy auf „hier tippen“
  - Inhaltsverzeichnis oben; neue Gruppen sind orange umrandet
- **Je Variante:**
  - „Was du siehst“ mit Dauer
  - Zeile „Regeln“ als Ampel in Textform: grün passt · blau passt, wenn die genannte Frage mit Ja beantwortet ist · gelb grenzwertig (mit Grund) · rot bricht (mit der Regel); rot nur, wenn der Text mit „bricht“ beginnt
  - dazu Tut, Reduziert, Nervt, Aufwand und eine Zeile „iOS: …“
- **Empfehlung:**
  - jede Stufe endet mit einem Kasten „Empfehlung“
  - empfohlene Varianten heißen auf der Karte „Empfehlung · <Name>“
- **Leuchten:**
  - Der Schein ist ein fester `box-shadow` auf einer eigenen Ebene (`.fx`), animiert wird nur deren Deckkraft.
  - Ein Lichtlauf dreht einen `conic-gradient`; „Rand füllt sich“ (D10) nutzt `@property` (iOS ab 16.4, davor einfacher Schein).
  - Kein `box-shadow` wird animiert, keine neuen Bibliotheken, nur CSS und Web Animations API.
- **Gegenbeispiel D16:**
  - b/c pulsieren ohne Ende und verstoßen gegen WCAG 2.2.2 (Bewegung über 5 s ohne Pause/Stopp) und „Bewusst ohne Bewegung“.
  - Der Knopf „Stopp“ erscheint im Handy, nach 30 s halten sie von selbst an. Seit Abschnitt 13 steht „Stopp“ in einer eigenen Zeile unter dem Inhalt (überdeckt nichts), und die Schleifen halten auch an, sobald das Handy aus dem Bild gescrollt ist.
  - Beides gibt es nur auf der Vorschauseite, nie in der App.
- **Neue Fragen in der Antwortvorlage:**
  - Frage 5 (E6 b/c): Diagramme einmal einwachsen lassen als Ausnahme von „Keine Animation auf Daten“?
  - Frage 6 (F1 b/c): Regel „Theme-Wechsel ohne Übergang“ aufheben?
  - Braucht keine gewählte Karte die Frage, steht „entfällt“ in der Zeile (gilt seit Abschnitt 12 für alle sechs Fragen).

### 11.2 Stufe D · weitere Leucht-Ideen (D8–D16)

| ID | Idee | Varianten mit Regel-Ampel | Empfehlung |
|---|---|---|---|
| D8 | Bestätigen: gespeichert | **a** heute – passt<br>**b** Glühring – passt, wenn Frage 4 (Leuchten als Ausnahme) mit Ja beantwortet ist<br>**c** Lichtkante – grenzwertig: verzögert die Rückmeldung (Prinzip „Rückmeldung im selben Frame“) | D8b |
| D9 | Kennzahl-Kachel erreicht das Soll | **a** heute – passt<br>**b** Rand leuchtet – passt, wenn Frage 4 (Leuchten als Ausnahme) mit Ja beantwortet ist<br>**c** Rahmen zeichnet sich – passt | D9b |
| D10 | Wochenziel erreicht: Lauflicht um die Karte | **a** heute – passt<br>**b** Zwei Lichter – grenzwertig: 1,2 s liegt über „Leuchten einmalig 500–900 ms“ (Prinzip 6)<br>**c** Rand füllt sich – passt | D10c |
| D11 | Akzentband der Heute-Karte | **a** heute – passt<br>**b** Glanz übers Band – grenzwertig: Glanz ohne Anlass (Prinzip „Bewegung erklärt einen Wechsel“)<br>**c** Band strahlt – bricht Regel „Schein nie unter Text“ (Kontrast sinkt kurz) | D11a |
| D12 | Cardio-Timer: Ring am Ende | **a** heute – passt<br>**b** Ring leuchtet – passt, wenn Frage 4 (Leuchten als Ausnahme) mit Ja beantwortet ist<br>**c** Lichtpunkt – grenzwertig: verzögert „fertig“ um 0,9 s, und Bewegung im Kreis deutet „läuft“ statt „fertig“ | D12b |
| D13 | Chip auswählen | **a** heute – passt<br>**b** Schein – grenzwertig: Leuchten für eine Routine-Eingabe (Prinzip „feiert nur Seltenes“); braucht zudem Frage 4<br>**c** Licht steigt – grenzwertig: 380 ms für eine häufige Eingabe (Prinzip 6: 150–250 ms) | D13a |
| D14 | Pulsgurt verbunden | **a** heute – passt<br>**b** Schein am Herz – passt, wenn Frage 4 (Leuchten als Ausnahme) mit Ja beantwortet ist<br>**c** Funkwelle – grenzwertig: Wellen deuten Suchen statt Verbunden | D14b |
| D15 | Upload fertig | **a** heute – passt<br>**b** Schein an der Wolke – passt, wenn Frage 4 (Leuchten als Ausnahme) mit Ja beantwortet ist<br>**c** Zeile wischt grün – grenzwertig: große Fläche für Status ohne Handlungsbedarf (Einfach, Ebene 1 Punkt 6) | D15b |
| D16 | Gegenbeispiel: Dauerleuchten | **a** einmal leuchten – passt, wenn Frage 4 (Leuchten als Ausnahme) mit Ja beantwortet ist<br>**b** pulsiert dauerhaft – bricht Regel WCAG 2.2.2 (Dauerbewegung über 5 s ohne Stopp) und „Bewusst ohne Bewegung“<br>**c** Rand atmet dauerhaft – bricht Regel WCAG 2.2.2 (Dauerbewegung) und „Bewusst ohne Bewegung“ (Hintergrund/Rahmen) | D16a |

**Empfehlung für die neuen Leucht-Gruppen D8–D16**

- In die App (mit Frage 4): D8b Glühring beim Speichern, D9b Kachel-Rand, D10c Rand füllt sich, D12b Timer-Ring, D14b Gurt verbunden, D15b Upload fertig, D16a einmal leuchten.
- Bleibt wie heute: D11a Akzentband (D3b leuchtet dort schon), D13a Chips (zu häufig).
- Nicht: D11c (Schein über Text), D16b/c (Dauerleuchten, WCAG 2.2.2). Grenzwertig, nur wenn sie dir sehr gefallen: D8c, D10b, D12c, D13b/c, D14c, D15c.
- Gesamt: höchstens ein Leuchten je Bildschirm und Moment; zusammen mit D1–D7 bleibt es bei einmaligen Momenten.

### 11.3 Stufe E · Mikrointeraktionen (E1–E9)

| ID | Idee | Varianten mit Regel-Ampel | Empfehlung |
|---|---|---|---|
| E1 | Checkliste abhaken | **a** heute – passt<br>**b** Häkchen zeichnet sich – passt, wenn Frage 1 (Häkchen zeichnet sich) mit Ja beantwortet ist<br>**c** Pop und Strich – grenzwertig: Durchstreichen und Blässe senken die Lesbarkeit; braucht zudem Frage 1 | E1b |
| E2 | Stepper: Zahl ändert sich | **a** heute – passt<br>**b** Zahl rollt – bricht Regel „Häufige Handgriffe (Stepper) bleiben sofort“<br>**c** Knopf blitzt – bricht Regel „Häufige Handgriffe (Stepper) bleiben sofort“ | E2a |
| E3 | Schalter umlegen | **a** heute – passt<br>**b** Feder – grenzwertig: 480 ms (Prinzip 6: Oberfläche 150–250 ms)<br>**c** Schalter leuchtet – passt, wenn Frage 4 (Leuchten als Ausnahme) mit Ja beantwortet ist | E3a |
| E4 | Auswahlkarte tippen | **a** heute – passt<br>**b** Karte springt – passt<br>**c** Füllung vom Finger – passt | E4b |
| E5 | Ungültige Eingabe | **a** heute – passt<br>**b** Schütteln – grenzwertig: Bewegung ohne Ortswechsel (MDN: Schwindel-Auslöser bei manchen)<br>**c** Rand leuchtet rot – passt, wenn Frage 4 (Leuchten als Ausnahme) mit Ja beantwortet ist | E5c |
| E6 | Diagramm erscheint | **a** heute – passt<br>**b** Balken wachsen – bricht heute die Regel „Keine Animation auf Daten“; passt, wenn Frage 5 (Diagramme als Ausnahme) mit Ja beantwortet ist<br>**c** Linie zeichnet sich – bricht heute die Regel „Keine Animation auf Daten“; passt, wenn Frage 5 (Diagramme als Ausnahme) mit Ja beantwortet ist | E6a |
| E7 | Liste erscheint | **a** heute – passt<br>**b** gestaffelt – grenzwertig: zusammen über 300 ms (Prinzip 6)<br>**c** blendet ein – passt | E7a |
| E8 | Zähler am Tab (neue Idee) | **a** nur Zähler – passt<br>**b** Zähler hüpft – passt<br>**c** Schein – passt, wenn Frage 4 (Leuchten als Ausnahme) mit Ja beantwortet ist | E8b |
| E9 | Rückgängig mit Restzeit | **a** heute – passt<br>**b** Restzeit-Balken – passt<br>**c** Ring – passt | E9b |

**Empfehlung für Stufe E**

- In die App: E1b Häkchen (wie B1b), E4b Auswahlkarte, E5c Rand leuchtet rot, E8b Zähler (falls du den Zähler willst), E9b Restzeit-Balken.
- Bleibt wie heute: E2a Stepper, E3a Schalter (gleitet schon), E6a Diagramme, E7a Liste.
- Nicht: E2b/c (Stepper, zu häufig). E6b/c nur, wenn du Frage 5 mit Ja beantwortest. Grenzwertig: E1c, E3b, E5b, E7b. E3c nur mit Frage 4.

### 11.4 Stufe F · Hintergründe und Flächen (F1–F6)

| ID | Idee | Varianten mit Regel-Ampel | Empfehlung |
|---|---|---|---|
| F1 | Hell/Dunkel wechseln | **a** heute – passt<br>**b** Überblenden – ändert die Regel „Theme-Wechsel ohne Übergang“; passt, wenn Frage 6 mit Ja beantwortet ist<br>**c** Kreis vom Schalter – grenzwertig: bewegt die ganze Fläche als Kreis (MDN: Schwindel-Auslöser); braucht zudem Frage 6 | F1b |
| F2 | Kopfzeile beim Scrollen | **a** heute – passt<br>**b** Leiste blendet ein – passt<br>**c** Titel schrumpft – bricht „Bewusst ohne Bewegung“: an das Scrollen gekoppelte Bewegung (Kopfzeile, die beim Scrollen schrumpft) | F2b (seit 18. 12. 2026 zusätzlich: großer Kopf blendet beim Scrollen weg, Abschnitt 17) |
| F3 | Fläche beim Speichern | **a** heute – passt<br>**b** flutet grün – grenzwertig: färbt die ganze Fläche hinter dem Inhalt für einen Alltags-Moment (Prinzip „feiert nur Seltenes“)<br>**c** Welle vom Knopf – grenzwertig: die grüne Welle bewegt eine große Fläche (MDN: Schwindel-Auslöser), für einen Alltags-Moment zu viel | F3a |
| F4 | Hintergrund hinter einem Sheet | **a** heute – passt<br>**b** Zurückweichen – bricht Studio-Form (eckig) und bewegt eine große Fläche bei jedem Sheet<br>**c** Unschärfe – grenzwertig: `filter` ist nicht `transform`/`opacity` (Prinzip „nur günstige Eigenschaften“) | F4a |
| F5 | Karte drücken | **a** heute – passt<br>**b** Rand beim Drücken – passt<br>**c** Anheben – bricht Studio-Regel „flach, Rand statt Schatten“ | F5b |
| F6 | Offline-Hinweis erscheint | **a** heute – passt<br>**b** Hinweis gleitet – passt<br>**c** unten – grenzwertig: kann eine Aktion verdecken (Einfach: Hinweise verdecken keine Aktion) | F6b |

**Empfehlung für Stufe F**

- In die App: F1b Überblenden (mit Frage 6), F2b Leiste beim Scrollen, F5b Rand beim Drücken, F6b Hinweis gleitet.
- Bleibt wie heute: F3a (D8 bestätigt schon am Knopf), F4a (Abdunkeln).
- Nicht: F2c (Kopfzeile schrumpft beim Scrollen), F4b (runde Ecken, große Bewegung), F5c (Schatten). Grenzwertig: F1c (große Fläche, braucht Frage 6), F3b, F3c (Welle), F4c, F6c.

### 11.5 Was in die App käme (Vorschlag, wartet auf deine Auswahl)

Nur einmalige Momente, je Bildschirm höchstens ein Leuchten (G). Fast alle Leucht-Ideen brauchen Frage 4; E1b braucht Frage 1, F1b Frage 6:

| Datei | Ideen |
|---|---|
| `app.css` (Ebene `.fx` mit festem Schein in `--success-ink`, `--primary` bzw. `--destructive-ink`) | D8b, D9b, D12b, D14b, D15b, D16a, E5c |
| `Card` | F5b |
| `ChoiceCard.svelte` | E4b |
| Checklisten-Schritt der Einheit | E1b, nach B1b |
| `TabBar.svelte` | E8b, nur wenn ein Zähler erwünscht ist |
| `UndoToast.svelte` | E9b |
| Kopfzeile der Tab-Seiten | F2b |
| Offline-Hinweis | F6b |
| `appearance.js` mit View Transition | F1b, nur mit Frage 6 |

D10c gehört zum Paket „Heute erledigt“ bzw. zur Startseite.

Bleibt, wie es heute ist: Stepper, Schalter, Diagramme, Listen, Chips, Akzentband, Sheet-Hintergrund, Speichern-Fläche.

**iOS:**
- Alles läuft im WKWebView mit `transform`/`opacity`/`clip-path` ab iOS 15.
- Ausnahmen: `@property` ab 16.4 (D10, mit Rückfall), View Transitions ab iOS 18 (F1, davor sofort wie heute).
- Kein natives Gegenstück nötig; das Plugin `Appearance` bleibt unverändert.

### 11.6 Prüfung (Playwright, 72 neue Auslöser)

Geprüft in vier Durchläufen:
- 390 × 844 hell
- 390 × 844 dunkel
- im Sandbox-iframe (`allow-scripts`)
- 360 × 780 dunkel mit „Reduziert“

Ergebnisse:
- **Auslöser:** Jeder erreicht „Nachher“. D16 b/c melden „pulsiert weiter · Stopp“; nach „Stopp“ steht die Bühne still.
- **Bewegung:** Bei jedem Auslöser ändert sich die Bühne gegenüber dem Start sichtbar, zwischen gut 1 000 und 75 000 Pixeln.
- **Varianten:**
  - Die Varianten einer Idee wurden zu gleichen Zeitpunkten verglichen, alle 70 ms, Kleinteiliges zusätzlich in Zeitlupe ×4. Sie unterscheiden sich mindestens in einem Zeitpunkt sichtbar.
  - Bei kleinen Bedienelementen bleibt der Unterschied klein: E3 b/c (Schalter), E4 a/b (Karte springt), E5 a/b (Schütteln). Dort hilft die Zeitlupe.
  - Mit „Reduziert“ fallen die Varianten wie beabsichtigt auf dieselbe ruhige Form zusammen.
- **Seite:**
  - keine Fehler in der Konsole
  - keine externen Anfragen
  - kein waagrechtes Scrollen bei 360 und 390 px
  - Schriften geladen
- **Behobene Fehler:**
  - `$$` in den neuen Demos ging beim Zusammenbauen verloren, weil `String.replace` `$$` als `$` deutete (E6, E7, D14).
  - Drei Abläufe zeigten ihren Startzustand schon vor dem Auslösen (`fill: 'both'` mit Verzögerung: D10b Lichtpunkt, E3c gestreckter Knopf, E4b verkleinerte Karte).

## 12. Stand 5. 12. 2026, zweite Prüfrunde: sichtbar machen, Regeln für alle, Antwortvorlage

Anlass: Ein unabhängiger Prüfer hat die Seite gemessen. Viele Varianten änderten zu wenig, in der Hälfte der Abläufe stand das Handy beim 40-%-Bild noch still, und Paare einer Gruppe sahen gleich aus. Dazu fehlten Regeln- und iOS-Zeilen bei den alten Gruppen, und die Antwortvorlage fragte Dinge ab, die keine gewählte Karte brauchte. Geändert sind nur die Vorschauseite und dieses Konzept; die Empfehlungen bleiben, die Werte in den Abschnitten 1–11 sind an die Seite angeglichen.

### 12.1 Zeitablauf

- Die erste Bewegung kommt jetzt nach 250 ms statt nach 450 ms Vorlauf plus Gruppenverzögerung. Der Finger erscheint 150 ms vorher, die Insel zeigt dann „Läuft“.
- Gruppen, die auf ein Tippen reagieren, starten im Moment des Tippens.
- Erwartet war, dass das 40-%-Bild damit bei allen Abläufen mitten in der Bewegung liegt (Ausnahme A4a). **Das stimmte nicht:** Die dritte Prüfrunde fand bei 50 von 131 Abläufen im 40-%-Bild noch den Startzustand. Ursache und Abhilfe: Abschnitt 13.1.

### 12.2 Deutlicher

- **Finger:** 44 px mit Kern in `--primary`.
- **B1:**
  - b hellt die Fläche einmal auf (320 ms, nur Deckkraft) und zeichnet das Häkchen in 250 ms.
  - c lässt einen Kreis von der Tippstelle über die ganze Kachel wachsen (300 ms).
- **B2b:** breiterer, hellerer Glanz (650 ms).
- **C2b:** die Folge auf 1 s verdichtet.
- **C3:** Medaille und Strahlen größer.
- **C4 neu gebaut:**
  - große Serienzahl mit Wochenreihe (vier volle Felder, das fünfte füllt sich)
  - a sofort
  - b Zahl rollt 450 ms, Flamme 1,35×, Feld springt mit Überschwingen voll
  - c dazu Schein und glühendes Feld
- **D3b:** Rand 6 px, Lichtlauf 1 s mit längerem Schweif.
- **D5b:** breitere Kante, 700 ms.
- **D6c:** 320 ms, langsam an und aus.
- **D7b:** Balken und Icon-Fläche gleiten gemeinsam.
- **D9:** Kacheln mit großer Zahl und Erfolgs-Tönung.
- **D12:** Ring 164 px mit eigenem Lichtpunkt.
- **D14, D15:** größere Zeilen mit Tönung im Endzustand.
- **E1:**
  - Zeile tönt sich grün
  - c mit Pop, Strich und Blässe
- **E3:**
  - Schalter 92 × 52
  - b federt (480 ms)
  - c leuchtet (Frage 4)
- **E5b:** schüttelt ±24 px.
- **E8:**
  - Zähler 38 px
  - b springt 14 px hoch und wächst auf 170 %
- **Lesbarkeit:** Weiß-Überlagerungen kräftiger (D2c-Glanz, Satz-Aufhellung).

### 12.3 Regeln und iOS für alle 133 Varianten

- **Zeile „Regeln“:** Auch A0–D7 haben sie jetzt, mit vier Farben:
  - grün: passt
  - blau: passt, wenn die genannte Frage mit Ja beantwortet ist
  - gelb: grenzwertig
  - rot: bricht eine Regel
- **Rot:** nur, wenn der Text mit „bricht“ beginnt. Rot sind A3c, A4b, C1d, C3c, D11c, D16b/c, E2b/c, F2c, F4b, F5c.
- **Geänderte Einstufungen:**
  - F2c rot (an das Scrollen gekoppelt)
  - F1c, F3b, F3c gelb
  - E6 b/c, F1b und die Leucht-Varianten blau
- **Zeile „iOS“:**
  - Jede nennt Technik, die WebKit-Version und den Stand in der App (WKWebView, ab iOS 15).
  - Keine Zeile ist mehr nur „läuft“.
  - Die Texte kommen aus gemeinsamen Bausteinen (`skript/trigger/neu/ios.mjs`).
- **Quellen der Zeilen:** Die alten Gruppen stehen in `skript/trigger/neu/alt.mjs`, die neuen in `neu/def.mjs`.

### 12.4 Antwortvorlage

- **Fragen hängen an den Karten:** Jede Karte trägt die Fragen, die sie braucht (aus „Frage N“ in ihrer Regeln-Zeile). Eine Frage zählt nur, wenn eine gewählte Karte sie braucht.
- **Sonst:** Die Frage steht in der Vorlage als „entfällt“ und ist in der Liste grau mit „entfällt bei deiner Auswahl“. Das gilt für alle sechs Fragen, auch für 1 (bisher immer gefragt) und 3 (bisher nur bei C1c).
- **Fragetexte:** Sie nennen jetzt die Varianten, um die es geht.

### 12.5 Bedienung

- „Automatisch“ steht in der festen Leiste oben. Die Leiste hat bei 360 und 390 px dadurch zwei Zeilen.
- Mindestens 44 px groß sind jetzt:
  - die Sprungmarken im Inhaltsverzeichnis
  - Löschen in A2
  - die Chips in D2
- Beim Vergleichen im selben Handy steht „a → b → c nacheinander“ über dem Handy.

### 12.6 Prüfung (Playwright)

Fünf Durchläufe mit je 131 Auslösern (A0 hatte damals keinen; seit Abschnitt 13 sind es 133):
- 390 × 844 hell
- 390 × 844 dunkel
- 360 × 740
- mit `reducedMotion: 'reduce'`
- im Sandbox-iframe

Ergebnisse:
- **Auslöser:** Alle erreichen „Nachher“.
- **Seite:**
  - keine Konsolenfehler
  - keine externen Anfragen
  - kein waagrechtes Scrollen
  - Schriften geladen
- **Zeilen:** Jede Karte hat eine Regeln- und eine iOS-Zeile.
- **Größte Änderung je Variante** (Anteil der Handyfläche, 390 px hell): mindestens 2,7 %, im Mittel (Median) 18 %. **Berichtigt in 13.6:** Die 2,7 % galten nur mit dem eingeblendeten Finger; ohne Finger, Insel und Zeitleiste lag F5a bei 0 %, C4a, D1a, E8a und E2a unter 2 %.
- **40-%-Bild:** Es zeigt bei allen Abläufen Bewegung außer bei A4a (absichtlich ruhig). **Falsch, siehe 13.1 und 13.6.**
- **Paare im selben Handy, gleiche Zeitpunkte:**
  - Alle 43 Gruppen bei ×1. Die knappen Gruppen (B1, C4, D1, D2, D3, D5, E3, E4, E5, E8, F5) zusätzlich in Zeitlupe ×4, weil Playwright bei ×1 nur alle 100–150 ms ein Bild macht und kurze Glanzläufe verpasst.
  - Alle Paare liegen über 2 %. **Berichtigt in 13.6:** E2a/E2b lag bei etwa 2 % (hell 2,2 %, dunkel 1,95 %), E9b/E9c und E7b/E7c bei 360 px darunter.
  - Die kleinsten Werte: E8a/E8b 2,1 %, E4b/E4c 2,3 %, C4a/C4b 2,4 %.
- **Bewusst klein bleiben die „a“-Varianten,** die den heutigen Stand zeigen: C4a, E8a, F5a, D1a. Sie wechseln nur sofort oder zeigen nur den Finger.

## 13. Stand 5. 12. 2026, dritte Prüfrunde

Ein unabhängiger Prüfer hat die Seite mit Playwright nachgemessen (ohne Insel, Zeitleiste und Finger, nur die Handyfläche). Neun Befunde, alle an der Ursache behoben.

### 13.1 Zeitablauf: das 40-%-Bild zeigt jetzt Bewegung

- **Befund:** Bei 50 von 131 Abläufen zeigte das Bild bei 40 % der Dauer noch den Startzustand; Varianten-Paare sahen dort fast gleich aus. „Vorher“ war bei ×1 nur 100 ms zu sehen.
- **Ursache:** Die Dauer eines Ablaufs zählte den eingeblendeten Finger und eine lange Haltezeit mit, ein Sprung ohne Bewegung (heutiger Stand) hatte gar keine Dauer. Bei kurzen Bewegungen lag 40 % deshalb vor dem ersten Schritt.
- **Neues Zeitmodell** (`script.html`):
  - erste Bewegung 350 ms nach dem Auslösen (`FIRST`; die Insel zeigt sofort „Läuft“, der Finger kommt in dieser Zeit),
  - nach dem letzten Schritt 525 ms halten (`HOLD` = 1,5 × `FIRST`; dann liegt 40 % des Ablaufs bei jeder Länge der Bewegung bei 40 % der Bewegung),
  - ein Sprung ohne Bewegung zählt mit 500 ms (`EVT`; das 40-%-Bild liegt dann 200 ms nach dem Sprung),
  - der Finger ist nur Hinweis: Er zählt nicht zur Dauer und hält das Ende nicht auf.
- **„Vorher“:** Steht im Ruhezustand schon da (Insel „Vorher“). „Nochmal auslösen“ zeigt es erst 0,6 s lang (`PRE`, zählt nicht zur Dauer), danach läuft der Ablauf.
- **Gekürzte Vorgeschichte:** E3 schaltet nach 520 statt 700 ms, der Timer in E1/E4 beginnt bei 0:01 statt 0:03.
- **Grenze:** Bei zweistufigen Abläufen (erst Satz, dann Pause; erst Eingabe, dann Rückmeldung) liegt das 40-%-Bild im ersten, gemeinsamen Schritt. Die Varianten unterscheiden sich dort erst im zweiten Schritt; im Vergleich „zeitgleich“ (13.6) sind sie deutlich verschieden.

### 13.2 A0 hat einen Auslöser

- A0a und A0b sind jetzt zwei Karten mit Handy, Knopf „Auslösen“, „Was du siehst“, Regeln- und iOS-Zeile.
- Ablauf: erst ein Satz wie ohne Schalter (bei A0b mit Feiern), dann tippt der Finger auf „Bewegung reduzieren“ (A0a, iPhone-Einstellung) bzw. „Feiern“ (A0b, Schalter in der App), dann derselbe Satz mit Schalter.
- Der Schalter im Handy steuert nicht mehr die ganze Seite; dafür bleibt „Reduziert“ in der festen Leiste.
- Damit hat die Seite 133 Auslöser.

### 13.3 Deutlichere Unterschiede

- **E2:** Gewichtszahl im Stepper 64 px statt 40 px, damit Rollen (b) und Wechsel mit Schein (c) sichtbar auseinandergehen.
- **E9:** Rückgängig-Balken 7 px hoch, Ring 30 px mit Strich 4.
- **F5a (heute):** Neben dem Druck ohne Rückmeldung erscheint das Etikett „Heute: keine Rückmeldung“. Vorher änderte sich ohne Finger nichts (0 %).
- **D8c:** Die Lichtkante läuft jetzt gleichmäßig (linear) statt mit langsamem Anfang und Ende; vorher war sie im Mittelbild schon vorbei und der Knopf noch orange (0 %).
- **F1c:** Der Kreis wächst mit Ausklingen (ease-out) statt ease-in-out; vorher war er bei 40 % noch fast unsichtbar.

### 13.4 E6b/E6c: Regeln-Zeile

Die Zeile war blau („passt“), begann aber mit „bricht“. Jetzt: „passt, wenn du Frage 5 (Diagramme als Ausnahme) mit Ja beantwortest … Bei Nein fällt die Variante weg.“ Die Antwortvorlage hängt E6b/c weiter an Frage 5.

### 13.5 D16: Schleifen

- „Stopp“ steht in einer eigenen Zeile unter dem Inhalt und überdeckt „Diese Woche · 1/2“ nicht mehr.
- Schleifen halten an, sobald ihr Handy aus dem Bild gescrollt ist (Insel „angehalten: aus dem Bild“), sonst nach 30 s.

### 13.6 Prüfung (Playwright, nach den Änderungen)

Gleiches Werkzeug wie der Prüfer (`run.cjs`: Insel, Zeitleiste und Finger ausgeblendet, Anteil geänderter Pixel der Handyfläche), 133 Karten je Durchlauf. Bei ×1 macht Playwright nur alle 120–300 ms ein Bild und misst die Zeit erst nach dem Bild; deshalb zählt die Zeitlupe ×4 als Beleg, ×1 als Gegenprobe.

- **Auslöser:** Alle 133 Karten haben einen Knopf, alle erreichen „Nachher“; A0a und A0b ändern sich beim Tipp auf den Schalter um 10,6 bzw. 6,3 % (dunkel 30,7 bzw. 19,6 %).
- **Seite:** keine Konsolenfehler, keine externen Anfragen, kein waagrechtes Scrollen bei 360, 390 und 1280 px, im Sandbox-iframe ebenso.
- **40-%-Bild** (Änderung gegen das erste Bild unter 0,5 %): bei ×4 hell, dunkel und 360 px nur noch A4a (Skelett, absichtlich ruhig); bei ×1 hell ebenso nur A4a. Vorher 50 von 131. Bei ×1 dunkel bzw. 360 px treffen einzelne kurze Abläufe (A1b/c, E1a, F4b, E7a u. a.) zufällig kein Bild in der Bewegung; bei ×4 zeigen sie Bewegung.
- **Größte Änderung je Variante** (ohne Finger): Median 15,5 % (hell), 20 % (dunkel). Unter 2 % bleiben nur die heutigen Stände C4a (1,35 %), D1a (1,39 %) und E8a (1,48 %): Sie wechseln nur eine Zahl bzw. einen Rand sofort, genau das zeigen sie. Bei ×1 liegt C4b einmal knapp darunter (1,9 %, Zahl rollt in einer kleinen Kachel).
- **Varianten-Paare:**
  - Zeitgleiche Bilder bei ×4 hell: alle 143 Paare über 2 %, das kleinste E2a/E2b mit 4,3 % (vorher etwa 2 %).
  - Bei ×4 dunkel B3b/B3c 1,5 %, bei ×4 360 px E4a/E4b 1,6 % (die Karte in E4b springt nur um 8 %, das ändert wenige Pixel); alle anderen über 2 %.
  - Gleiches 40-%-Bild (unter 1 %) haben 30 Paare bei 390 px hell, 31 bei 390 px dunkel, 24 bei 360 px, am Desktop 1 (Nachmessung 5. 12.). Bei kurzen Bewegungen (180–300 ms) zeigt das 40-%-Bild schon den Endstand; erst die Zeitlupe (×4, je Karte „In Zeitlupe auslösen“) macht den Unterschied sichtbar. Das sind zweistufige Abläufe, bei denen beide Varianten bei 40 % denselben ersten Schritt fertig haben oder denselben Endstand erreicht haben (A3, B1, B2, B3, D1a/D1c, D6a/D6c, D11a/D11b, E2, E9a/E9c, F1b/F1c u. a.). Zeitgleich verglichen unterscheiden sie sich um 4–48 %. Für diese Gruppen ist der Vergleich „a → b → c nacheinander“ im selben Handy gedacht, nicht das Standbild.
- **D16:** Nach dem Ende laufen nur die Schleifen von D16b/D16c selbst, solange ihr Handy im Bild ist; „Stopp“ überdeckt nichts.
- **Reduziert:** Alle Karten erreichen „Nachher“. Als Gegenbeispiel pulsieren D16b/D16c auch dort weiter (nur Deckkraft, ohne Skalieren), bis „Stopp“, 30 s oder bis das Handy aus dem Bild ist.

---

## 14. Entscheidung 5. 12. 2026 und Umsetzung

### 14.1 Wahl

Entschieden am 5. 12. 2026 über die Auswahlseite, danach eine Prüfung mit Gegenprüfung und die Antwort auf deren Rückfragen („1 ja, 2 ja, 3 b, 4 a, 5 ja“): A3 **b** statt c (Inhalt blendet ein, Höhe springt), D16 **a** mit Einschränkung (einmal leuchten beim ersten Öffnen eines Trainingstags, höchstens zwei Atemzüge zusammen < 5 s, reduziert ein einzelner Schein), E2 **a** statt b (Stepper sofort); die übrigen Rückfragen betreffen das Erfolge-Paket. Fragen 1–6 aus Abschnitt 8: alle **Ja**.

| Gruppe | Wahl | | Gruppe | Wahl | | Gruppe | Wahl |
|---|---|---|---|---|---|---|---|
| A0 Steuerung | a (nur Systemeinstellung) | | D1 | c | | E1 | b |
| A1 Seitenwechsel | c (Gleiten wie iOS) | | D2 | b | | E2 Stepper | a (sofort) |
| A2 Listen | c | | D3 | b | | E3 Schalter | c |
| A3 Aufklappen | b | | D4 | b | | E4 Auswahlkarte | b |
| A4 Skelett | c | | D5 | c | | E5 Feldfehler | c |
| B1 Satz erfassen | c | | D6 | c | | E6 Diagramm | c |
| B2 Bestwert | d | | D7 Tab-Leiste | b | | E7 Listen laden | b |
| B3 Pausenende | d | | D8 Gespeichert | b | | E8 Upload-Zähler | c |
| C1 Zusammenfassung | c | | D9 | b | | E9 Rückgängig | b |
| C2 Wochenziel | c | | D10 | b | | F1 Theme | c |
| C3 Meilenstein | d | | D11 | b | | F2 Titelleiste | b |
| C4 Serie | c | | D12 | b | | F3 Gewicht | b |
| | | | D13 Chip | b | | F4 Sheet-Hintergrund | c |
| | | | D14 Pulsgurt | b | | F5 Druck auf Karten | b |
| | | | D15 | c | | F6 Offline-Hinweis | c |
| | | | D16 Heute-Karte | a | | | |

### 14.2 Harte Grenzen (gelten für jede Variante)

- Animiert werden nur `transform` und `opacity`; zum Zeichnen `stroke-dashoffset`, für den Theme-Kreis `clip-path` des View-Transition-Bilds. Einzige benannte Ausnahme: der Umriss eines gerade ungültigen Felds (`tl-invalid`, E5 c), einmal, an einem Element.
- A3 b: Der Inhalt blendet ein, die Höhe springt (keine Höhen-Animation). *(Revision 28. 12. 2026: Der Inhalt klappt auf, die Höhe springt weiter, Abschnitt 19.)*
- Keine Dauerbewegung (WCAG 2.2.2): nichts in Schleife (an das Scrollen gekoppelte Bewegung ist seit 18. 12. 2026 auf den Seiten mit Tiefe erlaubt, Abschnitt 17); einzige Wiederholung ist der Lade-Schimmer, genau dreimal (≈ 5 s, A4 c); seit 18. 12. 2026 kommen die Countdown-Pulse dazu (je Marke einer, Abschnitt 18).
- „Bewegung reduzieren“ = keine Bewegung: Endzustand sofort; Leuchten höchstens als kurzer Schein (400 ms) ohne Lauflicht. Ausnahme mit Grund: die Restzeit am Rückgängig-Hinweis (E9 b) läuft weiter, weil sie Information ist.
- Rückmeldung im selben Frame wie der Tipp; Stepper sofort (E2 a).
- Höchstens ein Leuchten je Bildschirm und Moment (G). Treffen Momente zusammen, laufen sie nacheinander in der Reihenfolge **Bestwert > Wochenziel > Erledigt > Upload fertig > Gewicht** (`MOMENT_ORDER`, Warteschlange `createMoments`/`moments` in `motion.js`); was nicht an die Reihe kommt (Seitenwechsel), zeigt nur den Endzustand.
- Kein Konfetti *(Revision 18. 12. 2026: einmal bei „Einheit fertig“, Abschnitt 18)*. Haptik nur wie in diesem Konzept, sonst unverändert.
- Nur Tokens und Rollenfarben; Gold ausschließlich `--record`.
- Ohne Unterstützung (Web Animations, View Transitions vor iOS 18) bleibt der heutige sofortige Wechsel (Feature-Test bzw. `@supports`).
- Prinzip 12 (keine Feier bei Schulterwert ≥ 4 bzw. „Schulterwert steigt“, `celebrationAllowed`) gilt auch für B2 d, C2 c, C4 c und D10 b.
- Der Schalter „Erfolge zeigen“ (Erfolge-Paket, EF) schaltet alle Feiern ab; die Warteschlange hat dafür `enabled()`.

### 14.3 Regeländerungen (5. 12. 2026, mit Grund)

| Regel vorher | Jetzt | Grund |
|---|---|---|
| Satz erfassen sofort, ohne Bewegung (Abschnitt 1, Musterbuch) | Satz erfassen mit Häkchen, das sich zeichnet (B1 c, Kreis vom Tipp-Punkt 300 ms + Häkchen 250 ms); Stepper bleiben sofort | Wahl B1 c: Der Satz ist die häufigste Bestätigung im Studio und soll ohne Hinsehen als „erfasst“ erkennbar sein; das Häkchen ersetzt keine Information. |
| Skelett schimmert endlos (R7) | Schimmer erst nach 300 ms, genau dreimal (≈ 5 s), dann ruhig; reduziert kein Schimmer (A4 c) | WCAG 2.2.2 (keine Bewegung über 5 s ohne Stopp), Akku. |
| Zahlen erscheinen sofort | Zusammenfassung zählt hoch (C1 c, 700 ms), Screenreader lesen sofort den Endwert | Wahl C1 c; der Zähl-Helfer `countUp` legt den Zähltext in ein `aria-hidden`-Span und den Endwert daneben als verborgenen Text (`aria-label` an `span`/`b` wäre nach ARIA 1.2 unwirksam; Prüfung M1). |
| Kein Leuchten | Leuchten **einmalig** als Ausnahme für seltene Momente und Bestätigungen (D8, D13, D14, E3 …), nur Deckkraft einer festen Schattenebene | Wahl Stufe D/E; „einmalig“ hält es unter WCAG 2.2.2 und verhindert Gewöhnung. |
| Diagramme ohne Bewegung | Die Linie zeichnet sich beim ersten Öffnen einmal (E6 c, 800 ms), nicht beim Wechsel des Zeitraums oder bei neuen Daten | Wahl E6 c: einmal erklären, wie die Kurve verläuft; danach stört es beim Vergleichen. |
| Theme-Wechsel als Überblendung | Kreis vom Tipp-Punkt über View Transition (F1 c, 550 ms); ohne View Transitions, reduziert und bei Systemwechsel unter „Automatisch“ sofort | Wahl F1 c. |
| Tab-Leiste: Pille wechselt nur die Farbe, „keine Wanderanimation“ (Musterbuch, `design.md` 10) | Balken und Icon-Fläche gleiten zum neuen Tab (D7 b, 280 ms, nur `transform`), der Inhalt wechselt sofort | Wahl D7 b: Der Weg zeigt, woher man kommt; die Seite selbst bleibt sofort (kein Seitenübergang zwischen Tabs). |
| Kein fester Seitenkopf beim Scrollen | Auf Tab-Seiten blendet oben eine schmale Leiste mit dem Titel ein, sobald der große Titel weggescrollt ist (F2 b, nur Deckkraft). Sie nennt den Seitennamen, auf Start „Start“ (wie die Tab-Leiste) statt des Grußes; klebende Kopfzeilen (Reiter der Auswertung) kleben darunter, Sprungziele landen darunter (`scroll-padding-top`) | Wahl F2 b: Orientierung auf langen Seiten (Einstellungen, Körper, Auswertung). Der Gruß sagt nicht, wo man ist; die Leiste auf Start wegzulassen wäre uneinheitlich (Prüfung M1, 6. 12. 2026). |
| Seitenwechsel als Überblendung 16 px von unten (A1 b) | Gleiten wie iOS (A1 c): vorwärts von rechts, zurück (Link zur Tab-Seite oder flacheren Ebene) umgekehrt; nie bei popstate, nie zwischen Tabs | Wahl A1 c; popstate ohne Übergang, weil Safari die Wischgeste selbst animiert. |

### 14.4 Schnitt M1 (gebaut am 5. 12. 2026): gemeinsame Bausteine

Nur Bausteine, die Kette V (Seitenumbauten E2, E3, E7, E8, E9, N) nicht mehr umbaut; Seiten werden höchstens mit einer Zeile berührt.

| Variante | Wo | Werte | Reduziert |
|---|---|---|---|
| A0 a | – | nur `prefers-reduced-motion`, kein Schalter | – |
| A1 c | `+layout.svelte` (`onNavigate`), `motion.js` `navTransition`/`tabsStay`, `app.css` `html[data-vt]` | 300 ms `--ease-sheet`; neu von rechts, alt −30 % mit Deckkraft 0,6; zurück umgekehrt (alt oben); Tab-Leiste steht still, wenn beide Seiten sie zeigen (`data-vt-tabs`, `view-transition-name: tl-tabbar`) | kein Übergang |
| A2 c | `motion.js` `listOut`/`listIn`/`listFlip`; eingesetzt in `/plan/uebungen` (eigene Übungen) | Zeile 200 ms nach links hinaus, Lücke 150 ms danach; Rückgängig gleitet zurück | sofort |
| A3 b | `Disclosure.svelte` (`toggle`, Web Animations) | nur von Hand geöffnet: Inhalt −10 px → 0 und Deckkraft, 220 ms; Höhe springt; Schließen sofort (Rückmeldung im selben Frame) | sofort |
| A4 c | `app.css` `.tl-skeleton` | sichtbar ab 300 ms, Schimmer 1,6 s × 3 | kein Schimmer |
| D7 b | `TabBar.svelte` (`.ind`) | Balken und Icon-Fläche gleiten 280 ms `--ease-in-out`; erste Lage und Größenänderung springen; bis zur Messung zeigt der Tab selbst Balken und Fläche | springt |
| D8 b | `OkText.svelte` `saved` (`.tl-ok-mark`, `.tl-draw`) | Häkchen zeichnet sich 260 ms, Ring `--success` leuchtet 900 ms; je neuer Meldung einmal; gesetzt in `HrImportSettings`, `SuggestSheet` | Häkchen sofort, Schein 400 ms |
| D13 b | `Chip.svelte` | Radio-Chip, der gerade gewählt wird, leuchtet `--primary` 650 ms; nicht Filter-/Mehrfach-Chips, nicht in der Einheit (`glow={false}`: Gewichtsschritt, Gerät im Bild) | Schein 400 ms |
| D14 b | `BeltStatus.svelte` (`glowWhen`) | Statuszeile leuchtet `--success` 900 ms beim Wechsel auf „verbunden“ (nicht, wenn schon verbunden) | Schein 400 ms |
| E3 c | `installSwitchGlow` (Layout), `app.css` `input.switch::before` | Einschalten von Hand: Leuchten `--primary` 700 ms | Schein 400 ms |
| E4 b | `ChoiceCard.svelte` | Auswahlmarke 90 → 108 → 100 %, 300 ms, nur beim Antippen (nicht beim Laden) | sofort |
| E5 c | `app.css` `[aria-invalid='true']`, `.tl-msg--error`, `small.perr` | Umriss `--destructive` 800 ms; Meldung −8 px → 0, 220 ms | Umriss 400 ms, Meldung sofort |
| E6 c | `LineChart.svelte` | Linie 800 ms (`pathLength` 1), Punkte nacheinander (zusammen 800 ms); je Instanz einmal | sofort |
| E9 b | `UndoToast.svelte` | Restzeit 5 s linear über `scaleX`, in `--background` (Gegenfarbe; `--primary` hätte auf der Umkehrfläche nur ≈ 2,5 : 1) | läuft weiter (Information) |
| F1 c | `appearance.js` | Kreis vom letzten Tipp (≤ 2 s) bzw. der Mitte des fokussierten Elements, 550 ms `--ease-in-out` | sofort |
| F2 b | `PageHeader.svelte` (`.tl-mini-bar`) | nur Tab-Seiten, Deckkraft 200 ms, `aria-hidden`; Höhe `--mini-bar-h` (40 px + Safe Area), erscheint, sobald das `h1` oben anstößt; Text über `bar` (Start: „Start“ statt des Grußes); klebende Reiter der Auswertung darunter, Sprungziele über `scroll-padding-top` | sofort |
| F4 c | `BottomSheet.svelte` | Hintergrund 4 px unscharf, fest; nur die Deckkraft blendet (bestand schon über `backdrop-blur-xs`, jetzt festgeschrieben) | Deckkraft 150 ms |
| F5 b | `app.css` (`a.card`, `a[data-slot='card']`, `.tl-press-card`) | gedrückt: 2 px `--primary` innen und ein Hauch `--primary-soft`, 80 ms, nur Deckkraft | gleich (keine Bewegung) |
| Bausteine ohne Einsatz | `motion.js` | `glowOnce`, `glowWhen`, `traceBorder` (run/two/fill), `countUp`, `staggerDelay` + `.tl-stagger` (E7 b), `offlinePlacement` (F6 c), `createMoments`, `celebrationAllowed`, `circleRadius` | je Helfer |

**Nicht in M1, mit Grund:** E1 b (Checkliste gibt es nur in der Einheit → M2), E7 b und A4 c als Einsatz (es gibt noch keinen Ladezustand mit Gerüst → mit E3/E9), F6 c als Einsatz (der Offline-Hinweis steht nur auf Start → E3), D8 b an den Seiten Einstellungen, Trainingsprofil, Körper, Routineneditor (laufen bzw. kommen in E2, E3, E9: dort `saved` an der Speicherbestätigung setzen), A2 c an den Listen von `/plan`, Einstellungen „Im Studio“ und Körper (E2, E3, N), Befund 3.4.1 `.prog` auf `scaleX` (E8/M2).

### 14.5 Zuordnung für die folgenden Pakete (mechanisch zu bauen)

Gemeinsame Regeln: Momente über `moments.add({ kind, play, end })` (`kind` aus `MOMENT_ORDER`), Leuchten über `glowOnce`/`glowWhen` bzw. `traceBorder`, Zählen über `countUp`, Feiern nur mit `celebrationAllowed` und (ab EF) hinter „Erfolge zeigen“. Welche Momente schon liefen, merkt die Seite selbst; ein neuer `tl-*`-Schlüssel dafür kommt mit dem Einsatz in `storageInfo.js` (Kontodaten).

**Nach E3** (Start, Woche, Heute-Karte, Upload-Zeile, Gewichtszeile) – Schnitt M3a:

| Variante | Wo | Soll | Reduziert |
|---|---|---|---|
| C2 c | Wochenkarte, Kalendertage | Welle über die erledigten Tage (10 px Hüpfer, Leuchten, 80 ms Versatz), Moment `wochenziel` | Endzustand |
| D10 b | Wochenkarte | zwei Lichter (`--record`) laufen 1,2 s gegenläufig um den Rand (`traceBorder` `two`), danach grüner Schein | kurzer Schein |
| C4 c | Serie | Schein hinter dem Flammen-Icon in `--record` 1 s; **kein** Feld-Leuchten (entfällt, ein Leuchten je Moment) | kurzer Schein |
| | Folge | C2 c → D10 b → C4 c als **eine** Feier je Woche, nacheinander, zusammen ≤ 2 s (Verschlanken V12 b); an diesem Öffnen laufen D3 b, D4 b und D11 b nicht; D9 b nur, wenn allein Zone 2 erreicht ist | |
| D3 b | Heute-Karte | ein Licht läuft einmal um die Karte (1 s, `traceBorder` `run`), einmal je Trainingstag; nie zugleich mit einem anderen Leuchten (Warteschlange) | Rand leuchtet kurz |
| D11 b | Band der Heute-Karte | Glanz über das Band 900 ms, nur als Teil von D3 b | entfällt |
| D16 a | „Starten“ | leuchtet einmal 900 ms beim ersten Öffnen eines Trainingstags, höchstens zwei Atemzüge zusammen < 5 s | ein Schein |
| D4 b | „Erledigt“-Karte | Überblendung 200 ms + grüner Schein hinter dem Häkchen 900 ms, Moment `erledigt` | Endzustand |
| D9 b | Zone-2-Zahl | Zahl rollt 300 ms + Rand-Leuchten 900 ms (nur Zone-2-Soll allein erreicht) | Endzustand |
| D15 c | Upload-Zeile | grüner Wisch 600 ms, der stehen bleibt, Moment `upload` | Endzustand |
| F3 b | Körper → Eintragen, Gewichtszeile auf Start | Fläche wird 1 s `--success-soft` (nur Deckkraft), höchstens einmal je Tag, Moment `gewicht`; dort zeigt D8 b nur das Häkchen ohne Ring | Endzustand |
| E8 c | Tab „Einheiten“ | Zähler wartender Einheiten am Tab, leuchtet 750 ms bei Änderung | Schein 400 ms |
| F6 c | Offline-Hinweis | unten über der Tab-Leiste auf Tab-Seiten ohne feste Aktionsleiste (Rückgängig-Hinweis darüber), sonst oben (`offlinePlacement`); Leiste blendet ein | sofort |
| E7 b, A4 c | Listen mit erstem Laden (Start „Letzte Einheiten“, /einheiten) | Gerüst `.tl-skeleton`, danach Zeilen `.tl-stagger` mit `--stagger: staggerDelay(i)`; nur nach dem ersten Laden, nicht beim Tab-Wechsel, Cache oder Neuladen | ohne |
| A2 c | Listen auf /plan, Körper, Einstellungen „Im Studio“ | `in:listIn out:listOut animate:listFlip`; nicht in `SortList` | sofort |
| D8 b | Speicherbestätigungen der umgebauten Seiten | `<OkText … saved />` | Häkchen sofort |

Gebaut am 6. 12. 2026 mit Erfolge EF-3 (Protokoll `docs/protokoll/2026-12-06-erfolge-ef3.md`). Abweichungen (G), damit die Folge ≤ 2 s bleibt: C2 c mit 60 statt 80 ms Versatz, D10 b 900 ms statt 1,2 s und ohne grünen Nachschein (ein Leuchten je Moment), C4 c Schein 400 ms. Feiern (`FEIER_KINDS`) hinter „Erfolge zeigen“, Rückmeldungen nicht.

„Dein Jahr“ (Erfolge EF-4, `docs/protokoll/2026-12-06-erfolge-ef4.md`): Zahl je Karte einmal 0,9 → 1 (Deckkraft 0,4 → 1, 300 ms, `--ease-out`) als Moment `jahr` (`popNumber` in `motion.js`, Feier hinter „Erfolge zeigen“, nicht bei J3 und reduzierter Bewegung); tippt man weiter, während die Zahl noch wächst, endet diese Bewegung sofort im Endzustand, und die neue Zahl steht ohne Bewegung da, statt verspätet noch einmal zu wachsen (`queuePop`, höchstens 50 ms Verzug, G; Review EF-4).

**Nach E8** (Einheit, Abschluss) – Schnitt M2:

| Variante | Wo | Soll | Reduziert |
|---|---|---|---|
| B1 c | Satzraster | Kreis vom Tipp-Punkt (`clip-path` 300 ms) + Häkchen zeichnet sich 250 ms | Endzustand |
| B2 d | Bestwert-Satz | Pokal 0,6 → 1 (300 ms) + Glanz 650 ms + Gold-Leuchten `--record` 700 ms, Moment `bestwert`; schließt der Satz den Schritt ab, leuchtet nur der Satz, das Segment wechselt nur die Farbe, Haptik `success` einmal | kurzer Schein |
| B3 d | Pausen-Panel | Balken linear `scaleX`, 600 ms vor dem Ende `--primary` mit „Weiter mit …“ (seit der Prüfung 18. 12. 2026 bleibt die Zeile „Gleich: …“, nur die Fläche wechselt), dazu Panel-Leuchten 600 ms; an `endFresh` gekoppelt | Endzustand |
| C1 c | Zusammenfassung | Zeilen 50 ms versetzt + Zahlen zählen 700 ms (`countUp`) | Endwerte sofort |
| D1 c | „Starten“, „Speichern“ im Abschluss | Welle vom Tipp-Punkt + Leuchten nach außen 550 ms | Schein |
| D2 b | Speichern-Knopf | leuchtet 700 ms beim Wechsel gesperrt → bereit (`glowWhen`) | Schein |
| D5 c | Fortschrittssegmente | fertiges Segment leuchtet grün, dann springt Orange zum nächsten (je 450 ms); `.prog` auf `scaleX` (Befund 3.4.1) | Endzustand |
| D6 c | Segment-Steuerung | gewählte Fläche gleitet 320 ms `--ease-in-out` | springt |
| D12 b | Timer-Ring | leuchtet grün 1 s am Ende | Schein |
| E1 b | Checkliste der Einheit | Haken zeichnet sich | sofort |

Gebaut am 6. 12. 2026 (Protokoll `docs/protokoll/2026-12-06-animationen-m2.md`). Abweichungen (G): B1 c als Kreis über `transform: scale` statt `clip-path` (harte Grenze „nur `transform`/`opacity`“); D2 b am Knopf „Hinzufügen“ des Übungs-Pickers, weil „Einheit speichern“ nie gesperrt ist (N19); D1 c löst beim Drücken aus, damit die Welle vor dem Seitenwechsel sichtbar ist. Die Bestwert-Feier live (B2 d) und das Zählen und Zeichnen im Abschluss (C1 c) stehen hinter „Erfolge zeigen“ und Prinzip 12/J3 (live: Auswertungsstand bekannt, kein „Schulterwert steigt“, nichts gesperrt, keine Meiden-Übung; der Schulterwert der laufenden Einheit ist erst im Abschluss bekannt); Text und Pokal bleiben. Rückmeldungen (B1 c, B3 d, D5 c, D12 b, E1 b, D1 c, D2 b, D6 c) bleiben auch ohne den Schalter; neue Momente `schritt`, `timer`, `pause` stehen in `MOMENT_ORDER` hinten. Die Zusammenfassung vergleicht Bestwerte als „vorher 60 kg (3. 12.) → heute 62,5 kg × 12“.

**Mit Erfolge (EF-2):** C3 d – Medaille mit Federn, Strahlenring 800 ms und Gold-Glanz `--record` 900 ms (`Celebrate.svelte` mit EF), hinter „Erfolge zeigen“.

iOS: alles in der Web-App, gleicher Build im WKWebView; View Transitions ab iOS 18 (A1, F1), darunter sofort; Web Animations ab iOS 13.4; keine nativen Teile.

## 15 Nachtrag 9. 12. 2026: Ring-Ende des Timers (Entscheidung des Nutzers; ersetzt durch 18)

- Ab 10 s vor dem Ende ein statischer Endzustand (Restzeit in `--primary-ink`, Ring dicker), keine Bewegung.
- In den letzten 5 s pulsiert der Ring je Sekunde einmal (`scale` 1 → 1,04 → 1, 1 s, `ease-in-out`), genau so oft wie Sekunden übrig sind. Das ist neben dem Lade-Schimmer die zweite begrenzte Wiederholung; sie bleibt unter 5 s und erfüllt damit WCAG 2.2.2 (Abschnitt 2). Nur sichtbar, nur einmal je Lauf.
- „Bewegung reduzieren“: nur der Endzustand, kein Puls. Bei 0 bleibt D12 b (grünes Leuchten 1 s).

## 16 Nachtrag 13. 12. 2026: Startanimation „Puls“, verfeinert zu „Glut“ (Entscheidung des Nutzers)

Wunsch: ein animiertes Bild beim Start der Web-App. Drei Vorschläge als laufende Vorschau (A „Puls“ 1,1 s, B „Wiederholung“ mit Wortmarke 1,5 s, C „Öffnen“ mit gleitenden Hälften 0,9 s); gewählt: **A**.

- **Wann:** nur in der installierten Web-App (Home-Bildschirm), einmal je Start (`sessionStorage`), nicht beim Neuladen nach einem Update, nie im Browser-Tab (G). In der iPhone-App seit 29. 12. 2026 ebenso (16.2).
- **Anschluss:** Das iOS-Startbild bleibt statisch (`apple-touch-startup-image` kann nichts bewegen). Die Animation beginnt genau in seinem Bild (Studio dunkel, Bildmarke mittig, 30 % der kurzen Kante), damit nichts springt.
- **Ablauf:** ein oranger Puls läuft einmal durch die Linie (100–620 ms), die Marke schlägt einmal (Skalierung 1,07, 480–780 ms), dann blendet die Fläche aus (800–1100 ms) und wird entfernt. Antippen überspringt.
- **Regeln wie 14.2:** nur `transform`, `opacity`, `stroke-dashoffset`; einmalig, `backwards`; „Bewegung reduzieren“ = nur Ausblenden (250 ms), nichts bewegt sich.
- **Kein Warten:** reines CSS in `app.html` über der App, die darunter lädt und rendert; die Animation verlängert den Start nicht.
- Umsetzung: `web/src/lib/intro.js`, Tests `intro.test.js`, `tests/e2e/intro.spec.js`.

### 16.1 Verfeinerung „Glut“ (13. 12. 2026, Entscheidung des Nutzers)

Wunsch: „verfeinern und professionalisieren, mit Schatten, Lichteffekten“, ein Hingucker, mit dem Namen der App und der Anzeige, was gerade geladen wird. Drei Verfeinerungen von A als Vorschau (1 „Glut“, 2 „Studiolicht“ mit Spot, Spiegelung und Glanz, 3 „Herzschlag“ mit zwei Schlägen und Lichtringen); gewählt: **1 „Glut“**.

- **Bild:** Vignette, weicher Schatten unter der Marke, Scheiben mit Verlauf und Lichtkante, glühender Puls mit Lichtschweif, Aufleuchten der Scheiben beim Ein- und Austritt, warmer Schein hinter der Marke; darunter Wortmarke VALO und die Ladezeile mit Balken.
- **Linie mit Abstand:** Die runden Enden der Pulslinie lagen über den inneren Scheiben (Hinweis des Nutzers). Entscheidung des Nutzers nach Vergleich (ohne Abstand, Abstand mit geraden bzw. runden Enden): in der ganzen Bildmarke **Abstand 8, gerade Enden**, wie die Fuge zwischen den Scheiben (App-Icon, Startbilder, Favicons, Login, Animation); der Puls läuft unter den Scheiben heraus.
- **Ladezeile:** nennt echte Schritte der App (`introTrack`), nicht eine nachgespielte Liste; der Balken zeigt nur die Dauer der Animation.
- **Regeln unverändert (14.2):** Licht und Schatten sind feste Ebenen (radiale Verläufe, keine Filter), bewegt nur über `transform`, `opacity`, `stroke-dashoffset`; reduziert: Endbild, nur Ausblenden.
- **Dauer:** 1,7 s statt 1,1 s (mehr Inhalt); die App lädt weiter darunter, Antippen überspringt. Seit 14. 12. 2026 (Wahl des Nutzers) bleibt die Fläche stehen, bis die App bereit ist: frühestens 1,35 s, spätestens 4 s, jeder Ladeschritt mindestens 0,5 s (`intro.js`).

### 16.2 Auch in der iPhone-App (29. 12. 2026, Entscheidung Lukas)

Lukas zum Wechsel vom dunklen Startbild zur App: „ja stört, warum haben wir da keine Startanimation?“ Sie läuft dort jetzt gleich wie in der Web-App.

- **Übergabe:** iOS nimmt sein Startbild weg, bevor die WebView etwas gezeichnet hat. `MainViewController.swift` legt deshalb dieselbe Startansicht darüber, bis die Seite „shown“ meldet, nimmt sie dann weg und startet die Animation (`__tlIntroGo`). Sie läuft erst los, wenn zwei Bilder zügig aufeinander folgen; sonst ginge der Puls im Rechnen des Starts verloren.
- **Maß:** Das Startbild der iPhone-App ist ein Quadrat, das den Bildschirm füllt; das Zeichen richtet sich nach der langen Kante (`INTRO_NATIVE_U`), am iPhone 12 sind das wieder 30 % der kurzen.
- **Statusleiste:** hell auf dem Startbild und der Animation (`UIStatusBarStyle` in der Info.plist), mit dem Ausblenden wieder nach der Darstellung („done“).

## 17 Nachtrag 18. 12. 2026: Tiefe, Eingang und Scrollen (Entscheidung des Nutzers)

Wunsch Lukas: „mehr Tiefe, coole Eingangs- und Scroll-Animationen“, erst als Vorschau (abspielbare Seite mit Tiefe 0–3, Eingang 0/A/B/C, Scrollen 0–3). Gewählt: **Tiefe 3 „Glas und Bühne“, Eingang B „Heute zuerst“, Scrollen 3 „Mit dem Finger“**, in Verlauf zusätzlich Zeichnen und Zählen. Empfohlen war Tiefe 1 + Eingang B + Scrollen 2; die Regelbrüche waren genannt.

- **Geltungsbereich (Lukas, 18. 12.):** Einheit, Sheets und Formulare nur Tiefe; alle anderen Seiten Tiefe, Eingang und Scrollen (`DEPTH_PATHS` in `depth.js`: Start inkl. Anmelden, Plan, Übungen, Verlauf, Körper, Fotos, Einstellungen, Bildnachweise, Datenschutz, Über, Lizenzen, seit Nachtrag (Lukas 18. 12., Karte) auch Trainingsprofil und Sicherheit, die man meist nur liest; Willkommen ist ein Formular in Schritten und bleibt draußen). Auf diesen Seiten bewegen sich nur Blöcke ohne Eingabefelder; Formulare und Karten mit Feldern stehen still, ein Block mit Fokus oder Anker steht ganz da. Nur Web-App, nichts Natives.
- **Tiefe:** Karten mit Lichtkante oben und weichem Schatten (`--card-shadow`, alle Themes, revidiert die frühere Studio-Festlegung `none`), dunkel ein leichter Verlauf (`--card-sheen`, ≤ 4,5 % Weiß), Licht von oben auf der Seite (`--page-light`), Heute-Karte mit eigenem Schatten (`--hero-shadow`); Tab-Leiste und Mini-Titelleiste aus Milchglas (`--glass` + Unschärfe, Studio und Klar neu); hinter dem Kopf liegt das Foto der Heute-Karte bzw. des Anmeldens unscharf als „Bühne“ (`.tl-stage`, Deckkraft `--stage-opacity`). Die Desktop-Navigation links bleibt fest (darunter scrollt nichts).
- **Eingang B** *(Revision 28. 12. 2026: Hauptkarte 34 px und aus 22°, 520 ms; siehe 19)*: nur beim ersten Öffnen einer Seite nach dem Start der App und erst nach der Startanimation; erst die Hauptkarte (blendet ein und steigt 16 px), ihr Inhalt steigt nacheinander, die Hauptaktion federt 8 px nach, der Rest blendet ein. Nichts wird verkleinert (Ziele bleiben 44 bzw. 48 px). Lädt die Seite länger als 0,9 s, kein Eingang (sonst blinkte sie).
- **Scrollen 3** *(Revision 28. 12. 2026: Blöcke 34 px und bis 8° gekippt; siehe 19)*: Blöcke unter dem unteren Rand stehen bis 24 px tiefer und mit 40 % Deckkraft und steigen mit dem Finger herein; Foto der Heute-Karte gleitet mit 30 % (Parallaxe, höchstens 8 % der Höhe) und wächst so weit mit, dass keine Lücke entsteht; der große Kopf einer Tab-Seite blendet weg, sobald die Mini-Leiste kommt.
- **Revision (18. 12., mit Grund):** In der Beratung war für die Blöcke „beginnen bei 96 %“ genannt. Gebaut wird **ohne Skalieren**, nur Steigen und Blenden: Ein verkleinerter Block hätte Knöpfe unter 44 px (WCAG 2.5.5; `ui.spec.js` misst die gerenderte Größe). Ebenso der Eingang: Heute-Karte und Hauptaktion steigen statt zu wachsen (`ersterblick.spec.js` misst die Hauptaktion ≥ 48 px auch mitten im Eingang). Willkommen bleibt als Formular in Schritten ohne Bewegung (vorher als „kann mit“ genannt).
- **Zeichnen und Zählen (Verlauf):** Kennzahlen zählen hoch, Linien zeichnen sich, Balken wachsen von unten; einmal je Block, auch wenn ein Akkordeon mit Diagramm aufklappt.
- **Bewusste Regelbrüche:** an das Scrollen gekoppelte Bewegung (bisher F2 c verworfen, WCAG 2.3.3 AAA) und eine große Fläche (Foto) skaliert; beides nur auf den Seiten mit Tiefe und nie bei „Bewegung reduzieren“.
- **Grenzen unverändert:** nur `transform`, `opacity`, `stroke-dashoffset`; Eingang mit `backwards`; reduziert = keine Bewegung (Tiefe und Milchglas bleiben, Bühne bleibt still).
- **iOS:** gleicher Build in WKWebView; `backdrop-filter` mit `-webkit-`-Präfix, Scroll-Ereignisse laufen in WKWebView auch beim Schwung (seit iOS 8); keine nativen Teile nötig.

## 18 Nachtrag 18. 12. 2026: Countdown, Funken und Konfetti (Entscheidung des Nutzers)

Wunsch: Countdown umfärben und gegen Ende pulsieren, Animation beim Abschluss eines Bereichs und der ganzen Einheit. Varianten als Abspiel-Vorschau (Stand heute, „Farbe und Puls“, drei Stile aus anderen UI-Kits; Bereich 1–3, Einheit 1–3); gewählt: Countdown „Farbe und Puls im Valo-Stil“, Bereich **3 Funken**, Einheit **2 Konfetti**.

- **Revision von 15 (Ring-Ende):** Statt „10 s vor Ende in `--primary-ink`, letzte 5 s Puls“ feste Stufen Orange, Gelb, Grün nach Dauer und Art (`countdown.js`, Fachregel in `fachliches.md`), Farbe, Ringstärke 6 → 7,5 px und Zahl blenden 600 ms über. Pulse je Marke einmal (keine Schleife); am Ausdauer-Timer letzte Minute alle 10 s und letzte 10 s jede Sekunde, also mehr als fünf (bewusst, Lukas weiß es; WCAG 2.2.2 betrifft Bewegung über 5 s, die hier aus einzelnen Pulsen von 600 ms besteht). Jeder Hinweis löst einen Puls aus. Reduziert: kein Puls, Farben und Hinweise bleiben.
- **Revision von B2 b (Glanz) und D12 b (grüner Schein am Timer-Ziel):** Funken (`sparks`, 14 Striche und eine Welle, 620 ms, nur Weg und Ausblenden). Ohne Feier (Erfolge aus, gedämpft) bleibt am Timer der grüne Schein, beim Bereich das Segment-Leuchten (D5 c).
- **Revision von C1 c (ohne Konfetti) und der P3-Entscheidung „kein Konfetti“:** Konfetti einmal bei „Einheit fertig“ (`confetti`, 44 Stücke, höchstens 2,2 s), auch wenn „Woche geschafft“ dazukommt. Der Konflikt mit C1/Paket 3 war Lukas genannt; seine Wahl gilt. Der Meilenstein behält seine Medaille (C3 b). Nie gedämpft, nie mit „Erfolge zeigen“ aus; reduziert nichts.
- Umsetzung: `fx.js` (`sparks`, `confetti`, `recordShine`), `countdown.js`, `voice.js`, Einheit, `HoldTimer`, `SessionSummary`; Protokoll `docs/protokoll/2026-12-18-countdown.md`.

## 19 Nachtrag 28. 12. 2026: Relief, Raum und Leben (Entscheidung des Nutzers)

Wunsch Lukas: „noch mehr Tiefe und 3D-Effekt … über alle Bereiche, alle Seiten, alle Funktionen hinweg. Vielleicht auch mehr Animationen, nicht nur Eingangs- und Scroller-Animationen, sondern auch, wo sich einfach was bewegen kann.“ Vorschau zum Ausprobieren mit 57 Ansichten und drei aufbauenden Stufen; gewählt **Stufe 3 „Lebendig“** (ohne „Handy neigen“, dafür bräuchte iOS eine eigene Erlaubnis).

### 19.1 Was gilt

| Kürzel | Bewegung bzw. Material | Werte | Umsetzung |
|---|---|---|---|
| a1 | Tasten stehen mit Kante vor, geben beim Drücken nach | `--key-h` bzw. `--key-h-sm`, 60 ms hinein | `relief.css` |
| a2 | Felder, Reiter-Leisten, Schieberegler und Schalter sind Mulden | innerer Schatten | `relief.css` |
| a3 | Offener Satz steht vor, erledigter ist eingerastet | – | `relief.css` |
| a4–a6 | Zifferblatt gewölbt, Symbole geprägt, Karten mit Kante und zwei Schatten | Tokens `--edge*`, `--dial-*`, `--key-sheen` | `themes.mjs`, `relief.css` |
| b1 | Seite tritt hinter dem Sheet zurück, Sheet kippt herein | 440 ms, Größe 92,8 %; Sheet 500 ms aus −9° | `space.js` `recede`, `BottomSheet` |
| b2 | Karte neigt sich zum Finger, Lichtfleck folgt | höchstens 4° (breit) bzw. 9° (klein), zurück 520 ms | `space.js` |
| b3 | Erfasster Satz dreht sich um, Haken auf der Rückseite | 340 ms, nach 760 ms wieder die Kachel | `fx.js` `flipSet` |
| b4 | Kennzahlen rollen an den geänderten Stellen | 340 ms | `space.js` |
| b5 | Reiter, Zeiträume, Schritte, Willkommen und Übungsseite blättern um | 300 ms, Inhalt sofort bedienbar | `space.js` `turn` |
| b6 | Akkordeon klappt auf | 420 ms, die Höhe springt | `Disclosure` |
| b7 | Scheiben als Hantel in 3D | nur Darstellung, der Wert steht als Text darüber; die Scheiben gleiten beim Öffnen nacheinander auf (je 620 ms, Versatz 220 ms) | `PlateBar3d` |
| b8 | Medaille und Haken landen wie eine Münze | 1,3 s | `fx.js` `coinIn` |
| b9, b10 | Körperkarte dreht sich herein, Fotos fächern auf | einmal beim Erscheinen | `fx.js` |
| b11 | Blöcke kippen beim Scrollen am unteren und oberen Rand | höchstens 8°, 34 px | `depth.js` |
| b12 | Gezogene Zeile hebt ab und lehnt sich in die Bewegung | höchstens 7° | `SortList`, `WeekAgenda` |
| b13 | Hinweis, Leiste und Erklärung wachsen aus ihrem Rand | 380 ms | `UndoToast`, `AppBanner`, `.tl-bubble` |
| c1–c4 | Nach dem Öffnen einmal: Licht über der Hauptkarte, Foto atmet, höchstens 6 Symbole bewegen sich, der heutige Tag pulsiert zweimal | zusammen rund 5 s | `space.js` `opening` |
| c5 | Timer füllt sich mit der Zeit | in 200 Stufen | `TimerCard` |

### 19.2 Grenzen

- Die Lichtfolge (c1–c4) läuft nur einmal je Start der App und nur auf den Seiten mit Tiefe. Dazu kommen der Eingang beim ersten Öffnen jeder dieser Seiten (Hauptkarte steigt 34 px und klappt aus 22° auf, 520 ms, `depth.js`) und einmalige Bewegungen beim Erscheinen (Körper b9, Fotos b10, Zeichnen und Zählen im Verlauf). Ein Seitenwechsel beendet es, jeder andere Moment verdrängt das Licht sofort (`yields` in `createMoments`). Keine Schleife.
- In der laufenden Einheit bewegt sich nur, was angetippt wurde, dazu die Füllung im Timer. −/+ bleiben ohne Bewegung, ±15 s gibt nur beim Drücken nach.
- Animiert werden nur `transform`, `opacity`, `stroke-dashoffset` sowie `scale`, `rotate`, `translate`. Schatten wechseln mit dem Zustand, sie werden nie animiert.
- Reduziert: Relief und Tiefe bleiben, sonst nichts davon; den Druck zeigt nur der Schatten, hinter dem Sheet liegt wieder die Unschärfe.
- Bewusst flach: Zeilen in Listen, Akkordeon-Köpfe, Textknöpfe, gestrichelte Flächen zum Hinzufügen. Keine 3D-Diagramme (sie verfälschen Größen).
- Unverändert: Startanimation (16), Countdown, Funken und Konfetti (18), Tab-Leiste.
- **Kosten in WebKit** (gemessen 28. 12. 2026 in der CI, WebKit unter Linux ohne Grafikchip, 390 × 844): Vom Tipp auf „Starten“ bis zur Kopfzeile der Einheit vergehen im Median 2,2 s, vor diesem Paket (Stand 3c82fda) 1,5 s; im jeweils ersten Test eines Workers 7,9 statt 3,5 s (je ein Wert). Kein Tipp ging verloren (24 von 24). Den größten Teil kosten auch vorher schon die Unschärfen (`backdrop-filter`); neu dazu kommen die Schatten und Verläufe des Reliefs. Neigen und Lichtfolge kosten hier nichts Messbares. Einzeln weggelassen spart keiner der neuen Teile viel (vom Tipp bis zum Ende des Seitenwechsels, 3,4 bis 3,8 s: Schatten der Zweittasten rund 0,4 s, Zifferblatt 0,25 s), deshalb bleibt das Aussehen. Am iPhone zeichnet der Grafikchip; dort ist es nicht gemessen.

### 19.3 Revisionen (mit Grund)

| Bisher | Jetzt | Grund |
|---|---|---|
| Ein Satz füllt sich als Kreis vom Tipp-Punkt (B1 c) | Er dreht sich um, der Haken zeichnet sich weiter | Wahl b3; beides zugleich wäre doppelt. `fillFrom` ist entfernt. |
| Akkordeon blendet in 220 ms ein (A3 b) | klappt in 420 ms auf | Wahl b6 |
| Hintergrund des Sheets 4 px unscharf (F4 c) | am Handy tritt die Seite zurück und wird abgedunkelt; ab 640 px Breite und reduziert bleibt die Unschärfe | Wahl b1; Unschärfe und Bewegung zugleich kosten Leistung. |
| Reiter und Zeitraum wechseln sofort; Zahlen bewegen sich beim Wechsel nicht (14.3) | Inhalt blättert um, Kennzahlen rollen; Diagramme weiter nicht | Wahl b4, b5; der neue Inhalt ist im selben Moment da und bedienbar. |
| Einheit, Sheets und Formulare nur mit Tiefe (17) | dort jetzt Rückmeldungen auf einen Tipp; Eingang und Scrollen bleiben aus | Wahl „über alle Bereiche“ |
| Blöcke beim Scrollen ohne Verkleinern (17) | sie kippen; ein Ziel am Rand ist dabei kurz etwas kleiner als 44 px (gemessen 40 bis 43 px) | Wahl b11. Der Konflikt war genannt; in Ruhe mitten im Bild stimmt die Größe. Die Größen-Tests messen deshalb mit reduzierter Bewegung. |
| Meilenstein federt auf (C3 d) | landet wie eine Münze | Wahl b8 |

**Revision gegenüber der Vorschau:** Die zurücktretende Seite kippt nicht zusätzlich um 3°, sie wird nur kleiner und rückt nach unten. Auf langen Seiten (Übungsliste) käme das untere Ende sonst perspektivisch riesig nach vorn; der Browser verbreiterte dann das Layout und schob das Sheet aus dem Bild (gemessen, `raum.spec.js` prüft es).

- **iOS:** gleicher Build in WKWebView, nichts Natives nötig. `color-mix` fehlt vor iOS 16.2, dort greifen einfache Farben. Am Gerät ansehen: Sheet auf langen Seiten, Umdrehen der Sätze, Scheiben, Sheet mit offener Tastatur (Backlog).
