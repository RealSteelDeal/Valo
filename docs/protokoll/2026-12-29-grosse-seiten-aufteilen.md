# Fünf große Seiten aufteilen (29. 12. 2026)

Auftrag Lukas 29. 12. 2026 „Backlog bitte fortsetzen“; aus dem Backlog der Rest von SEITEN-27 (große Seiten schneiden). Kein Verhalten und kein Aussehen soll sich ändern, geprüft wird alt gegen neu. Bauweise wie am 25. 12. ([`2026-12-25-seiten-aufteilen.md`](2026-12-25-seiten-aufteilen.md)).

## Inventar

| Seite | Zeilen vorher | jetzt | Teile im selben Ordner | Kontext |
| --- | ---: | ---: | --- | --- |
| Körper `routes/koerper` | 1195 | 791 | `EntryCard`, `ExtraValues`, `GoalCard`, `TrendSection`, `MilesSection`, `EntriesSection`, `EnergySection`, `MethodInfo`, `EditSheet`, `AddMeasureSheet`, `GoalSheet` (11) | `bd` |
| Verlauf `routes/verlauf` | 1129 | 739 | `SeriesCard`, `WeekNow`, `StrengthTrend`, `StrengthJourney`, `AchieveCard`, `WeekDetails`, `CardioTab`, `ShoulderTab` (8) | `hs` |
| Plan `routes/plan` | 982 | 675 | `ThisWeek`, `PlanOffers`, `RoutinesSection`, `RoutineCard`, `RoutineMenu`, `CreateSheet`, `AbPlanSheet` (7) | `pl` |
| „Plan einrichten“ `routes/willkommen` | 931 | 739 | `StepWelcome`, `StepData`, `StepAbout`, `StepTraining`, `StepGoals`, `StepHealth`, `StepPlan`, `StepDone` (8) | `wz` |
| „Routine bearbeiten“ `routes/plan/routine` | 888 | 737 | `EditorHead`, `EditorTools`, `SaveBar`, `VolumeSheet`, `MenuSheet`, `BlockSheet` (6) | `ed` |

Zusammen 5125 Zeilen vorher, 3681 in den Seiten jetzt, 40 Teile. Zustand, Laden, Abläufe und Effekte bleiben in der Seite, das Markup zieht wortgleich um. Teile lesen über den Svelte-Kontext (`context.js` je Ordner, Getter für alles Veränderliche) und schreiben nur über Setter. Kein Teil hat eigenen Zustand. In „Plan einrichten“ blieb der Schritt „Gesundheitsangaben“ in der Seite, im Plan wurden die Snippets der Routinenkarte zu `RoutineCard`.

Geschnitten hat ein eigenes Skript nach Markern; die Stile teilt es mit dem Svelte-Compiler auf (jeder Teil behält die Regeln, die bei ihm treffen).

## Was sich ändert

- Budget Skripte 880 → 890 kB (gemessen 880,6 auf dem Stand mit #269, vor dem Schnitt 873,2 auf dem Stand davor). Stile 97,7 von 98, Erstaufruf 422,8 von 425, größte Datei 74,1 von 82 kB.
- Tote Stilregeln entfernt: `.field` (Körper), `.medal :global(svg)` (Verlauf).

## Tests

- Neuer Helfer `tests/helpers/pageSource.js`: Tests, die den Quelltext lesen, sehen die Seite samt Teilen, neue Teile kommen von selbst dazu. Elf Tests waren nach dem Schnitt rot und lesen jetzt richtig; Verbots-Tests, die still nur noch die Seite gesehen hätten, lesen die Teile mit (`bausteine`, `zustaende`, `einfach`, `stats`, `consentText`, `onboarding`, `photos`).
- Fünf Einträge der Ausnahmeliste `EXPR_LEGACY` in `regeln.test.js` waren überflüssig und sind weg: Die Regel gilt jetzt auch für diese Seiten.

## Prüfung

| Prüfung | Ergebnis |
| --- | --- |
| eslint, svelte-check | ohne Meldung |
| Unit-Tests | 1961 von 1961 |
| Build und Budgets | im Budget, Zahlen oben |
| Aufbau und Stile alt gegen neu | Landkarte (`start-plan`, `verlauf-koerper`, `seit-20-dezember`, „Willkommen“ aus `einstellungen-konto`) mit `ATLAS_DOM=1` und „Bewegung reduzieren“, hell, dunkel und 360 px: 1121 Ansichten, 1057 gleich, 36 nur im Restzeit-Balken des Rückgängig-Hinweises anders, 11 in einem der beiden Läufe nicht aufgenommen, 22 mit anderem Unterschied. Die auffälligen Tests liefen dreimal auf beiden Ständen: Die Unterschiede im Diagramm (Linie wird gerade gezeichnet) und in der Liste (Eingang) treten in beide Richtungen auf. Übrig blieben „Kopie angelegt“ (Scrollsperre des Sheets bei angehaltener Uhr, nachgemessen: alt 185 bis 196 ms, neu 183 bis 203 ms bis zur Freigabe), der Fokusrahmen im Sheet „Neue Routine“ (kommt in beide Richtungen vor) und die Speicherleiste auf „Einheit bearbeiten“, einer Seite außerhalb des Umbaus |
| E2E | ganzer Lauf in der CI |

Ein erster Lauf mit Bewegung war unbrauchbar: Seit „Lebendig“ (28. 12.) legt `space.js` Licht und Neigung kurz auf Karten, das ändert Lage und Bezugsrahmen je nach Aufnahmezeitpunkt. Für solche Vergleiche künftig `reducedMotion: 'reduce'` setzen.

## Gegenprüfung

Unabhängiger Durchgang ohne Kenntnis des ersten, nur lesend: 40 von 40 Teilen Zeile für Zeile, 221 Getter, 41 Setter und 94 feste Einträge der fünf Kontexte, die treffenden Stilregeln für 797 Elemente alt gegen neu, alle Teständerungen. Kein Fehler in Verhalten, Aussehen oder Kontext. Kleinigkeiten (Leerzeilen, zwei tote Regeln, zwei überlange Importe, `EXPR_LEGACY`) sind bereinigt. Nicht geprüft hat er im Browser.

## Folgenprüfung

- Seiten über 900 Zeilen: offen bleiben die Einheit (2846 Zeilen, Zustand und Abläufe nach dem Schnitt vom 25. 12.), „Einheit bearbeiten“ (1154) und Start (962). Bei allen dreien ist das Markup schon geteilt, der Rest ist überwiegend Skript.
- Die Fundstellen `quelle` in `tests/atlas/` nennen für die fünf Seiten noch Zeilen der alten Datei; steht im Backlog bei den Landkarten-Tests.
- `GUARDED_PATHS`, `data-unsaved`, `storageInfo.js`: unberührt, keine neuen Schlüssel, keine neuen Seiten, keine geänderten Texte.

iOS: gleicher Build in der iPhone-App, keine nativen Teile berührt.
