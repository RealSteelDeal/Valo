# Kleine Reste (Paket 5, 25. 12. 2026)

Auftrag: Lukas hat am 24. 12. 2026 die sieben nächsten Pakete freigegeben („in der Reihenfolge und alle umsetzen“). Paket 5 sammelt fünf Reste aus dem BACKLOG. Zwei Fragen hat Lukas am 25. 12. 2026 per Karte entschieden: (a) „Kürzer“, das Zeitbudget der Woche und „Wenig Zeit“ gehen von der gelernten Dauer aus, je Block skaliert, mit derselben Zahl wie die Heute-Karte; (b) die Hinweistöne am Countdown bleiben am Schalter „Vorwarnung“, kein eigener Schalter.

## Inventar

| Punkt | Herkunft | Betroffene Stellen | Ergebnis |
| --- | --- | --- | --- |
| Gelernte Dauer im Zeitbudget | Vorschläge 23. 12., Karte 25. 12. | `budget.js`, `duration.js`, `live.svelte.js`, `BudgetSheet`, Start (Heute-Karte, „Kürzer“), Plan („Kürzer“, Pausen-Sheet), Ritual `/plan/woche`, Übersicht und Zusammenfassung der Einheit | gebaut |
| Übungsbilder vorab für andere Routinen | Vorschläge 23. 12. | `mediaWarm.js`, Start, Einheit | gebaut |
| Pausengrund im Ritual | Pausengrund 22. 12. | `/plan/woche`, `PauseSheet` (Ansicht „Eigener Zeitraum“) | gebaut |
| Trainerton beim Bestwert und vor dem letzten Satz | Wording-Konzept, Countdown-Reste | `voice.js`, Einheit (Hinweis nach dem Satz, Pause), `wording.md` | gebaut |
| „Rest kürzen“ | Bedienung L-S13 | `restCut.js` (neu), `BudgetSheet` (Modus `rest`), `OverviewSheet`, Einheit, `liveMerge.js`, `plantrace.js`, `planupdate.js` | gebaut |
| Eigener Schalter für Hinweistöne | Countdown-Reste | keine | entschieden: bleibt bei „Vorwarnung“, im BACKLOG vermerkt |

Abdeckung: 5 von 5 Punkten gebaut, 1 Entscheidung eingetragen. Geprüft gegen `docs/pruefkatalog.md` an den 7 geänderten Oberflächen (Sheet „Kürzer“, Sheet „Rest kürzen“, Übersicht, Pause, Hinweis nach dem Satz, Ritual, Pausen-Sheet): Wortliste, Tonlage, eine Hauptaktion, keine gestapelten Sheets, Rückgängig, Touch-Ziele, Tokens. Der Katalog selbst brauchte keine neue Zeile.

## 1 Gelernte Dauer im Zeitbudget

- `cutPlan` nimmt `learned` (Minuten aus `shownDuration`). `blockScale` verteilt die Abweichung vom Modell (G): Ausdauer-Blöcke laufen nach der Uhr und zählen wie geplant, alle anderen Blöcke tragen den Unterschied. Alle Blöcke skalieren gleich, wenn neben der Ausdauer weniger als 5 min bzw. weniger als ein Viertel der Routine bleibt oder der Faktor über das Doppelte bzw. unter die Hälfte ginge.
- Das Sheet nennt die Ausgangszahl „meist ca. … min“ (gelernt) bzw. „geplant ca. … min“ (gerechnet); dieselbe Unterscheidung in Übersicht und Zusammenfassung (`plan.budget.learned`). Die Minuten in den Zeilen der Vorschau bleiben Planwerte.
- Eine Bedingung überall: gekürzt wird, wenn das Budget unter der ungerundeten Dauer liegt (Heute-Karte, Start, Ritual).
- Bewusst beim Modell geblieben: Kopfzeile in „Routine bearbeiten“ und „Plan aktualisieren“ (S9), weil sich dort die Routine ändert und die gelernte Dauer nur für ihren heutigen Stand gilt.
- Eigene Auslegung, von Lukas nicht einzeln entschieden: die Regel für die Verteilung je Block (G) und dass das Pausen-Sheet auf `/plan` dieselbe Dauer bekommt wie im Ritual.

## 2 Übungsbilder vorab

- Start holt nach der Routine von heute (mit Hinweis wie bisher) still die Bilder der übrigen Routinen im Wochenplan. Die Einheit holt 1,5 s nach dem Öffnen die Bilder ihrer eigenen Übungen (auch getauschte und hinzugefügte) und der gewählten Geräte.
- Unverändert: nie der ganze Katalog, nicht im Datensparmodus, nur mit aktivem Service Worker, nicht in der iPhone-App (Bilder im Bundle). Fotos von Menschen werden nie vorab geladen.

## 3 Pausengrund im Ritual

- Die pausierte Woche zeigt unter „KW n ist pausiert“ die Auswahl des Grunds; die Wahl speichert sofort mit Hinweis und Rückgängig. Ohne Einwilligung steht dort der Weg zur Einwilligung (Rückweg in dieselbe Woche), bei gesperrtem Schlüssel der Hinweis dazu.
- Im Pausen-Sheet zeigt auch „Eigener Zeitraum“ den Weg bzw. den Hinweis, wenn der Grund nicht wählbar ist.
- Der Grund bleibt Gesundheitsangabe: nur verschlüsselt bzw. auf dem Gerät, nie in Mitteilungen, CSV, Health oder Push. Kein neues Feld, keine Migration.

## 4 Trainerton

- Zwei Vorräte in `voice.js`: nach einem gefeierten Bestwert („Bestwert geknackt: …“) und in der Pause vor dem letzten Satz einer Übung mit mindestens zwei Sätzen („Letzter Satz …“). Beide schweigen, wenn der Trainer schweigt (`celebrationAllowed`, „Erfolge zeigen“ aus); je Bildschirm ein Trainersatz, also kein „Letzter Satz“ neben einem gefeierten Bestwert.
- Der Satz vor dem letzten Satz steht nur, wo die Übung schon als Titel dasteht, und ersetzt dort die sichtbare Zeile „Gleich: …“ (für Screenreader bleibt sie). Gemerkt ist nur die Nummer im Vorrat, der Name kommt aus dem aktuellen Stand.
- Die Formulierungen sind mein Vorschlag nach `wording.md` (T1), von Lukas noch nicht gelesen.

## 5 Rest kürzen

- Übersicht der Einheit, Knopf „Rest kürzen“ (solange etwas offen ist). Die Übersicht schließt, dann öffnet dasselbe Sheet wie „Kürzer“ im Modus Rest: „Wie viel Zeit hast du noch?“, 10 · 20 · 30 min oder eigene Zahl, Vorschau, Warnung zur Schulter-Vorbereitung, Hauptaktion „Rest kürzen · ca. … min“.
- Gekürzt wird nur Offenes in der Reihenfolge von „Kürzer“. Erfasstes bleibt, je Übung bleibt mindestens ein offener Satz, ein Block fällt nur weg, wenn er weglassbar ist und noch nichts darin gemacht wurde. Die Untergrenzen der Ausdauer gelten für den ganzen Teil samt gelaufener Zeit.
- Hinweis „Rest gekürzt“ mit Rückgängig. Gestrichene Sätze stehen in `s.less` (in `MAP_KEYS`, je Übung zusammengeführt).
- Spur: Ohne „Kürzer“ beim Start trägt sie `budget.rest`. „Plan aktualisieren“ (S9) zählt nur das Budget vom Start; die gelernte Dauer lässt gekürzte Einheiten wie bisher aus.
- Der Platz in der Übersicht folgt dem ursprünglichen Fund L-S13; vor dem Start heißt es weiter „Kürzer“.

## Gegenprüfung

Ein unabhängiger Durchgang ohne Kenntnis des ersten fand 1 Fehler, 4 spürbare Mängel und 10 Kleinigkeiten. Behoben: Ausdauer-Routinen wurden mit gelernter Dauer zu stark gekürzt (Faktor des kleinen Rests); „Rest kürzen“ zählte als Zeitbudget für S9; Heute-Karte und Start verglichen verschieden; Rückgängig verlängerte einen Timer über den alten Stand; hinzugefügte Ausdauer bekam den Faktor der Übungen; der Trainersatz blieb nach einem Tausch beim alten Namen und wiederholte sich nach einem Neuladen; Rückweg der Einwilligung verlor die Woche; nachladender Verlauf setzte die Wahl im Sheet zurück; „geplant ca.“ stand vor einer gelernten Zahl; widersprüchliche Sätze in der Referenz. Nicht behoben, im BACKLOG: `plan.budget` bei zwei Geräten zugleich, kleine Ungenauigkeit der Schätzung „Noch offen“.

## Folgenprüfung

- Gleiche Muster: alle Aufrufe von `cutPlan` (Start, Plan, Ritual über `weekRitual.js`, Planvorschlag, Rest) und alle Stellen mit „geplant ca.“ (Sheet, Übersicht, Zusammenfassung) durchgesehen; Planvorschlag bleibt bewusst beim Modell. Alle Leser von `plan_trace.budget` (`planupdate.js`, `duration.js`) geprüft; der Server prüft das Feld nicht inhaltlich, der Export gibt es unverändert aus.
- Tests: 4 bestehende angepasst (Titel des Sheets, Zeile „Gleich“, Text des Bestwert-Hinweises in zwei Specs), neu `restCut.test.js`, `reste-p5.spec.js` und Fälle in `budget`, `duration`, `voice`, `mediaWarm`, `plantrace`, `planupdate`.
- Doku: `CLAUDE.md`, `docs/referenz/` (4 Dateien), `wording.md`, CHANGELOG, BACKLOG. README „Stand“ und `docs/konzepte/README.md`: keine Änderung nötig, kein neues Konzept und kein neuer Bereich.
- Speicher: kein neuer `tl-*`-Schlüssel (`less` und `rest.last` liegen in `tl-live`), kein neues Kontofeld, keine Migration.

## Geprüft und nicht geprüft

- Geprüft: Unit-Tests, ESLint, svelte-check, Build mit Bundle-Messung (Stile 89,2 von 90 kB), E2E in Chromium.
- Nicht prüfbar in der Cloud-Sitzung: WebKit (nur CI), ein echtes iPhone, das Vorabladen mit echtem Service Worker auf schwachem Netz, zwei Geräte zugleich.
- Wackliger Test `fortschritt.spec.js:268`: scheitert lokal in etwa jedem dritten Lauf, auch auf `main` vor diesem Paket (3 von 8 Läufen). Im BACKLOG.

iOS: Alles läuft im selben Build in WKWebView. Das Vorabladen ist dort aus (Bilder im Bundle). Kein natives Gegenstück nötig, keine Änderung an `web/ios/`.
