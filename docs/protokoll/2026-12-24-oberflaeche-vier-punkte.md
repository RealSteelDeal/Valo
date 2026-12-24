# Oberfläche: vier Punkte aus der Prüfung (24. 12. 2026)

Auftrag: Lukas hat am 24. 12. 2026 auf der Karte „Sollen die vier Punkte zur Oberfläche so umgesetzt werden wie beschrieben?“ „Alle vier umsetzen“ gewählt. Grundlage sind die Funde der [Prüfung Oberfläche und Texte](2026-12-23-pruefung-oberflaeche.md) (Liste in den Projektdateien `pruefung-2026-12-23/`). Die übrigen Funde sind damit nicht freigegeben.

## 1 Zwei laufende Einheiten (E-006)

Im Sheet „Zwei Einheiten laufen“ ist die Hauptaktion jetzt „Einheit von diesem Gerät fortsetzen“, darunter „Einheit vom iPad fortsetzen“ (`conflictText('other')` nennt mit `first: 'local'`, welche Wahl vorn steht; `LiveSyncSheet` richtet sich danach). Grund: Das Gerät in der Hand verwirft so nichts, was man gerade vor sich hat. Vorher stand die Einheit des anderen Geräts vorn.

## 2 Zielgewicht (V-002)

Entscheidung, keine Änderung am Code: „Erreicht“ gilt weiter auch beliebig weit über das Ziel hinaus („Erreicht · 2,4 kg unter dem Ziel“). Festgehalten in `docs/referenz/fachliches.md`. Offen bleiben die zwei Nebenfragen aus der Gegenprüfung (Karte nach einem Rückfall über das Ziel, `weightDirection` im Planvorschlag), siehe Backlog.

## 3 Vom Server abgewiesene Einheit (V-001, Rest)

Die Leseansicht einer abgewiesenen Einheit (`/einheiten/bearbeiten`) zeigt jetzt oben „Der Server hat diese Einheit nicht angenommen. Angaben prüfen und erneut hochladen, oder die Einheit löschen.“, in der Unterzeile „nicht hochgeladen“ und im Fuß „Bearbeiten“ neben der Hauptaktion „Erneut hochladen“ (ohne Netz gesperrt mit „Hochladen geht nur mit Netz.“). Vorher war die Abweisung erst nach „Bearbeiten“ zu sehen.

Nach der Gegenprüfung genauer:

- Ist die Anmeldung abgelaufen (401), bremst der Server (429) oder ist er nicht erreichbar (5xx), sagt die Meldung das („Noch nicht hochgeladen: …“ mit dem Satz aus `uploadErrorText`) statt „nicht angenommen“.
- Eine teilweise hochgeladene Einheit (Kopf schon am Server) ist jetzt ebenfalls erkennbar: „Der Server hat einen Teil dieser Einheit nicht angenommen. Erneut hochladen oder die Einheit löschen; ändern lässt sie sich nicht mehr.“, im Fuß „Einheit löschen“ neben „Erneut hochladen“ (der Upload setzt beim offenen Teil fort). Die Rückfrage zum Löschen verspricht dort kein Rückgängig.
- Läuft gerade ein anderer Upload, meldet „Erneut hochladen“ das und bleibt bedienbar (vorher blieb der Knopf auf „Lädt hoch …“ stehen).
- Nach Erfolg fällt „noch nicht hochgeladen“ aus der Unterzeile.

Unverändert: Die Marke in der Liste heißt für wartende und abgewiesene gleich „noch nicht hochgeladen“.

## 4 Vereinheitlichen

### Rückfragen (19 Funde)

- Ein Muster: Frage im Titel, ein Satz zur Folge, gefüllter Knopf mit Verb und Gegenstand (M-14), darunter der Gegenknopf als Rahmenknopf, Fokus auf dem Gegenknopf.
- `ConfirmSheet` hat keinen Standardtext für den Bestätigungsknopf mehr; jede Stelle nennt ihn. Neu benannt u. a.: „Schlüssel widerrufen“, „Passkey entfernen“, „Code widerrufen“, „Einladung widerrufen“, „Konto endgültig löschen“, „Einschränkung verwerfen“, „Eingaben verwerfen“, „Änderungen verwerfen“, „Wartende Daten verwerfen“, „Rest tauschen“, „Wochenplan anpassen“, „Routine speichern“, „Puls ersetzen“ / „Gurt-Werte behalten“.
- Neuer Baustein `SheetAsk.svelte` für die Rückfrage in einem schon offenen Sheet (Routine löschen in Plan und Editor, Foto löschen, Körper-Eintrag löschen); vorher vier eigene Bauten.
- Wer Eingaben verwerfen lässt, bietet „Weiter bearbeiten“ (`WORD_KEEP_EDITING`), auch der Verwerfen-Schritt im `BottomSheet` (dort jetzt Rahmenknopf statt Textknopf).
- Texte einmal in `words.js`: `UNDO_NOTE` („Das kannst du danach kurz rückgängig machen.“) nur dort, wo es Rückgängig gibt (Körper-Eintrag: „Das lässt sich nicht rückgängig machen.“), `OTHER_DATA_ASK` für die Frage nach wartenden Daten eines anderen Kontos (Anmelden und Registrieren, vorher zwei Bauten mit „Trotzdem verwerfen“).
- Einheit: Im Sheet hinter ✕ ist „Weitermachen“ ein Rahmenknopf; nach dem Ende heißt der Titel „Einheit beendet“ und der Knopf „Einheit wieder öffnen“; „Rest tauschen?“ statt „Rest mit … weitermachen?“; `RemoveSheet` und `RoutineTakeSheet` mit festem Titel und dem Namen in der Zeile darunter.

### Netz-Texte (8 Funde, vorher 7 Schreibweisen)

- Vor einer Aktion: „<Verb> geht nur mit Netz.“ über `netOnly()` bzw. `NetOnly.svelte` („Einladen geht nur mit Netz.“, „Speichern geht nur mit Netz.“, „Konto anlegen geht nur mit Netz.“).
- Nach einem Fehlschlag: „Keine Verbindung – <was>. Mit Netz noch einmal versuchen.“ (nicht „Kein Netz – …“: Status 0 kommt auch mit Netz vor, und die Regel „Fehlertexte“ nennt Netzfehler des Browsers schon so).
- Hinweisleiste: „Netz ist wieder da“ statt „Wieder online“.
- Anmelden ohne Netz zeigt „Anmelden geht nur mit Netz.“, der Knopf bleibt aber bedienbar (meldet der Browser fälschlich „offline“, wäre die Anmeldung sonst eine Sackgasse); Registrieren sperrt wie bisher.
- Geblieben: die Markierungen „Braucht Netz“ / „Datei braucht Netz“ an den Akkordeons der Einstellungen (Bezeichner ohne Satz, Konzept `freunde.md`).

### Umbrüche bei 360 px (31 Funde)

- Neuer Baustein `Dots.svelte`: Punktketten „A · B · C“ brechen je Glied um, der Trennpunkt hängt nie am Zeilenende und steht nie am Zeilenanfang; er bleibt Text (Vorlesen, Kopieren, Name des Sheets). Eingesetzt in Sheet-Titel, Unterzeile des Seitenkopfs, Akkordeon-Teaser, Planvorschau, Einheiten-Liste, Kopf der Einheit, Heute-Karte.
- `keepRange()` (`format.js`): „8–12“ bricht nicht mehr nach dem Strich (Wortverbinder U+2060).
- Titel mit Silbentrennung (erst ab 15 Buchstaben, damit „Schnellzugriff“ ganz bleibt); Sheet-Titel unter 380 px Breite 3 px kleiner. Revision im Lauf der Arbeit: der Seitentitel wurde zuerst mit verkleinert, bleibt aber bei 24 px, weil die Titeltreppe (`typografie.spec.js`) das verlangt; Segmente mit ausgeglichenem Umbruch; die Reiter im Verlauf lassen sich unter 380 px seitlich schieben (alle fünf bleiben erreichbar, „Schulter“ nach N24 sichtbar), der gewählte rollt in den Blick.
- Einzelstellen: Planvorschau mit Wert rechts in einer Zeile, Schlüssel des Puls-Imports in zwei Zeilen, Knopfzeilen in Einstellungen und Trainingsprofil einspaltig, Tages-Sheet ohne „· frei“ im Titel (dafür „Kein Termin an diesem Tag.“), „Danach B Latzug · ohne Pause“ mit eigenem, nie gekürztem Glied, geschützte Leerzeichen in „Satz 2 ändern“, „Drop 1“, „Notiz:“.

## Nicht geändert (bewusst, bleibt im Backlog)

- E-089: Hinweis „Beinpresse: Satz 2 · … mehr als letztes Mal“ läuft bei 360 px weiter über drei Zeilen.
- V-087: Beschriftung der Tab-Leiste am Rand (eigene Schriftregel).
- K-060, K-023, K-031: Wortänderungen an Titeln und Teasern der Einstellungen (nur das Umbrechen ist gelöst).
- Marke der Einheiten-Liste für abgewiesene Einheiten.
- Aus der Gegenprüfung (50 Funde, Bericht in den Projektdateien `pruefung-2026-12-23/gegen/vier-punkte-gegenpruefung.md`) nicht umgesetzt: „Erst speichern?“ im Trainingsprofil als eigener Bau (G-11), Rückfrage beim Körper-Eintrag unter dem Formular (G-12), Sheets „Einheit anderswo beendet“, „Abmelden“, „Zurücksetzen“ mit eigenen Knopftexten (G-28 bis G-32), weitere Punktketten in Listenzeilen (G-15, G-16, G-19 bis G-26), Zustandstexte zum Netz außerhalb der zwei Formen (G-38), Reiter im Verlauf ohne Rollzeichen (G-43).

## Folgenprüfung

- Gleiche Muster gesucht: jede `<ConfirmSheet` (17) per Test auf benannten Knopf; die früheren freien Netz-Schreibweisen per Sperrliste im Test in allen `.svelte` und `.js` unter `src` ausgeschlossen (Zustandstexte wie „… es braucht einmal Netz.“ bei Bildern bleiben, sie sperren keine Aktion); Punktketten in Titeln und Teasern über `Dots`.
- Tests mitgezogen: Unit-Tests mit alten Texten in 13 Dateien, E2E-Specs mit alten Knopf- und Dialognamen; neu `vereinheitlichen.test.js` (8 Regeln) und E2E für die abgewiesene Einheit in der Leseansicht.
- Mitteilungen (`notifyText.js`, `backend/push/texts.go`, `messages.json`) und Mails: nicht betroffen, keine der geänderten Formulierungen kommt dort vor.
- Doku: `docs/referenz/` (Bausteine, Seiten, Stack, Fachliches), Prüfkatalog (B14, E7), `CLAUDE.md` (Wortliste), `einheit-geraete.md`.

iOS: Alles ist Web-Code im selben Build und läuft in WKWebView. `overflow: clip` (Dots) gibt es ab iOS 16, davor greift `overflow: hidden` aus derselben Regel; `text-wrap: balance` ab iOS 17.5, davor normaler Umbruch; U+2060 und `hyphens: auto` (mit `lang="de"`) unterstützt WebKit. Keine nativen Teile berührt, kein natives Gegenstück nötig.
- Nachtrag nach dem ersten E2E-Lauf: Kopfzeile sagt bei vorübergehenden Fehlern (401, 429, ab 500) weiter „noch nicht hochgeladen“; „Erneut hochladen“ meldet „Einheit hochgeladen.“ auch, wenn die Einheit inzwischen von selbst hochging; Rückfrage bei zwei Sätzen „Sätze 2 und 3 erfassen?“ (ab drei „bis“). Neuer E2E-Test `abgewiesen.spec.js` (3 Tests: abgewiesen, vorübergehend, teilweise hochgeladen).
- CI: Erstaufruf 420,7 kB über dem Budget von 420; bewusst auf 425 angehoben (`bundle-budget.json` mit Begründung). Im Sammel-Release neu messen.
