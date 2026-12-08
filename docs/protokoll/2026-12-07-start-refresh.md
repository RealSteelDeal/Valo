# Startseite Refresh (7. 12. 2026)

Entwurf als Design-Canvas „Startseite Refresh“ (iPhone und Desktop, Ruhetag), vom Nutzer freigegeben.

## Umgesetzt

- Kopf am Ruhetag „Ruhetag“ statt des Grußes, darunter ein Satz aus dem Wochenplan (`planSentence`): „Diese Woche: Beine am Dienstag, Rücken am Freitag.“ Der erste Vorschlag „Erholung zählt mit.“ war dem Nutzer zu allgemein, „Diese Woche noch 2 Krafttage und 30 min Zone 2 geplant.“ zu nichtssagend.
- Regeln für andere Pläne (Nutzer: „Die App sollen auch andere Personen nutzen“): Kurzname nach dem letzten „ · “, ohne Bonus-Tage, Tage vor der Kontoerstellung zählen nicht; mehr als 3 Tage oder ein Kurzname über 20 Zeichen → „Diese Woche: 4 Trainings geplant, das nächste am Dienstag.“ (G); ohne Trainingstag kein Satz.
- Am Ruhetag Karte „Als Nächstes“ mit der nächsten geplanten Routine (auch Bonus), Übungs-Chips, „Heute vorziehen“ als Rahmenknopf (keine gefüllte Hauptaktion, Ebene 1 Regel 1).
- Routinenliste auf Start entfällt (Variante B, vom Nutzer gewählt: „Die sind ja im Menüpunkt Plan sowieso ersichtlich“): eine Zeile „Andere Routine starten“ nach `/plan#routinen`; dort je Routine ein Start-Knopf und im Menü „⋯“ „Wenig Zeit? Gekürzt starten“ (nichts streichen: das Zeitbudget für Routinen außerhalb des Tagesplans bleibt erhalten).
- „Diese Woche geplant: …“ in der Wochenkarte entfällt, wenn der Kopf den Satz zeigt (Regel 8).

## Noch offen aus dem Entwurf

- ~~Schnelleintrag Gewicht für andere Personen~~: erledigt mit dem Schnellzugriff (unten).

- ~~Kraft und Zone 2 als kleine Balken statt der Satzzeile~~: erledigt als Ringe (Startseite Variante C, unten). ~~Kürzel unter geplanten Kalendertagen~~: erledigt, der Kalender nennt die Routine. ~~Desktop mit Seitenleiste in zwei Spalten~~: erledigt mit den Desktop-Fassungen (8. 12.).
- ~~Umbenennung „Zone 2“ → „Lockere Ausdauer“~~: erledigt als „Kraft und Ausdauer als ein Topf“ (unten), das Wort ist „Ausdauer“, die Pulszone „Ausdauer-Puls“.

iOS: nur Web-Oberfläche, gleicher Build in der App, nichts Natives nötig.

## Kraft und Ausdauer als ein Topf (7. 12. 2026)

- Entscheidung: nur noch „Kraft“ und „Ausdauer“; alle Cardio-Minuten (auch Aufwärmen/Cool-down) und zählende sonstige Aktivitäten (WHO ab mittlerer Anstrengung, „Sonstiges“ ab „mittel“) sind „Ausdauer“ gegen das Wochen-Soll; Soll = alle Cardio-Blöcke der Soll-Routinen. Rückwirkend gleich gerechnet (gespeicherte Soll-Werte vergangener Wochen bleiben). Weg: „Zone 2“ als Zählung, „Weiteres Cardio“, „Ausdauer zusammen“, „Weitere Einheiten“, „Krafttag(e)“, „Zählt als“ (→ „Art“), „Aktivität außerhalb“ (→ „Sonstige Aktivitäten“); Pulsbereich heißt „Ausdauer-Puls“.
- Daten unverändert (`zone2`, `phase`, `kind`), alte iPhone-App zeigt weiter „Zone 2“.
- Nachgezogen (gleicher PR): Rückfall-Soll ohne `goal_log` zählt das Aufwärmen mit (`legacyZone2Soll` in JS und `cardioSoll` in Go gleich; Standard 76/60 statt 56/40 min, gespeicherte `goal_log` bleiben); Ausdauer-Meilensteine, „Woche geschafft“ und „Dein Jahr“ zählen sonstige Aktivitäten mit; Zielzeile im Planvorschlag zählt alle Cardio-Minuten (die neue Ausdauer-Routine bekommt die Lücke ohne ihr Aufwärmen); Datenschutz Fassung 8 vom 7.12.2026 („sonstige Aktivitäten“, Ausdauer als ein Wert, keine neuen Daten) – die App fragt einmal nach.
- iOS: reine Web-Änderung; lokaler Wochenrückblick gleich wie Go.

## Startseite Variante C: Ringe und Schnellzugriff (7. 12. 2026)

- Entscheidung des Nutzers (Canvas „Seiten im Redesign“, Start = Variante C): in „Diese Woche“ zwei Ringe (außen Kraft, innen Ausdauer) mit Flamme und Serie in der Mitte, daneben „Kraft x/y“ und „Ausdauer x/y min“ auf zwei Zeilen und ein Satz („Noch 2× Kraft – dann 6 Wochen in Folge.“); das Serien-Badge und die Satzzeile entfallen. Ringe zeichnen sich einmal beim Öffnen, Gold nur beim Wochenziel.
- Schnellzugriff statt fester Gewichtszeile (offene Frage oben: „nicht jede trackt Gewicht“): höchstens drei Zeilen aus Gewicht, Taille, Körperfett, eigenen Messwerten, „Andere Routine starten“ und „Aktivität eintragen“, wählbar im Sheet „Schnellzugriff anpassen“; Vorgabe Gewicht + Routine. Gespeichert nur auf dem Gerät (`tl-quick`, Kontodaten, nur Kennungen) – keine neuen Daten am Server, keine neue Datenschutz-Fassung; die Speicherliste nennt den Schlüssel.
- Ohne Heute- und Nächstes-Karte bleibt „Training starten“ im Schnellzugriff, auch wenn abgewählt (sonst gäbe es keinen Weg zum Training).
- iOS: reine Web-Oberfläche, gleicher Build in der App.

## Verlauf: Serienpfad, Woche mit Ringen, Meilensteine als Medaillen (8. 12. 2026)

Umsetzung des Mockups „Verlauf“ (Entscheidung: Mischung aus 2 und 3). Überblick: Karte Serienpfad (Zeile „Serie“ oben, je Woche ein kleines Ringpaar, geschafft in Gold, am Ende die nächste Serien-Medaille mit Satz), Karte „Diese Woche“ mit Ringen neben Titel und Satz, Kennzahlen und WHO-Zeile bleiben, Karte „Meilensteine · n von 25“ mit Medaillen-Reihe (ganze Fläche öffnet das Raster), „Dein Jahr“ darin. Das Diagramm „Ausdauer je Woche“ liegt jetzt im Akkordeon (`#ausdauer`) mit Teaser „Ø n Wochen x min · Soll y“. Nichts gestrichen, nur umgeordnet.

- `WeekRings.svelte`: Props `size`, `draw`, `gold` (Bögen in `--record`).
- Tests: `meilensteine.spec.js` prüft „1 von 25“ statt „Meilensteine · 1 erreicht“, `aktivitaet.spec.js` öffnet `#ausdauer` vor dem Tooltip.
- iOS: reine Web-Oberfläche (SVG, CSS), in WKWebView gleich; kein natives Gegenstück nötig.
- Desktop-Fassung folgt mit den übrigen Desktop-Seiten.

## Plan: Wochenleiste (8. 12. 2026)

Umsetzung des Mockups „Plan“ (Entscheidung: Wochenleiste). Die Woche steht als Leiste mit sieben Tagen wie der Kalender auf Start, Ruhetage leer; ein Tipp wählt den Tag (anfangs heute), darunter Routine, Uhrzeit, Soll und Dauer mit „Ändern“ bzw. am Ruhetag „+ Training“. Das bisherige „+ Tag“ mit eigener Tageswahl im Sheet entfällt (die Wahl geschieht in der Leiste). Unterzeile der Seite ist der Satz aus dem Wochenplan wie auf Start.

- Tests: Hilfen in `wochenplan.spec.js` wählen erst den Tag, dann „Ändern“ bzw. „Trainingstag hinzufügen: <Tag>“; `update`, `routine`, `sheets`, `willkommen` entsprechend.
- iOS: reine Web-Oberfläche, in WKWebView gleich.

## Körper: Zwischenziel-Ring, letzter Wert, Chips (8. 12. 2026)

Umsetzung des Mockups „Körper“: oben der Zwischenziel-Ring (Anteil vom zuletzt erreichten Zwischenziel bzw. Start bis zum nächsten, am Ø 7 Tage, keine Prozentzahl), darunter die geschafften Zwischenziele und das Ziel. Im Formular steht unter „Gewicht“ der letzte Wert („zuletzt 82,2 kg · gestern“), Feld und „Eintragen“ in voller Breite darunter. Im Verlauf wählen Chips genau einen Wert (ein Diagramm, echte Zahlen mit Einheit). Liste „Zwischenziele“ und übrige Abschnitte bleiben.

- Tests: `koerper.spec.js` und `messwerte.spec.js` wählen den Wert über die Chips.
- iOS: reine Web-Oberfläche, in WKWebView gleich.

## Zusammenfassung: „Woche hakt ab“ (8. 12. 2026)

Nach dem Speichern steht unter den Kennzahlen die Karte „Diese Woche“: derselbe Kalender wie auf Start, der Tag der Einheit hakt sich ab (Kreis federt, Häkchen zeichnet sich; reduziert ohne Bewegung), darunter Balken Kraft und Ausdauer gegen das Soll, die Serie nur, wenn nicht schon „Woche geschafft – Serie jetzt …“ darunter steht. Gerechnet wie Start (`weekSummary`, `streakFor`) und nur mit bekanntem Auswertungsstand (`sum.weekCard`, additiv in der gespeicherten Zusammenfassung).

- Test: `erfolge.spec.js` „Woche hakt ab“.
- iOS: reine Web-Oberfläche.

## Einstellungen: Profil-Karte oben (8. 12. 2026)

Das Trainingsprofil steht als Karte „Dein Training“ oben (Kurzfassung „Trainingsprofil · …“), die Gruppe „Training“ entfällt. Darunter „Über dich“, „In der App“, „Konto“ wie gehabt.

- Noch offen (bewusst nicht in diesem Schritt): Das Mockup fasst „Konto“ zu einer Zeile „Konto & Daten“ zusammen. Das hieße eine neue Unterseite für Anmeldung, Freunde, Verschlüsselung, Datenschutz, Daten, Über, Löschen und Abmelden – mit Ankern, die heute von vielen Stellen aus direkt ein Akkordeon öffnen (`#daten`, `#datenschutz`, `#konto-loeschen` …). Eigenes Paket mit Umleitung der Anker.
- Desktop-Fassungen aller Seiten stehen weiter aus.
- iOS: reine Web-Oberfläche.

## Desktop-Fassungen (8. 12. 2026)

Auf „Ja“ zur Frage nach den Desktop-Fassungen: alle Tab-Seiten und die Zusammenfassung nach den Mockups `DeskStart`, `DeskV`, `DeskP`, `DeskK`, `DeskZ`, `DeskE`.

- Ab 1024 px Navigation links (220 px) statt Tab-Leiste unten, Wortmarke oben; Inhalt bis 1000 px in zwei Spalten (`.tl-cols`/`.tl-col`, darunter `display: contents`, also keine Änderung am Handy).
- Abweichungen von den Mockups (Mockups angepasst): Verlauf behält die Segmente über beiden Spalten (klebende Kopfzeile wie am Handy); Plan zeigt rechts die Reihenfolge des Handys (Plan-Check, Plan aktualisieren, Routinen); Einstellungen behalten „Konto“ als Gruppe (die Sammelzeile „Konto & Daten“ bleibt offen).
- Hinweisleiste, Rückgängig-Hinweis und Mini-Titelleiste rücken um die Navigation ein.
- Tests: `desktop.spec.js` (1280 px: Navigation links, zwei Spalten nebeneinander, kein seitliches Scrollen; 390 px: Leiste unten, Spalten unsichtbar), `typografie.spec.js` sucht die Gruppen nicht mehr als direkte Kinder von `main`.
- iOS: iPhone nur Hochformat (< 1024 px), unverändert; iPad im Querformat bekommt die Desktop-Fassung im selben Build.

## Woche umplanen (8. 12. 2026)

Frage: Montag Kraft ausgefallen – erinnert die App und schlägt sie eine Umplanung vor? Bisher nicht: der Tag blieb im Kalender gestrichelt offen, „Als Nächstes“ zeigte schon den nächsten Tag. Drei Varianten als Mockups (A Nachholen-Karte, B Zeile + Sheet, C Mitteilung), empfohlen und entschieden: B.

- Zeile „Montag ausgefallen · Beine noch diese Woche? Vorschlag: heute · Umplanen“ in der Wochenkarte auf Start, Sheet „Woche umplanen“ mit Vorschau der Woche, freien Tagen ab heute samt Abstand zum nächsten Krafttag, „Diese Woche auslassen“ und „Nur diese Woche übernehmen“ (5 s Rückgängig, nur mit Netz).
- Gespeichert als `once` im Plan-Eintrag (`users.notify.plan`), additiv: ältere Clients reichen es durch und sehen den alten Tag; Soll, Plan-Check, Routineneditor und Wochenplan auf /plan bleiben unverändert. Kalender, Heute-Karte, Satz im Kopf, „Als Nächstes“, lokale Mitteilungen (`planOn`) und Web-Push-Erinnerungen (`PlanDay.DayIn`) folgen dem neuen Tag.
- Regeln (G): nur Krafttage, die zum Soll zählen; Kraft an einem ungeplanten Tag bis heute holt nach; Vorschlag = erster freier Tag mit einem Tag Pause zu jedem anderen Krafttag, sonst größter Abstand; sonntags und ohne freien Tag keine Zeile. „Auslassen“ ändert das Soll nicht (die Woche zählt mit einem Krafttag weniger).
- Nicht gebaut: Variante C (Mitteilung am Morgen danach) – später, ausgeschaltet als Vorgabe, braucht Erkennung im Go-Zeitplan.
- Tests: `umplanen.test.js` (Erkennung, Vorschlag, Texte, Verschieben/Auslassen in Kalender, Heute-Karte, Satz, nächste Woche, lokale Mitteilungen, ungültiges `once`), `once_test.go` (Lesen, `DayIn`, Erinnerung am neuen Tag), `umplanen.spec.js` (Übernehmen mit Rückgängig, Auslassen, offline gesperrt, 390/360 px hell/dunkel).
- iOS: reine Web-Logik, lokale Mitteilungen der App folgen dem neuen Tag über `planNotifications`; nichts Natives.

## Woche umplanen per Mitteilung – Variante C (8. 12. 2026)

Auf „Ja“ zu Variante C: eine Mitteilung am Morgen nach einem ausgefallenen Krafttag, ergänzt Variante B.

- Neuer Schalter „Woche umplanen“ unter Einstellungen → Mitteilungen, Vorgabe aus (G); gespeichert als `notify.catchup` (additiv; ein älterer Client, der die Mitteilungs-Einstellungen speichert, lässt das Feld weg und schaltet es damit aus).
- Um 07:30 (G) des Morgens nach dem ausgefallenen Tag: „<Routine> von Montag nachholen?“ · „Vorschlag: heute. Tippen, um die Woche umzuplanen.“ Antippen öffnet Start mit dem Sheet „Woche umplanen“ (`/?umplanen`; ist inzwischen nichts mehr umzuplanen, bleibt Start ohne Sheet). Höchstens eine je ausgefallenem Tag, nie sonntags, nur wenn es einen freien Tag gibt. Gleiche Regeln wie die Zeile auf Start (`catchUp` in `today.js`, `FindCatchUp` in `backend/push/catchup.go`).
- Abweichung vom Mockup NachC: keine Aktions-Knöpfe in der Mitteilung (Web Push unter iOS kennt keine, Declarative Web Push auch nicht); die Entscheidung fällt im Sheet. Mockup angepasst.
- Web Push: der Minuten-Zeitplan erkennt den Tag über die Einheiten am Server; Job-Art `reminder` mit Ref `catchup|<Tag>` (keine Migration). iPhone-App: lokale Mitteilung je Morgen der nächsten 14 Tage, die nach einem geplanten Krafttag folgt; wird der Tag doch trainiert, plant die Outbox-Änderung neu und sie fällt weg.
- Keine Angaben aus Trainingsprofil oder Körperdaten in der Mitteilung; Datenschutztext unverändert.
- Tests: `umplanen.test.js` (Schalter, lokale Mitteilung am Morgen danach, nicht nach erledigtem Tag, ohne Schalter keine, Texte und Uhrzeit gleich Go), `once_test.go` (`TestCatchUpNotice`: einmal, nur mit Schalter, nicht nach Training; `TestFindCatchUp`), `umplanen.spec.js` (`/?umplanen` öffnet das Sheet, Schalter speichert).
- iOS: lokale Mitteilung über `planNotifications`, Antippen über `extra.url`; nichts Natives.
