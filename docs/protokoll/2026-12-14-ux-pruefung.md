# 14. 12. 2026 – UX- und Textprüfung („KI-Slop“), Pakete U1–U3

Wunsch Lukas: Die App wirkt zu statisch, zu wenig intuitiv, die Texte zu generisch; frühere Prüfungen hörten nach zwei, drei Funden auf und vergaßen Folgestellen. Neue Projektanweisung: Inventar zuerst, fester Katalog, Abdeckung nennen, Folgenprüfung je Fix, unabhängige Gegenprüfung.

## Vorgehen

- Katalog `docs/pruefkatalog.md` (Kriterien A–H) und Inventar-Werkzeug `npm run inventar` (alle Seiten, Sheets und Zustände als Bild und Text, Ausgabe `web/build-stats/inventar/`).
- Vier Bereichsprüfer (Start/Plan, Einheit, Verlauf/Körper, Einstellungen/Onboarding/Rest) und zwei unabhängige Gegenprüfer (Nutzerwege, alle Texte).
- Abdeckung: 282 von 284 Stellen (2 Komponenten nirgends benutzt), 5 Nutzerwege mit 56 von 59 Schritten, 4 196 Texte automatisch und 2 795 Oberflächentexte in 155 von 161 Dateien von Hand. Ergebnis: 196 Mängel (15 × P1, 81 × P2, 100 × P3). Die Gegenprüfung fand 32 neue, davon 3 P1.
- Nicht prüfbar in der Cloud-Sitzung: echtes iPhone und WebKit, Haptik, Ton, gemessene Kontraste, Pulsgurt, Health-Import.

## Entscheidungen Lukas (14. 12.)

1. Altersgrenze 14 (`MIN_AGE`).
2. Schulterwert im Abschluss leer statt vorab 0; „keine Beschwerden“ ist eine eigene Wahl (`shoulder_none`).
3. „Woche geschafft“ heißt Kraft- und Ausdauer-Soll erreicht.
4. Eine Einheit ohne Arbeitssatz zählt nicht als Kraft (sie wird Ausdauer).
5. Datenschutz Fassung 14 mit verständlicheren Texten erlaubt (folgt in einem eigenen PR).

## U1 Zahlen stimmen

- Soll wird beim Laden von Start und Plan an den Wochenplan angeglichen (`adoptPlanGoal`). Solche automatischen Einträge tragen `auto: true` im `goal_log`; „Plan aktualisieren“ und die Tipps zählen ab der letzten eigenen Änderung (`lastPlanGoal`), sonst hätte jedes Öffnen von Start das Zeitfenster zurückgesetzt.
- WHO-Hinweis nur mit Bezug zum Soll, „Woche geschafft“ einheitlich, Tipps widersprechen Serie und Soll nicht mehr, Plan-Check zählt nur echte Hinweise.
- Start: ausgefallener Tag als Kopf „Nachholen?“ mit „Heute nachholen“ und „Anderer Tag oder auslassen“.
- Einheit: Satzzähler, Pausen, Bestwerte und Zusammenfassung rechnen gleich (E4, E5, E8–E10, E15); Nachtragen fragt die Anstrengung.

## U2 Einheit

- Toast nach dem Satz nennt den Vergleich zum letzten Mal statt „Satz erfasst“; Supersatz-Kopf „Supersatz A“ mit „2 Übungen im Wechsel“; Routinenname ist die Überschrift (h1).
- Cardio ohne Gerät zeigt zuerst „Gerät wählen“; Rückgängig beim Abhaken; „Einheit beenden“ statt „Training beenden“.
- Pausierte Uhr farbig, Name „… pausiert – Steuerung öffnen“; Satz-Knöpfe nennen Wert und Bestwert (`Satz 2: 40 kg × 10, neuer Bestwert`).
- Hilfe einer Übung bietet „Übung tauschen“; Auswahl zeigt „Neu für dich“ statt „noch nie gemacht“; erstes Mal mit Startgewicht-Hinweis (12–15 Wdh).
- Fehler beim Bearbeiten nennen die erlaubten Bereiche; Scheibenrechner verlinkt die Einstellung.

## U3 Texte

- Wortliste: „Einheit“ statt „Training“, „Kraft“ statt „Krafttag“ in Sätzen, „zählt zum Soll“, „Kein Netz“ / „geht nur mit Netz“, „Hochladen“ statt „Upload“, „Fehler oder Idee melden“ statt „Bug“, „von der App festgelegt“ statt „Setzung/Gestaltungsentscheidung“, keine Pfeilketten in Links.
- Start-Satz beschreibt den Stand der Woche („Heute ist Ganzkörper dran, danach noch 1 Einheit.“, „Als Nächstes: Kraft morgen.“, „Diese Woche ist alles erledigt.“).
- Leere Zustände in Verlauf, Einheiten und Plan mit einem Satz und einer Aktion.
- Migration `1798473600_texts_wortliste.js`: Block-Hinweise der Vorlagen („Locker: Du kannst noch in ganzen Sätzen sprechen“) und Hilfe der globalen Übung Ausdauer; `down` stellt die alten Texte her. Eigene Routinen bleiben unverändert.

## Folgenprüfung

- Jede Textänderung per `grep` über `web/src`, `backend`, `tests` und `docs` gezogen; Push-Texte an allen drei Stellen (`texts.go`, `notifyText.js`, `messages.json`), Mock-API, Unit- und E2E-Tests mitgezogen.
- E2E-Helfer: `logSet` (ein Arbeitssatz, damit eine Kraft-Einheit als Kraft zählt), `goToStep` wartet auf den Schritt; Satz-Locator über `data-set` statt Namen.

## Gegenprüfung (Subagent ohne Kenntnis des ersten Durchgangs)

Geprüft: 271 Dateien in `web/src`, 63 Go-Dateien samt Migrationen, `docs/referenz`, Unit-Tests und Helfer; nicht: Konzepte/Protokolle (nur Stichproben), Laufzeit. Gefunden: 2 × P1, 12 × P2, dazu Wortliste-Reste.

- Behoben: `#scheiben` öffnete das Akkordeon nicht (P1); zwei „Als Nächstes“ am Ruhetag (P1, `weekOpenSentence`); Ausdauer-Minuten überall gleich gerundet (`weekStatus`, `weekMet`); `aria-label` von „Einheit“ im Wochenplan und der Zeile „zuletzt …/Erstes Mal“ beginnt mit dem sichtbaren Text; „Übung tauschen“ in der Hilfe nur vor dem ersten Satz; Plan-Check-Teaser nennt Infos; Tipp-Titel gleich der Zielseite; CSV-Links heißen „CSV-Export in den Einstellungen“; Pausen-Text „Zeit für den nächsten Satz.“; Fehlertexte „fehlt“ statt Bereich; Wortliste (Einheiten statt Trainings in Verschlüsselung, Verlauf, Energie; Soll statt Wochenziel; Hochladen statt Upload; sprechen statt reden; Kraft-Einheit); Onboarding-Satz „2× Kraft und 1× Ausdauer“; `struktur-web-routes.md` und weitere Referenz nachgezogen.
- Bewusst später: Texte in `privacy.js` (Melden, Trainings, Pfeilketten) mit Datenschutz Fassung 14; „Wieder online“; „Wochen-Soll“ an sieben Stellen; Pfeilketten in Anleitungen für iOS-Einstellungen (dort sind es echte Menüpfade); „Puls Ø“/„Ø Puls“; drei Namen fürs Tauschen.

## Offen (nächste PRs)

- Datenschutz Fassung 14 (K4 „nur du siehst sie“, K9 Ausdauer-Puls, verständlichere Texte).
- U3-Rest (S10 Tipps, S12, lange Sätze G-T27; E31/E39 brauchen eine Antwort von Lukas), U4 Lebendigkeit, U5 Gestaltung, U6 Barrierefreiheit, U7 Regeln als Tests.

iOS: nur Web-Code und Texte, gleicher Build in der iPhone-App; keine nativen Teile betroffen. Die alte iPhone-App zeigt bis zum TestFlight-Update die alten Texte und liest `shoulder_none` sowie `auto` im `goal_log` nicht (beides nur additiv, alte Clients ignorieren es).
