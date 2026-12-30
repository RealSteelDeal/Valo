# „Weitere Werte“ wieder zuklappen (30. 12. 2026)

Auftrag (Lukas, iPhone 12, zwei Bilder): „Die 3 zusätzlichen Werte kann ich immer noch nicht wieder zuklappen.“ Seine Rückmeldung vom 29. 12. („aufklappen kann ich aber nicht eintragen“) war als Eingabeproblem gelesen worden; das Zuklappen fehlte seither.

## Ursache

- Der Knopf stand nur da, solange Felder verborgen waren. Nach dem Aufklappen fiel er weg, es gab keinen Rückweg.
- Fotostreifen: gemessen wurde einmal beim Öffnen. Im Bild steht er, obwohl die Felder unter der Schrittleiste liegen, der Schritt ist also nach der Messung gewachsen. Was am Gerät später dazukam, ist nicht nachgestellt.
- „Zuletzt am 18.12.“ im Bild stammt aus einem Stand vor PR 281; auf `main` steht „Letztes Mal, 18.12.“.

## Umbau

- Derselbe Knopf heißt offen „Weniger Werte“. Zugeklappt verschwinden alle drei Felder, auch ausgefüllte; der Knopf nennt sie. Revision der Regel vom 18. 12. („eingetragene Werte bleiben immer sichtbar“): Sonst bliebe nach drei Eingaben alles offen und der Knopf täte nichts.
- Ohne eigene Wahl öffnet ein vorhandener Wert die Felder (nach „Übernehmen“). Ein anderes Gerät beginnt wieder zugeklappt.
- Platz für den Knopf: Bei sechs Werten steht START neben dem Ring. „Letztes Mal“ braucht eine Zeile weniger.
- Maße am iPhone 12 mit Safe Areas, Oberkante der Schrittleiste 733 px, Unterkante „Danach“: vor dem Start 731,6, mit sechs Werten 728,3, laufend mit sechs Werten 666,3. Nach einer Pause mit „Letztes Mal“ und drei Werten 756,5: „Danach“ ist dann angeschnitten, die Felder sind ganz da.
- Fotostreifen: `ResizeObserver` am Schritt statt einmaliger Messung, ausgewertet erst im nächsten Bild (sonst meldet der Browser „ResizeObserver loop“, `melden.spec.js` fand es in der CI).

## Folgenprüfung (öffnet, schließt nicht)

- Behoben: „Gerät ändern“, „Alle … Einträge anzeigen“ (Körper).
- Bleibt: „Halteplan … zeigen“ (Backlog), „Doch eintragen“ im Abschluss (die Teile sind selbst Akkordeons). Keine weiteren Fundstellen in `web/src`.

iOS: gleicher Build, keine native Änderung; kommt mit dem nächsten TestFlight-Build.

## Gegenprüfung

Subagent ohne Kenntnis des ersten Durchgangs. Behoben: zugeklappt war die Karte mit einem eingetragenen Wert höher als offen; Knopf ohne Wirkung bei drei ausgefüllten Werten; Sprung des Rings bei jeder Pause; Uhr zu groß für den kleinen Ring; offene Werte nach Gerätewechsel. Bleibt: Verschwindet der Fotostreifen mitten in der Bedienung, rückt der Inhalt um 112 px nach oben.

Nicht am iPhone geprüft.
