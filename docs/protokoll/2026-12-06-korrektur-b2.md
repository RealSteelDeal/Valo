# 2026-12-06 · Korrektur B2: Befunde B16–B49 der Komplettprüfung (Teil B, Design)

Korrekturpaket aus der Komplettprüfung Teil B, Schwere „niedrig“ (B16–B49). Jeder Befund ist am aktuellen Code nachgeprüft (nach Korrektur A1, A2 und B1 auf `main`). Alle 34 trafen noch ganz oder teilweise zu und sind behoben, jeweils mit einem Test, der vorher scheiterte. Ein Teil von B19 war schon über Korrektur A2 erledigt (siehe unten). Der Abschnitt „Verworfen/gewollt“ der Prüfung bleibt unangetastet.

## Inhalt
- **B16 Rahmenknöpfe:** Die shadcn-Variante `outline` (lokale Kopie `components/ui/button/button.svelte`) hat keine eigene Fläche mehr (`bg-transparent`, Schrift `--btn-secondary-fg`), wie `.secondary`. „Nicht mehr vorschlagen“ bzw. „Nicht mehr zeigen“ im WhySheet ist ein Textknopf `.tl-textbtn`.
- **B17 Griff im Sheet:** Griff und Titelzeile in `BottomSheet.svelte` mit `shrink-0`, der Griff in `--control-border`. Bei hohem Inhalt (360 × 640) bleibt er 6 px hoch.
- **B18 Heutiger Tag im Kalender:** `li.today .dm` setzt nur Breite und Farbe des Rands. Ein geplanter, offener heutiger Tag bleibt gestrichelt.
- **B19 Datum:** Tag und Monat überall ohne führende Null und ohne Leerzeichen („6.12.“, „Do., 3.12.“, „6.12.2026“): Einheiten-Liste, Diagramme (`fmtShort`), Einheit, Auswertung, Körper, Start, Aktivität, Datenexport, Datenschutz und „Über die App“ (`fmtDate`, `appBuild`), Plan aktualisieren (`dm`), Datei des Wiederherstellungscodes, Sicherheitsseite. Das CSV behält zweistellige Werte. Der Teil `summary.js` (`shortDay`) ist **über Korrektur A2** (A46) schon erledigt.
- **B20 Geschützte Leerzeichen:** zwischen Zahl und Einheit (kg, s, Wdh, %, min, cm) bzw. in Paaren („0 = keine“, „z. B.“, „noch 3 Wochen“) in `summary.js` (Rekord-Texte), Hinweiszeile der Einheit, `bodyMore.js` (Einheiten, Bereich „0–10 000“), Körper-Einträgen, Meilensteinen, „Dein Jahr“, Auswertung (Schulter-Skala), Einstellungen, Onboarding, Trainingsprofil, Plan-Vorschau und im Titel „Sätze je Gruppe – …“. In der schmalen Meilenstein-Kachel darf „noch“ umbrechen, Zahl und Einheit bleiben zusammen.
- **B21 Wortliste:** „Mitteilungen“ statt „Benachrichtigungen“, „Wochenplan“ statt „Trainingsplan“, „Datum und Startzeit“ beim Nachtragen und bei Aktivitäten, Schulter-Skala „0 = keine, 10 = stark“, Hinweis auf den Tab „Körper“. Die schon behandelte Wortliste „Ausdauer zusammen“ ist **über Korrektur A2** (A45) erledigt.
- **B22 Pausen-Panel:** „Weiter“ trägt `.primary` und ist damit versal über `--btn-case` (kein zweites `--btn-case`).
- **B23 Steuerung:** Das Sheet nennt den Fortschritt wie die Kopfzeile (`progressText`, „8/24 Sätze“) statt „1/12 erledigt“.
- **B24 Kennzahlen:** Der Abschluss lässt „Zone 2 0 min“ weg und rundet auf ganze Minuten. Die Zusammenfassung zeigt höchstens 4 Kacheln (`summaryKpis` in `summary.js`); kommt der Puls als fünfte dazu, steht er als Zeile „Puls Ø … · max …“ darunter.
- **B25 Checkliste:** `dosedHint` (`steps.js`) entfernt die Dosis („2 × 10“, ggf. „je Seite“) vom Anfang des Übungshinweises; „je Seite“ steht dann in der Planzeile.
- **B26 Sheet „Aufwärm- oder Drop-Satz“:** Zeilen mit Untertitel ≥ `--row-min-sub` (52 px).
- **B27 Bearbeiten/Nachtragen:** leeres Gerät „Gerät wählen“ statt „–“, ohne Anstrengung die Skala „1 = sehr, sehr leicht · 10 = maximal“, gewählte Anstrengung mit Häkchen (N7), „Keine Übung erfasst.“ statt einer leeren Fläche.
- **B28 Körperprofil fehlt:** ein Satz und ein Textknopf auf Bearbeiten und Aktivität gleich („Für kcal fehlt das Körperprofil (Geschlecht, Geburtsjahr, Gewicht).“).
- **B29 Piktogramme „Gehen“/„Laufen“:** im 24er-Raster auf 20 px Höhe skaliert, so groß wie die übrigen Art-Icons.
- **B30 Klar:** Aktivitäten außerhalb über die neuen Komponenten-Tokens `--kind-outside-bg`/`--kind-outside-fg` (Studio/Puls `--muted`/`--icon`, Klar ohne Fläche wie die Krafttage). `tokens.css` neu erzeugt.
- **B31 Körper-Diagramm:** Rohwerte als eine Linie, die Mittelwert-Linie über den Punkten, Endwert mit Rand in `--card`.
- **B32 Körper leer:** Segment „Zeitraum“ erst ab zwei Werten bzw. wenn ältere außerhalb des Zeitraums liegen.
- **B33 Foto-Detail:** „Löschen“ in derselben Schrift wie „Ändern“ und „Sichern“.
- **B34 Fotos gesperrt:** „Entsperren“ bzw. „Verschlüsselung einrichten“ als Textknopf `.tl-textbtn--info` unter dem Satz statt im Fließtext.
- **B35 Trainingslast:** nur Wochen ab der ersten Einheit (`shownWeeks`), X-Achse „KW n“ wie „Ausdauer je Woche“ (`xLabel` an `LineChart`).
- **B36 Wochendiagramm:** „Soll n“ über `labelSlot` (`chart.js`): rechts am Ende, sonst weiter links über einer Woche mit demselben Soll, nie auf einem Balken.
- **B37 Wochenplan-Sheet:** gewählte Routine getönt wie ChoiceCard (`--primary-soft`, 1 px Rand + 1 px `inset` in `--primary`, Schrift `--primary-ink`), Pfeile in `--mute`.
- **B38 /plan:** Karte „Plan aktualisieren“ mit Icon-Spalte 32 px und Pfeil in `--info-ink` wie das Akkordeon „Plan-Check“ darüber; die Titel stehen bündig.
- **B39 Plan aktualisieren:** Kartentitel „Woche“ ohne Icon (Titeltreppe).
- **B40 Routineneditor:** Blockhinweis bündig mit dem Namen, im Modus „Sortieren“ um den Griff eingerückt.
- **B41 Einstellungen:** Zeile „Verschlüsselung“ mit dem Symbol des Stands wie auf der Seite (`lock-open`, `shield-exclamation-point`, `lock`, `shield-check`).
- **B42 Geburtsjahr:** „Bitte das Geburtsjahr vierstellig eingeben (mindestens 18 Jahre).“
- **B43 Plan-Vorschau:** ohne eigenen Plan und ohne Hinweis kein „Plan-Check: 0 Hinweise“.
- **B44 /ueber, /ueber/lizenzen:** Link-Zeilen `.tl-acc` mit `.tl-acc-link` wie in den Einstellungen statt umrandeter Knöpfe.
- **B45 /einwilligung (policy):** Das eine Häkchen steht über der Liste „Neu seit deiner Zustimmung“; der Sperrgrund lautet „Erst das Häkchen setzen – oder „Nicht jetzt“.“
- **B46 Offline-Fehlerseite:** keine zweite Leiste „Offline“ (`AppBanner` `quiet` auf der Fehlerseite; „Wieder online“, Upload-Fehler und neue Version bleiben).
- **B47 Bildnachweise:** Links mit 4 px Abstand, Symbol inline hinter dem letzten Wort.
- **B48 /datenschutz:** Abschluss-Link mit Abschnittsabstand (`--section-gap`) unter dem Entwurfs-Kasten.
- **B49 Wiederherstellungscode:** Häkchen „Ich habe den Code sicher notiert“ mit `accent-color: var(--primary)` wie die Einwilligungs-Häkchen.
- **Doku:** `CLAUDE.md` an den betroffenen Stellen (Datumsregel und geschützte Leerzeichen, Wortliste, `dosedHint`, `summaryKpis`, WhySheet, Diagramme, KindIcon, WeekPlan/BlockCard, /ueber, /einwilligung, Hinweisleiste).

## Entscheidungen mit Grund
- **B16 in der shadcn-Kopie statt in `app.css`:** Die Tailwind-Klassen der Variante (`bg-background`, `dark:bg-input/30`) sind Utilities und schlagen jede Regel in `@layer base`. Die Fläche entfällt deshalb an ihrer Quelle; Hover bleibt `--muted`.
- **B19 auch Jahr ohne Null:** „6.12.2026“ statt „06.12.26“, weil die App sonst überall vierstellige Jahre zeigt; der Test in `einfach.test.js` sucht `'2-digit'` an Tag und Monat und Datumsmuster mit Leerzeichen im ganzen `src` (ohne Kommentare).
- **B22 Klasse statt Token:** `.primary` statt eines zweiten `--btn-case`; `bausteine.test.js` erlaubt es nur einmal in `app.css`.
- **B24 Puls als Zeile:** Vier Kacheln reichen für Dauer, Sätze, Zone 2 und kcal. Der Puls verliert nichts, er steht direkt darunter.
- **B29 Größte Ausdehnung statt Breite und Höhe:** Stehende Figuren sind schmal. Der Test verlangt ≥ 19 px in der größeren Richtung, wie die Lucide-Icons.
- **B35 Kalenderwoche:** Die Achse folgt „Ausdauer je Woche“ (dort „KW n“), damit beide Wochendiagramme gleich beschriftet sind.
- **B36 Lage statt Weglassen:** Die Soll-Beschriftung ist eine Kerninformation. Sie sucht nur innerhalb der Wochen mit demselben Soll eine freie Lage; gibt es keine, bleibt sie rechts, lesbar über ihren Rand in `--card`.
- **B45 Lead umformuliert:** „Was neu ist, steht unter dem Häkchen.“ führt zur Liste unter dem Häkchen. Das ist Oberflächentext, kein Text der Datenschutzerklärung.
- **B46 nur der Zustand „offline“:** Andere Zustände der Leiste (Upload-Fehler, neue Version) sind auf der Fehlerseite keine Dublette und bleiben.
- **Keine neue Datenschutzfassung:** Kein Text in `privacy.js` ändert sich inhaltlich. Geändert ist nur die Schreibweise der Daten (Stand „6.12.2026“ und der Stichtag „4.12.2026“ statt „4. 12. 2026“ in vier Sätzen, auch in der Änderungsliste von Fassung 3). Wortlaut und Aussage bleiben, deshalb keine neue Fassung und keine erneute Rückfrage. Der unterschriebene Einwilligungstext a1 enthält kein Datum und bleibt unverändert.

## Alte Clients
- Nur Oberfläche, Texte und ein Komponenten-Token: keine Migration, kein neues Feld, kein neuer Speicher-Schlüssel. Ältere Clients sehen unverändert ihren Stand.

iOS: kein natives Gegenstück nötig; alles läuft im WKWebView gleich. Geschützte Leerzeichen und `accent-color` kann WebKit. Die Datei des Wiederherstellungscodes trägt das Datum jetzt ohne Leerzeichen.

## Prüfung
- **Sichtprüfung** (vite preview auf Port 4276, gemockte API, erfundene Daten) bei 390 und 360 px, hell und dunkel, in Studio, Puls und Klar: Start, „Wenig Zeit?“ (360 × 640), Auswertung, /plan mit Sheet des Tags, Routineneditor im Modus „Sortieren“, Plan aktualisieren mit „Warum?“-Sheet, Körper, Einstellungen (Konto), /ueber, Bildnachweise, /datenschutz, Nachtragen und /einwilligung (policy). Aufnahmen: `scratchpad/shots-korrektur-b2/` (168). Dabei gefunden und behoben: der Stichtag in den Datenschutz-Texten stand noch als „4. 12. 2026“ (jetzt `einfach.test.js` auch für feste Daten). „Wenig Zeit?“ fehlt in den Aufnahmen, weil die Testdaten den heutigen Tag schon erledigt haben; den Griff bei 360 × 640 prüft `sheets.spec.js`.
- **Leitlinie „Einfach“:** keine Dubletten (B23, B43, B46), Leerwerte als Handlung bzw. Skala (B27), gewählt getönt (B27, B37), Titeltreppe (B39).
- **Datenschutz:** keine neuen Daten, nichts Neues in Mitteilungen, CSV oder Health.
- **Review nach dem ersten Commit:** Code- und Design-Review zusammen 2 Befunde, beide niedrig, beide nachgeprüft und umgesetzt, keiner abgelehnt.
  1. B19 unvollständig: „Gilt ab Mo 07.12.“ auf /plan baute das Datum von Hand mit `padStart` und führender Null. Jetzt „Gilt ab Mo 7.12.“ wie `dm` in `planupdate.js`. `einfach.test.js` (B19) erkennt jetzt auch von Hand aufgefüllte Daten (`padStart(2, '0')}.` bzw. `pad(…)}.`); gegen die alte Zeile scheitert der Test.
  2. Kommentare: Der JSDoc von `sameHint` stand über dem neuen `dosedHint` und steht jetzt wieder direkt über `sameHint` in `steps.js`. Die Beispiele in `privacy.js` (`appBuild`, `fmtDate`: „5.12.2026“) und `activity.js` (`activityWhen`: „Do., 3.12. · 17:30“) zeigen jetzt das neue Format.
- **CLAUDE.md gegen den Code gelesen:** Datumsregel (Abschnitt Regeln, „Texte in der App deutsch“), `steps.js` und /plan („Gilt ab …“) stimmen. Keine Änderung nötig.

## Tests
- Go: alle Pakete grün (`go vet`, `go test -count=1 ./...`).
- Unit: 1238 von 1238. Neu bzw. erweitert: `chart.test.js` (neu, B36), `bausteine.test.js` (B30, B37, B39), `einfach.test.js` (B19 Formate auch fester Daten in Texten, B21 Wortliste), `summary.test.js` (B20, B24), `steps.test.js` (B25), `cardioBilder.test.js` (B29), `hr.test.js` (B42), `milestones.test.js`, `bodyMore.test.js`, `activity.test.js`, `planupdate.test.js`, `consentText.test.js`, `vaultSetup.test.js` (Texte mit geschütztem Leerzeichen bzw. Datum ohne Leerzeichen), `cardline.test.js` (Quelltext-Prüfungen an B24/B25 angepasst). Gegen den alten Code (eigener Arbeitsbaum mit den neuen Tests) scheiterten 21.
- Build ohne Fehler.
- E2E neu bzw. erweitert, gegen den alten Code geprüft: 28 Fehlschläge in 20 Specs. `planupdate.spec.js` (B16), `sheets.spec.js` (B17), `heute.spec.js` (B18), `aktivitaet`/`edit`/`nachtragen.spec.js` (B19, B21, B27), `fortschritt.spec.js` (B22), `ui.spec.js` (B23), `einheit-karte.spec.js` (B24, B26), `kalorien.spec.js` (B28), `koerper.spec.js` (B31, B32), `fotos.spec.js` (B33), `fotos-vault.spec.js` (B34), `kennzahlen.spec.js` (B35), `einstiege.spec.js` (B38), `routine.spec.js` (B40, neuer Test), `sicherheit.spec.js` (B41, B49), `willkommen.spec.js` (B43, B45), `datenschutz.spec.js` (B19, B44, B47, B48), `zustaende.spec.js` (B46). Angepasst an das neue Format: `motion-einheit.spec.js` und `session.spec.js` (Rekord-Text mit geschütztem Leerzeichen), `push.spec.js` (Wortliste).
- E2E voll (Port 4176): 596 von 605 im ersten Lauf. Acht Fehlschläge waren Folgen dieses Pakets und sind behoben: vier Erwartungen im alten Datums- bzw. Leerzeichenformat (`datenschutz`, `sicherheit`, `motion-einheit`, `session`); die Meilenstein-Kachel bei 360 px lief mit „noch 500 min“ ohne Umbruch über (die Kachel bricht jetzt nach „noch“ um, Zahl und Einheit bleiben zusammen); die Plan-Vorschau zeigte „Plan-Check: 0 Hinweise“ noch mit Info-Zeilen (jetzt „keine Hinweise“); `fotos.spec.js` „Offline aufnehmen“ zählte unter Last einen dritten Upload-Versuch (wie in Korrektur B1, im Einzellauf grün). Danach liefen die betroffenen Specs erneut: 93 von 93. Der letzte Fehlschlag, `push.spec.js` „Aktivieren …“, erwartet fest den Ursprung `127.0.0.1:4173`; lokal läuft Port 4176.
- Nach der letzten Änderung (Datum in `privacy.js`) erneut `datenschutz`, `willkommen`, `meilensteine`, `suggest` und `konto`: grün (`konto.spec.js` einmal mit einem Navigationsabbruch in einem anderen Test als zuvor, im zweiten Lauf 20 von 20; ohne Bezug zu diesem Paket).
- Nach dem Review (zweiter Commit): Go alle Pakete grün, Unit 1238 von 1238, Build ohne Fehler, E2E `wochenplan.spec.js` und `goal.spec.js` 7 von 7 (Port 4176; „Gilt ab“). Die übrigen Änderungen betreffen nur Kommentare.

## Offen
Keine.
