# Landkarte und Test-Lücken (29. 12. 2026)

Auftrag (Lukas): „Backlog bitte fortsetzen“. Drittes Paket: die als veraltet geführten Landkarten-Tests und die Test-Lücken aus dem Code-Review vom 23. 12. (EINHEIT-15, SW-21, KRYPT-12, LOG1-11, BAUST-18, SEITEN-26).

## Landkarte (`web/tests/atlas/`)

- Der Eintrag „14 veraltete Tests“ stimmte nicht mehr: 227 von 227 Tests laufen (Projekt „hell“).
- `quelle` nennt nach dem Aufteilen der Seiten den richtigen Teil. Zeilennummern stehen dort nicht mehr, sie waren bei jeder Änderung falsch. 187 Zeilen durchgesehen, alle genannten Dateien existieren.

## Fehler, die dabei auffielen

| Stelle | Fehler | Lösung |
| --- | --- | --- |
| Verlauf, `writes.js` | Verlauf schreibt beim Öffnen Tipps und Erfolge ans Konto. Das galt als „etwas geschrieben“, also lud „Einheiten“ gleich danach den ganzen Verlauf ein zweites Mal | Zugriffe auf das Konto selbst machen den Auswertungsstand nicht mehr alt; Hochladen und Bearbeiten (Batch) weiterhin |
| Ausdauer-Werte, `cardio.js` (LOG1-10) | „4,560“ Schritte von einem englisch eingestellten Gerät wurden 5 | Komma mit genau drei Ziffern danach ist bei Schritten, kcal, Höhenmetern und Stockwerken ein Tausender-Komma. „12,500“ Höhenmeter gelten damit als 12 500 und fallen über der Grenze weg |

## Neue Tests (27)

| Bereich | Was geprüft wird |
| --- | --- |
| Service Worker (`serviceWorker.test.js`, 7) | führt den echten Quelltext aus: Start-Seite vor Netz, hängendes Netz, was er nicht anfasst, Mitteilung auch ohne lesbaren Inhalt, Tipp auf eine Mitteilung |
| Mitteilungen (`push.test.js`, 5) | Einschalten ohne Erlaubnis, mit gleichem und fremdem Schlüssel, Ablehnung am Server, Ausschalten mit und ohne Netz, Kontowechsel |
| Gesten (`gesture.test.js` 2, `plan-liste`, `wochenritual`) | Zug am Sheet und Sortieren vom System abgebrochen, mit Gegenprobe |
| Sheets (`sheets.spec.js`, 2) | Zurück bei offenem Sheet, zwei Sheets kurz nacheinander: die Seite bleibt bedienbar |
| Einheit (`session.spec.js`, 3) | Pause im Hintergrund, zwei Tabs, beschädigter Verlauf im Speicher |
| Übrige (6) | Zahlenfeld mit −/+, Tippen während des Speicherns in „Routine bearbeiten“, Foto nach neuem Schlüssel auf einem anderen Gerät, Verlauf mit 200 Einheiten, Kontofelder und Frische, Standardschritt samt Vorschlag |

Zusätzlich hält `vault.test.js` die bekannte Grenze KRYPT-05 fest (alte Passphrase und altes `crypt` öffnen weiter).

## Gegenprüfung (unabhängig, ohne Kenntnis des ersten Durchgangs)

Kein Fehler am App-Code, der aufhält. Mehrere Tests bewiesen weniger, als ihr Titel sagte (Mutationen blieben grün): Zeitlimit und `waitUntil` im Service Worker, Schlüssel beim Abonnieren, Ankunft des zweiten Tabs, Gegenprobe beim abgebrochenen Ziehen; alle nachgeschärft. 17 Fundstellen der Landkarte berichtigt, „0,500“ gilt nicht mehr als 500.

## Bewusst offen (BACKLOG)

Neuladen mitten im Abschluss, Update zusammen mit echtem Service Worker, `SortList` mit Entfernen während des Zugs, Sheet während einer laufenden Aktion schließen, Teilen-Bild beim Neu-Rendern, Katalog-Abruf nach dem Speichern, zwei scheiternde Plan-Änderungen (SEITEN-09, erst beheben), Trainingsprofil auf zwei Geräten, Swift-Teile.

## Folgenprüfung

- Kontofelder: Am Server ändert kein Weg unter `users` Einheiten, Sätze, Ausdauer-Teile oder Aktivitäten (Hooks geprüft); Löschen, Einwilligung und Puls-Import laufen über eigene Pfade und zählen weiter als geschrieben.
- Tausender-Komma: Distanz und Tempo unberührt; Einheit, Abschluss und Bearbeiten lesen über `cardioDetails`.
- iOS: gleicher Build, keine nativen Änderungen; nicht am Gerät geprüft.
