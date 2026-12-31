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

iOS: gleicher Build, keine native Änderung; kommt mit dem nächsten TestFlight-Build.
