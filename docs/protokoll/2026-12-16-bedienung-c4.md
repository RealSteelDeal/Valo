# Bedienung C4 „Verlauf, Bearbeiten, Einstellungen“ (16. 12. 2026)

Auftrag: zweite Bau-Runde, Paket C4 (`BAUAUFTRAG-C.md`, Grundregeln aus `BAUAUFTRAG.md`), Einträge aus dem Bericht der Bedienungsprüfung (`data.json`) und die Reste aus B3/B4 (`BACKLOG.md`, „Bedienung, Reste nach dem Zusammenführen“). Zuerst L-E24 (Übung in einer gespeicherten Einheit tauschen) und L-E05 (alte Einträge prüfen), beide ohne Datenmigration an den Daten des Nutzers.

## Abdeckung

**Abdeckung 9 von 11:** 9 gebaut bzw. angepasst, 2 nicht gebaut mit Grund (L-Z05 Rest, L-N03 Rest).

## Einträge

| Eintrag | Ergebnis | Änderung | Folgenprüfung |
| --- | --- | --- | --- |
| L-E24 Satz ändern beim Bearbeiten, Übung tauschen | gebaut | Bearbeiten einer gespeicherten bzw. wartenden Einheit: Sätze als Kacheln („Satz 1 · 60 kg × 12“), Tipp öffnet das Sheet „Satz n ändern“ (`SetDetailSheet.svelte`: Gewicht mit Bezug „Gewicht (kg mit Stange)“, Wdh bzw. Sekunden als Stepper, Satzart, „Bis Muskelversagen“, Reserve, „Satz löschen“; Fehler im Sheet, das Sheet bleibt offen). „+ Satz“ legt an und öffnet das Sheet. Je Übung „Tauschen“ (Picker `mode="replace"`, „Statt …“): Sätze bleiben, Name und Bezug wechseln („Gewicht mit Stange“ unter dem Namen); gibt es die neue Übung schon in der Einheit, hängen die Sätze dort an. Satz und Ausdauer-Teil löschen und Tauschen mit Rückgängig (5 s, Uhrzeit). Nachtragen behält die Eingabefelder. Gespeichert wird wie bisher über `edit.js` (`buildChanges`: neues Feld `exercise` im PATCH des Satzes bzw. Outbox-Eintrag), keine Migration | `set_no` bleibt je Übung fortlaufend (Zusammenlegen nummeriert neu), Item-IDs unberührt; `set_logs.updateRule` erlaubt `exercise` seit `1796140900`; `edit.spec` (Tauschen, Zusammenlegen mit Rückgängig, ungültige Werte im Sheet und in Altdaten), `edit.test` |
| L-E05 Alte Einträge prüfen | gebaut | Sheet „Alte Einträge prüfen“ (`LoadRefReview.svelte`, `loadRefReview.js`) je Übung mit Bezug „je Hantel“ bzw. „mit Stange“, für Tage vor dem 17.12.: je Tag „32 kg · 30 kg (3 Sätze)“ mit Wahl „stimmt (je Hantel)“ / „war gesamt, halbieren“ bzw. „stimmt (mit Stange)“ / „ohne Stange, + 20 kg“ (Leergewicht aus „Scheiben und Gewichte“), „Einheit öffnen“, Hauptaktion „n Tage korrigieren“ bzw. „Alles stimmt“; korrigiert über den Bearbeiten-Weg (Server: Batch, wartend: Outbox) mit Rückgängig. Einstieg: Verlauf ▸ Übungen („Gewichte von vor dem 17.12.: Alte Einträge prüfen“) und Einstellungen ▸ „Scheiben und Gewichte“ (Markierung, Liste der Übungen). „Geprüft“ je Übung in `tl-loadref-checked` (Kontodaten, `storageInfo`) | keine Datenmigration; nur mit Netz für Server-Tage (`netOnly`); `altdaten.spec`, `loadRefReview.test` |
| „Gerätewerte“ im Bearbeiten (Rest B3/L-V14) | gebaut | Ausdauer-Teil: Ø Puls in der Hauptzeile neben den Minuten, Disclosure „Gerätewerte“ (statt „Anstrengung und Puls“) nur mit Gerätefeldern; Art als ganze Zeile, Gerät und × am Ende | `nachtragen.spec`, `edit.spec` |
| M-08 Gewichtsbezug im GearSheet (Rest B4) | gebaut | `GearSheet.svelte`: Satz zum Bezug („Das Gewicht gilt je Hantel („kg je Hantel“).“), „Kleinster Gewichtsschritt (kg je Hantel)“, Kurzfassung und Chips mit Einheit; `gearLine`/`gearSummary` mit `unit`, `setLoadStep(key, kg, def)` mit dem Vorgabeschritt der Übung | `gearSetup.test`, `studio-settings.spec` |
| L-W04 Erinnerung zum Wiegen | gebaut | Migration `1798819501_user_weigh_remind.js` (`users.weigh_remind` JSON { on, days, time }, eigenes Feld wie `remind_lead`), Export-Allowlist; Go `push/weigh.go` (`ParseWeigh`, `Due`, `weigh` in `RunScheduled`, ref `weigh|Datum`, einmal je Tag), Text „⚖️ Kurz auf die Waage?“ / „Eintragen dauert ein paar Sekunden.“ in `texts.go`, `notifyText.js` und `messages.json`, öffnet `/koerper?wiegen` (Formular für heute, Gewichtsfeld im Fokus). Web: userField `weighRemind.js` (Seiteneffekt-Import im Layout, `tl-weigh_remind` in `storageInfo`), in Einstellungen ▸ Mitteilungen Schalter „Ans Wiegen erinnern“ (Vorgabe aus), darunter Tage Mo–So (Vorgabe Mo · Mi · Fr, (G)) und Uhrzeit (7:00). iPhone-App: `localNotify.js` plant 14 Tage voraus und lässt Tage mit Eintrag aus | Einzelfragen G39: Variante A (feste Tage), kein Merker (B); der Server liest keine Körperdaten (`weigh.go` in allen `TestPushIgnores*`), Text ohne Zahl (`TestWeighReminder`, `weighRemind.test`); `TestExportAllowlistMatchesSchema` grün; `push.spec` |
| L-V09 Rest: Ziel-Karte | gebaut | Körper: Eingabe zuerst, Knopfzeile Aktivität/Fotos, dann eine Ziel-Karte (Titel „Ziel 76 kg“, Textknopf „Ändern“ mit Stift → „Größe und Ziel“, Ring mit „Nächstes Zwischenziel 80 kg · noch 1,6 kg · ca. 2 Wochen“, Erfolgsmoment als grüne Zeile oben in der Karte, „Geschafft: 82 kg“), Kennzahlenzeile nur „Ø 7 Tage“ und „30 Tage“ (ohne Ziel zusätzlich „Ziel festlegen“) | keine Zahl doppelt (Ø 7 Tage nur in der Kachel, letztes Gewicht nur in der Eingabe); `koerper.spec`, `zwischenziele.spec`, `ersterblick.spec`, `bausteine.test` |
| L-W01 Rest: Filter nach Routine (GP-30) | gebaut | Verlauf ▸ Einheiten: ab zwei Routinen unter „Liste | Kalender“ der Filterknopf „Alle Routinen“; Sheet „Routine wählen“ (Radio-Chips, inkl. „Ohne Routine“), danach heißt der Knopf wie die Wahl, darunter „Zuletzt: Do., 3.12.“; gilt für Liste und Kalender, je Gerät (`tl-list-routine`, `DEVICE_KEYS`, `storageInfo`) | Aktivitäten nur unter „Alle Routinen“; gemerkte Routine ohne Einheiten gilt als alle; `routinenfilter.spec`, `monthCalendar.test` |
| Fotos löschen mit Rückgängig (Rest B3/L-W05) | gebaut | Fotos: Rückfrage bleibt („Danach kannst du es noch kurz rückgängig machen.“), das Foto verschwindet sofort, „Foto gelöscht.“ mit Rückgängig; am Server samt Datei und Gegenstück erst nach 5 s (`scheduleDelete('photo')`, `removeServerPhotoById`), liegengebliebene beim nächsten Start bzw. „online“; wartende Fotos kommen beim Rückgängig mit Bild zurück in die Warteschlange; das Umladen lässt ein gerade gelöschtes Foto aus (`holdPhoto`) | `fotos.spec`, `fotos-vault.spec`, `deleteWait.test` |
| L-T80 Rest (in L-T36) | gebaut | Satz über dem Raster „Bis du die Verschlüsselung einrichtest, bleiben Fotos nur auf diesem Gerät.“ mit Textknopf „Verschlüsselung einrichten“ in eigener Zeile; Leerzustand mit dem Aufnahme-Tipp statt „Vergleichen geht ab zwei Fotos.“ (der Satz erscheint ab dem ersten Foto unter dem Raster); Kasten nur „Nur für dich sichtbar.“; „Nie in Mitteilungen …“ steht nur in „Wie werden Fotos gespeichert?“ | Texte versprechen nicht mehr als gebaut (`consentText.test`, `photos.test`) |
| L-Z05 Rest | nicht gebaut | Grund: Was noch fehlt, ist der fertige iCloud-Link (`SHORTCUT_ICLOUD_URL` in `hrImport.js`, Schritt 2 zeigt dann „Kurzbefehl hinzufügen“) und das Entfernen des Kastens „Noch nicht am iPhone getestet“ – beides braucht den von Lukas am iPhone angelegten, getesteten und geteilten Kurzbefehl „Valo Puls“ (Backlog, Nutzeraufgabe). Die Statuszeile nennt das Datum des letzten Imports; „3 Einheiten“ bräuchte eine Zählung am Server (eigener Schritt) | – |
| L-N03 Rest | nicht gebaut | Grund: Selbst ändern geht nur mit Bestätigungsmail an die neue Adresse (PocketBase `requestEmailChange` verschickt sie über SMTP); SMTP-Abläufe hängen an F9. Der Weg „Änderung beim Betreiber anfragen“ (mailto, B4) bleibt | – |

## So tauschst du eine Übung in einer gespeicherten Einheit

Verlauf ▸ Einheiten ▸ Einheit antippen ▸ „Bearbeiten“ ▸ bei der Übung „Tauschen“ ▸ neue Übung wählen (z. B. „Bankdrücken (Langhantel)“) ▸ „Änderungen speichern“. Die Sätze bleiben, unter dem Namen steht der Bezug („Gewicht mit Stange“), 5 s lang „Rückgängig“. Für mehrere alte Tage einer Übung: Verlauf ▸ Übungen ▸ Übung wählen ▸ „Alte Einträge prüfen“ (von dort auch „Einheit öffnen“).

## Folgenprüfung

- **Alte Clients:** `weigh_remind` ist ein neues Kontofeld; alte Clients kennen es nicht und lassen es stehen, Go liest Fehlendes als „aus“. Tauschen ändert nur `set_logs.exercise` (additiv erlaubt), `set_no` bleibt je Übung fortlaufend; Outbox-Einträge älterer Stände werden wie bisher bearbeitet.
- **Offline zuerst:** Bearbeiten und „Alte Einträge prüfen“ schreiben wartende Einheiten in die Outbox, Server-Einheiten nur mit Netz (wie bisher). Die Wiege-Einstellung geht über `syncUserFields`, Fotos löschen über die Löschliste `tl-delete-wait`.
- **Gesundheitsdaten:** Die Wiege-Mitteilung nennt keinen Wert, kein Ziel; der Server liest dafür nur `weigh_remind`, nie Körperdaten (`push_test.go`); die App liest nur die Tage mit Eintrag aus `body_log`, nie Werte in Texte (`weighRemind.test.js`).
- **Export:** `weigh_remind` in `exportFields` (`TestExportAllowlistMatchesSchema`).
- **Speicher:** `tl-weigh_remind` (Konto), `tl-loadref-checked` (Konto), `tl-list-routine` (Gerät, `DEVICE_KEYS`) in `storageInfo.js`.
- **Wortliste:** „Gerätewerte“, „kg mit Stange“, „kg je Hantel“, „Weiter bearbeiten“, Bestätigung mit Verb und Gegenstand („Foto löschen“, „Satz löschen“), „Kein Netz“.
- **Datenschutz:** keine neue Fassung nötig (keine neuen Daten am Server außer der Einstellung der Erinnerung, keine neuen Zwecke; Mitteilungen ohne Gesundheitsangaben wie bisher).

## Querbezüge (Dateien anderer Pakete)

- `web/src/lib/loadsteps.js`: `setLoadStep(key, kg, def)` mit Vorgabeschritt (abwärtskompatibel).
- `web/src/lib/gearSetup.js`, `GearSheet.svelte` (B4): Einheit im Text.
- `web/src/routes/verlauf/+page.svelte`, `web/src/routes/einstellungen/+page.svelte`: Einstiege „Alte Einträge prüfen“, Schalter „Ans Wiegen erinnern“.
- `web/src/lib/SessionList.svelte`, `monthCalendar.js` (B3): Filter nach Routine.
- `web/src/lib/deleteWait.js` (B3): Art `photo`.
- `web/src/lib/localNotify.js`, `notifyText.js`, `backend/push/*` (B4): Wiege-Erinnerung.
- Tests: `ersterblick.spec.js`, `nachtragen.spec.js`, `koerper.spec.js`, `zwischenziele.spec.js`, `push.spec.js`, `bausteine.test.js`.

## iOS

- iOS: Bearbeiten, Satz-Sheet, Tauschen, „Alte Einträge prüfen“, Ziel-Karte, Filter und Fotos-Rückgängig sind reiner Web-Code und laufen gleich in WKWebView.
- iOS: Die Wiege-Erinnerung plant die App lokal (`localNotify.js`, ohne Web Push) und lässt sie an Tagen mit Eintrag aus; eine Änderung der Einstellung oder ein neuer Eintrag plant neu. Kein natives Gegenstück nötig.

## Prüfungen

- `go vet ./... && go test ./...` (backend): grün.
- `npm run lint`, `npm run check`, `npm run test:unit` (1506 grün), `npm run build`: grün.
- E2E (Chromium, 32 betroffene Specs, `--trace off`): 323 von 329 im ersten Lauf; fünf Tests prüften noch die alten Eingaben im Bearbeiten (Gewicht als Feld, Sheet-Titel „Satz 1 · Beinpresse“, „Gerätewerte“ ohne Gerät) und sind auf die Satz-Kacheln umgestellt (nachtragen, typografie, ui), danach 27 von 27 grün. `push.spec.js:45` scheitert nur lokal (erwartet Port 4173, wie schon in B4).
- Screenshots vorher/nachher bei 390 und 360 px, hell und dunkel: `bau/c4/` (36 nachher, 24 vorher aus B3/B4).

## Bilder

Vorher (Stand nach B3/B4) und nachher, 390 und 360 px, hell und dunkel: `/home/user/bundle/bau/c4/` (`vorher-*` aus `bau/b3` bzw. `bau/b4`; nachher: Bearbeiten, Satz-Sheet, Tauschen, Alte Einträge prüfen, Körper, Einheiten mit Filter und Sheet, Mitteilungen mit Wiegen, Fotos leer).

## Risiken

- Fotos: Wird ein Foto gelöscht, während das Umladen (Verschlüsseln) es gerade hochlädt, kann das Gegenstück entstehen, bevor das Löschen nach 5 s läuft; `removeServerPhotoById` löscht dann beide (Gegenstück über `client_id`).
- Wiege-Erinnerung per Web Push kommt auch an Tagen mit Eintrag (bewusst, kein Merker; Einzelfrage G39 B).
- Ziel-Karte: „Erreicht“ gilt am letzten Eintrag, die Zwischenziele am Ø 7 Tage (wie vorher Kachel und Ring).
