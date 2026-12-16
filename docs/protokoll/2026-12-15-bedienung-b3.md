# Bedienung B3 „Verlauf und Körper“ (15. 12. 2026)

Bauauftrag B3 aus dem Bedienungskatalog: alle Einträge der Liste B3 (`bauplan-zuordnung.json`), mit den zusammengelegten Einträgen, dem Monatskalender L-W01 nach G38 A und den offenen B3-Stellen aus B0 (`unit`/`times`, `fieldCheck` in Körper und Aktivität, verzögertes Löschen W-05, „Krafttraining“ auf der Körperseite, Rückfrage der Aktivität). Gebaut im Worktree `bau-b3`, parallel zu B1 (Einheit), B2 (Start/Plan) und B4 (Einstellungen).

**Abdeckung: 42 von 43** Einträgen gebaut, davon 37 vollständig und 5 angepasst bzw. in den B3-Dateien vollständig (Rest liegt in Dateien anderer Pakete); 1 nicht gebaut (L-W04).

## Je Eintrag

| Eintrag | Stand | Was | Folgen geprüft | iOS |
| --- | --- | --- | --- | --- |
| L-V01 | gebaut | Karte „Kraft · letzte 4 Wochen“ unter „Diese Woche“ (`strengthTrend.js`, G): bester Arbeitssatz 28 Tage gegen 28 davor, höchstens 4 Zeilen, Tipp öffnet die Übung, „Alle Übungen ansehen“; gedämpft (Schulter ≥ 4, ärztliche Freigabe offen) neutrale Überschrift ohne Pfeile. Titel „Schwerster Satz“ heißt „Bester Satz“. | Erster Blick: Karte nur mit Vergleichsdaten; Gewichtsbezug M-08 kommt mit B1 (`load_ref`), bis dahin kg wie gespeichert. | gleicher Build, nichts Natives |
| L-V02 | gebaut | Leseansicht der Einheit mit allen Werten (Satzköpfe, abweichende Sätze, Ausdauer „Rad · Aufwärmen · 8 min“, Schulter „N von 10“). | edit.spec, nachtragen.spec | gleicher Build |
| L-V03 | gebaut | `?von=` → Zurück „‹ Verlauf/Start/Körper/Plan“ (`backTarget.js`, `PageHeader backText`); Speichern bleibt in der Leseansicht. | Links aus Start, Verlauf, Körper tragen `von` | gleicher Build; Wischgeste zurück unverändert |
| L-V04 | gebaut | Tipp auf Übung bzw. Ausdauer-Teil springt in die Bearbeitung an diese Stelle. | Fokus auf erstes Feld | gleicher Build |
| L-V05 | gebaut | Entwurf je Einheit (`tl-edit-draft:*`, 7 Tage, `storageInfo.js`), Kasten „Weiter bearbeiten“ / „Änderungen verwerfen“ mit Rückgängig. | Abmelden löscht Kontodaten (Präfix) | WKWebView behält localStorage |
| L-V06 | gebaut | Nachtragen: Felder leer, „Wie geplant“ je Übung, leere werden weggelassen und angesagt (G20 A), Sammelmeldung „Bitte N Sätze prüfen.“ | alte Clients: keine neuen Felder | gleicher Build |
| L-V07 | gebaut | Tag-Chips (letzter verpasster Planungstag, Heute, Gestern, anderer Tag), Routine und Zeit aus dem Plan. | radiogroup mit `use:radioGroup` | gleicher Build |
| L-V08 | gebaut | Ausdauer-Teile mit Platzhalter „geplant N“ und „wie am D.M.“ aus dem Verlauf; nach dem Hochladen die Leseansicht. | Offline: Liste mit `&nachgetragen` | gleicher Build |
| L-V09 | angepasst | Variante A: Knopfzeile „Aktivität eintragen“ · „Fotos“ direkt unter der Eingabe; der Knopf in „Sonstige Aktivitäten“ entfällt als Dublette (bleibt, solange Körperdaten gesperrt sind). Nicht gebaut: Zusammenlegen von Ring, Ziel-Kachel und Banner zu einer Ziel-Karte – hängt am Ziel-Sheet aus L-S23 (B2) und an der Kennzahlenzeile; eigener Schritt nach dem Zusammenführen. | ersterblick: Ebene-1-Knöpfe Outline | gleicher Build |
| L-V10 | angepasst | Körper: Feld leer mit Platzhalter „Gewicht“, „Eintragen“ gesperrt mit Grund darüber („Gewicht eingeben“), optionale Felder „optional“ mit „zuletzt …“ darunter. Die Schnelleingabe auf Start ist eine B2-Datei und bleibt dort. | Tests angepasst | gleicher Build |
| L-V11 | gebaut | kcal-Block nennt den wahren Grund (Profil fehlt mit „Ergänzen“ und Rückfrage „Erst speichern?“, Dauer ungültig: letzte Zahl grau „rechnet nach gültiger Eingabe“), inkl. L-T29/L-T34. | Profil-Link auf Körper und Aktivität ebenso „Ergänzen“ | gleicher Build |
| L-V12 | gebaut | „Hauptteil \| Aufwärmen“ (bzw. „Aufwärmen und Cool-down“) nur bei beiden Rollen; Aufwärmen ohne „Von Anfang bis heute“ und Bestwerte, Zeile „… zählt nicht für Bestwerte und Ziele“; Hauptteil nur kurze Teile: „Bestwerte ab 10 min · deine Teile dauern N min“. | Ziel-Herleitung nur Hauptteil | gleicher Build |
| L-V13 | gebaut | Einheiten-Liste ohne Netz aus `tl-stats` mit „Kein Netz · Stand vom …“ und „Hochgeladene Einheiten ändern und löschen geht nur mit Netz.“; Leseansicht aus dem Cache. | zustaende.spec | ohne Service Worker in der App: Build liegt lokal, gleiches Verhalten |
| L-V14 | gebaut | Aktivität: drei zuletzt genutzte Arten vorn, letzte vorgewählt mit „zuletzt“, „Anstrengung“ statt „Intensität“, „Aktivität speichern“ / „Änderungen speichern“. „Gerätewerte“ im Bearbeiten erst, wenn B1 den Puls in die Hauptzeile holt (bis dahin „Anstrengung und Puls“). Wortliste in `CLAUDE.md`: Hauptsitzung. | aktivitaet.spec | gleicher Build |
| L-V15 | gebaut | „Ziel entfernen“ im Sheet „Größe und Ziel“, Rückgängig stellt Ziel und Start der Zwischenziele wieder her; leeres Feld ebenso; Satz „Leeres Zielgewicht = kein Ziel.“ entfällt (L-T44). | Zwischenziele, goal.spec | gleicher Build |
| L-V16 | gebaut | „Neuer Messwert“: Bereich aus der Einheit (G: cm 10–200, mm 1–2000, kg 1–300, % 1–70, ohne 0–10 000), zugeklappt „Erlaubter Bereich: …“, öffnet sich bei einem Fehler. | messwerte.spec | gleicher Build |
| L-V18 | gebaut | Schulter-Vorbereitung zählt nur, wenn `prep_done` sie nennt; ältere Einheiten ohne Angabe mit „(angenommen)“. | energy.test, kalorien.spec | Health-Export übernimmt `prep_done` |
| L-V19 | angepasst | Körper: Prüfen beim Verlassen, Fehlertext mit Feldname und Bereich („Körpergewicht 30–250 kg“), Knopfregel nach G08 C; Bearbeiten/Nachtragen: erster Fehler fokussiert, Zahlen nur aus gültigen Werten. Einheit (L-E04, Satzgewicht) ist B1. | koerper.spec, messwerte.spec | gleicher Build |
| L-V20 | gebaut | Datums-Chip „Mi., 1.1.2031“ (Jahr nur bei anderem Jahr), Zukunft rot mit Grund über dem gesperrten Knopf. | — | `input type=date` in WKWebView wie Safari |
| L-V21 | angepasst | `unit`/`times` in Soll-Sätzen (`weekSentence`), Listen-kcal (`summaryParts`), Satzzeilen (`formatSet`), Bearbeiten, Kalender, Bestwerte. Die Stellen aus L-S21 und L-Z14 auf Start und im Plan sind B2-Dateien. | stats/metrics/edit-Tests auf geschützte Leerzeichen | gleicher Build |
| L-V22 | gebaut | Vorlesenamen beginnen mit dem sichtbaren Text (Satzknöpfe, Zeilen der Leseansicht, Kalendertage „3.12., Do.: …“, Kraft-Karte). | ui.spec | VoiceOver liest dieselben Namen |
| L-V23 | gebaut | Plätze „Vorher“/„Nachher“, nichts vorgewählt, erneuter Tipp hebt auf, ältere links; Hinweis nur bei weniger als zwei. | fotos.spec | gleicher Build |
| L-V24 | gebaut | Leere Segmente: ein Satz, Outline „Einheit starten“ (`/?starten`, L-S08 aus B2), inkl. L-T76/L-T77. | Abhängigkeit: B2 öffnet das Start-Sheet bei `?starten` | gleicher Build |
| L-V26 | gebaut | „Diese Einheit gibt es nicht (mehr).“ bzw. „… wurde gelöscht.“ mit Link „Zu deinen Einheiten“. | — | gleicher Build |
| L-V27 | gebaut | Läuft eine Einheit: „Deine erste Einheit läuft gerade.“ und „Einheit fortsetzen“. | — | gleicher Build |
| L-T21 | gebaut | Aktivitäten-Erklärung mit Einträgen hinter einem Info-Knopf, leer sichtbar. | — | gleicher Build |
| L-T24 | gebaut | Taille-Anleitung als Info am Feld „Taille“ („So misst du die Taille“), Eiweiß-Grenze entfällt (Dublette zu „Wie wird gerechnet?“, damit auch „Krafttraining“ auf der Körperseite), „Ergänzen“ zum Profil. | — | gleicher Build |
| L-T25 | gebaut | „Ein leeres Feld entfernt diesen Wert.“ bleibt (keine Änderung nötig). | — | — |
| L-T26 | gebaut | „Noch offen …“ entfällt (steht in den Kacheln), WHO-Satz als Info „Warum N min?“. | — | gleicher Build |
| L-T27 | gebaut | Info „So liest du die Tabelle“, Legende „Pokal: aktueller Bestwert“, Spalten „Meiste Wdh / Zuerst am“, nur trainierte Übungen in der Auswahl. | — | gleicher Build |
| L-T28 | gebaut | Info „Wie zählen Bestwerte?“. | — | gleicher Build |
| L-T36 | gebaut | Aufnahme-Tipp im Sheet „Foto speichern“, Leerzustand „Vergleichen geht ab zwei Fotos.“, Kasten „Nur für dich sichtbar.“, „Nie in Mitteilungen, CSV oder Apple Health.“ unter „Wie werden Fotos gespeichert?“. Aus L-T80 nur der Teil der Seite; der Einrichten-Satz bleibt. | photos.test, consentText.test | gleicher Build |
| L-T45 | gebaut | „Die Einheit mit allen Sätzen und Ausdauer-Einträgen wird gelöscht.“ mit Rückgängig danach. | — | gleicher Build |
| L-T79 | gebaut | „Ab zwei Einträgen erscheint hier der Gewichtsverlauf.“ | — | — |
| L-T81 | angepasst | Körper: Kennzahlen mit eigenem Info-Knopf (BMI, Taille/Größe) und Taille-Anleitung nur einmal; die übrigen Punkte (Kurzbefehl, Kalorienquellen in „Über die App“, Sprechtest, JSON, Plan-Check) liegen in B2/B4-Dateien. | — | gleicher Build |
| L-W01 | gebaut | „Liste \| Kalender“ im Segment „Einheiten“ (G38 A), Wahl je Gerät (`tl-list-view`, `DEVICE_KEYS`), Monatszeile, Tipp öffnet bzw. „Keine Einheit · Nachtragen“. Filter nach Routine (GP-30) nicht gebaut. | storageInfo.test | gleicher Build |
| L-W02 | gebaut | „Letzte Bestwerte“ im Sheet „Meilensteine“, höchstens 5, „Alle Bestwerte“ nach Monat, gedämpft leer, Meiden ohne Gold. | — | gleicher Build |
| L-W03 | gebaut | Variante A: letztes Foto derselben Ansicht im Sheet „Foto speichern“, „Übereinanderlegen“ mit Deckkraft, „Anderes Foto wählen“ (Datum bleibt); nur auf dem Gerät entschlüsselt, Grenze von 8 großen Bildern bleibt. | — | Kamera-Variante B erst in der iOS-Phase |
| L-W04 | nicht gebaut | Erinnerung zum Wiegen braucht eine Migration (`users.weigh_remind`), Export-Allowlist, Push-Planung in Go, lokale Mitteilungen und einen Schalter auf der Einstellungsseite (B4-Datei). Das kreuzt Backend und B4; als eigener Schritt nach dem Zusammenführen (Backlog). | — | lokale Mitteilung in der App nötig |
| L-W05 | gebaut | Löschen mit Rückgängig für Einheiten und Aktivitäten (`deleteWait.js`): erst nach 5 s am Server, liegengebliebene beim Start bzw. „online“; teilweise hochgeladene Einheit sofort ohne Rückgängig. Fotos löschen weiter sofort. | Listen in Start, Verlauf, Körper filtern | gleicher Build |
| L-X02 | gebaut | „Der geholte Puls verschwindet aus dieser Einheit. Selbst eingetragene Werte bleiben, und du kannst den Puls neu holen.“ | — | gleicher Build |
| L-X03 | gebaut | Leerzustand „Foto hinzufügen“. | fotos.spec | gleicher Build |
| L-X04 | gebaut | Anstrengung „etwa wie sonst“ / „mehr als sonst ↑“ / „weniger als sonst ↓“ (±15 %, G), kcal-Teaser „≈ N kcal diese Woche“, Bereich aufgeklappt. | — | gleicher Build |

## Offene B0-Stellen für B3

- `unit`/`times` in stats, Verlauf und Bearbeiten: gebaut (L-V21).
- `fieldCheck` in Körper und Aktivität: Körper nach der Regel (Feldname und Bereich, Prüfen beim Verlassen, Mischregel C); Aktivität behält `validateActivity` mit Sammelmeldung (mehrere Felder, Knopf tippbar = Regel C).
- W-05 verzögertes Löschen: gebaut.
- „Krafttraining“ auf der Körperseite: entfällt mit der Eiweiß-Dublette (L-T24).
- Aktivität: Rückfrage beim Verlassen „… verwerfen?“ mit „Weiter bearbeiten“.

## Gemeinsame Dateien (klein gehalten)

`net.svelte.js` (Startwert beim Laden statt Schreiben beim ersten Lesen: behebt `state_unsafe_mutation`, B0-Fehler), `exercises.js` (`formatSet` mit geschützten Leerzeichen), `routes/+page.svelte` (Start: `showHandoff`, gelöschte ausgeblendet, `von=start`), `PageHeader.svelte` (`backText`), `today.js` (`entryHref(e, von)`), `stats.js`, `metrics.js`, `+layout.svelte` (`resumeDeletes`/`runDueDeletes`), `toast.svelte.js` (`showHandoff`), `account.js` (`DEVICE_KEYS` + `tl-list-view`), `storageInfo.js`.

## Abhängigkeiten beim Zusammenführen

- B2: Start öffnet das Start-Sheet (L-S08) bei `/?starten` (Leerzustände im Verlauf verlinken dorthin).
- B1: M-08 (`load_ref`) für den Gewichtsbezug in Kraft-Karte und Bestwerten; „Gerätewerte“ im Bearbeiten, wenn der Puls in die Hauptzeile wandert.

## Prüfungen

- `npm run lint`: sauber. `npm run check`: 0 Fehler, 0 Warnungen. `npm run build`: ok.
- `npm run test:unit`: 1447 bestanden, 1 Fehler (`planSync`, schon vor B0 rot, nicht Teil von B3).
- E2E Chromium, ganze Suite: 707 von 720 im ersten Lauf; die 13 Fehler waren veraltete Erwartungen (angepasst und einzeln grün nachgeprüft), dazu zwei Fälle, die nur unter Last schwanken (`fotos.spec` „Offline aufnehmen …“ zählt einen dritten Upload-Versuch, `jahr.spec` Zahl-Pop mit 50-ms-Fenster; einzeln und dreifach wiederholt grün) und `push.spec` „Aktivieren …“ (Ursprung 4173 fest im Test, lokaler Port 4331; in der CI kein Fehler).
- Gefunden und behoben beim Prüfen: ein behobener Feldfehler im Körper-Formular verschwand erst beim Verlassen des Felds; der Knopf darunter rückte zwischen Drücken und Loslassen weg und der Tipp ging ins Leere. Jetzt verschwindet er schon beim Tippen (`recheck`).
- WebKit läuft nur in der CI.
- Bilder „nachher“ (390/360 px, hell/dunkel): `/home/user/bundle/bau/b3/nachher-*.png` (Bearbeiten, Verlauf, Einheiten, Kalender, Körper, Aktivität, Nachtragen, Fotos).
