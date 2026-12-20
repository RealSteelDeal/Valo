# Getauschte Übungen in die Routine übernehmen, 20. 12. 2026

Anlass: Lukas (20. 12.): Im Studio Übungen getauscht, weil die Maschine besetzt war oder es sie dort nicht gibt. Soll die App beim Ende der Einheit und/oder beim nächsten Start fragen, ob die Änderung in die Routine soll?

Bestand: „Heute anders“ mit „In die Routine übernehmen“ (L-E12) gab es schon im Abschluss, seit 19. 12. aber zugeklappt unter „Notiz und mehr“; dazu Bearbeiten im Verlauf und „Plan aktualisieren“ (Tausch in 3 von 4 Einheiten).

## Entscheidungen

Skizzen hell und dunkel bei 390 px in den Projektdateien `routine-uebernehmen-2026-12-20/`.

- **A · „Heute anders“ offen** als Karte im Abschluss, über den Akkordeons (Revision der Platzierung vom 19. 12.).
- **B2 · Hinweis an der Übung** in der laufenden Einheit (statt B1 Tages-Sheet beim Start): erst nach 2× gleichem Tausch hintereinander in derselben Routine, vor dem ersten Satz, mit „Heute tauschen“, „Immer tauschen“ und ✕.

## Umsetzung

- `repeatSwap` in `liveEdit.js` (`REPEAT_SWAPS = 2`, G): die letzten n Einheiten der Routine haben dieselbe Übung jedes Mal gegen dieselbe getauscht (`plan_trace.swaps`).
- `swapTargetOk` in `swap.js`: das Ziel muss dieselben Filter bestehen wie die Tauschvorschläge (Meiden, Abneigungen, fehlende Geräte, zu Hause, gesperrt, nichts zu klären); sonst kein Hinweis.
- Der Hinweis steht direkt unter dem Namen der Übung, über Planzeile und Reglern (Lukas 20. 12. nach den Bildern; erst gebaut als Teil der einen Hinweiszeile `cardLine` unter den Kacheln). Die Hinweiszeile darunter („Letztes Mal …“, Steigern) bleibt dabei stehen.
- Einheit: Hinweis nur ohne Satz, ohne Aufwärmsatz, nicht weggelassen, nicht schon getauscht; geschlossen bleibt er über `live.s.swapHint` (`off` | `today` | `kept`, in `MAP_KEYS`, geht also auf andere Geräte mit). „Immer tauschen“ nur in eigenen Routinen und mit Netz (`NetOnly`), ändert die Routine über `saveRoutineChanges` (bei anderer Zählweise Wiederholungen bzw. Zeit aus `defaultTarget`), Rückgängig nimmt Routine und Tausch von heute zurück (Tausch nur, solange die Einheit läuft und kein Satz steht). War die Routine am Server schon so, gilt das als erledigt (`planActions` liefert dafür `current`).
- Abschluss: Karte `data-testid=heute-anders` mit je Änderung einer Zeile, „In die Routine übernehmen …“ (ohne Netz gesperrt mit Hinweis) bzw. „Nur heute so? Dann reicht Speichern.“; das Akkordeon heißt nur noch „Notiz“ bzw. „Notiz und mehr“ bei freien Blöcken.

## Regelbrüche (vorher genannt)

- Ruhige Einheit (18. 12.): Übungshinweise nur im Menü ⋯ und genau eine Hinweiszeile je Karte. Ausnahme von Lukas gewählt (B2, unter dem Namen), in CLAUDE.md vermerkt; solange der Hinweis steht, hat die Karte zwei Hinweise (Tausch oben, „Letztes Mal“ bzw. Steigern unten).
- Karte im Abschluss steht zwischen Feldern und Akkordeons, also eine Karte mehr im Abschluss; Ebene 1 (höchstens 3 Karten) bleibt laut `ersterblick.spec.js` eingehalten.

## Folgenprüfung

- Tests: Unit `liveEdit.test.js`, `cardline.test.js`, `swap.test.js`, `plan.test.js`; E2E neu `tausch-hinweis.spec.js` (Heute tauschen, Immer tauschen mit Offline-Sperre und Rückgängig, ✕ über Neuladen, ein Tausch allein ohne Hinweis), angepasst `einheit-c1.spec.js` (L-E12), Atlas `einheit.spec.js` (neue Ansicht, Abschluss ohne Aufklappen).
- Doku: CLAUDE.md (Ausnahme ruhige Einheit, Wortliste „Heute tauschen“/„Immer tauschen“), `fachliches.md`, `struktur-web-lib.md`, `struktur-web-routes.md`, `struktur-tests-und-rest.md`, CHANGELOG, BACKLOG.
- Kein neuer `tl-*`-Schlüssel, kein Datenfeld, keine Migration; `swapHint` liegt in `live.s`.
- Nicht angeglichen: „Heute anders“ unter Verlauf ▸ Einheit bearbeiten zeigt weiter die einzeilige Fassung (Backlog-Kandidat).

## Gegenprüfung

Unabhängiger Prüfer ohne Kenntnis des ersten Durchgangs: 12 Funde.

- Behoben: Ziel des Hinweises ohne Filter (jetzt `swapTargetOk`); Zählweise beim Übernehmen; „schon so“ am Server als Fehler; Reihenfolge beim Rückgängig und Zähler der Abschluss-Karte; „Heute tauschen“ schloss den Hinweis ohne Marker; Offline-Hinweis ohne `role=status`; Atlas-Test schluckte Fehler; fehlendes Protokoll (diese Datei).
- Bewusst so: Knöpfe „Heute tauschen“/„Immer tauschen“ ohne Gegenstand im sichtbaren Text (Name nennt ihn im `aria-label`, Platz an der Übung).
- Offen: Einheit bearbeiten (siehe oben); WebKit-Lauf des neuen Specs nur in der CI; Höhe des Hinweises in Supersatz-Karten nicht eigens getestet.

## Nachtrag: Reste (Lukas 20. 12., „alles angehen“)

- Titel: `fitLine` rechnete beim Textwechsel (`update`) noch mit dem alten Text, ein langer Name blieb dann bei voller Größe abgeschnitten (auch nach Neuladen, weil der Titel vom ersten Schritt her lebt). Jetzt misst `update` im nächsten Frame. Test in `tausch-hinweis.spec.js` (Titel nach dem Tausch ohne Überlauf). Folgenprüfung: die anderen Actions mit `update` (`radioGroup`, `glowWhen`) messen keinen Text, keine weiteren Fundstellen.
- Verlauf ▸ Einheit: „Anders als die Routine“ als Karte `TakeCard` (gemeinsam mit dem Abschluss, vorher eigene Zeile mit `editsLine`). Tests `einheit-c1.spec.js` (Zeilen der Karte), `cardline.test.js`; Atlas `verlauf-koerper.spec.js` findet die Knöpfe weiter.

Unit 1664/1664, svelte-check und ESLint ohne Befund, E2E (Chromium) 116/116 in `tausch-hinweis`, `einheit-c1`, `planupdate`, `ruhige-einheit`, `ersterblick`, `ui` u. a.; Sichtprüfung hell/dunkel bei 390 und 360 px.

iOS: läuft im gleichen Build in WKWebView, kein natives Gegenstück und keine Mitteilung nötig.
