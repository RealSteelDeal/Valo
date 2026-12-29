# Live-Aktivität und Widgets geprüft und überarbeitet (29. 12. 2026)

Auftrag (Lukas): „Haben wir die Live Aktivitäten Widgets am Sperrbildschirm schon komplett erfasst, kontrolliert und optimiert?“, danach „Ja bitte alles angehen“.

## Bestand und Abdeckung

| Fläche | Zustände |
| --- | --- |
| Live-Aktivität: Sperrbildschirm, Dynamic Island kompakt, minimal, erweitert | 11: Satz offen, Pause, Pause vorbei, Timer, Überzeit, Timer angehalten, Uhr angehalten, alles erledigt, vergessen (3 Stunden), freie Einheit ohne Übung, Schritt weggelassen; je mit und ohne Puls |
| Widget „Valo heute“: klein, mittel, neu rechteckig, rund, Zeile über der Uhr | 6: Termin heute, heute erledigt, nächster Termin, kein Termin, kein Plan (nur Soll), nicht angemeldet |

Alle 11 und alle 6 Zustände sind im Code durchgegangen (Inhalt, Wortwahl, Länge, Kontrast, Bedienhilfen, Datenschutz, Aktualität) und nachgebaut oder in Tests festgehalten. **Nicht geprüft**, weil es ein iPhone braucht: das echte Aussehen, Dynamic Island (Lukas’ iPhone 12 hat keine), getönte und durchsichtige Darstellung, Ausblenden bei gesperrtem Gerät, VoiceOver. Dafür Teil 9 in [`geraetetest.md`](../geraetetest.md).

## Behoben: Live-Aktivität

1. Nach dem Ende einer Pause galt die Aktivität als verschwunden, die App startete eine zweite; die erste blieb stehen.
2. Weggewischt kam sie beim nächsten Satz wieder. Jetzt bleibt sie bis zum nächsten Kaltstart der App weg.
3. In der Pause stand die fertige Übung statt der nächsten. Jetzt „Gleich“, Übung und „Satz 2 von 3“.
4. „Pause vorbei“ und „Timer abgelaufen“ standen neben der Gesamtzeit der Einheit. Jetzt zählt „seit“ bzw. „Überzeit“.
5. Ein laufender Ausdauer-Timer verschwand beim Blättern, und eine abgelaufene Wechselpause verdeckte ihn. Von Pause und Timer gilt, was später begonnen hat.
6. Die angehaltene Uhr verdeckte Pause und Timer, die weiterliefen.
7. „+ Satz“ nach dem letzten Satz hieß „alle Sätze erledigt“. Alles fertig zeigte weiter „Einheit läuft“.
8. Beendet ein anderes Gerät die Einheit, endet die Aktivität auch hier.
9. Zonenwort nur im Ausdauer-Teil; Akzentfarbe mit mindestens 4,5 : 1; Beschriftungen für VoiceOver; Fortschrittsbalken; nach 3 Stunden ohne Eingabe „Einheit noch offen“.
10. Überlappende Meldungen (auch ein Pulswert dazwischen) konnten einen alten Stand zurückschreiben.

## Behoben und neu: Widget

1. Neu für den Sperrbildschirm: rechteckig, rund (außen Kraft, innen Ausdauer) und als Zeile über der Uhr.
2. Der Stand wurde nur auf Start aufgefrischt. Jetzt auch nach dem Hochladen, nach einer Aktivität und beim Verlassen der App.
3. Ein vorgezogener Termin stand weiter als offen da, der zweite Termin eines Tages fehlte. „Heute erledigt“ gilt nur, wenn heute trainiert wurde, und nennt den nächsten Termin.
4. Klein zeigt jetzt auch den Stand der Woche. Farben kommen aus dem Design der App statt fester Werte.

## Unabhängige Gegenprüfung

Zwölf Funde, zehn behoben (darunter: abgelaufene Pause vor Timer, angehaltene Uhr vor Pause, vorgezogener Termin als „Heute erledigt“, „+ Satz“). Offen im Backlog: Soll der Folgewoche nach einer gekürzten Woche; Neustart der Aktivität, wenn iOS sie nach 8 Stunden beendet und die App im Hintergrund ist (Vermutung, nicht nachgestellt).

## Folgenprüfung

- Datenschutz: Das Widget speichert zusätzlich nur zwei Farben des Designs, Seite „Deine Daten“ (`storageInfo.js`) nennt sie. Keine neue Angabe zur Person, `privacy.js` und die Fassung der Datenschutzerklärung bleiben. Sperrbildschirm-Widget mit `privacySensitive`.
- Texte in `StudioExtras.svelte` und README stimmen weiter; Referenz, Gerätetest, Backlog nachgezogen. Keine weiteren Fundstellen.
- Bewusst unverändert (Konzept `studio-ios-p17.md`, L5 und L7): keine Knöpfe in der Live-Aktivität, Tippen öffnet die App ohne bestimmtes Ziel.
- iOS: betrifft nur die iPhone-App, wirkt mit dem nächsten TestFlight-Build. In der Web-App ändert sich nichts.
