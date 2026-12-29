# Erstaufruf verkleinern (29. 12. 2026)

Auftrag (Lukas): „Backlog bitte fortsetzen“. Viertes Paket.

## Befund

Gemessen an der Baumkarte des Builds (`ANALYZE=1 npm run build`), nur die Dateien, die `build/index.html` vorlädt. Zwei große Umwege:

- Start speichert den Wochenplan über `planActions.js`. Das holte vier kleine Funktionen aus `planupdate.js` und damit alle Planregeln (`suggest.js`, `plancheck.js`, `coachGoals.js`, `ease.js`, `milestones.js`).
- Das Melde-Sheet und „Passwort vergessen?“ holten drei kleine Funktionen aus `privacy.js` und damit die ganze Datenschutzerklärung samt Änderungsliste.

## Umbau

| Neu | Inhalt | Herkunft |
| --- | --- | --- |
| `web/src/lib/planApply.js` | `applyChanges`, `applyPlanChanges`, `validUpdKey`, `appliedMarks` | wortgleich aus `planupdate.js` |
| `web/src/lib/about.js` | `loadAbout`, `contactMailOf`, `appBuild`, `PENDING` | wortgleich aus `privacy.js`, dort weiter exportiert |

Nichts lädt neu erst beim Antippen, deshalb gibt es auch ohne Netz keinen neuen Fehlerfall.

## Ergebnis (gzip, kB)

| | vorher | nachher | Budget |
| --- | ---: | ---: | ---: |
| Erstaufruf | 422,8 | 380,6 | 425 → 390 |
| Skripte gesamt | 880,5 | 883,3 | 890 |

`firstLoad.test.js` folgt den festen Importen von Layout und Startseite und schlägt an, sobald eines der vier großen Module dort wieder landet (mit dem alten Import des Sheets geprüft: rot).

## Gegenprüfung (unabhängig)

Kein Fund am Verhalten: verschobener Code zeilengleich, keine Zyklen, alle Kontofelder bleiben über das Layout geladen. Eingearbeitet: Der Test folgte `components/ui` (`index.ts`) nicht und kannte die Fehlerseite nicht; zwei veraltete Verweise.

iOS: gleicher Build, dort liegt alles im Bundle; keine nativen Änderungen.
