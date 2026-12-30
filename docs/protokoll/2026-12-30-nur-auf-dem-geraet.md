# „Nur auf diesem Gerät“ (30. 12. 2026)

Anlass: Vorschlag aus dem Backlog, von Lukas am 30. 12. 2026 freigegeben („Bitte alles erledigen“).

## Gebaut

- **Karte „Nur auf diesem Gerät“** oben auf Einstellungen, „Daten und Datenschutz“. Je Art eine Zeile: laufende bzw. beendete Einheit, Einheiten, sonstige Aktivitäten, Fortschrittsfotos, Angaben am Konto mit ihrem Alltagsnamen, gelöschte Einträge. Die Zeile führt zum Eintrag und nennt, was ihn aufhält (Verschlüsselung einrichten, Gerät entsperren, vom Server abgewiesen).
- **„Jetzt hochladen“** steht nur da, wenn Netz da ist und etwas wartet, das ohne weiteres Zutun hochgehen kann. Ohne Netz: „Lädt mit Netz von selbst.“ Wartet nichts: „Alles hochgeladen“.
- **„Zuletzt abgeglichen: heute, 09:05“** aus dem neuen Schlüssel `tl-synced` (Kontodaten, nur der Zeitpunkt, in der Tabelle „Auf deinem Gerät“ genannt). Er wird nur gesetzt, wenn danach kein Feld mehr aufs Netz wartet.
- Die Leiste „Hochladen“ über den Tabs entfällt auf dieser Seite, sonst stünde derselbe Knopf zweimal da. „Neu anmelden“ bleibt dort.
- Nebenbei behoben: Angelegtes und wieder Gelöschtes (z. B. eine Notiz) galt bei neuen Konten ohne Verschlüsselung für immer als „nicht hochgeladen“, auch in der Rückfrage beim Abmelden.

## Inventar

Alle Einträge aus `storageInfo.js` durchgesehen. Dabei: Warteschlangen für Einheiten, Aktivitäten, Fotos und Löschungen, laufende Einheit samt Puls vom Gurt, alle 15 Kontofelder. Bewusst nicht dabei: Entwürfe (noch nicht gespeichert), Mitteilungen in `tl-push-queue` (kurzlebig), der Studio-Ort (geht nie hoch, steht in der Tabelle „Auf deinem Gerät“).

## Gegenprüfung

Unabhängig, 10 Funde. Behoben: abgewiesene Einträge galten als „lädt von selbst“, entsperrtes Gerät kurz als gesperrt, Zeitpunkt trotz wartendem Feld, Konflikt der laufenden Einheit, Löschung nach Ablauf der Rückgängig-Frist, Puls vom Gurt und beendete Einheit fehlten, veraltete Zeile, leere geschützte Felder, Fokus nach dem Hochladen, Fehlertext. Offen und selten: Nimmt der Server eine laufende Einheit nicht an, während die Seite offen ist, steht der Hinweis erst beim nächsten Öffnen da.

## Prüfung

- Unit 2002 von 2002, lint, check, Build. Budget: Skripte 890,6 von 895 kB (angehoben, vorher 887,6 von 890), Stile 97,8 von 98, Erstaufruf 382,8 von 390.
- E2E (Chromium): `geraetedaten einstellungen ersterblick datenschutz ui coach willkommen motion`: 156 von 156; nach den Korrekturen aus der Gegenprüfung `geraetedaten einstellungen datenschutz abgewiesen konto`: 43 von 43. WebKit läuft in der CI.
- iOS: gleicher Build, kein natives Gegenstück nötig.
