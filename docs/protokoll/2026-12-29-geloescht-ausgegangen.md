# Gelöschte Routine, ausgegangene Mitteilungen (29. 12. 2026)

Auftrag (Lukas): „Backlog bitte fortsetzen“. Siebtes Paket: Reste zu Paket C und D des Code-Reviews und die Lücken der Referenz.

## Gebaut

| Fall | Vorher | Jetzt |
| --- | --- | --- |
| Routine hier bearbeitet, auf einem anderen Gerät gelöscht | Speichern schrieb in die gelöschte Routine, der Stand war unsichtbar | Frage „Routine wiederherstellen“ oder „Änderungen verwerfen“ |
| „Immer tauschen“, „In die Routine übernehmen“, „Plan aktualisieren“ bei so einer Routine | ebenso still | sagen, dass die Routine auf einem anderen Gerät gelöscht wurde |
| Umbenennen im Plan bei so einer Routine | neuer Name bis zum nächsten Laden, dann weg | derselbe Hinweis, Routine aus der Liste |
| Browser verwirft das Abo, neues wird abgelehnt | Einstellungen zeigten nur „Aus“ | „Ausgegangen“ in der Liste, Satz auf der Seite, „Mitteilungen einschalten“ oder „Ausgeschaltet lassen“ |
| Server kurz gestört (5xx, 429), Anmeldung abgelaufen oder Einwilligung offen, während das Abo erneuert wird | Gerät galt als abgemeldet | bleibt angemeldet, nächster Versuch beim nächsten Start |

Wiederhergestellt kommt die Routine ohne ihre Termine zurück: Das Löschen hat sie aus dem Wochenplan genommen, der Text sagt das.

## Bewusst nicht

Vom Push-Dienst abgelehnte Abos (401/403) löscht der Server weiter nicht: Ein falscher Schlüssel oder eine falsche Uhr am Server träfe alle Geräte auf einmal.

## Speicher

Neu `tl-push-lost` (Kontodaten, steht unter „Was gespeichert wird“), weg beim Ein- oder Ausschalten und beim Abmelden.

iOS: gleicher Build. Die iPhone-App plant bei einer Absage des Servers selbst weiter und braucht den Hinweis nicht; die Routine-Frage gilt dort genauso.

## Gegenprüfung

Unabhängig, 8 Funde, alle eingearbeitet. Die wichtigsten: Nach „Meinen Stand speichern“ ging der Stand weiter still in eine inzwischen gelöschte Routine; die Frage blieb nach „Kopieren“ und „Änderungen verwerfen“ stehen; „Ausgegangen“ ließ sich nur durch Einschalten beenden; nach einer Störung wurde eine spätere endgültige Absage nie erkannt. Der Server meldet einen Fehler beim Speichern des Abos jetzt als 500 statt 400.

Nicht geändert: Reihenfolge der Routinen und „Rückgängig“ prüfen nicht auf gelöscht, dort geht nichts Eigenes verloren.

Nebenbei: Der E2E-Test „Entwurf: die letzte Eingabe direkt vor „Zurück“ bleibt erhalten“ fiel lokal einmal (danach 25 von 25 grün). Er las den Entwurf, sobald die Adresse wechselte; geschrieben wird er erst beim Abbau der Seite gleich danach. Der Test wartet jetzt darauf.
