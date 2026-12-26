# Reste der Oberfläche (26. 12. 2026)

Auftrag: Lukas, 26. 12. 2026 („Ja bitte parallel Paket mit Resten“): die kleinen offenen Punkte der Oberfläche aus dem BACKLOG und veraltete Einträge aufräumen. Nicht Teil: Funktionen für Training und Verlauf, Abgleich zweier Geräte, Teilen großer Seiten, Server, iOS-Projekt.

## Inventar und Abdeckung

- BACKLOG: alle offenen Einträge gelesen, die zur Oberfläche einzeln gegen den Code geprüft. Zehn geschlossen, acht auf den Rest gekürzt.
- Fundlisten der Prüfungen vom 23. bis 25. 12. (`vier-punkte-gegenpruefung.md`, `oberflaeche-p4/gegenpruefung.md`): 30 offene Nummern bearbeitet.
- Bilder: 17 Ansichten bei 1280 und 360 px, die Einheit zusätzlich bei 820 px, vorher und nachher verglichen.
- Geprüft gegen `docs/pruefkatalog.md` B14, D8, D9 und die Kriterien zu Umbruch und Wortwahl.
- Nicht geprüft: echtes iPhone, WebKit (nur CI), dunkles Theme nur in der Einheit im Bild.

## Gebaut

- **Breites Fenster:** Fotos laufen seitlich aus, das Licht des Fotos bleibt über der linken Spalte; Karten auf Start, Plan und Einstellungen stehen auf einer Linie; Sheets über der Mitte des Inhalts, Hinweise höchstens eine Spalte breit; Jahresbild ohne Scrollen; kurze Felder nebeneinander; Fehlerseite an der gemeinsamen Kante; Hover für Zeilen, Karten und Akkordeons.
- **360 px:** Punktketten in Listenzeilen über `Dots`, Reiter im Verlauf mit fester Breite und Auslauf am Rand, „Einstellungen“ in der Tab-Leiste mit mehr Platz, „Satz 2: 2,5 kg mehr als letztes Mal“.
- **Wörter und Rückfragen:** „Ausdauer-Teil n“, „Termin verschieben“, „Verschieben oder auslassen“, „Scheiben & Gewichte“, „Einheit hier verwerfen“, „Abmelden und Daten löschen“, „Angaben endgültig zurücksetzen“; Rückfragen ohne ×, Fokus auf dem Gegenknopf (`focusSoon.js`).
- **Kleinigkeiten:** ein Sheet-Fuß (`.tl-sheet-foot`) statt zehn, Abstand des Rückgängig-Hinweises gemessen statt fest, abgewiesene Einheit in der Liste erkennbar, Info-Knopf am Volumen beim Bearbeiten, Symbol „Schulterpflege“ ohne Rollstuhl, fünf ungenutzte Helfer entfernt.

Mit Absicht gelassen: Zustandstexte zum Netz (G-38, keine Aktion), × an der Frage bei zwei laufenden Geräten (heißt „später“), Titel mit „&“.

Offen für Lukas (BACKLOG): „Überspringen“ als Name von ›, K-019 und V-029, „Woche umplanen“ in Mitteilungen, die Wortwahl aus Paket 4.

## Folgenprüfung

- Alte Wörter: keine weiteren Fundstellen in App, Tests, Go und Gerätetest-Checkliste; Referenz, Konzept und Wortliste mitgezogen.
- Eigene Sheet-Füße: keine weiteren. Hover: zwei Flächen mit Schraffur (Pause in Kalender und Liste) ausgenommen, keine weiteren mit eigenem Verlauf.
- Mitteilungen, Mails, Datenschutztexte, iOS-Startbilder: nicht betroffen.

## Gegenprüfung

Unabhängig, ohne Kenntnis des ersten Durchgangs: 14 Funde (0 × P1, 2 × P2, 12 × P3). Behoben: Hover löschte die Pausen-Schraffur, Hinweisleiste ragte bei 1068 bis 1279 px über die Fuge, Versatz im Theme Puls, Reiter-Auslauf bei Größenänderung, Fokus in zwei Rückfragen, „bitte prüfen“ bei nur vorübergehendem Serverfehler, Schwelle des Jahresbilds, Punktketten im Tag-Sheet, Bildnachweis und Lizenzen, Aufräumen, Referenz. Offen: Punkt am Zeilenende im Teaser „Plan aktualisieren“ und die Wörter der Mitteilungen (beide im BACKLOG).

## Prüfungen

Unit 1937 von 1937, ESLint und svelte-check ohne Meldung. Voller E2E-Lauf in Chromium 851 von 858; die sieben übrigen prüften den alten Stand (× an der Frage „Einheit verwerfen?“, gleich breite Reiter bei 360 px, Wortlaut und Leerzeichen) und sind angepasst und einzeln grün. Dabei gefunden und zurückgenommen: Der Teaser „Dein Training“ hatte das Wort „verschlüsselt“ verloren. Bundle: Skripte 848,4 von 880 kB, Stile 90,5 von 91 kB, Erstaufruf 415,4 von 425 kB.

Nachtrag aus der CI: Der Go-Test `TestAPNsSubscriptionLifecycle` rechnete ab einem festen Datum und fiel seit dem 26. 12. 2026, 10:00 UTC, auf jedem Stand durch, auch auf `main`. Er rechnet jetzt ab der echten Uhr (nur der Test, der Server war richtig). Keine weiteren Go-Tests mit demselben Muster; `go test ./...` grün.

iOS: gleicher Build in der WKWebView, keine nativen Teile berührt. Am iPhone ändern sich Wörter, Umbrüche und Rückfragen; das iPad im Querformat bekommt die Änderungen fürs breite Fenster, Hover greift dort nicht.
