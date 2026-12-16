# Bedienung B1 „Einheit“ (15. 12. 2026)

Auftrag: Bauauftrag Bedienung, Paket B1 (`/home/user/bundle/BAUAUFTRAG.md`, Bausteine aus B0 laut `B0-API.md`). Grundlage: Einträge der Liste B1 in `bauplan-zuordnung.json` (40 Einträge, dazu die zusammengelegten L-E28, L-E31, L-E41, L-T04, L-T07, L-T15, L-T16, L-T48, L-V17, L-Z13) und die offenen Punkte aus B0 (M-02, M-04 mit drei Zuständen, Satz-Frist 30 s, auffällige Sätze, Gewichtsbezug, `s.touched`). Eigener Branch `bau-b1`, kein Push. Gruppenentscheidungen: G01 B (ganzer Hintergrund `--primary` am Pausenende), G04 B (Bezug als Zeile über dem Gewichtsfeld), G07 A (Rückfrage-Sheet beim Fehltipp), L-E10 A („+ Satz“), G12 A („Beenden“ in der Kopfzeile), G24 nur „nicht steigern“ mit (F).

## Abdeckung

- **Einträge:** 25 von 40 gebaut bzw. angepasst (davon 7 nur teilweise, siehe Tabelle), 15 nicht gebaut (Grund unten).
- **Muster:** M-02 gebaut (Pause und Timer); M-04 gebaut (Beenden, Verwerfen bei leerer Einheit, vergessene Einheit); M-01 in der Einheit auf 30 s für Sätze bzw. bis zur nächsten Handlung; M-08 Anzeige und Schritt gebaut (Volumen, CSV, Scheibenrechner offen); M-11 `s.touched` und vergessene Einheit in der Einheit (Start-Seite B2 nutzt `/einheit?ende=letzte`); M-12 gebaut mit `set_logs.unsure`.
- **Vorher-Bilder:** nicht möglich (kein alter Build in dieser Sitzung); Nachher-Bilder 390 × 844 und 360 × 844, hell und dunkel, unter `/home/user/bundle/bau/b1/`.

## Muster

| Muster | Stand | Wo |
| --- | --- | --- |
| M-01 Rückgängig nach Uhrzeit | Einheit umgestellt | Satz-Hinweis `UNDO_SET_MS` (30 s), schließt bei der nächsten Handlung (`onTapCapture`, Capture-Phase); Nachsehen (Sheet öffnen, im Sheet tippen) und Pause stellen zählen nicht; mehrere Sätze auf einmal „Sätze 2–3 erfasst“ |
| M-02 Zustand nach Pausen-/Timer-Ende | gebaut | Pausen-Panel `data-mode` run/pre/over/done; „Los: <Übung> · Satz n“ mit „seit m:ss“; `main.signal` färbt Hintergrund und Kopfzeile `--primary`; zweiter Ton nach 30 s (`rang2`); kein Selbstsprung; Timer „Zeit um · weiter mit X · seit m:ss“ |
| M-04 Beenden-Sheet | gebaut | `ControlSheet.svelte` Ansichten menu/end/discard/forgot; „Noch offen: …“ (Schulter zuerst), „Einheit verwerfen“ rot mit 24 px Abstand; leer = kein zählender Satz und unter 10 min Ausdauer (G) |
| M-08 Gewichtsbezug | Anzeige und Schritt | `loadRef.js`, `exercises.load_ref` (additiv), Zeile über dem Gewichtsfeld, `defaultStepFor` |
| M-11 Kein zweiter Start | Einheit-Teil | `persist()` setzt `s.touched` (Sicherungen ohne Eingabe mit `touch: false`); vergessene Einheit fragt beim Öffnen |
| M-12 Auffällige Sätze | gebaut | `suspiciousSet` beim Erfassen; Kachel „prüfen“, Frage im Hinweis und im Satz-Sheet („Stimmt“), Abschluss nennt offene Prüfungen; `set_logs.unsure`, `findRecords` überspringt |

## Einträge

| Eintrag | Ergebnis | Änderung | Folgeprüfung | iOS |
| --- | --- | --- | --- | --- |
| L-E01 Ende von Pause und Timer (+ L-E28, L-E31) | gebaut | siehe M-02; letzte 10 s `--primary-soft`, Ende `--primary` vollflächig (G01 B) | `einheit-b1.spec.js` M-02, `motion-einheit`, `fortschritt`, `ui` angepasst | gleicher Build; ohne Web Push nur Ton/Mitteilung der App |
| L-E02 Ohne Netz und gesperrter Bildschirm | gebaut | „Kein Netz“ in Zeile 2 der Kopfzeile mit Blase; Pausen-Mitteilung ohne Netz in `tl-push-queue` vorgemerkt und nachgesendet; Angebot „Pausenende auch bei gesperrtem Handy melden?“ einmal je Gerät (`tl-push-offer`) | `storageInfo.js`, `DEVICE_KEYS`, E2E | iPhone-App nutzt lokale Mitteilungen, Angebot dort entbehrlich (Web Push fehlt) |
| L-E03 Puls je Cardio-Teil | teilweise | Feld „Ø Puls“ auf der Timer-Karte ab Start, bei „Zeit um“ hervorgehoben mit „Jetzt Werte vom Gerät ablesen“; offene Zeile im Abschluss nicht umgebaut | `fortschritt.spec.js` | gleich |
| L-E05 Gewichtsbezug am Feld | teilweise | Bezug als Zeile über dem Gewichtsfeld (`aria-describedby`), Feld `load_ref` mit Ableitung; Sheet „Alte Einträge prüfen“ nicht gebaut (Daten von Lukas bleiben unverändert, nur der Weg in der App wäre erlaubt) | `loadRef.test.js` | gleich |
| L-E06 Rechnungen nach Bezug | teilweise | Standardschritt je Bezug (G); Volumen ×2, Scheibenrechner „je Hantel“ und CSV-Spalte „Bezug“ nicht gebaut | `loadRef.test.js` | gleich |
| L-E07 Verdopplung nachfragen (+ L-E41) | gebaut | siehe M-12 | `records.test.js`, `einheit-b1.spec.js` M-12 | gleich |
| L-E08 Fehltipp auf späteren Satz | gebaut | Sheet „Sätze X bis Y mit … erfassen?“ mit „N Sätze erfassen“ / „Nur Satz X“ (G07 A) | `einheit-b1.spec.js` | gleich |
| L-E10 Weiteren Arbeitssatz | angepasst | „+ Satz“ (Outline, volle Breite) und Textknopf „Aufwärm-/Drop-Satz“ unter dem Raster, angelegter Satz mit ×; **Abweichung:** die Zeile erscheint erst, wenn die geplanten Sätze der Übung stehen, vorher steht „+“ in der Spalte nur für Aufwärm-/Drop-Satz – sonst rutscht im Supersatz das zweite Raster unter die Schrittleiste (Abnahme N18, `einheit-karte.spec.js`). Ein Satz mehr als geplant bleibt bei 2 Tipps | `einheit-b1.spec.js`, `ui.spec.js`, `einheit-karte.spec.js`, `cardline.test.js` | gleich |
| L-E16 Schulterwert mit Knöpfen (+ L-T16) | gebaut | `ShoulderField` als Raster 0–10 mit `radioGroup`, „Wert entfernen“ | `einfach.test.js`, E2E session/edit/nachtragen/auswertung/meilensteine/erfolge | gleich |
| L-E17 „Fertig“ immer sichtbar | gebaut | feste Leiste `.sumbar` in `SessionSummary` | E2E session | Safe Area wie andere Leisten |
| L-E19 Überzeit beim Aufwärmen | gebaut | Aufwärm-Überzeit unter 1 min zählt nicht (G); Aufwärmen/Cool-down nie Dauer-Bestwert | `cardioStats.test.js` | gleich |
| L-E20 Weiteres Gerät / Rücksprung | teilweise | kein Rücksprung zu offenem Aufwärmen (`nextOpenStep`); „Gerät wechseln“ mit Restzeit nicht gebaut | `steps.test.js` | gleich |
| L-E22 Eingetipptes sofort sichern | gebaut | Eingaben nach 400 ms Ruhe gesichert; eine noch ausstehende Eingabe beim Verlassen (`pagehide`/hidden) sofort (sonst kein Schreiben beim Verlassen, das einen Stand eines anderen Tabs überschriebe) | E2E geraete | WKWebView feuert `visibilitychange` beim Sperren |
| L-E23 Beenden sichtbar (+ L-T15) | gebaut | „Beenden“ als Outline in der Kopfzeile, Verwerfen mit Abstand (G12 A) | `ui.spec.js` Steuerung, `mock-api.js` `endTraining`/`discardTraining` | gleich |
| L-E25 Drop-Satz und Notiz | teilweise | Notiz im Sheet „Mehr zu …“, gespeichert beim Schließen mit „Notiz gespeichert · Rückgängig“, Knopf „Notiz speichern“ entfällt; Drop-Satz im selben Sheet nicht umgebaut | `cardline.test.js`, E2E einheit-karte | gleich |
| L-E26 iPad quer (+ L-V17, L-Z13) | gebaut | ab 800 px Leisten und Pausen-Panel auf Inhaltsbreite | Sichtprüfung | gleich |
| L-E29 Rückgängig nach echter Zeit | gebaut | Baustein aus B0, Satz-Frist 30 s; dazu Vorwarnung vor Pausenende standardmäßig an, erst ab 60 s Pause (Commit `fa2f934` trägt L-E29, gehört fachlich zu L-E01) | `sound.test.js`, E2E | gleich |
| L-E30 Übungsnamen | gebaut | Kartenname zeigt nur den Zusatz, wenn der Titel sein Anfang ist; Titel ab 14 Zeichen kleiner, `hyphens: auto` | E2E einheit-karte | gleich |
| L-E32 Gekürzte Einheit | teilweise | Kopfzeile „gekürzt auf X min“ (bei 360 px weicht „auf X min“); Übersicht mit Disclosure nicht umgebaut | E2E | gleich |
| L-E33 Ausdauer in Minuten | gebaut | `progress.js` ohne Kraft-Sätze in Minuten | `progress.test.js` | gleich |
| L-E34 Screenreader | gebaut | Live-Region nur Start, „noch 10 s“, Ende; Pulsgurt „128 – Puls vom Gurt“, „Gurt? – Pulsgurt verbinden“ | E2E | VoiceOver gleich |
| L-E38 Nach längerer Pause | teilweise (F) | ab 14 Tagen kein Steigern, Hinweis „Nach N Wochen Pause: erst mit <kg>“ mit „allgemeines Trainingswissen, nicht fachlich geprüft“; Rücksetzen um einen Prozentsatz ohne Quelle nicht gebaut | nur Sichtprüfung, kein eigener Test | gleich |
| L-T03 Supersatz-Hinweis (+ L-T04, L-T07, L-T48) | gebaut | Migration `1798732803_texts_supersatz.js` nur bei unverändertem Text | `supersatzText.test.js` | gleich |
| L-X01 Knopf sagt die Handlung | bleibt | in B0 umgestellt; neue Knöpfe („Einheit verwerfen“, „Trotzdem speichern“, „N Sätze erfassen“, „Stimmt“) folgen M-14 | Sichtprüfung | gleich |
| L-G01 Vergessene Einheit | gebaut | nach 3 h ohne Eingabe Sheet „Einheit von <Tag> noch offen“ mit Beenden/Fortsetzen; Ende = letzte Eingabe, im Abschluss „Ende HH:MM · Ändern“; `/einheit?ende=letzte` beendet direkt (für B2) | `einheit-b1.spec.js` M-04 | gleich |

## Nicht gebaut (Grund)

| Eintrag | Grund |
| --- | --- |
| L-E09 Übung hinzufügen / tauschen | eigener Umbau von Plan-Kopie, Outbox und Übersicht; im Zeitrahmen nicht sicher machbar |
| L-E11 Übung weglassen / aus Routinen | schreibt Routinen und `coach` (Gesundheitsangabe, Einwilligung B, Sperre); eigenes Paket mit Netz-Weg (M-06) |
| L-E12 Änderungen in die Routine übernehmen | hängt an L-E09/L-E11 |
| L-E13 Supersatz spontan bilden | hängt an L-E09 |
| L-E14 Sperrbildschirm | iOS-Phase (Live-Aktivität, nativ) |
| L-E15 Geschätzte Maximalkraft | keine geprüfte Quelle |
| L-E18 Ausdauer-Karte umbauen | größerer Umbau der Timer-Karte; nur „Ø Puls“ aus L-E03 gebaut |
| L-E21 Zweites Gerät | braucht `backend/live.go` (Gerät, Zeitpunkt) und die Start-Seite (B2) |
| L-E24 Satz ändern beim Bearbeiten | Seite `/einheiten/bearbeiten` gehört zu B3 |
| L-E27 Dehn-Halte-Timer | eigener Baustein, offen |
| L-E35 Bildnachweise-Hinweis | Picker/Trainingsprofil außerhalb der Einheit, offen |
| L-E36 Übungsbilder als Bildfolge | Medienpipeline, offen |
| L-E37 Fehlende Übungsbilder | neue Bilder nur über `media.mjs` mit Lizenzprüfung und Freigabe durch Lukas |
| L-E39 Heute zuhause | hängt am Tausch-Sheet-Umbau, offen |
| L-E40 Ausdauer mit der Uhr | berührt Datenschutztexte (M-10, neue Fassung) und B4 |

## Hinweise für den Hauptstrang

- `storageInfo.js`: `tl-push-offer` (Gerät, in `DEVICE_KEYS`), `tl-push-queue` (Kontodaten: vorgemerkte Pausen-Mitteilungen gehören zum angemeldeten Konto und werden beim Abmelden verworfen).
- `net.svelte.js`: Zustand beim Laden des Moduls statt beim ersten Lesen (B0 schrieb beim Rendern in `$state`, `state_unsafe_mutation`).
- `persist({ touch: false })` für Sicherungen ohne Eingabe (Seite verlassen, Pausen-Ton), sonst gälte eine vergessene Einheit nach dem Öffnen als frisch.
- B2 kann von Start aus `/einheit?ende=letzte` öffnen, um eine vergessene Einheit zur letzten Eingabe zu beenden.
- `liveMerge.js`: `touched` in `VOLATILE`, `more`/`added`/`pairs`/`restSel` in `MAP_KEYS`.
- Inventar-Tests anderer Pakete, die noch „Aufwärm- oder Drop-Satz“ suchen, heißen jetzt „Aufwärm-/Drop-Satz zu <Übung>“ (`plusMenu` in `mock-api.js` angepasst).
- Neue Migrationen: `1798732801_set_log_unsure.js`, `1798732802_exercise_load_ref.js`, `1798732803_texts_supersatz.js`; `export.go` führt `unsure` und `load_ref`.

iOS: alles im gleichen Build lauffähig; ohne Web Push entfällt in der iPhone-App das Mitteilungs-Angebot sinngemäß (lokale Mitteilungen), Sperrbildschirm-Bedienung (L-E14) wartet auf die iOS-Phase.
