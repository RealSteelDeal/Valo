# Zeitraum bei Übungen und Schulter (29. 12. 2026)

Auftrag (Lukas): „Backlog bitte fortsetzen“. Fünftes Paket: „Auswertung, Reste aus Paket 3“.

## Entscheidung

Der Verlauf hat zwei Arten von Zeitraum: Im Überblick blättert man durch Woche, Monat und Jahr, bei Ausdauer wählt man „30 T, 90 T, 1 J, Alle“. Übungen und Schulter zeigen wie Ausdauer eine Linie über viele Einheiten und bekommen deshalb dieselbe Auswahl. Blättern nach Monaten ergäbe dort Linien mit vier bis acht Punkten. Auslegung der Sitzung, Lukas kann sie jederzeit ändern.

## Gebaut

| Stelle | Verhalten |
| --- | --- |
| Übung, Reiter „Verlauf“ (`ExerciseTrend.svelte`, auch aus Einheit und Katalog) | Diagramm, Anzahl und Tabelle folgen dem Zeitraum; „Letztes Mal“ und „Bestwert“ gelten für die ganze Zeit |
| Schulter (`ShoulderTab.svelte`) | Diagramm, Anzahl und Tabelle folgen; „Zuletzt“ und „Ø letzte 5“ gelten für die neuesten Einheiten |
| Beide | Voreinstellung „Alle“ (wie bisher). Die Auswahl erscheint erst, wenn ein Wert älter als 30 Tage ist (`periodUseful`). Ein leerer Zeitraum sagt das in einem Satz |
| Jahresansicht im Überblick | „Dein Jahr 2026 ansehen“ öffnet den Rückblick; nur im Zeitfenster des Rückblicks und bei „Erfolge zeigen“, wie die Zeile im Überblick |

Gemerkt wird der Zeitraum nicht. Bei Ausdauer übersteht er den Wechsel des Reiters, bei Übungen und Schulter beginnt er wieder bei „Alle“.

## Gegenprüfung (unabhängig)

Nichts Blockierendes. Eingearbeitet: sechs Doku-Stellen. Bewusst belassen: Nach einem leeren Zeitraum zeichnet sich die Linie einmal neu, wie bei Ausdauer; „Bestwert“ steht ohne Zusatz neben einem gefilterten Diagramm, ebenfalls wie dort.

iOS: gleicher Build, keine nativen Änderungen; nicht am Gerät geprüft.
