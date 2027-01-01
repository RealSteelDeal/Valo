# Übungsmedien (gilt laufend, Stand 28. 12. 2026)

> Auswahl, Lizenzlage und Regeln der Übungsbilder; entstanden als Plan am 4. 12. 2026, seither ergänzt. Maßgeblich sind Code und `CLAUDE.md`. Teil 1 (bisherige 38 Übungen und die Cardio-Geräte) und Teil 2 (die 94 Übungen aus Katalog 3) sind umgesetzt, siehe [`docs/protokoll/2026-12-04-medien-1.md`](../protokoll/2026-12-04-medien-1.md) und [`docs/protokoll/2026-12-04-medien-2.md`](../protokoll/2026-12-04-medien-2.md); die Ergänzung „Cardio-Bilder“ (unten) ebenfalls, siehe [`docs/protokoll/2026-12-05-cardio-bilder.md`](../protokoll/2026-12-05-cardio-bilder.md).

## Ziel

Jede Übung zeigt in der Anleitung (bis 18. 12. 2026 „Übungshilfe“; seitdem der Reiter „Anleitung“ der gemeinsamen Übungsseite `ExerciseSheet` in Einheit, Katalog und Routineneditor sowie die Anleitung im Picker) ein ruhiges Bild der Ausführung: Strichzeichnung, hell und dunkel lesbar, offline nutzbar, ohne Anfragen an fremde Server. Bilder ergänzen die Ausführungstexte, sie ersetzen sie nicht.

**Abgrenzung (18. 12. 2026):** Seit der Festlegung „Stockfotos von echten Menschen beim Training, wo genug Platz ist“ (Konzept [`fotos.md`](fotos.md)) zeigt die App an Anmelden, Willkommen, Heute-Karte, Routinen und leerem Verlauf Fotos von Menschen (Unsplash-Lizenz). Für die Anleitung gilt weiter dieses Konzept: Strichzeichnungen, keine Fotos oder Videos realer Personen, weil ein Bild dort die Ausführung zeigen muss.

## Auswahlregel

1. **Workout Guide** (Strichzeichnungen, meist drei Bilder je Übung) zuerst.
2. Fehlt dort eine genaue Entsprechung oder ist das Bild fachlich falsch bzw. widerspricht dem Schulter-Hinweis der Übung: **Everkinetic**, dann **Open Exercise Art**, dann **wger** (nur Medien mit Lizenz und Autor; ab Teil 2 nicht mehr, siehe dort).
3. Gibt es nirgends eine genaue Entsprechung, gilt das beste ähnliche Bild in derselben Reihenfolge, mit einem Hinweis unter dem Bild, was abweicht („ähnlich“).
4. Einzelne Bilder einer Folge, die dem Hinweis der Übung widersprechen (z. B. Stange hinter dem Kopf, ausgehängt, Arm über Kopf, starke Außenrotation am Ende), fallen weg; die übrigen bleiben.
5. Passt kein Bild, bleibt die Übung eine **Lücke**: neutraler Platzhalter mit dem Symbol ihres Bewegungsmusters (Lucide). **Revision 18. 12. 2026:** „keine eigenen Zeichnungen“ gilt nicht mehr (seit 30. 12. 2026 auch dort, wo keine freie Quelle eine einheitliche Folge der richtigen Ausführung hat, Lukas); findet sich in keiner freien Quelle etwas Passendes, darf die Lücke mit einer eigenen, mit KI erzeugten und geprüften Zeichnung geschlossen werden (Quelle „Valo“, Abschnitt „Eigene KI-Zeichnungen“). Grund: Lukas wollte die Lücken schließen, keine freie Quelle hatte die Übungen.

Alle Kandidaten wurden frisch von der Quelle geladen, selbst gerendert und sichtgeprüft; eine Gegenprüfung hat vier Kandidaten wieder verworfen (zwei Hochlader bei wger hatten nachweislich fremde Grafiken mit Wasserzeichen hochgeladen, zwei Bilder zeigten die Arme auf bzw. über Schulterhöhe).

**Ergebnis Teil 1:** 38 bisherige Übungen und 6 Cardio-Geräte. Workout Guide 35 Einträge, Everkinetic 2, Open Exercise Art 1, wger 0; ohne Bild 6 (Brustpresse Maschine, Brustpresse am Kabelturm, Rückenstrecker-Maschine, Beinbeuger-Dehnung im Sitzen, Gesäß-Dehnung in Rückenlage, Reverse Fly an der Maschine). Gleiche Bilder liegen nur einmal ab (Aufwärmen = Crosstrainer, Latzug am Kabelturm = Latzug eng). Insgesamt 36 Ordner mit 98 Bildern, rund 1,9 MB.

**Ergebnis Teil 2:** siehe Abschnitt „Teil 2: Katalog 3“. Zusammen 132 globale Übungen und 6 Cardio-Geräte in 119 Ordnern mit 329 Bildern (rund 5,5 MB), 11 Lücken. Seit der Lückensuche vom 16. 12. 2026 (Abschnitt „Lücken geschlossen“) 123 Ordner mit 334 Bildern (rund 5,7 MB), 7 Lücken. Seit der einheitlichen Strichstärke vom 18. 12. 2026 (gleichnamiger Abschnitt) 123 Ordner mit 259 Bildern (rund 4,2 MB); seit dem 18. 12. 2026 außerdem Reverse Fly an der Maschine mit Bild (Abschnitt „Lücken geschlossen“), 6 Lücken; seit den eigenen KI-Zeichnungen (18. 12. 2026) 126 Ordner mit 265 Bildern, 3 Lücken; seit der zweiten Runde (Trizeps an der Tischkante, Brustdrücken (Band), ebenfalls 18. 12. 2026) 128 Ordner mit 269 Bildern, 1 Lücke; seit der Gesäß-Dehnung (18. 12. 2026) 129 Ordner mit 270 Bildern, keine Lücke; seit den vier neuen Folgen (30. 12. 2026) 129 Ordner mit 269 Bildern.

## Quellen und Lizenzlage

| Quelle | Urheber | Lizenz | Besonderheit |
|---|---|---|---|
| Workout Guide (`bryllim/workout-guide`) | Bryl Lim | CC BY-SA 4.0 | Bei 51 Ordnern (12 aus Teil 1, 39 aus Teil 2) war Bild 1 laut Manifest „nach Everkinetic“ entstanden; seit 18. 12. 2026 zeigen 43 davon das Everkinetic-Original, bei 8 blieb Bild 1 nach Everkinetic, seit 30. 12. 2026 noch bei 4 (die anderen vier haben eigene KI-Zeichnungen) („Rasterized on a transparent 512 × 512 canvas, recolored for monochrome display, and vector-traced.“) – Vorlage und dieser Änderungsvermerk werden mitgenannt. |
| Everkinetic (`everkinetic/data`) | Greg Priday | CC BY-SA 3.0 bzw. 4.0 | Repository nennt 4.0, opentraining und wger führen dieselben Bilder als 3.0. Bearbeitungen von 3.0-Material dürfen unter 4.0 stehen (3.0 § 4(b), „later version“); wir nennen beide. |
| Open Exercise Art (`AlexMollard/Open-Exercise-Art`) | Alex Mollard | CC BY-SA 4.0 | KI-generiert und laut Quelle einzeln geprüft; Everkinetic und Workout Guide dienten als Referenz (PROVENANCE). Datei bleibt byte-genau. |
| Valo (eigene Dateien, `web/scripts/media/valo/`) | Valo (eigene Zeichnungen der App) | CC BY-SA 4.0 | Seit 18. 12. 2026. Mit KI erzeugt (Nano Banana 3 über Higgsfield; laut Bedingungen gehören die Ergebnisse dem Nutzer). Everkinetic-Zeichnungen dienten als Bezugsbilder für den Zeichenstil (je Übung in `styleRefs` der Auswahl, je Datei in `LICENSES.md` mit festem Commit), die Übung ist neu gezeichnet; vorsorglich wie die Vorlagen unter CC BY-SA 4.0. Vektorisiert und geprüft, Datei im Repo byte-gleich mit der ausgelieferten (Prüfsumme in der Auswahl). |

Je Quelle ist ein fester Commit festgehalten; alle Links im Nachweis zeigen auf diesen Commit, nicht auf einen Zweig.

**Weitergabe:** Alle Bilder stehen in der App unter CC BY-SA 4.0. Die App selbst steht nicht unter dieser Lizenz (Sammlung, kein Bearbeitungsverhältnis zum Code).

**Nachweis (CC BY-SA 4.0, 3(a)(1)):** Urheber, Titel, Link zur Quelle, Lizenz mit Link, Hinweis auf Änderungen. Umgesetzt dreifach:
- kurz unter jedem Bild („Bild: Bryl Lim (Workout Guide), nach Everkinetic (Greg Priday) · CC BY-SA 4.0 · Farben geändert“) darunter aufklappbar „Bildnachweis“ mit dem Nachweis des Bilds (ohne Seitenwechsel, das Bild steht nur in Sheets),
- vollständig auf der Seite „Bildnachweise“ (Einstellungen → Hilfe und Info), je Bild mit Anker, alphabetisch mit Sprungliste A–Z, der Änderungsvermerk einmal je Quelle; eine solche Sammelseite ist nach 3(a)(2) zulässig („in any reasonable manner“),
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
- **Bildfolge spielt von selbst** (Nutzerentscheidung 16. 12. 2026, L-E36; ersetzt „von Hand, kein automatisches Abspielen“): Die Bilder einer Folge wechseln im Sheet hin und zurück, seit 18. 12. 2026 alle 0,6 s mit weichem Überblenden (`FRAME_MS`, `FADE_MS`, `bounceFrame`; vorher jede Sekunde im Kreis), erst wenn alle Bilder der Folge geladen sind, und nur solange das Sheet sichtbar ist. Grund: Zwei bis drei stehende Bilder zeigen die Bewegung schlechter als ein kurzer Wechsel; Lukas hat das ausdrücklich so gewünscht. Ein Tipp aufs Bild, auf eine Ziffer oder aufs Aufklappen des Nachweises hält an; der Knopf „Anhalten“/„Abspielen“ neben den Ziffern „1 · 2 · 3“ ist der Pause-Weg nach WCAG 2.2.2. Bei `prefers-reduced-motion` steht die Folge still und startet nur über „Abspielen“. Die Dateien bleiben unverändert (kein Zusammenfügen, kein GIF), nichts wird vorab gecacht; das Vorladen gilt nur den Bildern der gerade geöffneten Übung. Ausnahme seit 18. 12. 2026: Der Katalog (Plan ▸ Übungen) und „Neue Übung“ zeigen das erste Bild als Vorschau (`ExerciseThumb`), geladen erst, wenn die Zeile bzw. Kachel in die Nähe des Bildschirms kommt; Nachweis bei Zeilen einen Tipp entfernt in der Anleitung, unter den Kacheln ein Link „Bildnachweise“. Der Kurz-Nachweis unter der Folge nennt alle Urheber der Folge.
- **Bildnachweise:** In der Hilfe außerhalb der Einheit führt „Alle Bildnachweise“ direkt zum Eintrag der Übung (`/einstellungen/bildnachweise#m-<ordner>`); in der Einheit steht nur der Weg als Text, damit kein Tipp die Einheit verlässt (L-E35).
- **Cardio-Übungen** (Aufwärmen, Zone 2) zeigen zusätzlich die Geräte als Chips, weil erst in der Einheit feststeht, welches Gerät es wird.
- **Alt-Text deutsch:** „Hackenschmidt-Kniebeuge (Maschine): Strichzeichnung, Bild 2 von 3“ bzw. „Ausgangsstellung“/„Endstellung“ bei Everkinetic; die SVG selbst ist `aria-hidden`.
- **Platzhalter** nur bei globalen Übungen ohne Bild (Lücke), mit dem Lucide-Symbol des Musters (G). Eigene Übungen bekommen keine Fläche.
- **Hinweis bei „ähnlich“** unter dem Bild (z. B. Indoor-Rad statt Ergometer, Kurzhantel statt Kabel).

## Laden und Cache

- Dateien unter `/media/<ordner>/<n>.svg`, im Web-Build und im Bundle der iPhone-App; kein externes Laden zur Laufzeit.
- **Nicht vorab** im Service Worker: `/media/` ist aus dem App-Shell-Cache ausgenommen. Ein Bild wird beim ersten Ansehen geladen und landet im eigenen Cache `media` (cache-first), der App-Updates überdauert. Ausnahme seit 23. 12. 2026 (Lukas, Revision von „nicht vorab“ nur für diesen Fall): Start holt die Bilder der Routine von heute (alle Bilder der Folgen und das Gerätebild des Ausdauer-Teils, im Standardplan rund 25 Dateien) 1,5 s nach dem Laden über normale Anfragen, höchstens 3 zugleich (`mediaWarm.js`); sie landen auf demselben Weg im Cache `media`. Nicht im Datensparmodus des Browsers, nicht ohne aktiven Service Worker, nicht in der iPhone-App (Bilder im Bundle). Fehlt danach etwas, steht auf Start „n Bilder für heute fehlen noch“ mit „Jetzt laden“. Seit 25. 12. 2026 folgen die übrigen Routinen des Wochenplans, seit 1. 1. 2027 zuletzt still auch alle übrigen Übungsbilder des Katalogs, rund 1,7 MB gepackt, Auftrag Lukas „Übungsbilder ohne Netz“ (Revision von „nie der ganze Katalog“): nur angemeldet, nicht während einer laufenden Einheit, ohne Hinweiszeile (`warmCatalog`).
- `?v=<prüfsumme>` im Query: Ein geändertes Bild kommt nie aus einem alten Cache; ältere Stände derselben Datei werden beim Nachladen gelöscht.
- Ohne Netz und ohne Cache: Hinweis „Bild noch nicht geladen – es braucht einmal Netz.“ in einer niedrigen Fläche statt leerer Fläche; Text und Nachweis bleiben.

## Erzeugung

`web/scripts/media.mjs` lädt die Auswahl (`web/scripts/media/selection.json`) am festen Commit, prüft Lizenzangaben und Prüfsummen, färbt um, beschneidet, rundet und schreibt `web/static/media/`, `web/src/lib/media.data.js` und `LICENSES.md`. Dateien nie von Hand ändern; ein Unit-Test prüft Prüfsummen, Vollständigkeit der Nachweise und dass keine Datei ohne Nachweis liegt.

## Teil 2: Katalog 3

94 Übungen aus `1797091200_exercise_catalog_3.js` nach derselben Regel; wger wurde nicht mehr geprüft (in Teil 1 hatten zwei Hochlader nachweislich fremde Grafiken hochgeladen, die Herkunft der übrigen ist nicht sicher belegbar). Jedes Bild wurde gegen den Hilfetext der Übung (Ausführung, Schulter-Hinweis, Fehler) geprüft, Bild für Bild.

**Ergebnis:** 89 Übungen mit Bild, 5 Lücken. 83 neue Ordner (Workout Guide 77, Everkinetic 5, Open Exercise Art 1) mit 231 Bildern, rund 3,5 MB; 6 Übungen teilen sich einen Ordner (aus Teil 1: Scott-Curls (SZ-Stange) = Bizeps-Maschine `bim`, Pull-Aparts (Band) = `pa`, Außenrotation (Band) = `ar`, Trizepsdrücken (Band) = `tr`; innerhalb von Teil 2: Rudern unter dem Tisch = Rudern unter der Stange `eg_rudern`, Seitheben (Band) = Seitheben einarmig (Kabel) `kb_seit`). Davon „genau“ 77 (3 davon mit Hinweis), „ähnlich“ 12 (Hinweis unter dem Bild).

**Ausgeschlossene Bilder einer Folge** (die übrigen bleiben):
- Fliegende (Kurzhantel): Bild 2 (Hanteln unter der Körperlinie, tiefe Brustdehnung).
- Seitheben (Kurzhantel): Bild 1 (Arme über Schulterhöhe) und Bild 2 (auf Schulterhöhe); nur die Ausgangsstellung bleibt, Hinweis „nur bis knapp unter Schulterhöhe“. Everkinetic und Open Exercise Art zeigen ebenfalls Schulterhöhe oder darüber.
- Crossover (Kabel): Bild 3 (Arme hinter der Körperlinie); seit 30. 12. 2026 eigene KI-Zeichnung.
- Seitheben einarmig (Kabel): Bild 1 (auf Schulterhöhe).
- Klimmzüge: Bild 3 (ganz ausgehängt); seit 30. 12. 2026 eigene KI-Zeichnung. Negative Klimmzüge: Bild 2 (ganz ausgehängt).
- Hollow Hold: Bild 1 (Arme über Kopf). Burpee: Bild 3 (Sprung mit Armen über Kopf). Swing (Kettlebell): Bild 1 (Glocke über Brusthöhe).
- Face Pulls (Band): Bild 1 (Hände hinter dem Kopf, starke Außenrotation; wie Face Pulls am Kabel in Teil 1).

**Verworfene Kandidaten** (Auswahl): für Crunch am Boden die Crunch-Bilder aller drei Quellen (Hände hinter dem Kopf, der Hilfetext sagt „Hände vor der Brust oder an den Schläfen“; statt dessen Crunch mit Gewichtsscheibe als „ähnlich“), für Superman alle Superman-Bilder der drei Quellen (Arme über Kopf, der Hilfetext sagt „Arme neben dem Körper“) und die Endstellung von „Reverse Snow Angel“ (Blick von oben, schräg und ohne Boden: weder Bauchlage noch Anheben erkennbar; nach der Prüfung verworfen), Rudern auf der Schrägbank von Workout Guide (zeigt eine T-Bar-Maschine; Open Exercise Art zeigt die Kurzhanteln), Crunch (Maschine) (nur knieender Kabel-Crunch), Gehen und Laufen draußen (Workout Guide zeigt ein Laufband).

**Lücken Teil 2** (Platzhalter mit dem Symbol des Musters):
- ~~Crunch (Maschine) (`ma_bauch`)~~: seit 16. 12. 2026 mit Bild (Everkinetic 0288, ähnlich; Abschnitt „Lücken geschlossen“).
- ~~Trizepsstrecken an der Tischkante (`eg_trizeps`)~~: keine Zeichnung in den Quellen; Diamant-Liegestütz und Dips sind andere Bewegungen; seit 18. 12. 2026 eigene KI-Zeichnung (Abschnitt „Eigene KI-Zeichnungen“).
- ~~Turkish Get-up (`kt_getup`)~~: keine Zeichnung in den Quellen; seit 18. 12. 2026 eigene KI-Zeichnung (ähnlich, Abschnitt „Eigene KI-Zeichnungen“).
- ~~Superman (Rückenstrecken am Boden) (`eg_superman`)~~: kein Bild zeigt Bauchlage mit Armen neben dem Körper und das Anheben von Brust und Beinen (siehe verworfene Kandidaten); seit 18. 12. 2026 eigene KI-Zeichnung (Abschnitt „Eigene KI-Zeichnungen“).
- ~~Brustdrücken (Band) (`ba_druck`)~~: nur Schrägbankdrücken mit Band (liegend, Druckrichtung schräg nach oben); der Hilfetext beschreibt Drücken im Stand auf Brusthöhe; seit 18. 12. 2026 eigene KI-Zeichnung mit Türanker (Abschnitt „Eigene KI-Zeichnungen“).

**Draußen gehen und laufen** (Cardio-Aktivitäten `gehen`, `laufen`): bewusst ohne Bild. Die Zeichnungen der Quellen zeigen ein Laufband und würden „draußen“ widersprechen; die Aktivität erscheint ohnehin nur als Titel der Cardio-Karte, nicht in der Anleitung.

| Übung | Bild | Passung |
|---|---|---|
| Bankdrücken (Langhantel) | Everkinetic „Bench Press: Barbell“, beide Bilder | genau |
| Schrägbankdrücken (Langhantel) | Everkinetic „Bench Press: Barbell (Incline)“, beide Bilder | genau |
| Enges Bankdrücken (Langhantel) | Everkinetic „Bench Press: Barbell (Close Grip)“, beide Bilder | genau |
| Kniebeuge (Langhantel) | Everkinetic „Barbell Squat“, beide Bilder | genau |
| Frontkniebeuge (Langhantel) | Everkinetic „Front Squat with Barbell“, beide Bilder | genau: Abgebildet mit Kreuzgriff (Arme vor der Brust gekreuzt). |
| Kreuzheben (Langhantel) | Workout Guide „Deadlift“, Bild 1, 3 | genau |
| Rumänisches Kreuzheben (Langhantel) | Everkinetic „Romanian Dead Lift“, beide Bilder | genau: Im Bild unten geht die Stange tiefer als nötig – bis knapp unter die Knie reicht. |
| Good Morning (Langhantel) | Everkinetic „Good Mornings: Barbell“, beide Bilder | genau |
| Rudern vorgebeugt (Langhantel) | Everkinetic „Reverse Grips Bent Over Barbell Rows“, beide Bilder | genau |
| Schulterdrücken stehend (Langhantel) | Workout Guide „Overhead Press“, Bild 1, 3 | genau |
| Bizeps-Curls (Langhantel) | Everkinetic „Biceps Curl: Barbell“, beide Bilder | genau |
| Hip Thrust (Langhantel) | Workout Guide „Hip Thrust“, Bild 1–3 | genau |
| Ausfallschritte (Langhantel) | Everkinetic „Lunges: Barbell“, beide Bilder | genau |
| Landmine-Drücken einarmig (Langhantel) | Workout Guide „Landmine Press“, Bild 1–3 | genau |
| Bizeps-Curls (SZ-Stange) | Everkinetic „EZ Bar Curl with Barbell“, beide Bilder | genau |
| Scott-Curls (SZ-Stange) | Everkinetic „Preacher Curl: Machine“, beide Bilder | genau |
| French Press liegend (SZ-Stange) | Everkinetic „Lying Triceps Press with Barbell“, beide Bilder | genau |
| Bankdrücken (Kurzhantel) | Everkinetic „Bench Press: Dumbbell“, beide Bilder | genau |
| Schrägbankdrücken (Kurzhantel) | Everkinetic „Bench Press: Dumbbell (Incline)“, beide Bilder | genau |
| Fliegende (Kurzhantel) | Workout Guide „Dumbbell Fly“, Bild 1, 3 | genau |
| Schulterdrücken sitzend (Kurzhantel) | Workout Guide „Dumbbell Seated Shoulder Press“, Bild 1, 2 | genau |
| Seitheben (Kurzhantel) | Workout Guide „Lateral Raise“, Bild 3 | genau: Nur die Ausgangsstellung: gehoben wird nur bis knapp unter Schulterhöhe. |
| Frontheben (Kurzhantel) | Everkinetic „Front Dumbbell Raise“, beide Bilder | genau |
| Reverse Fly auf der Schrägbank (Kurzhantel) | Everkinetic „Bent Over Rear Deltoid Raise With Head On Bench“, beide Bilder | genau |
| Rudern auf der Schrägbank (Kurzhantel) | Open Exercise Art „Chest Supported Row“, Bild 1 | genau |
| Hammer-Curls (Kurzhantel) | Everkinetic „Biceps Curl: Dumbbell (Hammer)“, beide Bilder | genau |
| Konzentrations-Curls (Kurzhantel) | Everkinetic „Concentration Curls with Dumbbell“, beide Bilder | genau |
| Trizeps-Kickback (Kurzhantel) | Everkinetic „Triceps Kickback with Dumbbell“, beide Bilder | genau |
| Trizepsstrecken über dem Kopf (Kurzhantel) | Everkinetic „Seated Triceps Press with Dumbbell“, beide Bilder | genau |
| Rumänisches Kreuzheben (Kurzhantel) | Workout Guide „Dumbbell Romanian Deadlift“, Bild 1, 3 | genau |
| Shrugs (Kurzhantel) | Everkinetic „Shoulder Shrugs: Dumbbell“, beide Bilder | genau |
| Farmer's Walk | Workout Guide „Farmer Carry“, Bild 1, 3 | genau |
| Bodendrücken (Kurzhantel) | Everkinetic „One Arm Barbell Floor Press“, beide Bilder | ähnlich: Abgebildet einarmig mit Langhantel statt mit zwei Kurzhanteln. |
| Crossover (Kabel) | Valo, eigene KI-Zeichnung (Rollen auf Schulterhöhe, Hände vor der Brust) | genau (seit 30. 12. 2026) |
| Seitheben einarmig (Kabel) | Workout Guide „Cable Lateral Raise“, Bild 3, 2 | ähnlich: Abgebildet beidarmig; einarmig genauso, nur bis knapp unter Schulterhöhe. |
| Latzug mit gestreckten Armen (Kabel) | Everkinetic „Straight Arm Push Down“, beide Bilder | genau |
| Crunch kniend (Kabel) | Valo, eigene KI-Zeichnung (aufrecht kniend, eingerollt) | genau (seit 30. 12. 2026) |
| Gesäß-Kickback (Kabel) | Everkinetic „One Legged Cable Kickback“, beide Bilder | genau |
| Butterfly (Maschine) | Workout Guide „Pec Deck“, Bild 1–3 | genau |
| Schulterpresse (Maschine) | Workout Guide „Machine Shoulder Press“, Bild 1, 3 | genau |
| Hackenschmidt-Kniebeuge (Maschine) | Workout Guide „Hack Squat“, Bild 1–3 | genau |
| Beinbeuger liegend (Maschine) | Everkinetic „Lying Leg Curl Machine“, beide Bilder | genau |
| Abduktion (Maschine) | Workout Guide „Hip Abduction Machine“, Bild 1, 2 | genau |
| Wadenheben stehend (Maschine) | Everkinetic „Standing Calf Raises using Machine“, beide Bilder | genau |
| Wadenheben sitzend (Maschine) | Everkinetic „Seated Calf Raise using Machine“, beide Bilder | genau |
| Kniebeuge (Multipresse) | Everkinetic „Squats: Smith Machine“, beide Bilder | genau |
| Bankdrücken (Multipresse) | Everkinetic „Bench Press: Smith Machine“, beide Bilder | genau |
| Dips (Maschine) | Everkinetic „Triceps Dips: Machine“, beide Bilder | genau |
| Crunch (Maschine) | Everkinetic „Seated Ab Crunch with Cable“, beide Bilder (seit 16. 12. 2026) | ähnlich: Abgebildet sitzend am Kabelzug statt an der Bauchmaschine. |
| Dips (Barren) | Everkinetic „Triceps Dips: Body Weight“, beide Bilder | genau |
| Dips an Bank oder Stuhl | Workout Guide „Chair Dip“, Bild 2, 3 | ähnlich: Abgebildet mit gestreckten Beinen; mit angewinkelten Beinen ist es leichter. |
| Klimmzüge | Valo, eigene KI-Zeichnung (Arme gestreckt, Kinn über der Stange) | genau (seit 30. 12. 2026) |
| Liegestütz | Everkinetic „Push Up: Body Weight“, beide Bilder | genau |
| Rudern unter der Stange | Everkinetic „Body Row“, beide Bilder | genau |
| Beinheben hängend | Workout Guide „Hanging Knee Raise“, Bild 1, 3 | genau |
| Crunch am Boden | Workout Guide „Weighted Crunch“, Bild 1, 2 | ähnlich: Abgebildet mit Gewichtsscheibe; ohne Gewicht die Hände vor der Brust oder an den Schläfen. |
| Seitstütz | Everkinetic „Side Plank“, beide Bilder | genau |
| Russian Twist | Workout Guide „Russian Twist“, Bild 1–3 | genau |
| Ausfallschritte vorwärts | Workout Guide „Forward Lunge“, Bild 1–3 | genau |
| Bulgarian Split Squat | Workout Guide „Bulgarian Split Squat“, Bild 1, 2 | genau |
| Step-ups | Everkinetic „Step Ups: Dumbbell“, beide Bilder | genau |
| Wadenheben einbeinig | Workout Guide „Single-Leg Calf Raise“, Bild 2, 3 | ähnlich: Abgebildet am Boden; auf einer Stufe sinkt die Ferse tiefer. |
| Kniebeuge (Eigengewicht) | Workout Guide „Bodyweight Squat“, Bild 1–3 | genau |
| Ausfallschritte rückwärts | Everkinetic „Lunges: Dumbbell (Rear)“, beide Bilder | genau |
| Seitliche Ausfallschritte | Workout Guide „Lateral Lunge“, Bild 1–3 | genau |
| Wandsitzen | Workout Guide „Wall Sit“, Bild 1, 3 | genau |
| Hüftheben einbeinig | Workout Guide „Single-Leg Glute Bridge“, Bild 1–3 | genau |
| Kreuzheben einbeinig | Workout Guide „Single-Leg Romanian Deadlift“, Bild 1, 2 | genau |
| Nordic Curl | Workout Guide „Nordic Hamstring Curl“, Bild 1, 3 | genau |
| Liegestütz auf den Knien | Workout Guide „Knee Push-up“, Bild 1–3 | genau |
| Liegestütz mit erhöhten Füßen | Workout Guide „Decline Push-up“, Bild 1–3 | genau |
| Pike Push-up | Workout Guide „Pike Push-up“, Bild 2, 3 | genau |
| Trizepsstrecken an der Tischkante | Valo, eigene KI-Zeichnung (gestreckt, Kopf unter der Kante) | genau (seit 18. 12. 2026) |
| Rudern unter dem Tisch | Everkinetic „Body Row“, beide Bilder | ähnlich: Abgebildet an einer Stange; unter dem Tisch greifst du die Tischkante. |
| Negative Klimmzüge | Workout Guide „Negative Pull-up“, Bild 3, 1 | genau |
| Superman (Rückenstrecken am Boden) | Valo, eigene KI-Zeichnung (Ausgangs- und Endstellung) | genau (seit 18. 12. 2026) |
| Hollow Hold | Workout Guide „Hollow Body Hold“, Bild 2, 3 | genau |
| Fahrrad-Crunch | Everkinetic „Air Bike“, beide Bilder | ähnlich: Abgebildet mit verschränkten Händen hinter dem Kopf; besser die Hände an die Schläfen legen. |
| Mountain Climber | Workout Guide „Mountain Climber“, Bild 2, 3 | genau |
| Burpee | Workout Guide „Burpee“, Bild 2, 1 | genau |
| Hampelmann | Workout Guide „Jumping Jack“, Bild 3, 1 | genau |
| Swing (Kettlebell) | Workout Guide „Kettlebell Swing“, Bild 3, 2 | genau |
| Turkish Get-up (Kettlebell) | Valo, eigene KI-Zeichnung (Liegen, Stehen) | ähnlich (seit 18. 12. 2026): Zeigt nur Anfang und Ende; dazwischen über den Ellbogen zum Sitzen, Bein durchfädeln, Kniestand. |
| Außenrotation (Band) | Ordner ar (Open Exercise Art) | ähnlich: Abgebildet mit Kurzhantel statt mit Band. |
| Pull-Aparts (Band) | Workout Guide „Band Pull-Apart“, Bild 1, 3 | genau |
| Face Pulls (Band) | Workout Guide „Banded Face Pull“, Bild 3, 2 | genau |
| Rudern (Band) | Workout Guide „Banded Row“, Bild 1, 2 | genau |
| Brustdrücken (Band) | Valo, eigene KI-Zeichnung (Band am Türanker, Griffe neben der Brust, nach vorn gedrückt) | genau (seit 18. 12. 2026; der Hilfetext nennt „hinter dem Rücken geführt oder auf Brusthöhe befestigt“, an der Tür nur mit Türanker an einer geschlossenen Tür, die abgeschlossen ist oder zur anderen Seite aufgeht; das steht im Gerätetext desselben Sheets, das Bild zeigt eine geschlossene Tür) |
| Seitheben (Band) | Ordner kb_seit (Workout Guide) | ähnlich: Abgebildet am Kabelzug; mit dem Band unter den Füßen genauso, nur bis knapp unter Schulterhöhe. |
| Latzug (Band) | Workout Guide „Banded Lat Pulldown“, Bild 1, 3 | ähnlich: Abgebildet sitzend statt kniend. |
| Pallof Press (Band) | Workout Guide „Banded Pallof Press“, Bild 1, 3 | genau |
| Bizeps-Curls (Band) | Everkinetic „Quick Alternating Biceps Curls with Band“, beide Bilder | genau |
| Trizepsdrücken (Band) | Everkinetic „Triceps Pushdown: Cable (Rope)“, beide Bilder | ähnlich: Abgebildet am Kabelzug mit Seil statt mit Band. |
| Monster Walk (Band) | Workout Guide „Banded Lateral Walk“, Bild 1–3 | genau |

## Cardio-Bilder (Ergänzung 5. 12. 2026)

Wunsch: bei den Cardio-Übungen Icons bzw. Vorschaubilder. Kein eigenes Konzept; entschieden nach Empfehlung (der Nutzer hat offene Fragen an die Empfehlung übergeben).

**Stand seit der ruhigen Einheit (18. 12. 2026):** Das Vorschaubild steht links am Titel jedes Schritts, bei Kraft- und Dehnübungen das Bild der Übung, bei Ausdauer das erste Bild des Geräts (`ActivityThumb`); Antippen öffnet die Anleitung (Name „Anleitung: <Übung>“, vorher „Hilfe zu …“ bzw. „Bild zu …“). Am Vorschaubild in der Einheit, im Katalog und im Picker steht kein Kurz-Nachweis, er steht unter dem großen Bild im Sheet einen Tipp entfernt (von Lukas bestätigt, Protokoll `2026-12-18-ruhige-einheit.md`). Die folgenden Punkte beschreiben den Stand vom 5. 12. 2026; wo sie „Übungshilfe“ oder „Hilfe-Knopf“ sagen, ist heute die Anleitung gemeint.

- **Vorschaubild auf der Timer-Karte:** erstes Bild der Folge des gewählten Geräts, 56 × 56 px rechts neben dem Titel an der Stelle des Hilfe-Knopfs, inline in der Textfarbe auf `--muted` wie in der Übungshilfe. Kopfzeile wird nur um rund 12 px höher, Timer-Ring, Start und Dauer bleiben, wo sie waren (Ebene 1). Kein Gerät gewählt: wie bisher nur der Hilfe-Knopf.
- **Antippen öffnet die Übungshilfe** mit dem gewählten Gerät vorausgewählt („Gerät im Bild“): großes Bild, Bildfolge und Nachweis. Damit ist der Nachweis einen Tipp vom Bild entfernt (CC BY-SA 4.0, 3(a)(2) „in any reasonable manner“) und es gibt keinen zweiten Knopf für dieselbe Hilfe (keine Dublette). Der Name des Knopfs beginnt wie bisher mit „Hilfe zu <Übung>“ und nennt danach das Bild.
- **Ohne Netz bzw. bis das Bild da ist:** in der Fläche das Piktogramm der Aktivität (wie der Platzhalter der Übungshilfe), der Hinweis „Bild noch nicht geladen – es braucht einmal Netz.“ steht im Namen der Fläche und groß in der Übungshilfe; kein Status-Text auf der Karte (Leitlinie: kein Status ohne Handlungsbedarf). Wieder online lädt das Bild nach. Laden wie bisher beim ersten Ansehen in den Cache `media`, nichts vorab.
- **Aktivitäten ohne Bild** (Gehen/Laufen draußen; Workout Guide zeigt Gehen und Laufen nur auf dem Laufband): Piktogramm in derselben Fläche. Bei Blöcken mit Draußen-Vorgabe nicht antippbar (die Übungshilfe von Aufwärmen/Zone 2 beschreibt Studiogeräte; dort gab es schon bisher keinen Hilfe-Knopf). Wird draußen in einem Studio-Block gewählt (oder steht dort der Altwert `gemischt`), bleibt das Piktogramm der Hilfe-Knopf und öffnet die Übungshilfe ohne vorausgewähltes Gerät – vorher war die Hilfe dort immer erreichbar, sie darf durch die Wahl nicht verschwinden (Prüfung nach dem Bau).
- **Als Knopf erkennbar:** Die antippbare Fläche trägt einen Rahmen in `--control-border` (≥ 3 : 1 wie jedes Bedienelement) und unten rechts das Info-Symbol des bisherigen Hilfe-Knopfs (`--icon` auf `--card`); die nicht antippbare Fläche hat beides nicht. So findet, wer den Info-Knopf kennt, Hilfe und Nachweis weiter an derselben Stelle.
- **Piktogramme in der Aktivitätswahl** (Timer-Karte, Abschluss, Cardio-Block-Sheet im Routineneditor, vor dem Auswahlfeld beim Bearbeiten/Nachtragen): eigene Zeichnungen im Stil von Lucide (24er-Raster, 2 px, `currentColor`), weil Lucide 1.74.0 weder Laufband, Crosstrainer, Rudergerät, Treppensteiger noch eine laufende Figur hat; Rad über Lucide `bike`. Altwerte: „laufband“ wie Laufband gehen, „gemischt“ `heart-pulse`, „Keine Vorgabe (zuletzt gewählt)“ `rotate-ccw`. Die Strichzeichnungen selbst taugen dafür nicht: bei 20 px nicht lesbar, und die Wahl muss offline sofort stehen. Lizenz: eigene Zeichnung ohne fremde Vorlage, Vermerk in `activityIcons.js` und auf der Seite „Bildnachweise“ (Abschnitt „Piktogramme“).
- **Bearbeiten/Nachtragen** behält das native Auswahlfeld (kompakt, Bedienung über das System); das Piktogramm der gewählten Aktivität steht davor, das Feld hat dafür eine eigene Zeile (lange Namen passten bei 360 px schon vorher nicht ganz).
- Piktogramme sind dekorativ (`aria-hidden`), der Name der Aktivität bleibt der Name des Knopfs; Alt-Texte deutsch.

## Lücken geschlossen (16. 12. 2026)

Zweite Suche in den drei Quellen nach Bildern für die 11 Lücken (Kandidaten mit Prüfhinweis, Auswahl durch den Nutzer: alle vier vorgeschlagenen einbauen). Jedes Bild gegen Hilfetext, Schulter-Hinweis und Fehlerliste geprüft.

| Übung | Bild | Passung |
|---|---|---|
| Brustpresse Maschine, neutraler Griff (`br`) | Open Exercise Art „Machine Chest Press“, Einzelbild (byte-genau, Prüfsumme in der Auswahl) | genau: senkrechte Griffe auf Brusthöhe, Hände etwa auf der Körperlinie; die Ellbogen stehen eher 60° als 45° ab, bleiben aber deutlich unter Schulterhöhe. |
| Rückenstrecker-Maschine (`rsm`) | Open Exercise Art „Back Extension“, Einzelbild | ähnlich: Abgebildet an der Rückenstrecker-Bank (45°) statt an der sitzenden Maschine. Arme vor der Brust verschränkt (Schulter-Hinweis), Endstellung ohne Hohlkreuz. |
| Beinbeuger-Dehnung im Sitzen (`dh_bb`) | Workout Guide „Seated Forward Fold“, nur Bild 3 | ähnlich: Abgebildet mit beiden Beinen gestreckt; das Bild zeigt nur den aufrechten Sitz vor dem Neigen. Bild 1–2 weggelassen (runder Rücken, Hände ziehen an den Füßen). |
| Crunch (Maschine) (`ma_bauch`) | Everkinetic „Seated Ab Crunch with Cable“, beide Bilder | ähnlich: Abgebildet sitzend am Kabelzug statt an der Bauchmaschine. Die Hände halten nur, der Rumpf rollt ein. |

Weiter ohne Bild (7): Brustpresse am Kabelturm (`bpk`), Gesäß-Dehnung in Rückenlage (`dh_ge`), Reverse Fly an der Maschine (`rf`, alle Zeichnungen mit Griffen auf Schulterhöhe), Trizepsstrecken an der Tischkante (`eg_trizeps`), Superman (`eg_superman`), Turkish Get-up (`kt_getup`), Brustdrücken (Band) (`ba_druck`). Nachtrag: `rf` seit 18. 12. 2026 aus Everkinetic (Commons-Suche), `bpk`, `eg_superman`, `kt_getup`, `eg_trizeps`, `ba_druck` und `dh_ge` (ähnlich, ein Bild von oben) seit 18. 12. 2026 mit eigenen KI-Zeichnungen (Abschnitt „Eigene KI-Zeichnungen“).


**Nachtrag 18. 12. 2026 (Wikimedia Commons):** Lukas wählte Commons als weitere Quelle. Die Strichzeichnungen dort (Kategorie „Weight training diagrams“, hochgeladen von „Darth Edaz“) sind Kopien von Everkinetic, also nichts Neues. Reverse Fly an der Maschine (`rf`) zeigt jetzt Everkinetic 0032 (vorgebeugt, Kopf auf der Schrägbank, Kurzhanteln) als „ähnlich“ mit Hinweis „Abgebildet vorgebeugt mit Kurzhanteln statt an der Maschine.“; die Endstellung hält die Arme auf Höhe des Rückens. Das Bild liegt schon im Ordner `kh_revfly`, `rf` teilt ihn. Lukas' Wahl aus drei Kandidaten (0032, 0023 liegend; 0035 Kabel schied aus, Arme auf Schulterhöhe). Für die übrigen 6 Lücken fand sich nichts Passendes (Superman nur mit Armen über dem Kopf).
## Einheitliche Strichstärke (18. 12. 2026)

Lukas fiel auf, dass in vielen Folgen ein Bild mit deutlich dickeren Linien gezeichnet ist. Ursache: Bei Workout Guide ist Bild 1 oft nach Everkinetic nachgezeichnet (dünn), die übrigen Bilder zeichnete Bryl Lim selbst, oft mit dickerem Strich. Gemessen wurde je Bild die mittlere Strichstärke (doppelte Zahl der Linienpixel durch die Zahl ihrer Randpixel, gerendert in Chromium auf 400 × 400 px; Näherung); 84 von 116 Folgen mit mehr als einem Bild lagen bei einem Verhältnis von 1,3 oder mehr zwischen dickstem und dünnstem Bild. Ein Ausgleich per Filter (`feMorphology`) zerstörte feine Linien und wurde verworfen.

**Entscheidung Lukas (18. 12. 2026): „Einheitliche Bilder nehmen“.** Umsetzung über die Auswahl, Dateien neu erzeugt mit `media.mjs`; je Ordner steht die Wahl in `selection.json`, für Katalog 3 auch in der Tabelle oben:
- 43 Folgen zeigen jetzt das Everkinetic-Original (Ausgangs- und Endstellung, ein Strich). Hyperextension seit dem Wechsel „ähnlich“: die Endstellung zeigt die Hände am Kopf (war schon im früheren Bild 1 so), Hinweis „Arme vor der Brust verschränken“.
- 32 Folgen ohne Everkinetic-Vorlage verlieren das abweichende Bild. Wo das gleich dicke Paar die Bewegung nicht mehr zeigt (Schulterdrücken Langhantel und Kurzhantel, Pallof Press (Band), Latzug (Band), Liegestütz erhöht, Pike Push-up), bleibt das Paar mit Bewegung, auch wenn es etwas über 1,3 liegt. Rumänisches Kreuzheben (Langhantel): Hinweis „Im Bild unten …“ statt „Im letzten Bild …“, weil Everkinetic mit der unteren Stellung beginnt.
- Bewusst **nicht** umgestellt: Latzug eng, Klimmzüge und Crossover (Kabel) – die Everkinetic-Ausgangsstellung zeigt genau die hier ausgeschlossenen Stellungen (ganz ausgehängt, Arme hinter der Körperlinie); Crunch kniend (Kabel) – Everkinetic zeigt nur den Crunch im Sitzen. Alle vier haben seit 30. 12. 2026 eigene KI-Zeichnungen (nächster Abschnitt). Kreuzheben (Langhantel): Everkinetic 0099 hat eine unerwartete Farbe (die Erzeugung bricht dort bewusst ab), deshalb Workout Guide Bild 1 und 3. Hüftheben, Fliegende und Hackenschmidt lagen schon unter 1,3.
- Geprüft wurde jedes Bild gegen Ausführung, Schulter-Hinweis und Fehlerliste, dazu eine unabhängige Gegenprüfung.
- Ergebnis: vorher 84 Folgen ≥ 1,3, danach 16 (seit 30. 12. 2026 12). Davon die vier nicht umgestellten oben (seit 30. 12. 2026 ersetzt); fünf Folgen, die schon vorher nur zwei Bilder hatten (Face Pulls am Kabel, Face Pulls (Band), Swing, Unterstützte Klimmzüge, Seitheben einarmig (Kabel); ein Bild weniger wäre ein Standbild); vier der Paare mit Bewegung (Schulterdrücken Kurzhantel, Pallof Press (Band), Latzug (Band), Pike Push-up); Rumänisches Kreuzheben (Kurzhantel) und Rudern (Band), weil das gleich dicke Paar stark gebeugte Knie (laut Fehlerliste falsch) bzw. ein sehr blasses Bild zeigt; Rad. Einige Folgen mischen außerdem gefüllte und doppelt umrandete Linien bei ähnlicher Stärke (z. B. Cardio-Geräte); das misst die Kennzahl nicht.
- Folge: 334 → 259 Bilder, rund 5,7 → 4,2 MB (damals nur beim Ansehen geladen; seit 1. 1. 2027 lädt Start alle vorab).

## Eigene KI-Zeichnungen (18. 12. 2026)

Keine freie Quelle (Workout Guide, Everkinetic, Open Exercise Art, Wikimedia Commons) hatte Zeichnungen für die 6 Lücken. Lukas wählte KI-Zeichnungen über Higgsfield mit Nano Banana 3 (Lite-Plan; laut Bedingungen gehören die Ergebnisse dem Nutzer, gewerbliche Nutzung erlaubt, kein Wasserzeichen im Bezahlplan).

- **Erzeugung:** Je Übung Ausgangs- und Endstellung, Everkinetic-Zeichnungen als Stilvorlage (Bezugsbilder), Endstellung mit der Ausgangsstellung als erstem Bezugsbild, damit Figur, Blickwinkel und Gerät gleich bleiben. Prompts und Rohbilder: Projektdateien `bildluecken-ki-2026-12-18/` (nicht im Repo).
- **Nachbearbeitung:** Schwelle 50 %, Linien je Seite um 1 px verstärkt (gemessen: Strich zur Figurgröße 6,2–7,5 ‰ gegen 8,1–10,3 ‰ bei Everkinetic), gemeinsamer Ausschnitt je Folge mit 10 px Rand, vektorisiert mit potrace 1.16 (`-t 6 -a 1 -O 0.4`), eine Fläche in `currentColor`, Nachweis als Metadaten. Die fertigen SVGs liegen in `web/scripts/media/valo/`; `media.mjs` übernimmt sie byte-gleich (Prüfsumme in `selection.json`).
- **Geprüft** gegen Hilfetext, Schulter-Hinweis und Fehlerliste. Eingebaut (Lukas 18. 12. 2026: „Gleich die 3 guten einbauen“): Superman (Arme neben dem Körper, Brust und Beine heben ab), Brustpresse am Kabelturm (Schrittstellung, Griffe neben der Brust, dann nach vorn gedrückt), Turkish Get-up (Liegen mit Kettlebell senkrecht, Stehen mit Kettlebell über Kopf; Zwischenschritte fehlen, deshalb „ähnlich“ mit Hinweis). Zweite Runde (Lukas 18. 12. 2026: „Trizeps + Band, Gesäß nochmal“): Trizepsstrecken an der Tischkante (gestreckt; dann Ellbogen über dem Kopf, Kopf unter der Tischkante, wie Hilfetext und Schulter-Hinweis), Brustdrücken (Band) mit Türanker statt hinter dem Rücken (das Band lief in allen Versuchen vor der Brust; der Hilfetext erlaubt beides). Für den Trizeps brauchte es eine eigene Strich-Skizze der Pose als Bezugsbild; beim Band waren die Striche dünner (Linien je Seite um 2 px statt 1 px verstärkt). Gesäß-Dehnung in Rückenlage (Lukas 18. 12. 2026: „Nur Bild A, als ähnlich“): in der Seitenansicht war der Knöchel auf dem Knie nie eindeutig, deshalb von oben auf einer Matte (weicht von der Seitenansicht der übrigen Bilder ab) nach einer eigenen Strich-Skizze der Pose; nur die Ausgangsstellung (das Endbild war mehrdeutig), „ähnlich“ mit Hinweis aufs Heranziehen; Schwelle 200 statt 128 und +1 px, damit die Striche im Everkinetic-Bereich liegen (8,7 ‰).
- **Bezugsbilder je Übung** (Everkinetic, Ausgangsstellung): Superman 0077, 0103, 0070 · Brustpresse am Kabelturm 0206 · Turkish Get-up 0070, 0129, 0077 · Trizepsstrecken an der Tischkante 0077, 0086, 0206 · Brustdrücken (Band) 0206, 0129 · Gesäß-Dehnung in Rückenlage 0070 · Latzug eng, Klimmzüge, Crossover (Kabel), Crunch kniend (Kabel) je 0206, 0086.
- **Vier Folgen neu (30. 12. 2026, Lukas: „Ja, alle vier einbauen“):** Latzug eng (auch für Latzug am Kabelturm kniend, dort weiter „ähnlich“), Klimmzüge, Crossover (Kabel) und Crunch kniend (Kabel) mischten Bilder mit 1,8- bis 3,5-facher Strichstärke, und keine freie Quelle zeigte die richtige Ausführung in einem Strich. Jetzt je Ausgangs- und Endstellung in gleicher Figur und gleichem Strich (8,4–10,6 ‰ der Figurhöhe). Geprüft gegen den Hilfetext: Latzug mit V-Griff vor dem Kopf bis zur oberen Brust, oben nicht ganz gestreckt; Klimmzüge im Obergriff, Kinn über der Stange, Stange in beiden Bildern an derselben Stelle (Kopf der Endstellung von Hand angehoben); Crossover mit Rollen auf Schulterhöhe, Ellbogen nicht hinter der Körperlinie (vorher „ähnlich“, jetzt „genau“); Crunch rollt den Rumpf ein, die Hüfte bleibt. Vektorisiert mit potracer (Python-Fassung von potrace, gleiche Werte), Koordinaten auf ganze Pixel gerundet. Rohbilder und Werkzeug: Projektdateien `bildfolgen-ki-2026-12-30/`.
- **Lücken:** keine mehr (seit 18. 12. 2026). Der Platzhalter bleibt für künftige Lücken und wird über eine Test-Übung geprüft.
## Bilder auf der Karte der Einheit (ruhige Einheit, 18. 12. 2026)

Lukas wünschte die echten Bilder auch bei den Kraftübungen statt Symbolen. Umsetzung: das erste Bild der Folge (`exerciseThumb`) steht klein links am Titel der Einheit, bei Ausdauer das Bild des Geräts; die Geräte-Kacheln zeigen ihr Bild (Piktogramm, wo es keins gibt), Dehnzeilen ein kleines Bild. Gleiche Regeln wie im Sheet: nur beim Ansehen geladen, nicht vorab, ohne Netz das Piktogramm bzw. kein Bild. Lücken zeigen kein Vorschaubild.

## Nächste Schritte

- Gesäß-Dehnung: bei Gelegenheit ein eindeutiges Endbild (Oberschenkel herangezogen) nachziehen, dann „genau“.
- Neue globale Übungen bekommen ihr Bild im selben Paket (Unit-Test: jede globale Übung hat ein Bild oder ist als Lücke eingetragen).
