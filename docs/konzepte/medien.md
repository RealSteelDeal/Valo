# Übungsmedien (Stand 4. 12. 2026)

> Planungsstand und Begründung; maßgeblich sind Code und `CLAUDE.md`. Teil 1 (bisherige 38 Übungen und die Cardio-Geräte) und Teil 2 (die 94 Übungen aus Katalog 3) sind umgesetzt, siehe [`docs/protokoll/2026-12-04-medien-1.md`](../protokoll/2026-12-04-medien-1.md) und [`docs/protokoll/2026-12-04-medien-2.md`](../protokoll/2026-12-04-medien-2.md); die Ergänzung „Cardio-Bilder“ (unten) ebenfalls, siehe [`docs/protokoll/2026-12-05-cardio-bilder.md`](../protokoll/2026-12-05-cardio-bilder.md).

## Ziel

Jede Übung zeigt in der Übungshilfe (Hilfe-Sheet in der Einheit, Detailansicht im Picker, Katalog unter „Eigene Übungen“) ein ruhiges Bild der Ausführung: Strichzeichnung, hell und dunkel lesbar, offline nutzbar, ohne Anfragen an fremde Server. Bilder ergänzen die Ausführungstexte, sie ersetzen sie nicht.

**Abgrenzung (18. 12. 2026):** Seit der Festlegung „Stockfotos von echten Menschen beim Training, wo genug Platz ist“ (Konzept [`fotos.md`](fotos.md)) zeigt die App an Anmelden, Willkommen, Heute-Karte, Routinen und leerem Verlauf Fotos von Menschen (Unsplash-Lizenz). Für die Übungshilfe gilt weiter dieses Konzept: Strichzeichnungen, keine Fotos oder Videos realer Personen, weil ein Bild dort die Ausführung zeigen muss.

## Auswahlregel

1. **Workout Guide** (Strichzeichnungen, meist drei Bilder je Übung) zuerst.
2. Fehlt dort eine genaue Entsprechung oder ist das Bild fachlich falsch bzw. widerspricht dem Schulter-Hinweis der Übung: **Everkinetic**, dann **Open Exercise Art**, dann **wger** (nur Medien mit Lizenz und Autor; ab Teil 2 nicht mehr, siehe dort).
3. Gibt es nirgends eine genaue Entsprechung, gilt das beste ähnliche Bild in derselben Reihenfolge, mit einem Hinweis unter dem Bild, was abweicht („ähnlich“).
4. Einzelne Bilder einer Folge, die dem Hinweis der Übung widersprechen (z. B. Stange hinter dem Kopf, ausgehängt, Arm über Kopf, starke Außenrotation am Ende), fallen weg; die übrigen bleiben.
5. Passt kein Bild, bleibt die Übung eine **Lücke**: neutraler Platzhalter mit dem Symbol ihres Bewegungsmusters (Lucide), keine eigenen Zeichnungen.

Alle Kandidaten wurden frisch von der Quelle geladen, selbst gerendert und sichtgeprüft; eine Gegenprüfung hat vier Kandidaten wieder verworfen (zwei Hochlader bei wger hatten nachweislich fremde Grafiken mit Wasserzeichen hochgeladen, zwei Bilder zeigten die Arme auf bzw. über Schulterhöhe).

**Ergebnis Teil 1:** 38 bisherige Übungen und 6 Cardio-Geräte. Workout Guide 35 Einträge, Everkinetic 2, Open Exercise Art 1, wger 0; ohne Bild 6 (Brustpresse Maschine, Brustpresse am Kabelturm, Rückenstrecker-Maschine, Beinbeuger-Dehnung im Sitzen, Gesäß-Dehnung in Rückenlage, Reverse Fly an der Maschine). Gleiche Bilder liegen nur einmal ab (Aufwärmen = Crosstrainer, Latzug am Kabelturm = Latzug eng). Insgesamt 36 Ordner mit 98 Bildern, rund 1,9 MB.

**Ergebnis Teil 2:** siehe Abschnitt „Teil 2: Katalog 3“. Zusammen 132 globale Übungen und 6 Cardio-Geräte in 119 Ordnern mit 329 Bildern (rund 5,5 MB), 11 Lücken. Seit der Lückensuche vom 16. 12. 2026 (Abschnitt „Lücken geschlossen“) 123 Ordner mit 334 Bildern (rund 5,7 MB), 7 Lücken.

## Quellen und Lizenzlage

| Quelle | Urheber | Lizenz | Besonderheit |
|---|---|---|---|
| Workout Guide (`bryllim/workout-guide`) | Bryl Lim | CC BY-SA 4.0 | Bei 51 Ordnern (12 aus Teil 1, 39 aus Teil 2) ist Bild 1 laut Manifest „nach Everkinetic“ entstanden („Rasterized on a transparent 512 × 512 canvas, recolored for monochrome display, and vector-traced.“) – Vorlage und dieser Änderungsvermerk werden mitgenannt. |
| Everkinetic (`everkinetic/data`) | Greg Priday | CC BY-SA 3.0 bzw. 4.0 | Repository nennt 4.0, opentraining und wger führen dieselben Bilder als 3.0. Bearbeitungen von 3.0-Material dürfen unter 4.0 stehen (3.0 § 4(b), „later version“); wir nennen beide. |
| Open Exercise Art (`AlexMollard/Open-Exercise-Art`) | Alex Mollard | CC BY-SA 4.0 | KI-generiert und laut Quelle einzeln geprüft; Everkinetic und Workout Guide dienten als Referenz (PROVENANCE). Datei bleibt byte-genau. |

Je Quelle ist ein fester Commit festgehalten; alle Links im Nachweis zeigen auf diesen Commit, nicht auf einen Zweig.

**Weitergabe:** Alle Bilder stehen in der App unter CC BY-SA 4.0. Die App selbst steht nicht unter dieser Lizenz (Sammlung, kein Bearbeitungsverhältnis zum Code).

**Nachweis (CC BY-SA 4.0, 3(a)(1)):** Urheber, Titel, Link zur Quelle, Lizenz mit Link, Hinweis auf Änderungen. Umgesetzt dreifach:
- kurz unter jedem Bild („Bild: Bryl Lim (Workout Guide), nach Everkinetic (Greg Priday) · CC BY-SA 4.0 · Farben geändert“) darunter aufklappbar „Bildnachweis“ mit dem Nachweis des Bilds (ohne Seitenwechsel, das Bild steht nur in Sheets),
- vollständig auf der Seite „Bildnachweise“ (Einstellungen → Über die App), je Bild mit Anker, alphabetisch mit Sprungliste A–Z, der Änderungsvermerk einmal je Quelle; eine solche Sammelseite ist nach 3(a)(2) zulässig („in any reasonable manner“),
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
- **Bildfolge spielt von selbst** (Nutzerentscheidung 16. 12. 2026, L-E36; ersetzt „von Hand, kein automatisches Abspielen“): Die Bilder einer Folge wechseln im Sheet jede Sekunde (`FRAME_MS`), erst wenn alle Bilder der Folge geladen sind, und nur solange das Sheet sichtbar ist. Grund: Zwei bis drei stehende Bilder zeigen die Bewegung schlechter als ein kurzer Wechsel; Lukas hat das ausdrücklich so gewünscht. Ein Tipp aufs Bild, auf eine Ziffer oder aufs Aufklappen des Nachweises hält an; der Knopf „Anhalten“/„Abspielen“ neben den Ziffern „1 · 2 · 3“ ist der Pause-Weg nach WCAG 2.2.2. Bei `prefers-reduced-motion` steht die Folge still und startet nur über „Abspielen“. Die Dateien bleiben unverändert (kein Zusammenfügen, kein GIF), nichts wird vorab gecacht; das Vorladen gilt nur den Bildern der gerade geöffneten Übung. Der Kurz-Nachweis unter der Folge nennt alle Urheber der Folge.
- **Bildnachweise:** In der Hilfe außerhalb der Einheit führt „Alle Bildnachweise“ direkt zum Eintrag der Übung (`/einstellungen/bildnachweise#m-<ordner>`); in der Einheit steht nur der Weg als Text, damit kein Tipp die Einheit verlässt (L-E35).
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

## Teil 2: Katalog 3

94 Übungen aus `1797091200_exercise_catalog_3.js` nach derselben Regel; wger wurde nicht mehr geprüft (in Teil 1 hatten zwei Hochlader nachweislich fremde Grafiken hochgeladen, die Herkunft der übrigen ist nicht sicher belegbar). Jedes Bild wurde gegen den Hilfetext der Übung (Ausführung, Schulter-Hinweis, Fehler) geprüft, Bild für Bild.

**Ergebnis:** 89 Übungen mit Bild, 5 Lücken. 83 neue Ordner (Workout Guide 77, Everkinetic 5, Open Exercise Art 1) mit 231 Bildern, rund 3,5 MB; 6 Übungen teilen sich einen Ordner (aus Teil 1: Scott-Curls (SZ-Stange) = Bizeps-Maschine `bim`, Pull-Aparts (Band) = `pa`, Außenrotation (Band) = `ar`, Trizepsdrücken (Band) = `tr`; innerhalb von Teil 2: Rudern unter dem Tisch = Rudern unter der Stange `eg_rudern`, Seitheben (Band) = Seitheben einarmig (Kabel) `kb_seit`). Davon „genau“ 77 (3 davon mit Hinweis), „ähnlich“ 12 (Hinweis unter dem Bild).

**Ausgeschlossene Bilder einer Folge** (die übrigen bleiben):
- Fliegende (Kurzhantel): Bild 2 (Hanteln unter der Körperlinie, tiefe Brustdehnung).
- Seitheben (Kurzhantel): Bild 1 (Arme über Schulterhöhe) und Bild 2 (auf Schulterhöhe); nur die Ausgangsstellung bleibt, Hinweis „nur bis knapp unter Schulterhöhe“. Everkinetic und Open Exercise Art zeigen ebenfalls Schulterhöhe oder darüber.
- Crossover (Kabel): Bild 3 (Arme hinter der Körperlinie).
- Seitheben einarmig (Kabel): Bild 1 (auf Schulterhöhe).
- Klimmzüge: Bild 3 (ganz ausgehängt). Negative Klimmzüge: Bild 2 (ganz ausgehängt).
- Hollow Hold: Bild 1 (Arme über Kopf). Burpee: Bild 3 (Sprung mit Armen über Kopf). Swing (Kettlebell): Bild 1 (Glocke über Brusthöhe).
- Face Pulls (Band): Bild 1 (Hände hinter dem Kopf, starke Außenrotation; wie Face Pulls am Kabel in Teil 1).

**Verworfene Kandidaten** (Auswahl): für Crunch am Boden die Crunch-Bilder aller drei Quellen (Hände hinter dem Kopf, der Hilfetext sagt „Hände vor der Brust oder an den Schläfen“; statt dessen Crunch mit Gewichtsscheibe als „ähnlich“), für Superman alle Superman-Bilder der drei Quellen (Arme über Kopf, der Hilfetext sagt „Arme neben dem Körper“) und die Endstellung von „Reverse Snow Angel“ (Blick von oben, schräg und ohne Boden: weder Bauchlage noch Anheben erkennbar; nach der Prüfung verworfen), Rudern auf der Schrägbank von Workout Guide (zeigt eine T-Bar-Maschine; Open Exercise Art zeigt die Kurzhanteln), Crunch (Maschine) (nur knieender Kabel-Crunch), Gehen und Laufen draußen (Workout Guide zeigt ein Laufband).

**Lücken Teil 2** (Platzhalter mit dem Symbol des Musters):
- ~~Crunch (Maschine) (`ma_bauch`)~~: seit 16. 12. 2026 mit Bild (Everkinetic 0288, ähnlich; Abschnitt „Lücken geschlossen“).
- Trizepsstrecken an der Tischkante (`eg_trizeps`): keine Zeichnung in den Quellen; Diamant-Liegestütz und Dips sind andere Bewegungen.
- Turkish Get-up (`kt_getup`): keine Zeichnung in den Quellen.
- Superman (Rückenstrecken am Boden) (`eg_superman`): kein Bild zeigt Bauchlage mit Armen neben dem Körper und das Anheben von Brust und Beinen (siehe verworfene Kandidaten).
- Brustdrücken (Band) (`ba_druck`): nur Schrägbankdrücken mit Band (liegend, Druckrichtung schräg nach oben); der Hilfetext beschreibt Drücken im Stand auf Brusthöhe.

**Draußen gehen und laufen** (Cardio-Aktivitäten `gehen`, `laufen`): bewusst ohne Bild. Die Zeichnungen der Quellen zeigen ein Laufband und würden „draußen“ widersprechen; die Aktivität erscheint ohnehin nur als Titel der Cardio-Karte, nicht in der Übungshilfe.

| Übung | Bild | Passung |
|---|---|---|
| Bankdrücken (Langhantel) | Workout Guide „Bench Press“, Bild 1–3 | genau |
| Schrägbankdrücken (Langhantel) | Workout Guide „Incline Bench Press“, Bild 1–3 | genau |
| Enges Bankdrücken (Langhantel) | Workout Guide „Close-Grip Bench Press“, Bild 1–3 | genau |
| Kniebeuge (Langhantel) | Workout Guide „Squat“, Bild 1–3 | genau |
| Frontkniebeuge (Langhantel) | Workout Guide „Front Squat“, Bild 1–3 | genau: Abgebildet mit Kreuzgriff (Arme vor der Brust gekreuzt). |
| Kreuzheben (Langhantel) | Workout Guide „Deadlift“, Bild 1–3 | genau |
| Rumänisches Kreuzheben (Langhantel) | Workout Guide „Romanian Deadlift“, Bild 1–3 | genau: Im letzten Bild geht die Stange tiefer als nötig – bis knapp unter die Knie reicht. |
| Good Morning (Langhantel) | Workout Guide „Good Morning“, Bild 1–3 | genau |
| Rudern vorgebeugt (Langhantel) | Workout Guide „Barbell Row“, Bild 1–3 | genau |
| Schulterdrücken stehend (Langhantel) | Workout Guide „Overhead Press“, Bild 1–3 | genau |
| Bizeps-Curls (Langhantel) | Everkinetic „Biceps Curl: Barbell“, beide Bilder | genau |
| Hip Thrust (Langhantel) | Workout Guide „Hip Thrust“, Bild 1–3 | genau |
| Ausfallschritte (Langhantel) | Everkinetic „Lunges: Barbell“, beide Bilder | genau |
| Landmine-Drücken einarmig (Langhantel) | Workout Guide „Landmine Press“, Bild 1–3 | genau |
| Bizeps-Curls (SZ-Stange) | Workout Guide „EZ-Bar Curl“, Bild 1–3 | genau |
| Scott-Curls (SZ-Stange) | Ordner bim (Workout Guide) | genau |
| French Press liegend (SZ-Stange) | Workout Guide „Skull Crusher“, Bild 1–3 | genau |
| Bankdrücken (Kurzhantel) | Workout Guide „Dumbbell Bench Press“, Bild 1–3 | genau |
| Schrägbankdrücken (Kurzhantel) | Workout Guide „Incline Dumbbell Press“, Bild 1–3 | genau |
| Fliegende (Kurzhantel) | Workout Guide „Dumbbell Fly“, Bild 1, 3 | genau |
| Schulterdrücken sitzend (Kurzhantel) | Workout Guide „Dumbbell Seated Shoulder Press“, Bild 1–3 | genau |
| Seitheben (Kurzhantel) | Workout Guide „Lateral Raise“, Bild 3 | genau: Nur die Ausgangsstellung: gehoben wird nur bis knapp unter Schulterhöhe. |
| Frontheben (Kurzhantel) | Workout Guide „Front Raise“, Bild 1–3 | genau |
| Reverse Fly auf der Schrägbank (Kurzhantel) | Everkinetic „Bent Over Rear Deltoid Raise With Head On Bench“, beide Bilder | genau |
| Rudern auf der Schrägbank (Kurzhantel) | Open Exercise Art „Chest Supported Row“, Bild 1 | genau |
| Hammer-Curls (Kurzhantel) | Workout Guide „Hammer Curl“, Bild 1–3 | genau |
| Konzentrations-Curls (Kurzhantel) | Workout Guide „Concentration Curl“, Bild 1–3 | genau |
| Trizeps-Kickback (Kurzhantel) | Workout Guide „Tricep Kickback“, Bild 1–3 | genau |
| Trizepsstrecken über dem Kopf (Kurzhantel) | Workout Guide „Dumbbell Overhead Tricep Extension“, Bild 1–3 | genau |
| Rumänisches Kreuzheben (Kurzhantel) | Workout Guide „Dumbbell Romanian Deadlift“, Bild 1–3 | genau |
| Shrugs (Kurzhantel) | Workout Guide „Dumbbell Shrug“, Bild 1–3 | genau |
| Farmer's Walk | Workout Guide „Farmer Carry“, Bild 1–3 | genau |
| Bodendrücken (Kurzhantel) | Everkinetic „One Arm Barbell Floor Press“, beide Bilder | ähnlich: Abgebildet einarmig mit Langhantel statt mit zwei Kurzhanteln. |
| Crossover (Kabel) | Workout Guide „Cable Fly“, Bild 1, 2 | ähnlich: Abgebildet mit den Rollen oben statt auf Schulterhöhe. |
| Seitheben einarmig (Kabel) | Workout Guide „Cable Lateral Raise“, Bild 3, 2 | ähnlich: Abgebildet beidarmig; einarmig genauso, nur bis knapp unter Schulterhöhe. |
| Latzug mit gestreckten Armen (Kabel) | Workout Guide „Straight-Arm Pulldown“, Bild 1–3 | genau |
| Crunch kniend (Kabel) | Workout Guide „Cable Crunch“, Bild 1–3 | genau |
| Gesäß-Kickback (Kabel) | Workout Guide „Cable Kickback“, Bild 1–3 | genau |
| Butterfly (Maschine) | Workout Guide „Pec Deck“, Bild 1–3 | genau |
| Schulterpresse (Maschine) | Workout Guide „Machine Shoulder Press“, Bild 1–3 | genau |
| Hackenschmidt-Kniebeuge (Maschine) | Workout Guide „Hack Squat“, Bild 1–3 | genau |
| Beinbeuger liegend (Maschine) | Workout Guide „Lying Leg Curl“, Bild 1–3 | genau |
| Abduktion (Maschine) | Workout Guide „Hip Abduction Machine“, Bild 1–3 | genau |
| Wadenheben stehend (Maschine) | Workout Guide „Standing Calf Raise“, Bild 1–3 | genau |
| Wadenheben sitzend (Maschine) | Workout Guide „Seated Calf Raise“, Bild 1–3 | genau |
| Kniebeuge (Multipresse) | Workout Guide „Smith Machine Squat“, Bild 1–3 | genau |
| Bankdrücken (Multipresse) | Workout Guide „Smith Machine Bench Press“, Bild 1–3 | genau |
| Dips (Maschine) | Workout Guide „Assisted Dip“, Bild 1–3 | genau |
| Crunch (Maschine) | Everkinetic „Seated Ab Crunch with Cable“, beide Bilder (seit 16. 12. 2026) | ähnlich: Abgebildet sitzend am Kabelzug statt an der Bauchmaschine. |
| Dips (Barren) | Workout Guide „Dip“, Bild 1–3 | genau |
| Dips an Bank oder Stuhl | Workout Guide „Chair Dip“, Bild 1–3 | ähnlich: Abgebildet mit gestreckten Beinen; mit angewinkelten Beinen ist es leichter. |
| Klimmzüge | Workout Guide „Chin-up“, Bild 1, 2 | genau |
| Liegestütz | Workout Guide „Push-up“, Bild 1–3 | genau |
| Rudern unter der Stange | Workout Guide „Inverted Row“, Bild 1–3 | genau |
| Beinheben hängend | Workout Guide „Hanging Knee Raise“, Bild 1–3 | genau |
| Crunch am Boden | Workout Guide „Weighted Crunch“, Bild 1–3 | ähnlich: Abgebildet mit Gewichtsscheibe; ohne Gewicht die Hände vor der Brust oder an den Schläfen. |
| Seitstütz | Workout Guide „Side Plank“, Bild 1–3 | genau |
| Russian Twist | Workout Guide „Russian Twist“, Bild 1–3 | genau |
| Ausfallschritte vorwärts | Workout Guide „Forward Lunge“, Bild 1–3 | genau |
| Bulgarian Split Squat | Workout Guide „Bulgarian Split Squat“, Bild 1–3 | genau |
| Step-ups | Workout Guide „Step-Up“, Bild 1–3 | genau |
| Wadenheben einbeinig | Workout Guide „Single-Leg Calf Raise“, Bild 1–3 | ähnlich: Abgebildet am Boden; auf einer Stufe sinkt die Ferse tiefer. |
| Kniebeuge (Eigengewicht) | Workout Guide „Bodyweight Squat“, Bild 1–3 | genau |
| Ausfallschritte rückwärts | Workout Guide „Reverse Lunge“, Bild 1–3 | genau |
| Seitliche Ausfallschritte | Workout Guide „Lateral Lunge“, Bild 1–3 | genau |
| Wandsitzen | Workout Guide „Wall Sit“, Bild 1–3 | genau |
| Hüftheben einbeinig | Workout Guide „Single-Leg Glute Bridge“, Bild 1–3 | genau |
| Kreuzheben einbeinig | Workout Guide „Single-Leg Romanian Deadlift“, Bild 1–3 | genau |
| Nordic Curl | Workout Guide „Nordic Hamstring Curl“, Bild 1–3 | genau |
| Liegestütz auf den Knien | Workout Guide „Knee Push-up“, Bild 1–3 | genau |
| Liegestütz mit erhöhten Füßen | Workout Guide „Decline Push-up“, Bild 1–3 | genau |
| Pike Push-up | Workout Guide „Pike Push-up“, Bild 1–3 | genau |
| Trizepsstrecken an der Tischkante | – | Lücke |
| Rudern unter dem Tisch | Ordner eg_rudern (Workout Guide) | ähnlich: Abgebildet an einer Stange; unter dem Tisch greifst du die Tischkante. |
| Negative Klimmzüge | Workout Guide „Negative Pull-up“, Bild 3, 1 | genau |
| Superman (Rückenstrecken am Boden) | – | Lücke |
| Hollow Hold | Workout Guide „Hollow Body Hold“, Bild 2, 3 | genau |
| Fahrrad-Crunch | Workout Guide „Bicycle Crunch“, Bild 1–3 | ähnlich: Abgebildet mit verschränkten Händen hinter dem Kopf; besser die Hände an die Schläfen legen. |
| Mountain Climber | Workout Guide „Mountain Climber“, Bild 1–3 | genau |
| Burpee | Workout Guide „Burpee“, Bild 2, 1 | genau |
| Hampelmann | Workout Guide „Jumping Jack“, Bild 3, 2, 1 | genau |
| Swing (Kettlebell) | Workout Guide „Kettlebell Swing“, Bild 3, 2 | genau |
| Turkish Get-up (Kettlebell) | – | Lücke |
| Außenrotation (Band) | Ordner ar (Open Exercise Art) | ähnlich: Abgebildet mit Kurzhantel statt mit Band. |
| Pull-Aparts (Band) | Ordner pa (Workout Guide) | genau |
| Face Pulls (Band) | Workout Guide „Banded Face Pull“, Bild 3, 2 | genau |
| Rudern (Band) | Workout Guide „Banded Row“, Bild 1–3 | genau |
| Brustdrücken (Band) | – | Lücke |
| Seitheben (Band) | Ordner kb_seit (Workout Guide) | ähnlich: Abgebildet am Kabelzug; mit dem Band unter den Füßen genauso, nur bis knapp unter Schulterhöhe. |
| Latzug (Band) | Workout Guide „Banded Lat Pulldown“, Bild 1–3 | ähnlich: Abgebildet sitzend statt kniend. |
| Pallof Press (Band) | Workout Guide „Banded Pallof Press“, Bild 1–3 | genau |
| Bizeps-Curls (Band) | Everkinetic „Quick Alternating Biceps Curls with Band“, beide Bilder | genau |
| Trizepsdrücken (Band) | Ordner tr (Workout Guide) | ähnlich: Abgebildet am Kabelzug mit Seil statt mit Band. |
| Monster Walk (Band) | Workout Guide „Banded Lateral Walk“, Bild 1–3 | genau |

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

## Lücken geschlossen (16. 12. 2026)

Zweite Suche in den drei Quellen nach Bildern für die 11 Lücken (Kandidaten mit Prüfhinweis, Auswahl durch den Nutzer: alle vier vorgeschlagenen einbauen). Jedes Bild gegen Hilfetext, Schulter-Hinweis und Fehlerliste geprüft.

| Übung | Bild | Passung |
|---|---|---|
| Brustpresse Maschine, neutraler Griff (`br`) | Open Exercise Art „Machine Chest Press“, Einzelbild (byte-genau, Prüfsumme in der Auswahl) | genau: senkrechte Griffe auf Brusthöhe, Hände etwa auf der Körperlinie; die Ellbogen stehen eher 60° als 45° ab, bleiben aber deutlich unter Schulterhöhe. |
| Rückenstrecker-Maschine (`rsm`) | Open Exercise Art „Back Extension“, Einzelbild | ähnlich: Abgebildet an der Rückenstrecker-Bank (45°) statt an der sitzenden Maschine. Arme vor der Brust verschränkt (Schulter-Hinweis), Endstellung ohne Hohlkreuz. |
| Beinbeuger-Dehnung im Sitzen (`dh_bb`) | Workout Guide „Seated Forward Fold“, nur Bild 3 | ähnlich: Abgebildet mit beiden Beinen gestreckt; das Bild zeigt nur den aufrechten Sitz vor dem Neigen. Bild 1–2 weggelassen (runder Rücken, Hände ziehen an den Füßen). |
| Crunch (Maschine) (`ma_bauch`) | Everkinetic „Seated Ab Crunch with Cable“, beide Bilder | ähnlich: Abgebildet sitzend am Kabelzug statt an der Bauchmaschine. Die Hände halten nur, der Rumpf rollt ein. |

Weiter ohne Bild (7): Brustpresse am Kabelturm (`bpk`), Gesäß-Dehnung in Rückenlage (`dh_ge`), Reverse Fly an der Maschine (`rf`, alle Zeichnungen mit Griffen auf Schulterhöhe), Trizepsstrecken an der Tischkante (`eg_trizeps`), Superman (`eg_superman`), Turkish Get-up (`kt_getup`), Brustdrücken (Band) (`ba_druck`).

## Nächste Schritte

- Die 7 Lücken später mit eigenen Piktogrammen je Gerät (Stufe 2), nicht mit fremden Fotos.
- Neue globale Übungen bekommen ihr Bild im selben Paket (Unit-Test: jede globale Übung hat ein Bild oder ist als Lücke eingetragen).
