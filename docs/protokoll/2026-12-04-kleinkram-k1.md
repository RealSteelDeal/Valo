# 2026-12-04 · Kleinkram K1: Oberfläche

Paket P17 (Studio-Erkennung, Live-Aktivität, Kleinkram), Schnitt K1 (Konzept Abschnitte 3.3–3.5, Zeile P17-K1 in 7.1).

## Inhalt
- **Drop-Satz im Schritt der Übung:** neue reine Funktion `dropLoad(kg, { assisted, step, snap })` in `web/src/lib/data.js` statt fest auf 2,5 kg gerundet. Ohne Scheiben relativ zum Arbeitsgewicht `kg − n × Schritt` mit `n = max(1, round(0,2 × kg / Schritt))`, nicht unter 0; Gegengewicht `kg + n × Schritt` (bei 0 kg ein Schritt). Scheiben-Übung (nur Gewicht × Wdh): `snapDown(kg × 0,8)`, mindestens Leergewicht, nie über dem Arbeitsgewicht. Beispiele: Schritt 2,5: 60 → 47,5 (wie bisher), Schritt 7: 49 → 42 (bisher 40), Schritt 1,25: 20 → 16,25 (bisher 15), Scheiben 20-kg-Stange: 62,5 → 50, Gegengewicht Schritt 7: 28 → 35. `round25` in der Einheit entfällt.
- **DropSheet:** neues Feld `view.step` (von `openDrop` und `editDrop` aus `stepOf(it.key)`), der kg-Stepper springt im Schritt der Übung (fehlt es, 2,5).
- **Steigerungs-/Rückstufungshinweis als Raster** wie im Musterbuch (`feedback`, „Hinweiszeile Steigerung/Rückstufung“): links das Icon, rechts Titel, Begründung und „Übernehmen“ (44 px) bzw. „übernommen“ untereinander. Der Titel hat damit die volle Breite; der Wert („Ziel 17“, „27,5 kg“, „95 s“) steht in einer eigenen Spanne mit `white-space: nowrap`. Wortlaut unverändert, Farben unverändert (neutral folgt mit R2).
- **Trainingsprofil:** jede der 10 Karten trägt ein Lucide-Icon (20 px, `--icon` wie die Abschnitte der Einstellungen, `aria-hidden`), Zuordnung als Konstante `CARD_ICONS` in der Seite: Erfahrung `award`, Alltag `armchair`, Tage und Zeit `calendar-days`, Ziele `target`, Schwerpunkt `crosshair`, Geräte `dumbbell`, Einschränkungen `shield`, Gesundheit `stethoscope`, Vorlieben `heart`, Daten `database`.
- CLAUDE.md: Drop-Satz-Absatz, `data.js`-Zeile (`dropLoad`), Einheit-Zeile (Hinweis-Raster, Drop im Schritt), Icon-Regel (Trainingsprofil-Karten), E2E-Liste.

## Entscheidungen
- Drop relativ zum Arbeitsgewicht im Schritt der Übung, Scheiben über `snapDown` (Konzept-Entscheidung 12): gleiche Logik wie Rückstufung bzw. Aufwärmsätze; Steckgewichte bleiben erreichbar. Nicht `snapFor` der Aufwärmsätze, weil dessen Rückfall ohne Scheiben absolut auf das Raster rundet und auf mindestens einen Schritt anhebt.
- Scheiben-Vorbelegung nie über dem Arbeitsgewicht (`min(kg, snapDown(…))`): Liegt das Arbeitsgewicht schon unter dem Leergewicht, wäre „mindestens Leergewicht“ schwerer als der Satz selbst (G).
- Gegengewicht nutzt keine Scheiben (Scheibenrechner gilt nur für Gewicht × Wdh), auch wenn für den Schlüssel eine Einrichtung gespeichert ist.
- Hinweis nach Musterbuch-Anatomie statt kürzerer Texte (Konzept-Entscheidung 13): Wortlaut ist in Tests und CLAUDE.md verankert; die Umstellung der Farben auf neutral bleibt bei R2, damit dieser Schnitt klein bleibt.
- Icon-Farbe `--icon` statt `--sup`: R1 ist gemergt, `--sup` gibt es nicht mehr; die Einstellungs-Abschnitte nutzen `--icon`.
- −20 %/+20 % bleiben allgemeines Trainingswissen, nicht fachlich geprüft (unverändert).

## Alte Clients
Keine Daten- oder Schemaänderung. Ältere App-Stände runden Drop-Sätze weiter auf 2,5 kg; gespeichert wird wie bisher `set_logs` mit `type: 'drop'`. Laufende Einheiten älterer Stände brauchen nichts: `view.step` wird beim Öffnen des Sheets gesetzt.

## Prüfung
Sichtprüfung mit Playwright (vite preview, Port 4274) bei 390 und 360 px, hell und dunkel: Hinweise „Steigern auf 62,5 kg“, „Mehr Unterstützung: 32,5 kg“, „Leichter: 47,5 kg“, „Erst mehr Wdh: Ziel 17“, Zustand „übernommen“, Drop-Sheet, Trainingsprofil mit Icons. Titel einzeilig, „Übernehmen“ linksbündig unter der Begründung, kein horizontaler Scroll. Gegenprobe: mit dem alten Flex-Aufbau schlagen die Zeilentests für „Weniger/Mehr Unterstützung“ bei 390 px fehl.

Review: Code- und Design-Review zusammen 0 Befunde, damit 0 umgesetzt und 0 abgelehnt. CLAUDE.md gegen den Code gelesen: `dropLoad` (Schritt, mindestens einer, nicht unter 0, Gegengewicht bei 0 kg ein Schritt, Scheiben über `snapDown` nie über dem Arbeitsgewicht), `view.step` im Drop-Sheet, Hinweis-Raster in der Einheit, `CARD_ICONS` (20 px in `--icon`) im Trainingsprofil stimmen mit der Beschreibung überein; `round25` kommt im Code nicht mehr vor.

Finale Testläufe nach dem Review: Unit 445/445, Build ok, E2E (Port 4174) 202 grün, 1 rot nur wegen des Ports (`push.spec.js` erwartet den Ursprung 127.0.0.1:4173).

## Tests
- Unit 445/445 (neu in `data.test.js`: 3 Tests `dropLoad` – Schritte 2,5/5/7/1,25, mindestens ein Schritt, nicht unter 0, ungültiger Schritt; Gegengewicht inkl. 0 kg; Scheiben inkl. nicht erreichbarem Ziel, Leergewicht, Arbeitsgewicht unter der Stange). `whitespace.test.js` grün.
- Build ok.
- E2E (lokal Port 4174): 202 grün, 1 rot nur wegen des Ports (`push.spec.js` „Aktivieren, Test senden, Ausschalten“ erwartet den Ursprung 127.0.0.1:4173, läuft in der CI). Neu in `studio.spec.js` 4 Tests (Drop-Vorbelegung bei eigenem Schritt 7 kg = 42, Stepper ±7; Titel jedes Hinweistyps – Steigern, Mehr Wdh, Leichter, Erst mehr Wdh, Länger halten, Weniger/Mehr Unterstützung – bei 390 und 360 px auf einer Zeile über `Range.getClientRects`, Wert nicht umbrochen, „Übernehmen“ ≥ 44 px), in `coach.spec.js` 1 Test (10 Karten-`h2` mit je einem 20-px-Icon).

## Offen
Keine.
