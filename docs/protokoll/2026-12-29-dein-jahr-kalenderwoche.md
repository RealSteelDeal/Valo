# „Dein Jahr“ nach Kalenderwochen (29. 12. 2026)

Anlass: Backlog LOG2-15. „Dein Jahr“ zählte Einheiten, Bestwerte und Ausdauer nach dem Kalenderjahr, die Wochen mit Soll und die Serie aber nach der Kalenderwoche. Der 1. bis 3. Jänner 2027 (KW 53) wäre für die Einheiten 2027 gewesen, für die Wochen 2026.

## Entscheidungen von Lukas (29. 12. 2026)

- „gehen wir doch nach Kalenderwoche“: Alles in „Dein Jahr“ gehört zu dem Jahr, in dem seine Kalenderwoche liegt.
- PR 21 (Studio-Erkennung im Hintergrund) ist geschlossen.
- `IMAGE` am VPS bleibt bei `latest`.

## Gebaut

- `yearReview.js`: `yearSpan(year)` (Montag der KW 1 bis Sonntag der letzten KW) und ein gemeinsamer Filter für Einheiten, Bestwerte, sonstige Aktivitäten und die Mindestanzahl von 10 Einheiten. 2026 reicht vom 29. 12. 2025 bis zum 3. 1. 2027, 2027 vom 4. 1. 2027 bis zum 2. 1. 2028. Jede Einheit gehört zu genau einem Jahr.
- Unverändert, jetzt mit Test: Die letzte Kalenderwoche gilt bis zu ihrem Sonntag als laufend, Anfang Jänner ist sie noch nicht verfehlt.
- Unten im Sheet steht der Zeitraum: „Gezählt aus deinen gespeicherten Einheiten in den Kalenderwochen 2026, vom 29.12.2025 bis 3.1.2027.“ Auslegung der Sitzung, damit die Zahl neben der Jahresansicht verständlich bleibt.

## Folgenprüfung

- **Jahresansicht im Verlauf:** bleibt beim Kalenderjahr. Sie zeigt einzelne Tage und Monate; ihre Zahl „Soll erreicht“ zählt schon bisher nach Kalenderwoche. Ihre Einheiten können deshalb um die Tage am Jahreswechsel von „Dein Jahr“ abweichen, wenn dort eine Einheit liegt.
- **Zeitfenster** (15. 12. bis 31. 1., im ersten Jahr bis Ende Februar), „Neu“-Merker, Trainersatz, Datenschutztexte: unverändert, dort steht nichts zur Zählweise.
- Monatsrückblick, Meilensteine und Serie zählen nicht nach Jahren; keine weiteren Fundstellen.
- iOS: gleicher Build, kein natives Gegenstück nötig.

## Prüfung

- Unit 1981 von 1981, lint, check, Build. Budget: Skripte 885,9 von 890 kB, Stile 97,7 von 98, Erstaufruf 381,8 von 390.
- E2E (Chromium) `jahr.spec.js` und alle Foto-Tests: 41 von 41. WebKit läuft in der CI.
- Unabhängige Gegenprüfung: Rechnung jeden Tag 2024 bis 2041 nachgerechnet, kein Fehler. Eingearbeitet: falscher Kommentar im Test zur Serie im Dezember (die Woche ab 28. 12. 2026 ist KW 53), dazu der Fall KW 1 ab 29. 12. 2025.
- Bestehend, nicht geändert: „im Schnitt … pro Woche“ teilt durch die Wochen ab der ersten Einheit, zählt aber auch sonstige Aktivitäten davor (im Backlog).
