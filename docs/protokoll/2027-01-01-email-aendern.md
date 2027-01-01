# E-Mail-Adresse selbst ändern, 1. 1. 2027

Anlass: Lukas (1. 1. 2027, „Starte mit allen 4“), Punkt 4 der vorgeschlagenen Funktionen; Backlog L-N03 und F9. Bisher fragte die App per mailto beim Betreiber an.

## Umsetzung

- **Ablauf:** „E-Mail“ unter „Konto und Sicherheit“ ist eine Taste. Neue Adresse und Passwort, „Code schicken“, Code aus der Mail, „E-Mail ändern“. Die Adresse gilt erst nach dem Code.
- **Code statt Link (G):** Ein Link aus der Mail öffnet am iPhone Safari und nicht die installierte App, dort ist niemand angemeldet. Die fertigen Seiten von PocketBase dafür sind englisch. Deshalb eigene Routen statt `request-email-change`.
- **Blick ins Postfach:** Lädt die App dabei neu, nennt die Seite den offenen Wechsel mit „Code eingeben“.
- **Danach:** Dieses Gerät bleibt angemeldet, alle anderen nicht (PocketBase erneuert mit der Adresse den Schlüssel der Anmeldungen). Die bisherige Adresse bekommt eine Nachricht ohne die neue Adresse. Passkeys und Verschlüsselung bleiben.
- **Grenzen (G):** Code 15 min gültig, 5 Versuche, 5 Codes je Konto und Stunde. Falsche Passwörter zählen gemeinsam mit „Konto löschen“. Ob eine Adresse schon ein Konto hat, erfährt nur, wer das eigene Passwort kennt (wie bei der Registrierung mit gültigem Code).
- **Routen von PocketBase gesperrt:** `request-email-change` und `confirm-email-change` antworten 404. Dort ließen sich ohne Passwort fremde Adressen abfragen und Passwörter ohne Grenze probieren (bestand schon vorher).
- **Speicher:** Der offene Wechsel liegt nur im Arbeitsspeicher des Servers, keine Migration, nichts im Export, nichts auf dem Gerät. Nach einem Neustart des Servers braucht es einen neuen Code.

## Folgenprüfung

- mailto-Anfrage samt `emailChangeHref` entfernt, keine weiteren Fundstellen.
- Datenschutzerklärung: nennt Mails zum Ändern der Adresse schon (Empfänger, Mail-Dienst), keine neue Fassung. Die Nachricht an die bisherige Adresse ist nicht wörtlich genannt; der Punkt liegt bei den gesammelten Punkten für die fachliche Prüfung (Backlog).
- Der Superuser im Dashboard ist ein eigenes Konto und bleibt unberührt.
- Ein Passkey zeigt in der Passwortverwaltung des Geräts weiter die alte Adresse, meldet aber weiter an.

iOS: gleicher Build, kein natives Gegenstück nötig; in der iPhone-App ab dem nächsten TestFlight-Build.

## Gegenprüfung

Unabhängiger Prüfer ohne Kenntnis des ersten Durchgangs: 7 Funde, alle behoben. Die offenen Routen von PocketBase (siehe oben), verlorene Antworten beim Anfordern und Bestätigen, ein zu sicherer Hinweis im Login, ein gleichzeitig geändertes Passwort, abgelaufener Hinweis auf der Seite, am iPhone Mitteilungen nach dem Ende der Anmeldung (auch bei „Passwort ändern“), Doku und Smoke-Test.

Nicht geprüft: echter Mailversand vom Server (in den Tests ersetzt) und das Gerät.
