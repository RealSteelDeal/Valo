# Startseite Refresh (7. 12. 2026)

Entwurf als Design-Canvas „Startseite Refresh“ (iPhone und Desktop, Ruhetag), vom Nutzer freigegeben.

## Umgesetzt

- Kopf am Ruhetag „Ruhetag“ statt des Grußes, darunter ein Satz aus dem Wochenplan (`planSentence`): „Diese Woche: Beine am Dienstag, Rücken am Freitag.“ Der erste Vorschlag „Erholung zählt mit.“ war dem Nutzer zu allgemein, „Diese Woche noch 2 Krafttage und 30 min Zone 2 geplant.“ zu nichtssagend.
- Regeln für andere Pläne (Nutzer: „Die App sollen auch andere Personen nutzen“): Kurzname nach dem letzten „ · “, ohne Bonus-Tage, Tage vor der Kontoerstellung zählen nicht; mehr als 3 Tage oder ein Kurzname über 20 Zeichen → „Diese Woche: 4 Trainings geplant, das nächste am Dienstag.“ (G); ohne Trainingstag kein Satz.
- Am Ruhetag Karte „Als Nächstes“ mit der nächsten geplanten Routine (auch Bonus), Übungs-Chips, „Heute vorziehen“ als Rahmenknopf (keine gefüllte Hauptaktion, Ebene 1 Regel 1).
- Routinenliste nach dem Wochenplan sortiert, Unterzeile mit Tag und Uhrzeit statt Anzahl der Blöcke.
- „Diese Woche geplant: …“ in der Wochenkarte entfällt, wenn der Kopf den Satz zeigt (Regel 8).

## Noch offen aus dem Entwurf

- Kraft und Zone 2 als kleine Balken statt der Satzzeile, Kürzel unter geplanten Kalendertagen, Desktop mit Seitenleiste in zwei Spalten: eigener Schnitt.
- Umbenennung „Zone 2“ → „Lockere Ausdauer“ (Nutzer: „so heißen, was es auch ist“): eigener Pull Request.

iOS: nur Web-Oberfläche, gleicher Build in der App, nichts Natives nötig.
