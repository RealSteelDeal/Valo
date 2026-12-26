# Laufende Einheit auf mehreren Geräten

Stand 14. 12. 2026, gebaut. Anlass: Lukas hat eine Einheit am iPad gestartet und wollte am iPhone weiter eintragen; das iPhone sah sie nicht.

## 1 Ursache

Die laufende Einheit lag nur im Speicher des Geräts (`tl-live` im localStorage, `web/src/lib/live.svelte.js`). An den Server ging sie erst beim Speichern über die Outbox. Ein zweites Gerät konnte sie deshalb nicht kennen. Das ist keine Grenze einer Web-App, sondern eine Folge von „offline zuerst“.

## 2 Entscheidung

Lukas, 14. 12. 2026, Karte „Wie soll eine laufende Einheit zwischen iPad und iPhone wechseln?“: **„Fließend mitnehmen“** (Empfehlung). Jedes Gerät holt beim Öffnen den neuesten Stand und trägt einfach weiter ein. Nur wenn beide ohne Netz dieselbe Stelle geändert haben, fragt die App, welcher Stand gilt. Verworfen: „Übergabe per Knopf“ (ein Tipp mehr im Studio) und „Gleichzeitig live auf beiden“ (Echtzeit, mehr Fehlerquellen bei schlechtem Empfang).

## 3 Wie es funktioniert

- **Offline zuerst bleibt:** Die Einheit lebt weiter in `tl-live`. Jede Änderung (`persist`) geht 1,5 s nach dem letzten Tipp zusätzlich an den Server (G), beim Wechsel in den Hintergrund sofort.
- **Server:** Collection `live_sessions`, ein Datensatz je Konto, ohne API-Regeln. Nur über `backend/live`: `GET /api/live`, `PUT /api/live` mit `base` (zuletzt bekannter Zähler `rev`; passt er nicht, 409 `live_conflict` mit dem Stand am Server), `POST /api/live/end` (gespeichert oder verworfen; die Kennung kommt nach `ended`, höchstens 20). Eine beendete Einheit nimmt der Server nie wieder an (409 `live_ended`).
- **Holen:** beim App-Start, Anmelden, „online“, im Vordergrund und alle 15 s, solange eine Einheit läuft und die App sichtbar ist (G). Ein Gerät ohne eigene Einheit übernimmt die laufende des anderen; Start zeigt dann wie gewohnt „Einheit fortsetzen“.
- **Zusammenführen** (`mergeLive`, `planSync` in `liveMerge.js`): gegen den letzten gemeinsamen Stand (`tl-live-sync.base`), je oberstem Schlüssel und bei Sätzen, Aufwärmsätzen, Eingaben, Häkchen, Timern, Weglassen, Tauschen und Abschluss je Übung bzw. Feld. Hat nur ein Gerät eine Stelle geändert, gilt dessen Änderung. Schritt, Pause, Uhr und Timer sind flüchtig: bei Streit gewinnt still der neuere Stand (G). Bei allem anderen fragt das Sheet „Auf zwei Geräten geändert“ (Hauptaktion: Stand des anderen Geräts, Alternative: Stand von diesem Gerät; nur die strittigen Stellen hängen an der Wahl).
- **Ende:** Speichern oder Verwerfen meldet das Ende (mit dem zuletzt bekannten `rev` des Geräts; war er älter als der am Server, weil das andere Gerät inzwischen weiter eingetragen hat, merkt der Server die Kennung in `stale`, und das andere Gerät fragt statt still zu verwerfen). Ein Gerät, das die Einheit noch hat, entfernt sie still, wenn es seither nichts eingetragen hat (Flüchtiges zählt nicht). Steht es gerade auf der Einheit-Seite, sagt ein Sheet „Einheit schon gespeichert“ mit „Zum Start“. Hat es seither etwas eingetragen, fragt es: „Einheit hier verwerfen“ oder „Als zweite Einheit behalten“ (neue Kennung; sie enthält auch die dort schon gespeicherten Sätze, das sagt der Text).
- **Übernehmen** nur, wenn hier seit dem letzten Abgleich nichts eingetragen wurde (auch nichts Ungemeldetes, etwa ein Feld mit Fokus), sonst zusammenführen. Eine Einheit, die älter als 24 h ist, übernimmt ein Gerät nicht still (G); hier beendete Einheiten (`gone`, die letzten 20) nie wieder.
- **Pulsgurt:** `hr` ist gerätegebunden, geht nie an den Server und bleibt beim Zusammenführen auf jedem Gerät, wie es ist. Endet die Einheit anderswo bzw. wird sie ersetzt, stoppt das Gerät die eigene Aufzeichnung und storniert die Mitteilungen der Einheit (wie beim Verwerfen).
- **Zwei verschiedene Einheiten** (eine ohne Netz begonnen, während eine andere lief): Sheet „Zwei Einheiten laufen“ nennt beide Einheiten mit Name und Sätzen (seit der Prüfung 23. 12. 2026, E-006; vorher „Die andere fortsetzen“ bzw. „Diese hier behalten“, „die andere“ war doppeldeutig): Hauptaktion „Einheit von diesem Gerät fortsetzen“ (lädt sofort hoch, die andere endet am Server; seit 24. 12. 2026 vorn, Entscheidung Lukas: das Gerät in der Hand verwirft nichts), darunter „Einheit vom iPad fortsetzen“ (die hier endet).
- **Schließen ohne Wahl** stellt die Frage bis zum nächsten Vordergrund zurück; bis dahin geht nichts verloren, weil das Gerät nicht hochlädt.
- **Geräteart** (`deviceLabel`: iPad, iPhone, Android-Handy/-Tablet, Computer, aus dem User-Agent; iPadOS meldet sich als Mac mit Touch) steht nur für die Texte am Datensatz, keine Gerätekennung.
- **Verlorene Antwort:** Jeder Schreibvorgang trägt eine Zufallskennung `wid`; kam er an, nur die Antwort nicht, erkennt das Gerät ihn beim nächsten Holen.

## 4 Datenschutz und Regeln

- Fassung 14 der Datenschutzerklärung (Änderungsliste, Kategorie „Trainings“, Abschnitt „Verschlüsselung“): Stand unverschlüsselt wie gespeicherte Einheiten, Geräteart, die letzten 20 Kennungen, Export, Löschen mit dem Konto. Die Einwilligung a1 deckt „Einheiten, Sätze“ schon ab, sie ändert sich nicht.
- Ohne Einwilligung A (Konten ab dem Stichtag) und unter einem anderen Konto als `tl-owner` geht nichts hoch (`uploadsHeld`, wie die Outbox); der Server prüft A selbst.
- `live_sessions` steht im Export (`sid`, `rev`, `state`, `ended`, `device`, Zeitpunkte; ohne `wid`) und wird mit dem Konto gelöscht (Kaskade).
- `tl-live-sync` ist Kontodaten (nicht in `DEVICE_KEYS`), Eintrag in `storageInfo.js`.
- Der Stand enthält nichts aus dem Trainingsprofil: Meiden-/Klären-Markierungen rechnet die Einheit beim Anzeigen, sie liegen nicht in `tl-live`. Kommt einmal Stufe 2 der Verschlüsselung (Einheiten), muss `state` mit.

## 5 Grenzen (G)

- Gegenprüfung (unabhängig, 14. 12. 2026): 13 Befunde; behoben: Schleife bei „Diese hier behalten“, Ende auf altem Stand (`stale`), Kennung älterer Einheiten erst nach dem Speichern, Pulsgurt und Mitteilungen beim Wechsel, Übernehmen trotz ungemeldeter Eingabe, Text „zweite Einheit“, Kontowechsel, wieder übernommene eigene Einheit (`gone`), liegengebliebene Einheiten (24 h), zwei Sheets mit einem Halter, Server-Texte, zu großer Stand (`blocked`), Doku. Nachgezogen nach der CI (WebKit brach beim Neuladen eine laufende Anfrage ab): Beim Wechsel in den Hintergrund lädt die App den Stand direkt (ohne vorheriges Holen) mit `keepalive` hoch, solange er unter 60 KB bleibt; größere Stände holt der nächste Vordergrund nach. Offen gelassen: zwei Tabs auf einem Gerät (Altproblem), Rückfrage zur neuen Fassung wartet wie bisher, solange eine Einheit läuft.
- Pulsgurt: Die Aufzeichnung läuft auf dem Gerät, das sie gestartet hat. Wird die Einheit auf einem anderen Gerät gespeichert, fehlt der Gurt-Puls (der Puls-Import aus Apple Health ordnet ihn später zu, wenn er dort liegt).
- Speichern beide Geräte dieselbe Einheit ohne Netz, steht sie einmal im Verlauf (Revision Lukas 24. 12. 2026; vorher zwei Einheiten, eine zum Löschen): `client_id` ist die Kennung der laufenden Einheit (`sid`). Das Gerät, das zuerst hochlädt, legt sie an; das zweite findet sie am Server vor und vergleicht Sätze und Ausdauer-Teile (`compareServer` in `outbox.js`; `sent` am Outbox-Eintrag unterscheidet die eigene, halb hochgeladene Einheit von der des anderen Geräts). Steht dort dasselbe, entfällt sein Eintrag. Weicht seine Fassung ab, lädt es sie unter einer neuen Kennung als zweite Einheit hoch („Bei Abweichung beide behalten“); eine lässt sich im Verlauf löschen. Steht am Server erst ein Teil und ist die Einheit jünger als 2 Minuten, wartet es (das andere Gerät lädt noch hoch). Grenzen: Notiz, Schulterwert und Puls zählen beim Vergleich nicht; ein Gerät mit älterem App-Stand vergibt weiter eine eigene Kennung (dann zwei Einheiten); laden beide in denselben Sekunden hoch, während dem zweiten die Antwort auf sein eigenes Anlegen fehlte, können Sätze doppelt entstehen.
- Zeiten laufen über Zeitstempel der Geräte; weichen deren Uhren ab, springt die Uhr beim Wechsel um diese Differenz.
- Höchstens 1200 Schreibvorgänge je Konto und Stunde, Stand bis 380 000 Byte.

## 6 iOS

iOS: gleicher Build in WKWebView, nur `fetch` über `pb.send`; kein natives Gegenstück nötig. Die iPhone-App holt im Vordergrund und beim Start wie die Web-App. Ein Wechsel zwischen iPhone-App und Web-App am iPad funktioniert ebenso (gleiches Konto, gleicher Server), aber erst mit einem TestFlight-Build ab diesem Stand: die alte iPhone-App gleicht nicht ab (ihre Einheit sieht das iPad nicht, eine vom iPad sieht sie nicht). Mitteilungen (Pausen-Ende) bleiben je Gerät geplant wie bisher.
