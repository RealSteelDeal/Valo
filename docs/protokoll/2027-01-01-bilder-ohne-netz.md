# Übungsbilder ohne Netz (1. 1. 2027)

Auftrag (Lukas, 1. 1. 2027): „Ja bitte alle 5 bauen“, Punkt 1 „Übungsbilder ohne Netz: Die Bilder sind auch im Studio ohne Empfang da.“

## Vorher

Vorab geladen wurden die Bilder der Routine von heute, der übrigen Routinen im Wochenplan und der laufenden Einheit. Ohne Netz fehlten sie bei einer Routine außerhalb des Wochenplans, beim Tauschen oder Hinzufügen einer Übung, in der freien Einheit und unter Plan, Übungen.

## Jetzt

Start lädt danach still alle übrigen Übungsbilder (`warmCatalog` in `mediaWarm.js`). Gemessen: 269 SVGs, 4,4 MB, einzeln gepackt 1,67 MB, einmalig; danach nur geänderte Bilder.

- **Revision:** Das hebt „nie der ganze Katalog“ (23. und 25. 12. 2026) auf. Grund: Nur so sind die Bilder in allen vier Fällen oben da. Lukas bekam dazu eine Karte mit der Alternative „Nur meine Routinen“; empfohlen und gebaut ist „Alle Bilder laden“.
- **Reihenfolge:** heute, Woche, Katalog. Höchstens 3 Anfragen zugleich.
- **Hält an:** abgemeldet, ohne Netz, während einer laufenden Einheit (sie hat Vorrang am Netz), nach 5 Fehlern (G) und wenn nach den ersten 3 Bildern nichts im Cache liegt (Speicher voll). Das nächste Öffnen von Start holt nur den Rest.
- **Ohne Anzeige:** kein Status, weil nichts zu tun ist. Die Zeile „n Bilder für heute fehlen noch“ bleibt wie bisher und verschwindet, wenn der Lauf sie nachholt.
- **Datensparmodus:** lädt nichts von selbst. Safari meldet diesen Modus nicht, am iPhone greift das also nicht.
- **Fotos von Menschen** werden weiter nie vorab geladen.

iOS: nichts zu tun, in der iPhone-App liegen alle Bilder im Bundle.

## Prüfung

- Unabhängige Gegenprüfung: 4 Funde im Code (abgemeldete Besucher hätten den Katalog geladen, veraltete Hinweiszeile, Speicher voll, Datensparmodus am iPhone), die ersten drei behoben, der vierte hier festgehalten; dazu schwache Tests nachgeschärft.
- Gleiches Muster gesucht: Texte und Regeln in `CLAUDE.md`, Konzepten, Referenz, Gerätetest und „Auf deinem Gerät“ (`storageInfo.js`) nachgezogen. Der Wortlaut der Datenschutzerklärung selbst bleibt (Fassung unverändert).
- Nicht prüfbar hier: Verhalten am echten iPhone und bei schwachem Netz (`docs/geraetetest.md` 6.11).
