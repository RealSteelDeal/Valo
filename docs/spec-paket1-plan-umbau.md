# Plan-Umbau: verbindliche Umsetzungsspezifikation (Routinen, Wochenplan, eigene Übungen)

> Anonymisierte Fassung für das Repository. Planungsstand vor der Umsetzung – maßgeblich ist der Code; Abweichungen stehen im jeweiligen Pull Request.

Grundlage ist der Stand `df9cefe`. Strittige Punkte habe ich im Code nachgesehen, unter anderem in PocketBase 0.40.6, `core/record_model.go:1593–1650`. Diese Spezifikation geht vor alle drei Entwürfe.

**Am Code bestätigt, mit Folgen für die Entscheidungen:**
- **Löschen einer Vorlage:** PocketBase leert beim Löschen eine **optionale** Relation wie `sessions.template` (`deleteRefRecords` → `SaveNoValidate`). Bei einer **Pflicht**-Relation verweigert es das Löschen: `set_logs.exercise` ist `required`, ohne cascade (`init_schema.js:101`).
- **Alter Plan-Editor:** Das alte `fromForm` (`planEdit.js:41–61`) baut Items neu auf und verwirft `type`, `cardio`, `id`, `hold` und `optional`. Das alte `resetPlan` löscht die eigene Kopie. Beides braucht eine Sperre per API-Regel.
- **Alter Bearbeiten-Dialog:** Er kennt bei Cardio nur `aufwaermen` und `ausdauer` (`einheiten/bearbeiten/+page.svelte:240–241`). `stats.js:157–168` rechnet `total = zone2 + warm`. Ein neuer Select-Wert für `cardio_logs.phase` ginge in alten Clients aus Summen und Bearbeiten verloren.
- **`set_logs.reps`:** `min 0`, nicht Pflicht. `reps = 0` bei Halteübungen ist also zulässig.
- **Migrationen:** Die letzte ist `1796659200_body_log_size.js`.

---

## 1. Kurzbewertung der Entwürfe

**Entwurf „daten“**
- Stärkstes Migrationsdenken:
  - Standardvorlagen `gk`/`mi` bleiben im Format 1, jeder Nutzer bekommt eigene Routinen im Format 2.
  - Die API-Regel `format != 2 || body.format = 2` sperrt alte Editoren aus.
  - Feste Alt-Block-IDs für die jeweils erste Rolle.
  - Halteübungen in Dehnblöcken nutzen `hold`, nie `seconds`.
  - `sessions.title`, `tplId` in der Outbox, Kopie des Plans beim Start (`s.plan`).
- Übernommen: alle diese Punkte.
- Verworfen:
  - **Neue Select-Werte `cooldown`/`cardio` für `cardio_logs.phase`.** Alte Clients würden diese Minuten in Summen und im Bearbeiten-Dialog verlieren. Ersatz: ein eigenes Feld `role`.
  - **Hartes Löschen von Routinen und Übungen.** Für Übungen verbietet PocketBase das ohnehin, wenn Sätze daran hängen. Für Routinen verliert es den Rückweg.
  - **„Item-IDs nicht schreiben“.** Feste IDs sind robuster.

**Entwurf „ux“**
- Die beste Bedienung:
  - Eine Seite mit Woche oben und Routinen darunter, 7 feste Tageszeilen.
  - Cardio-Sheet mit Rolle, Aktivität, Stepper und Zone-2-Schalter.
  - Verbinden-Knopf zwischen Zeilen für Supersätze.
  - Picker mit Detailansicht im selben Sheet und „als eigene Übung anlegen“ bei leerer Suche.
  - Ziehen nur am Griff mit Tastatur-Alternative, Rückgängig-Hinweis statt Rückfragen, Entwurf ohne Nachfrage beim Verlassen.
- Übernommen: fast die ganze Oberfläche (Abschnitt 7).
- Verworfen:
  - **`name` im Plan-Eintrag:** veraltet beim Umbenennen. Go schlägt den Namen per ID nach.
  - **Zusätzliches Feld `link` neben `group`:** doppelte Wahrheit, `group` genügt.
  - **Neue Art `mobilitaet`:** `schulter` wird als „Mobilität & Vorbereitung“ angezeigt.
  - **50-Schritte-Verlauf:** Rückgängig-Hinweis und „Änderungen verwerfen“ reichen.
  - **Supersatz als Ganzes ziehen:** zu fehleranfällig. Gruppen werden nach dem Ablegen normalisiert, mit Rückgängig.
  - **Begriff „Einheit“ für Routinen:** kollidiert mit dem Tab „Einheiten“. Es heißt durchgehend **„Routine“**.

**Entwurf „umsetzung“**
- Bestes Vorgehen:
  - Feste Item-IDs mit den Alt-Werten, Kopie beim Start.
  - Weiches Löschen über `archived`.
  - Ein Feld `legacy` für ein sauberes down.
  - Regel gegen das Umschreiben von `user`.
  - Commit-Reihenfolge, Risikotabelle, Kompatibilitäts-E2E mit altem `tl-live`.
- Übernommen: diese Punkte und die Commit-Struktur.
- Verworfen:
  - **Globale Vorlagen auf Phase a umschreiben.** Das würde den Plan eines Nutzers ohne eigene Kopie und einer gerade laufenden alten Einheit mit `tplKey 'gk'` von 3 auf 2 Sätze ändern.
  - **`cardio_logs.phase = 'aufwaermen'` für alles außer Zone 2**, ohne Rolle: Cool-down würde als „Aufwärmen“ beschriftet.
  - **`notify` als userField:** Das ist ein eigener Umbau. Der Wochenplan speichert weiter online, mit Rückmeldung bei Fehler.

---

## 2. Datenmodell

### 2.1 `templates` (= Routine)

| Feld | Status | Inhalt |
|---|---|---|
| `key` | alt | Migrierte Kopien behalten `gk.u.<uid>` bzw. `mi.u.<uid>`. Neue Routinen bekommen `r<8 [a-z0-9]>.u.<uid>` (≤ 27 Zeichen). So bleiben `baseKey`/`planTemplates` alter Clients korrekt. Bei 400 wegen des Unique-Index wird mit neuem Zufallsteil wiederholt. |
| `name` | alt | frei, 1–60 Zeichen |
| `kind` | alt, `kraft\|ausdauer` | „Zählt als Krafttag/Ausdauertag“. Im Editor wählbar, beim Anlegen abgeleitet: ein `sets`-Block vorhanden → `kraft`. Steuert `sessions.kind`, Icon, Erinnerungstext und Soll. |
| `sort` | alt | Reihenfolge der Routinenliste |
| `phases` | alt | Wird von neuen Clients weder gelesen noch geschrieben. Migrierte Kopien behalten es für `cardioSoll` alter Clients. Neue Routinen: `[]`. |
| `blocks` | alt, Inhalt Format 2 | siehe 2.2 |
| `format` | **neu**, number int 0–9 | 0/leer = Format 1 mit Phasen, 2 = Routine |
| `archived` | **neu**, bool | Löschen = archivieren |
| `legacy` | **neu**, JSON 200000 | `{ "blocks": [...] }` = Stand vor der Migration, oder `{ "created": true }`. Nur für down, Client ignoriert es. |

**API-Regeln** (`authed`, `own`, `globalOrOwn` wie in der Init-Migration):

```
listRule/viewRule: globalOrOwn                                   (unverändert)
createRule:        own                                           (unverändert)
updateRule:        own && (format != 2 || @request.body.format = 2)
                       && (@request.body.user:isset = false || @request.body.user = @request.auth.id)
deleteRule:        own && format != 2
```

Wirkung:
- Der alte `/plan` schickt kein `format`. Er bekommt „Speichern fehlgeschlagen“ und kann keine Format-2-Routine beschädigen.
- Das alte „Auf Standardplan zurücksetzen“ kann keine Routine löschen.
- Der neue Client sendet bei **jedem** Update `format: 2` (auch beim Archivieren) und löscht nie hart.

### 2.2 `blocks` im Format 2 (Beispiel „Kraft A“)

```json
[
 {"id":"warm","type":"cardio","name":"Aufwärmen","hint":"","optional":false,"minutes":10,
  "cardio":{"role":"warm","zone2":false,"activity":"crosstrainer","watts":0,"speed_kmh":0,"incline_pct":0},
  "items":[{"id":"warm-warm-0","exercise":"warm","seconds":600}]},
 {"id":"prep","type":"check","name":"Schulter-Vorbereitung","optional":false,"minutes":4,
  "items":[{"id":"prep-ar-0","exercise":"ar","sets":1,"reps":"15"},
           {"id":"prep-pa-1","exercise":"pa","sets":1,"reps":"15"},
           {"id":"prep-fp-2","exercise":"fp","sets":1,"reps":"15"}]},
 {"id":"kraft","type":"sets","name":"Kraft","optional":false,"minutes":30,
  "items":[{"id":"kraft-bp-0","exercise":"bp","group":"A","sets":3,"reps":"12–15"},
           {"id":"kraft-lz-1","exercise":"lz","group":"A","sets":3,"reps":"12–15","rest":75},
           {"id":"i4k9q2","exercise":"plk","sets":3,"reps":"30–45","rest":60}]},
 {"id":"cardio","type":"cardio","name":"Zone 2","optional":false,"minutes":20,
  "cardio":{"role":"main","zone2":true,"activity":"laufband_gehen","speed_kmh":5.5,"incline_pct":8,"watts":0},
  "items":[{"id":"cardio-z2-0","exercise":"z2","seconds":1200}]},
 {"id":"b7x2m","type":"stretch","name":"Dehnen","optional":true,"minutes":5,
  "items":[{"id":"i0p3aa","exercise":"dh_hb","sets":1,"hold":30,"side":true}]}
]
```

**Blocktypen**
- **`cardio`**: genau 1 Item mit `seconds` (60–10800). `exercise` = `warm` bei Rolle `warm` oder `cool`, sonst `z2`. Das ist der Rückfallname für alte Clients.
  - `cardio.role`: `warm|main|cool`.
  - `zone2`: bool. Vorgabe: `role === 'main'`, frei umschaltbar.
  - `activity`: Key aus `ACTIVITIES` oder `''` (= „zuletzt gewählt“).
  - Intensität 0 = keine Vorgabe. Es zählen nur Felder aus `activityFields(activity)`, geprüft über `cardioDetails`.
- **`sets`**: Übungsblock.
  - `sets` 1–10 (Zahl).
  - `reps` ist ein Zielbereich als Text: „12–15“ oder „12“, bei Erfassung `time` in Sekunden („30–45“).
  - `rest` 0–600 s, in einem Supersatz nur am letzten Item der Gruppe.
  - `group` sind Buchstaben, beim Speichern fortlaufend A, B, … normalisiert. Nur aufeinanderfolgende Items mit gleichem Buchstaben bilden eine Gruppe, Einzelitems bekommen `''`. Die Grenze A–F fällt weg.
- **`check`**: Checkliste/Mobilität. Items `{exercise, sets, reps}`, Abhaken als ein Schritt.
- **`stretch`**: Dehnen/Cool-down. Items `{exercise, sets, hold (5–600 s), side (bool, „je Seite“)}`. **Niemals `seconds`**, sonst macht der alte Client einen Cardio-Timer daraus.

**IDs und weitere Felder**
- **Block-IDs:** vergibt `assignBlockIds` beim Speichern. Der jeweils **erste** Block jeder Rolle bekommt die Alt-ID:
  - Cardio `role warm` → `warm`
  - erster Cardio `role main && zone2` → `cardio`
  - erster `check` → `prep`
  - erster `sets` → `kraft`
  - alle übrigen: `b<5>`

  Der neue Code wertet diese IDs **fachlich nicht** aus. Sie sind nur für `phaseOf`, `withExtras` und `skippable` alter Clients da.
- **Item-IDs:** fest gespeichert. Die Migration schreibt die heutige berechnete ID `${b.id}-${exercise}-${i}`, neue Items bekommen `i<6>`. Fehlt `id` (Format 1 oder eine vom alten Client geschriebene Kopie), berechnet `resolveRoutine` die Alt-ID.
- **`optional`**: „In der Einheit weglassbar“. Ersetzt `skippable(kind, blockId)`.
- **`minutes`**: Bei Cardio = `seconds/60`, sonst geschätzt für Kacheln und alte Clients: Sätze × (45 s + Pause, Supersatz eine Pause je Runde), Checkliste 40 s je Item, Dehnen `sets × hold × (side ? 2 : 1)`. Gerundet, mindestens 1.

### 2.3 `exercises`

| Feld | Änderung |
|---|---|
| `kind` | Select-Werte um `dehnen` erweitert. Anzeige: `kraft` „Kraft“, `schulter` „Mobilität & Vorbereitung“, `dehnen` „Dehnen“, `cardio` „Cardio“. |
| `muscles` | **neu**, JSON (max 500): Liste aus `MUSCLES` |
| `tracking` | **neu**, Select (nicht Pflicht): `weight_reps` (Standard, auch wenn leer), `assisted`, `bodyweight` (nur Wdh, kein kg), `time` (Sekunden) |
| `archived` | **neu**, bool |

- `MUSCLES` (`lib/muscles.js`): `brust`, `ruecken_lat`, `ruecken_oben`, `ruecken_unten`, `schultern`, `rotatoren`, `bizeps`, `trizeps`, `bauch`, `gesaess`, `hueftbeuger`, `quadrizeps`, `beinbeuger`, `waden`, `ganzkoerper`.
- Labels: Brust, Latissimus, oberer Rücken, unterer Rücken, Schultern, Rotatorenmanschette, Bizeps, Trizeps, Bauch, Gesäß, Hüftbeuger, Oberschenkel vorne, Oberschenkel hinten, Waden, Ganzkörper.
- **Eigene Übungen:** `key x<8>.u.<uid>`, `user` = eigene ID, `name`, `kind`, `muscles`, `tracking`, `hint` (≤ 300 Zeichen). `help` optional `{ "ausfuehrung": [...] }` aus dem Formularfeld „Ausführung“.
- `help.assisted` bleibt für alte Clients. Neuer Code: `tracking === 'assisted' || help?.assisted`.
- **Regeln:**
  - list/view `globalOrOwn`, create `own` (unverändert).
  - update `own && (@request.body.user:isset = false || @request.body.user = @request.auth.id)`.
  - delete `own`. Der Client archiviert immer, weil PocketBase das Löschen einer benutzten Übung ohnehin verweigert.

### 2.4 `set_logs`, `cardio_logs`, `sessions`, `users`

- **`set_logs.seconds`**: neu, number int 0–3600, 0 = nicht gesetzt. Bei `time`: `reps = 0`, `kg` = Zusatzgewicht oder 0.
- **Regel `set_logs`:**
  - create zusätzlich `&& (@request.body.exercise.user = "" || @request.body.exercise.user = @request.auth.id)`
  - update zusätzlich `&& (@request.body.exercise:isset = false || @request.body.exercise.user = "" || @request.body.exercise.user = @request.auth.id)`
- **`cardio_logs.role`**: neu, Select `warm|main|cool`, nicht Pflicht. **`phase` behält nur `aufwaermen|ausdauer` mit der Bedeutung „Zone 2 ja/nein“:** `phase = zone2 ? 'ausdauer' : 'aufwaermen'`.
  - Altzeilen ohne `role`: `aufwaermen` → `warm`, `ausdauer` → `main`.
  - Alte Clients und Go `SummarizeWeek` rechnen damit unverändert. `total` enthält weiter alle Minuten.
- **`sessions.title`**: neu, Text max 120, Routinenname zum Zeitpunkt der Einheit.
  - Anzeige überall: `title || tplById[template]?.name || 'Krafttag'/'Ausdauertag'`.
  - `sessions.phase` bleibt bestehen, neue Einheiten schreiben `''`.
- **`users.goal_log`**: neu, JSON 20000.
  ```json
  [{"from":"2000-01-03","kraft":2,"zone2":56},{"from":"2026-11-23","kraft":2,"zone2":40}]
  ```
  `from` ist immer ein Montag (YYYY-MM-DD).
- **`users.phase_log`**: bleibt stehen. Neue Clients lesen es nur noch im Rückfall (Abschnitt 4) und schreiben es nicht mehr.
- **`users.notify.plan[]`**: neue Felder **im Eintrag**. Auf oberster Ebene würde das alte `saveNotify` sie verwerfen.
  ```json
  {"day":1,"time":"16:00","kind":"kraft","routine":"<templates.id>","optional":false}
  ```
  - `kind` bleibt Pflicht und wird aus der Routine abgeleitet. Das brauchen Go `ParseSettings` und alte Clients.
  - `routine` ist immer ein String, `optional` immer ein Bool. Ein Typfehler würde in Go auf die kompletten Standardwerte zurückfallen.
  - **Rückfälle:**
    - `routine` fehlt oder ist unbekannt/archiviert → erste nicht archivierte Routine mit gleicher `kind`.
    - `optional` fehlt → `kind === 'ausdauer'`. Das entspricht der heutigen Regel „Mittwoch ist Bonus“.

---

## 3. Migrationen (nur neue Dateien, jeweils mit `up` und `down`)

### 3.1 `1796745600_routines_schema.js`

**up**
1. `templates`: Felder `format` (number, onlyInt, 0–9), `archived` (bool), `legacy` (JSON 200000). Update- und Delete-Regel wie in 2.1.
2. `exercises`: `kind` um `dehnen` erweitern, dazu `muscles` (JSON 500), `tracking` (Select, 4 Werte) und `archived` (bool). Update-Regel wie in 2.3.
3. `set_logs`: `seconds` (number, onlyInt, 0–3600). Create- und Update-Regel wie in 2.4. Die Update-Regel enthält weiter die Bedingung aus `1796140900`.
4. `cardio_logs`: `role` (Select `warm|main|cool`).
5. `sessions`: `title` (Text, max 120).
6. `users`: `goal_log` (JSON 20000).

**down**
- `exercises` mit `kind = 'dehnen'` auf `schulter` setzen.
- Danach Felder entfernen, die Select-Werte von `kind` zurücksetzen und alle Regeln exakt auf den Stand vor `up` zurückstellen. Die alten Regel-Strings stehen dafür als Konstanten in der Datei.

### 3.2 `1796745700_exercise_catalog.js` (Daten der globalen Übungen)

Diese Migration ist getrennt, damit `tests/helpers/seed.js` sie mit dem Fake-`app` ausführen kann (`findFirstRecordByData`, `save`, `new Record`).

**up, Teil A:** `muscles` und `tracking` für die 26 vorhandenen Übungen setzen.

| Key | Name (Seed) | `muscles` | `tracking` |
|---|---|---|---|
| warm | Crosstrainer, Rad oder Laufband, locker | ganzkoerper | (leer) |
| z2 | Rad, Crosstrainer oder Laufband mit Steigung | ganzkoerper | (leer) |
| ar | Kabel-Außenrotation | rotatoren | weight_reps |
| pa | Pull-Aparts am Kabelzug | ruecken_oben, schultern | weight_reps |
| fp | Face Pulls am Kabel | ruecken_oben, rotatoren, schultern | weight_reps |
| bp | Beinpresse | quadrizeps, gesaess | weight_reps |
| gs | Goblet-Squat mit Kurzhantel | quadrizeps, gesaess | weight_reps |
| bst | Beinstrecker an der Maschine | quadrizeps | weight_reps |
| lz | Latzug, enger neutraler Griff | ruecken_lat, bizeps | weight_reps |
| lzk | Latzug am Kabelturm, V-Griff | ruecken_lat, bizeps | weight_reps |
| kz | Unterstützte Klimmzüge, neutraler Griff | ruecken_lat, bizeps | **assisted** |
| br | Brustpresse Maschine, neutraler Griff | brust, trizeps, schultern | weight_reps |
| bpk | Brustpresse am Kabelturm, stehend | brust, trizeps, schultern | weight_reps |
| lse | Liegestütz erhöht, enge Hände | brust, trizeps | **bodyweight** |
| ru | Rudern am Kabel, neutral | ruecken_oben, ruecken_lat, bizeps | weight_reps |
| rmb | Rudermaschine mit Brustpolster | ruecken_oben, ruecken_lat, bizeps | weight_reps |
| kr | Einarmiges Kurzhantelrudern | ruecken_oben, ruecken_lat, bizeps | weight_reps |
| bi | Bizeps-Curls am Kabel | bizeps | weight_reps |
| bim | Bizeps-Maschine | bizeps | weight_reps |
| kc | Kurzhantel-Curls | bizeps | weight_reps |
| tr | Trizeps-Pushdown am Kabel | trizeps | weight_reps |
| tpe | Trizeps-Pushdown einarmig | trizeps | weight_reps |
| trm | Trizeps-Maschine, sitzend | trizeps | weight_reps |
| hy | Hyperextension | ruecken_unten, gesaess, beinbeuger | weight_reps |
| rsm | Rückenstrecker-Maschine | ruecken_unten | weight_reps |
| bd | Bird-Dog am Boden | bauch, ruecken_unten | **bodyweight** |

**up, Teil B:** 5 neue globale Übungen, damit Dehnblöcke und Halteübungen nicht leer starten. Alle bekommen `help` mit Gerät, Ausführung, Schulter und Fehlern, `alternatives: []` und sind schulterschonend (keine Überkopf-, Brust- oder Lat-Dehnung).

| Key | Name | kind | muscles | tracking |
|---|---|---|---|---|
| plk | Unterarmstütz (Plank) | kraft | bauch | time |
| dh_hb | Hüftbeuger-Dehnung im Halbkniestand | dehnen | hueftbeuger | time |
| dh_bb | Beinbeuger-Dehnung im Sitzen | dehnen | beinbeuger | time |
| dh_wa | Wadendehnung an der Wand | dehnen | waden | time |
| dh_ge | Gesäß-Dehnung in Rückenlage | dehnen | gesaess | time |

**down:** die 5 neuen Übungen löschen. Für Sätze an `plk` gilt: Löschen scheitert an der Pflicht-Relation; in diesem Fall nur `archived = true` setzen (try/catch). Bei den 26 Übungen `muscles` und `tracking` leeren.

**Folgen:** Die CI-Prüfung in `image.yml` wird zu `test "$E" = 31`. `data.test.js` erwartet 31 Übungen. Die Regex-Prüfung auf Dips, Überkopf, Nacken und Butterfly gilt für alle Übungen.

### 3.3 `1796745800_routines_data.js` (Konto-Daten)

Die Hilfsfunktionen stehen in der Datei, damit goja sie ohne Importe ausführen kann:
- `mondayOf`, `phaseAt` (wie Go `PhaseAt`, Standard `a`), `resolveValue`
- `convert(blocks, phase, exKinds)`, `assignBlockIds`, `goalFromPlan`

**up**, Reihenfolge:

1. Laden: `exKinds` = Map Key → `kind` aller Übungen. `gk` und `mi` = globale Vorlagen.
2. **Für jeden Nutzer `u`** (`findAllRecords("users")`):
   1. `cur = phaseAt(u.phase_log, now)`.
   2. **Kraft-Routine:**
      - Gibt es `gk.u.<uid>`, wird sie an Ort und Stelle umgeschrieben: `legacy = {blocks}`, `blocks = convert(blocks, phase(cur))`, `format = 2`. `key`, `name`, `kind`, `sort` und `phases` bleiben.
      - Sonst entsteht eine neue Kopie aus `gk`: `key gk.u.<uid>`, `name gk.name`, `kind kraft`, `sort 1`, `user`, `phases gk.phases`, `blocks convert(gk.blocks, phase(cur))`, `format 2`, `legacy {created:true}`.
   3. **Ausdauer-Routine:** wie Schritt 2 mit `mi`/`mi.u.<uid>`. `convert` setzt zusätzlich `optional: true` für die Blöcke `warm` und `prep` (heutiges `skippable`).
   4. **Weitere eigene Vorlagen** mit `.u.<uid>` und `format` ≠ 2: ebenfalls mit `cur` umwandeln (`legacy = {blocks}`).
   5. **`convert` je Block:**
      - `phase.*` mit `resolveValue` auflösen.
      - `type`:
        - Block hat ein Item mit `seconds` → `cardio`
        - alle Items mit `exKinds ≠ kraft` → `check`
        - sonst `sets`
      - Bei Cardio: `cardio = {role: id==='warm' ? 'warm' : 'main', zone2: id !== 'warm', activity:'', watts:0, speed_kmh:0, incline_pct:0}`. `activity` bleibt leer, die Einheit belegt dann wie bisher aus `tl-cardio-last` vor.
      - Jedes Item bekommt `id = ${b.id}-${exercise}-${i}`.
      - Reihenfolge und Block-IDs bleiben unverändert. `group` und `rest` bleiben.
   6. **`goal_log`**, nur wenn leer oder fehlend:
      - `tplK` = eigene Kraft-Kopie **vor** der Umwandlung (ihre `phases`), sonst `gk`. Das ist exakt die Quelle des heutigen Client-`cardioSoll`.
      - `cm(p)` = `cardio_min` der Phase `p`, sonst der ersten Phase.
      - `log = [{from:'2000-01-03', kraft:2, zone2: 2*cm('a')}]` plus je `phase_log`-Eintrag (sortiert) `{from, kraft:2, zone2: 2*cm(phase)}`. Ein Eintrag mit gleichem Wert wie der Vorgänger entfällt.
      - **Laufende Woche:** `g = goalFromPlan(planNeu, routinen)` (siehe 4.1). Weicht `g` vom geltenden Eintrag ab, kommt `{from: Montag(now), ...g}` dazu bzw. ersetzt einen Eintrag desselben Montags.
   7. **`notify.plan`:**
      - `n = notify` als Objekt, sonst `{}`.
      - `plan = Array.isArray(n.plan) ? n.plan : DEFAULT_PLAN` (Mo 16:00 kraft, Mi 08:00 ausdauer, Fr 16:00 kraft).
      - Ungültige Einträge bleiben unverändert stehen, `readNotify` filtert sie weiter.
      - Jeder gültige Eintrag bekommt `routine` = ID der Kraft- bzw. Ausdauer-Kopie und `optional = (kind === 'ausdauer')`, wenn die Felder fehlen.
      - Geschrieben wird `notify = {...n, plan}`. Andere Schlüssel bleiben, `tz` wird nicht ergänzt (Go nimmt den Standard).
3. **`sessions.title`** für alle Sessions mit leerem `title`: Name der Vorlage per `template`, sonst „Krafttag“ bzw. „Ausdauertag“.

**down**, Reihenfolge:
1. Vorlagen mit `legacy.blocks` → `blocks = legacy.blocks`, `format = 0`, `legacy = null`.
2. Vorlagen mit `legacy.created` → löschen. Die optionale `sessions.template` leert PocketBase dabei; `title` geht in Schritt 5 ohnehin verloren.
3. Neue Routinen (Format 2 ohne `legacy`) bleiben bestehen. Sie haben feste Zahlen und sind im Format 1 lesbar. Ein Kommentar im Code nennt die Grenze: `type`, `cardio` und `hold` werden von alten Clients ignoriert.
4. `routine` und `optional` aus allen `notify.plan`-Einträgen entfernen.
5. `goal_log` leeren, `sessions.title` leeren.
6. `phase_log` war unangetastet. down ist verlustfrei bis auf Routinen und Änderungen, die nach dem Deployment entstanden sind.

**CI-Smoke:** Eine frische Datenbank hat keine Nutzer. Es bleibt bei `T = 2` und `E = 31`.

**Neue Nutzer nach dem Deployment:**
- `ensureRoutines()` im Client: Hat der Nutzer beim ersten Laden mit Netz keine eigene Vorlage im Format 2, legt er `gk.u.<uid>` (Phase a) und `mi.u.<uid>` an.
- Eine Format-0-Kopie, die ein alter Client geschrieben hat, wird mit `phaseAt(phase_log)` umgewandelt (Update mit `format: 2`).
- Dazu schreibt er `goal_log` (ein Eintrag ab `2000-01-03` mit `goalFromPlan`) und ergänzt `notify.plan` um `routine`.
- Ein 400 wegen des Unique-Index heißt: ein anderes Gerät war schneller → Katalog neu laden.
- Offline zeigt die Startseite bis dahin die globalen Vorlagen, über `fromLegacy(tpl, 'a')` aufgelöst und startbar.

---

## 4. Wochen-Soll und Auswertung

### 4.1 Formeln

**`zone2Minutes(routine)`** = Σ `seconds / 60` aller `cardio`-Blöcke mit `cardio.zone2`. Weglassbare Blöcke zählen mit, weil sie zum Plan gehören.

**`goalFromPlan(plan, routines)`** zählt nur Einträge mit `isOptional(e) === false`, die Routine kommt aus `routineFor(e, routines)`:
- `kraft` = Anzahl dieser Einträge mit Routine-`kind === 'kraft'`
- `zone2` = Σ `zone2Minutes` dieser Routinen, gerundet

Beispiel: Mo Kraft A (20 min Zone 2), Fr Kraft B (30 min), Mi Ausdauer (Bonus) → `{kraft: 2, zone2: 50}`.

**`goalAt(log, date)`** = letzter Eintrag mit `from ≤ Montag(date)`.
- Rückfall bei leerem Log: `{kraft: 2, zone2: cardioSoll(templates, phaseAt(phase_log, date))}`.
- Das alte `cardioSoll` bleibt dafür in `stats.js` als `legacyZone2Soll`, nur für Format-1-Vorlagen.

**`withGoal(log, goal, now)`** wie `withPhase`:
- Einträge ab diesem Montag werden ersetzt.
- Gleicht der Wert dem Vorgänger, entsteht kein Eintrag (bzw. der der Woche wird entfernt).

### 4.2 Fortschreibung

- `goalLog = userField('goal_log', [], valid)`: lokal zuerst, offline nachgereicht, in `syncUserFields()`.
- `refreshGoal()` läuft **nur** nach erfolgreichem Speichern von Wochenplan oder Routine bzw. nach dem Archivieren oder Wiederherstellen einer Routine.
  - Ablauf: `g = goalFromPlan(...)`. Bei `g ≠ goalAt(log, heute)` → `goalLog.set(withGoal(log, g, now))`.
  - Kein automatisches Neuberechnen beim App-Start. Ein veralteter Katalog-Cache soll kein Soll schreiben.
- **Vergangene Wochen werden nie verändert.** Das Bearbeiten vergangener Einheiten ändert nur das Ist.

### 4.3 Auswertung und Startseite

- `weekSummary(entries, { goal: start => goalAt(log, start) })` liefert je Woche `kraftSoll` und `soll` (Zone 2). `KRAFT_SOLL` gibt es nur noch als Rückfall.
- Weitere Felder: `kraft` (Sessions mit `kind kraft`), `bonus` (übrige Sessions), `zone2` (`phase === 'ausdauer'`), `warm` = übriges Cardio (`phase === 'aufwaermen'`), `total`.
- `weekStreak`: Eine Woche zählt nur bei `kraftSoll > 0 && kraft ≥ kraftSoll`. Wochen mit `kraftSoll 0` unterbrechen die Serie nicht und zählen nicht.
- Texte:
  - Die Kachel „Aufwärmen“ heißt „Weiteres Cardio“.
  - Erklärtext: „Soll aus deinem Wochenplan. Gilt ab <Mo TT.MM.>, frühere Wochen behalten ihr Soll.“
  - „Ausdauertag · Bonus, nicht im Soll“ wird zu „Weitere Einheiten · nicht im Soll“.
  - Der WHO-Hinweis bleibt (Zone 2 + weiteres Cardio).
- Übungsverlauf: `kraftEx` umfasst alle nicht archivierten Übungen mit `kind kraft`, eigene eingeschlossen.
  - `time`: Diagramm „längste Haltezeit (s)“.
  - `bodyweight`: „meiste Wdh“.
  - `assisted`: Gegengewicht, wie heute.
- CSV: neue Spalte „Sekunden“. Typ je Cardio-Zeile aus `role`/`phase`: „Aufwärmen“, „Zone 2“, „Cardio“, „Cool-down“. Die Spalte „Phase“ bleibt mit Altwerten.

### 4.4 Übergang

Der alte Client rechnet weiter über `phase_log` und `phases` der Kopie. Das ist nur eine abweichende Anzeige, es gehen keine Daten verloren. Ein lokal noch offener Phasenwechsel (`tl-phase-log.dirty`) wird beim ersten Start einmal als `goal_log`-Eintrag übernommen (`cardio_min` der Phase × 2) und dann verworfen.

---

## 5. Mitteilungen

### 5.1 Format

```json
{"tz":"Europe/Vienna","rest":true,"reminder":true,"upload":true,"weekly":true,
 "plan":[{"day":1,"time":"16:00","kind":"kraft","routine":"abc123","optional":false},
         {"day":3,"time":"08:00","kind":"ausdauer","routine":"def456","optional":true},
         {"day":5,"time":"16:00","kind":"kraft","routine":"ghi789","optional":false}]}
```

### 5.2 `web/src/lib/notify.js`

- `validDay`:
  - `Object.hasOwn(KINDS, d.kind)` statt `in`
  - `routine` fehlt oder ist ein String ≤ 40 Zeichen
  - `optional` fehlt oder ist ein Bool
- `readNotify` gibt die Einträge unverändert durch (es wird nur gefiltert).
- `saveNotify` bleibt online-only. Neu ist `planEntry(day, time, routine, optional)`, das `kind` aus der Routine setzt.
- Neu in `lib/schedule.js`: `routineFor`, `isOptional`, `planForDay(plan, date)` (erster Eintrag des Wochentags).

### 5.3 Go-Backend (`backend/push/`)

**`settings.go`**
- `PlanDay` bekommt `Routine string \`json:"routine"\`` und `Optional bool \`json:"optional"\``.
- Die Gültigkeit bleibt unverändert, `kind` ist Pflicht.

**`scheduled.go`**
- `remind`:
  - Ist `p.Routine` gesetzt, `FindRecordById("templates", p.Routine)`. Gehört der Datensatz dem Nutzer und ist er nicht archiviert, dann `ReminderMessage(p.Kind, name)`, sonst `ReminderMessage(p.Kind, "")`.
  - Titel mit Namen: „Heute: Kraft A“. Ohne Namen wie bisher „Heute ist Krafttag/Ausdauertag“. Der Text richtet sich wie bisher nach `kind`.
  - Unterdrücken bei vorhandener Einheit unverändert, unabhängig von `kind`.
- Neu `GoalAt(raw []byte, weekStart time.Time) (kraft, zone2 int, ok bool)` aus `goal_log`.
- `SummarizeWeek`:
  - Mit Log: `Soll`/`KraftSoll` aus `GoalAt`.
  - Ohne Log: `PhaseAt` → `cardioSoll(userId, phase)` über `FindRecordsByFilter("templates", "kind = 'kraft' && (user = '' || user = {:u})", "-user,sort", 0, 0, ...)`. Die eigene Kopie wird bevorzugt, Vorlagen anderer Nutzer werden ignoriert (behebt den heutigen Fehler). `KraftSoll = 2`.
- `Week` bekommt `KraftSoll`.
- `WeeklyMessage`:
  - `"Kraft %d/%d · Zone 2 %s/%d min · Weiteres Cardio %s min · Schulter Ø %s"`
  - Bei `KraftSoll == 0`: `"Kraft %d"`
  - Bei `Soll == 0`: `"Zone 2 %s min"`

`routes.go` und `jobs.go` bleiben unverändert.

### 5.4 `web/src/lib/localNotify.js`

- `reminderMessage(kind, name)` mit genau den Go-Texten.
- `planNotifications` übergibt den Namen aus `routineFor(e, catalog)`. Die Ref bleibt `reminder|YYYY-MM-DD|HH:MM`.
- `weeklyMessage` identisch zu Go.
- `currentWeek(entries, goalLog, now)` nutzt `goalAt`.
- Neu planen auch nach dem Speichern von Wochenplan oder Routine (`refreshPush()`).

### 5.5 Alte Clients

Der Go-Server ignoriert Zusatzfelder nicht mehr, sondern nutzt sie. Alte Clients reichen sie durch:
- `validDay` filtert nur und kopiert nicht um.
- `addDay` alter Clients legt Einträge ohne `routine` an → Rückfall über `kind`.
- Ein alter Client speichert `notify` als Ganzes. Die Zusatzfelder **in** den Einträgen bleiben dabei erhalten.

---

## 6. Einheit

### 6.1 Start und Kopie des Plans

- `startSession(routine, catalog)` legt `s.plan = { tplId, tplKey, name, kind, blocks }` an. `blocks` ist die Ausgabe von `resolveRoutine`, schon aufgelöst mit Name, Hinweis, `type`, `tracking`, `cardio` und `optional` je Item bzw. Block.
- `s.phaseKey` entfällt.
- Danach liest die Einheit ausschließlich `s.plan`. Bearbeiten, Archivieren oder ein Server-Update während der Einheit sind ohne Wirkung.
- `ensurePlan(s, catalog)` für `tl-live` aus der Vorgängerversion (ohne `plan`): einmal `resolveTemplate(tpl per tplKey, s.phaseKey)` mit den Alt-IDs, dann in `s.plan` schreiben. Fehlt die Vorlage, wie heute zurück zu `/`.

### 6.2 `resolveRoutine(tpl, exercises)` in `data.js`

- Format ≠ 2 → vorher `fromLegacy(tpl, phaseKey)`.
- Item-`type`:
  - `cardio` → `timer`
  - `check` und `stretch` → `check`
  - `sets` → `sets`
- `id = it.id ?? ${b.id}-${exercise}-${i}`.
- Ausgabe je Item zusätzlich: `tracking`, `hold`, `side`, `cardio` (Block-Meta), `optional`.
- `resolveTemplate` bleibt als Alias.

### 6.3 Schritte (`steps.js`)

- `check` und `stretch` ergeben je einen Schritt pro Block. Supersatz über gleiche `group` wie heute, Timer einzeln.
- `stepTitle` liefert bei Check, Stretch und Timer den Blocknamen.

### 6.4 Cardio (`sections.js` und Seite)

- `phaseOf(item)` = `item.cardio ? (item.cardio.zone2 ? 'ausdauer' : 'aufwaermen') : (blockId === 'warm' ? 'aufwaermen' : 'ausdauer')`. `roleOf(item)` entsprechend.
- `skippable(block)` = `block.optional === true`. Rückfall ohne das Feld: alte Regel mit `kind`/Block-ID.
- `extraItem(id, block)` übernimmt die `cardio`-Meta des Blocks mit `role: 'main'`. Neue IDs: `<blockId>-x-<n>`. Alte `cardio-x-n` landen beim letzten Block mit `zone2`, sonst am letzten Cardio-Block.
- „+ Weiteres Gerät“ an jedem Cardio-Block mit `zone2`.
- Labels: Blockname bzw. „<Blockname> · 2“.
- `initParts` belegt in dieser Reihenfolge vor:
  1. Wert, der im Teil schon steht
  2. `block.cardio.activity` und Intensität
  3. `tl-cardio-last` (`{warm, cardio}`, `cool` nutzt `warm`)
  4. leer
- Die Dauer kommt aus der Routine und bleibt mit −5/−1/+1/+5 änderbar (`s.dur`).
- `finish()` schreibt je Teil `{phase, role, device, minutes, ...cardioDetails}`.

### 6.5 Tauschen

- Der Knopf ⇄ erscheint bei jedem `sets`-Item ohne erfassten Satz, also nicht mehr nur bei Übungen mit Alternativen.
- Er öffnet `ExercisePicker` im Modus „Gerät besetzt?“ mit den Abschnitten „Alternativen zu X“, „Zuletzt genutzt“, „Alle A–Z“ und dem Art-Filter „Kraft“ vorgewählt.
- `s.swaps[itemId] = key` wie heute, „Zurück zu X“ bleibt.
- Wechselt die Erfassungsart, passen sich die Eingaben an (`ensureInput`).

### 6.6 Erfassungsarten

| `tracking` | Eingabe | Gespeichert | Steigerung (`progressionHint`) |
|---|---|---|---|
| `weight_reps` | kg + Wdh | `kg`, `reps` | wie heute: + 2,5 kg |
| `assisted` | Gegengewicht + Wdh | `kg`, `reps` | wie heute: − 2,5 kg |
| `bodyweight` | nur Wdh | `kg 0`, `reps` | alle Sätze an der Obergrenze → „↑ Mehr Wdh: Ziel <top+2>“ |
| `time` | Sekunden (vorbelegt mit Letztes Mal bzw. Untergrenze), plus Knopf „Stoppuhr“ (Antippen startet, Antippen stoppt und übernimmt) | `seconds`, `reps 0`, `kg` Zusatzgewicht (optional über „+ Gewicht“) | alle Sätze ≥ Obergrenze → „↑ Länger halten: <max+5> s“ |

- Die Stoppuhr rechnet über Zeitstempel, ohne Push.
- `Satz antippen = erfassen` bleibt: Bei `time` erfasst der Satz-Knopf mit dem Eingabewert.

### 6.7 Speichern, Outbox, Bearbeiten

- **`finish()`:**
  - `session.title = s.plan.name`, `kind = s.plan.kind`, `phase = ''`.
  - `sets_planned` = Σ `sets` der `sets`-Items in nicht weggelassenen Blöcken.
  - `prep_done` = Keys der abgehakten Check-Items.
  - `sets[]` mit `seconds`.
- **Outbox-Eintrag:** zusätzlich `tplId`.
- **`outbox.js`:**
  - `template: it.tplId || tplId[it.tplKey] || ''`.
  - `seconds` im selben `set_logs.create` (kein neuer Teilschritt, `doneSets` genügt).
  - `role` im selben `cardio_logs.create`.
- **Bearbeiten (`edit.js`, `einheiten/bearbeiten`):**
  - Die Phasenwahl entfällt, `phase` wird unverändert durchgereicht.
  - Felder je `tracking` (Sekunden / Wdh / kg).
  - „Übung hinzufügen“ öffnet den Picker statt der Liste `missing`.
  - Cardio-Art als Segment „Aufwärmen | Zone 2 | Cardio | Cool-down“ ↔ `(role, phase)`: `(warm, aufwaermen)`, `(main, ausdauer)`, `(main, aufwaermen)`, `(cool, aufwaermen)`. Altzeilen ohne `role` werden aus `phase` abgeleitet.
  - `serverToForm` findet die Vorlage auch archiviert, Name aus `title`.

### 6.8 Vorwerte und Rekorde

- `loadLastValues` und `rememberLastValues` übernehmen `seconds`.
- `findRecords(sets, history, trackingOf)`:
  - `time`: längere Haltezeit bei gleichem oder höherem kg
  - `bodyweight`: mehr Wdh
  - `assisted`: weniger Gegengewicht
  - `weight_reps`: wie heute
- Rekord-Texte entsprechend, z. B. „Unterarmstütz: 50 s (vorher 45 s)“.

### 6.9 Energie (`energy.js`)

- `cardioMet` nimmt `role` mit auf:
  - `warm` und `cool` → leichte Werte (heute `aufwaermen`)
  - `main` → Hauptwerte, auch ohne Zone 2
  - Rückfall `phase`
- Die pauschalen 4 min Vorbereitung bleiben (siehe Risiken).

---

## 7. Screens und Interaktion

Für alle Screens gilt:
- iPhone 12 (390 × 844), ab 360 px geprüft, Touch-Ziele ≥ 44 px, Eingaben 16 px.
- Bottom-Sheets über `BottomSheet.svelte`, Icons aus Lucide (`@lucide/svelte/icons/<name>`), Farben nur über Tokens.
- Hover nur unter `(hover:hover)`, `:active { scale(.97) }` 120 ms auf Knöpfen.
- Keine Animation auf Steppern, Chips, Haken und Tastaturaktionen.
- Die TabBar ist auf `/plan*` ausgeblendet.

### 7.1 `/plan`: „Routinen & Wochenplan“

**Kopf:** `.back`, Titel „Plan“, Untertitel „Wochenplan und Routinen“.

**Abschnitt „Woche“** (Icon `calendar-days`): Karte mit immer 7 Zeilen Mo–So, je 56 px.
- Aufbau: Kürzel (Barlow 600), `KindIcon`, Routinenname, darunter 13 px „16:00“ bzw. „16:00 · Bonus“, rechts `chevron-right`.
- Ruhetag gedämpft: „Ruhetag“.
- Altdaten mit zwei Einträgen pro Tag: Die Zeile zeigt den ersten mit dem Abzeichen „+1“. Eine Änderung ersetzt alle Einträge des Tags.

**Sheet „Montag“** (Titel = Wochentag):
- Radioliste aus allen nicht archivierten Routinen plus „Ruhetag“ (Zeilen 52 px, Häkchen `check`).
- „Uhrzeit“ als `input type=time`.
- Schalter „Zählt zum Wochen-Soll“, aus = „Bonus – zählt nicht ins Soll“. Vorgabe: an bei Kraft, aus bei Ausdauer.
- Fußnote: „Erinnerung nur, wenn an dem Tag noch keine Einheit erfasst ist.“ Ist die Erinnerung in den Einstellungen aus: „Erinnerungen sind aus – Einstellungen“ (Link).
- **Speichern:**
  - Jede Änderung wird sofort angewendet und gespeichert (`saveNotify`, dann `refreshGoal`, dann `refreshPush`). Danach 5 s der Hinweis „Montag: Kraft A · Rückgängig“.
  - Offline oder Fehler: Die Änderung wird zurückgenommen, Hinweis „Kein Netz – Wochenplan nicht gespeichert“.

**Unter der Karte** (14 px, gedämpft): „Soll pro Woche: 2 Krafttage · Zone 2 40 min. Gilt ab Mo 30.11., frühere Wochen bleiben.“
Leer: „Kein Trainingstag geplant – keine Erinnerungen, kein Wochen-Soll.“

**Abschnitt „Routinen“** (Icon `dumbbell`):
- Karten ≥ 72 px mit `KindIcon`, Name (17 px/600) und Meta „ca. 64 min · 4 Blöcke · Mo, Fr“. Bei vorhandenem Entwurf das Abzeichen „Entwurf“.
- Rechts `grip-vertical` (Ziehen) und `ellipsis` (Sheet mit Umbenennen, Kopieren, Nach oben, Nach unten, Löschen).
- Antippen der Karte öffnet den Editor.
- **Löschen** setzt `archived: true`, `format: 2` und zeigt „Kraft B gelöscht · Rückgängig“ (5 s). Wochentage mit dieser Routine werden Ruhetage (gespeichert); Rückgängig stellt beides wieder her.
- **„Neue Routine“** (volle Breite, 52 px, `plus`) öffnet ein Sheet:
  - Name (Pflicht, Platzhalter „z. B. Kraft B“)
  - „Starten mit“ als Radiokarten:
    - „Leer“
    - „Standard Krafttag – Einstieg (2 Sätze, Zone 2 28 min)“
    - „Standard Krafttag – Aufbau (3 Sätze, Zone 2 20 min)“
    - „Standard Ausdauertag“
    - „Kopie von <Routine>“ (je eigene)
  - „Anlegen“ (nur online) erstellt die Routine und öffnet den Editor. „Zählt als“ ist vorbelegt (leer = Kraft).
- **Fußzeile** (52 px, `list-plus`): „Übungen verwalten“ → `/plan/uebungen`.
- Alter Link `/plan?v=<basekey>` → Editor der passenden Routine.

### 7.2 Routineneditor `/plan/routine?id=<id>`

**Kopf (sticky, Blur):**
- `.back`, Name als Inline-Feld (20 px/600, `enterkeyhint=done`).
- Darunter „Kraft · ca. 64 min · 16 Sätze“.
- `ellipsis` öffnet ein Sheet mit „Zählt als: Krafttag | Ausdauertag“ (Segment), Kopieren, Änderungen verwerfen, Löschen.

**Blockkarten:**
- Kopfzeile 52 px: Griff, Typ-Icon, Name (600), rechts Zusammenfassung („10 min“, „5 Übungen“), `ellipsis`.
- Typ-Icons: `heart-pulse` Cardio, `dumbbell` Übungen, `list-checks` Checkliste, `stretch-horizontal` Dehnen.
- Block-Menü: Umbenennen, Hinweis bearbeiten, Schalter „In der Einheit weglassbar“, Duplizieren, Nach oben, Nach unten, Löschen.
- Löschen ist sofort wirksam mit „Schulter-Vorbereitung entfernt · Rückgängig“. Jeder Block ist löschbar, auch Aufwärmen und Vorbereitung.

**Cardio-Block:** eine Zeile „Crosstrainer · 10 min · Aufwärmen“ bzw. „Laufband gehen · 20 min · Zone 2 · 5,5 km/h · 8 %“. Antippen öffnet das **Sheet „Cardio“**:
- Rolle als Chips: „Aufwärmen | Hauptteil | Cool-down“.
- Aktivität (`radiogroup`): „Keine Vorgabe (zuletzt gewählt)“ plus die 6 Einträge aus `ACTIVITIES`. Bei Rudern `ROWING_HINT`.
- Dauer als Stepper −5 −1 [20 min] +1 +5 (1–180).
- „Intensität (optional)“: passende Felder km/h + Steigung % bzw. Watt (`inputmode=decimal`).
- Schalter „Zählt als Zone 2“, vorbelegt aus der Rolle.
- Der Blockname folgt der Rolle (Aufwärmen, Zone 2/Cardio, Cool-down), bis er von Hand geändert wurde.

**Übungsblock:**
- Zeilen 64 px: Griff, Name (bis 2 Zeilen, 16 px/600), Meta 13 px „3 × 12–15 · 75 s Pause“ bzw. „3 × 30–45 s halten“.
- Supersatz: 3 px breite Klammer in `--primary` links, Buchstaben-Abzeichen „A“ (berechnet).
- Zwischen zwei Zeilen ein Verbindungsknopf `link-2`/`unlink-2` (Trefferfläche 44 × 28 px, optisch auf der Trennlinie). `aria-label`: „Beinpresse mit Latzug als Supersatz verbinden“ bzw. „Supersatz zwischen Beinpresse und Latzug lösen“.
- **Sheet zur Übung** (Titel = Übungsname):
  - Sätze als Stepper 1–10.
  - „Wdh von“ und „bis“ (bis optional). Bei `time`: „Sekunden von/bis“ (5–600).
  - „Pause“ als Stepper ±15 s plus Chips 0/60/90/120 s. Im Supersatz an allen außer der letzten Übung der Text „direkt weiter zu Latzug – Pause nach dem Supersatz“.
  - Schalter „Mit nächster Übung verbinden (Supersatz)“.
  - Zeilen: „Übung tauschen“ (Picker, Einzelauswahl), „Hilfe ansehen“, „Nach oben“, „Nach unten“, „Entfernen“ (`--destructive`, mit Rückgängig).
- Unten „+ Übungen hinzufügen“ (52 px, gestrichelt) öffnet den Picker mit Mehrfachauswahl. Neue Zeilen übernehmen Sätze, Wdh und Pause der vorigen Zeile, sonst 3 × „10–12“, 90 s.

**Checkliste und Dehnen:** gleiche Zeilen ohne Pause und Supersatz.
- Meta Checkliste: „1 × 15“.
- Meta Dehnen: „30 s je Seite“, im Sheet „Halten (s)“ und Schalter „je Seite“.

**Leere Zustände:**
- Leerer Block: „Noch keine Übung. + Übung“.
- Leere Routine: „Diese Routine ist leer. Beginne zum Beispiel mit Aufwärmen.“ mit den Block-Kacheln direkt darunter.

**Speichern-Leiste (sticky unten):**
- Erscheint nur bei Änderungen: „Speichern“ (52 px, primär).
- Offline: deaktiviert, Text „Offline – Entwurf bleibt auf diesem Gerät“. Beim Ereignis `online` wieder aktiv.
- Bei Fehlern: Tipp auf „Speichern“ scrollt zum ersten Feld mit `aria-invalid`, Text „Bitte die markierten Felder prüfen.“
- Erfolg (`OkText`): „Gespeichert · gilt ab der nächsten Einheit“. Ändert sich dabei das Soll, zusätzlich „Wochen-Soll jetzt Zone 2 50 min (ab dieser Woche)“.

**Prüfung direkt am Feld:**
- Name 1–60 Zeichen.
- Sätze 1–10.
- Wdh: Zahl 1–99, „bis“ ≥ „von“.
- Pause 0–600 s, Cardio 1–180 min, Halten 5–600 s.
- Cardio-Block mit genau einem Item.
- Mindestens ein Block mit Inhalt.

**Entwurf:**
- Jede Änderung schreibt `tl-routine-draft:<id>` = `{base: updated, form, at}`, über einen `$effect` mit 300 ms Verzögerung. Beim Ziehen erst beim Loslassen.
- Verlassen ohne Speichern fragt nicht nach.
- Beim Öffnen mit Entwurf: Banner „Nicht gespeicherte Änderungen von 14:32 · Weiter / Verwerfen“.
- Ist der Serverstand neuer als `base`: „Inzwischen auf einem anderen Gerät geändert – Entwurf trotzdem verwenden? / Verwerfen“.

### 7.3 Block hinzufügen

„+ Block“ unter dem letzten Block öffnet das Sheet „Block hinzufügen“ mit 6 Kacheln (2 Spalten, je 88 px, Icon und Erklärzeile):

| Kachel | Erklärzeile |
|---|---|
| Aufwärmen | Cardio, 10 min |
| Zone 2 | Cardio, 20 min, zählt als Zone 2 |
| Cool-down | Cardio, 5 min |
| Übungen | Sätze & Supersätze |
| Checkliste | Mobilität, Vorbereitung |
| Dehnen | Halten in Sekunden |

Der neue Block wird am Ende eingefügt und hingescrollt. Bei „Übungen“, „Checkliste“ und „Dehnen“ öffnet sich sofort der Picker mit vorgewählter Art.

### 7.4 Übungs-Picker (`ExercisePicker.svelte`)

Bottom-Sheet, 88dvh. Modi: „Übungen hinzufügen“ (Mehrfachauswahl), „Übung tauschen“ (Einzelauswahl), „Gerät besetzt?“ (Einheit).

**Oben, fest:**
- Suchfeld `type=search`, 16 px, `enterkeyhint=search`, kein Autofokus, Platzhalter „Übung suchen“.
- Die Suche ignoriert Groß-/Kleinschreibung, Umlaute (ä = ae) und Bindestriche und durchsucht Name, Hinweis und Muskel-Labels.
- Filter-Chips in einer waagrecht scrollbaren Zeile (`touch-action: pan-x`), sichtbar 36 px, Trefferfläche 44 px:
  - Art: Alle · Kraft · Mobilität · Dehnen · Cardio
  - Muskel: Brust · Rücken · Schultern · Arme · Beine & Gesäß · Rumpf · Ganzkörper (Gruppen siehe `muscles.js`)

**Liste in Abschnitten:**
1. „Alternativen zu X“ (nur beim Tauschen)
2. „Zuletzt genutzt“ (bis 6, aus `tl-stats` und Outbox)
3. „Eigene Übungen“
4. „Alle A–Z“

Archivierte Übungen erscheinen nicht.

**Zeile (56 px):**
- Name, darunter 13 px „Beine · Gewicht × Wdh“, Abzeichen „Eigene“.
- Rechts `info` (44 px) öffnet die Detailansicht im selben Sheet: Seitenwechsel 200 ms `--ease-out`, bei reduzierter Bewegung nur Deckkraft. Oben „Zurück“, darin `ExerciseHelp` mit Muskelgruppen und Erfassungsart. Bei eigenen Übungen zusätzlich „Bearbeiten“.

**Auswahl:**
- Mehrfachauswahl: Antippen setzt `circle-check` mit Reihenfolge-Nummer. Unten eine feste Leiste „2 Übungen hinzufügen“ mit Schalter „als Supersatz“.
- Einzelauswahl: Antippen wählt und schließt.
- In der Einheit zusätzlich „Letztes Mal: …“ je Zeile.

**Keine Treffer:** „Keine Übung zu „Plank“.“ plus Knopf „„Plank“ als eigene Übung anlegen“. Unten im Picker immer „Eigene Übung anlegen“.

### 7.5 Eigene Übung (`ExerciseForm.svelte`)

Ansicht im Picker oder Sheet auf `/plan/uebungen`. Titel „Neue Übung“ bzw. „Übung bearbeiten“.

1. Name (Pflicht, 2–60 Zeichen).
2. Art als Segment: Kraft | Mobilität | Dehnen | Cardio.
3. „Muskelgruppen“ als Chips (Mehrfachauswahl, bei Kraft mindestens eine).
4. „Erfassung“ als 4 Radiokarten (64 px):
   - „Gewicht × Wdh – z. B. 40 kg × 12“
   - „Gegengewicht (unterstützt) – weniger kg ist besser“
   - „Eigengewicht – nur Wiederholungen“
   - „Zeit – Sekunden halten, z. B. Plank“

   Bei Dehnen ist „Zeit“ vorgewählt, bei Cardio ist die Erfassung ausgeblendet.
5. „Hinweis“ (optional, 300 Zeichen).
6. „Ausführung“ (optional, eine Zeile je Schritt).

**Schulter-Warnung:** Passt der Name auf `/dips|nacken|überkopf|ueberkopf|butterfly/i`, erscheint ohne Sperre der Hinweis „Achtung Schulter: …“ (seit dem Trainer-Paket neutral, für jedes Konto: „Bei einer Schulter-Einschränkung diese Art Übung vorher mit dem Behandlungsteam klären.“).

**Speichern** nur online. Offline: „Kein Netz – Übung wird nicht angelegt“, das Formular bleibt offen. Nach dem Anlegen ist die Übung im Picker direkt ausgewählt.

**`/plan/uebungen`:**
- „Eigene Übungen“: Zeilen mit Bearbeiten und „Löschen“ (archivieren, mit Rückgängig). Wird die Übung in Routinen verwendet, steht dabei: „Wird in Kraft A verwendet – bleibt dort, bis du sie tauschst.“
- „Katalog“: nur lesen, Suche und Filter wie im Picker, Hilfe ansehen.
- Leer: „Fehlt dir eine Übung im Katalog? Leg sie an.“

### 7.6 Umsortieren (`SortList.svelte`, Logik in `reorder.js`)

- Nur am Griff (44 × 44, `touch-action: none` nur dort). Ab 6 px Weg aktiv, `setPointerCapture`, `haptic('light')` beim Aufnehmen und Ablegen.
- Die Zeile folgt 1:1 über direkt gesetztes `transform`, ohne `$state` pro Bewegung, leicht angehoben (Schatten, `scale(1.02)`). Die anderen Zeilen weichen in 200 ms `--ease-out` aus.
- Autoscroll am Rand bis 12 px pro Frame. Gummiband über die Listenenden mit `rubber` aus `gesture.js`.
- Ablegen: 150 ms Gleiten, erst danach ändert sich die Reihenfolge im `$state`.
- Übungen bewegen sich einzeln. Danach normalisiert `normalizeGroups`. Geht ein Supersatz dadurch verloren oder ändert er sich: „Supersatz A aufgelöst · Rückgängig“.
- **Tastatur:** Der Griff ist ein `button`. Leertaste nimmt auf, Pfeiltasten verschieben ohne Animation, Leertaste legt ab, Escape bricht ab. `aria-live`: „Beinpresse, Position 2 von 7.“ Zusätzlich „Nach oben/unten“ in den Menüs.
- Bei reduzierter Bewegung kein Abheben und kein Gleiten, das 1:1-Folgen bleibt.

### 7.7 Startseite

- Nennt der Wochenplan für heute eine Routine: große Karte „Heute: Kraft A · 16:00“ mit `KindIcon`, Meta und „Starten“ (56 px). Darunter „Weitere Routinen“ kompakt (`.tpl`, Knopf „Starten“).
- „Heute geplant“ markiert genau die Routine aus `routineFor(planForDay(heute))`.
- Kalender: `planned` = `kind` der Routine, `title`/`aria-label` = „Mo: Kraft A, 16:00“.
- „Diese Woche“ über `goalAt`. Die Kachel zeigt `kraft/kraftSoll`.
- Link „Plan anpassen“ heißt jetzt „Routinen & Wochenplan“.
- Erster Start eines neuen Kontos: `ensureRoutines`, dann `OkText` „Standardplan übernommen – anpassbar unter Routinen & Wochenplan“.

### 7.8 Einstellungen

- Die Abschnitte „Trainingsphase“ und „Trainingsplan“ entfallen.
- Neu ist die Zeile „Routinen & Wochenplan“ (Icon `calendar-days`, 52 px) mit Kurzfassung „Mo Kraft A · Mi Ausdauer · Fr Kraft B“, Link `/plan`.
- Benachrichtigungen (Aktivieren, Test, Schalter) und der Hinweis zu doppelten Erinnerungen bleiben.
- Beim Abmelden zählt `goalLog` (über die userField-Pending-Abfrage) statt `phasePending()`.

---

## 8. Datei-für-Datei-Änderungsliste

**Neu, Backend:**
- `backend/pb_migrations/1796745600_routines_schema.js`
- `backend/pb_migrations/1796745700_exercise_catalog.js`
- `backend/pb_migrations/1796745800_routines_data.js`

**Geändert, Backend:**
- `backend/push/settings.go`: `PlanDay.Routine`, `PlanDay.Optional`
- `backend/push/scheduled.go`: `ReminderMessage(kind, name)`, Namensauflösung in `remind`, `GoalAt`, `SummarizeWeek` mit `KraftSoll`, `cardioSoll(userId, phase)` gefiltert, `WeeklyMessage`
- `backend/push/push_test.go`

**Neu, `web/src/lib/`:**
- `routine.js`: `fromLegacy`, `resolveRoutine` (oder in `data.js`), `toForm`/`fromForm`, `validateRoutine`, `estimateMinutes`, `assignBlockIds`, `normalizeGroups`, `linkNext`/`unlink`, `moveBlock`/`moveItem`, `zone2Minutes`, `deriveKind`, `newId`, `newRoutine`/`copyRoutine`/`saveRoutine`/`archiveRoutine`/`restoreRoutine`, `ensureRoutines`, Entwurf (`readDraft`/`writeDraft`/`clearDraft`)
- `goal.js`: `goalLog` (userField), `goalAt`, `withGoal`, `goalFromPlan`, `refreshGoal`
- `schedule.js`: `routineFor`, `isOptional`, `planForDay`
- `exercises.js`: `TRACKING`, `KIND_LABELS`, `searchExercises`, `normalizeText`, `recentKeys`, `pickerSections`, `validateExercise`, `saveExercise`, `archiveExercise`, `shoulderWarning`
- `muscles.js`: `MUSCLES`, `MUSCLE_GROUPS`
- `reorder.js`: `targetIndex(y, rects)`, `move(list, from, to)`
- Komponenten: `ExercisePicker.svelte`, `ExerciseForm.svelte`, `SortList.svelte`, `UndoToast.svelte` (aus der Einheit ausgelagert), `Stepper.svelte`, `BlockCard.svelte`, `CardioBlockSheet.svelte`, `ItemSheet.svelte`, `WeekPlan.svelte`

**Neu, `web/src/routes/`:**
- `plan/+page.svelte` (neu geschrieben)
- `plan/routine/+page.svelte`
- `plan/uebungen/+page.svelte`

**Geändert:**

| Datei | Änderung |
|---|---|
| `lib/data.js` | `loadCatalog` mit `muscles`, `tracking`, `archived`, `format` (ohne `legacy`). `routines(templates)` (eigene Format-2-Routinen, nicht archiviert, nach `sort`; sonst globale als Standard). `planTemplates` → Alias. `resolveTemplate` → `resolveRoutine`. `progressionHint` je `tracking`. `loadLastValues` mit `seconds`. |
| `lib/steps.js` | `stretch` wie `check` |
| `lib/sections.js` | `phaseOf`/`roleOf` über Item-Meta, `skippable(block)`, `withExtras` je Block mit Rückfall `cardio-x-n`, Labels aus dem Blocknamen |
| `lib/live.svelte.js` | `startSession(routine, catalog)` mit `s.plan`, `ensurePlan` |
| `routes/einheit/+page.svelte` | `s.plan`, Picker-Tausch, Erfassungsarten, Stoppuhr, Cardio-Vorbelegung aus dem Block, `optional`, Extras je Block, `finish` mit `title`, `role`, `seconds`, `tplId` |
| `lib/outbox.js` | `tplId`, `seconds`, `role` |
| `lib/stats.js` | `title`, `goalAt`, `kraftSoll` je Woche, `legacyZone2Soll`, CSV (Sekunden, Typ aus Rolle) |
| `lib/records.js` | Rekorde je `tracking`, `weekStreak` mit `kraftSoll > 0` |
| `lib/summary.js` | Rekord-Texte für Sekunden und Wdh |
| `lib/energy.js` | `role` in `cardioMet` |
| `lib/metrics.js` | `zone2` unverändert (`phase === 'ausdauer'`) |
| `lib/notify.js` | `validDay` (`hasOwn`, `routine`, `optional`), `planEntry` |
| `lib/localNotify.js` | `reminderMessage(kind, name)`, `weeklyMessage`, `currentWeek(entries, goalLog)` |
| `lib/edit.js` + `routes/einheiten/bearbeiten/+page.svelte` | ohne Phasenwahl, Felder je `tracking`, Picker, Cardio-Segment mit 4 Werten, `title` |
| `routes/einheiten/+page.svelte` | Name aus `title` |
| `routes/+page.svelte` | Heute-Karte, `ensureRoutines`, `goalAt`, Kalender mit Namen |
| `routes/auswertung/+page.svelte` | ohne `kraftTpl`/`phase`, Erklärtext, Verlauf je `tracking` |
| `routes/einstellungen/+page.svelte` | Phase und Trainingsplan raus, Zeile „Routinen & Wochenplan“ |
| `lib/ExerciseHelp.svelte` | Muskelgruppen, Erfassungsart, eigene Übung ohne `help` |
| `lib/account.js` | `tl-routine-draft:*` und `tl-goal-log` als Kontodaten (sofern die Liste explizit ist) |
| `lib/phase.js` | nur `phaseAt`/`cachedPhaseLog` (Rückfall, Übernahme eines offenen Wechsels). `setPhase`/`syncPhaseLog` raus aus App-Start und UI. |

**Gelöscht:** `lib/planEdit.js` (ersetzt durch `routine.js`), `tests/unit/planEdit.test.js`, `tests/e2e/plan.spec.js` (ersetzt).

**Weitere:**
- `.github/workflows/image.yml`: `E = 31`
- `web/tests/helpers/seed.js`: führt zusätzlich `1796745700_exercise_catalog.js` aus
- `web/tests/helpers/mock-api.js` (siehe 9.3)
- `CLAUDE.md`, `README` (siehe 11)

---

## 9. Testplan

### 9.1 Unit (`node:test`, `web/tests/unit/`)

**`routine.test.js`** (neu)
- `fromLegacy(gk,'a'|'b')`: 64 min, Sätze 2/3, Zone 2 1680/1200 s, Gruppen und Pausen `[['A',0],['A',75],…,['D',60]]`, IDs `warm-warm-0`, `cardio-z2-0`.
- Das **alte** `resolveTemplate` (als Kopie in `tests/helpers/legacyResolve.js`) liefert für `fromForm(...)` dieselben Typen, Gruppen, Pausen und Timer. Stretch-Items werden dabei `check`, nie `timer`.
- `toForm`/`fromForm` als Rundlauf mit allen 4 Blocktypen.
- `assignBlockIds`: Ein zweiter Zone-2-Block bekommt nicht `cardio`, ein Cool-down nicht `warm`.
- `normalizeGroups`: Lücken lösen sich, Buchstaben A, B, C fortlaufend, die Pause wandert ans Gruppenende.
- `linkNext`/`unlink`.
- `validateRoutine`-Schlüssel.
- `estimateMinutes`, `zone2Minutes`, `deriveKind`.
- `saveRoutine` sendet bei jedem Update `format: 2`, ein neuer Key passt auf `^r[a-z0-9]{8}\.u\.u1$`, Wiederholung bei 400.
- `archiveRoutine` sendet `{archived: true, format: 2}`.
- Entwurf speichern und laden, Konflikt bei neuerem `updated`.
- `ensureRoutines` legt zwei Routinen an und ist idempotent.

**`goal.test.js`** (ersetzt `phase.test.js`; `phaseAt` bleibt darin getestet)
- `goalAt` vor, am und nach einem Wechsel. Rückfall bei leerem Log = altes Soll (56/40).
- `withGoal` ersetzt den Eintrag derselben Woche und lässt ihn bei gleichem Wert weg.
- `goalFromPlan`: Mo A (20) + Fr B (30) + Mi Bonus = `{2, 50}`; `optional` fehlt bei `ausdauer` → Bonus.
- Vergangene Wochen bleiben nach `refreshGoal` gleich.
- Sync über userField (Fake `pb`).

**`migration.test.js`** (neu)
- Fake-`app` aus `seed.js`, erweitert um `findAllRecords`, `findRecordsByFilter`, `findRecordById`, `delete`.
- **Fall 1:** Nutzer mit `phase_log` b ab 2026-11-23, eigener Kopie mit `cardio_min` b = 30, Standard-`notify`.
  - Kopie im Format 2 mit 3 Sätzen, Zone 2 1800 s, `legacy.blocks` gesichert.
  - `goal_log = [{2000-01-03, 2, 56}, {2026-11-23, 2, 60}]`.
  - Plan-Einträge mit `routine` und `optional`.
  - `mi.u.<uid>` angelegt.
- **Fall 2:** Nutzer ohne Kopie und ohne `notify`: `gk.u`/`mi.u` mit Phase a, `notify.plan` gleich Standard plus `routine`.
- **Fall 3:** Plan mit 3 Krafttagen → zusätzlicher Eintrag ab dem aktuellen Montag `{3, 84}`.
- `sessions.title` nachgetragen.
- **down:** Ausgangszustand (JSON-gleich) wiederhergestellt.
- **Parität:** Für 26 Wochen ist `goalAt(log)` gleich dem alten `cardioSoll(templates, phaseAt(...))`.

**`exercises.test.js`** (neu)
- Suche „ruder“ findet Rudern am Kabel, Rudermaschine und Kurzhantelrudern.
- „huft“ findet „Hüftbeuger“.
- Filter nach Art und Muskelgruppe (Rücken umfasst `ruecken_lat`).
- Abschnittsreihenfolge Alternativen → Zuletzt → Eigene → Alle, ohne Doppelungen und ohne archivierte.
- `validateExercise`, Key-Format `x…​.u.<uid>`, `shoulderWarning`.

**`reorder.test.js`** (neu): `targetIndex`, `move`.

**Anpassen:**
- `data.test.js`:
  - 31 Übungen.
  - `muscles` gesetzt für alle außer keinen; `tracking` für `kz` = `assisted`, `lse`/`bd` = `bodyweight`, `plk` und `dh_*` = `time`.
  - Ausschluss-Regex über alle Übungen.
  - `progressionHint` für `time` und `bodyweight`.
  - `resolveRoutine` mit gespeicherten IDs.
- `steps.test.js`: Stretch-Block = ein Schritt.
- `sections.test.js`: `phaseOf`/`roleOf` aus der Meta; `skippable(block)`; Extras je Block; `cardio-x-1` ohne Block `cardio` → letzter Zone-2-Block; Alt-Fälle bleiben grün.
- `stats.test.js`: `title` vor dem Vorlagennamen, `goalAt`, `kraftSoll` je Woche, CSV „Sekunden“ und „Cool-down“.
- `localNotify.test.js`: „Heute: Kraft A“, Wochentext „Kraft 1/3 · Zone 2 28/50 min · Weiteres Cardio …“, `currentWeek` mit Log.
- `push.test.js`: `routine` und `optional` bleiben erhalten; `kind: 'toString'` und `routine: 5` werden verworfen.
- `outbox.test.js`: `tplId` vor `tplKey`, `seconds` und `role` im Create.
- `records.test.js`: `time` länger, `bodyweight` mehr Wdh.
- `energy.test.js`: `role: 'cool'` leicht, `main` ohne Zone 2 = Hauptwert.
- `edit.test.js`: Cardio-Segment ↔ `(role, phase)`, `phase` wird durchgereicht.

### 9.2 Go (`backend/push/push_test.go`)

- **`TestParseSettings`:** `routine` und `optional` werden gelesen. `"routine":5` → komplette Standardwerte (Verhalten dokumentiert).
- **`TestReminders`:** Mit `routine` auf eine eigene Vorlage „Kraft B“ → Titel „Heute: Kraft B“. Mit fremder oder archivierter Vorlage → „Heute ist Krafttag“. Bestehende Fälle bleiben.
- **`TestWeekly`:**
  - Ohne `goal_log` wie heute `65/40`, Text jetzt `"Kraft 1/2 · Zone 2 65/40 min · Weiteres Cardio 20 min · Schulter Ø 1,5"`.
  - Mit `goal_log` `{kraft 3, zone2 50}` → `"Kraft 1/3 · Zone 2 65/50 …"`.
  - Mit `kraft 0` → `"Kraft 1 · …"`.
- **`TestCardioSollOwnCopy`:** Die Kopie eines anderen Nutzers mit `cardio_min` 99 wird ignoriert, die eigene bevorzugt.
- **`TestRoutineRules`:** echte DB mit allen Migrationen, `app.CanAccessRecord(record, requestInfo, rule)`:
  - Update einer Format-2-Vorlage ohne `format` → abgelehnt, mit `format: 2` → erlaubt.
  - Delete einer Format-2-Vorlage → abgelehnt.
  - Update mit fremdem `user` → abgelehnt.
  - `set_logs`-Create mit der eigenen Übung eines anderen Nutzers → abgelehnt, globale → erlaubt.
  - Löschen einer Vorlage leert `sessions.template` (PB-Verhalten absichern).
  - Löschen einer benutzten Übung scheitert.
- **`TestMigrationSchema`:** Felder vorhanden; `cardio_logs.phase` hat weiter genau 2 Werte; 31 Übungen; `plk.tracking = time`.

### 9.3 E2E (Playwright, `tests/helpers/mock-api.js`)

**Mock:**
- `exercises` und `templates` schreibbar (POST/PATCH/DELETE auf `db.exercises`/`db.templates`), GET mischt Seed und `db`.
- Regelnachbau:
  - PATCH auf eine Vorlage mit `format 2` ohne `format` im Body → 400
  - DELETE auf `format 2` → 403
  - doppelter Key → 400
- `login()` wartet auf „Ganzkörper · Krafttag“. Der Name der migrierten oder angelegten Kopie bleibt so.
- `ensureRoutines` legt beim Login per POST an. Presets können `db.templates` mit Format-2-Routinen vorbelegen (Helfer `presetRoutines(db)`).

**`routine.spec.js`** (ersetzt `plan.spec.js`, iPhone 12)
- Neue Routine „Kraft B“ aus „Standard Krafttag – Aufbau“, umbenennen.
- Schulter-Vorbereitung entfernen → „Rückgängig“ → wieder da → erneut entfernen.
- Aufwärmen: Rad, 100 W, 8 min.
- Zone 2: 25 min, Laufband gehen 5,5 km/h.
- Übung über Picker-Suche „Rud“ hinzufügen. Beinpresse und Latzug lösen und wieder verbinden.
- Block per Griff ziehen (`touchDrag`) und per Tastatur verschieben.
- Block „Dehnen“ mit Hüftbeuger hinzufügen.
- Speichern → `db.templates` passt zu `{format: 2, …}` mit erwarteten `type`, `cardio`, `group` und `hold`.
- Entwurf übersteht ein Neuladen. Offline ist Speichern gesperrt, der Entwurf bleibt.
- Der alte Link `/plan?v=gk` öffnet den Editor.
- Touch-Ziele ≥ 44 px und kein horizontaler Scroll bei 390 und 360 px auf `/plan`, `/plan/routine`, im offenen Picker und im Sheet zur Übung.

**`wochenplan.spec.js`**
- Mo Kraft A 17:30, Fr Kraft B, Mi Ausdauer als Bonus.
- `db.user.notify.plan` exakt mit `toEqual` inklusive `routine` und `optional`.
- `goal_log` mit Eintrag ab Montag.
- Startseite „Heute: …“ markiert nur die richtige Routine.
- Auswertung: frühere Wochen behalten ihr Soll (`/56`), die laufende zeigt das neue.
- Offline-Änderung → zurückgenommen, Hinweis.

**`uebungen.spec.js`**
- „Plank 2“ mit Erfassung Zeit und Muskel Bauch anlegen (Schulter-Warnung erscheint bei „Dips“).
- In eine Routine aufnehmen, Einheit mit 40 s erfassen → `set_logs[0]` passt zu `{seconds: 40, reps: 0}`.
- Archivieren → nicht mehr im Picker.
- Picker-Filter Muskelgruppe.

**`kompatibel.spec.js`**
- Vorab gesetzt: `tl-live` im alten Format (`phaseKey 'a'`, `tplKey 'gk'`, kein `plan`, Sätze an `kraft-bp-0`, `s.extra ['cardio-x-1']`).
- Die Einheit setzt fort, Speichern liefert dieselben Cardio-Einträge.
- Eine Routine wird während der Einheit auf einem zweiten „Gerät“ geändert → laufende Einheit unverändert.
- Ein alter Outbox-Eintrag ohne `title`/`tplId` wird hochgeladen.

**Anpassen:**
- `push.spec.js`: Der Plan-Teil zieht nach `wochenplan.spec.js`. Die Timer-Ref `|timer|warm-warm-0` bleibt.
- `phase.spec.js` → `goal.spec.js` mit vorbelegtem `goal_log` (Tabelle `/40` bzw. `/56`, zweites Gerät sieht dasselbe Soll).
- `cardio-flex.spec.js`: „Weglassen“ jetzt über `optional`. Am Krafttag gibt es weiterhin keinen Weglassen-Knopf (gk-Blöcke `optional:false`).
- `cardio-alt.spec.js`: Tauschen über den Picker („Gerät besetzt?“, Abschnitt Alternativen mit 2 Einträgen zuerst); Vorbelegung aus dem Block schlägt `tl-cardio-last`.
- `session.spec.js`: `phase: ''`, `title: 'Ganzkörper · Krafttag'`.
- `ui.spec.js`: Phase b wird zu „Routine mit 3 Sätzen“ (Preset), sonst unverändert.
- `kennzahlen.spec.js`: `sets_planned` 14 (Phase a).
- `auswertung.spec.js`: Kachel „Weiteres Cardio“.

---

## 10. Commit-Reihenfolge im PR

Ein Branch, ein PR. Jeder Commit ist für sich grün: `go test ./...`, `npm run test:unit`, `npm run build`, `npm run test:e2e`.

1. **Schema, Katalog, Datenmigration, Go.**
   - Die 3 Migrationen, `settings.go`/`scheduled.go` mit Tests, `seed.js`, `image.yml` (`E = 31`), `migration.test.js`, `data.test.js` (31).
   - Das alte Frontend läuft auf den migrierten Daten unverändert. Die bestehenden E2E dienen dabei als Test für alte Clients.
2. **Kern-Bibliotheken:** `routine.js` (ohne UI), `resolveRoutine`, `steps.js`, `sections.js`, `muscles.js`, `exercises.js` (Logik), `reorder.js` mit Unit-Tests. `planEdit.js` bleibt vorerst.
3. **Soll:** `goal.js`, `stats.js`, `records.js` (Serie), `localNotify.js`, `schedule.js`, `notify.js`; Startseite und Auswertung auf `goalAt`; Phasen-UI aus den Einstellungen; `goal.spec.js`.
4. **Einheit:** `live` mit `s.plan`/`ensurePlan`, Erfassungsarten, Stoppuhr, `seconds`/`role`/`title`/`tplId` in `finish`, Outbox, Records, Summary, Energy; Bearbeiten; `ExercisePicker` (Tauschen) und `ExerciseHelp`; `kompatibel.spec.js`, `uebungen.spec.js` (Erfassung über eine Preset-Routine).
5. **Editor und Wochenplan:** `/plan`, `/plan/routine`, `/plan/uebungen`, `ExerciseForm`, `SortList`, `UndoToast`, Stepper, Sheets, Entwurf, `ensureRoutines`, Heute-Karte; Trainingsplan aus den Einstellungen entfernen; `planEdit.js`, `planEdit.test.js` und `plan.spec.js` löschen; `routine.spec.js`, `wochenplan.spec.js`, ui-Prüfungen.
6. **Doku:** `CLAUDE.md`, `README` (Hinweis: Server-Deployment und TestFlight-Build am selben Tag, vorher PocketBase-Backup).

---

## 11. Risiken und bewusst Ausgelassenes

**Risiken und Gegenmittel**

1. **Alte iPhone-App bis zum TestFlight-Update.**
   - Halteübungen werden dort als Wdh erfasst.
   - Dehn- und Checklisten-Blöcke erscheinen als Haken, ein Cool-down oder zweiter Zone-2-Block zählt dort als Zone 2.
   - Der alte Plan-Editor kann nicht speichern (Regel), Phasenwahl und Trainingsplan in den alten Einstellungen schreiben nur noch wirkungslose Daten.
   - Gegenmittel: Deployment und TestFlight am selben Tag, Hinweis in den Release-Notes. Ein Mindestversions-Hinweis über `version.json` ist ausgelassen (eigener Schritt).
2. **Alte Clients zeigen archivierte Routinen**, weil das alte `planTemplates` nicht filtert. Ein Start ist dort weiterhin möglich und harmlos. Das erledigt sich mit dem Update.
3. **Laufende Einheit beim Deployment:** abgesichert durch die Alt-IDs in der Migration und `ensurePlan`. Eine alte Einheit auf `gk` (global) ist unberührt, weil die globale Vorlage nicht umgeschrieben wird.
4. **Das down der Daten-Migration verliert `phase.*`-Bindungen nicht** (`legacy.blocks`). Nach dem Deployment angelegte Routinen und Titel bleiben bzw. gehen verloren, wie in 3.3 beschrieben. **Vor dem Ausrollen ein PocketBase-Backup anlegen.**
5. **Doppelte Logik in Migration (goja) und `routine.js`** (`convert`/`fromLegacy`, `goalFromPlan`). Abgesichert durch die Paritätstests in `migration.test.js`.
6. **Mehrere Geräte bearbeiten dieselbe Routine:** Der letzte Schreiber gewinnt. Erkannt wird nur der Entwurfskonflikt.
7. **`goal_log` ist eine Momentaufnahme.** Änderungen über das PocketBase-Admin erreichen das Soll erst beim nächsten Speichern von Plan oder Routine.
8. **Ziehen per Pointer in iOS Safari** (Pointer-Capture, Autoscroll, Zusammenspiel mit `sheetDrag`) muss auf echter Hardware geprüft werden. Emulation deckt das nicht ab.
9. **Muskelgruppen, Erfassungsarten und die 5 neuen Übungen** sind allgemeines Trainingswissen und nicht fachlich geprüft (wie die Hilfetexte). Plank und Dehnungen sind bewusst schulterschonend gewählt, keine Überkopf-, Brust- oder Lat-Dehnung.

**Bewusst ausgelassen**
- Auswertung nach Muskelgruppen (das Feld ist vorbereitet).
- Pause und Wdh-Ziel je einzelnem Satz (Pyramide), Aufwärmsätze.
- Countdown-Timer in Dehnblöcken (nur Haltezeit als Text).
- Anlegen von Routinen und Übungen offline (Entwurf ja, Speichern nur online) und eine Outbox für Katalog-Änderungen.
- `notify` als userField (Wochenplan offline).
- Genauere Kalorien ohne die pauschalen 4 min Vorbereitung am Krafttag (`energy.js`; bräuchte Blockminuten an der Session, Folgeaufgabe).
- Fortschrittsfotos, SVG-Piktogramme.
- Mehr als ein Eintrag pro Wochentag in der Oberfläche (Altdaten bleiben lesbar).

**`CLAUDE.md`: diese Stellen anpassen**
- **Stack/Struktur:**
  - `planEdit.js` → `routine.js`.
  - Neue Module: `goal.js`, `schedule.js`, `exercises.js`, `muscles.js`, `reorder.js`, `ExercisePicker`, `ExerciseForm`, `SortList`, `UndoToast`.
  - Routen `plan/`, `plan/routine/`, `plan/uebungen/`.
  - `phase.js` auf Rückfall reduziert.
  - `steps.js` mit Stretch.
  - `sections.js` mit Blockrolle und `optional` statt fester Block-IDs.
  - `live.svelte.js` mit `s.plan`.
- **Datenmodell:**
  - `templates.format/archived/legacy` und das Block-Format 2.
  - `exercises.muscles/tracking/archived`, `kind` mit `dehnen`.
  - `set_logs.seconds`, `cardio_logs.role` (`phase` = Zone 2 ja/nein), `sessions.title`.
  - `users.goal_log`, `notify.plan[].routine/optional`.
  - Neue API-Regeln (`format`, Löschsperre, `user` unveränderlich, `set_logs.exercise`).
- **Deployment/Smoke:** „26 Übungen (12 im Plan + 14 Alternativen)“ wird zu 31 (+ Plank und 4 Dehnungen).
- **Fachliches:**
  - „Phase a/b …“ und „Ablauf: 10 min Aufwärmen → …“ werden ersetzt durch: Routinen frei, Blöcke frei; Standardvorlagen nur als Startpunkt (Einstieg/Aufbau).
  - „2× pro Woche …/Mittwoch Bonus“ wird zu: Wochenplan mit Routine je Tag, „Bonus“ je Eintrag.
  - „Auswertung: Wochen-Soll fest 2 Krafttage …“ wird zu: Soll aus dem Wochenplan, Historie `goal_log` ab Montag.
  - „Benachrichtigungen“: Titel mit Routinenname, Wochenrückblick „Kraft x/y · Weiteres Cardio“.
  - „Cardio frei zusammenstellen“: Standard-Aktivität und Intensität je Cardio-Block, Rollen Aufwärmen/Hauptteil/Cool-down, Zone 2 je Block, „+ Weiteres Gerät“ an jedem Zone-2-Block, Weglassen über „weglassbar“.
  - „Alternative Kraftübungen“: Tauschen gegen jede Katalogübung, Alternativen zuerst.
  - „Plan anpassen“: neuer Editor, Entwurf lokal, Archivieren mit Rückgängig.
  - Neu: Erfassungsarten (Gewicht × Wdh, Gegengewicht, Eigengewicht, Zeit) mit Steigerung und Rekorden je Art.