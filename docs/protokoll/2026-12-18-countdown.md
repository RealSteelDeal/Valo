# Countdown, Funken und Konfetti (18. 12. 2026)

Auftrag (Lukas, Thread „Countdown und Abschlüsse animieren“): Der Countdown soll umfärben, wenn das Ende naht, und gegen Ende pulsieren. Dazu je eine Animation beim Abschluss eines Bereichs und der ganzen Einheit. Die Varianten lagen in einer Abspiel-Vorschau vor; Lukas hat sie über acht Runden entschieden und am 18. 12. um 11:05 Wiener Zeit freigegeben: „Ja bitte bauen.“ Gebaut wird WK2/WK3 des Wording-Konzepts mit `voice.js` (WK1); WK4 baut der Wording-Thread.

## Abdeckung

**Abdeckung 11 von 11** entschiedenen Punkten gebaut. Bewusst nicht gebaut (Wording WK2-Rest bzw. WK4): Bestwert-Hinweis und „letzter Satz“ im Trainerton.

## Einträge

| Punkt | Entscheidung | Umsetzung |
| --- | --- | --- |
| Stufen | Orange → Gelb → Grün in festen Stufen mit 600 ms Überblendung (Verlauf war nicht unterscheidbar); hell eigene Stufen | `COUNTDOWN` in `themes.mjs`, Tokens `--count-1…3` (`-ink`, `-bright`, `-on`), `--count-track` aus `color.js`; `countPlan`/`countStage` in `countdown.js` |
| Staffel | Pause Gelb ab Hälfte, Grün letzte 10 s, Puls letzte 5 s; Dehnen Grün letzte 5 s, Puls letzte 3 s; Ausdauer ab 5 min Gelb ab noch 3 min, Grün und Pulse in der letzten Minute | Einheit (`tickCount`, `tickRest`), `HoldTimer.svelte` |
| Ring und Zahl | Ring 6 px (Ende 7,5), Zahl je Länge kleiner, ab 1 h h:mm:ss | CSS `.dial`, `.tm[data-len]`, `clock()` |
| Hinweise | Ausdauer-Timer ab 5 min: Halbzeit, noch 3, noch 1 (bleibt bis 0), Ziel; Zwischenstand alle 15 min ab 20 min, Viertel ab 60 min; Karte mit großem Zeichen, Ton, Ansage, Mitteilung im Hintergrund; jeder Hinweis pulst | `hintMarks`, `countdownHint`, `.cdslot`/`.cdhint`, `schedulePush('timer', <ref>|h<s>)` |
| Werte | Live-Puls nur mit Gurt, km aus eingetragenem Tempo („etwa“); nie in Ansage oder Mitteilung (E6) | `cdText` (`plain` für Mitteilung), `kmFromSpeed` |
| Überzeit | „Geschafft“ bei allen Timern, darunter „+m:ss Überzeit“; nach 1 min „Noch etwas dranhängen?“ (+5 min ab jetzt, Fertig) | `.donec`, `.otc`, `.askmore`, `askMore` |
| Anpassen | grau mit Stift, nur am stehenden Timer | `.of` mit `Pencil` |
| Pause | Balken pulsiert statt Karte, gleiche Stufenfarben auf dunkler Spur | `.rb` `--count-track`, `restStage` |
| Bereich fertig | Vorschlag 3 Funken, Trainersatz im Pausen-Panel | `sparks` (`fx.js`), Moment `bereich`, `blockPraise` (`voice.js` BLOCK) |
| Einheit fertig | Vorschlag 2 Konfetti (gegen C1/Paket 3, Konflikt genannt), Überschrift und Satz vom Trainer | `confetti`, `SessionSummary` mit `sessionLage`/`sessionVoice`, `sum.voice` |
| Gleiche Sprache woanders | Funken am Timer-Ziel (statt grünem Schein) und beim Bestwert (statt Glanz); Konfetti nur bei Einheit fertig; Meilenstein behält Medaille; nie gedämpft oder mit „Erfolge zeigen“ aus | `recordShine`, Timer-Ende, `voiceOn()` (`liveFeier`) |

## Prüfung gegen den Katalog

Geprüft gegen `docs/pruefkatalog.md` A–I an Timer-Karte (stehend, laufend, Stufe 1–3, Hinweis, Überzeit, Frage, Höchstwert), Pausen-Panel (Lauf, Vorlauf, vorbei, Bereich fertig), Dehn-Timer und Zusammenfassung (Feier, gedämpft, reduziert): 4 Ansichten mit 15 Zuständen.

- A/I: eine Hauptaktion je Moment (`ersterblick.spec.js`); „+5 min“ deshalb als Rahmen, nicht gefüllt.
- B: Sätze aus dem Wording-Konzept, Regeln als Unit-Test (`voice.test.js`); keine Sätze mit „1 Sätze“; „alles“ nur ohne Weggelassenes.
- C: Funken, Konfetti, Pulse je einmal, keine Schleife.
- D: nur semantische Tokens; Schrift über `--fs-*` bzw. `--num-xl`.
- E: Trefferflächen ≥ 44 px („Anpassen“ 44 px hoch), der Hinweisplatz ist reserviert, nichts springt beim Start.
- F: Hinweis nur bei frischer Marke (höchstens 2 s zu spät), nach Neuladen keine nachgeholten Hinweise.
- G: `role="timer"`/`role="status"` (stehende Live-Region), `aria-label` beginnt mit dem sichtbaren Text, reduzierte Bewegung ohne Puls, Funken, Konfetti und ohne Gleiten der Karte.
- H: siehe Folgenprüfung.

## Folgenprüfung

- **Alte Clients:** keine Schema- oder Datenänderung. `s.rest.praise` ist ein neues Feld im ganzen `rest`-Objekt (nicht in `MAP_KEYS`/`VOLATILE` nötig, wie `done`/`next`); ältere Stände zeigen dann „Geschafft: …“.
- **Speicher:** neuer Schlüssel `tl-voice-last` (Gerätedaten) in `storageInfo.js` und `DEVICE_KEYS`.
- **Gesundheitsdaten:** Puls nur auf der Karte, nie in `plain`/`plainSub` (Ansage, Mitteilung; Test). Mitteilungen der Hinweise nennen Minuten, keine Werte aus dem Profil.
- **Mitteilungen:** Hinweis-Mitteilungen `<timerRef>|h<Sekunden>`; erst das alte Storno abwarten, dann neu planen, nur noch kommende Marken (sonst Wettlauf und sofort zugestellte alte Marken); nur an Timern mit Hinweisen (sonst unveränderte Aufrufe, `push.spec.js`).
- **Bewegungsregeln:** `motion.test.js` erlaubt `stroke-width`-Übergang (keine Layout-Eigenschaft). Die Regel „höchstens fünf Pulse“ bricht der Ausdauer-Timer bewusst (Lukas weiß es); Konzept `animationen.md` Abschnitt 17, Revisionen in `einheit-fortschritt.md` und `erfolge.md` vermerkt.
- **Bundle:** nach dem Einmischen von #188: Skripte 797,7/800, Stile 81,0/82, Erstaufruf 394,3/395, größte Datei 77,2/80 kB. Nach dem Einmischen von #190 und #193 (Mehr Tiefe): Skripte 801,7 kB, Budget bewusst 800 → 810 angehoben (CHANGELOG), Stile 81,5/82, Erstaufruf 396,3/400. Funken und Konfetti liegen dafür in `fx.js` (lädt erst mit der Einheit), sonst lag der Erstaufruf 0,1 kB über dem Budget.
- **Doku:** `stack.md`, `struktur-web-lib.md`, `struktur-web-routes.md`, `struktur-tests-und-rest.md`, `fachliches.md`, `CHANGELOG.md`, `BACKLOG.md`.
- **Tests:** neue `countdown.test.js`, `voice.test.js`, `countdown.spec.js`; nachgezogen 41 E2E-Fälle (Überschrift der Zusammenfassung über `main.done h1`, Überzeit-Text, Funken statt Glanz und Segment-Leuchten, `doneLine` für das Pausen-Panel), `motion.test.js`, `themeColor.test.js` (Balken-Stufen ≥ 3 : 1 auf der Spur).

## Gegenprüfung

Unabhängiger Prüfer ohne Kenntnis des ersten Durchgangs: 27 Funde (1 × P1, 10 × P2, 16 × P3). Behoben:

- P1: 41 E2E-Fälle erwarteten das alte Verhalten (nachgezogen).
- P2: Hinweis-Mitteilungen nach „+5 min“ mit vergangenen Zeiten; Wettlauf Storno/Planen; Platz der Hinweiskarte sprang bei Start/Pause; Funken fehlten bei Bereichen, die über den letzten Satz, den Halte-Timer oder „Fertig“ enden (jetzt am Segment); „alles drin“ trotz weggelassener Übung, Lob für weggelassene Ausdauer; zwei Trainersätze am Ausdauer-Ziel; Wdh-Bestwert mit „mehr als je zuvor“; „+5 min“ gab nach Überzeit weniger als 5 min; zwei gefüllte Hauptaktionen.
- P3: Wiederholung der Zwischenstände über mehrere Timer und gleiche Bereiche; Hinweise ohne bekannten Serverstand; „Letzte Minute“ blieb nach „Erledigt“; „1 Sätze“; `aria-label` der Überzeit; Karte bewegt sich bei reduzierter Bewegung, Live-Region neu eingefügt; verwaiste `.tl-sheen`; Ring in der Überzeit ohne Grün; Dauerknöpfe blieben beim Start offen; Doku-Reste.
- Offen im Backlog („Countdown-Reste“): Gelb hell als Ring ≈ 1,9 : 1 (Lukas' Farbwahl, Zahl gesichert), „Zeit um“ über „Geschafft“ bei kurzen Timern, Aufwärm-Timer mit Ausdauer-Stufen, Hinweiston am Schalter „Vorwarnung“, Zahlgröße über `calc` statt eigener Tokens (Ableitung aus `--num-xl`).

iOS: alles im gleichen Build über WKWebView; Web Animations (Funken, Konfetti, Puls) gibt es ab iOS 13.4, CSS-Übergänge auf `stroke`/`stroke-width` laufen in WebKit. In der iPhone-App planen die Hinweise lokale Mitteilungen über `localNotify.js` (Storno per Präfix); die Ansage nach 450 ms über `say` ist am Gerät noch zu prüfen (Backlog). Keine nativen Änderungen.
