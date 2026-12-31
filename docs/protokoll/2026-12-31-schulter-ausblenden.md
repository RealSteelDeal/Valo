# Schulter ohne Einschränkung ausblenden, 31. 12. 2026

Anlass: Lukas (31. 12.): „Warum steht eigentlich immer noch Schulter in meiner App, obwohl ich das rausgelöscht habe bei Einschränkungen?“

Ursache: Nur die Abfrage im Abschluss, die Meiden-Hinweise und der Planvorschlag hingen am Trainingsprofil. Reiter, Listen und Tipps zeigten gespeicherte Werte für jedes Konto; Einheiten vor dem 14. 12. 2026 haben die Vorgabe 0 statt „nicht angegeben“.

## Entscheidung

Lukas, Auswahl „Überall ausblenden“ (statt „Nur den Reiter ausblenden“ bzw. „So lassen“): Schulterwerte sind nur mit Schulter-Einschränkung im Profil sichtbar, gespeichert bleiben sie. **Revision** von „Nie verstecken: Segment ‚Schulter‘ im Verlauf“ (N24) und von „Abschluss und Bearbeiten zeigen das Feld auch bei vorhandenem Wert“ (19. 12. 2026).

## Umsetzung

- Maßstab überall `asksShoulder` (`coach.js`): gespeicherte Schulter-Einschränkung, offener Vorschlag bei Bestandskonten oder gesperrtes Profil (unbekannt ist nicht leer).
- `shoulderEntries` (`stats.js`) nimmt den Wert aus den Einheiten, bevor sie jemand anzeigt oder auswertet: Start, Verlauf, Tipps (`tipContext`), „Plan aktualisieren“ (S3), Einheit und Zusammenfassung. Damit dämpft ein unsichtbarer alter Wert auch keine Feier mehr.
- `verlaufTabs` (`nav.js`): vier statt fünf Segmente; ein alter Link auf `?tab=schulter` zeigt den Überblick.
- Liste der Einheiten, Leseansicht, Bearbeiten: ohne Wert; Bearbeiten lässt den gespeicherten Wert unverändert.
- Abschluss: Ohne Einschränkung wird „nicht angegeben“ gespeichert, auch wenn die laufende Einheit schon einen Wert hatte.
- Start holt das Trainingsprofil gleich nach dem Anmelden (`coach.sync()`). Vorher kam es erst beim nächsten Öffnen der App, bis dahin galt bei Bestandskonten der Rückfall mit Schulter.
- Mitteilungen, Beschreibung des Wochenrückblicks: „Kraft und Ausdauer“ ohne Schulter.

## Bewusst unverändert

- Wochenrückblick (Server und iPhone-App): nennt die Schulter nur in Wochen mit einem gespeicherten Wert; ohne Einschränkung entsteht keiner mehr, in der Woche der Umstellung kann er sie noch einmal nennen. Mitteilungen dürfen nicht vom Trainingsprofil abhängen (Gesundheitsangabe, Test in `localNotify.test.js`), und der Server kann das verschlüsselte Profil nicht lesen.
- CSV und Datenexport: vollständig, mit Schulterwert.
- „Schulter“ in Anleitungen, Übungsnamen und als Muskelgruppe; der Block „Schulter-Vorbereitung“ gehört zur Routine und lässt sich dort löschen.
- Datenschutztexte: weiter richtig, keine neue Fassung.

iOS: gleicher Build, kein natives Gegenstück nötig; in der iPhone-App ab dem nächsten TestFlight-Build.

## Gegenprüfung

Unabhängiger Prüfer ohne Kenntnis des ersten Durchgangs: 6 Funde. Behoben: vier Textstellen mit der alten Regel „oder vorhandenem Wert“, Test in der Referenz ergänzt. Bewusst offen: Wochenrückblick der iPhone-App (siehe oben); die Beschreibung unter Mitteilungen liest das Profil nur beim Öffnen der Seite; `?tab=schulter` bleibt in der Adresse stehen; der weiche Rand der Reiterleiste unter 380 px, falls sich die Zahl der Reiter bei offener Seite ändert.
