# Paket 2 „Im Studio“ – verbindliche Umsetzungsspezifikation

> Anonymisierte Fassung für das Repository. Planungsstand vor der Umsetzung – maßgeblich ist der Code; Abweichungen stehen im jeweiligen Pull Request.

Grundlage: Stand `02fec87` (main = `claude/dreamy-brown-9juy5t`). Die acht Funktionen und ihre Rahmen hat der Nutzer festgelegt. Offene Detailentscheidungen sind hier getroffen und jeweils kurz begründet. Diese Spezifikation ist verbindlich; Abweichungen nur mit Begründung im PR.

**Am Code bestätigt, mit Folgen für die Entscheidungen:**
- `set_logs.rpe` gibt es seit der Init-Migration (`1764230400_init_schema.js:109`, `number`, `min 0`, `max 10`, ohne `onlyInt`). Kein neues Feld für RIR nötig.
- **Die Outbox lädt `rpe` nicht hoch** (`outbox.js:83` legt nur `session, exercise, set_no, kg, reps, seconds` an). **`edit.js` kennt `rpe` je Satz nicht** (`groupSets`, `setsOf`, `buildChanges`, `applyToPending`). **`stats.js` lädt `rpe` je Satz nicht** (`loadStatsData`, `fields: 'session,exercise,set_no,kg,reps,seconds'`). Alle drei werden in C1 erweitert.
- Die Einheit hält erfasste Sätze je Item in `s.sets[itemId]` (Index = Satz im Raster). `isDone`, Undo, `tapSet` und die Übersicht hängen an `list.length` gegen `it.sets`. **Deshalb kommen Aufwärm- und Drop-Sätze nicht in diese Liste** (siehe 5.3). So bleibt die Rasterlogik unverändert.
- Weglassen läuft schon über `s.skip[blockId]` mit „Doch machen“ (`toggleSkip`). Die Dauer eines Timers ist über die Plan-Kopie bzw. `s.dur` einstellbar (`adjustDur`). Das Zeitbudget nutzt beides, statt einen neuen Mechanismus einzuführen.
- `estimateMinutes` (`routine.js:53`) rundet je Block. Für das Zeitbudget braucht es Sekunden, sonst verschwinden Einsparungen von 1–2 min im Runden. Deshalb kommt `blockSeconds` dazu (6.2).
- `haptic.js` hat schon einen Test-Hook (`__tlHaptic`), `account.js` führt die Gerätedaten in `DEVICE_KEYS`.
- Go (`backend/push`) liest keine `set_logs`. Wochenrückblick und Erinnerungen sind nicht betroffen. Betroffen ist nur der Schema-Test `routines_test.go:TestMigrationSchema`.
- Die Seite `einheit/+page.svelte` (1314 Zeilen) bekommt neue Bausteine als eigene Komponenten, damit sie nicht weiter wächst (`RirPicker`, `PlateSheet`, `WarmupRow`).
- Der Steigerungsvorschlag zeigt heute „↑“ als Text-Glyphe (`hintTitle`, Zeile 242). Das widerspricht der Regel „keine Text-Glyphen als Icons“ und wird in C2 durch Lucide `trending-up` / `trending-down` ersetzt.

---

## 0. Überblick der Entscheidungen

| # | Funktion | Kernentscheidung |
|---|---|---|
| 1 | Ton | `sound.js`: Web Audio, zwei kurze Töne (880 Hz) am Ende, Vorwarnung ein tiefer Ton (660 Hz) 3 s vorher. Gerätedaten `tl-sound` (an) und `tl-sound-warn` (aus). Nur im Vordergrund. |
| 2 | Rückstufung | Die letzten **zwei** Einheiten der Übung haben jeweils **mehrheitlich** (mehr als die Hälfte der Arbeitssätze) die Untergrenze verfehlt. Dann schlägt die Karte −2,5 kg vor, bei Gegengewicht +2,5 kg. Bei Eigengewicht und Zeit kommt **kein** Hinweis. Der Steigerungsvorschlag geht vor. |
| 3 | Bestwert live | Geprüft wird mit `findRecords` gegen tl-stats, Outbox und frühere Arbeitssätze dieser Einheit. „Zum ersten Mal“ gilt nicht live. Je Übung markiert ein Pokal am Satz den besten neuen Wert. Hinweis und Haptik `success` kommen nur, wenn der Satz den bisherigen Bestwert schlägt. |
| 4 | RIR | Die Auswahl 0, 1, 2, 3, 4+ erscheint inline unter dem Satzraster, nur direkt nach dem Erfassen. Dazu kommt ein Schalter „Versagen“. Gespeichert wird `rpe = 10 − RIR`, 4+ wird zu 6, 0 heißt keine Angabe. Bei Zeit-Übungen gibt es kein RIR. |
| 5 | Satztypen | Neues Feld `set_logs.type` (Auswahl `warmup`/`drop`, leer = Arbeitssatz) und **getrennt** `set_logs.failure` (Bool). `set_no` bleibt fortlaufend über alle Sätze der Übung. Der Aufwärm-Vorschlag gibt es nur bei Gewicht × Wdh ab 20 kg. |
| 6 | Zeitbudget | `budget.js:cutPlan` arbeitet in fester Reihenfolge (6.3). Weggelassen wird über `s.skip`, gekürzt in der Plan-Kopie. Die Vorschau erscheint im Sheet vor dem Start. **Kein DB-Feld.** |
| 7 | Nachtragen | `/einheiten/bearbeiten?neu` nutzt dasselbe Formular. Gespeichert wird über die Outbox. Health schreibt nur, wenn das Häkchen „In Apple Health eintragen“ gesetzt ist (Vorgabe an, wenn verbunden). |
| 8 | Scheibenrechner | Neues Kontofeld `users.plates` (userField) mit `{ avail, ex: { key: { base, sides } } }`. Gerechnet wird exakt (DP, fewest plates). Der Rechner gilt nur für Gewicht × Wdh. Eingerichtet wird je Übung im Sheet „Verlauf und Notiz“. |

---

## 1. Datenmodell und Migrationen

### 1.1 `backend/pb_migrations/1796832000_set_log_types.js`

```js
/// <reference path="../pb_data/types.d.ts" />

// Satztypen: type – leer = Arbeitssatz, "warmup" = Aufwärmsatz (zählt nirgends mit),
// "drop" = Drop-Satz (gehört zum vorherigen Arbeitssatz, kein eigener geplanter Satz).
// failure – bis Muskelversagen (auch bei Drop-Sätzen möglich, daher eigenes Feld).
// rpe (seit der Init-Migration) trägt ab jetzt die Reserve je Satz: rpe = 10 − RIR (4+ → 6, 0 = keine Angabe).

migrate((app) => {
  const c = app.findCollectionByNameOrId("set_logs");
  c.fields.add(new SelectField({ name: "type", maxSelect: 1, values: ["warmup", "drop"] }));
  c.fields.add(new BoolField({ name: "failure" }));
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("set_logs");
  c.fields.removeByName("type");
  c.fields.removeByName("failure");
  app.save(c);
});
```

**Warum `type` + `failure` statt eines Felds mit vier Werten:** Ein Drop-Satz kann bis zum Versagen gehen, ebenso ein Arbeitssatz. Mit einem Feld wären Kombinationen nötig (`drop_failure`). Aufwärmsatz und Versagen schließen sich fachlich aus. Der Client setzt `failure = false`, sobald `type = 'warmup'` ist (`normalizeSet`, 1.4).

**Warum Select statt Text:** PocketBase prüft die Werte. Ein Tippfehler im Client fällt beim Hochladen auf (400) und landet nicht still in der DB. Ein leerer Wert ist erlaubt (nicht `required`). Ältere Clients schicken das Feld nicht und erzeugen damit Arbeitssätze.

**down:** Entfernt beide Felder. Die Kennzeichnung geht verloren, Aufwärm- und Drop-Sätze werden zu normalen Sätzen. Das ist dasselbe Bild, das alte Clients schon heute sehen.

### 1.2 `backend/pb_migrations/1796832100_user_plates.js`

```js
// plates: Scheibenrechner am Konto. { avail: [25, 20, …] (kg, verfügbare Scheiben),
//   ex: { "<übungs-key>": { base: 20 (Leergewicht/Stange kg), sides: 2 } } }.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "plates", maxSize: 20000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("plates");
  app.save(users);
});
```

20 kB reichen für über 200 Übungen (je Eintrag rund 60 Byte). Die Normalisierung begrenzt auf 200.

### 1.3 Verhalten alter Clients (alte iPhone-App bis zum TestFlight-Update)

| Stelle im alten Client | Folge | Bewertung |
|---|---|---|
| Liste „Sätze x/y“ (`loadSessionStats`) | Zählt Aufwärm- und Drop-Sätze mit, z. B. 16/14. | Nur Anzeige, wird nach dem Update richtig. |
| „Letztes Mal“ und Vorbelegung (`loadLastValues`) | Zeigt Aufwärmsätze mit. Vorbelegt wird `kg` des letzten Satzes nach `set_no`, nach einem Drop also das Drop-Gewicht. | Gering; der Nutzer korrigiert mit dem Stepper. |
| Steigerungsvorschlag alt | Aufwärmsätze mit weniger Wdh als die Obergrenze verhindern den Vorschlag. Das Maximum bzw. Minimum der kg bleibt der Arbeitssatz. | Der Vorschlag kommt im alten Client seltener, nie falsch. |
| Bestwerte alt | Aufwärmsätze sind leichter und schlagen nie ein Gewicht. Bei „mehr Wdh beim Bestgewicht“ zählt nur das Bestgewicht. | Kein falscher Bestwert. |
| Bearbeiten alt | `buildChanges` schickt beim Update nur `set_no, kg, reps, seconds`. `type`, `failure` und `rpe` bleiben unverändert. Das Neu-Nummerieren behält die Reihenfolge (Aufwärmsätze zuerst, weil `set_no` kleiner). Neu angelegte Sätze sind Arbeitssätze. `volume_kg` wird mit Aufwärmsätzen neu berechnet (etwas höher). | Akzeptiert. |
| Auswertung/CSV alt | Aufwärmsätze sind im Übungsverlauf mitgezählt (Ø Wdh niedriger, Volumen höher). | Nur bis zum Update. |

**`set_no` (verbindlich):** `set_no` ist die fortlaufende Position aller Sätze **einer Übung in der Einheit**: zuerst die Aufwärmsätze, dann je Arbeitssatz der Satz selbst und direkt danach seine Drop-Sätze. Beispiel Beinpresse: A 1 → 1, A 2 → 2, Satz 1 → 3, Satz 2 → 4, Drop → 5, Satz 3 → 6. Alte Clients sortieren nach `set_no` und zeigen damit die richtige Reihenfolge. Lücken oder doppelte Nummern gibt es nicht, das alte Bearbeiten nummeriert ohnehin neu. Die **Anzeige** im neuen Client zählt nur Arbeitssätze („Satz 1…n“). Aufwärmsätze heißen „Aufw. 1…“, Drop-Sätze „Drop“.

Alte Outbox-Einträge und laufende Einheiten älterer Stände haben keine `type`, `failure` und `rpe` je Satz. Überall gilt: fehlt der Wert, ist es ein Arbeitssatz, `failure false`, `rpe 0`.

### 1.4 Gemeinsame Helfer (C1)

`web/src/lib/sets.js` (neu, rein, ohne Abhängigkeiten):

```js
export const SET_TYPES = ['', 'warmup', 'drop'];
export const isWork = (s) => !s?.type;            // '' oder fehlt
export const isWarmup = (s) => s?.type === 'warmup';
export const isDrop = (s) => s?.type === 'drop';
/** Zählt als erledigter Satz (Sätze x/y): nur Arbeitssätze. */
export const countsAsSet = isWork;
/** Zählt zum Volumen: Arbeits- und Drop-Sätze, nie Aufwärmsätze. */
export const countsToVolume = (s) => !isWarmup(s);
/** type/failure/rpe bereinigen: unbekannter Typ → '', Aufwärmsatz nie Versagen und ohne RIR, rpe 0–10 sonst 0. */
export function normalizeSet(s) { … }

// RIR ↔ rpe (Feld set_logs.rpe): rpe = 10 − RIR, „4+“ = 6, 0 = keine Angabe.
export const RIR_OPTIONS = [0, 1, 2, 3, 4];               // 4 bedeutet „4+“
export const rirToRpe = (rir) => (rir == null ? 0 : 10 - Math.min(4, Math.max(0, rir)));
export const rpeToRir = (rpe) => (!(rpe > 0) ? null : rpe >= 10 ? 0 : rpe <= 6 ? 4 : Math.round(10 - rpe));
export const rirLabel = (rpe) => { const r = rpeToRir(rpe); return r == null ? '' : r >= 4 ? '4+' : String(r); };
/** Kurztext der Satzangaben: „RIR 2“, „Versagen“ oder ''. */
export const effortText = (s) => (s?.failure ? 'Versagen' : rirLabel(s?.rpe) ? `RIR ${rirLabel(s.rpe)}` : '');
```

**Versagen und RIR:** „Versagen“ setzt `failure = true` und `rpe = 10` (RIR 0). Wird es wieder ausgeschaltet, gilt `rpe = 0`. Die Anzeige zeigt dann nur „Versagen“. Werte von `rpe` zwischen 0 und 6 (z. B. aus einem künftigen Import) zeigt die App als „4+“.

---

## 2. Funktion 1 – Ton bei Pausen- und Timer-Ende

### 2.1 Regeln
- Bei **Pausenende** und **Timer-Ende** spielt ein Ton, und die Haptik `success` läuft wie bisher. Beides nur, wenn `document.visibilityState === 'visible'` ist und die Einheit-Seite offen ist. Im Hintergrund melden sich Web Push bzw. die lokale Mitteilung, dort ändert sich nichts.
- **Vorwarnung 3 s vor Ende:** Sie ist sinnvoll für Pausen (Griff fassen, Position einnehmen, ohne auf den Bildschirm zu schauen) und gilt der Einfachheit halber auch für Timer. Sie hat einen eigenen Schalter, Vorgabe aus. Sie greift nur, wenn die Pause oder der Timer insgesamt mindestens 10 s dauert und der Restwert zum Prüfzeitpunkt in `(2 s, 3 s]` liegt. Es gibt höchstens eine Vorwarnung je Ende, gemerkt im Speicher der Seite mit dem Ende-Zeitstempel als Schlüssel. Wird die Pause mit ±15 s verändert, entsteht ein neues Ende und damit eine neue Vorwarnung. Nach dem Neuladen mit weniger als 2 s Rest gibt es keine Vorwarnung.
- **Töne:** Ende = zwei Sinustöne 880 Hz, je 150 ms, 100 ms Abstand, Lautstärke 0,3. Vorwarnung = ein Sinuston 660 Hz, 100 ms, Lautstärke 0,2. Hüllkurve: 10 ms Anstieg, exponentielles Abklingen auf 0,001, damit nichts knackt.
- **Entsperren (iOS):** `unlockAudio()` läuft bei **jedem** `pointerdown` auf der Einheit-Seite (Capture-Listener; kostet nichts, wenn der Kontext schon läuft). Dazu kommen `start()` auf der Startseite und das Einschalten des Schalters in den Einstellungen. Es legt den `AudioContext` beim ersten Mal an (`AudioContext || webkitAudioContext`), ruft `resume()` auf und spielt einen stillen 1-Sample-Puffer. Wo verfügbar (Safari ab 16.4), gilt `navigator.audioSession.type = 'ambient'`: Der Ton mischt sich in laufende Musik (Spotify pausiert nicht) und hält sich an den Stummschalter. Bei Stummschalter gibt es nur Haptik. Das ist für ein Studio richtig und steht so im Hinweistext.
- Keine Audiodatei, keine Abhängigkeit, nichts im Service Worker.

### 2.2 Datei `web/src/lib/sound.js` (C1)
```js
const ON = 'tl-sound', WARN = 'tl-sound-warn';
export const soundEnabled = () => read(ON, true) === true;
export const warnEnabled = () => read(WARN, false) === true;
export function setSound(on) / setWarn(on)
export function unlockAudio()            // s. o.; ohne Schalter „an“ nichts tun
/** kind: 'end' | 'warn'. Prüft Schalter; Test-Hook globalThis.__tlSound(kind) ersetzt nur die Ausgabe. */
export function beep(kind = 'end')
/** Rein, für die Seite und Tests: Vorwarnung fällig? */
export const warnDue = (leftSec, totalSec) => totalSec >= 10 && leftSec > 2 && leftSec <= 3;
export const TONES = { end: [{ f: 880, at: 0, ms: 150, gain: 0.3 }, { f: 880, at: 250, ms: 150, gain: 0.3 }], warn: [{ f: 660, at: 0, ms: 100, gain: 0.2 }] };
```
`account.js`: `DEVICE_KEYS` bekommt `'tl-sound'` und `'tl-sound-warn'`. Die Schalter bleiben beim Kontowechsel erhalten, wie Pulsgurt und Health.

### 2.3 Einheit (C2)
Im bestehenden 500-ms-Intervall (`einheit/+page.svelte` `onMount`):
- Pausenende (Zeile 678): Zusätzlich `if (fg()) beep('end')`.
- Timer-Ende (Zeile 681): ebenso.
- Vorwarnung: `if (s.rest && warnDue((s.rest.until - now) / 1000, s.rest.total) && warned.rest !== s.rest.until) { warned.rest = s.rest.until; if (fg()) beep('warn'); }`. Für Timer gilt dasselbe je Item mit `t.since + t.left * 1000` als Schlüssel und `secOf(it)` als Gesamtdauer.
- `fg = () => document.visibilityState === 'visible'`.

### 2.4 Einstellungen (C3)
Neuer Abschnitt **„Im Studio“** (Icon `volume-2`) direkt vor „Benachrichtigungen auf diesem Gerät“:
- Schalter **„Ton bei Pausen- und Timer-Ende“**, Hinweis: „Kurzer Piepton, solange die Einheit offen ist. Im Hintergrund meldet sich die Mitteilung. Der Stummschalter am iPhone schaltet den Ton aus.“ Beim Einschalten folgen `unlockAudio()` und `beep('end')` als Hörprobe.
- Schalter **„Vorwarnung 3 Sekunden vorher“**, Hinweis: „Ein kurzer, tieferer Ton kurz vor dem Ende.“ Er ist deaktiviert (`disabled`), solange der Ton aus ist.
- Darunter der Teil „Scheiben“ (8.5).

### 2.5 Tests
- **Unit `sound.test.js`:** Schalter-Vorgaben (an/aus); `beep` ruft den Hook nur bei passendem Schalter (`warn` nur mit Vorwarnung); mit einem gefälschten `AudioContext` die Anzahl und Frequenzen der Oszillatoren und die Start-Offsets laut `TONES`; `warnDue` an den Grenzen (3,0 → ja; 2,0 → nein; Gesamt 9 s → nein); `unlockAudio` ohne `AudioContext` wirft nicht.
- **Unit `account.test.js`:** `tl-sound`/`tl-sound-warn` überstehen `clearAccountData`.
- **E2E `studio.spec.js` (C2):**
  - „Ton bei Pausenende“: `__tlSound` sammelt; Satz an einer Übung mit Pause erfassen; Pause mit 5 × „−15 s“ auf 1 s; Erwartung `['end']` und Haptik `success`.
  - „Vorwarnung nur mit Schalter“: `tl-sound-warn = true`; `tl-live.rest = { until: now + 3600, total: 60 }` setzen und neu laden; Erwartung `['warn', 'end']` in dieser Reihenfolge. Ohne Schalter nur `['end']`.
  - „Ton aus“: `tl-sound = false` → leer.
- **E2E `einstellungen` (C3, in `push.spec.js` oder neu `studio-settings.spec.js`):** Schalter speichern in `localStorage`; Vorwarnung deaktiviert bei Ton aus; nach Kontowechsel bleiben beide.

---

## 3. Funktion 2 – Rückstufung als Hinweis

### 3.1 Regel (verbindlich)
- Gilt für die Erfassungsarten **Gewicht × Wdh** und **Gegengewicht**. **Eigengewicht und Zeit bekommen keinen Hinweis.** Begründung: Ohne Gewicht gibt es nichts, was „Übernehmen“ ändern könnte. Ein Text wie „weniger Wdh“ widerspräche dem Zielbereich der Routine. Der passende Weg ist dort Tauschen („Gerät besetzt?“ bzw. eine Variante mit Gegengewicht), und den gibt es schon.
- Grundlage sind die **Arbeitssätze** (`isWork`) der **letzten zwei** Einheiten mit dieser Übung (nach `started`, neueste zuerst) aus `buildEntries(cachedStatsData(), readOutbox(), catalog)`. Das ist dieselbe Quelle wie Übungsverlauf und Bestwerte.
- Untergrenze `bottom = minReps(reps)` der Vorgabe im (gekürzten) Plan der laufenden Einheit, also nach dem Tauschen die der neuen Übung (`swapReps`). Ohne Untergrenze (`0`) gibt es keinen Hinweis.
- Eine Einheit gilt als **„verfehlt“**, wenn mehr als die Hälfte ihrer Arbeitssätze `reps < bottom` hat (`2 × unter > n`). Bei 3 Sätzen also 2, bei 2 Sätzen beide, bei 1 Satz dieser eine. Begründung: Ein letzter Satz knapp darunter ist normale Ermüdung und kein Signal. „Kein Satz erreicht“ wäre zu streng, weil der erste Satz oft noch reicht.
- **Beide** der zwei letzten Einheiten müssen verfehlt sein. Gibt es nur eine Einheit, kommt kein Hinweis.
- Für Gewicht × Wdh müssen alle betrachteten Sätze `kg > 0` haben (sonst kein Hinweis). Vorschlag: `from` = schwerstes Gewicht der **neuesten** Einheit, `kg = from − 2,5`, ohne Hinweis bei `kg ≤ 0`. Gegengewicht: `from` = geringstes Gegengewicht der neuesten Einheit, `kg = from + 2,5` (mehr Unterstützung). Gerundet auf 0,01 wie `progressionHint`.
- Hat der Nutzer schon reduziert und verfehlt weiter, kommt der Hinweis erneut. Das ist richtig, weil es weiterhin nicht reicht.
- **Keine Kollision mit dem Steigerungsvorschlag:** `loadHint` prüft zuerst `progressionHint` (unverändert aus `tl-last`). Nur wenn der `null` liefert, kommt die Rückstufung. Fachlich schließen sich beide aus: Steigerung verlangt alle Sätze ≥ Obergrenze, Rückstufung die Mehrheit < Untergrenze. Ein Unit-Test sichert, dass für dieselbe Einheit nie beide zutreffen.
- `progressionHint` bewertet ab jetzt ebenfalls nur Arbeitssätze (`lastSets.filter(isWork)`). Sonst würde ein Drop-Satz mit wenigen Wdh die Steigerung verhindern.
- Keine Deload-Woche, nichts automatisch.

### 3.2 Code (C1, `data.js`)
```js
export const REGRESSION_STEP_KG = 2.5;
/**
 * Rückstufung: sessions = Arbeitssätze der letzten Einheiten, neueste zuerst ([[…], […]]).
 * Liefert { type: 'down', from, kg, reps: bottom, bottom, assisted } oder null.
 */
export function regressionHint(sessions, reps, { tracking = '' } = {})
/** Ein Hinweis je Karte: erst Steigerung (tl-last), sonst Rückstufung (Verlauf). */
export function loadHint(lastSets, recentSessions, reps, opts)
```
`exNotes.js:exerciseHistory` liefert die Sätze mit `type`, `rpe` und `failure` (4.6). Die Einheit nimmt `exerciseHistory(pastEntries, key, 2).map((h) => h.sets.filter(isWork))`. `pastEntries` wird **einmal** beim Laden der Seite berechnet, ein `Map` je Key cacht die Abfrage.

### 3.3 UI (C2)
Gleiche Karte wie der Steigerungsvorschlag (`.prog-hint`), Variante `.down`:
- Titel mit Icon `trending-down`: **„Leichter: 57,5 kg“**, bei Gegengewicht **„Mehr Unterstützung: 32,5 kg“**.
- Erklärung: **„Zweimal in Folge meist unter 12 Wdh“**.
- Knopf **„Übernehmen“** (aria: „Rückstufung für Beinpresse übernehmen: 57,5 kg“). Er setzt `kg` auf den Vorschlag und `reps` auf die Untergrenze, wie beim Steigern.
- Ist der Vorschlag übernommen (`kg ≤ Vorschlag`, bei Gegengewicht `≥`), steht dort „übernommen“ mit `check`.
- Der Steigerungsvorschlag bekommt das Icon `trending-up` statt „↑“. Die Texte bleiben sonst gleich: „Steigern auf 62,5 kg“, „Weniger Unterstützung: …“, „Mehr Wdh: Ziel 17“, „Länger halten: 50 s“.

### 3.4 Tests
- **Unit `data.test.js`:**
  - Zwei Einheiten mit `[9, 10, 12]` bei „12–15“ ergeben −2,5 vom schwersten kg der neuesten.
  - `[12, 11, 12]` (nur 1/3 darunter) ergibt `null`.
  - Nur eine Einheit ergibt `null`.
  - Gegengewicht ergibt +2,5 vom geringsten.
  - Eigengewicht und Zeit ergeben `null`.
  - 2,5 kg ergeben `null`.
  - Aufwärm- und Drop-Sätze werden ignoriert (ein Aufwärmsatz mit 10 Wdh bei „12–15“ macht eine Einheit nicht „verfehlt“).
  - `loadHint` mit Steigerung und Rückstufung liefert die Steigerung.
  - Eigenschaftstest über zufällige Satzlisten: `progressionHint(x) && regressionHint([x, y])` ist nie beides wahr.
  - `progressionHint` ignoriert Drop-Sätze.
- **E2E `studio.spec.js`:** Vorbelegte DB mit zwei Einheiten Beinpresse `60 × 9, 60 × 10` (Vorgabe 12–15). Nach dem Start zeigt die Karte „Leichter: 57,5 kg“. „Übernehmen“ setzt kg 57,5 und Wdh 12. Danach steht „übernommen“. Gegenprobe: Bei `60 × 15, 60 × 15` steht „Steigern auf 62,5 kg“ und keine Rückstufung.

---

## 4. Funktion 3 – Bestwert live

### 4.1 Regeln
- Beim Erfassen eines **Arbeitssatzes** (Rasterknopf) prüft `liveRecord`, ob der Satz einen Bestwert nach `records.js` setzt: Gewicht, mehr Wdh beim Bestgewicht, Eigengewicht Wdh oder Zeit. Verglichen wird mit dem Verlauf (tl-stats und Outbox, nur Arbeitssätze) **plus** den früheren Arbeitssätzen derselben Übung in dieser Einheit, über alle Items mit diesem Key.
- **„Zum ersten Mal“ (`first`) gilt nicht live.** Die Übung hat dann noch keinen Verlauf, jeder erste Satz wäre ein „Bestwert“. Das bleibt der Zusammenfassung vorbehalten.
- Aufwärm- und Drop-Sätze zählen nie. Das filtert `findRecords` selbst (4.2), damit alle Aufrufer sicher sind.
- **Kein Spam:**
  - **Hinweis und Haptik** kommen nur, wenn der neue Satz den bisher besten Wert (Verlauf **und** diese Einheit) übertrifft. Ein zweiter Satz mit 62,5 × 12 nach einem Bestwert-Satz 62,5 × 12 löst nichts aus.
  - **Markierung:** Je Übung trägt in der Einheit genau **ein** Satz den Pokal, nämlich der Satz mit dem besten neuen Wert (`recordSetIndex`). Schlägt ein späterer Satz ihn, wandert die Markierung. Rückgängig oder Ändern berechnen sie neu (abgeleitet, nicht gespeichert).
- Hinweis: UndoToast mit dem Text **„Neuer Bestwert: 62,5 kg × 12“** (Zeit „50 s mit 5 kg“, Eigengewicht „16 Wdh“) und „Rückgängig“ wie beim normalen Erfassen. Er ersetzt den Text „Satz n erfasst“. Haptik `success` statt `light`.
- Satzknopf mit Bestwert: Icon `trophy` statt `check`, aria-label „Satz 2, neuer Bestwert“.
- Die Zusammenfassung nutzt dieselbe Funktion `findRecords` und zeigt dasselbe Ergebnis.

### 4.2 Code (C1, `records.js`)
- `findRecords(sets, history, tracking)`: filtert am Anfang `sets` und `history` mit `isWork`.
- Neu:
```js
/** Satz `set` (Übung key) gegen Verlauf + frühere Arbeitssätze dieser Einheit; Rekord ohne 'first' oder null. */
export function liveRecord(key, set, earlier, history, tracking)
/** Index in `sets` (Arbeitssätze dieser Einheit für key, in Erfassungsreihenfolge) des Satzes mit dem besten neuen Wert, sonst -1. */
export function recordSetIndex(key, sets, history, tracking)
/** Kurztext des Werts: „62,5 kg × 12“, „16 Wdh“, „50 s mit 5 kg“. */
export function recordValue(r)   // in summary.js neben recordText
```
`liveRecord`: `r = findRecords([{ key, ...set }], [...history, ...earlier], tracking)[0]` → `r && r.type !== 'first' ? r : null`.
`recordSetIndex`: `r = findRecords(sets, history, tracking).find(x => x.type !== 'first')`, danach der **erste** Satz, der `r` trägt (Zeit: `seconds` und `kg` gleich, sonst `kg` und `reps` gleich).

### 4.3 Einheit (C2)
- `history` (flache Arbeitssätze aus `pastEntries`) wird einmal beim Laden der Seite berechnet.
- `tapSet`: nach `setFrom` → `const r = liveRecord(it.key, rec, sessionSetsOf(it.key), history, trackingFn)`. `sessionSetsOf(key)` sind die Arbeitssätze aller Items mit diesem Key in Plan-Reihenfolge, Drop-Sätze ausgeschlossen.
- Markierung: `$derived` Map `key → { itemId, index }` aus `recordSetIndex`.

### 4.4 Tests
- **Unit `records.test.js`:**
  - `liveRecord` erkennt kg, Wdh beim Bestgewicht, Zeit und Eigengewicht.
  - Kein `first`.
  - Gleicher Wert wie ein früherer Satz dieser Einheit ergibt `null`.
  - Aufwärm- und Drop-Sätze sind weder Bestwert noch Vergleich (ein Drop mit 100 kg in der Historie hebt nichts an).
  - `recordSetIndex` wandert auf den späteren, besseren Satz.
  - Gegengewicht: weniger ist besser.
  - `findRecords` ignoriert Aufwärmsätze in `sets`.
- **E2E `studio.spec.js`:** Vorbelegte Einheit Beinpresse `60 × 12`. Ablauf:
  - Satz 1 mit 62,5 × 12: Hinweis „Neuer Bestwert: 62,5 kg × 12“, Haptik `success`, Knopf „Satz 1, neuer Bestwert“.
  - Satz 2 mit 62,5 × 12: Hinweis „Satz 2 erfasst“, Markierung weiter an Satz 1.
  - Satz 3 mit 62,5 × 13: Bestwert-Hinweis, Markierung an Satz 3.
  - „Rückgängig“: Markierung zurück an Satz 1.
  - Neue Übung ohne Verlauf: keine Markierung.

---

## 5. Funktion 4 und 5 – RIR je Satz und Satztypen

### 5.1 RIR – Regeln
- Nur bei **Arbeitssätzen** der Erfassungsarten Gewicht × Wdh, Gegengewicht und Eigengewicht. Bei Zeit gibt es keins, weil „Reserve“ dort nicht in Wdh zählt.
- Nie Pflicht. Der Satz ist mit einem Tipp erfasst (unverändert). Die Auswahl ist ein Angebot danach.
- **Ort:** inline **direkt unter dem Satzraster** der Karte, auf der gerade getippt wurde. Begründung: Der Daumen ist dort, und die Karte ist im Blick. Das Pausen-Panel bleibt unverändert, um doppelte Bedienung und eine neue Panelhöhe (UndoToast `up`) zu vermeiden.
- **Sichtbar** für den zuletzt erfassten Arbeitssatz, solange er weder RIR noch Versagen hat. Die Zeile verschwindet beim nächsten Erfassen (irgendwo), beim Schrittwechsel (`go`) oder nach der Auswahl. Der Zustand `rirAsk = { itemId, index }` liegt nur in der Komponente, nicht in `tl-live`.
- **Inhalt** (Komponente `RirPicker.svelte`):
  - Zeile 1: „Satz 2 · Wdh in Reserve?“ links, rechts der Schalterknopf **„Versagen“** (`aria-pressed`, ≥ 44 px).
  - Zeile 2: Radiogruppe mit fünf gleich breiten Knöpfen **0 · 1 · 2 · 3 · 4+** (je ≥ 44 × 44 px, Abstand 6 px).
  - Bei 360 px: Kartenbreite 328 − 2 × 14 = 300 px, 5 × 44 + 4 × 6 = 244 px. Passt.
  - Antippen speichert `rpe` (bzw. `failure`) im Satz `s.sets[itemId][index]` und schließt die Zeile. Erneutes Antippen desselben Werts nimmt ihn zurück.
  - aria-label der Gruppe: „Wiederholungen in Reserve, Satz 2 Beinpresse“.
- **Anzeige im Satzknopf:** dritte, kleine Zeile (12 px) „RIR 2“ bzw. „Versagen“.
- **Ändern:** Das Satz-Sheet „Satz n ändern“ bekommt denselben `RirPicker` (ohne Ausblenden).
- **Speichern:** `rpe = rirToRpe(rir)`; Versagen → `failure: true, rpe: 10`.

### 5.2 Satztypen – Regeln
- **Arbeitssatz** (`type ''`): wie bisher.
- **Aufwärmsatz** (`warmup`): Er zählt **nicht** zu Sätze x/y, Bestwerten, Steigerungs- und Rückstufungshinweis, Vorwerten („Letztes Mal“, Vorbelegung, `tl-last`), Volumen (Einheit, Übungsverlauf, Bearbeiten), Ø/Max-Wdh im Übungsverlauf und Pause. Er löst keine Pause aus und hat kein RIR und kein Versagen.
- **Drop-Satz** (`drop`): Er gehört zum **vorherigen Arbeitssatz derselben Übung** und ist kein eigener geplanter Satz. Er zählt nicht zu x/y, nicht zu Bestwerten und nicht zum Steigerungs- und Rückstufungshinweis, weil er absichtlich leichter ist und die Wdh-Logik verfälschen würde. Er zählt **zum Volumen** (echte Arbeit). Im „Letztes Mal“ steht er als „+ Drop 45 × 8“. Er löst keine Pause aus. Versagen ist möglich (über das Satz-Sheet), RIR nicht.
- **Versagen** (`failure`): nur Markierung, sonst ein normaler Arbeits- bzw. Drop-Satz.

### 5.3 Zustand in der laufenden Einheit (`tl-live`)
- Arbeitssätze: wie bisher `s.sets[itemId] = [{ kg, reps, seconds?, rpe?, failure?, drops? }]`. Neu sind `rpe`, `failure` und `drops: [{ kg, reps, failure? }]` (Drop-Sätze dieses Arbeitssatzes).
- Aufwärmsätze: `s.warm[itemId] = [{ kg, reps, done }]`, also Vorschläge (`done: false`) und erfasste Sätze (`done: true`).
- Alte laufende Einheiten ohne diese Felder laufen unverändert weiter.
- `finish()` erzeugt je Item die Satzliste in der Reihenfolge aus 1.3 und vergibt `set_no` fortlaufend.

```js
// je Item: Aufwärmsätze (done) → je Arbeitssatz: Satz, dann seine Drops
{ key, set_no, kg, reps, seconds?, type: '' | 'warmup' | 'drop', failure: bool, rpe: 0–10 }
```
- `volume_kg` = Σ kg × reps über `countsToVolume`.
- `sets_planned` bleibt (nur Plan-Items, nur nicht weggelassene, gegen den gekürzten Plan).
- `saveSummary.sets` = Anzahl der Arbeitssätze.
- `loggedSets` („x Sätze erfasst“) = Arbeitssätze.
- `rememberLastValues(sets)`: speichert alles außer Aufwärmsätzen, mit `type`, `rpe` und `failure`.
- `findRecords(sets, …)` filtert selbst.

### 5.4 Aufwärm-Vorschlag
- **Nur Gewicht × Wdh.** Gegengewicht nicht: Dort bedeutet leichter mehr Unterstützung, die Last hängt vom Körpergewicht ab, und Prozentwerte des Gegengewichts sind sinnlos. Unterstützte Klimmzüge stehen ohnehin nach der Schulter-Vorbereitung. Eigengewicht und Zeit ebenfalls nicht.
- Der Knopf **„Aufwärmsätze“** (Icon `plus`, sekundär, ≥ 44 px) erscheint unter den Steppern, links bündig, wenn alle Bedingungen gelten:
  - Die Erfassungsart ist Gewicht × Wdh.
  - Für das Item ist noch **kein** Arbeitssatz erfasst.
  - Es gibt noch keine Aufwärmsätze (`s.warm[itemId]` leer).
  - Das geplante Arbeitsgewicht (aktuelle kg-Eingabe) ist **≥ 20 kg**. Darunter lohnt sich ein Aufwärmsatz bei Isolationsübungen nicht.
- **Werte** (`data.js:warmupSets(workKg, snap)`): Als **allgemeines Trainingswissen, nicht fachlich geprüft** im Code kommentiert und in CLAUDE.md vermerkt.
  - Arbeitsgewicht ≥ 40 kg: **50 % × 10** und **75 % × 5**.
  - 20 bis < 40 kg: nur **50 % × 10**.
  - Gerundet auf **2,5 kg** (`Math.round(x / 2.5) * 2.5`), mindestens 2,5 kg.
  - Ist die Übung eine Scheiben-Übung (8), gilt das nächste mit Scheiben erreichbare Gewicht **darunter**, mindestens das Leergewicht.
  - Werte ≥ Arbeitsgewicht und doppelte Werte fallen weg.
- Antippen von „Aufwärmsätze“ legt die Vorschläge an (`done: false`). Nichts passiert automatisch.
- **Anzeige** (Komponente `WarmupRow.svelte`): über dem Satzraster die Überschrift „Aufwärmen“, rechts der Textknopf „Entfernen“ (entfernt nicht erfasste Vorschläge; erfasste nur über ihr Sheet). Darunter ein Raster wie die Sätze mit Knöpfen **„Aufw. 1“** und darunter klein „25 kg × 10“.
  - Antippen eines Vorschlags erfasst ihn mit seinen Werten: `done: true`, Haptik `light`, Hinweis „Aufwärmsatz erfasst“ mit „Rückgängig“, keine Pause.
  - Antippen eines erfassten öffnet das Satz-Sheet: kg/Wdh ändern oder „Satz löschen“, ohne RIR.
- **Mit Swipe-Geste:** `.sets`-Bereiche sind vom Wischen ausgenommen. `WarmupRow` nutzt dieselbe Klasse `sets`.

### 5.5 Drop-Satz erfassen
- Der Textknopf **„+ Drop-Satz“** (≥ 44 px) steht unter dem Satzraster, sobald für das Item **mindestens ein Arbeitssatz** erfasst ist. Das gilt auch, wenn die Übung schon erledigt ist, weil der Drop meist am letzten Satz hängt. Nur bei Gewicht × Wdh und Gegengewicht.
- Er öffnet das Sheet **„Drop-Satz nach Satz 3“**:
  - kg-Stepper, vorbelegt mit −20 % des letzten Arbeitssatzes, auf 2,5 kg gerundet. Bei Gegengewicht +20 %. Allgemeines Trainingswissen, nicht fachlich geprüft.
  - Wdh-Stepper, vorbelegt mit den Wdh des Arbeitssatzes.
  - Schalter „Bis Muskelversagen“.
  - Primärknopf **„Erfassen“**, dazu „Abbrechen“.
- Erfasst landet der Drop in `s.sets[itemId][last].drops`, mit Hinweis „Drop-Satz erfasst“ und „Rückgängig“.
- Anzeige im Satzknopf: kleine Zeile „+ Drop 45 × 8“. Zwei Drops ergeben „+ 2 Drops“.
- Ändern oder Löschen eines Drops: Das Sheet „Satz n ändern“ listet die Drops darunter, jeder hat „Ändern“ und „Löschen“.

### 5.6 Platz in der Einheit (Reihenfolge auf der Karte, 390 und 360 px)
1. Kopf: Name, Plan-Zeile, Hilfe, Tauschen.
2. „Letztes Mal …“ und Notiz.
3. Steigerungs- oder Rückstufungshinweis (höchstens einer).
4. Stepper kg/Wdh, darunter die Scheiben-Zeile (8.4), falls eingerichtet.
5. Knopf „Aufwärmsätze“ bzw. `WarmupRow`.
6. Satzraster.
7. `RirPicker` (nur direkt nach dem Erfassen).
8. „+ Drop-Satz“.

Alles einspaltig, keine neuen Elemente in der Kopfzeile. `ui.spec.js` prüft Touch-Ziele und horizontalen Scroll bei 360 und 390 px mit aufgeklapptem `RirPicker`, `WarmupRow` und Scheiben-Zeile.

### 5.7 Outbox, Bearbeiten, Auswertung (C1)
- **`outbox.js`:** `set_logs.create` mit `{ …, seconds, rpe: Number(s.rpe) || 0, type: s.type || '', failure: !!s.failure }`. Fehlen die Werte (alte Einträge), gelten die Vorgaben. Neu ist `newClientId(startedIso)`. Die Einheit und das Nachtragen nutzen es statt der Inline-Formel aus `einheit/+page.svelte:610`.
- **`edit.js`:**
  - Formularsatz `{ id, kg, reps, seconds, type, failure, rpe }`. `groupSets` übernimmt die Werte, `emptySet` setzt `type ''`, `failure false`, `rpe 0`.
  - `setsOf` liefert sie mit, `normalizeSet` läuft vorher.
  - `volumeOf` rechnet über `countsToVolume`.
  - `buildChanges` vergleicht zusätzlich `type`, `failure` und `rpe`. Die Daten von Update und Create enthalten sie.
  - `applyToPending` schreibt sie in den Outbox-Eintrag.
  - `validate`: `type` ∈ `SET_TYPES`, `rpe` 0–10, sonst Fehler `type.i.j` bzw. `rpe.i.j`.
- **`stats.js`:**
  - `loadStatsData` lädt `set_logs` mit `fields: 'session,exercise,set_no,kg,reps,seconds,type,failure,rpe'`. `setRow` übernimmt `type`, `failure` und `rpe`.
  - `exerciseSeries` rechnet kg, Ø/Max-Wdh, Sekunden und Satzzahl über `isWork`, das Volumen über `countsToVolume`.
  - Einheiten nur mit Aufwärmsätzen einer Übung erscheinen im Verlauf nicht.
  - **CSV:** Am Ende kommen drei Spalten dazu: `Satzart` (Arbeitssatz | Aufwärmen | Drop), `RIR` (0–3, 4+ oder leer) und `Versagen` (ja oder leer). Cardio-Zeilen lassen sie leer. Die bestehenden Spalten bleiben, wie es die Regel für „Sekunden“ schon vorgibt.
- **`metrics.js`:**
  - `loadSessionStats` lädt `fields: 'session,type'` und zählt nur `countsAsSet`.
  - `pendingStats` zählt `o.sets.filter(countsAsSet).length`.
- **`data.js`:**
  - `loadLastValues` überspringt Aufwärmsätze, **bevor** die „letzte Einheit“ je Key gewählt wird. Eine Einheit nur mit Aufwärmsätzen gilt also nicht als „letztes Mal“.
  - Gespeichert werden `{ set_no, kg, reps, seconds, type, rpe, failure }`.
  - `rememberLastValues` filtert Aufwärmsätze.
- **Einheit, Vorbelegung `ensureInput`:** `kg` aus dem letzten **Arbeitssatz** (`L.filter(isWork).at(-1)`), nicht aus dem letzten Satz.
- **`exNotes.js:exerciseHistory`:** Sätze mit `type`, `rpe` und `failure`. Für die Anzeige gibt es `historyLine(sets, tracking)`:
  - Arbeitssätze mit `formatSet` und, falls vorhanden, `(RIR 2)` bzw. `(Versagen)`.
  - Drops als „+ Drop 45 × 8“.
  - Aufwärmsätze nur als Anzahl am Ende: „· 2 Aufwärmsätze“.
- **`exercises.js:formatSet`:** unverändert. `lastLine` in der Einheit nutzt Arbeitssätze und Drops, ohne RIR, damit die Zeile kurz bleibt.

### 5.8 Bearbeiten (C3, `einheiten/bearbeiten/+page.svelte`)
- Die Satzzeile behält ihr Layout. Die Beschriftung links („Satz 1“) wird ein **Knopf** (≥ 44 px, aria „Satz 1 Beinpresse: Art und Reserve“).
  - Text: „Satz n“ (zählt nur Arbeitssätze), „Aufw.“ oder „Drop“.
  - Darunter klein `effortText`.
- Er öffnet das Sheet **„Satz 1 · Beinpresse“** (neue Komponente `SetDetailSheet.svelte`):
  - Segment **Art**: „Arbeitssatz | Aufwärmen | Drop“.
  - Schalter **„Bis Muskelversagen“**, ausgeblendet bei Aufwärmen.
  - `RirPicker`, nur bei Arbeitssatz und Erfassungsart ≠ Zeit.
  - Knopf „Fertig“.
  - Die Änderungen gelten sofort im Formular. Gespeichert wird wie bisher mit „Änderungen speichern“.
- Die Reihenfolge der Zeilen bestimmt `set_no` (wie bisher). Hinweis unter der Übung, wenn ein Drop als erste Zeile steht: „Ein Drop-Satz gehört hinter einen Arbeitssatz.“ Das ist kein Fehler, nur ein Hinweis.
- Volumenzeile „x kg Volumen“ ohne Aufwärmsätze.

### 5.9 Tests
- **Unit `sets.test.js`:** RIR ↔ rpe (0→10, 4→6, `rpeToRir(6)` → 4, `rpeToRir(5)` → 4, `rpeToRir(0)` → null), `rirLabel`, `effortText`, `normalizeSet` (unbekannter Typ, Aufwärmsatz mit Versagen, rpe 12).
- **Unit `data.test.js`:**
  - `warmupSets`: 60 → [30 × 10, 45 × 5]; 30 → [15 × 10]; 15 → []; 42 → [20 × 10, 32,5 × 5].
  - Snap mit Scheiben (Stange 20 kg, beide Seiten, Arbeitsgewicht 30): 30 < 40, also nur 50 % = 15. `snapDown` hebt das auf das Leergewicht 20 an. Ergebnis [20 × 10].
  - Arbeitsgewicht 20 bei Stange 20: 50 % wird zu 20, das ist nicht kleiner als das Arbeitsgewicht. Ergebnis [].
  - `loadLastValues` (gemockter `pb`) ohne Aufwärmsätze.
  - `rememberLastValues` ohne Aufwärmsätze.
- **Unit `outbox.test.js`:** `rpe`, `type` und `failure` gehen in den Create. Alter Eintrag ohne Felder → `rpe 0, type '', failure false`.
- **Unit `edit.test.js`:**
  - Server-Einheit mit Typen bleibt im Formular erhalten.
  - `buildChanges` erzeugt ein Update nur bei Änderung von `type`, `failure` oder `rpe`.
  - Create enthält die Felder.
  - `applyToPending` übernimmt sie.
  - `volumeOf` ohne Aufwärmsätze.
  - `validate` meldet einen unbekannten Typ.
- **Unit `stats.test.js`:** `exerciseSeries` ohne Aufwärmsätze (kg, Ø Wdh), Volumen mit Drop. CSV-Kopf mit den drei neuen Spalten am Ende. Zeile „Aufwärmen“, „4+“, „ja“.
- **Unit `metrics.test.js`:** `pendingStats` zählt nur Arbeitssätze.
- **Unit `records.test.js`:** siehe 4.4.
- **Unit `summary.test.js`:** `recordValue`.
- **E2E `studio.spec.js` (C2):**
  - **RIR:** Satz 1 erfassen, die Zeile „Satz 1 · Wdh in Reserve?“ ist sichtbar. „2“ antippen, die Zeile schließt, der Knopf zeigt „RIR 2“. Satz 2 erfassen und die Zeile ignorieren. Satz 3 erfassen, die Zeile gilt jetzt Satz 3. „Versagen“ antippen. Speichern: `db.set_logs` hat `rpe` [8, 0, 10] und `failure` [false, false, true].
  - **Aufwärmen:** Kg-Eingabe 60, „Aufwärmsätze“ zeigt „Aufw. 1 · 30 kg × 10“ und „Aufw. 2 · 45 kg × 5“. Beide antippen, ohne Pause. Dann 3 Arbeitssätze und ein Drop am letzten. Speichern: `set_no` 1–6, `type` [warmup, warmup, '', '', '', drop]. Die Zusammenfassung zeigt „Sätze“ ohne Aufwärm- und Drop-Sätze. `sets_planned` ist unverändert. `volume_kg` ohne Aufwärmsätze.
  - **Kein Knopf:** Bei Eigengewicht, Zeit, Gegengewicht und kg < 20 gibt es keinen Knopf „Aufwärmsätze“.
  - **Vorbelegung:** Nach einer Einheit mit Drop als letztem Satz ist die kg-Vorbelegung beim nächsten Start das Gewicht des letzten Arbeitssatzes.
- **E2E `kompatibel.spec.js` (C2):**
  - Alter Outbox-Eintrag ohne `type`/`rpe` wird mit `type ''` und `rpe 0` hochgeladen.
  - Alte laufende Einheit ohne `warm`/`drops` wird gespeichert.
- **E2E `edit.spec.js` (C3):**
  - Server-Einheit: Satz 1 per Sheet auf „Aufwärmen“, Satz 3 auf „Versagen“, RIR „1“ an Satz 2. Ein Batch mit genau diesen drei Updates. Die Volumenzeile sinkt.
  - Outbox-Einheit: Typ ändern landet im Eintrag.
- **mock-api (C1):** `set_logs`-Create und -Update prüfen `type` ∈ {'', 'warmup', 'drop'}, `failure` Bool und `rpe` 0–10, sonst 400 wie PocketBase. Neu ist der Helfer `presetSessions(list)` → `{ sessions, set_logs, cardio_logs }` für `preset`. Er setzt die Übungs-IDs aus `loadSeed()`, z. B. `presetSessions([{ started, kind: 'kraft', title, sets: [{ key: 'bp', kg: 60, reps: 9 }] }])`.

---

## 6. Funktion 6 – Zeitbudget beim Start („Wenig Zeit?“)

### 6.1 Einstieg und Ablauf (Startseite, C2)
- **Heute-Karte:** Unter „Starten“ steht ein Outline-Knopf **„Wenig Zeit?“** (Icon `timer`, volle Breite, Höhe 44 px). Er ist deaktiviert, solange eine Einheit läuft.
- **„Weitere Routinen“:** Je Zeile steht ein Icon-Knopf 44 × 44 px mit `timer` links neben „Starten“ (aria: „Ganzkörper · Krafttag mit Zeitbudget starten“). Bei 360 px: Kachel 32 + Text (`min-width: 0`, Ellipse) + 44 + 8 + „Starten“ ≈ 100 px. Passt, `ui.spec.js` prüft es.
- Beide öffnen `BudgetSheet.svelte` (BottomSheet, Titel **„Wenig Zeit?“**):
  1. Unterzeile: „Ganzkörper · Krafttag – geplant ca. 61 min“.
  2. Radiogruppe **„Zeit“**: Chips **30 · 45 · 60 min · Eigene**. „Eigene“ blendet einen Stepper ein (15–180 min, Schritt 5, Vorgabe 40). Vorauswahl ist der größte Chip **unter** der Plan-Schätzung (bei 61 min also 60, bei 50 min 45, bei ≤ 30 min 30).
  3. **Vorschau** (`role="status"`), Liste mit Icon je Zeile:
     - `minus-circle`: „Weggelassen: Aufwärmen (weglassbar)“
     - `timer`: „Kürzer: Aufwärmen 10 → 5 min“
     - `dumbbell`: „Weniger Sätze: Supersatz D (Hyperextension) 3 → 2“
     - `heart-pulse`: „Kürzer: Zone 2 20 → 18 min“
     - `triangle-alert` in `--warning` bzw. `--destructive`: „Schulter-Vorbereitung fällt weg – nur, weil es sonst nicht reicht.“
  4. Fußzeile: „Gekürzt ca. 45 min · Pausen bleiben gleich · Wochen-Soll bleibt“.
  5. Sonderfälle:
     - Passt ohne Kürzen: „Passt ohne Kürzen (ca. 40 min).“ Knopf „Starten“.
     - Nicht erreichbar: „Kürzer als ca. 42 min geht es mit dieser Routine nicht.“ Knopf „Mit ca. 42 min starten“.
  6. Knöpfe: primär **„Gekürzt starten · ca. 45 min“**, sekundär „Abbrechen“.
- „Starten“ (ohne Budget) bleibt ein Tipp, wie bisher.

### 6.2 Zeitschätzung
`routine.js`: `export function blockSeconds(b)` mit dem Rumpf aus `estimateMinutes`. `estimateMinutes = (b) => Math.max(1, Math.round(blockSeconds(b) / 60))` bleibt dabei gleich. Das Budget rechnet in Sekunden über **aufgelöste** Plan-Blöcke (`sessionPlan(...).blocks`; sie haben `type`, Items mit `sets`, `rest`, `group`, `seconds`, `hold`, `side`). Weggelassene Blöcke zählen 0. Angezeigt wird `Math.round(sec / 60)`.

### 6.3 Kürzungsreihenfolge (verbindlich)
Jeder Schritt kürzt nur so viel, bis das Budget erreicht ist (Ganzzahl-Minuten bzw. ganze Einheiten), und hört dann auf. Innerhalb eines Schritts gilt: **von hinten nach vorne** in der Plan-Reihenfolge.

1. **Weglassbare Blöcke weglassen**, außer **Checklisten-Blöcken** (`check`, Mobilität/Schulter-Vorbereitung) und **Zone-2-Cardio** (`cardio.zone2`).
   Warum zuerst: Der Nutzer hat diese Blöcke selbst als verzichtbar markiert.
   Warum nicht Vorbereitung und Zone 2: Die Vorbereitung schützt die Schulter, und Ausdauer ist Ziel Nummer 1 des Standardplans (Gestaltungsentscheidung).
2. **Aufwärm-Cardio** (`role warm`) **kürzen bis 5 min** (bzw. Planwert, falls kürzer). Begründung: 5–10 min Aufwärmen gelten als üblich; die Untergrenze 5 min ist allgemeines Trainingswissen, nicht fachlich geprüft.
3. **Cool-down** (`role cool`) **kürzen bis 5 min**.
4. **Dehnblöcke** (`stretch`): Sätze je Item **auf 1** (min. 1). Die Haltedauer bleibt.
5. **Kraft: −1 Satz je Übung** (min. 1, je Einheit höchstens einmal). Einheit der Kürzung ist ein **Supersatz** (alle Items der Gruppe zusammen, spart eine Runde samt Pause) bzw. eine Einzelübung. Von hinten nach vorne, weil die ersten Übungen meist die Hauptübungen sind.
   Warum vor Zone 2: Gestaltungsentscheidung „Gesundheit und Ausdauer zuerst“. Ein Satz weniger je Übung hält den Reiz weitgehend; das Wochen-Soll Kraft zählt Tage, nicht Sätze.
6. **Zone 2 kürzen bis 15 min je Block** (bzw. Planwert, falls kürzer), in ganzen Minuten, letzter Block zuerst. Die Untergrenze ist allgemeines Trainingswissen, nicht fachlich geprüft.
7. **Weglassbare Checklisten** (Schulter-Vorbereitung) **weglassen**, nur wenn es sonst nicht reicht. Dazu kommt die Warnung aus 6.1.
   Warum nicht vorher kürzen: Die Vorbereitung ist mit 40 s je Übung geschätzt (ca. 2 min). Weniger Sätze sparen laut Schätzung nichts. Das „lieber kürzen“ ist dadurch erfüllt, dass alles andere vorher gekürzt wird.
8. Reicht es dann noch nicht, wird nichts weiter gestrichen. Nicht weglassbare Checklisten, Zone 2 unter 15 min und Pausen bleiben. Das Sheet zeigt die erreichbare Minimaldauer.

**Pausen werden nie verkürzt.** Nicht weglassbare Blöcke werden nie weggelassen.

**Beispiele (Standardvorlagen, als Unit-Test):**
- Krafttag – Aufbau, 61 min → 45 min:
  - Aufwärmen 10 → 5 min.
  - Supersätze D, C, B, A je 3 → 2 Sätze.
  - Zone 2 20 → 18 min.
  - Ergebnis 2670 s ≈ 45 min.
- Krafttag – Aufbau → 30 min: nicht erreichbar, Minimum ca. 42 min (Aufwärmen 5, Vorbereitung 2, Kraft 19,5, Zone 2 15).
- Ausdauertag, 57 min → 30 min:
  - Aufwärmen (weglassbar) weggelassen.
  - Zone 2 45 → 28 min.
  - Vorbereitung bleibt.
- Ausdauertag → 15 min:
  - Aufwärmen weggelassen.
  - Zone 2 → 15 min.
  - Vorbereitung (weglassbar) weggelassen, mit Warnung.

### 6.4 Code (C1, `web/src/lib/budget.js`)
```js
export const BUDGET_CHOICES = [30, 45, 60];
export const MIN_WARM_SEC = 300, MIN_COOL_SEC = 300, MIN_ZONE2_SEC = 900;
export const planSeconds = (blocks, skip = {}) => …;
/**
 * Plan-Blöcke (sessionPlan) auf `minutes` kürzen. Rein, verändert nichts.
 * → { blocks (Kopie, Sätze/Sekunden/minutes angepasst), skip: { blockId: true }, changes: [{ kind: 'skip'|'warm'|'cool'|'stretch'|'sets'|'zone2'|'prep', blockId, itemIds, label, from, to }],
 *     before (s), after (s), fits, warn (true bei 'prep') }
 */
export function cutPlan(blocks, minutes)
/** Vorschauzeilen (deutsch) aus changes. */
export function changeText(change)
```
- **`live.svelte.js`:** `startSession(routine, catalog, phaseKey = 'a', { budget = null } = {})`. Mit Budget:
  - `cut = cutPlan(plan.blocks, budget)`.
  - `plan.blocks = cut.blocks`.
  - `plan.budget = { minutes: budget, from: round(before / 60), to: round(after / 60), changes: cut.changes.map(changeText) }`.
  - `s.skip = cut.skip`.
  - Die Sheet-Vorschau ruft dieselbe reine Funktion mit denselben Eingaben auf. Damit ist sie identisch mit dem, was startet.
- Gekürzte Sätze und Sekunden stehen in der **Plan-Kopie**. Weglassen läuft über `s.skip`, in der Einheit mit „Doch machen“ umkehrbar. Zone 2 lässt sich mit +1/+5 wieder verlängern. `blocks[].minutes` wird neu geschätzt.
- Sätze x/y gelten automatisch gegen den gekürzten Plan (`sets_planned` aus den Plan-Items, ohne weggelassene). Das Wochen-Soll bleibt unberührt (`goal_log` hängt an Routinen, nicht an Einheiten).

### 6.5 Erkennbarkeit, kein DB-Feld
**Entscheidung: kein neues Feld.** Die Kürzung zeigt sich bereits in Sätze x/y und Dauer. Ein Feld müsste in Liste, Bearbeiten, CSV und Go durchgezogen werden und wäre für alte Clients unsichtbar. Die Angabe steht dort, wo sie zählt:
- **Einheit (C2):** Die Übersicht (Sheet) zeigt oben „Gekürzt auf 45 min (geplant ca. 61 min)“ und die Änderungen als Liste. Der Abschluss zeigt unter „Einheit abschließen“: „Gekürzt auf 45 min“.
- **Zusammenfassung (C3):** `saveSummary` bekommt `budget: { minutes, from }` (in C2 gespeichert). `SessionSummary` zeigt unter dem Datum „Gekürzt auf 45 min (geplant ca. 61 min)“.

### 6.6 Tests
- **Unit `budget.test.js`:**
  - Die vier Beispiele aus 6.3 (Werte in Sekunden genau).
  - Reihenfolge: Ein weglassbarer Dehnblock fällt vor dem Kürzen des Aufwärmens weg.
  - Eine nicht weglassbare Checkliste bleibt immer.
  - Zone 2 wird nie unter 15 min gekürzt.
  - Supersatz wird gemeinsam gekürzt.
  - Pausen bleiben unverändert.
  - Budget ≥ Plan: keine Änderungen, `fits` ist wahr.
  - Determinismus (zweimal gleich).
  - `blockSeconds`/`estimateMinutes` bleiben bei den Standardvorlagen unverändert (Regressionstest).
- **Unit `routine.test.js`:** `blockSeconds`.
- **E2E `studio.spec.js` (C2):**
  - Heute-Karte → „Wenig Zeit?“ → 45 → Vorschau enthält „Aufwärmen 10 → 5 min“ und „Gekürzt starten · ca. 45 min“ → starten.
  - In der Einheit zeigt der Aufwärm-Timer „von 5 min“, die Übersicht „Gekürzt auf 45 min“, die Hyperextension „2 × 12“.
  - Speichern: `sets_planned` ist der gekürzte Wert.
  - Ausdauertag mit 15 min: Warnung sichtbar, Vorbereitung als „Heute weggelassen.“ mit „Doch machen“.
- **E2E `ui.spec.js`:** BudgetSheet und Routinenliste bei 360/390 px ohne horizontalen Scroll, Touch-Ziele ≥ 44 px.

---

## 7. Funktion 7 – Einheit nachtragen

### 7.1 Ablauf (C3)
- **`/einheiten`:** Rechts im Kopf steht der Knopf **„Nachtragen“** (Icon `plus`, Outline, ≥ 44 px, aria „Einheit nachtragen“). Er ist auch offline sichtbar. Er führt zu **`/einheiten/bearbeiten?neu`**. Begründung: Es braucht keine neue Route; Prerender, SPA-Fallback und Smoke-Test bleiben gleich, und die Seite hat das Formular schon.
- **Schritt 1** (Karte „Was hast du gemacht?“):
  - Auswahl **Routine** mit den Optionen „Ohne Routine“ und `routines(catalog.templates)` (eigene bzw. Standard), Vorauswahl ist die Routine des heutigen Plantags.
  - Bei „Ohne Routine“ ein Segment **„Zählt als“: Krafttag | Ausdauertag**. Mit Routine steht der Text „zählt als Krafttag“.
  - **Datum und Startzeit** (`datetime-local`, `max` = jetzt). Vorgabe: jetzt minus geschätzte Dauer, auf 5 min abgerundet.
  - **Dauer (Minuten)**, Vorgabe ist die Routinen-Schätzung bzw. 60.
  - Knopf **„Weiter“**.
- **Schritt 2:** dasselbe Formular wie beim Bearbeiten (Datum, Dauer, Schulter, Anstrengung, Notiz, Sätze mit Satz-Sheet, Cardio, Energie). Es ist vorbelegt aus der Routine (`backfillForm`):
  - **Sätze:** Je `sets`-Item der Plan-Kopie eine Übung mit `it.sets` Arbeitssätzen. Die Werte kommen aus `tl-last` (letzter Arbeitssatz) bzw. `emptySet`.
  - **Cardio:** Je Cardio-Item ein Eintrag mit `role`/`phase` aus dem Block, Minuten aus der Vorgabe und Aktivität aus der Vorgabe bzw. `tl-cardio-last`.
  - Checklisten und Dehnen werden nicht erfasst (`prep_done: []`).
  - Ohne Routine bleibt das Formular leer, mit „Übung hinzufügen“ bzw. „Ausdauer-Eintrag“.
  - Der Kopf „Einheit nachtragen“ zeigt den Routinennamen. Unter dem Kopf steht der Textknopf „Andere Routine“: zurück zu Schritt 1 nach `window.confirm('Eingaben verwerfen?')`, wenn das Formular geändert ist.
  - Kein Knopf „Einheit löschen“.
- **Apple Health:** Wenn `healthSupported() && healthEnabled()`, steht vor dem Speichern das Häkchen **„In Apple Health eintragen“**, Vorgabe an. Begründung: Eine nachgetragene Einheit fehlt sonst im Trainingsring. Hat eine Uhr sie aber schon aufgezeichnet, entstünde ein Duplikat; das Häkchen gibt dem Nutzer die Wahl. Spätere Änderungen erreichen Health wie bisher nicht.
- **Speichern** („Einheit speichern“) geht **offline zuerst**:
  - `entry = buildBackfillEntry(form, { routine, plan, clientId: newClientId(started) })`, dann `enqueue(entry)` und `flush()`.
  - `scheduleUploadCheck(started)`: Hinweis frühestens 3 h nach dem Speichern, wie bei jeder Einheit.
  - `rememberLastValues(entry.sets)` **nur**, wenn `started` jünger ist als die letzte bekannte Einheit der jeweiligen Übung. Sonst würde ein Nachtrag vom letzten Monat „Letztes Mal“ überschreiben. Verbindlich: Vergleich mit `pastEntries` je Key.
  - Mit Häkchen `writeSession(entry, profile)`.
  - `refreshPush()` plant lokale Mitteilungen neu, damit die heutige Erinnerung entfällt, wenn nachgetragen.
  - Danach `goto('/einheiten/?nachgetragen')`, Hinweis „Einheit nachgetragen.“
- Bestwerte, Serie, Wochen-Soll/Ist, Auswertung und Liste rechnen über `buildEntries` (Outbox) automatisch mit.

### 7.2 Regeln
- `validate(form, now, { backfill: true })`:
  - `started ≤ jetzt` (keine Toleranz) → „Liegt in der Zukunft.“
  - `started + Dauer ≤ jetzt + 5 min` → „Endet in der Zukunft.“
  - Dauer ganzzahlig 1–600 → „Ganze Minuten zwischen 1 und 600.“
  - Sonst wie beim Bearbeiten.
- Session:
  - `title` = Routinenname bzw. `''` (Listen zeigen dann „Krafttag“/„Ausdauertag“).
  - `kind` aus Routine bzw. Segment, `phase ''`.
  - `sets_planned` = Σ geplante Sätze der Routine (ohne Routine 0 → Liste zeigt „Sätze 12“ ohne /y).
  - `prep_done []`, keine Pulsfelder.
  - `tplId`/`tplKey` der Routine bzw. leer.
  - Kein neues Feld „nachgetragen“, weil es keinen fachlichen Nutzen hat und alte Clients es nicht kennen.

### 7.3 Code
- **`edit.js` (C1):**
```js
/** Formular für eine nachgetragene Einheit (routine null = ohne). */
export function backfillForm({ routine, plan, kind = 'kraft', started, duration_min, last = {}, cardioLast = {}, exercises })
/** Outbox-Eintrag aus dem Formular (über applyToPending, gleiche Felder wie eine Einheit aus dem Studio). */
export function buildBackfillEntry(form, { routine = null, plan = null, clientId })
export function validate(form, now = Date.now(), { backfill = false } = {})
```
- **`outbox.js` (C1):** `newClientId`.
- **`bearbeiten/+page.svelte` (C3):** `mode = 'new'` bei `?neu`. `load()` lädt den Katalog (offline aus dem Cache). Den Kopf, Schritt 1, das Health-Häkchen und `saveNew()` gibt es nur im Modus „new“. `beforeNavigate` gilt wie bisher (dirty ab Schritt 2).

### 7.4 Tests
- **Unit `edit.test.js` (C1):**
  - `backfillForm` mit Routine: Übungen, Satzzahl, Vorwerte aus `last` und Cardio-Rollen.
  - Ohne Routine: leer.
  - `buildBackfillEntry`: `client_id`, `title`, `kind`, `ended = started + Dauer`, `sets_planned`, `set_no` fortlaufend, `volume_kg`.
  - `validate` im Nachtragen-Modus: Zukunft, Ende in der Zukunft, Dauer 0.
- **E2E `nachtragen.spec.js` (C3):**
  - **Offline:** „Nachtragen“ → Routine „Ganzkörper · Krafttag“, gestern 17:00, 60 min → „Weiter“. Vorbelegt sind 7 Übungen mit 2 Sätzen und Zone 2. Einen Satz ändern, Schulter 2, Anstrengung 6 → „Einheit speichern“. In der Liste mit „noch nicht hochgeladen“. Online geht es hoch, mit `db.sessions[0].started` gestern und `db.set_logs.length` > 0. Die Startseite zählt den Krafttag in „Diese Woche“, falls gestern in dieser Woche liegt (Testdatum über `page.clock` festlegen).
  - **Ohne Routine:** Segment Ausdauertag, ein Cardio-Eintrag → gespeichert mit `kind 'ausdauer'`, `title ''`.
  - **Zukunft:** Datum morgen → Fehler, nichts gespeichert.
  - **Health:** Mit `__tlHealth`-Hook und verbunden schreibt das Häkchen an genau einmal (`saveWorkout`). Häkchen aus → kein Aufruf.
  - **iPhone-App:** `__tlLocalNotify` – nach dem Nachtragen für heute fehlt die heutige Erinnerung (`reminder|<heute>`).
- **E2E `ui.spec.js`:** Nachtragen Schritt 1 und 2 bei 360/390 px.

---

## 8. Funktion 8 – Scheibenrechner

### 8.1 Daten (`users.plates`, C1)
```js
// web/src/lib/plates.js
export const PLATE_CHOICES = [50, 25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5];
export const DEFAULT_AVAIL = [25, 20, 15, 10, 5, 2.5, 1.25];
export const DEFAULT_SETUP = { base: 20, sides: 2 };
export function validPlates(v)  // { avail: Teilmenge von PLATE_CHOICES, absteigend, ≥ 1 Eintrag (sonst DEFAULT_AVAIL); ex: ≤ 200 Keys, base 0–300 (Schritt 0,25), sides 1|2 }
export const plates = userField('plates', { avail: DEFAULT_AVAIL, ex: {} }, validPlates);
export const plateSetup = (key, v = plates.get()) => v.ex[key] || null;
export function setPlateSetup(key, setup /* null = entfernen */)
export function setAvailable(list)
/**
 * Scheiben für `target` kg: { exact, kg, perSide } oder bei nicht exakt { exact: false, below, above }
 * (je { kg, perSide } oder null). Unter dem Leergewicht: below null, above = Leergewicht ohne Scheiben.
 */
export function loadFor(target, { base, sides }, avail)
/** Nächstes erreichbares Gewicht ≤ kg (für den Aufwärm-Vorschlag), mindestens das Leergewicht. */
export function snapDown(kg, setup, avail)
export const perSideText = (perSide) => perSide.map(fmtKg).join(' + ')  // „20 + 1,25“
```
- **Rechnung:** Gerechnet wird in Einheiten zu 0,25 kg (Ganzzahlen, keine Gleitkommafehler). Je Seite gilt `(target − base) / sides`, bis höchstens 300 kg je Seite.
  - Dynamische Programmierung über erreichbare Summen mit unbegrenzter Anzahl je Scheibe. Ziel sind die **wenigsten Scheiben**; bei Gleichstand die Liste mit den größeren Scheiben zuerst (z. B. 30 je Seite → 25 + 5, nicht 20 + 10).
  - Nicht exakt: das nächste erreichbare Gesamtgewicht darunter und darüber (`base + sides × Summe`).
  - Warum nicht gierig: Bei Sätzen wie {15, 10} findet ein gieriges Verfahren 20 je Seite nicht (15 + Rest 5), obwohl 10 + 10 geht.
- Unbegrenzte Anzahl je Scheibe ist eine bewusste Vereinfachung, weil ein Studio genug Paare hat. Zählen der Scheiben gibt es nicht.
- **Nur Gewicht × Wdh.** Gegengewicht nicht, weil die Maschine Steckgewicht nutzt. Eigengewicht und Zeit nicht.
- Konto, nicht Gerät: Die Einstellung gilt auf allen Geräten und wird offline nachgereicht (userField). Gemischt wird nicht, das Feld wird als Ganzes ersetzt wie die anderen Felder außer `body_log`.

### 8.2 Je Übung einrichten (C2, Sheet „Verlauf und Notiz“ in der Einheit)
- Unter der Notiz steht neu der Abschnitt **„Scheibenrechner“**, nur bei Gewicht × Wdh:
  - Schalter **„Mit Scheiben beladen“**.
  - Eingeschaltet: Stepper **„Leergewicht (kg)“** (0–300, Schritt 2,5, Vorgabe 20), Hinweis „Stange oder Schlitten; zählst du ihn nicht mit, 0.“
  - Segment **„Beladen“: „Beide Seiten“ | „Eine Seite“** (sides 2 | 1).
- Die Einstellung speichert sofort (`setPlateSetup`). Der Knopf „Notiz speichern“ bleibt für die Notiz.

### 8.3 Sheet „Scheiben“ (C2, `PlateSheet.svelte`)
- Titel **„Scheiben – Beinpresse“** (Kurzname).
- Stepper **„Zielgewicht (kg)“**, vorbelegt mit der kg-Eingabe, Schritt 2,5.
- **Ergebnis exakt:** groß „Je Seite: 20 + 1,25“, bei einer Seite „Scheiben: …“. Jede Scheibe ist ein Chip, die Höhe ist nach Gewicht gestaffelt (CSS, keine Grafik). Darunter „Stange 20 kg · beide Seiten“ und der Primärknopf **„Übernehmen“**, falls das Ziel ≠ Eingabe ist.
- **Nicht exakt:** „63 kg geht mit deinen Scheiben nicht genau.“ Dazu zwei Knöpfe **„62,5 kg übernehmen“** / **„65 kg übernehmen“**, jeweils mit „Je Seite …“ darunter.
- **Unter dem Leergewicht:** „Schon das Leergewicht wiegt 20 kg.“ Dazu „20 kg übernehmen“.
- „Übernehmen“ setzt `s.inputs[key].kg` und schließt das Sheet.
- Fußzeile: Link „Scheiben einstellen“ → `/einstellungen#studio` (nur außerhalb einer laufenden Einheit sinnvoll, daher nur Text): „Verfügbare Scheiben änderst du in den Einstellungen.“

### 8.4 Einstieg an der kg-Eingabe (C2)
Bei eingerichteter Übung steht direkt unter den Steppern ein Knopf über die volle Breite, ≥ 44 px, Klasse `platebtn`, Icon `disc`:
- exakt: **„Je Seite 20 + 1,25“**
- nicht exakt: **„62,5 kg nicht genau – Scheiben“**
- leer: **„Scheiben“**

Antippen öffnet das Sheet. Bei nicht eingerichteten Übungen erscheint nichts, damit die Karte ruhig bleibt.

### 8.5 Einstellungen (C3, Abschnitt „Im Studio“, Anker `id="studio"`)
- **„Verfügbare Scheiben“:** Chips zum An- und Abwählen aus `PLATE_CHOICES` (je ≥ 44 px, umbrechend). Mindestens eine bleibt aktiv; das letzte Abwählen ist gesperrt mit Hinweis.
- **„Scheiben-Übungen“:** Liste der eingerichteten Übungen („Beinpresse · Leergewicht 0 kg · beide Seiten“) mit „Entfernen“ (mit Rückgängig-Hinweis). Leerzustand: „Noch keine. Einrichten in der Einheit über ‚Letztes Mal‘ bei einer Übung.“

### 8.6 Tests
- **Unit `plates.test.js`:**
  - 62,5 bei Stange 20 und 2 Seiten → [20, 1,25].
  - 63 → unten 62,5 und oben 65.
  - 15 bei Stange 20 → above 20.
  - {15, 10} und 40 bei Stange 0 → je Seite 20 = 10 + 10.
  - Bei einer Seite: 30 bei Leergewicht 10 → [20].
  - Gleichstand → 25 + 5.
  - 0,25-Raster mit 1,25.
  - `validPlates` mit Müll, leerem `avail`, zu vielen Keys, `sides 3`.
  - `snapDown`.
  - Laufzeit: 300 kg je Seite < 20 ms.
- **E2E `studio.spec.js` (C2):**
  - Beinpresse → „Letztes Mal“ → „Mit Scheiben beladen“, Leergewicht 0. Ein PATCH `plates` geht an den Server.
  - Die Karte zeigt „Je Seite …“ für 60 kg.
  - Ziel 63 → „62,5 kg übernehmen“ → kg-Eingabe 62,5.
  - Offline eingerichtet → online nachgereicht.
- **E2E (C3):** Einstellungen: 1,25 abwählen → Rechner bietet bei 62,5 „60 / 65“; Entfernen einer Scheiben-Übung → Knopf an der Karte weg.

---

## 9. Übersicht Dateien und Signaturen

| Datei | Neu/Änderung | Commit |
|---|---|---|
| `backend/pb_migrations/1796832000_set_log_types.js` | neu | C1 |
| `backend/pb_migrations/1796832100_user_plates.js` | neu | C1 |
| `backend/push/routines_test.go` | `has("set_logs", "seconds", "type", "failure")`, `has("users", …, "plates")`, `values("set_logs", "type") == ["warmup","drop"]` | C1 |
| `web/src/lib/sets.js` | neu (1.4) | C1 |
| `web/src/lib/sound.js` | neu (2.2) | C1 |
| `web/src/lib/budget.js` | neu (6.4) | C1 |
| `web/src/lib/plates.js` | neu (8.1) | C1 |
| `web/src/lib/routine.js` | `blockSeconds` | C1 |
| `web/src/lib/data.js` | `regressionHint`, `loadHint`, `warmupSets`, `progressionHint` nur Arbeitssätze, `loadLastValues`/`rememberLastValues` | C1 |
| `web/src/lib/records.js` | Filter `isWork`, `liveRecord`, `recordSetIndex` | C1 |
| `web/src/lib/summary.js` | `recordValue` | C1 |
| `web/src/lib/outbox.js` | Felder im Create, `newClientId` | C1 |
| `web/src/lib/edit.js` | Satzfelder, `backfillForm`, `buildBackfillEntry`, `validate(…, { backfill })` | C1 |
| `web/src/lib/stats.js` | Felder, `exerciseSeries`, CSV | C1 |
| `web/src/lib/metrics.js` | Zählen nur Arbeitssätze | C1 |
| `web/src/lib/exNotes.js` | `exerciseHistory` mit Feldern, `historyLine` | C1 |
| `web/src/lib/account.js` | `DEVICE_KEYS` + `tl-sound`, `tl-sound-warn` | C1 |
| `web/src/lib/live.svelte.js` | `startSession(…, { budget })` | C1 |
| `web/tests/helpers/mock-api.js` | Prüfung `set_logs`, `presetSessions` | C1 |
| `web/src/lib/RirPicker.svelte`, `WarmupRow.svelte`, `PlateSheet.svelte`, `BudgetSheet.svelte` | neu | C2 |
| `web/src/routes/einheit/+page.svelte` | Ton, RIR, Aufwärmen, Drop, Bestwert, Rückstufung, Scheiben, Budget-Anzeige, Lucide-Icons im Hinweis | C2 |
| `web/src/routes/+page.svelte` | „Wenig Zeit?“, `start(t, budget)`, `unlockAudio` | C2 |
| `web/src/lib/SetDetailSheet.svelte` | neu | C3 |
| `web/src/routes/einheiten/+page.svelte` | Knopf „Nachtragen“, Hinweis | C3 |
| `web/src/routes/einheiten/bearbeiten/+page.svelte` | Modus `new`, Satz-Sheet | C3 |
| `web/src/routes/einstellungen/+page.svelte` | Abschnitt „Im Studio“ | C3 |
| `web/src/lib/SessionSummary.svelte` | „Gekürzt auf …“ | C3 |
| Übungsverlauf (Sheet in der Einheit) | `historyLine` mit RIR/Drops/Aufwärmen | C3 |
| `CLAUDE.md`, `README.md` | Doku | C4 |

Keine neuen Abhängigkeiten. Go-Code ist nicht betroffen, nur der Schema-Test.

---

## 10. Commits

Jeder Commit für sich grün: `cd backend && go vet ./... && go test ./...`, `cd web && npm run test:unit && npm run build && npm run test:e2e -- --trace off`. Branch `claude/dreamy-brown-9juy5t`, PR gegen `main`.

**C1 – „Paket 2: Datenmodell und Logik (Satztypen, RIR, Rückstufung, Zeitbudget, Scheiben, Ton)“**
- Migrationen `1796832000_set_log_types.js` und `1796832100_user_plates.js`, Go-Schema-Test.
- Neu: `sets.js`, `sound.js`, `budget.js`, `plates.js`.
- Änderungen: `routine.js` (`blockSeconds`), `data.js`, `records.js`, `summary.js`, `outbox.js`, `edit.js`, `stats.js` (inkl. CSV), `metrics.js`, `exNotes.js`, `account.js`, `live.svelte.js`.
- `mock-api.js` (Prüfung und `presetSessions`).
- Unit-Tests: `sets`, `sound`, `budget`, `plates`, `data`, `records`, `summary`, `outbox`, `edit`, `stats`, `metrics`, `account`, `routine`.
- Die Oberfläche bleibt unverändert. Bestehende E2E laufen, weil alle neuen Felder optional sind und der CSV-Kopf nur hinten wächst. Bestehende CSV-Tests werden angepasst.

**C2 – „Einheit: Ton, RIR, Aufwärm- und Drop-Sätze, Bestwert live, Rückstufung, Scheibenrechner, Zeitbudget“**
- `RirPicker`, `WarmupRow`, `PlateSheet`, `BudgetSheet`.
- Die Einheit-Seite mit allen Einheit-Teilen aus 2.3, 3.3, 4.3, 5.1–5.6 und 8.2–8.4, dazu die Budget-Anzeige in Übersicht und Abschluss und `budget` in `saveSummary`.
- Startseite: „Wenig Zeit?“.
- E2E: `studio.spec.js` (neu), `kompatibel.spec.js` (Outbox/`tl-live` ohne neue Felder), `ui.spec.js` (360/390 px).

**C3 – „Nachtragen, Bearbeiten mit Satztypen und RIR, Einstellungen Ton/Scheiben, Übungsverlauf, Zusammenfassung“**
- `SetDetailSheet`, `/einheiten` „Nachtragen“, `bearbeiten` Modus `new` und Satz-Sheet.
- Einstellungen „Im Studio“ (Ton, Vorwarnung, Scheiben).
- Übungsverlauf mit `historyLine`, `SessionSummary` „Gekürzt auf …“.
- E2E: `nachtragen.spec.js` (neu), `edit.spec.js`, Einstellungen (Ton/Scheiben), `ui.spec.js`.

**C4 – „Doku: Paket 2 in CLAUDE.md und README, CLAUDE.md gegen den Code geprüft“**
- Änderungen laut Abschnitt 11.
- **Vollprüfung:** jede Zeile in Struktur, Datenmodell, Regeln, Fachliches und Deployment gegen den Code abgleichen. Dazu gehören:
  - die Dateiliste mit `ls web/src/lib`
  - Signaturen und Konstanten mit `grep`
  - Migrationsnamen
  - Smoke-Test-Zahlen in `image.yml`
  - `DEVICE_KEYS`
  - Testlisten

  Abweichungen werden im selben Commit korrigiert und im PR aufgeführt. Kein Code in diesem Commit.

---

## 11. Doku (CLAUDE.md-Stellen, C4)

**Struktur (Liste unter „Struktur“), ergänzen bzw. ändern:**
- Neu `web/src/lib/sets.js`: Satztypen (`isWork`, `isWarmup`, `isDrop`, `countsAsSet`, `countsToVolume`, `normalizeSet`), RIR ↔ `rpe` (`rirToRpe`, `rpeToRir`, `rirLabel`, `effortText`).
- Neu `web/src/lib/sound.js`: Ton bei Pausen- und Timer-Ende (Web Audio, `unlockAudio` bei jedem Tipp in der Einheit, `beep('end'|'warn')`, `warnDue`, Gerätedaten `tl-sound`/`tl-sound-warn`, Test-Hook `window.__tlSound`).
- Neu `web/src/lib/budget.js`: Zeitbudget (`cutPlan` mit fester Reihenfolge, `planSeconds`, `changeText`).
- Neu `web/src/lib/plates.js`: Scheibenrechner, `users.plates` über userField, `loadFor` (DP, wenigste Scheiben), `snapDown`.
- Neu `RirPicker.svelte`, `WarmupRow.svelte`, `PlateSheet.svelte`, `BudgetSheet.svelte`, `SetDetailSheet.svelte`.
- `data.js`: + `regressionHint`, `loadHint`, `warmupSets`. Vorwerte und `progressionHint` nur aus Arbeitssätzen.
- `records.js`: nur Arbeitssätze, + `liveRecord`, `recordSetIndex`.
- `outbox.js`: lädt `rpe`, `type` und `failure` je Satz hoch, `newClientId`.
- `edit.js`: + Satzfelder `type/failure/rpe`, `backfillForm`, `buildBackfillEntry`, `validate(…, { backfill })`.
- `stats.js`: Felder je Satz, `exerciseSeries` nur Arbeitssätze (Volumen mit Drop), CSV + `Satzart`, `RIR`, `Versagen`.
- `metrics.js`: Sätze x/y nur Arbeitssätze.
- `exNotes.js`: + `historyLine`.
- `routine.js`: + `blockSeconds`.
- `account.js`: Gerätedaten um die Ton-Schalter ergänzen.
- `live.svelte.js`: `startSession(…, { budget })`, `s.warm`, `drops` je Satz, `plan.budget`.
- `routes/+page.svelte`: „Wenig Zeit?“ (Heute-Karte und Routinenliste).
- `routes/einheit/`: RIR-Zeile, Aufwärm-Vorschlag, Drop-Satz, Bestwert live, Rückstufung, Scheiben, Ton.
- `routes/einheiten/`: + „Nachtragen“ (`bearbeiten?neu`).
- `routes/einstellungen/`: + „Im Studio“ (Ton, Vorwarnung, Scheiben).
- `tests/unit` und `tests/e2e`: Listen ergänzen (`sets`, `sound`, `budget`, `plates`; `studio.spec.js`, `nachtragen.spec.js`). `mock-api` prüft `set_logs` und hat `presetSessions`.

**Datenmodell:**
- `set_logs`: + `type` (`''` Arbeitssatz | `warmup` | `drop`), + `failure` (Bool). `rpe` = Reserve je Satz als `10 − RIR` (4+ → 6, 0 = keine Angabe). `set_no` fortlaufend über alle Sätze der Übung (Aufwärmen zuerst, Drop direkt nach seinem Arbeitssatz).
- `users`: + `plates` JSON `{ avail: [kg], ex: { übungs-key: { base, sides 1|2 } } }`.

**Regeln → „Alte Clients mitdenken“:** + „`set_logs.type`/`failure` nur additiv, `set_no` fortlaufend inkl. Aufwärm- und Drop-Sätzen (alte Clients sortieren danach und zählen sie als normale Sätze).“

**Fachliches – neue bzw. geänderte Punkte:**
- Ton: Regeln aus 2.1, nur im Vordergrund, Schalter Gerät.
- Steigerungsvorschlag-Absatz ergänzen um die Rückstufung (3.1), inklusive „Eigengewicht/Zeit ohne Rückstufung“ und „Steigerung geht vor“.
- Bestwert live (4.1).
- Anstrengung je Satz (RIR, 5.1); Abgrenzung zur Session-RPE im Absatz „Kennzahlen“: „Je Satz RIR, je Einheit Session-RPE; Trainingslast nur aus Session-RPE.“
- Satztypen und Aufwärm-Vorschlag (5.2, 5.4, 5.5), Werte als allgemeines Trainingswissen, nicht fachlich geprüft (Aufwärmen 50 % × 10 / 75 % × 5 ab 20 kg, Drop −20 %, Untergrenzen Aufwärmen/Cool-down 5 min, Zone 2 15 min).
- Zeitbudget (6.1–6.5) mit der Reihenfolge in Kurzform.
- Nachtragen (7.1–7.2).
- Scheibenrechner (8).
- Punkt „Kennzahlen“: „Listen zeigen Sätze erledigt/geplant (nur Arbeitssätze)“.
- Punkt „Nach dem Speichern“: „Zusammenfassung zeigt ‚Gekürzt auf X min‘“.
- Punkt „Einheiten bearbeiten“: + Satzart, Versagen, RIR je Satz über das Satz-Sheet.

**Deployment:** unverändert (Smoke-Test-Zahlen bleiben, weil keine neuen Übungen oder Vorlagen dazukommen). In C4 gegen `image.yml` prüfen.

**README:**
- „Stand“: neuer Haken „Im Studio: Ton bei Pausen-/Timer-Ende, Rückstufungshinweis, Bestwert live, RIR je Satz, Aufwärm- und Drop-Sätze, Zeitbudget beim Start, Einheit nachtragen, Scheibenrechner“.
- „Offline-Verhalten“: „Nachgetragene Einheiten gehen wie gespeicherte über die Outbox“.
- „Datenmodell“-Kurzfassung um `set_logs.type/failure`, `users.plates` ergänzen.

---

## 12. Abnahme am Gerät (nach dem Merge, nicht automatisierbar)
- **iPhone-App (TestFlight):**
  - Ton im Vordergrund mit Musik in Kopfhörern: Musik läuft weiter, der Stummschalter stellt den Ton ab.
  - Kommt die lokale Pausen-Mitteilung im Vordergrund **mit** Systemton, klingt es doppelt. Dann wird in einem Folge-PR die Mitteilung für `rest`/`timer` im Vordergrund ohne Ton dargestellt. Nicht in diesem Paket, weil am Simulator nicht prüfbar.
- **Web-App (iOS ab 16.4, installiert):** Der Ton kommt nach dem ersten Tipp in der Einheit, auch nach Bildschirmsperre und Rückkehr (ein Tipp entsperrt erneut).
- **Scheiben:** Werte an der echten Beinpresse und Langhantel nachrechnen.
- **Zeitbudget:** einmal echt mit 45 min trainieren und die Schätzung gegen die tatsächliche Dauer prüfen. Weicht sie stark ab, die 45 s je Satz in `blockSeconds` in einem eigenen PR anpassen, nicht hier.
