# Backlog, alles ohne Lukas Baubare (1. 1. 2027)

Auftrag (Lukas, 1. 1. 2027): „Ja ich sagte doch schon alles aus dem Backlog bauen was du ohne mich machen kannst.“ Grundlage war eine Liste aller 62 offenen Punkte im Backlog, eingeteilt in baubar, wartet und braucht Lukas.

## Was man sieht

- **Zahlfelder mit Einheit (K-016):** Die Einheit steht im Feld rechts („178 cm“) statt in der Beschriftung, in allen Formularen gleich (`UnitField.svelte`). Vorlesehilfen hören weiter „Größe (cm)“.
- **Erklärung vor dem Dialog von iOS (Konzept `studio-ios-p17.md`, Entscheidung 20):** Vor Pulsgurt, Apple Health und Mitteilungen sagt die iPhone-App erst, wofür sie die Erlaubnis braucht, mit „Weiter“ und „Später“ (`PermissionCard.svelte`). In der Web-App ändert sich nichts.
- **„Zurück“ schließt erst das offene Fenster (BAUST-12):** Die Zurück-Geste bzw. die Android-Taste schließt auf jeder Seite nur das offene Sheet, wie das ×. Kam das Sheet schon mit der Seite (Link „Dein Verlauf“ im Routinen-Editor), führt „Zurück“ dorthin, woher man kam.
- **Drei neue Fotos:** Mann am Rudergerät, Mann und Frau beim Gehen draußen. Damit wechselt das Foto auch dort. Ein zweiter Mann am Crosstrainer war mit freier Lizenz nicht zu finden.

## Was man nicht sieht

- **Zwei Geräte:** Überlappende Pausen, die auf zwei Geräten zugleich angelegt wurden, werden eine; das Soll sinkt nicht mehr doppelt (`joinBreaks`). Ein Grund, der an der zweiten hing, gilt für die ganze Pause.
- **Hinweise des Trainers:** Wird „Erfolge zeigen“ mitten im Ausdauer-Timer ausgeschaltet, fallen die geplanten Zwischenhinweise weg, die Mitteilung am Ende bleibt.
- **Code-Review 23. 12. 2026:** SYNC-11 bis -14, EINHEIT-11, -12, -14, SEITEN-09 bis -11, -13, -14, -16, -21 bis -24, BAUST-02, -03, -06, -10, -12, -13, -17, GEGEN-10, SW-22, LOG1-04, LOG2-06, -10, -17, KRYPT-11, TEST-16 bis -19, -22.
- **iPhone-App, nativ:** Ein Workout landet in Apple Health, auch wenn nur Puls oder Energie abgelehnt ist (SW-04). Fehler kommen als feste deutsche Sätze (SW-16). Die Zwischendatei der Pulsaufzeichnung liegt nicht mehr im Geräte-Backup (SW-20).
- **Platz im Budget:** kürzere Klassennamen und gebündelte Symbole: Skripte 904,2 → 884,2 kB (Grenze 905), Stile 99,0 → 97,6 kB (Grenze 99), Erstaufruf 394,3 → 386,4 kB (Grenze 395).

## Prüfungen, die neu laufen

- `npm run test:server`: vier Wege der App gegen den echten Go-Server mit echter Datenbank (Einheit anlegen, im Batch ändern, löschen; Aktivität auf zwei Geräten; neues Konto ohne Einwilligung; Lesen ohne Anmeldung). Läuft in der CI im Job `test`.
- Der nachgebaute Server der Browsertests filtert, sortiert und blättert jetzt überall wie PocketBase, liefert ohne Anmeldung leere Listen, kennt die Grenze von 100 je Batch und behandelt Datumswerte wie die Datenbank.
- Ein Browsertest, der grün ist, ohne dass eine einzige Prüfung lief (auch in den Helfern), lässt den Lauf scheitern (`checked-reporter.js`).
- Der Wortlaut der Datenschutzerklärung ist an die Nummer der Fassung gebunden (`policyText.test.js`): Ändert sich der Text ohne neue Nummer, scheitert der Test.
- `referenz.test.js` prüft neben Dateien auch Funktionen und Kennungen in der Referenz.
- Neue Browsertests: Neuladen mitten im Abschluss; Update mit zwei echten Ständen des Service Workers; Zeile verschwindet während des Ziehens; Sheet während des Sendens; Teilen-Bild bei schnellem Umschalten; Katalog lädt nach dem Speichern einer Routine nicht; Hinweise bei stummem Trainer; „Zurück“ bei offenem Sheet im Verlauf.

## Unterwegs gefunden

Beim Umbau von „Zurück“ zeigten die Tests drei Fehler, die erst durch ihn entstanden wären, alle vor der Übergabe behoben: „Verwerfen“ nach der Zurück-Geste blieb stehen; der Link „Dein Verlauf“ brauchte zweimal „Zurück“; das Schließen räumte die Adresse des falschen Eintrags im Browserverlauf auf.

Hinter dem wackligen Test „Gesperrt und nicht mehr lesbar“ steckte ein Fehler der App: Wurde der Schlüssel zu den Gesundheitsangaben gelöscht, weil ein anderes Gerät einen neuen erzeugt hat, und lud eine andere Stelle ihn im selben Augenblick noch, blieb er bis zum Neustart im Speicher. Das Gerät wirkte entsperrt, obwohl es neu entsperrt werden musste. Behoben in `vaultKey.js`, Test in `vault.test.js`.

Gegenprüfung durch zwei unabhängige Durchgänge (App-Code; Tests und Doku, 41 von 41 Kennungen). Daraus behoben: „Rückgängig“ nach dem Pausieren sagt jetzt Bescheid, wenn die Pause inzwischen mit der eines anderen Geräts vereint wurde; der Grund einer vereinten Pause geht nicht verloren; „Zurück“ schließt auch in einer Muskelgruppe der Übungen zuerst das Sheet; Timer und Uhr der Einheit bleiben richtig, wenn die Uhr des Handys zurückgestellt wird; der Ton am Ende eines Halte-Timers kommt nicht verspätet nach der Rückkehr in die App.

## Bewusst nicht gebaut

- **TypeScript 7:** eingebaut, geprüft, zurückgenommen. `svelte-check` nennt seine Unterstützung selbst „experimental“ und verlangt ein Zusatzpaket. Kein Nutzen für die App.
- **`pushsubscriptionchange`:** Der Service Worker hat keine Anmeldung, der Server könnte die Meldung keinem Konto zuordnen; eine Route ohne Anmeldung wäre eine neue Angriffsfläche. Die App meldet das Abo ohnehin bei jedem Öffnen.
- **BAUST-20 (Timer der Lichteffekte ohne Abbruch):** folgenlos, sie räumen nur eine Klasse auf. Die Vorschau im Melden-Sheet gibt ihr Bild jetzt frei.
- **Actions auf Commit festlegen, zwei Übungszeichnungen glätten:** bleiben im Backlog (braucht Zugriff auf fremde Repositories bzw. neue KI-Bilder).
- **KRYPT-08:** PocketBase liefert `created` immer mit, und der Server weist Klartext neuer Konten selbst ab.
- **Passkey-Vorschlag im E-Mail-Feld:** geht nur auf einem echten Gerät zu prüfen, bleibt im Backlog.

iOS: gleicher Build. Die drei Änderungen in Swift übersetzt der Mac-Rechner fehlerfrei (`ios.yml` mit der neuen Wahl `nur_bauen`, ohne Signatur), am Gerät sind sie nicht geprüft; die Erklärkarten erscheinen nur in der iPhone-App.
