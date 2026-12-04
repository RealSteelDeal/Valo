> Planungsstand vor der Umsetzung, maßgeblich sind Code und `CLAUDE.md`. Umsetzung und Abweichungen: [`docs/protokoll/2026-12-04-katalog-freie-gewichte.md`](../protokoll/2026-12-04-katalog-freie-gewichte.md).

# Konzept: Katalog 3 – Lang- und Kurzhantel, Studio-Standards und Training zuhause

Stand 2026-12-04, geprüft am Code von `main` (2bd5996). Grundlage ist das gegengeprüfte Konzept für den Studio-Teil (Fassung v1 mit 61 Übungen, nicht im Repo). Dieses Dokument ersetzt es: Es übernimmt den Studio-Teil, korrigiert dessen Unstimmigkeiten (Abschnitt 1.1) und erweitert ihn um den zweiten Anlass – Training **zuhause** mit und ohne Gewichte – und um das Ausrüstungs-Feld.

Fachliche Inhalte (Auswahl, Hilfetexte, Ausführung, Muster, Hauptmuskeln, Belastungs-Tags, Zielbereiche) sind **allgemeines Trainingswissen, nicht fachlich geprüft**, wie bei den bisherigen Katalog-Migrationen. Es gibt keine neuen Belege. Tags, Ausrüstungs-Werte und Reihenfolgen sind Gestaltungsentscheidungen (G), Zielbereiche für einzelne Übungen Faustregeln (F). Offene Punkte sind mit Empfehlung entschieden und als „entschieden (Empfehlung)“ markiert.

---

## 1 Kurzfazit

- Heute gibt es 38 globale Übungen, fast nur Maschine und Kabel. Freihantel gibt es nur als Goblet-Squat (`gs`), Split Squat (`ssk`), Kurzhantel-Curls (`kc`) und Einarmiges Kurzhantelrudern (`kr`). Langhantel fehlt ganz; für zuhause gibt es nur Liegestütz erhöht, Bird-Dog, Plank, Dead Bug, Glute Bridge und vier Dehnungen.
- Grund war die früher fest eingebaute Schulterregel. Sie ist inzwischen Daten (`STRESS_TAGS`, `AREAS`, `LEGACY_AVOID` in `coach.js`; `stressOf`, `exerciseFlags`). Standardübungen dürfen deshalb hinein, wenn ihre Belastungen ehrlich getaggt sind: „Meiden“ nimmt sie aus Planvorschlag und „Plan aktualisieren“ heraus und markiert sie im Picker; bei Bestandskonten ohne Entscheidung macht das `LEGACY_AVOID`.
- **94 neue globale Übungen** in einer additiven Daten-Migration, danach **132** im Katalog:

| Gruppe (Key-Präfix) | Anzahl | davon für zuhause ohne Gerät |
|---|---|---|
| Langhantel und SZ (`lh_`, `sz_`) | 17 | – |
| Kurzhantel (`kh_`) | 16 | – |
| Kabel (`kb_`) | 5 | – |
| Maschine und Multipresse (`ma_`) | 11 | – |
| Eigengewicht (`eg_`) | 32 | 27 |
| Kettlebell (`kt_`) | 2 | – |
| Widerstandsband (`ba_`) | 11 | – |
| **Summe** | **94** | **27** |

  Studio-Teil aus v1: 61 (4 davon jetzt als Eigengewicht mit optionalem Gewicht, siehe 1.1), dazu 1 neue Kurzhantel-Übung (Bodendrücken). Zuhause neu: 19 Eigengewicht, 2 Kettlebell, 11 Band. Zusammen mit den bestehenden gerätefreien Übungen (`lse`, `bd`, `plk`, `db`, `gb`) gibt es zuhause ohne jedes Gerät 32 Kraftübungen. Kettlebell-Besitzer bekommen zusätzlich `gs`, `kr`, `kh_rdl`, `kh_farmer` und die Eigengewicht-Übungen mit optionalem Gewicht (Ausrüstung „Kurzhantel oder Kettlebell“).
- **17 Übungen stehen unter „Meiden“ der Schulterregel** (breites Drücken, tiefe Brustdehnung, Drücken über Kopf, Dips), 15 aus dem Studio-Teil, Pike Push-up und Turkish Get-up (Last über Kopf). Sie bleiben im Picker wählbar, mit Markierung. 17 weitere bekommen bei übernommener Schulter-Einschränkung nur den Hinweis „mit Behandlungsteam klären“.
- **Ausrüstung als Daten:** neues additives Feld `exercises.gear` (JSON-Liste, „alles davon nötig“, eine innere Liste heißt „eines davon“), gesetzt für alle globalen Übungen außer `warm`/`z2`. Eigene Übungen ohne Angabe gelten als machbar.
- **Trainingsprofil:** `coach.equipment` (Studio | Kleines Studio | Zuhause) wird erstmals ausgewertet. Neues additives Feld `coach.gear` beantwortet „Was hast du?“ bzw. „Was gibt es dort?“. Ohne Antwort gilt: Studio und Kleines Studio = alles (wie heute), Zuhause = nur ohne Gerät.
- **Planvorschlag und Ganzkörper A/B** nehmen nur Übungen, deren Ausrüstung erfüllt ist. Zuhause ohne Cardiogerät heißt Zone 2 „zügig gehen oder locker laufen, draußen“; dafür kommen zwei Cardio-Aktivitäten dazu (`gehen`, `laufen`), gerechnet mit den MET-Tabellen, die heute schon für das Laufband gelten. Die Schulter-Vorbereitung am Kabel wird zuhause durch die Band-Varianten ersetzt.
- **Stabil für Studio-Konten:** Standardplan, Startvorlagen `gk`/`mi`, die Routinen aller Konten und die Alternativen bestehender Übungen bleiben unverändert. Für das Studio-Profil ergeben Planvorschlag und Ganzkörper A/B dieselben Übungen wie heute; nachgerechnet für 1–6 Krafttage, Ober/Unter, jeden Bereich aus `AREAS`, „Schulter, operiert“ und den Bestandskonten-Rückfall. Einzige Änderung ist die schon in v1 akzeptierte Variante 2 an Beinbeuger und Waden im Ober/Unter-Tag B.
- **Ein PR** mit zwei Migrationen (Katalog, Cardio-Aktivitäten), Client (Ausrüstung, Picker-Filter, Profilfrage, Vorschlag), Tests und Doku.

### 1.1 Was sich gegenüber v1 ändert (erneut geprüft)

| v1 | jetzt | Grund |
|---|---|---|
| Tabellen in v1 2.1 wichen von den Tag-Regeln in v1 2.0 und von der gegengeprüften Zeilenliste ab (z. B. Landmine nur `overhead`, Dips ohne `deep_chest_stretch`, Crunch ohne Tag, Kurzfazit „15 Meiden“ gegen Tabelle 14) | Die Zeilenliste gilt; Tabellen hier sind daraus erzeugt und geprüft. Landmine `overhead_press, overhead` (Meiden), alle Dips zusätzlich `deep_chest_stretch`, Crunch/Beinheben `loaded_flexion`, Schrägbank und Frontkniebeuge `overhead`, Fliegende/Crossover/Butterfly/Schulterdrücken KH und Maschine `abd_er`, Step-ups `deep_knee` | v1-Regeln 2.0 waren richtig, die Tabellen veraltet |
| „Nur Hinweis“-Liste ohne `lh_front`, mit `lh_landmine` | mit `lh_front`, ohne `lh_landmine` (jetzt Meiden) | Folge der Korrektur |
| `kh_ausfall`, `kh_bulgar`, `kh_stepup`, `kh_waden` („… (Kurzhantel)“) | `eg_ausfall_v`, `eg_bulgar`, `eg_stepup`, `eg_waden1` ohne Gerät im Namen, Gewicht × Wdh mit „ohne Hanteln 0 kg“ | Dieselbe Übung zuhause ohne Hanteln wäre sonst eine Dublette. Die App kann 0 kg schon („Mehr Wdh: Ziel …“) |
| Feld `exercises.gear` als Select mit 5 Werten (ein Gerät je Übung) | `exercises.gear` als JSON-Liste mit 12 Ausrüstungs-Keys, UND/ODER | Zuhause braucht „Kurzhanteln **und** Bank“ bzw. „Kurzhantel **oder** Kettlebell“; ein Wert je Übung reicht nicht |
| Kein Profilfeld; „Alle gezeigten auswählen“ im Picker für `coach.missing` | `coach.gear` (Ausrüstung) + Auswertung von `coach.equipment`; „Alle gezeigten auswählen“ entfällt | Der zweite Anlass braucht eine echte Antwort auf „Was hast du zuhause?“. Für das kleine Studio ersetzt dieselbe Frage den Sammel-Knopf |
| Keys `kb_` = Kabel | bleibt; Kettlebell `kt_`, Band `ba_` | `bd` ist schon Bird-Dog, `kb` Kabel |
| Nicht aufgenommen: Sprünge, Kettlebell, Band | aufgenommen (Burpee, Hampelmann; 2 Kettlebell; 11 Band) | zweiter Anlass |
| Farmer's Walk „(Kurzhantel)“ | „Farmer's Walk“, Kurzhantel oder Kettlebell | gleiche Ausführung |
| Dips an der Bank | Dips an Bank oder Stuhl | zuhause gleiche Übung |

Alle übrigen v1-Entscheidungen (Tag-Regeln, Namensregeln, Gewichtsangaben, Muster, Alternativen, Hilfetext-Form, Migration additiv, Studio-`SLOT_ORDER`) sind erneut geprüft und gelten weiter, mit den Korrekturen aus 1.2.

### 1.2 Korrekturen der Gegenprüfung (entschieden, Empfehlung)

| Stelle | vorher | jetzt | Grund |
|---|---|---|---|
| `kt_getup` Turkish Get-up | `overhead, hand_support, deep_knee` (nur Hinweis) | + `overhead_press`, `axial_load` → **Meiden** der Schulterregel | Die Kettlebell wird mit gestrecktem Arm über Kopf gehalten, im Stand ist das „Last über Kopf im Stehen“ (eigene Regel für `axial_load`) und die Endstellung des Drückens über Kopf. Ohne den Tag stünde die Übung bei Bestandskonten ohne Entscheidung ganz ohne Markierung da, während Kettlebell-Drücken bewusst fehlt |
| `kh_farmer` Farmer's Walk | ohne Tag | `axial_load`, `loaded_flexion` | Schwere Hanteln, vom Boden aufgenommen und über die Strecke getragen – wie Kreuzheben vom Boden. Eine Rücken-Belastung darf nicht fehlen. Shrugs und Ausfallschritte mit Hanteln bleiben ohne (aus dem Stand, mäßige Last) |
| `eg_nordic` Nordic Curl | `hand_support` | + `deep_knee` | ganze Übung im Kniestand bei etwa 90° unter hoher Last, gleiche Regel wie der Kniestand beim Get-up |
| `eg_hollow` Hollow Hold | ohne Tag | `loaded_flexion` | Schultern abgehoben = Rumpfbeuge gegen das eigene Gewicht, gleiche Regel wie Crunch am Boden |
| Alternativen `eg_kniebeuge`, `eg_ausfall_v`, `eg_bulgar`, `eg_stepup`, `eg_bankdips` | jeweils beide mit Gerät (z. B. `gs, bp`; `trm, tr`) | je eine ohne Gerät bzw. mit Band (`gs, eg_wandsitz`; `eg_ausfall_r, ssk` dreimal; `trm, ba_trizeps`) | eigene Regel „bei Zuhause-Übungen möglichst eine ohne Gerät oder mit Band“ (E28) |
| Hilfetexte | `lh_front` Schulter-Satz unverständlich; Türrahmen-Stange, Tischkante, Sofa als Fixierung und Bänder ohne Sicherheitsprüfung; `kh_trizeps_ok` nennt nur die Bank | korrigiert (2.4) | gefährliche Lücken bei Haushalts-Aufbauten schließen |
| Tests und feste Zahlen | Go-Test „jede globale Übung hat `pattern`“ und README fehlten in 6.1; Meiden 16/Hinweis 18 | ergänzt; Meiden 17, Hinweis 17 | Burpee/Hampelmann ohne Muster brächen `routines_test.go` |

Nachgerechnet mit den korrigierten Zeilen: Planvorschlag für alle Profile aus 3.4 (Studio 1–6 Tage, Ober/Unter, jeder Bereich aus `AREAS`, Schulter entschieden, Bestandskonten-Rückfall, Zuhause-Profile) unverändert; keine Meiden-Übung im Vorschlag, auch mit allen 94 als Lieblingsübung.

---

## 2 Übungsliste (94)

### 2.0 Regeln für Tags, Namen und Werte (entschieden, Empfehlung)

**Belastungs-Tags (G).** Getaggt wird die Stellung, nicht die Gefahr. Lieber ein Tag zu viel als zu wenig, aber nie ein falsches. Eigengewicht zählt als Last.

| Tag | Wann | Beispiele |
|---|---|---|
| `wide_press` | Drücken mit Stange, übliche Griffbreite bei oder über 1,5 × Schulterbreite | Bankdrücken flach/schräg mit Lang- und Multipressen-Stange. Nicht enges Bankdrücken, nicht Kurzhantel |
| `deep_chest_stretch` | Ellbogen deutlich hinter der Körperlinie möglich oder verlangt | Kurzhantel-Bank- und Schrägbankdrücken, Fliegende, Crossover, Butterfly, alle Dips. Nicht Bodendrücken (der Boden begrenzt) |
| `overhead_press` | Drücken über Kopf, senkrecht oder schräg mit Endstellung über Schulterhöhe, auch eine mit gestrecktem Arm über Kopf gehaltene Last | Schulterdrücken Lang-/Kurzhantel, Schulterpresse, Landmine-Drücken, Pike Push-up, Turkish Get-up |
| `overhead` | Arm gegenüber dem Rumpf über 90° (auch ohne Drücken) | zusätzlich zu allen `overhead_press`: Klimmzüge (auch negativ), Hängen, Latzug mit Band, Latzug mit gestreckten Armen, Schrägbankdrücken, Frontkniebeuge, French Press, Trizepsstrecken über dem Kopf und an der Tischkante, Kabel-Crunch, Liegestütz mit erhöhten Füßen, Hampelmann |
| `abd_er` | Arm abgespreizt und außenrotiert | Stange auf dem oberen Rücken (Kniebeuge, Good Morning, Ausfallschritte, Multipresse); Fliegende, Crossover, Butterfly offen; Schulterdrücken KH/Maschine in der Startstellung; Face Pulls mit Band (wie `fp`) |
| `dips` | Dips jeder Art | Barren, Bank/Stuhl, Maschine |
| `hand_support` | Körpergewicht oder Teilgewicht auf Händen/Unterarmen | alle Liegestütz-Varianten, Pike, Dips Barren/Bank, Seitstütz, Mountain Climber, Burpee, Trizepsstrecken an der Tischkante, Nordic Curl (Abfangen), Turkish Get-up, Kickback mit Abstützen |
| `axial_load` | Last auf Schultern/oberem Rücken, Last über Kopf im Stehen, schwere Last vom Boden (Kreuzheben, Tragen) | Langhantel-Kniebeugen, Good Morning, Ausfallschritte Langhantel, stehendes Langhantel-Schulterdrücken, Hackenschmidt, Wadenmaschine stehend, Kreuzheben, Farmer's Walk, Turkish Get-up |
| `loaded_flexion` | Hüft- oder Rumpfbeuge unter Last bzw. gegen das eigene Gewicht | Kreuzheben, RDL (auch einbeinig), Good Morning, Rudern vorgebeugt, Swing, Farmer's Walk (Aufnehmen vom Boden), Crunch (Boden, Kabel, Maschine), Fahrrad-Crunch, Hollow Hold, Beinheben hängend, Russian Twist |
| `deep_knee` | Kniebeugung bei etwa 90° oder mehr unter Last (Eigengewicht eingeschlossen) | alle Kniebeugen und Ausfallschritte, Bulgarian Split Squat, Step-ups, Wandsitzen, Hackenschmidt, Burpee (Hocke), Turkish Get-up und Nordic Curl (Kniestand) |
| `impact` | Sprünge, Stoßbelastung | Burpee, Hampelmann. Nicht Mountain Climber (kein Sprung) und nicht Swing |

Grenzfälle, so entschieden (Empfehlung):
- **Kniebeuge mit Stange: `abd_er`, nicht `behind_neck`** (v1, bestätigt). `behind_neck` beschreibt Drücken und Latzug hinter dem Nacken.
- **Frontkniebeuge `overhead`**, Kreuzgriff im Hilfetext als Ausweg.
- **Seitheben (KH, Kabel, Band) und Frontheben ohne Tag**, nur bis knapp unter Schulterhöhe.
- **Landmine-Drücken `overhead_press` und `overhead`** (konservativ, wie `PATTERN_STRESS.druck_v`).
- **Dips `druck_v` ohne die Tags aus `PATTERN_STRESS`**; ihr Tag ist `dips` plus `deep_chest_stretch`.
- **Pike Push-up wie Schulterdrücken:** `overhead_press`, `overhead`, `hand_support`. Damit steht er unter Meiden der Schulterregel.
- **Liegestütz mit erhöhten Füßen `overhead`:** wie Schrägbankdrücken steht der Arm durch die Schräge über 90° zum Rumpf. Liegestütz auf den Knien und am Boden nicht.
- **Kniebeuge, Ausfallschritte, Wandsitzen mit Eigengewicht `deep_knee`.** Das Körpergewicht ist Last; bei einer Knie- oder Hüft-Einschränkung kommt nur „klären“, nichts fällt weg.
- **Superman ohne Tag, Hollow Hold nur `loaded_flexion`:** beide beschrieben mit Armen neben dem Körper, daher kein `overhead`. Die Varianten mit Armen über dem Kopf nennt `help.schulter` als „vorher klären“. Beim Hollow Hold sind die Schultern abgehoben, das ist eine Rumpfbeuge gegen das eigene Gewicht wie beim Crunch.
- **Mountain Climber nur `hand_support`**, kein `impact`. Burpee und Hampelmann `impact`; Hampelmann zusätzlich `overhead` (Arme über den Kopf).
- **Swing `loaded_flexion`**, Hüftbeuge unter Last; kein `impact`.
- **Turkish Get-up `overhead_press`, `overhead`, `axial_load`, `hand_support`, `deep_knee`.** Die Kettlebell steht die ganze Wiederholung mit gestrecktem Arm über Kopf, im Stand ist das Last über Kopf im Stehen; dazu Stütz und Kniestand. Damit steht er unter Meiden der Schulterregel (wie Pike Push-up), konsistent damit, dass Kettlebell-Drücken nicht aufgenommen ist.
- **Nordic Curl `hand_support`, `deep_knee`**: Jede Wiederholung endet mit dem Abfangen auf den Händen und beginnt im Kniestand bei etwa 90° unter hoher Last.
- **Farmer's Walk `axial_load`, `loaded_flexion`** (geändert gegenüber v1): schwere Hanteln, vom Boden aufgenommen und getragen, wie Kreuzheben vom Boden. **Shrugs und Ausfallschritte mit Hanteln ohne `axial_load`** (v1, bestätigt): aus dem Stand, mäßige Last.
- **Band-Übungen wie ihre Kabel-Gegenstücke getaggt:** `ba_fp` wie `fp` (`abd_er`), `ba_pa`/`ba_ar` wie `pa`/`ar` ohne Tag, `ba_latzug` wie `lzk` (`overhead`).

**Namen.** Form „<gängiger deutscher Name> (<Gerät>)“, höchstens 60 Zeichen, eindeutig über alle 132. Ohne Gerät im Namen, wenn die Übung ohne Gerät geht (Gewicht optional): „Ausfallschritte rückwärts“, „Step-ups“. „Kniebeuge (Eigengewicht)“ grenzt gegen „Kniebeuge (Langhantel)“ ab.
- Die Namens-Regex `SHOULDER` (`dips|nacken|überkopf|ueberkopf|butterfly`) leitet in `stressOf` Tags aus dem Namen ab. Neue Namen treffen sie nur bei den drei Dips und Butterfly, wo der Tag ohnehin gesetzt ist. Kein Name enthält „Überkopf“ oder „Nacken“; Pike Push-up und Trizepsstrecken heißen deshalb nicht „Überkopf …“.
- Der `hint` der Drück-Übungen über Kopf nennt „Drücken über Kopf“, damit die Suche sie findet.
- Test: Für jede neue Übung gilt `stressOf(ex)` als Menge gleich `ex.stress` (geprüft, 2.3).
- Der Test „Schulter-Regeln“ in `web/tests/unit/data.test.js` (Zeile 125 ff., kein `dips|überkopf|nacken|butterfly` in Name oder Ausführung **aller** Übungen) wird auf die 38 bisherigen Keys beschränkt (v1, bestätigt).

**Keys.** Präfix nach Gerät, sprechend, Kleinbuchstaben, Ziffern und Unterstrich, höchstens 16 Zeichen: `lh_` Langhantel, `sz_` SZ, `kh_` Kurzhantel, `kb_` Kabel, `ma_` Maschine/Multipresse, `eg_` Eigengewicht (auch mit optionalem Gewicht), `kt_` Kettlebell, `ba_` Band. Kollisionsfrei mit den 38 (2–3 Buchstaben, nur `dh_*` mit Präfix) und mit eigenen Übungen (`x<8>.u.<uid>`). Ein Key mit `kh_` darf auch mit Kettlebell gehen (`kh_rdl`, `kh_farmer`); der Key ist nur eine ID, die Ausrüstung steht in `gear`.

**Gewichtsangaben.**
- Langhantel und SZ: Gesamtgewicht inklusive Stange.
- Kurzhantel und Kettlebell paarweise: Gewicht **einer** Hantel (wie `ssk`).
- Eigengewicht mit optionalem Gewicht (Erfassung Gewicht × Wdh): ohne Hanteln 0 kg, sonst Gewicht einer Hantel. Die App behandelt 0 kg in allen Sätzen schon heute wie Eigengewicht („Mehr Wdh: Ziel …“).
- Landmine: nur die Scheiben. Farmer's Walk: Zeit, Zusatzgewicht = je Hand.
- Band: nur Wiederholungen (Erfassung `bodyweight`).

**Erfassung `bodyweight` heißt in der App künftig „Nur Wiederholungen“** (Hinweis „Eigengewicht oder Band, ohne kg“) statt „Eigengewicht“ – entschieden (Empfehlung). Ein neuer Select-Wert für Band wäre für alte Clients unbekannt (sie fielen auf Gewicht × Wdh zurück); die Umbenennung ist nur ein Text.

**Muskeln.** Hauptmuskel mit * markiert, sparsam vergeben (jeder weitere Muskel zählt 0,5 Satz).

**Muster (Setzung).** Die 12 Muster bleiben, kein neuer Select-Wert.
- Eingelenkig Oberkörper (Fliegende, Butterfly, Crossover, Seitheben inkl. Band, Frontheben, Shrugs, Latzug mit gestreckten Armen, Trizepsstrecken an der Tischkante, Band-Curls/-Trizeps) → `arm`.
- Dips, Landmine, Pike Push-up → `druck_v` (kein Vorschlagsplatz, zählt im Plan-Check als Druck).
- Isoliert Gesäß/Abduktoren (Kickback, Abduktion, Monster Walk), Nordic Curl → `bein_iso`.
- Farmer's Walk, Superman, Mountain Climber, Turkish Get-up → `rumpf`.
- Band-Außenrotation, -Pull-Aparts, -Face Pulls → Art `schulter`, Muster `schulterpflege` (wie `ar`/`pa`/`fp`).
- **Kondition ohne Muster:** Burpee und Hampelmann bekommen kein Muster und als Muskel nur `ganzkoerper`. Folge: Sie passen auf keinen Platz im Vorschlag, zählen nie in „Sätze je Gruppe“ (`ganzkoerper` zählt nie) und nicht für Bein/Zug/Druck. Der Plan-Check „Muster fehlt“ prüft nur eigene Übungen. Ein neuer Musterwert „Kondition“ wäre ein Select-Wert, den alte Clients nicht kennen; der Gewinn wäre nur ein Etikett.

**Alternativen.** Zwei je neue Übung: wenn möglich eine schonendere ohne Meiden-Tag und eine mit gleichem Muster an anderem Gerät; bei Zuhause-Übungen möglichst eine, die ohne Gerät oder mit Band geht. Bestehende `alternatives` bleiben unverändert.

**Hilfetext.** `help = { geraet, ausfuehrung[3–5], schulter, fehler[2–3], alternativen: [] }`, `hint` ≤ 300 Zeichen. Bei Übungen mit einem Meiden-Tag der Schulterregel beginnt `schulter` mit „Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären.“ `help.geraet` nennt bei Zuhause-Übungen, was im Haushalt geht (Stuhl an der Wand, Treppe, Tisch) und was nicht.

### 2.1 Ausrüstung je Übung (`gear`)

12 Ausrüstungs-Keys (G), feste Liste `GEAR` in einem neuen reinen Modul `web/src/lib/gear.js`:

| key | Label | im Profil „Zuhause“ | Bemerkung |
|---|---|---|---|
| `kurzhantel` | Kurzhanteln | ja | auch verstellbare |
| `kettlebell` | Kettlebell | ja | |
| `band` | Widerstandsband | ja | mit Türanker bzw. Miniband |
| `stange` | Klimmzugstange | ja | auch Türrahmen-Stange |
| `bank` | Hantelbank | ja | flach/schräg, zum Liegen; Stuhl reicht dafür nicht |
| `langhantel` | Langhantel | ja | Stange mit Scheiben |
| `sz` | SZ-Stange | ja | |
| `rack` | Ständer (Rack) | ja | Ablage für Kniebeuge und Bankdrücken |
| `barren` | Dip-Barren | ja | auch Dip-Station |
| `cardio` | Cardiogerät | ja | Rad, Crosstrainer, Laufband, Rudergerät |
| `kabel` | Kabelzug | nein | nur Studio |
| `maschine` | Maschinen | nein | Studio-Geräte inkl. Multipresse, Scott-Pult, Hyperextension-Bank |

Semantik `gear` (G):
- Liste = **alles** davon nötig. Ein Eintrag, der selbst eine Liste ist, = **eines** davon. Beispiel `kh_bank`: `["kurzhantel", "bank"]`; `gs`: `[["kurzhantel", "kettlebell"]]`.
- `[]` = ohne Gerät. Boden, Wand, stabiler Stuhl, Treppe und Tisch zählen nicht als Gerät; `help.geraet` nennt sie.
- Fehlt das Feld (eigene Übungen, `warm`/`z2`): unbekannt, gilt als machbar.

Bestehende 38 (Setzung):

| gear | Übungen |
|---|---|
| `kabel` | ar, pa, fp, lzk, ru, bi, tr, bpk, tpe, pp |
| `maschine` | bp, lz, br, bst, kz, rmb, bim, trm, rsm, hy, bbm, wh, rf |
| `kurzhantel` oder `kettlebell` | gs, kr |
| `kurzhantel` | kc, ssk |
| `[]` (ohne Gerät) | lse, bd, plk, db, gb, dh_hb, dh_bb, dh_wa, dh_ge |
| nicht gesetzt | warm, z2 |

`kr` braucht keine Hantelbank im Sinn von `bank`: Hand und Knie lassen sich auch auf Stuhl oder Sofa abstützen. Der bestehende Hilfetext nennt „Kurzhantel und Flachbank“ und bleibt trotzdem unverändert (die Migration ändert an den 38 nur `gear`); die Lücke ist hinnehmbar, ein Zuhause-Konto mit Kurzhanteln bekommt `kr` vorgeschlagen und stützt sich ab, wo es geht – entschieden (Empfehlung).

### 2.2 Übersicht

Spalten: key · Name · `tracking` · Muskeln (* = `primary`) · `pattern` · `stress` · `alternatives` · `gear` („+“ = und, „\|“ = oder, „–“ = ohne Gerät). Alle haben `kind: "kraft"` außer den drei Band-Übungen der Vorbereitung (`schulter`). „(neu)“ = neu gegenüber v1, „(v1 …)“ = umbenannt.

**Langhantel und SZ (17)**

| key | Name | tracking | Muskeln | pattern | stress | Alternativen | gear |
|---|---|---|---|---|---|---|---|
| lh_bank | Bankdrücken (Langhantel) | weight_reps | brust*, schultern, trizeps | druck_h | wide_press | kh_bank, br | langhantel + bank + rack |
| lh_schraeg | Schrägbankdrücken (Langhantel) | weight_reps | brust*, schultern, trizeps | druck_h | wide_press, overhead | kh_schraeg, br | langhantel + bank + rack |
| lh_eng | Enges Bankdrücken (Langhantel) | weight_reps | brust, schultern, trizeps* | druck_h | – | lse, trm | langhantel + bank + rack |
| lh_kniebeuge | Kniebeuge (Langhantel) | weight_reps | gesaess, quadrizeps* | knie | axial_load, deep_knee, abd_er | bp, gs | langhantel + rack |
| lh_front | Frontkniebeuge (Langhantel) | weight_reps | gesaess, quadrizeps* | knie | axial_load, deep_knee, overhead | gs, bp | langhantel + rack |
| lh_kreuz | Kreuzheben (Langhantel) | weight_reps | ruecken_unten, gesaess*, beinbeuger | huefte | loaded_flexion, axial_load | lh_hipthrust, gb | langhantel |
| lh_rdl | Rumänisches Kreuzheben (Langhantel) | weight_reps | ruecken_unten, gesaess, beinbeuger* | huefte | loaded_flexion | kh_rdl, bbm | langhantel |
| lh_goodm | Good Morning (Langhantel) | weight_reps | ruecken_unten, gesaess, beinbeuger* | huefte | axial_load, loaded_flexion, abd_er | kh_rdl, hy | langhantel + rack |
| lh_rudern | Rudern vorgebeugt (Langhantel) | weight_reps | ruecken_lat, ruecken_oben*, bizeps | zug_h | loaded_flexion | ru, kh_rudern_sb | langhantel \| sz |
| lh_schulter | Schulterdrücken stehend (Langhantel) | weight_reps | schultern*, trizeps | druck_v | overhead_press, overhead, axial_load | ma_schulter, kh_seit | langhantel + rack |
| lh_curl | Bizeps-Curls (Langhantel) | weight_reps | bizeps* | arm | – | kc, bi | langhantel |
| lh_hipthrust | Hip Thrust (Langhantel) | weight_reps | gesaess*, beinbeuger | huefte | – | gb, hy | langhantel + bank |
| lh_ausfall | Ausfallschritte (Langhantel) | weight_reps | gesaess, quadrizeps* | knie | axial_load, deep_knee, abd_er | eg_ausfall_v, ssk | langhantel + rack |
| lh_landmine | Landmine-Drücken einarmig (Langhantel) | weight_reps | brust, schultern*, trizeps | druck_v | overhead_press, overhead | bpk, kb_seit | langhantel |
| sz_curl | Bizeps-Curls (SZ-Stange) | weight_reps | bizeps* | arm | – | lh_curl, kc | sz |
| sz_scott | Scott-Curls (SZ-Stange) | weight_reps | bizeps* | arm | – | bim, sz_curl | sz + maschine |
| sz_french | French Press liegend (SZ-Stange) | weight_reps | trizeps* | arm | overhead | tr, trm | sz + bank |

**Kurzhantel (16)**

| key | Name | tracking | Muskeln | pattern | stress | Alternativen | gear |
|---|---|---|---|---|---|---|---|
| kh_bank | Bankdrücken (Kurzhantel) | weight_reps | brust*, schultern, trizeps | druck_h | deep_chest_stretch | br, bpk | kurzhantel + bank |
| kh_schraeg | Schrägbankdrücken (Kurzhantel) | weight_reps | brust*, schultern, trizeps | druck_h | deep_chest_stretch, overhead | br, bpk | kurzhantel + bank |
| kh_fly | Fliegende (Kurzhantel) | weight_reps | brust* | arm | deep_chest_stretch, abd_er | ma_butterfly, bpk | kurzhantel + bank |
| kh_schulter | Schulterdrücken sitzend (Kurzhantel) | weight_reps | schultern*, trizeps | druck_v | overhead_press, overhead, abd_er | ma_schulter, kh_seit | kurzhantel |
| kh_seit | Seitheben (Kurzhantel) | weight_reps | schultern* | arm | – | kb_seit, rf | kurzhantel |
| kh_front | Frontheben (Kurzhantel) | weight_reps | schultern* | arm | – | kh_seit, kb_seit | kurzhantel |
| kh_revfly | Reverse Fly auf der Schrägbank (Kurzhantel) | weight_reps | ruecken_oben*, schultern | schulterpflege | – | rf, pa | kurzhantel + bank |
| kh_rudern_sb | Rudern auf der Schrägbank (Kurzhantel) | weight_reps | ruecken_lat, ruecken_oben*, bizeps | zug_h | – | rmb, kr | kurzhantel + bank |
| kh_hammer | Hammer-Curls (Kurzhantel) | weight_reps | bizeps* | arm | – | kc, bi | kurzhantel |
| kh_konz | Konzentrations-Curls (Kurzhantel) | weight_reps | bizeps* | arm | – | kc, bim | kurzhantel |
| kh_kickback | Trizeps-Kickback (Kurzhantel) | weight_reps | trizeps* | arm | hand_support | tpe, tr | kurzhantel |
| kh_trizeps_ok | Trizepsstrecken über dem Kopf (Kurzhantel) | weight_reps | trizeps* | arm | overhead | tr, trm | kurzhantel |
| kh_rdl | Rumänisches Kreuzheben (Kurzhantel) | weight_reps | ruecken_unten, gesaess, beinbeuger* | huefte | loaded_flexion | bbm, gb | kurzhantel \| kettlebell |
| kh_shrug | Shrugs (Kurzhantel) | weight_reps | ruecken_oben* | arm | – | kh_farmer, fp | kurzhantel |
| kh_farmer | Farmer's Walk | time | ruecken_oben, bauch* | rumpf | axial_load, loaded_flexion | pp, plk | kurzhantel \| kettlebell |
| kh_boden (neu) | Bodendrücken (Kurzhantel) | weight_reps | brust*, schultern, trizeps | druck_h | – | kh_bank, eg_liegestuetz | kurzhantel |

**Kabel (5)**

| key | Name | tracking | Muskeln | pattern | stress | Alternativen | gear |
|---|---|---|---|---|---|---|---|
| kb_crossover | Crossover (Kabel) | weight_reps | brust* | arm | deep_chest_stretch, abd_er | ma_butterfly, bpk | kabel |
| kb_seit | Seitheben einarmig (Kabel) | weight_reps | schultern* | arm | – | kh_seit, rf | kabel |
| kb_armzug | Latzug mit gestreckten Armen (Kabel) | weight_reps | ruecken_lat* | arm | overhead | lzk, lz | kabel |
| kb_crunch | Crunch kniend (Kabel) | weight_reps | bauch* | rumpf | loaded_flexion, overhead | ma_bauch, db | kabel |
| kb_kickback | Gesäß-Kickback (Kabel) | weight_reps | gesaess*, beinbeuger | bein_iso | – | gb, lh_hipthrust | kabel |

**Maschine und Multipresse (11)**

| key | Name | tracking | Muskeln | pattern | stress | Alternativen | gear |
|---|---|---|---|---|---|---|---|
| ma_butterfly | Butterfly (Maschine) | weight_reps | brust* | arm | deep_chest_stretch, abd_er | br, bpk | maschine |
| ma_schulter | Schulterpresse (Maschine) | weight_reps | schultern*, trizeps | druck_v | overhead_press, overhead, abd_er | kh_schulter, kh_seit | maschine |
| ma_hack | Hackenschmidt-Kniebeuge (Maschine) | weight_reps | gesaess, quadrizeps* | knie | axial_load, deep_knee | bp, gs | maschine |
| ma_beinb_l | Beinbeuger liegend (Maschine) | weight_reps | beinbeuger* | bein_iso | – | bbm, gb | maschine |
| ma_abd | Abduktion (Maschine) | weight_reps | gesaess* | bein_iso | – | kb_kickback, gb | maschine |
| ma_waden_st | Wadenheben stehend (Maschine) | weight_reps | waden* | bein_iso | axial_load | wh, ma_waden_si | maschine |
| ma_waden_si | Wadenheben sitzend (Maschine) | weight_reps | waden* | bein_iso | – | wh, eg_waden1 | maschine |
| ma_mp_kb | Kniebeuge (Multipresse) | weight_reps | gesaess, quadrizeps* | knie | axial_load, deep_knee, abd_er | bp, ma_hack | maschine |
| ma_mp_bank | Bankdrücken (Multipresse) | weight_reps | brust*, schultern, trizeps | druck_h | wide_press | br, bpk | maschine |
| ma_dips | Dips (Maschine) | weight_reps | brust, schultern, trizeps* | druck_v | dips, deep_chest_stretch | trm, tr | maschine |
| ma_bauch | Crunch (Maschine) | weight_reps | bauch* | rumpf | loaded_flexion | kb_crunch, plk | maschine |

**Eigengewicht – Studio-Standards (v1) (9)**

| key | Name | tracking | Muskeln | pattern | stress | Alternativen | gear |
|---|---|---|---|---|---|---|---|
| eg_dips | Dips (Barren) | bodyweight | brust*, schultern, trizeps | druck_v | dips, deep_chest_stretch, hand_support | br, trm | barren |
| eg_bankdips | Dips an Bank oder Stuhl | bodyweight | brust, schultern, trizeps* | druck_v | dips, deep_chest_stretch, hand_support | trm, ba_trizeps | – |
| eg_klimmzug | Klimmzüge | bodyweight | ruecken_lat*, bizeps | zug_v | overhead | kz, lz | stange |
| eg_liegestuetz | Liegestütz | bodyweight | brust*, schultern, trizeps | druck_h | hand_support | lse, br | – |
| eg_rudern | Rudern unter der Stange | bodyweight | ruecken_lat, ruecken_oben*, bizeps | zug_h | – | ru, rmb | rack \| maschine |
| eg_beinheben | Beinheben hängend | bodyweight | bauch*, hueftbeuger | rumpf | overhead, loaded_flexion | db, plk | stange \| barren |
| eg_crunch | Crunch am Boden | bodyweight | bauch* | rumpf | loaded_flexion | db, plk | – |
| eg_seitstuetz | Seitstütz | time | bauch* | rumpf | hand_support | plk, pp | – |
| eg_twist | Russian Twist | weight_reps | bauch* | rumpf | loaded_flexion | pp, db | – |

**Eigengewicht – zuhause, Beine und Hüfte (11)**

| key | Name | tracking | Muskeln | pattern | stress | Alternativen | gear |
|---|---|---|---|---|---|---|---|
| eg_ausfall_v (v1 kh_ausfall) | Ausfallschritte vorwärts | weight_reps | gesaess, quadrizeps* | knie | deep_knee | eg_ausfall_r, ssk | – |
| eg_bulgar (v1 kh_bulgar) | Bulgarian Split Squat | weight_reps | gesaess, quadrizeps* | knie | deep_knee | eg_ausfall_r, ssk | – |
| eg_stepup (v1 kh_stepup) | Step-ups | weight_reps | gesaess, quadrizeps* | knie | deep_knee | eg_ausfall_r, ssk | – |
| eg_waden1 (v1 kh_waden) | Wadenheben einbeinig | weight_reps | waden* | bein_iso | – | wh, ma_waden_si | – |
| eg_kniebeuge (neu) | Kniebeuge (Eigengewicht) | bodyweight | gesaess, quadrizeps* | knie | deep_knee | gs, eg_wandsitz | – |
| eg_ausfall_r (neu) | Ausfallschritte rückwärts | weight_reps | gesaess, quadrizeps* | knie | deep_knee | eg_stepup, ssk | – |
| eg_ausfall_s (neu) | Seitliche Ausfallschritte | weight_reps | gesaess, quadrizeps* | knie | deep_knee | eg_kniebeuge, ma_abd | – |
| eg_wandsitz (neu) | Wandsitzen | time | gesaess, quadrizeps* | knie | deep_knee | eg_kniebeuge, bp | – |
| eg_bridge1 (neu) | Hüftheben einbeinig | bodyweight | gesaess*, beinbeuger | huefte | – | gb, hy | – |
| eg_rdl1 (neu) | Kreuzheben einbeinig | weight_reps | ruecken_unten, gesaess, beinbeuger* | huefte | loaded_flexion | eg_bridge1, kh_rdl | – |
| eg_nordic (neu) | Nordic Curl | bodyweight | beinbeuger* | bein_iso | hand_support, deep_knee | eg_bridge1, bbm | – |

**Eigengewicht – zuhause, Oberkörper (6)**

| key | Name | tracking | Muskeln | pattern | stress | Alternativen | gear |
|---|---|---|---|---|---|---|---|
| eg_ls_knie (neu) | Liegestütz auf den Knien | bodyweight | brust*, schultern, trizeps | druck_h | hand_support | lse, br | – |
| eg_ls_ab (neu) | Liegestütz mit erhöhten Füßen | bodyweight | brust*, schultern, trizeps | druck_h | overhead, hand_support | eg_liegestuetz, ba_druck | – |
| eg_pike (neu) | Pike Push-up | bodyweight | schultern*, trizeps | druck_v | overhead_press, overhead, hand_support | ba_seit, eg_liegestuetz | – |
| eg_trizeps (neu) | Trizepsstrecken an der Tischkante | bodyweight | trizeps* | arm | overhead, hand_support | ba_trizeps, tr | – |
| eg_tischrudern (neu) | Rudern unter dem Tisch | bodyweight | ruecken_lat, ruecken_oben*, bizeps | zug_h | – | ba_rudern, eg_rudern | – |
| eg_klimm_neg (neu) | Negative Klimmzüge | bodyweight | ruecken_lat*, bizeps | zug_v | overhead | ba_latzug, kz | stange |

**Eigengewicht – zuhause, Rumpf und Kondition (6)**

| key | Name | tracking | Muskeln | pattern | stress | Alternativen | gear |
|---|---|---|---|---|---|---|---|
| eg_superman (neu) | Superman (Rückenstrecken am Boden) | bodyweight | ruecken_unten*, gesaess | rumpf | – | bd, hy | – |
| eg_hollow (neu) | Hollow Hold | time | bauch* | rumpf | loaded_flexion | db, plk | – |
| eg_radcrunch (neu) | Fahrrad-Crunch | bodyweight | bauch*, hueftbeuger | rumpf | loaded_flexion | db, eg_crunch | – |
| eg_mountain (neu) | Mountain Climber | time | schultern, bauch*, hueftbeuger | rumpf | hand_support | plk, db | – |
| eg_burpee (neu) | Burpee | bodyweight | ganzkoerper* | – | impact, hand_support, deep_knee | eg_kniebeuge, eg_mountain | – |
| eg_hampelmann (neu) | Hampelmann | time | ganzkoerper* | – | impact, overhead | eg_stepup, eg_mountain | – |

**Kettlebell (2)**

| key | Name | tracking | Muskeln | pattern | stress | Alternativen | gear |
|---|---|---|---|---|---|---|---|
| kt_swing (neu) | Swing (Kettlebell) | weight_reps | ruecken_unten, gesaess*, beinbeuger | huefte | loaded_flexion | gb, kh_rdl | kettlebell |
| kt_getup (neu) | Turkish Get-up (Kettlebell) | weight_reps | schultern, bauch*, gesaess | rumpf | overhead_press, overhead, axial_load, hand_support, deep_knee | plk, eg_seitstuetz | kettlebell |

**Widerstandsband (11)**

| key | Name | tracking | Muskeln | pattern | stress | Alternativen | gear |
|---|---|---|---|---|---|---|---|
| ba_ar (neu) | Außenrotation (Band) | schulter · bodyweight | rotatoren* | schulterpflege | – | ar, ba_pa | band |
| ba_pa (neu) | Pull-Aparts (Band) | schulter · bodyweight | ruecken_oben*, schultern | schulterpflege | – | pa, ba_fp | band |
| ba_fp (neu) | Face Pulls (Band) | schulter · bodyweight | ruecken_oben*, schultern, rotatoren | schulterpflege | abd_er | fp, ba_pa | band |
| ba_rudern (neu) | Rudern (Band) | bodyweight | ruecken_lat, ruecken_oben*, bizeps | zug_h | – | ru, eg_tischrudern | band |
| ba_druck (neu) | Brustdrücken (Band) | bodyweight | brust*, schultern, trizeps | druck_h | – | bpk, eg_ls_knie | band |
| ba_seit (neu) | Seitheben (Band) | bodyweight | schultern* | arm | – | kh_seit, kb_seit | band |
| ba_latzug (neu) | Latzug (Band) | bodyweight | ruecken_lat*, bizeps | zug_v | overhead | lzk, eg_klimm_neg | band |
| ba_pallof (neu) | Pallof Press (Band) | bodyweight | bauch* | rumpf | – | pp, plk | band |
| ba_curl (neu) | Bizeps-Curls (Band) | bodyweight | bizeps* | arm | – | bi, kc | band |
| ba_trizeps (neu) | Trizepsdrücken (Band) | bodyweight | trizeps* | arm | – | tr, tpe | band |
| ba_monster (neu) | Monster Walk (Band) | bodyweight | gesaess* | bein_iso | – | ma_abd, eg_bridge1 | band |

### 2.3 Auswertung der Liste (per Skript gegen die Migrationsdaten geprüft)

Geprüft mit den 38 aus `tests/helpers/seed.js` und den 94 Zeilen oben: Keys und Namen eindeutig über 132, Keys passen auf `/^(lh|sz|kh|kb|ma|eg|kt|ba)_[a-z0-9_]{2,13}$/`, Muskeln ⊆ `MUSCLE_KEYS` mit `primary` darin, Tags ⊆ `STRESS_KEYS`, Muster ∈ `KRAFT_PATTERNS` (bzw. `schulterpflege` für `kh_revfly` und die drei Band-Vorbereitungen, leer nur bei `primary` `ganzkoerper`), je 2 bekannte Alternativen ohne sich selbst, `gear` nur aus `GEAR`, und `stressOf(ex)` = `ex.stress` (die Namens-Regex fügt nichts hinzu).

**Unter „Meiden“ der Schulterregel** (`LEGACY_SHOULDER.avoid` bzw. `LEGACY_AVOID`), 17:

| Grund | Übungen |
|---|---|
| `wide_press` | lh_bank, lh_schraeg, ma_mp_bank |
| `deep_chest_stretch` | kh_bank, kh_schraeg, kh_fly, kb_crossover, ma_butterfly (Dips siehe unten) |
| `overhead_press` | lh_schulter, kh_schulter, ma_schulter, lh_landmine, eg_pike, kt_getup |
| `dips` (+ `deep_chest_stretch`) | eg_dips, eg_bankdips, ma_dips |

**Nur Hinweis bei übernommener Schulter-Einschränkung** (`overhead`, `abd_er`, ohne Meiden-Tag), 17: lh_kniebeuge, lh_front, lh_goodm, lh_ausfall, ma_mp_kb, sz_french, kh_trizeps_ok, kb_armzug, kb_crunch, eg_klimmzug, eg_beinheben, eg_ls_ab, eg_trizeps, eg_klimm_neg, eg_hampelmann, ba_fp, ba_latzug.

**Weitere Tags** (wirken nur über eigene Einschränkungen als „klären“):
- `hand_support` (Ellbogen, Hand): kh_kickback, eg_dips, eg_bankdips, eg_liegestuetz, eg_seitstuetz, eg_nordic, eg_ls_knie, eg_ls_ab, eg_pike, eg_trizeps, eg_mountain, eg_burpee, kt_getup (13)
- `loaded_flexion`, `axial_load` (Rücken): lh_kreuz, lh_rdl, lh_goodm, lh_rudern, kh_rdl, kh_farmer, kb_crunch, ma_bauch, eg_beinheben, eg_crunch, eg_twist, eg_rdl1, eg_hollow, eg_radcrunch, kt_swing (15) bzw. lh_kniebeuge, lh_front, lh_kreuz, lh_goodm, lh_schulter, lh_ausfall, kh_farmer, ma_hack, ma_waden_st, ma_mp_kb, kt_getup (11)
- `deep_knee` (Hüfte, Knie): lh_kniebeuge, lh_front, lh_ausfall, ma_hack, ma_mp_kb, eg_ausfall_v, eg_ausfall_r, eg_ausfall_s, eg_bulgar, eg_stepup, eg_kniebeuge, eg_wandsitz, eg_nordic, eg_burpee, kt_getup (15)
- `impact` (Knie, Sprunggelenk): eg_burpee, eg_hampelmann

**Erfassungsarten der 94:** Gewicht × Wdh 58, Nur Wiederholungen (`bodyweight`) 30, Zeit 6. Danach im Katalog `weight_reps` 27 → 85.

**Ausrüstung der 94:**

| gear | Anzahl |
|---|---|
| ohne Gerät `[]` | 27 |
| langhantel (+ bank/rack bzw. oder sz) | 14 |
| sz (+ bank/maschine) | 3 |
| kurzhantel (+ bank) | 14 |
| kurzhantel oder kettlebell | 2 (kh_rdl, kh_farmer) |
| kettlebell | 2 |
| band | 11 |
| stange; stange oder barren; barren; rack oder maschine | 2; 1; 1; 1 |
| kabel | 5 |
| maschine | 11 |

**Bewusst nicht aufgenommen (entschieden, Empfehlung)**
- Nackendrücken, Latzug in den Nacken: einziger Zweck ist `behind_neck`, gleichwertige Varianten vor dem Kopf sind da.
- Aufrechtes Rudern: Abspreizen mit Innenrotation, dafür gibt es keinen Tag; es wäre unmarkiert.
- Kurzhantel-Überzüge, Arnold Press, Schrägbank-Curls: grenzwertige Schulterstellungen, gleichwertige Übungen sind da.
- Adduktion (Maschine): kein Muskel-Key für Adduktoren; ein neuer Muskel ist ein eigenes kleines Paket.
- Goblet-Squat und Rudern mit Kettlebell als eigene Übungen: gleiche Ausführung wie `gs` und `kr`, daher dort `gear` „Kurzhantel oder Kettlebell“.
- Kettlebell-Drücken, Clean, Snatch, Halo: Drücken über Kopf bzw. technisch anspruchsvoll ohne Anleitung vor Ort. Der Turkish Get-up bleibt als einzige Kettlebell-Übung mit Last über Kopf drin, aber unter Meiden der Schulterregel und mit „erst ohne Gewicht üben“ im Hilfetext; er ist langsam und ohne Schwung.
- Handstand-Liegestütz: über Kopf mit vollem Körpergewicht, für einen Katalog ohne Betreuung zu riskant.
- Sprungkniebeugen, Ausfallschritt-Sprünge, Seilspringen: `impact` wie Burpee und Hampelmann, kein Mehrwert; Seilspringen bräuchte einen weiteren Ausrüstungswert (später additiv möglich).
- Beinstrecken mit Band: Ausführung im Stehen bzw. Sitzen ohne Polster wenig verbreitet; Kniebeugen und Ausfallschritte decken den Quadrizeps ab.
- Enge („Diamant“-)Liegestütz: Dublette zu `lse`.
- Rudern mit Handtuch an der Tür, Übungen am Schlingentrainer: Tür als Gegenlast unsicher bzw. eigener Ausrüstungswert nötig; Ringe und Schlingentrainer stehen im Hilfetext von `eg_rudern`. Folgearbeit.

### 2.4 Hilfetexte

Format je Übung: **key · Name** – `hint`, danach Gerät (G), Ausführung (A), Schulter (S), Fehler (F). Alle Texte allgemeines Trainingswissen, nicht fachlich geprüft. Die Texte der Studio-Übungen sind aus v1 übernommen; geändert sind nur Landmine (hint, Schulter-Satz vorne), Schulterdrücken KH, Konzentrations-Curls und Kickback (Stuhl), RDL KH und Farmer's Walk (Kettlebell), Dips an Bank oder Stuhl, Klimmzüge, Rudern unter der Stange und Liegestütz (Hinweise auf die Zuhause-Varianten), dazu aus der Gegenprüfung (1.2) Frontkniebeuge (Schulter-Satz), Trizepsstrecken über dem Kopf (Stuhl) und Klimmzüge (Türrahmen-Stange). Die vier umbenannten v1-Übungen stehen unter „Eigengewicht zuhause“.

#### Langhantel und SZ

**lh_bank · Bankdrücken (Langhantel)** – hint: „Gesamtgewicht inkl. Stange; Stange zur unteren Brust“
- G: Flachbank mit Ablage und Langhantel (meist 20 kg). Bei schweren Sätzen mit Sicherheitsablagen oder Partner. Scheiben: im Sheet „Verlauf und Notiz“ unter „Mit Scheiben beladen“ einrichten.
- A:
  1. Hinlegen, Augen unter der Stange, Füße fest am Boden.
  2. Griff etwa 1,5 × schulterbreit, Schulterblätter zusammen und nach unten.
  3. Stange kontrolliert zur unteren Brust senken, Ellbogen etwa 45–70° vom Körper.
  4. Nach oben drücken, das Gesäß bleibt auf der Bank.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Zieht es vorne in der Schulter, enger greifen oder Brustpresse wählen.
- F: Stange prallt von der Brust ab · Ellbogen 90° abgespreizt · Gesäß hebt ab

**lh_schraeg · Schrägbankdrücken (Langhantel)** – hint: „Bank etwa 30°, Stange zur oberen Brust“
- G: Schrägbank mit Ablage (30–45°), Langhantel.
- A:
  1. Lehne auf etwa 30° stellen.
  2. Griff etwa 1,5 × schulterbreit, Schulterblätter zurück.
  3. Stange zur oberen Brust senken.
  4. Hochdrücken, bis die Stange über den Schultern steht.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Je steiler die Bank, desto näher am Drücken über Kopf.
- F: Bank zu steil · Hohlkreuz · Ellbogen weit abgespreizt

**lh_eng · Enges Bankdrücken (Langhantel)** – hint: „Griff schulterbreit, Ellbogen nah am Körper“
- G: Flachbank mit Ablage, Langhantel oder SZ-Stange.
- A:
  1. Griff etwa schulterbreit, nicht enger.
  2. Stange zur unteren Brust senken, Ellbogen bleiben nah am Körper.
  3. Hochdrücken, Handgelenke gerade.
- S: Nur so tief, wie es ohne Ziehen vorne in der Schulter geht.
- F: Zu eng gegriffen, Handgelenke knicken · Ellbogen gehen nach außen · Stange prallt ab

**lh_kniebeuge · Kniebeuge (Langhantel)** – hint: „Stange auf dem oberen Rücken, nicht auf dem Nacken“
- G: Kniebeugenständer (Rack) mit Sicherheitsablagen, Langhantel. Gesamtgewicht eintragen.
- A:
  1. Stange auf den oberen Rücken legen, Füße etwa schulterbreit, Zehen leicht nach außen.
  2. Bauch anspannen, Brust aufrecht, Hüfte nach hinten-unten.
  3. So tief gehen, wie der Rücken gerade bleibt; Knie zeigen in Richtung der Zehen.
  4. Über die ganze Fußsohle hochdrücken.
- S: Die Hände halten die Stange mit abgespreizten, außenrotierten Armen. Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Breiter greifen hilft oft; sonst Goblet-Squat oder Beinpresse.
- F: Knie fallen nach innen · Fersen heben ab · Rücken rundet unten

**lh_front · Frontkniebeuge (Langhantel)** – hint: „Stange vorne auf den Schultern, Ellbogen hoch“
- G: Rack mit Sicherheitsablagen, Langhantel.
- A:
  1. Stange vorne auf die Schultern legen, Ellbogen nach vorne-oben.
  2. Oberkörper aufrecht, Bauch fest.
  3. Senkrecht nach unten gehen, die Knie dürfen über die Zehen.
  4. Hochdrücken, Ellbogen bleiben oben.
- S: Die Ellbogen stehen vorne hoch, der Arm kommt über Schulterhöhe. Bei einer Schulter-Einschränkung vorher klären. Zieht es in Handgelenk oder Schulter, die Arme vor der Brust kreuzen (Kreuzgriff); die Stange liegt auf den Schultern, die Hände halten sie nur.
- F: Ellbogen sinken, Stange rollt nach vorne · Rücken rundet · zu schwer begonnen

**lh_kreuz · Kreuzheben (Langhantel)** – hint: „Vom Boden, Rücken gerade, Stange nah am Körper“
- G: Langhantel mit Scheiben, Plattform oder freie Fläche.
- A:
  1. Füße hüftbreit, Stange über der Fußmitte.
  2. Hüfte nach hinten, Stange schulterbreit greifen, Rücken gerade, Brust raus.
  3. Stange nah an den Beinen hochziehen, bis Hüfte und Knie gestreckt sind.
  4. Ablegen: erst Hüfte nach hinten, dann Knie beugen.
- S: Arme hängen gestreckt, Schultern bleiben unten. Nicht mit den Armen ziehen.
- F: Rücken rundet · Stange entfernt sich vom Körper · oben ins Hohlkreuz lehnen

**lh_rdl · Rumänisches Kreuzheben (Langhantel)** – hint: „Knie leicht gebeugt, Hüfte nach hinten“
- G: Langhantel, Start im Stehen (aus dem Rack).
- A:
  1. Aufrecht stehen, Stange schulterbreit vor den Oberschenkeln.
  2. Knie leicht beugen und so lassen.
  3. Hüfte nach hinten schieben, Stange an den Beinen entlang bis knapp unter die Knie.
  4. Mit dem Gesäß zurück in den Stand.
- S: Arme hängen, Schultern unten.
- F: Rücken rundet · Knie beugen immer weiter, es wird eine Kniebeuge · Stange weit vom Körper

**lh_goodm · Good Morning (Langhantel)** – hint: „Leicht beginnen, Stange auf dem oberen Rücken“
- G: Rack, Langhantel.
- A:
  1. Stange wie bei der Kniebeuge auf den oberen Rücken legen.
  2. Knie leicht beugen.
  3. Hüfte nach hinten schieben, den geraden Oberkörper nach vorne neigen, bis hinten im Oberschenkel Spannung kommt.
  4. Mit dem Gesäß aufrichten.
- S: Die Stange wird wie bei der Kniebeuge gehalten. Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären.
- F: Rücken rundet · zu tief · zu schwer

**lh_rudern · Rudern vorgebeugt (Langhantel)** – hint: „Oberkörper etwa 45° vor, Stange zum Bauch“
- G: Langhantel oder SZ-Stange.
- A:
  1. Knie leicht beugen, den geraden Oberkörper etwa 45° nach vorne neigen.
  2. Stange schulterbreit greifen, Arme hängen.
  3. Stange zum Bauchnabel ziehen, Schulterblätter zusammen.
  4. Langsam ablassen, der Oberkörper bleibt ruhig.
- S: Ellbogen nah am Körper führen, nicht weit abspreizen.
- F: Mit Schwung aufrichten · Rücken rundet · Schultern ziehen zu den Ohren

**lh_schulter · Schulterdrücken stehend (Langhantel)** – hint: „Drücken über Kopf, Stange vor dem Kopf“
- G: Rack, Langhantel.
- A:
  1. Stange auf Höhe der Schlüsselbeine, Griff knapp schulterbreit.
  2. Bauch und Gesäß anspannen.
  3. Stange senkrecht über den Kopf drücken, den Kopf kurz zurücknehmen.
  4. Kontrolliert zurück zu den Schlüsselbeinen.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Nie hinter den Nacken.
- F: Hohlkreuz · Schwung aus den Beinen · Stange vor dem Körper statt über dem Kopf

**lh_curl · Bizeps-Curls (Langhantel)** – hint: „Ellbogen am Körper, ohne Schwung“
- G: Langhantel, leicht beginnen.
- A:
  1. Aufrecht stehen, Stange schulterbreit im Untergriff.
  2. Ellbogen am Körper, Unterarme hochbeugen.
  3. Oben kurz halten.
  4. Langsam ablassen, bis die Arme fast gestreckt sind.
- S: Ellbogen bleiben unten, Schultern ruhig.
- F: Schwung aus dem Rücken · Ellbogen wandern nach vorne · zu schnell ablassen

**lh_hipthrust · Hip Thrust (Langhantel)** – hint: „Schultern auf der Bank, Polster um die Stange“
- G: Flachbank, Langhantel mit Polster.
- A:
  1. Oberen Rücken an die Bankkante legen, Stange über der Hüfte, Füße hüftbreit.
  2. Gesäß anspannen und die Hüfte heben, bis Schultern, Hüfte und Knie eine Linie bilden.
  3. Oben 1 Sekunde halten, Kinn leicht zur Brust.
  4. Langsam absenken.
- S: Die Hände halten die Stange nur fest.
- F: Hohlkreuz oben · Füße zu weit vorn · Knie fallen nach innen

**lh_ausfall · Ausfallschritte (Langhantel)** – hint: „Stange auf dem oberen Rücken, Wdh je Bein“
- G: Rack, Langhantel, Platz für einen großen Schritt.
- A:
  1. Stange wie bei der Kniebeuge auf den oberen Rücken legen.
  2. Großer Schritt nach vorne, beide Knie beugen, bis das hintere knapp über dem Boden ist.
  3. Über die vordere Ferse zurück in den Stand.
  4. Alle Wiederholungen einer Seite, dann wechseln.
- S: Die Stange wird wie bei der Kniebeuge gehalten. Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären oder Kurzhanteln nehmen.
- F: Vorderes Knie fällt nach innen · zu kurzer Schritt · Oberkörper kippt

**lh_landmine · Landmine-Drücken einarmig (Langhantel)** – hint: „Drücken über Kopf, schräg nach vorne-oben; nur die Scheiben eintragen“
- G: Langhantel mit einem Ende in einer Landmine-Halterung oder Ecke. Eingetragen wird nur das Gewicht der Scheiben (Scheibenrechner: Leergewicht 0, eine Seite).
- A:
  1. Schrittstellung, das Stangenende in einer Hand vor der Schulter.
  2. Schräg nach vorne-oben drücken, bis der Arm fast gestreckt ist.
  3. Langsam zurück zur Schulter.
  4. Alle Wiederholungen, dann Seite wechseln.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Der Weg geht schräg statt senkrecht über Kopf, der Arm kommt aber über Schulterhöhe.
- F: Rumpf dreht mit · Hohlkreuz · Schulter zieht zum Ohr

**sz_curl · Bizeps-Curls (SZ-Stange)** – hint: „Schräger Griff schont die Handgelenke“
- G: SZ-Stange (Leergewicht meist 7–12 kg). Gesamtgewicht eintragen; im Scheibenrechner das Leergewicht anpassen.
- A:
  1. Aufrecht stehen, SZ-Stange an den schrägen Griffstellen.
  2. Ellbogen am Körper, Unterarme hochbeugen.
  3. Oben kurz halten, langsam ablassen.
- S: Ellbogen bleiben unten, Schultern ruhig.
- F: Schwung aus dem Rücken · Ellbogen wandern nach vorne · Handgelenke knicken ab

**sz_scott · Scott-Curls (SZ-Stange)** – hint: „Oberarme flach auf dem Pult“
- G: Scott-Pult (Preacher-Bank), SZ-Stange.
- A:
  1. Sitz so einstellen, dass die Achseln an der Pultkante liegen.
  2. Oberarme ganz auflegen.
  3. Stange hochbeugen, oben kurz halten.
  4. Langsam ablassen, unten nicht ganz durchstrecken.
- S: Schultern locker, nicht nach vorne fallen lassen.
- F: Gesäß hebt ab · unten fallen lassen · Schwung

**sz_french · French Press liegend (SZ-Stange)** – hint: „Oberarme ruhig, Stange zur Stirn“
- G: Flachbank, SZ-Stange.
- A:
  1. Hinlegen, Stange mit gestreckten Armen über der Brust.
  2. Oberarme leicht Richtung Kopf neigen und dort halten.
  3. Nur die Ellbogen beugen, Stange zur Stirn.
  4. Strecken, ohne die Ellbogen nach außen zu drehen.
- S: Die Oberarme stehen etwa senkrecht oder leicht über Kopf. Bei einer Schulter-Einschränkung vorher klären; Trizepsdrücken am Kabel ist die schonendere Wahl.
- F: Ellbogen gehen auseinander · Oberarme bewegen mit · zu schwer

#### Kurzhantel

**kh_bank · Bankdrücken (Kurzhantel)** – hint: „Gewicht einer Hantel eintragen“
- G: Flachbank, zwei Kurzhanteln. Eingetragen wird das Gewicht einer Hantel.
- A:
  1. Mit den Hanteln auf den Oberschenkeln setzen und zurücklegen.
  2. Hanteln über der Brust, Handflächen zu den Füßen oder leicht zueinander.
  3. Senken, bis die Ellbogen etwa auf Höhe der Bank sind.
  4. Hochdrücken, oben nicht zusammenschlagen.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Hanteln erlauben mehr Tiefe als eine Stange: nicht tiefer als die Bank.
- F: Zu tief · Ellbogen 90° abgespreizt · Hanteln unkontrolliert ablegen

**kh_schraeg · Schrägbankdrücken (Kurzhantel)** – hint: „Bank etwa 30°, Gewicht einer Hantel“
- G: Schrägbank, zwei Kurzhanteln.
- A:
  1. Lehne auf etwa 30°.
  2. Hanteln über der oberen Brust, Handflächen leicht zueinander.
  3. Senken, bis die Ellbogen etwa auf Höhe der Lehne sind.
  4. Hochdrücken.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Nicht tiefer als die Lehne; je steiler die Bank, desto näher am Drücken über Kopf.
- F: Zu tief · Bank zu steil · Hohlkreuz

**kh_fly · Fliegende (Kurzhantel)** – hint: „Arme leicht gebeugt, nur bis zur Körperlinie“
- G: Flachbank, zwei leichte Kurzhanteln.
- A:
  1. Hanteln über der Brust, Ellbogen leicht gebeugt.
  2. Arme im Bogen seitlich senken, bis die Ellbogen auf Höhe der Körperlinie sind.
  3. Im selben Bogen zurück, die Brust zieht die Arme zusammen.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Nicht unter die Körperlinie sinken lassen.
- F: Zu tief · Arme gestreckt · zu schwer, es wird ein Drücken

**kh_schulter · Schulterdrücken sitzend (Kurzhantel)** – hint: „Drücken über Kopf, Lehne fast senkrecht“
- G: Bank mit fast senkrechter Lehne oder stabiler Stuhl mit Lehne, zwei Kurzhanteln. Gewicht einer Hantel eintragen.
- A:
  1. Aufrecht sitzen, Rücken an der Lehne.
  2. Hanteln auf Schulterhöhe, Ellbogen leicht vor dem Körper.
  3. Über den Kopf drücken, ohne die Hanteln zusammenzuschlagen.
  4. Langsam zurück auf Schulterhöhe.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären.
- F: Hohlkreuz · Ellbogen weit hinter dem Körper · zu tief ablassen

**kh_seit · Seitheben (Kurzhantel)** – hint: „Nur bis knapp unter Schulterhöhe“
- G: Zwei leichte Kurzhanteln.
- A:
  1. Leicht vorgeneigt stehen, Hanteln neben dem Körper.
  2. Arme mit leicht gebeugten Ellbogen seitlich heben, bis knapp unter Schulterhöhe.
  3. Handrücken zeigt nach oben, Daumen nicht nach oben drehen.
  4. Langsam ablassen.
- S: Nicht über Schulterhöhe heben, leichtes Gewicht.
- F: Schwung aus dem Rumpf · Schultern ziehen hoch · zu schwer

**kh_front · Frontheben (Kurzhantel)** – hint: „Nur bis Schulterhöhe, abwechselnd“
- G: Zwei leichte Kurzhanteln.
- A:
  1. Aufrecht stehen, Hanteln vor den Oberschenkeln.
  2. Einen Arm gestreckt nach vorne heben, bis knapp unter Schulterhöhe.
  3. Langsam ablassen, dann der andere Arm.
- S: Nicht über Schulterhöhe heben.
- F: Schwung aus dem Rücken · über Schulterhöhe · zu schwer

**kh_revfly · Reverse Fly auf der Schrägbank (Kurzhantel)** – hint: „Brust auf der Lehne, Arme bis zur Körperlinie“
- G: Schrägbank (etwa 30°), zwei leichte Kurzhanteln.
- A:
  1. Mit der Brust auf die Lehne legen, Arme hängen.
  2. Arme leicht gebeugt seitlich heben, Schulterblätter zusammen.
  3. Kurz halten, langsam ablassen.
- S: Nur bis zur Körperlinie, nicht dahinter; leichtes Gewicht.
- F: Schultern ziehen hoch · Schwung · zu weit nach hinten

**kh_rudern_sb · Rudern auf der Schrägbank (Kurzhantel)** – hint: „Brust auf der Lehne, Gewicht einer Hantel“
- G: Schrägbank (etwa 30°), zwei Kurzhanteln.
- A:
  1. Mit der Brust auf die Lehne legen, Arme hängen.
  2. Hanteln Richtung Hüfte ziehen, Schulterblätter zuerst.
  3. Kurz halten, langsam ablassen.
- S: Ellbogen nah am Körper führen.
- F: Brust hebt von der Lehne ab · Schultern ziehen hoch · Schwung

**kh_hammer · Hammer-Curls (Kurzhantel)** – hint: „Daumen oben, Ellbogen am Körper“
- G: Zwei Kurzhanteln. Gewicht einer Hantel eintragen.
- A:
  1. Aufrecht stehen, Handflächen zeigen zueinander.
  2. Ellbogen am Körper, Unterarme hochbeugen.
  3. Oben kurz halten, langsam ablassen.
- S: Schultern ruhig, Ellbogen bleiben unten.
- F: Schwung · Ellbogen wandern nach vorne · Handgelenk knickt ab

**kh_konz · Konzentrations-Curls (Kurzhantel)** – hint: „Ellbogen innen am Oberschenkel“
- G: Bank oder Stuhl, eine Kurzhantel.
- A:
  1. Sitzen, Ellbogen innen am Oberschenkel abstützen.
  2. Hantel langsam hochbeugen, oben kurz halten.
  3. Langsam ablassen; alle Wiederholungen, dann Seite wechseln.
- S: Schulter locker, nicht mitdrehen.
- F: Oberkörper hilft mit · unten fallen lassen · Ellbogen rutscht weg

**kh_kickback · Trizeps-Kickback (Kurzhantel)** – hint: „Oberarm parallel zum Boden, nur strecken“
- G: Bank oder stabiler Stuhl zum Abstützen, eine Kurzhantel.
- A:
  1. Eine Hand und ein Knie auf der Bank, Rücken gerade.
  2. Oberarm neben dem Körper, etwa parallel zum Boden.
  3. Unterarm nach hinten strecken, kurz halten.
  4. Langsam zurück; Seite wechseln.
- S: Oberarm nicht über die Körperlinie nach hinten ziehen.
- F: Oberarm sinkt ab · Schwung · Rücken rundet

**kh_trizeps_ok · Trizepsstrecken über dem Kopf (Kurzhantel)** – hint: „Ellbogen zeigen nach vorne-oben“
- G: Eine Kurzhantel, mit beiden Händen gehalten; Bank mit Lehne oder stabiler Stuhl mit Lehne.
- A:
  1. Aufrecht sitzen, Hantel mit beiden Händen über dem Kopf.
  2. Nur die Ellbogen beugen, Hantel hinter den Kopf senken.
  3. Wieder strecken, Oberarme bleiben ruhig.
- S: Arme über Kopf. Bei einer Schulter-Einschränkung vorher klären; Trizepsdrücken am Kabel ist die schonendere Wahl.
- F: Ellbogen gehen weit auseinander · Hohlkreuz · zu tief

**kh_rdl · Rumänisches Kreuzheben (Kurzhantel)** – hint: „Hanteln an den Beinen entlang, Hüfte nach hinten“
- G: Zwei Kurzhanteln oder Kettlebells. Gewicht einer Hantel eintragen.
- A:
  1. Aufrecht stehen, Hanteln vor den Oberschenkeln, Knie leicht gebeugt.
  2. Hüfte nach hinten schieben, Hanteln an den Beinen entlang bis knapp unter die Knie.
  3. Rücken bleibt gerade.
  4. Mit dem Gesäß zurück in den Stand.
- S: Arme hängen, Schultern unten.
- F: Rücken rundet · Knie beugen immer weiter · Hanteln weit vom Körper

**kh_shrug · Shrugs (Kurzhantel)** – hint: „Schultern gerade nach oben, nicht kreisen“
- G: Zwei Kurzhanteln. Gewicht einer Hantel eintragen.
- A:
  1. Aufrecht stehen, Hanteln neben dem Körper.
  2. Schultern gerade Richtung Ohren ziehen, kurz halten.
  3. Langsam ablassen.
- S: Nicht mit den Schultern kreisen, Arme bleiben locker.
- F: Kreisen · Ellbogen beugen · Kopf nach vorne schieben

**kh_farmer · Farmer's Walk** – hint: „Sekunden gehen; Zusatzgewicht = je Hand“
- G: Zwei schwere Kurzhanteln oder Kettlebells, freie Gehstrecke. Erfasst wird die Zeit, als Zusatzgewicht das Gewicht je Hand.
- A:
  1. Hanteln mit geradem Rücken aufnehmen.
  2. Aufrecht und mit kurzen Schritten gehen, Bauch fest.
  3. Vor dem Ablegen anhalten, Hanteln mit geradem Rücken abstellen.
- S: Schultern unten und zurück, nicht hängen lassen.
- F: Rücken rundet beim Aufnehmen · Oberkörper kippt zur Seite · zu lange Schritte

#### Kabel

**kb_crossover · Crossover (Kabel)** – hint: „Rollen auf Schulterhöhe, nur bis zur Körperlinie“
- G: Kabelturm mit zwei Rollen auf etwa Schulterhöhe, Einhandgriffe.
- A:
  1. Mittig stehen, Schrittstellung, Griffe in beiden Händen.
  2. Arme leicht gebeugt im Bogen vor der Brust zusammenführen.
  3. Kurz halten, langsam zurück, bis die Ellbogen auf Höhe der Körperlinie sind.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Die Arme nicht hinter die Körperlinie ziehen lassen.
- F: Zu weit zurück · Arme gestreckt · Oberkörper pendelt

**kb_seit · Seitheben einarmig (Kabel)** – hint: „Rolle unten, nur bis knapp unter Schulterhöhe“
- G: Kabelzug mit Einhandgriff, Rolle unten.
- A:
  1. Seitlich zum Kabel stehen, Griff in der entfernten Hand.
  2. Arm leicht gebeugt seitlich heben, bis knapp unter Schulterhöhe.
  3. Langsam zurück; alle Wiederholungen, dann Seite wechseln.
- S: Nicht über Schulterhöhe heben, leichtes Gewicht.
- F: Oberkörper neigt sich weg · Schulter zieht hoch · Schwung

**kb_armzug · Latzug mit gestreckten Armen (Kabel)** – hint: „Arme fast gestreckt, Stange zu den Oberschenkeln“
- G: Kabelzug mit Stange oder Seil, Rolle oben.
- A:
  1. Einen Schritt vom Kabel weg, leicht vorgeneigt, Arme fast gestreckt vor dem Kopf.
  2. Stange im Bogen zu den Oberschenkeln ziehen, Schulterblätter nach unten.
  3. Langsam zurück, bis die Arme auf Kopfhöhe sind.
- S: Start mit Armen über Schulterhöhe. Bei einer Schulter-Einschränkung vorher klären; nicht weiter als bis Kopfhöhe zurück.
- F: Ellbogen beugen, es wird ein Trizepsdrücken · Hohlkreuz · zu weit zurück

**kb_crunch · Crunch kniend (Kabel)** – hint: „Rumpf einrollen, Hüfte bleibt ruhig“
- G: Kabelzug mit Seil, Rolle oben.
- A:
  1. Vor dem Kabel knien, Seilenden neben dem Kopf.
  2. Rumpf nach unten einrollen, als ob die Ellbogen zu den Knien wollen.
  3. Langsam aufrollen, die Hüfte bewegt sich kaum.
- S: Die Hände bleiben am Kopf; nicht mit den Armen ziehen.
- F: Aus der Hüfte statt aus dem Rumpf · mit den Armen ziehen · zu schwer

**kb_kickback · Gesäß-Kickback (Kabel)** – hint: „Fußmanschette, Bein nach hinten, kein Hohlkreuz“
- G: Kabelzug mit Fußmanschette, Rolle unten.
- A:
  1. Vor dem Kabel stehen, mit beiden Händen festhalten, leicht vorgeneigt.
  2. Bein mit leicht gebeugtem Knie nach hinten führen, Gesäß anspannen.
  3. Kurz halten, langsam zurück; alle Wiederholungen, dann Seite wechseln.
- S: Hände halten sich nur fest.
- F: Hohlkreuz · Schwung · Oberkörper dreht mit

#### Maschine und Multipresse

**ma_butterfly · Butterfly (Maschine)** – hint: „Griffe nicht hinter die Körperlinie“
- G: Butterfly-Maschine (Pec-Deck), Sitz so, dass die Griffe auf Brusthöhe sind.
- A:
  1. Rücken an die Lehne, Griffe auf Brusthöhe.
  2. Arme im Bogen vor der Brust zusammenführen.
  3. Kurz halten, langsam zurück bis zur Körperlinie.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Startposition so einstellen, dass die Arme nicht hinter die Körperlinie gezogen werden.
- F: Startposition zu weit hinten · Schultern nach vorne · Schwung

**ma_schulter · Schulterpresse (Maschine)** – hint: „Drücken über Kopf, Griffe auf Schulterhöhe“
- G: Schulterpresse-Maschine.
- A:
  1. Sitz so einstellen, dass die Griffe auf Schulterhöhe sind.
  2. Rücken an die Lehne, Bauch fest.
  3. Griffe nach oben drücken, ohne die Ellbogen ganz durchzudrücken.
  4. Langsam zurück auf Schulterhöhe.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären.
- F: Hohlkreuz · zu tief ablassen · Schultern ziehen hoch

**ma_hack · Hackenschmidt-Kniebeuge (Maschine)** – hint: „Rücken am Polster, Füße mittig“
- G: Hackenschmidt-Maschine mit Schulterpolstern.
- A:
  1. Rücken ans Polster, Schultern unter die Polster, Füße hüftbreit mittig.
  2. Sicherung lösen, Knie beugen, bis etwa 90° oder so tief, wie das Becken am Polster bleibt.
  3. Über die ganze Fußsohle hochdrücken, oben nicht durchstrecken.
- S: Griffe nur locker halten.
- F: Becken löst sich vom Polster · Knie fallen nach innen · Fersen heben ab

**ma_beinb_l · Beinbeuger liegend (Maschine)** – hint: „Becken bleibt auf dem Polster“
- G: Beinbeuger-Maschine im Liegen (Leg Curl), Polster über den Fersen.
- A:
  1. Bauchlage, Knie knapp über der Polsterkante, Drehachse auf Kniehöhe.
  2. Unterschenkel zum Gesäß beugen, kurz halten.
  3. Langsam zurück, Knie nicht ganz durchstrecken.
- S: Griffe nur locker halten.
- F: Becken hebt ab · Schwung · zu schnell zurück

**ma_abd · Abduktion (Maschine)** – hint: „Langsam öffnen und schließen“
- G: Abduktoren-Maschine, Polster außen an den Knien.
- A:
  1. Aufrecht sitzen, Rücken an der Lehne.
  2. Beine gegen die Polster nach außen öffnen, kurz halten.
  3. Langsam zurück, die Gewichte nicht aufschlagen lassen.
- S: Griffe nur locker halten.
- F: Schwung · Oberkörper lehnt sich vor · zu schnell zurück

**ma_waden_st · Wadenheben stehend (Maschine)** – hint: „Schulterpolster, Knie fast gestreckt“
- G: Wadenmaschine im Stehen mit Schulterpolstern.
- A:
  1. Schultern unter die Polster, Fußballen auf die Kante.
  2. Knie fast gestreckt, so hoch wie möglich auf die Fußballen.
  3. Oben kurz halten, langsam tief absenken.
- S: Last liegt auf den Schultern; ohne das die Wadenmaschine sitzend oder die Beinpresse nehmen.
- F: Federn · Knie beugen mit · zu kleiner Weg

**ma_waden_si · Wadenheben sitzend (Maschine)** – hint: „Polster auf den Oberschenkeln“
- G: Wadenmaschine im Sitzen.
- A:
  1. Fußballen auf die Kante, Polster auf die Oberschenkel nahe den Knien.
  2. Fersen so hoch wie möglich heben, kurz halten.
  3. Langsam tief absenken.
- S: Keine Last auf den Schultern.
- F: Federn · zu kleiner Weg · zu schnell

**ma_mp_kb · Kniebeuge (Multipresse)** – hint: „Stange auf dem oberen Rücken, Sicherung einstellen“
- G: Multipresse (Smith Machine). Die Stange hat je nach Gerät ein anderes Leergewicht; im Scheibenrechner anpassen.
- A:
  1. Stange auf den oberen Rücken, Füße etwas vor der Stange, schulterbreit.
  2. Sicherungshaken einstellen, Stange aushaken.
  3. Hüfte und Knie beugen, so tief, wie der Rücken gerade bleibt.
  4. Hochdrücken, oben einhaken.
- S: Gehalten wird wie bei der Kniebeuge mit Langhantel. Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären.
- F: Füße zu weit hinten · Knie fallen nach innen · Fersen heben ab

**ma_mp_bank · Bankdrücken (Multipresse)** – hint: „Sicherung auf Brusthöhe einstellen“
- G: Multipresse mit Flachbank. Leergewicht der Stange je nach Gerät.
- A:
  1. Bank so stellen, dass die Stange über der unteren Brust läuft.
  2. Griff etwa 1,5 × schulterbreit, Schulterblätter zurück.
  3. Stange kontrolliert zur Brust senken.
  4. Hochdrücken, oben einhaken.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Zieht es, enger greifen oder Brustpresse wählen.
- F: Bank falsch unter der Stange · Ellbogen 90° abgespreizt · Gesäß hebt ab

**ma_dips · Dips (Maschine)** – hint: „Ellbogen nach hinten, nicht zu tief“
- G: Dip-Maschine (sitzend, Griffe neben dem Körper).
- A:
  1. Aufrecht sitzen, Griffe neben der Hüfte.
  2. Griffe nach unten drücken, bis die Arme fast gestreckt sind.
  3. Langsam zurück, nur so weit, wie es ohne Ziehen vorne in der Schulter geht.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Für den Trizeps sind Trizeps-Maschine oder Pushdown die schonendere Wahl.
- F: Zu tief zurück · Schultern ziehen hoch · Oberkörper kippt nach vorne

**ma_bauch · Crunch (Maschine)** – hint: „Rumpf einrollen, nicht ziehen“
- G: Bauchmaschine (Crunch-Maschine).
- A:
  1. Sitz und Polster einstellen, Füße fest.
  2. Rumpf nach vorne einrollen, kurz halten.
  3. Langsam zurück, Spannung halten.
- S: Griffe nur halten, nicht mit den Armen ziehen.
- F: Mit den Armen ziehen · Schwung · zu schwer

#### Eigengewicht

**eg_dips · Dips (Barren)** – hint: „Nur so tief, wie es ohne Ziehen geht“
- G: Barren oder Dip-Station. Eigengewicht.
- A:
  1. Im Stütz auf dem Barren, Arme gestreckt, Schultern unten.
  2. Ellbogen nach hinten beugen, Oberkörper leicht nach vorne.
  3. Senken, bis die Oberarme etwa waagrecht sind.
  4. Hochdrücken.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Nicht tiefer als waagrechte Oberarme.
- F: Zu tief · Schultern ziehen zu den Ohren · Schwung mit den Beinen

**eg_bankdips · Dips an Bank oder Stuhl** – hint: „Hände hinter dir auf der Kante, nicht zu tief“
- G: Flachbank oder stabiler Stuhl (an der Wand). Eigengewicht.
- A:
  1. Hände schulterbreit hinter dir auf die Bankkante, Beine angewinkelt.
  2. Ellbogen nach hinten beugen, Gesäß nah an der Bank.
  3. Senken, bis die Oberarme etwa waagrecht sind.
  4. Hochdrücken.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Die Schulter wird hier stark nach hinten gedehnt.
- F: Zu tief · Ellbogen gehen nach außen · Gesäß weit von der Bank

**eg_klimmzug · Klimmzüge** – hint: „Schulterbreit, Brust zur Stange“
- G: Klimmzugstange (auch für den Türrahmen: nur nach Herstellerangabe montiert, vorher mit den Füßen am Boden belasten). Eigengewicht; ohne genug Kraft negative Klimmzüge, Latzug mit Band oder unterstützte Klimmzüge.
- A:
  1. Stange schulterbreit greifen (Ober- oder Untergriff), Arme gestreckt.
  2. Schulterblätter nach unten ziehen.
  3. Hochziehen, bis das Kinn über der Stange ist.
  4. Langsam ablassen, bis die Arme fast gestreckt sind.
- S: Arme über Kopf. Bei einer Schulter-Einschränkung vorher klären. Nur vor dem Kopf, nie in den Nacken.
- F: Schwung mit den Beinen · halbe Wiederholungen · Schultern hängen unten durch

**eg_liegestuetz · Liegestütz** – hint: „Körper gerade, Ellbogen etwa 45°“
- G: Boden. Eigengewicht; zu schwer: auf den Knien oder erhöht an Bank oder Tisch.
- A:
  1. Hände etwas weiter als schulterbreit, Körper in einer Linie.
  2. Ellbogen etwa 45° vom Körper beugen, Brust knapp über den Boden.
  3. Hochdrücken, Bauch fest.
- S: Ellbogen nicht 90° abspreizen.
- F: Hüfte hängt durch · Ellbogen weit abgespreizt · halbe Wiederholungen

**eg_rudern · Rudern unter der Stange** – hint: „Körper gerade, Brust zur Stange“
- G: Stange im Rack bzw. in der Multipresse (etwa hüfthoch), auch Ringe oder Schlingentrainer. Eigengewicht; je flacher der Körper, desto schwerer. Zuhause ohne Stange: Rudern unter dem Tisch.
- A:
  1. Unter die Stange legen, schulterbreit greifen, Fersen am Boden.
  2. Körper in einer Linie, Bauch fest.
  3. Brust zur Stange ziehen, Schulterblätter zusammen.
  4. Langsam ablassen.
- S: Ellbogen nah am Körper führen.
- F: Hüfte hängt durch · Kinn statt Brust zur Stange · Schultern ziehen hoch

**eg_beinheben · Beinheben hängend** – hint: „Ohne Schwung, Becken einrollen“
- G: Klimmzugstange oder Dip-Station mit Armpolstern.
- A:
  1. An die Stange hängen, Schultern aktiv nach unten.
  2. Knie bzw. gestreckte Beine nach oben heben, das Becken rollt ein.
  3. Langsam ablassen, ohne zu schwingen.
- S: Hängen bedeutet Arme über Kopf. Bei einer Schulter-Einschränkung vorher klären; Dead Bug ist die schonende Wahl.
- F: Schwung · nur die Beine heben, Becken bleibt · Schultern hängen durch

**eg_crunch · Crunch am Boden** – hint: „Schultern leicht anheben, Nacken locker“
- G: Matte. Eigengewicht.
- A:
  1. Rückenlage, Füße aufgestellt, Hände an den Schläfen oder vor der Brust.
  2. Schultern einrollend vom Boden heben, unterer Rücken bleibt am Boden.
  3. Kurz halten, langsam ablegen.
- S: Hände nicht hinter dem Kopf verschränken und ziehen.
- F: Am Kopf ziehen · Schwung · zu hoch aufrichten

**eg_seitstuetz · Seitstütz** – hint: „Ellbogen unter der Schulter, Sekunden je Seite“
- G: Matte. Erfasst wird die Zeit je Seite.
- A:
  1. Seitlage, Ellbogen unter der Schulter, Beine gestreckt.
  2. Hüfte heben, bis der Körper eine Linie bildet.
  3. Halten, ruhig atmen; dann Seite wechseln.
- S: Schulter aktiv weg vom Ohr. Drückt es im Schultergelenk, mit Knien am Boden beginnen.
- F: Hüfte sinkt ab · Schulter fällt zum Ohr · Luft anhalten

**eg_twist · Russian Twist** – hint: „Ohne Zusatzgewicht 0 kg eintragen“
- G: Matte, optional Hantelscheibe oder Kurzhantel.
- A:
  1. Sitzen, Knie gebeugt, Oberkörper mit geradem Rücken leicht zurückgelehnt.
  2. Hände bzw. Gewicht vor der Brust.
  3. Oberkörper abwechselnd nach links und rechts drehen.
- S: Gewicht nah am Körper halten.
- F: Rücken rundet · nur die Arme bewegen · zu schnell

#### Kurzhantel (neu)

**kh_boden · Bodendrücken (Kurzhantel)** – hint: „Auf dem Boden liegend, ohne Bank; Gewicht einer Hantel“
- G: Matte, zwei Kurzhanteln. Eingetragen wird das Gewicht einer Hantel. Braucht keine Hantelbank.
- A:
  1. Rückenlage, Knie aufgestellt, Hanteln mit gestreckten Armen über der Brust.
  2. Senken, bis die Oberarme den Boden leicht berühren, Ellbogen etwa 45° vom Körper.
  3. Kurz ablegen, ohne abzuprallen, dann hochdrücken.
- S: Der Boden begrenzt die Tiefe, die Ellbogen kommen nicht hinter die Körperlinie.
- F: Ellbogen schlagen auf · Ellbogen 90° abgespreizt · Hanteln unkontrolliert ablegen

#### Eigengewicht zuhause – Beine und Hüfte

Gemeinsam (G): Wo „ohne Hanteln 0 kg“ steht, ist die Erfassung Gewicht × Wdh; Steigerung zuerst über Wdh („Mehr Wdh: Ziel …“, wie bei 0 kg heute), mit Kurzhanteln über das Gewicht einer Hantel.

**eg_kniebeuge · Kniebeuge (Eigengewicht)** – hint: „Hüfte nach hinten-unten, Fersen am Boden“
- G: Freie Fläche. Eigengewicht; mit Gewicht ist der Goblet-Squat die passende Übung.
- A:
  1. Füße etwa schulterbreit, Zehen leicht nach außen, Arme nach vorne.
  2. Hüfte nach hinten-unten, Brust aufrecht.
  3. So tief gehen, wie der Rücken gerade bleibt und die Fersen am Boden sind.
  4. Über die ganze Fußsohle hochdrücken.
- S: Arme bleiben vor dem Körper, nicht über Kopf.
- F: Knie fallen nach innen · Fersen heben ab · Rücken rundet unten

**eg_ausfall_r · Ausfallschritte rückwärts** – hint: „Schritt nach hinten; ohne Hanteln 0 kg; Wdh je Bein“
- G: Freie Fläche. Optional zwei Kurzhanteln (Gewicht einer Hantel), sonst 0 kg.
- A:
  1. Aufrecht stehen, Gewicht auf einem Bein.
  2. Mit dem anderen Bein einen großen Schritt nach hinten, beide Knie beugen, bis das hintere knapp über dem Boden ist.
  3. Über die vordere Ferse zurück in den Stand.
  4. Alle Wiederholungen, dann Seite wechseln.
- S: Hanteln hängen locker; ohne Hanteln die Hände an die Hüfte.
- F: Vorderes Knie fällt nach innen · Oberkörper kippt nach vorne · hinteres Knie schlägt auf

**eg_ausfall_v · Ausfallschritte vorwärts** (v1 `kh_ausfall`) – hint: „Ohne Hanteln 0 kg; mit Kurzhanteln Gewicht einer Hantel; Wdh je Bein“
- G: Platz für einen großen Schritt. Optional zwei Kurzhanteln oder Kettlebells (Gewicht einer Hantel), sonst 0 kg.
- A:
  1. Aufrecht stehen, Hände an der Hüfte oder Hanteln neben dem Körper.
  2. Großer Schritt nach vorne, beide Knie beugen, bis das hintere knapp über dem Boden ist.
  3. Über die vordere Ferse zurück in den Stand.
  4. Alle Wiederholungen einer Seite, dann wechseln.
- S: Hanteln hängen locker, Schultern unten.
- F: Vorderes Knie fällt nach innen · zu kurzer Schritt · Oberkörper kippt

**eg_ausfall_s · Seitliche Ausfallschritte** – hint: „Schritt zur Seite, das andere Bein bleibt gestreckt; Wdh je Seite“
- G: Freie Fläche. Optional eine Kurzhantel vor der Brust (Gewicht eintragen), sonst 0 kg.
- A:
  1. Füße hüftbreit, Hände bzw. Hantel vor der Brust.
  2. Großer Schritt zur Seite, Hüfte nach hinten, das Knie über dem Fuß beugen; das andere Bein bleibt gestreckt.
  3. Über die Ferse zurück in den Stand.
  4. Alle Wiederholungen, dann Seite wechseln.
- S: Hantel nah am Körper halten.
- F: Knie fällt nach innen · Ferse hebt ab · Rücken rundet

**eg_bulgar · Bulgarian Split Squat** (v1 `kh_bulgar`) – hint: „Hinterer Fuß erhöht; ohne Hanteln 0 kg; Wdh je Bein“
- G: Bank, stabiler Stuhl an der Wand oder Stufe. Optional zwei Kurzhanteln (Gewicht einer Hantel), sonst 0 kg.
- A:
  1. Hinteren Fußrücken auf die Erhöhung legen, vorderer Fuß gut einen Schritt davor.
  2. Senkrecht nach unten gehen, bis das vordere Knie etwa 90° gebeugt ist.
  3. Über die ganze vordere Fußsohle hochdrücken.
  4. Alle Wiederholungen, dann Seite wechseln.
- S: Hanteln hängen locker. Ohne Hanteln beginnen, wenn das Gleichgewicht fehlt.
- F: Vorderer Fuß zu nah an der Erhöhung · Knie fällt nach innen · Oberkörper kippt

**eg_stepup · Step-ups** (v1 `kh_stepup`) – hint: „Stufe etwa kniehoch oder niedriger; Wdh je Bein“
- G: Stabiler Kasten, Bank, Stuhl an der Wand oder Treppenstufe. Optional zwei Kurzhanteln (Gewicht einer Hantel), sonst 0 kg.
- A:
  1. Einen Fuß ganz auf die Stufe stellen.
  2. Über diesen Fuß hochdrücken, ohne mit dem hinteren Bein abzuspringen.
  3. Kontrolliert zurück, das Arbeitsbein bleibt oben.
  4. Alle Wiederholungen, dann Seite wechseln.
- S: Hanteln hängen locker, Schultern unten. Wer sich festhalten will, nimmt die Treppe mit Geländer und keine Hanteln.
- F: Abspringen vom hinteren Bein · Knie fällt nach innen · Stufe zu hoch

**eg_wandsitz · Wandsitzen** – hint: „Rücken an der Wand, Knie etwa 90°; Sekunden“
- G: Glatte Wand. Erfasst wird die Haltezeit; Zusatzgewicht optional auf den Oberschenkeln.
- A:
  1. Rücken an die Wand, Füße etwa einen Schritt vor der Wand, hüftbreit.
  2. An der Wand hinabgleiten, bis die Knie etwa 90° gebeugt sind (anfangs höher bleiben).
  3. Halten, ruhig atmen.
  4. Mit den Beinen wieder hochschieben.
- S: Hände auf den Oberschenkeln oder locker neben dem Körper.
- F: Füße zu nah an der Wand · Knie fallen nach innen · Luft anhalten

**eg_waden1 · Wadenheben einbeinig** (v1 `kh_waden`) – hint: „Auf einer Stufe, festhalten; ohne Hantel 0 kg“
- G: Stufe oder Treppe zum Festhalten. Optional eine Kurzhantel (Gewicht eintragen), sonst 0 kg.
- A:
  1. Fußballen auf die Kante, Ferse frei, mit der freien Hand festhalten.
  2. Langsam so hoch wie möglich auf den Fußballen, oben kurz halten.
  3. Langsam absenken, bis die Ferse leicht unter die Kante sinkt.
  4. Alle Wiederholungen, dann Seite wechseln.
- S: Keine Last auf den Schultern.
- F: Federn statt ruhig · Knie beugen mit · zu kleiner Weg

**eg_bridge1 · Hüftheben einbeinig** – hint: „Ein Fuß am Boden, Becken bleibt gerade; Wdh je Seite“
- G: Matte. Eigengewicht.
- A:
  1. Rückenlage, ein Fuß nah am Gesäß, das andere Bein angezogen oder gestreckt.
  2. Über die Ferse des Standbeins die Hüfte heben, bis Schulter, Hüfte und Knie eine Linie bilden.
  3. Oben kurz halten, langsam ablegen.
  4. Alle Wiederholungen, dann Seite wechseln.
- S: Arme liegen neben dem Körper.
- F: Becken kippt zur Seite · Hohlkreuz oben · Schwung

**eg_rdl1 · Kreuzheben einbeinig** – hint: „Standbein leicht gebeugt, Hüfte nach hinten; ohne Hantel 0 kg“
- G: Freie Fläche, zum Festhalten eine Wand. Optional eine Kurzhantel oder Kettlebell (Gewicht eintragen), sonst 0 kg.
- A:
  1. Auf einem Bein stehen, Knie leicht gebeugt.
  2. Oberkörper mit geradem Rücken nach vorne neigen, das freie Bein geht gestreckt nach hinten.
  3. So weit, bis hinten im Oberschenkel Spannung kommt; die Hüfte bleibt waagrecht.
  4. Mit dem Gesäß aufrichten. Alle Wiederholungen, dann Seite wechseln.
- S: Hantel hängt locker, Schultern unten.
- F: Rücken rundet · Hüfte dreht auf · Standbein streckt durch

**eg_nordic · Nordic Curl** – hint: „Fersen fixiert, so langsam wie möglich nach vorne ablassen“
- G: Weiche Unterlage unter den Knien, Fersen fest fixiert (Partner, Sprossenwand oder ein schweres Möbel, das sich nicht anheben lässt; vorher prüfen, dass es nicht rutscht oder kippt). Eigengewicht. Sehr anstrengend: anfangs nur das Ablassen.
- A:
  1. Knien, Fersen fixiert, Körper von den Knien bis zum Kopf gerade.
  2. So langsam wie möglich nach vorne ablassen.
  3. Mit den Händen abfangen und leicht wegdrücken.
  4. Mit den Beinbeugern zurückziehen, anfangs mit Hilfe der Hände.
- S: Beim Abfangen die Ellbogen leicht gebeugt lassen.
- F: Hüfte knickt ein · fallen lassen statt bremsen · Fixierung rutscht

#### Eigengewicht zuhause – Oberkörper

**eg_ls_knie · Liegestütz auf den Knien** – hint: „Körper von den Knien bis zum Kopf gerade“
- G: Matte. Eigengewicht; noch leichter: erhöht an Tisch oder Wand.
- A:
  1. Hände etwas weiter als schulterbreit, Knie am Boden, Körper in einer Linie.
  2. Ellbogen etwa 45° vom Körper beugen, Brust knapp über den Boden.
  3. Hochdrücken, Bauch fest.
- S: Ellbogen nicht 90° abspreizen. Drückt es im Handgelenk, auf Fäusten oder Griffen stützen.
- F: Hüfte knickt ein · Ellbogen weit abgespreizt · halbe Wiederholungen

**eg_ls_ab · Liegestütz mit erhöhten Füßen** – hint: „Füße auf Stuhl oder Bank, schwerer als am Boden“
- G: Stabiler Stuhl, Bank oder Stufe. Eigengewicht.
- A:
  1. Füße auf die Erhöhung, Hände etwas weiter als schulterbreit am Boden.
  2. Körper in einer Linie, Bauch fest.
  3. Ellbogen etwa 45° beugen, Brust Richtung Boden.
  4. Hochdrücken.
- S: Durch die Schräge steht der Arm über Schulterhöhe. Bei einer Schulter-Einschränkung vorher klären.
- F: Hüfte hängt durch · Kopf hängt nach unten · zu hohe Erhöhung zu Beginn

**eg_pike · Pike Push-up** – hint: „Drücken über Kopf mit Eigengewicht, Hüfte hoch“
- G: Matte. Eigengewicht; schwerer mit erhöhten Füßen.
- A:
  1. Hände schulterbreit am Boden, Hüfte hoch, der Körper bildet ein umgedrehtes V.
  2. Ellbogen beugen, den Kopf vor den Händen Richtung Boden senken.
  3. Zurück hochdrücken.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Ellbogen zeigen schräg nach hinten, nicht zur Seite.
- F: Ellbogen gehen weit nach außen · Kopf landet hinter den Händen · Rücken rundet stark

**eg_trizeps · Trizepsstrecken an der Tischkante** – hint: „Hände an der Kante, nur die Ellbogen beugen“
- G: Schwerer, stabiler Tisch, dessen Beine bis an die Kante reichen (keine überstehende Platte, sonst kippt er), oder Bank an der Wand; vorher mit halber Last prüfen. Eigengewicht; je flacher der Körper, desto schwerer.
- A:
  1. Hände schulterbreit an die Kante, Körper schräg und gerade, Füße einen Schritt zurück.
  2. Nur die Ellbogen beugen, der Kopf kommt unter die Kante.
  3. Über die Ellbogen zurück in die Streckung drücken.
- S: Am Ende stehen die Arme über Schulterhöhe. Bei einer Schulter-Einschränkung vorher klären; Trizepsdrücken mit Band ist die schonendere Wahl.
- F: Hüfte knickt ein · Ellbogen gehen auseinander · Tisch rutscht oder kippt

**eg_tischrudern · Rudern unter dem Tisch** – hint: „Nur an einem schweren, stabilen Tisch“
- G: Sehr stabiler, schwerer Tisch, unter den man sich legen kann; vorher prüfen, dass er nicht kippt oder rutscht. Eigengewicht; Knie gebeugt ist leichter.
- A:
  1. Unter den Tisch legen, Kante schulterbreit greifen, Fersen am Boden.
  2. Körper gerade, Bauch fest.
  3. Brust zur Kante ziehen, Schulterblätter zusammen.
  4. Langsam ablassen.
- S: Ellbogen nah am Körper führen. Bewegt sich der Tisch, sofort aufhören und Rudern mit Band nehmen.
- F: Hüfte hängt durch · Ziehen mit Schwung · Tisch zu leicht

**eg_klimm_neg · Negative Klimmzüge** – hint: „Oben starten, 3–5 s langsam ablassen“
- G: Klimmzugstange (Türrahmen-Stange nur nach Herstellerangabe montiert), stabiler Stuhl ohne Rollen oder Stufe zum Hochsteigen. Eigengewicht. Gezählt wird jedes Ablassen.
- A:
  1. Mit Hilfe des Stuhls in die obere Position, Kinn über der Stange.
  2. Schulterblätter nach unten ziehen.
  3. In 3–5 Sekunden langsam ablassen, bis die Arme fast gestreckt sind.
  4. Absteigen und wieder hochsteigen.
- S: Arme über Kopf. Bei einer Schulter-Einschränkung vorher klären. Unten nicht ins Hängen fallen lassen.
- F: Fallen lassen statt bremsen · Schultern hängen unten durch · vom Stuhl springen

#### Eigengewicht zuhause – Rumpf und Kondition

**eg_superman · Superman (Rückenstrecken am Boden)** – hint: „Arme neben dem Körper, Brust und Beine leicht heben“
- G: Matte. Eigengewicht.
- A:
  1. Bauchlage, Arme neben dem Körper, Stirn knapp über dem Boden.
  2. Brust und Beine leicht vom Boden heben, Blick zum Boden.
  3. Kurz halten, langsam ablegen.
- S: Die Arme bleiben neben dem Körper. Die Variante mit nach vorne gestreckten Armen geht über Schulterhöhe.
- F: Kopf in den Nacken · zu hoch, starkes Hohlkreuz · Schwung

**eg_hollow · Hollow Hold** – hint: „Unterer Rücken bleibt am Boden; Sekunden“
- G: Matte. Erfasst wird die Haltezeit.
- A:
  1. Rückenlage, den unteren Rücken an den Boden drücken.
  2. Schultern und Beine leicht anheben, Arme zeigen Richtung Füße.
  3. Halten, ruhig atmen. Leichter: Knie angewinkelt.
- S: Arme bleiben neben dem Körper. Die schwerere Variante mit Armen über dem Kopf bei einer Schulter-Einschränkung vorher klären.
- F: Rücken löst sich vom Boden · Nacken verspannt · Luft anhalten

**eg_radcrunch · Fahrrad-Crunch** – hint: „Ellbogen zum gegenüberliegenden Knie, ruhiges Tempo; Wdh je Seite“
- G: Matte. Eigengewicht.
- A:
  1. Rückenlage, Hände an den Schläfen, Schultern leicht abgehoben.
  2. Ein Knie zur Brust ziehen, das andere Bein streckt sich.
  3. Oberkörper zum angezogenen Knie drehen.
  4. Seite wechseln.
- S: Nicht am Kopf ziehen.
- F: Am Kopf ziehen · zu schnell · unterer Rücken hebt ab

**eg_mountain · Mountain Climber** – hint: „Im Liegestütz Knie abwechselnd zur Brust; Sekunden“
- G: Matte. Erfasst wird die Zeit.
- A:
  1. Liegestütz-Position, Hände unter den Schultern.
  2. Abwechselnd ein Knie Richtung Brust ziehen, die Hüfte bleibt tief.
  3. Gleichmäßig atmen. Leichter: langsam, ohne Hüpfen, Hände erhöht.
- S: Schultern über den Händen halten. Drückt es im Handgelenk, Hände erhöht abstützen.
- F: Hüfte zu hoch · Hüfte hängt durch · zu schnell und unsauber

**eg_burpee · Burpee** – hint: „Hocke, Stütz, zurück, Strecksprung; leichter ohne Sprung“
- G: Freie Fläche, Matte. Eigengewicht.
- A:
  1. Aus dem Stand in die Hocke, Hände auf den Boden.
  2. Füße nach hinten in die Liegestütz-Position.
  3. Füße zurück zu den Händen.
  4. Aufrichten mit kleinem Sprung. Leichter: Schritte statt Springen, am Ende ohne Sprung.
- S: Hände schulterbreit unter den Schultern.
- F: Hüfte hängt in der Stützposition durch · hart landen · Rücken rundet beim Aufrichten

**eg_hampelmann · Hampelmann** – hint: „Sekunden; leiser und ohne Sprung: Beine abwechselnd zur Seite“
- G: Freie Fläche, feste Schuhe. Erfasst wird die Zeit.
- A:
  1. Aufrecht stehen, Arme neben dem Körper.
  2. Mit einem kleinen Sprung die Beine grätschen und die Arme seitlich über den Kopf führen.
  3. Zurückspringen. Ohne Sprung: abwechselnd ein Bein zur Seite setzen.
- S: Die Arme gehen über den Kopf. Bei einer Schulter-Einschränkung vorher klären oder die Arme nur bis Schulterhöhe heben.
- F: Hart auf den Fersen landen · Knie fallen nach innen · Schultern ziehen hoch

#### Kettlebell

**kt_swing · Swing (Kettlebell)** – hint: „Kraft aus der Hüfte, die Arme sind nur Seile“
- G: Kettlebell, freie Fläche nach vorne. Eingetragen wird das Gewicht der Kettlebell.
- A:
  1. Füße etwas weiter als hüftbreit, Kettlebell vor den Füßen.
  2. Mit geradem Rücken greifen und zwischen die Beine zurückschwingen.
  3. Hüfte kräftig strecken, die Kettlebell schwingt bis etwa Brusthöhe.
  4. Zurückschwingen lassen, Hüfte nach hinten.
- S: Arme locker, nicht über Brusthöhe ziehen.
- F: Aus den Knien statt aus der Hüfte · Rücken rundet · mit den Armen hochheben

**kt_getup · Turkish Get-up (Kettlebell)** – hint: „Last über Kopf gehalten (wie Drücken über Kopf); leicht beginnen; Wdh je Seite“
- G: Leichte Kettlebell (zum Üben ohne Gewicht), Matte, Platz zum Aufstehen.
- A:
  1. Rückenlage, Kettlebell mit gestrecktem Arm über der Schulter, Blick zur Kugel.
  2. Über Ellbogen und Hand der anderen Seite zum Sitzen kommen.
  3. Hüfte heben, Bein nach hinten durchfädeln, in den Kniestand.
  4. Aufstehen; denselben Weg zurück, dann Seite wechseln.
- S: Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Der Arm hält die Kettlebell die ganze Zeit gestreckt über Kopf, die andere Hand stützt. Erst ohne Gewicht üben.
- F: Zu schwer begonnen · Blick verliert die Kettlebell · Arm knickt ein

#### Widerstandsband

Gemeinsam (G): Erfasst werden nur die Wiederholungen (Erfassung `bodyweight`, in der App künftig „Nur Wiederholungen“). Geht die obere Grenze leicht, ein stärkeres Band nehmen; die App schlägt wie bei Eigengewicht „Mehr Wdh“ vor. Befestigung über Türanker oder Türklinke nur an einer geschlossenen, abgeschlossenen bzw. zur anderen Seite aufgehenden Tür. Band vor jedem Training auf Risse prüfen.

**ba_ar · Außenrotation (Band)** – hint: „Ellbogen am Körper, Unterarm nach außen drehen“
- G: Leichtes Band, auf Ellbogenhöhe befestigt.
- A:
  1. Seitlich zur Befestigung stehen, Band in der entfernten Hand, Ellbogen 90° gebeugt am Körper.
  2. Unterarm nach außen drehen, der Ellbogen bleibt am Körper.
  3. Langsam zurück. Alle Wiederholungen, dann Seite wechseln.
- S: Nur so weit drehen, wie es ohne Ziehen geht.
- F: Ellbogen löst sich vom Körper · Oberkörper dreht mit · zu starkes Band

**ba_pa · Pull-Aparts (Band)** – hint: „Arme fast gestreckt auf Brusthöhe, Band auseinanderziehen“
- G: Leichtes Band.
- A:
  1. Band schulterbreit vor der Brust, Arme fast gestreckt.
  2. Band auseinanderziehen, bis es die Brust berührt, Schulterblätter zusammen.
  3. Langsam zurück.
- S: Nur auf Brusthöhe, Schultern unten.
- F: Schultern ziehen hoch · Hohlkreuz · zu schnell zurück

**ba_fp · Face Pulls (Band)** – hint: „Band auf Stirnhöhe, Hände zum Gesicht“
- G: Band, auf Stirnhöhe befestigt.
- A:
  1. Band mit beiden Händen, Arme gestreckt nach vorne.
  2. Band zum Gesicht ziehen, Ellbogen hoch und nach außen, Hände drehen nach hinten.
  3. Kurz halten, langsam zurück.
- S: Der Arm ist seitlich angehoben und außenrotiert. Bei einer Schulter-Einschränkung vorher klären.
- F: Ellbogen sinken ab · Schwung aus dem Rumpf · zu starkes Band

**ba_rudern · Rudern (Band)** – hint: „Band auf Bauchhöhe, Ellbogen nach hinten“
- G: Band, auf Bauchhöhe befestigt oder im Sitzen um die Füße gelegt.
- A:
  1. Aufrecht sitzen oder stehen, Arme gestreckt.
  2. Hände zum Bauch ziehen, Schulterblätter zusammen.
  3. Kurz halten, langsam zurück.
- S: Ellbogen nah am Körper führen.
- F: Mit dem Rücken nach hinten lehnen · Schultern ziehen hoch · Band schnalzt zurück

**ba_druck · Brustdrücken (Band)** – hint: „Band hinter dem Rücken oder an der Tür, nach vorne drücken“
- G: Band mit Griffen, hinter dem Rücken geführt oder auf Brusthöhe befestigt.
- A:
  1. Schrittstellung, Griffe auf Brusthöhe neben der Brust.
  2. Nach vorne drücken, bis die Arme fast gestreckt sind.
  3. Langsam zurück, bis die Hände neben der Brust sind.
- S: Ellbogen etwa 45° vom Körper, nicht hinter die Körperlinie.
- F: Ellbogen weit abgespreizt · Hohlkreuz · zu weit zurück

**ba_seit · Seitheben (Band)** – hint: „Fuß auf dem Band, nur bis knapp unter Schulterhöhe“
- G: Leichtes Band unter einem Fuß.
- A:
  1. Auf das Band stellen, Enden in den Händen.
  2. Arme leicht gebeugt seitlich heben, bis knapp unter Schulterhöhe.
  3. Langsam ablassen.
- S: Nicht über Schulterhöhe heben.
- F: Schultern ziehen hoch · Schwung · zu starkes Band

**ba_latzug · Latzug (Band)** – hint: „Band oben befestigt, kniend zur Brust ziehen“
- G: Band, oben an der Tür oder an der Klimmzugstange befestigt.
- A:
  1. Vor der Befestigung knien, Arme schräg nach oben gestreckt.
  2. Ellbogen nach unten an die Seiten des Brustkorbs ziehen.
  3. Langsam zurück.
- S: Start mit Armen über Schulterhöhe. Bei einer Schulter-Einschränkung vorher klären.
- F: Mit dem Oberkörper nach hinten lehnen · Schultern ziehen hoch · zu schnell zurück

**ba_pallof · Pallof Press (Band)** – hint: „Seitlich zur Befestigung, der Rumpf dreht nicht mit; Wdh je Seite“
- G: Band, auf Brusthöhe befestigt.
- A:
  1. Seitlich stehen, Band mit beiden Händen vor der Brust.
  2. Arme nach vorne strecken, der Rumpf hält gegen den Zug.
  3. Kurz halten, zurück. Dann Seite wechseln.
- S: Arme nur auf Brusthöhe.
- F: Rumpf dreht mit · Hohlkreuz · Abstand zur Befestigung zu klein

**ba_curl · Bizeps-Curls (Band)** – hint: „Füße auf dem Band, Ellbogen am Körper“
- G: Band unter den Füßen.
- A:
  1. Auf das Band stellen, Enden im Untergriff.
  2. Ellbogen am Körper, Unterarme hochbeugen.
  3. Oben kurz halten, langsam ablassen.
- S: Ellbogen bleiben unten, Schultern ruhig.
- F: Schwung · Ellbogen wandern nach vorne · Band schnalzt zurück

**ba_trizeps · Trizepsdrücken (Band)** – hint: „Band oben befestigt, nach unten strecken“
- G: Band, oben an der Tür oder an der Stange befestigt.
- A:
  1. Vor die Befestigung stellen, Ellbogen am Körper.
  2. Unterarme nach unten strecken.
  3. Langsam zurück, die Ellbogen bleiben am Körper.
- S: Ellbogen am Körper, Schultern unten.
- F: Ellbogen wandern nach vorne · Oberkörper drückt mit · zu schnell zurück

**ba_monster · Monster Walk (Band)** – hint: „Miniband um die Beine, kleine Schritte zur Seite; Schritte je Seite“
- G: Miniband (Schlaufe) über den Knien oder um die Knöchel.
- A:
  1. Leicht in die Knie, Füße hüftbreit, Band gespannt.
  2. Kleine Schritte zur Seite, das Band bleibt gespannt.
  3. Gleich viele Schritte zurück.
- S: Hände an der Hüfte.
- F: Knie fallen nach innen · Oberkörper schaukelt · Band wird locker

---

## 3 Einordnung

### 3.1 Standardplan, Startvorlagen, Routinen – unverändert

- Globale Vorlagen `gk`/`mi` (Format 1), `ensureRoutines`, die Routinen aller Konten, Wochenplan und `goal_log` bleiben, wie sie sind. Die Daten-Migration legt nur Übungen an und setzt `gear` an den bestehenden 38; sie schreibt keine Routine, keinen Nutzer, keine `alternatives` bestehender Übungen und keinen Namen.
- Ein neues Konto bekommt weiter die Studio-Standardroutine (Kopie von `gk`), auch wenn es später „Zuhause“ angibt. Für zuhause sind „Plan vorschlagen“ und der Startpunkt „Ganzkörper A/B“ der Weg; ein eigener Zuhause-Startpunkt gehört ins Paket „Einfach & Onboarding“ (#38), nicht hierher.

### 3.2 Ausrüstung im Client (`gear.js`) – entschieden

Neues reines Modul `web/src/lib/gear.js` (keine Abhängigkeiten, damit `coach.js` und `exercises.js` es ohne Zyklus nutzen):
- `GEAR` (Tabelle 2.1, mit `home: true|false`), `GEAR_KEYS`, `gearLabel(key)`.
- `validGear(v)`: Liste aus Keys bzw. Listen von ≥ 2 Keys; Unbekanntes fällt weg; kein Array → `null` (unbekannt).
- `gearOf(ex)` → `validGear(ex.gear)`.
- `gearOk(ex, avail)`: `avail` `null` (alles da) → true; `gearOf(ex)` `null` → true; sonst jeder Eintrag erfüllt (String: in `avail`; Liste: eines davon in `avail`).
- `gearAvailable(coach)` → `Set` oder `null` (G):

| `coach.equipment` | `coach.gear` fehlt | `coach.gear` gesetzt |
|---|---|---|
| fehlt oder `studio` | `null` (alles) | `null` (alles; die Antwort bleibt gespeichert) |
| `studio_klein` | `null` (alles, wie heute) | `Set(coach.gear)` |
| `zuhause` | `Set()` (nur ohne Gerät) | `Set(coach.gear)` |

  Begründung: Studio-Konten und alle, die nicht geantwortet haben, behalten ihren heutigen Vorschlag. Wer „Zuhause“ wählt und nichts angibt, bekommt nichts, was er nicht hat (Eigengewicht geht immer).
- `gearText(ex)` für Anzeigen: „Langhantel, Hantelbank, Ständer“, ODER als „Kurzhanteln oder Kettlebell“, `[]` als „ohne Gerät“.
- `gearSuggest(missingSlotCandidates)`: siehe 3.4 (Hinweis, welche Ausrüstung einen leeren Platz füllen würde).

Weitere Client-Stellen:
- `data.js` `loadCatalog`: `gear` in die explizite Feldliste aufnehmen (`gear: validGear(gear)`).
- `exercises.js`: `searchExercises`/`pickerSections` bekommen `gear` (Filterwert, siehe 3.5) und `avail`; Treffergüte 1 auch für die Ausrüstungs-Labels.
- `ExerciseInfo.svelte`: Zeile „Ausrüstung: …“ (`gearText`), sobald `gear` bekannt ist.
- `ExerciseForm.svelte` (eigene Übungen): optionaler Abschnitt „Ausrüstung“ mit Chips (UND, keine ODER-Gruppen) und dem Chip „Ohne Gerät“; nichts gewählt = Feld nicht setzen (unbekannt). `exerciseToForm`/`exerciseFromForm`/`validateExercise` mit `gear`.
- `TRACKING`: Label von `bodyweight` „Nur Wiederholungen“, Hinweis „Eigengewicht oder Band, ohne kg“.

### 3.3 Trainingsprofil: „Was hast du?“ – entschieden

**Befund:** `coach.equipment` hat schon `studio | studio_klein | zuhause`, wird aber nirgends ausgewertet. Der Vorschlag filtert nur über `coach.missing` (einzeln markierte Übungen).

**Entscheidung (Empfehlung):** neues additives Feld **`coach.gear: [GEAR-Keys]`** (Name wie das Übungsfeld, gleiche Liste). Schema bleibt `v: 1`, unbekannte Schlüssel blieben ohnehin erhalten.
- `validCoach`: `if ('gear' in o) o.gear = [...new Set(strings(o.gear, 20).filter((k) => GEAR_KEYS.includes(k)))]`. `[]` ist eine gültige Antwort („nichts davon“).
- `toCoachForm`/`fromCoachForm`/`FORM_KEYS` um `gear`; gespeichert wie alle Formularfelder mit „Speichern“ (lokal zuerst, offline nachgereicht).
- Karte „Geräte“ in `/einstellungen/training`:
  - Segment Studio | Kleines Studio | Zuhause (wie heute).
  - Bei „Zuhause“: Frage **„Was hast du zuhause?“**, Chips der `home`-Keys (Kurzhanteln, Kettlebell, Widerstandsband, Klimmzugstange, Hantelbank, Langhantel, SZ-Stange, Ständer, Dip-Barren, Cardiogerät), Mehrfachauswahl. Darunter „Boden, Wand, Stuhl und Treppe zählen immer. Ohne Auswahl schlägt der Plan nur Übungen ohne Gerät vor.“
  - Bei „Kleines Studio“: Frage **„Was gibt es dort?“**, alle 12 Chips, beim ersten Öffnen alle vorausgewählt (der Nutzer wählt ab). Erst mit „Speichern“ wird `gear` geschrieben.
  - Bei „Studio“: keine Frage; ein gespeichertes `gear` bleibt im Konto, wirkt aber nicht.
  - Der Knopf „Fehlende Geräte markieren (n)“ heißt künftig **„Einzelne Übungen ausschließen (n)“** (gleiche Funktion `coach.missing`, Titel des Pickers „Was fehlt dir?“). Der Sammel-Knopf „Alle gezeigten auswählen“ aus v1 entfällt; die Ausrüstungsfrage löst das besser.
  - „Warum fragen wir das?“: „Der Planvorschlag nimmt nur Übungen, für die du die Ausrüstung hast (Setzung).“
- `coachSummary` nennt bei „Zuhause“ die Ausrüstung kurz („Zuhause · Kurzhanteln, Band“ bzw. „Zuhause · ohne Gerät“).
- Datenschutz: Ausrüstung ist kein Gesundheitsdatum, bleibt aber wie das ganze Profil Kontodaten (nie Mitteilung, CSV, Health).

**`studio_klein` – Annahme (entschieden):** ohne Antwort gilt alles als vorhanden. Grund: Bestehende Profile mit „Kleines Studio“ sollen ihren Vorschlag nicht still ändern, und ein Raten wäre falsch (viele kleine Studios haben Hanteln, aber keine Maschinen, andere umgekehrt). Erst die Antwort auf „Was gibt es dort?“ schränkt ein.

### 3.4 Planvorschlag (`suggest.js`) und Ganzkörper A/B – entschieden

**Ist-Stand:** `ranking(slot, ctx)` nimmt jede nicht archivierte Kraftübung mit passendem Muster (bei `arm:`/`bein_iso:` auch passendem Hauptmuskel), ohne `missing`/„Lieber nicht“/Meiden, und sortiert Lieblingsübung → weniger Klären-Tags → Verlauf ≥ 3 Einheiten → Index in `SLOT_ORDER` (unbekannt = Ende) → Name.

**1. Ausrüstungsfilter.** `makeCtx` bekommt `avail = gearAvailable(coach)`; `ranking` überspringt Übungen mit `!gearOk(ex, ctx.avail)` an derselben Stelle wie `missing`. Damit gilt der Filter auch für „Plan aktualisieren“ (`planupdate.js`, nutzt `ranking`) und für den Schwerpunkt-Zusatz. Eine Lieblingsübung ohne passende Ausrüstung wird nicht vorgeschlagen (Ausrüstung schlägt Vorliebe, wie Meiden).

**2. `SLOT_ORDER`** wird explizit verlängert, alle neuen **hinter** den bisherigen Kandidaten. Innerhalb: für Studio-Konten wie v1 (Maschine/geführt vor Freihantel, schonend vor belastend); die Zuhause-Übungen so, dass ohne Gerät die einfachere Variante zuerst kommt.

| Platz | bisher | + neu (in dieser Reihenfolge) |
|---|---|---|
| `knie` | bp, gs, ssk | ma_hack, lh_kniebeuge, eg_kniebeuge, eg_ausfall_r, eg_bulgar, eg_stepup, eg_ausfall_v, lh_front, lh_ausfall, ma_mp_kb, eg_ausfall_s, eg_wandsitz |
| `huefte` | hy, gb | lh_hipthrust, kh_rdl, kt_swing, eg_bridge1, eg_rdl1, lh_rdl, lh_kreuz, lh_goodm |
| `druck_h` | br, bpk, lse | kh_bank, kh_boden, eg_liegestuetz, ba_druck, lh_bank, kh_schraeg, lh_schraeg, ma_mp_bank, eg_ls_knie, eg_ls_ab, lh_eng |
| `zug_h` | ru, rmb, kr | kh_rudern_sb, ba_rudern, eg_rudern, eg_tischrudern, lh_rudern |
| `zug_v` | lz, lzk, kz | ba_latzug, eg_klimm_neg, eg_klimmzug |
| `rumpf` | plk, bd, pp, db, rsm | eg_seitstuetz, ba_pallof, eg_hollow, eg_crunch, eg_superman, kh_farmer, ma_bauch, kb_crunch, eg_radcrunch, eg_mountain, kt_getup, eg_beinheben, eg_twist |
| `arm:trizeps` | tr, trm, tpe | ba_trizeps, kh_kickback, sz_french, kh_trizeps_ok, eg_trizeps |
| `arm:bizeps` | bi, kc, bim | kh_hammer, ba_curl, lh_curl, sz_curl, sz_scott, kh_konz |
| `bein_iso:beinbeuger` | bbm | ma_beinb_l, eg_nordic |
| `bein_iso:waden` | wh | ma_waden_si, ma_waden_st, eg_waden1 |
| `bein_iso:quadrizeps` | bst | – |
| `schulterpflege` | ar, pa, fp, rf | kh_revfly, ba_pa, ba_fp, ba_ar |

72 Keys stehen in genau einem Platz und passen zu Muster und Hauptmuskel (geprüft). Nie vorgeschlagen, weil sie auf keinen Platz passen: alle `druck_v` (Schulterdrücken, Schulterpresse, Dips, Landmine, Pike Push-up), `arm` mit Hauptmuskel Brust/Schultern/Rücken (Fliegende, Butterfly, Crossover, Seitheben inkl. Band, Frontheben, Shrugs, Latzug mit gestreckten Armen), `bein_iso` Gesäß (Kickback, Abduktion, Monster Walk) und die Kondition ohne Muster (Burpee, Hampelmann). Sie sind manuell wählbar. Der Vorschlag bleibt beim belegten Minimum Bein/Zug/Druck.

**3. Vorbereitung (`prepFor`).** Kopiert wie heute den Checklisten-Block der bisherigen Kraft-Routine bzw. legt bei gespeicherter Schulter-Einschränkung die Standard-Vorbereitung an. Neu: Items, deren Ausrüstung fehlt, werden über `PREP_SWAP = { ar: 'ba_ar', pa: 'ba_pa', fp: 'ba_fp' }` (G) ersetzt, wenn deren Ausrüstung da ist, sonst weggelassen; ein leerer Block entfällt. Begründung im „Warum?“: „Vorbereitung mit Band statt Kabelzug – Ausrüstung“ (`G`). Ohne Band und ohne Kabel entfällt die Vorbereitung mit Hinweis „Schulter-Vorbereitung braucht ein Widerstandsband“ (`notes`, nur bei gespeicherter Schulter-Einschränkung oder kopierter Checkliste).

**4. Cardio ohne Cardiogerät.** `ctx.cardioGear = avail === null || avail.has('cardio')`. Ohne Cardiogerät (G):
- Aufwärmen: Name „Aufwärmen“, `cardio.activity: 'gehen'`, Hinweis „Zügig gehen, Treppe steigen oder auf der Stelle gehen – Puls langsam hochfahren.“
- Zone 2: Name „Zone 2 · draußen“, `activity: 'gehen'`, Hinweis „Zügig gehen, bergauf gehen oder locker laufen – Sprechen geht noch.“
- Ausdauertag (neue Routine „Ausdauer“): ebenso, 45 min.
- Dauer, Rolle, „Zählt als Zone 2“ und das Kürzen bleiben wie heute; die Items bleiben `warm`/`z2` (alte Clients, `sections.js`).

  Dafür kommen zwei Cardio-Aktivitäten dazu (eigene Migration, 4.2): `gehen` „Gehen (draußen)“ und `laufen` „Laufen (draußen)“, je mit optionalem `speed_kmh`. Kalorien: `energy.js` rechnet `gehen` wie `laufband_gehen` ohne Steigung (Tabelle `WALK`, ohne Tempo Bereich 3,5–4,8 MET) und `laufen` wie `laufband_laufen` (Tabelle `RUN`). **Prüfschritt vor dem Merge:** im Original des 2024 Adult Compendium nachsehen, dass die Codes in `WALK`/`RUN` Gehen bzw. Laufen allgemein (nicht nur Laufband) beschreiben. Trifft das nicht zu, zeigen `gehen`/`laufen` keinen kcal-Bereich, bis passende Codes am Original geprüft sind (Regel „nur am Original geprüfte Quellen“).

**5. Hinweis, welche Ausrüstung fehlt.** Bleibt ein Pflichtplatz (`REQUIRED`) oder ein Arm-Platz leer, weil nur die Ausrüstung fehlt, kommt zur bestehenden Warnung `no_slot:<platz>` eine Notiz `gear_hint:<platz>` (G): Ranking desselben Platzes ohne Ausrüstungsfilter, die ersten zwei Übungen, deren fehlende Ausrüstung nur `home`-Keys sind (bei „Zuhause“) bzw. beliebige (bei „Kleines Studio“). Text z. B. „Zug senkrecht: mit Widerstandsband (Latzug (Band)) oder Klimmzugstange (Negative Klimmzüge) möglich.“ Kein Kauf-Rat, keine Marke.

**6. Ziele je Übung (`defaultTarget`)** – (F) bzw. (G), in einer Tabelle `TARGETS` statt Einzelabfragen:

| Übung | Ziel | Grund |
|---|---|---|
| bd, db, eg_radcrunch | „8“ je Seite | wie heute bd/db (G) |
| pp, ba_pallof | „10–12“ je Seite | wie heute pp (G) |
| eg_seitstuetz | „30–45“ s je Seite | Zeit je Seite (G) |
| kt_getup | „3“ je Seite | Faustregel: wenige, langsame Wiederholungen (F) |
| eg_klimmzug | „5–8“ | 10–12 schaffen die wenigsten (F) |
| eg_klimm_neg | „3–5“ | jedes Ablassen 3–5 s (F) |

Alle übrigen wie heute (Zeit „30–45“, Eigengewicht am Rumpf „8–12“, sonst Wdh des Platzes).

**7. Ganzkörper A/B (`starterAB`).** Reicht neben `missing` und Einschränkungen auch `equipment` und `gear` an `suggestPlan` weiter. Zuhause gibt es damit A/B mit passender Ausrüstung und Zone 2 draußen. Studio-Ergebnis unverändert.

**8. Begründungen.** Wenn der Ausrüstungsfilter an einem Platz etwas ausgeschlossen hat, kommt „passend zu deiner Ausrüstung“ (`eigen`) dazu, analog zu „ohne gemiedene Belastung“.

**Nachgerechnet** (Skript mit den Migrationsdaten, Ausrüstung über `missing` nachgebildet, Stand `main`):

| Profil | Ergebnis |
|---|---|
| Studio, 1–3, 5, 6 Krafttage, Ober/Unter mit 2, „Schulter, operiert“, Bestandskonto ohne Entscheidung | gleiche Übungen wie heute |
| Studio, jeder Bereich aus `AREAS`, Ränge je Platz | gleich, außer `bein_iso:beinbeuger`/`waden` Variante 2 (vorher nur eine Übung) |
| Studio, 4 Krafttage | Unterkörper B: ma_beinb_l statt bbm, ma_waden_si statt wh (Variante für Tag B, v1 E10) |
| Zuhause ohne Gerät, 2 × 45 min | A: eg_kniebeuge, lse, eg_tischrudern, gb, plk, eg_trizeps · B: eg_ausfall_r, eg_tischrudern, eg_liegestuetz, gb, bd, eg_trizeps · Warnungen Zug senkrecht und Bizeps (mit `gear_hint`) |
| Zuhause ohne Gerät, 4 Tage | Oberkörper ohne Zug senkrecht/Bizeps, Unterkörper mit eg_nordic und eg_waden1, Schulterpflege leer (Warnung) |
| Zuhause Kurzhanteln | A: gs, lse, kr, gb, plk, kh_kickback, kc · B: ssk, eg_tischrudern, kh_boden, gb, bd, kh_trizeps_ok, kh_hammer · Warnung Zug senkrecht |
| Zuhause Kettlebell | A: gs, lse, kr, gb, plk, eg_trizeps · B: eg_kniebeuge, eg_tischrudern, eg_liegestuetz, gb, bd, eg_trizeps |
| Zuhause Band | vollständig: ba_latzug, ba_rudern, ba_trizeps, ba_curl ergänzen die Eigengewicht-Übungen |
| Zuhause Kurzhanteln + Band + Stange | A: gs, ba_latzug, lse, kr, gb, plk, ba_trizeps, kc · B: ssk, ba_rudern, kh_boden, eg_klimm_neg, gb, bd, kh_kickback, kh_hammer |
| alle Splits 1–6 × Ganzkörper/Ober-Unter × Schulter entschieden bzw. Bestandskonto-Rückfall × Studio/ohne Gerät/KH+Band+Stange+Barren, **alle 94 als Lieblingsübung** | keine Übung mit Meiden-Tag der Schulterregel im Vorschlag |

Folgen, bewusst akzeptiert (aus v1, bestätigt): Begründung „ohne gemiedene Belastung“ jetzt auch an `druck_h`; Klären-Tags sortieren vor dem Index, keine neue Übung überholt eine bisherige ohne Tag; fallen bisherige Kandidaten weg, rücken neue nach; Likes und Verlauf ziehen neue nach vorne. Neu: Ein Konto mit gespeichertem `equipment: 'zuhause'` bekommt ab diesem PR einen Zuhause-Vorschlag statt Maschinen – das ist der Zweck.

Das noch laufende Paket „Plan aktualisieren“ (#29) berührt `suggest.js`; der Katalog-PR wird danach rebased. `SLOT_ORDER`, `TARGETS`, `PREP_SWAP` und die Cardio-Blöcke sind isolierte Hunks; der Ausrüstungsfilter in `ranking` wirkt dort automatisch mit.

### 3.5 Picker: Filter „Gerät“ – entschieden

- Dritte Chip-Zeile **„Gerät“** (`role="group" aria-label="Gerät"`), horizontal scrollend wie die bestehenden, ein Wert, abwählbar: **Meine Ausrüstung** (nur wenn das Profil „Kleines Studio“ oder „Zuhause“ sagt) · **Ohne Gerät** · Kurzhantel · Kettlebell · Band · Stange · Langhantel & SZ · Kabel · Maschine.
  - „Meine Ausrüstung“ = `gearOk(ex, gearAvailable(coach))`, Übungen mit unbekannter Ausrüstung bleiben sichtbar.
  - „Ohne Gerät“ = `gear` ist `[]`.
  - Ein Gerät = irgendein Eintrag (auch in einer ODER-Gruppe) ist dieses Gerät; „Langhantel & SZ“ = `langhantel` oder `sz`.
  - Bei einem konkreten Gerät bzw. „Ohne Gerät“ fallen Übungen mit unbekannter Ausrüstung heraus (ein Filter ist ein Filter).
- Keine automatische Vorauswahl, auch nicht zuhause: Wer tauscht, will manchmal bewusst etwas anderes sehen.
- Meta-Zeile je Übung: „Brust · Langhantel · Gewicht × Wdh“ – nur der erste Ausrüstungs-Eintrag (ODER als „Kurzhantel/Kettlebell“, `[]` als „ohne Gerät“); die volle Liste steht in den Details.
- Im Modus `select` (fehlende Übungen, Lieblingsübungen, „Lieber nicht“) gibt es die Zeile ebenso.
- Touch-Ziele ≥ 44 px, kein horizontaler Seiten-Scroll bei 360 px mit drei Chip-Zeilen.

### 3.6 Scheibenrechner und Gewichtsschritte – entschieden

- **Scheibenrechner:** weiter nichts automatisch in `users.plates`. Neu ist nur die **Vorbelegung beim Einschalten** von „Mit Scheiben beladen“ (eigene Handlung, danach änderbar), `plateDefault(ex)` in `plates.js` (G): Langhantel 20 kg/beide Seiten (wie das heutige `DEFAULT_SETUP`), SZ 10 kg/beide, Kurzhantel 2 kg/beide (Griff einer verstellbaren Hantel), `lh_landmine` 0 kg/eine Seite, sonst `DEFAULT_SETUP`. Die Hilfetexte nennen die üblichen Spannen (SZ 7–12 kg, Multipresse je nach Gerät).
- **Gewichtsschritte:** keine Vorbelegung (v1, bestätigt). `STEP_CHOICES` bekommt **4 kg** dazu (Kettlebells steigen meist in 4-kg-Stufen; G). Kurzhanteln zuhause wählen 1, 2 oder 2,5 kg. Alte Clients kennen 4 nicht: Sie rechnen dort mit 2,5 kg und verlieren den Wert nur, wenn man auf ihnen einen anderen Gewichtsschritt ändert (`load_steps` wird als Ganzes ersetzt) – hinnehmbar.
- Steigerung, Rückstufung, Aufwärm-Vorschlag (≥ 20 kg), Bestwerte und Drop-Sätze funktionieren je Erfassungsart unverändert; die Zuhause-Übungen mit 0 kg laufen über „Mehr Wdh: Ziel …“, Band über „Mehr Wdh“ wie Eigengewicht.

### 3.7 Plan-Check, Sätze je Gruppe, Tipps

- **Plan-Check:** keine neue Prüfung, keine Regeländerung. Neue Übungen in Routinen werden wie bisher geprüft (Meiden, eingelenkig vor mehrgelenkig, Supersatz gleicher Hauptmuskel, Drücken : Ziehen). `druck_v` zählt als Druck. Burpee/Hampelmann ohne Muster zählen weder als Bein/Zug/Druck noch lösen sie „Muster fehlt“ aus (nur eigene Übungen). Eine Prüfung „Übung passt nicht zur Ausrüstung“ wäre möglich, ist aber nicht Teil dieses PRs (Routinen ändern sich nie von selbst; der Vorschlag nimmt nur Passendes).
- **Sätze je Gruppe:** wie v1. `ganzkoerper` zählt nie, daher bleiben Burpee und Hampelmann draußen. Mountain Climber zählt für Bauch (1) und je 0,5 Hüftbeuger und Schultern.
- **Tipps:** keine Änderung. `stagnation` gilt für alle Gewicht × Wdh, also auch für Zuhause-Übungen mit Hanteln; bei 0 kg greift sie praktisch nicht (Bestwert über Wdh).

### 3.8 Übungsmedien (Ausblick, eigenes Paket #34)

Die Medien-Auswahl (nicht im Repo) deckt die 38 bestehenden Keys ab. Für die 94 neuen gilt dieselbe Reihenfolge (Workout Guide → Everkinetic → OEA → wger) mit Sichtprüfung gegen `help.schulter`, z. B. Bankdrücken nicht mit 90° abgespreizten Ellbogen, Fliegende nicht hinter der Körperlinie, Kniebeuge mit der Stange auf dem oberen Rücken, Superman und Hollow Hold mit Armen neben dem Körper, Hampelmann auch ohne Sprung. Welche der 94 dort vorkommen, ist nicht geprüft. Nicht Teil dieses PRs; Medien hängen später am Key.

---

## 4 Datenmodell und Migration

### 4.1 `<ts>_exercise_catalog_3.js`

`<ts>` größer als der größte vorhandene Zeitstempel. Heute ist das `1797005100_trusted_proxy.js`; Vorschlag `1797091200`. Vor dem Commit gegen `main` prüfen (parallele PRs). Bestehende Migrationen bleiben unberührt. Kopf-Kommentar: „Übungsauswahl, Hilfetexte, Muster, Hauptmuskeln, Belastungen und Ausrüstung sind allgemeines Trainingswissen bzw. Setzung, nicht fachlich geprüft.“

**up:**
1. `exercises.fields.add(new JSONField({ name: "gear", maxSize: 1000 }))`, `app.save(collection)`.
2. `gear` für die 38 bestehenden (Tabelle 2.1) über `findFirstRecordByData("exercises", "key", k)`; fehlt einer, `continue`. Nur globale Datensätze (`user` leer), kein anderes Feld.
3. 94 neue Datensätze wie in `1796918500_exercise_catalog_2.js`: `key`, `name`, `kind` (`kraft`, die drei Band-Vorbereitungen `schulter`), `hint`, `muscles`, `primary`, `pattern` (leer bei Burpee/Hampelmann), `stress`, `tracking`, `gear`, `help: { ...help, alternativen: [] }`, `alternatives`, `user` leer, `archived` false. Existiert der Key schon, überspringen.
4. Keine Änderung an `templates`, `users`, `sessions`, `set_logs` oder an Name/`alternatives`/`help` bestehender Übungen.

**down:**
1. Für jeden der 94 Keys: Datensatz suchen. Steht der Key in einer Routine (`templates` mit `blocks ~ '"<key>"'`) oder hängen `set_logs` daran (`findFirstRecordByFilter("set_logs", "exercise = {:id}")`), nur `archived = true`; sonst `app.delete`, und scheitert das, ebenfalls archivieren.
2. Feld `gear` entfernen (`fields.removeByName("gear")`).

**Größen:** `help` maxSize 20 000 (Texte < 1,5 kB je Übung), `stress` 500 (höchstens 5 Tags, Turkish Get-up), `alternatives` 2000, `gear` 1000 (längster Eintrag `["langhantel","bank","rack"]`), `name` ≤ 60, `hint` ≤ 300, `key` ≤ 40.

**API-Regeln:** unverändert. `exercises` lesbar wie bisher; `set_logs` erlaubt globale Übungen; `exercises.updateRule` lässt globale Datensätze nur Superusern; eigene Übungen dürfen `gear` setzen (der Client prüft die Werte, PocketBase speichert JSON).

### 4.2 `<ts+100>_cardio_outdoor.js`

- **up:** `cardio_logs.fields.getByName("device").values` um `gehen`, `laufen` erweitern (Liste wie in `1796227200_cardio_alternatives.js` plus die zwei), `app.save`.
- **down:** erst `gehen` → `laufband_gehen`, `laufen` → `laufband_laufen` umschreiben (`findRecordsByFilter("cardio_logs", "device = 'gehen' || device = 'laufen'")`), dann die alte Werteliste setzen. So geht kein Eintrag verloren.
- `users.coach.gear` braucht keine Migration (JSON-Feld, Client-Validierung).

---

## 5 Alte Clients

| Stand | Was er sieht | Risiko und Abhilfe |
|---|---|---|
| Alte iPhone-App bzw. Web-Cache **vor** dem Trainer-Paket (kein `stress`, keine Markierung) | Neue globale Übungen in „Alle A–Z“ und als Alternativen neuer Übungen. Keine Meiden-Markierung, kein Planvorschlag. | `help.schulter` beginnt bei jeder Übung mit Meiden-Tag mit „Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären.“ (ExerciseHelp zeigt es). Routinen ändern sich nicht von selbst; bisherige `alternatives` unverändert. |
| Clients **mit** Trainer-Paket, ohne diesen PR | `stressOf` liest die Tags: Picker-Markierung, Plan-Check, Meiden im Vorschlag stimmen. `SLOT_ORDER` kennt die neuen Keys nicht (alphabetisch dahinter); `gear` und `coach.gear` werden ignoriert. | Ein Zuhause-Konto bekommt dort weiter Studio-Vorschläge, bis die App aktualisiert ist. Unkritisch, nichts wird automatisch gespeichert. |
| Namens-Regex alter Clients | Treffer nur bei den drei Dips und Butterfly, Tag ohnehin gesetzt. | Kein Name mit „Überkopf“ oder „Nacken“. Test `stressOf(ex)` = `ex.stress`. |
| Selects `pattern`, `primary`, `tracking`, Tags | Nur bestehende Werte. Leeres `pattern` bei Burpee/Hampelmann ist für alte Clients „kein Muster“ (wie bei Art Kraft ohne Angabe), `primary` `ganzkoerper` gibt es schon (`warm`/`z2`). | – |
| Band-Übungen (`bodyweight`) | Alte Clients zeigen „Erfassung: Eigengewicht“ und erfassen nur Wdh. | Nur Text, Erfassung stimmt. |
| `coach.gear` | Alte Clients lassen unbekannte Schlüssel stehen (`validCoach`), überschreiben das Profil beim Speichern also nicht ohne `gear`. | Test in `coach.test.js` vorhanden (unbekannte Schlüssel bleiben), um `gear` ergänzen. |
| `cardio_logs.device` `gehen`/`laufen` | Alte Clients zeigen kein Label, die Kalorien laufen dort über den Rad-Zweig (`default`). Übernimmt ein alter Client die Block-Vorgabe `gehen`, schreibt er den Wert unverändert, PocketBase nimmt ihn nach der Migration an. | Hinnehmbar; Werte bleiben gültig, Go-Wochenrückblick wertet das Gerät nicht aus. |
| `load_steps` 4 kg | siehe 3.6 | hinnehmbar |
| Laufende Einheiten, Outbox | Unberührt; `set_logs` an neuen globalen Übungen sind erlaubt. | – |
| Eigene Übungen, von alten Clients bearbeitet | PocketBase ändert nur gesendete Felder, `gear` bleibt. | – |

---

## 6 Tests

### 6.1 Zahlen anpassen

| Datei | heute | neu |
|---|---|---|
| `backend/push/routines_test.go` (globale Übungen) | 38 | **132** |
| `backend/push/routines_test.go`, Schleife „jede globale Übung hat `pattern` und `primary`“ (Zeile 88 ff.) und `has("exercises", …)` (Zeile 31) | alle | Ausnahme `eg_burpee`, `eg_hampelmann` (leeres Muster, `primary` `ganzkoerper`); `gear` in die Feldliste |
| `.github/workflows/image.yml`, Smoke-Test `test "$E" = 38` und Kommentar | 38 | **132** (12 Standardplan + 14 Alternativen + Unterarmstütz und 4 Dehnungen + 7 Trainer-Paket + 94 Katalog 3) |
| `web/tests/helpers/seed.js`, `FILES` | – | neue Katalog-Migration anhängen |
| `web/tests/unit/data.test.js`, `exercises.length` | 38 | **132**, Testtitel anpassen |
| `web/tests/unit/data.test.js`, `weight_reps` | 27 | **85** |
| `web/tests/unit/data.test.js`, „Schulter-Regeln“ (Zeile 125 ff.) | alle Übungen | auf die 38 bisherigen Keys beschränken; für alle: Regex-Treffer ⇒ Tag in `stress` und neutraler Satz in `help.schulter` |
| `web/tests/unit/migration.test.js` | Katalog 2 auf dem Stand bis Katalog 2 | bleibt; neuer eigener Test für Katalog 3 |
| E2E mit „Fehlende Geräte markieren“ | Knopftext | „Einzelne Übungen ausschließen“ |
| `CLAUDE.md` | „38 Übungen“ (Struktur `routines_test.go`, Deployment Smoke-Test mit Aufschlüsselung); Datenmodell „die drei … für alle globalen Übungen gesetzt“ | 132 mit Aufschlüsselung wie in `image.yml`; „… außer Burpee und Hampelmann (ohne Muster)“; `exercises.gear`, `coach.gear`, `cardio_logs.device` `gehen|laufen`, `load_steps` mit 4, `gear.js`, Picker-Filter, Absatz „Katalog 3“ im Fachlichen |
| `README.md` | Feature-Liste („7 neue Übungen“) | Zeile für Katalog 3 (Lang-/Kurzhantel, Training zuhause, Ausrüstung im Profil) |
| `docs/spec-trainer.md`, `docs/konzepte/*` | nennen 31/38 | bleiben (Planungsstand, maßgeblich sind Code und CLAUDE.md) |
| `web/tests/unit/exercises.test.js` Zeile 88 | aus dem Katalog gerechnet | bleibt; feste Key-Listen und A–Z-Reihenfolgen gegen die 94 Namen prüfen |

### 6.2 Neue Tests

**Go** (`routines_test.go`, echte DB mit allen Migrationen):
- 132 globale; Feld `gear` vorhanden; `bp.gear` = `["maschine"]`, `gs.gear` = `[["kurzhantel","kettlebell"]]`, `lse.gear` = `[]`, `lh_bank.gear` = `["langhantel","bank","rack"]`.
- `lh_bank.stress` = `["wide_press"]`, `eg_dips.stress` ⊇ `dips`, `eg_pike.stress` ⊇ `overhead_press`.
- `kh_farmer.tracking` = `time`, `ba_rudern.tracking` = `bodyweight`, `eg_burpee.pattern` = `""`.
- `cardio_logs.device` kennt `gehen` und `laufen`.

**Unit `migration.test.js` – „Katalog 3“:**
1. Nach allen Migrationen bis Katalog 2: up → 132. Die 94 Keys eindeutig, ohne Kollision mit den 38, Muster `/^(lh|sz|kh|kb|ma|eg|kt|ba)_[a-z0-9_]{2,13}$/`, ≤ 16 Zeichen.
2. Je neue Übung: `kind` ∈ {`kraft`, `schulter` (nur ba_ar, ba_pa, ba_fp)}; `pattern` ∈ `KRAFT_PATTERNS`, `schulterpflege` (kh_revfly, Band-Vorbereitung) oder leer nur mit `primary` `ganzkoerper`; `primary` ∈ `muscles` ⊆ `MUSCLE_KEYS`; `ganzkoerper` nur bei leerem Muster; `stress` ⊆ `STRESS_KEYS` ohne Doppel; `tracking` ∈ `TRACKING`; `validGear(gear)` gleich `gear` und nicht `null`; Name 2–60 Zeichen, eindeutig über 132; `hint` ≤ 300; `help.geraet`/`help.schulter` nicht leer, `ausfuehrung` 3–5, `fehler` 2–3, `alternativen` []; `alternatives` genau 2, bekannte Keys, nicht die Übung selbst.
3. `stressOf(ex)` als Menge gleich `ex.stress`.
4. Meiden-Menge der Schulterregel über die 94 ist **genau** die 17 Keys aus 2.3; jede hat in `help.schulter` den neutralen Satz als ersten Satz. Hinweis-Menge (`overhead`/`abd_er` ohne Meiden) genau die 17. `axial_load` genau die 11 und `loaded_flexion` genau die 15 aus 2.3 (Rücken-Tags fehlen nicht still).
5. `impact` genau eg_burpee, eg_hampelmann; jede Übung mit Muster `druck_h`/`druck_v` und Eigengewicht-Stütz hat `hand_support`.
6. Die 38 bestehenden: `gear` laut 2.1, alle anderen Felder unverändert (Vergleich vor/nach).
7. down: eine Übung mit `set_logs` und eine in `templates.blocks` werden archiviert, die übrigen gelöscht (danach 38 + 2 archivierte); `gear` entfernt.
8. `cardio_outdoor`: up erweitert die Werte; down schreibt `gehen`/`laufen` um und setzt die alte Liste.

**Unit `gear.test.js` (neu):**
- `validGear`: Strings, ODER-Listen, unbekannte Keys fallen weg, ODER-Liste mit einem Eintrag wird zum String, kein Array → `null`.
- `gearOk`: `null`-Ausrüstung und `null`-Verfügbarkeit; UND (kh_bank ohne Bank false); ODER (gs mit nur Kettlebell true); `[]` immer true.
- `gearAvailable`: Tabelle aus 3.2 (Studio mit `gear` = `null`; Kleines Studio ohne/mit `gear`; Zuhause ohne `gear` = leeres Set).
- `gearText`: „Kurzhanteln oder Kettlebell“, „ohne Gerät“.

**Unit `coach.test.js`:**
- `validCoach`: `gear` nur bekannte Keys, eindeutig; `[]` bleibt; unbekannte Schlüssel bleiben weiter erhalten.
- `toCoachForm`/`fromCoachForm` mit `gear`; „Speichern“ berührt `restrictions` nicht (bestehender Test).
- `exerciseFlags` (aus v1): `lh_bank`, `kh_schulter`, `eg_dips`, `ma_butterfly`, `eg_pike`, `kt_getup` → `legacy: true` ohne Entscheidung `avoid`; `legacy: false` ohne Einschränkung keine Flags; mit `LEGACY_SHOULDER` übernommen `lh_kniebeuge` `ask` `abd_er`, `eg_klimmzug` und `eg_ls_ab` `ask` `overhead`.
- `coachSummary` mit „Zuhause · ohne Gerät“.

**Unit `exercises.test.js`:**
- Filter `gear`: „langhantel“ = 17 (lh + sz), „ohne“ = 36 (27 neu + lse, bd, plk, db, gb + 4 Dehnungen), „kettlebell“ enthält gs, kr, kh_rdl, kh_farmer, kt_swing, kt_getup; „mine“ mit Zuhause/Kurzhanteln enthält kh_hammer, nicht kh_bank; eigene ohne `gear` bei „mine“ sichtbar, bei „ohne“ nicht.
- Suche „band“ findet die 11 Band-Übungen (Name), „kabel ruder“ bleibt genau „Rudern am Kabel, neutral“.
- `exerciseFromForm`/`exerciseToForm`/`validateExercise` mit `gear` (nichts gewählt → Feld fehlt, „Ohne Gerät“ → `[]`).
- `trackingLabel('bodyweight')` = „Nur Wiederholungen“.

**Unit `suggest.test.js`:**
1. **Stabilität:** `TABLE_A`/`TABLE_B` unverändert; `starterAB` für `{}` und `{ missing: ['bp'] }` unverändert; Studio 1–3, 5, 6 Tage unverändert.
2. **Meiden:** wie v1 (alle Splits, Schulter entschieden und Bestandskonto-Rückfall, alle neuen als Likes) – zusätzlich mit „Zuhause ohne Gerät“ und „Zuhause Kurzhanteln + Band + Stange + Barren“: nie eine der 17 (auch nicht `kt_getup` mit Kettlebell).
3. **Zuhause ohne Gerät** (2 × 45 min): Tabelle aus 3.4 genau; Warnungen `no_slot:zug_v`, `no_slot:arm:bizeps`, Notizen `gear_hint:zug_v` nennt Band und Klimmzugstange; Cardio-Blöcke `activity: 'gehen'`, Zone 2 „Zone 2 · draußen“.
4. **Zuhause Kurzhanteln + Band + Stange:** Tabelle aus 3.4; keine `no_slot`-Warnung.
5. **Ausrüstung schlägt Vorliebe:** `likes: ['lh_bank']`, Zuhause ohne Langhantel → kein `lh_bank`; Studio-Profil mit `likes: ['lh_bank']`, neues Konto → `lh_bank` am Platz `druck_h`.
6. **Vorbereitung:** bisherige Checkliste ar/pa/fp + Zuhause mit Band → ba_ar/ba_pa/ba_fp mit Begründung; ohne Band → kein Vorbereitungsblock, Notiz.
7. **Kleines Studio ohne `gear`** = Studio-Ergebnis; mit `gear: ['kurzhantel', 'bank', 'kabel']` keine Maschinen-Übung.
8. `SLOT_ORDER`: Präfixe der bisherigen Listen unverändert; jeder neue Key in höchstens einem Platz, passend zu Muster und Hauptmuskel.
9. `defaultTarget` laut Tabelle 3.4 Punkt 6.
10. `starterAB` mit `{ equipment: 'zuhause', gear: [] }` → nur Übungen mit `gear` `[]`.
11. **Ober/Unter Tag B** (v1): `bein_iso:beinbeuger` → `ma_beinb_l`, `bein_iso:waden` → `ma_waden_si`.

**Unit weitere:** `energy.test.js` (`gehen` = Laufband gehen ohne Steigung, `laufen` = Laufband laufen, mit und ohne Tempo), `cardio.test.js` (Labels, Felder), `plates.test.js` (`plateDefault` je Ausrüstung, Landmine), `loadsteps.test.js` (4 kg gültig), `volume.test.js` (v1: `lh_kreuz`; neu: eg_burpee zählt nirgends, eg_mountain Bauch 1).

**E2E:**
- `uebungen.spec.js` bzw. Picker: Chip-Zeile „Gerät“; „Ohne Gerät“ zeigt nur gerätefreie Übungen; „Langhantel & SZ“ nur lh/sz; Meta-Zeile mit Gerät.
- `coach.spec.js`: „Zuhause“ → „Was hast du zuhause?“ → „Kurzhanteln“ → Speichern → `coach.gear` = `['kurzhantel']` im Mock; Bestandskonto: „Bankdrücken (Langhantel)“ und „Pike Push-up“ zeigen „Meiden (Schulter)“; neues Konto ohne Einschränkung keine Markierung.
- `suggest.spec.js`: Profil Zuhause ohne Gerät → Vorschau ohne Maschinen- und Kabelübungen, Zone 2 „draußen“, Hinweis zur fehlenden Ausrüstung.
- `ui.spec.js`: Touch-Ziele ≥ 44 px, kein horizontaler Scroll mit drei Chip-Zeilen und der Ausrüstungsfrage bei 360/390 px, hell und dunkel.
- Bestehende Specs auf eindeutige Locators prüfen: mit 132 Übungen treffen Regex- und `hasText`-Locators öfter mehrere Zeilen („Liegestütz“ jetzt 4, „Rudern“, „Curls“, „Kniebeuge“, „Dips“, „Wadenheben“, „Ausfallschritte“, „Face Pulls“, „Pull-Aparts“, „Pallof“). Lauf mit `npm run test:e2e -- --trace off`, Fehlschläge mit `exact: true` bzw. `^…$` beheben.

**Datenschutz:** unverändert. Übungsdaten sind keine Kontodaten; `coach.gear`/`missing`/`likes` sind Kontodaten wie bisher und tauchen nicht in Push, lokalen Mitteilungen, CSV oder Health auf (bestehende Tests, `gear` als Feld im Profil-Test ergänzen).

---

## 7 Entscheidungen (alle „entschieden (Empfehlung)“)

| # | Frage | Entscheidung | Begründung |
|---|---|---|---|
| E1 | Umfang | 94 neue Übungen (LH/SZ 17, KH 16, Kabel 5, Maschine 11, Eigengewicht 32, Kettlebell 2, Band 11) → 132 | deckt die genannten Studio-Standards und das Training zuhause ab; jede Übung ehrlich taggbar |
| E2 | Dubletten | Eine Übung je Ausführung; gleiche Ausführung an anderem Gerät über ODER in `gear` (gs, kr, kh_rdl, kh_farmer); eigene Übung nur bei anderer Ausführung oder Erfassung (Band ohne kg ≠ Kabel mit kg) | „Dubletten vermeiden“ ohne die Erfassung zu verfälschen |
| E3 | v1-Kurzhantel-Beinübungen | als Eigengewicht mit optionalem Gewicht (`eg_ausfall_v`, `eg_bulgar`, `eg_stepup`, `eg_waden1`) | zuhause ohne Hanteln dieselbe Übung; 0 kg kann die App schon |
| E4 | Nicht aufgenommen | Liste 2.3 | keine passende Stellung, Dublette, zu riskant ohne Anleitung oder eigener Ausrüstungswert nötig |
| E5 | Keys | Präfix je Gerät `lh_ sz_ kh_ kb_ ma_ eg_ kt_ ba_`, ≤ 16 Zeichen | kollisionsfrei (`bd` = Bird-Dog, `kb` = Kabel), lesbar |
| E6 | Namen | „<Name> (<Gerät>)“, ohne Gerät im Namen bei optionalem Gewicht; kein „Überkopf“/„Nacken“ | Namens-Ableitung darf nichts hinzufügen; Test |
| E7 | Tag-Regeln | 2.0; v1-Tabellen auf die v1-Regeln korrigiert; Eigengewicht zählt als Last; Sprünge `impact`, Stütz `hand_support`; über Kopf gehaltene Last = `overhead_press`; schweres Tragen vom Boden = `axial_load` + `loaded_flexion` (1.2) | Stellung statt Gefahr, konservativ, nie falsch |
| E8 | Meiden | 17 Übungen (wide_press 3, deep_chest_stretch 5, overhead_press 6, dips 3) | Produktregel: Meiden nur für die bekannten fünf Tags |
| E9 | Muster | keine neuen Werte; Kondition (Burpee, Hampelmann) ohne Muster mit `ganzkoerper` | kein Vorschlagsplatz, kein Volumen, alte Clients ohne unbekannten Select-Wert |
| E10 | Erfassung Band | `bodyweight`, Label „Nur Wiederholungen“ | kein neuer Select-Wert; Band hat keine kg |
| E11 | Gewichte | LH gesamt; KH/KB je Hantel; optional 0 kg; Landmine Scheiben; Farmer Zeit + je Hand | konsistent mit `ssk`, Steigerung/Rückstufung unverändert |
| E12 | Standardplan, Startvorlagen, Routinen | unverändert, Migration nur additiv | „nichts automatisch“ |
| E13 | Ausrüstungsfeld | `exercises.gear` JSON-Liste, UND mit ODER-Gruppen, 12 Keys, für alle globalen außer warm/z2; eigene ohne Angabe = machbar | zuhause braucht Kombinationen; Name `gear` statt `equipment`, um nicht mit `coach.equipment` (Studio-Art) zu verwechseln |
| E14 | Profilfrage | `coach.gear`; Frage bei Zuhause und Kleines Studio; Vorgaben laut 3.2 | Zuhause ohne Antwort nichts Unpassendes; Studio-Konten stabil |
| E15 | `studio_klein` | ohne Antwort alles verfügbar; mit Antwort eingeschränkt | Raten wäre falsch; bestehende Profile unverändert |
| E16 | `missing` | bleibt („Einzelne Übungen ausschließen“), „Alle gezeigten auswählen“ entfällt | Ausrüstungsfrage ersetzt den Sammel-Knopf |
| E17 | Planvorschlag-Ordnung | `SLOT_ORDER` explizit hinter dem Bestand; Studio wie v1, zuhause einfache Variante zuerst | stabile Studio-Vorschläge, sinnvolle Zuhause-Vorschläge |
| E18 | Ausrüstung vs. Vorliebe | Ausrüstung filtert vor Likes | eine Lieblingsübung ohne Gerät ist nicht machbar |
| E19 | Vorbereitung zuhause | `PREP_SWAP` ar/pa/fp → Band, sonst weglassen mit Notiz | Schulter-Vorbereitung gehört zum Standardablauf, Kabel gibt es zuhause nicht |
| E20 | Cardio zuhause | ohne Cardiogerät Aktivität `gehen`, Zone 2 „draußen“; neue Aktivitäten `gehen`/`laufen` | Zone 2 bleibt Teil des Plans; Kalorien über bestehende, am Original geprüfte Tabellen (Prüfschritt 3.4) |
| E21 | Fehlende Ausrüstung | Notiz `gear_hint` mit zwei Beispielen, nur `home`-Keys bei Zuhause | macht leere Plätze verständlich, ohne Kaufempfehlung |
| E22 | Ziele | `TARGETS`-Tabelle (Seitstütz und Pallof Band je Seite, Get-up 3, Klimmzüge 5–8, negative 3–5) (F/G) | 10–12 passt dort nicht |
| E23 | Ganzkörper A/B | `starterAB` reicht `equipment`/`gear` durch | gleicher Weg wie der Vorschlag |
| E24 | Picker | Chip-Zeile „Gerät“ inkl. „Meine Ausrüstung“ und „Ohne Gerät“, keine Vorauswahl | findbar ohne Bevormundung |
| E25 | Scheibenrechner | nichts automatisch; Vorbelegung beim Einschalten je Ausrüstung | eigene Handlung, passender Startwert |
| E26 | Gewichtsschritte | keine Vorbelegung; 4 kg als neue Wahl | Kettlebell-Stufen |
| E27 | Plan-Check | keine neue Prüfung | Routinen ändern sich nie von selbst |
| E28 | Alternativen | 2 je neue Übung, bei Zuhause-Übungen möglichst eine ohne Gerät/mit Band; bestehende unverändert | „Gerät besetzt?“ bisheriger Übungen ändert sich nicht still |
| E29 | Alte Clients | Schulter-Satz im Hilfetext, nur bekannte Select-Werte und Tags, `coach.gear` bleibt erhalten | sichtbar auch ohne Tag-Auswertung |
| E30 | Migrationen | zwei Dateien (Katalog, Cardio-Aktivitäten), Zeitstempel > alle vorhandenen; down archiviert Benutztes, schreibt Cardio-Werte um | Live-DB-Regeln, Rücknahme ohne Datenverlust |
| E31 | Fachliche Einordnung | alles allgemeines Trainingswissen, nicht fachlich geprüft; Tags/Ausrüstung (G), Ziele (F) | keine Belege erfunden; Hinweis im Kopf der Migration und in CLAUDE.md |

---

## 8 PR-Schnitt (ein PR)

**Titel:** „Katalog 3: Lang- und Kurzhantel, Studio-Standards und Training zuhause“

**Branch:** eigener Branch, ein PR

**Commits** (in dieser Reihenfolge, jeder mit Tests grün):
1. **Migrationen:** `<ts>_exercise_catalog_3.js` (Feld `gear`, `gear` für die 38, 94 Übungen mit Hilfe) und `<ts+100>_cardio_outdoor.js`; `seed.js` FILES; Go-Test; `migration.test.js` „Katalog 3“ und „Cardio draußen“; `data.test.js` Zahlen und Schulter-Regeln; Smoke-Test in `image.yml`.
2. **Ausrüstung im Client:** `gear.js` + Tests; `data.js` `loadCatalog`; `exercises.js` (Filter, Suche, Formular, Label „Nur Wiederholungen“); `ExerciseInfo.svelte`, `ExerciseForm.svelte`; `cardio.js`/`energy.js` (`gehen`, `laufen`); `plates.js` `plateDefault`; `loadsteps.js` 4 kg.
3. **Picker und Profil:** Chip-Zeile „Gerät“ in `ExercisePicker.svelte`; `coach.js` (`gear` in `validCoach`, Formular, `coachSummary`); Karte „Geräte“ mit Ausrüstungsfrage, Knopf „Einzelne Übungen ausschließen“; E2E Picker, Profil, Touch-Ziele.
4. **Planvorschlag:** `makeCtx`/`ranking` mit Ausrüstung, `SLOT_ORDER`, `TARGETS`, `PREP_SWAP`, Cardio ohne Gerät, `gear_hint`, Begründung, `starterAB`; `suggest.test.js`, `suggest.spec.js`, `coach.test.js`, `volume.test.js`.
5. **Doku:** CLAUDE.md – Struktur (132 in `routines_test.go` und Smoke-Test, `gear.js`, Picker-Filter, Profilfrage), Datenmodell (`exercises.gear`, `coach.gear`, `cardio_logs.device` `gehen|laufen`, `load_steps` mit 4), Fachliches (Absatz „Katalog 3“: Tag-Regeln, Meiden-Liste, Zuhause-Regeln für den Vorschlag, nicht aufgenommene Übungen, „allgemeines Trainingswissen, nicht fachlich geprüft“), Deployment (Smoke-Zahl).

**Vor dem PR:**
- `cd backend && go vet ./... && go test ./...`
- `cd web && npm run test:unit && npm run build && npm run test:e2e -- --trace off`
- Prüfschritt Compendium (3.4 Punkt 4) erledigt und im PR vermerkt.
- Sichtprüfung bei 360 und 390 px, hell und dunkel: Picker mit drei Chip-Zeilen, Meta-Zeile mit Gerät, Karte „Geräte“ mit Ausrüstungsfrage, Planvorschlag-Vorschau zuhause.

**PR-Beschreibung:** Liste der 94 nach Gerät, Tabelle Meiden/Hinweis, Ausrüstungs-Semantik, Vorgaben je Profil (3.2), bewusst akzeptierte Änderungen (Ober/Unter Tag B, Begründung an `druck_h`, Zuhause-Konten bekommen jetzt Zuhause-Vorschläge), Hinweis zu alten Clients.

**Abhängigkeit:** nach „Plan aktualisieren“ (#29) rebasen (`suggest.js`, `planupdate.js`); Migrationsnummern vor dem Merge gegen `main` prüfen.
