# Oberfläche, Paket 4: Wortliste, eine Leiste, breites Fenster (25. 12. 2026)

Auftrag: Lukas, 24. 12. 2026 („in der Reihenfolge und alle umsetzen“), Paket 4 des Plans: die drei offenen Muster der Prüfung Oberfläche vom 23. 12. (Wortliste, Speicherleiste, Desktop), die neuen Seiten der Auswertung (PR 245) mitgeprüft.

## Inventar und Abdeckung

- 24 von 24 Seiten unter `web/src/routes`, 315 Dateien unter `web/src/lib`; sichtbare Texte über den Parser aus `regeln.test.js` gelesen: 14 918 Texte in 347 von 366 Dateien (die übrigen 19 haben keine sichtbaren Texte).
- 12 Leisten am unteren Rand in 12 Dateien (13 Verwendungen, die Registrierung hat zwei).
- Aus der Mängelliste vom 23. 12. zugeordnet: rund 60 Funde (Wortliste 17 und 20 nebenbei genannte, Speicherleiste 9, Breite und Form der Leisten 8, Sheets am Desktop 3, Desktop 32).
- Geprüft gegen `docs/pruefkatalog.md` B6, D8 und neu D9.
- Nicht geprüft: WebKit (nur CI), die Themes Puls und Klar im breiten Fenster, dunkles Theme im breiten Fenster nur über die Tokens, kein Gerätetest.

## Wortliste

Geändert (jeweils alle Fundstellen, Tests und Doku mitgezogen): „Ausdauer“ als Art einer Übung und „Ausdauer-Teil“ statt „Cardio“ · „Mobilität“ als Art · „Bis zum Versagen“ · „Beine, Ziehen, Drücken“ im Plan-Check und in der Plan-Aktualisierung · „kg Gegengewicht“ statt „Hilfe/Unterstützung“ · „Routine bearbeiten“ statt „Editor“ · „Einwilligen“, „Datenschutzerklärung lesen“ · „einschalten“ statt „aktivieren“ · „Pausenende“ · „anmelden“ statt „Login“ · „Soll“ statt „Wochen-Soll“ · „je Woche“ in Beschriftungen · „hochladen“ statt „übertragen“ · Prüffrage „… als letztes Mal (60 kg)“ mit Einheit · Sheet „Ausdauer-Teil“ mit „Gerät“ und „Gerätewerte (optional)“.

Von mir festgelegt, Lukas genannt: „Bis zum Versagen“ (die Prüfung schlug „Muskelversagen“ vor; zu breit bei 360 px, und die Mehrheit der Stellen sagte schon „Versagen“); „Einwilligen“ als Wort der Handlung; „Mobilität“ als Art, der Abschnitt heißt weiter „Mobilität & Dehnen“; „je“ in Beschriftungen und Kennzahlen, „pro“ im Satz; „Gerätewerte (optional)“ statt „Anstrengung“ im Ausdauer-Teil der Routine.

Bewusst nicht geändert: `privacy.js`, `consent.js` und der Einwilligungstext (nur mit neuer Fassung), Spaltenkopf „Intensität“ im CSV (Datenformat), Texte der Mitteilungen in JS und Go.

15 neue Regeln in `regeln.test.js` (Liste in `pruefkatalog.md`, Tabelle „Durch Tests erzwungen“).

## Eine Leiste

`ActionBar.svelte` ersetzt die zwölf Einzelbauten. Einheitlich: Hintergrund 90 % mit 14 px Unschärfe (vorher 90 oder 92 %, 12 oder 14 px, in der Registrierung deckend), Hauptaktion in `--btn-font` (vorher an sieben Stellen 17 px), gesperrt grau gefüllt, Inhalt so breit wie die Seite (vorher 728 px in einer 760-px-Seite mit anderem Rand, in Zusammenfassung und Abschluss über die ganze Fensterbreite). Die Schrittleiste der Einheit bleibt eigen. `vereinheitlichen.test.js` verbietet eigene Leisten in Seiten.

## Breites Fenster

- Navigation links auf jeder Seite außer Einheit, Onboarding, Einwilligung, Registrierung (`showsSideNav`, `sideTab`); der Eltern-Tab ist hervorgehoben. Lukas per Karte mit Vorher-Nachher-Bild, 25. 12. 2026: „Ja, überall außer in der Einheit“.
- `--page-max`, `--page-pad`, `--page-inset` in `app.css`: einspaltige Seiten und Reiter 760 px, zweispaltige 1064 px, gleiche linke Kante. Damit bleiben Tabellen, Diagramme, Formulare und die Reiter des Verlaufs in der Spalte (V-032, V-033, V-096, V-097, U-121, S-049, V-034).
- Sheets über der Inhaltsspalte, ohne Ziehgriff bei Maus (E-097, K-123, V-101); Hover nur bei Zeiger mit Hover, auch in der Navigation (U-122); Fließtext in Akkordeons höchstens 68 Zeichen (V-035); Leerzustand-Foto höchstens 360 px hoch (V-031); Farbschimmer läuft ab 640 px in der Spalte aus (K-045); Foto-Raster nutzt die Breite; Gerätewahl in der Einheit ab 800 px vierspaltig (E-039); Sprunglink „Zur Navigation“ (U-103).

## Folgenprüfung

- Gleiches Muster: alle Stellen mit `max(4vw, 16px)` rechnen jetzt mit `var(--page-pad)` (Kopf des Routineneditors, Fotostreifen der Einheit); `Disclosure` und `motion.js` (`tabsStay`) kennen die Navigation links; keine weiteren Stellen, die `nav.tabbar` abfragen (`depth.js` war schon richtig).
- Tests: 15 Unit- und 27 E2E-Dateien an den neuen Stand angepasst; neu `nav.test.js` (Navigation links), `desktop.spec.js` (Unterseiten, Leiste in der Spalte), `vereinheitlichen.test.js` (eine Leiste).
- Doku: `CLAUDE.md` (Wortliste, Leiste), `pruefkatalog.md` (D9, Testtabelle), `stack.md`, `struktur-web-lib.md`.
- iOS-Startbilder, Mitteilungen, Mails: keine Fundstellen.
- Bundle: Stile 88,9 von 90 kB (vorher 89,6), Skripte 824,5 von 880 kB.

## Gegenprüfung

Unabhängig, ohne Kenntnis des ersten Durchgangs, Bericht in den Projektdateien `oberflaeche-p4/gegenpruefung.md`: 24 Funde (0 × P1, 3 × P2, 21 × P3). Behoben: G-01 (Akkordeon scrollte im breiten Fenster wegen der Navigation links), G-02 (Navigation glitt beim Seitenwechsel mit), G-03 (Kopf und Reiter des Verlaufs sprangen zwischen 760 und 1064 px, jetzt fest schmal), G-05, G-07, G-11 teils (Zentrierung in der Registrierung), G-16 (68 Zeichen nur für Absätze), G-22. Die übrigen stehen im BACKLOG.

## Prüfungen

Unit 1865 von 1865, ESLint und svelte-check ohne Meldung, voller E2E-Lauf (Chromium) vor dem Desktop-Teil 822 von 839 (die 17 hingen an alten Wörtern in den Tests, danach grün), nach dem Desktop-Teil die betroffenen Dateien erneut; der volle Lauf mit WebKit kommt aus der CI.

iOS: gleicher Build in der WKWebView, keine nativen Teile berührt. Das iPad im Querformat (ab 1024 px) bekommt die Navigation links jetzt auch auf Unterseiten; Hover-Regeln greifen dort nicht. Am iPhone ändern sich nur Wörter und die einheitliche Leiste.
