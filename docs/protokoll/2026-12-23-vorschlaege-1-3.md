# Vorschläge 1 bis 3 (23. 12. 2026)

Auftrag Lukas 23. 12. 2026 (Gesamt-Review, Teil 5): neue Vorschläge; aus den neun wählte er die Empfehlung („4. ja alle Empfehlungen bauen“), also 1 „Bereit fürs Studio“, 2 „Kraft · von Anfang bis heute“, 3 „Dauer lernt mit“. Die Vorschläge 4 bis 9 sind nicht gewählt.

## Inventar

Betroffen sind 4 Seiten (Start, /verlauf, /plan, /plan/woche), 2 neue und 5 geänderte Module in `web/src/lib` (`mediaWarm.js`, `duration.js`; `strengthTrend.js`, `momentLines.js`, `photoTurn.js`, `priority.js`, `planupdate.js`), dazu `storageInfo.js` und der Kommentar in `swCache.js`. Zustände je Stelle: leer, laden, Fehler, kein Netz, gedämpft, „Erfolge zeigen“ aus, Datensparmodus, ohne Service Worker, iPhone-App. Kein Backend, kein Schema, kein neuer Gerätespeicher-Schlüssel.

## 1 Bereit fürs Studio

- **Revision einer Regel (Lukas 23. 12. 2026):** „Übungsbilder nicht vorab cachen“ gilt weiter, ausgenommen die Routine von heute. `CLAUDE.md`, `medien.md` und `fotos.md` nennen die Ausnahme.
- Start holt 1,5 s nach dem Laden alle Bilder der Folgen der heutigen Routine und das Gerätebild des Ausdauer-Teils (`mediaWarm.js`, nachgeladen, damit der Erstaufruf nicht wächst). Es sind normale Anfragen der Seite, höchstens 3 zugleich; der Service Worker legt sie wie beim Ansehen in den Cache `media`.
- Nicht geladen wird: ohne aktiven Service Worker (dann bliebe nichts im Cache), im Datensparmodus des Browsers (`navigator.connection.saveData`), in der iPhone-App (Bilder liegen im Bundle), ohne Netz.
- Fehlt nach dem Versuch etwas, steht im Hinweisplatz von Start „n Bilder für heute fehlen noch“ mit „Jetzt laden“ und dem Satz „Ohne Empfang fehlen im Studio sonst die Bilder der Übungen.“ (T3). Ohne Netz ist es eine Zeile ohne Knopf: „Laden geht nur mit Netz.“ (Wortliste). Vorrang nach „Einheit von gestern fehlt“ (`START_HINTS`).
- Grenzen (im Backlog): nur die Routine von heute, nicht „Als Nächstes“, nicht eine andere über „Einheit starten“ gewählte Routine, keine Tausch-Alternativen. Bei „Gerät nach Wahl“ kommt das Bild des auf diesem Gerät zuletzt genutzten Geräts (`tl-cardio-last`); die Einheit belegt zuerst mit dem Gerät der letzten Einheit dieser Routine vor, auf einem zweiten Gerät kann das Gerätebild also fehlen, ohne dass der Hinweis es meldet.
- Datenschutz: keine neuen Daten, keine neuen Empfänger; die Anfragen gehen an den eigenen Server wie beim Ansehen. Der Server sieht dadurch früher, welche Bilder zur heutigen Routine gehören; dieselbe Information steht dort schon im Wochenplan des Kontos. Die Tabelle „Auf deinem Gerät“ nennt den Cache jetzt mit „dazu die Übungsbilder der Routine von heute“. Keine neue Fassung der Datenschutzerklärung (kein neuer Zweck, keine neue Datenart); falls Lukas das anders sieht, `POLICY_VERSION` anheben.

iOS: In der iPhone-App nichts zu tun, die Bilder sind im Bundle (`isNative()` überspringt). In Safari und als Web-App am Home-Bildschirm läuft es über den Service Worker; `navigator.connection` gibt es in WebKit nicht, der Datensparmodus von iOS wird dort also nicht erkannt (im Standardplan rund 25 kleine SVG-Dateien, nachgerechnet 23 für den Krafttag, einmalig je Stand eines Bilds).

## 2 Kraft · von Anfang bis heute

- Neue Karte im Verlauf unter „Kraft · letzte 4 Wochen“: je Übung bester Arbeitssatz der ersten Einheit gegen den besten der letzten 28 Tage (`strengthJourney`, (G)). Nur Übungen, deren erste Einheit vor diesen 28 Tagen liegt und die in ihnen vorkommen; höchstens 4, häufigste zuerst. Die Karte fehlt ganz, solange es keine solche Übung gibt (kein leerer Zustand, Ebene 1 Regel 7).
- Zeile: Name, „Am Anfang 40 kg × 8 · jetzt 62,5 kg × 8“, rechts der Zuwachs („+22,5 kg“, bei Gegengewicht „−10 kg“, bei gleichem Gewicht „+3 Wdh“) nur bei Zuwachs. Tipp öffnet den Verlauf der Übung wie in der Karte darüber. Name der Zeile beginnt mit dem sichtbaren Text.
- Ton: Zeilen T3; darunter ein Trainersatz T1 (`journeyLine`, Vorrat `JOURNEY`, fest je Monat), nur wenn mindestens eine Übung zugelegt hat. Er schweigt gedämpft (`celebrationAllowed`, Start ruhig) und bei „Erfolge zeigen“ aus; gedämpft entfällt auch die Zuwachs-Marke. Tonkarte in `wording.md` um die Stelle ergänzt (20 Trainer-Stellen).
- Alte Gewichte mit unklarem Bezug: Übungen mit „kg je Hantel“ oder „kg mit Stange“, deren erste Einheit vor dem 17. 12. 2026 liegt, fehlen in der Karte, bis sie unter „Alte Einträge prüfen“ abgehakt sind (`REVIEW_REFS`, `REVIEW_BEFORE`, `tl-loadref-checked`); sonst stünde dort womöglich ein falscher Zuwachs oder Rückschritt (Fund der Gegenprüfung).
- Datum im Kopf mit Jahr („seit 9.8.2026“), weil der Anfang länger als ein Jahr zurückliegen kann; die Ausdauer-Karte daneben bleibt bei „seit So., 9.8.“.
- Kein Foto: Die Karte ist eine Liste im Verlauf, daneben kein Platz, ohne die Zeilen aus dem ersten Blick zu schieben.

iOS: gleicher Build, kein natives Gegenstück.

## 3 Dauer lernt mit

- `duration.js`: Die angezeigte Dauer einer Routine ist der Median der letzten 4 eigenen Einheiten mit dem heutigen Stand der Routine (`plan_trace.rv`), ab 3 Einheiten, ohne Einheiten mit Zeitbudget und ohne solche über dem Doppelten der Schätzung. Das ist dieselbe Stichprobe wie S7 in „Plan aktualisieren“; `planupdate.js` nutzt jetzt `sampleDurations` daraus, ein Test hält die Grenzen gleich.
- Angezeigt auf Start (Heute-Karte, „Als Nächstes“, Sheet „Einheit starten“, Tag-Sheet), /plan (Tagesliste, Teilen, „Insgesamt“ der Routinenliste) und /plan/woche (ungekürzte Zeilen). Weicht der Wert in 5-Minuten-Schritten vom gerechneten ab, erklärt ein Info-Knopf an der Heute-Karte: „So lange hast du die letzten n Male meist gebraucht. Gerechnet wären es ca. x min.“
- Gerechnet wird weiter mit dem Modell, wo gekürzt oder verglichen wird: Zeitbudget der Woche, „Wenig Zeit“, Pausen-Sheet, Zeitbudget-Sheet. Reste im Backlog.
- Mit erledigt: /plan und /plan/woche rechneten alte Vorlagen mit Phasen fest mit Phase a; jetzt mit der aktuellen Phase (Backlog „Dauer je Phase“).
- In der Routinenliste zeigt „Insgesamt“ den gelernten Wert; „Kraft“ ist dann der Rest neben der geplanten Ausdauer. Bliebe dabei weniger als 5 min Kraft, gilt die gerechnete Dauer.
- Die Grenze „über dem Doppelten der Schätzung“ hängt an der Schätzung der jeweiligen Seite (Start `rawMin`, /plan `routineStats`, „Plan aktualisieren“ mit eigener Schätzung). Liegt eine Einheit genau an dieser Grenze, können zwei Seiten verschiedene Mediane zeigen; nicht vereinheitlicht.
- Die Seite /plan/routine (Kopfzeile, Teilen der Routine) zeigt weiter die gerechnete Dauer: Dort wird die Routine bearbeitet, die Zahl folgt jeder Änderung sofort, der gelernte Wert gälte nur für den gespeicherten Stand. Im Backlog.

iOS: gleicher Build, kein natives Gegenstück.

## Folgenprüfung

- Gleiches Muster „Dauer einer Routine anzeigen“: `grep` nach `approxMin(`, `routineStats(` und `estMin(` in `web/src`. Umgestellt: Start (3 Stellen), /plan (3), /plan/woche (1). Bewusst nicht: `BudgetSheet`, `/plan/routine` (`routineView.js`, `routineShare`), `PauseSheet`, „Wenig Zeit“ in `weekRitual.js`, `/plan/aktualisieren` (zeigt Modell und Median schon nebeneinander), die Einheit selbst (Restzeit aus dem Plan) und Mitteilungen (nennen keine Dauer).
- Gleiches Muster „Bild erst beim Ansehen“: Stockfotos bleiben dabei (`fotos.md`), Vorschaubilder am Titel nutzen das erste Bild der Folge und sind damit mit abgedeckt.
- Texte: `einfach.test.js` (geschütztes Leerzeichen, Datum), `regeln.test.js` Abschnitt 7 (kein „!“, kein Emoji), `whitespace.test.js` grün. Der Titel des Info-Knopfs hatte zuerst ein normales Leerzeichen, der Test fand es.
- Gerätespeicher: kein neuer Schlüssel; Text des Caches `media` in `storageInfo.js` angepasst.
- Bundle: Erstaufruf 416,0 kB (main 414,8, Budget 415), Skripte gesamt 859,6 kB (main 856,6, Budget 860). `mediaWarm.js` wird nachgeladen; der Rest (Hinweiszeile, `duration.js`) gehört zu Start. Budget bewusst angehoben auf 420 bzw. 870 (`bundle-budget.json`).
- Doku: `CLAUDE.md`, `docs/konzepte/medien.md`, `fotos.md`, `wording.md`, `docs/referenz/struktur-web-lib.md`, `struktur-web-routes.md`, `struktur-tests-und-rest.md`, `fachliches.md`, `CHANGELOG.md`, `BACKLOG.md`. README „Stand“ unverändert (führt keine einzelnen Karten).
- Prüfkatalog: kein Kriterium ändert sich; geprüft gegen A (Ebene 1), B (Texte, Wortliste, Ton), C (Bedienung, Touch-Ziele), F (Zustände F1 bis F5).

## Nicht geprüft

- WebKit (Projekt `webkit` läuft nur in der CI), echtes iPhone, echter Funkschatten im Studio.
- Datensparmodus nur als Unit-Test (`saveData`), nicht im Browser.

## Gegenprüfung

Ein Subagent ohne Kenntnis des ersten Durchgangs prüfte den ganzen Diff: kein P1, 5 P2, 11 P3. Behoben: Hinweistext (bei Übungen steht ohne Bild kein Piktogramm), Übungen mit unklarem alten Gewichtsbezug in der Kraft-Karte, Doku zum Tag-Sheet, Zahl der Dateien, verwaister Typ-Kommentar, Fehlerbehandlung und überholte Läufe in `warmToday`, `FORGOT_FACTOR` nur noch an einer Stelle, Einheiten in /plan/woche nur einmal je Rendern lesen, Randfall „Kraft ca. 5 min“, Zeiger der Zeile ohne Netz, Titelzeile der Info-Blase, Monatswechsel des Trainersatzes nach Ortszeit, Tests (Vorrang des Hinweises, Bildfolgen ohne Service Worker). Dokumentiert statt geändert: /plan/routine, Gerätebild auf dem zweiten Gerät, Grenze der Stichprobe je Seite, Datumsformat. Offen geblieben als Testlücke: Zeile ohne Netz, Datensparmodus und gedämpfte Karte nur als Unit-Test bzw. gelesen, nicht im Browser.
