# Bedienfragen mit Bildern entschieden (29. 12. 2026)

Zehn offene Fragen aus dem Backlog hat Lukas anhand von Bildern beantwortet: „Bedienfragen wie empfohlen, außer: 1 B, 2 so lassen, 3 so lassen, 4 so lassen.“

| Nr. | Frage | Wahl | Stand |
| --- | --- | --- | --- |
| 1 | Sheet hinter ✕ | B: zwei Knöpfe, Rest als Textknöpfe | gebaut |
| 2 | Kopf im Abschluss | so lassen | im Backlog abgehakt |
| 3 | Hinweise auf der Ausdauer-Karte | so lassen | im Backlog abgehakt |
| 4 | Anleitung in der Übungswahl | so lassen | im Backlog abgehakt |
| 5 | Übungsbild beim Bearbeiten und Nachtragen | A: Bild am Namen, öffnet die Anleitung | gebaut |
| 6 | Foto in Verlauf ▸ Einheiten ohne Einheit | B: Krafttraining | gebaut |
| 7 | Latzug eng, Klimmzüge, Crossover, Crunch kniend | B: vier neue KI-Bildfolgen | wartet auf Freigabe der Credits, eigener PR |
| 8 | Mitteilung „Woche umplanen“ | A: „Ausgefallenes nachholen“, „Tippen zum Verschieben“ | gebaut |
| 9 | „Zuletzt“ oder „Letztes Mal“ | A: „Letztes Mal“ auch bei Ausdauer und Schulter | gebaut |
| 10 | Name von › | A: „Weiter: nächster Schritt“ | gebaut |

## Folgen, die beim Bauen entschieden wurden

- **✕-Sheet:** „Weitermachen“ in der Rückfrage „Einheit verwerfen?“ führte bisher zurück ins Sheet davor. Dort gibt es kein „Weitermachen“ mehr, deshalb schließt es jetzt gleich und man ist wieder in der Einheit. Die Warnung zur Schulter-Vorbereitung bleibt.
- **Nachtragen:** „Nicht gemacht“ steht nur noch bei der aufgeklappten Übung, neben „+ Satz“. Bei einer zugeklappten Übung ist es damit ein Tipp mehr; dafür hat der Name neben dem Bild Platz.
- **Eigene Übungen ohne Bild** haben am Namen kein Bild und keinen Einstieg in die Anleitung, wie in der Einheit am Titel.
- **Revision der Wortliste:** „Zuletzt am …“ bei Ausdauer war ausdrücklich ausgenommen und ist es nicht mehr. Andere Bedeutungen bleiben: „Zuletzt: Do., 3.12.“ (letzte Einheit), „Zuletzt genutzt“, „Zuletzt belastet“, „Zuletzt am iPhone“, „Zuletzt benutzt“ (Passkey), „Zuletzt“ am letzten Foto und die Rückmeldung zur Ausdauer („Besser als zuletzt: …“).
- Die Adresse `/?umplanen` und der Schlüssel `catchup` bleiben, ältere Mitteilungen und Clients nutzen sie.

iOS: gleicher Build, kein natives Gegenstück. Die Texte der Mitteilung kommen vom Server bzw. aus `notifyText.js`, beide sind gleich (`testdata/messages.json`).

## Prüfung

- Unit 1991 von 1991, lint, check, Go (`push`), Build. Budget: Skripte 887,9 von 890 kB, Stile 97,8 von 98.
- E2E (Chromium), 21 betroffene Dateien. Im ersten Lauf rot: vier Fälle in `zustaende.spec.js` erwarteten noch das Symbol statt des Fotos (angepasst, 4 von 4) und der bekannte wacklige Test `fortschritt.spec.js:269` (danach 3 von 3). Der volle Lauf samt WebKit läuft in der CI.
- Bilder bei 390 px dunkel und 360 px hell angesehen: ✕-Sheet, Nachtragen, Bearbeiten; leere Einheiten-Liste bei 390 px dunkel.
- Unabhängige Gegenprüfung: kein schwerer Fund. Eingearbeitet: Bild am Namen nur, wenn die Übung im Katalog steht (sonst täte der Tipp nichts), „Fehler oder Idee melden“ auch in der Rückfrage ohne Sätze rahmenlos, falsche Beschreibung von „Vorschau“ in der Referenz, alte Wörter in Designkonzept, Gerätetest und Kommentaren.
- Nicht geprüft: Vorlesen mit VoiceOver am iPhone.
