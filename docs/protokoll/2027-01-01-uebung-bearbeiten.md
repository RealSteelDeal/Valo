# „Übung bearbeiten“ als Übersicht (1. 1. 2027)

Auftrag (Lukas, 1. 1. 2027, „Ja bitte alle 5 bauen“, Punkt „Übung bearbeiten in Schritten“): zuerst Bilder mit Varianten. Gezeigt wurden A Übersicht, B drei Schritte wie „Neue Übung“, C Aufklappen wie im Trainingsprofil; Wahl Lukas am selben Tag: **A**. Bilder und Skizze in den Projektdateien `uebung-bearbeiten-2027-01-01/`.

## Was sich ändert

- Vorher standen alle Felder untereinander, am iPhone-12-Maß rund dreieinhalb Höhen des Sheets lang (2649 px Inhalt bei 743 px sichtbar). Jetzt: Name und je Angabe eine Zeile mit dem Stand, ohne Scrollen.
- Ein Tipp auf eine Zeile öffnet nur diese Angabe im selben Sheet, „Zurück“ führt zur Übersicht.
- „Speichern“ steht auf beiden Ansichten, aber erst, wenn etwas geändert ist (wie im Trainingsprofil, N15).
- Fehlt eine Pflichtangabe, öffnet „Speichern“ ihre Zeile; in der Übersicht steht dort „Angabe fehlt“.
- Warnungen zu Schulter und Einschränkungen stehen in der Übersicht und in jeder Angabe (nie verstecken).
- „Muskeln“ statt „Muskelgruppen“ als Name der Angabe beim Bearbeiten (wie „Weitere Muskeln“ beim Anlegen), damit Name und Stand in eine Zeile passen.

- Ändert eine Wahl andere Angaben mit (z. B. „Drücken senkrecht“ die Belastungen), steht das dort: „Ändert auch …“.

Unverändert: gespeicherte Felder, Prüfregeln, „Neue Übung“ in drei Schritten. Kein Schema, keine Migration.

## Folgenprüfung

- Formular an beiden Stellen umgestellt (Plan ▸ Übungen, Übungsauswahl); weitere Verwendungen von `ExerciseForm` gibt es nicht.
- Mitgezogen: `struktur-web-lib.md`, `struktur-web-routes.md`, `design.md`, BACKLOG, CHANGELOG, Landkarte (`start-plan.spec.js`, neues Bild „eine Angabe geöffnet“), `routine.spec.js`. Ältere Protokolle bleiben als Verlauf stehen.
- Kein Platz für ein Foto: Sheet mit Eingaben.

## Gegenprüfung

Unabhängiger Prüfer ohne Kenntnis des Baus: 10 Funde, alle behoben. Die wichtigsten: Übungsauswahl nach dem Schließen aus einer Angabe beim nächsten Öffnen leer (beginnt jetzt mit der Liste); nach einem Wechsel von Dehnen, Mobilität oder Ausdauer auf Kraft stand eine ungültige Bewegung als gültig da (jetzt aus dem Muskel vorgewählt, sonst „Noch offen“); Mitgeändertes war nicht zu sehen; „Dehnen“ nur auszuprobieren änderte die Erfassung; Screenreader hörten beim Öffnen nicht, welche Angabe offen ist; die Fehlermeldung konnte unter dem Fuß liegen. Dazu: Hinweistext als Stand, „Mindestens einen Muskel wählen“, kein Sprung beim Schließen, Doku.

## Geprüft

Sechs neue E2E-Tests in `uebungen.spec.js`; Bilder bei 390 px hell und dunkel und 360 px hell, mit langen Werten und fehlender Angabe. Nicht geprüft: VoiceOver, echtes iPhone.

iOS: gleicher Build, keine nativen Teile. Am Gerät nicht geprüft.
