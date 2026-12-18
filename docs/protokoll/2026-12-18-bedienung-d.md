# Bedienung D „Lukas' Antworten vom 18. 12.“ (18. 12. 2026)

Auftrag: Lukas' Antworten vom 18. 12. 2026 auf die offenen Bedienungsfragen umsetzen (Thread „Bedienung von Valo umbauen“): (a) eine sonstige Aktivität erledigt einen geplanten Ausdauer-Termin am selben Tag: „Ja“; (b) gemeinsame Übungsseite: Variante A (Sheet mit Reitern Anleitung · Verlauf · Bestwerte; B „untereinander“ abgelehnt); (c) „Als Routine speichern?“ nach einer Einheit ohne Routine: „Ja bitte“; (d) „Übung hinzufügen“: Variante B (gestrichelte Fläche auf jedem Kraft-Schritt). Offen und nicht gebaut: Sollwerte in offenen Sätzen und Satzart an der Satznummer (erst visualisiert, Antwort steht aus).

## Abdeckung

**Abdeckung 4 von 4** beauftragten Punkten gebaut; 2 weitere Punkte (Sollwerte, Satzart) bewusst nicht gebaut, Entscheidung offen.

## Einträge

| Eintrag | Ergebnis | Änderung | Folgenprüfung |
| --- | --- | --- | --- |
| (a) Aktivität erledigt Ausdauer-Termin | gebaut | `weekSlots` (`today.js`) bekommt `activities`; nach den Regeln für Einheiten am selben Tag erledigt eine zählende Aktivität (`counts`) einen offenen Ausdauer-Termin (auch Bonus) am selben Tag (`slot.act`). Start, Plan (`WeekPlan`, `DaySheet`), Kopfzeile, Nachholen und lokale Erinnerungen (`localNotify.js`) reichen die Aktivitäten durch; Go `AssignSlots` (`push/slots.go`) liest dafür `activities` (nur `type`, `intensity`, `started`) und zählt über `ActivityCountsForWho`. Start zeigt die erledigte Zeile mit Piktogramm „Laufen · 30 min · sonstige Aktivität“ und öffnet die Aktivität (`&von=start`) | **Revision** der (G)-Regel „Aktivität erledigt nie einen Termin / hebt keine Erinnerung auf“ (`fachliches.md`), nur für Ausdauer; Kraft-Termine bleiben offen (`TestActivityKeepsReminder`). Tests `today.test`, `localNotify.test`, `TestAssignSlotsActivity`, `TestReminderActivityDone`; `TestPushIgnoresActivityNotes` erlaubt genau diesen Lesezugriff ohne Notiz |
| (b) Gemeinsame Übungsseite | gebaut | `ExerciseSheet.svelte` mit Reitern (Anleitung = `ExerciseInfo`, Verlauf = `ExerciseTrend` + letzte Einheiten + Notiz, Bestwerte = `ExerciseRecords`), ersetzt `ExerciseHelp.svelte` und das Sheet „Verlauf und Notiz“ der Einheit. Einstiege: Einheit (Hilfe → Anleitung, „zuletzt …“/⋯ „Verlauf und Notiz“ → Verlauf), Plan ▸ Übungen und Routinen-Editor (→ Anleitung), Verlauf ▸ Übungen (Liste der trainierten Übungen → Verlauf; `?tab=uebung&u=` öffnet das Sheet; Bestwert aus „Meilensteine“ → Bestwerte). Kennzahlen rein in `exerciseStats.js` | Das Diagramm, die Tabelle und „Meiste Wdh je Gewicht“ zogen aus der Verlauf-Seite in die Komponenten (gleiches Verhalten, gleiche Texte); „Alte Einträge prüfen“ im Reiter Verlauf; Notiz speichert beim Schließen wie vorher (Einheit mit Rückgängig, sonst still). Tests `exerciseStats.test`, angepasst `auswertung.spec`, `disclosure.spec`, `routine-c3.spec` (`altdaten.spec` läuft unverändert über den Reiter Verlauf) |
| (c) Als Routine speichern | gebaut | Abschluss einer freien Einheit: Zeile „Diese Übungen öfter machen? · Als Routine speichern“ (`als-routine`), Sheet `FreeRoutineSheet.svelte` (Name vorbelegt „Routine vom 18.12.“, Vorschau mit den gemachten Sätzen, nur mit Netz), `freeRoutineBlocks` in `freeSession.js` (ein Kraft-Block, Sätze = gemachte Arbeitssätze, Wechsel bleibt Supersatz); danach „Neue Routine „…“ angelegt“ mit Rückgängig (archiviert) | Routinen über `createRoutine` (Format 2, `assignBlockIds`); kein Löschen, nur `archived` (alte Clients); `freeSession.test`, `startsheet.spec` |
| (d) Übung hinzufügen, Variante B | gebaut | Auf jedem Kraft-Schritt einer Einheit mit Routine unter der letzten Karte (über „Danach“) eine gestrichelte Fläche über die volle Breite wie `.add.addex` in „Einheit bearbeiten“, ohne Füllung; gleiche Form in der Übersicht (`.ovadd`); ohne Routine „Übung hinzufügen“ und „Ausdauer hinzufügen“ als zwei Flächen untereinander (nebeneinander bräche „Ausdauer hinzufügen“ bei 360 px um) | keine zweite Hauptaktion (`ersterblick.spec` grün); `einheit-c1.spec` (neuer Test), `startsheet.spec` |

## Folgenprüfung

- **Alte Clients:** keine Schemaänderung, keine Migration. Neue Routinen im Format 2 wie jede andere. Ältere App-Stände werten Aktivitäten für Termine nicht aus und zeigen den Termin weiter offen (harmlos); der Server schickt keine Erinnerung mehr für einen so erledigten Ausdauer-Termin.
- **Offline zuerst:** „Als Routine speichern“ nur mit Netz (Muster M-06, wie „In die Routine übernehmen“); Aktivitäten aus der Warteschlange zählen für Termine mit.
- **Gesundheitsdaten:** Der Server liest für Termine nur Art, Stufe, Dauer und Start einer Aktivität, nie Notiz oder Ø Puls; Mitteilungstexte unverändert.
- **Speicher:** keine neuen `tl-*`-Schlüssel (`tl-vol-dumbbell` zog nur in die Komponente).
- **Datenschutz:** keine neue Fassung nötig (keine neuen Daten, kein neuer Zweck).
- **Bundle:** „Stile gesamt“ 80,1 kB (vor den Korrekturen 80,2), Budget bewusst 80 → 82 kB; Erstaufruf 393,7 von 395 kB.
- **Doku:** `fachliches.md` (Revision der Aktivitäts-Regel), `struktur-backend.md`, `struktur-web-lib.md`, `struktur-web-routes.md`, `CHANGELOG.md`, `BACKLOG.md`.

## Gegenprüfung

Unabhängiger Prüfer ohne Kenntnis des ersten Durchgangs: 16 Funde, keiner blockierend, alle behoben bzw. vermerkt.

- Termine: zählende Aktivität unter 10 min erledigt keinen Termin (wie beim Soll); erst Pflicht-, dann Bonus-Termin (JS und Go gleich); Wochentag im Go über die Ortszeit statt Stunden/24 (Sommerzeit, `TestWeekDayDST`).
- Übungsseite: Reiter nur bei Kraft-Übungen; Notiz wird auch vor Tauschen und „Alte Einträge prüfen“ gesichert; „Bestwerte“ nur mit Arbeitssätzen; Gegengewicht 0 kg bleibt als bester Wert („ohne“, Unit-Test); Tipp im Verlauf folgt nicht dem geöffneten Sheet; Meilenstein öffnet „Bestwerte“.
- Wortliste: Menüeintrag „Hilfe zur Übung“ heißt wie der Reiter „Anleitung“ (Name „Anleitung: <Übung>“; Tests mitgezogen).
- Ohne Routine: beide Flächen untereinander (nebeneinander brach „Ausdauer hinzufügen“ bei 360 px um).
- Rückgängig nach „Als Routine speichern“ markiert die Routine im reaktiven Katalog; scheitert es, sagt ein Hinweis warum (`failReason`), ebenso bei „In die Routine übernehmen“ (gleiches Muster, vorher still).
- Totes CSS entfernt (`.notefield`, `.reps .cloud`).
- Nicht geprüft: Neuplanung der lokalen Erinnerungen der iPhone-App, wenn eine schon hochgeladene Aktivität nachträglich bearbeitet wird (nur in der App, WebKit hier nicht ladbar); vermerkt im Backlog.

iOS: alles reine Web-Oberfläche und Logik im gleichen Build; Sheets, Reiter und gestrichelte Flächen laufen in WKWebView wie die bestehenden. Lokale Erinnerungen der App (`localNotify.js`) berücksichtigen die Aktivitäten schon; kein natives Gegenstück nötig.
