# Verschlanken – Konzept

> **Entscheidung 5. 12. 2026:** „Verschlanken wie empfohlen“ – V1 b · V2 b · V3 b · V4 b · V5 a · V6 b · V7 a · V8 b · V9 b · V10 a · V11 b · V12 b · V13 b · V14 a · V15 b · V16 b · V17 b · V18 b · V19 b · V20 b.
>
> - Zusatzfrage 1 (Reserve-Frage in der Hinweiszeile, Teil von V15 b): gilt als Ja, weil V15 b so empfohlen ist; gebaut erst in E8. Vor E8 wird geprüft, ob ein Nein vorliegt – dann bleibt die Reserve-Frage unter dem Satzraster.
> - Zusatzfrage 2 (eigener Verschlanken-Vorschlag für Plan aktualisieren): nicht gewählt = nein; Plan aktualisieren wird nur über V3 und V6 schlanker.
> - V10 a ist eine bewusste **Revision** der früheren E2-Festlegung „gruppierte Liste mit Unterseiten“: Die Einstellungen werden eine Seite mit vier Gruppen und Akkordeons (Links nur für Routinen & Wochenplan, Trainingsprofil, Über die App).
> - Bei V1 b und V15 b gilt V15 b für die Übungskarte (Stepper 44 px).
> - Umsetzung in Schnitten nach Abschnitt 7: **S1** (V1 b, V2 b, V3 b; Regeln N1–N5) am 5. 12. 2026 ([Protokoll](../protokoll/2026-12-05-verschlanken-s1.md)), **S2** (V4 b; Regeln N6/N7) am 5. 12. 2026 ([Protokoll](../protokoll/2026-12-05-verschlanken-s2.md)), **S3** (V5 a, V6 b, V7 a, V8 b, V9 b; Regeln N8–N13) am 5. 12. 2026 ([Protokoll](../protokoll/2026-12-05-verschlanken-s3.md)), **E2 neu** (V10 a, V11 b; Regeln N14/N15) am 5. 12. 2026 ([Protokoll](../protokoll/2026-12-05-einfach-e2.md)), **E3 neu** (V12 b, V13 b, V14 a, V17 b; Regeln N16, N17, N20, N25) am 6. 12. 2026 ([Protokoll](../protokoll/2026-12-06-einfach-e3.md)), **E9 neu** (V18 b, V19 b; Regeln N21, N22, N23, N25) am 6. 12. 2026 ([Protokoll](../protokoll/2026-12-06-einfach-e9.md)), danach N. Jeder Schnitt zieht die Regeln seiner Varianten in `design.md` und `CLAUDE.md` nach; maßgeblich sind danach Code und `CLAUDE.md`.
>
> Anonymisierte Fassung: alle Zahlen sind erfundene Beispielwerte, keine Personen- oder Gesundheitsdaten. Arbeitsdateien (Auswahlseite mit Handy-Entwürfen, Messungen, Teile g1–g4, Prüfskript) liegen nicht im Repo. Die Abschnitte 1–12 sind der Stand der Auswahl (Anrede „du“ = der Nutzer bei der Wahl); in Abschnitt 11 ist die Wahl oben getroffen.

Stand 5. 12. 2026, Live-Stand der App `origin/main` 613316d (E1 und R3 live, E2–E9 und R4–R7 noch nicht gebaut). Auswahlseite: `vorschlaege.html` (nicht im Repo; eine Datei, 20 Vorschläge mit je 2–3 Varianten als Handy-Entwürfe). Dieses Konzept **ersetzt „Vereinfachung 2“** (Arbeitsstand, nicht im Repo); jede Gruppe A–M von dort ist in Abschnitt 6 zugeordnet. Animationen und Erfolge (Gamification) bleiben eigene Auswahlseiten; hier wird nur verwiesen.

**Geschärft (5. 12. 2026), nach Rückmeldung „kaum Unterschiede“:** Zehn Varianten zeigten am Handy kaum einen Unterschied zu a bzw. b und sind durch eine andere Strategie ersetzt (IDs bleiben, die frühere Idee steht jeweils unter „Tut“ als verworfen bzw. eingeordnet): V1 c (Linien statt Karten), V3 c (Titel im Kartenkopf), V4 c (Hauptaktion fest unten), V5 c (Kachel-Raster), V7 c (Abzeichen „1 Tipp“, Tipp im Sheet), V8 c (Stepper vom letzten Wert), V9 c (ein Satz statt Zahlen), V10 b (iOS-Liste mit Wert rechts), V11 c (Steckbrief in Sätzen), V16 c (erst speichern, dann fragen). Wo eine Variante bewusst klein ist, misst die Seite die Wirkung am Handy selbst: gestrichelte Linie „Ende erster Bildschirm“ mit Schild, ob die Hauptaktion darin steht (V1), bzw. Zähler der orangen Flächen (V4). **Empfehlungen unverändert** – keine der geschärften Varianten ist besser als die empfohlene, sie zeigen nur die Spanne deutlicher.

Alle Zahlen in Entwürfen und Text sind erfundene Beispielwerte (Gewicht 78,4 kg, Ø 7 Tage 78,7 kg, 30 Tage −1,2 kg, Ziel −3,4 kg bis 75 kg, BMI höchstens „24,3“ ohne Einordnung, Routinen „Ganzkörper A“, „Ganzkörper B“, „Ausdauer“). (G) = Gestaltungsentscheidung. Fachliche Aussagen nur mit Quelle aus `sources.js`; Aussagen zu Apple HIG nur, wo am Original geprüft (sonst „unbelegt“).

## 1 Kurzfazit

- **Problem:** Zu viele gleich große, gleich laute Elemente – Seitentitel 28–36 px versal, Abschnittstitel mit 40-px-Kachel und Akzentbalken (≈ 95 px bis zum Inhalt), 89 versale Knöpfe, bis zu 6 Kennzahl-Kacheln, „Warum?“ als eigene 44-px-Zeile (9× auf Plan aktualisieren), alle Einstellungen offen. Folge: Einstellungen 5,3 Bildschirme, Trainingsprofil 4,9, Start am Trainingstag 3,7 – und „Starten“ liegt dort unter der Tab-Leiste.
- **Leitidee:** Je Bildschirm wenige große Dinge. Eine Hauptaktion, kleinere Titel, Akkordeons, die zugeklappt Stand und Werte zeigen (Teaser), ein kleiner i-Knopf statt „Warum?“, Tipps abgehoben, gleich hohe Felder. Was nie versteckt werden darf, steht im Teaser.
- **Wie wählen:** Erst die Bausteine V1–V9 (Größen, Knöpfe, Akkordeon, i, Tipp, Felder, Kennzahlen), dann die Seiten V10–V20, die die Bausteine voraussetzen. „Alle Empfehlungen wählen“ ist ein guter Start; einzelne Vorschläge kann man abweichend wählen.
- **Empfehlung:** V1 b, V2 b, V3 b, V4 b, V5 a, V6 b, V7 a, V8 b, V9 b, V10 a, V11 b, V12 b, V13 b, V14 a, V15 b, V16 b, V17 b, V18 b, V19 b, V20 b.

Antwortvorlage (Empfehlung, Zusatzfragen offen):

```
Verschlanken: V1 b, V2 b, V3 b, V4 b, V5 a, V6 b, V7 a, V8 b, V9 b, V10 a, V11 b, V12 b, V13 b, V14 a, V15 b, V16 b, V17 b, V18 b, V19 b, V20 b · Reserve in Hinweiszeile: – · Plan aktualisieren eigener Vorschlag: –.
```

## 2 Bestand (gemessen)

Chromium mit iPhone-12-Profil 390 × 844, Beispielkonto „aktiv“ (Ganzkörper A/B + Ausdauer, 12 Einheiten in 4 Wochen, erfundene Werte), Messung und Befund nicht im Repo. „Erster Bildschirm“ = über der Tab-Leiste bzw. einer festen Leiste.

| Ansicht | Seitenhöhe | Bildschirme | Erster Bildschirm | Auffällig |
|---|---|---|---|---|
| Start, Trainingstag | 3161 px | 3,7 | 5 Elemente ≥ 44 px, 3 Karten, 3 Kacheln | „Starten“ (56 px) bei y 787–843, Tab-Leiste ab 781; 5 versale Knöpfe |
| Start, Ruhetag | 2725 px | 3,2 | 4 Karten, 3 Kacheln | Körper-Schnelleintrag als eigener Abschnitt (≈ 95 px Titel + 52 px Zeile) |
| Einstellungen | 4471 px | 5,3 | – | 10 Abschnitte alle offen; 8 gefüllte Elemente (Schlüssel-Knopf + 7 Scheiben-Chips) |
| Trainingsprofil | 4164 px | 4,9 | 14 Steuerelemente ≥ 44 px | 11 Karten mit Abschnittstitel, 8× „Warum fragen wir das?“, Einschränkungen erst bei y 2607 |
| Körper | 2151 px | 2,5 | 18 Elemente ≥ 44 px | 6 Kacheln (Regel: höchstens 4), 2 davon „–“ |
| Auswertung | 2319 px | 2,7 | 6 Kacheln | Diagramm erst im 2. Bildschirm |
| /plan | 2142 px | 2,5 | 13 Elemente ≥ 44 px | Woche 7 Zeilen à 57 px, 4 davon „Ruhetag“ |
| Plan aktualisieren | 1640 px | 1,9 | – | je Vorschlag ≈ 190 px, 9× „Warum?“ |
| Routineneditor | 1612 px | 1,9 | 23 Steuerelemente ≥ 44 px | 13 Griffe sichtbar |
| Einheit, Supersatz | 1379 px | 1,6 | 16 Steuerelemente ≥ 44 px | zweite Übung ab y ≈ 730, nur ihr Kopf sichtbar |
| Abschluss | 1708 px | 2,0 | 21 Steuerelemente ≥ 44 px | „Einheit speichern“ erst bei y 1469, keine feste Leiste |
| Picker (Tauschen) | 8615 px | 10,2 | 32 Steuerelemente ≥ 44 px | drei Chip-Reihen vor der Liste |

Querschnitt:
- 23 Aufklapp-Bereiche (`Disclosure.svelte`) in 14 Dateien, keiner zeigt zugeklappt einen Wert – nur die Frage.
- Die Tipp-Karte sieht aus wie jede Karte (gleiche Fläche, 1 px Rand), Fuß „Warum? · VERSTANDEN · ⋯“.
- Körper → Eintragen: In Chromium sind Datum und Gewicht beide 44,0 px und bündig. Am iPhone (WebKit) sind sie es laut einem Screenshot vom Gerät nicht; wahrscheinliche Ursache: Eingaben haben nur `min-height: 44px` (`app.css`), keine feste Höhe, keine `line-height`, kein `appearance`-Reset, das native Datumsfeld bringt eigene Innenmaße mit. In WebKit nicht nachgemessen – wahrscheinlich, nicht belegt.

## 3 Prinzipien (G)

1. **Wenige große Elemente je Bildschirm.** Eine Hauptaktion (gefüllt, versal), sonst Rahmen- und Textknöpfe; Titel klar, aber nicht lauter als der Inhalt; eine Stufe kleinere Abstände außerhalb der Einheit. Im Training bleiben die Ziele groß.
2. **Akkordeon mit Teaser.** Zugeklappt nennt es Stand und Werte, keine Frage. Mehrere dürfen offen sein. Nie darin: Hauptaktion, Fehler, Rückfragen, Offline-/Upload-Status. „Nie verstecken“-Inhalte nur mit sichtbarer Markierung im Teaser.
3. **Info-Knopf statt „Warum?“.** Ein kleiner Punkt in `--info-soft` mit Rand `--control-border` (≥ 3 : 1, als Knopf erkennbar) und eigenem „i“ (Strich 3), Trefferfläche 44 × 44; kurze Erklärung als Blase, mit Daten und Quelle das WhySheet. „Warum?“ bleibt der Name für Screenreader.
4. **Tipps abgehoben.** Keine Kartenfläche, sondern Kante in `--info`, Überzeile und Icon-Kachel (eine Tönung `--info-soft` wurde verworfen: gegen `--card` nur 1,16 : 1 hell bzw. 1,23 : 1 dunkel), „Verstanden“ als Textknopf in `--info-ink`; neutral, keine Ampel, Sicherheits-Tipps nie zugeklappt.
5. **Einheitliche Kontrollhöhe.** Ein Token `--control-h`, Felder einer Zeile gleich hoch, Einheit im Feld.
6. **Kennzahlen als Zeile, nie leer.** Höchstens 3–4 Werte auf Ebene 1, Rest unter „Weitere Werte“; leere nur als Handlung.
7. **Gewählt ist keine Aktion.** Zustände getönt mit Häkchen, die gefüllte Fläche gehört der Hauptaktion.
8. **Selten Gebrauchtes hinter einen Modus** (Sortieren, Filter) und wiederholte Zeilen zusammenfassen.

## 4 Vorschläge

Je Vorschlag: Frage, Befund, Varianten mit Tut/Spart/Nervt/Kostet/Bricht, Empfehlung, Abhängigkeiten, Zuordnung zu Vereinfachung 2, Dateien und Tests. Die Inhalte stammen aus den Teilen g1–g4 (Arbeitsteile, nicht im Repo), dazu die Querverweise.

### V1 Grundstufe: Abstände, Polster, Höhen, Zahlen

**Frage:** Welche Grundstufe (Abstände, Polster, Zeilen- und Knopfhöhen, Kennzahl-Größe) soll für alle Seiten gelten?

**Befund heute:** Abschnitt 32 px (`app.css:154` `.tl-section`, Start `routes/+page.svelte:421`; design.md 8 nennt 24/32) plus 12 px bis zum Inhalt, Kartenpolster 16 px, Kennzahl 28 px, Kalendertag 38 px, Einstellungs-/Auswahlzeilen ≥ 60 px, Hauptaktion 48 px, „Starten“ auf der Heute-Karte 56 px. Am Trainingstag liegt „Starten“ in der App (Chromium 390 × 844 ohne Status- und Home-Leiste, Messung, nicht im Repo) bei y 787–843, die TabBar beginnt bei 781: **62 px des Knopfs sind verdeckt**. Im Handy-Rahmen dieser Seite (Statusleiste 47 px, Home-Leiste 34 px wie am iPhone 12) endet er 158 px unter der sichtbaren Fläche (im Rahmen bei Maßstab 1 gemessen).

| | a So bleibt es | b Ausgewogen (Empfehlung) | c Flach: Linien statt Karten (geschärft 5. 12. 2026) |
|---|---|---|---|
| **Tut** | nichts | eine Stufe kleiner nur über Tokens: Abschnitt 24 px, Titel → Inhalt 8 px, Kartenpolster 12 px, Kennzahl 22 px, Kalendertag 34 px, Listen-/Einstellungs-/Auswahlzeilen 48–52 px, Hauptaktion einheitlich 48 px (auch „Starten“). Bleiben: Eingaben 16 px/44 px, Chips/Segmente/Nebenknöpfe 44 px, Fließtext 16 px. Zahl und Einheit bleiben zusammen (G): geschütztes Leerzeichen zwischen Zahl und Einheit bzw. Zählwort („78,4 kg“, „75 min“, „4 Blöcke“, „Ø 7 Tage 78,7 kg“) über eine Hilfsfunktion `withUnit` mit Unit-Test. **Einheit bleibt groß** (Stepper 56, Satzraster 56, „Weiter“ 48), weil dort einhändig und unter Last bedient wird. | **Geschärft (5. 12. 2026):** eine andere Strategie als b. Abstände wie b, aber **nur die Hauptsache bleibt eine Fläche** (Heute-Karte): „Diese Woche“, Körper-Zeile und Routinenliste verlieren Kartenrand, Fläche und Polster und werden zu Zeilen mit Haarlinie (`--border`, wie Listen in iOS-Einstellungen ohne Gruppenrahmen). Kennzahlen stehen als Dreierzeile ohne Kacheln. Die frühere Variante c („Kompakt“: alles noch eine Stufe kleiner) war nur eine stärkere Fassung von b und ist verworfen – sie hätte die Einheit unter 48 px gedrückt. |
| **Spart** | – | gegenüber heute 78 px bis „Starten“ (App: Unterkante ≈ 765, über der TabBar bei 781; Rahmen bei Maßstab 1: 158 → 80 px darunter; das Schild am verkleinerten Handybild zeigt durch Rundung bis 2 px weniger); Einstellungen ≈ 10 × 12 px allein aus Abständen | **„Starten“ rückt in den ersten Bildschirm** – auch im Rahmen mit Status- und Home-Leiste, was b allein nicht schafft (gegenüber b noch einmal die Polster und Ränder der Wochen- und Listenkarten). Dazu Ruhe: eine Fläche statt vier, die Heute-Karte steht als einzige hervor. |
| **Nervt** | „Starten“ erst nach Scrollen; alles gleich laut | in der App-Messung reicht b allein („Starten“ endet bei ≈ 765); mit Status- und Home-Leiste fehlen im Rahmen noch 80 px – sicher sichtbar erst zusammen mit V3 b bzw. dem Start-Umbau (V12) | Ohne Karten fehlt die Gruppierung auf längeren Seiten (Einstellungen, Körper); dort bräuchte es Abschnittstitel als Halt (V3). Kennzahlen ohne Kachel lesen sich weniger als „Wert“. |
| **Kostet** | nichts | klein–mittel: Tokens in `web/scripts/tokens/themes.mjs` (`--section-gap`, `--section-head-gap`, `--row-min`, `--card-pad`, `--num-md`), `app.css` (`.card`, `.tl-section`, `.tl-setting`, `.tl-choice`), Start (`.kpi`, `.days`, `h-14`), Körper, Auswertung | mittel: wie b, dazu eine Variante `.card--flat` bzw. `.tl-list--plain` in `app.css`, Start (`.kpi`-Zeile ohne Kachel), Körper und Einstellungen umstellen; Musterbuch-Abschnitt Karten. |
| **Bricht** | nichts | design.md 8 (Einstellungen 32 px, Karten 16 px, Zeilen ≥ 60 px), 6.2 „Zahl M 28 px“; `bausteine.test.js` (`.tl-choice`/`.tl-setting` `min-height: 60px`) | design.md 8 und 10 (Karten als Grundbaustein, 16 px Polster, Rand `--card-border-width`), 6.2 „Zahl M 28 px“; `bausteine.test.js` (Karte mit Rand); `ersterblick.spec.js` zählt Karten anders (eine statt vier – das ist erwünscht, die Messung muss dann Zeilen nicht als Karten zählen). |

**iOS (c, geschärft):** Gleich in der iPhone-App (derselbe Build in WKWebView), nur CSS/Svelte; Haarlinien mit 1 px wirken auf Retina dünn – `--border` hat dort ≥ 1 px, kein natives Gegenstück nötig.

**Empfehlung b.** Grund: spart sichtbar Höhe auf allen Seiten, ohne eine Bedienregel anzufassen (alle Ziele ≥ 44 px gemessen, Eingaben 16 px); die Einheit bleibt bewusst groß (G). Die geschärfte c (Linien statt Karten) bringt „Starten“ als einzige allein in den ersten Bildschirm, nimmt aber Karten als Baustein weg und bricht design.md 8/10; b plus V3 b und V12 b erreicht dasselbe ohne diesen Umbau. Empfehlung unverändert.

**Abhängigkeiten:** wirkt erst zusammen mit V3 b voll (Titel sind der größere Posten); Reihenfolge der Startseite ist E3. V1 c würde E8 (Einheit) berühren.

**Vereinfachung 2:** keine Gruppe direkt; ergänzt L (Titel) um die Abstände.

**Dateien/Tests:** `web/scripts/tokens/themes.mjs`, `web/scripts/tokens.mjs` → `web/src/tokens.css` (`npm run tokens`, Gleichstand-Test), `web/src/app.css`, `web/src/routes/+page.svelte`, `routes/koerper`, `routes/auswertung`; Tests `tests/unit/bausteine.test.js` (60 px), `tests/e2e/ui.spec.js` (≥ 44 bleibt), `tests/e2e/ersterblick.spec.js` (ändert sich nicht, profitiert), `tests/unit/themeColor.test.js` (unberührt).

**Bezug E/R:** E3 (Start-Umbau, Kacheln 6 → 2) nutzt die neue Stufe; R4 (Puls/Klar) definiert Formtokens je Theme – V1 b setzt die Studio-Werte, R4 muss nur noch abweichen, wo gewollt; E8 bleibt bei b unberührt.

**Querverweise:** Widerspruch V15 (V1 b lässt die Einheit groß (Stepper 56 px hoch); V15 b setzt die Stepper im Supersatz auf 44 px – bei beiden gilt V15 b für die Übungskarte); Wirkt zusammen mit V3 (wirkt erst zusammen mit V3 b voll (Titel sind der größere Posten)); Wirkt zusammen mit V12 (mit V1 b + V3 b rückt „Starten“ auf Start in den ersten Bildschirm (Hochrechnung)).

---

### V2 Seitentitel

**Frage:** Wie groß soll der Seitentitel sein?

**Befund heute:** größte Schrift der App: Archivo 800, 125 % breit, versal, `clamp(28px, 8cqi, 36px)` = 28,6 px bei 390 px (Unterseiten 27 px, 100 %). Im Mockup 29 px hoch, Textfläche 155 × 29 px. „Plan aktualisieren“ neben dem Zurück-Knopf: 2 Zeilen (Bestand 54 px; im Mockup-Rahmen 57 px).

| | a So bleibt es | b Kleiner und fest (Empfehlung) | c Großtitel + Leiste beim Scrollen |
|---|---|---|---|
| **Tut** | nichts | Tab-Seiten und Unterseiten 24 px, Archivo 800 versal, Breite 112,5 % (Unterseiten 100 %), Zeilenhöhe 1,05; Start behält Überzeile + Gruß in derselben Größe | oben wie heute; scrollt der Titel aus dem Bild, erscheint eine feste 44-px-Leiste (`--background`, Haarlinie) mit dem Titel in Inter 700 17 px, auf Unterseiten mit Zurück-Knopf (G; Muster aus iOS-Apps, HIG unbelegt) |
| **Spart** | – | Titelhöhe 29 → 25 px; Unterseiten mit langem Titel 32 px (57 → 25, eine statt zwei Zeilen); Titelfläche ≈ −35 % (155 × 29 → 117 × 25) | im ersten Bildschirm nichts; beim Scrollen bleibt der Ort sichtbar (Einstellungen 5,3 Bildschirme, Trainingsprofil 4,9) |
| **Nervt** | Titel schwerer als alles, was man auf der Seite tun will | weniger „Plakat“ | eine feste Leiste mehr (44 px weniger Inhalt beim Scrollen), Titel doppelt |
| **Kostet** | nichts | klein: `--page-title-size`, `--page-title-sub-size`, `--heading-stretch` für h1 in `themes.mjs` | mittel: `PageHeader.svelte` (Sentinel + IntersectionObserver, Leiste `aria-hidden`, damit es ein h1 bleibt), `scroll-margin-top` für Anker `#studio`/`#tipps`/`#pulsgurt`, Zusammenspiel mit Sheets/Safe Area, Übergang mit dem Animations-Vorschlag abstimmen |
| **Bricht** | nichts | design.md 6.2 (Seitentitel 28–36 px, Unterseite 27 px fest); die Regel „Seitentitel ≥ 1,25 × Abschnittstitel“ (CLAUDE.md UI, design.md 7) hält nur mit V3 b oder c (24 ≥ 1,25 × 18 = 22,5; mit V3 a bräuchte es 26,25); `tests/e2e/typografie.spec.js` prüft Unterseiten fest gegen `1.25 * 21` → auf die gemessene Abschnittsgröße umstellen (wie im /plan-Teil schon) | design.md 11.2 (Seitenkopf ohne feste Leiste; Erhebung 2 nur Tab- und Speicherleiste) |

**c geschärft (5. 12. 2026):** Weil c oben genau wie a aussieht, startet der Rahmen auf der Auswahlseite schon gescrollt (schmale Leiste „Körper“ oben); „Vorher“ zeigt heute an derselben Scrollstelle. Die Idee selbst ist unverändert.

**Empfehlung b.** Grund: kleinster Eingriff (nur Tokens), lange Unterseitentitel passen in eine Zeile (gemessen), das Gewicht oben sinkt um ein Drittel; c löst ein anderes Problem (Orientierung beim Scrollen) und kostet eine feste Leiste.

**Abhängigkeiten:** **V2 b setzt V3 b oder c voraus** (1,25-Regel). Weiche Trennstelle `­` bleibt Pflicht für Komposita.

**Vereinfachung 2:** keine eigene Gruppe; gehört zu L (Überschriften-Hierarchie).

**Dateien/Tests:** `web/scripts/tokens/themes.mjs`, `tokens.css` (generiert), `web/src/lib/PageHeader.svelte` (nur bei c), `app.css` `.tl-page-head`; Tests `tests/e2e/typografie.spec.js` (Faktor 21 → gemessen), `tests/unit/bausteine.test.js` (PageHeader-Markup bleibt), `tests/e2e/ersterblick.spec.js` (unberührt).

**Bezug E/R:** R4 bringt Seitentitel je Theme – V2 b legt den Studio-Wert fest; E2 (Einstellungen mit Unterseiten) erzeugt viele neue Unterseitentitel, die dann einzeilig bleiben; R7 (Querschnitt) unberührt.

**Querverweise:** Hängt ab von V3 (V2 b braucht V3 b oder c (Seitentitel ≥ 1,25 × Abschnittstitel: 24 ≥ 22,5); mit V3 a müsste der Titel mindestens 26,25 px haben).

---

### V3 Abschnittstitel (ersetzt Vereinfachung 2, Gruppe L)

**Frage:** Wie sollen Abschnittstitel aussehen?

**Befund heute:** 40-px-Kachel in `--icon-bg`, Archivo 21 px versal, Linie mit 56-px-Akzentbalken: 51 px hoch, mit Abständen ≈ 95 px vor dem Inhalt; 10× Einstellungen, 11× Trainingsprofil, 4× Start. Im ersten Bildschirm der Einstellungen stehen in der App **3 Abschnittstitel** (Training, Darstellung, Körperprofil; `messung.json`, Chromium ohne Status- und Home-Leiste), im Handy-Rahmen mit beiden Leisten 2.

| | a So bleibt es | b Titel ohne Kachel (Empfehlung) | c Titel im Kartenkopf (geschärft 5. 12. 2026) |
|---|---|---|---|
| **Tut** | nichts | **Titeltreppe mit drei Stufen (G), gilt für alle Seiten und alle Entwürfe:** Stufe 1 Seitentitel 24 px (V2 b); Stufe 2 Abschnitts- und Kartentitel Archivo 800 versal 18 px, Abschnitte mit Icon 20 px frei in `--icon`, Karten ohne Icon; Stufe 3 Gruppenbeschriftung Inter 700 12 px versal in `--muted-foreground` (Klasse `tl-group-label`), nur über Listen, Zeilengruppen und Akkordeon-Gruppen, nie allein als Titel eines Abschnitts mit Karten. Heute-Karte (22 px) und Sheet-Titel bleiben. Abschnitte: keine Linie/kein Balken, 24 px oben, 8 px unten; gleiches Markup (`SectionTitle`, echtes `h2`), nur Tokens: `--section-title-tile 20px`, `-tile-bg transparent`, `-tile-fg var(--icon)`, `-line 0`, `-bar-w 0`, `--section-title-size 18px` (wie R4 es für Klar vorsieht) | **Geschärft (5. 12. 2026):** andere Strategie als b. Der Abschnittstitel wandert **in den Kopf seiner Karte**: graues Band (`--muted`, Haarlinie darunter) mit Icon 18 px in `--icon` und Titel in der Überschriftenschrift 15 px versal; die Karte darunter trägt den Inhalt, die Beschreibung steht als erste Zeile in der Karte. Kein Titel, keine Linie und kein Abstand mehr zwischen Titel und Karte – nur 12 px zwischen den Karten. Die frühere Variante c („Überzeile“, 12 px grau über der Karte) war eine kleinere Fassung von b und ist verworfen: Titel kleiner als der Text darunter (design.md 7). |
| **Spart** | – | ≈ 40 px je Abschnitt (im Rahmen gemessen: 5 Abschnitte −200 px); hochgerechnet Einstellungen ≈ 400 px, Start ≈ 160 px; im ersten Bildschirm der App bleiben es 3 Titel, aber „Körperprofil“ rückt ≈ 80 px nach oben und seine ersten Felder kommen ins Bild (hochgerechnet, nicht gemessen); keine Akzentflächen aus Titeln | ≈ 40 px je Abschnitt wie b (Kopf 44 px statt Titelblock 95 px plus Karten-Oberkante); Einstellungen etwa so kurz wie b. Gruppierung bleibt sichtbar, weil Titel und Inhalt eine Fläche sind. |
| **Nervt** | bis zu 4 orange Kacheln je Bildschirm, Titel lauter als Inhalt | weniger Studio-Schmuck; der R2-Wunsch „Überschriften deutlich auffälliger“ wird teilweise zurückgenommen; Abschnittstitel und Kartentitel sind fast gleich groß (Abgrenzung über Lage außerhalb/innerhalb der Karte) | Jeder Abschnitt braucht eine Karte – auch Listen, die heute frei stehen; Kartenkopf + Inhalt wirken „formularhaft“ (wie Systemeinstellungen am Mac). Doppelt mit V1 c (flach) nicht kombinierbar. |
| **Kostet** | nichts | klein: Tokens in `themes.mjs`, `.tl-section` 24 px, `.tl-section-head` 8 px, für Stufe 3 eine Klasse `tl-group-label` in `app.css`; kein neuer Svelte-Baustein | mittel: `SectionTitle` bekommt eine Variante „im Kartenkopf“ (Slot in der Karte, weiterhin echtes `h2`), Seiten mit Abschnitt ohne Karte (Start, Plan) brauchen eine Karte drumherum; Tokens `--card-head-bg`, `--card-head-size`. |
| **Bricht** | nichts | design.md 0 Punkt 3 und 7 (Studio: 40-px-Kachel, Akzentbalken, 21 px, Verhältnis zum Fließtext 1,3–1,75 → 1,125); CLAUDE.md UI („Icon 20 px in einer 40-px-Kachel `--icon-bg`/`--on-icon`, Linie mit Akzentbalken“). Tests bleiben grün: `bausteine.test.js` prüft Markup/Icon, nicht Größe; `typografie.spec.js` 28,6 ≥ 1,25 × 18 | design.md 0 Punkt 3 und 7 (40-px-Kachel, Akzentbalken, Titel über der Karte); CLAUDE.md UI („Abschnittsüberschriften laufen über `SectionTitle` … Linie mit Akzentbalken“); `bausteine.test.js` (Icon-Kachel am `SectionTitle`) muss die neue Variante kennen; `typografie.spec.js`: Seitentitel 24 px ≥ 1,25 × 15 bleibt grün. |

**iOS (c, geschärft):** Gleich in der iPhone-App (derselbe Build in WKWebView), nur CSS/Svelte. WebKit rundet `overflow: hidden` an Karten mit Radius sauber ab; kein natives Gegenstück nötig.

**Empfehlung b.** Grund: spart so viel wie die geschärfte c (Titel im Kartenkopf), braucht aber keine Karte um jeden Abschnitt und bleibt eine freie Überschrift in der Überschriftenschrift über dem Text; rein über Tokens, also mit R4 deckungsgleich und jederzeit umkehrbar.

**Zuordnung Vereinfachung 2, Gruppe L:** L1 (so lassen) = a; L2 (zwei Stufen: groß auf Übersichten, klein in Aufgaben) ≈ b, aber als **eine** kleinere Stufe überall statt zwei; L3 (ohne Titel, nur Karten) kam die frühere c („Überzeile“) am nächsten; sie ist beim Schärfen verworfen, die geschärfte c (Titel im Kartenkopf) ist eine eigene Idee ohne Gegenstück in Vereinfachung 2. Der Rest von L2 (kleine Stufe in Aufgaben-Ansichten) geht in Stufe 3 der Treppe auf; die frühere Zusatzfrage „Überzeile in Aufgaben“ entfällt.

**Abhängigkeiten:** Voraussetzung für V2 b; verstärkt V1 b. Icon-Pflicht je `SectionTitle` (CLAUDE.md) bleibt. Alle Seiten-Entwürfe mit Empfehlung (V10 a, V11 b, V12 b, V13 b, V14 a, V17 b, V18 b, V20 b) sind auf diese drei Stufen gesetzt; V1 und V4 zeigen bewusst die heutigen Titel, damit nur ihre eigene Frage sichtbar wird.

**Dateien/Tests:** `web/scripts/tokens/themes.mjs`, `tokens.css` (generiert), `web/src/app.css` (`.tl-section`, `.tl-section-head`), `web/src/lib/SectionTitle.svelte` (unverändert bei b); Tests `tests/unit/bausteine.test.js`, `tests/e2e/typografie.spec.js`, `tests/unit/themeColor.test.js` (`--icon` auf `--background` ≥ 3 : 1 ist schon geprüft).

**Bezug E/R:** R4 sieht „Abschnittstitel ohne Kachel“ für Puls/Klar vor – b zieht das für Studio vor; E2 (Einstellungen gruppiert) und E3 (Start) profitieren am meisten.

**Querverweise:** Hängt ab von V2 (Voraussetzung für V2 b); Wirkt zusammen mit V1 (zusammen mit V1 b); Wirkt zusammen mit V10 (die Titeltreppe aus V3 b gilt in allen Seiten-Entwürfen: Abschnitte Stufe 2 (18 px), Gruppen über Zeilen und Akkordeons Stufe 3 (12 px); Vereinfachung 2, L2 geht darin auf).

---

### V4 Knöpfe: eine Hauptaktion, Gewählt ≠ Aktion (enthält Vereinfachung 2, Gruppe M)

**Frage:** Wie sollen Haupt- und Nebenaktionen aussehen – und wie unterscheidet sich ein gewählter Zustand von einer Aktion?

**Befund heute:** `--btn-case: uppercase` an allen gefüllten und Rahmen-Knöpfen (89 Stellen), 48 px; auf Start zwei gefüllte Hauptknöpfe („Eintragen“, „Starten“); erledigte Tage, gewählte Chips und erfasste Sätze haben dieselbe Akzentfläche wie eine Aktion (design.md 11.3 „gewählt = Akzentfläche“). Im Mockup (Start gescrollt): **5 Knöpfe in Großschrift, gefüllt Starten, Eintragen und die erledigten Tage.**

| | a So bleibt es | b Eine Hauptaktion in Großschrift (Empfehlung) | c Hauptaktion fest unten (geschärft 5. 12. 2026) |
|---|---|---|---|
| **Tut** | nichts | je Ansicht genau eine Hauptaktion gefüllt `--primary`, versal, 48 px; Nebenaktionen als Rahmenknopf 44 px in Satzschrift (Inter 600 15 px); leichte Aktionen („Alle anzeigen“, „Nicht jetzt“) als Textknopf in `--primary-ink` mit 44-px-Ziel, in Hinweisen und Tipps („Verstanden“) in `--info-ink`, damit neben der Hauptaktion keine zweite Akzentfarbe steht; Gefahr außerhalb der Rückfrage als Rahmen in `--destructive-ink`. **Gewählt ≠ Aktion (M2):** gewählte Chips, erledigte Tage, erfasste Sätze und gewählte Zahlen getönt (`--primary-soft`, 2 px `--primary`, Schrift `--primary-ink`, Häkchen), wie `ChoiceCard` heute | **Geschärft (5. 12. 2026):** andere Strategie als b. Statt die Hauptaktion nur hervorzuheben, bekommt sie **einen festen Ort**: eine Leiste über der TabBar (wie die Speicherleiste auf Unterseiten, Ebene 1 Punkt 2 der Leitlinie) mit „Ganzkörper A starten“ und Uhrzeit und Dauer darunter. Die Heute-Karte verliert ihren eigenen Startknopf; Nebenaktionen und Zustände wie in b (Outline in Satzschrift, erledigte Tage getönt). Ohne geplanten Tag gibt es keine Leiste; läuft eine Einheit, heißt sie „Weiter“. Die frühere Variante c („Ganz ohne Großschrift“, nur `--btn-case: none`) war b mit anderem Schriftschnitt und ist verworfen; ob Knöpfe versal sind, entscheidet das Theme (R4: Puls und Klar setzen `--btn-case: none`). |
| **Spart** | – | Großschrift 5 → 1, gefüllte Akzentflächen außer Icons 4 → 1 (gemessen); Höhe kaum (−4 px je Nebenknopf) | Gefüllte Akzentflächen 1 wie b; „Starten“ ist **auf jeder Scrollhöhe** im Bild und mit dem Daumen erreichbar, auch ohne V1 und V12. Die Heute-Karte wird um den 56-px-Knopf kürzer. |
| **Nervt** | zwei gleich laute Hauptknöpfe; Zustand und Aktion gleich gefärbt | Großschrift nur noch an einem Knopf je Ansicht; Nebenaktionen wirken leiser (gewollt) | Die Leiste kostet dauerhaft ≈ 80 px über der TabBar; zwei Leisten übereinander wirken schwer. Rückgängig-Hinweise müssen über beiden stehen. |
| **Kostet** | nichts | mittel: `app.css` (`text-transform` nur an `.primary` und shadcn `default`; `.secondary/outline` Satzschrift; Chip-/Satz-Zustände), Start („Eintragen“ → Rahmen), `TipCard` („Verstanden“ → Textknopf), Einstellungen (Scheiben-Chips), Satz- und RIR-Raster in Einheit/Abschluss; `themeColor.test.js` um `--primary` auf `--primary-soft` ≥ 3 : 1 ergänzen | mittel: Start bekommt eine feste Leiste (`position: sticky` wie `.pbar`), Abstand für `UndoToast`, `ersterblick.spec.js` (Hauptaktion „ganz sichtbar“ ist dann immer erfüllt), Zustände ohne Plan und mit laufender Einheit. |
| **Bricht** | nichts | CLAUDE.md UI („Aktionsknöpfe (gefüllt/Rahmen) in Großschrift über `--btn-case`“) und CLAUDE.md Startseite („Kalender … Kraft `--primary`, Ausdauer `--info`“: erledigte Tage getönt statt gefüllt); design.md 6.2 (Knopf versal), 11.3 („gewählt = Akzentfläche“) und 11.5 (Wochenkalender); `bausteine.test.js` „Knopf-Varianten“ (Selektor der Großschrift). `ersterblick.spec.js` profitiert: Start kann von `many: true` auf „genau eine Hauptaktion“ wechseln | wie b, dazu CLAUDE.md Startseite („Karte „Heute“ … mit „Starten“ und „Wenig Zeit?““) und design.md 11.5 (Heute-Karte mit Hauptaktion). |

**iOS (c, geschärft):** In WKWebView geht `position: sticky` über der TabBar wie in Safari; die TabBar trägt `env(safe-area-inset-bottom)` schon, die Leiste sitzt darüber. Beim Gummiband-Scrollen bleibt sie stehen. Kein natives Gegenstück nötig.

**Empfehlung b.** Grund: deckt sich mit der geprüften HIG-Stelle Buttons („Keep the number of prominent buttons to one or two per view …“, „Use style — not size — to visually distinguish the preferred choice among multiple options.“) und mit Einfach-Regel 1 („genau eine Hauptaktion in `--primary`“), die heute auf Start nicht gilt; Studio behält die versale Hauptaktion. Die geprüfte Stelle aus Writing („Choose a style for each UI element type and use it consistently throughout your app …“) erfüllen b (Hauptaktion = eigene Element-Art) und die geschärfte c (gleiche Schreibweise wie b) gleichermaßen; sie entscheidet nicht für b. Gegen c spricht die dauerhafte zweite Leiste über der TabBar; Empfehlung unverändert. Die Empfehlung ist damit eine Gestaltungsentscheidung (G).

**Zuordnung Vereinfachung 2, Gruppe M:** M1 (so lassen) = a; M2 (gewählt getönt mit Häkchen) ist in b und c enthalten; eine eigene Variante „nur M2 ohne Großschrift-Änderung“ gibt es nicht – sie wäre b ohne Satzschrift der Nebenknöpfe und kann als Teilannahme gewählt werden.

**Abhängigkeiten:** unabhängig von V1–V3; berührt den „i“-Info-Knopf eines anderen Teils (TipCard-Fuß: „Warum?“ wird dort ersetzt, „Verstanden“ hier zum Textknopf). Nie verstecken: Rückfragen (Verwerfen/Löschen/Abmelden/Schlüssel widerrufen) behalten gefüllte `--destructive`-Fläche in der Rückfrage selbst.

**Dateien/Tests:** `web/src/app.css` (`.primary`, `.secondary`, `.danger`, `.danger-out`), `web/src/lib/components/ui/button/*`, `web/src/lib/Chip.svelte`, `web/src/lib/Segment.svelte`, `web/src/lib/TipCard.svelte`, `web/src/routes/+page.svelte` (Wochenkalender, Eintragen), `web/src/routes/einheit/+page.svelte` (Satzraster), `web/src/lib/RirPicker.svelte`, `web/src/routes/einstellungen` (Scheiben-Chips); Tests `tests/unit/bausteine.test.js`, `tests/unit/themeColor.test.js`, `tests/e2e/ersterblick.spec.js` (`helpers/firstview.js` zählt Flächen in `--primary` – getönte Zustände fallen heraus), `tests/e2e/ui.spec.js` (44 px).

**Bezug E/R:** E3 (Start: eine Hauptaktion), E8 (Satzraster/RIR im Studio: getönte Zustände), E9 (Picker-Filter-Chips); R4 übernimmt `--btn-case` je Theme ohnehin; R7 (`ConfirmSheet`) übernimmt die Gefahr-Regel.

**Querverweise:** Wirkt zusammen mit V7 (Fuß der Tipp-Karte: „Verstanden“ wird Textknopf); Wirkt zusammen mit V6 („Warum?“ wird dort zum i-Knopf); Wirkt zusammen mit V12 (auf Start bleibt genau eine gefüllte Fläche); Wirkt zusammen mit V15 (erfasste Sätze werden getönt statt gefüllt).

---

### V5 Akkordeon mit Teaser als Grundbaustein

**Frage.** Welche Form bekommt das neue Akkordeon, das zugeklappt das Wichtigste in einer Zeile zeigt?

**Befund (heute).**
- Es gibt 23 Aufklapp-Bereiche in 14 Dateien. Alle sind `Disclosure.svelte` (details/summary, Chevron dreht 200 ms).
- Zugeklappt zeigt keiner einen Wert oder Stand, nur eine Frage („Wie wird gerechnet?“).
- Die Einstellungen sind **4471 px** hoch (5,3 Bildschirme), alle 10 Abschnitte sind offen.

**Varianten.**

**a – Teaser-Zeile in einer Gruppe (empfohlen)**
- Tut: Neue Variante `variant="teaser"` von `Disclosure.svelte` (dort, wo ein Stand zu zeigen ist): Zeile ≥ 60 px, Icon 20 px frei in `--muted-foreground` (keine Kachel: die Kachel bleibt Icons vorbehalten, die eine Art unterscheiden, z. B. `KindIcon` in Routinen- und Einheitenlisten), Titel 16 px 600, Teaser 13 px `--muted-foreground` mit Werten in 600 `--foreground`, höchstens 2 Zeilen, Chevron 20 px rechts. Zeilen teilen sich eine Karte mit 1-px-Trennlinie. Mehrere dürfen offen sein. Optional rechts ein kurzer Wert (`trail`, aus b übernommen).
- Spart: Einstellungen zugeklappt 953 px statt 4471 px (gemessen am Seiten-Entwurf V10 a mit Gruppen-Überzeilen und Konto-Zeilen; 1,4 statt 5,3 Bildschirme). Die erste Schätzung (560 px) zählte nur 8 Zeilen ohne Gruppen.
- Nervt: Ein Tipp mehr bis zum Schalter. Wer eine Einstellung sucht, muss den richtigen Abschnitt erraten, deshalb nennt der Teaser die Schalter beim Namen.
- Kostet: mittel: neue Komponente, Anker (`#studio`, `#tipps`, `#darstellung`, `#health-puls`) öffnen ihr Akkordeon, Feldfehler öffnen es ebenfalls. Betroffen sind `Disclosure.svelte`, `app.css` und die Seiten, die es nutzen.
- Bricht: E2 („Einstellungen als gruppierte Liste mit Unterseiten“, CLAUDE.md „Ebene 3“), aber nur, wenn die Einstellungen damit statt mit Unterseiten gebaut werden. Das entscheidet der Seiten-Vorschlag. Specs, die über Anker springen (`tips`, `studio-settings`, `appearance`, `hrimport`, `hr`, `ui`), müssen das offene Akkordeon finden. `disclosure.spec.js` verlangt für jedes `summary` in `main` ein `details.disclosure` mit `svg.dc-chev`: Das Akkordeon wird deshalb als Variante von `Disclosure.svelte` gebaut (`variant="teaser"`, gleiche Klassen), dann bleibt der Test grün. Die Regel „nie nacktes `summary`“ bleibt.

**b – Eigene Karte, Wert rechts**
- Tut: Jeder Abschnitt ist eine eigene Karte (8 px Abstand), ohne Icon-Kachel. Rechts steht der wichtigste Wert, Zahlen in Archivo 800 20 px, Wörter in 14 px 600. Darunter der Teaser mit dem Rest.
- Spart: Ca. 630 px statt 4471 px (8 × ca. 70 px + Kopf, geschätzt).
- Nervt: Sechs bis acht Karten untereinander wirken wieder wie viele Kästen, und das zählt gegen die Grenze „höchstens 3 Karten“ (E1 Regel 3). Wörter rechts („Automatisch“) nehmen dem Teaser Platz.
- Kostet: mittel (wie a, dazu Wert-Slot).
- Bricht: E1 Regel 3 („höchstens 3 Karten“, `ersterblick.spec.js` zählt `.card`), wenn die Karten `.card` tragen, dazu E2 wie bei a.

**c – Kachel-Raster, offene Kachel über die ganze Breite · geschärft 5. 12. 2026**
- Tut: **Geschärft (5. 12. 2026):** andere Form als a und b. Die Abschnitte stehen als **Raster aus 2 × 3 Kacheln** (je 108 px hoch: Icon in getönter Kachel, Titel, Stand in einer Zeile, Markierungen darunter). Antippen öffnet die Kachel über die ganze Breite, die übrigen rücken darunter; es ist immer nur eine offen. Die frühere Variante c („Gruppe, nur eines offen“) sah zugeklappt aus wie a und unterschied sich nur im Verhalten; das Verhalten „nur eines offen“ steckt jetzt in diesem Raster.
- Spart: Zugeklappt am meisten: 3 Reihen × 116 px ≈ 350 px statt 6 × 64 px in a – die ganze Seite passt mit Konto-Zeilen in den ersten Bildschirm. Der Stand jeder Kachel ist kürzer (eine Zeile).
- Nervt: Teaser nur einzeilig und halb so breit: lange Stände („Ton an · Vorwarnung aus · 7 Scheiben“) müssen gekürzt werden. Beim Öffnen springen die Kacheln um (Raster ordnet neu); Reihenfolge beim Lesen ist zeilenweise, nicht spaltenweise. Wirkt wie ein Startbildschirm, weniger wie eine Liste.
- Kostet: mittel bis groß: eigene Komponente `SettingsGrid.svelte` mit Exklusiv-Logik, Scroll zur geöffneten Kachel, Anker öffnen ihre Kachel.
- Bricht: E2 wie a; dazu E1 Regel 3 (`ersterblick.spec.js` zählt jede Kachel als Karte, wenn sie `.card` trägt – sechs Kacheln). „Nie verstecken“: Markierungen (`m-flag`) bleiben in der zugeklappten Kachel sichtbar und kommen zuerst.
- iOS: Gleich in der iPhone-App (derselbe Build in WKWebView), CSS-Grid und `&lt;details&gt;`; „nur eines offen“ über `details name` erst ab Safari 17.2, sonst wenige Zeilen JS. Kein natives Gegenstück nötig.

**Empfehlung a.** Diese Variante ist am kürzesten und wirkt am ruhigsten, nahe an iOS-Einstellungen. Was man öffnet, bleibt offen, nichts springt weg. Als einzige taugt sie sowohl für Einstellungen als auch für „Weitere Werte“ (V9).

**Regeln, die auf der Seite stehen:**
1. Der Teaser nennt Stand und Werte, keine Frage.
2. Diese Inhalte nie in einem Akkordeon:
   - Hauptaktion;
   - Fehler;
   - Offline-/Upload-Status, solange Einheiten warten;
   - Rückfragen.
3. „Nie verstecken“-Inhalte nur, wenn der Teaser sie mit einer Markierung (`m-flag`) nennt (Beispiel: „1 Einschränkung: Meiden“).
4. a11y: details/summary, die Abschnittsüberschrift `h2` steht im `summary`, Anker und Feldfehler öffnen.
5. Bewegung nach Animationen A3 b: Inhalt blendet ein und rückt 10 px nach (220 ms), Zuklappen blendet in 150 ms aus, Chevron dreht in 200 ms, die Höhe springt; bei reduzierter Bewegung nur Deckkraft.
6. „Wie wird gerechnet?“ bleibt eine normale Disclosure (Ebene 2/3).

**Abhängigkeiten.**
- V6: Info-Knopf statt „Warum fragen wir das?“.
- V9: „Weitere Werte“.
- Seiten-Vorschlag Einstellungen: Akkordeon oder Unterseiten.
- Animationen A3 (nur Verweis).

**Betroffene Dateien und Tests.**
- Dateien: `web/src/lib/Disclosure.svelte`, `web/src/app.css`, `web/src/routes/einstellungen/+page.svelte`, `web/src/routes/einstellungen/training/+page.svelte`.
- Unit-Test: `tests/unit/einfach.test.js`.
- E2E: `tests/e2e/disclosure.spec.js`, `tips.spec.js`, `studio-settings.spec.js`, `appearance.spec.js`, `hrimport.spec.js`, `hr.spec.js`, `ui.spec.js`, `ersterblick.spec.js`.

**Querverweise:** Wirkt zusammen mit V10 (Baustein für Einstellungen); Wirkt zusammen mit V11 (Trainingsprofil); Wirkt zusammen mit V9 („Weitere Werte“); Wirkt zusammen mit V14 (Körper); Wirkt zusammen mit V16 (Abschluss); Wirkt zusammen mit V17 (Auswertung); Wirkt zusammen mit V18 (Plan-Check).

---

### V6 „Warum?“ als kleiner Info-Knopf

**Frage.** Wie soll der kleinere Knopf mit „i“ aussehen?

**Befund.**
- „Warum?“ ist an 8 Code-Stellen eine eigene Textzeile mit 44 px Höhe: `CheckItems.svelte:29`, `ChangeList.svelte:46`, `TipCard.svelte:45`, `TipLine.svelte:23`, `SuggestSheet.svelte:220`, `ShoulderField.svelte:16`, `RestrictionSheet.svelte:98` und `einstellungen/training/+page.svelte:195`. Dazu nennt der Fließtext in `einstellungen/+page.svelte:548` das Wort.
- Gerendert erscheint es 9× auf „Plan aktualisieren“, 8× im Trainingsprofil („Warum fragen wir das?“) und 3× auf /plan.
- Ein Vorschlag in „Plan aktualisieren“ ist ca. 190 px hoch.
- CheckItems und ChangeList benennen den Knopf schon als „Warum: <Titel>“.

**Varianten.**

**a – Zeile bzw. Titel öffnet die Erklärung**
- Tut: Kein eigener Knopf: Was erklärt wird, öffnet selbst die Erklärung. Plan-Check-Zeilen, Vorschläge und Kacheln sind als Ganzes ein Knopf mit Chevron rechts (öffnen das WhySheet), Beschriftungen wie „Schulter (0 = keine, 10 = stark)“ sind gepunktet unterstrichen in `--info-ink` und öffnen die Blase, der Tipp-Titel trägt ein Chevron. Name für Screenreader „<Titel> – Warum?“.
- Spart: Wie b (je Stelle eine 44-px-Zeile, auf „Plan aktualisieren“ ca. 400 px), dazu kein zusätzliches Zeichen in der Zeile.
- Nervt: Man sieht nicht, dass es eine Begründung gibt: Das Chevron verspricht eine neue Seite, die Unterstreichung wirkt wie ein Link. Zeilen mit eigener Aktion („Zum Soll zählen“, Häkchen in „Plan aktualisieren“) hätten zwei Ziele übereinander; ein Tipp auf die Zeile zum Anhaken öffnet dann versehentlich die Erklärung.
- Kostet: mittel: `CheckItems`, `ChangeList` (Zeile als Knopf, Häkchen getrennt), `TipCard`, `TipLine`, `ShoulderField`, Kacheln; Tests.
- Bricht: Wortliste/E1 Entscheidung 3 („Schulter … mit ‚Warum?‘“) und B5 (BMI „sichtbar mit ‚Warum?‘“): das Wort verschwindet ganz, die Beschriftung der Entscheidungen müsste der Nutzer neu freigeben. Tests: `einfach.test.js:44` (`summary="Warum?"`), `edit.spec.js:54`, `session.spec.js:40`, `tips.spec.js:35`, `ui.spec.js:477` (Knopf „Warum?“), `coach.spec.js:25–30` („Warum fragen wir das?“ über `details`). design.md 9 (`circle-help` = „Warum?“).

**b – Kleiner i-Knopf am Titel (empfohlen)**
- Tut: Statt „Warum?“ steht rechts am Titel ein Knopf mit „i“: sichtbar ein Punkt 22 px (in Kacheln 20 px) in `--info-soft` mit 1-px-Rand in `--control-border` (≥ 3 : 1, als Knopf erkennbar) und einem eigenen „i“, das den Punkt füllt (Strich 3, Zeichen ≈ 12 px hoch, nicht das kleine Lucide-„i“ mit 5 px). Offen ist er gefüllt (`--info`/`--on-info`). Auf getönten Flächen (Kachel, Tipp) wird der Punkt `--card`. Trefferfläche 44 × 44 über negativen Rand, Name für Screenreader „Warum: <Titel>“. Zeichnung als Unterpunkt (keine eigene Entscheidung): statt des Punkts ginge auch Lucide `info` als Linien-Icon (Kreis mit „i“); es verwechselt sich im Plan-Check aber mit dem Kategorie-Icon `info` links und wirkt eher wie Schmuck. Wohin es führt (eine Regel für alle Stellen, N10): Kurze Erklärungen ohne Daten und ohne Quelle (Schulter, Kachel, „Warum fragen wir das?“ ohne Quellen) öffnen sich als Blase direkt unter der Zeile, auch innerhalb eines Sheets. Alles mit Daten oder Quellen öffnet wie heute das WhySheet; aus einem Sheet heraus schließt es dieses kurz (kein Stapel) – so wie heute im `SuggestSheet` („Warum?“ je Übung mit Quellen, Scrollstand bleibt über `bind:scrollTop`). „Warum fragen wir das?“ im Trainingsprofil und im `RestrictionSheet` nennt Quellen und bleibt deshalb als Blase mit Quellnamen und Links (`CiteText`) unter der Karte, nicht als Sheet. Der Fließtext in `einstellungen/+page.svelte:548` wird zu „Jeder Tipp nennt seine Quelle unter dem i-Knopf.“
- Spart: Je Stelle eine 44-px-Zeile: „Plan aktualisieren“ ca. 9 × 44 = ca. 400 px, Trainingsprofil 8 × 44 = 352 px, Tipp-Karte 1 Steuerelement weniger im Fuß.
- Nervt: Neue Form, die man einmal lernen muss. Wer „Warum?“ als Wort gewohnt ist, sucht kurz.
- Kostet: klein bis mittel: neue Komponente `InfoButton.svelte` (eigenes Symbol), 8 Code-Stellen, Fließtext, Tests. In `themeColor.test.js` ergänzen: Zeichen `--info-ink` auf dem Punkt (`--info-soft`, `--card`) ≥ 4,5 : 1 (Kreuzpaar schon vorhanden) und Punktrand `--control-border` gegen `--card`/`--background` ≥ 3 : 1.
- Bricht: Wortliste/E1 Entscheidung 3 („Schulter … mit ‚Warum?‘“) und B5 aus einfach-onboarding.md §6 (BMI „sichtbar mit ‚Warum?‘“): Beide stehen auf der Liste „Nie verstecken“. Der i-Knopf bleibt dort auf Ebene 1 sichtbar, nur das Wort wird zum Namen des Knopfs; die Beschriftung der Entscheidungen muss der Nutzer anpassen (offene Frage). Tests: `einfach.test.js:44` (`summary="Warum?"` an `ShoulderField`), `edit.spec.js:54`, `session.spec.js:40`, `tips.spec.js:35`, `ui.spec.js:477` (Name exakt „Warum?“), `coach.spec.js:25–30` (öffnet „Warum fragen wir das?“ in der Karte Erfahrung über `details`/`summary`). design.md 9: Die Bedeutung „Warum?“ wandert von `circle-help` zum Punkt mit „i“. Specs mit Namen „Warum: …“ bleiben grün.

**c – „i“ mit kleinem Wort**
- Tut: „i“ 16 px plus „Warum?“ in 13 px `--info-ink`, unter dem Text statt als eigene Zeile. Die Trefferfläche ist 44 px hoch, sichtbar 32 px, nach oben und unten über negativen Rand.
- Spart: Je Stelle ca. 12 px statt 44 px. Auf „Plan aktualisieren“ ca. 290 px.
- Nervt: Bleibt eine eigene Zeile und wirkt kaum kleiner. In der Kachel passt es schlecht (die Kachel ist selbst ein Knopf).
- Kostet: klein.
- Bricht: `einfach.test.js:44` (erwartet `summary="Warum?"` an `ShoulderField`; hier ein Textknopf statt Disclosure) und `coach.spec.js:25–30`, falls „Warum fragen wir das?“ ebenfalls zum Textknopf wird. Das Wort „Warum?“ bleibt sichtbar, die übrigen Textprüfungen bleiben gleich.

**Empfehlung b.** Der Punkt ist als Knopf erkennbar und verwechselt sich nicht mit dem Kategorie-Icon `info` im Plan-Check. Er ist kleiner als heute und trotzdem sichtbar. „Warum?“ bleibt als Name, im Sheet-Titel und in der Blase erhalten.

**Wo nicht.**
- „Wie wird gerechnet?“ und Methoden bleiben Aufklapp-Bereiche.
- „Meiden“ und „Mit Behandlungsteam klären“ bleiben als Text in der Zeile; der Knopf erklärt nur.

**Abhängigkeiten.** V5 (Regel 6), V7, Vorschlag „Plan aktualisieren“.

**Betroffene Dateien.**
- Komponenten: `CheckItems.svelte`, `ChangeList.svelte`, `TipCard.svelte`, `TipLine.svelte`, `ShoulderField.svelte`, `WhySheet.svelte` (Einstieg), `routes/einstellungen/training/+page.svelte` („Warum fragen wir das?“), `routes/plan/aktualisieren/+page.svelte`.
- Neu: `InfoButton.svelte`.
- Tests: wie unter „Bricht“, dazu `design.md` 9.

**Querverweise:** Hängt ab von V16 (V16 b nutzt das i an der Schulter-Frage; ohne V6 bleibt dort „Warum?“); Wirkt zusammen mit V7 (i am Titel der Tipp-Karte); Wirkt zusammen mit V11 (ersetzt „Warum fragen wir das?“); Wirkt zusammen mit V15 (Text der Hinweiszeile hinter i); Wirkt zusammen mit V18 (Hinweise im Plan-Check).

---

### V7 Tipps heben sich ab

**Frage.** Wie erkennt man einen Tipp als Tipp, ohne dass er laut wird?

**Befund.**
- Die Tipp-Karte sieht aus wie jede Karte (gleiche Fläche, Rand 1 px, Radius 4 px).
- Sie ist 145 px (Ruhetag) bis 260 px (Trainingstag) hoch.
- Im Fuß stehen drei Steuerelemente à 44 px, eines davon „VERSTANDEN“ in Großschrift.

**Varianten.**

**a – Ohne Kartenfläche, mit Kante und Überzeile (empfohlen)**
- Tut: Keine Kartenfläche: Der Tipp steht ohne Rand direkt auf `--background`, links eine Kante 4 px in `--info`. Damit unterscheidet er sich eindeutig von allen Karten (`--card` mit Rand). Darüber die Überzeile „Tipp · <Kategorie>“ (12 px versal, `--info-ink`, Glühbirne 14 px). Das Kategorie-Icon steht in einer Kachel 32 px (`--info`/`--on-info`), der Text in `--foreground`. „Warum?“ wird zum Info-Knopf am Titel (V6 b). „Verstanden“ ist ein Textknopf in `--info-ink` statt einem Großschrift-Rahmenknopf, „⋯“ bleibt. Gleich in der Zusammenfassung (kompakt) und in der Auswertung. Die Tipp-Zeile in der Einheit bekommt nur die Kante.
- Spart: Höhe etwa gleich (ca. 145 px, Überzeile statt Rand und Innenabstand). Ein Großschrift-Knopf, ein Steuerelement im Fuß und eine Kartenfläche weniger.
- Nervt: Abheben tun Kante, Kachel und Überzeile, nicht eine Farbfläche. Eine Tönung `--info-soft` wurde verworfen: Im Studio-Theme ist `--info` Graphit, die Fläche läge gegen `--card` nur bei 1,16 : 1 (hell) bzw. 1,23 : 1 (dunkel) und wirkte dunkel wie eine weitere Karte (gemessen).
- Kostet: klein: `TipCard.svelte`, `TipLine.svelte` (Kante), dazu Tests.
- Bricht: design.md 11.4 („Tipp-Karte … Karte“, Fuß „Warum?“ und „Verstanden“); CLAUDE.md UI („Lucide-Icons in `--info-ink` … Tipps je Kategorie …, Text `--mute`“): hier Kategorie-Icon als `--on-info` auf einer `--info`-Kachel und Text in `--foreground`. Das Paar `--on-info` auf `--info` ist als Rollenpaar schon in der Kontrastmatrix von `themeColor.test.js` (≥ 4,5 : 1); dessen Tipp-Test prüft nur „kein `--warning`“ und bleibt grün, `bausteine.test.js` prüft Tipps nicht. Dazu `tips.spec.js:35`/`ui.spec.js:477` (Knopf „Warum?“, über V6). „Verstanden“ bleibt als Name, der Test findet es weiter über die Rolle.

**b – Einzeiliger Banner, aufklappbar**
- Tut: Der Tipp ist eine Zeile von 52 px: Glühbirne in einer Kachel 32 px, „Tipp: <Titel>“, Chevron, Fläche `--info-soft`. Aufgeklappt (Akkordeon aus V5) erscheinen Text und Aktionen als Textknöpfe. Ausnahme: Tipps der Kategorie Sicherheit stehen immer offen.
- Spart: Zugeklappt ca. 90 px (52 statt 145 px).
- Nervt: Den eigentlichen Rat liest man erst nach einem Tipp, vieles bleibt also ungelesen. „Gezeigt“ (`markShown`) zählt dann, obwohl nur der Titel zu sehen war: Cooldown und „Ein Tipp bleibt den Tag über“ verlieren ihren Sinn.
- Kostet: mittel (`markShown` erst beim Aufklappen, Ausnahme Sicherheit).
- Bricht: „Nie verstecken“ für „ärztlich klären“ (Tipp `clearance`), wenn er nicht offen bleibt. Dazu design.md 11.4 und die Specs `tips.spec.js`/`ui.spec.js` (Text der Karte sofort sichtbar).

**c – Abzeichen „1 Tipp“, Tipp im Sheet · geschärft 5. 12. 2026**
- Tut: **Geschärft (5. 12. 2026):** andere Strategie als a und b. Der Tipp bekommt **keinen eigenen Platz auf der Seite**: In der Wochenkarte steht unten rechts ein Abzeichen „Tipp 1“ (44 px, Glühbirne in `--info-ink`, Zahl auf `--info`). Antippen öffnet ein Sheet mit Kategorie, Titel, Text, „Warum?“ und „Verstanden“; „Verstanden“ nimmt das Abzeichen weg. **Ausnahme Sicherheit:** Tipps der Kategorie Sicherheit (ärztlich klären, Schulterwert steigt) stehen nie nur im Abzeichen, sondern als Zeile wie in a. Die frühere Variante c („Karte mit Kopfzeile „Tipp““) unterschied sich von heute nur durch Rand und Kopfzeile und ist verworfen.
- Spart: Die ganze Tipp-Fläche: 145–260 px weniger auf Start, eine Karte weniger im ersten Bildschirm (E1 Regel 3); „Training starten“ rückt unter die Wochenkarte.
- Nervt: Den Rat sieht nur, wer tippt – wie b, aber noch versteckter (kein Titel sichtbar). `markShown` darf erst beim Öffnen zählen, sonst laufen Cooldowns ohne gelesenen Tipp ab. Ein Abzeichen mit Zahl erinnert an Mitteilungs-Zähler und kann drängeln.
- Kostet: mittel: Abzeichen in der Wochenkarte (Start) bzw. im Abschnittskopf (Auswertung, Zusammenfassung), `TipCard` als Sheet-Inhalt, `markShown` beim Öffnen, Sicherheits-Ausnahme.
- Bricht: design.md 11.4 (Tipp-Karte), CLAUDE.md Startseite („darunter höchstens ein Tipp (`TipCard`)“) und Tipps-Anzeige („Startseite (1 Karte unter „Heute“)“); `tips.spec.js` (Text sofort sichtbar). „Nie verstecken“ bleibt durch die Sicherheits-Ausnahme gewahrt.
- iOS: Gleich in der iPhone-App (derselbe Build in WKWebView); das Sheet ist `BottomSheet.svelte` wie überall. Kein natives Gegenstück; ein App-Badge am Symbol ist ausdrücklich nicht gemeint (Tipps nie als Mitteilung).

**Empfehlung a.** Diese Variante ist hell und dunkel eindeutig als Hinweis erkennbar (keine Karte, Kante und Überzeile), nutzt die Info-Rolle und bleibt trotzdem leise. Sie zeigt ohne zusätzlichen Tipp alles und funktioniert auch für Sicherheits-Tipps (ärztlich klären, Schulterwert steigt), die nie zugeklappt sein dürfen.

**Offen.** Im Studio-Theme ist `--info` Graphit, und `--info-soft` ist schwach: hell L ≈ 0,95, dunkel gleich `--muted`. Das Abheben tragen Kante und Kachel. R4/R5 sollten dafür eine eigene Tönung prüfen.

**Abhängigkeiten.**
- V6 und V5 (b nutzt das Akkordeon).
- Die Gamification-Seite übernimmt für den Meilenstein-Tipp dieselbe Optik (nur Verweis).

**Betroffene Dateien.**
- `TipCard.svelte`, `TipLine.svelte`, `SessionSummary.svelte` (kompakt), `routes/auswertung/+page.svelte`, `app.css`.
- `tokens/themes.mjs` nur, falls eine eigene Tipp-Tönung kommt (R4/R5).
- Tests: `tips.spec.js`, `ui.spec.js`, `themeColor.test.js` (Verwendung).

**Querverweise:** Wirkt zusammen mit V4 („Verstanden“ als Textknopf); Wirkt zusammen mit V6 (i am Titel); Wirkt zusammen mit V12 (Tipp auf Start); Wirkt zusammen mit V17 (Tipp in der Auswertung).

---

### V8 Formularzeilen: gleiche Feldhöhe

**Frage.** Nur bündig machen oder die Zeile dabei auch verkleinern?

**Befund.**
- Auf dem iPhone ist das Datumsfeld auf Körper → Eintragen niedriger als das Gewichtsfeld.
- In Chromium sind beide 44,0 px hoch und bündig (y 174,8–218,8). Der Fehler zeigt sich dort also nicht.
- Wahrscheinliche Ursache, in WebKit **nicht nachgemessen**:
  - `app.css:116–118` gibt Eingaben nur `min-height: 44px`, ohne `height`, ohne `line-height` und ohne `appearance`-Reset.
  - Das native WebKit-Datumsfeld bringt eigene Innenmaße mit.
  - `.row` (`koerper/+page.svelte:324`) gleicht nicht an.

**Varianten.**

**a – Nur bündig, 50 / 50**
- Tut: Neuer Token `--control-h: 44px`. `input`, `select` und Datumsfelder bekommen `height: var(--control-h)` statt nur `min-height`, dazu `line-height: 1.2`. Datumsfelder zusätzlich `-webkit-appearance: none`, `::-webkit-date-and-time-value { margin: 0; text-align: left }`, Kalender-Icon rechts und `--background` wie jedes Feld. Feldzeilen richten sich an der Unterkante aus (`align-items: end`). Gilt überall, auch beim Nachtragen (Start und Dauer) und im Körperprofil.
- Spart: 0 px. Behebt den Fehler.
- Nervt: Die Zeile bleibt so groß wie heute: Abschnittstitel, zwei Beschriftungen, Aufklapp-Zeile und Knopf.
- Kostet: klein: `app.css`, `tokens` (Generator). Abnahme am iPhone, weil Chromium den Fehler nicht zeigt.
- Bricht: nichts.

**b – Tag als Chip, Feld und Eintragen in einer Zeile (empfohlen)**
- Tut: Fix aus a, dazu: Das Datum wird ein Chip „Heute, 5.12.“ (Kalender 16 px, Chevron, 44 px Trefferfläche) rechts über dem Feld. Er öffnet den nativen Datumswähler (das `input type=date` liegt unsichtbar über dem Chip), ist kein Feld mehr und kann nicht mehr anders hoch sein. Gewicht und „Eintragen“ stehen in einer Zeile, beide `--control-h-lg` = 48 px (Zeile mit Hauptaktion; Felder sonst `--control-h` = 44 px), Einheit „kg“ im Feld. „Körperfett und Umfänge“ als Textknopf mit „+“ klappt die Felder darunter auf. Hinweis „Für diesen Tag gibt es schon Werte …“ wie heute unter der Zeile.
- Spart: Formular ca. 150 px statt ca. 230 px unter dem Abschnittstitel (Beschriftungszeile und eigene Knopfzeile fallen weg). Ein Element ab 44 px weniger.
- Nervt: Nachtragen eines anderen Tags ist weniger offensichtlich, weil ein Chip statt eines Felds dasteht. „Eintragen“ ist schmaler.
- Kostet: klein bis mittel: `routes/koerper/+page.svelte`, Fix aus a. Specs, die das Datumsfeld über die Beschriftung „Tag“ suchen, passen den Namen an („Tag: Heute, 5.12.“).
- Bricht: Disclosure-Regel (CLAUDE.md: Aufklapp-Bereiche nur über `Disclosure.svelte` mit Chevron) und `disclosure.spec.js:75–76` (erwartet „Körperfett und Umfänge“ als Disclosure mit Chevron), weil daraus ein Textknopf mit „+“ wird. `koerper.spec.js (zwei Stellen)` (`getByLabel('Tag').fill`) bleibt grün, solange das unsichtbare Datumsfeld den Namen „Tag“ behält. Die Hauptaktion des Körper-Tabs heißt wie auf Start „Eintragen“ statt „Speichern“ (ein Wort für dieselbe Handlung, G): Das ändert die Paket-4-Festlegung „Hauptaktion bleibt Speichern“ im Wortlaut und `koerper.spec.js:60`/`:63` (Knopf „Speichern“) – die Specs suchen dann „Eintragen“. Beim Bearbeiten eines Eintrags im Sheet bleibt „Speichern“.

**c – Stepper statt Feld, vom letzten Wert aus · geschärft 5. 12. 2026**
- Tut: **Geschärft (5. 12. 2026):** andere Strategie als a und b. Es gibt **kein Gewichtsfeld neben dem Datum** mehr: Der Wert ist vom letzten Eintrag vorbelegt und steht groß (32 px) zwischen „−“ und „+“ (je 52 × 62 px, Schritt 0,1 kg); Antippen der Zahl öffnet die Zifferntastatur. „Eintragen“ darunter über die volle Breite, „Anderer Tag“ und „Körperfett, Umfänge“ als Textknöpfe. Gewogen wird täglich mit kleinen Unterschieden – zwei Tipps statt Tastatur. Die frühere Variante c („40 / 60, Einheit im Feld“) war a mit anderer Spaltenteilung und ist verworfen; „Einheit im Feld“ steckt schon in b.
- Spart: Tastatur und Zielen ins Feld (meist 1–3 Tipps statt 6); der Datumsfehler verschwindet, weil das Datum kein Feld neben dem Gewicht ist. Höhe etwa wie heute.
- Nervt: Vorbelegung kann zum gedankenlosen „Eintragen“ des alten Werts verleiten – deshalb steht „zuletzt 78,6 kg am Do“ dabei, und ohne Änderung fragt die App „Gleicher Wert wie Do?“ nicht nach, sondern trägt ihn ein (G, zu klären). Größere Sprünge (nach dem Urlaub) brauchen die Tastatur.
- Kostet: mittel: `NumStepper` in groß für Körper und Start („Gewicht heute“), Vorbelegung aus `body_log`, Datum als Textknopf mit unsichtbarem `input type=date` wie b.
- Bricht: Disclosure-Regel wie b („Körperfett, Umfänge“ als Textknopf); `koerper.spec.js` (`getByLabel('Gewicht').fill` braucht ein Feld mit diesem Namen – die Zahl bleibt ein `input` mit Namen „Gewicht (kg)“); Paket 4 „Hauptaktion bleibt Speichern“ wie b.
- iOS: Umsetzbar in WKWebView; „−“/„+“ geben Haptik über `haptic.js` (in der App `@capacitor/haptics`), lange Drücken wiederholt nicht (Safari kennt kein zuverlässiges `pointerdown`-Wiederholen ohne Zoom-Gesten, G). Die Zahl öffnet über `inputmode="decimal"` das Ziffernfeld. Kein natives Gegenstück.

**Empfehlung b.** Der Fehler verschwindet an der Wurzel (kein natives Datumsfeld mehr neben dem Gewicht), und die Zeile wird kürzer. In den meisten Fällen trägt man „heute“ ein, also gehört das Datum nicht in eine gleich große Spalte. Mit V9 b steht darunter sofort der Stand.

**Regel (G).** Felder einer Zeile sind gleich hoch (`--control-h`), Beschriftungen einzeilig, die Einheit steht im Feld. Das gilt auch für:
- Bearbeiten und Nachtragen (`datetime-local` neben „Dauer“);
- Körperprofil;
- `NumStepper`.

**Abhängigkeiten.** V9; Seiten-Vorschlag Körper (V2-K2).
- K2 klappt das Formular über „Eintragen“ auf. V8 gilt für das Formular, wo immer es steht.
- K2 ändert die P4-Festlegung „Hauptaktion bleibt Speichern“ (Formular erst nach einem Tipp). V8 b ändert nur das Wort: der Knopf heißt wie auf Start „Eintragen“.

**Betroffene Dateien und Tests.**
- Dateien: `web/src/app.css` (Eingaben), `web/scripts/tokens/themes.mjs` + Generator (`--control-h`), `routes/koerper/+page.svelte`, `routes/einheiten/bearbeiten/+page.svelte`, `routes/einstellungen/+page.svelte` (Körperprofil), `NumStepper.svelte`.
- Tests: `koerper.spec.js`, `disclosure.spec.js`, `nachtragen.spec.js`, `ui.spec.js` (Touch-Ziele).

**Querverweise:** Hängt ab von V14 (V14 a nutzt die Eingabezeile aus V8 b); Wirkt zusammen mit V12 (Gewichtszeile auf Start).

---

### V9 Kennzahlen: weniger, kleiner, nie leer

**Frage.** Wie viele Kennzahlen stehen auf dem ersten Blick, und in welcher Form?

**Befund.**
- Körper zeigt 6 Kacheln à 94–111 px (Wert 28 px Archivo), zwei davon nur mit „–“.
- „Diese Woche“ in der Auswertung zeigt 6 Kacheln (118–120 px), Start 3 (82 px).
- E1 erlaubt höchstens 4 Kennzahlen.

**Varianten.**

**a – 2 Kacheln + „Weitere Werte“**
- Tut: Höchstens 2 Kacheln wie heute (Wert 28 px), alle übrigen Kennzahlen in einem Akkordeon „Weitere Werte“ (V5 a) mit den Werten im Teaser. Leere Werte erscheinen nur dort als Handlung („Taille messen“), nie als „–“.
- Spart: Körper: 2 Kacheln (ca. 94 px) und eine Zeile (ca. 61 px) statt 3 Reihen (ca. 320 px): ca. 165 px. Auswertung: ca. 190 px.
- Nervt: Die Kacheln bleiben die größten Flächen der Seite. Ziel und BMI rücken einen Tipp tiefer.
- Kostet: klein: `routes/koerper`, `routes/auswertung`.
- Bricht: `koerper.spec.js` sucht Ziel, BMI, Taille/Größe und Körperfett als Kachel (`.tile`/`.k`, Zeilen 40–127); diese Werte wandern ins Akkordeon, die Specs müssen es erst öffnen. Die Regel „höchstens 4“ ist damit eingehalten.

**b – Kennzahlenzeile + „Weitere Werte“ (empfohlen)**
- Tut: Statt Kacheln eine Kennzahlenzeile (`KpiRow.svelte`): bis 3 Werte (ab 390 px auch 4), Beschriftung 12 px 600, Wert Archivo 800 20 px, optional eine Unterzeile 13 px, dünne Trennlinien, ohne Icons. Jede Zelle kann ein Knopf sein (≥ 44 px hoch, z. B. Ziel öffnet „Größe und Ziel“). Der Rest steht wie in a im Akkordeon „Weitere Werte“. Leere Werte nur dort als Handlung.
- Spart: Körper: ca. 66 px (Zeile) und 61 px (Akkordeon) statt ca. 320 px, also ca. 190 px. Auswertung ca. 260 px. Große Elemente auf Ebene 1: 6 Kacheln → 0.
- Nervt: Zahlen wirken weniger kräftig als die heutigen Studio-Kacheln. Lange Werte („75 / 40 min“) brauchen bei 360 px die kleinere Einheit.
- Kostet: klein bis mittel: neue Komponente, `routes/koerper`, `routes/auswertung`, Start-Woche nach Seiten-Vorschlag.
- Bricht: CLAUDE.md „Kennzahl-Kacheln tragen ein Icon“ und design.md 11.5 („Do: Icon in jeder Kachel“): Die Zeile hat keine Icons. Die Regel müsste „Kacheln mit Icon, Kennzahlenzeile ohne“ heißen. Dazu design.md 3.1 (Studio-Kacheln als Umkehrfläche, die es dann nicht mehr gibt) und `koerper.spec.js` (sucht alle Werte als `.tile`, Zeilen 10–127).

**c – Ein Satz statt Kacheln · geschärft 5. 12. 2026**
- Tut: **Geschärft (5. 12. 2026):** andere Strategie als a und b. **Keine Kacheln und keine Zahlenzeile**: Der Stand steht als ein Satz (20 px, Werte fett, das Gewicht 26 px Archivo), Unterzeile 14 px mit Ø 7 Tage und Tempo. Was nicht in den Satz passt, steht wie in a/b unter „Weitere Werte“. Ohne Ziel lautet der Satz „78,4 kg heute – 1,2 kg weniger als vor 30 Tagen.“, ohne Daten „Trag dein Gewicht ein, dann steht hier dein Verlauf.“ (nie „–“). Die frühere Variante c („2 × 2 kleine Kacheln“) war a mit kleineren Kacheln und ist verworfen; die Regel „leere Werte fallen weg“ gilt jetzt für alle Varianten.
- Spart: Körper ≈ 230 px (Satz ≈ 90 px statt 320 px Kacheln), Auswertung ≈ 280 px. Große Elemente auf Ebene 1: 6 Kacheln → 0, auch keine Zahlenzeile.
- Nervt: Zahlen sind schlechter zu überfliegen und Woche für Woche zu vergleichen; der Satz braucht feste Textbausteine je Zustand (Ziel erreicht, zugenommen, kein Ziel, zu wenig Daten). Bei 360 px wird er vierzeilig.
- Kostet: mittel: Satzbausteine als reine Funktion (z. B. `bodyLine(log, profile)`, `weekLine(summary)`) mit Unit-Test für jeden Zustand und die Wortliste („Weitere Einheiten“, „Zone 2“); `routes/koerper`, `routes/auswertung`.
- Bricht: CLAUDE.md „Kennzahl-Kacheln tragen ein Icon“ und design.md 11.5 (es gibt keine Kacheln mehr); `koerper.spec.js` sucht Werte als `.tile` (Zeilen 10–127) und muss den Satz lesen. E1 Regel 4 ist erfüllt (jede Zahl mit Einheit bzw. Soll im Satz).
- iOS: Gleich in der iPhone-App (derselbe Build in WKWebView); `text-wrap: pretty` kennt Safari erst ab 17.4 (ältere fallen auf normalen Umbruch zurück, kein Fehler). Kein natives Gegenstück nötig.

**Empfehlung b.** Diese Variante spart die meisten großen Elemente. Der erste Blick bleibt beim Stand, nicht bei Rahmen und Icons, und Verlauf bzw. Diagramm rücken in den ersten Bildschirm. Sie passt zum „Kopfsatz zuerst“ der Auswertung (V2-F2).

**Hinweise.**
- Start („Kraft 2/2 · Zone 2 75/40 · Weitere 1“) folgt dem Seiten-Vorschlag B2.
- Die BMI-Einordnung (NICE) steht mit Info-Knopf im Akkordeon, nie im Teaser. So erscheint keine Kategorie auf dem ersten Blick.
- Regel: leere Kennzahlen nie auf Ebene 1.

**Abhängigkeiten.** V5 a, V6 b, V8; Seiten-Vorschläge Körper (K2), Auswertung (F2) und Start (B2).

**Betroffene Dateien und Tests.**
- Dateien: neu `KpiRow.svelte`; `routes/koerper/+page.svelte`, `routes/auswertung/+page.svelte`, `routes/+page.svelte` (Woche, nach B2), `app.css`.
- Tests: `koerper.spec.js`, `auswertung.spec.js`, `kennzahlen.spec.js`, `ersterblick.spec.js`, `heute.spec.js`, `CLAUDE.md` (Regel „Kennzahl-Kacheln tragen ein Icon“; `bausteine.test.js` prüft sie nicht), `design.md` 3.1/11.5.

**Querverweise:** Hängt ab von V5 („Weitere Werte“ ist ein Akkordeon aus V5); Wirkt zusammen mit V12 (Wochenzeile auf Start); Wirkt zusammen mit V14 (Körper); Wirkt zusammen mit V17 (Auswertung).

---

### V10 Einstellungen: Akkordeons oder Unterseiten

**Frage.** Klappen die Gruppen auf der Seite selbst auf (dein Vorschlag), führen sie auf Unterseiten (E2) oder beides gemischt?

**Befund (heute).**
- 10 Abschnitte stehen offen untereinander: **4471 px**, 5,3 Bildschirme.
- Größte Abschnitte: Körperprofil 666 px, Im Studio 626 px, Tipps 506 px.
- Den ersten Bildschirm füllen Training und Darstellung. Gefüllte Flächen auf der Seite: 8; die erste („Import-Schlüssel erzeugen“) liegt bei y 2000.

**Einordnung aller heutigen Abschnitte (gilt für a, b und c gleich).**

| Gruppe | Zeile | Inhalt heute | Teaser (Beispiel) |
|---|---|---|---|
| Training | Routinen & Wochenplan | Link /plan | „Mo Ganzkörper A · Mi Ausdauer · Fr Ganzkörper B“ |
| Training | Trainingsprofil | Link /einstellungen/training | „2 Krafttage · 60 min · Studio“ |
| Über dich | Körperprofil | Körperprofil mit Grundumsatz/Tagesbedarf | „78,4 kg · 180 cm · Jahrgang 1990“ |
| Über dich | Puls & Verbindungen | Puls, Puls aus Apple Health (`#health-puls`), Apple Health (App), Pulsgurt (`#pulsgurt`) | „Zone 2 109–133 /min · Apple Health: kein Schlüssel“; Markierung „1 offener Puls-Import“ bzw. „Health: Gewicht zum Übernehmen“ |
| In der App | Im Studio (`#studio`) | Ton, Vorwarnung, Scheiben, Scheiben-Übungen | „Ton an · Vorwarnung aus · 7 Scheiben“ |
| In der App | Tipps (`#tipps`) | Hauptschalter, Kategorien, zurücksetzen | „An · alle 5 Arten“ |
| In der App | Mitteilungen | Benachrichtigungen (Aktivieren, Test, Schalter) | Markierung „Erst installieren“ · „5 von 7 Arten an“ (alle Schalter der Liste, Prüfung 23. 12. 2026 K-001) |
| In der App | Darstellung (`#darstellung`) | Hell/Dunkel | „Automatisch · gerade dunkel“ |
| Konto | Daten | CSV-Exporte (aus Auswertung und Körper, wie E2) | „Einheiten und Körperdaten als CSV“ |
| Konto | Über die App | Link Bildnachweise | – |
| – | Abmelden | Textknopf in `--destructive-ink`, Rückfrage bleibt | – |

**Varianten.**

**a – Akkordeons mit Kurzfassung (empfohlen)**
- Tut: Eine Seite, vier Gruppen mit Überzeile (12 px versal, ohne Kachel). „Routinen & Wochenplan“, „Trainingsprofil“ und „Über die App“ bleiben Links auf ihre Seiten. Alles andere ist ein Akkordeon (V5 a, Zeile ≥ 60 px). Zugeklappt nennt es Stand und Werte, aufgeklappt zeigt es die heutigen Felder und Schalter. Puls und beide Apple-Health-Teile werden zu „Puls & Verbindungen“, die zwei Mitteilungs-Abschnitte zu „Mitteilungen“. „Daten“ übernimmt die CSV-Exporte (wie in E2). Scheiben und Tipp-Arten klappen innerhalb noch einmal auf (Ebene 3). Anker (`#studio`, `#tipps`, `#darstellung`, `#health-puls`, `#pulsgurt`) öffnen ihr Akkordeon, ebenso ein Feldfehler. Was etwas zu tun verlangt, steht zugeklappt als Markierung im Teaser: „Erst installieren“, „1 offener Puls-Import“, „Health: Gewicht zum Übernehmen“.
- Spart: Zugeklappt 953 px statt 4471 px (gemessen im Entwurf, 1,4 statt 5,3 Bildschirme). Im ersten Bildschirm stehen alle Gruppen bis „Darstellung“. Gefüllte Flächen: 0 statt 8.
- Nervt: Mehrere offene Akkordeons machen die Seite wieder lang. Ein Formular (Körperprofil) mit Autospeichern steckt in einer Zeile, die man auch zuklappen kann, bevor „Gespeichert“ erscheint.
- Kostet: mittel: `routes/einstellungen/+page.svelte` (Gruppen, Teaser-Texte, Anker öffnen), `Disclosure.svelte` (Variante aus V5 a), `HrImportSettings.svelte` (Zähler für den Teaser). Neue Routen gibt es nicht, `appUpdate.js` bleibt, ebenso `nav.js`.
- Bricht: E2-Entscheidung „gruppierte Liste mit Unterseiten“ (`einfach-onboarding.md` 3.6 und 5) und CLAUDE.md „Ebene 3: `/einstellungen` als gruppierte Liste …, Inhalte auf Unterseiten“. Specs, die über Anker oder Sichtbarkeit gehen und künftig erst aufklappen: `studio-settings`, `tips`, `appearance`, `hrimport`, `hr`, `ui` (Touch-Ziele in geöffneten Bereichen). Abschnittstitel werden Gruppenbeschriftungen (Stufe 3 aus V3 b): CLAUDE.md UI „Abschnittsüberschriften (Einstellungen …) laufen über SectionTitle“. `bausteine.test.js` bleibt grün: Er prüft nur, dass jedes verwendete `SectionTitle` ein Icon trägt und keine `<h2 class="sec">`-Kopien bestehen. `disclosure.spec.js:58–61` erwartet „Wie wird Zone 2 berechnet?“ und „Wie wird gerechnet?“ auf `/einstellungen` sofort sichtbar (`offsetParent`); sie stecken dann im zugeklappten Akkordeon „Körperprofil“ bzw. „Puls & Verbindungen“. Anpassung: erst das Akkordeon öffnen (Klick auf die Teaser-Zeile), dann wie bisher prüfen.

**b – iOS-Liste: ein Wert rechts, Unterseiten (E2) · geschärft 5. 12. 2026**
- Tut: **Geschärft (5. 12. 2026):** E2 als **iOS-Einstellungsliste**, damit sie sich klar von a (Akkordeons mit zweizeiliger Kurzfassung) unterscheidet: Zeilen 48 px, Icon 18 px weiß auf einer 30-px-Kachel (`--icon-bg`/`--on-icon`), Titel links, **ein** kurzer Wert rechts in `--muted-foreground`, Pfeil; Gruppen als eigene gerundete Listen mit Überzeile (Stufe 3 der Titeltreppe). „Abmelden“ als letzte Zeile in `--destructive-ink`. Jede Zeile öffnet eine Unterseite mit Zurück-Knopf (zum Ausprobieren: Körperprofil, Darstellung). Markierungen wie in a stehen statt des Werts („1 Meiden“). Die bisherige Fassung (zweizeilige Kurzfassung unter dem Titel) sah zugeklappt fast aus wie a.
- Spart: Startseite der Einstellungen etwa 720 px (11 Zeilen à 48 px und 4 Überzeilen, hochgerechnet aus der gemessenen Fassung mit 56-px-Zeilen: 936 px) – passt fast in einen Bildschirm. Die Unterseiten sind 130–650 px hoch.
- Nervt: Jeder Schalter ist einen Seitenwechsel tiefer, zurück ebenso; Ton aus, Tipps aus und Darstellung brauchen je zwei Tipps mehr als heute. Was steckt wo, sieht man erst auf der Unterseite.
- Kostet: groß: 7 neue Routen unter `/einstellungen/…`, `nav.js` (`SUB_PATHS`, TabBar „Einstellungen“ aktiv), Anker auf Unterseiten umleiten (Links aus Einheit, Tipps, Mitteilungen), `GUARDED_PATHS` für Körperprofil, 13 Specs auf `/einstellungen`.
- Bricht: nichts (ist die E2-Entscheidung). Die Gruppenbeschriftungen folgen Stufe 3 der Titeltreppe (V3 b); `bausteine.test.js` bleibt grün.
- iOS: Gleich in der iPhone-App (derselbe Build in WKWebView), nur CSS/Svelte; die Form ahmt die iOS-Einstellungen nach, ist aber kein natives `UITableView` (kein Gegenstück nötig). Unterseiten wie andere Routen der App; Wischen vom Rand zurück gibt es in WKWebView nur mit `allowsBackForwardNavigationGestures` (heute aus, eigenes Paket).

**c – Mischform: Schalter direkt, Formulare auf Unterseiten**
- Tut: Drei Hauptschalter (Ton, Tipps, Darstellung) stehen direkt auf der Seite, alles mit Feldern oder vielen Schaltern auf Unterseiten. Vorwarnung, Scheiben und Tipp-Arten stehen auf der Unterseite „Im Studio und Tipps“.
- Spart: Seite 993 px (gemessen). Die drei Schalter brauchen keinen Seitenwechsel.
- Nervt: Zwei Bedienmuster auf einer Seite. „Ton“ steht oben, die zugehörige Vorwarnung eine Ebene tiefer. Warum gerade diese drei Schalter oben stehen, ist eine Setzung (G).
- Kostet: groß, wie b, nur mit 5 statt 7 Unterseiten.
- Bricht: E2 teilweise (Ton und Tipps nicht auf ihrer Unterseite). Die Überzeilen brechen dieselben Festlegungen wie in a.

**Empfehlung a.** Sie erfüllt deinen Wunsch direkt, kostet am wenigsten (keine neuen Routen, keine Navigation), und die Seite ist zugeklappt so kurz wie die E2-Liste. Ton, Tipps und Darstellung bleiben einen Tipp entfernt, nicht zwei Seitenwechsel. E2 ist noch nicht gebaut, deshalb wäre jetzt der günstige Zeitpunkt zum Umentscheiden. Wirkt nur zusammen mit V5 a (Akkordeon-Baustein).

**Abhängigkeiten.** V5 a (Akkordeon-Baustein), V3 b (Überzeilen statt SectionTitle), V6 b (Info-Knopf an Grundumsatz/Tagesbedarf), V4 b (Abmelden als Textknopf).

**Vereinfachung 2.** Dort „ohne neue Entscheidung“ (Einstellungen deckt E2 ab, `vereinfachung/konzept.md` Abschnitt „Ohne neue Entscheidung“); V10 macht daraus eine Entscheidung. L2 (große Titel auf Übersichtsseiten) wäre für Einstellungen umzuentscheiden.

**Betroffene Dateien und Tests.** `web/src/routes/einstellungen/+page.svelte`, `web/src/lib/Disclosure.svelte`, `web/src/lib/HrImportSettings.svelte`, `web/src/lib/BeltStatus.svelte` (nur Platz), `web/src/lib/SettingRow.svelte`; Specs `studio-settings`, `tips`, `appearance`, `hrimport`, `hr`, `ui`, `ersterblick`; Unit `bausteine.test.js`.

**Bezug.** E2 (umentscheiden, Exporte nach Daten bleiben), E9 (Wortliste), R4 (Theme-Karten kommen in das Akkordeon „Darstellung“, Teaser nennt das Theme), R5 (Farb-Cache ändert nichts), R6/R7 ohne Bezug.

**Querverweise:** Hängt ab von V5 (nutzt das Akkordeon aus V5 a); Hängt ab von V3 (Gruppenbeschriftung = Stufe 3 der Titeltreppe aus V3 b); Wirkt zusammen mit V20 (mit V20 b/c entfällt die Zeile „Routinen & Wochenplan“); Wirkt zusammen mit V11 (gleiche Form im Trainingsprofil).

---

### V11 Trainingsprofil: Fragen zuklappen, Antwort als Kurzfassung

**Frage.** Wie werden die Fragen zugeklappt, und wann erscheint „Speichern“? Einschränkungen sind in keiner Variante versteckt.

**Befund (heute).**
- 11 Karten mit 40-px-Abschnittstitel, 8× „Warum fragen wir das?“, 96 Steuerelemente.
- **4164 px** hoch (4,9 Bildschirme). Einschränkungen bei y 2607, Gesundheit bei y 2844 (7. und 8. Stelle).
- Die Leiste „Speichern“ ist immer aktiv, auch ohne Änderung.

**Varianten.**

**a – Jede Frage ein Akkordeon, Leiste immer**
- Tut: Die 11 Karten werden zu einer Akkordeon-Gruppe in heutiger Reihenfolge. Zugeklappt zeigt jede Frage ihre Antwort (unbeantwortet: „Noch offen“). „Einschränkungen“ ist ebenfalls ein Akkordeon, nennt aber zugeklappt jede Meiden-, Klären- und Vorschlagskarte als Markierung. „Gesundheit“ mit „Ja“ markiert „Ärztlich klären“ genauso. „Speichern“ bleibt immer fest unten.
- Spart: Zugeklappt 826 px statt 4164 px (gemessen im Entwurf, mit Leiste). Ein offenes Akkordeon kostet seine heutige Kartenhöhe minus etwa 50 px Titel.
- Nervt: Die Sicherheitsfragen bleiben an 7. und 8. Stelle. Die Leiste lädt zum Speichern ein, auch wenn nichts geändert ist.
- Kostet: mittel: `routes/einstellungen/training/+page.svelte` (Gruppen, Teaser aus dem Formularstand), `coach.js` (Kurzfassung je Frage), V5-Baustein.
- Bricht: E2-Festlegung „Karte Einschränkungen … nie eingeklappt“ (`einfach-onboarding.md` 3.7) – hier nur über die Markierung im Teaser gehalten. CLAUDE.md UI: „die Karten des Trainingsprofils … laufen über SectionTitle“ (`bausteine.test.js`, `coach.spec.js` „Icon je Karte“). `coach.spec.js` muss zum Ausfüllen aufklappen.

**b – Drei Stufen, Einschränkungen offen, Leiste nur bei Änderungen (empfohlen)**
- Tut: Gliederung aus E2: „Das Wichtigste“ (Erfahrung, Tage und Zeit, Ziele, Gesundheit), „Genauer“ (Alltag, Schwerpunkt, Geräte), „Vorlieben“, dann „Plan aktualisieren“ und Löschen. Fragen sind Akkordeons mit der Antwort als Teaser. Ein offenes Akkordeon blendet den Teaser aus. „Einschränkungen“ ist kein Akkordeon, sondern eine immer offene Karte direkt nach „Gesundheit“ (Vorschlagskarte für Bestandskonten darin wie heute). „Warum fragen wir das?“ wird ein Info-Knopf an der ersten Frage im Akkordeon (V6 b). Die Leiste erscheint erst nach einer Änderung als „Änderungen speichern“ mit „Verwerfen“ (E2 Variante A); ohne Änderung steht unten nichts.
- Spart: Mit allem zugeklappt 1077 px statt 4164 px (gemessen; mit „Tage und Zeit“ offen wie im Bild 1251 px). Die Sicherheitsfragen liegen ganz im ersten Bildschirm. Im ersten Bildschirm gibt es ohne Änderung keine gefüllte Fläche.
- Nervt: Wer alles beantworten will, klappt neun Mal auf. Eine Änderung in einem später zugeklappten Akkordeon sieht man nur noch am Teaser und an der Leiste.
- Kostet: mittel: wie a, dazu `coach.js` (Formular „geändert?“ gegen den gespeicherten Stand, gibt es als `toCoachForm`-Vergleich schon für die Rückfrage beim Verlassen).
- Bricht: CLAUDE.md UI „Karten des Trainingsprofils … über SectionTitle“, `bausteine.test.js` und `coach.spec.js` („Icon je Karte“), `ersterblick.spec.js` nicht (eine Primäraktion, nur bei Änderung). E2 3.7 wird umgesetzt, nicht gebrochen; „Speichern“ als immer sichtbare Leiste (heute) ändert sich bewusst.

**c – Steckbrief: Antworten im Satz, sofort gespeichert · geschärft 5. 12. 2026**
- Tut: **Geschärft (5. 12. 2026):** andere Strategie als a und b. Statt Fragenliste ein **Steckbrief in Sätzen**: „Ich trainiere seit … an … pro Woche, je … im …“. Jede Antwort ist ein unterstrichenes Feld im Satz (44 px hoch), Antippen öffnet ein kleines Sheet mit der Auswahl; die Wahl speichert sofort (lokal zuerst, offline nachgereicht) mit 5 s „Rückgängig“. Unbeantwortete Fragen stehen als „Noch offen: + Alltag …“. Einschränkungen stehen ganz oben als eigene Karte mit „Meiden“ sichtbar (nie im Satz versteckt). Die frühere Variante c („Drei Stufen, automatisch speichern“) sah aus wie b ohne Leiste; das sofortige Speichern ist hier übernommen.
- Spart: Das ganze Profil passt in den ersten Bildschirm (ein Absatz statt 9 Karten bzw. Akkordeons), keine Speicherleiste, keine Rückfrage beim Verlassen.
- Nervt: Mehrfachantworten (Ziele mit Gewichtung, Schwerpunkt ≤ 3, Geräte) passen schlecht in einen Satz und brauchen größere Sheets; der Satz muss für jede Kombination grammatisch stimmen („1 Krafttag“, „ohne Ausdauertag“). Vorleser lesen einen langen Satz mit vielen Knöpfen – jede Antwort braucht einen Namen mit Frage („Krafttage: 3“).
- Kostet: groß: Satzbausteine je Frage (rein, mit Test), Auswahl-Sheets je Frage, Speichern je Antwort über `saveCoach` mit Rückgängig; `coach.spec.js` neu (kein „Speichern“-Knopf, Antworten über Sheets); `GUARDED_PATHS` nicht mehr nötig.
- Bricht: wie b, dazu E2 3.7 (Leiste nur bei Änderungen) und der Aufbau als Karten je Frage samt „Warum fragen wir das?“ je Karte (rückt in die Sheets, V6). „Nie verstecken“: Meiden und „ärztlich klären“ bleiben im ersten Bildschirm.
- iOS: Umsetzbar in WKWebView; Speichern offline über userField wie heute. Felder im Fließtext brauchen in Safari `display: inline-flex` mit fester Zeilenhöhe, sonst überlappen sich die 44-px-Ziele zweier Zeilen. Kein natives Gegenstück.

**Empfehlung b.** Sicherheit (Gesundheit, Einschränkungen) steht ohne Scrollen und ohne Aufklappen im ersten Bildschirm, die Antworten sind als Kurzfassung lesbar, und „Speichern“ erscheint nur, wenn es etwas zu speichern gibt. Sie setzt die in E2 schon geplante Gliederung um, statt eine neue zu erfinden. Die geschärfte c (Steckbrief) ist kürzer, passt aber nicht zu Mehrfachantworten (Ziele mit Gewicht, Geräte) und braucht für jede Frage ein eigenes Sheet; Empfehlung unverändert. Abhängig von V5 a (Akkordeon), V6 b (Info-Knopf statt „Warum fragen wir das?“) und V10 (Zeile „Trainingsprofil“ in den Einstellungen).

**Abhängigkeiten.** V5 a, V6 b, V3 b (Überzeilen „Das Wichtigste“ …), V10 (Zeile „Trainingsprofil“ mit Teaser).

**Vereinfachung 2.** Dort „ohne neue Entscheidung“ (E2); V11 legt Teaser, Platz der Einschränkungen und Leistenverhalten fest. L2 (große Titel) wäre für das Trainingsprofil umzuentscheiden.

**Betroffene Dateien und Tests.** `web/src/routes/einstellungen/training/+page.svelte`, `web/src/lib/coach.js` (Kurzfassung je Frage), `web/src/lib/Disclosure.svelte`, `web/src/lib/RestrictionSheet.svelte` (unverändert); Specs `coach.spec.js`, `katalog.spec.js` (Gerätefrage aufklappen), `einstiege.spec.js`, `ersterblick.spec.js`; Unit `bausteine.test.js`, `coach.test.js` (Kurzfassung).

**Bezug.** E2 (Trainingsprofil drei Stufen, Speichern Variante A), E7 (Onboarding nutzt dieselben Fragen, Teaser unnötig), E9 (Wortliste „Gerät“).

**Querverweise:** Hängt ab von V5 (Akkordeon); Wirkt zusammen mit V6 (i statt „Warum fragen wir das?“); Wirkt zusammen mit V10 (gleiche Form wie Einstellungen); Wirkt zusammen mit V4 (Speicherleiste mit einer Hauptaktion).

---

### V12 Startseite: was im ersten Bildschirm steht

**Frage.** In welcher Reihenfolge und wie kompakt stehen Heute, Woche, Gewicht, Tipp, weitere Routinen und letzte Einheiten?

**Befund (heute).**
- Am Trainingstag liegt „Starten“ unter der TabBar (y 787–843, TabBar ab 781).
- Davor: Woche-Karte 237 px, Körper etwa 150 px, Titel „Heute“ 95 px.
- Seite **3161 px** (3,7 Bildschirme), am Ruhetag 2725 px. Der Tipp sieht aus wie jede Karte.

**Varianten.**

**a – So bleibt es**
- Tut: Nichts. Woche, Körper, Heute (Tipp, Weitere Routinen, Letzte Einheiten darunter).
- Spart: –
- Nervt: „Starten“ erst nach Scrollen; vor E3 ist „Eintragen“ die einzige gefüllte Fläche im ersten Bildschirm. Vier große Abschnittstitel.
- Kostet: nichts (E3 würde die Reihenfolge ohnehin umstellen)

**b – Heute zuerst, Rest als kompakte Zeilen (empfohlen)**
- Tut: Reihenfolge Heute → Woche → Gewicht → Tipp → Andere Routine → Zuletzt. Die Heute-Karte steht direkt unter dem Gruß, „Starten“ 48 px, daneben „Wenig Zeit?“ als Timer-Knopf 48 × 48; der Ablauf ist eine Textzeile statt 4 Chips. Die Woche ist ein Kalender (34 px) mit einer Satzzeile statt 3 Kacheln; die ganze Karte führt zur Auswertung. Das Gewicht bleibt als Schnelleintrag auf Start, aber als eine Zeile ohne Abschnittstitel (Feld 16 px mit Platzhalter „z. B. 78,4“ in `--muted-foreground` wie heute, „Eintragen“ als Rahmenknopf; auf Körper heißt dieselbe Handlung nach V8 b ebenfalls „Eintragen“). Ist heute eingetragen, steht dort „Heute 78,4 kg · Ø 7 Tage 78,7 kg“ mit Haken. Der Tipp nach V7 a, „Weitere Routinen“ nach V13 b, „Letzte Einheiten“ als eine Zeile mit Schulterwert und Link. „Online“ erscheint nur offline oder solange Einheiten warten (E3). Läuft eine Einheit, steht oben „Fortsetzen“ als einzige Hauptaktion, die Heute-Karte zeigt nur eine Textzeile (E3).
- Spart: „Starten“ liegt bei y 218–266 im Inhalt (gemessen), statt unter der TabBar. Die ganze Seite ist 1005 px statt 3161 px hoch. Gefüllte Flächen im ersten Bildschirm: genau 1. Große Elemente (≥ 44 px) im ersten Bildschirm: 4 Abschnittstitel und 3 Kacheln entfallen.
- Nervt: Die Woche ist kleiner und erst an zweiter Stelle. Die letzten Einheiten stehen nur noch einzeilig da. Am Ruhetag rückt „Training starten“ (V13) an die Stelle der Heute-Karte.
- Kostet: mittel: `routes/+page.svelte` (Reihenfolge, Wochenzeile, Gewichtszeile, „Zuletzt“), `TipCard.svelte` (V7), `KindIcon.svelte` unverändert; Specs `goal`, `heute`, `kennzahlen`, `koerper` (Schnelleintrag), `ersterblick`.
- Bricht: E3 plante „Letzte Einheiten“ als Zeile – das passt; neu ist nur, dass nur die letzte Einheit bleibt. Abschnittstitel auf Start entfallen (CLAUDE.md UI „Abschnittsüberschriften (… Start …) laufen über SectionTitle“, `bausteine.test.js`). Kennzahl-Kacheln „Kraft/Zone 2/Weitere“ werden eine Zeile (`goal.spec.js`, `kennzahlen.spec.js` suchen die Kacheln). Die Nutzer-Festlegung „Schnelleintrag Gewicht heute auf der Startseite“ bleibt erfüllt. Neue Reihenfolge der Startseite gegen CLAUDE.md (Start: Gruß, Sync-Status, „Diese Woche“, „Körper“, Karte „Heute“, Tipp, „Weitere Routinen“, letzte 3 Einheiten) und design.md 12.1 (Aufbau „Heute“); erledigte Tage getönt statt gefüllt wie V4 b (CLAUDE.md: Kalender Kraft `--primary`, Ausdauer `--info`; design.md 11.5 Wochenkalender).

**c – Heute und Woche offen, Rest als Akkordeons**
- Tut: Heute-Karte und Woche wie in b; Körper, „Andere Routine starten“ und „Letzte Einheiten“ als Akkordeons mit Kurzfassung. Der Tipp steht darunter offen (ein Tipp in einem Akkordeon würde nie gelesen).
- Spart: zugeklappt 851 px (gemessen), alles im ersten Bildschirm bis auf den Tipp-Fuß.
- Nervt: Gewicht eintragen braucht einen Tipp mehr (aufklappen). Eine andere Routine starten ebenso. Der Tipp rutscht ans Ende.
- Kostet: mittel, wie b.
- Bricht: wie b; dazu die Nutzer-Festlegung „Schnelleintrag Gewicht heute auf der Startseite“ nur noch sinngemäß (hinter einem Tipp), braucht deine ausdrückliche Bestätigung (wie Vereinfachung 2, B2).

**Empfehlung b.** Alles, was man am Trainingstag braucht, steht im ersten Bildschirm, und es gibt genau eine gefüllte Fläche („Starten“). Der Gewichts-Schnelleintrag bleibt ohne zusätzlichen Tipp. Sie ersetzt Vereinfachung 2, Gruppe B2, mit einem Unterschied: Gewicht wird in der Zeile eingetragen, nicht in einem Sheet. Wirkt nur zusammen mit V7 a (Tipp), V13 b (Routinenzeilen) und V9 b (Kennzahl als Satzzeile); baut auf E3 auf.

**Abhängigkeiten.** V7 a (Tipp), V13 b (Routinenzeilen), V9 b (Kennzahl als Satzzeile), V8 b (Eingabezeile), V4 b; baut auf E3 auf.

**Vereinfachung 2, Gruppe B.** V12 b ersetzt V2-B2 mit zwei Unterschieden: Gewicht wird in der Zeile eingetragen, nicht in einem Sheet (damit entfällt die Bestätigung der Nutzer-Festlegung, die B2 brauchte), und die Zeile „Zuletzt“ bleibt wie in E3 (B2 strich sie). V12 c entspricht B2 sinngemäß beim Gewicht. Mit V2-A2 (Plan-Tab) entfällt der Textknopf „Routinen & Wochenplan“.

**Betroffene Dateien und Tests.** `web/src/routes/+page.svelte`, `web/src/lib/TipCard.svelte`, `web/src/lib/today.js` (unverändert), `web/src/lib/BudgetSheet.svelte` (unverändert); Specs `heute.spec.js`, `goal.spec.js`, `kennzahlen.spec.js`, `koerper.spec.js`, `ersterblick.spec.js`, `tips.spec.js`, `ui.spec.js`; Unit `bausteine.test.js`.

**Bezug.** E3 (Start, erledigt, Badge nur bei Bedarf), E7 (Karte „Plan einrichten“ an Stelle der Heute-Karte), Paket 3 und Gamification (Serie nur in der Wochenzeile).

**Querverweise:** Wirkt zusammen mit V13 (Zeilen „Andere Routine“); Wirkt zusammen mit V9 (Wochenzeile statt Kacheln); Wirkt zusammen mit V8 (Gewichtszeile); Wirkt zusammen mit V7 (Tipp); Wirkt zusammen mit V1 („Starten“ im ersten Bildschirm); Wirkt zusammen mit V20 (mit Plan-Tab entfällt „Routinen & Wochenplan“).

---

### V13 Routinen starten: ein Ziel je Zeile

**Frage.** Wie startet man eine andere Routine, ohne dass zwei Knöpfe den Namen verdrängen?

**Befund (heute).** Je Zeile Timer-Knopf 44 × 44 und „Starten“ 105 × 44; für den Text bleiben **rund 110 px**, „ca. 75 min · 4 Blöcke“ bricht um, Zeile **69 px**.

**Varianten.**

**a – So bleibt es**
- Tut: Nichts.
- Nervt: Zwei Knöpfe je Zeile, die Meta-Zeile bricht um, „Routinen & Wochenplan“ ist ein dritter Knopf in Großschrift.
- Kostet: nichts

**b – Zwei Symbol-Ziele rechts, Text frei (empfohlen)**
- Tut: Der Zeilentext (Art, Name, Dauer) ist kein Knopf und öffnet nichts. Rechts stehen zwei Ziele 44 × 44 nur mit Symbol: Timer in `--muted-foreground` mit dem Namen von heute „Wenig Zeit für <Routine>?“, ganz rechts Play in `--primary-ink` mit Rahmen `--control-border` („<Routine> starten“, wie heute). Nur das Play-Ziel startet; ein Tipp beim Scrollen auf die Zeile löst nichts aus. Der Text bekommt ca. 200 statt rund 110 px. „Routinen & Wochenplan“ wird ein Textknopf. Während einer laufenden Einheit sind die Zeilen gesperrt und tragen „Läuft gerade“. Gleiches Muster am Ruhetag unter „Training starten“.
- Spart: Zeile 64 statt 69 px (gemessen), Meta einzeilig, Text 200 statt rund 110 px breit; zwei große Rahmenknöpfe je Zeile weniger, ein Großschrift-Knopf weniger.
- Nervt: Das Start-Ziel ist schmaler als heute „Starten“ (44 statt ca. 100 px) und ohne Wort; das Play-Symbol muss man als „Starten“ lesen. Was in der Routine steckt, zeigt die Zeile nicht (dafür „Routinen & Wochenplan“).
- Kostet: klein: `routes/+page.svelte` (Zeile, `aria-label`), Specs `heute`/`studio` (suchen „Starten“) und `session`/`ui`/`update` suchen „Wenig Zeit für …?“ – der Name bleibt, diese Specs bleiben grün.
- Bricht: CLAUDE.md Start („unter 390 px ‚Starten‘ nur als Icon“ – hier immer nur Icon); design.md 11.5 („Listenzeile Start-Routine: KindIcon klein, Name, ‚ca. X min · n Blöcke‘, Budget-Knopf, ‚Starten‘“); `heute.spec.js:153–156` erwartet das Wort „Starten“ ab 390 px sichtbar. Der Knopf-Name „<Routine> starten“ bleibt, `heute.spec.js:151` bleibt grün. Großschrift-Regel nur für „Routinen & Wochenplan“ (V4 b).

**c – Zeile öffnet Vorschau**
- Tut: Die Zeile ist ein Link mit Pfeil und öffnet ein Sheet: Name, Dauer, „zuletzt“, Ablauf, unten fest „Starten“ (gefüllt) und „Wenig Zeit?“ (Rahmen). „Wenig Zeit?“ ersetzt den Inhalt des Sheets durch das Zeitbudget (kein zweites Sheet).
- Spart: Zeile 60 px, ohne Knöpfe, Text 250 px breit; die Liste ist ruhig.
- Nervt: Ein Tipp mehr zum Starten. Das Budget im selben Sheet ist ein neues Muster.
- Kostet: mittel: neues Vorschau-Sheet, `BudgetSheet.svelte` als Schritt darin, Specs wie b.
- Bricht: CLAUDE.md Startseite („Weitere Routinen“: je Zeile Timer-Knopf für das Zeitbudget und „Starten“) und design.md 11.5 (Listenzeile Start-Routine); `heute.spec.js:151` (Knopf „<Routine> starten“ in der Zeile) und `session.spec.js:120` (Knopf „Wenig Zeit für <Routine>?“ direkt auf Start) – beide erst im Sheet. Keine gestapelten Sheets, weil das Budget den Inhalt tauscht.

**Empfehlung b.** Starten bleibt ein Tipp auf ein klares Ziel, ein versehentlicher Tipp auf die Zeile startet nichts, „Wenig Zeit für …?“ bleibt sichtbar (wie die E-Leitlinie es für die Heute-Karte schon vorsieht), und der Name bekommt doppelt so viel Platz. c ist ruhiger, kostet aber bei jedem Start einen Tipp. Gilt in V12 b für „Andere Routine“.

**Abhängigkeiten.** V4 b (Großschrift nur für Aktionsknöpfe), V12 (nutzt V13 b).

**Vereinfachung 2.** Gruppe B („Andere Routine starten“ als Zeile); V13 legt die Zeile fest.

**Betroffene Dateien und Tests.** `web/src/routes/+page.svelte`, `web/src/lib/KindIcon.svelte` (unverändert); Specs `heute.spec.js`, `studio.spec.js` (suchen „Starten“), `session.spec.js`, `update.spec.js` (suchen „Wenig Zeit?“), `ui.spec.js` (Touch-Ziele), `ersterblick.spec.js`.

**Bezug.** E3.

**Querverweise:** Wirkt zusammen mit V12 (Teil der Startseite); Wirkt zusammen mit V4 (keine zweite gefüllte Fläche je Zeile).

---

### V14 Körper: Eintragen, Werte, Verlauf, Einträge

**Frage.** Wie wird die Seite gegliedert, wenn Feld (V8) und Kennzahlen (V9) kleiner werden?

**Befund (heute).**
- **2151 px** (2,5 Bildschirme). Im ersten Bildschirm 18 Elemente ≥ 44 px: volles Formular (auch wenn heute eingetragen ist), 6 Kacheln (2 mit „–“), danach Verlauf und 9 Einträge à 66 px.
- Datums- und Gewichtsfeld sind in Chromium gleich hoch; die auf dem iPhone beobachtete Größe des Gewichtsfelds ist in WebKit nicht nachgeprüft (offen).

**Varianten.**

**a – Eintrag kompakt, Kurve offen, Einträge zu (empfohlen)**
- Tut: Ist heute schon eingetragen, steht statt des Formulars eine Zeile „Heute 78,4 kg · Ändern · + Tag“ (E-Konzept 3.4); „Ändern“ und „+ Tag“ klappen das Formular nach V8 b an derselben Stelle auf, der Ersetzen-Hinweis erscheint erst dort. Noch nicht eingetragen: oben das Formular nach V8 b (Tag als Chip, Gewicht und „Eintragen“ in einer Zeile), dann ist „Eintragen“ die Hauptaktion. Darunter Kennzahlenzeile und „Weitere Werte“ nach V9 b, der Verlauf mit Zeitraum offen (Abschnittstitel nach V3 b), „Einträge“ als Akkordeon, „Wie wird gerechnet?“ bleibt ein Aufklapp-Bereich wie heute. Die Auswahl „Wert“ erscheint erst ab zwei Werten (E3).
- Spart: Seite 681 px statt 2151 px (gemessen, zugeklappt). Der Verlauf steht im ersten Bildschirm. Große Elemente im ersten Bildschirm 9 statt 18, gefüllte Flächen 0 (eingetragen) bzw. 1 („Eintragen“, mit V8 b).
- Nervt: Die Einträge sind einen Tipp tiefer. Einen älteren Tag trägt man über „+ Tag“ nach.
- Kostet: mittel: `routes/koerper/+page.svelte` (Zustand „heute eingetragen“, Akkordeons), V8 b und V9 b; Specs `koerper.spec.js` (Formular über „Ändern“, Kacheln, Einträge aufklappen), `ersterblick.spec.js`.
- Bricht: Ebene 1, Regel 1 „genau eine Hauptaktion je Ansicht“: Mit heutigem Eintrag gibt es auf Körper keine (bewusst, nichts zu tun) – `ersterblick.spec.js` braucht für Körper „höchstens eine“. Paket 4 „Hauptaktion des Körper-Tabs bleibt ‚Speichern‘“ (`koerper-p4.md`) gilt nur noch vor dem Eintrag, und mit V8 b heißt der Knopf „Eintragen“ (`koerper.spec.js:60`/`:63`). Abschnittstitel über SectionTitle wie V3 b.

**b – Kurve zuerst, „Eintragen“ oben**
- Tut: Vereinfachung 2, K2: „Eintragen“ (gefüllt) im Kopf klappt das Formular (V8 b) oben in der Seite auf, kein Sheet. Darunter ein Satz, die Kurve mit Zeitraum, dann Ziel, Weitere Werte und Einträge als Akkordeons.
- Spart: Seite 565 px (gemessen, zugeklappt). Kurve und Zahl sind das Erste, was man sieht.
- Nervt: Eintragen ist immer ein Tipp mehr, auch morgens, wenn man nur das Gewicht eintragen will. Ziel und 30 Tage sind nur noch Satz bzw. Teaser.
- Kostet: mittel, wie a; dazu `PageHeader` mit Aktion.
- Bricht: Paket 4 „Hauptaktion bleibt ‚Speichern‘ im Eintragen-Formular“ (`koerper-p4.md`), `koerper.spec.js` (Formular sofort sichtbar), Kacheln wie V9.

**c – Alles als Akkordeon**
- Tut: Fünf Akkordeons, jedes mit seinem wichtigsten Wert. Noch nicht eingetragen: „Eintragen“ startet offen.
- Spart: Seite 390 px (gemessen, zugeklappt).
- Nervt: Die Kurve, das Herz des Tabs, ist versteckt. Die Seite wirkt wie eine Einstellungsliste.
- Kostet: mittel
- Bricht: wie a; dazu E1 Regel 2 nur, solange „Eintragen“ offen startet, wenn heute nichts eingetragen ist.

**Empfehlung a.** Morgens bleibt Eintragen ohne Zusatz-Tipp, danach schrumpft das Formular auf eine Zeile, und die Kurve steht im ersten Bildschirm. b macht jeden Eintrag einen Tipp länger, c versteckt den Verlauf. Wirkt nur zusammen mit V8 b (Formular) und V9 b (Kennzahlenzeile); ersetzt Vereinfachung 2, Gruppe K (K2 ist hier Variante b).

**Abhängigkeiten.** V8 b (Formular), V9 b (Kennzahlenzeile, „Weitere Werte“), V5 a, V3 b, V6 b (BMI-Erklärung).

**Vereinfachung 2, Gruppe K.** V14 ersetzt K: K1 (E3/E9) ≈ V14 a, K2 = V14 b. Empfohlen wird hier a statt K2, weil Eintragen ohne zusätzlichen Tipp bleibt und P4 nur eingeschränkt statt geändert wird.

**Betroffene Dateien und Tests.** `web/src/routes/koerper/+page.svelte`, `web/src/lib/LineChart.svelte` (unverändert), `web/src/lib/body.js` (unverändert); Specs `koerper.spec.js`, `ersterblick.spec.js`, `ui.spec.js`; Unit keine.

**Bezug.** E3/E9 (Kacheln nach Daten, kompakter Eintrag), Paket 4 (Messwerte, Zwischenziele, Fotos hängen sich als weitere Akkordeons an).

**Querverweise:** Hängt ab von V8 (Eingabezeile mit Tag als Chip); Hängt ab von V9 (Kennzahlenzeile und „Weitere Werte“); Hängt ab von V5 (Einträge als Akkordeon).

---

### V15 Einheit: Übungskarten im Supersatz

**Frage.** Wie viel von der Übungskarte braucht man zwischen zwei Sätzen auf einen Blick, damit beide Übungen eines Supersatzes ohne Scrollen sichtbar sind?

**Befund (heute).**
- Erster Bildschirm eines Supersatz-Schritts: 16 Steuerelemente ≥ 44 px (Messung, nicht im Repo), Seite 1379 px.
- Die zweite Übung beginnt bei y ≈ 730 px; nur ihr Kopf ist zu sehen.
- Je Karte: Hilfe- und Tausch-Knopf, Übungshinweis, „Letztes Mal“, Tipp-Zeile mit „Warum?“, Stepper 44 × 56 mit Beschriftung, „Aufwärmsätze“, Satzraster.

**Varianten.**

**a – So bleibt es (mit E8: zur Partnerkarte scrollen)**
- Tut: Wie heute: je Übung eine volle Karte mit Hilfe- und Tausch-Knopf, Übungshinweis, „Letztes Mal“, Tipp-Zeile mit „Warum?“, beschrifteten Steppern (44 × 56 px), „Aufwärmsätze“ und Satzraster. E8 scrollt nach einem Satz zur Partnerkarte. Gezeigt im selben Stand wie b: Satz 1 der Beinpresse ist erfasst, die Reserve-Frage steht unter dem Raster.
- Spart: Nichts.
- Nervt: Die zweite Übung liegt unter dem Bildschirm (Karte 2 ab y ≈ 730 px). Je Runde ein Scrollweg hin und zurück, bei 4 Supersätzen à 3 Runden bis zu 24.
- Kostet: Nichts (E8 ist geplant).
- Bricht: Nichts.

**b – Kompakte Karten, beide im Blick (empfohlen)**
- Tut: Kartenkopf = Supersatz-Buchstabe, Name, Planzeile „3 × 12–15 · dann direkt Latzug“, rechts Tauschen und ⋯ (Hilfe, Verlauf und Notiz, Scheiben, Gewichtsschritt). Darunter **genau eine Hinweiszeile fester Höhe**: nach einem Satz die Reserve-Frage, sonst Steigerung/Rückstufung, Tipp oder „zuletzt 20 kg × 12 ›“; der Rest hinter „i“. Stepper 44 px mit Einheit im Feld, Satzraster mit „+“ am Ende für Aufwärm- und Drop-Satz. Nur der nächste Satz in Supersatz-Reihenfolge trägt „antippen“ und den betonten Rahmen (2 px `--primary`); nach „Beinpresse · Satz 1“ ist das „Latzug · Satz 1“, alle übrigen offenen Sätze stehen ohne Unterzeile. „Meiden“ und „Mit Behandlungsteam klären“ stehen als Markierung am Namen, nie in der Hinweiszeile, damit die Reserve-Frage sie nie verdrängt.
- Spart: Beide Übungen samt Satzraster stehen im ersten Bildschirm über der Schrittnavigation, Scrollen zwischen den Sätzen entfällt ganz. Je Karte 4–6 Textzeilen weniger. Gegenüber heute (App gemessen: 16 Steuerelemente ≥ 44 px im ersten Bildschirm, die zweite Karte liegt darunter) zeigt der Entwurf 23 Ziele ≥ 44 px – mehr, weil jetzt die zweite Karte mit drin ist, nicht weil eine Karte voller wurde. Je Karte sind es weniger.
- Nervt: Hilfe und Verlauf liegen einen Tipp tiefer (⋯), der Text der Steigerung hinter „i“. Stepper 44 statt 56 px hoch.
- Kostet: Umbau der Übungskarte in `routes/einheit/+page.svelte`; Vorrang der Hinweiszeile als reine Funktion mit Unit-Test; Menü ⋯; Sheet hinter „+“ mit Aufwärm-Vorschlag und Drop-Satz.
- Bricht: CLAUDE.md „Einheit“: Reserve-Zeile „unter dem Raster“, Knöpfe „Aufwärmsätze“ und „Drop-Satz“, Vorschaubild und Hilfe-Knopf direkt auf der Karte. design.md 11.7: Stepper 44 × 56 → 44 × 44 (die Abnahme „Satzraster der ersten Übung über der Schrittnavigation“ bleibt erfüllt und gilt dann für beide). E8: Scrollen zur Partnerkarte entfällt. Tests: `studio.spec.js` (Knöpfe „Aufwärmsätze“, „Drop-Satz“, Hinweistitel einzeilig), `session.spec.js` („Hilfe zu …“, „Verlauf und Notiz zu …“). Die Timer-Karte (Cardio) bleibt unverändert.
- Empfohlen, weil: Im Supersatz wechselt man nach jedem Satz die Übung. Beide Übungen im Blick spart den häufigsten Handgriff der ganzen App, und nichts verschwindet: alles liegt einen Tipp tiefer, Meiden bleibt sichtbar.

**c – Partnerübung als Akkordeon**
- Tut: Die aktive Übung ist offen wie in b, der Partner zugeklappt mit Teaser „als Nächstes · 25 kg × 15 · 0/3 Sätze“. Nach „Satz 1“ klappt die Karte zu (Reserve-Frage im Teaser) und die Partnerkarte auf.
- Spart: Nur eine volle Karte, daher können die großen Stepper (52 px) und mehr Text bleiben.
- Nervt: Das automatische Auf- und Zuklappen verschiebt das Layout direkt nach dem Tipp (Fehltipp-Gefahr). Korrigieren an der ersten Übung heißt zurückklappen.
- Kostet: Zustand „aktive Übung im Supersatz“, Animation (Seite Animationen, A3), Tests für die Reihenfolge.
- Bricht: Wie b für die Karte. Zusätzlich design.md 11.7 (das Satzraster der zweiten Übung ist zugeklappt) und CLAUDE.md „Reserve-Zeile unter dem Raster“ (steht im Teaser).

**Empfehlung: V15 b.** Im Supersatz wechselt man nach jedem Satz die Übung. Beide Übungen im Blick spart den häufigsten Handgriff der ganzen App, und nichts verschwindet: alles liegt einen Tipp tiefer, Meiden bleibt sichtbar.

**Abhängigkeiten:** V3 (Titel ohne Kachel), V5 (Akkordeon, nur c), V6 („i“ im getönten Punkt), V7 (Tipp-Zeile), Paket Fortschritt (Balken und Übergangs-Pausen sind live und bleiben unverändert), Animationen A3 (nur c).
**Übernimmt aus Vereinfachung 2:** Gruppe C (Einheit: Übungskarte, Hinweise, Tipp-Zeile, Bedienleiste). Der Tausch-Knopf bleibt direkt auf der Karte (T2). Die Schrittnavigation unten bleibt wie heute.
Bezug: E8 (Studio) – b ersetzt das Scrollen zur Partnerkarte; Drop-Schalter in `DEVICE_KEYS` wird mit „+“ unnötig.

**Betroffene Dateien und Tests.** `web/src/routes/einheit/+page.svelte` (Übungskarte), `web/src/lib/TipLine.svelte`, `web/src/lib/NumStepper.svelte`, `web/src/lib/WarmupRow.svelte`, `web/src/lib/DropSheet.svelte`, `web/src/lib/RirPicker.svelte`, `web/src/lib/ActivityThumb.svelte` (nur Übungskarten, nicht Timer). Tests: `studio.spec.js`, `session.spec.js`, `fortschritt.spec.js` („Danach“-Zeile bleibt), `ersterblick.spec.js`, `typografie.spec.js`; neu ein Unit-Test für den Vorrang der Hinweiszeile.

**Querverweise:** Widerspruch V1 (V1 b hält die Stepper in der Einheit bei 56 px Höhe, V15 b nimmt 44 px); Wirkt zusammen mit V6 (i in der Hinweiszeile); Wirkt zusammen mit V4 (erfasste Sätze getönt); Wirkt zusammen mit V19 (Tausch-Knopf öffnet den Tausch-Modus).

---

### V16 Abschluss der Einheit

**Frage.** Wie kommt man nach dem Training mit zwei Fragen und einem Knopf durch?

**Befund (heute).**
- 20–21 Steuerelemente ≥ 44 px im ersten Bildschirm (10 Anstrengung, 8 Aktivitäten je Cardio-Teil).
- „Einheit speichern“ bei y 1469, Seite 1708 px, 38 Steuerelemente, keine feste Leiste.

**Varianten.**

**a – So bleibt es (E8: feste Leiste, Teile zugeklappt)**
- Tut: Wie heute: Karte „Einheit abschließen“, Schulter-Regler mit „Warum?“-Zeile, 10 Anstrengungs-Knöpfe, je Cardio-Teil 8 Aktivitäts-Knöpfe und zwei Felder. E8 bringt eine feste Speicherleiste und klappt schon gewählte Teile zu.
- Spart: Mit E8 etwa einen Bildschirm.
- Nervt: Mit müden Händen viel Scrollen, Aktivitätsknöpfe für Teile, die schon stimmen.
- Kostet: Nichts über E8 hinaus.
- Bricht: Nichts.

**b – Zwei Fragen, Cardio als Akkordeon, feste Leiste (empfohlen)**
- Tut: Kopf 22 px mit Kennzahlenzeile „64 min · 21/21 Sätze · Zone 2 20 min“. Anstrengung als 5 × 2-Raster, darunter ein Satz „Anstrengung 7/10 · sehr schwer“. Schulter (0 = keine, 10 = stark) mit „i“ statt „Warum?“-Zeile, immer offen. Cardio-Teile und Notiz als Akkordeon mit Teaser („Rad · 10 min“, davor das Piktogramm der gewählten Aktivität aus `activityIcons.js`), ein Teil ohne Gerät mit Markierung „Gerät wählen“; aufgeklappt die Aktivitätsknöpfe mit ihren Piktogrammen wie heute. Feste Leiste: Zurück und „Einheit speichern“.
- Spart: „Einheit speichern“ ist immer sichtbar statt bei y 1469; die Seite passt zugeklappt in einen Bildschirm. Gegenüber heute (App gemessen: 21 Steuerelemente ≥ 44 px im ersten Bildschirm, Speichern erst im zweiten) zeigt der Entwurf 17, darunter Speichern.
- Nervt: Eine Aktivität ändern ist ein Tipp mehr (aufklappen).
- Kostet: Umbau der Abschluss-Karte; nutzt Akkordeon (V5) und „i“ (V6).
- Bricht: Nur zusammen mit V6: die Schulter-Beschriftung mit „Warum?“ (E1, `einfach.test.js` Zeile 44). CLAUDE.md „bereits gewählte Cardio-Teile sind zugeklappt (Kurzzeile, „Ändern“)“ → alle Teile zugeklappt, „Ändern“ wird der Teaser. Tests: `session.spec.js`, `cardio-bilder.spec.js` (Piktogramme im Abschluss: im Teaser das gewählte, die Auswahl erst nach dem Aufklappen).
- Empfohlen, weil: Zwei Fragen und ein fester Knopf ist, was man nach dem Training erledigen will. Schulterwert bleibt Ebene 1, nichts wird gestrichen. Die geschärfte c (erst speichern, dann fragen) schützt besser vor Datenverlust, bricht aber `sessions.shoulder` (kein leerer Wert) und die Reihenfolge „Abschlussfragen erst nach „Training beenden““; Empfehlung unverändert.

**c – Erst speichern, dann fragen · geschärft 5. 12. 2026**
- Tut: **Geschärft (5. 12. 2026):** andere Strategie als a und b. „Training beenden“ **speichert sofort** (Outbox wie heute); der Abschluss ist dann die Zusammenfassung mit grüner Kopfzeile „Gespeichert“, Bestwert und Upload-Status. Darunter „Noch zwei Fragen · freiwillig“: Anstrengung (5 × 2) und Schulter (0 = keine, 10 = stark) mit „i“, beide sichtbar; jede Antwort wird sofort nachgetragen. Cardio-Teile und Notiz stehen nicht mehr im Weg, sondern hinter „Cardio-Teile und Notiz ändern“ (Bearbeiten-Seite). Unten nur „Fertig“. Die frühere Variante c („Zwei kurze Schritte“) sah aus wie b mit „Weiter“ statt „Speichern“ und ist verworfen.
- Spart: Kein Bildschirm „Einheit speichern“ mehr: Statt zwei Ansichten (Abschluss, Zusammenfassung) nur eine. Im ersten Bildschirm 12 Antwortziele (10 Anstrengung, Schulter, Fertig) statt 21; nichts geht verloren, wenn das Handy in die Tasche wandert.
- Nervt: Wer die Fragen überspringt, hat Anstrengung „keine Angabe“ – die Trainingslast fehlt dann für die Woche. Cardio-Teile prüfen ist ein Weg mehr (Bearbeiten).
- Kostet: groß: Speichern vor den Fragen, Antworten über `changePending` (wartend) bzw. ein Update am Server; `SessionSummary` bekommt die zwei Fragen; `session.spec.js`, `studio.spec.js` und `kompatibel.spec.js` (Ablauf Abschluss → Zusammenfassung) neu.
- Bricht: CLAUDE.md „Abschlussfragen erst nach „Training beenden““ (die Reihenfolge Fragen → Speichern kehrt sich um). `sessions.shoulder` kennt keinen leeren Wert: bis zur Antwort steht 0 – dafür braucht es einen Leerwert (neues Feld oder −1, alte Clients mitdenken) oder der Regler bleibt Pflicht vor „Fertig“. Während eines Uploads ist `changePending` gesperrt; die Antwort muss warten und nachgereicht werden. „Nie verstecken“ bleibt erfüllt: die Schulterwert-Abfrage steht im ersten Bildschirm.
- iOS: Umsetzbar in WKWebView; das frühe Speichern hilft gerade in der App, wenn iOS sie im Hintergrund beendet. Lokale Mitteilungen werden schon beim Speichern neu geplant (Upload-Hinweis). Kein natives Gegenstück nötig.

**Empfehlung: V16 b.** Zwei Fragen und ein fester Knopf ist, was man nach dem Training erledigen will. Schulterwert bleibt Ebene 1, nichts wird gestrichen. Die geschärfte c (erst speichern, dann fragen) schützt besser vor Datenverlust, bricht aber `sessions.shoulder` (kein leerer Wert) und die Reihenfolge „Abschlussfragen erst nach „Training beenden““; Empfehlung unverändert.

**Abhängigkeiten:** V3, V5, V6 (Schulter-„i“), V9 (Kennzahlenzeile), V4 (Gewählt ≠ Aktion: die gewählte Anstrengung getönt mit Haken, nicht in `--primary`).
**Übernimmt aus Vereinfachung 2:** Gruppe D (Abschluss).
Bezug: E8 (feste Speicherleiste) wird von b mit erledigt.

**Betroffene Dateien und Tests.** `web/src/routes/einheit/+page.svelte` (Abschluss), `web/src/lib/ShoulderField.svelte`, `web/src/lib/ActivityIcon.svelte`. Tests: `session.spec.js`, `cardio-bilder.spec.js`, `einfach.test.js` (Schulter-„Warum?“, nur mit V6), `ersterblick.spec.js`.

**Querverweise:** Hängt ab von V6 (Schulter-Frage mit i (sonst bleibt „Warum?“)); Hängt ab von V5 (Cardio und Notiz als Akkordeon); Wirkt zusammen mit V9 (Kennzahlenzeile im Kopf).

---

### V17 Auswertung: Satz vor Zahl, Rest im Akkordeon

**Frage.** Was soll man in der Auswertung zuerst sehen – Zahlen, einen Satz oder ein Diagramm?

**Befund (heute).**
- 6 gleich große Kacheln vor allem anderen (Regel: höchstens 4 Kennzahlen).
- Tipp-Karte sieht aus wie jede Karte; erstes Diagramm im zweiten Bildschirm.
- Seite 2319 px = 2,7 Bildschirme, 3 Aufklapp-Bereiche, 1 „Warum?“.

**Varianten.**

**a – So bleibt es (E3: 2 Kacheln + „Mehr Kennzahlen“)**
- Tut: 6 Kacheln, Tipp-Karte wie jede andere Karte, erstes Diagramm im zweiten Bildschirm. E3 plant 2 Kacheln und „Mehr Kennzahlen“.
- Spart: Mit E3: 4 Kacheln weniger.
- Nervt: 6 Kacheln über der Regel (höchstens 4), der Tipp sieht aus wie eine Kennzahl.
- Kostet: Nichts über E3 hinaus.
- Bricht: Nichts.

**b – Kopfsatz, Kennzahlenzeile, ein Diagramm, Akkordeons (empfohlen)**
- Tut: Ein Satz aus Soll und Ist („Kraft-Soll erreicht, Zone 2 auch.“), darunter eine Kennzahlenzeile mit 3 Werten (Krafttage 2/2, Zone 2 75/40 min, Weiteres Cardio 20 min) und eine Zeile „Weitere Einheiten: 1 · Ausdauer zusammen 95 min (WHO-Richtwert 150 min)“ – ein Wort für die Summe aus Zone 2 und Weiterem Cardio, wie in V9, neutral ohne Ampel [WHO 2020]. Seitentitel bleibt „Auswertungen“ (24 px, V3 b), „Ausdauer je Woche“ ist Abschnittstitel der Stufe 2. Dann der Tipp abgehoben (V7 a), ein Diagramm „Ausdauer je Woche“ mit Soll-Linie und Akkordeons mit Teaser: Sätze je Muskelgruppe, Trainingslast, Aktive kcal, Wochen im Detail.
- Spart: 3 Zahlen statt 6 Kacheln, Diagramm im ersten Bildschirm, die drei „Wie wird …?“-Zeilen wandern in die Akkordeons. Zugeklappt etwa 1,2 Bildschirme statt 2,7 (Schätzung aus dem Entwurf).
- Nervt: Trainingslast und kcal einen Tipp tiefer.
- Kostet: Satz-Funktion (rein, Unit-Test), Diagramm-Umbau, Akkordeons (V5).
- Bricht: E3 (2 Kacheln + „Mehr Kennzahlen“ → Kennzahlenzeile + Akkordeons). Tests: `auswertung.spec.js` (Kacheln; die Wörter „Weitere Einheiten“ und „Weiteres Cardio“ bleiben), Schnitt für /auswertung in `ersterblick.spec.js`, `disclosure.spec.js` (Zeilen 79–81: „Wie wird das Soll berechnet?“ und „Was ist Trainingslast?“ liegen dann in den Akkordeons; der Test öffnet erst das Akkordeon, dann prüft er). Paket 3 (Monat/Jahr, Kalender) muss sich in die Akkordeon-Ordnung einfügen.
- Empfohlen, weil: Der Satz beantwortet „Reicht es diese Woche?“ ohne Rechnen, das Diagramm zeigt den Verlauf, alles Weitere bleibt eine Zeile entfernt.

**c – Alles als Akkordeon-Liste**
- Tut: Tipp oben, darunter nur Akkordeons, „Diese Woche · KW 49“ offen, Diagramm im Akkordeon.
- Spart: Kürzeste Seite.
- Nervt: Alles gleich gewichtet, nichts fällt auf; das Diagramm liegt hinter Aufklappen.
- Kostet: Wie b ohne den Satz.
- Bricht: Wie b; der Tipp steht vor der Woche.

**Empfehlung: V17 b.** Der Satz beantwortet „Reicht es diese Woche?“ ohne Rechnen, das Diagramm zeigt den Verlauf, alles Weitere bleibt eine Zeile entfernt.

**Abhängigkeiten:** V5 (Akkordeon), V7 (Tipp), V9 (Kennzahlenzeile), V20 (wird die Auswertung zum Tab „Verlauf“, gilt dieser Aufbau für das Segment „Überblick“).
**Übernimmt aus Vereinfachung 2:** Gruppe F (Auswertung).
Bezug: E3, Paket 3.

**Betroffene Dateien und Tests.** `web/src/routes/auswertung/+page.svelte`, `web/src/lib/stats.js` (Satz aus Soll/Ist, rein), `web/src/lib/*Chart.svelte`, `web/src/lib/VolumeTable.svelte`, `web/src/lib/TipCard.svelte`. Tests: `auswertung.spec.js`, `ersterblick.spec.js`, `tips.spec.js` (Tipp je Abschnitt), neu ein Unit-Test für den Satz.

**Querverweise:** Hängt ab von V9 (Kennzahlenzeile); Hängt ab von V5 (Akkordeons); Wirkt zusammen mit V7 (abgehobener Tipp); Wirkt zusammen mit V20 (mit V20 b/c wird die Seite das Segment „Überblick“ im Tab „Verlauf“).

---

### V18 Plan: Woche, Plan-Check, Routinen und Routineneditor

**Frage.** Wie kompakt darf der Plan werden, ohne dass Ändern umständlich wird?

**Befund (heute).**
- /plan 2142 px (2,5 Bildschirme), Woche 7 × 57 = 400 px, davon 4 Zeilen „Ruhetag“; 3 Abschnittstitel à 51 px, 3 „Warum?“, 27 Steuerelemente.
- Routineneditor 1612 px, im ersten Bildschirm 13 Griffe und 23 Steuerelemente (26 Elemente) ≥ 44 px, 43 Steuerelemente.
- Plan aktualisieren 1640 px, 9 „Warum?“, ein Vorschlag ≈ 190 px.

**Varianten.**

**a – So bleibt es (E9: Ruhetage 48 px, Plan-Check 1 Hinweis)**
- Tut: 7 Tageszeilen, drei große Abschnittstitel, Plan-Check als Karte mit ganzen Absätzen; im Editor Griffe an jedem Block und jeder Übung. E9: Ruhetage 48 px, Plan-Check mit einem Hinweis.
- Spart: Mit E9 etwa 60 px in der Woche.
- Nervt: 4 von 7 Zeilen sagen „Ruhetag“; im Editor 13 Griffe im ersten Bildschirm.
- Kostet: Nichts über E9 hinaus.
- Bricht: Nichts.

**b – Nur Trainingstage, Plan-Check als Akkordeon, Sortieren als Modus (empfohlen)**
- Tut: Woche: nur Trainingstage, darunter eine Zeile „Ruhetage: Di · Do · Sa · So“ mit „+ Tag“ (öffnet das bekannte Tag-Sheet mit Wochentag-Wahl). Soll-Zeile. Plan-Check als Akkordeon-Karte mit Teaser „3 Hinweise · zuerst: …“; Hinweise der Liste „Nie verstecken“ nennt der Teaser immer mit Anzahl, z. B. „1 × Meiden · 1 × mit Behandlungsteam klären“ (Meiden in `--destructive-ink`, Klären in `--info-ink`), auch wenn es mehr als drei Hinweise sind. „Plan aktualisieren“ als Zeile mit Teaser, „Ganz neuen Plan vorschlagen“ als Textknopf. Routinen ohne Griffe, „Sortieren“ schaltet einen Modus mit Griffen ein. Editor: „Sortieren“ oben, Blockköpfe kompakt, Übungen mit Supersatz-Buchstabe und „direkt weiter“ / „90 s Pause“.
- Spart: Woche 4 statt 7 Zeilen (≈ 230 statt 400 px). Editor: heute (App gemessen) 13 Griffe und 23 Steuerelemente ≥ 44 px im ersten Bildschirm, im Entwurf keine Griffe; der Entwurfsausschnitt hat 4 Ziele ≥ 44 px gegenüber 6 im gleich großen Ausschnitt von a. Routinenliste ohne Griffe.
- Nervt: Ruhetag zum Trainingstag machen geht über „+ Tag“ statt über die Zeile; Sortieren ist ein Tipp mehr.
- Kostet: Umbau `WeekPlan.svelte`, Tag-Sheet mit Wochentag-Wahl, Sortier-Modus für `SortList` und `BlockCard`.
- Bricht: CLAUDE.md /plan („Woche Mo–So“), design.md 11.5 (Zeile je Wochentag ≥ 60 px, Routine mit Griff), E9 G1/H1 (Ruhetage 48 px). Tests: `wochenplan.spec.js` (Zeilen „Dienstag: Ruhetag“), `routine.spec.js` (Griffe wie „Kraft verschieben“ ohne Modus), `plancheck.spec.js` und `ersterblick.spec.js` (Meiden- und Klären-Hinweise müssen sie ohne Aufklappen im Teaser finden).
- Empfohlen, weil: Die Woche zeigt, was ansteht, statt viermal „Ruhetag“; Sortieren macht man selten, Lesen bei jedem Besuch.

**c – Ganze Seite und Editor als Akkordeons**
- Tut: /plan als Akkordeon-Seite: Woche als 7 runde Tage (44 px, geplant gestrichelt), dann Plan-Check, Plan aktualisieren, Routinen und „Übungen verwalten“ zugeklappt. Im Editor sind die Blöcke Akkordeons, einer offen.
- Spart: Die Seite passt in einen Bildschirm.
- Nervt: Welche Routine an welchem Tag läuft, sieht man nur am Icon; Routinen und Blöcke hinter Aufklappen.
- Kostet: Neue Wochenkreis-Ansicht, Akkordeons.
- Bricht: Wie b. Dazu sieht die Woche aus wie der Kalender auf Start, zeigt aber Geplantes statt Erledigtes (gleiches Bild, andere Bedeutung).

**Empfehlung: V18 b.** Die Woche zeigt, was ansteht, statt viermal „Ruhetag“; Sortieren macht man selten, Lesen bei jedem Besuch.

**Abhängigkeiten:** V3 (Abschnittstitel ohne Kachel), V5 (Akkordeon), V6 („i“), V20 (mit einem Plan-Tab entfällt der Zurück-Knopf oben).
**Übernimmt aus Vereinfachung 2:** Gruppe G (/plan: Woche, Plan-Check, Plan aktualisieren, Routinenliste) und Gruppe H (Routineneditor). Die Seite „Plan aktualisieren“ selbst bekommt keinen eigenen Entwurf: ihre „Warum?“ ersetzt V6, die Vorschlagszeilen bleiben.
Bezug: E9.

**Betroffene Dateien und Tests.** `web/src/routes/plan/+page.svelte`, `web/src/lib/WeekPlan.svelte`, `web/src/lib/PlanCheck.svelte`, `web/src/lib/CheckItems.svelte`, `web/src/lib/SortList.svelte`, `web/src/lib/BlockCard.svelte`, `web/src/routes/plan/routine/+page.svelte`. Tests: `wochenplan.spec.js`, `routine.spec.js`, `plancheck.spec.js`, `planupdate.spec.js` (nur V6), `einstiege.spec.js`, `ersterblick.spec.js`, `fortschritt.spec.js` (Schätzung im Editor).

**Querverweise:** Hängt ab von V5 (Plan-Check als Akkordeon); Wirkt zusammen mit V6 (i an den Hinweisen); Wirkt zusammen mit V20 (mit Plan-Tab direkt erreichbar).

---

### V19 Übungs-Picker beim Tauschen

**Frage.** Vorschläge zuerst oder Filter zuerst, wenn im Studio ein Gerät besetzt ist?

**Befund (heute).**
- Sheet „Gerät besetzt?“: 32 Steuerelemente ≥ 44 px im ersten Bildschirm, 259 insgesamt, Liste 8615 px, Zeilen 66 px.
- Drei Chip-Reihen (Art, Muskel, Gerät) laufen rechts aus dem Bild.

**Varianten.**

**a – So bleibt es (E9: Muskel in die Art-Reihe)**
- Tut: Suche, drei Chip-Reihen, ganzer Katalog mit Abschnitten Alternativen → Zuletzt → Eigene → Alle. E9 legt Muskel in die Art-Reihe.
- Spart: Mit E9 eine Chip-Reihe.
- Nervt: Im Studio sucht man einen Ersatz, nicht den Katalog; die Reihen laufen rechts aus dem Bild.
- Kostet: Nichts über E9 hinaus.
- Bricht: Nichts.

**b – Tausch-Modus: drei Vorschläge, Suche auf Wunsch (empfohlen)**
- Tut: „Tauschen“ in der Einheit öffnet „Statt Beinpresse“ mit drei Vorschlägen (erst die Alternativen der Übung, dann `ranking` aus `suggest.js` nach Muster und Geräten), je „i“ für Details. „Andere Übung suchen“ wechselt im selben Sheet zum heutigen Picker (kein gestapeltes Sheet). Gemiedene Übungen, fehlende Geräte und „Lieber nicht“ sind nie unter den drei; in der Suche bleiben sie mit Markierung wählbar. Übungen mit offener Klären-Frage reiht `ranking` hinter solche ohne; landet doch eine unter den drei, trägt sie die Markierung „Mit Behandlungsteam klären: &lt;Kurzlabel&gt;“ in `--info-ink` wie im Picker (`exerciseFlags`).
- Spart: Gegenüber heute (App gemessen: 32 Steuerelemente ≥ 44 px im ersten Bildschirm, Liste 8615 px) zeigt der Entwurf 5 Ziele ≥ 44 px, kein Katalog beim Tauschen.
- Nervt: Wer eine bestimmte Übung will, braucht einen Tipp mehr.
- Kostet: Vorschlagsfunktion (rein; Unit-Tests: Meiden, fehlende Geräte, „Lieber nicht“ nie dabei, Klären nur mit Markierung), Modus im Sheet.
- Bricht: CLAUDE.md ExercisePicker („Gerät besetzt?“ mit den Abschnitten in fester Reihenfolge), E9 I1. Tests: `cardio-alt.spec.js` (Dialog „Gerät besetzt?“), `katalog.spec.js` (Gerätefilter erst nach „Andere Übung suchen“). Der Einstieg darf weiter „Gerät besetzt?“ heißen.
- Empfohlen, weil: Im Studio braucht man einen gleichwertigen Ersatz, und die App kennt Muster, Geräte und Einschränkungen schon.

**c – Filter hinter einem Knopf**
- Tut: Suche und Knopf „Filter · 1“ (Anzahl aktiver Filter) klappen die Chip-Reihen auf; Listen wie heute mit „i“; „Meiden (Knie)“ als Markierung an der Zeile.
- Spart: Drei Chip-Reihen (≈ 170 px) aus dem ersten Bildschirm.
- Nervt: Aktive Filter sieht man nur als Zahl.
- Kostet: Klein: Aufklappen und Zähler.
- Bricht: CLAUDE.md Picker (dritte Chip-Reihe „Gerät“ sichtbar). Tests: `katalog.spec.js` (Gerätefilter erst nach „Filter“), `uebungen.spec.js`, falls /plan/uebungen mitzieht.

**Empfehlung: V19 b.** Im Studio braucht man einen gleichwertigen Ersatz, und die App kennt Muster, Geräte und Einschränkungen schon.

**Abhängigkeiten:** V6 („i“), V4 (Gewählt ≠ Aktion für Chips).
**Übernimmt aus Vereinfachung 2:** Gruppe I (Picker). /plan/uebungen nutzt in b weiter den Katalog-Modus, in c die eingeklappten Filter.
Bezug: E9.

**Betroffene Dateien und Tests.** `web/src/lib/ExercisePicker.svelte`, `web/src/lib/suggest.js` (`ranking`), `web/src/lib/exercises.js`. Tests: `cardio-alt.spec.js`, `katalog.spec.js`, `uebungen.spec.js`, `session.spec.js` (Tauschen), neu ein Unit-Test der Vorschlagsfunktion (Meiden, Geräte, „Lieber nicht“).

**Querverweise:** Wirkt zusammen mit V15 (der Tausch-Knopf auf der Übungskarte öffnet ihn).

---

### V20 Tab-Leiste: Plan bekommt einen Tab

**Frage.** Bleibt die Tab-Leiste, oder bekommt der Plan einen eigenen Tab?

**Befund (heute).**
- /plan ist nur über Links auf Start und in Einstellungen erreichbar; markiert ist dort „Start“.
- Einheiten-Liste (1494 px) und Auswertung zeigen je einen Teil desselben Verlaufs.

**Varianten.**

**a – So bleibt es**
- Tut: Fünf Tabs; /plan erreicht man über Links auf Start und in Einstellungen, markiert ist „Start“.
- Spart: Nichts.
- Nervt: Der Plan liegt in zwei Links, Einheiten-Liste und Auswertung sind zwei Tabs für denselben Verlauf.
- Kostet: Nichts.
- Bricht: Nichts.

**b – Start · Plan · Verlauf · Körper · Einstellungen (empfohlen)**
- Tut: Tabs Start · Plan · Verlauf · Körper · Einstellungen. Verlauf vereint Auswertung und Einheiten-Liste (Segment Überblick · Übungen · Schulter · Einheiten), „Nachtragen“ oben rechts. Die Zeilen „Routinen & Wochenplan“ auf Start und in Einstellungen entfallen als Dublette. Der Schulter-Tab bleibt sichtbar als Segment.
- Spart: Zwei Einstiegszeilen; ein Tab für zwei Seiten; Plan ohne Zurück-Knopf.
- Nervt: Umgewöhnung; „Auswertungen“ heißt dann „Verlauf“.
- Kostet: `nav.js`, `TabBar.svelte`, Weiterleitung /einheiten und /auswertung, Tests.
- Bricht: CLAUDE.md TabBar (Liste und Unterseiten-Regel), design.md 13 (/plan unter Start bzw. Einstellungen), Wortliste (Auswertungen → Verlauf). Tests: `nav.test.js`, `ui.spec.js`, `ersterblick.spec.js`, `auswertung.spec.js` (`?tab=`).
- Empfohlen, weil: Der Plan ist neben Start der Ort, an den man vor dem Training schaut; ein Tab ist kürzer als zwei Links, und Verlauf hält zusammen, was zusammengehört.

**c – Vier Tabs: Heute · Plan · Verlauf · Ich**
- Tut: Vier Tabs Heute · Plan · Verlauf · Ich; „Ich“ bündelt Körper, Trainingsprofil und Einstellungen.
- Spart: Ein Tab weniger, breitere Trefferflächen.
- Nervt: Körper (Gewicht) liegt einen Tipp tiefer; der Schnelleintrag auf Start bleibt.
- Kostet: Wie b plus Seite „Ich“.
- Bricht: Wie b, dazu die Entscheidung „Körper als eigener Tab“ (Körperdaten-Paket) und „Start“ → „Heute“ (Wortliste, `nav.test.js`).

**Empfehlung: V20 b.** Der Plan ist neben Start der Ort, an den man vor dem Training schaut; ein Tab ist kürzer als zwei Links, und Verlauf hält zusammen, was zusammengehört.

**Abhängigkeiten:** V17 (Aufbau des Segments „Überblick“), V18 (Plan ohne Zurück-Knopf), g3-Vorschläge zu Start und Einstellungen (die Zeile „Routinen & Wochenplan“ entfällt).
**Übernimmt aus Vereinfachung 2:** Gruppe A (Tab-Leiste).
Bezug: design.md 13; keine Größenfrage, aber jede Doppelung weniger ist Verschlankung.

**Betroffene Dateien und Tests.** `web/src/lib/nav.js`, `web/src/lib/TabBar.svelte`, `web/src/routes/+layout.svelte`, `web/src/routes/einheiten/+page.svelte`, `web/src/routes/auswertung/+page.svelte`, Start und Einstellungen (Zeile „Routinen & Wochenplan“). Tests: `nav.test.js`, `ui.spec.js`, `ersterblick.spec.js`, `auswertung.spec.js`, `einstiege.spec.js`.

**Querverweise:** Wirkt zusammen mit V10 (Zeile „Routinen & Wochenplan“ entfällt); Wirkt zusammen mit V12 (ebenso auf Start); Wirkt zusammen mit V17 (Auswertung wird „Verlauf“).

## 5 Designkonzept: neue Regeln (Revisionen)

Gelten nur bei Wahl der genannten Variante. Ziel-Dateien: `docs/konzepte/design.md`, CLAUDE.md („UI“, „Einfach: drei Ebenen“, Struktur). N = neue Regel (nicht die Redesign-Schritte R1–R7). Zusammengeführt aus den Arbeitsteilen g1–g4 (nicht im Repo, dort mit den wörtlich zitierten alten Regeln); Dubletten vereint (Akkordeon und „Nie verstecken“ aus g2/g3/g4, Info-Knopf und Blase aus g2, Hauptaktion aus g1/g3, Sortieren und Modus-Regel aus g4).

Unverändert: Eingaben 16 px, Trefferflächen ≥ 44 px, Kontrast über die Rollen-Tokens, Lucide statt Glyphen, keine gestapelten Sheets, „Nie verstecken“ (nur ergänzt), Wortliste (außer „Warum?“ bei N10 und „Verlauf“ bei N24).

**N1 Grundstufe eine Stufe kleiner (G)** – gilt bei V1 b
Abschnitte überall 24 px Abstand, Titel → Inhalt 8 px, Kartenpolster 12 px, Listen-, Einstellungs- und Auswahlzeilen mindestens 48 px (mit Untertitel 52), Hauptaktion außerhalb der Einheit 48 px (auch „Starten“), Kennzahl 22 px, Kalendertag 34 px. Trefferflächen nie unter 44 px, Eingaben 16 px.
*Ersetzt:* design.md 8 (Einstellungen 32 px, Karten 16 px, Zeilen ≥ 60 px), 6.2 „Zahl M 28 px“; `bausteine.test.js` (`min-height: 60px`).

**N2 Im Training groß und fest unten (G)** – gilt bei V1 b, V16 b
Einheit und Abschluss behalten die großen Ziele (Satzraster 56 px, „Weiter“ 48 px, Timer-Zahl XL); die Hauptaktion steht dort immer fest unten, nie am Seitenende. Ausnahme bei Wahl von V15 b: Stepper der Übungskarte 44 px hoch.
*Ersetzt:* nichts (Ausnahme zu N1); ergänzt „Einfach“, Ebene 1, Regel (2). Widerspruch V1 b ↔ V15 b bei den Steppern.

**N3 Seitentitel 24 px (G)** – gilt bei V2 b
Archivo 800 versal 24 px fest, Breite 112,5 % (Tab-Seiten) bzw. 100 % (Unterseiten), Zeilenhöhe 1,05. „≥ 1,25 × Abschnittstitel“ bleibt (mit N4: 24 ≥ 22,5). Lange Komposita weiter mit weicher Trennstelle.
*Ersetzt:* design.md 6.2 (28–36 px, Unterseite 27 px), CLAUDE.md UI „Titel fest 27 px“; `typografie.spec.js` (Faktor `1.25 * 21` → gemessene Größe).

**N4 Abschnittstitel ohne Kachel (G)** – gilt bei V3 b
Titeltreppe mit drei Stufen für alle Seiten: Stufe 1 Seitentitel 24 px (N3). Stufe 2 Abschnitts- und Kartentitel: Archivo 800 versal 18 px; Abschnitte mit Icon 20 px frei in `--icon`, Karten ohne Icon; keine Kachel, keine Linie, kein Balken; 24 px oben, 8 px unten. Stufe 3 Gruppenbeschriftung (N5). Hervorhebungskarte „Heute“ (22 px) und Sheet-Titel bleiben eigene Größen. Markup bleibt (`SectionTitle`, echtes `h2`, Icon Pflicht), nur Tokens. Satz 0/3 neu: „Überschriften klar, aber nicht lauter als der Inhalt.“
*Ersetzt:* design.md 0 Punkt 3 und 7 (40-px-Kachel, Akzentbalken, 21 px), CLAUDE.md UI „Icon 20 px in einer 40-px-Kachel … Linie mit Akzentbalken“; ersetzt Vereinfachung 2, L2.

**N5 Gruppenbeschriftung = Stufe 3 der Titeltreppe (G)** – gilt bei V3 b, V10 a, V11 b, V12 b
Nur über Listen, Zeilengruppen und Akkordeon-Gruppen (Einstellungen, Trainingsprofil, Start „Andere Routine“) steht eine Gruppenbeschriftung: Inter 700 12 px versal in `--muted-foreground`, Klasse `tl-group-label`; das Icon steht in der Zeile. Nie allein als Titel eines Abschnitts mit Karten; dafür Stufe 2 (`SectionTitle`).
*Ersetzt:* CLAUDE.md UI „Abschnittsüberschriften (Einstellungen, Start …) und die Karten des Trainingsprofils … laufen über SectionTitle“ (gilt weiter für Abschnitte); nimmt Vereinfachung 2, L2 auf (eine kleinere Stufe überall).

**N6 Eine Hauptaktion in Großschrift (G)** – gilt bei V4 b, V7 a, V10 a, V11 b, V12 b, V13 b, V14 a, V16 b, V17 b
Je Ansicht genau eine Hauptaktion: gefüllt `--primary`, versal, 48 px. Nebenaktionen als Rahmenknopf in Satzschrift (44 px), leichte Aktionen („Alle anzeigen“, „Nicht jetzt“, „Ändern“) als Textknopf mit 44-px-Ziel: in `--primary-ink`, nur in Hinweisen und Tipps („Verstanden“) in `--info-ink` (N11), damit neben der Hauptaktion keine zweite Akzentfarbe steht. Gefahr außerhalb der Rückfrage als Rahmen in `--destructive-ink`, in der Rückfrage gefüllt. Ist nichts zu tun (Körper mit heutigem Eintrag), höchstens eine. Gilt für alle Entwürfe, die eine Hauptaktion oder keine gefüllte Fläche zeigen (V10 a und V11 b: keine gefüllte Fläche, solange nichts geändert ist). Gestützt auf HIG Buttons „Keep the number of prominent buttons to one or two per view“ (am Original geprüft, Abschnitt Quellen).
*Ersetzt:* CLAUDE.md UI „Aktionsknöpfe (gefüllt/Rahmen) in Großschrift über --btn-case“; design.md 6.2 (Knopf versal); „Einfach“ Regel (1) „genau eine“ → „höchstens eine, wenn nichts zu tun ist“; Paket 4 „Hauptaktion bleibt Speichern“ (nur solange heute nichts eingetragen ist).

**N7 Gewählt ist nie eine Aktionsfläche (G)** – gilt bei V4 b
Gewählte Chips, Segmente, erledigte Kalendertage, erfasste Sätze und gewählte Werte in Rastern sind getönt: `--primary-soft`, 2 px `--primary`, Schrift `--primary-ink`, Häkchen bzw. Auswahlmarke – wie `ChoiceCard`. Die gefüllte Fläche gehört der Hauptaktion und Schaltern „an“. Ausdauer analog mit `--info`.
*Ersetzt:* design.md 11.3 „gewählt = Akzentfläche“; übernimmt Vereinfachung 2, M2; `themeColor.test.js` ergänzt `--primary` auf `--primary-soft` ≥ 3 : 1.

**N8 Akkordeon mit Teaser (G)** – gilt bei V5 a
Aufklapp-Bereiche weiter nur über `Disclosure.svelte`, neu mit Variante `teaser`: zugeklappt Stand bzw. Werte in einer Zeile (Titel 16/600, Teaser 13 px, höchstens 2 Zeilen, optional Icon-Kachel 32 px), keine Frage. Mehrere dürfen offen sein. Anker und Feldfehler öffnen den Bereich. Nie im Akkordeon: Hauptaktion, Fehler, Rückfragen, Offline-/Upload-Status solange Einheiten warten. „Wie wird gerechnet?“ bleibt eine normale Disclosure.
*Ersetzt:* ergänzt CLAUDE.md UI „Aufklapp-Bereiche nur über Disclosure.svelte“ (Varianten default/info); `disclosure.spec.js` bleibt grün.

**N9 „Nie verstecken“ im Akkordeon: nur mit Markierung im Teaser (G)** – gilt bei V5 a, V10 a, V11 b, V18 b
Meiden, Mit Behandlungsteam klären, ärztlich klären und der Schulterwert liegen nur dann in einem Akkordeon, wenn der Teaser sie zugeklappt als Markierung nennt („1 Einschränkung: Meiden“, „Ärztlich klären: Ja“). Die Karte „Einschränkungen“ im Trainingsprofil ist nie ein Akkordeon. „Abmelden“ nie im Akkordeon. Der Plan-Check-Teaser nennt Meiden und Mit Behandlungsteam klären immer mit Anzahl („1 × Meiden · 1 × mit Behandlungsteam klären“), auch bei mehr als drei Hinweisen; `plancheck.spec.js` und `ersterblick.spec.js` finden beide ohne Aufklappen. Offline-/Upload-Status auf Start nie im Akkordeon. Keine Lockerung.
*Ersetzt:* Ergänzung zu CLAUDE.md „Einfach“ → „Nie verstecken“ (ersetzt nichts).

**N10 Info-Knopf statt sichtbarem „Warum?“ (G)** – gilt bei V6 b
Punkt 22 px in `--info-soft` mit 1-px-Rand `--control-border` und eigenem „i“ (Strich 3, füllt den Punkt) in `--info-ink`, offen gefüllt `--info`/`--on-info`, Trefferfläche 44 × 44, Name „Warum?“ bzw. „Warum: <Titel>“. Kurze Erklärungen ohne Daten und Quelle öffnen eine Blase unter der Zeile (auch im Sheet – das Sheet bleibt offen). Begründungen mit Daten oder Quelle öffnen immer das WhySheet wie bisher, auch aus einem Sheet heraus: das Sheet schließt kurz, der Scrollstand bleibt (keine gestapelten Sheets). Im Trainingsprofil zeigt die Blase den Text mit Quellnamen und Links über `CiteText`. Schulter: „Schulter (0 = keine, 10 = stark)“ mit Info-Knopf.
*Ersetzt:* Wortliste „Schulter … mit ‚Warum?‘“ und E1-Entscheidung 3; design.md 9 (`circle-help` = „Warum?“); CLAUDE.md „Keine gestapelten Sheets“ (ergänzt um die Blase); einfach-onboarding.md §6 B5 (BMI „sichtbar mit ‚Warum?‘“); Tests `einfach.test.js:44`, `edit.spec.js`, `session.spec.js`, `tips.spec.js`, `ui.spec.js`, `coach.spec.js:25–30`.

**N11 Tipp-Karte abgehoben (G)** – gilt bei V7 a
Keine Kartenfläche: der Tipp steht auf `--background`, links eine Kante 4 px in `--info`, darüber die Überzeile „Tipp · <Kategorie>“ (12 px versal, `--info-ink`, Glühbirne). Kategorie-Icon in Kachel 28–32 px `--info`/`--on-info`, Text `--foreground`, Info-Knopf am Titel, „Verstanden“ als Textknopf in `--info-ink` (wie N6), „⋯“ bleibt. TipLine in der Einheit nur mit Kante. Weiter kein `--warning`, keine Ampel; Sicherheits-Tipps nie zugeklappt.
*Ersetzt:* design.md 11.4 (Tipp-Karte als normale Karte, Fuß „Warum?“ · „Verstanden“ · „⋯“); CLAUDE.md UI „Lucide-Icons in `--info-ink` … Tipps je Kategorie, Text `--mute`“ (Kategorie-Icon jetzt `--on-info` auf `--info`; das Paar ist in `themeColor.test.js` schon geprüft).

**N12 Gleiche Feldhöhe in einer Zeile (G)** – gilt bei V8 b
Komponenten-Token `--control-h` 44 px für alle Eingaben, dazu `--control-h-lg` 48 px nur für Zeilen mit einer Hauptaktion (Körper → Eintragen: Datum, Gewicht und „Eintragen“ alle 48 px). Regel: Felder und Knöpfe einer Zeile gleich hoch; `input`, `select` und Datumsfelder mit `height`, `line-height: 1.2`, `-webkit-appearance: none`, Datum mit Reset der WebKit-Innenmaße. Felder einer Zeile gleich hoch, an der Unterkante ausgerichtet, Einheit im Feld. Ein Datum, das meist „heute“ ist, darf als Chip stehen (Name bleibt „Tag“). Abnahme am iPhone.
*Ersetzt:* Ergänzung zu CLAUDE.md „Mobile“ (heute nur `min-height: 44px`); bei V8 b: Disclosure-Regel für „+ Körperfett und Umfänge“ (`disclosure.spec.js`).

**N13 Kennzahlen als Zeile, leere nie auf Ebene 1 (G)** – gilt bei V9 b
Auf Ebene 1 eine Kennzahlenzeile mit bis zu 3 Werten (ab 390 px 4): Beschriftung 12/600, Wert 20 px in der Überschriftenschrift, optional Bezug (Soll, Zeitraum, Ø), ohne Icons. Weitere Werte im Akkordeon „Weitere Werte“ mit Werten im Teaser. Leere Kennzahlen nur als Handlung („Taille messen“), nie als „–“. Einordnungen (z. B. BMI-Kategorie) nur im Akkordeon mit Info-Knopf. Kacheln mit Icon nur, wo die Kachel selbst Ziel einer Handlung ist.
*Ersetzt:* CLAUDE.md UI „Kennzahl-Kacheln tragen ein Icon“, design.md 3.1 und 11.5; Tests `bausteine.test.js`, `koerper.spec.js`, `auswertung.spec.js`, `kennzahlen.spec.js`, `ersterblick.spec.js`.

**N14 Einstellungen als eine Seite mit Akkordeons (G)** – gilt bei V10 a
> **Revision (28. 12. 2026, Lukas „A: Kurze Liste“):** Die Einstellungen sind eine Liste mit einer Seite je Thema. Seit N14 kamen Farben, Passkeys, Studio-Erkennung, Live-Aktivität und mehr Mitteilungen dazu; offen war ein Akkordeon bis 1633 px hoch. Protokoll [`2026-12-28-einstellungen-liste.md`](../protokoll/2026-12-28-einstellungen-liste.md).

Gruppen Training · Über dich · In der App · Konto, darunter „Abmelden“ (Textknopf, Rückfrage bleibt). Je Zeile ein Link (Routinen & Wochenplan, Trainingsprofil, Über die App) oder ein Akkordeon mit Kurzfassung des Stands („Ton an · Vorwarnung aus · 7 Scheiben“). Seltenes klappt darin noch einmal auf (Ebene 3). Handlungsbedarf als Markierung im Teaser („1 offener Puls-Import“). Anker öffnen ihr Akkordeon, Exporte unter „Daten“, kein Sammelbecken „Erweitert“.
*Ersetzt:* CLAUDE.md „Einfach“, Ebene 3: „/einstellungen als gruppierte Liste … Inhalte auf Unterseiten“; einfach-onboarding.md 3.6 und E2.

**N15 Trainingsprofil: Antworten als Kurzfassung, Leiste nur bei Änderung (G)** – gilt bei V11 b
„Das Wichtigste“ (Erfahrung, Tage und Zeit, Ziele, Gesundheit) → Karte „Einschränkungen“ offen → „Genauer“ (Alltag, Schwerpunkt, Geräte) → Vorlieben → Plan → Daten. Jede Frage ein Akkordeon mit Antwort bzw. „Noch offen“ im Teaser, geänderte mit Markierung „geändert“. Die Leiste „Verwerfen · Änderungen speichern“ erscheint erst bei einer Abweichung; Speichern weiter lokal zuerst, Einschränkungen unberührt, Rückfrage beim Verlassen bleibt.
*Ersetzt:* CLAUDE.md Struktur `einstellungen/training` („Speichern“ unten immer sichtbar, 11 Karten); E2 3.7 „Empfehlung A“.

**N16 Startseite: Heute zuerst, Rest als Zeilen (G)** – gilt bei V12 b, V13 b
Gruß → Heute (bzw. Erledigt, „Plan einrichten“, am Ruhetag „Training starten“) → Woche mit Satzzeile statt Kacheln → Gewicht als eine Zeile mit Feld → Tipp → Andere Routine → Zuletzt. „Starten“ 48 px mit Timer-Knopf daneben. Je Routinenzeile ist die ganze Zeile „<Routine> starten“, rechts ein eigener 44-px-Knopf „Wenig Zeit?“ nur mit Timer-Symbol. Sync-Status nur offline bzw. solange Einheiten warten. Der Gewicht-Schnelleintrag bleibt ohne Zusatz-Tipp.
*Ersetzt:* CLAUDE.md Struktur `+page.svelte` (Reihenfolge, Kachel „Weitere“, „Starten“ unter 390 px nur als Icon); E3.

**N17 Körper: Zustand „heute eingetragen“ (G)** – gilt bei V14 a
Noch nicht eingetragen: Formular oben, „Eintragen“ ist Hauptaktion (mit V8 b; ein Wort wie auf Start, im Bearbeiten-Sheet bleibt „Speichern“). Eingetragen: Zeile „Heute 78,4 kg · Ändern · + Tag“, beide öffnen das Formular an derselben Stelle. Darunter Kennzahlenzeile, „Weitere Werte“, Verlauf offen, „Einträge“ als Akkordeon, „Wie wird gerechnet?“ als Disclosure.
*Ersetzt:* CLAUDE.md Struktur `koerper/`; Paket 4 „Hauptaktion bleibt Speichern“ (eingeschränkt auf „noch nicht eingetragen“).

**N18 Übungskarte: eine Hinweiszeile fester Höhe (G)** – gilt bei V15 b
Kartenkopf mit Buchstabe, Name, Planzeile („dann direkt …“ bzw. „danach 90 s Pause“), rechts Tauschen und ⋯ (Hilfe, Verlauf und Notiz, Scheiben, Gewichtsschritt). Genau eine Hinweiszeile: Reserve-Frage nach einem Satz → Steigerung/Rückstufung → Tipp → „zuletzt …“; Text hinter i. Meiden/Klären als Markierung am Namen, nie in der Hinweiszeile. „+“ am Satzraster für Aufwärm- und Drop-Satz. Abnahme: beide Übungen samt Satzraster über der Schrittnavigation bei 390 × 844.
*Ersetzt:* CLAUDE.md „Einheit“ (RIR-Zeile unter dem Raster, Knöpfe „Aufwärmsätze“/„Drop-Satz“, Hilfe-Knopf auf der Karte); design.md 11.7 (Stepper 44 × 56); E8 (Scrollen zur Partnerkarte, Drop-Schalter in `DEVICE_KEYS`); Paket 2 (Ort der Reserve-Frage, siehe Zusatzfrage).

**N19 Abschluss: zwei Fragen, feste Leiste (G)** – gilt bei V16 b
Kopf mit Kennzahlenzeile (Dauer · Sätze x/y · Zone 2). Auf Ebene 1 nur Anstrengung (Raster 5 × 2; seit 19. 12. 2026 ein Regler mit Vorschlag, Schulter nur mit Schulter im Profil, Protokoll `2026-12-19-abschluss.md`; darunter „Anstrengung 7/10 · <Ankertext>“) und „Schulter (0 = keine, 10 = stark)“ mit i. Cardio-Teile und Notiz als Akkordeon mit Teaser „<Aktivität> · <min>“, ohne Aktivität Markierung „Gerät wählen“. Fest unten „Zurück“ und „Einheit speichern“.
*Ersetzt:* CLAUDE.md Fachliches „Abschlussfragen … Cardio-Teile zugeklappt (Kurzzeile, ‚Ändern‘)“; E8.

**N20 Auswertung: Satz → Zahlen → ein Diagramm → Akkordeons (G)** – gilt bei V17 b
Oben ein Satz aus Soll und Ist der Woche (rein gerechnet, kein Lob, keine Ampel), darunter höchstens 3 Kennzahlen, eine Zeile „Weitere Einheiten“ mit neutralem WHO-Hinweis [WHO 2020], höchstens ein Tipp und ein Diagramm. Alles Weitere (Sätze je Muskelgruppe, Trainingslast, aktive kcal, Wochen im Detail, „Wie wird …?“) als Akkordeon mit Teaser.
*Ersetzt:* E3 (2 Kacheln + „Mehr Kennzahlen“), CLAUDE.md `auswertung/`; übernimmt Vereinfachung 2, F2.

**N21 Wochenplan zeigt Trainingstage, Plan-Check als Akkordeon (G)** – gilt bei V18 b
Eine Zeile je Trainingstag (≥ 56 px), darunter „Ruhetage: …“ mit „+ Tag“ (Name „Trainingstag hinzufügen“); zugängliche Namen „<Wochentag>: <Routine>“, Altdaten mit „+1“ bleiben. Plan-Check als Akkordeon „<n> Hinweise · zuerst: …“; Meiden (`shield-exclamation-point` in `--destructive-ink`) und Mit Behandlungsteam klären (`shield-question-mark` in `--info-ink`) stehen immer mit Anzahl im Teaser (N9), „Zum Soll zählen“ im aufgeklappten Hinweis.
*Ersetzt:* CLAUDE.md `routes/plan/` (Woche Mo–So), design.md 11.5, E9 (Ruhetage 48 px, Plan-Check 1 Hinweis); übernimmt Vereinfachung 2, G3.

**N22 Selten Gebrauchtes hinter einem Modus (G)** – gilt bei V18 b, V19 c
Griffe zum Sortieren erscheinen erst nach „Sortieren“ (Textknopf), „Fertig“ beendet den Modus; das Ziehen und die Tastatur bleiben wie heute (`SortList`). Allgemein: Bedienelemente, die man selten braucht (Griffe, Filter), erscheinen erst über einen Modus- oder Filterknopf; ihr Zustand steht am Knopf („Filter · 1“). Neue „Einfach“-Regel (10).
*Ersetzt:* design.md 11.5 („Routine mit Griff“), CLAUDE.md `SortList.svelte` („Umsortieren nur am Griff“, Griffe immer sichtbar); übernimmt Vereinfachung 2, H3.

**N23 Tauschen zeigt zuerst drei Vorschläge (G)** – gilt bei V19 b
Tauschen in der Einheit öffnet „Statt <Übung>“ mit höchstens 3 Vorschlägen (Alternativen der Übung, dann `ranking`), je i für Details. Nie unter den Vorschlägen: gemiedene Belastung, fehlendes Gerät, „Lieber nicht“ – in der Suche bleiben sie mit Markierung wählbar. „Andere Übung suchen“ wechselt im selben Sheet zum heutigen Picker. Hinzufügen im Editor und /plan/uebungen bleiben im Katalog-Modus.
*Ersetzt:* CLAUDE.md `ExercisePicker.svelte` („Gerät besetzt?“ = ganzer Picker mit drei Chip-Reihen), E9 I1; übernimmt Vereinfachung 2, I3.

**N24 Tab-Leiste mit Plan (G)** – gilt bei V20 b
Start · Plan · Verlauf · Körper · Einstellungen. „Verlauf“ vereint Auswertung und Einheiten-Liste (Segmente Überblick · Übungen · Schulter · Einheiten; „Schulter“ bleibt sichtbar). Die Zeilen „Routinen & Wochenplan“ auf Start und in Einstellungen entfallen als Dublette. Alte Pfade leiten weiter, Push-Links bleiben gültig.
*Ersetzt:* CLAUDE.md `TabBar.svelte`/`nav.js`, design.md 13, Wortliste („Verlauf“ als Tab-Name); übernimmt Vereinfachung 2, A2.

**N25 Wiederholte Zeilen zusammenfassen (G)** – gilt bei V18 b, V12 b
Zeilen gleichen Inhalts (z. B. viermal „Ruhetag“, mehrere leere Kennzahlen) werden zu einer Zeile zusammengefasst. Neue „Einfach“-Regel (9).
*Ersetzt:* nichts; ergänzt „Einfach“, Ebene 1, Regel (8) „keine Dubletten“.

## 6 Was aus Vereinfachung 2 wird

| Vereinfachung 2 | Dort empfohlen | Hier | Was daraus wird |
|---|---|---|---|
| A Navigation (Tab-Leiste) | A2 | V20 | A1 = V20 a, A2 = V20 b, A3 = V20 c. Neu begründet über die Dubletten: mit Plan-Tab entfällt „Routinen & Wochenplan“ auf Start und in Einstellungen. |
| B Startseite | B2 | V12, V13 (dazu V9, V7, V8) | B1 ≈ V12 a (mit E3). B2 → V12 b, aber Gewicht als Zeile mit Feld statt Sheet (kein Tipp mehr, Nutzer-Festlegung bleibt ohne Änderung) und die Zeile „Zuletzt“ bleibt (E3). V12 c kommt B2 mit Akkordeons am nächsten. B3 (Gewicht nur im Tab Körper) ist nicht übernommen: es ändert die Nutzer-Festlegung „Schnelleintrag Gewicht heute auf der Startseite“ und braucht deinen ausdrücklichen Wunsch. „Andere Routine“-Zeilen → V13. |
| C Einheit: Übungskarten im Supersatz (mit Unterfrage T Tauschen) | C2, T2 | V15 (dazu V6, V7) | C1 = V15 a, C2 → V15 b (neu: Reserve-Frage in der Hinweiszeile statt unter dem Raster – Zusatzfrage unten), C3 (Umschalter) ersetzt durch V15 c (Partner als Akkordeon). T2 (Tausch-Knopf bleibt auf der Karte) steckt in V15 b; T1 (Tauschen ins Menü) entfällt ohne Variante, weil Tauschen im Studio häufig ist. |
| D Abschluss der Einheit | D2 | V16 | D1 = V16 a, D2 → V16 b (Cardio-Teile und Notiz als Akkordeon statt Zeile mit Sheet), D3 (zwei kurze Schritte: erst „Wie war’s?“, dann Cardio, Notiz und Speichern) war bis zum Schärfen V16 c und ist verworfen (sah aus wie b mit „Weiter“); V16 c ist jetzt „Erst speichern, dann fragen“ (geschärft 5. 12. 2026). |
| F Auswertung bzw. Verlauf | F2 | V17 (dazu V9) | F1 = V17 a, F2 = V17 b (plus Kennzahlenzeile), V17 c neu: alles als Akkordeon. Mit V20 b/c wird daraus das Segment „Überblick“. |
| G Plan: Woche | G3 | V18 | G1 = V18 a, G3 steckt in V18 b, G2 (Wochenleiste) ≈ V18 c (7 Tageskreise). |
| H Routineneditor | H3 | V18 | H1 = V18 a, H3 (Sortieren als Modus) steckt in V18 b. H2 (Lese-Ansicht mit „Bearbeiten“) ist nicht übernommen: jede Änderung kostet einen Tipp mehr; V18 c klappt stattdessen die Blöcke zu. |
| I Übungs-Picker | I3 | V19 | I1 = V19 a, I3 = V19 b, I2 (Filter hinter einem Knopf) = V19 c. |
| K Körper | K2 | V14 (dazu V8, V9) | K1 ≈ V14 a, K2 = V14 b. Die Empfehlung wechselt von K2 zu V14 a: morgens eintragen ohne Zusatz-Tipp, danach schrumpft das Formular auf eine Zeile. |
| L Abschnittstitel in Aufgaben-Ansichten | L2 | V3 (dazu V2) | L1 = V3 a, L2 ≈ V3 b (eine kleinere Stufe überall statt zwei Größen), L3 (Überzeile statt unsichtbarer Titel) war bis zum Schärfen V3 c und ist verworfen (kaum Unterschied zu b); V3 c ist jetzt „Titel im Kartenkopf“ (geschärft 5. 12. 2026). Der Rest von L2 (kleine Stufe in Aufgaben-Ansichten) geht in der Titeltreppe von V3 b auf: Stufe 3 (12 px) nur über Listen und Akkordeon-Gruppen, Abschnitte überall Stufe 2 (18 px). Die frühere Zusatzfrage „Überzeile in Aufgaben“ entfällt deshalb. |
| M Gewählt ≠ Aktion | M2 | V4 | M1 = V4 a, M2 steckt in V4 b und V4 c (V4 c geschärft 5. 12. 2026: wie b, dazu „Starten“ fest unten). „Nur M2 ohne Satzschrift der Nebenknöpfe“ ist als Teilannahme von V4 b möglich (in der Antwort dazuschreiben). |
| Ohne neue Entscheidung: Einstellungen und Trainingsprofil | E2 | V10, V11 (dazu V5, V6) | Jetzt eine eigene Entscheidung: V10 a würde E2 (Unterseiten) umentscheiden, V10 b ist E2. |
| Ohne neue Entscheidung: Plan aktualisieren | – | V6, V3 | Kein eigener Entwurf; die Seite wird über das i (9 × „Warum?“) und kleinere Titel schlanker. Eigener Vorschlag als Zusatzfrage. |
| Ohne neue Entscheidung: Nachtragen und Bearbeiten | E1/E9 | V8, V4 | Gleiche Feldhöhe für Start/Dauer (V8), getönte Satzarten (V4 b). |
| Ohne neue Entscheidung: Einheiten-Liste | E1/E3 | V20 | Mit V20 b/c wird sie das Segment „Einheiten“ im Tab „Verlauf“; sonst bleibt sie eigener Tab. |
| §8 Zusatzfrage „V2-4 vor E8“ (Übungskarte vor dem Studio-Paket bauen) | offen | V15 | Geht in V15 auf: Wird V15 b gewählt, ersetzt es den Teil „Partner in den Blick“ von E8 und wird mit E8 gebaut (Umsetzungsplan, Zeile „E8 neu“). Eine eigene Reihenfolge-Frage braucht es dann nicht. |
| §8 Zusatzfrage Wortgrenzen ≤ 80/≤ 90 Zeichen als Testregel | offen | – | Offen, du entscheidest: hier nicht übernommen, weil die Entwürfe Länge über Teaser (höchstens 2 Zeilen) und Akkordeons begrenzen. Soll die Zeichengrenze trotzdem als Test kommen, in der Antwort dazuschreiben. |
| §8 Zusatzfrage Freigabe nngroup.com als Quelle | offen | – | Offen, du entscheidest: NN/g ist in dieser Umgebung weiter nicht abrufbar, Aussagen von dort bleiben unbelegt (Abschnitt Quellen). Freigabe nur nötig, wenn NN/g als zweite Quelle gewünscht ist. |
| §3.3 Nr. 9 Übungskatalog /plan/uebungen (9,9 Bildschirme, „folgt mit Abschnitten“) | – | V19 | V19 c (Filter einklappbar) gilt auch für /plan/uebungen; bei V19 b bleibt dort der Katalog-Modus wie heute. Abschnitte im Katalog (A–Z mit Sprungliste) sind kein eigener Vorschlag: offen, du entscheidest, ob sie mit E9 kommen. |
| §3.3 Nr. 10 Fachbegriffe in Texten | – | V6, V9, V17 | Über die Wortliste („Ausdauer zusammen“, „Ø 7 Tage“, „Trainingslast“ statt „Last“, „2 in Reserve“) und den i-Knopf (Erklärung mit einem Tipp, V6). Keine eigene Variante. |

## 7 Umsetzungsplan

Schnitte als PRs nach den Projektregeln (eigener Branch, Tests im selben Commit, vor jedem Commit `npm run test:unit`, `npm run build`, `npm run test:e2e`; Go nicht betroffen). Paketreihenfolge laut `einfach-onboarding.md`: Redesign liefert die Optik, „Einfach“ (E2–E9) die Struktur. Die Bausteine kommen deshalb vor E2.

| PR | Inhalt | Einordnung | Tests |
|---|---|---|---|
| **S1 Größen** | V1, V2, V3 nur über Tokens (`themes.mjs` → `tokens.css`) und `app.css` | vor E2; deckt sich mit R4 („Abschnittstitel ohne Kachel“ als Formtoken) – R4 setzt dann nur Abweichungen je Theme | `bausteine.test.js` (60 → 48 px), `typografie.spec.js` (Faktor 21 → gemessen), Token-Gleichstand |
| **S2 Knöpfe und Zustände** | V4: `--btn-case` nur an der Hauptaktion, Satzschrift für Nebenknöpfe, getönte Zustände (Chip, Segment, Kalender, Satzraster, RIR) | vor E2/E3; R4 übernimmt `--btn-case` je Theme | `bausteine.test.js`, `themeColor.test.js` (+ `--primary` auf `--primary-soft`), `ersterblick.spec.js` (Start ohne `many`) |
| **S3 Bausteine** | V5 `Disclosure` Variante `teaser`, V6 `InfoButton` + Blase, V7 `TipCard`/`TipLine`, V8 `--control-h` + Datums-Chip, V9 `KpiRow` | vor E2; neue Komponenten-Tokens im Generator (R4–R7 nutzen sie) | `einfach.test.js:44`, `disclosure.spec.js`, `tips.spec.js`, `edit.spec.js`, `session.spec.js`, `ui.spec.js`, Kontrast der Tönungen |
| **E2 neu** (gebaut 5. 12. 2026, Protokoll `2026-12-05-einfach-e2.md`) | V10 Einstellungen, V11 Trainingsprofil | E2: bei V10 a eine Seite mit Akkordeons statt 7 Unterseiten; Exporte unter „Daten“, Trainingsprofil in drei Stufen und `RestrictionSheet` bleiben wie geplant | `studio-settings`, `tips`, `appearance`, `hrimport`, `hr`, `ui` (Anker öffnet Akkordeon), `coach.spec.js`, `katalog.spec.js`, `ersterblick.spec.js` |
| **E3 neu** | V12 Start, V13 Routinenzeilen, V14 Körper, V17 Auswertung | E3: Kacheln → Kennzahlenzeile, Reihenfolge Heute zuerst, „Zuletzt“ als Zeile | `heute.spec.js`, `goal.spec.js`, `kennzahlen.spec.js`, `koerper.spec.js`, `auswertung.spec.js`, `ersterblick.spec.js` |
| **E8 neu** | V15 Übungskarte, V16 Abschluss | E8: „Partner in den Blick“ ohne Scrollen, Drop-Schalter entfällt; nach dem Fortschritt-Paket bauen (gleiche Datei) | `studio.spec.js`, `session.spec.js`, `cardio-bilder.spec.js`, `fortschritt.spec.js`, Unit-Test Vorrang der Hinweiszeile |
| **E9 neu** | V18 Plan/Editor, V19 Picker | E9: ersetzt G1/H1/I1 | `wochenplan.spec.js`, `plancheck.spec.js`, `routine.spec.js`, `katalog.spec.js`, `cardio-alt.spec.js` |
| **N Navigation** (gebaut 6. 12. 2026, Protokoll `2026-12-06-verschlanken-n.md`) | V20 Tab-Leiste | nach E3 und E9 (Start und /plan sind dann umgebaut); Weiterleitungen für /einheiten und /auswertung | `nav.test.js`, `ui.spec.js`, `einstiege.spec.js`, `auswertung.spec.js` |

**Was E2 dadurch ändert:** Mit V10 a werden die Einstellungen nicht als gruppierte Liste mit sieben Unterseiten gebaut, sondern als eine Seite mit vier Gruppen und Akkordeons (Links nur für Routinen & Wochenplan, Trainingsprofil, Über die App). Damit entfallen neue Routen, Zurück-Navigation und `GUARDED_PATHS`-Einträge für Unterseiten; die Anker-Specs öffnen das Akkordeon. CLAUDE.md „Ebene 3“ wird neu gefasst (N14). Mit V10 b bleibt E2 wie beschlossen. Mit V11 b bekommt das Trainingsprofil zusätzlich Akkordeons je Frage und die Speicherleiste nur bei Änderung. Ist E2 schon begonnen, vor dem Weiterbauen V10/V11 entscheiden.

**R4–R7:** R4 (Puls + Klar) setzt die Formtokens je Theme – S1/S3 legen die Studio-Werte fest, R4 weicht nur ab, wo gewollt. R5 (eigene Farben) nutzt die Tönungen aus den Rollen (`--info-soft`, `--primary-soft`); die Studio-Tönung `--info-soft` ist schwach und sollte dort für Tipps geprüft werden. R6 unberührt. R7 (`ConfirmSheet`, Leerzustände) übernimmt die Gefahr-Regel aus N6 und die Regel „leere Kennzahl nur als Handlung“ (N13).

## 8 Tests (Überblick)

- Unit: `bausteine.test.js` (Höhen, Großschrift-Selektor, Titeltreppe; die Regel „Kennzahl-Kacheln tragen ein Icon“ prüft er heute nicht, sie steht nur in CLAUDE.md), `themeColor.test.js` (Rand `--primary` auf `--primary-soft` ≥ 3 : 1, Zeichen `--info-ink` auf dem Info-Punkt), `einfach.test.js` (Schulter mit Info-Knopf), neuer Test für den Vorrang der Hinweiszeile (V15) und den Kopfsatz der Auswertung (V17), `nav.test.js` (V20).
- E2E: `ersterblick.spec.js` (eine Hauptaktion auf Start, Körper „höchstens eine“ im Zustand eingetragen, Satzraster beider Übungen sichtbar), `typografie.spec.js`, `disclosure.spec.js` (Zeilen 58–61 und 79–81 prüfen heute Frage-Texte als Kopf; Teaser ändern sie), `plancheck.spec.js` (Teaser nennt „Meiden“ bzw. „Mit Behandlungsteam klären“ sichtbar), Anker-Specs der Einstellungen, `koerper.spec.js` (`.tile` → Kennzahlenzeile; Zeilen 60 und 63 erwarten den Knopf „Speichern“, mit V8 b/V14 a „Eintragen“), `coach.spec.js`, `studio.spec.js`, `session.spec.js`, `plancheck.spec.js`, `ui.spec.js` (44 px bleibt).
- Abnahme am iPhone (Safari und App): Feldhöhe Datum/Gewicht (V8), 44-px-Stepper einhändig (V15 b), `details` in der WebView (V5).

## 9 Risiken

- **Nur Chromium gemessen.** WebKit nicht; die Feldhöhe (V8) und die Stepper (V15 b) brauchen eine Abnahme am Gerät.
- **Hochrechnungen.** Dass „Starten“ mit V1 b + V3 b in den ersten Bildschirm rückt, ist hochgerechnet; gemessen ist V1 allein. Die Seiten-Entwürfe V10–V20 sind im Mockup gemessen, nicht in der App.
- **Studio verliert Schmuck.** V3 b und V4 b nehmen den R2-Wunsch „Überschriften deutlich auffälliger“ teilweise zurück; c-Varianten gehen weiter (V3 c legt die Titel in die Karten, V4 c löst „Starten“ aus der Heute-Karte; die frühere V4 c „ganz ohne Großschrift“ ist als Theme-Frage nach R4 gewandert).
- **Akkordeon versteckt zu viel.** Gegenmittel: Teaser mit Werten, Markierungen für „Nie verstecken“, Anker öffnen, Sicherheits-Tipps und Einschränkungen nie zugeklappt.
- **i statt Wort.** Ein Punkt mit „i“ ist weniger selbsterklärend als „Warum?“; V6 c behält das Wort.
- **Gleichzeitige Pakete.** Fortschritt-Paket und E8 ändern `routes/einheit/+page.svelte`; V15 danach bauen.
- **`details name`** (V5 c) in der App-WebView ungeprüft.

## 10 Datenschutz und alte Clients

- Keine neuen Daten, keine Migration, keine Server-Änderung; alles ist Darstellung. Gerätedaten: der E8-Schalter „Drop-Sätze direkt anbieten“ entfällt mit V15 b (war noch nicht gebaut).
- Gesundheitsdaten: Teaser zeigen nur, was die Seite heute schon zeigt; „Ärztlich klären“ und Einschränkungen bleiben auf dem Gerät des Kontos, nie in Mitteilungen, CSV oder Health. BMI-Einordnung nur im Akkordeon mit Info-Knopf, nie im Teaser.
- Alte Clients: unberührt, weil sich weder Felder noch Routinen-Format ändern. V20 behält die Pfade /einheiten und /auswertung (Weiterleitung), Push-Links bleiben gültig.
- Entwürfe und dieses Konzept enthalten nur erfundene Beispielwerte.

## 11 Offene Punkte = deine Auswahl

Die Antwortvorlage auf der Seite sammelt die Wahl je Vorschlag (V1–V20) und zwei Zusatzfragen:

1. **Reserve in Hinweiszeile:** Nur wenn V15 b: Soll die Reserve-Frage („Wdh in Reserve?“) nach einem Satz in der Hinweiszeile der Karte stehen statt wie heute unter dem Satzraster? Das ändert eine Festlegung aus Paket 2.
2. **Plan aktualisieren eigener Vorschlag:** Soll „Plan aktualisieren“ einen eigenen Verschlanken-Vorschlag bekommen (z. B. Vorschlagszeilen als Akkordeon mit Teaser)?

Weitere offene Punkte aus den Teilen:
- **E2 umentscheiden?** V10 a ersetzt die beschlossenen Unterseiten (E2 noch nicht gebaut).
- **V1 b ↔ V15 b:** V1 b lässt die Einheit groß, V15 b setzt die Stepper der Übungskarte auf 44 px. Bei beiden gilt V15 b für die Übungskarte.
- **V2 b braucht V3 b oder c** (Regel „Seitentitel ≥ 1,25 × Abschnittstitel“).
- **V16 b braucht V6 b**, sonst bleibt an der Schulter „Warum?“.
- **Paket 4:** „Hauptaktion bleibt Speichern“ wird mit V14 a auf „solange heute nichts eingetragen ist“ eingeschränkt, mit V14 b geändert.
- **Nutzer-Festlegung Gewicht-Schnelleintrag:** nur V12 c legt ihn hinter einen Tipp.
- **V19 b:** Ob zuhause mit wenigen Geräten immer drei Vorschläge zusammenkommen, ist ungeprüft (dann weniger Zeilen und direkt die Suche).
- **V20 b/c:** dann lassen V10 und V12 die Zeile „Routinen & Wochenplan“ weg; Wortliste „Verlauf“.
- **Warum die Animationen hier kein Vorschlag sind:** Sie sind bewusst eine eigene Auswahlseite („Animationen zur Auswahl“, Link oben auf der Seite), weil Bewegung eine eigene Entscheidung ist (wann, wie schnell, bei reduzierter Bewegung) und dort schon mit Varianten zur Wahl steht. Was beide Seiten verbindet: Das Aufklappen der Akkordeons folgt dort A3 b, das deckt sich mit Regel 5 von V5.

## 12 Prüfung der Auswahlseite

**Bedienung je Variante (Stand 5. 12. 2026).** Unter 1100 px Breite steht je Vorschlag eine Leiste mit **Reitern a | b | c** (Name, „Empfehlung“ bzw. „heute“, Haken bei deiner Wahl); sie bleibt beim Scrollen unter der Kopfleiste stehen, Pfeiltasten wechseln. Angezeigt wird zuerst die Empfehlung. Die Handys stehen dadurch groß (Maßstab etwa 0,96 bei 390 px, 0,88 bei 360 px) statt verkleinert untereinander; ab 1100 px stehen alle Varianten nebeneinander wie bisher. Über jedem Handy:

- **Vorher / Nachher** tauscht den Inhalt gegen heute (Heute-Handy, Variante „So bleibt es“ oder Bildschirmfoto der App) und zurück; die Scrollstelle bleibt gleich, damit z. B. V2 c gescrollt mit heute verglichen wird.
- **Unterschiede markieren** zeichnet nummerierte Rahmen ins Handy. Die Liste darunter bleibt immer sichtbar (auch wenn der Schalter oder der globale Schalter aus ist) und beginnt mit den **Ideen** der Variante (von Hand, Arbeitsdatei nicht im Repo, je mit Stelle im Handy), danach die gemessenen Unterschiede (`messen.cjs`). Jede Zeile ist 44 px hoch und zeigt beim Antippen ihre Stelle; Unterschiede ohne Stelle stehen gesammelt unter „Ganze Seite“.
- **Ausprobieren** spielt einen Ablauf ab (Finger, Ansage in der Zeile darunter). Wo ein Unterschied nur im Vergleich sichtbar ist, schaltet der Ablauf selbst kurz auf heute und zurück (z. B. V2 c, V7 a/b, V9 c, V12 b, V16 b/c). Neu bzw. geschärft: V2 c startet gescrollt mit der Leiste, V6 a/c zeigen je Zeile die passende Erklärung, V8 c zählt in 0,1-kg-Schritten, V12 c klappt Körper, „Andere Routine starten“ und „Letzte Einheiten“ auf, V15 c erfasst Satz 1 (Karte klappt zu, Partner auf), V18 b fügt mit „+ Tag“ einen Trainingstag ein und zeigt im Editor den Sortier-Modus.
- **Zurücksetzen** stellt das Handy auf den Ausgangszustand (auch die Startscroll-Stelle).

**Prüfung.** Playwright/Chromium (Prüfskript, nicht im Repo): 1280, 390 und 360 px, hell, dunkel und System – keine Konsolenfehler, keine externen Anfragen, kein seitliches Scrollen, läuft im `iframe` mit `sandbox="allow-scripts"`, unter 16 MB. Das Skript wählt jede Variante über ihren Reiter (Werkzeuge ohne Reiter setzen `:root.k-all`, dann stehen alle Varianten untereinander). Für alle 48 Varianten mit Vergleich: Vorher/Nachher ändert jedes Handy sichtbar, die Liste hat mindestens eine „Idee“-Zeile, alle Zeilen ≥ 44 px, Rahmen erscheinen; der Schalter blendet nur die Rahmen aus. Alle 47 Abläufe enden und ändern mindestens ein Handy um ≥ 3 % der Pixel. 20 Vorschläge mit je 2–3 Varianten; alle 60 „Wählen“-Knöpfe setzen ihre Wahl in die Antwortvorlage, „Alle Empfehlungen wählen“ ergibt genau die Empfehlungszeile oben, „Auswahl leeren“ setzt alles auf „–“, Zusatzfragen erscheinen als „Kurzname: ja“; Kopieren zeigt „Kopiert.“, ohne Zwischenablage den Fehlertext. In den Entwürfen lassen sich alle 100 Aufklapper (`details`), das Knopf-Akkordeon (V19 c), alle 25 Info-Knöpfe (jeder mit Ziel) und 68 weitere antippbare Stellen (`data-tap`) bedienen; ein Sprung aus der Leiste landet unter der Leiste (`--bar-h`); alle Querverweise zeigen auf vorhandene Abschnitte. Datenschutz-Suche (Zahlen des Nutzers, BMI-Einordnung, Name, E-Mail) in Seite und Konzept: leer.

## 13 Quellen

### Apple Human Interface Guidelines (am Original geprüft)

Übernommen aus Vereinfachung 2, Abschnitt 2.1: Die Seiten wurden am 4. 12. 2026 als JSON über `developer.apple.com/tutorials/data/design/human-interface-guidelines/<seite>.json` geladen, jedes Zitat wörtlich gegen den geladenen Text geprüft (Kopien nicht im Repo). Die Spalte „Wofür hier“ nennt die Gruppen aus Vereinfachung 2; ihre Zuordnung zu V1–V20 steht in Abschnitt 6.

| Thema | Zitat (wörtlich) | Link | Wofür hier |
|---|---|---|---|
| Tab-Leiste | „Use a tab bar to support navigation, not to provide actions.“ · „…it’s generally easier to navigate among fewer tabs.“ · „Avoid overflow tabs.“ · „If horizontal space limits the number of visible tabs, the trailing tab becomes a More tab in iOS and iPadOS…“ · „Use single words whenever possible.“ · „Make sure the tab bar is visible when people navigate to different sections of your app. If you hide the tab bar, people can forget which area of the app they’re in. The exception is when a modal view covers the tab bar…“ | https://developer.apple.com/design/human-interface-guidelines/tab-bars | A. Nicht als Beleg verwendet: „aim for a default list of five or fewer“ – der Satz gilt laut Original nur für Tabs, die Nutzer selbst auswählen („If you let people select their own tabs…“). |
| Layout | „Use progressive disclosure to make layouts cleaner and easier to interact with. An interface with too much content and too many choices makes it harder to find information quickly…“ · „Order content by relative importance. … place the most important items near the top and leading side…“ | https://developer.apple.com/design/human-interface-guidelines/layout | B, C, K |
| Knöpfe | „Keep the number of prominent buttons to one or two per view. Presenting too many prominent buttons increases cognitive load…“ · „Use style — not size — to visually distinguish the preferred choice…“ · „Prefer buttons that span the width of the screen for primary actions…“ | https://developer.apple.com/design/human-interface-guidelines/buttons | D, M. „Use style — not size“ meint laut Original den bevorzugten unter mehreren Knöpfen („…the preferred choice among multiple options“), nicht gewählte Zustände; für M trägt nur „one or two per view“, der Rest von M2 ist (G). |
| Aufklappen | „Use a disclosure control to hide details until they’re relevant. Place controls that people are most likely to use at the top of the disclosure hierarchy so they’re always visible, with more advanced functionality hidden by default.“ | https://developer.apple.com/design/human-interface-guidelines/disclosure-controls | C, D, F |
| Einstellungen | „Minimize the number of settings you offer.“ · „prefer letting people modify task-specific options without going to your settings area.“ · „Put general, infrequently changed settings in your custom settings area.“ | https://developer.apple.com/design/human-interface-guidelines/settings | C (Drop-Satz ohne Schalter), E2 |
| Listen | „People appreciate being able to reorder a list…“ · „In iOS and iPadOS, people must enter an edit mode before they can select table items.“ | https://developer.apple.com/design/human-interface-guidelines/lists-and-tables | H. Der Satz zum Bearbeitungsmodus betrifft laut Original das **Auswählen** von Zeilen; Sortiergriffe erst im Modus (H3) ist iOS-Konvention bzw. (G), nicht wörtlich belegt. |
| Diagramme | „Keep a chart simple, letting people choose when they want additional details.“ · „…display brief descriptive text that serves as a headline or summary for a chart, helping people grasp essential information at a glance.“ | https://developer.apple.com/design/human-interface-guidelines/charting-data | F, K |
| Workouts | „Avoid distracting people from a workout with information that’s not relevant.“ · „Provide workout controls that are easy to find and tap.“ · „Provide a summary at the end of a session.“ · „Make sure text is legible for when people are in motion.“ | https://developer.apple.com/design/human-interface-guidelines/workouts | C, D. Die Seite zielt vor allem auf watchOS, hier gilt sie sinngemäß. |
| Sheets | „Display only one sheet at a time from the main interface.“ · „For complex or prolonged user flows, consider alternatives to sheets.“ | https://developer.apple.com/design/human-interface-guidelines/sheets | I, D, K (keine gestapelten Sheets, wie heute; lange Formulare nicht als Sheet) |
| Schreiben | „If you can use fewer words, do so.“ · „…avoiding jargon…“ · „Provide clear next steps on any blank screens.“ · „Keep settings labels clear and simple.“ | https://developer.apple.com/design/human-interface-guidelines/writing | alle |
| Segmente | „no more than about five segments on iPhone“ | https://developer.apple.com/design/human-interface-guidelines/segmented-controls | F (Verlauf mit 4 Segmenten) |
| Onboarding | „Consider providing a collection of context-specific tips instead of a single onboarding flow.“ | https://developer.apple.com/design/human-interface-guidelines/onboarding | C (Hinweiszeile statt Erklärtexten) |

Dazu aus „Writing“ (https://developer.apple.com/design/human-interface-guidelines/writing, gleicher Abruf, wörtlich): „Adopt capitalization rules that align with your app’s style, then apply them consistently.“ · „Choose a style for each UI element type and use it consistently throughout your app — for example, title case for all alerts or sentence case for all headlines.“ Sie stützen V4 nur in der Forderung nach einer einheitlichen Regel je Element-Art; welche Knöpfe versal sind, ist (G).

### Nielsen Norman Group: unbelegt

`nngroup.com` war über den Proxy der Sitzung gesperrt (Vereinfachung 2, Abschnitt 2.2). Aussagen von NN/g zu „progressive disclosure“, „Hick’s Law“ oder „one primary action“ werden hier nicht zitiert und gelten als unbelegt; das Prinzip der schrittweisen Offenlegung deckt die HIG-Seite „Layout“ selbst ab.

### Fachliche Quellen

Fachliche Aussagen in den Entwürfen (z. B. Zone 2, Sätze je Gruppe, BMI) stammen unverändert aus der App und tragen dort ihre Nummern aus `sources.js`. Neue fachliche Aussagen macht dieses Konzept nicht.
