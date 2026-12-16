# Bedienung C2 „Einheit-Karten und Übungsbilder“ (16. 12. 2026)

Bauauftrag C2 aus der zweiten Baurunde (`BAUAUFTRAG-C.md`): Übungsbilder als Bildfolge (L-E36, Entscheidung Lukas 16. 12.: ja), Hinweis auf alle Bildnachweise (L-E35), Ausdauer-Karte (L-E18), Rest von L-E03 (offene Pulszeile im Abschluss), Dehn-Halte-Timer (L-E27), Rest von L-E06 (Volumen, Scheibenrechner und CSV je Hantel), L-E38 (nur Text) und Ausdauer mit der Uhr (L-E40).

**Abdeckung: 8 von 8** Einträgen gebaut, davon 7 vollständig und 1 angepasst (L-E38: nur der Text, das prozentuale Zurücksetzen bleibt ohne geprüfte Quelle draußen).

## Je Eintrag

| Eintrag | Stand | Was | Folgen geprüft | iOS |
| --- | --- | --- | --- | --- |
| L-E36 | gebaut | Bildfolgen spielen im Sheet von selbst, 1 s je Bild (`FRAME_MS`, G), erst wenn alle Bilder der Folge geladen sind (`loadSvg`, kein Vorab-Cache), nur sichtbar (IntersectionObserver, `visibilitychange`). Tipp aufs Bild, Tipp auf eine Ziffer im Segment „Bild der Bildfolge“ oder Aufklappen des Nachweises hält an; daneben Knopf „Anhalten“/„Abspielen“ (44 px, Name „Anhalten: Bildfolge“). Bei reduzierter Bewegung stehend mit „Abspielen“. Kurz-Nachweis nennt alle Urheber der Folge (`sequenceCreditLine`), Dateien unverändert. Regel in `docs/konzepte/medien.md` (Nutzerentscheidung 16. 12. 2026, ersetzt „kein automatisches Abspielen“) und `CLAUDE.md` nachgezogen. | WCAG 2.2.2 (Pause-Weg), `medien.spec.js` (Autoplay, Anhalten per Ziffer und Bild, reduzierte Bewegung), CSP unverändert (keine neue Quelle) | WKWebView: `prefers-reduced-motion` folgt der iOS-Einstellung „Bewegung reduzieren“; IntersectionObserver ab iOS 12.2 |
| L-E35 | gebaut | Außerhalb von `/einheit` Link „Alle Bildnachweise“ auf `/einstellungen/bildnachweise#m-<ordner>` (Anker der Übung); in der Einheit nur Text „Alle Bildnachweise: Einstellungen, Über die App“, damit kein Tipp die Einheit verlässt. Gilt für jede Hilfe mit Bild (Picker, Trainingsprofil, Nachtragen). | Anker vorhanden (`medien.spec.js` prüft URL `#m-lz`) | gleicher Build |
| L-E18 | gebaut | Gerät vorbelegt in der Reihenfolge Blockvorgabe, Gerät derselben Rolle aus der letzten Einheit dieser Routine, `tl-cardio-last`, zuletzt genutzt in der Rolle (`prefillDevice`, gleiche Reihenfolge wie beim Nachtragen, L-V08). Nach der Wahl klappt die Liste zu auf „<Gerät> · Ändern“. Nach dem Start nur „Ø Puls“ (aus L-E03) und die zwei wichtigsten Werte offen, Rest hinter „Weitere Werte (n)“ (`splitFields`). | Nachtragen nutzt dieselbe Funktion (Blockvorgabe geht jetzt auch dort vor der letzten Einheit; vorher umgekehrt); `cardio-bilder.spec.js`, Hilfe `actGroup` öffnet auch „Ändern“ | gleicher Build |
| L-E03 (Rest) | gebaut | Abschluss: je Ausdauer-Teil eine offene Zeile „Ø Puls … /min“ (Platzhalter „vom Gerät“) unter dem Teil statt im Akkordeon; der Teaser nennt keinen Puls mehr (keine Dublette). Feld auf der Timer-Karte stammt aus B1. | Pulsgurt-Vorbelegung (`applyHr`) füllt weiter nur leere Felder | Pulsgurt nur in der App, Verhalten unverändert |
| L-E27 | gebaut | Runder Knopf „30 s“ vor dem Haken jedes Dehn-Items mit Sekunden (`HoldTimer.svelte`, `hold.js`): Ring im Item, je Seite bzw. Runde („Seite 2“), Ende mit kurzem Ton `hold` und Haptik, nach der letzten Runde Haken von selbst, kein Selbstsprung (M-02). Haken von Hand bleibt. Nach dem ersten Haken eines Blocks „Rest weglassen“ (Wortliste M-09, G10 A; statt „Rest überspringen“ aus dem Eintrag), danach „Rest heute weggelassen.“ mit „Doch machen“; weggelassene Items „nicht gemacht“ in Planzeile und Übersicht (`live.s.omit`, in `MAP_KEYS`). | `progress.js` zählt Weggelassenes nicht als offen; `liveMerge`; alte Clients ignorieren `omit` und zeigen die Items offen; Timer flüchtig (nicht in `tl-live`) | Haptik über vorhandenes `haptic()` (in der App nativ, im Browser `vibrate`); Ton per Web Audio wie die Pause |
| L-E06 (Rest) | gebaut | Volumen ×2 bei „kg je Hantel“ (`volumeFactor`, G) in Einheit, Bearbeiten und Verlauf (aus den Sätzen, damit rückwirkend); Verlauf mit Info-Knopf „So wird das Volumen gerechnet“ und einmaligem Hinweis „Volumen zählt jetzt beide Hanteln.“ (`tl-vol-dumbbell`, Gerät). Scheibenrechner „Scheiben je Hantel – …“, „An jedem Ende: …“, „Griff der Hantel“, Zielgewicht je Hantel. CSV: neue letzte Spalte „Bezug“ (`kg je Hantel` usw.). Standardschritt je Bezug kam schon in B1. | `sessions.volume` älterer Einheiten bleibt wie gespeichert (Listen rechnen aus Sätzen); CSV-Spalte am Ende, damit bestehende Auswertungen nicht verrutschen; `storageInfo.js`/`DEVICE_KEYS` | gleicher Build |
| L-E38 | angepasst | Nur Text: „Nach n Wochen Pause: erst mit 60 kg“ (Wochen abgerundet, `breakHold` in `data.js`, Grenze `LONG_BREAK_DAYS` 14, F); Info-Text „allgemeines Trainingswissen, nicht fachlich geprüft“. Nicht gebaut: prozentuales Zurücksetzen (keine Quelle in `sources.js`, Grenze des Auftrags). | Unterstützte Übungen und andere Hinweisarten unverändert | gleicher Build |
| L-E40 | gebaut | Sonstige Aktivität mit optionalem Feld „Ø Puls (/min)“ (Prüfung wie Puls beim Verlassen, `activity.js`, `activityOutbox.js`), Liste „· Ø Puls 142“; Migration `1798819301_activity_avg_hr.js` (ganz, 0–230, 0 = keine Angabe), Export-Allowlist, CSV in „Ø Puls“ ohne Pulsquelle. Nachtragen: Minuten leer mit „geplant N“ (aus B3), Speichern ohne Minuten fragt am Feld „Wie viele Minuten warst du unterwegs? Geplant waren N.“ Datenschutz-Fassung 17 (`POLICY_VERSION` JS und Go, `POLICY_DATE` 16. 12. 2026, `ENCRYPTION` und `DATA_CATEGORIES` nennen den Puls, `POLICY_CHANGES[17]`). Nicht gebaut: Übernahme aus Health/Garmin (iOS-Phase). | `TestExportAllowlistMatchesSchema`, `TestPushIgnoresActivityPulse` (neu), `consentText.test.js`, Mock auf Fassung 17; Puls nie in Mitteilungen, Push oder Health | Health-Import später nativ (`Health`-Plugin), bis dahin Eingabe |

## Entscheidungen und Abweichungen

- Bildfolge: Aufklappen des Nachweises hält an (der Text soll beim Lesen nicht wechseln). Die Ziffern bleiben Radiogruppe mit `use:radioGroup` (über `Segment`).
- Vorbelegung des Geräts: Die Blockvorgabe geht vor der letzten Einheit (eine feste Vorgabe der Routine ist der Wille des Nutzers); das gilt jetzt auch im Nachtragen.
- „Rest weglassen“ statt „Rest überspringen“: Wortliste M-09 (B0) unterscheidet „Später“ (kommt wieder) von „weglassen“ (nicht gemacht); hier bleibt das Item nicht gemacht.
- L-E38: Wochen abgerundet (20 Tage = „2 Wochen“), damit die Zeile nie mehr Pause nennt, als war.
- Ø Puls einer Aktivität liegt unverschlüsselt am Server wie die übrigen Aktivitätsfelder; deshalb neue Datenschutz-Fassung 17 (Muster M-10).

## Querbezüge (Dateien anderer Pakete)

- `web/src/routes/einheit/+page.svelte` (C1 arbeitet dort ebenfalls): Ausdauer-Karte, Abschluss-Pulszeile, Halte-Timer, Rest weglassen, Scheibenrechner, L-E38-Text.
- `web/src/routes/verlauf/+page.svelte` (C4): Volumen-Faktor und Info-Knopf.
- `web/src/lib/edit.js` (C4 Bearbeiten/Nachtragen): Volumen-Faktor, `prefillDevice`, Minuten-Frage.
- `web/src/lib/liveMerge.js` (`MAP_KEYS` + `omit`), `progress.js`, `storageInfo.js`, `account.js` (`DEVICE_KEYS`).
- Datenschutz: `privacy.js`, `consent.js`, `backend/account/account.go` auf Fassung 17; erhöht ein anderes Paket die Fassung ebenfalls, beim Zusammenführen auf eine Fassung einigen.
- `tests/helpers/mock-api.js` (Fassung 17, `actGroup` öffnet auch „Ändern“), E2E-Specs mit Fassung 16 → 17 (freunde, coach, katalog, willkommen).
- Nicht angepasst: `GearSheet` „Leergewicht (Stange oder Schlitten)“ (C4); Bearbeiten zeigt Volumen ×2 ohne eigene Erklärung (Backlog).

## Folgenprüfung

- Alte Clients: `activities.avg_hr` additiv (alte Clients senden nichts, Server-Standard 0); `live.s.omit` wird von alten Ständen ignoriert; CSV-Spalte nur angehängt.
- Gesundheitsdaten: Puls der Aktivität nie in Mitteilungen/Push (Test), nicht nach Health; CSV ohne Pulsquelle.
- Barrierefreiheit: Namen beginnen mit dem sichtbaren Text („30 s: halten starten, …“, „Weitere Werte (2): …“, „Anhalten: Bildfolge“); Touch-Ziele 44 px.
- Wortliste: „weglassen“, „Ø Puls“, „Anstrengung“; geschützte Leerzeichen zwischen Zahl und Einheit.

## Tests

- Unit: `tests/unit/bedienungC2.test.js` (neu, 9 Tests) und angepasste `stats`, `activity`, `consent`, `consentText`, `hrImport`, `invite`.
- E2E: neu `dehnen.spec.js` (Halte-Timer je Seite, Haken von selbst, „Rest weglassen“, „nicht gemacht“); `medien.spec.js` (Autoplay, Anhalten, reduzierte Bewegung, Link), `cardio-bilder.spec.js`, `ui.spec.js`, `cardio-werte.spec.js` (zugeklappte Wahl, „Weitere Werte“, Hilfe `chooseAct`), `disclosure.spec.js` (Pulszeile), `auswertung`/`aktivitaet` (Spalte „Bezug“), Fassung 17 in datenschutz/fotos/freunde/coach/katalog/willkommen.
- Ergebnis lokal (Chromium, Port 4312): voller Lauf 693 von 711, danach alle 16 C2-bedingten Ausfälle angepasst und die betroffenen Specs grün (137 + 8 + 1); offen nur `push.spec.js` (Origin-Port der lokalen Konfiguration, wie in früheren Protokollen) und `jahr.spec.js` „schnell weitergetippt“ (Zeitlimit unter Last, bekannt). Unit 1500 von 1500, lint, check, build, `go vet`, `go test` grün.
- Go: `TestPushIgnoresActivityPulse` (neu), `TestExportAllowlistMatchesSchema`.

## Screenshots

`/home/user/bundle/bau/c2/` (390 × 844 und 360 px, hell und dunkel).
