# Symbole (Lucide 1.89) und „pro Woche“ (25. 12. 2026)

Auftrag: Lukas, 25. 12. 2026, auf drei Rückfragen des Tages: Symbol-Update „Ja bitte übernehmen“; Wortwahl „so lassen wenn du sie passend für das Thema findest und ein Personaltrainer das so sagen würde“.

## Symbole

- `@lucide/svelte` 1.74.0 → 1.89.0 (Release vom 8. 12. 2026, älter als zwei Wochen; 1.90 und neuer bleiben für Dependabot).
- Inventar: 146 einzeln eingebundene Symbole, alle 146 gegen den alten Stand verglichen (Knoten der Zeichnung). 19 sind neu gezeichnet: accessibility, bike, calendar-off, cloud-upload, database, eye-off, footprints, hand-grab, image-off, link, mountain, person-standing, shield-question-mark, smartphone, thermometer, undo-2, unlink, utensils, zap. Die Zurückstellung in Paket 6 nannte 16; gezählt sind jetzt 19 (die Abweichung habe ich nicht nachvollzogen).
- Vier davon heißen neu, der alte Name ist nur noch ein Verweis ohne eigene Datei: `bike` → `person-cycling`, `accessibility` → `person-wheelchair-mobility`, `person-standing` → `person-arms-spread`, `unlink` → `link-broken`. Drei weitere heißen neu bei gleicher Zeichnung: `history` → `rotate-ccw-clock`, `trash-2` → `trash`, `triangle-alert` → `triangle-exclamation-point`. Alle sieben Importe stehen auf dem neuen Namen (`cardioBilder.test.js` verlangt eine echte Datei je Symbol); `LUCIDE_ICONS` und `iconOf('rad')` nennen `person-cycling`. Der Name wird nirgends gespeichert.
- Bild vorher/nachher: Projektdateien `symbole-2026-12-25/vorher-nachher.png`. Die Unterschiede sind klein: Köpfe als gefüllter Punkt, rundere Ecken, Glied der Kette schlanker. Die eigenen Piktogramme (`activityIcons.js`) sehen daneben gleich aus: ihr Kopf (Kreis r = 1 mit 2 px Strich) ist optisch schon ein gefüllter Punkt.
- Folgenprüfung: `docs/referenz/stack.md`, `struktur-web-lib.md`, `struktur-web-routes.md`, `docs/konzepte/design.md` (Version, feste Bedeutungen) und zwei Kommentare nachgezogen. Ältere Konzepte und Protokolle nennen weiter die Namen ihres Stands.
- Aufgefallen, nicht geändert: Die Bewegung „Schulterpflege“ (`patternIcons.js`) trägt das Rollstuhl-Symbol. Das war schon vorher so; ein passenderes Symbol steht im Backlog.
- iOS: gleicher Build, keine nativen Teile betroffen.

## Wortwahl

- „Bis zum Versagen“, „Einwilligen“ (Knopf) und „Mobilität“ bleiben: So sagt man es im Studio bzw. so heißt die Handlung.
- „je Woche“ → „pro Woche“, auch in Beschriftungen und Kennzahlen („Kraft: Tage pro Woche“, „Sätze pro Woche“, „Ausdauer pro Woche“, „Trainingslast pro Woche“, „Einheiten pro Woche“). Revision der Festlegung aus Paket 4 vom selben Tag („je“ in Beschriftungen, „pro“ im Satz). Grund: Lukas' Maßstab ist, wie ein Personaltrainer es sagt, und der sagt „dreimal pro Woche“. Die Auslegung stammt vom Koordinator und ist im Projektchat angekündigt.
- Inventar: 59 Fundstellen „je Woche“ in `web/src` (24 Dateien, Kommentare mitgezählt). Umgestellt 54 in 22 Dateien, alle außer `privacy.js` (4) und `storageInfo.js` (1): Dort gilt der Wortlaut der Datenschutz-Fassung, und „je Woche die ausgesetzten Termine“ meint „für jede Woche einzeln“. Go-Texte: keine sichtbare Fundstelle (nur Kommentare).
- `regeln.test.js`: neue Regel „pro Woche“ statt „je Woche“ mit den zwei Ausnahmen; Tests, `CLAUDE.md` (Wortliste) und `docs/referenz/` mitgezogen.
- Verwandte Fälle bewusst nicht angefasst: „kg je Hantel“ und „Sätze je Muskelgruppe“ (beide von Lukas bzw. in der Wortliste festgelegt), „je Seite“, „je Satz“, „je Einheit“ (dort heißt „je“ „für jede einzelne“, kein Takt über die Zeit). „je Monat“ und „je Tag“ stehen fast nur in Kommentaren.

## Prüfung

Unit-Tests, ESLint, svelte-check, Build mit Bundle-Größen, E2E (Chromium). WebKit nur in der CI.
