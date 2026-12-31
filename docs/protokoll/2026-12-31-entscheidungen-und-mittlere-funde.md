# Dreizehn Entscheidungen und die mittleren Funde der Oberflächenprüfung (31. 12. 2026)

Auftrag (Lukas, 31. 12. 2026, zu einer Seite mit 13 offenen Entscheidungen samt Bildern): „Entscheidungen: alles wie empfohlen.“

## Die Entscheidungen

| Nr. | Entschieden | Umsetzung |
| --- | --- | --- |
| 1 | „+“ als gestrichelte Kachel statt Zeile „+ Satz“ | `SetsCard.svelte`: Kachel am Ende des Rasters, Name „Satz: weiteren Satz zu … anlegen“ |
| 2 | Gerätewerte im Abschluss wie auf der Karte | `FinishView.svelte`: zwei Hauptwerte offen, der Rest hinter „Weitere Werte“; Eingetragenes öffnet sie und steht am Knopf (`moreLabel`) |
| 3 | Eigenes Wort je Stufe der Anstrengung | `metrics.js` (`RPE_BETWEEN`) |
| 4 | Ziel bis 1 kg daneben gilt als gehalten (F) | `body.js` (`GOAL_HOLD_KG`, `goalStand`), ebenso Planvorschlag, Prognose und Tipps |
| 5 | „Keine Angabe“ einzeilig | `Segment.svelte` (`fit`) |
| 6 | Wochenrückblick mit Ausblick | Mitteilung am Sonntag nennt die Termine der nächsten Woche, in Pausenwochen entfällt sie (App, iPhone-App, Server) |
| 7 | Tagesform vor dem Start | wird nicht gebaut |
| 8 | Untergrenze beim Kürzen | bleibt |
| 9 | Passphrase ändern ohne neuen Datenschlüssel | bleibt |
| 10 | Lücken im Datenschutztext | gesammelt im Backlog, Änderung erst nach der fachlichen Prüfung |
| 11 | 185 mittlere Funde vom 23. 12. gegen die heutige App prüfen | siehe unten |
| 12 | Prüfkatalog: nur, was ein Test von selbst prüft | siehe unten |
| 13 | Umbau für mehr Tempo | wartet |

## Mittlere Funde: 185 von 185 geprüft

| Bereich | Funde | schon gelöst oder überholt | jetzt behoben | Frage an Lukas | Datenschutztext | Backlog |
| --- | --- | --- | --- | --- | --- | --- |
| Einheit | 30 | 8 | 17 | 3 | 0 | 2 |
| Einstellungen und Konto | 46 | 20 | 21 | 3 | 1 | 1 |
| Start und Plan | 48 | 6 | 35 | 7 | 0 | 0 |
| Übergreifend | 29 | 3 | 17 | 2 | 7 | 0 |
| Verlauf und Körper | 32 | 13 | 12 | 7 | 0 | 0 |
| **Summe** | **185** | **50** | **102** | **22** | **8** | **3** |

- **Schon gelöst oder überholt:** E-012 · E-026 · E-029 · E-031 · E-036 · E-037 · E-038 · E-039 · K-006 · K-007 · K-008 · K-009 · K-010 · K-012 · K-014 · K-015 · K-017 · K-018 · K-019 · K-023 · K-024 · K-025 · K-031 · K-045 · K-046 · K-047 · K-048 · K-049 · S-008 · S-026 · S-032 · S-033 · S-048 · S-049 · U-003 · U-004 · U-028 · V-004 · V-005 · V-011 · V-024 · V-027 · V-028 · V-029 · V-030 · V-031 · V-032 · V-033 · V-034 · V-035
- **Jetzt behoben:** E-010 · E-011 · E-013 · E-014 · E-016 · E-017 · E-019 · E-020 · E-021 · E-023 · E-024 · E-025 · E-027 · E-028 · E-030 · E-033 · E-035 · K-005 · K-013 · K-020 · K-022 · K-026 · K-028 · K-029 · K-030 · K-032 · K-033 · K-034 · K-035 · K-036 · K-037 · K-038 · K-039 · K-040 · K-041 · K-042 · K-043 · K-044 · S-002 · S-003 · S-004 · S-005 · S-006 · S-007 · S-009 · S-010 · S-011 · S-012 · S-013 · S-014 · S-016 · S-017 · S-018 · S-019 · S-020 · S-021 · S-022 · S-023 · S-024 · S-025 · S-028 · S-029 · S-030 · S-031 · S-035 · S-037 · S-039 · S-040 · S-041 · S-042 · S-043 · S-044 · S-047 · U-002 · U-007 · U-008 · U-009 · U-010 · U-011 · U-012 · U-013 · U-014 · U-015 · U-016 · U-024 · U-025 · U-026 · U-027 · U-029 · U-030 · V-006 · V-007 · V-008 · V-009 · V-010 · V-012 · V-014 · V-015 · V-016 · V-018 · V-019 · V-021. Teilweise: E-015 (Quellen bleiben offen sichtbar), K-016 (gemeinsamer Feldbaustein bleibt im Backlog).
- **Frage an Lukas (Geschmack oder Verhalten), mit Bildern:** E-018 · E-022 · E-034 · K-004 · K-021 · K-027 · S-015 · S-027 · S-034 · S-036 · S-038 · S-045 · S-046 · U-005 · U-006 · V-013 · V-017 · V-020 · V-022 · V-023 · V-025 · V-026
- **Datenschutztext, gesammelt:** K-011 · U-017 · U-018 · U-019 · U-020 · U-021 · U-022 · U-023
- **Backlog:** E-032 (größere Anzeige für den laufenden Halte-Timer) · E-015 und K-016, beide zum Teil behoben (offen: Quellen im Abschluss zuklappen, gemeinsamer Baustein für Zahlfelder mit Einheit)

Die Nummern stehen im Bericht vom 23. 12. 2026 (Projektdateien `pruefung-2026-12-23/`).

### Was man merkt

- **Start und Plan:** Beim Laden steht ein Gerüst statt „Ruhetag“ oder „0 von …“. In einer Pausenwoche nennt „Diese Woche“ das gekürzte Soll. Der Pausengrund steht in einer Zeile direkt unter dem Vorschlag, der Monatskalender streift auch künftige Pausentage.
- **Einheit:** „Ohne Timer erledigt“ steht im Ring, Hinweise liegen nicht mehr auf der Reserve-Frage, gesperrte Knöpfe sehen überall gleich aus.
- **Warum-Sheets:** kurzer Titel, die Frage als erster Satz, Aktionen fest unten.
- **Hochladen:** „1 Einheit nicht hochgeladen“ mit Grund und Uhrzeit des letzten Versuchs, über die volle Breite.
- **Verlauf und Körper:** Diagramme mit Einheit, Legende und beschrifteten Linien, Routinen überall mit demselben Namen (auch im Filter, in der Schulter-Tabelle und beim Teilen).
- **Einwilligung:** auf der Pflichtseite steht die Einwilligung zuerst, ältere Änderungen sind zugeklappt. Der Wortlaut der Einwilligung ist unverändert.
- **Fehlertexte** nennen den nächsten Schritt, auch die des Servers („Bitte in der App einwilligen.“).

## Dabei gefunden und behoben

- **Verworfene Änderungen kamen wieder.** Wer eine Einheit bearbeitet, die Seite verlässt und „Änderungen verwerfen“ wählt, sah beim nächsten Öffnen „Nicht gespeicherte Änderungen von heute …“. Der Entwurf wird jetzt mit verworfen. Dasselbe Muster geprüft: Aktivität und Trainingsprofil haben keinen Entwurf, die Routine fragt beim Verlassen nicht, sondern behält ihn absichtlich.
- **Der Hinweis „Satz 1 … Rückgängig“ lag weiter auf der Reserve-Frage.** Ohne laufende Pause saß er zu hoch, weil die Höhe des unsichtbaren Pausen-Panels mitzählte (`einheit/+page.svelte`). Test in `einheit-karte.spec.js`.
- **„Versagen“** hatte einen zweiten Kasten um die Trefferfläche, **„Aktive kcal“** zeigte ohne Einheit „Bereich 0–0 kcal“, der Entwurf einer Routine nannte nur die Uhrzeit, auch wenn er von gestern war.

## Prüfkatalog

Aus den 86 Vorschlägen sind als Test übernommen (Tabelle in [`pruefkatalog.md`](../pruefkatalog.md)):

- `regeln.test.js`: Schätzungen „ca.“ statt „≈“, „/min“ mit geschütztem Leerzeichen, Apostroph, Anführung und Auslassungszeichen, „Jänner“, Leerstände in der Einzahl, Fehlertexte am Feld, dieselben Textregeln für die Texte des Servers.
- `umbruch.spec.js`: bei 360 px kein Trennpunkt am Zeilenrand und keine Zahl ohne Einheit; bei 810 und 1280 px fluchtet die feste Leiste mit dem Inhalt, Fließtext bleibt unter 80 Zeichen je Zeile.

Die übrigen brauchen ein Urteil und werden nicht verbindlich.

## Unabhängige Gegenprüfung

14 weitere Funde, 13 behoben:

- „Rückgängig“ nach dem Löschen eines eigenen Messwerts stellt ihn wieder her.
- Zwei Geräte: Die Rückfrage nennt nur Sätze, die sich wirklich widersprechen.
- „Woche planen“: „Rückgängig“ verschwindet, sobald danach etwas anderes geändert wurde, statt es mit zurückzunehmen.
- Fehlen Angaben für die kcal, nennt die App nur die fehlenden (`kcalGap`).
- Ein Ausdauer-Teil, der nach wenigen Sekunden abgehakt wird, zählt mit der geplanten Dauer.
- Passwort vergessen ohne Netz, eine abgewiesene Einheit mit Entwurf und der Plan ohne geladenen Übungskatalog nennen den richtigen nächsten Schritt.
- Dazu Texte, Zählung in diesem Protokoll, Referenz und zwei Tests.

Bewusst belassen: Der Ausblick im Wochenrückblick nennt für Konten ohne eigenen Plan die Termine des Standardplans, weil genau zu diesen Zeiten auch die Erinnerungen kommen.

## Folgenprüfung

Je Muster überall gesucht und mitgezogen: „≈“, „/min“, „vorbelegt“, „Distanz“, „zustimmen“, Routinennamen über `routineLabel`, gesperrte Hauptknöpfe, Hochladen-Texte. Referenz, Wortliste in `CLAUDE.md` und das Konzept der Mitteilungen folgen. In sichtbaren Texten keine weiteren Fundstellen; in Code-Kommentaren und Feldnamen (`distance_km`) bleiben die alten Wörter.

iOS: gleicher Build, kein natives Gegenstück nötig. Der Ausblick im Wochenrückblick steht auch in den lokal geplanten Mitteilungen der iPhone-App. Am Gerät ungeprüft.

Budget: Skripte 900 → 905 kB (gemessen 902,1), Stile 98,9 von 99, Erstaufruf 393,6 von 395.

## Prüfung

Unit 2033 von 2033, lint und svelte-check ohne Befund, Go-Tests grün, Browser-Tests (Chromium) nach dem Nachziehen der geänderten Texte alle grün. WebKit läuft in der CI. Die 22 Fragen an Lukas sind zu 18 zusammengefasst (K-004 mit S-027, E-034 mit S-038; S-045 und V-022 haben sich inzwischen erledigt), Bilder in den Projektdateien `geschmacksfragen-2026-12-31/`.
