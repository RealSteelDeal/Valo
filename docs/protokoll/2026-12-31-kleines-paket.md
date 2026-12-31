# Kleines Paket: Halte-Timer, Quellen, Kraft-Fotos, verlorene Tipps (31. 12. 2026)

Auftrag (Lukas): „Ja bitte und mach mir visuelle Vorschauen zur Abnahme.“ zu Halte-Timer, Quellen, zwei wackligen Tests, dunklen Kraft-Fotos und fünf Backlog-Punkten.

## Umbau

- **Halte-Timer (E-032):** Die Zeit stand mit 14 px im Ring, das Handy liegt beim Dehnen aber am Boden. Sie steht jetzt groß im Panel, das auch die Pause zeigt, mit Balken und „Abbrechen“. Nach Seite 1: „Seite wechseln“ mit „Seite 2 starten“. Kein Selbstsprung, der Ring am Eintrag bleibt bedienbar. Startet man ein Halten, enden eine laufende Pause und ein anderes Halten (von der App festgelegt).
- **Quellen (E-015):** Der Backlog nannte den Abschluss, die Quellen stehen aber im „Warum“-Fenster. Dort sind sie hinter „Grundlage: n Quellen“ zugeklappt. „Faustregel, ohne Beleg“ und „Von der App festgelegt“ bleiben immer sichtbar.
- **Kraft-Fotos:** `hero_kraft_f_8`, `f_9`, `m_1`, `m_5`, `m_6`, `m_7` ersetzt, `f_4` aufgehellt (`exp` 6). Bei `m_5` reichte Aufhellen nicht, der Mann blieb hinter dem Text. Der Test verlangt jetzt für alle Fotos der Heute-Karte mindestens 60.
- **Verlorene Tipps (Ursache in der App):** Auf Übersichtsseiten steigt eine Karte am unteren Rand noch herein. Drücken gab dem Knopf den Fokus, und `depth.js` stellte die Karte bei Fokus sofort an ihren Platz: Der Knopf rutschte zwischen Drücken und Loslassen weg (gemessen 11 px bei „Starten“ 60 bzw. 90 px über der Tab-Leiste, beide Male blieb die App auf „Plan“). Jetzt gilt das nur noch bei Tastatur-Fokus (`:focus-visible`).
- **Einzelwahl als Radiogruppe:** „Wofür“ im Ausdauer-Teil und „Pause schnell wählen“ im Übungs-Sheet des Editors (letzter Rest der Prüfung vom 14. 12.).

## Wacklige Tests

Beide („Starten“ in WebKit, „Kleinster Gewichtsschritt“ in `studio.spec.js`) blieben an derselben Stelle hängen: Tipp auf „Starten“ im Tab „Plan“, die Einheit geht nicht auf. Das passt zum behobenen Fehler. Belegt ist er in Chromium; WebKit läuft nur in der CI, der Punkt bleibt deshalb offen, bis genug Läufe ohne Hänger da sind.

## Gegenprüfung

Ein unabhängiger zweiter Durchgang fand fünf Punkte, alle behoben: zwei Tests mit den alten Knopf-Rollen, zu wenig Platz unter dem Schritt bei hohem Panel (`--rest-h`), verlorener Tastatur-Fokus nach „Seite 2 starten“, eine Übergangspause hinter dem laufenden Halten, ein veralteter Testtitel. Safari auf dem iPhone gibt Knöpfen beim Tippen den Fokus vermutlich nicht (nicht geprüft); der verlorene Tipp ist deshalb nur für andere Browser belegt.

## Folgenprüfung

- `:focus-within` in `depth.js`/`space.js`: keine weiteren Fundstellen.
- `WhyContent` nutzen alle „Warum“-Fenster (Tipps, Plan-Check, Planvorschlag, Plan aktualisieren, Routine, Verlauf); Tests mit Quellen angepasst.
- Helligkeit: `routine_kraft_m` (kleines Vorschaubild im Plan) ist ebenfalls dunkel, gehörte nicht zum Auftrag.

## Nachtrag: Lauf auf main rot (1. 1. 2027)

Nach dem Merge scheiterte `einheit-platz.spec.js:37` auf `main`, ausgerollt wurde nichts. Dieselben Tests waren schon in früheren Läufen einzeln aufgefallen. Zwei Ursachen in der App, nicht im Paket:

- **Zurückspringen beim Eintippen:** `refixNav` prüft, ob gerade getippt wird, setzt die Scrollposition aber erst im nächsten Bild. Kam der Fokus dazwischen, sprang die Seite doch. Es prüft jetzt auch im Bild selbst. Neuer Test mit angehaltenen Bildern: vorher rot, jetzt grün.
- **Fotostreifen von Schritt 1:** Er wurde ein Bild lang unsichtbar gemessen, der Schritt stand so lange 98 bis 112 px zu tief. Gemessen wird jetzt gleich nach dem Aufbau, vor dem ersten Bild. Ob der Streifen erscheint, ist bei 360, 390 und 430 px Breite und 760 bis 1040 px Höhe unverändert (24 von 24).

Weitere Stellen mit demselben Muster: keine (`scrollTo` sonst nur beim Schrittwechsel, kein anderer unsichtbar gemessener Block in der Einheit).

**Jahreswechsel:** Der Lauf nach Mitternacht (Wien) zeigte fünf Tests mit festen Annahmen zum Datum, die App rechnet richtig. Monatsaufgabe: Der Monat ist der des Donnerstags der Woche (`weekMonthIn` in `clock.js`). Pausen-Kalender: Der Montag liegt im Vormonat, `showDay` blättert vor und zurück. `hr.spec.js`: Alter statt festem Geburtsjahr. Gegenprobe: alle Dateien ohne eigene Zeitzone mit Datum 1. 1. 2027 gelaufen (bis zum Zeitlimit 352 von 358, einer rot, allein 6 von 6 grün) (Backlog, wacklige Tests).

iOS: gleicher Build, keine native Änderung; kommt mit dem nächsten TestFlight-Build.
