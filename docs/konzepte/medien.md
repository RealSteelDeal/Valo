# Übungsmedien (Stand 4. 12. 2026)

> Planungsstand und Begründung; maßgeblich sind Code und `CLAUDE.md`. Teil 1 (bisherige 38 Übungen und die Cardio-Geräte) ist umgesetzt, siehe [`docs/protokoll/2026-12-04-medien-1.md`](../protokoll/2026-12-04-medien-1.md); die Ergänzung „Cardio-Bilder“ (unten) ebenfalls, siehe [`docs/protokoll/2026-12-05-cardio-bilder.md`](../protokoll/2026-12-05-cardio-bilder.md).

## Ziel

Jede Übung zeigt in der Übungshilfe (Hilfe-Sheet in der Einheit, Detailansicht im Picker, Katalog unter „Eigene Übungen“) ein ruhiges Bild der Ausführung: Strichzeichnung, hell und dunkel lesbar, offline nutzbar, ohne Anfragen an fremde Server. Bilder ergänzen die Ausführungstexte, sie ersetzen sie nicht.

## Auswahlregel

1. **Workout Guide** (Strichzeichnungen, meist drei Bilder je Übung) zuerst.
2. Fehlt dort eine genaue Entsprechung oder ist das Bild fachlich falsch bzw. widerspricht dem Schulter-Hinweis der Übung: **Everkinetic**, dann **Open Exercise Art**, dann **wger** (nur Medien mit Lizenz und Autor).
3. Gibt es nirgends eine genaue Entsprechung, gilt das beste ähnliche Bild in derselben Reihenfolge, mit einem Hinweis unter dem Bild, was abweicht („ähnlich“).
4. Einzelne Bilder einer Folge, die dem Hinweis der Übung widersprechen (z. B. Stange hinter dem Kopf, ausgehängt, Arm über Kopf, starke Außenrotation am Ende), fallen weg; die übrigen bleiben.
5. Passt kein Bild, bleibt die Übung eine **Lücke**: neutraler Platzhalter mit dem Symbol ihres Bewegungsmusters (Lucide), keine eigenen Zeichnungen.

Alle Kandidaten wurden frisch von der Quelle geladen, selbst gerendert und sichtgeprüft; eine Gegenprüfung hat vier Kandidaten wieder verworfen (zwei Hochlader bei wger hatten nachweislich fremde Grafiken mit Wasserzeichen hochgeladen, zwei Bilder zeigten die Arme auf bzw. über Schulterhöhe).

**Ergebnis Teil 1:** 38 bisherige Übungen und 6 Cardio-Geräte. Workout Guide 35 Einträge, Everkinetic 2, Open Exercise Art 1, wger 0; ohne Bild 6 (Brustpresse Maschine, Brustpresse am Kabelturm, Rückenstrecker-Maschine, Beinbeuger-Dehnung im Sitzen, Gesäß-Dehnung in Rückenlage, Reverse Fly an der Maschine). Gleiche Bilder liegen nur einmal ab (Aufwärmen = Crosstrainer, Latzug am Kabelturm = Latzug eng). Insgesamt 36 Ordner mit 98 Bildern, rund 1,9 MB.

## Quellen und Lizenzlage

| Quelle | Urheber | Lizenz | Besonderheit |
|---|---|---|---|
| Workout Guide (`bryllim/workout-guide`) | Bryl Lim | CC BY-SA 4.0 | Bei 12 Übungen ist Bild 1 laut Manifest „nach Everkinetic“ entstanden („Rasterized on a transparent 512 × 512 canvas, recolored for monochrome display, and vector-traced.“) – Vorlage und dieser Änderungsvermerk werden mitgenannt. |
| Everkinetic (`everkinetic/data`) | Greg Priday | CC BY-SA 3.0 bzw. 4.0 | Repository nennt 4.0, opentraining und wger führen dieselben Bilder als 3.0. Bearbeitungen von 3.0-Material dürfen unter 4.0 stehen (3.0 § 4(b), „later version“); wir nennen beide. |
| Open Exercise Art (`AlexMollard/Open-Exercise-Art`) | Alex Mollard | CC BY-SA 4.0 | KI-generiert und laut Quelle einzeln geprüft; Everkinetic und Workout Guide dienten als Referenz (PROVENANCE). Datei bleibt byte-genau. |

Je Quelle ist ein fester Commit festgehalten; alle Links im Nachweis zeigen auf diesen Commit, nicht auf einen Zweig.

**Weitergabe:** Alle Bilder stehen in der App unter CC BY-SA 4.0. Die App selbst steht nicht unter dieser Lizenz (Sammlung, kein Bearbeitungsverhältnis zum Code).

**Nachweis (CC BY-SA 4.0, 3(a)(1)):** Urheber, Titel, Link zur Quelle, Lizenz mit Link, Hinweis auf Änderungen. Umgesetzt dreifach:
- kurz unter jedem Bild („Bild: Bryl Lim (Workout Guide), nach Everkinetic (Greg Priday) · CC BY-SA 4.0 · Farben geändert“) darunter aufklappbar „Bildnachweis“ mit dem Nachweis des Bilds (ohne Seitenwechsel, das Bild steht nur in Sheets),
- vollständig auf der Seite „Bildnachweise“ (Einstellungen → Über die App), je Bild mit Anker; eine solche Sammelseite ist nach 3(a)(2) zulässig („in any reasonable manner“),
- maschinenlesbar in `web/static/media/LICENSES.md` und als `<metadata>` in jeder bearbeiteten Datei.

**Änderungen (Pflicht nach 3(a)(1)(B)):** Workout Guide: Farben geändert (weiße Linien in der Textfarbe der App, `currentColor`), leerer Rand beschnitten, Pfade auf eine Nachkommastelle gerundet, Größenangaben entfernt, Nachweis als Metadaten ergänzt. Everkinetic: zusätzlich weiße Flächen entfernt. Open Exercise Art: unverändert.

## Videos: nicht in Teil 1

Empfehlung und Entscheidung: **keine Videos.**
- Die einzigen frei lizenzierten Übungsvideos (wger, 176 Videos zu 92 Übungen, alle von einem Hochlader) zeigen echte Personen und ein Studio-Logo. Die Lizenz deckt Persönlichkeits- und Markenrechte nicht ab (CC BY-SA 4.0, 2(b)(1)); eine Einwilligung der gefilmten Person ist nicht belegt.
- Größe: 0,6–30,9 MB je Video (Median 8,1 MB, zusammen 1,69 GB) gegen rund 20 kB je Strichzeichnung; im Studio mit schlechtem Empfang und offline ungeeignet.
- Ohne geprüfte Passung (Schulter-Hinweise) und ohne deutsche Fassung wäre der Nutzen gering.

Eigene Videos bzw. Piktogramme bleiben eine spätere Stufe.

## Darstellung

- **SVG inline** (Text über `fetch`, eingesetzt nach Prüfung: nur `<svg>`, kein Skript, keine Ereignisse, keine fremden Verweise). Nur so erben die Linien über `currentColor` die Textfarbe (`--foreground` auf `--muted`) in hell und dunkel; ein `<img>` würde das nicht.
- **Bildfolge von Hand:** Ziffern „1 · 2 · 3“ als Radiogruppe, kein automatisches Abspielen (auch nicht ohne reduzierte Bewegung: im Studio lenkt Bewegung ab, und das Sheet soll ruhig sein).
- **Cardio-Übungen** (Aufwärmen, Zone 2) zeigen zusätzlich die Geräte als Chips, weil erst in der Einheit feststeht, welches Gerät es wird.
- **Alt-Text deutsch:** „Beinpresse: Strichzeichnung, Bild 2 von 3“ bzw. „Ausgangsstellung“/„Endstellung“ bei Everkinetic; die SVG selbst ist `aria-hidden`.
- **Platzhalter** nur bei globalen Übungen ohne Bild (Lücke), mit dem Lucide-Symbol des Musters (G). Eigene Übungen bekommen keine Fläche.
- **Hinweis bei „ähnlich“** unter dem Bild (z. B. Indoor-Rad statt Ergometer, Kurzhantel statt Kabel).

## Laden und Cache

- Dateien unter `/media/<ordner>/<n>.svg`, im Web-Build und im Bundle der iPhone-App; kein externes Laden zur Laufzeit.
- **Nicht vorab** im Service Worker: `/media/` ist aus dem App-Shell-Cache ausgenommen. Ein Bild wird beim ersten Ansehen geladen und landet im eigenen Cache `media` (cache-first), der App-Updates überdauert.
- `?v=<prüfsumme>` im Query: Ein geändertes Bild kommt nie aus einem alten Cache; ältere Stände derselben Datei werden beim Nachladen gelöscht.
- Ohne Netz und ohne Cache: Hinweis „Bild noch nicht geladen – es braucht einmal Netz.“ in einer niedrigen Fläche statt leerer Fläche; Text und Nachweis bleiben.

## Erzeugung

`web/scripts/media.mjs` lädt die Auswahl (`web/scripts/media/selection.json`) am festen Commit, prüft Lizenzangaben und Prüfsummen, färbt um, beschneidet, rundet und schreibt `web/static/media/`, `web/src/lib/media.data.js` und `LICENSES.md`. Dateien nie von Hand ändern; ein Unit-Test prüft Prüfsummen, Vollständigkeit der Nachweise und dass keine Datei ohne Nachweis liegt.

## Cardio-Bilder (Ergänzung 5. 12. 2026)

Wunsch: bei den Cardio-Übungen Icons bzw. Vorschaubilder. Kein eigenes Konzept; entschieden nach Empfehlung (der Nutzer hat offene Fragen an die Empfehlung übergeben).

- **Vorschaubild auf der Timer-Karte:** erstes Bild der Folge des gewählten Geräts, 56 × 56 px rechts neben dem Titel an der Stelle des Hilfe-Knopfs, inline in der Textfarbe auf `--muted` wie in der Übungshilfe. Kopfzeile wird nur um rund 12 px höher, Timer-Ring, Start und Dauer bleiben, wo sie waren (Ebene 1). Kein Gerät gewählt: wie bisher nur der Hilfe-Knopf.
- **Antippen öffnet die Übungshilfe** mit dem gewählten Gerät vorausgewählt („Gerät im Bild“): großes Bild, Bildfolge und Nachweis. Damit ist der Nachweis einen Tipp vom Bild entfernt (CC BY-SA 4.0, 3(a)(2) „in any reasonable manner“) und es gibt keinen zweiten Knopf für dieselbe Hilfe (keine Dublette). Der Name des Knopfs beginnt wie bisher mit „Hilfe zu <Übung>“ und nennt danach das Bild.
- **Ohne Netz bzw. bis das Bild da ist:** in der Fläche das Piktogramm der Aktivität (wie der Platzhalter der Übungshilfe), der Hinweis „Bild noch nicht geladen – es braucht einmal Netz.“ steht im Namen der Fläche und groß in der Übungshilfe; kein Status-Text auf der Karte (Leitlinie: kein Status ohne Handlungsbedarf). Wieder online lädt das Bild nach. Laden wie bisher beim ersten Ansehen in den Cache `media`, nichts vorab.
- **Aktivitäten ohne Bild** (Gehen/Laufen draußen; Workout Guide zeigt Gehen und Laufen nur auf dem Laufband): Piktogramm in derselben Fläche. Bei Blöcken mit Draußen-Vorgabe nicht antippbar (die Übungshilfe von Aufwärmen/Zone 2 beschreibt Studiogeräte; dort gab es schon bisher keinen Hilfe-Knopf). Wird draußen in einem Studio-Block gewählt (oder steht dort der Altwert `gemischt`), bleibt das Piktogramm der Hilfe-Knopf und öffnet die Übungshilfe ohne vorausgewähltes Gerät – vorher war die Hilfe dort immer erreichbar, sie darf durch die Wahl nicht verschwinden (Prüfung nach dem Bau).
- **Als Knopf erkennbar:** Die antippbare Fläche trägt einen Rahmen in `--control-border` (≥ 3 : 1 wie jedes Bedienelement) und unten rechts das Info-Symbol des bisherigen Hilfe-Knopfs (`--icon` auf `--card`); die nicht antippbare Fläche hat beides nicht. So findet, wer den Info-Knopf kennt, Hilfe und Nachweis weiter an derselben Stelle.
- **Piktogramme in der Aktivitätswahl** (Timer-Karte, Abschluss, Cardio-Block-Sheet im Routineneditor, vor dem Auswahlfeld beim Bearbeiten/Nachtragen): eigene Zeichnungen im Stil von Lucide (24er-Raster, 2 px, `currentColor`), weil Lucide 1.74.0 weder Laufband, Crosstrainer, Rudergerät, Treppensteiger noch eine laufende Figur hat; Rad über Lucide `bike`. Altwerte: „laufband“ wie Laufband gehen, „gemischt“ `heart-pulse`, „Keine Vorgabe (zuletzt gewählt)“ `rotate-ccw`. Die Strichzeichnungen selbst taugen dafür nicht: bei 20 px nicht lesbar, und die Wahl muss offline sofort stehen. Lizenz: eigene Zeichnung ohne fremde Vorlage, Vermerk in `activityIcons.js` und auf der Seite „Bildnachweise“ (Abschnitt „Piktogramme“).
- **Bearbeiten/Nachtragen** behält das native Auswahlfeld (kompakt, Bedienung über das System); das Piktogramm der gewählten Aktivität steht davor, das Feld hat dafür eine eigene Zeile (lange Namen passten bei 360 px schon vorher nicht ganz).
- Piktogramme sind dekorativ (`aria-hidden`), der Name der Aktivität bleibt der Name des Knopfs; Alt-Texte deutsch.

## Nächste Schritte

- Teil 2: Bilder für die Übungen aus Katalog 3 nach derselben Regel.
- Lücken später mit eigenen Piktogrammen je Gerät (Stufe 2), nicht mit fremden Fotos.
