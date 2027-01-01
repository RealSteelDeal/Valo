# Wochenplanung: Trainingszeiten und Kalender (1. 1. 2027)

Auftrag (Lukas, 1. 1. 2027): „Ja bitte alle 5 bauen“, davon Punkt 3. Nach Bildern gewählt: „Wochenplanung: 1 A, 2 B, 3 A“.

## Was man sieht

- **Übliche Uhrzeit (1 A):** In „Deine neue Woche“ steht unter dem Termin „Montags startest du meist um 17:30.“ mit „Immer 17:30“ und „So lassen“. „Immer“ ändert den Wochenplan, gespeichert wird erst mit „Woche festlegen“.
- **Kalender (2 B, nur iPhone-App):** Beim ersten Mal „Kalender einbeziehen?“ mit „Weiter“ und „Später“, erst danach fragt iOS. Später ist es ein Schalter unter den Terminen.
- **Belegt (3 A):** „Belegt bis 17:30, Vorschlag 17:45“ in der Zeile des Termins. Ein Tipp auf den Termin bietet „Nur diese Woche um 17:45“ an.

## Festlegungen beim Bau (G)

- Gefragt wird ab 4 Starten derselben Art am selben Wochentag, mehr als 45 min neben der Planzeit und alle auf derselben Seite. Es zählen die letzten 8 Starte in 12 Wochen, gerundet auf Viertelstunden. Wann der Plan zuletzt geändert wurde, weiß die App nicht: Nach einer bewussten Änderung kann die Frage einmal kommen, „So lassen“ beendet sie.
- „So lassen“ und der Schalter für den Kalender gelten nur auf dem Gerät.
- Nicht belegt sind ganztägige, abgesagte, selbst abgelehnte und als frei markierte Einträge. Der Vorschlag hält 15 min Abstand, liegt zwischen 6 und 22 Uhr, zuerst danach, sonst davor.
- Die Uhrzeit für eine Woche steht als `time` in `ahead` des Plan-Eintrags (keine Migration). Ältere Apps zeigen dort die geplante Uhrzeit und lassen den Wert stehen.
- Datenschutz-Fassung 24, gemeinsam mit dem Ø Puls aus Health (PR 303): ein Eintrag mit zwei Punkten, damit die App nur einmal nachfragt (zusammengelegt im Sammel-Release, PR 306).
- Ausnahme von „Web zuerst“: Lesen kann den Kalender nur die App (EventKit), von Lukas mit 2 B gewählt.

Nebenbei behoben: Im Sheet „Termin verschieben“ erkannte die App den Termin selbst nicht („heute Kraft“ statt „hier geplant“) und rechnete ihn in die Erholung ein. Ein im Ritual verschobener Termin ließ sich im Tag-Sheet nicht zurückstellen („Zurück auf Montag“ blieb ohne Wirkung), und ein dort ausgelassener fehlte im Ritual ganz.

iOS: neues Modul `Calendar` mit eigenem Text für die Erlaubnis, braucht einen neuen TestFlight-Build. Im Browser erscheint nichts vom Kalender, die übliche Uhrzeit gibt es überall.

## Prüfung

Unabhängige Gegenprüfung des ganzen Diffs: 9 Funde, 7 behoben. Die wichtigsten: Das Sheet prüfte an anderen Tagen die Uhrzeit, die beim Verschieben verfällt; der Schalter blieb stumm, wenn iOS die Erlaubnis zurückgesetzt hat; der Datenschutztext versprach etwas mehr als gebaut. Bewusst geblieben: die Frage nach einer Planänderung (oben) und Einheiten über Mitternacht, die nur ihren ersten Tag prüfen.

Folgenprüfung: Erinnerung, „Ausgefallenes nachholen“, Pausenende und Widget nehmen die Uhrzeit der Woche, Server und Gerät gleich. Tagesliste und Tag-Sheet nennen „sonst 16:00“.

Budget: Skripte 917,9 kB (Grenze 920), Stile 100,7 (101), Erstaufruf 383,8 (395).

Nicht geprüft: am iPhone mit echtem Kalender; WebKit prüft nur die CI.
