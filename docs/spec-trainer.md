# Paket „Trainer“ – verbindliche Umsetzungsspezifikation

> Anonymisierte Fassung für das Repository. Planungsstand vor der Umsetzung – maßgeblich ist der Code; Abweichungen stehen im jeweiligen Pull Request.

## Kurzfassung

- Ein Pull Request mit sieben Commits (Abschnitt „Commits“), geplant auf `main` + Paket 2 (`dc57e9a`, `a871afe`, `be4fdee`, `ff05dd4`).
- **Sätze je Muskelgruppe:** Hauptmuskel 1, Nebenmuskel 0,5 (G); nur Arbeitssätze (`isWork`). Das Soll kommt aus Wochenplan und Routinen (Phase über `phaseAt`), das Ist aus Server und Outbox. Ø über die 4 abgeschlossenen Wochen.
- **Datenbasis:** `exercises.pattern/primary/stress` per Migration für alle 38 Übungen, 7 neue Übungen. `users.coach` und `users.tips` sind eigene JSON-Felder. Neue Seite „Trainingsprofil“ in den Einstellungen.
- **Schulter:** Ohne Entscheidung im Profil wirkt nur die bisherige Meiden-Regel, wie heute. „Schulter, operiert“ erscheint als Vorschlagskarte und wird erst mit „Übernehmen“ gespeichert. Latzug/Arm über 90° ist nur ein Hinweis („mit dem Behandlungsteam klären“).
- **Plan-Check:** neutrale Hinweise ohne Ampel. Rumpf zählt nur mit einer Rumpf-Übung, der Schwerpunkt je Hauptmuskel, „über 20“ je Muskel. „Zum Soll zählen“ läuft über `changePlan` mit Rückgängig.
- **Tipps:** 12 Regeln, nur geprüfte Quellen, Mindestdaten und Cooldown. Höchstens 1 Tipp je Fläche, in der Einheit 1 Zeile je Einheit. Nie in Push, CSV oder Health.
- **Planvorschlag:** regelbasiert, nichts passiert automatisch. 2 Krafttage mit 60 min ergeben genau Tag A/B aus Bericht 6. Gekürzt wird in der Reihenfolge von Paket 2 (`cutPlan` mit Optionen). Mittwoch-Ausdauer kommt als Vorschlag zum Soll. „Übernehmen“ ersetzt alle bisherigen Kraft- und Ausdauertage und lässt sich rückgängig machen.
- **Steigerung:** Erreichen alle Arbeitssätze die obere Grenze + 1, schlägt die App +2–10 % vor, auf den kleinsten erreichbaren Schritt (Scheiben bzw. `users.load_steps`) [2]. Ist der Schritt größer als 10 %, kommen erst die Wdh (F).
- **Datenschutz** nach Bericht 7.6, durch Tests gesichert. Das Trainingsprofil ist löschbar, ohne dass die alte Regel zurückkommt.
- Überarbeitet nach der Mängelliste: alle 37 Punkte übernommen, bei Punkt 6 und 11 je ein Teil begründet abgelehnt (Abschnitt 11).

## Commits

Ein Pull Request, Branch `claude/<neu>` von `main` nach dem Merge von Paket 2. Sieben Commits in dieser Reihenfolge (verbindlich laut Entscheidung). Jeder ist für sich grün: `cd backend && go vet ./... && go test ./...`, `cd web && npm run test:unit && npm run build && npm run test:e2e -- --trace off`.

| # | Commit | Kern |
|---|---|---|
| 1 | Sätze je Muskelgruppe | `volume.js` (Soll aus Routinen/Wochenplan, Ist aus Arbeitssätzen, Haupt-/Nebenmuskel), Auswertung „Sätze je Gruppe“ |
| 2 | Datenbasis | Migrationen `exercises.pattern/primary/stress` samt Befüllung, 7 neue Übungen, `users.coach`, `users.tips`; `coach.js`; Einstellungen „Trainingsprofil“; ExerciseForm mit Hauptmuskel und Muster |
| 3 | Plan-Check | `plancheck.js`, Karte auf /plan, Kopfzeile „Sätze je Gruppe“ im Routineneditor, Soll/Ist in der Auswertung, neutrale Hinweise |
| 4 | Tipps | `tips.js`, `sources.js`, Anzeigeorte, Anti-Spam, Einstellungen, „Warum?“-Sheet, nie Push |
| 5 | Planvorschlag | `suggest.js`, Vorschau-Sheet auf /plan, Ergebnis als neue Routinen, Wochenplan per „Übernehmen“ mit Rückgängig |
| 6 | Steigerung prozentual | `progressionHint` nach [2], Gewichtsschritte (`users.load_steps`, Scheiben aus Paket 2) |
| 7 | Doku | CLAUDE.md, README |

## Grundlage

Grundlage: `main` + Paket 2 (`dc57e9a`, `a871afe`, `be4fdee`, `ff05dd4`; Spezifikation `spec2.md`), Bericht `trainer-bericht.md` (Stand 3. 12. 2026). Freigabe des Nutzers: „bau es, wie du es empfiehlst“ – alles aus Abschnitt 7 des Berichts plus die Empfehlungen aus 5/6. Diese Spezifikation ist verbindlich; Abweichungen nur mit Begründung im PR.

**Kennzeichnung:** `[n]` = Quelle n aus Abschnitt 9 des Berichts (nur geprüfte). **(G)** = Gestaltungsentscheidung, **(F)** = Faustregel – beides ohne Beleg und im Code-Kommentar genauso markiert. Die unbelegten Quellen [22], [23], [60] und die Split-Aussage aus [2] (S-C11) werden **nirgends** als Beleg verwendet.

**Am Code bestätigt, mit Folgen:**
- `saveExercise` speichert `muscles` in der Reihenfolge von `MUSCLE_KEYS` (`exerciseFromForm`). Der erste Eintrag ist deshalb bei eigenen Übungen nicht der Hauptmuskel → eigenes Feld `primary` (Bericht 7.2).
- `profile.js:saveProfile` schreibt eine feste Schlüsselliste; ein alter Client würde neue Profilschlüssel löschen → Trainingsprofil in eigenem Feld `users.coach` (Bericht 7.1).
- `plates.js:validPlates` normalisiert `ex[key]` auf `{ base, sides }`; ein Paket-2-Client würde zusätzliche Schlüssel dort beim nächsten Schreiben verlieren → Gewichtsschritte in eigenem Feld `users.load_steps` (Commit 6), nicht in `plates`.
- Die in der Aufgabe genannte Startvorlage „Ganzkörper A/B“ ist in Paket 2 (`spec2.md`, Commits bis `ff05dd4`; `routine.js:starterOptions` geprüft) **nicht** enthalten. Regel (verbindlich, 5.9): Kommt sie bis zum Merge doch als Client-Konstante, wird sie in Commit 5 entfernt und durch `starterAB()` aus `suggest.js` ersetzt. Gibt es sie nicht, fügt Commit 5 den Startpunkt über `starterAB()` hinzu. In beiden Fällen gibt es genau eine Quelle für die A/B-Tage.
- `buildEntries` liefert Sätze mit `type`, `rpe`, `failure` (Paket 2). Satzzählung nutzt `isWork` aus `sets.js` (Aufwärm- und Drop-Sätze zählen nicht als eigener Satz, wie `countsAsSet`).
- Check-Blöcke (Schulter-Vorbereitung) erzeugen in der Einheit keine `set_logs` (Häkchen → `prep_done`). Soll und Ist zählen deshalb nur `sets`-Blöcke bzw. erfasste Arbeitssätze.
- `users` ist die Auth-Collection von PocketBase (Standardregeln `id = @request.auth.id` für list/view/update). Commit 2 sichert das mit einem Go-Test, bevor Gesundheitsdaten dort landen (Bericht 7.6).
- `+layout.svelte` importiert `$lib/profile`, `$lib/body`, `$lib/exNotes` nur, damit sie sich für `syncUserFields`/`pendingUserFields` registrieren. Jedes neue `userField` braucht denselben Seiteneffekt-Import (2.6, 6.2), sonst bleiben offline Geänderte liegen und das Abmelden übersieht sie.
- Der Schulterwert der Einheit startet bei 0 (`live.svelte.js`: `fin.shoulder: 0`). Jede Einheit hat damit einen Wert; 0 heißt nicht „keine Angabe“ (4.4).
- Ein übernommener Rückstufungshinweis wird nirgends gespeichert (`einheit/+page.svelte:hintTaken` vergleicht nur die Eingaben). Tipps rechnen ihn deshalb rein nach (4.5).
- `budget.js:cutPlan` (Paket 2) kürzt in der Reihenfolge weglassbare Blöcke → Aufwärmen → Cool-down → Dehnen → Sätze (−1 je Supersatz, mind. 1) → Zone 2 (mind. 15 min) → weglassbare Vorbereitung. Der Planvorschlag nutzt dieselbe Funktion (5.4 Schritt 6).
- `data.js:warmupSets` rundet ohne Scheiben fest auf 2,5 kg; der kg-Stepper der Einheit nutzt fest `STEP.kg = 2.5` (Commit 6 ändert beides).
- In `@lucide/svelte` 1.74.0 sind `shield-alert` und `shield-question` nur Aliase ohne `.svelte`-Datei; verwendet werden `shield-exclamation-point` und `shield-question-mark` (Dateien vorhanden, geprüft).
- Es gibt kein Token `--warning` in `app.css`. Hinweise sind neutral (`--mute`, `--primary`); nur eine Übung mit einer Belastung, die der Nutzer selbst unter „Meiden“ eingetragen hat, bekommt das Icon in `--destructive` (seine Regel, keine Bewertung durch die App).

---

## 0. Begriffe und gemeinsame Regeln

- **Gewichtete Sätze (G, Bericht 7.4):** Ein Arbeitssatz zählt für den Hauptmuskel (`primary`) **1**, für jeden weiteren Muskel aus `muscles` **0,5**. Angezeigt mit Dezimalkomma, eine Stelle („4,5“).
- **Hauptmuskel:** `primaryOf(ex) = ex.primary`, wenn es in `ex.muscles` steht, sonst `ex.muscles[0]`, sonst `''`. `ganzkoerper` zählt nie.
- **Gruppen:** Gezählt wird je Muskel (`MUSCLES` ohne `ganzkoerper`, 14 Zeilen). Für Anzeigen und Prüfungen wird zu den Filtergruppen aus `MUSCLE_GROUPS` (ohne `ganzkoerper`) zusammengefasst: Brust, Rücken, Schultern, Arme, Beine & Gesäß, Rumpf. **Eine Übung zählt je Gruppe höchstens einmal**: 1 × Sätze, wenn ihr Hauptmuskel in der Gruppe liegt, sonst 0,5 × Sätze, wenn ein Nebenmuskel darin liegt (verhindert Doppelzählung von `ruecken_unten`, das in Rücken und Rumpf steht).
- **Große Gruppen (G):** Brust, Rücken, Beine & Gesäß, Rumpf, Schultern. Grundlage ist die Formulierung „all major muscle groups“ [6][1] bzw. „each of the major muscle groups“ [3]; die Liste selbst ist eine Setzung.
- **Trainingstag einer Gruppe:** ein Tag, an dem die Gruppe mindestens **1** gewichteten Satz bekommt (G). **Ausnahme Rumpf (G):** Ein Tag zählt für Rumpf nur, wenn eine Übung mit Muster `rumpf` oder mit Hauptmuskel in der Gruppe Rumpf (`bauch`, `ruecken_unten`) dabei ist. Gutschriften über Nebenmuskeln (z. B. `ruecken_unten` der Hyperextension) machen keinen Rumpf-Tag – sonst bliebe die Hauptlücke aus Bericht 5.3 Nr. 1 („Rumpf vorne fehlt ganz“) unsichtbar.
- **Schwerpunkt-Einheiten (G, für „mindestens 10 Sätze“ [1]):** [1] meint Muskelgruppen im engeren Sinn, nicht die Filtergruppen. Je Filtergruppe gelten die Einheiten `FOCUS_UNITS`: Brust = {brust}; Rücken = {ruecken_lat, ruecken_oben} als eine Einheit (wie „Rücken (Lat + oberer)“ in Bericht 6); Schultern = {schultern}; Arme = {bizeps} und {trizeps} getrennt; Beine & Gesäß = {quadrizeps}, {gesaess}, {beinbeuger} getrennt; Rumpf = {bauch}. Der Schwerpunktwert einer Gruppe ist das **Minimum** über ihre Einheiten. Innerhalb einer Einheit zählt jede Übung höchstens einmal (1 × Sätze, wenn ihr Hauptmuskel darin liegt, sonst 0,5 ×).
- **„Über 20“ [1]** wird nur je Muskel (`COUNTED`) geprüft, nie je Filtergruppe („Beine & Gesäß“ fasst fünf Muskeln zusammen).
- **Soll** = aus Routinen und Wochenplan, wie `goalFromPlan`: nur Einträge, die nicht „Bonus“ sind; weglassbare Blöcke zählen mit; Format 1 über `fromLegacy(r, phaseKey, exercises)`. `phaseKey` übergeben die Aufrufer immer als `phaseAt(cachedPhaseLog(), now)` (wie `goal.js` und `plan/+page.svelte`), sonst weichen Soll-Sätze und `goal_log` bei Format 1 voneinander ab; die reinen Funktionen haben keine Vorgabe dafür. **Ist** = erfasste Arbeitssätze (`isWork`) aus `buildEntries` (Server-Cache + Outbox).
- **Neutral statt Ampel (G, Bericht 7.4):** keine Rot/Grün-Bewertung, keine Prozentbalken gegen Schwellen; Hinweise mit Lucide-Icon `info` bzw. `lightbulb`, Text und „Warum?“.
- **Texte deutsch**, Code-Namen englisch. Keine Text-Glyphen als Icons. Touch-Ziele ≥ 44 px, Eingaben 16 px, Layout bei 360 und 390 px ohne horizontalen Scroll.

---

## 1. Commit 1 – Sätze je Muskelgruppe

### 1.1 Datenmodell
Keine Migration. `volume.js` liest `ex.primary`, das es erst ab Commit 2 gibt; bis dahin gilt der Rückfall `muscles[0]` (für alle globalen Übungen identisch mit den Werten aus 2.2, außer `hy` – dort wechselt der Hauptmuskel in Commit 2 auf `gesaess`).

### 1.2 Datei `web/src/lib/volume.js` (neu, rein bis auf Importe)

```js
import { MUSCLES, MUSCLE_GROUPS } from './muscles.js';
import { isWork } from './sets.js';
import { fromLegacy, isRoutine } from './data.js';
import { routineFor, isOptional, WEEK_ORDER } from './schedule.js';
import { weekStart } from './stats.js';

export const PRIMARY_WEIGHT = 1;     // (G) Bericht 7.4
export const SECONDARY_WEIGHT = 0.5; // (G) Bericht 7.4
export const COUNTED = MUSCLES.map((m) => m.key).filter((k) => k !== 'ganzkoerper');
export const GROUPS = MUSCLE_GROUPS.filter((g) => g.key !== 'ganzkoerper');
export const MAJOR_GROUPS = ['brust', 'ruecken', 'beine', 'rumpf', 'schultern']; // (G), s. Abschnitt 0
export const FOCUS_UNITS = { // (G), s. Abschnitt 0
  brust: [['brust']], ruecken: [['ruecken_lat', 'ruecken_oben']], schultern: [['schultern']],
  arme: [['bizeps'], ['trizeps']], beine: [['quadrizeps'], ['gesaess'], ['beinbeuger']], rumpf: [['bauch']]
};

/** Hauptmuskel: ex.primary, wenn in muscles, sonst muscles[0]; ganzkoerper zählt nicht. */
export function primaryOf(ex)
/** { primary, secondary: [] } nur mit Keys aus COUNTED. */
export function musclesOf(ex)
/** Gewichtete Sätze einer Übung: { brust: 3, trizeps: 1.5, … }. */
export function creditByMuscle(ex, sets)
/** Je Gruppe höchstens einmal (Abschnitt 0): { brust: 3, arme: 1.5, … }. */
export function creditByGroup(ex, sets)

/**
 * Ein Tag (eine Routine, Format 1 oder 2, oder ein Formular über fromForm): nur sets-Blöcke.
 * → { muscles: { key: n }, groups: { key: n }, total (ungewichtete Sätze), items: [{ key, sets, primary, pattern }] }
 */
export function routineVolume(routine, exercises, { phaseKey })

/**
 * Woche aus dem Plan. includeBonus: Bonus-Einträge mitzählen (Plan-Check „Ausdauer“, Vorschau).
 * → { muscles: { key: { sets, days } }, groups: { key: { sets, days } }, focus: { group: { sets, unit } },
 *     total, kraftDays, days: [{ day, routine, volume }] }
 * groups.rumpf.days nach der Rumpf-Ausnahme (Abschnitt 0); focus = Minimum über FOCUS_UNITS, unit = die kleinste Einheit.
 */
export function planVolume(plan, list, exercises, { phaseKey, includeBonus = false })

/** Ist aus Einheiten (buildEntries) im Zeitraum [from, to): nur Arbeitssätze, gleiche Form wie planVolume (days = Tage mit Einheit). */
export function entriesVolume(entries, exercises, { from, to })

/**
 * Mittel über die abgeschlossenen Wochen vor der laufenden, höchstens `weeks`, frühestens ab der Woche der
 * ersten Einheit (Server + Outbox). → { weeks: n (0–4), muscles, groups, focus } (n = 0: keine Werte).
 */
export function avgVolume(entries, exercises, { now, weeks = 4 })

/**
 * Tabellenzeilen je Gruppe (GROUPS-Reihenfolge) mit Unterzeilen je Muskel:
 * [{ key, label, soll, ist, avg, sollDays, istDays, muscles: [{ key, label, soll, ist, avg }] }].
 * Zeilen ohne Soll, Ist und Ø fallen weg, außer MAJOR_GROUPS (zeigen 0).
 */
export function volumeRows({ soll, ist, avg })

/** „4,5“ bzw. „4“ (eine Nachkommastelle, Dezimalkomma). */
export const fmtSets = (n) => …
```

Regeln im Detail:
- `routineVolume`: `fromLegacy` für Format 1; Items aus Blöcken mit `type === 'sets'`; unbekannte Übung (Key nicht im Katalog) zählt in `total`, aber in keinen Muskel; `sets = Number(it.sets) || 0`.
- `planVolume`: je Plan-Eintrag `routineFor(e, list)`; Eintrag mit `isOptional(e)` nur bei `includeBonus`; nur Routinen mit `kind === 'kraft'` **oder** mit mindestens einem `sets`-Block (eine Ausdauer-Routine mit Übungen zählt mit). `days` je Gruppe/Muskel = Anzahl verschiedener Wochentage mit Gutschrift ≥ 1. Mehrere Einträge am selben Tag (Altdaten) zählen alle, aber als ein Tag. `kraftDays` = Tage mit mindestens einem Satz.
- `entriesVolume`: Einheiten mit `started` in `[from, to)`; je Satz `isWork(s)` (Aufwärmsätze und Drop-Sätze zählen nicht – Paket-2-Regel „Drop ist kein eigener Satz“); Übung über `key`; archivierte Übungen zählen weiter.
- `avgVolume`: Wochen über `weekStart` (Montag), wie `weekSummary`. Die laufende Woche zählt nie mit, Wochen vor der ersten Einheit auch nicht. `now` ist Pflicht (Tests und E2E unabhängig vom Wochentag).
- `days` je Gruppe Rumpf nach der Ausnahme aus Abschnitt 0; alle anderen Gruppen und Muskeln: Tage mit Gutschrift ≥ 1.

### 1.3 Auswertung, Tab „Woche“ (`routes/auswertung/+page.svelte`)
Neuer Abschnitt **nach** „Ausdauer-Minuten pro Woche“ und **vor** „Trainingslast pro Woche“ (nur wenn `entries.length`):

- Überschrift `<h3>` „Sätze je Muskelgruppe“, Unterzeile `.sub` „diese Woche“.
- Komponente `web/src/lib/VolumeTable.svelte` (neu): `props { rows, cols: ['ist', 'avg'] | ['soll', 'ist', 'avg'] | ['soll'] | ['cur', 'new'] , labels }`. Tabelle (`table`, `font-variant-numeric: tabular-nums`, 14 px), Spalten in Commit 1: **Gruppe | diese Woche | Ø 4 Wo.**; Commit 3 ergänzt **Soll** als erste Zahlenspalte. „Ø 4 Wo.“ = `avgVolume` (abgeschlossene Wochen); bei 1–3 abgeschlossenen Wochen heißt die Spalte „Ø {n} Wo.“, bei 0 zeigt sie „–“. Jede Gruppenzeile ist ein Knopf (≥ 44 px, `aria-expanded`) und klappt die Muskelzeilen auf (eingerückt, 13 px, `--mute`). Der Aufklapp-Zustand ist ein `$state`-Objekt `{ [groupKey]: true }` (kein `Set` in `$state`, das wäre nicht reaktiv). Bei 360 px: Spaltenbreiten `minmax(0,1fr) 64px 64px 64px` = 192 + Text; passt in 328 px.
- Darunter `<details class="info">` „Wie wird gezählt?“: „Gezählt werden erfasste Arbeitssätze. Der Hauptmuskel einer Übung bekommt einen ganzen Satz, jeder weitere beteiligte Muskel einen halben – das ist eine Setzung der App, keine Messung. Aufwärm- und Drop-Sätze zählen nicht. Muskelaufbau profitiert von etwa 10 oder mehr Sätzen je Muskelgruppe und Woche, über etwa 20 bringt es laut ACSM kaum mehr [ACSM 2026]. Für die Gesundheit reicht weniger: zwei Tage pro Woche mit allen großen Muskelgruppen [WHO 2020].“ (Quellenangaben als Kurzname, ohne Link; Links folgen mit `sources.js` in Commit 4.)
- Kein Soll, keine Hinweise in Commit 1.

### 1.4 Tests (Commit 1)
- **Unit `volume.test.js`:**
  - `primaryOf`: `primary` außerhalb von `muscles` → `muscles[0]`; `ganzkoerper` → `''`.
  - `creditByMuscle(br, 3)` = `{ brust: 3, trizeps: 1.5, schultern: 1.5 }`; `creditByGroup(hy, 2)` mit Commit-1-Daten: Rumpf 2 (Hauptmuskel `ruecken_unten`), Rücken 2, Beine & Gesäß 1 (nur einmal je Gruppe trotz zwei Nebenmuskeln).
  - `routineVolume` der migrierten Standardroutine Phase b (`presetRoutines`-Daten über `seed.js`): `total` 21 (7 Übungen × 3), Brust 3, Rücken-Gruppe mit Commit-1-Daten (Rückfall `muscles[0]`, bei `hy` also `ruecken_unten` = Rücken) lz 3 + ru 3 + hy 3 = **9**. Commit 2 ändert den Erwartungswert auf 7,5 (2.10).
  - `planVolume` Standardplan Phase b: `groups.rumpf.days` = 0 (keine Rumpf-Übung, auch nicht über `hy`); mit Unterarmstütz an einem Tag = 1.
  - `FOCUS_UNITS`: Arme mit 5 Bizeps- + 5 Trizeps-Sätzen → Schwerpunktwert 5 (nicht 10); Rücken lz 3 + ru 3 + rmb 3 + lzk 3 → 12 (Nebenmuskel `ruecken_lat` von ru/rmb nicht doppelt).
  - `planVolume` mit Mo/Fr Kraft, Mi Ausdauer (Bonus): `kraftDays` 2, Brust `{ sets: 6, days: 2 }`; mit `includeBonus` unverändert (Ausdauer-Routine ohne sets-Block).
  - Altdaten mit zwei Einträgen am Montag: ein Tag.
  - `entriesVolume`: Aufwärm- und Drop-Sätze zählen nicht; Outbox-Eintrag zählt; Einheit außerhalb des Zeitraums nicht.
  - `avgVolume` mit festem `now` (Mittwoch): Einheiten der laufenden Woche zählen nicht; erste Einheit vor 2 Wochen → `weeks` 2; keine abgeschlossene Woche → `weeks` 0. `volumeRows` blendet leere Nicht-Hauptgruppen aus, Hauptgruppen bleiben mit 0.
  - `fmtSets(4.5)` = „4,5“, `fmtSets(4)` = „4“.
- **E2E `auswertung.spec.js`:** Mit `presetSessions` (Einheit mit `started` = jetzt minus 5 min, also sicher in der laufenden Woche; Beinpresse 3 Sätze, davon 1 Aufwärmsatz, Brustpresse 2) zeigt „Sätze je Muskelgruppe“ Beine & Gesäß 2 (diese Woche), Aufklappen zeigt „Oberschenkel vorne 2“, „Gesäß 1“; Spalte Ø zeigt „–“. Keine Einheit mit festem Datum oder „vor n Tagen“, die je nach Wochentag in die Vorwoche fällt (vgl. Fix #20).
- **E2E `ui.spec.js`:** Auswertung bei 360/390 px mit aufgeklappter Gruppe ohne horizontalen Scroll.

---

## 2. Commit 2 – Datenbasis

### 2.1 Migration `backend/pb_migrations/1796918400_exercise_traits.js`

```js
// Bewegungsmuster, Hauptmuskel und Belastungsstellungen der Übungen (Grundlage für Plan-Check,
// Tipps und Planvorschlag). pattern: Muster (die Einteilung selbst hat keine Primärquelle, belegt ist
// nur das Minimum Bein/Zug/Druck, Iversen 2021); primary: Hauptmuskel (muscles wird sortiert gespeichert);
// stress: Belastungsstellungen (Tags, s. coach.js STRESS_TAGS). Werte allgemeines Trainingswissen,
// nicht fachlich geprüft. Alte Clients schicken die Felder beim Ändern nicht mit und lassen sie stehen.
const PATTERNS = ["knie","huefte","druck_h","druck_v","zug_h","zug_v","rumpf","arm","schulterpflege","bein_iso","cardio","dehnen"];
const MUSCLES = ["brust","ruecken_lat","ruecken_oben","ruecken_unten","schultern","rotatoren","bizeps","trizeps","bauch","gesaess","hueftbeuger","quadrizeps","beinbeuger","waden","ganzkoerper"];
const TRAITS = { /* key: [pattern, primary, stress] – Tabelle 2.2 */ };
migrate((app) => {
  const ex = app.findCollectionByNameOrId("exercises");
  ex.fields.add(new SelectField({ name: "pattern", maxSelect: 1, values: PATTERNS }));
  ex.fields.add(new SelectField({ name: "primary", maxSelect: 1, values: MUSCLES }));
  ex.fields.add(new JSONField({ name: "stress", maxSize: 500 }));
  app.save(ex);
  for (const [key, [pattern, primary, stress]] of Object.entries(TRAITS)) {
    let r; try { r = app.findFirstRecordByData("exercises", "key", key); } catch (_) { continue; }
    r.set("pattern", pattern); r.set("primary", primary); r.set("stress", stress); app.save(r);
  }
}, (app) => {
  const ex = app.findCollectionByNameOrId("exercises");
  for (const f of ["pattern", "primary", "stress"]) ex.fields.removeByName(f);
  app.save(ex);
});
```
- Nur globale Übungen (Key-Suche). Eigene Übungen bleiben leer; der Client leitet ab (2.7): `patternOf`, `primaryOf` und `stressOf` (Rückfall aus dem Namen, damit eine alte eigene Übung „Dips“ oder „Butterfly“ nicht durch `avoid_tag`, Picker und Vorschlag fällt).
- Die 7 Übungen aus 2.3 sind zum Zeitpunkt dieser Migration noch nicht da (die Katalog-Migration läuft danach) und setzen ihre Felder selbst.
- **Select statt Text** (wie `set_logs.type`): PocketBase lehnt Tippfehler ab. `primary` mit allen 15 Muskel-Keys; ein neuer Muskel-Key braucht später eine Migration (bewusst).
- **down:** entfernt die drei Felder; nichts sonst hängt daran.

### 2.2 Befüllung aller 31 vorhandenen Übungen (verbindlich)

| Key | Name | pattern | primary | stress | Begründung stress |
|---|---|---|---|---|---|
| warm | Crosstrainer, Rad oder Laufband, locker | cardio | ganzkoerper | – | |
| z2 | Rad, Crosstrainer oder Laufband mit Steigung | cardio | ganzkoerper | – | `impact` hängt an der Aktivität, nicht an der Übung (G) |
| ar | Kabel-Außenrotation | schulterpflege | rotatoren | – | Ellbogen am Körper, kein Abspreizen |
| pa | Pull-Aparts am Kabelzug | schulterpflege | ruecken_oben | – | |
| fp | Face Pulls am Kabel | schulterpflege | ruecken_oben | abd_er | Seil auf Stirnhöhe: Arm etwa schulterhoch und außenrotiert am Ende („High-Five“-nah) [45][46] |
| bp | Beinpresse | knie | quadrizeps | – | Bewegungsweite einstellbar |
| gs | Goblet-Squat mit Kurzhantel | knie | quadrizeps | deep_knee | |
| bst | Beinstrecker an der Maschine | bein_iso | quadrizeps | – | |
| lz | Latzug, enger neutraler Griff | zug_v | ruecken_lat | overhead | Arm über 90° (Bericht 6) [51] |
| lzk | Latzug am Kabelturm, V-Griff | zug_v | ruecken_lat | overhead | |
| kz | Unterstützte Klimmzüge, neutraler Griff | zug_v | ruecken_lat | overhead | |
| br | Brustpresse Maschine, neutraler Griff | druck_h | brust | – | neutral, Griffe vor der Körperlinie |
| bpk | Brustpresse am Kabelturm, stehend | druck_h | brust | – | Hände vor der Körperlinie |
| lse | Liegestütz erhöht, enge Hände | druck_h | brust | hand_support | |
| ru | Rudern am Kabel, neutral | zug_h | ruecken_oben | – | |
| rmb | Rudermaschine mit Brustpolster | zug_h | ruecken_oben | – | |
| kr | Einarmiges Kurzhantelrudern | zug_h | ruecken_oben | hand_support | Hand auf der Bank |
| bi | Bizeps-Curls am Kabel | arm | bizeps | – | |
| bim | Bizeps-Maschine | arm | bizeps | – | |
| kc | Kurzhantel-Curls | arm | bizeps | – | |
| tr | Trizeps-Pushdown am Kabel | arm | trizeps | – | |
| tpe | Trizeps-Pushdown einarmig | arm | trizeps | – | |
| trm | Trizeps-Maschine, sitzend | arm | trizeps | – | |
| hy | Hyperextension | huefte | gesaess | loaded_flexion | Rumpf beugt unten unter Körperlast [53] |
| rsm | Rückenstrecker-Maschine | rumpf | ruecken_unten | loaded_flexion | Rumpfstrecken, kein Hüftmuster (G) |
| bd | Bird-Dog am Boden | rumpf | bauch | hand_support | Vierfüßlerstand |
| plk | Unterarmstütz (Plank) | rumpf | bauch | hand_support | Stütz auf den Unterarmen |
| dh_hb | Hüftbeuger-Dehnung im Halbkniestand | dehnen | hueftbeuger | – | |
| dh_bb | Beinbeuger-Dehnung im Sitzen | dehnen | beinbeuger | – | |
| dh_wa | Wadendehnung an der Wand | dehnen | waden | – | |
| dh_ge | Gesäß-Dehnung in Rückenlage | dehnen | gesaess | – | |

Hinweis `hy`: `primary` ist **`gesaess`** (passt zum Muster `huefte`), nicht `muscles[0]` (`ruecken_unten`). Folge: Die Gruppenzahlen aus Commit 1 verschieben sich bei Routinen mit Hyperextension (Rücken und Rumpf je 0,5 × Sätze statt 1 ×). Der Unit-Test aus 1.4 wird in Commit 2 angepasst: Standardroutine Phase b, Gruppe Rücken **9 → 7,5** (lz 3 + ru 3 + hy 0,5 × 3), Rumpf 3 → 1,5, Beine & Gesäß 4,5 → 6 (bp 3 + hy 3; der Nebenmuskel `beinbeuger` zählt in derselben Gruppe nicht noch einmal). Rumpf-Tage bleiben 0 (Abschnitt 0).

### 2.3 Migration `backend/pb_migrations/1796918500_exercise_catalog_2.js` – 7 neue Übungen
Kopf-Kommentar: „Katalog-Lücken aus der Plan-Analyse: Beinbeuger, Waden, Hüftstreckung, einbeinig, Rumpf gegen Drehung, Rumpf vorne, oberer Rücken. Allgemeines Trainingswissen, nicht fachlich geprüft. Schulterschonend: kein Überkopf, keine Dips, keine tiefe Dehnung.“ Aufbau wie `1796745700_exercise_catalog.js` (`NEW`-Liste, `help` mit `alternativen: []`, `alternatives` als Keys). **Die Migration setzt `pattern`, `primary` und `stress` der 7 Übungen selbst** (Tabelle unten); die Traits-Migration 2.1 läuft vorher und kennt sie nicht. **down:** löschen, bei Sätzen daran nur `archived = true` (wie dort). Bestehende `alternatives` anderer Übungen bleiben unverändert (die Reihenfolge von „Gerät besetzt?“ ändert sich nicht still).

| Feld | `bbm` | `wh` | `gb` | `ssk` | `pp` | `db` | `rf` |
|---|---|---|---|---|---|---|---|
| name | Beinbeuger-Maschine, sitzend | Wadenheben an der Beinpresse | Hüftheben am Boden (Glute Bridge) | Split Squat mit Kurzhanteln | Pallof Press am Kabel | Dead Bug, Arme bleiben oben | Reverse Fly an der Maschine |
| kind | kraft | kraft | kraft | kraft | kraft | kraft | kraft |
| muscles | beinbeuger | waden | gesaess, beinbeuger | quadrizeps, gesaess | bauch | bauch | ruecken_oben, schultern |
| primary | beinbeuger | waden | gesaess | quadrizeps | bauch | bauch | ruecken_oben |
| pattern | bein_iso | bein_iso | huefte | knie | rumpf | rumpf | schulterpflege |
| stress | – | – | – | deep_knee | – | – | – |
| tracking | weight_reps | weight_reps | weight_reps | weight_reps | weight_reps | bodyweight | weight_reps |
| alternatives | hy, gb | – | hy, bbm | bp, gs | plk, bd | bd, plk | pa, fp |

Hinweis (`hint`) und Hilfe (`help`), wörtlich:

- **bbm** – hint „Drehachse auf Kniehöhe, langsam zurück“. geraet: „Beinbeuger-Maschine im Sitzen (Leg Curl), Polster über den Knöcheln und auf den Oberschenkeln. Gibt es nur die liegende Variante, geht auch diese.“ ausfuehrung: „Drehachse der Maschine auf Höhe des Kniegelenks einstellen, Fußpolster knapp über den Fersen.“ / „Oberschenkelpolster so einstellen, dass das Becken ruhig liegt.“ / „Unterschenkel nach unten-hinten beugen, kurz halten.“ / „Langsam zurück, Knie nicht ganz durchstrecken.“ schulter: „Griffe nur locker halten, Schultern bleiben unten.“ fehler: „Becken hebt ab“, „Mit Schwung beugen“, „Zu schnell zurück“.
- **wh** – hint „Nur die Fußballen auf der Plattform“. geraet: „Beinpresse; Fußballen auf die untere Kante der Plattform. Alternativ eine Wadenmaschine im Sitzen.“ ausfuehrung: „Fußballen hüftbreit auf die untere Plattformkante, Fersen frei.“ / „Knie gestreckt, aber nicht durchgedrückt.“ / „Plattform mit den Fußballen wegdrücken, oben kurz halten.“ / „Langsam zurück, bis die Fersen leicht unter die Kante sinken.“ schulter: „Kein Gewicht auf den Schultern, anders als an der stehenden Wadenmaschine.“ fehler: „Knie beugen und mitdrücken“, „Federn statt ruhig“, „Füße rutschen“.
- **gb** – hint „Ohne Zusatzgewicht 0 kg eintragen“. (Erfassung `weight_reps`, weil meist mit Scheibe; bei 0 kg nutzt der Steigerungsvorschlag ab Commit 6 den Eigengewicht-Zweig, 6.1. Bis Commit 6 gibt es bei 0 kg keinen Vorschlag, weil `progressionHint` `kg > 0` verlangt.) geraet: „Matte. Zusatzgewicht als Scheibe oder Kurzhantel auf der Hüfte; ohne Gewicht 0 kg eintragen.“ ausfuehrung: „Auf den Rücken legen, Füße hüftbreit aufstellen, Fersen nah am Gesäß.“ / „Gesäß anspannen und die Hüfte heben, bis Knie, Hüfte und Schultern eine Linie bilden.“ / „Oben 1 Sekunde halten.“ / „Langsam ablegen.“ schulter: „Arme seitlich am Boden; ein Gewicht mit den Händen nur festhalten, nicht drücken.“ fehler: „Hohlkreuz oben“, „Knie fallen nach innen“, „Bewegung aus dem unteren Rücken statt aus dem Gesäß“.
- **ssk** – hint „Gewicht einer Hantel eintragen“. geraet: „Zwei Kurzhanteln. Eingetragen wird das Gewicht einer Hantel, Wiederholungen je Bein.“ ausfuehrung: „Großer Schritt nach vorne, hintere Ferse angehoben, Hanteln neben dem Körper.“ / „Senkrecht nach unten gehen, bis das hintere Knie knapp über dem Boden ist.“ / „Über die ganze vordere Fußsohle hochdrücken.“ / „Alle Wiederholungen auf einer Seite, dann wechseln.“ schulter: „Hanteln hängen locker neben dem Körper, Schultern unten. Reicht die Griffkraft nicht, leichter wählen oder ohne Hanteln.“ fehler: „Vorderes Knie fällt nach innen“, „Oberkörper kippt nach vorne“, „Zu kurzer Schritt“.
- **pp** – hint „Seitlich zum Kabel, nicht mitdrehen“. geraet: „Kabelzug mit Einhandgriff auf Brusthöhe.“ ausfuehrung: „Seitlich zum Kabel stehen, Griff mit beiden Händen vor der Brust.“ / „Bauch anspannen, Griff gerade nach vorne drücken.“ / „2 Sekunden halten, ohne dass der Oberkörper zum Kabel dreht.“ / „Zurück zur Brust; alle Wiederholungen, dann Seite wechseln.“ schulter: „Arme bleiben auf Brusthöhe, leichtes Gewicht; nicht über Schulterhöhe drücken.“ fehler: „Oberkörper dreht zum Kabel“, „Hohlkreuz“, „Zu schwer“.
- **db** – hint „Nur die Beine bewegen“. geraet: „Matte. Eigengewicht, Wiederholungen je Seite.“ ausfuehrung: „Auf den Rücken legen, Arme senkrecht nach oben, Hüfte und Knie im rechten Winkel.“ / „Unteren Rücken sanft in die Matte drücken.“ / „Ein Bein langsam strecken und knapp über dem Boden halten.“ / „Zurück, Seite wechseln.“ schulter: „Die Arme zeigen senkrecht nach oben und bleiben dort; nicht über den Kopf absenken.“ fehler: „Rücken hebt von der Matte ab“, „Zu schnell“, „Luft anhalten“.
- **rf** – hint „Arme nur bis zur Körperlinie öffnen“. geraet: „Reverse-Fly- bzw. Butterfly-Maschine, mit der Brust zum Polster sitzen, Griffe knapp unter Schulterhöhe.“ ausfuehrung: „Sitz so einstellen, dass die Griffe knapp unter Schulterhöhe sind.“ / „Arme leicht gebeugt seitlich nach hinten führen.“ / „Schulterblätter zusammenführen, kurz halten.“ / „Langsam zurück.“ schulter: „Leichtes Gewicht. Nur bis zur Körperlinie öffnen, nicht dahinter; Griffe nicht auf oder über Schulterhöhe.“ fehler: „Schultern ziehen hoch“, „Mit Schwung“, „Zu weit nach hinten“. („Knapp unter Schulterhöhe“ ist eine vorsichtige Setzung (G): Griffe auf Schulterhöhe hießen 90° Abspreizen, und was erlaubt ist, entscheidet das Behandlungsteam.)
- **rf** hat `kind kraft` + `pattern schulterpflege`. Diese Kombination ist im Formular für eigene Übungen nicht wählbar (bei Kraft sind `schulterpflege`, `cardio`, `dehnen` ausgeblendet, 2.8) – bewusst: Für eigene Übungen folgt `schulterpflege` aus der Art „Mobilität“. Für globale Übungen setzt die Migration das Muster direkt; `patternOf` nimmt ein gesetztes Muster immer vor der Ableitung aus der Art.

Kein Name enthält „Dips“, „Nacken“, „Überkopf“ oder „Butterfly“ (Unit-Test über `shoulderWarning`). „Reverse Fly“ ist bewusst nicht „Butterfly“ genannt; die Hilfe nennt die Maschine nur als Gerät.

**CI und Tests:** `image.yml` Smoke-Test `test "$E" = 31` → `38` und Kommentar „31 Übungen (…)“ → „38 Übungen (12 im Standardplan + 14 Alternativen + Unterarmstütz, 4 Dehnungen + 7 aus dem Trainer-Paket)“; `routines_test.go` `len(global) != 31` → 38; `web/tests/unit/data.test.js` 31 → 38 und **`weight_reps` 21 → 27** (Zeile 35; neu `bbm`, `wh`, `gb`, `ssk`, `pp`, `rf`; `db` ist `bodyweight`); `web/tests/helpers/seed.js` `FILES` um `1796918400_exercise_traits.js` und `1796918500_exercise_catalog_2.js` ergänzen. **Prüfen und bei Bedarf anpassen:** `exercises.test.js` (Picker-Abschnitte, z. B. Zeile 86: Zahl der Kraftübungen wird aus dem Katalog gerechnet, bleibt; feste Key-Listen und A–Z-Reihenfolgen nicht) und alle E2E-Tests mit Picker- oder A–Z-Reihenfolge (`cardio-alt.spec.js` „Alle A–Z“, Picker in `plan*.spec.js`, `einheit*.spec.js`) gegen die 7 neuen Namen.

### 2.4 Migration `backend/pb_migrations/1796918600_user_coach_tips.js`
```js
// coach: Trainingsprofil (Erfahrung, Alltag, Tage/Zeit, Ziele, Schwerpunkt, Geräte, Einschränkungen,
//   Freigabe, Vorlieben). Gesundheitsdaten (Art. 9 DSGVO): nur der Besitzer liest das Konto, nie in
//   Push-Texten, CSV oder Apple Health. tips: Zustand der Tipps (an/aus, Kategorien, gesehen/ausgeblendet).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "coach", maxSize: 20000 }));
  users.fields.add(new JSONField({ name: "tips", maxSize: 20000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("coach");
  users.fields.removeByName("tips");
  app.save(users);
});
```
**Keine** Vorbelegung der Schulter-Einschränkung per Migration (Entscheidung 2.6.1).

**Go-Test `routines_test.go`:** `has("exercises", "muscles", "tracking", "archived", "pattern", "primary", "stress")`, `has("users", …, "coach", "tips")`; `values("exercises", "pattern")` = die 12 Muster; Stichproben `lz.pattern = zug_v`, `hy.primary = gesaess`, `fp.stress = ["abd_er"]`, `bbm` vorhanden mit `pattern bein_iso`. **Neu `TestUsersPrivate`** (Bericht 7.6: „Regel vor der Umsetzung prüfen“), aufgebaut wie `TestRoutineRules` ohne HTTP: zwei Nutzer A und B; für `users` je `ListRule`, `ViewRule` und `UpdateRule` über `testApp.CanAccessRecord(recA, &core.RequestInfo{Auth: …}, rule)`: Auth A → erlaubt, Auth B → verweigert, ohne Auth → verweigert. Update von A mit Body `{ coach: … }` als B → verweigert.

### 2.5 Verhalten alter Clients (Commit 2)
| Stelle | Folge | Bewertung |
|---|---|---|
| Alte Clients lesen Übungen | ignorieren `pattern/primary/stress` | ok |
| Eigene Übung im Paket-2-Client ändern | sendet `name, kind, muscles, tracking, hint, help`; die neuen Felder bleiben stehen | ok |
| … und entfernt dabei den Hauptmuskel aus `muscles` | `primaryOf` fällt auf `muscles[0]` zurück | ok |
| Alte Clients lesen/schreiben `users` | kennen `coach`/`tips` nicht und schicken sie nie | ok |
| Katalog-Cache `tl-catalog` eines älteren Stands | ohne die neuen Felder → Ableitung (2.7) bis zum nächsten `loadCatalog` | ok |

### 2.6 Trainingsprofil `users.coach` – Datei `web/src/lib/coach.js` (neu)

```js
// Schema (v1). Alle Felder optional; unbekannte Schlüssel bleiben unverändert erhalten (spätere Versionen).
{
  v: 1, updated: ISO,
  experience: 'none'|'lt6m'|'6m_2y'|'gt2y',
  activity: 'inaktiv'|'etwas'|'regelmaessig',
  work: 'sitzend'|'gemischt'|'stehend'|'koerperlich', sit_hours: 0–16 (ganzzahlig),
  days: { kraft: 1–6, ausdauer: 0–6 }, minutes: 30|45|60|75|90,
  equipment: 'studio'|'studio_klein'|'zuhause', missing: [exercise keys] (≤ 100),
  goals: [{ key: 'gesundheit'|'ausdauer'|'muskel'|'kraft'|'ruecken'|'gewicht', weight: 1–3 }] (je Key höchstens einmal),
  focus: [MUSCLE_GROUPS-Keys ohne ganzkoerper] (≤ 3, G: sonst kein Schwerpunkt),
  restrictions: [{ area, side: ''|'l'|'r'|'beide', kind: 'op'|'chronisch'|'akut', avoid: [stress], ask: [stress], note?: ≤ 200 Zeichen }] (≤ 10),
  medical_clearance: 'nein'|'ja'|'geklaert',
  prefs: { split: 'ganzkoerper'|'ober_unter'|'egal', supersets: bool, likes: [keys] (≤ 50), dislikes: [keys] (≤ 50) },
  plan_applied?: 'YYYY-MM-DD',  // gesetzt von „Übernehmen“ (Commit 5), für den Tipp „Plan prüfen“ und soll_missed
  cleared?: true                // Grabstein nach „Trainingsprofil löschen“ (nur mit v und restrictions: [])
}
```
Abweichung vom Bericht 7.1 (begründet): `restrictions[].ask` neu (Hinweis „mit dem Behandlungsteam klären“ statt Sperre, Entscheidung des Nutzers für Latzug/Arm über 90°); `side` darf leer sein (nicht bekannt); `plan_applied` und `cleared` neu.

**Bedeutung von `restrictions` (verbindlich):** Schlüssel fehlt = der Nutzer hat noch nicht entschieden → Rückfall (unten). Schlüssel vorhanden, auch `[]` = Entscheidung des Nutzers, gilt genau so. Speichern anderer Felder schreibt `restrictions` nicht, solange der Nutzer an den Einschränkungen nichts getan hat (`fromCoachForm` lässt den Schlüssel dann weg bzw. übernimmt den gespeicherten Wert).

```js
export const STRESS_TAGS = [ // { key, label, source }  – source: Quellennummern oder 'regel' (Regel des Nutzers) oder 'G'
  { key: 'abd_er', label: 'Arm seitlich angehoben und außenrotiert („High-Five“)', source: [45, 46] },
  { key: 'overhead', label: 'Arm über Schulterhöhe (über 90°), z. B. Latzug', source: [51] },
  { key: 'overhead_press', label: 'Drücken über Kopf', source: 'regel' },
  { key: 'behind_neck', label: 'Hinter dem Nacken (Drücken, Latzug)', source: [45] },
  { key: 'wide_press', label: 'Breiter Griff beim Drücken (über 1,5 × Schulterbreite)', source: [48] },
  { key: 'deep_chest_stretch', label: 'Tiefe Dehnung der Brust (z. B. Butterfly weit geöffnet)', source: 'regel' },
  { key: 'dips', label: 'Dips, Stütz am Barren', source: 'regel' },
  { key: 'loaded_flexion', label: 'Rumpfbeugen unter Last (Beleg nur bei Osteoporose)', source: [53] }, // [53] gilt nur im Osteoporose-Kontext (Bericht 7.2); wirkt nur über eine Rücken-Einschränkung (AREAS.ruecken.ask)
  { key: 'hand_support', label: 'Stütz auf Händen oder Unterarmen', source: 'G' },
  { key: 'axial_load', label: 'Last auf der Wirbelsäule (Hantel auf den Schultern)', source: 'G' },
  { key: 'deep_knee', label: 'Tiefe Kniebeugung unter Last', source: 'G' },
  { key: 'impact', label: 'Sprünge, Stoßbelastung', source: 'G' }
];
export const AREAS = [ // Vorschläge, welche Tags beim Anlegen vorgeschlagen werden (G)
  { key: 'schulter', label: 'Schulter', avoid: ['dips','behind_neck','deep_chest_stretch','wide_press','overhead_press'], ask: ['overhead','abd_er'] },
  { key: 'ellbogen', label: 'Ellbogen', avoid: [], ask: ['hand_support'] },
  { key: 'hand', label: 'Hand/Handgelenk', avoid: [], ask: ['hand_support'] },
  { key: 'ruecken', label: 'Rücken', avoid: [], ask: ['loaded_flexion','axial_load'] },
  { key: 'huefte', label: 'Hüfte', avoid: [], ask: ['deep_knee'] },
  { key: 'knie', label: 'Knie', avoid: [], ask: ['deep_knee','impact'] },
  { key: 'sprunggelenk', label: 'Sprunggelenk/Fuß', avoid: [], ask: ['impact'] },
  { key: 'sonstiges', label: 'Sonstiges', avoid: [], ask: [] }
];
/** Die bisher fest eingebaute Schulterregel der App als Einschränkung (Vorschlagskarte, 2.6.1). */
export const LEGACY_SHOULDER = { area: 'schulter', side: '', kind: 'op', avoid: ['dips','behind_neck','deep_chest_stretch','wide_press','overhead_press'], ask: ['overhead','abd_er'], note: '' };
/** Rückfall ohne Entscheidung: nur die Meiden-Tags (= heutiges Verhalten der App), keine Hinweise. */
export const LEGACY_AVOID = { area: 'schulter', side: '', kind: '', avoid: LEGACY_SHOULDER.avoid, ask: [], legacy: true };

export function validCoach(v)          // normalisiert bekannte Felder (Enums, Bereiche, Längen), lässt unbekannte Schlüssel unverändert
export const coach = userField('coach', {}, validCoach);
export const hasCoach = (c = coach.get()) => c.v === 1 && !c.cleared;
/** Hat der Nutzer über Einschränkungen entschieden? (Schlüssel vorhanden, auch [] oder Grabstein) */
export const restrictionsDecided = (c = coach.get()) => Array.isArray(c?.restrictions);
/** Wirksame Einschränkungen: entschiedene genau so; sonst nur [LEGACY_AVOID] (keine ask-Hinweise, keine Vorbereitung). */
export function restrictionsOf(c = coach.get())   // restrictionsDecided(c) ? c.restrictions : [LEGACY_AVOID]
/** Gespeicherte Schulter-Einschränkung (nicht der Rückfall): steuert ask-Hinweise und die Vorbereitung im Vorschlag. */
export const hasSavedArea = (area, c = coach.get()) => restrictionsDecided(c) && c.restrictions.some((r) => r.area === area);
export const avoidTags = (c) => new Set(restrictionsOf(c).flatMap((r) => r.avoid));
export const askTags = (c) => new Set(restrictionsOf(c).flatMap((r) => r.ask).filter((t) => !avoidTags(c).has(t)));
/** { avoid: [{ tag, area }], ask: [{ tag, area }] } für eine Übung; Tags über stressOf(ex) (inkl. Rückfall aus dem Namen). */
export function exerciseFlags(ex, c = coach.get())
/** Alter aus profile.birth_year (ganzzahlig) oder null. */
export const ageOf = (profile, now = new Date()) => …
/** Vorgabe Krafttage, wenn days.kraft fehlt: none/lt6m → 2 [2] (Einsteiger 2–3 Tage), 6m_2y → 3 (G), gt2y → 3 (G; [2] nennt
 *  für Erfahrene 4–5 Tage, die App bleibt bewusst darunter); nur Vorgabe, keine Sperre [1]; ohne Angabe 2. */
export function defaultKraftDays(c)
/** Kurzfassung für Einstellungen: „2 Krafttage · 60 min · Ganzkörper · 1 Einschränkung“ (leer: „Noch nicht ausgefüllt“). */
export function coachSummary(c)
export const saveCoach = (form) => coach.set({ ...fromCoachForm(form), v: 1, updated: new Date().toISOString() });
/** Löschen: ganzes Profil → Grabstein { v: 1, cleared: true, restrictions: [], updated } (keine weiteren Felder; der Rückfall
 *  kommt nicht zurück), nur Einschränkungen → restrictions: []. Lokal sofort, Server über userField. */
export function clearCoach() / clearRestrictions()
/** Vorschlagskarte „Schulter · operiert“ zeigen? Nur solange nicht entschieden (kein restrictions-Schlüssel, kein Grabstein). */
export const showLegacyCard = (c = coach.get()) => !restrictionsDecided(c);
export function toCoachForm(c) / fromCoachForm(form) / validateCoachForm(form) // Fehlertexte je Feld
```

**2.6.1 Entscheidung Schulter-Vorbelegung: Client, nicht Migration, als Vorschlag mit eigener Bestätigung.** Begründung: (1) Mehrbenutzerfähig – eine Migration schriebe Gesundheitsdaten in jedes Konto. (2) Gesundheitsdaten werden nur mit einer ausdrücklichen Handlung für genau diese Angabe gespeichert, nicht nebenbei mit „Speichern“ anderer Felder. (3) Bis zur Entscheidung verhält sich die App wie heute: `restrictionsOf` liefert `[LEGACY_AVOID]` – nur die Meiden-Tags, so wie heute `shoulderWarning` für alle Konten gilt. **Ohne Entscheidung keine** „Mit dem Behandlungsteam klären“-Hinweise (Plan-Check, Picker, Vorschlag) und **keine** Schulter-Vorbereitung aus einer Einschränkung im Vorschlag (5.4 Schritt 5) – das würde Gesundheitsdaten unterstellen, die nie angegeben wurden.

Darstellung: Solange `showLegacyCard()`, steht in der Karte „Einschränkungen“ des Trainingsprofils eine **Vorschlagskarte** (gestrichelter Rahmen, Badge „Vorschlag“): „Schulter · operiert – Meiden: Dips, Hinter dem Nacken, Tiefe Brustdehnung, Breites Drücken, Drücken über Kopf · Nur Hinweis: Arm über Schulterhöhe, Abspreizen mit Außenrotation“, Text „Aus den bisherigen Schulterregeln der App. Was erlaubt ist, entscheidet dein Behandlungsteam.“ Zwei Knöpfe (je ≥ 44 px): **„Übernehmen“** speichert sofort `coach.set({ ...coach.get(), v: 1, updated, restrictions: [LEGACY_SHOULDER] })` (danach bearbeitbar wie jede Einschränkung) und **„Nicht übernehmen“** speichert `restrictions: []` (danach gilt auch die Meiden-Regel nicht mehr über das Profil; der Namens-Hinweis `shoulderWarning` bleibt wie heute). Beides mit 5 s „Rückgängig“ (stellt den Zustand ohne Schlüssel wieder her). „Speichern“ unten auf der Seite berührt die Karte nicht. Code-Kommentare nennen nur „bisherige Schulterregel der App“ (keine Person, keine weitere Diagnose).

**Normalisierung (`validCoach`), verbindlich:** Enums außerhalb der Liste → Feld entfällt; Zahlen außerhalb des Bereichs → Feld entfällt; `missing/likes/dislikes` nur Strings ≤ 60 Zeichen, eindeutig, gekürzt auf die Höchstzahl; `restrictions[].avoid/ask` nur bekannte Tags, ein Tag nie in beiden (avoid gewinnt); `note` getrimmt, ≤ 200 Zeichen. Ergebnis ohne `v` bleibt ohne `v`.

**Konto:** `tl-coach` und `tl-tips` (Commit 6 dazu `tl-load_steps`) sind Kontodaten (nicht in `DEVICE_KEYS`) und werden beim Kontowechsel/Abmelden gelöscht (Bericht 7.6). Unit-Test in `account.test.js`.

**Abgleich:** `+layout.svelte` bekommt die Seiteneffekt-Importe `import '$lib/coach';` (Commit 2), `import '$lib/tips';` (Commit 3, mit dem Grundgerüst) und `import '$lib/loadsteps';` (Commit 6), damit `syncUserFields()` beim App-Start und bei „online“ offline Geändertes hochlädt und `pendingUserFields()` beim Abmelden es sieht. Gleiches für `$lib/plates`, falls Paket 2 es bis zum Merge nicht schon importiert. Test in `account.test.js`: offline geändertes `coach`/`tips`/`load_steps` → `pendingUserFields() > 0`.

**Reaktivität (Svelte 5):** `userField.get()` liest `localStorage` und ist nicht reaktiv. Seiten halten einen `$state`-Spiegel und aktualisieren ihn über `.on()` (wie `plates.on((v) => (plateCfg = v))` in den Einstellungen): `let coachV = $state(coach.get()); onMount(() => coach.on((v) => (coachV = v)));`, ebenso `tipsV`. Alle `$derived` lesen nur die Spiegel. Vor `coach.set`/`createRoutine` mit Formular- oder Vorschlagsdaten aus `$state` immer `$state.snapshot(...)`.

### 2.7 Katalog (`data.js:loadCatalog`) und Ableitungen (`exercises.js`)
- `loadCatalog` übernimmt `pattern: pattern || ''`, `primary: primary || ''`, `stress: Array.isArray(stress) ? stress : []`.
- `exercises.js` neu:
```js
export const PATTERNS = [ // Anzeige
  { key: 'knie', label: 'Knie (Beinpresse, Kniebeuge)' }, { key: 'huefte', label: 'Hüfte (Hüftstrecken)' },
  { key: 'druck_h', label: 'Drücken waagrecht' }, { key: 'druck_v', label: 'Drücken senkrecht' },
  { key: 'zug_h', label: 'Ziehen waagrecht' }, { key: 'zug_v', label: 'Ziehen senkrecht' },
  { key: 'rumpf', label: 'Rumpf' }, { key: 'arm', label: 'Arm isoliert' }, { key: 'bein_iso', label: 'Bein isoliert' },
  { key: 'schulterpflege', label: 'Schulterpflege' }, { key: 'cardio', label: 'Cardio' }, { key: 'dehnen', label: 'Dehnen' }
];
export const MULTI_JOINT = ['knie', 'huefte', 'druck_h', 'druck_v', 'zug_h', 'zug_v'];
/** Muster; gesetztes Muster zuerst; sonst leer bei Kraft, aus der Art: cardio → cardio, dehnen → dehnen, schulter → schulterpflege. */
export function patternOf(ex)
/** Belastungs-Tags: ex.stress ∪ Ableitung aus dem Namen über die vorhandene Regex SHOULDER (exercises.js):
 *  dips → 'dips', nacken → 'behind_neck', überkopf/ueberkopf → 'overhead_press', butterfly → 'deep_chest_stretch'. */
export function stressOf(ex)
```
- `emptyExerciseForm` / `exerciseToForm` / `exerciseFromForm` / `validateExercise` um `primary`, `pattern`, `stress` erweitern:
  - Formular `muscles` behält die **Auswahlreihenfolge**; `primary` Vorgabe = erste Auswahl; Speichern sortiert `muscles` weiter nach `MUSCLE_KEYS` (wie bisher), `primary` bleibt eigenes Feld.
  - `pattern`: Pflicht bei Art Kraft („Muster wählen“), bei Mobilität `schulterpflege`, Dehnen `dehnen`, Cardio `cardio` automatisch.
  - `stress`: nur bekannte Tags.
  - `primary` muss in `muscles` stehen (sonst Fehler „Hauptmuskel wählen“), nur bei Kraft mit ≥ 2 Muskeln sichtbar; bei genau einem ist er dieser.
- `shoulderWarning(name)` bleibt als Rückfall für den Namen. Neu `stressWarning(stress, c)`, Texte je Tag aus `STRESS_TAGS.label`, Bereich aus der Einschränkung (`AREAS.label`), die den Tag enthält: für `avoid` „Achtung: ‚{Tag-Label}‘ steht in deinem Trainingsprofil unter ‚Meiden‘ ({Bereich}).“, für `ask` „Hinweis: {Tag-Label} – mit deinem Behandlungsteam klären ({Bereich}).“ Beim Rückfall `LEGACY_AVOID` heißt der Bereich „Schulter“ (wie heute `SHOULDER_WARNING`).

### 2.8 `ExerciseForm.svelte`
Reihenfolge der Felder: Name · Art · Muskelgruppen · **Hauptmuskel** (nur Kraft, ab 2 Muskeln: Radio-Chips der gewählten Muskeln, Überschrift „Hauptmuskel“, Hilfe klein „zählt bei ‚Sätze je Gruppe‘ ganz, die anderen halb“) · **Muster** (nur Kraft: Radio-Chips aus `PATTERNS` ohne cardio/dehnen/schulterpflege, zweizeilig umbrechend, ≥ 44 px) · Erfassung · **Besondere Belastung (optional)** (Chips aus `STRESS_TAGS`, `aria-pressed`; Muster `druck_v` wählt `overhead_press` und `overhead` vor, abwählbar) · Hinweis · Ausführung. Warnungen aus `shoulderWarning` und `stressWarning` gemeinsam in der bestehenden `.warn`-Box (ohne Sperre).

`ExerciseInfo.svelte`: Meta-Zeile ergänzt um `Muster: Ziehen senkrecht`; Muskelgruppen „Latissimus (Haupt), Bizeps“; neuer Abschnitt „Belastung“ mit den Tag-Labels, nur wenn `stress` nicht leer.

### 2.9 Einstellungen – Trainingsprofil
**Einstellungen (`routes/einstellungen/+page.svelte`):** neuer Abschnitt direkt nach „Körperprofil“: `<h2 class="sec"><ClipboardList />Trainingsprofil</h2>`, Zeile wie „Routinen & Wochenplan“ (`a.btn.planlink`, ≥ 56 px): **„Trainingsprofil“** / klein `coachSummary` / Chevron → `/einstellungen/training`. Darunter `.mute`: „Für Plan-Check, Tipps und Planvorschlag. Bleibt an deinem Konto; Einschränkungen gehen nie in Mitteilungen, CSV oder Apple Health.“

**Neue Seite `web/src/routes/einstellungen/training/+page.svelte`** (ohne TabBar, Kopf mit `.back`-Rundknopf wie /plan, Titel „Trainingsprofil“). Alle Fragen optional, keine Pflichtfelder. Jede Karte hat unten ein `<details>` **„Warum fragen wir das?“** mit dem Text in Klammern:

1. **Erfahrung** – Radio-Karten: „Neu oder seit Jahren kein Krafttraining“ (none) · „Weniger als 6 Monate“ (lt6m) · „6 Monate bis 2 Jahre“ (6m_2y) · „Mehr als 2 Jahre“ (gt2y). (Warum: „Danach richtet sich die Vorgabe für die Zahl der Krafttage und ob die Reserve je Satz (RIR) schon zum Steuern taugt [2][13]. Es ist nur eine Vorgabe, viele Pläne funktionieren [1].“)
2. **Alltag** – Segment „Bewegung außerhalb des Trainings“: Wenig | Etwas | Regelmäßig. Segment „Arbeit“: Sitzend | Gemischt | Stehend | Körperlich. Bei „Sitzend“: Stepper „Stunden Sitzen pro Tag“ 0–16. (Warum: „Wer viel sitzt, soll Sitzphasen öfter unterbrechen; jede Bewegung statt Sitzen nützt [6][3].“)
3. **Tage und Zeit** – Stepper „Krafttage pro Woche“ 1–6 (Vorgabe `defaultKraftDays`), Stepper „Ausdauertage“ 0–6, Chips „Minuten je Krafttag“ 30 · 45 · 60 · 75 · 90. (Warum: „Bei wenig Zeit zählt der Wochenumfang mehr als die Häufigkeit [11].“)
4. **Ziele** – je Ziel (Gesundheit, Ausdauer, Muskelaufbau, Kraft, Rücken, Gewicht) ein Segment „– | wichtig | sehr wichtig | am wichtigsten“ (weight fehlt|1|2|3). (Warum: „Trainingsanpassungen entsprechen dem Reiz [1]; individuelle, angenehme Pläne werden eher durchgehalten [1][3].“)
5. **Schwerpunkt** – Chips aus den Gruppen (Brust, Rücken, Schultern, Arme, Beine & Gesäß, Rumpf), höchstens 3 (das vierte Antippen zeigt „Höchstens 3“). (Warum: „Für Muskelaufbau in einer Gruppe helfen etwa 10 Sätze pro Woche [1].“)
6. **Geräte** – Segment Studio | Kleines Studio | Zuhause. Knopf „Fehlende Geräte markieren (n)“ öffnet den `ExercisePicker` im Auswahlmodus (unten) mit Filter Kraft, Titel „Was fehlt in deinem Studio?“, Vorauswahl = `missing` → `missing`. Bei „Kleines Studio/Zuhause“ Hinweis: „Der Planvorschlag nutzt nur Übungen, die nicht als fehlend markiert sind.“
7. **Einschränkungen** – Liste der Einträge als Karten (z. B. „Knie · chronisch · links“, darunter „Nur Hinweis: Tiefe Kniebeugung, Sprünge“), je Karte „Bearbeiten“ und „Löschen“ (Löschen sofort mit 5 s Rückgängig über `UndoToast`). Knopf „Einschränkung hinzufügen“. Solange nicht entschieden: Vorschlagskarte mit „Übernehmen“/„Nicht übernehmen“ (2.6.1). Änderungen an Einschränkungen (Hinzufügen, Bearbeiten, Löschen, Vorschlagskarte) speichern **sofort** über `coach.set` (eigene Handlung je Gesundheitsangabe), nicht über „Speichern“. **Sheet `RestrictionSheet.svelte`** (BottomSheet, Titel „Einschränkung“): Bereich (Chips aus `AREAS`), Seite (Segment Links | Rechts | Beide | Unbekannt), Art (Segment Operiert | Chronisch | Akut), dann je Tag eine Zeile „Label“ mit Segment **„– | Hinweis | Meiden“** (drei Knöpfe je ≥ 44 px; bei 360 px Label über dem Segment). Die zum Bereich vorgeschlagenen Tags stehen oben und sind vorgewählt (`AREAS[area]`), „Weitere Belastungen“ klappt die übrigen auf. Notiz (optional, 200 Zeichen, Platzhalter „z. B. was das Behandlungsteam gesagt hat“). Knopf „Übernehmen“. (Warum: „Was erlaubt ist, entscheidet dein Behandlungsteam [51]. Die App meidet, was du einträgst, und weist auf den Rest nur hin.“)
8. **Gesundheit** – Frage „Gibt es gesundheitliche Gründe (z. B. Herz, Blutdruck, Stoffwechsel, Beschwerden in Ruhe oder bei Belastung), die vor intensivem Training ärztlich geklärt werden sollten?“ Segment Nein | Ja | Ja, ist geklärt. (Warum: „Diese drei Punkte – aktuelle Aktivität, Beschwerden oder bekannte Erkrankung, gewünschte Intensität – sind die Grundlage des ACSM-Screenings [4]; ausführlicher ist der PAR-Q+ [5].“)
9. **Vorlieben** – Segment Aufteilung „Ganzkörper | Ober-/Unterkörper | Egal“, Schalter „Supersätze“ (Vorgabe an), Knöpfe „Lieblingsübungen (n)“ und „Lieber nicht (n)“ (Picker im Auswahlmodus `select` mit Vorauswahl). (Warum: „Freude am Training fördert das Dranbleiben [3][17]; bei gleichem Umfang ist die Aufteilung Geschmackssache [8].“)
10. **Daten** – Textknöpfe „Einschränkungen löschen“ und „Trainingsprofil löschen“ (je `window.confirm`). Text: „Gelöscht wird am Konto und auf diesem Gerät. Die Vorschlagskarte kommt danach nicht wieder.“ (Grabstein, 2.6).

Fußleiste (sticky, Safe Area): Primärknopf **„Speichern“** (≥ 52 px) für die Karten 1–6 und 8–9. Speichern über `saveCoach($state.snapshot(form))` (lokal sofort, offline nachgereicht, Hinweis „Gespeichert“ bzw. „Gespeichert – wird hochgeladen, sobald Netz da ist“); `restrictions` nach 2.6 („Bedeutung von restrictions“). Verlassen mit ungespeicherten Änderungen: `window.confirm('Änderungen verwerfen?')`.

**`ExercisePicker`, neuer Modus `select`** (die vorhandene Mehrfachauswahl von `add` reicht nicht: sie setzt `selected = []` beim Öffnen zurück, kennt keine Vorauswahl und beschriftet den Knopf „n Übungen hinzufügen“). Neue Props `initial` (Key-Liste, Vorauswahl), `title` und `confirmLabel` (z. B. „Übernehmen ({n})“); im Modus `select` werden der Supersatz-Schalter und „Eigene Übung anlegen“ ausgeblendet, die Auswahl darf leer bestätigt werden (alle abgewählt). Rückgabe: Key-Liste. Modi `add`, `replace`, `swap` unverändert (Unit-/E2E-Tests dazu bleiben grün).

### 2.10 Tests (Commit 2)
- **Go:** 2.4.
- **Unit `migration.test.js`:** Traits-Migration über `fakeApp` auf `loadSeed`: alle 31 vorhandenen Keys haben `pattern` und `primary` (Tabelle 2.2 als Erwartung, ausgeschrieben); Katalog-2: 7 neue, je mit `pattern`, `primary`, `stress` laut Tabelle 2.3, `help.ausfuehrung` ≥ 3 Schritten, `help.schulter` nicht leer, `alternatives` nur bekannte Keys; down entfernt sie wieder. **Nach beiden Migrationen: alle 38 Übungen haben `pattern` und `primary`**, `primary ∈ muscles` für jede Übung außer `ganzkoerper`. **Schulter-Schutz:** keine globale Übung mit `pattern druck_v` und kein Tag `dips|behind_neck|wide_press|deep_chest_stretch|overhead_press`; `shoulderWarning(name)` ist für alle 38 Namen leer.
- **Unit `coach.test.js` (neu):** `validCoach` (Müll, Enums, Bereiche, unbekannte Schlüssel bleiben, Tag in avoid und ask → nur avoid, ≤ 10 Einschränkungen, Notiz 200); `restrictionsOf({})` = `[LEGACY_AVOID]` (ask leer), `restrictionsOf({ v: 1, experience: 'lt6m' })` = `[LEGACY_AVOID]` (Speichern anderer Felder entscheidet nichts), mit `restrictions: []` = `[]`, mit `[LEGACY_SHOULDER]` = diese; **`clearCoach()` → `{ v: 1, cleared: true, restrictions: [], updated }`, danach `restrictionsOf` = `[]`, `showLegacyCard` falsch, `hasCoach` falsch**; `exerciseFlags(lz)` ohne Entscheidung → kein ask, mit `[LEGACY_SHOULDER]` → ask overhead; `fromCoachForm` ohne berührte Einschränkungen schreibt keinen `restrictions`-Schlüssel; `defaultKraftDays`; `coachSummary`; Rundlauf `toCoachForm`/`fromCoachForm`; `clearRestrictions`.
- **Unit `exercises.test.js`:** `patternOf` Ableitung (gesetztes Muster vor Art); `stressOf`: eigene Übung „Dips am Barren“ ohne `stress` → `['dips']`, „Nackendrücken“ → `behind_neck`, „Überkopfdrücken“ → `overhead_press`, „Butterfly“ → `deep_chest_stretch`, gesetzte Tags bleiben; `exerciseFromForm` mit `primary/pattern/stress`; `validateExercise` „Muster wählen“, „Hauptmuskel wählen“; `stressWarning` für `fp` nennt „Arm seitlich angehoben und außenrotiert“, nicht „Arm über Schulterhöhe“.
- **Unit `account.test.js`:** `tl-coach`, `tl-tips` werden gelöscht; offline geändertes `coach` zählt in `pendingUserFields()`.
- **Unit `volume.test.js`:** `hy` jetzt Gesäß als Hauptmuskel; Standardroutine Phase b Rücken 9 → **7,5**, Rumpf 1,5, Beine & Gesäß 6.
- **E2E `coach.spec.js` (neu):** Einstellungen → „Trainingsprofil“ → Vorschlagskarte „Schulter · operiert“ sichtbar → Erfahrung „6 Monate bis 2 Jahre“, 2 Krafttage, 60 min, Schwerpunkt Rücken → „Speichern“ → `db.patches` enthält `coach` mit `v: 1` und **ohne** `restrictions`; Vorschlagskarte noch da. „Übernehmen“ → PATCH mit `restrictions[0].avoid` ⊇ `dips`, `ask` ⊇ `overhead`; Karte wird normale Einschränkung. Zweiter Lauf: „Nicht übernehmen“ → PATCH `restrictions: []`, Karte weg. Offline speichern → später hochgeladen. „Trainingsprofil löschen“ → PATCH `{ v: 1, cleared: true, restrictions: [] }`, Neuladen → keine Vorschlagskarte. Kontowechsel → `tl-coach` weg. Picker „Fehlende Geräte markieren“: Vorauswahl sichtbar, Knopf „Übernehmen (n)“, kein Supersatz-Schalter.
- **E2E `uebungen.spec.js`:** Eigene Übung „Seitheben am Kabel“ mit Muskeln Schultern + Trizeps, Hauptmuskel Schultern, Muster „Drücken senkrecht“ → Warnung „steht … unter ‚Meiden‘“ (vorgewähltes `overhead_press`), speichern → POST enthält `primary: 'schultern'`, `pattern: 'druck_v'`, `stress` mit `overhead_press`.
- **E2E `ui.spec.js`:** `/einstellungen/training` und `RestrictionSheet` bei 360/390 px (Touch-Ziele, kein horizontaler Scroll).

---

## 3. Commit 3 – Plan-Check

### 3.1 Datei `web/src/lib/plancheck.js` (neu, rein)

```js
/**
 * Prüft Wochenplan und Routinen. ctx: { plan, list, exercises, coach, profile, phaseKey, hidden: Set, now }
 * (phaseKey = phaseAt(cachedPhaseLog(), now); coach/hidden aus den $state-Spiegeln, 2.6)
 * → { items: [Item], volume: planVolume(...), cardio: { zone2, other, bonus, total } }
 * Item: { id, key (id + Daten, für Ausblenden), cat: 'regel'|'plan'|'info', icon, title, text, sources: [n]|'G'|'regel',
 *         data: {…} (für „Warum?“), action?: { kind: 'count_endurance', days: [0–6] } }
 */
export function planCheck(ctx)
/** Nur die Prüfungen, die für eine einzelne Routine Sinn haben (Editor). */
export function routineCheck(routineOrForm, ctx)
/** Cardio-Minuten des Plans: Zone 2 und übriges Cardio, getrennt nach Soll-Tagen und Bonus. */
export function planCardio(plan, list, { phaseKey, exercises })
export const ORDER = ['regel', 'plan', 'info']; // Sortierung, innerhalb nach Tabelle 3.2
```

### 3.2 Prüfungen (verbindlich, in dieser Reihenfolge)

| id | Kategorie, Icon | Auslöser | Titel / Text | Quelle |
|---|---|---|---|---|
| `avoid_tag` | regel, `shield-exclamation-point` (`--destructive`) | Eine Übung im Plan (alle Blöcke, auch Check) hat einen Tag aus `avoidTags` (Tags über `stressOf`) | „Meiden laut deinem Profil: {Übung}“ / „‚{Tag-Label}‘ steht unter ‚Meiden‘ ({Bereich}). Tauschen über ‚Gerät besetzt?‘ oder im Editor.“ Ein Item je Übung; Tag-Label aus `STRESS_TAGS`, Bereich aus der Einschränkung (`AREAS.label`, beim Rückfall „Schulter“). Beim Rückfall `LEGACY_AVOID` (Bestandskonto ohne Entscheidung) stattdessen „Meiden (bisherige Schulterregel): {Übung}“ / „‚{Tag-Label}‘ steht in der bisherigen Schulterregel unter ‚Meiden‘ – sie gilt, bis du im Trainingsprofil über den Vorschlag entscheidest. …“, weil im Profil nichts gespeichert ist. `data`: Routine(n), Tag, Bereich | eigene Angabe; dazu `STRESS_TAGS.source` des Tags |
| `ask_tag` | info, `shield-question-mark` | Übungen mit Tags aus `askTags` (nur bei entschiedenen Einschränkungen, 2.6.1) | **Ein Sammelhinweis** für alle betroffenen Übungen: „Mit dem Behandlungsteam klären: Latzug, Face Pulls“ (ab 3 Übungen „… 3 Übungen“) / je Übung eine Zeile „{Übung}: {Tag-Label}“ (Text je Tag aus `STRESS_TAGS.label`, nie fest „Arm über Schulterhöhe“), dann „Ob das für dich passt, entscheidet dein Behandlungsteam.“ „Ausblenden“ blendet die aufgeführten Übungen aus (je Übung `key` `ask_tag:<key>`); eine neu hinzukommende Übung erscheint wieder | [51]; je Tag `STRESS_TAGS.source` (z. B. [45][46] bei `abd_er`) |
| `no_kraft` | plan, `info` | `kraftDays === 0` und mindestens eine Routine mit Übungsblock existiert | „Kein Krafttag geplant“ / „Leitlinien empfehlen Krafttraining an mindestens 2 Tagen pro Woche.“ | [6][3] |
| `one_day` | plan, `info` | `kraftDays === 1` | „Nur 1 Krafttag“ / „Leitlinien nennen mindestens 2 Tage. Mit 1 Einheit pro Woche lassen sich Kraft und Muskel zumindest halten.“ (Im „Warum?“: „Bei Älteren reicht das zum Halten eventuell nicht, dort eher 2 Einheiten [35].“) | [3][6], [35] |
| `major_twice` | plan, `info` | `kraftDays ≥ 2` und eine große Gruppe an < 2 Tagen (Rumpf-Tage nach der Ausnahme aus Abschnitt 0) | „Rumpf an 0 von 2 Tagen“ (mehrere: „Rumpf, Schultern an weniger als 2 Tagen“) / „Leitlinien: alle großen Muskelgruppen an mindestens 2 Tagen pro Woche. ‚Große Gruppen‘ ist hier Brust, Rücken, Beine & Gesäß, Rumpf, Schultern. Für Rumpf zählt ein Tag nur mit einer Rumpf-Übung.“ | [3][6] (Auslegung); Gruppenliste und Rumpf-Regel (G) |
| `leg_pull_push` | plan, `info` | In der Woche fehlt ein Muster aus Bein (`knie|huefte`), Zug (`zug_h|zug_v`) oder Druck (`druck_h|druck_v`) | „Druckübung fehlt“ / „Zeitsparendes Minimum: je eine Bein-, Zug- und Druckübung.“ | [11] |
| `focus_min10` | plan, `lightbulb` | Gruppe in `coach.focus` mit Schwerpunktwert (Minimum über `FOCUS_UNITS`, Abschnitt 0) < 10 Soll-Sätzen | „Schwerpunkt Arme: Bizeps 5 Sätze pro Woche“ (genannt wird die Einheit mit dem kleinsten Wert; bei einer Einheit nur die Gruppe, „Schwerpunkt Brust: 6 Sätze pro Woche“) / „Für Muskelaufbau helfen etwa 10 Sätze pro Muskelgruppe und Woche. Darunter wächst trotzdem etwas.“ | [1][9]; Einheiten (G) |
| `over20` | plan, `info` | Muskel (`COUNTED`) > 20 Soll-Sätze (nie je Filtergruppe) | „Bizeps: 22 Sätze pro Woche“ / „Über etwa 20 Sätze je Muskelgruppe bringt es laut ACSM kaum zusätzlich.“ | [1] |
| `min2_sets` | plan, `info` | Übung in einem `sets`-Block mit `sets < 2` | „Unterarmstütz: 1 Satz“ / „ACSM nennt mindestens 2 Sätze pro Übung.“ Je Routine zusammengefasst | [1] |
| `order` | plan, `info` | In einem `sets`-Block steht eine eingelenkige Übung (`arm`, `bein_iso`) vor der ersten mehrgelenkigen (`MULTI_JOINT`) | „Reihenfolge in Ganzkörper A“ / „Mehrgelenkige vor eingelenkigen Übungen, große vor kleinen Gruppen.“ | [2] |
| `cardio_first` | info, `info` | Ein Zone-2-Block (`cardio.zone2`, Rolle main) steht vor dem ersten `sets`-Block | „Zone 2 vor der Kraft“ / „Kraft vor Ausdauer bringt etwas mehr Beinkraft, die Ausdauer hängt nicht von der Reihenfolge ab. Kleiner Effekt.“ | [33][34] |
| `superset_same` | plan, `info` | Supersatz (gleiche `group`, aufeinanderfolgend), in dem zwei Items denselben Hauptmuskel haben | „Supersatz C: zweimal Bizeps“ / „Gegenspieler-Paare halten das Volumen am besten, Paare für denselben Muskel senken es.“ | [27] |
| `sitting_core` | plan, `lightbulb` | `coach.work === 'sitzend'` und keine Übung mit Muster `huefte` oder `rumpf` | „Hüfte und Rumpf fehlen“ / „Allgemeines Kraft- und Ausdauertraining beugt Rückenschmerzen vor. Dass Viel-Sitzende vor allem den Bauch trainieren müssen, ist nicht belegt. Ein kurzer Rumpf- und Hüftteil gehört trotzdem zu allen großen Muskelgruppen.“ | [36][19]; „nicht belegt“ [37][18] |
| `endurance` | (a) **plan**, (b) info; `heart-pulse`; (a) mit **Aktion** | (a) Mindestens ein Eintrag mit Ausdauer-Routine ist Bonus (`isOptional`) **und** das Cardio der Soll-Tage liegt unter 150 min. (b) Sonst: Cardio des ganzen Plans (auch Bonus) < 150 min. Ersetzt die früheren Prüfungen `endurance_150` und `endurance_bonus` (ein Hinweis statt zwei) | (a) „Mittwoch zählt als Bonus“ (mehrere: „Mittwoch, Samstag zählen als Bonus“) / „Im Plan stehen {total} min Ausdauer, davon {soll} min an Soll-Tagen. WHO: 150–300 min moderate Ausdauer pro Woche, wer viel sitzt, eher mehr. Fest eingeplant hilft der Ausdauertag, sie zu erreichen.“ Knopf **„Zum Soll zählen“** (`action: { kind: 'count_endurance', days }`). (b) „Ausdauer im Plan: {total} min pro Woche“ / „WHO: 150–300 min moderate Ausdauer pro Woche, wer viel sitzt, eher mehr. Alltagsbewegung zählt mit.“ `data`: Zone 2, übriges Cardio, davon Bonus | [6][3] |
| `push_pull` | info, `scale` | immer, wenn Druck- oder Zug-Sätze > 0 | „Drücken 6 : Ziehen 12 Sätze“ / „Nur zur Info – ein Sollverhältnis gibt es in den Quellen nicht.“ ausblendbar | ohne Beleg |
| `unknown_pattern` | info, `info` | Eigene Kraftübung im Plan ohne `pattern` | „Muster fehlt: Seitheben“ / „Ohne Muster zählt der Plan-Check die Übung nur über ihre Muskelgruppen. Ergänzen unter Eigene Übungen.“ Link `/plan/uebungen` | (G) |
| `age65` | plan, `lightbulb` | `ageOf(profile) ≥ 65` | „Ab 65: Gleichgewicht dazunehmen“ / „Die WHO empfiehlt ab 65 an mindestens 3 Tagen gemischtes Training mit Gleichgewicht und Kraft; Stürzen beugen vor allem Gleichgewichts- und Funktionsübungen vor.“ | [6][52] |

Ausblenden: Items `ask_tag`, `push_pull`, `cardio_first`, `unknown_pattern` haben „Ausblenden“; gespeichert in `users.tips.seen['plan:' + key] = { state: 'never' }` (Commit 4; in Commit 3 als lokaler Platzhalter `tl-tips` über dasselbe `userField`, das Commit 4 ausbaut – siehe 4.3; Commit 3 legt `tips.js` mit nur `tipsState`, `hide`, `isHidden` an). Alle anderen Items verschwinden nur, wenn die Bedingung nicht mehr gilt.

**Aktion „Zum Soll zählen“** (verbindlich, kein stilles Ändern): `PlanCheck.svelte` ruft nur den Callback `onaction(item)`; `/plan/+page.svelte` setzt in einer Kopie des Plans bei allen Einträgen der Tage `action.days` mit Ausdauer-Routine `optional: false` und ruft das vorhandene **`changePlan(next, 'Mittwoch zählt jetzt zum Soll')`**. Damit bleiben der `notify`-State der Seite, das Speichern (nur online, sonst zurückgenommen mit Hinweis), Soll (`refreshGoal`) und Mitteilungen auf dem bekannten Weg, und „Rückgängig“ (5 s) stellt den **Vorplan exakt** wieder her (auch einen Eintrag, der vorher gar kein `optional` hatte). Kein direkter Aufruf von `savePlan` aus der Karte.

### 3.3 Karte „Plan-Check“ auf /plan (`web/src/lib/PlanCheck.svelte`, neu)
Platz: direkt **unter** dem Wochenplan (`WeekPlan`), **über** der Routinenliste.
- Kopf: `<h2 class="sec"><ClipboardCheck />Plan-Check</h2>`.
- Karte, Zeile 1: „Sätze je Woche“ + kompakte, umbrechende Liste der sechs Gruppen, z. B. Standardplan Phase b: „Brust 6 · Rücken 15 · Beine & Gesäß 12 · Rumpf 3 · Arme 21 · Schultern 3“ (14 px; Gruppenwerte mit Nebenmuskeln nach Abschnitt 0). Antippen (ganze Zeile ist ein Knopf ≥ 44 px) öffnet Sheet „Sätze je Gruppe“ mit `VolumeTable` (Spalten Soll · Tage) und `<details>` „Wie wird gezählt?“ (Text aus 1.3).
- Darunter die ersten **3** Items (sortiert nach `ORDER`, dann Tabelle 3.2). Jede Zeile: Icon 20 px, Titel 15 px fett, Text 14 px `--mute`, rechts Knopf „Warum?“ (Ghost, ≥ 44 × 44, `aria-label` „Warum: <Titel>“). Aktionsknopf (falls vorhanden) unter dem Text, volle Breite, Outline, ≥ 44 px. Ausblendbare Items: zusätzlicher Textknopf „Ausblenden“.
- Mehr als 3: Knopf „Alle Hinweise (7)“ → Sheet mit allen.
- Keine Items: Zeile mit `check` (in `--success`, das einzige Erfolgs-Signal, entspricht `OkText`): „Keine Hinweise. Bein, Zug und Druck sind dabei, jede große Gruppe kommt an 2 Tagen dran.“
- **„Warum?“** öffnet `WhySheet.svelte` (neu, BottomSheet, Titel = Item-Titel): Abschnitt „Was die App sieht“ (aus `data`, z. B. „Rumpf: Montag 0, Freitag 0 Sätze“), Abschnitt „Grundlage“ mit je Quelle „ACSM 2011 · Leitlinie“ + Link (ab Commit 4 aus `sources.js`; in Commit 3 aus einer vorläufigen Liste in `plancheck.js`, die Commit 4 nach `sources.js` verschiebt), bei (G) „Setzung der App, ohne Beleg“. Kein Autofokus.
- Berechnung über `$derived(planCheck({ plan, list, exercises: catalog.exercises, coach: coachV, profile: profileV, phaseKey, hidden: hiddenOf(tipsV), now }))` – `coachV`, `tipsV`, `profileV` sind `$state`-Spiegel aus `.on()` (2.6), nicht `coach.get()` (liest `localStorage`, nicht reaktiv). `hiddenOf` liefert ein neues `Set` je Aufruf (nicht als `$state` halten). Neu-Rechnung nach jeder Plan-, Routinen-, Profil- oder Ausblenden-Änderung automatisch. „Ausblenden“ schreibt nur über `tips.hide(key)`; nie während des Renderns.

Platz 390/360 px: einspaltig, Text bricht um; „Warum?“-Knopf 44 px rechts, Textspalte `minmax(0,1fr)`.

### 3.4 Routineneditor (`routes/plan/routine/+page.svelte`)
- Unter der Meta-Zeile („Kraft · ca. 61 min · 21 Sätze“) neuer Knopf (volle Breite, Ghost, ≥ 44 px, Klasse `volbtn`): **„Sätze je Gruppe: Brust 3 · Rücken 7,5 · Beine & Gesäß 6 · Rumpf 1,5 · Arme 10,5 · Schultern 1,5“** (Beispiel Standardroutine Phase b; live aus `routineVolume(fromForm($state.snapshot(form)), catalog.exercises, { phaseKey })`, bricht um). Nur wenn die Routine mindestens einen `sets`-Block hat.
- Antippen öffnet Sheet „Sätze je Gruppe – <Routinenname>“: `VolumeTable` (Spalte „Diese Routine“) und die Items aus `routineCheck` (nur: `avoid_tag`, `ask_tag`, `min2_sets`, `order`, `cardio_first`, `superset_same`, `unknown_pattern`), gleiche Zeilen wie 3.3, `coach` aus dem `$state`-Spiegel. Hinweis: „Für die ganze Woche: Plan-Check unter Routinen & Wochenplan.“
- Die Kopfzeile sitzt im normalen Fluss (nicht sticky), damit die Sortierlisten-Autoscroll-Rechnung unverändert bleibt.

### 3.5 Auswertung: Soll und Ist
`VolumeTable` im Abschnitt aus 1.3 bekommt die Spalte **Soll** (aus `planVolume(readNotify().plan, routines(catalog.templates), catalog.exercises, { phaseKey: phaseAt(cachedPhaseLog(), now) })`, aktueller Wochenplan) vor „diese Woche“. Überschrift-Unterzeile „Soll aus deinem Wochenplan, Ist aus erfassten Arbeitssätzen“. Neutrale Zeile unter der Tabelle nur, wenn `avgVolume(...).weeks === 4` (vier volle Wochen seit der ersten Einheit, die laufende Woche zählt nicht) **und** eine Gruppe in `coach.focus` im Mittel einen Schwerpunktwert (`FOCUS_UNITS`) < 10 hat: „Schwerpunkt Brust: im Schnitt 5 Sätze pro Woche in den letzten 4 abgeschlossenen Wochen. Für Muskelaufbau helfen etwa 10 [ACSM 2026].“ Keine Farben, keine Balken.

### 3.6 Picker
`ExercisePicker`: Listenzeile bekommt bei `exerciseFlags(ex, coachV).avoid.length` eine kleine Zeile mit `shield-exclamation-point` „Meiden ({Bereich})“ (Bereich aus der Einschränkung; Rückfall „Schulter“ wie heute), bei `ask` `shield-question-mark` „{Tag-Label} – mit Behandlungsteam klären“ (gekürzt mit Ellipse, voller Text als `title`). `ask` nur bei entschiedenen Einschränkungen. Keine Sperre, keine Umsortierung.

### 3.7 Tests (Commit 3)
- **Unit `plancheck.test.js` (neu):** je Prüfung ein positiver und ein negativer Fall; alle mit festem `now` und `phaseKey`.
  - Standardplan (migrierte Routinen Phase b, Mo/Fr Kraft, Mi Ausdauer Bonus), **ohne** `coach`: genau `major_twice` („Rumpf an 0 von 2 Tagen“ – `hy` macht keinen Rumpf-Tag), `endurance` (a) mit Aktion `days: [3]` (Soll-Tage 2 × (10 + 20) = 60 min, gesamt 2 × (10 + 20) + 10 + 45 = 115 min), `push_pull` („Drücken 6 : Ziehen 12“). Kein `ask_tag` (nicht entschieden).
  - Gleicher Plan mit `coach.restrictions = [LEGACY_SHOULDER]`: zusätzlich **ein** `ask_tag` mit lz und fp, Text für fp mit „außenrotiert“.
  - Mit Unterarmstütz an Mo und Fr: kein `major_twice`. Mit `coach.work = 'sitzend'`: kein `sitting_core` (hy ist `huefte`); ohne hy und ohne Rumpf-Übung → `sitting_core`.
  - `focus_min10`: Fokus Arme mit 5 Bizeps- und 5 Trizeps-Sätzen (ohne Nebenmuskeln) → Item „Bizeps 5“; Fokus Rücken mit lz/ru/rmb/lzk je 3 → kein Item (12).
  - `over20`: „Beine & Gesäß“ mit 24 Sätzen über 5 Muskeln, kein Muskel > 20 → kein Item; Bizeps 22 → Item.
  - `endurance` (b): Plan ohne Bonus mit 100 min → info ohne Aktion; mit 150 min → nichts.
  - `order`: Bizeps vor Beinpresse → Item. `superset_same`: bi + kc in einer Gruppe → Item. `avoid_tag`: eigene Übung „Dips“ **ohne** `stress` → Item `regel` an erster Stelle (über `stressOf`). `hidden` mit `ask_tag:lz` → Sammelhinweis nur noch mit fp. `routineCheck` liefert keine Wochen-Prüfungen.
- **E2E `plancheck.spec.js` (neu):** `/plan` mit `presetRoutines({ phase: 'b' })`: Karte zeigt „Rumpf an 0 von 2 Tagen“ und „Mittwoch zählt als Bonus“; „Zum Soll zählen“ → `db.user.notify.plan` Mittwoch `optional: false`, `goal_log` neu, Wochenplan-Zeile Mittwoch ohne „Bonus“; „Rückgängig“ → Plan exakt wie vorher (Mittwoch-Eintrag ohne zusätzliches Feld, wenn er vorher keins hatte). „Warum?“ öffnet Sheet mit „WHO 2020“. Editor: Knopf „Sätze je Gruppe …“ ändert sich nach dem Entfernen von „Brustpresse“ (Brust 0). Picker zeigt ohne Profil „Meiden (Schulter)“ bei einer eigenen Übung „Dips“, aber keinen Klären-Hinweis bei Latzug; nach „Übernehmen“ der Vorschlagskarte „… – mit Behandlungsteam klären“ bei Latzug.
- **E2E `ui.spec.js`:** /plan mit Plan-Check und offenem „Alle Hinweise“-Sheet, Editor mit Volumen-Sheet, je 360/390 px.

---

## 4. Commit 4 – Tipps

### 4.1 `web/src/lib/sources.js` (neu)
Nur geprüfte Quellen aus Abschnitt 9 des Berichts. Je Eintrag `{ n, short, title, year, type, url, note? }`, z. B.:
```js
export const SOURCES = {
  1: { short: 'ACSM 2026', title: 'Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults', year: 2026, type: 'Leitlinie', url: 'https://europepmc.org/article/PMC/PMC12965823' },
  2: { short: 'ACSM 2009', title: 'Progression models in resistance training for healthy adults', year: 2009, type: 'Leitlinie', url: 'https://europepmc.org/article/MED/19204579', note: 'nur Zusammenfassung geprüft' },
  3: { short: 'ACSM 2011', … }, 4: { short: 'ACSM 2015 (Screening)', … }, 5: { short: 'PAR-Q+ 2013', … }, 6: { short: 'WHO 2020', … },
  …
};
export const EVIDENCE_HINT = { 'Leitlinie': 'Empfehlung einer Fachgesellschaft', 'Meta-Analyse': 'Zusammenfassung vieler Studien', 'Cochrane-Review': 'Systematische Übersicht', 'RCT': 'Einzelne kontrollierte Studie', 'Querschnittsstudie': 'Beobachtung zu einem Zeitpunkt, kein Ursache-Beleg', 'Fallserie': 'Wenige Fälle, schwacher Beleg', 'Expertenmeinung': 'Meinung, kein Studienbeleg', 'Expertenkonsens': 'Befragung von Fachleuten', 'Modellstudie': 'Rechenmodell', 'narratives Review': 'Übersicht ohne festes Verfahren', 'Review': 'Übersicht', 'Umbrella-Review': 'Übersicht über Übersichten', 'Netzwerk-Meta-Analyse': 'Vergleich vieler Verfahren', 'Meta-Regression': 'Auswertung vieler Studien', 'Einzelstudie': 'Einzelne Studie', 'Praxisartikel': 'Praxisbeschreibung', 'Meinungsbeitrag': 'Meinung', 'Praxis/Werkzeugbeschreibung': 'Beschreibung eines Werkzeugs' };
export const sourceOf = (n) => SOURCES[n] || null;
```
Aufzunehmen sind **alle** im Bericht als geprüft markierten Quellen: 1–21, 24–59 (Titel, Jahr, Typ, URL wörtlich aus dem Bericht). **Nicht** aufgenommen: 22, 23, 60. Die vorläufige Quellenliste aus Commit 3 entfällt; `plancheck.js` und `suggest.js` verweisen nur noch auf Nummern.

### 4.2 `web/src/lib/tips.js` (neu)
```js
export const TIP_CATS = [ // Reihenfolge = Priorität (Bericht 7.5, G)
  { key: 'sicherheit', label: 'Sicherheit' }, { key: 'plan', label: 'Plan' }, { key: 'leistung', label: 'Leistung' },
  { key: 'alltag', label: 'Alltag' }, { key: 'motivation', label: 'Motivation' }
];
export const COOLDOWN_DAYS = 14, ACK_DAYS = 30; // (G) Bericht 7.5
/** Regel: { id, cat, surfaces: ['start'|'summary'|'einheit'|'auswertung'], cooldownDays, sources, evidence?,
 *          minData(ctx) → bool, when(ctx, arg?) → null | { title, text, data, arg? } } */
export const TIPS = [ … 4.4 … ];
export function tipContext({ entries, catalog, coach, profile, plan, list, now, goalLog, phaseKey }) // berechnet einmal Wochen, Volumen, Alter …; now immer übergeben
/** Sichtbare Tipps einer Fläche, nach Priorität (Kategorie, dann Reihenfolge in TIPS), höchstens `limit`. arg = z. B. Übungs-Key. */
export function pickTips(ctx, surface, { state = tipsState.get(), now = new Date(), limit = 1, arg } = {})
export function markShown(id, now) / acknowledge(id, now) / never(id) / resetHidden() / setTipsOn(on) / setCat(cat, on)
export const hiddenCount = (state) => …
```
Zustand `users.tips` (userField mit `merge`):
```js
{ v: 1, on: true, cats: { sicherheit: true, plan: true, leistung: true, alltag: true, motivation: true },
  seen: { '<tipId>' | '<tipId>:<arg>' | 'plan:<key>': { first: ISO, state: 'shown'|'ok'|'never', until?: ISO } } }
```
- `validTips`: unbekannte Kategorien weg, `seen` ≤ 300 Einträge (älteste `shown` zuerst entfernt), Zeitstempel ISO.
- `mergeTips(base, local, server)`: `on`/`cats` vom zuletzt geänderten Stand (lokal gewinnt, wenn lokal ≠ base); `seen` je Schlüssel: Zustand mit Vorrang `never` > `ok` > `shown`, bei gleichem Zustand das spätere `until`/`first`. So verlieren zwei Geräte nichts.

**Sichtbarkeit (verbindlich):** Ein Tipp ist sichtbar, wenn `state.on`, `cats[cat]`, `minData(ctx)`, `when(ctx)` liefert etwas (Bedingung gilt **jetzt**, bei jeder Prüfung neu), und für `seen[k]`: nicht `never`; bei `ok`: `now ≥ until` (= Bestätigung + 30 Tage); bei `shown`: entweder am selben Kalendertag wie `first` (bleibt den Tag über stehen, kein Flackern) oder `now ≥ first + cooldownDays`. Beim ersten Anzeigen ruft die Fläche `markShown` (setzt `first`, Zustand `shown`). Nach Ablauf des Cooldowns wird `first` beim nächsten Anzeigen neu gesetzt.

### 4.3 Anzeigeorte (verbindlich)
| Fläche | Höchstens | Darstellung | Datei |
|---|---|---|---|
| Startseite | 1 Karte | `TipCard.svelte` direkt **unter** der Karte „Heute: <Routine>“ (gibt es sie nicht, an ihrer Stelle), damit der Start-Knopf für die Einhandbedienung oben bleibt | `routes/+page.svelte` |
| Zusammenfassung nach dem Speichern | 1 | `TipCard` (kompakt) unter „Neue Bestwerte“ | `SessionSummary.svelte` |
| Einheit | **1 je Einheit**, nur `stagnation` | `TipLine.svelte` unter dem Steigerungs-/Rückstufungshinweis der **ersten** Übungskarte (Planreihenfolge), für die `stagnation` gilt; auf allen anderen Karten nichts. Die Karte aus Paket 2 (RIR, Aufwärmsätze, Drop, Bestwert) bleibt sonst unverändert. **Ausgeblendet, solange `s.rest` läuft**; nie modal, keine Haptik | `routes/einheit/+page.svelte` |
| Auswertung | 1 je Abschnitt | `TipCard` (kompakt) im Abschnitt: Woche (`soll_missed`, `fatigue`), Übung (`stagnation` mit arg = Key), Schulter (`shoulder_rise`) | `routes/auswertung/+page.svelte` |
| /plan | – | über Plan-Check (3.3); Tipp-Zustand für „Ausblenden“ | `PlanCheck.svelte` |
| Push / lokale Mitteilungen | **nie** | – | – |

**Rendern und Zustand (Svelte 5, verbindlich):** Jede Fläche ermittelt ihren Tipp einmal beim Öffnen (`onMount` bzw. beim Wechsel der Übung in der Einheit) und hält ihn in einer lokalen Variablen bis zum Verlassen; `markShown` wird nur in `$effect`/`onMount` aufgerufen, nie im Template oder in `$derived` (CLAUDE.md: kein Schreiben in `$state` während des Renderns). Schalter, Kategorien und „Ausblenden“ wirken über den `$state`-Spiegel `tipsV` sofort.

`TipCard.svelte` (neu): Karte mit Kategorie-Icon (sicherheit `shield`, plan `clipboard-check`, leistung `trending-up`, alltag `footprints`, motivation `sparkles`), Titel (16 px, fett), Text (15 px), Fußzeile mit drei Knöpfen: **„Warum?“** (Ghost) · **„Verstanden“** (Outline) · Icon-Knopf `ellipsis` (44 × 44, `aria-label` „Weitere Optionen zum Tipp“) → kleines Sheet mit „Nicht mehr zeigen“ und „Tipps einstellen“ (→ `/einstellungen#tipps`). Bei 360 px: 328 − 2 × 16 = 296 px; „Warum?“ 88 + „Verstanden“ 120 + 44 + 2 × 8 = 268 px – passt. `TipLine.svelte`: eine Zeile mit `lightbulb` 16 px, Text 14 px (umbrechend), rechts „Warum?“ (44 px). „Verstanden“ dort im Warum-Sheet.

`WhySheet.svelte` (aus Commit 3) für Tipps: Titel, Abschnitt „Was die App sieht“ (`data` als Text, z. B. „Schulterwert der letzten Einheiten: 1, 2, 1, 2, 5“), „Grundlage“ (je Quelle: `short` · `type` · `EVIDENCE_HINT[type]` · Link „Quelle öffnen“, `target=_blank rel=noopener`), Knöpfe „Verstanden“ und „Nicht mehr zeigen“.

### 4.4 Tipp-Katalog (vollständig, verbindlich)
Platzhalter in `{}` füllt `when`. Daten minimal: nur Anzeigewerte, nie Diagnosen oder Notizen aus dem Profil.

| id | cat | Flächen | Auslöser (`minData` · `when`) | Titel / Text | Quelle | Cooldown |
|---|---|---|---|---|---|---|
| `shoulder_rise` | sicherheit | start, summary, auswertung | ≥ 9 Einheiten (alle Arten, Server + Outbox, nach `started`). Der Schulterwert 0 zählt als Wert (G): der Regler startet bei 0, „keine Angabe“ ist nicht unterscheidbar · letzte Einheit ≥ 3 **und** ≥ Median der 8 davor + 2, **oder** die letzten 3 Werte streng steigend mit letztem ≥ 3 | „Schulter: zuletzt {v}“ / „Sonst meist um {median}. Was war anders? {neu ? ‚Neu dabei: {Übungen mit Tag abd_er/overhead, die in den 8 Einheiten davor fehlten}.‘ : ''} Zieht eine Übung, gegen ihre Alternative tauschen statt die Last zu erhöhen (Faustregel). Bei anhaltenden Beschwerden: Arzt oder Physio.“ | [49][45][46], Faustregel (F) | 7 (G: Sicherheit öfter) |
| `clearance` | sicherheit | start | `coach.medical_clearance === 'ja'` | „Vor intensivem Training ärztlich klären“ / „Du hast angegeben, dass es gesundheitliche Gründe dafür gibt. Bitte vor dem nächsten intensiven Training ärztlich klären.“ (ohne Zusatz) | [4][5] | 14 |
| `fatigue` | leistung | start, auswertung | ≥ 2 Einheiten mit Anstrengung (`rpe > 0`) in den letzten 14 Tagen **und** ≥ 2 in den 28 Tagen davor (sonst ist ein Mittel nicht definiert) · in den letzten 14 Tagen bei ≥ 2 Übungen ein Rückgang (4.5, ohne vorgeschlagene Rückstufungen) **und** Ø Anstrengung der letzten 14 Tage ≥ Ø der 28 Tage davor + 2 (Schwellen G) | „Leichtere Woche erwägen?“ / „Bei {n} Übungen ging es zuletzt zurück, und die Einheiten fühlten sich schwerer an (Ø {a} statt {b}). Eine Woche mit weniger Sätzen oder Gewicht kann helfen – geplant oder nach Bedarf.“ | [14] | 14 |
| `soll_missed` | plan | start, auswertung | Die letzten 3 abgeschlossenen Wochen haben Kraft-Soll > 0, liegen alle **nach** der letzten Planänderung (Wochenstart > max(letztes `goal_log.from`, `coach.plan_applied`)) und nicht vor der Woche der ersten Einheit – das Soll kommt aus dem **aktuellen** Plan und gilt nur für diese Wochen · Σ Ist-Sätze der 3 Wochen < 70 % (G) von 3 × Soll-Sätze (`planVolume.total` vs. `entriesVolume`). Routinenänderungen ohne neuen `goal_log`-Eintrag erkennt die Regel nicht (bewusst hingenommen, G) | „Weniger geschafft als geplant“ / „In den letzten 3 Wochen {x} von {y} geplanten Sätzen. ‚Wenig Zeit?‘ beim Start kürzt die Routine. Zum Erhalten reicht Jüngeren schon eine Einheit pro Woche, Ältere brauchen eventuell zwei.“ | [35]; 70 % (G) | 14 |
| `plan_review` | plan | start | `coach.plan_applied` gesetzt · ≥ 56 Tage her | „Plan prüfen“ / „Dein Plan läuft seit 8 Wochen. Ein Blick auf den Plan-Check und die Sätze je Gruppe lohnt sich.“ Knopf im Text: Link `/plan` | (G) | 30 |
| `stagnation` | leistung | einheit, auswertung (arg = Key) | ≥ 4 Einheiten der Übung · Bestwert (`findRecords` gegen alle früheren) seit ≥ 4 Einheiten **und** ≥ 21 Tagen unverändert | „Seit {n} Einheiten gleich“ / „Erst 1–2 Wdh über der oberen Grenze ausreizen, dann 2–10 % mehr Gewicht. Die Übung nicht vorschnell wechseln.“ | [2][12] | 14 je Übung |
| `far_from_failure` | leistung | start, summary | `coach.experience ∈ {6m_2y, gt2y}` **und** `coach.goals` enthält `muskel` (für Kraft wächst es laut [56] über einen weiten Bereich an Reserve ähnlich) · in den letzten 3 Krafteinheiten ≥ 12 Arbeitssätze mit RIR · ≥ 2/3 davon RIR ≥ 4 | „Mehr Reserve als nötig?“ / „{p} % deiner Sätze endeten mit 4 oder mehr Wdh in Reserve. Für Muskelaufbau eher näher ans Versagen gehen – bis dahin muss es nicht.“ | [56][13] | 14 |
| `often_failure` | leistung | start, summary | ≥ 12 Arbeitssätze in den letzten 3 Krafteinheiten · ≥ 50 % mit `failure` | „Oft bis zum Versagen“ / „{p} % deiner Sätze gingen bis zum Versagen. Das ist nicht nötig, der Vorteil von Versagen ist sehr klein. Mit etwas Reserve aufhören reicht.“ (keine feste Zahl: „1–3 Wdh“ ist eine Synthese des Berichts, keine geprüfte Aussage) | [1][15] | 14 |
| `rir_practice` | leistung | summary | `coach.experience ∈ {none, lt6m}` · ≥ 1 Krafteinheit · in den letzten 3 Krafteinheiten < 30 % der Arbeitssätze mit RIR | „Reserve notieren“ / „Notiere nach dem Satz, wie viele Wdh noch gegangen wären. Am Anfang schätzt man das ungenau – Gewicht und Steigerung richten sich vorerst nach den Wdh.“ | [13] | 30 |
| `sitting` | alltag | start | `coach.work === 'sitzend'` · heute keine Einheit (Server + Outbox + laufend) und kein Plan-Eintrag für heute | „Sitzen unterbrechen“ / „Du arbeitest im Sitzen und hast heute keine Einheit. Steh zwischendurch auf und geh ein paar Schritte.“ (ohne Zahl; UX-Prüfung S10, 14. 12. 2026) | [6][3] | 14 |
| `streak` | motivation | summary, auswertung | `weekStreak` ∈ {4, 8, 12, 26, 52} und die Woche wurde gerade erreicht | „{n} Wochen in Folge“ / „Dein Kraft-Soll hast du {n} Wochen in Folge geschafft. Sichtbarer Fortschritt hilft beim Dranbleiben.“ Im „Warum?“: „Untersucht an chronisch Kranken und Älteren; dass es für dich genauso gilt, ist eine Annahme.“ | [55] | 1 je Meilenstein (arg = n, danach `never`) |
| `age65` | sicherheit | start | `ageOf(profile) ≥ 65` · Plan-Check `age65` gilt | Titel wie Plan-Check, Text verweist darauf: „Mit {Alter} beugen vor allem Gleichgewichtsübungen Stürzen vor. Was die WHO dazu empfiehlt, steht im Plan-Check.“, Link „Plan-Check ansehen“ (UX-Prüfung S10: keine Dublette) | [6][52] | 30 |

Bewusst **nicht** eingebaut (Bericht 7.5): Schlaf-Tipp „7 h“ ([60] unbelegt), Protein-Tipps ([57][58], Ernährungs-Paket). Der Plan-Tipp „Rücken im Plan“ aus dem Bericht ist der Plan-Check `sitting_core` (eine Stelle, keine Dopplung). Ein Wochen-Tipp „Ausdauer unter 150 min“ entfällt: Er würde nach einer Woche ohne Einheit (Urlaub) auslösen und den vorhandenen WHO-Hinweis im Tab „Woche“ doppeln; den Plan deckt der Plan-Check `endurance` ab.

**Text-Regeln:** Nie die Notiz einer Einschränkung, nie Bereich/Art der Einschränkung in Tipp-Texten außer `shoulder_rise` (der Schulterwert ist schon heute in der App sichtbar). Tipps lösen nichts automatisch aus.

### 4.5 Hilfsrechnungen (in `tips.js`, rein, je mit Unit-Test)
- **Median** der 8 Schulterwerte davor (gerade Anzahl: Mittel der beiden mittleren).
- **Rückgang je Übung (G, ohne 1RM-Schätzung):** bester Arbeitssatz der neuesten Einheit gegen den der vorletzten, verglichen wie `records.js` „besser“: Gewicht × Wdh: weniger kg, oder gleiche kg und weniger Wdh; Gegengewicht: mehr kg, oder gleiche kg und weniger Wdh; Eigengewicht: weniger Wdh; Zeit: weniger Sekunden bei gleichem oder geringerem Zusatzgewicht. Die neueste Einheit liegt in den letzten 14 Tagen. **Kein Rückgang**, wenn für die neueste Einheit eine Rückstufung vorgeschlagen war: `regressionHint([vorletzte, vorvorletzte], reps, { tracking, step })` ≠ null (rein nachgerechnet, weil das Übernehmen nirgends gespeichert wird). `reps` aus dem Plan der Einheit, sonst aus der aktuellen Routine.
- **Bestwert unverändert:** `findRecords(einheit, alles davor)` liefert für die letzten n Einheiten keinen Eintrag außer `first`.
- **Wochenfenster:** volle Wochen = abgeschlossene Wochen (`weekStart(now)` ausgenommen), frühestens ab der Woche der ersten Einheit.
- **Mittel der Anstrengung:** nur Einheiten mit `rpe > 0`; ohne Mindestmenge (siehe `fatigue`) kein Mittel und kein Tipp.

### 4.6 Einstellungen „Tipps“
Neuer Abschnitt nach „Im Studio“ (Paket 2), Anker `id="tipps"`: `<h2 class="sec"><Lightbulb />Tipps</h2>`, Karte (`card list`):
- Schalter **„Tipps anzeigen“** (Hauptschalter).
- Schalter je Kategorie: „Sicherheit“, „Plan“, „Leistung“, „Alltag“, „Motivation“ (deaktiviert bei Hauptschalter aus).
- Textknopf **„Ausgeblendete Tipps zurücksetzen ({n})“** (nur bei n > 0; setzt `never`/`ok` zurück, mit Hinweis „Zurückgesetzt“).
- `.mute`: „Tipps erscheinen nur in der App, nie als Mitteilung. Jeder Tipp nennt seine Quelle unter ‚Warum?‘.“

### 4.7 Tests (Commit 4)
- **Unit `sources.test.js` (neu):** Jede Quellennummer, die in `TIPS`, `plancheck.js` (Items) und `suggest.js` (Begründungen, ab Commit 5 – dort ergänzt) vorkommt, steht in `SOURCES`; `SOURCES` enthält 22, 23, 60 nicht; jede URL beginnt mit `https://`; jeder `type` hat einen `EVIDENCE_HINT`.
- **Unit `tips.test.js` (neu):** alle mit festem `now`. Je Regel positiver/negativer Fall und Grenze (Schulter: Median + 2 genau → ja, + 1 → nein; 3× steigend mit letztem 2 → nein; Werte mit 0 zählen; RIR 2/3 genau → ja; Versagen 50 % genau → ja; Soll 70 % genau → nein); `minData` blockiert; `fatigue`: nur 1 Einheit mit Anstrengung im 28-Tage-Fenster → kein Tipp; Rückgang bei einer Übung, für die `regressionHint` gilt, zählt nicht; `soll_missed`: `goal_log`-Eintrag vor 2 Wochen → kein Tipp (zu wenige Wochen nach der Änderung), Text enthält „Ältere“; `far_from_failure` ohne Ziel `muskel` → kein Tipp; `clearance`-Text ohne „moderat“; Sichtbarkeit: gleicher Tag bleibt sichtbar, Tag 2–13 nicht, Tag 14 wieder; `ok` 30 Tage; `never` dauerhaft; Hauptschalter/Kategorie; Priorität (Sicherheit vor Leistung) und `limit`; `mergeTips` (never schlägt shown, spätere Zeit gewinnt, Schalter lokal); `streak` nur bei Meilenstein und genau einmal.
- **Unit `push.test.js` / `localNotify.test.js`:** Texte der geplanten Mitteilungen enthalten nie Tipp-Titel (`TIPS.map(title)`), `coach` wird in `push.js`/`localNotify.js` nicht importiert (Quelltext-Prüfung mit `readFileSync`). **Go:** `scheduled.go` liest `coach`/`tips` nicht (grep-Test in `push_test.go`).
- **Unit `stats.test.js`:** `toCsv` unverändert bei gesetztem `coach` (Kopfzeile und Zeilen enthalten keine Profilangaben).
- **E2E `tips.spec.js` (neu):** Vorbelegte Einheiten (Zeitpunkte relativ zu jetzt, je 1 Tag Abstand, unabhängig vom Wochentag) mit Schulterwerten 1, 1, 2, 1, 1, 2, 1, 1, 5 → Startseite zeigt „Schulter: zuletzt 5“ **unter** der Karte „Heute“ (Reihenfolge im DOM geprüft); „Warum?“ zeigt „Kolber 2010 · Review“ und Link; „Verstanden“ → Karte weg, `db.patches` enthält `tips.seen.shoulder_rise.state = 'ok'`; Neuladen → weiter weg. Einstellungen: Hauptschalter aus → keine Karte, Kategorie Sicherheit aus → keine Karte. „Ausgeblendete zurücksetzen“ → wieder da. Einheit: `stagnation` bei Beinpresse und Latzug mit je 5 gleichen Einheiten → genau **eine** Tipp-Zeile in der ganzen Einheit (an der Beinpresse, erste im Plan), während der Pause unsichtbar (Pause über Satz erfassen). Push-Aufrufe (`db.push`) enthalten keinen Tipp-Text.
- **E2E `ui.spec.js`:** TipCard auf Start, Einheit mit TipLine, WhySheet bei 360/390 px.

---

## 5. Commit 5 – Planvorschlag

### 5.1 Datei `web/src/lib/suggest.js` (neu, rein)
```js
/**
 * Regelbasierter Planvorschlag. Ändert nichts. Eingaben: coach (coach.js), profile, exercises (Katalog),
 * entries (buildEntries, für „schon Verlauf“), current: { plan, list } (für Vorbereitung, Tage, Uhrzeiten).
 * → { split, routines: [{ name, kind, blocks (Format 2, ohne IDs), reasons: { itemId: [Reason] } }],
 *     plan: [{ day, time, routineIndex, optional }], volume (planVolume des Vorschlags), check (planCheck),
 *     warnings: [{ id, text, sources }], notes: [{ id, text, sources }] (neutrale Infos, z. B. shoulder_indirect),
 *     minutes: [je Routine geschätzt], replaced: [{ day, routine }] (bisherige Tage, die Ruhetag werden) }
 * Reason: { text, sources?: [n] | 'G' }
 */
export function suggestPlan({ coach, profile, exercises, entries = [], current = { plan: [], list: [] }, now = new Date() })
/** Startpunkt „Ganzkörper A/B“ ohne Verlauf (ersetzt eine etwaige Konstante aus Paket 2); Einschränkungen und fehlende
 *  Geräte aus dem übergebenen Trainingsprofil (5.7). */
export function starterAB(exercises, templates, coach)  // → [{ name, kind, blocks }] (2 Routinen)
/** Ziel eines Slots für die gewählte Übung (G): Rumpf-Slots immer nach Übung, sonst Slot-Wdh; Zeitübung → '30–45'. */
export function defaultTarget(ex, slot)
export const DAY_TEMPLATES, SLOT_ORDER, SPLITS
```

### 5.2 Daten

**Slot-Reihenfolge („Katalogreihenfolge“, Bericht 7.3 Schritt 3; Auswahl (G)):**
```js
export const SLOT_ORDER = {
  knie: ['bp', 'gs', 'ssk'],            huefte: ['hy', 'gb'],
  druck_h: ['br', 'bpk', 'lse'],        zug_h: ['ru', 'rmb', 'kr'],          zug_v: ['lz', 'lzk', 'kz'],
  rumpf: ['plk', 'bd', 'pp', 'db', 'rsm'],
  'arm:trizeps': ['tr', 'trm', 'tpe'],  'arm:bizeps': ['bi', 'kc', 'bim'],
  'bein_iso:beinbeuger': ['bbm'],       'bein_iso:waden': ['wh'],             'bein_iso:quadrizeps': ['bst'],
  schulterpflege: ['ar', 'pa', 'fp', 'rf']
};
```
Eigene Übungen des Nutzers mit passendem `pattern` (und Hauptmuskel bei `arm`/`bein_iso`) hängen danach an (alphabetisch). `druck_v` hat bewusst keine globale Übung.

**Tages-Vorlagen** (Slot = `{ slot, variant, group, sets, reps, rest }`, `rest` nur am letzten Item der Gruppe; Werte aus Bericht 6):
```js
export const DAY_TEMPLATES = {
  full_a: { name: 'Ganzkörper A', focus: 'knie', slots: [
    { slot: 'knie', variant: 1, group: 'A', sets: 3, reps: '8–12' },      { slot: 'zug_v', variant: 1, group: 'A', sets: 3, reps: '10–12', rest: 90 },
    { slot: 'druck_h', variant: 1, group: 'B', sets: 3, reps: '10–12' },  { slot: 'zug_h', variant: 1, group: 'B', sets: 3, reps: '10–12', rest: 75 },
    { slot: 'huefte', variant: 1, group: 'C', sets: 2, reps: '12–15' },   { slot: 'rumpf', variant: 1, group: 'C', sets: 2, rest: 60 },
    { slot: 'arm:trizeps', variant: 1, group: 'D', sets: 3, reps: '12–15' }, { slot: 'arm:bizeps', variant: 1, group: 'D', sets: 3, reps: '12–15', rest: 60 } ] },
  full_b: { name: 'Ganzkörper B', focus: 'huefte', slots: [
    { slot: 'knie', variant: 2, group: 'A', sets: 3, reps: '12–15' },     { slot: 'zug_h', variant: 2, group: 'A', sets: 3, reps: '10–12', rest: 90 },
    { slot: 'druck_h', variant: 2, group: 'B', sets: 3, reps: '12–15' },  { slot: 'zug_v', variant: 2, group: 'B', sets: 3, reps: '12–15', rest: 75 },
    { slot: 'huefte', variant: 1, group: 'C', sets: 3, reps: '12–15' },   { slot: 'rumpf', variant: 2, group: 'C', sets: 2, rest: 60 },
    { slot: 'arm:trizeps', variant: 2, group: 'D', sets: 2, reps: '12–15' }, { slot: 'arm:bizeps', variant: 2, group: 'D', sets: 2, reps: '12–15', rest: 60 } ] },
  upper_a, lower_a, upper_b, lower_b, push, pull, legs   // 5.3
};
```
**Ziel je Item (`defaultTarget(ex, slot)`, G, verbindlich für beide Richtungen):**
- **Rumpf-Slots** haben keine eigenen Wdh; das Ziel richtet sich immer nach der gewählten Übung: Erfassung `time` → „30–45“ (Sekunden), `bd` und `db` → „8“ (je Seite, Item-Grund „je Seite“), übrige `bodyweight` → „8–12“, `weight_reps` (z. B. `pp`, `rsm`) → „10–12“ (`pp` je Seite).
- **Alle anderen Slots:** die Slot-Wdh; bekommt der Slot eine Zeitübung (eigene Übung mit `time`), gilt „30–45“; bekommt ein Zeit-Ziel eine Wdh-Übung, die Slot-Vorgabe „12–15“.
- So bekommt z. B. Tag B bei fehlendem `bd` die Variante `pp` mit „10–12“ statt „8“ Sekunden, und `plk` nie „8“.

**Splits (Bericht 7.3 Schritt 1):**
| Krafttage | Vorgabe | Option | Routinen | Wochentage |
|---|---|---|---|---|
| 1 | Ganzkörper | – | full_a („Ganzkörper“) | 1 Tag; Warnung `one_day` [3][35] |
| 2 | **Ganzkörper A/B** [3][8] (G) | Ober/Unter (`prefs.split = 'ober_unter'`) mit Warnung „Jede Gruppe nur 1× pro Woche – unter der ACSM-Empfehlung, für genau dieses Schema gibt es keine direkte Studie“ [3][30][31] | full_a, full_b | A, B |
| 3 | A/B/A | – | full_a, full_b | A, B, A (A zweimal im Plan) |
| 4 | Ober/Unter × 2 [30] | – | upper_a, lower_a, upper_b, lower_b | 4 Tage |
| 5 | Push/Pull/Beine + Ober/Unter (G) | – | push, pull, legs, upper_a, lower_a | 5 Tage |
| 6 | Push/Pull/Beine × 2 (G) | – | push, pull, legs (je zweimal im Plan) | 6 Tage |

`prefs.split = 'ober_unter'` bei 4+ Tagen ist ohnehin Vorgabe; bei 1/3 ignoriert mit Hinweis. Erfahrung bestimmt nur die Vorgabe der Tage, wenn `days.kraft` fehlt (`defaultKraftDays`) [2][1].

### 5.3 Weitere Tages-Vorlagen (verbindlich)
Rumpf-Slots unten: „2 × Ziel“ = 2 Sätze mit `defaultTarget` (5.2).
- **upper_a:** A: zug_v v1 3×10–12 + druck_h v1 3×10–12 (90 s); B: zug_h v1 3×10–12 + rumpf v1 2 × Ziel (75 s); C: arm:trizeps v1 3×12–15 + arm:bizeps v1 3×12–15 (60 s).
- **lower_a:** A: knie v1 3×8–12 + schulterpflege (Slot `schulterpflege`, Variante: erste nicht in der Vorbereitung enthaltene, bei der Standard-Vorbereitung `rf`) 2×12–15 (90 s); B: huefte v1 3×12–15 + bein_iso:beinbeuger 3×12–15 (75 s); C: bein_iso:waden 2×12–15 + rumpf v2 2 × Ziel (60 s).
- **upper_b / lower_b:** wie a mit Variante 2 in allen Slots außer `huefte` (Hauptübung bleibt [12]).
- **push:** A: druck_h v1 3×10–12 + rumpf v1 2 × Ziel (90 s); B: druck_h v2 3×12–15 + schulterpflege 2×12–15 (75 s); C: arm:trizeps v1 3×12–15 (60 s).
- **pull:** A: zug_v v1 3×10–12 + rumpf v2 2 × Ziel (90 s); B: zug_h v1 3×10–12 + schulterpflege 2×12–15 (75 s); C: arm:bizeps v1 3×12–15 (60 s).
- **legs:** A: knie v1 3×8–12 + bein_iso:waden 2×12–15 (90 s); B: huefte v1 3×12–15 + bein_iso:beinbeuger 3×12–15 (75 s); C: rumpf v3 2 × Ziel (60 s; bei der Standard-Rangliste `pp` „10–12“ je Seite).
Supersatz-Paare sind Gegenspieler oder fachfremd [27]; ein Unit-Test sichert für jede Vorlage und jede gewählte Belegung, dass kein Paar denselben Hauptmuskel hat.

### 5.4 Algorithmus Schritt für Schritt (verbindlich)

1. **Rahmen:** `k = coach.days?.kraft ?? defaultKraftDays(coach)`, `a = coach.days?.ausdauer ?? 1`, `minutes = coach.minutes ?? round5(Schätzung der aktuellen Kraft-Routine) ?? 60` (auf die nächste Wahl 30/45/60/75/90). Split nach 5.2.
2. **Kandidaten je Slot:** Katalogübungen mit `!archived`, Art `kraft` (bei `schulterpflege` auch `schulter`), `patternOf(ex) === pattern`, bei `arm:*`/`bein_iso:*` `primaryOf(ex) === muscle`; **ausgeschlossen**: Tag in `avoidTags(coach)`, Key in `coach.missing`, Key in `prefs.dislikes`.
3. **Rangfolge (Bericht 7.3 Schritt 3, ergänzt um Hinweis-Tags):** (a) in `prefs.likes` zuerst; (b) weniger Tags aus `askTags(coach)` zuerst (G: bei gleicher Eignung die Übung ohne offene Frage an das Behandlungsteam [51]); (c) „schon Verlauf“ = ≥ 3 Einheiten in den letzten 12 Wochen zuerst (kein unnötiger Wechsel [12]); (d) `SLOT_ORDER`-Index; (e) Name.
4. **Variante:** `variant n` nimmt den n-ten Kandidaten der Rangliste, **ohne** die an diesem Tag schon gewählten Keys; gibt es keinen n-ten, den letzten vorhandenen (Grund „Nur eine passende Übung“); gibt es keinen, entfällt der Slot (Warnung „Keine passende Übung für Zug senkrecht – Einschränkung, fehlende Geräte oder ‚Lieber nicht‘“). Variante 2 an Tag B heißt „anderes Gerät, gleiches Muster“; die Hauptübung des Tagesschwerpunkts bleibt Variante 1 (Bericht 7.3 Schritt 7: „Hauptübungen bleiben, Varianten wechseln systematisch“ [12]).
5. **Vorbereitung und Cardio je Krafttag:** Block 1 Aufwärmen (Cardio, Rolle warm, 10 min, nicht weglassbar), Block 2 Vorbereitung: (a) hat die aktuelle Kraft-Routine einen `check`-Block, eine Kopie davon (kein unnötiger Wechsel [12]); (b) sonst nur bei einer **gespeicherten** Schulter-Einschränkung (`hasSavedArea('schulter')`, nicht der Rückfall, 2.6.1) der `prep`-Block der Standardvorlage (`ar`, `pa`, `fp`, je 1 × 15) [45]; (c) sonst keine; Block 3 Übungen (Supersätze aus der Vorlage; `prefs.supersets === false` → alle `group` leer, Pause je Item = Pause der Gruppe); Block 4 Zone 2 (Rolle main, `zone2: true`, 20 min) – Kraft vor Zone 2 [33][34], Kombination schadet nicht [16].
6. **Zeit (G):** Schätzung mit `blockSeconds` (Paket 2). Ziel je Krafttag: Summe ≤ `minutes` + 5 min (Toleranz für die Ungenauigkeit der Schätzung). Ist es mehr, kürzt **dieselbe Funktion wie „Wenig Zeit?“ beim Start**: `cutPlan(blocks, minutes + 5, { minSets: 2, later: isFocusItem })` aus `budget.js`, also in der Reihenfolge von Paket 2 (spec2 §6.3, Begründung dort: Ausdauer ist Ziel Nummer 1 des Standardplans, Gestaltungsentscheidung), je Schritt nur so weit wie nötig: (1) Aufwärmen bis 5 min; (2) Sätze −1 je Supersatz bzw. Einzelübung, von hinten nach vorne, erst ohne Schwerpunkt, dann mit; (3) Zone 2 bis 15 min. **Dokumentierte Abweichungen** über die neuen Optionen: Untergrenze 2 Sätze statt 1 [1] (ein Plan, keine einmalige Kürzung); Supersätze mit einem Schwerpunkt-Item zuletzt (G). `isFocusItem(it)` = Hauptmuskel des Items liegt in einer `FOCUS_UNITS`-Einheit einer Gruppe aus `coach.focus`. Reicht `cutPlan` nicht (`fits` falsch): Zone-2-Block weglassen, Warnung „Zone 2 dann an Ausdauertagen“; reicht auch das nicht, Warnung „ca. {x} min – kürzer geht nur mit weniger Übungen“.
   - **`budget.js`, Änderung in Commit 5:** `cutPlan(blocks, budgetMin, { minSets = 1, later = null } = {})`. `minSets`: Untergrenze in Schritt 5 (Paket 2: 1). `later(item)`: Supersätze/Einzelübungen mit einem solchen Item kürzt Schritt 5 erst in einem zweiten Durchgang. Ohne Optionen unverändert; die Paket-2-Tests bleiben, neue Tests für beide Optionen.
7. **Schwerpunkt (Bericht 7.3 Schritt 5):** Für jede Gruppe in `coach.focus` mit Schwerpunktwert (Minimum über `FOCUS_UNITS`, Abschnitt 0) < 10 Wochen-Sätzen [1]: (1) Sätze der Slots der kleinsten Einheit auf 3, nur wenn danach jeder Krafttag ≤ `minutes` + 5 min bleibt (ohne weitere Kürzung); (2) ist sie weiter < 10, **ein** Zusatz-Item (Einzelübung, 2 × 12–15 bzw. `defaultTarget`, 60 s), nur wenn es an **allen** Krafttagen passt (G; sonst gar nicht). Slot nach der kleinsten Einheit: brust → `druck_h`, Rücken (Lat + oberer) → `zug_h`, schultern → `schulterpflege`, bizeps → `arm:bizeps`, trizeps → `arm:trizeps`, quadrizeps → `knie`, gesaess → `huefte`, beinbeuger → `bein_iso:beinbeuger`, bauch → `rumpf`. Übung: der erste Kandidat der Rangliste (Schritte 2/3), der **in der ganzen Woche** noch nicht vorkommt (Keys aller Krafttage); dasselbe Item an jedem Krafttag. (3) Sonst Warnung „Schwerpunkt Brust: {x} von 10 Sätzen – mehr geht mit mehr Zeit oder einem weiteren Krafttag“ [1].
   - **Über 20** je Muskel (`COUNTED`) → Warnung [1].
   - **Mindestens 4 Sätze [11]** nur für Gruppen mit eigenem Slot in den Tages-Vorlagen: Brust, Rücken, Beine & Gesäß, Rumpf, Arme – sonst Warnung. **Schultern** haben in den Ganzkörper-Tagen keinen eigenen Slot: unter 4 Sätzen statt einer Warnung eine Info in `notes` (`shoulder_indirect`, G): „Schultern werden über das Drücken mittrainiert.“ Bei gespeicherter Schulter-Einschränkung ergänzt: „Direkte Übungen meidet der Plan wegen der Einschränkung.“ Ohne sie: „Eine eigene Schulterübung sieht der Vorschlag nicht vor.“
7b. **Zone 2 verlängern (nach Schritt 7, damit es keine Zeit des Schwerpunkts frisst):** Ist an **allen** Krafttagen Summe + 10 min ≤ `minutes`, Zone 2 an allen Krafttagen um 5 min verlängern; wiederholen, solange das gilt, höchstens bis 30 min (G: gleiche Zone-2-Dauer an allen Krafttagen; Ausdauer zuerst als Gestaltungsentscheidung).
8. **Ausdauertage:** `a ≥ 1`: vorhandene aktive Routine mit `kind ausdauer` wird verwendet (keine neue); gibt es keine, neue Routine „Ausdauer“ (Aufwärmen 10 min weglassbar, ggf. Schulter-Vorbereitung weglassbar, Zone 2 45 min). Im Plan **`optional: false`** (zählt zum Soll; Empfehlung Bericht 6 [6][3]) – im Sheet als Schalter sichtbar und abwählbar.
9. **Alter (Bericht 7.3 Schritt 8):** `ageOf(profile) ≥ 65` → Warnung „Ab 65: an mindestens 3 Tagen Gleichgewicht und Kraft kombinieren“ [6][52] (der Katalog hat keine Gleichgewichtsübungen; kein Slot).
10. **Wochentage (verbindlich, in dieser Reihenfolge):** (1) **Krafttage zuerst:** `KRAFT_DAYS = [1, 5, 3, 2, 4, 6, 0]` (Mo, Fr, Mi, …, G: möglichst verteilt). Zuerst die bisherigen Kraft-Tage in dieser Reihenfolge (höchstens k), dann aufgefüllt aus derselben Liste ohne schon gewählte Krafttage. Bisherige Ausdauertage blockieren dabei nichts. (2) **Ausdauertage danach** nur auf Tage, die kein Krafttag sind: erst die bisherigen Ausdauertage (soweit frei), aufgefüllt aus `[3, 6, 2, 4, 0, 1, 5]`. Uhrzeit = bisherige des Tages (aus dem Eintrag gleicher Art, sonst dem ersten des Tages), sonst 16:00 (Kraft) bzw. 08:00 (Ausdauer) wie der Standardplan. k + a > 7 → Warnung, Ausdauertage werden gekürzt. (3) Alle bisherigen Tage mit Einträgen, die im Vorschlag keinen Eintrag haben, stehen in `replaced` und werden beim Übernehmen Ruhetag (5.6).
11. **Steigerung/RIR (Bericht 7.3 Schritt 6):** keine Felder; nur Begründungstext im Vorschau-Kopf: „Sätze mit etwas Reserve beenden, nicht bis zum Versagen [1][15][56] – als Faustregel 1–3 Wdh (F). Steigern, wenn in allen Sätzen 1–2 Wdh mehr als die obere Grenze gehen, dann 2–10 % mehr Gewicht [2].“ (gleiche Regel wie 6.1 und Tipp `stagnation`). Bei `experience ∈ {none, lt6m}` zusätzlich „Reserve anfangs nur schätzen und üben [13]“.
12. **Rotation (Schritt 7):** keine Periodisierung [1][29]; Text „Nach etwa 8 Wochen Plan-Check ansehen“ (G), Entlastung nur als Tipp `fatigue` [14].
13. **Ergebnis:** Routinen im Format 2 über `fromForm`-gleiche Struktur (Item-IDs `newId('i', 6)`, Block-IDs vergibt `createRoutine` → `assignBlockIds`), Namen eindeutig gegen vorhandene aktive Routinen („Ganzkörper A“, bei Konflikt „Ganzkörper A (2)“). `check = planCheck({ plan: vorgeschlagener Plan, list: vorhandene + neue … , phaseKey, now })`. Alles deterministisch (keine Zufallswerte außer IDs; Tests vergleichen ohne IDs). Die Oberfläche übergibt `createRoutine` immer `$state.snapshot(routine)`.

**Begründungen je Item** (Reason-Texte, `reasons[itemId]`):
- Slot: „Bein, kniebetont“, „Zug senkrecht“ … + bei Pflicht-Slots „[11]“.
- Auswahl: „Lieblingsübung“, „{n} Einheiten Verlauf – kein unnötiger Wechsel [12]“, „Variante für Tag B: anderes Gerät, gleiches Muster [12]“, „Hauptübung bleibt an beiden Tagen [12]“.
- Einschränkung: „ohne gemiedene Belastung ({Bereich})“ (wenn Kandidaten wegen `avoid` ausfielen), „Hinweis: {Tag-Label} – mit Behandlungsteam klären“ mit den Quellen des Tags (`overhead` [51], `abd_er` [45][46]); nur bei entschiedenen Einschränkungen (2.6.1).
- Supersatz: „Supersatz mit Gegenspieler – gleiches Volumen in kürzerer Zeit [27]“.
- Sätze: „2–3 Sätze pro Übung [1]“, gekürzt: „gekürzt wegen 45 min, Reihenfolge wie ‚Wenig Zeit?‘ (Setzung)“.

### 5.5 Beispiel (verbindlich als Unit-Test): 2 Krafttage
Eingabe: `coach = { v: 1, experience: '6m_2y', work: 'sitzend', days: { kraft: 2, ausdauer: 1 }, minutes: 60, focus: ['ruecken'], restrictions: [LEGACY_SHOULDER], prefs: { split: 'ganzkoerper', supersets: true, likes: [], dislikes: [] } }`, Katalog = 38 globale Übungen, `entries` = je 6 Einheiten der letzten 12 Wochen mit bp, lz, br, ru, bi, tr, hy (Standardplan), `current` = migrierte Routinen Phase b + Standardwochenplan (Mo 16:00 Kraft, Mi 08:00 Ausdauer Bonus, Fr 16:00 Kraft).

Schritte:
1. k = 2 → Ganzkörper A/B; a = 1; minutes 60.
2./3. Ranglisten (keine Likes; `askTags` = overhead, abd_er; Verlauf bp, lz, br, ru, bi, tr, hy):
   - knie: bp (Verlauf), gs, ssk – `gs`/`ssk` haben `deep_knee`, das ist hier kein Hinweis-Tag → Reihenfolge bp, gs, ssk.
   - zug_v: lz, lzk, kz (alle `overhead`, gleich viele Hinweis-Tags; lz mit Verlauf vorn) → lz, lzk, kz.
   - druck_h: br, bpk, lse. zug_h: ru, rmb, kr. huefte: hy, gb. rumpf: plk, bd, pp, db, rsm. trizeps: tr, trm, tpe. bizeps: bi, kc, bim.
4. Tag A (Variante 1): bp, lz, br, ru, hy, plk, tr, bi. Tag B: gs, rmb (zug_h v2), bpk, lzk (zug_v v2), hy (v1, Hauptübung), bd (rumpf v2), trm, kc.
5. Die aktuelle Kraft-Routine hat einen `check`-Block → Vorbereitung = Kopie davon (ar, pa, fp); die gespeicherte Schulter-Einschränkung würde sie ohnehin verlangen.
6. Zeit Tag A: Aufwärmen 600 s + Vorbereitung 3 × 40 = 120 s + Übungen (A: 6 × 45 + 3 × 90 = 540; B: 270 + 225 = 495; C: 4 × 45 + 2 × 60 = 300; D: 270 + 180 = 450 → 1785 s) + Zone 2 1200 s = **3705 s ≈ 62 min** ≤ 65 → keine Kürzung. Tag B: 600 + 120 + (540 + 495 + (5 × 45 + 3 × 60 = 405) + (4 × 45 + 2 × 60 = 300) = 1740) + 1200 = **3660 s = 61 min**.
7. Schwerpunkt Rücken, Einheit Lat + oberer Rücken (`FOCUS_UNITS`): A lz 3 + ru 3, B rmb 3 + lzk 3 = **12** ≥ 10 → nichts zu tun. (Gruppe Rücken gesamt mit Nebenmuskeln, wie im Plan-Check angezeigt: 12 + hy 0,5 × (2 + 3) + bd 0,5 × 2 = **15,5**.) Mindestens 4 [11]: Brust 6, Rücken 15,5, Beine & Gesäß 11 (bp 3 + gs 3 + hy 5), Rumpf 6,5 (plk 2 + bd 2 + hy 0,5 × 5), Arme 19 → keine Warnung. Schultern 3 (nur br und bpk über den Nebenmuskel, je 1,5) → Info `shoulder_indirect` mit dem Satz zur Einschränkung. Über 20 je Muskel: keiner (höchster Bizeps 11).
7b. Zone 2 verlängern: Tag A 3705 s + 600 s > 3600 s → nein, Zone 2 bleibt 20 min.
8. Ausdauer: die vorhandene aktive Ausdauer-Routine des Kontos (migriert) wird verwendet, im Plan `optional: false`.
10. Plan: Krafttage zuerst = bisherige Kraft-Tage Mo, Fr; Ausdauer = bisheriger Tag Mi (frei). Mo 16:00 Ganzkörper A, Mi 08:00 Ausdauer (zählt zum Soll), Fr 16:00 Ganzkörper B; `replaced` leer.

Erwartetes Ergebnis (entspricht Bericht 6; Sätze A 22, B 21):

| Tag | Supersatz | Items | Sätze × Wdh | Pause |
|---|---|---|---|---|
| A | A | bp + lz | 3 × 8–12 / 3 × 10–12 | 90 s |
| A | B | br + ru | 3 × 10–12 | 75 s |
| A | C | hy + plk | 2 × 12–15 / 2 × 30–45 s | 60 s |
| A | D | tr + bi | 3 × 12–15 | 60 s |
| B | A | gs + rmb | 3 × 12–15 / 3 × 10–12 | 90 s |
| B | B | bpk + lzk | 3 × 12–15 | 75 s |
| B | C | hy + bd | 3 × 12–15 / 2 × 8 | 60 s |
| B | D | trm + kc | 2 × 12–15 | 60 s |

Plan-Check des Vorschlags (verbindlich als Test): keine Items der Kategorien `regel`/`plan`. Info: **ein** `ask_tag` (lz, lzk, fp); `endurance` (b) „Ausdauer im Plan: 115 min pro Woche“ (2 × (10 + 20) + 10 + 45; keine Aktion, Mittwoch zählt schon); `push_pull` „Drücken 6 : Ziehen 12“ (br 3 + bpk 3 : lz 3 + ru 3 + rmb 3 + lzk 3). `warnings: []`, `notes: [shoulder_indirect]`. Vergleich mit dem aktuellen Plan (gleiches Konto, 5.6): aktuell 2 Hinweise (`major_twice` Rumpf, `endurance` (a)), Vorschlag 0; „Erledigt: Rumpf an 0 von 2 Tagen“, „Bleibt als Info: Ausdauer im Plan: 115 min pro Woche“.

Zweites Beispiel (Unit-Test): gleiche Eingabe mit `focus: ['brust']` → Brust 6 (br 3 + bpk 3); (1) schon 3 Sätze; (2) Zusatz-Item: erster Kandidat für `druck_h`, der in der Woche noch nicht vorkommt = `lse` (br, bpk sind belegt), 2 × 12–15, 60 s → Tag A 3705 + 2 × 45 + 2 × 60 = 3915 s > 3900 s (65 min) → passt nicht an allen Tagen → kein Zusatz-Item (auch nicht an Tag B mit 3870 s) → (3) Warnung „Schwerpunkt Brust: 6 von 10 Sätzen – mehr geht mit mehr Zeit oder einem weiteren Krafttag“ [1]. Mit `minutes: 75` → `lse` an beiden Tagen, Brust 10; Schritt 7b: Tag A 3915 + 600 = 4515 s > 4500 s → Zone 2 bleibt 20 min.

Drittes Beispiel: `minutes: 45` (Ziel ≤ 50 min = 3000 s), Kürzen über `cutPlan` in der Reihenfolge von Paket 2, Schwerpunkt Rücken (Supersätze A und B enthalten lz bzw. ru und kommen zuletzt):
- Tag A, 3705 s: (1) Aufwärmen 10 → 5 (3405 s); (2) erster Durchgang ohne Schwerpunkt, von hinten: Supersatz D 3 → 2 (−150 → 3255 s), C steht schon auf 2; zweiter Durchgang: B 3 → 2 (−165 → 3090 s), A 3 → 2 (−180 → **2910 s ≈ 48,5 min**) → passt, Zone 2 bleibt 20 min.
- Tag B, 3660 s: Aufwärmen → 5 (3360 s); D steht schon auf 2; C: hy 3 → 2 (−105 → 3255 s); B 3 → 2 (−165 → 3090 s); A 3 → 2 (−180 → **2910 s**) → passt, Zone 2 bleibt 20 min.
- Schwerpunkt danach: Rücken (Lat + oberer) 2 + 2 + 2 + 2 = 8 < 10; (1) zurück auf 3 passt nicht, (2) Zusatz-Item passt nicht → Warnung „Schwerpunkt Rücken: 8 von 10 Sätzen – mehr geht mit mehr Zeit oder einem weiteren Krafttag“ [1]. Alle Gruppen mit eigenem Slot ≥ 4.

### 5.6 Oberfläche auf /plan (`web/src/lib/SuggestSheet.svelte`, neu)
- Einstieg: auf /plan unter der Plan-Check-Karte Knopf **„Plan vorschlagen“** (Outline, volle Breite, ≥ 44 px, Icon `wand-sparkles`). Offline deaktiviert mit Unterzeile „Nur online“ (Anlegen braucht Netz; die Vorschau selbst ginge offline, wird aber nicht angeboten, um enttäuschte Erwartungen zu vermeiden).
- **Schritt 1 „Rahmen“** (Sheet-Titel „Plan vorschlagen“): Stepper „Krafttage“ 1–6, Stepper „Ausdauertage“ 0–3, Chips „Minuten je Krafttag“ 30 · 45 · 60 · 75 · 90, Segment „Aufteilung“ (nur bei 2 Krafttagen): „Ganzkörper A/B“ | „Ober/Unter“. Vorbelegt aus `coach`. Zeile „Aus deinem Trainingsprofil: Schwerpunkt Rücken · 1 Einschränkung“ mit Link „Trainingsprofil bearbeiten“. Hinweis: „Es wird nichts geändert, bis du die Routinen anlegst.“ Knopf **„Vorschau zeigen“**. Geänderte Rahmenwerte werden **nicht** ins Profil geschrieben (nur Vorschau).
- **Schritt 2 „Vorschau“:** Kopf: „2 Krafttage · Ganzkörper A/B · je ca. 62 min“ und der Text aus 5.4 Schritt 11. Je Routine eine Karte: Name, „ca. 62 min · 22 Sätze“, Blöcke als Liste; im Übungsblock je Item eine Zeile „A · Beinpresse · 3 × 8–12“ mit Knopf „Warum?“ (44 px) → `WhySheet` mit den Reasons und Quellen. Abschnitt **„Sätze je Gruppe“**: `VolumeTable` mit Spalten „Aktuell | Vorschlag“. Abschnitt **„Plan-Check“**: „Aktuell {n} Hinweise · Vorschlag {m} Hinweise“ – gezählt werden **nur** Items der Kategorien `regel` und `plan` (Info-Items wie `ask_tag`, `push_pull`, `endurance` (b) zählen nicht). Darunter je Prüfung (Vergleich über `id`): „Erledigt: …“ (im Vorschlag keine Prüfung mit dieser `id`), „Bleibt: …“ bzw. „Bleibt als Info: …“ (im Vorschlag noch da, ggf. als Info), „Neu: …“ (nur im Vorschlag, `regel`/`plan`); danach die Info-Items des Vorschlags kompakt. Warnungen oben in einer neutralen Box mit `info`, darunter `notes` als normale Textzeilen. Wochenplan-Vorschau: alle sieben Tage, „Mo Ganzkörper A · Mi Ausdauer (zählt zum Soll) · Fr Ganzkörper B“; Tage aus `replaced`: „Di Ganzkörper → wird Ruhetag“. Schalter „Ausdauertag zählt zum Soll“ (Vorgabe an). Knöpfe: primär **„Als neue Routinen anlegen“**, sekundär „Zurück“.
- **Anlegen:** `createRoutine` je neuer Routine (nacheinander, `own` wächst mit); Fehler → „Nicht angelegt: …“, bereits angelegte bleiben (Liste im Text „Angelegt: Ganzkörper A“). Danach `loadCatalog`, Sheet zeigt **Schritt 3**: OkText „2 Routinen angelegt. Deine bisherigen Routinen bleiben.“ und Karte „Wochenplan übernehmen?“ mit der Wochenplan-Vorschau; Knöpfe **„Übernehmen“** und „Nicht jetzt“. Bestehende Routinen bleiben unverändert.
- **Übernehmen:** neuer Plan = genau die Einträge des Vorschlags (über `planEntry`, mit `routine`, `time`, `optional`). **Alle bisherigen Kraft- und Ausdauertage, die im Vorschlag fehlen, werden Ruhetag** (die Vorschau hat sie als „wird Ruhetag“ gezeigt); Tage des Vorschlags ersetzen alle Einträge des Tags (auch Altdaten mit zwei Einträgen). Speichern über `changePlan(next, 'Wochenplan übernommen')` (bestehender Pfad auf /plan: speichert online, `UndoToast` 5 s „Rückgängig“ stellt den alten Plan exakt wieder her, Soll und Mitteilungen neu); zusätzlich `coach.set({ ...$state.snapshot(coachV), plan_applied: heute })` nur wenn `hasCoach`, beim Rückgängig wieder entfernt. Offline: „Kein Netz – Wochenplan nicht gespeichert“.
- Platz: Sheet einspaltig; Item-Zeilen `grid-template-columns: 28px minmax(0,1fr) 44px`; Tabelle 3 Spalten bei 360 px.

### 5.7 Startpunkt „Ganzkörper A/B“ (Routinen anlegen auf /plan)
`starterOptions` bekommt den Eintrag `{ key: 'ab', label: 'Ganzkörper A/B (zwei Routinen)' }`; `create()` legt bei `ab` **zwei** Routinen an (`starterAB(catalog.exercises, catalog.templates)`; Namen „{Eingabe} A“ / „{Eingabe} B“, ohne Eingabe „Ganzkörper A/B“) und öffnet danach /plan (nicht den Editor) mit Hinweis „2 Routinen angelegt“. `starterAB(exercises, templates, c)` = `suggestPlan({ coach: { v: 1, days: { kraft: 2, ausdauer: 0 }, minutes: 60, missing: c.missing, ...(restrictionsDecided(c) ? { restrictions: c.restrictions } : {}) }, exercises, entries: [], current: { plan: [], list: routines(templates) } }).routines` – also mit den Einschränkungen des Kontos (`restrictionsOf` im Vorschlag: entschiedene genau so, sonst der Rückfall `LEGACY_AVOID`), **nicht** fest `LEGACY_SHOULDER`. Aufruf auf /plan mit `starterAB(catalog.exercises, catalog.templates, $state.snapshot(coachV))`.

### 5.8 Verhalten alter Clients
Neue Routinen sind normale Format-2-Routinen (`createRoutine`: `assignBlockIds`, `format: 2`); keine Dehn-Items, also keine `seconds`-Gefahr. Wochenplan-Einträge haben `routine`/`optional` wie bisher.

### 5.9 Paket-2-Konstante
Ist bis zum Merge eine Startvorlage „Ganzkörper A/B“ als Konstante in Paket 2 gelandet: Konstante entfernen, ihr Test wird zu „`starterAB` liefert genau Tabelle 5.5“, ihr Eintrag in `starterOptions` wird der aus 5.7. Abweichende Werte der Konstante gegenüber 5.5 werden im PR genannt.

### 5.10 Tests (Commit 5)
- **Unit `suggest.test.js` (neu):** Beispiele 5.5 (alle drei) exakt (Keys, Gruppen, Sätze, Wdh, Pausen, Zone-2-Minuten, Plan-Tage, Uhrzeiten, `optional`, `warnings`, `notes`, Plan-Check-Items und Zählung „Aktuell 2 · Vorschlag 0“), ohne IDs; Wochentage: bisher Mo/Mi/Fr Kraft + Sa Ausdauer, Vorschlag 2 + 1 → Mo, Fr Kraft, Sa Ausdauer, `replaced` = [Mi]; bisher Mi Ausdauer, 3 Krafttage → Kraft Mo, Mi, Fr, Ausdauer Sa; Rumpf-Ziele: `bd` fehlt (`missing`) → Tag B Rumpf `pp` „10–12“, nie `plk` mit „8“; legs C hat ein Ziel; `shoulder_indirect` ohne Einschränkung mit dem Satz „Eine eigene Schulterübung …“; ohne entschiedene Einschränkung und ohne check-Block in der aktuellen Routine keine Vorbereitung und keine Klären-Gründe; 1 Krafttag → nur full_a + Warnung `one_day`; 3 → Plan A/B/A; 4 → upper/lower × 2, jede große Gruppe an 2 Tagen; 5/6 → PPL; `prefs.split = 'ober_unter'` bei 2 → Warnung „nur 1×“; Einschränkung `avoid: ['overhead']` → zug_v-Slot entfällt mit Warnung und Plan-Check `leg_pull_push` bleibt erfüllt (zug_h); `missing: ['bp']` → knie v1 = gs; `likes: ['kc']` → bizeps A = kc; `supersets: false` → keine Gruppen; Supersatz-Paare nie gleicher Hauptmuskel (alle Vorlagen, alle Varianten); kein Item mit avoid-Tag; Determinismus; `starterAB` = 5.5 ohne Verlauf (Tabelle identisch, da bp, lz, … schon Rang 1 sind), auch mit `coach = {}` (Rückfall) und mit `missing: ['bp']` → knie v1 = gs; alle Reason-Quellen in `SOURCES` (Erweiterung `sources.test.js`).
- **Unit `budget.test.js`:** `cutPlan` ohne Optionen unverändert (bestehende Tests); `minSets: 2` kürzt 2er-Supersätze nicht; `later` kürzt markierte Supersätze erst nach allen anderen; Zone 2 erst nach allen Sätzen.
- **Unit `routine.test.js`:** `starterOptions` enthält `ab`.
- **E2E `suggest.spec.js` (neu):** /plan → „Plan vorschlagen“ → Rahmen 2/1/60 → „Vorschau zeigen“ → sichtbar „Ganzkörper A“, „Beinpresse · 3 × 8–12“, „Ganzkörper B“, „Goblet-Squat“; „Warum?“ an „Latzug“ zeigt „mit Behandlungsteam klären“; „Als neue Routinen anlegen“ → 2 POST `templates` mit `format: 2`; „Übernehmen“ → `notify.plan` Mo/Fr mit neuen IDs, Mi `optional: false`, keine weiteren Tage, `coach.plan_applied`; „Rückgängig“ → alter Plan exakt. Zweiter Fall mit einem zusätzlichen bisherigen Krafttag Di: Vorschau zeigt „Di … → wird Ruhetag“, nach „Übernehmen“ hat Di keinen Eintrag. Offline: Knopf deaktiviert. Startpunkt „Ganzkörper A/B“ legt 2 Routinen an.
- **E2E `ui.spec.js`:** SuggestSheet Schritt 1–3 bei 360/390 px.

---

## 6. Commit 6 – Steigerung prozentual

### 6.1 Regel (verbindlich)
- **Auslöser (Gewicht × Wdh und Gegengewicht):** Alle Arbeitssätze der letzten Einheit (`isWork`) erreichen **`threshold = top + 1`** Wdh, mit `top = defaultReps(reps)` (obere Grenze eines Bereichs bzw. der Einzelwert). Gleich für Bereiche und Einzelwerte. **Begründung:** ACSM 2009 empfiehlt +2–10 % Last, wenn 1–2 Wdh über der gewünschten Zahl gehen [2]. Der Bericht legt das als „1–2 Wdh über der oberen Grenze“ aus (Abschnitt 6, vom Nutzer freigegeben); `top + 1` ist die untere Kante davon. **Änderung gegenüber heute (begründet):** Bisher reichte das Erreichen der oberen Grenze (12–15: jetzt 16 statt 15; Einzelwert 12: jetzt 13). Dieselbe Formulierung steht im Tipp `stagnation` (4.4) und im Vorschau-Text des Planvorschlags (5.4 Schritt 11); CLAUDE.md „Steigerungsvorschlag“ wird in Commit 7 angepasst.
- **Gewicht × Wdh:** `from` = schwerstes Gewicht der letzten Einheit. Kleinster Schritt `step = loadStep(key)` (6.2). Kandidat = kleinstes erreichbares Gewicht `L > from` mit `L ≥ from × 1,02`. Ist `L ≤ from × 1,10` (mit 1e-9 Toleranz) → Vorschlag `L` mit `pct = round((L / from − 1) × 100)` [2]. Sonst (Schritt zu grob, z. B. 15 kg am Kabel mit 2,5-kg-Schritt = 17 %): **„Erst Wdh steigern“** – Faustregel (F), steht im Bericht 6 ohne Quelle („Bei Kabel und Kurzhanteln: erst Wdh steigern, dann den kleinsten Gewichtsschritt“). Vorschlag `{ type: 'reps', kg: from, reps: top + 2 }` (Ziel `top + 2`: G); erreichen alle Sätze `top + 2`, dann `L` (kleinster Schritt) mit Kennzeichnung `big: true` („mehr als 10 %, kleinster Schritt“). Im Code-Kommentar beide Kennzeichnungen.
- **Gewicht × Wdh mit 0 kg** (z. B. Hüftheben ohne Zusatzgewicht, 2.3): Haben alle Arbeitssätze 0 kg, gilt der Eigengewicht-Zweig (G). Gemischt 0 und > 0: kein Vorschlag wie bisher.
- **Erreichbar:** Scheiben-Übung (`plateSetup`) → über `loadFor(target, setup, avail)` (exakt, sonst `above`); sonst Raster `from + k × step` (k ≥ 1).
- **Gegengewicht:** Auslöser `top + 1` wie oben; ein Schritt weniger Unterstützung (`from − step`), mit `step = loadStep(key)` statt fest 2,5 (G: die wirksame Last hängt vom Körpergewicht ab; ein Schritt ist bei üblichen Gewichten im Bereich 2–10 %).
- **Eigengewicht und Zeit:** unverändert (Auslöser obere Grenze, Ziel +2 Wdh bzw. +5 s). Die 2–10-%-Regel [2] betrifft die Last; hier gibt es keine (G).
- **Übernehmen:** setzt kg (bzw. Wdh) und Wdh auf `bottom` wie bisher; nichts automatisch.
- **Rückstufung (Paket 2):** Schritt = `loadStep(key)` statt fest 2,5 (`regressionHint(…, { step })`), Regel sonst unverändert.
- **Aufwärmsätze (Paket 2):** `warmupSets(workKg, snap)` bekommt von der Einheit für Übungen **ohne** Scheiben `snap = (raw) => Math.max(step, Math.round(raw / step) * step)` mit `step = loadStep(key)` (bisher festes 2,5-Raster); mit Scheiben unverändert `snapDown`. `warmupSets` selbst bleibt rein; sein Rückfall ohne `snap` bleibt 2,5.
- **Kein 1RM** (Bericht/Fachliches: bei 12–15 Wdh ungenau).

### 6.2 Gewichtsschritte – Migration `backend/pb_migrations/1796918700_user_load_steps.js`
```js
// load_steps: kleinster Gewichtsschritt je Übung { "<übungs-key>": kg } für Geräte ohne Scheiben
// (Steckgewicht, Kurzhanteln). Für Scheiben-Übungen gilt der Scheibenrechner (users.plates).
// Eigenes Feld, weil ältere Clients users.plates beim Schreiben auf { base, sides } normalisieren.
migrate((app) => { const u = app.findCollectionByNameOrId("users"); u.fields.add(new JSONField({ name: "load_steps", maxSize: 10000 })); app.save(u); },
        (app) => { const u = app.findCollectionByNameOrId("users"); u.fields.removeByName("load_steps"); app.save(u); });
```
`web/src/lib/steps.js` gibt es schon (Plan → Schritte) → neue Datei **`web/src/lib/loadsteps.js`**:
```js
export const STEP_CHOICES = [0.5, 1, 1.25, 2, 2.5, 5, 7, 10]; // 7/10: Steckgewichte mancher Maschinen
export const DEFAULT_STEP = 2.5;
export const loadSteps = userField('load_steps', {}, validSteps); // ≤ 200 Keys, Werte aus STEP_CHOICES
/** Kleinster Schritt: Scheiben-Übung → sides × kleinste verfügbare Scheibe; sonst load_steps[key]; sonst 2,5. */
export function loadStep(key, { plates = platesField.get(), steps = loadSteps.get() } = {})
export function setLoadStep(key, kg /* null = Standard */)
/** Kleinstes erreichbares Gewicht L > from mit L ≥ min (Scheiben über loadFor, sonst Raster). */
export function nextLoad(from, min, { key, plates, steps })
```
`data.js:progressionHint(lastSets, reps, { tracking, assisted, step, next })` – `next(from, min)` liefert das erreichbare Gewicht (Einheit übergibt `nextLoad` mit Key; Tests übergeben eigene Funktionen; Vorgabe: Raster mit `step`). Rückgabe für Gewicht `{ from, kg, pct, big, reps, top, threshold, assisted }`, für „erst Wdh“ `{ type: 'reps', kg, top, reps, threshold, why: 'step' }`. `PROGRESSION_STEP_KG` entfällt als feste Steigerung (bleibt nur als `DEFAULT_STEP`-Alias für alte Importe).

### 6.3 Einheit
- `hintTitle`: unverändert „Steigern auf 62,5 kg“; neu bei `big`: „Steigern auf 17,5 kg“; „erst Wdh“: „Erst mehr Wdh: Ziel 17“.
- `hintWhy`: Gewicht „Letztes Mal alle Sätze mit mindestens {threshold} Wdh · +{pct} % (Empfehlung 2–10 %)“; `big`: „Kleinster Schritt, +{pct} % – mehr als die empfohlenen 2–10 %“; „erst Wdh“: „Der kleinste Schritt ({step} kg) wäre +{pct} % – erst Wdh steigern“.
- Der kg-Stepper (`STEP.kg`) nutzt `loadStep(it.key)` statt fest 2,5; die Aufwärmsätze runden auf dasselbe Raster (6.1). `loadStep` liest den `$state`-Spiegel von `loadSteps` (über `.on()`), damit eine Änderung im Sheet sofort wirkt.
- Sheet „Verlauf und Notiz“ (Paket 2, Abschnitt Scheibenrechner): bei Gewicht × Wdh **ohne** Scheiben-Einrichtung und bei Gegengewicht neue Zeile **„Kleinster Gewichtsschritt“** mit Chips aus `STEP_CHOICES` (≥ 44 px, Vorgabe 2,5 markiert), Hinweis „Steckgewicht oder Hantelsprung am Gerät. Danach richtet sich der Steigerungsvorschlag.“ Bei Scheiben-Übung stattdessen Text „Schritt aus den Scheiben: 2,5 kg (2 × 1,25)“. Speichern sofort (`setLoadStep`).
- Kein Hinweis-Text nennt die Quelle als Link; „Warum?“ am Steigerungshinweis ist nicht Teil dieses Pakets.

### 6.4 Verhalten alter Clients
Alte Clients rechnen weiter +2,5 kg ab der oberen Grenze und ignorieren `load_steps`. Unterschiedliche Vorschläge auf altem und neuem Gerät sind möglich, bis zum Update; nichts wird automatisch übernommen.

### 6.5 Tests (Commit 6)
- **Go:** `has("users", …, "load_steps")`.
- **Unit `data.test.js`:** 60 kg, 12–15, alle 16 → 62,5 (pct 4); **alle 15 → null (neu)**; 150 kg → 155 (152,5 wäre < 2 %); 25 kg → 27,5 (10 % genau, erlaubt); 15 kg Schritt 2,5, alle 16 → „erst Wdh“ Ziel 17; alle 17 → 17,5 `big`; Schritt 1,25, alle 16 → 16,25 (pct 8); Einzelwert „12“ mit [12, 12] → null, [13, 13] → Vorschlag; Gewicht × Wdh mit 0 kg × [15, 15] → `{ type: 'reps', reps: 17 }` (bisheriger Test „ohne Gewicht kein Vorschlag“, Zeile 92, wird dazu umgeschrieben); bestehende Tests mit „alle an der oberen Grenze“ (Zeilen 88–91, 100, 179) auf `top + 1` umstellen; `warmupSets(40, snap mit Schritt 5)` → 20 × 10, 30 × 5; Scheiben (Stange 20, beidseitig, avail mit 1,25) 62,5 → 65; Gegengewicht Schritt 5 → −5; Drop-/Aufwärmsätze ignoriert (Paket-2-Test bleibt); Eigenschaftstest: Vorschlag immer > from und (ohne `big`) ≤ +10 %; Rückstufung mit Schritt 5 → −5.
- **Unit `loadsteps.test.js` (neu):** `validSteps` (7 und 10 erlaubt, 3 nicht), `loadStep` (Scheibe vor Eintrag vor Standard), `nextLoad`.
- **Unit `account.test.js`:** `tl-load_steps` wird beim Kontowechsel gelöscht; offline geändert zählt es in `pendingUserFields()`.
- **E2E `studio.spec.js`:** Vorbelegte Einheit Bizeps-Curls am Kabel 15 kg × 16, 16, 16 (12–15) → Karte „Erst mehr Wdh: Ziel 17“; im Verlauf-Sheet „Kleinster Gewichtsschritt“ 1,25 → Karte „Steigern auf 16,25 kg“; `db.patches` enthält `load_steps.bi = 1.25`. Beinpresse 60 × 16 → „Steigern auf 62,5 kg“ und Unterzeile „+4 %“; 60 × 15 → kein Steigerungshinweis. Bestehende Erwartungen `studio.spec.js:91` und `ui.spec.js:360` („Steigern auf 62,5 kg“) bekommen Vorwerte mit 16 Wdh.

---

## 7. Commit 7 – Doku

**CLAUDE.md, Struktur:** neue Dateien `volume.js`, `coach.js`, `plancheck.js`, `tips.js`, `sources.js`, `suggest.js`, `loadsteps.js`, `VolumeTable.svelte`, `PlanCheck.svelte`, `WhySheet.svelte`, `TipCard.svelte`, `TipLine.svelte`, `SuggestSheet.svelte`, `RestrictionSheet.svelte`, Route `einstellungen/training/`; Ergänzungen in `data.js` (Katalogfelder, `progressionHint` prozentual), `exercises.js` (`PATTERNS`, `patternOf`, `stressOf`, `stressWarning`), `routine.js` (Startpunkt `ab`), `budget.js` (`cutPlan`-Optionen `minSets`/`later`), `ExercisePicker.svelte` (Modus `select`), `+layout.svelte` (Seiteneffekt-Importe), `auswertung` (Sätze je Gruppe), `plan` (Plan-Check, Plan vorschlagen), `einstellungen` (Trainingsprofil, Tipps), Testlisten (`volume`, `coach`, `plancheck`, `tips`, `sources`, `suggest`, `loadsteps`; `coach.spec.js`, `plancheck.spec.js`, `tips.spec.js`, `suggest.spec.js`).

**Datenmodell:** `exercises` + `pattern` (12 Werte), `primary` (Muskel-Key), `stress` JSON (Tags); `users` + `coach` JSON (Schema 2.6), `tips` JSON (4.2), `load_steps` JSON.

**Regeln → Alte Clients:** „`exercises.pattern/primary/stress` nur additiv; der Client leitet fehlende Werte ab (`patternOf`, `primaryOf`, `stressOf`). Gewichtsschritte nicht in `plates` (ältere Clients normalisieren es).“ **Neue Regel:** „Jedes neue `userField` braucht einen Seiteneffekt-Import in `+layout.svelte`.“ **Neue Regel:** „Gesundheitsdaten (`users.coach`) nie in Push-Texte, CSV oder Apple Health; Tipps nie als Mitteilung.“ **Neue Regel:** „Fachliche Regeln nur mit geprüfter Quelle aus `sources.js` oder als Gestaltungsentscheidung/Faustregel im Code markiert.“

**Fachliches:** Schulter-Absatz ersetzen: „Die bisherigen Schulter-Ausschlüsse der App sind jetzt Daten: Einschränkung ‚Schulter, operiert‘ mit Meiden = Dips, hinter dem Nacken, tiefe Brustdehnung, breites Drücken, Drücken über Kopf; Nur Hinweis = Arm über Schulterhöhe (Latzug), Abspreizen mit Außenrotation. Solange im Trainingsprofil nicht entschieden ist, gelten nur die Meiden-Tags (wie bisher, auch für andere Konten); die Einschränkung steht als Vorschlagskarte im Profil und wird erst mit ‚Übernehmen‘ gespeichert. ‚Trainingsprofil löschen‘ hinterlässt einen Grabstein, die Regel kommt nicht zurück. Was erlaubt ist, entscheidet das Behandlungsteam; die App fragt das im Trainingsprofil ab.“ Neue Punkte: Sätze je Muskelgruppe (Haupt 1/Neben 0,5, große Gruppen, Soll/Ist), Trainingsprofil, Plan-Check (Tabelle 3.2 in Kurzform), Tipps (Katalog-Kurzform, Anti-Spam, nie Push), Planvorschlag (A/B-Regeln, nichts automatisch, Mittwoch-Ausdauer als Vorschlag zum Soll), Steigerung (Absatz „Steigerungsvorschlag“ ersetzen: „Haben beim letzten Mal alle Arbeitssätze die obere Wdh-Grenze um mindestens 1 überschritten (Einzelwert: + 1), schlägt die Karte +2–10 % vor, auf den kleinsten erreichbaren Schritt (Scheiben bzw. ‚Kleinster Gewichtsschritt‘ je Übung) [ACSM 2009]. Ist schon der kleinste Schritt mehr als 10 %, erst Wdh bis obere Grenze + 2 (Faustregel/Setzung), dann der kleinste Schritt. Gegengewicht: ein Schritt weniger Unterstützung. Gewicht × Wdh mit 0 kg und Eigengewicht: ‚Mehr Wdh: Ziel <obere Grenze + 2>‘ ab der oberen Grenze; Zeit: ‚Länger halten: <max + 5> s‘. Übernehmen setzt kg und Wdh auf die untere Grenze; nichts wird automatisch geändert.“), neue Übungen (7, allgemeines Trainingswissen, nicht fachlich geprüft), „kein Bauchprogramm als Pflicht“, Ziel-Absatz um Bericht-Stand ergänzen. Steigerungsvorschlag-Absatz und Kennzahlen-Absatz anpassen.

**Deployment:** Smoke-Test „38 Übungen (12 im Standardplan + 14 Alternativen + Unterarmstütz und 4 Dehnungen + 7 Trainer-Paket)“.

**README:** „Stand“: Haken „Trainer: Sätze je Muskelgruppe, Trainingsprofil, Plan-Check, Tipps mit Quellen, Planvorschlag, prozentuale Steigerung“; Datenmodell-Kurzfassung; Datenschutz-Absatz (Gesundheitsdaten nur am eigenen Konto, löschbar).

**Vollprüfung wie Paket 2 C4:** Dateiliste, Signaturen, Migrationsnamen, Smoke-Zahlen, Testlisten gegen den Code; Abweichungen im selben Commit korrigieren und im PR nennen. Kein Code in diesem Commit.

---

## 8. Übersicht Dateien

| Datei | Neu/Änderung | Commit |
|---|---|---|
| `web/src/lib/volume.js`, `VolumeTable.svelte` | neu | 1 |
| `routes/auswertung/+page.svelte` | Sätze je Gruppe (1), Soll-Spalte (3), Tipps (4) | 1, 3, 4 |
| `backend/pb_migrations/1796918400_exercise_traits.js`, `1796918500_exercise_catalog_2.js`, `1796918600_user_coach_tips.js` | neu | 2 |
| `backend/push/routines_test.go` | Felder, 38, `TestUsersPrivate` | 2, 6 |
| `.github/workflows/image.yml` | 38 | 2 |
| `web/src/lib/coach.js`, `RestrictionSheet.svelte`, `routes/einstellungen/training/+page.svelte` | neu | 2 |
| `web/src/lib/data.js` | Katalogfelder (2), `progressionHint` (6) | 2, 6 |
| `web/src/lib/exercises.js`, `ExerciseForm.svelte`, `ExerciseInfo.svelte`, `ExercisePicker.svelte` | Muster/Hauptmuskel/Belastung, `stressOf`, Picker-Modus `select` (2), Flags (3) | 2, 3 |
| `web/src/routes/+layout.svelte` | Seiteneffekt-Importe `coach` (2), `tips` (3), `loadsteps` (6) | 2, 3, 6 |
| `web/src/lib/budget.js` | `cutPlan`-Optionen `minSets`, `later` | 5 |
| `routes/einstellungen/+page.svelte` | Trainingsprofil (2), Tipps (4) | 2, 4 |
| `web/tests/helpers/seed.js` | FILES | 2 |
| `web/tests/unit/data.test.js`, `exercises.test.js`, E2E mit Picker-/A–Z-Reihenfolge | 38 Übungen, `weight_reps` 27 (2); Steigerung `top + 1` (6) | 2, 6 |
| `web/src/lib/plancheck.js`, `PlanCheck.svelte`, `WhySheet.svelte` | neu | 3 |
| `routes/plan/+page.svelte`, `routes/plan/routine/+page.svelte` | Plan-Check, Kopfzeile (3), Vorschlag (5) | 3, 5 |
| `web/src/lib/tips.js` | Grundgerüst (3), vollständig (4) | 3, 4 |
| `web/src/lib/sources.js`, `TipCard.svelte`, `TipLine.svelte` | neu | 4 |
| `routes/+page.svelte`, `SessionSummary.svelte`, `routes/einheit/+page.svelte` | Tipps (4), Schritt/Hinweis (6) | 4, 6 |
| `web/src/lib/suggest.js`, `SuggestSheet.svelte` | neu | 5 |
| `web/src/lib/routine.js` | Startpunkt `ab` | 5 |
| `backend/pb_migrations/1796918700_user_load_steps.js`, `web/src/lib/loadsteps.js` | neu | 6 |
| `CLAUDE.md`, `README.md` | Doku | 7 |

Keine neuen Abhängigkeiten. Neue Lucide-Icons nur per Einzelimport (`@lucide/svelte/icons/<name>`), alle in 1.74.0 als `.svelte` mit Typen vorhanden (geprüft): `clipboard-list`, `clipboard-check`, `shield-exclamation-point`, `shield-question-mark`, `shield`, `lightbulb`, `footprints`, `wand-sparkles`, `scale`, `info`, `heart-pulse`, `trending-up`, `sparkles`, `ellipsis`, `check`. **Nicht** `shield-alert`/`shield-question` (nur Aliase ohne `.svelte.d.ts`). Go-Code ändert sich nicht, nur Tests.

---

## 9. Datenschutz (Bericht 7.6, verbindlich)
- `users.coach` und `users.tips` nur am eigenen Konto (Go-Test `TestUsersPrivate`), lokal in `tl-coach`/`tl-tips` (Kontodaten, beim Kontowechsel/Abmelden gelöscht).
- **Nie** in: Web-Push- oder lokale Mitteilungstexte (`push.js`, `localNotify.js`, `scheduled.go` lesen `coach`/`tips` nicht – Test), CSV (`toCsv` unverändert – Test), Apple Health (`health.js` unverändert – Test: `writeSession`-Aufruf enthält keine Profilschlüssel).
- Freitext nur in `restrictions[].note` (optional, 200 Zeichen). Jeder Teil löschbar (Einschränkung einzeln, alle Einschränkungen, ganzes Profil; Tipp-Zustand über „zurücksetzen“). „Trainingsprofil löschen“ schreibt den Grabstein `{ v: 1, cleared: true, restrictions: [] }` – keine Gesundheitsdaten, und weder Vorschlagskarte noch Rückfall-Hinweise kommen zurück (Unit-Test 2.10).
- Gesundheitsangaben (Einschränkungen) werden nur mit einer eigenen Handlung gespeichert (Übernehmen, Hinzufügen, Bearbeiten), nie nebenbei; ohne Entscheidung keine Hinweise, die eine Einschränkung unterstellen (2.6.1).
- Keine externen Anfragen mit Profildaten; Quellen-Links öffnen nur die Quelle (ohne Parameter).

## 10. Abnahme am Gerät (nach dem Merge)
- Trainingsprofil einmal ausfüllen und die Vorschlagskarte „Schulter · operiert“ bewusst übernehmen (danach anpassen) oder nicht übernehmen (was erlaubt ist, entscheidet das Behandlungsteam).
- Plan-Check auf /plan lesen; „Zum Soll zählen“ für Mittwoch nur bei Zustimmung.
- „Plan vorschlagen“ mit 2/1/60 durchspielen, Vorschau gegen Bericht 6 halten, Routinen anlegen, Wochenplan erst nach Prüfung übernehmen.
- Am Kabel den Gewichtsschritt je Gerät eintragen und den Steigerungsvorschlag gegen das echte Steckgewicht prüfen; beachten, dass er jetzt erst bei 1 Wdh über der oberen Grenze kommt.

## 11. Umgang mit der Kritik

Alle 37 Punkte der Mängelliste sind geprüft (gegen Code `be4fdee`/`ff05dd4`, Bericht und Entscheidungen) und eingearbeitet:

| Punkt | Wo |
|---|---|
| 1 Rücken 9 in Commit 1 | 1.4, 2.2, 2.10 |
| 2 Rücken 15,5 | 5.5 Schritt 7 |
| 3 Schultern unter 4 | 5.4 Schritt 7, 5.5 (`notes: [shoulder_indirect]`) |
| 4 `push_pull` im Vorschlag, Zählung | 5.5, 5.6 |
| 5 Auslöser `top + 1`, (F)/(G) | 6.1, 4.4 `stagnation`, 5.4 Schritt 11, 7 |
| 6 Kürzen wie Paket 2, Verlängern zuletzt | 5.4 Schritte 6/7b, 5.5 (teilweise, s. u.) |
| 7 „frei“ = ganze Woche | 5.4 Schritt 7, 5.5 |
| 8 Ziele der Rumpf-Slots | 5.2 `defaultTarget`, 5.3 |
| 9 Tageswahl, Übernehmen ersetzt alles | 5.4 Schritt 10, 5.6 |
| 10 Rumpf-Tag nur mit Rumpf-Übung | Abschnitt 0, 1.2, 3.2, 3.7 |
| 11 Schwerpunkt je Hauptmuskel, über 20 je Muskel | Abschnitt 0 `FOCUS_UNITS`, 3.2, 5.4 (teilweise, s. u.) |
| 12 `one_day` | 3.2 |
| 13 `clearance` | 4.4 |
| 14 `soll_missed` | 4.4 |
| 15 `loaded_flexion` | 2.6 |
| 16 überdehnte Aussagen | 2.6 `defaultKraftDays`, 3.2 `sitting_core`, 4.4 `streak`/`often_failure`/`far_from_failure`, 5.4 Schritt 11 |
| 17 Ø über abgeschlossene Wochen | 1.2 `avgVolume`, 1.3, 3.5 |
| 18 `fatigue`, `shoulder_rise`, `endurance_week` | 4.4, 4.5 |
| 19 Rückfall nur Meiden, Vorschlagskarte | 2.6, 2.6.1, 2.9, 5.4 Schritt 5 |
| 20 Grabstein | 2.6, 2.10, 9 |
| 21 `starterAB` mit Konto-Einschränkungen | 5.7 |
| 22 `stressOf` | 2.1, 2.7, 2.10, 3.2 |
| 23 Layout-Importe | Grundlage, 2.6, 6.5, 8 |
| 24 Go-Test über `CanAccessRecord` | 2.4 |
| 25 Zahlen 27 und Picker-Tests | 2.3, 8 |
| 26 Katalog-2 setzt Felder selbst | 2.1, 2.3, 2.10 |
| 27 `rf` | 2.3 |
| 28 `gb` mit 0 kg | 2.3, 6.1 |
| 29 Texte je Tag | 2.7, 3.2, 3.6, 5.4 |
| 30 Gewichtsschritte, Aufwärmsätze, 7/10 kg | 6.1, 6.2, 6.3 |
| 31 `phaseKey` | Abschnitt 0, 1.2, 3.1, 3.5 |
| 32 Svelte 5 | 1.3, 2.6, 2.9, 3.3, 4.3, 5.4 Schritt 13, 5.6 |
| 33 Aktion über `changePlan` | 3.2 |
| 34 weniger Hinweise | 3.2 (`endurance`, `ask_tag` gesammelt), 4.3 |
| 35 Icons | Grundlage, 3.2, 3.6, 8 |
| 36 Picker-Modus `select` | 2.9 |
| 37 E2E unabhängig vom Wochentag | 1.4, 4.7, alle Unit-Tests mit festem `now` |

### Abgelehnte Kritik

**Punkt 6, Teil „Beispiel 3: das Ergebnis bleibt Aufwärmen 5, Supersatz D mit 2 Sätzen, Zone 2 15“ – abgelehnt.** Die Reihenfolge von Paket 2 ist übernommen (Aufwärmen → Sätze → Zone 2, über `cutPlan` selbst). Mit ihr ist das genannte Ergebnis aber falsch: Nach Aufwärmen 5 (3405 s) und Supersatz D (3255 s) fehlen noch 255 s bis 50 min. In Paket-2-Reihenfolge kommen jetzt die übrigen Supersätze dran, nicht Zone 2. Ergebnis ist Tag A mit 2 Sätzen in allen Supersätzen und Zone 2 20 min (2910 s), so in 5.5 gerechnet. Zone 2 vor den Schwerpunkt-Sätzen zu kürzen, wäre eine zweite Abweichung von Paket 2 gegen die Vorgabe „Ausdauer zuerst“. Bleiben dürfen nur die Untergrenze von 2 Sätzen [1] und „Schwerpunkt zuletzt“, beide als dokumentierte Optionen von `cutPlan`.

**Punkt 11, Teil „Schwerpunkt je Hauptmuskel“ für Rücken – nicht wörtlich übernommen.** Übernommen ist: „über 20“ nur je Muskel, und der Schwerpunkt ist das Minimum über Einheiten (Arme = min(Bizeps, Trizeps), Beine & Gesäß = min(Quadrizeps, Gesäß, Beinbeuger)). Rücken bleibt aber **eine** Einheit aus Latissimus und oberem Rücken. Bericht 6 führt „Rücken (Lat + oberer)“ ausdrücklich als eine Muskelgruppe mit 12 Sätzen gegen die 10 aus [1]. Strikt je Muskel ergäbe min(Lat 9, oberer Rücken 6) = 6. Dann würde das freigegebene Beispiel aus Bericht 6 bei Schwerpunkt Rücken eine Warnung und ein Zusatz-Item bekommen, das zeitlich nicht passt. Damit stünde es im Widerspruch zum Bericht, den der Nutzer freigegeben hat. Die Einteilung ist als (G) markiert.

Alle übrigen Punkte sind vollständig übernommen. Eine Klarstellung zu Punkt 5: `top + 1` gilt für die Lastregel (Gewicht × Wdh, Gegengewicht, Bereiche und Einzelwerte). Eigengewicht und Zeit haben keine Last; auf sie bezieht sich [2] nicht, deshalb bleiben sie unverändert (6.1).

