# Pausen-Karte auf Start (30. 12. 2026)

Auftrag (Lukas): „Die Darstellung der Pause ist so langweilig.“ Drei Skizzen (Projektdateien `pause-start-2026-12-30/`): A Foto, B Ring, C Kalender. Lukas wählte **A**.

## Gebaut

- Karte: Foto beim Ausruhen, „Noch n Tage Pause“ (mit heute gezählt) bzw. „Letzter Pausentag“, ein Strich je Tag (ab 22 Tagen ein durchgehender Balken, bei einem Tag keiner), „seit … bis …“, „Danach geht’s weiter“ mit dem ersten Termin nach der Pause (bis 8 Wochen voraus, auch Bonus) (ohne Termin keine Zeile), „Pause heute beenden“.
- „Keine Erinnerungen …“ steht hinter dem Info-Knopf „Was heißt Pause?“; Grund, „Gute Besserung.“ und „Schönen Urlaub.“ bleiben sichtbar.
- Wochenleiste: ein Band statt gestreifter Kreise, am Wochenrand offen, wenn die Pause weitergeht; heute gefüllt.
- Serienzeile neben der Karte: „Deine Serie bleibt: 3 Wochen“; „pausiert bis …“ nur noch, wenn die Karte fehlt (laufende Einheit). Der Satz „Als Nächstes …“ im Kopf entfällt, wenn die Karte den Termin nennt.

## Revision

Fotos zeigten bisher nur Menschen beim Training. Die Pausen-Karte ist die einzige Ausnahme (`fotos.md`, `CLAUDE.md`, Prüfkatalog D7).

## Datenschutz

Das Foto hängt nie vom Grund der Pause ab, und die Fotos für Frau und Mann werden immer beide geladen. Speicher, Datenschutztexte und CSP unverändert.

## Folgenprüfung

- „Pause bis …“ im Pausen-Sheet und „pausiert bis …“ in Verlauf ▸ Serie bleiben (dort steht keine Karte daneben).
- Gestreift bleiben Tagesliste im Plan, Kalender im Verlauf und Zeitraumwahl: dort ist jeder Tag eine eigene Zeile bzw. Zelle.
- „Nächste Woche“ im Plan nutzt dieselbe Leiste und bekommt das Band mit.
- `stockphotos.mjs` lieferte für 24 alte Fotos minimal andere Dateien (Unsplash kodiert neu); übernommen sind nur die zwei neuen, alle übrigen bleiben byte-gleich.

iOS: gleicher Build, keine native Änderung; `cqw` ab iOS 16 (die App nutzt Container-Einheiten schon).

## Gegenprüfung

Unabhängiger Durchgang am Code: 1 × P1, 6 × P2, 8 × P3.

- Behoben: zwei Pausen direkt hintereinander zählen als eine (`pauseRun`; „Pause heute beenden“ lässt die zweite stehen und sagt das), Bildausschnitt in Puls und Klar, kräftigerer Rand am Band, nächster Termin auch über eine ausgelassene Woche hinweg, „Deine Serie bleibt“ nur noch in der Wochenkarte, langer Balken zählt heute als offen, Umbruch langer Routinennamen, Atlas-Titel, Kommentare, Referenz und Bildnachweise („Fotos von Menschen“).
- Bewusst so: „Danach geht’s weiter“ nennt auch Bonus-Termine, wie die Karte „Als Nächstes“.
- Schon vorher so, im Backlog: Läuft in der Pause eine Einheit, zeigt Start an Termin-Tagen die normale Heute-Karte; „Andere Routine starten“ fehlt in der Pause, wenn die Zeile im Schnellzugriff abgewählt ist.
- Nicht geprüft: Darstellung in WebKit (nur in der CI) und am echten iPhone.

## Nachtrag 31. 12. 2026: Verlauf

Lukas: „Bitte deine Empfehlungen umsetzen.“ (Pausenwoche im Verlauf anpassen).

- „Diese Woche“ im Überblick: ist die laufende Woche wegen der Pause ohne Soll, stehen dort „Noch n Tage Pause“ und derselbe Balken wie auf Start (`PauseBar.svelte`). Statt der Ringe (ohne Soll immer leer) steht das Pausen-Symbol; die Kennzahlen bleiben nur mit Kraft oder zählenden Minuten (keine Zahlen mit 0). Der Grund der Pause steht dort nicht.
- Zeile „Serie“: in dieser Woche „bleibt in der Pause erhalten“ statt eines zweiten Datums. Sonst weiter „pausiert bis …“, jetzt bis zum Ende direkt anschließender Pausen, ebenso im Serien-Sheet.
- Bleibt neben der Pause ein Rest-Soll, ändert sich nichts. „Für diese Woche ist kein Soll geplant.“ gibt es weiter für Wochen ohne Soll außerhalb einer laufenden Pause.
- Kein Foto: Der Verlauf ist eine Datenseite, das Foto steht auf Start.
- Endet die Pause vor dem Wochenende und war der Rest der Woche frei, steht danach wieder „… kein Soll geplant.“ (bewusst).
- Gegenprüfung (kein P1, 2 × P2, 6 × P3) behoben: ohne Serie heißt die Zeile „Pause läuft“, die Tageszahl stimmt auch, wenn der Verlauf über Mitternacht offen war, kein leerer Abstand bei einem Tag Pause, Tests für Rest-Soll und Serie 0.
- Nebenbei: `meilensteine.spec.js` („zweites Gerät …“) scheiterte auch auf `main` gelegentlich, weil die laufende Einheit von Gerät B je nach Tempo auf Gerät A erschien; der Test trennt die beiden jetzt.
- Nebenbei: Über „Deine Zahlen“ fehlte der Abstand zur Karte darüber.

iOS: gleicher Build, keine native Änderung.
