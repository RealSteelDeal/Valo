# Bedienung C1 „Einheit-Ablauf“ (16. 12. 2026)

Auftrag: zweite Bauwelle Bedienung, Paket C1 (`/home/user/bundle/BAUAUFTRAG-C.md` mit `/home/user/bundle/BAUAUFTRAG.md`), Einträge laut `bericht2/data.json`. Arbeitsbaum `bau-c1` auf `main` 96ef6b5. Die Seite `/einheit/+page.svelte` wurde gezielt erweitert. Neue Logik steht in eigenen Dateien: `liveEdit.js`, `RoutineTakeSheet.svelte` und `RemoveSheet.svelte`.

## Abdeckung

**12 von 12 Einträgen bearbeitet.** 11 sind gebaut, 1 ist teilweise gebaut (L-S05: ohne Ton außerhalb der Einheit).

## Einträge

| Eintrag | Stand | Was / Grund |
| --- | --- | --- |
| L-S06 Übungssuche über alle Arten | gebaut | Mit Suchtext sucht der `ExercisePicker` immer über alle Arten. Oben stehen die Treffer unter „Passt zum Block“, darunter „Weitere Übungen“ (`pickerSections`). Ohne Suchtext gilt die Vorauswahl der Art, als Chip „Mobilität ×“ mit „Alle Arten“ daneben. Ohne Treffer kommt zuerst „Prüfe die Schreibweise.“, darunter „… als eigene Übung anlegen“ (`noMatchText`). Das gilt überall, wo der Picker steht: Einheit, Routineneditor, Trainingsprofil, Bearbeiten, Onboarding. `/plan/uebungen` nennt im Leerzustand die Filter und bietet „Filter zurücksetzen“. |
| L-E09 Übung hinzufügen und tauschen | gebaut | Textknopf „Übung hinzufügen“ am Ende des Kraft-Blocks und in der Übersicht. Die neue Übung kommt als Schritt nach dem aktuellen, mit 3 Sätzen und 90 s Pause (G) und den Werten vom letzten Mal; dazu ein Hinweis „… hinzugefügt“ mit Rückgängig (`s.added`, MAP_KEYS). Tauschen geht auch nach Satz 1, mit der Rückfrage „Rest mit …?“: Erfasste Sätze bleiben bei der alten Übung, die neue übernimmt die offenen (`splitEntry`). Die Zeile „Neu dabei“ steht im Abschluss als „Heute anders: …“ (L-E12). |
| L-E13 Supersatz spontan | gebaut | Im Sheet „Mehr zu …“ gibt es „Mit nächster Übung im Wechsel“ und „Wechsel aufheben“. Der Wechsel gilt nur für diese Einheit (`s.pairs`, MAP_KEYS). Die Pause kommt erst nach beiden Übungen. |
| L-E11 Heute weglassen / aus Routinen | gebaut | „Heute weglassen“ geht nur, solange kein Arbeitssatz erfasst ist. Die Übung steht dann durchgestrichen mit „Doch machen“, in der Übersicht als „N weggelassen“, und Sätze x/y zählt sie nicht. Bei der Vorbereitung erscheint eine sichtbare Warnung. „Nicht mehr in meinen Routinen“ öffnet `RemoveSheet`: ersetzen oder nur entfernen, mit der Liste der Routinen; gespeichert wird nur mit Netz (M-06, Hauptaktion sonst gesperrt). Der Schalter „Auch künftig nicht vorschlagen“ schreibt „Lieber nicht“ in `coach`. Er erscheint nur mit Einwilligung B und entsperrtem Trainingsprofil und speichert nur durch diesen ausdrücklichen Tipp. Danach kommt ein Hinweis mit Rückgängig. |
| L-E12 In die Routine übernehmen | gebaut | Der Abschluss zeigt „Heute anders: …“ mit „In die Routine übernehmen“. Ohne Netz ist der Knopf gesperrt, mit dem Satz „Routinen ändern geht nur mit Netz. Später unter Verlauf in der Einheit.“ Die Leseansicht `/einheiten/bearbeiten` zeigt „Anders als die Routine: …“ mit beiden Wegen. `RoutineTakeSheet` zeigt die Vorschau mit Markierungen und kann „Als neue Routine speichern“ mit dem Namen „<Routine> (Kopie)“. Mit −15/+15 s geänderte Pausen werden übernommen (`s.restSel`, `plan_trace.rest`). |
| L-E39 Heute zuhause | gebaut | Das Tausch-Sheet hat oben den Schalter „Heute ohne Studio“ (`s.home`). Er gilt bis zum Ende der Einheit, Vorschläge und Suche zeigen dann nur Übungen mit Ausrüstung für daheim (`homeAvailable`). Das Profil bleibt unverändert. |
| L-E21 Zweites Gerät | gebaut | Unter „Einheit fortsetzen“ steht „Zuletzt am iPhone · 16:03 · 2 Sätze“. Ist der Stand älter als 2 min (G), kommt dazu „Am iPhone ist vielleicht mehr eingetragen.“ `POST /api/live/end` nimmt `device`, `saved` und `at` mit (Migration `1798819201_live_last_end.js`). Das Sheet sagt „Auf deinem iPhone um 16:41 gespeichert.“ bzw. „Einheit schon verworfen“. |
| L-S05 Leiste „Einheit läuft“ | teilweise | Die Leiste steht über der Tab-Leiste auf allen Tab-Seiten außer Start, ist ein Link mit mindestens 48 px und zeigt Art, Name und die laufende Zeit. In der Pause zeigt sie „Pause 0:45“, danach „Pause vorbei · seit 0:12“ in Signalfarbe (M-02). **Nicht gebaut:** der „gleiche Ton“ beim Pausenende, solange man auf einem anderen Tab ist. Den Ton spielt nur die Seite der Einheit. Ein globaler Taktgeber im Layout wäre ein größerer Eingriff; die Mitteilung zum Pausenende (Web Push bzw. lokal) bleibt bestehen. Backlog. |
| L-S20 Hochladen ein Hinweis | gebaut | Eine Leiste „Hochladen“ ersetzt Kopfzeile und Fehlerleiste. Während eines Versuchs ist sie gesperrt mit „Lädt hoch …“. Danach steht „Noch nicht geklappt, 10:42“ mit „Erneut versuchen“, oder für 2 s „Hochgeladen“. Bei abgelaufener Anmeldung steht „Anmeldung abgelaufen … Neu anmelden“; das meldet ab, ohne die Outbox zu löschen. Reihenfolge nach M-07 über `bottomBars`: auf Start höchstens zwei Leisten. |
| L-E20 Rest | gebaut | „Gerät wechseln“ steht an einem gelaufenen Teil. Es schließt diesen Teil mit der gelaufenen Zeit ab, und der neue Teil bekommt die Restzeit („Rad für die restlichen 20 min“). Nie gelaufene Zusatzteile verschwinden beim Beenden still. Mehrere offene Teile stehen als eine Zeile „Ausdauer: nicht gemacht“ mit „Doch eintragen“. Der Sprung zurück ins Aufwärmen war schon in B1 behoben. |
| L-E25 Rest | gebaut | Der Drop-Satz klappt im Plus-Sheet auf, mit Titel „Drop-Satz nach Satz N“, vorbelegtem Gewicht und „Drop-Satz erfassen“. Damit gibt es nur noch ein Sheet. Die Notiz ohne eigenen Knopf kam schon in B1. |
| L-E32 Rest | gebaut | Die Übersicht zeigt zuerst die Schritte. Darunter steht zugeklappt „N Übungen gekürzt“ mit „auf X min, geplant ca. Y min“. Die Kopfzeile „gekürzt auf …“ kam schon in B1. |

## Folgenprüfung

- **Alte Clients:** `s.added`, `s.pairs`, `s.restSel`, `s.switched` und `s.home` sind neue Schlüssel in `tl-live`, die ersten vier stehen in MAP_KEYS. Speichert ein älterer Stand eine Einheit mit hinzugefügten Übungen, kennt er deren Items nicht, und Sätze an solchen Übungen können dabei fehlen (Risiko, siehe unten). `plan_trace` ist nur additiv erweitert (`add`, `sets`, `link`, `rest`). `POST /api/live/end` ohne `device` lässt `last_end` stehen.
- **Offline zuerst:** Alles in der Einheit läuft über `persist()`. Routinen ändern geht nur mit Netz und sagt das am Knopf (M-06). Es gibt kein Vormerken.
- **Gesundheitsdaten:** „Lieber nicht“ wird nur durch den Schalter im `RemoveSheet` gesetzt, mit Einwilligung B und entsperrtem Profil, über `coachForUpload` bzw. `userField`. Keine Migration und keine externe Anfrage mit Profildaten.
- **Datenschutz, offen:** `live_sessions.last_end` speichert die Art des Geräts, die Zeit und ob gespeichert oder verworfen wurde, bis zum nächsten Ende. Der Satz in `privacy.js` („nur die Kennungen der letzten 20 beendeten Einheiten bleiben“) stimmt damit nicht mehr ganz. **Die Fassung habe ich nicht erhöht**: Mehrere Pakete laufen parallel, und eine neue Fassung zeigt allen einmal die Änderungsmeldung. Beim Zusammenführen bitte einen Satz ergänzen und `POLICY_VERSION`/`POLICY_DATE` erhöhen. `storageInfo.js` ist angepasst.
- **Ebene 1:** Auf Start stehen höchstens zwei Leisten, die Leiste „Einheit läuft“ nicht (die Karte „Einheit fortsetzen“ reicht, keine Dublette). Die Kopfzeile „Hochgeladen“ erscheint nur nach dem Hochladen.

iOS: gleich. Der gleiche Build läuft im WKWebView; die Leisten liegen unten über der Tab-Leiste mit Safe Area. Kein natives Gegenstück nötig. Der Ton beim Pausenende auf anderen Tabs käme in der App ohnehin über die lokale Mitteilung.

## Querbezüge (fremde Dateien)

- `web/src/routes/plan/uebungen/+page.svelte` (C3): Leerzustand der Suche (L-S06).
- `web/src/lib/planupdate.js` (C3): Änderungsart `rest`.
- `web/src/routes/einheiten/bearbeiten/+page.svelte` (C4): Zeile „Anders als die Routine“ und `RoutineTakeSheet`.
- `web/src/routes/+page.svelte` (Start): `live-from` sowie die Kopfzeile „Hochgeladen“.
- `web/src/routes/+layout.svelte`: `path` an `AppBanner`.
- `web/src/lib/AppBanner.svelte`, `banner.js`, `tips.js` (Link „Zur Einheit“).
- `liveSync.svelte.js`, `liveMerge.js`, `LiveSyncSheet.svelte`, `live.svelte.js`.
- Backend: `backend/live`, `backend/account/export.go`.
- Tests: `studio.spec.js` (Übersicht `details.budget`), `cardio-flex.spec.js`, `cardio-alt.spec.js`, `geraete.spec.js`, `zustaende.spec.js`, `heute.spec.js`, `erfolge.spec.js`, `ui.spec.js` (Hilfe der Checklisten-Übung über „Mehr zu …“), `bausteine.test.js`, `zustaende.test.js`, `tests/helpers/mock-api.js` (`openPart` tippt „Doch eintragen“, `liveRoute` mit `lastEnd`).
- Überschneidung mit C2: Übungen der Checkliste haben jetzt ⋯ „Mehr zu …“ statt des Info-Knopfs (Hilfe steht im Sheet).

## Migrationen

- `backend/pb_migrations/1798819201_live_last_end.js`: neues JSON-Feld `live_sessions.last_end` (maxSize 500). `down` entfernt nur dieses Feld.

## Tests

- Neu: `tests/unit/liveEdit.test.js`, `tests/unit/banner.test.js`, `tests/e2e/einheit-c1.spec.js` (11 Fälle), `TestLastEnd` in `backend/live/live_test.go`.
- lint und check sauber; test:unit 1506/1506; build ok; go vet und go test ok.
- E2E Chromium, ganze Suite: 719 bestanden, 2 gescheitert. `disclosure.spec.js:151` ist angepasst („Doch eintragen: Ausdauer“) und danach grün. `push.spec.js:45` scheitert wegen des Ports, auch auf `main`.

## Risiken

- Ein älterer Client, der eine laufende Einheit mit hinzugefügten Übungen übernimmt und speichert, kennt `s.added` nicht. Sätze dieser Übungen können dann fehlen.
- Der Datenschutztext zu `last_end` ist noch nicht nachgezogen (siehe oben).
- Im Verlauf ohne gespeicherte Einheit steht über der Leiste „Einheit läuft“ noch der Leerzustand „Deine erste Einheit läuft gerade.“ mit „Einheit fortsetzen“ (B3). Beide führen zur Einheit, das ist eine milde Dublette. Nicht geändert, weil die Datei zu einem fremden Paket gehört; im Backlog vermerkt.
- `push.spec.js` „Aktivieren, Test senden“ erwartet fest Port 4173 und scheitert deshalb mit der lokalen Konfiguration auf Port 4311, ebenso auf `main`. Kein Fehler von C1.
- Der Test der Vorwarnung mit Ton in `studio.spec.js` ist unter Last wackelig, läuft einzeln aber grün. Er ist nicht neu.

## Screenshots

`/home/user/bundle/bau/c1/` mit `vorher-…`/`nachher-…` je Ansicht (Ende des Blocks, Mehr-Sheet, Tauschen mit Suche, Übersicht gekürzt, Verlauf mit laufender Einheit, Abschluss „Heute anders“ (nur nachher), Drop-Satz), jeweils 390/360 px, hell und dunkel.

## Gegenprüfung (16. 12. 2026, PR 183)

Funde der Gegenprüfung über C1–C4, alle behoben:

- **F1 (P1) Fotos:** Ein gelöschtes Foto kam nach 5 s zurück, weil die Seite nur die Warteliste ausblendete und ihren Serverstand nach dem Löschen nicht neu lädt. Jetzt blendet sie auch schon Gelöschtes aus (`removedIds`, `gone` in `tl-delete-wait`), samt Gegenstück aus dem Umladen. E2E in `fotos.spec.js` (Kachelzahl nach dem Löschen am Server; ohne die Korrektur rot).
- **F2 (P1) Ältere App-Stände:** Das Risiko oben („Sätze dieser Übungen können dann fehlen“) ist behoben: Hinzugefügte und nach Satz 1 getauschte Übungen stehen zusätzlich als Items mit `added: true` in der Plan-Kopie (`planWithAdded`); ein älterer Stand zeigt und speichert sie über `items`. Die App nimmt sie dort heraus (`stripAdded`) und legt `s.added` darüber, die Spur (`planTrace`) zählt sie nicht als Plan. `mergeLive` vergleicht die Plan-Kopie ohne diese Items, damit zwei Geräte, die ohne Netz je eine Übung hinzufügen, nicht gefragt werden. Beim Tausch nach Satz 1 behält das alte Item in der Plan-Kopie seine geplanten Sätze (ein älterer Stand zeigt mehr offene Sätze, verliert aber keinen).
- F3 Volumen nach Tausch im Bearbeiten mit dem Gewichtsbezug der neuen Übung; F4 Vorschau „In die Routine übernehmen“ mit Wiederholungen (`takeLine`); F5 Rückfrage „Einheit schon verworfen“ nach `saved` (`endedTitle`); F6 Umladen lässt zum Löschen vorgemerkte Fotos auch nach einem Neustart aus; F7 „Alte Einträge prüfen“: Grenze 17. 12. 0 Uhr, Text „Bis zum 16.12. …“; F8 `removeText` statt „Aus 0 Routinen entfernt“; F9 „Geplant waren 30 min.“; F10 Rückweg `von=einstellungen` → `/einstellungen#scheiben`; F11 „Sätze je Muskelgruppe“; F12 `DropForm.svelte` für Plus-Sheet und DropSheet, Feld mit `dropLabel`; F13 Doku (`plan_trace` add/sets/link/rest, Migrationen `1798819201`, `1798819501`); F14 Datenschutz Fassung 17 nennt den Ø Puls je Ausdauer-Teil.

iOS: nichts Natives; die Plan-Kopie mit den hinzugefügten Übungen hilft gerade der alten iPhone-App bis zum TestFlight-Update, wenn sie eine laufende Einheit übernimmt.
