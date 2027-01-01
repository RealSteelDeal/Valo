# Einheiten aus Strong oder Hevy übernehmen

1. 1. 2027. Lukas: „Starte mit allen 4“ (Punkt 2 der vier Funktionen, Backlog L-Z17). Variante A „Alles auf einer Seite“ als Empfehlung gebaut; die Wahl zwischen A und B lag ihm mit Bildern vor.

## Umsetzung

- Weg: Einstellungen → „Daten und Datenschutz“ → „Einheiten übernehmen“. Datei wählen, Vorschau, zuordnen, übernehmen, später gesammelt zurücknehmen.
- **Abweichung vom Backlog-Text:** nicht über die Outbox. Sie liegt in `localStorage` und sendet jeden Satz einzeln; ein Verlauf hat Tausende. Stattdessen nur mit Netz in Batches: Ein Batch ist eine Transaktion, eine Einheit steht ganz oder gar nicht am Server. Die Regel „offline zuerst“ gilt weiter für alles, was im Studio entsteht.
- Die `client_id` folgt aus App und Startzeit (`imp-strong-20260302070500`). Dieselbe Datei noch einmal ergibt keine Doppelten, ein Abbruch lässt sich fortsetzen, „Zurücknehmen“ findet alles wieder. Keine Migration nötig.
- Einheiten mit mehr als 99 Sätzen brauchen mehrere Batches und tragen bis zum letzten die Endung `-teil`; der nächste Lauf räumt Angefangenes weg.
- `tl-stats` legt Sätze ohne leere Felder ab, damit ein langer Verlauf in den Speicher passt (300 Einheiten mit 7.200 Sätzen: rund 817.000 Zeichen).
- „Alte Einträge prüfen“ und „Kraft von Anfang bis heute“ lassen Übernommenes aus der Frage nach dem Gewichtsbezug heraus.

## Grenzen

- Die Formate stammen aus Beschreibungen im Netz, eine echte Exportdatei lag nicht vor. Unbekannte Spalten werden ignoriert, unlesbare Zeilen gezählt.
- „Zurücknehmen“ macht still gefeierte Meilensteine nicht wieder neu: Gefeiertes wird zwischen den Geräten nur vereinigt, nie entfernt.
- Ab rund 900 Einheiten passt der Verlauf womöglich nicht mehr in den Speicher des Geräts (Schätzung, am iPhone nicht gemessen). Mit Netz stimmt dann alles, ohne Netz fehlt das Übernommene. Steht im Backlog.
- An einem anderen Gerät kommen die Vorwerte wie bisher nur aus den neuesten 400 Sätzen.
- Die Namensliste ist von Hand zusammengestellt; Unbekanntes ordnet der Nutzer zu.
- Körperdaten, Routinen und Supersätze übernimmt Valo nicht.
- Übungen, die beim Übernehmen wegbleiben, lassen sich nur nachholen, indem man zurücknimmt und neu übernimmt.

## Gegenprüfung

Unabhängig, ohne Kenntnis des ersten Durchgangs: 12 Funde. Behoben sind zehn:

- Eine angefangene große Einheit galt beim zweiten Versuch als fertig.
- Ein gescheitertes Zurücknehmen löschte die Vorwerte, und ein langer Verlauf kam dort nicht an (jetzt aus dem ganzen Stand gerechnet).
- Übungen nach Zeit wurden zugeordnet, obwohl die Datei nur Wiederholungen nennt. Verluste stehen jetzt an der Zeile.
- „Beide zusammen“ halbierte auch Übungen mit einer Hantel.
- Meilensteine nach einem Abbruch, „Treadmill“ in Meilen, eigene Notizzeilen, zu großzügige Namen (jetzt Vorschlag), Beschriftungen und Doku.

Offen bleiben die beiden ersten Punkte unter „Grenzen“ zu Meilensteinen und Speicher.

## Prüfung

- Gegen den echten Server (Go-Programm, leere Datenbank): 300 Einheiten, 7.200 Sätze, 300 Ausdauer-Teile in rund 9 s, Zurücknehmen in 1,3 s, danach 0 Einheiten und 0 Sätze.
- Ebenfalls am echten Server: Einheit mit 120 Sätzen, Netz beim zweiten Batch weg. Der nächste Versuch räumt den Teil weg und bringt alle 301 Einheiten, keine doppelt.
- Hell und dunkel am Maß des iPhone 12 angesehen, 360 px und Touch-Ziele im E2E-Test (`import.spec.js`).
- Datenschutz: Die Datei bleibt auf dem Gerät, hochgeladen werden dieselben Angaben wie beim Nachtragen. Keine neue Fassung der Datenschutzerklärung, kein neuer Schlüssel am Gerät.

iOS: gleicher Build. Die Dateiauswahl öffnet in WKWebView die Dateien-App, kein natives Modul nötig; am Gerät nicht geprüft.
