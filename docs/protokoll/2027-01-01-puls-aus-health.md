# Ø Puls einer Aktivität aus Apple Health (1. 1. 2027)

Auftrag (Lukas, 1. 1. 2027): „Ja bitte alle 5 bauen“, hier Punkt 4 „Puls aus Health“. Grundlage ist der offene Punkt aus Bedienung C2: Ø Puls einer sonstigen Aktivität aus Apple Health übernehmen statt tippen.

## Was man sieht

- Beim Eintragen und Bearbeiten einer sonstigen Aktivität steht in der iPhone-App neben „Ø Puls“ der Knopf „Aus Health holen“, sobald Health verbunden ist. Er trägt den Durchschnitt für Startzeit und Dauer aus dem Formular ein, darunter steht „Aus Health für 11:15–12:00“. Der Wert bleibt änderbar, gespeichert wird erst mit „Speichern“.
- Beim ersten Mal kommt vor dem Dialog von iOS die eigene Erklärung mit „Weiter“ und „Später“ (wer Health vor diesem Stand verbunden hat, wird nach der Herzfrequenz extra gefragt; beim neuen Verbinden steht sie gleich in der Liste).
- Zu wenige Werte: Das Feld bleibt, wie es war, ein Satz sagt es und nennt den Ort der Freigabe. iOS verrät nicht, ob Lesen verboten ist oder nichts gemessen wurde.
- Die Web-App kommt an Health nicht heran, dort ändert sich nichts.

## Festlegungen

- Nur auf Tipp, nichts von selbst; ohne verbundenes Health kein Knopf (ein Schalter für alles, was Health betrifft).
- Health mittelt je Minute (`HKStatisticsCollectionQuery`), die App mittelt die Minuten (`averagePulse`, `health.js`). So zählt eine dicht gemessene Minute nicht mehr als eine mit einem Wert.
- In jeder Viertelstunde mindestens ein Wert (G): Ohne aufgezeichnetes Workout misst eine Uhr nur alle paar Minuten, Werte nur vom Anfang oder Ende wären kein Durchschnitt der ganzen Zeit.
- Ändert sich danach die Zeit, bleibt der Wert stehen und darunter steht „Zeit geändert. Den Puls noch einmal holen.“
- Die Minutenwerte verlassen das iPhone nicht, am Konto liegt nur der Durchschnitt (`activities.avg_hr`, wie ein getippter Wert).
- Nicht enthalten: Puls-kcal (eigener Punkt) und der Ø Puls je Ausdauer-Teil einer Einheit.

## Datenschutztext

Lukas hatte am 31. 12. 2026 festgelegt, den Text erst nach der fachlichen Prüfung zu ändern. Der bisherige Satz „Puls aus Apple Health kommt nur über einen Kurzbefehl“ stimmt mit dieser Funktion aber nicht mehr. Fassung 24 ändert deshalb nur die betroffenen Sätze. Lukas hat das am 1. 1. 2027 freigegeben (Karte, „Ja, nur die betroffenen Sätze“); der übrige Text wartet weiter auf die fachliche Prüfung. Fassung 23 gehört den Kraftzielen (PR 302). Im selben Release kommt in Fassung 24 ein zweiter Punkt dazu, der Kalender beim Planen (PR 307).

## Folgenprüfung

Mitgezogen: Erlaubnis-Text in der `Info.plist`, Text unter „Pulsgurt und Health“, Prüfung der nativen Brücke, Gerätetest Teil 9, Referenz. Weitere Felder für den Ø Puls: Abschluss und Bearbeiten einer Einheit, bewusst unverändert. Mitteilungen, CSV und Export lesen dasselbe Feld wie bisher.

iOS: neue Methoden `pulseAccess` und `pulseByMinute` in `HealthPlugin.swift`, kein neues Entitlement. Am Gerät prüfen kann das nur Lukas (Gerätetest Teil 9).

## Gegenprüfung

Subagent ohne Kenntnis des ersten Durchgangs, kein Fehler im Swift-Code gefunden (gelesen, nicht übersetzt). Behoben: Die Mindestzahl prüfte nur die Menge, nicht die Verteilung; falscher Hinweis bei ausgefüllter, aber ungültiger Zeit; kein Hinweis nach geänderter Zeit; zwei Tests mit der alten Fassung; drei Stellen in der Referenz; fehlende Tests für Fehler und gleichzeitiges Tippen. Bleibt: Wer speichert, während „Wird geholt …“ steht, speichert ohne Puls; „bleibt auf deinem iPhone“ im Datenschutztext lässt den iCloud-Abgleich von Apple Health aus (war schon so, gehört zur fachlichen Prüfung).
