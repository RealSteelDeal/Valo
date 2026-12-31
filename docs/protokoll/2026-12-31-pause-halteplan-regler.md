# Pause auf Start, Halteplan, Regler in der Einheit (31. 12. 2026)

Auftrag (Lukas): „Bitte alles ohne mich bauen“, gemeint sind die Backlog-Punkte, die keine Entscheidung und kein iPhone brauchen. Erstes Paket: die drei sichtbaren Fehler.

## Umbau

- **Pause:** Die Karte hing daran, dass keine Einheit läuft. Jetzt hängt sie nur an der Pause. „Einheit fortsetzen“ steht weiter ganz oben. Die Zeile „Andere Routine starten“ ist in der Pause immer im Schnellzugriff, weil die Pausen-Karte selbst keinen Start anbietet; ohne Termin an dem Tag heißt sie wie bisher „Einheit starten“.
- **Halteplan:** Der Knopf heißt nach dem Einblenden „Halteplan mit 1× Kraft ausblenden“ und nimmt Zeile und Haken wieder weg.
- **Regler nach „Satz ändern“ und „Löschen“:** rückt auf den Sollwert des nächsten Satzes, Rückgängig stellt ihn zurück. Hast du ihn selbst verstellt, bleibt er (von der App festgelegt).
- **Dieselbe Übung zweimal:** eigener Regler je Eintrag der Einheit (`<itemId>|<key>` in `s.inputs`). Passt die Zahl der Sätze vom letzten Mal zum Plan, bekommt jeder Eintrag auch sein eigenes „Letztes Mal“, sonst rückt der zweite nach dem Erfassen des ersten mit.
- **„prüfen“ nach der Korrektur:** Ein geänderter auffälliger Satz wird mit den neuen Werten neu beurteilt. Vorher blieb die Markierung stehen, und der Satz zählte nicht als Bestwert.

## Folgenprüfung

- `s.inputs` lesen nur `einheit/+page.svelte` und `SetsCard.svelte`, beide umgestellt. `liveMerge.js` führt je Schlüssel zusammen und braucht keine Änderung.
- Ältere Stände: Eine laufende Einheit mit Einträgen je Übung läuft weiter, die Werte wandern beim Öffnen in die neuen Einträge. Ein älteres Gerät findet seinen Schlüssel nicht und belegt neu vor; erfasste Sätze sind nicht betroffen.
- Öffnet, schließt nicht: keine weiteren Fundstellen auf „Plan aktualisieren“.

Gegenprüfung: ein zweiter, unabhängiger Durchgang fand sechs Punkte in diesem Paket, alle vor dem Ausliefern behoben.

iOS: gleicher Build, keine native Änderung; kommt mit dem nächsten TestFlight-Build.
