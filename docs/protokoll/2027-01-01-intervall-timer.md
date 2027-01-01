# Intervall-Timer (1. 1. 2027)

Auftrag: Punkt 3 aus der Liste vom 1. 1. 2027, „Intervall-Timer: Belastung und Pause im Wechsel, als eigenes Werkzeug“ (Lukas: „Starte mit allen 4“). Herkunft: Vorschlag 6 vom 23. 12. 2026.

## Varianten

| | Ansicht | Urteil |
| --- | --- | --- |
| A | Ring wie am Ausdauer-Timer | vertraut, aus der Entfernung schlechter lesbar |
| B | ganzer Bildschirm, Belastung in Farbe | Empfehlung, gebaut: Das Handy liegt dabei am Boden |
| C | nur im Ausdauer-Teil der Einheit | kein eigenes Werkzeug |

Die Auswahl liegt Lukas als Karte mit Bildern vor. B ist gebaut, damit nichts wartet; A wäre nur eine andere Ansicht derselben Seite.

## Umsetzung

- Seite `/intervall`, Logik in `interval.js`. Gerechnet wird mit Zeitstempeln, ein ausgesetztes JS verschiebt nichts und löst keinen verspäteten Ton aus.
- Beenden erst nach „Anhalten“, damit ein Streifen über den Bildschirm nichts abbricht.
- Die App innerhalb verlassen hält an. Ein Neuladen oder Schließen nicht, dann läuft er nach der Uhr weiter.
- Keine Einheit, kein Soll, keine fertigen Programme: HIIT bleibt im Planvorschlag ausgeschlossen.
- Die Schalter „Ton“, „Vorwarnung“ und „Ansage“ gelten mit, ihre Hilfetexte nennen den Timer.

## Folgenprüfung

Angepasst: Speicherliste der Datenschutzseite (`tl-interval`), Seiten ohne Neuladen und ohne Einwilligungs-Umleitung, Herkunft „Einheit“, Schnellzugriff, Budget, Fotos-Konzept, Referenz. Keine neue Mitteilung, kein Kontofeld, kein Serverkontakt.

## Gegenprüfung

Ein unabhängiger zweiter Durchgang fand 13 Punkte. Behoben: Ton nach dem Neuladen wieder frei mit jedem Tipp, Fokus nach „Fertig“ und „Timer beenden“, Dauer ab einer Stunde in „h“, Ansage erst nach dem Ton, Hinweis bei ausgeschaltetem Ton, angehaltener Timer verfällt nach 12 Stunden, Doppeltipp auf „Starten“, README und Seitenlisten, Doppelbedeutung von „Belastung“ festgehalten.

Bewusst so gelassen:

- Läuft daneben eine Einheit, meldet die Timer-Seite deren Pausenende nicht mit Ton (wie jede Seite ohne Tab-Leiste). Zwei gleiche Töne mit verschiedener Bedeutung wären verwirrend.
- Zurückwischen hält den Timer ohne eigenes Signal an, der Stand bleibt.
- Eine abgelaufene Anmeldung führt wie überall zur Anmeldung, der Timer ist danach angehalten.

iOS: gleicher Build, keine native Änderung. Ton und „Bildschirm bleibt an“ nehmen die vorhandenen Wege; am Gerät nicht geprüft.
