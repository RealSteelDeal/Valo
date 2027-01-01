# Passwort vergessen per Mail, 1. 1. 2027

Anlass: Lukas (1. 1. 2027, „Ja bitte alle 5 bauen“), Punkt 5; Backlog F9. Baut auf „E-Mail ändern“ auf (PR 298).

## Stand vorher

Ein neues Passwort gab es in der App nur mit einem Code der einladenden Person. Der Server konnte zwar schon eine Mail mit Link schicken (Route von PocketBase), die App bot das aber nirgends an, und der Link führte auf eine englische Seite des Dashboards.

## Umsetzung

- **Ablauf:** „Passwort vergessen?“, E-Mail, „Code schicken“, dann Code und neues Passwort. Danach ist das Gerät angemeldet, andere sind abgemeldet, Passkeys entfernt (wie bisher).
- **Ein Format für beide Codes (G):** 8 Zeichen wie der Code der einladenden Person, gleiche Route, ein Feld. Sechs Ziffern wie bei „E-Mail ändern“ wären hier zu wenig, weil niemand angemeldet ist und jeder raten kann.
- **„Ich habe schon einen Code“:** für den Code der einladenden Person und wenn die App beim Blick ins Postfach neu geladen hat.
- **„Kein Zugriff auf diese E-Mail?“:** einladende Person, sonst der Betreiber.
- **Kein Hinweis auf Konten:** Antwort und Grenzen sind mit und ohne Konto gleich, Suche und Versand laufen erst danach. Deshalb meldet die App auch einen gescheiterten Versand nicht (nur im Log des Servers).
- **Grenzen je Stunde (G):** 5 je Adresse, 10 je IP, 100 insgesamt. Frühere Codes gelten ihre 30 Minuten weiter und falsche Eingaben entwerten sie nicht, sonst könnte jeder, der die Adresse kennt, den gerade verschickten Code unbrauchbar machen. Gegen Raten reichen die Sperren je IP und insgesamt (höchstens 100 Versuche je Stunde bei rund 656 Milliarden Codes).
- **Bewusst in Kauf genommen:** Wer eine Adresse kennt, kann ihre 5 Codes je Stunde verbrauchen, und viele IPs zusammen den gemeinsamen Deckel. Schon verschickte Codes gelten trotzdem, und der Code der einladenden Person geht weiter.
- **Routen von PocketBase gesperrt:** Passwort zurücksetzen und Adresse bestätigen antworten für Konten mit 404. Für Superuser bleiben sie, sonst gäbe es bei vergessenem Dashboard-Passwort keinen Weg zurück. Der Knopf im Dashboard, der einem Konto diese Mail schickt, geht damit nicht mehr; ein Passwort direkt setzen geht weiter.
- **Speicher:** Offene Codes liegen nur als HMAC im Arbeitsspeicher, keine Migration. Nach einem Neustart des Servers braucht es einen neuen Code.

## Folgenprüfung

- Texte mit dem alten Weg angepasst: Einladungsliste („Freunde“), Teilen-Text des Codes, „Der Code ist abgelaufen – fordere einen neuen an.“ (gilt für beide Codes; bei Einladungen bleibt „frag nach einem neuen“).
- Datenschutzerklärung: nennt Mails zum Zurücksetzen des Passworts und das Entfernen der Passkeys „mit einem Code oder über eine E-Mail“ schon, keine neue Fassung.
- Landkarte, Inventar, Smoke-Test, Konzept `freunde.md` 3.5 und Referenz nachgezogen.

iOS: gleicher Build, kein natives Gegenstück nötig; in der iPhone-App ab dem nächsten TestFlight-Build. Eine ältere iPhone-App zeigt weiter nur den Weg mit dem Code der einladenden Person; der Code aus der Mail passt dort ebenfalls.

## Gegenprüfung

Unabhängiger Prüfer ohne Kenntnis des ersten Durchgangs: 6 Funde, keiner schwer, alle behoben. Adresse während einer langsamen Anfrage geändert oder das Sheet neu geöffnet, Code von außen entwertbar, gescheiterter zweiter Versand entwertete den ersten Code, Inhalt wechselte beim Schließen, Zähler für falsche Codes ließ sich zurücksetzen; dazu veraltete Stellen in der Doku.

Nicht geprüft: echter Mailversand (in den Tests ersetzt) und das Gerät.
