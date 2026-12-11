# 11. 12. 2026 – Benachrichtigungen: neue Texte

Vom Nutzer am 11. 12. 2026 angestoßen („zu langweilig, zu generisch, zu wenig motivierend“) und nach Vorlage des Konzepts freigegeben („kann alles so bleiben und auch mit Lob je nach Stand“). Konzept: [`docs/konzepte/benachrichtigungen.md`](../konzepte/benachrichtigungen.md).

## Was gebaut ist

- **Texte und Rotation:** `backend/push/texts.go` (Server) und `web/src/lib/notifyText.js` (App und Gerät) mit denselben Tabellen; gemeinsame Vorlage `backend/push/testdata/messages.json`. Variante je Datum (`dayIndex`), nie Zufall.
- **Erinnerungen:** 6 Kraft-, 4 Ausdauer- und 2 Bonus-Fassungen statt „Heute: <Routine>“; ohne Routine steht „Kraft“ bzw. „Ausdauer“. `ReminderMessage`/`reminderMessage` bekommen den Tag.
- **Wochenrückblick:** Titel und Schlusssatz nach Stand (alle Ziele, eines, keines, kein Ziel gesetzt); ohne Einheit zwei Fassungen im Wechsel je Kalenderwoche.
- **Woche umplanen:** 3 Fassungen.
- **In der Einheit:** Pause mit 4 Titeln im Wechsel (Titel steht in `s.rest.title`, ±15 s behält ihn), Timer mit 2 Fassungen; laufende Nummern nur im Speicher der Seite.
- **Upload-Hinweis und Testmitteilung** neu, die Testmitteilung in Web und App jetzt gleich.

## Entscheidungen (alle (G), wo das Konzept nichts festlegt)

- **Rotation über das Datum** statt Zufall: sonst zeigten Web Push und die im Voraus geplanten lokalen Mitteilungen der App verschiedene Texte, und Tests wären nicht stabil.
- **Kein Lob bei Schulter Ø ab 4 nur für Bestandskonten:** Für Konten ab dem Stichtag hängt weiter kein Wort der Mitteilung an einer Gesundheitsangabe (Aussage der Datenschutzseite).
- **Drei Texte gegenüber der Vorlage angepasst:** „Woche umplanen“ U3 („Wie wär’s {when}?“ statt „Mittwoch passt“, weil der Vorschlag „heute“, „morgen“ oder „am Donnerstag“ lautet); Rückblick ohne Einheit nennt „keine Einheit im Log“ statt „Pause“, weil die Woche Aktivitäten außerhalb des Studios enthalten kann; der Upload-Hinweis sagt „die App“ statt „Valo“ (Regel aus R6).
- **Ausdauerziel erreicht** nach der gerundeten Zahl im Text, damit „90/90 min“ nie ohne Lob steht.

## Prüfung

- Go: `go test ./...` grün (neu `texts_test.go`: Tabellen gegen `messages.json`, Rotation, Stände des Rückblicks, Umplanen).
- JS: `npm run test:unit` 1349 von 1349 (neu `notifyText.test.js`: Tabellen, genau ein Emoji am Titelanfang, Rotation inkl. Sommerzeit, Stände).
- E2E: `push.spec.js`.

iOS: keine native Änderung; die App plant die neuen Texte beim nächsten Start neu (`refreshLocalPlan`). Am Gerät prüfen, ob die Emojis im Titel auf dem Sperrbildschirm sauber stehen.
