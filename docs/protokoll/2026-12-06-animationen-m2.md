# 2026-12-06 · Animationen M2: Einheit und Abschluss

Schnitt M2 aus [`docs/konzepte/animationen.md`](../konzepte/animationen.md) 14.5 (Tabelle „Nach E8“: B1 c, B2 d, B3 d, C1 c, D1 c, D2 b, D5 c, D6 c, D12 b, E1 b) zusammen mit dem Rest aus Erfolge EF-3 (Satzknopf-Aufleuchten, `UndoToast`-Variante `record`, Live-Prüfung „Erfolge zeigen“/Meiden in der Einheit, Vorher/Nachher in der Zusammenfassung). Alle Werte (G) wie in der Tabelle, Abweichungen unten.

## Inhalt
- **`lib/motion.js`** (alles über `play()`, reduziert Endzustand bzw. kurzer Schein, Rückgabe = Dauer für die Warteschlange):
  - Effekt-Ebene im Knopf (`.tl-fxhost`/`.tl-fxclip` in `app.css`: unter dem Inhalt, über der Fläche, eigener Clip, damit das Leuchten des Knopfs sichtbar bleibt), `tapPoint` (Tastatur: Mitte).
  - `fillFrom` (B1 c, Kreis `.tl-fill` vom Tipp-Punkt, `scale` 300 ms), `drawIcon` (B1 c, E1 b, Striche über `stroke-dashoffset`, `fill: backwards`).
  - `pressWave` (D1 c, Welle `.tl-wave` 550 ms + Leuchten), `recordShine` (B2 d, Pokal 0,6 → 1, Glanz `.tl-sheen` 650 ms, Gold-Leuchten 700 ms).
  - `staggerIn` (C1 c, 50 ms versetzt), `glideBetween` (D6 c, 320 ms `--ease-in-out`), `segmentGlow` (D5 c, grün 450 ms, danach das nächste Segment 450 ms, nie zugleich).
  - `MOMENT_ORDER` hinten um `schritt`, `timer`, `pause` erweitert (Rückmeldungen, keine Feiern).
- **Einheit** (`routes/einheit/+page.svelte`):
  - Satz erfassen: Kreis vom Tipp-Punkt, Häkchen zeichnet sich (B1 c). Bestwert live (B2 d) nur mit `liveFeier` (neu in `achieve.js`): Pokal, Glanz und Gold-Leuchten am Satz als Moment `bestwert`, Hinweis mit `tone: 'record'`, Haptik `success` einmal.
  - Fortschrittssegmente mit Füllung über `scaleX`; fertiger Schritt grün, dann das nächste in `--primary` (D5 c, Moment `schritt`). Schließt ein Bestwert-Satz oder ein ablaufender Timer den Schritt ab, leuchtet nur Satz bzw. Ring, das Segment wechselt nur die Farbe (`startTransition(…, quiet)`).
  - Pausenbalken linear als Web Animation (B3 d); 600 ms vor dem Ende `--primary` mit „Weiter mit <nächster>“ und Leuchten (Moment `pause`), nur bei frischem Ende auf sichtbarer Seite und unverändertem Ende.
  - Timer-Ring leuchtet am frischen Ende 1 s grün (D12 b, Moment `timer`). Haken der Checkliste und „Erledigt“ am Timer zeichnen sich (E1 b). „Einheit speichern“ mit Welle (D1 c).
  - Beim Speichern bekommt jeder Bestwert `prevDate` (`prevBestDate` in `records.js`).
- **Zusammenfassung** (`SessionSummary.svelte`): Kopfzeilen (Kreis, Titel, Unterzeilen, Upload, Kennzahlen) 50 ms versetzt; mit Feier Kreis mit sich zeichnendem Häkchen und Kennzahlen, die 700 ms hochzählen (C1 c). Karten und „Fertig“ stehen still. Bestwerte als „vorher 60 kg (3. 12.) → heute 62,5 kg × 15“ (`recordCompare`, `shortDay` in `summary.js`).
- **`UndoToast`**: Variante `record` (Fläche `--record`, Schrift `--on-record`, Pokal, Rückgängig bleibt).
- **`Segment`**: gewählte Fläche gleitet (D6 c). **Startseite**: „Starten“ mit Welle (D1 c). **Übungs-Picker**: „Hinzufügen“ leuchtet bei der ersten Auswahl (D2 b).
- **Doku:** `CLAUDE.md` (motion.js, achieve.js, records.js, summary.js, Toast, Segment, Picker, Einheit, Zusammenfassung, Specs), Vermerk in `animationen.md` 14.5.

## Entscheidungen mit Grund
- **B1 c mit `transform` statt `clip-path`:** Die harte Grenze erlaubt nur `transform`/`opacity` (`stroke-dashoffset` fürs Zeichnen). Ein Kreis, der von 0 auf den Radius bis zur entferntesten Ecke wächst (`circleAt`), sieht gleich aus und läuft auf dem Compositor.
- **Bestwert live nur mit `liveFeier`** (Prinzip 12/J3, „unbekannt = nicht feiern“): Schalter „Erfolge zeigen“ an, Auswertungsstand bekannt, kein „Schulterwert steigt“ (aus den bisherigen Einheiten), Trainingsprofil und Tipps nicht gesperrt, keine Meiden-Übung. Der Schulterwert dieser Einheit ist erst im Abschluss bekannt, dort gilt die bisherige Dämpfung. Gedämpft bleiben Text „Neuer Bestwert“ und Pokal (Information), nur ohne Gold, Glanz und Feier-Haptik.
- **Neue Momente `schritt`, `timer`, `pause` sind Rückmeldungen:** Sie laufen auch bei „Erfolge zeigen“ aus und stehen in `MOMENT_ORDER` hinter den bisherigen; so gilt weiter „höchstens ein Leuchten je Bildschirm und Augenblick“ mit Bestwert vor allem anderen.
- **Ein Leuchten je Augenblick:** Schließt ein Bestwert-Satz (bzw. ein Timer-Ende) den Schritt ab, kein D5 c. `segmentGlow` beendet das grüne Leuchten, bevor das nächste Segment leuchtet. Haptik `success` nur einmal.
- **D2 b am Picker statt an „Einheit speichern“:** Der Speichern-Knopf ist nie gesperrt (N19, Prüfung erst nach dem Versuch). Der einzige Knopf in Einheit und Abschluss mit gesperrt → bereit ist „Hinzufügen“ im Übungs-Picker (Modus „Hinzufügen“: Routineneditor, Bearbeiten und Nachtragen; der Tausch-Modus wählt mit einem Tipp). `RestrictionSheet` bleibt ohne, weil dort der Bereichs-Chip schon leuchtet.
- **D1 c beim Drücken:** „Starten“ und „Einheit speichern“ wechseln danach die Seite; auf `pointerdown` ist die Welle sichtbar, bevor das passiert. Tastatur löst sie nicht aus (keine Bewegung bei Tastenaktionen).
- **C1 c als Feier:** Prinzip 12 zählt C1 zu den Feiern. Schalter aus bzw. gedämpft: nur das versetzte Erscheinen (Orientierung), keine zählenden Zahlen, kein Zeichnen.
- **B3 d Knöpfe im Endzustand:** Auf `--primary` werden „−15 s“/„+15 s“/„Weiter“ zu Rahmen in `--primary-foreground` („Weiter“ fett mit 2 px), damit Schrift nur über das `--on`-Token auf der Fläche steht (`themeColor.test.js`) und keine zweite gefüllte Fläche entsteht; die Sichtprüfung zeigte „Weiter“ zuerst gestrichelt (Stil `.skip` des Blocks), jetzt durchgezogen.
- **C1 c nur an den Kopfzeilen:** Wandern alle Zeilen der Zusammenfassung 10 px ein, springt „Fertig“ (`meilensteine.spec.js` misst seine Lage über die Wartezeit der Feier), und die Feier-Momente müssten auf das Ende des Erscheinens warten. Karten (Meilenstein, Bestwerte, Woche) und Aktionen stehen deshalb vom ersten Bild an; ihre Momente laufen wie bisher sofort.
- **Ältere gespeicherte Zusammenfassungen** ohne `prevDate` zeigen den Vergleich ohne Datum.
- **D6 c nicht von bzw. zu einem Leerwert:** Eine neutrale Wahl hat keine getönte Fläche, die gleiten könnte; dann springt sie.

## Alte Clients
- Kein Schema-Wechsel, keine Migration, keine neuen Felder am Konto oder an Einheiten. `prevDate` steht nur in der lokalen Zusammenfassung (`summary.js`), fehlt es, gilt der Text ohne Datum.
- Laufende Einheiten älterer Stände (ohne `s.rest.next`) zeigen das Pausen-Panel wie bisher, B3 d sagt dann „Weiter geht’s.“; `kompatibel.spec.js` grün.

iOS: Kein natives Gegenstück nötig. Gleicher Build in WKWebView über Capacitor; Web Animations ab iOS 13.4, `getTotalLength` an SVG-Pfaden, Haptik über `@capacitor/haptics`. Am Gerät zu prüfen: Kreis und Häkchen im Satzraster, Pausenbalken im Hintergrund und zurück (ohne nachgeholtes Leuchten), Bestwert-Glanz; dazu einmal unter „Bewegung reduzieren“ (Einstellungen → Bedienungshilfen → Bewegung), dann nur Endzustände bzw. kurzer Schein. Den Gerätetest macht der Nutzer; er ist kein Blocker.

## Prüfung
- **Sichtprüfung** (vite preview auf Port 4278, gemockte API, erfundene Daten) bei 390 und 360 px, hell und dunkel: Bestwert-Satz mit Gold-Hinweis, Pausen-Panel normal und im Endzustand, Segment nach abgehakter Checkliste, Zusammenfassung mit Vorher/Nachher. Kein Überlauf, der Vergleich bleibt bei 360 px einzeilig.
  - Befund: „Weiter“ im Endzustand gestrichelt (Stil `.skip` des Blocks) – behoben, durchgezogen 2 px.
  - Unter `page.clock` blieb der Pausenbalken voll (die Web Animation läuft auf der echten Zeitachse); in Echtzeit geprüft: 75 s Pause, nach 3 s 99,8 % → 95,7 %.
- **Leitlinie „Einfach“:** eine gefüllte Fläche je Ansicht auch im Pausen-Endzustand; Upload-Status, Schulterwert-Abfrage und Rückgängig unverändert sichtbar; Stepper ohne Bewegung (E2 a).
- **Datenschutz:** keine neuen Daten; Bestwerte und Vergleich nur in der Seite, nie in Mitteilungen, CSV oder Health.
- **Code- und Design-Review:** 4 Befunde (zusammengeführt), jeder am Code nachgeprüft; 4 umgesetzt, 0 abgelehnt.
  1. B1 c unsichtbar (mittel): `data-fx` hatte keine CSS-Regel, der Kreis in `--primary-soft` wuchs über einer schon getönten Fläche. Neu `.set[aria-pressed='true']:global([data-fx='fill'])` mit `--card` und `--foreground`; der Rand steht schon in `--primary` wie am Ende (meist war der Satz als nächster so umrandet, sonst spränge er zweimal). `:global`, weil Svelte die Regel sonst als ungenutzt entfernt: Der erste Versuch ohne `:global` fiel genau daran im neuen E2E-Check durch. Der Test prüft jetzt die berechnete Fläche beim Start der Füllung (`--card`, ungleich `--primary-soft`) und danach die Tönung.
  2. Timer läuft auf einem nicht angezeigten Schritt ab (niedrig): Ring-Moment und `quiet` nur noch, wenn der Ring gerendert ist; sonst leuchtet das Segment (D5 c). Neuer E2E-Fall und Quelltext-Prüfung in `motion.test.js`.
  3. `prevBestDate` passte nicht zu `findRecords` (niedrig): Zeit vergleicht wie `timeRecord` nur mit Sätzen mit mindestens dem Zusatzgewicht (ohne solche mit allen), Wdh ohne Gewicht (Eigengewicht, 0 kg) über alle Sätze; für Gewicht × Wdh mit 0 kg gleichwertig, weil `best` dann keine belasteten Sätze kennt. Unit-Test für beide Fälle.
  4. CLAUDE.md „Bestwert live“ nannte Haptik `success` ohne Bedingung: an `liveFeier` angepasst, dazu die Einträge zu `fillFrom` und zum Timer-Ring.

## Tests
- Unit: 1092 von 1092 (neu u. a. `motion.test.js` M2: Kreis vom Tipp-Punkt, Zeichnen, Welle, Bestwert-Glanz, Versatz, Gleiten, Segment, reduziert, Quelltext der Einheit; `achieve.test.js` `liveFeier`; `records.test.js` `prevBestDate`; `summary.test.js` `recordCompare`/`shortDay`).
- Build ohne Fehler. Go unverändert (kein Backend-Code).
- E2E voll (Port 4178, 2 Worker): 517 von 520. Fehlgeschlagen:
  - `push.spec.js` „Aktivieren …“ erwartet fest den Ursprung `127.0.0.1:4173`; nur lokal wegen Port 4178.
  - `meilensteine.spec.js` (2): „Fertig“ wanderte mit dem versetzten Erscheinen, und der Meilenstein wartete auf dessen Ende. Behoben (C1 c nur an den Kopfzeilen, siehe Entscheidungen), Test unverändert.
- Nachlauf nach den Korrekturen: `meilensteine`, `erfolge`, `session`, `motion-einheit`, `fortschritt`, `studio`, `kompatibel`, `ersterblick`, `heute`, `einheit-karte`: 111 von 111.
- Nach dem Abgleich mit `main` (E9 #111, F6 #109): Unit 1116 von 1116, Build ohne Fehler, E2E voll 537 von 539. Fehlgeschlagen nur `push.spec.js` (Port, siehe oben) und `jahr.spec.js` „schnell weitergetippt …“ (Zeitüberschreitung unter Last); allein zweimal wiederholt `jahr.spec.js` 22 von 22.
- Nach dem Review: Unit 1117 von 1117 (neu `records.test.js` Zeit/Eigengewicht), Build ohne Fehler; `motion-einheit.spec.js` 14 von 14 (neu: Timer auf anderem Schritt; Fläche während der Füllung), `session`, `studio`, `fortschritt` 38 von 38. Den vollen E2E-Lauf macht die CI.
- Neu `motion-einheit.spec.js` mit 13 Tests (nach dem Review 14): B1 c und B2 d, B2 d mit Schritt-Abschluss, D5 c mit E1 b, D12 b, B3 d, C1 c mit Vorher/Nachher, D1 c, D6 c, D2 b; Schalter aus; Meiden; reduziert (Einheit; Abschluss und Starten). In jedem Test zählt ein MutationObserver Augenblicke mit mehr als einem Leuchten: immer 0.
- Angepasst: `session.spec.js` (Text „vorher 60 kg (5. 1.) → heute 62,5 kg × 15“), `fortschritt.spec.js` (reduziert: kein Leuchten statt kein `.flash`).

## Offen
- Keine.
