# Einheit am iPhone 12 (29. 12. 2026)

Rückmeldung (Lukas, vier Bilder vom iPhone 12, Web-App vom Home-Bildschirm): Aufgeklappte Werte lassen sich nicht eintragen; alles wirkt zusammengestaucht und hat nicht ganz Platz; › springt von Beinpresse nicht zu Latzug, sondern zum nächsten Schritt.

## Befund

| Punkt | Nachgestellt? | Ursache |
| --- | --- | --- |
| Pfeil | ja | ‹ › kannten nur Schritte, der Supersatz ist ein Schritt |
| Platz | ja, 390 × 844 mit Safe Areas 47/34 | 6 px zwischen PAUSE und Feldern, davon 4 px Kante der Taste; Ring 196 px |
| Eintragen | **nein** | In Chromium nahmen alle sechs Felder schon vorher Eingaben an. Aus dem Code abgeleitet: Verschiebt iOS die Seite für die Tastatur, verkleinerte die App die Kopfzeile und setzte die Scrollposition zurück, das Feld rutschte wieder hinter die Tastatur |

## Änderungen

- **‹ › und Wischen:** Übungen im Supersatz sind eigene Halte, vorwärts nur offene. Beim Betreten eines Schritts gilt eine frühere Wahl nicht mehr. Der Wechsel beginnt oben, der Fokus bleibt am Knopf.
- **Platz:** Ring nach Bildschirmhöhe, kleiner ohne Gerät und mit allen sechs Werten; mehr Luft unter PAUSE und auf der Kraftkarte; „Danach“ mit dem kurzen Namen vom Reiter.
- **Countdown-Hinweis:** Mit allen sechs Werten hat er keinen eigenen Platz mehr, sondern liegt über der Unterzeile des Titels. Ist die Seite gescrollt, liegt er unter der Kopfzeile.
- **Eintippen:** Solange ein Textfeld den Fokus hat, bleiben Kopfzeile und Scrollposition stehen.

## Revisionen

- **Ruhige Einheit, 18. 12. 2026:** › geht im Supersatz erst zur nächsten Übung statt immer zum nächsten Schritt.
- **Fotostreifen, 19. 12. 2026:** Er entfällt, sobald der ganze Schritt darunter nicht Platz hat, nicht erst, wenn die Hauptaktion verdeckt wäre. Am iPhone 12 liegt das Foto damit öfter hinter der Kopfzeile.
- **Platz für Hinweise, 18. 12. 2026:** gilt weiter, außer mit allen sechs Werten.

## Prüfung

- Sieben Tests in `einheit-platz.spec.js`, einer in `countdown.spec.js`.
- Unabhängige Gegenprüfung: zwei Fehler der ersten Fassung (zweiter Durchgang übersprang Beinpresse; nach der Vorschau stand die falsche Übung da), dazu Platz im Ausdauer-Teil, Scrollposition und Fokus. Behoben und getestet.
- Gleiches Muster anderswo (Scrollposition aus Beobachtern zurücksetzen, Kopfzeile beim Scrollen ändern): keine weiteren Fundstellen in `web/src`.
- Bei 360 × 740 und 375 × 667 muss man weiter scrollen. „Letztes Mal“ und die Zielzeile brauchen zusätzlichen Platz; mit ihnen kann „Danach“ auch am iPhone 12 unter der Leiste liegen (nicht gemessen).
- Nicht geprüft: echte iOS-Tastatur, VoiceOver.

iOS: gleicher Build, keine nativen Teile; die iPhone-App bekommt es mit dem nächsten TestFlight-Build.
