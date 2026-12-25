# Größere Umbauten im App-Code, Teil 1: Einheit aufteilen (25. 12. 2026)

Auftrag: Lukas hat am 23. 12. 2026 „den kompletten App-Code nachziehen und die Empfehlungen auch bauen“ freigegeben und am 25. 12. 2026 die größeren Umbauten gestartet („Bitte einplanen und starten sobald es passend ist.“). Offen aus dem Code-Review Frontend waren: große Dateien schneiden (EINHEIT-16, SEITEN-27), doppelte Helfer zusammenlegen, 51 nur von Tests genutzte Exporte, zwei wacklige Tests. Dieses Protokoll gilt für Teil 1: die Seite der Einheit und den wackligen Test `konto.spec.js:336`. Teil 2 (Doppeltes, Test-Exporte) und Teil 3 (Start, Bearbeiten, Einstellungen) folgen als eigene PRs.

Kein Verhalten und kein Aussehen soll sich ändern. Deshalb ist der Kern der Prüfung ein Vergleich alt gegen neu, nicht ein Urteil über Gestaltung.

## Inventar

Seite `web/src/routes/einheit/+page.svelte` vor dem Umbau: 3778 Zeilen (Skript 2540, Markup 760, Stile 460), 429 Einheiten im Skript (66 Zustände, 82 abgeleitete Werte, 238 Funktionen), 369 Stilregeln. Fast jede Einheit hängt am Zustand der Seite; ein Schnitt nach Funktionen hätte den Zustand zerrissen.

| Teil | Zeilen | Inhalt | Zustand |
| --- | --- | --- | --- |
| `+page.svelte` | 2824 | Zustand und Abläufe (Schritt, Pause, Timer, Beenden, Speichern anstoßen, Verwerfen), alle `$effect`, Pausenleiste, Titel und Rahmen der Schritte, Schrittleiste | alles, was einen Schrittwechsel oder „Zurück“ aus dem Abschluss überleben muss |
| `context.js` | 8 | `setSession`/`useSession` | keiner |
| `SessionHeader.svelte` | 141 | Kopf mit Pillen, Uhr, ✕, Fortschrittsbalken | Blase „Kein Netz“ |
| `TimerCard.svelte` | 189 | Ausdauer- und Zeit-Karte | keiner |
| `DevicePick.svelte` | 29 | Gerätewahl, in Timer-Karte und Abschluss (vorher zweimal ausgeschrieben) | keiner |
| `SetsCard.svelte` | 216 | Regler, Aufwärmsätze, Satzkacheln, Hinweiszeile | keiner |
| `StepperCol.svelte` | 35 | ein Regler mit −/+ und Beschriftung (vorher siebenmal ausgeschrieben) | keiner |
| `LastBox.svelte` | 31 | „Werte von zuletzt“ | keiner |
| `SetEditSheet.svelte` | 81 | „Satz n ändern“ | keiner |
| `SkipSheet.svelte` | 30 | Rückfrage beim Überspringen eines Satzes | keiner |
| `FinishView.svelte` | 483 | Abschluss samt Speichern | keiner (siehe Gegenprüfung) |

Bauweise: Die Seite reicht Zustand und Funktionen über den Svelte-Kontext. Veränderliche Werte stehen dort als Getter, die Teile lesen sie als `const x = $derived(e.x)`; feste Funktionen und Konstanten werden einmal entnommen. Ein Teil schreibt Seitenzustand nur über einen Setter im Kontext, `live.s` weiter nur mit `persist()`. So zog das Markup wortgleich um.

Bewusst in der Seite geblieben: die Pausenleiste (hängt an drei Effekten der Seite, die ihre Höhe messen), Titel und Rahmen der Schritte, die Schrittleiste, alle Abläufe.

## Wackliger Test `konto.spec.js:336`

Ursache lag in der App, nicht im Test: Das zweite Gerät landet nach dem Löschen des Kontos auf `/?konto=entfernt`, und das Layout lud dort ein zweites Mal neu, während der Test las. Jetzt lädt das Layout nicht noch einmal, wenn es schon auf der Hinweisseite steht (`cameGone`). Der Test wartet am Ende auf den geleerten Speicher (`expect.poll`). 40 von 40 Läufen grün.

Folgenprüfung: Der zweite Hinweis `/?konto=geloescht` (eigenes Löschen) ist nicht betroffen und unverändert. Andere Stellen mit `location.replace(GONE_URL)`: keine weiteren Fundstellen.

## Prüfung

Abdeckung: 10 von 10 neuen bzw. geänderten Dateien der Einheit, 128 von 128 Zuständen der Landkarte je Modus.

| Prüfung | Ergebnis |
| --- | --- |
| Lint, Typprüfung | ohne Meldung |
| Unit-Tests | 1879 von 1879 |
| Build und Budgets | Skripte 831,2 von 880 kB, Stile 89,4 von 90 kB (vorher 89,2), Erstaufruf 407,2 von 425 kB |
| Aufbau und Stile alt gegen neu, hell | 111 von 128 gleich |
| dunkel | 117 von 128 gleich |
| 360 px | 115 von 128 gleich |
| E2E Chromium (ganzer Lauf, vor dem Umsetzen auf den Stand des Sammel-Release #253) | 845 von 846; `vorschlaege.spec.js:47` (Startseite, nicht die Einheit) fiel einmal, allein 40 von 40 |
| E2E Chromium nach dem Umsetzen (52 Dateien mit Bezug zur Einheit) | 483 von 483 |
| Nach dem Umsetzen | eslint und svelte-check ohne Meldung, Unit-Tests 1938 von 1938, Budgets Skripte 841,6/880, Stile 89,7/90, Erstaufruf 412,0/425, größte Datei 77,7/82; `LastBox.svelte` nimmt das Symbol unter dem neuen Namen `rotate-ccw-clock` (Lucide 1.89) |

Der Vergleich nutzt einen neuen Abzug je Zustand (`ATLAS_DOM=1`, `tests/atlas/shot.js`): Aufbau, Maße und berechnete Stile aller Elemente. Bilder taugen dafür nicht, weil Uhr, Ring und Pausenleiste nie gleich stehen (50 von 256 Bildern weichen schon zwischen zwei gleichen Builds ab).

Die 41 abweichenden Zustände, einzeln durchgesehen:

- Zufallstexte des Trainers (Bestwert, Halbzeit, Aufwärmen, Titel der Zusammenfassung) und die Zeilenhöhe, die an ihrer Länge hängt.
- Zeitpunkt einer laufenden Animation (`--undo-delay` um wenige Millisekunden, `opacity` beim Einblenden).
- Zwei Zustände bei 360 px an einer Sekundengrenze (Übergangs-Pause nach dem Timer, kompakter Kopf): Sie kippen auch im unveränderten Stand von Lauf zu Lauf (alt 1 von 2, neu 2 von 3 Läufen).

Eine echte Abweichung hat der Vergleich nach dem ersten Schnitt gefunden und sie ist behoben: `.checkq` war mit dem Abschluss umgezogen, „Satz ändern“ brauchte die Regel aber auch.

Nicht geprüft: WebKit lokal (nur in der CI). Zwei Tests der Landkarte sind schon auf `main` veraltet und brechen vor ihren letzten Aufnahmen ab („Abschluss, Akkordeons …“ am Dialog „Einheit“, „Menü ⋯: Mit nächster Übung im Wechsel …“ an `.bhinfo`); die Zustände dahinter deckt nur E2E ab (`abschluss.spec.js`, `session.spec.js`). Steht im BACKLOG.

## Gegenprüfung (unabhängig, ohne Kenntnis des ersten Durchgangs)

Auftrag: jede neue Datei gegen den alten Abschnitt, gezielt nach Stellen, an denen sich Verhalten oder Aussehen doch ändert (Reaktivität, Zustand in ab- und angemeldeten Teilen, Stile über Komponentengrenzen, Markup, Abläufe, stumpfe Tests). Ergebnis: Zeilenabgleich wortgleich bis auf Importe, Kontext und Aufrufe; alle 369 alten Stilregeln liegen bei ihrem Markup; alle sieben Regler stimmen in Attributen und Reihenfolge.

| Fund | Folge | Erledigt |
| --- | --- | --- |
| `saveError`, `noteOpen`, `saving` lebten im Abschluss-Teil, der bei „Zurück“ abgebaut wird | Fehlertext und offene Notiz wären nach „Zurück“ und erneutem Beenden weg, der Knopf während eines laufenden Speicherns wieder frei | alle drei zurück in die Seite, über den Kontext gereicht |
| `stats.test.js` las nur die Seite | Prüfung „kein `buildEntries` mit roher Outbox“ sah den Abschluss nicht mehr | liest die Einheit samt Teilen |
| `cardline.test.js` Reihenfolge Markierung vor Hinweiszeile | über die zusammengesetzte Quelle immer wahr | prüft jetzt in der Seite gegen `<SetsCard>` |
| `voice.test.js` las nur die Seite | ein späterer Aufruf in einem Teil bliebe ungeprüft | liest die Einheit samt Teilen |
| `.rm` in der Seite tot | keine | entfernt |

Offen geblieben und bewusst so: Läuft das Speichern mit Pulsgurt gerade (`await hrm.samplesWithin()`) und tippt man in diesem Moment „Zurück“, rechnet der abgebaute Teil mit dem Stand von vorher zu Ende. Das Ergebnis ist im Normalfall dasselbe wie früher; nur wenn in genau diesem Fenster ein anderes Gerät die Einheit übernimmt, legt dieses Gerät sie jetzt noch ab, statt mit einem Fehler abzubrechen. Doppelt gespeichert wird nicht (gleiche `client_id`).

## Folgenprüfung

- Tests, die den Quelltext der Seite lesen: 18 Unit-Tests in 9 Dateien nachgezogen, neuer Helfer `tests/helpers/einheitSource.js` (Seite und Teile als ein Text). Ausnahmelisten in `regeln.test.js` (feste Schriftgrößen) und `themeColor.test.js` (Ränder) zeigen auf die neuen Dateien.
- Listen, die jede Komponente erfassen (`regeln`, `whitespace`, `bausteine`, `vereinheitlichen`): lesen `src` rekursiv, die neuen Dateien sind dabei. Keine weiteren Fundstellen.
- Doku: `docs/referenz/struktur-web-routes.md` (Aufbau der Einheit), `struktur-tests-und-rest.md` (Helfer, `ATLAS_DOM`).
- Speicher auf dem Gerät, Kontofelder, Outbox, Mitteilungen, Texte: nichts geändert.
- Nebenfund: `svelte-check` meldet in der Seite der Einheit keine ungenutzten Stilregeln, auch nicht im alten Stand (eine Probe-Regel bleibt ohne Meldung; in den kleinen Teilen schlägt die Prüfung an). Tote Regeln dort findet also nur ein Abgleich der Klassen. Steht im BACKLOG.
- `fortschritt.spec.js:268` (wacklig laut Paket 5): hier nicht nachstellbar, 12 von 12 einzeln und 54 von 54 im ganzen Spec. Bleibt im BACKLOG mit diesem Ergebnis.

iOS: gleicher Build in der iPhone-App, kein nativer Teil berührt. Der Thread „Native Funktionen der iPhone-App“ hängt sich an die Einheit: Zustand und Abläufe (Schritt, Pause, Timer, Beenden, Speichern, Verwerfen) bleiben in `+page.svelte`, der Kopf liegt in `SessionHeader.svelte`.
