# 2026-12-06 · Korrektur B1: Befunde B1–B15 der Komplettprüfung (Teil B, Design)

Korrekturpaket aus der Komplettprüfung Teil B, Schwere „hoch“ und „mittel“ (B1–B15). Jeder Befund wurde am aktuellen Code (nach Korrektur A1, #120) nachgeprüft. Alle 15 trafen noch zu und sind behoben, jeweils mit einem Test, der vorher scheiterte. Der Abschnitt „Verworfen/gewollt“ der Prüfung bleibt unangetastet. Die Befunde B16–B49 („niedrig“) gehören nicht zu diesem Paket. Mit Korrektur A2 (Befunde A18–A52, parallel gebaut) überschneidet sich keiner von B1–B15; über Korrektur A2 entfällt deshalb nichts.

## Inhalt
- **B1 Einheit: eine gefüllte Hauptaktion je Moment:** Läuft eine Pause bzw. Übergangs-Pause (`restOn`), ist „Weiter“ im Pausen-Panel die eine. Timer-Knopf und unterer Knopf („Weiter ›“ bzw. „Beenden“) stehen dann als Rahmen. Ohne Pause bleibt es wie bisher: Timer „Start“/„Pause“ oder der untere Knopf, sobald der Schritt erledigt ist. Das „Weiter“ im Panel ist jetzt so hoch wie „−15 s“/„+15 s“ daneben: Der Rand der Block-Klasse `.skip` stauchte es (in der Sichtprüfung gefunden).
- **B2 Hauptaktion 48 px:** In `app.css` (`@layer base`) setzen `.primary, .danger` bzw. `.secondary, .danger-out` ihre Höhe ohne `:where()`. Vorher hatten sie die Spezifität 0, und die Grundregel `button, .btn { min-height: 44px }` gewann. Die Sonderhöhe 52 px der Speicher- und Aktionsleisten außerhalb der Einheit ist jetzt `var(--btn-height)`; das betrifft Bearbeiten/Nachtragen, Routineneditor, Plan aktualisieren, Aktivität, /plan, Fotos, Picker, ExerciseForm und „Wenig Zeit?“. Einheit und Abschluss behalten 52 px (N2, „im Training groß“).
- **B3 Hauptaktion im Sheet fest unten:** „Abbrechen · Übung anlegen“ (`ExerciseForm.svelte`) und „Passwort setzen“ (`ForgotSheet.svelte`, Leiste `.fgbar`) kleben unten wie `.pbar` im Picker.
- **B4 Pausen-Panel in Klar:** Neues Token-Paar `--rest-accent`/`--on-rest-accent` aus dem Generator (`colorTokens` in `color.js`, `fitAgainst` gegen `--foreground`, ≥ 3 : 1). Es gilt für alle Themes und für eigene Farben. „Weiter“ und der Restzeit-Balken nutzen es. `tokens.css` ist neu erzeugt (`npm run tokens`).
- **B5 Einheit: Titel abgeschnitten:** Der Titel der Kopfleiste ist 16 px (kompakt 15 px) und darf zwei Zeilen haben (`line-clamp: 2`, `overflow-wrap: anywhere`). In der Übersicht hat `.ovtxt b` ebenfalls zwei Zeilen.
- **B6 Start: dieselbe Einheit zweimal:** Die Zeile „Zuletzt“ entfällt, wenn dieselbe Einheit auf der Karte „Erledigt“ steht (`lastOnCard`). „Alle Einheiten“ bleibt. Die Karte „Erledigt“ nennt dafür wie „Zuletzt“ auch den Schulterwert („… · Zone 2 20 min · Schulter 2“), damit nichts verloren geht (Review).
- **B7 Platzhalter:** Die Grundregel in `@layer base` setzt `input::placeholder, textarea::placeholder` auf `--muted-foreground` mit `opacity: 1`. Auf Start bleibt nur die Schriftstärke 400.
- **B8 /plan/uebungen:** Die Meta-Zeile „Muskeln · Gerät · Erfassung“ kommt aus dem gemeinsamen `exerciseMetaParts` (`exercises.js`; der Picker nutzt dieselbe Funktion). Die Markierung „Meiden“/„Klären“ kommt aus `exerciseFlag`, in eigenen Übungen und im Katalog. Im Katalog steht sie auch im Namen des Hilfe-Knopfs.
- **B9 Fotos-Vergleich:** Die gewählte Kachel ist getönt wie N7: Rand und `inset` in `--primary`, Marke in `--primary-soft`/`--primary-ink`. Vorher war sie eine gefüllte Scheibe mit Rahmen in der Fokusfarbe, verdeckt vom Bild.
- **B10 Körper „Eintrag löschen“:** Der Knopf ist ein Rahmen in `--destructive-ink` (`.danger-out`), in der Rückfrage `.danger`, mit Abstand zwischen Icon und Text.
- **B11 Routineneditor: Supersatz-Buchstaben:** Sie stehen in der Gruppenfarbe `--group-a…d` mit `--on-group-*`, wie in der Einheit. Ohne Gruppe bleiben sie neutral.
- **B12 Plan aktualisieren:** Die Textknöpfe nutzen `.tl-textbtn` in `--primary-ink` statt einer eigenen Klasse in `--info-ink`.
- **B13 Onboarding Fehlerrahmen:** Die Grundregel `:is(input, select, textarea)[aria-invalid='true'] { border: 2px solid var(--destructive) }` steht in `@layer base`.
- **B14 Ruhetage als eine Zeile:** In der Plan-Vorschau (`PlanPreview.svelte`) und in „Dein Plan steht“ (`/willkommen`) sind die Ruhetage eine Zeile `.restline` „Ruhetage: Di · Do · So“ (N25). Die Langform „Ruhetage: Dienstag, …“ steht als `.sr-only`.
- **B15 Komma beim Bearbeiten/Nachtragen:** `numIn` in `edit.js` belegt kg, km/h und Steigung mit Komma vor, mit höchstens 2 Nachkommastellen und ohne Tausenderpunkt. Das gilt für die Server-Einheit, den wartenden Eintrag, `tl-last` und `tl-cardio-last`. Das Parsen nahm das Komma schon an; unveränderte Werte ergeben beim Speichern keine Änderung.
- **Doku:** `CLAUDE.md` an den betroffenen Stellen: Rollen-Tokens, Hauptaktion 48 px, Feld-Grundregeln, Start „Zuletzt“, Einheit, /plan/uebungen, Fotos-Vergleich, BlockCard, PlanPreview, „Dein Plan steht“, ForgotSheet, ExerciseForm, edit.js, Plan aktualisieren, Körper.

## Entscheidungen mit Grund
- **B1 „Weiter“ im Panel ist die eine Hauptaktion:** Während der Pause ist sie das, was als Nächstes zu tun ist. Der untere Knopf bleibt bedienbar, ist aber Rahmen. So gibt es ohne Pause keine Änderung.
- **B4 Token statt nur Rand:** Auch Studio lag mit `--primary` gegen die Panel-Fläche unter 3 : 1 (etwa 2,5). Ein eigener Akzent der Umkehrfläche aus dem Generator hält 3 : 1 in allen Themes und bei eigenen Farben; der Rand allein hätte die Fläche nicht erkennbar gemacht. Dadurch ändert sich der Ton in Studio leicht (hell etwas heller, dunkel etwas dunkler). Die Kontrast-Tests in `themeColor.test.js` sind erweitert, nicht abgeschwächt. Der Messhelfer `firstview.js` zählt `--rest-accent` als Primärfläche der Umkehrfläche, wie er es für die Hervorhebungskarte mit eigenem `--primary` schon tat.
- **B2 Sonderhöhen vereinheitlicht, Einheit ausgenommen:** Die Prüfung verlangt die Vereinheitlichung nach dem Kaskaden-Fix. Einheit und Abschluss sind nach N2 bewusst größer und bleiben bei 52 px. Ein Unit-Test verbietet die 52-px-Leisten außerhalb.
- **B6 weglassen statt umformulieren:** Die Karte „Erledigt“ nennt Dauer, Sätze, Zone 2 und seit dem Review auch den Schulterwert samt Link. Die Zeile wäre damit eine vollständige Dublette (Regel 8); „Alle Einheiten“ bleibt als Weg. Schulterwert auf der Karte statt „Zuletzt“ bedingt zeigen: Er gehört zu „Nie verstecken“ und steht so für die heutige Einheit immer an derselben Stelle.
- **B8 Flag im Namen des Hilfe-Knopfs:** Die ganze Zeile ist ein Knopf. Ohne den Zusatz hörte ein Screenreader die Markierung nicht.
- **B13 lokale Kopien bleiben:** Einstellungen, Körper, Passwort, Passphrase, ExerciseForm und Stepper setzen denselben Rahmen schon selbst. Die Regeln sind gleichwertig; sie zu entfernen hätte nur Risiko ohne Nutzen gebracht.
- **B15 eigener Helfer statt `fmtNum`:** `fmtNum` setzt einen Tausenderpunkt („1.000“), den `num()` als Dezimalpunkt läse. `numIn` ist deshalb ohne Gruppierung.
- **Tests unabhängig vom Wochentag:** Seit B6 hängt die Startseite am Wochenplan. Erste Prüfung in `kennzahlen.spec.js` und `session.spec.js`: Sie speichern heute eine Einheit und bekommen einen leeren Wochenplan. `hr.spec.js` erwartete gleich hohe Knöpfe im Puls-Sheet; jetzt prüft es die Hauptaktion mit 48 px und „Schließen“ mit 44 px (N6).
- **Keine neue Datenschutzfassung:** Kein Text in `privacy.js` ändert sich.

## Alte Clients
- Nur Oberfläche und Formular-Vorbelegung: keine Migration, kein neues Feld, kein neuer Speicher-Schlüssel. Ältere Clients sehen unverändert ihren Stand.
- B15 schreibt dieselben Zahlen wie bisher. Das Komma lebt nur im Formular.

iOS: kein natives Gegenstück nötig; alles läuft im WKWebView gleich. `line-clamp` (B5) kann WebKit mit `-webkit-line-clamp`, beides ist gesetzt. `position: sticky` in Sheets (B3) nutzt dasselbe Muster wie der Picker, der in der App schon läuft. Platzhalter mit `opacity: 1` (B7) ist nötig, weil WebKit sonst abschwächt. Den Gerätetest macht der Nutzer; er ist kein Blocker.

## Prüfung
- **Sichtprüfung** (vite preview auf Port 4276, gemockte API, erfundene Daten) bei 390 und 360 px, hell und dunkel, in Studio, Puls und Klar. Geprüft wurden das Sheet „Passwort vergessen?“ mit Feldfehlern, Start, /plan/uebungen (Katalog mit Meiden-Markierung), „Neue Übung“, der Routineneditor (Supersatz-Buchstaben) und die Einheit mit Übergangs-Pause. Aufnahmen: `scratchpad/shots-korrektur-b1/`.
- Gefunden und behoben: Das „Weiter“ im Panel war durch die Ränder von `.skip` niedriger als „±15 s“ (jetzt gleich hoch, E2E prüft es). „ÜBUNG ANLEGEN“ bricht in Studio bei 360 px zweizeilig um und bleibt dabei 48 px hoch und lesbar.
- **Leitlinie „Einfach“:** je Moment eine Hauptaktion (B1), keine Dublette auf Start (B6), Ruhetage in einer Zeile (B14).
- **Datenschutz:** keine neuen Daten, nichts Neues in Mitteilungen, CSV oder Health.
- **Review nach dem ersten Commit** (Code- und Design-Review zusammengeführt): 2 Befunde, beide Schwere „niedrig“, beide am Code nachgeprüft und zutreffend, beide umgesetzt, keiner abgelehnt.
  - B8 halb umgesetzt: Die Markierung „Meiden“/„Klären“ fehlte an den eigenen Übungen unter /plan/uebungen (nur der Katalog trug sie). Jetzt trägt jede Zeile `.orow` sie wie der Picker. `katalog.spec.js` legt dazu eine eigene Übung „Dips am Barren“ beim Bestandskonto an (Meiden aus dem Namen).
  - B6 strich mit „Zuletzt“ auch den Schulterwert der heutigen Einheit von Start. Jetzt steht er auf der Karte „Erledigt“ (`heute.spec.js` prüft „… · Schulter 2“).
  - Beide Prüfungen scheiterten gegen den Stand vor dem Review.
- `CLAUDE.md` gegen den Code gelesen: Karte „Erledigt“ (mit Schulterwert) und /plan/uebungen (Markierung an eigenen Übungen und im Katalog) nachgezogen.

## Tests
- Go: alle Pakete grün (`go vet`, `go test -count=1 ./...`).
- Unit: 1210 von 1210. Neu bzw. erweitert:
  - `themeColor.test.js`: Pausen-Panel in allen Themes und mit eigenen Farben, Platzhalter, Supersatz-Buchstaben.
  - `bausteine.test.js`: Höhen ohne `:where()`, keine 52-px-Leisten außerhalb der Einheit, Textknöpfe.
  - `edit.test.js`: Komma in Bearbeiten, Nachtragen und Cardio.
  - Gegen den alten Code scheiterten 6 dieser Tests.
- Build ohne Fehler.
- E2E neu bzw. erweitert, jeder gegen den alten Code als scheiternd geprüft (17 Fehlschläge im Lauf der betroffenen Specs):
  - `ersterblick.spec.js`: Höhe der Hauptaktion ≥ 48 px auf allen Seiten; neuer Test je Moment der Einheit.
  - `sheets.spec.js`: „Hauptaktion fest unten“ bei 390 × 844 und 360 × 640.
  - `typografie.spec.js`: B5.
  - `heute.spec.js`: B6.
  - `ui.spec.js`: Platzhalter hell und dunkel.
  - `katalog.spec.js`: B8.
  - `fotos.spec.js`: B9.
  - `koerper.spec.js`: B10.
  - `willkommen.spec.js`: B13, B14.
  - `suggest.spec.js`: B14.
  - `nachtragen.spec.js`: B15.
- E2E voll (Port 4176): 595 von 597. Die zwei Fehlschläge:
  - `push.spec.js` „Aktivieren …“ erwartet fest den Ursprung `127.0.0.1:4173`; lokal läuft Port 4176 (wie in Korrektur A1).
  - `fotos.spec.js` „Offline aufnehmen …“ zählte einmal einen dritten Upload-Versuch. Das liegt am Zeitverhalten unter Last, ohne Bezug zu diesem Paket; im Einzellauf grün.
- Nach der letzten Änderung (52-px-Leisten, „Weiter“ im Panel) liefen die betroffenen Specs erneut: 202 von 202 (`fotos`, `sheets`, `ersterblick`, `nachtragen`, `edit`, `planupdate`, `aktivitaet`, `plan`, `katalog`, `typografie`, `studio`, `ui`, `routine`).
- Im ersten vollen Lauf fielen zwei neue Prüfungen durch, die von falschen Annahmen ausgingen, und eine bestehende musste angepasst werden. Alle drei sind gegen den alten Code erneut als scheiternd geprüft:
  - B6: „62 min“ kam auch in der Zeitschätzung einer Routine vor.
  - B14: Der Vorschlag hat 4 Trainingstage, nicht 3.
  - B1: Im Supersatz kommt die Pause erst nach der zweiten Übung.
  - `hr.spec.js`: angepasst, siehe Entscheidungen.

- Nach dem Review: Go alle Pakete grün (`go vet`, `go test -count=1 ./...`), Unit 1210 von 1210, Build ohne Fehler, E2E der geänderten Bereiche (`heute`, `katalog`, `ersterblick`) 34 von 34. Den vollen E2E-Lauf macht die CI.

## Offen
- Keine.
