import '../helpers/tz.js';
import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import { routineLabel } from '../../src/lib/routineName.js';
import assert from 'node:assert/strict';
import {
	planUpdate, slotOf, isOwnRoutine,
	WINDOW, HITS, ZONE2_FLOOR, ZONE2_MAX, MIN_SETS, FOCUS_ITEM_MAX
} from '../../src/lib/planupdate.js';
import { applyChanges, applyPlanChanges, validUpdKey, appliedMarks } from '../../src/lib/planApply.js';
import { routineFingerprint } from '../../src/lib/plantrace.js';
import { goalFromPlan } from '../../src/lib/goal.js';
import { planEntry } from '../../src/lib/notify.js';
import { validateRoutine, toForm } from '../../src/lib/routine.js';
import { planCheck } from '../../src/lib/plancheck.js';
import { closedChecks } from '../../src/lib/planupdateView.js';
import { patternOf } from '../../src/lib/exercises.js';
import { loadSeed, fakeApp, runMigration } from '../helpers/seed.js';

beforeEach(() => localStorage.clear());

const NOW = new Date(2026, 11, 2, 12, 0); // Mittwoch, 2. 12. 2026 (Wien)
const seed = loadSeed();
const exercises = seed.exercises;
const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));

function migrated() {
	const out = loadSeed();
	out.users = [{ id: 'u1', phase_log: [{ phase: 'b', from: '2000-01-03' }] }];
	runMigration('1796745800_routines_data.js', fakeApp(out));
	return out.templates.filter((t) => t.user === 'u1');
}
const own = migrated();
const kraftR = own.find((t) => t.kind === 'kraft');
const ausdauerR = own.find((t) => t.kind === 'ausdauer');
const STANDARD = [
	planEntry(1, '16:00', kraftR, false),
	planEntry(3, '08:00', ausdauerR, true),
	planEntry(5, '16:00', kraftR, false)
];
const GOAL = [{ from: '2000-01-03', kraft: 2, zone2: 40 }];

/** Zeitpunkt k Wochen vor der laufenden (k = 0: Woche ab Mo 30. 11.), dow 0 = Montag, Ortszeit Wien. */
const wk = (k, dow = 0, h = 16, m = 0) => new Date(2026, 10, 30 - 7 * k + dow, h, m).toISOString();
const days = (n, h = 16) => { const d = new Date(NOW); d.setDate(d.getDate() - n); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const ws = (key, kg, reps, n = 1, extra = {}) => Array.from({ length: n }, () => ({ key, kg, reps, seconds: 0, type: '', failure: false, rpe: 0, ...extra }));
const fullSets = (kg = 50, reps = 12) => ['bp', 'lz', 'br', 'ru', 'bi', 'tr', 'hy'].flatMap((k) => ws(k, kg, reps, 3));
const tr = (r, extra = {}) => ({ v: 1, rv: routineFingerprint(r), ...extra });
let n = 0;
const ent = (started, r, extra = {}) => ({
	id: `e${n++}`, started, name: r?.name || '', kind: r?.kind || 'kraft', phase: '', shoulder: 0, rpe: 0, duration: 60, hrAvg: 0, hrMax: 0,
	template: r?.id || '', setsPlanned: 0, prepDone: ['ar', 'pa', 'fp'], planTrace: r ? tr(r) : null, pending: false,
	sets: r?.kind === 'kraft' ? fullSets() : [], cardio: r ? [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 20 }] : [], ...extra
});
const mk = (id, blocks, extra = {}) => ({ id, name: id, kind: 'kraft', format: 2, user: 'u1', archived: false, updated: '2026-11-01 10:00:00.000Z', blocks, ...extra });
const setsBlock = (items, extra = {}) => ({ id: 'kraft', type: 'sets', name: 'Übungen', optional: false, minutes: 30, items, ...extra });
const item = (id, exercise, sets = 3, reps = '12–15', extra = {}) => ({ id, exercise, sets, reps, rest: 60, ...extra });

const run = (entries, extra = {}) => planUpdate({ list: own, exercises, coach: {}, goalLog: GOAL, plan: STANDARD, entries, tips: {}, now: NOW, legacy: false, profile: {}, phaseKey: 'b', ...extra });
const all = (res) => [...res.routines.flatMap((r) => r.changes), ...res.week];
const rows = (res, sig) => all(res).filter((x) => x.signal === sig);
const weekly = (k0 = 1, count = 4, f = (k) => [ent(wk(k, 0), kraftR), ent(wk(k, 4), kraftR)]) => Array.from({ length: count }, (_, i) => f(k0 + i)).flat();

// ---------- Grundlagen ----------

test('isOwnRoutine/slotOf: nur eigene aktive Routinen im Format 2; Platz aus Muster bzw. Muster + Hauptmuskel', () => {
	assert.ok(isOwnRoutine(kraftR));
	assert.ok(!isOwnRoutine({ ...kraftR, archived: true }));
	assert.ok(!isOwnRoutine({ ...kraftR, user: '' }));
	assert.ok(!isOwnRoutine({ ...kraftR, format: 0 }));
	assert.equal(slotOf(byKey.bp), 'knie');
	assert.equal(slotOf(byKey.bi), 'arm:bizeps');
	assert.equal(slotOf(byKey.bbm), 'bein_iso:beinbeuger');
	assert.equal(slotOf(byKey.fp), null);
	assert.equal(slotOf(byKey.dh_hb), null);
	assert.equal(slotOf({ key: 'x', kind: 'kraft' }), null);
});

test('ohne Einheiten: keine Kopfzeile, keine Daten-Signale, Zähler je Routine', () => {
	const res = run([]);
	assert.equal(res.head, null);
	// ohne Daten nur Zeilen ohne Mindestdaten: im Standardplan die Plan-Check-Lücke Rumpf (S25)
	assert.deepEqual(all(res).map((x) => x.key), [`S25:${kraftR.id}:kraft:plk`]);
	assert.deepEqual(res.routines.map((r) => r.id).sort(), [kraftR.id, ausdauerR.id].sort());
	assert.deepEqual(res.routines.find((r) => r.id === kraftR.id).data, { entries: 0, traced: 0, unknown: 0, older: 0, needed: 3 });
});

test('Datenauswahl: Einheiten vor der letzten Änderung (anderes rv) und ohne Spur zählen nicht für Routinen-Signale', () => {
	const old = weekly(1, 4, (k) => [ent(wk(k, 0), kraftR, { duration: 95, planTrace: { v: 1, rv: 'f1:0000000000000000' } }), ent(wk(k, 4), kraftR, { duration: 95, planTrace: null })]);
	const res = run(old);
	assert.deepEqual(rows(res, 'S7'), []);
	assert.deepEqual(res.routines.find((r) => r.id === kraftR.id).data, { entries: 8, traced: 0, unknown: 4, older: 4, needed: 3 });
	assert.deepEqual(res.skipped, { unknown: 4, older: 4 });
});

test('Fingerabdruck: Umbenennen, Sortieren, Archivieren ändern rv nicht; Sätze oder Übung schon', () => {
	const fp = routineFingerprint(kraftR);
	assert.equal(routineFingerprint({ ...kraftR, name: 'Neu', sort: 9, archived: true, updated: 'x' }), fp);
	const more = structuredClone(kraftR);
	more.blocks[2].items[0].sets = 4;
	assert.notEqual(routineFingerprint(more), fp);
	const swapped = structuredClone(kraftR);
	swapped.blocks[2].items[0].exercise = 'gs';
	assert.notEqual(routineFingerprint(swapped), fp);
});

// ---------- S1, S2 ----------

test('S1: gemiedene Belastung → Tausch gegen den nächsten Kandidaten, Item bleibt, vorab angehakt', () => {
	const coach = { v: 1, restrictions: [{ area: 'ruecken', side: '', kind: 'chronisch', avoid: ['loaded_flexion'], ask: [] }] };
	const res = run([], { coach });
	const [s1] = rows(res, 'S1');
	assert.equal(s1.key, `S1:${kraftR.id}:kraft-hy-6`);
	assert.equal(s1.title, 'Hyperextension → Hüftheben am Boden (Glute Bridge)');
	assert.equal(s1.cat, 'sicherheit');
	assert.equal(s1.checked, true);
	assert.deepEqual(s1.edits, [{ type: 'swap', blockId: 'kraft', itemId: 'kraft-hy-6', from: 'hy', to: 'gb' }]);
	assert.deepEqual(s1.sources, ['eigen', 'G']);
	const done = applyChanges(kraftR, [s1], exercises);
	assert.ok(done.ok);
	assert.equal(done.routine.blocks.find((b) => b.id === 'kraft').items.find((it) => it.id === 'kraft-hy-6').exercise, 'gb');
});

test('S1: ohne passenden Kandidaten nur „in der Routine tauschen“ (Picker), nie vorab angehakt', () => {
	const coach = { v: 1, restrictions: [{ area: 'schulter', side: '', kind: 'op', avoid: ['overhead'], ask: [] }] };
	const res = run([], { coach });
	const lz = rows(res, 'S1').find((x) => x.key.endsWith('kraft-lz-1'));
	assert.equal(lz.hint, true);
	assert.equal(lz.checked, false);
	assert.deepEqual(lz.picker, { blockId: 'kraft', itemId: 'kraft-lz-1' });
	assert.deepEqual(lz.edits, []);
	// Checkliste (Face Pulls mit abd_er) wird nie geändert
	assert.ok(!rows(res, 'S1').some((x) => x.key.includes('prep-')));
});

test('S1: Bestandskonto ohne Entscheidung nutzt die bisherige Schulterregel, neues Konto nicht', () => {
	const dips = { id: 'xd', key: 'xdips', name: 'Dips am Barren', kind: 'kraft', pattern: 'druck_h', primary: 'brust', muscles: ['brust', 'trizeps'], user: 'u1' };
	const r = mk('rdips', [setsBlock([item('i1', 'xdips'), item('i2', 'ru')])]);
	const ex = [...exercises, dips];
	const legacy = planUpdate({ list: [r], exercises: ex, coach: {}, plan: [planEntry(1, '16:00', r, false)], entries: [], now: NOW, legacy: true });
	const s1 = rows(legacy, 'S1')[0];
	assert.match(s1.reason, /bisherige Schulterregel/);
	assert.deepEqual(s1.sources, ['regel', 'G']);
	assert.equal(s1.edits[0].to, 'br');
	const fresh = planUpdate({ list: [r], exercises: ex, coach: {}, plan: [planEntry(1, '16:00', r, false)], entries: [], now: NOW, legacy: false });
	assert.deepEqual(rows(fresh, 'S1'), []);
});

test('S2: archivierte oder als fehlend markierte Übung → Tausch; fehlende Geräte fallen auch als Kandidat weg', () => {
	const ex = exercises.map((e) => (e.key === 'br' ? { ...e, archived: true } : e));
	const res = planUpdate({ list: own, exercises: ex, coach: { v: 1, missing: ['bpk'] }, plan: STANDARD, entries: [], now: NOW, goalLog: GOAL });
	const s2 = rows(res, 'S2').find((x) => x.key.endsWith('kraft-br-2'));
	assert.equal(s2.edits[0].to, 'lse'); // bpk fehlt, lse ist der nächste
	assert.equal(s2.checked, true);
	assert.match(s2.reason, /Die Übung ist gelöscht\./);
	const missing = run([], { coach: { v: 1, missing: ['ru'] } });
	assert.equal(rows(missing, 'S2')[0].edits[0].to, 'rmb');
});

test('S2: Wechsel Zeit ↔ Wdh setzt den Zielbereich wie im Editor', () => {
	const r = mk('rt', [setsBlock([item('i1', 'bd', 2, '8'), item('i2', 'br')])]);
	const ex = exercises.map((e) => (e.key === 'bd' ? { ...e, archived: true } : e));
	const res = planUpdate({ list: [r], exercises: ex, plan: [planEntry(1, '16:00', r, false)], entries: [], now: NOW });
	const s2 = rows(res, 'S2')[0];
	assert.equal(s2.edits[0].to, 'plk');
	assert.deepEqual(s2.edits[0].reps, { from: '30', to: '45' });
	const done = applyChanges(r, [s2], ex);
	assert.ok(done.ok, JSON.stringify(done.errors));
	assert.equal(done.routine.blocks[0].items[0].reps, '30–45');
});

// ---------- S3 ----------

test('S3: Schulterwert steigt → Übung mit Schulter-Belastung, die neu oder schwerer ist; ohne Kandidat Picker, nicht angehakt', () => {
	const vals = [1, 1, 1, 1, 1, 1, 1, 1, 4];
	const entries = vals.map((v, i) => ent(days(60 - i * 6), kraftR, { shoulder: v, sets: [...ws('lz', i === 8 ? 60 : 50, 12, 3), ...ws('br', 50, 12, 3)] }));
	const coach = { v: 1, restrictions: [{ area: 'schulter', avoid: [], ask: [] }] }; // ohne sie zählt kein Schulterwert (31. 12. 2026)
	const res = run(entries, { coach });
	const s3 = rows(res, 'S3');
	assert.equal(s3.length, 1);
	assert.equal(s3[0].key, `S3:${kraftR.id}:kraft-lz-1`);
	assert.equal(s3[0].checked, false);
	assert.deepEqual(s3[0].picker, { blockId: 'kraft', itemId: 'kraft-lz-1' });
	assert.match(s3[0].reason, /Behandlungsteam/);
	assert.ok(s3[0].sources.includes(51) && s3[0].sources.includes(85) && s3[0].sources.includes('F'));
	// gleich schwer wie vorher: nur allgemeiner Hinweis
	const same = entries.map((e) => ({ ...e, sets: [...ws('lz', 50, 12, 3)] }));
	const hint = rows(run(same, { coach }), 'S3');
	assert.equal(hint.length, 1);
	assert.equal(hint[0].key, 'S3:w:schulter');
	// unter 9 Einheiten nichts
	assert.deepEqual(rows(run(entries.slice(1), { coach }), 'S3'), []);
});

// ---------- S4 ----------

test('S4: Soll 2 verfehlt in 3 von 4 Wochen → Routine kürzen (mind. 2 Sätze), nicht angehakt', () => {
	const entries = [...weekly(1, 1), ...[2, 3, 4].map((k) => ent(wk(k, 0), kraftR))];
	const res = run(entries);
	const [s4] = rows(res, 'S4');
	assert.equal(s4.key, `S4:${kraftR.id}`);
	assert.equal(s4.title, 'Je Übung 1 Satz weniger'); // steht in der Karte der Routine, Name nicht doppelt
	assert.equal(s4.data.lines[0], `Routine: ${routineLabel(kraftR.name)}`); // im Warum-Sheet bleibt die Routine erkennbar
	assert.equal(s4.checked, false);
	assert.equal(s4.edits.length, 7);
	assert.ok(s4.edits.every((e) => e.type === 'sets' && e.from === 3 && e.to === MIN_SETS));
	assert.match(s4.reason, /3 von 4 Wochen/);
	// genau an der Schwelle: 2 von 4 verfehlt → nichts
	assert.deepEqual(rows(run([...weekly(1, 2), ...[3, 4].map((k) => ent(wk(k, 0), kraftR))]), 'S4'), []);
});

test('S4: Soll 3 → ein Kraft-Tag als Bonus (Soll bleibt ≥ 2), Ausdauer-Soll sinkt mit und steht im Text', () => {
	const plan = [...STANDARD, planEntry(4, '16:00', kraftR, false)];
	const goalLog = [{ from: '2000-01-03', kraft: 3, zone2: 60 }];
	const entries = [1, 2, 3, 4].flatMap((k) => [ent(wk(k, 0), kraftR), ent(wk(k, 4), kraftR)]);
	const res = run(entries, { plan, goalLog });
	const [s4] = rows(res, 'S4');
	assert.equal(s4.routineId, null);
	assert.equal(s4.title, `${routineLabel(kraftR.name)} am Donnerstag als Bonus`);
	assert.deepEqual(s4.goal, { before: { kraft: 3, zone2: 90 }, after: { kraft: 2, zone2: 60 } }); // Ausdauer: Aufwärmen 10 + Zone 2 20 je Tag
	assert.equal(res.holdOffer, true);
	assert.equal(run(entries, { plan, goalLog, profile: { birth_year: 1950 } }).holdOffer, false, 'ab 65 kein Halteplan, auch kein Knopf');
	assert.deepEqual(s4.edits, [{ type: 'dayOptional', day: 3 + 1, routine: kraftR.id, from: false, to: true }]);
	assert.ok(s4.data.lines.some((l) => l === 'Soll Ausdauer 90 → 60\u00a0min (Bonus-Tage zählen nicht zum Soll)'));
	const next = applyPlanChanges(plan, [s4], own).plan;
	assert.equal(goalFromPlan(next, own, { exercises }).kraft, 2);
});

test('S4: nur Wochen nach der letzten Planänderung; Pause-Wochen zählen nicht, danach ruht es 2 Wochen', () => {
	const entries = [1, 2, 3, 4].map((k) => ent(wk(k, 0), kraftR));
	assert.equal(rows(run(entries), 'S4').length, 1);
	assert.deepEqual(rows(run(entries, { goalLog: [{ from: '2026-11-09', kraft: 2, zone2: 40 }] }), 'S4'), []);
	assert.deepEqual(rows(run(entries, { coach: { v: 1, plan_applied: '2026-11-10' } }), 'S4'), []);
	// Wochen 2 und 3 leer (Urlaub), danach eine Woche: Wiedereinstieg ruht
	const pause = [1, 4, 5, 6].map((k) => ent(wk(k, 0), kraftR));
	assert.deepEqual(rows(run(pause), 'S4'), []);
	// zwei Wochen später zählt das Fenster wieder über die Wochen mit Einheit
	const later = new Date(2026, 11, 16, 12);
	const back = [...pause, ent(new Date(2026, 11, 7, 16).toISOString(), kraftR)];
	assert.equal(rows(run(back, { now: later }), 'S4').length, 1);
});

test('S4: nachgetragene Einheiten (ohne Spur) zählen für das Soll mit', () => {
	const entries = [1, 2, 3, 4].flatMap((k) => [ent(wk(k, 0), kraftR), ent(wk(k, 4), kraftR, { planTrace: null })]);
	assert.deepEqual(rows(run(entries), 'S4'), []);
});

test('S4: Halteplan nur auf Wunsch und nie ab 65', () => {
	const entries = [1, 2, 3, 4].map((k) => ent(wk(k, 0), kraftR));
	assert.ok(!rows(run(entries), 'S4').some((x) => x.hold));
	// Angebot schon bei Soll 2 (S4 nur als Routinen-Zeile „Kürzen“), nicht ohne S4, nicht ab 65, nicht nach dem Wunsch
	const offer = run(entries);
	assert.equal(offer.week.some((x) => x.signal === 'S4'), false);
	assert.equal(offer.holdOffer, true);
	assert.equal(run([...weekly(1, 4)]).holdOffer, false);
	assert.equal(run(entries, { profile: { birth_year: 1960 } }).holdOffer, false);
	assert.equal(run(entries, { hold: true }).holdOffer, false);
	assert.equal(run(entries, { tips: { v: 1, seen: { 'upd:S4:w:halten': { state: 'never' } } } }).holdOffer, false);
	const hold = rows(run(entries, { hold: true, profile: { birth_year: 1980 } }), 'S4').find((x) => x.hold);
	assert.equal(hold.key, 'S4:w:halten');
	assert.deepEqual(hold.goal.after, { kraft: 1, zone2: 30 });
	assert.match(hold.reason, /unter der Leitlinie/i);
	assert.equal(hold.checked, false);
	assert.ok(!rows(run(entries, { hold: true, profile: { birth_year: 1960 } }), 'S4').some((x) => x.hold));
});

test('S4 (Soll 2): nach dem Übernehmen keine Folgestufe auf denselben Wochen; ohne Spur ruht es über appliedMarks', () => {
	const four = structuredClone(kraftR);
	for (const it of four.blocks[2].items) it.sets = 4;
	const list = (r) => own.map((x) => (x.id === kraftR.id ? r : x));
	const entries = [1, 2, 3, 4].map((k) => ent(wk(k, 0), four));
	const [s4] = rows(run(entries, { list: list(four) }), 'S4');
	assert.ok(s4.edits.every((e) => e.from === 4 && e.to === 3));
	assert.equal(s4.rest, true);
	assert.deepEqual(appliedMarks([s4]), [s4.key]);
	const next = applyChanges(four, [s4], exercises).routine;
	// Einheiten mit Spur: die Änderung ist erkennbar, die Wochen davor zählen nicht mehr
	assert.deepEqual(rows(run(entries, { list: list(next) }), 'S4'), []);
	// ohne Spur ist sie nicht erkennbar: ohne Sperre käme gleich 3 → 2, mit der Sperre aus appliedMarks nicht
	const untraced = entries.map((e) => ({ ...e, planTrace: null }));
	assert.equal(rows(run(untraced, { list: list(next) }), 'S4')[0].edits[0].from, 3);
	const tips = { seen: { [`upd:${s4.key}`]: { state: 'ok', until: new Date(2027, 0, 27).toISOString() } } };
	assert.deepEqual(rows(run(untraced, { list: list(next), tips }), 'S4'), []);
	// drei Wochen nach der Änderung wieder verfehlt: neue Daten, neuer Vorschlag
	const after = [...entries, ...[0, -1, -2].map((k) => ent(wk(k, 0), next))];
	const [again] = rows(run(after, { list: list(next), now: new Date(2026, 11, 23, 12) }), 'S4');
	assert.ok(again.edits.every((e) => e.from === 3 && e.to === MIN_SETS));
	assert.match(again.reason, /3 von 3 Wochen/);
});

// ---------- S5 ----------

test('S5: in 3 von 4 Wochen an einem anderen Tag → verschieben, Uhrzeit = Median auf 15 min; belegter Zieltag nie', () => {
	const plan = [planEntry(1, '16:00', kraftR, false), planEntry(3, '08:00', ausdauerR, true)];
	const goalLog = [{ from: '2000-01-03', kraft: 1, zone2: 20 }];
	const entries = [ent(wk(1, 1, 17, 10), kraftR), ent(wk(2, 1, 17, 20), kraftR), ent(wk(3, 1, 17, 40), kraftR), ent(wk(4, 0, 16), kraftR)];
	const [s5] = rows(run(entries, { plan, goalLog }), 'S5');
	assert.deepEqual(s5.edits, [{ type: 'dayMove', routine: kraftR.id, fromDay: 1, toDay: 2, time: '17:15', fromTime: '16:00' }]);
	assert.equal(s5.title, `${routineLabel(kraftR.name)}: Mo → Di 17:15`);
	const moved = applyPlanChanges(plan, [s5], own);
	assert.deepEqual(moved.plan.find((e) => e.routine === kraftR.id), { day: 2, time: '17:15', kind: 'kraft', routine: kraftR.id, optional: false });
	assert.deepEqual(applyPlanChanges(moved.plan, [s5], own).noop, [s5.key]);
	// Zieltag belegt
	assert.deepEqual(rows(run(entries, { plan: [...plan, planEntry(2, '07:00', ausdauerR, true)], goalLog }), 'S5'), []);
	// zwei Plan-Tage (Standard) oder Einheiten ohne Spur: nichts
	assert.deepEqual(rows(run(entries), 'S5'), []);
	assert.deepEqual(rows(run(entries.map((e) => ({ ...e, planTrace: null })), { plan, goalLog }), 'S5'), []);
});

// ---------- S6 ----------

test('S6: Ausdauer unter 70 % in 3 von 4 Wochen → Zone-2-Block kürzen (nie unter 15 min), Soll vorher → nachher', () => {
	const low = (k) => [ent(wk(k, 0), kraftR, { cardio: [{ phase: 'ausdauer', role: 'main', minutes: 5 }] }), ent(wk(k, 4), kraftR, { cardio: [{ phase: 'ausdauer', role: 'main', minutes: 5 }] })];
	const res = run([1, 2, 3, 4].flatMap(low));
	const [s6] = rows(res, 'S6');
	assert.equal(s6.key, `S6:${kraftR.id}:cardio`);
	assert.deepEqual(s6.edits, [{ type: 'minutes', blockId: 'cardio', from: 20, to: ZONE2_FLOOR }]);
	assert.deepEqual(s6.goal, { before: { kraft: 2, zone2: 60 }, after: { kraft: 2, zone2: 50 } });
	assert.ok(s6.data.lines.some((l) => /WHO: 150–300\u00a0min/.test(l)));
	// erreicht in 2 von 4 Wochen → nichts
	const mixed = [...[1, 2].flatMap(low), ...weekly(3, 2)];
	assert.deepEqual(rows(run(mixed), 'S6'), []);
});

test('S6: nie unter 15 min, auch bei 16–19 min; nach dem Übernehmen (neues Soll) keine Folgestufe', () => {
	for (const min of [16, 17, 18, 19]) {
		const r = structuredClone(kraftR);
		r.blocks[3].items[0].seconds = min * 60;
		const list = own.map((x) => (x.id === kraftR.id ? r : x));
		const entries = [1, 2, 3, 4].flatMap((k) => [0, 4].map((d) => ent(wk(k, d), r, { cardio: [{ phase: 'ausdauer', role: 'main', minutes: 2 }] })));
		const [s6] = rows(run(entries, { list }), 'S6');
		assert.deepEqual(s6.edits, [{ type: 'minutes', blockId: 'cardio', from: min, to: ZONE2_FLOOR }], `${min} min`);
	}
	const r = structuredClone(kraftR);
	r.blocks[3].items[0].seconds = 30 * 60;
	const list = own.map((x) => (x.id === kraftR.id ? r : x));
	// 41 von 60 min (68 %): 30 → 20 min
	const entries = [1, 2, 3, 4].flatMap((k) => [[0, 21], [4, 20]].map(([d, minutes]) => ent(wk(k, d), r, { cardio: [{ phase: 'ausdauer', role: 'main', minutes }] })));
	const [s6] = rows(run(entries, { list, goalLog: [{ from: '2000-01-03', kraft: 2, zone2: 60 }] }), 'S6');
	assert.deepEqual(s6.edits[0], { type: 'minutes', blockId: 'cardio', from: 30, to: 20 });
	const next = own.map((x) => (x.id === kraftR.id ? applyChanges(r, [s6], exercises).routine : x));
	assert.ok(rows(run(entries, { list: next, goalLog: [{ from: '2000-01-03', kraft: 2, zone2: 60 }] }), 'S6').length > 0); // ohne neues Soll: Folgestufe
	// refreshGoal schreibt das neue Soll ab dieser Woche: die Wochen davor zählen nicht mehr
	const goalLog = [{ from: '2000-01-03', kraft: 2, zone2: 60 }, { from: '2026-11-30', kraft: 2, zone2: 40 }];
	assert.deepEqual(rows(run(entries, { list: next, goalLog }), 'S6'), []);
});

// ---------- S7, S8, S9 ----------

test('S7: Median über Ziel + 10 min → Aufwärmen, dann −1 Satz je Supersatz; nie Vorbereitung, nie Pausen', () => {
	// Ohne Profil-Minuten ist das Ziel die Schätzung der Routine (realistisch ca. 75 min) → über 85 min
	assert.deepEqual(rows(run([1, 2, 3].map((k) => ent(wk(k, 0), kraftR, { duration: 85 }))), 'S7'), []);
	const entries = [1, 2, 3].map((k) => ent(wk(k, 0), kraftR, { duration: 90 }));
	const res = run(entries);
	const s7 = rows(res, 'S7');
	assert.equal(s7[0].title, 'Aufwärmen: 10 → 5\u00a0min');
	assert.ok(s7.every((x) => x.checked === false && !x.edits.some((e) => e.blockId === 'prep')));
	assert.ok(s7.slice(1).every((x) => x.edits.every((e) => e.type === 'sets' && e.to === e.from - 1 && e.to >= MIN_SETS)));
	const done = applyChanges(kraftR, s7, exercises);
	assert.ok(done.ok);
	const rests = (r) => r.blocks.find((b) => b.id === 'kraft').items.map((it) => it.rest || 0);
	assert.deepEqual(rests(done.routine), [0, 75, 0, 75, 0, 60, 60]);
	assert.deepEqual(done.routine.blocks.map((b) => b.id), ['warm', 'prep', 'kraft', 'cardio']);
	// Schwelle: mit Profil 60 min sind 70 min genau Ziel + 10 → nichts, 71 → Vorschlag
	const coach = { v: 1, minutes: 60 };
	assert.deepEqual(rows(run([1, 2, 3].map((k) => ent(wk(k, 0), kraftR, { duration: 70 })), { coach }), 'S7'), []);
	assert.ok(rows(run([1, 2, 3].map((k) => ent(wk(k, 0), kraftR, { duration: 71 })), { coach }), 'S7').length > 0);
});

test('S7: unter 3 Einheiten, mit Zeitbudget oder „vergessen zu beenden“ zählt nicht', () => {
	assert.deepEqual(rows(run([1, 2].map((k) => ent(wk(k, 0), kraftR, { duration: 90 }))), 'S7'), []);
	const budget = [1, 2].map((k) => ent(wk(k, 0), kraftR, { duration: 90 }));
	budget.push(ent(wk(3, 0), kraftR, { duration: 90, planTrace: tr(kraftR, { budget: { minutes: 45, from: 61, to: 45, skip: [] } }) }));
	assert.deepEqual(rows(run(budget), 'S7'), []);
	const forgot = [...[1, 2].map((k) => ent(wk(k, 0), kraftR, { duration: 90 })), ent(wk(3, 0), kraftR, { duration: 300 })];
	assert.deepEqual(rows(run(forgot), 'S7'), []);
});

test('S7: Gegenspieler-Supersatz aus Einzelübungen (verschiedener Hauptmuskel, keine Knie/Hüfte), Dehnen auf 1 Satz', () => {
	const r = mk('rs', [
		{ id: 'warm', type: 'cardio', name: 'Aufwärmen', optional: false, minutes: 5, cardio: { role: 'warm', zone2: false }, items: [{ id: 'w', exercise: 'warm', seconds: 300 }] },
		setsBlock([item('a', 'bp', 3, '10–12', { rest: 120 }), item('b', 'br', 3, '10–12', { rest: 90 }), item('c', 'ru', 3, '10–12', { rest: 90 })]),
		{ id: 'b1', type: 'stretch', name: 'Dehnen', optional: false, minutes: 4, items: [{ id: 's1', exercise: 'dh_hb', sets: 2, hold: 30, side: true }] }
	]);
	const plan = [planEntry(1, '16:00', r, false)];
	const entries = [1, 2, 3].map((k) => ent(wk(k, 0), r, { duration: 50, sets: [] }));
	const res = planUpdate({ list: [r], exercises, plan, entries, now: NOW, coach: { v: 1, minutes: 30 } });
	const s7 = rows(res, 'S7');
	assert.deepEqual(s7.map((x) => x.label), ['Kürzen', 'Supersatz', 'Kürzen', 'Kürzen', 'Kürzen']);
	assert.deepEqual(s7[1].edits, [{ type: 'link', blockId: 'kraft', itemId: 'b', next: 'c', from: false, to: true }]);
	const done = applyChanges(r, s7, exercises);
	assert.ok(done.ok, JSON.stringify(done.errors));
	const items = done.routine.blocks[1].items;
	assert.deepEqual(items.map((it) => [it.id, it.group || '', it.rest || 0]), [['a', '', 120], ['b', 'A', 0], ['c', 'A', 90]]);
	const stretch = done.routine.blocks[2];
	assert.ok(stretch.items.every((it) => !('seconds' in it) && it.sets === 1 && it.hold === 30));
});

test('S8: deutlich kürzer und Zone-2-Soll unter 150 → Zone 2 +5 min bis höchstens 30; nicht neben S6', () => {
	const z2 = [{ phase: 'ausdauer', role: 'main', minutes: 40 }];
	const entries = [1, 2, 3].map((k) => ent(wk(k, 0), kraftR, { duration: 40, cardio: z2 }));
	const [s8] = rows(run(entries), 'S8');
	assert.deepEqual(s8.edits, [{ type: 'minutes', blockId: 'cardio', from: 20, to: 25 }]);
	const at30 = structuredClone(kraftR);
	at30.blocks[3].items[0].seconds = ZONE2_MAX * 60;
	const list = own.map((r) => (r.id === kraftR.id ? at30 : r));
	assert.deepEqual(rows(run([1, 2, 3].map((k) => ent(wk(k, 0), at30, { duration: 40, cardio: z2 })), { list }), 'S8'), []);
	// Zone 2 verfehlt (S6) → kein S8
	assert.deepEqual(rows(run([1, 2, 3, 4].map((k) => ent(wk(k, 0), kraftR, { duration: 40, cardio: [] }))), 'S8'), []);
});

test('S9: Zeitbudget in 3 von 4 Einheiten → Kürzungen wie cutPlan als Zeilen, ohne Vorbereitung; geht vor S7', () => {
	const budget = { minutes: 45, from: 61, to: 45, skip: [] };
	const entries = [1, 2, 3].map((k) => ent(wk(k, 0), kraftR, { duration: 90, planTrace: tr(kraftR, { budget }) }));
	entries.push(...[4, 5].map((k) => ent(wk(k, 0), kraftR, { duration: 90 })));
	const res = run(entries.sort((a, b) => a.started.localeCompare(b.started)));
	const s9 = rows(res, 'S9');
	assert.ok(s9.length >= 3);
	assert.equal(s9[0].title, 'Aufwärmen: 10 → 5\u00a0min');
	assert.ok(s9.every((x) => !x.edits.some((e) => e.blockId === 'prep')));
	assert.deepEqual(rows(res, 'S7'), []);
	assert.match(s9[0].reason, /3 von 4 Einheiten genutzt, meist 45\u00a0min/);
	const done = applyChanges(kraftR, s9, exercises);
	assert.ok(done.ok);
});

test('S9: kürzt nie unter 2 Sätze je Übung; danach kein S17 (1 → 2); Quelle nur (G)', () => {
	const two = structuredClone(kraftR);
	for (const it of two.blocks[2].items) it.sets = 2;
	const list = own.map((x) => (x.id === kraftR.id ? two : x));
	const budget = { minutes: 30, from: 50, to: 30, skip: [] };
	const entries = [1, 2, 3].map((k) => ent(wk(k, 0), two, { duration: 35, planTrace: tr(two, { budget }) }));
	const s9 = rows(run(entries, { list }), 'S9');
	assert.ok(s9.length > 0);
	assert.ok(s9.every((x) => x.edits.every((e) => e.type !== 'sets' || e.to >= MIN_SETS)));
	assert.ok(s9.every((x) => x.sources.length === 1 && x.sources[0] === 'G'));
	const next = own.map((x) => (x.id === kraftR.id ? applyChanges(two, s9, exercises).routine : x));
	assert.deepEqual(rows(run(entries, { list: next }), 'S17'), []);
});

// ---------- S10, S11 ----------

test('S10: X → Y in 3 von 4 → Y fest (Item-ID bleibt); S11: wechselnde Ziele nur Hinweis mit Picker', () => {
	const swap = (to) => tr(kraftR, { swaps: [{ item: 'kraft-lz-1', from: 'lz', to }] });
	const same = [1, 2, 3, 4].map((k, i) => ent(wk(k, 0), kraftR, { planTrace: i < 3 ? swap('lzk') : tr(kraftR) }));
	const [s10] = rows(run(same), 'S10');
	assert.equal(s10.key, `S10:${kraftR.id}:kraft-lz-1`);
	assert.equal(s10.cat, 'leistung');
	assert.equal(s10.missing, 'lz');
	assert.deepEqual(s10.edits, [{ type: 'swap', blockId: 'kraft', itemId: 'kraft-lz-1', from: 'lz', to: 'lzk' }]);
	assert.deepEqual(s10.sources, ['G']); // [11] zu Verfügbarkeit/Vorlieben nicht am Original geprüft
	const done = applyChanges(kraftR, [s10], exercises);
	assert.deepEqual(done.routine.blocks[2].items.map((it) => it.id), kraftR.blocks[2].items.map((it) => it.id));
	const varied = [1, 2, 3].map((k, i) => ent(wk(k, 0), kraftR, { planTrace: swap(['lzk', 'kz', 'ru'][i]) }));
	const res = run(varied);
	assert.deepEqual(rows(res, 'S10'), []);
	const [s11] = rows(res, 'S11');
	assert.equal(s11.cat, 'komfort');
	assert.deepEqual(s11.picker, { blockId: 'kraft', itemId: 'kraft-lz-1' });
	// Ziel inzwischen ausgeschlossen: kein S10, X bleibt
	const ex = exercises.map((e) => (e.key === 'lzk' ? { ...e, archived: true } : e));
	assert.deepEqual(rows(planUpdate({ list: own, exercises: ex, plan: STANDARD, entries: same, now: NOW, goalLog: GOAL }), 'S10'), []);
});

test('S10: Tausch Wdh ↔ Zeit passt den Zielbereich an', () => {
	const swap = tr(kraftR, { swaps: [{ item: 'kraft-hy-6', from: 'hy', to: 'plk' }] });
	const [s10] = rows(run([1, 2, 3].map((k) => ent(wk(k, 0), kraftR, { planTrace: swap }))), 'S10');
	assert.deepEqual(s10.edits[0].reps, { from: '30', to: '45' });
	const done = applyChanges(kraftR, [s10], exercises);
	assert.equal(done.routine.blocks[2].items[6].reps, '30–45');
});

// ---------- S12 ----------

test('S12: weglassbares Aufwärmen oft weggelassen → kürzen; Budget-Weglassungen zählen nicht; Vorbereitung nur Hinweis', () => {
	const mid = (k, skip, budget) => ent(wk(k, 2, 8), ausdauerR, { kind: 'ausdauer', prepDone: [], planTrace: tr(ausdauerR, { ...(skip ? { skip } : {}), ...(budget ? { budget } : {}) }) });
	const res = run([1, 2, 3].map((k) => mid(k, ['warm', 'prep'])));
	const s12 = rows(res, 'S12');
	const warm = s12.find((x) => x.key === `S12:${ausdauerR.id}:warm`);
	assert.deepEqual(warm.edits, [{ type: 'minutes', blockId: 'warm', from: 10, to: 5 }]);
	assert.deepEqual(warm.sources, [11, 'G']);
	const prep = s12.find((x) => x.key === `S12:${ausdauerR.id}:prep`);
	assert.equal(prep.hint, true);
	assert.match(prep.reason, /bleibt im Plan/);
	// Budget hat weggelassen: zählt nicht (prep_done fehlt aber, deshalb nur der Hinweis zur Vorbereitung ohne Budget)
	const byBudget = run([1, 2, 3].map((k) => ({ ...mid(k, null, { minutes: 30, from: 59, to: 30, skip: ['warm', 'prep'] }) })));
	assert.deepEqual(rows(byBudget, 'S12'), []);
	// Budget eines älteren Stands ohne Liste: Herkunft unbekannt, Einheit zählt nicht
	const unknown = run([1, 2, 3].map((k) => mid(k, null, { minutes: 30, from: 59, to: 30 })));
	assert.deepEqual(rows(unknown, 'S12'), []);
});

test('S12: nicht weglassbarer Block (Checkliste über prep_done) → nur Hinweis; Block entfernen nur ohne wandernde Alt-ID', () => {
	const entries = [1, 2, 3].map((k) => ent(wk(k, 0), kraftR, { prepDone: [] }));
	const [s12] = rows(run(entries), 'S12');
	assert.equal(s12.key, `S12:${kraftR.id}:prep`);
	assert.equal(s12.hint, true);
	const two = mk('r2', [
		{ id: 'warm', type: 'cardio', name: 'Aufwärmen', optional: true, minutes: 5, cardio: { role: 'warm', zone2: false }, items: [{ id: 'w1', exercise: 'warm', seconds: 300 }] },
		setsBlock([item('a', 'br'), item('b', 'ru')]),
		{ id: 'b2', type: 'cardio', name: 'Aufwärmen 2', optional: true, minutes: 5, cardio: { role: 'warm', zone2: false }, items: [{ id: 'w2', exercise: 'warm', seconds: 300 }] },
		{ id: 'b3', type: 'cardio', name: 'Cool-down', optional: true, minutes: 5, cardio: { role: 'cool', zone2: false }, items: [{ id: 'w3', exercise: 'warm', seconds: 300 }] }
	]);
	const plan = [planEntry(1, '16:00', two, false)];
	const es = [1, 2, 3].map((k) => ent(wk(k, 0), two, { sets: [...ws('br', 40, 12, 3), ...ws('ru', 40, 12, 3)], planTrace: tr(two, { skip: ['warm', 'b3'] }) }));
	const res = planUpdate({ list: [two], exercises, plan, entries: es, now: NOW });
	const s = rows(res, 'S12');
	assert.equal(s.find((x) => x.key.endsWith(':warm')).hint, true); // zweiter Aufwärm-Block würde „warm“ erben
	const cool = s.find((x) => x.key.endsWith(':b3'));
	assert.deepEqual(cool.edits, [{ type: 'removeBlock', blockId: 'b3', blockType: 'cardio' }]);
	assert.deepEqual(cool.sources, ['G']); // [11] nur für Aufwärmen und Dehnen geprüft
	const done = applyChanges(two, [cool], exercises);
	assert.ok(done.ok);
	assert.deepEqual(done.routine.blocks.map((b) => b.id), ['warm', 'kraft', 'b2']);
	// direkt erzwungen: ersten Aufwärm-Block entfernen wird abgewiesen
	const bad = { key: 'x', routineId: 'r2', edits: [{ type: 'removeBlock', blockId: 'warm', blockType: 'cardio' }] };
	const rej = applyChanges(two, [bad], exercises);
	assert.deepEqual(rej.rejected, ['x']);
	assert.deepEqual(rej.routine.blocks.map((b) => b.id), ['warm', 'kraft', 'b2', 'b3']);
});

// ---------- S13 ----------

test('S13: Übung in 3 von 4 ohne Arbeitssatz → entfernen; getauscht, weggelassen oder nur Aufwärmsätze zählen richtig; wartende zählen mit', () => {
	const without = (extra = {}) => ({ sets: fullSets().filter((s) => s.key !== 'bi'), ...extra });
	const entries = [ent(wk(1, 0), kraftR, without({ pending: true })), ent(wk(2, 0), kraftR, without({ sets: [...without().sets, ...ws('bi', 10, 10, 2, { type: 'warmup' })] })), ent(wk(3, 0), kraftR, without())];
	const [s13] = rows(run(entries), 'S13');
	assert.equal(s13.key, `S13:${kraftR.id}:kraft-bi-4`);
	assert.deepEqual(s13.edits, [{ type: 'remove', blockId: 'kraft', itemId: 'kraft-bi-4', from: 'bi' }]);
	const done = applyChanges(kraftR, [s13], exercises);
	const items = done.routine.blocks[2].items;
	const tri = items.find((it) => it.id === 'kraft-tr-5');
	assert.equal(tri.group, undefined);
	assert.equal(tri.rest, 60);
	// getauscht: Sätze gehören zur neuen Übung
	const swapped = entries.map((e) => ({ ...e, planTrace: tr(kraftR, { swaps: [{ item: 'kraft-bi-4', from: 'bi', to: 'kc' }] }) }));
	assert.deepEqual(rows(run(swapped), 'S13'), []);
	// Block weggelassen
	const skipped = entries.map((e) => ({ ...e, planTrace: tr(kraftR, { skip: ['kraft'] }) }));
	assert.deepEqual(rows(run(skipped), 'S13'), []);
});

test('S13/applyChanges: Pause am Supersatz-Ende wandert beim Entfernen des letzten Items aufs neue letzte', () => {
	const ch = { key: 'x', routineId: kraftR.id, edits: [{ type: 'remove', blockId: 'kraft', itemId: 'kraft-tr-5', from: 'tr' }] };
	const done = applyChanges(kraftR, [ch], exercises);
	const bi = done.routine.blocks[2].items.find((it) => it.id === 'kraft-bi-4');
	assert.equal(bi.rest, 60);
});

// ---------- S14, S15, S16, S17 ----------

test('S14: Gruppe dauerhaft unter 4 Sätzen trotz Plan → nur Hinweis, keine zusätzlichen Sätze', () => {
	const noChest = (k) => ent(wk(k, 0), kraftR, { sets: fullSets().filter((s) => s.key !== 'br') });
	const res = run([1, 2, 3, 4].map(noChest));
	const s14 = rows(res, 'S14').find((x) => x.key === 'S14:w:brust');
	assert.equal(s14.hint, true);
	assert.deepEqual(s14.edits, []);
	assert.match(s14.reason, /in 4 von 4 Wochen unter 4 Sätzen/i);
	// erst ab 4 Wochen mit Einheit
	assert.deepEqual(rows(run([1, 2, 3].map(noChest)), 'S14').filter((x) => x.key === 'S14:w:brust'), []);
});

test('S14: mehrere Gruppen unter Plan → eine Zeile mit allen Gruppen, Werte je Gruppe im Warum (Prüfung S17)', () => {
	const fewSets = (k) => ent(wk(k, 0), kraftR, { sets: fullSets().filter((s) => !['br', 'ru', 'lz', 'bp'].includes(s.key)) });
	const res = run([1, 2, 3, 4].map(fewSets));
	const s14 = rows(res, 'S14');
	assert.equal(s14.length, 1);
	assert.match(s14[0].key, /^S14:w:gruppen:[a-z_]+(\+[a-z_]+)+$/);
	assert.match(s14[0].title, /^.+ und .+: weniger Sätze als geplant$/);
	assert.match(s14[0].reason, /^In allen 4 Wochen unter dem Mindestmaß\./);
	assert.ok(s14[0].data.lines.length >= 3);
	assert.match(s14[0].data.note, /Mindestmaß gelten 4 Sätze/);
	// eine einzeln abgelehnte Gruppe bleibt auch in der Sammelzeile draußen
	const all = s14[0].key.split(':').at(-1).split('+');
	const never = { v: 1, seen: { [`upd:S14:w:${all[0]}`]: { state: 'never' } } };
	const rest = rows(run([1, 2, 3, 4].map(fewSets), { tips: never }), 'S14');
	assert.ok(rest.length === 1 && !rest[0].key.includes(all[0]) && !rest[0].title.includes(all[0]));
	// die abgelehnte Sammelzeile verdeckt keine andere Kombination
	const comb = { v: 1, seen: { [`upd:${s14[0].key}`]: { state: 'never' } } };
	assert.equal(rows(run([1, 2, 3, 4].map(fewSets), { tips: comb }), 'S14').length, 0);
	assert.equal(rows(run([1, 2, 3, 4].map(fewSets), { tips: never }), 'S14')[0].key === s14[0].key, false);
});

test('S15: Schwerpunkt unter 10 Sätzen → +1 Satz (bis 3) an Schwerpunkt-Übungen, nicht bei zu langer Einheit', () => {
	const r = mk('rf', [setsBlock([item('a', 'br', 2), item('b', 'bpk', 2), item('c', 'ru', 3)])]);
	const plan = [planEntry(1, '16:00', r, false), planEntry(5, '16:00', r, false)];
	const coach = { v: 1, focus: ['brust'] };
	const res = planUpdate({ list: [r], exercises, plan, entries: [], now: NOW, coach });
	const s15 = rows(res, 'S15');
	assert.deepEqual(s15.map((x) => x.edits[0]), [{ type: 'sets', blockId: 'kraft', itemId: 'a', from: 2, to: 3 }]);
	assert.ok(s15[0].edits[0].to <= FOCUS_ITEM_MAX);
	const long = [1, 2, 3].map((k) => ent(wk(k, 0), r, { duration: 120, sets: [] }));
	assert.deepEqual(rows(planUpdate({ list: [r], exercises, plan, entries: long, now: NOW, coach: { ...coach, minutes: 30 } }), 'S15'), []);
});

test('S16: Muskel über 20 Sätze und Einheit zu lang → −1 Satz (nicht doppelt zu S7); S17: 1 Satz → 2', () => {
	const r = mk('rv', [setsBlock([item('a', 'br', 6, '10–12', { rest: 30 }), item('b', 'bpk', 6, '10–12', { rest: 30 }), item('c', 'ru', 1, '10–12', { rest: 30 })])]);
	const plan = [planEntry(1, '16:00', r, false), planEntry(5, '16:00', r, false)];
	const entries = [1, 2, 3].map((k) => ent(wk(k, 0), r, { duration: 30, sets: [] }));
	const res = planUpdate({ list: [r], exercises, plan, entries, now: NOW });
	const s7 = rows(res, 'S7');
	const s16 = rows(res, 'S16');
	assert.ok(s7.length > 0);
	const s7items = new Set(s7.flatMap((x) => x.edits.map((e) => e.itemId)));
	assert.ok(s16.every((x) => !s7items.has(x.edits[0].itemId)));
	assert.ok([...s7, ...s16].some((x) => x.edits.some((e) => e.itemId === 'a' || e.itemId === 'b')));
	const [s17] = rows(res, 'S17');
	assert.deepEqual(s17.edits, [{ type: 'sets', blockId: 'kraft', itemId: 'c', from: 1, to: 2 }]);
});

// ---------- S18 ----------

test('S18 (a): Wdh nie über der Obergrenze → nur Hinweis auf die Steigerungskarte', () => {
	const entries = [6, 5, 4, 3, 2, 1].map((k, i) => ent(wk(k, 0), kraftR, { sets: fullSets(i === 0 ? 60 : 50, 12) }));
	const s18 = rows(run(entries), 'S18');
	const bp = s18.find((x) => x.key.endsWith('kraft-bp-0'));
	assert.equal(bp.hint, true);
	assert.match(bp.reason, /nie über 15/);
});

test('S18 (b)/(c): Steigerung war fällig → +1 Satz, wenn die Gruppe unter 10; sonst höchstens eine Variante je Routine', () => {
	const entries = [6, 5, 4, 3, 2, 1].flatMap((k, i) => [ent(wk(k, 0), kraftR, { sets: fullSets(i === 0 ? 60 : 50, 16) }), ent(wk(k, 4), kraftR, { sets: fullSets(50, 16) })]);
	const s18 = rows(run(entries), 'S18');
	const br = s18.find((x) => x.key.endsWith('kraft-br-2'));
	assert.deepEqual(br.edits, [{ type: 'sets', blockId: 'kraft', itemId: 'kraft-br-2', from: 3, to: 4 }]);
	assert.equal(br.rest, true);
	assert.deepEqual(appliedMarks([br]), [br.key]);
	// nach dem Übernehmen zählen nur Einheiten seit der Änderung: keine Folgestufe (4 → 5 bzw. Variante) auf denselben Daten
	const next = own.map((x) => (x.id === kraftR.id ? applyChanges(kraftR, [br], exercises).routine : x));
	assert.deepEqual(rows(run(entries, { list: next }), 'S18').filter((x) => x.key.endsWith('kraft-br-2')), []);
	const variants = s18.filter((x) => x.variant);
	assert.equal(variants.length, 1);
	assert.equal(variants[0].checked, false);
	assert.match(variants[0].reason, /Wirkung unklar/);
	const v = byKey[variants[0].edits[0].to];
	const from = byKey[variants[0].edits[0].from];
	assert.equal(v.pattern, from.pattern);
	assert.deepEqual(appliedMarks(variants), [`S18v:${kraftR.id}`]);
	// nach einer übernommenen Variante ruht (c) 8 Wochen
	const tips = { seen: { [`upd:S18v:${kraftR.id}`]: { state: 'ok', until: new Date(2027, 0, 20).toISOString() } } };
	assert.deepEqual(rows(run(entries, { tips }), 'S18').filter((x) => x.variant), []);
	// Hauptübung eines Schwerpunkts bleibt
	const focus = rows(run(entries, { coach: { v: 1, focus: ['beine', 'ruecken', 'arme'] } }), 'S18').filter((x) => x.variant);
	assert.deepEqual(focus, []);
});

test('S18: nur Gewicht × Wdh, erst nach 4 Einheiten und 21 Tagen Trainingszeit (Pause-Wochen abgezogen)', () => {
	const few = [3, 2, 1].map((k, i) => ent(wk(k, 0), kraftR, { sets: fullSets(i === 0 ? 60 : 50, 16) }));
	assert.deepEqual(rows(run(few), 'S18'), []);
	// Bestwert vor 4 Wochen, dazwischen 2 leere Wochen → zu wenig Trainingszeit (und Wiedereinstieg)
	const gap = [7, 6, 5, 4, 1].map((k, i) => ent(wk(k, 0), kraftR, { sets: fullSets(i === 0 ? 60 : 50, 16) }));
	gap.splice(1, 0, ent(wk(7, 2), kraftR, { sets: fullSets(50, 16) }));
	assert.deepEqual(rows(run(gap), 'S18'), []);
});

// ---------- S21 ----------

test('S21: Anstrengung höher, Einheit kürzer nach Umstellung (Supersätze) → nur Erklärung', () => {
	const before = [6, 5, 4].map((k) => ent(wk(k, 0), kraftR, { rpe: 5, duration: 75, planTrace: { v: 1, rv: 'f1:alt' } }));
	const after = [3, 2, 1].map((k) => ent(wk(k, 0), kraftR, { rpe: 7, duration: 60 }));
	const [s21] = rows(run([...before, ...after]), 'S21');
	assert.equal(s21.hint, true);
	assert.deepEqual(s21.sources, [27, 80]);
	assert.equal(s21.key, `S21:${kraftR.id}`);
	assert.deepEqual(rows(run([...before, ...after.map((e) => ({ ...e, rpe: 5 }))]), 'S21'), []);
});

// ---------- S22, S23, S24 ----------

test('S22: Kopfzeile seit 6 Wochen mit Bestwerten (ohne „erstes Mal“) und erfülltem Soll', () => {
	const entries = [8, 5, 4, 3, 2, 1].flatMap((k, i) => [ent(wk(k, 0), kraftR, { sets: fullSets(50 + i, 12) }), ent(wk(k, 4), kraftR, { sets: fullSets(50 + i, 12) })]);
	entries.splice(-1); // Woche 1 nur ein Krafttag
	const { head } = run(entries);
	assert.equal(head.text, 'Seit 21.10.: 35 Bestwerte · Soll in 4 von 5 Wochen');
	assert.deepEqual(head.sources, [84]);
	// Nur Erreichtes, keine Nullen; ohne jeden Erfolg keine Kopfzeile
	assert.equal(run([ent(wk(0, 0), kraftR)]).head, null);
	const noRecords = run([1, 2].flatMap((k) => [ent(wk(k, 0), kraftR, { sets: fullSets(50, 12) }), ent(wk(k, 4), kraftR, { sets: fullSets(50, 12) })])).head;
	assert.equal(noRecords.text, 'Seit 21.10.: Soll in 2 von 2 Wochen');
	const noMet = run([ent(wk(2, 0), kraftR, { sets: fullSets(50, 12) }), ent(wk(1, 0), kraftR, { sets: fullSets(55, 12) })]).head;
	assert.match(noMet.text, /^Seit 21\.10\.: \d+ Bestwerte?$/);
});

test('S23: über 26 Wochen dabei und Soll meist erfüllt → Hinweis „3. Krafttag möglich“, nur ohne Angabe im Profil', () => {
	const entries = Array.from({ length: 28 }, (_, i) => [ent(wk(i + 1, 0), kraftR), ent(wk(i + 1, 4), kraftR)]).flat();
	const [s23] = rows(run(entries), 'S23');
	assert.equal(s23.key, 'S23:w:tage');
	assert.equal(s23.hint, true);
	assert.deepEqual(rows(run(entries, { coach: { v: 1, days: { kraft: 2 } } }), 'S23'), []);
	assert.deepEqual(rows(run(entries.slice(-40)), 'S23'), []);
});

test('S24: Bonus-Ausdauer in 3 von 4 Wochen gemacht → zählt zum Soll (Ortszeit, auch kurz nach Mitternacht)', () => {
	const mid = (k, h = 8) => ent(wk(k, 2, h), ausdauerR, { kind: 'ausdauer', planTrace: null });
	const entries = [...weekly(1, 4), mid(1), mid(2, 0), mid(3)];
	const [s24] = rows(run(entries), 'S24');
	assert.equal(s24.key, 'S24:w:soll:3');
	assert.equal(s24.title, ausdauerR.name.includes('Mittwoch') ? `${ausdauerR.name} zählt zum Soll` : `${ausdauerR.name} am Mittwoch zählt zum Soll`);
	assert.ok(!/^Mittwoch: /.test(s24.title));
	assert.deepEqual(s24.edits, [{ type: 'dayOptional', day: 3, routine: ausdauerR.id, from: true, to: false }]);
	assert.deepEqual(s24.goal, { before: { kraft: 2, zone2: 60 }, after: { kraft: 2, zone2: 115 } });
	const next = applyPlanChanges(STANDARD, [s24], own).plan;
	assert.equal(next.find((e) => e.day === 3).optional, false);
	assert.deepEqual(rows(run([...weekly(1, 4), mid(1), mid(2)]), 'S24'), []);
});

// ---------- Außerhalb des Plans, Ablehnen, archiviert ----------

test('Routine außerhalb des Wochenplans: nur S1, S2, S15, S17, S7; archivierte Routinen fehlen ganz', () => {
	const r = mk('rx', [setsBlock([item('a', 'br', 1), item('b', 'lz', 3)])]);
	const swaps = tr(r, { swaps: [{ item: 'b', from: 'lz', to: 'lzk' }] });
	const entries = [1, 2, 3].map((k) => ent(wk(k, 2), r, { planTrace: swaps, sets: ws('br', 40, 12, 1) }));
	const res = run(entries, { list: [...own, r, { ...mk('ry', [setsBlock([item('a', 'br', 1)])]), archived: true }] });
	const card = res.routines.find((x) => x.id === 'rx');
	assert.equal(card.planned, false);
	assert.deepEqual([...new Set(card.changes.map((x) => x.signal))], ['S17']);
	assert.ok(!res.routines.some((x) => x.id === 'ry'));
});

test('Ablehnen: „Nicht mehr vorschlagen“ und laufendes „Nicht jetzt“ blenden aus, abgelaufenes nicht', () => {
	const r = mk('rx', [setsBlock([item('a', 'br', 1), item('b', 'ru', 1)])]);
	const base = { list: [r], exercises, plan: [planEntry(1, '16:00', r, false)], entries: [], now: NOW };
	assert.equal(rows(planUpdate(base), 'S17').length, 2);
	const tips = { seen: { 'upd:S17:rx:a': { state: 'never' }, 'upd:S17:rx:b': { state: 'ok', until: new Date(2027, 0, 1).toISOString() } } };
	assert.deepEqual(rows(planUpdate({ ...base, tips }), 'S17'), []);
	tips.seen['upd:S17:rx:b'].until = new Date(2026, 10, 1).toISOString();
	assert.deepEqual(rows(planUpdate({ ...base, tips }), 'S17').map((x) => x.key), ['S17:rx:b']);
});

test('Reihenfolge je Routine: Sicherheit → Plan → Leistung → Komfort; nur S1/S2 vorab angehakt', () => {
	const coach = { v: 1, restrictions: [{ area: 'ruecken', side: '', kind: 'chronisch', avoid: ['loaded_flexion'], ask: [] }] };
	const swap = (to) => tr(kraftR, { swaps: [{ item: 'kraft-lz-1', from: 'lz', to }] });
	const entries = [1, 2, 3].map((k, i) => ent(wk(k, 0), kraftR, { duration: 85, planTrace: swap(['lzk', 'kz', 'ru'][i]) }));
	const card = run(entries, { coach }).routines.find((x) => x.id === kraftR.id);
	const cats = card.changes.map((x) => x.cat);
	assert.deepEqual(cats, [...cats].sort((a, b) => ['sicherheit', 'plan', 'leistung', 'komfort'].indexOf(a) - ['sicherheit', 'plan', 'leistung', 'komfort'].indexOf(b)));
	assert.equal(cats[0], 'sicherheit');
	assert.equal(cats.at(-1), 'komfort');
	assert.deepEqual(card.changes.filter((x) => x.checked).map((x) => x.signal), ['S1']);
	assert.ok(WINDOW === 4 && HITS === 3);
});

// ---------- applyChanges / applyPlanChanges ----------

test('applyChanges: idempotent, Ausgangswert geprüft (veraltet statt überschreiben), format 2, Validierung ohne Fehler', () => {
	const ch = { key: 'S17:x', routineId: kraftR.id, edits: [{ type: 'sets', blockId: 'kraft', itemId: 'kraft-bp-0', from: 3, to: 4 }] };
	const once = applyChanges(kraftR, [ch], exercises);
	assert.deepEqual(once.applied, ['S17:x']);
	assert.equal(once.routine.format, 2);
	assert.deepEqual(validateRoutine(toForm(once.routine), exercises), {});
	const twice = applyChanges(once.routine, [ch], exercises);
	assert.deepEqual(twice.noop, ['S17:x']);
	assert.deepEqual(twice.routine.blocks, once.routine.blocks);
	const changed = structuredClone(kraftR);
	changed.blocks[2].items[0].sets = 5;
	const stale = applyChanges(changed, [ch], exercises);
	assert.deepEqual(stale.stale, ['S17:x']);
	assert.equal(stale.routine.blocks[2].items[0].sets, 5);
	// fremde Routine und reine Hinweise werden übergangen
	assert.deepEqual(applyChanges(kraftR, [{ ...ch, routineId: 'other' }, { key: 'h', routineId: kraftR.id, edits: [] }], exercises).applied, []);
});

test('applyChanges: Item-IDs und Alt-IDs aller Blöcke bleiben, Gruppen normalisiert', () => {
	const changes = [
		{ key: 'a', routineId: kraftR.id, edits: [{ type: 'swap', blockId: 'kraft', itemId: 'kraft-bp-0', from: 'bp', to: 'gs' }] },
		{ key: 'b', routineId: kraftR.id, edits: [{ type: 'minutes', blockId: 'warm', from: 10, to: 5 }] },
		{ key: 'c', routineId: kraftR.id, edits: [{ type: 'optional', blockId: 'cardio', from: false, to: true }] }
	];
	const done = applyChanges(kraftR, changes, exercises);
	assert.ok(done.ok);
	assert.deepEqual(done.routine.blocks.map((b) => b.id), ['warm', 'prep', 'kraft', 'cardio']);
	assert.deepEqual(done.routine.blocks.flatMap((b) => b.items.map((it) => it.id)), kraftR.blocks.flatMap((b) => b.items.map((it) => it.id)));
	assert.deepEqual(done.routine.blocks[2].items.map((it) => it.group || ''), ['A', 'A', 'B', 'B', 'C', 'C', '']);
	assert.equal(done.routine.blocks[0].items[0].seconds, 300);
	assert.equal(done.routine.blocks[3].optional, true);
});

test('applyPlanChanges: Bonus ↔ Soll und Verschieben über planEntry, veraltet und idempotent', () => {
	const ch = { key: 'k', edits: [{ type: 'dayOptional', day: 3, routine: ausdauerR.id, from: true, to: false }] };
	const once = applyPlanChanges(STANDARD, [ch], own);
	assert.deepEqual(once.applied, ['k']);
	assert.deepEqual(once.plan.find((e) => e.day === 3), { day: 3, time: '08:00', kind: 'ausdauer', routine: ausdauerR.id, optional: false });
	assert.deepEqual(applyPlanChanges(once.plan, [ch], own).noop, ['k']);
	const gone = STANDARD.filter((e) => e.day !== 3);
	assert.deepEqual(applyPlanChanges(gone, [ch], own).stale, ['k']);
	const mv = { key: 'm', edits: [{ type: 'dayMove', routine: kraftR.id, fromDay: 1, toDay: 3, time: '17:00' }] };
	assert.deepEqual(applyPlanChanges(STANDARD, [mv], own).stale, ['m']); // Mittwoch belegt
	// Geplantes für kommende Wochen geht mit (Auslassen, Zeitbudget), verschobene Tage und `once` bleiben zurück (LOG2-10)
	const ahead = [{ week: '2099-01-05', skip: true }, { week: '2099-01-12', day: 4 }, { week: '2099-01-19', day: 4, budget: 45 }];
	const planned = STANDARD.filter((e) => e.day !== 3).map((e) => (e.day === 1 ? { ...e, ahead, once: { week: '2099-01-05', day: 2 } } : e));
	const to = applyPlanChanges(planned, [mv], own).plan.find((e) => e.day === 3);
	assert.deepEqual([to.time, to.ahead, to.once], ['17:00', [{ week: '2099-01-05', skip: true }, { week: '2099-01-19', budget: 45 }], undefined]);
});

test('validUpdKey: Wochen-Schlüssel gelten, Routinen-Schlüssel nur mit aktiver Routine und vorhandenem Item/Block', () => {
	assert.ok(validUpdKey('S24:w:soll:3', own));
	assert.ok(validUpdKey(`S17:${kraftR.id}:kraft-bp-0`, own));
	assert.ok(validUpdKey(`S12:${kraftR.id}:prep`, own));
	assert.ok(validUpdKey(`S4:${kraftR.id}`, own));
	assert.ok(validUpdKey(`S18v:${kraftR.id}`, own));
	assert.ok(!validUpdKey(`S17:${kraftR.id}:weg`, own));
	assert.ok(!validUpdKey('S17:unbekannt:a', own));
	assert.ok(!validUpdKey(`S17:${kraftR.id}:kraft-bp-0`, own.map((r) => ({ ...r, archived: true }))));
});

test('Datenschutz: Ergebnis enthält keine Körper- oder Profilwerte', () => {
	const profile = { birth_year: 1980, weight_kg: 93.4, height_cm: 181 };
	const res = run([1, 2, 3, 4].map((k) => ent(wk(k, 0), kraftR)), { profile, hold: true });
	const text = JSON.stringify(res);
	assert.ok(!text.includes('93.4') && !text.includes('93,4') && !text.includes('181') && !text.includes('1980'));
});

// ---------- S25: Lücke im Plan-Check (U5) ----------

test('S25: nur wo der Plan-Check auslöst; Übung aus dem Planvorschlag (Platz), Grundübung vor Einzelübungen, nicht vorab angehakt', () => {
	const r = mk('r1', [setsBlock([item('a', 'bp', 3, '8–12'), item('b', 'br', 3, '10–12'), item('c', 'bi', 3, '12–15')])]);
	const plan = [planEntry(1, '16:00', r, false), planEntry(5, '16:00', r, false)];
	const res = run([], { list: [r], plan, goalLog: [] });
	const s25 = rows(res, 'S25');
	assert.deepEqual(s25.map((x) => x.key), ['S25:r1:kraft:lz', 'S25:r1:kraft:plk']);
	const [zug, rumpf] = s25;
	// der Plan-Check verlinkt nur Hinweise, zu denen es eine Zeile gibt
	assert.deepEqual([zug.closes, rumpf.closes], [['leg_pull_push', 'major_twice'], ['major_twice']]);
	assert.deepEqual([...closedChecks(res)].sort(), ['leg_pull_push', 'major_twice']);
	assert.equal(closedChecks({ routines: [{ changes: [{ signal: 'S7' }] }], week: [] }).size, 0);
	assert.equal(zug.label, 'Hinzu');
	assert.equal(zug.cat, 'plan');
	assert.equal(zug.checked, false);
	assert.match(zug.reason, /fehlt eine Übung für Ziehen/);
	// Latzug schließt allein auch die Rücken-Lücke (Rücken an 0 Tagen, die Routine läuft Mo und Fr)
	assert.deepEqual(zug.sources, [11, 3, 6, 'G']);
	assert.ok(zug.data.lines.includes('Danach: Übung für Ziehen im Plan'));
	assert.ok(zug.data.lines.includes('Danach: Rücken an 2 von 2 Tagen'));
	assert.deepEqual(rumpf.sources, [3, 6, 'G']);
	assert.equal(zug.edits[0].before, 'c', 'Zug (mehrgelenkig) vor dem Bizeps');
	assert.equal(rumpf.edits[0].before, '', 'Rumpf ans Ende');
	assert.match(zug.edits[0].item.id, /^i[0-9a-z]{6}$/);
	assert.ok(zug.edits[0].item.sets >= MIN_SETS);
	// Übernehmen: Item-IDs bleiben, neue Übung an der richtigen Stelle, gültig, idempotent; Plan-Check danach ohne die Lücken
	const ap = applyChanges(r, s25, exercises);
	assert.ok(ap.ok);
	assert.deepEqual(ap.routine.blocks[0].items.map((it) => it.exercise), ['bp', 'br', 'lz', 'bi', 'plk']);
	assert.deepEqual(ap.routine.blocks[0].items.filter((it) => ['a', 'b', 'c'].includes(it.id)).map((it) => it.id), ['a', 'b', 'c']);
	assert.equal(ap.routine.blocks[0].items[2].id, zug.edits[0].item.id);
	assert.equal(ap.routine.format, 2);
	assert.deepEqual(validateRoutine(toForm(ap.routine), exercises), {});
	assert.deepEqual(applyChanges(ap.routine, s25, exercises).noop, s25.map((x) => x.key));
	const after = planCheck({ plan, list: [ap.routine], exercises, coach: {}, now: NOW, legacy: false });
	assert.ok(!after.items.some((x) => x.id === 'leg_pull_push' || x.id === 'major_twice'));
	// danach keine Vorschläge mehr
	assert.deepEqual(rows(run([], { list: [ap.routine], plan, goalLog: [] }), 'S25'), []);
});

test('S25: nicht an Bonus-Tagen, nicht an zu langen Routinen, ohne Kraft-Routine nichts; Ablehnen gilt je Übung', () => {
	const r = mk('r1', [setsBlock([item('a', 'bp', 3, '8–12'), item('b', 'br', 3, '10–12')])]);
	assert.deepEqual(rows(run([], { list: [r], plan: [planEntry(1, '16:00', r, true)], goalLog: [] }), 'S25'), [], 'nur Bonus');
	const res = run([], { list: [r], plan: [planEntry(1, '16:00', r, false), planEntry(5, '16:00', r, false)], goalLog: [] });
	const zug = rows(res, 'S25').find((x) => /fehlt eine Übung für Ziehen/.test(x.reason));
	assert.ok(zug);
	assert.ok(validUpdKey(zug.key, [r]));
	const tips = { seen: { [`upd:${zug.key}`]: { state: 'never' } } };
	assert.ok(!rows(run([], { list: [r], plan: [planEntry(1, '16:00', r, false), planEntry(5, '16:00', r, false)], goalLog: [], tips }), 'S25').some((x) => x.key === zug.key));
	// zu lang (S7): keine Zusätze wie bei S15
	const warm = { id: 'warm', type: 'cardio', name: 'Aufwärmen', optional: false, minutes: 30, cardio: { role: 'warm', zone2: false, activity: '', watts: 0, speed_kmh: 0, incline_pct: 0 }, items: [{ id: 'w1', exercise: 'warm', seconds: 1800 }] };
	const rl = { ...r, blocks: [warm, ...r.blocks] };
	const planL = [planEntry(1, '16:00', rl, false), planEntry(5, '16:00', rl, false)];
	const long = [3, 2, 1].map((k) => ent(wk(k, 0), rl, { duration: 60 }));
	assert.ok(rows(run([], { list: [rl], plan: planL, goalLog: [] }), 'S25').length > 0, 'ohne Daten: Lücke wird vorgeschlagen');
	const resLong = run(long, { list: [rl], plan: planL, goalLog: [] });
	assert.ok(rows(resLong, 'S7').length > 0);
	assert.deepEqual(rows(resLong, 'S25'), []);
});

test('S25: Titel mit Zeit bei Halteübungen', () => {
	const r = mk('r1', [setsBlock([item('a', 'bp', 3, '8–12'), item('b', 'br', 3, '10–12'), item('c', 'bi', 3, '12–15')])]);
	const plan = [planEntry(1, '16:00', r, false), planEntry(5, '16:00', r, false)];
	const [zug, rumpf] = rows(run([], { list: [r], plan, goalLog: [] }), 'S25');
	// ohne doppeltes „hinzu“ (das Wort steht im Label), Dosis ohne Umbruch: geschützte Leerzeichen, Wortverbinder nach „–“
	assert.equal(zug.title, 'Latzug, enger neutraler Griff ergänzen (2\u00a0×\u00a010–\u206012)');
	assert.equal(rumpf.title, 'Unterarmstütz (Plank) ergänzen (2\u00a0×\u00a030–\u206045\u00a0s)');
	assert.ok(!/hinzu/i.test(zug.title));
	assert.equal(rumpf.edits[0].item.reps, '30–45');
});

// Befund aus der Nachprüfung: r3 (Beinpresse, Bizeps, Plank) Mo, r4 (Beinpresse, Trizeps, Plank) Fr
const gapPlan = () => {
	const r3 = mk('r3', [setsBlock([item('a', 'bp'), item('b', 'bi'), item('c', 'plk', 2, '30–45')])]);
	const r4 = mk('r4', [setsBlock([item('a', 'bp'), item('b', 'tr'), item('c', 'plk', 2, '30–45')])]);
	return { list: [r3, r4], plan: [planEntry(1, '16:00', r3, false), planEntry(5, '16:00', r4, false)], goalLog: [] };
};

test('S25: Begründung und „Danach“ je Zeile gegen den Ausgangsplan; was erst zusammen reicht, steht dabei', () => {
	const s25 = rows(run([], gapPlan()), 'S25');
	assert.deepEqual(s25.map((x) => x.key), ['S25:r3:kraft:lz', 'S25:r3:kraft:br', 'S25:r4:kraft:bpk', 'S25:r4:kraft:rmb']);
	const [, , brust, ruecken] = s25;
	assert.match(brust.reason, /Brust an 0 von 2 Tagen/, 'Ausgangsplan, nicht „1 von 2“ nach der Brustpresse-Zeile');
	assert.match(ruecken.reason, /Rücken an 0 von 2 Tagen/);
	assert.ok(brust.data.lines.includes('Danach: Brust an 1 von 2 Tagen'));
	assert.ok(brust.data.lines.includes('Zusammen mit „Brustpresse Maschine, neutraler Griff“: Brust an 2 von 2 Tagen'));
	assert.ok(ruecken.data.lines.includes('Danach: Übung für Ziehen im Plan'), 'schließt allein auch die Zug-Lücke');
	assert.ok(ruecken.data.lines.includes('Zusammen mit „Latzug, enger neutraler Griff“: Rücken an 2 von 2 Tagen'));
	// jede Zeile allein übernommen: gültig, an der Stelle aus dem Ausgangsblock
	for (const x of s25) {
		const r = gapPlan().list.find((t) => t.id === x.routineId);
		const ap = applyChanges(r, [x], exercises);
		assert.ok(ap.ok, x.key);
		assert.deepEqual(validateRoutine(toForm(ap.routine), exercises), {});
	}
});

test('S25: abgelehnte Zeile verbraucht die Lücke nicht, es kommt der nächste Kandidat', () => {
	const g = gapPlan();
	const tips = { seen: { 'upd:S25:r3:kraft:lz': { state: 'never' } } };
	const s25 = rows(run([], { ...g, tips }), 'S25');
	assert.ok(!s25.some((x) => x.key === 'S25:r3:kraft:lz'));
	const zug = s25.find((x) => /fehlt eine Übung für Ziehen/.test(x.reason));
	assert.ok(zug, 'anderer Zug-Vorschlag');
	assert.equal(patternOf(byKey[zug.edits[0].item.exercise]).startsWith('zug'), true);
	const ruecken = s25.find((x) => /Rücken an/.test(x.reason));
	assert.match(ruecken.reason, /Rücken an 0 von 2 Tagen/);
	assert.ok(!ruecken.data.lines.some((l) => l.includes('Latzug')), 'nicht mit der abgelehnten Übung gerechnet');
	// „Nicht jetzt“ ruht ebenso
	const later = { seen: { 'upd:S25:r3:kraft:lz': { state: 'ok', until: new Date(NOW.getTime() + 86400000 * 30).toISOString() } } };
	assert.ok(!rows(run([], { ...g, tips: later }), 'S25').some((x) => x.key === 'S25:r3:kraft:lz'));
});

test('S25: einseitige Rumpfübung mit „je Seite“ im Titel und im Hinweis des Blocks', () => {
	const r = mk('r1', [setsBlock([item('a', 'bp', 3, '8–12'), item('b', 'br', 3, '10–12'), item('c', 'ru', 3, '10–12')])]);
	const plan = [planEntry(1, '16:00', r, false), planEntry(5, '16:00', r, false)];
	const coach = { v: 1, missing: ['plk'] };
	const rumpf = rows(run([], { list: [r], plan, goalLog: [], coach }), 'S25').find((x) => /Rumpf/.test(x.reason));
	assert.ok(rumpf);
	const ex = byKey[rumpf.edits[0].item.exercise];
	assert.ok(['db', 'bd', 'pp'].includes(ex.key), ex.key);
	assert.match(rumpf.title, /\u00a0je\u00a0Seite\)$/);
	assert.equal(rumpf.edits[0].note, `${ex.name}: ${rumpf.edits[0].item.reps} je Seite.`);
	const ap = applyChanges(r, [rumpf], exercises);
	assert.ok(ap.ok);
	assert.ok(ap.routine.blocks[0].hint.includes(`${ex.name}: ${rumpf.edits[0].item.reps} je Seite.`));
	assert.deepEqual(validateRoutine(toForm(ap.routine), exercises), {});
	// Hinweis nur einmal, und nur solange er gültig bleibt (≤ 300 Zeichen)
	assert.equal(applyChanges(ap.routine, [rumpf], exercises).routine.blocks[0].hint.split('je Seite').length, 2);
	const full = { ...r, blocks: [{ ...r.blocks[0], hint: 'x'.repeat(295) }] };
	assert.equal(applyChanges(full, [rumpf], exercises).routine.blocks[0].hint, 'x'.repeat(295));
});

test('trainedWeeks: Wochen mit Einheit im Fenster (höchstens WINDOW), damit die Seite „zu wenig Daten“ von „kein Muster“ trennt', () => {
	assert.equal(run([]).trainedWeeks, 0);
	assert.equal(run(weekly(1, 2)).trainedWeeks, 2);
	assert.equal(run(weekly(1, 6)).trainedWeeks, WINDOW);
});

// ---------- E6: „Was fällt schwer?“ und BMI-Automatik in der Kandidatenwahl ----------

test('E6: Kandidatenwahl sortiert wie der Planvorschlag; Grund an der Zeile, Kopfzeile nur bei Automatik; kein Signal „BMI“', () => {
	const ex = exercises.map((e) => (e.key === 'br' ? { ...e, archived: true } : e));
	const base = { list: own, exercises: ex, plan: STANDARD, entries: [], now: NOW, goalLog: GOAL };
	const s2 = (res) => rows(res, 'S2').find((x) => x.key.endsWith('kraft-br-2'));
	const plain = planUpdate({ ...base, coach: { v: 1, missing: ['bpk'] } });
	assert.equal(s2(plain).edits[0].to, 'lse');
	assert.equal(plain.ease, null);
	const own_ = planUpdate({ ...base, coach: { v: 1, missing: ['bpk'], prefs: { floor: true } } });
	assert.notEqual(s2(own_).edits[0].to, 'lse');
	assert.match(s2(own_).reason, /Ohne Boden zuerst – du hast „Am Boden“ als schwer markiert/);
	assert.ok(s2(own_).sources.includes('eigen'));
	assert.equal(own_.ease, null, 'eigene Angabe: nur der Grund an der Zeile');
	const body = { profile: { height_cm: 170, weight_kg: 95 } };
	const auto = planUpdate({ ...base, coach: { v: 1, missing: ['bpk'] }, ...body });
	assert.equal(s2(auto).edits[0].to, s2(own_).edits[0].to, 'gleiche Reihenfolge wie bei eigener Angabe');
	assert.match(s2(auto).reason, /Gewählt statt einer Übung am Boden\.$/, 'Ursache steht in der Kopfzeile, nicht doppelt an der Zeile');
	assert.doesNotMatch(s2(auto).reason, /Gestaltungsentscheidung|festgelegt|BMI/);
	assert.equal(s2(auto).ease, 'auto');
	assert.deepEqual([auto.ease.line, auto.ease.auto, auto.ease.open], ['Übungen ohne Boden zuerst, weil BMI\u00a0≥\u00a030', true, ['floor', 'impact']]);
	assert.ok(auto.ease.sources.includes(61) && auto.ease.sources.includes('G'));
	assert.ok(all(auto).every((x) => /^S\d+$/.test(x.signal)), 'kein Signal „BMI“');
	assert.deepEqual(all(auto).map((x) => x.signal), all(plain).map((x) => x.signal), 'keine zusätzlichen Signale');
	// „Nicht nötig“ (false) gilt auch ab BMI 30, auch im Grabstein (A15)
	assert.equal(s2(planUpdate({ ...base, coach: { v: 1, missing: ['bpk'], prefs: { floor: false } }, ...body })).edits[0].to, 'lse');
	assert.equal(planUpdate({ ...base, coach: { v: 1, cleared: true, restrictions: [], prefs: { floor: false, impact: false } }, ...body }).ease, null);
	// Datenschutz: keine Körperwerte im Ergebnis
	assert.doesNotMatch(JSON.stringify(auto.ease), /\b(95|170)\b/);
	// Kopfzeile nur aus sichtbaren Zeilen: umsortierte Zeilen nacheinander ablehnen („Nicht mehr vorschlagen“);
	// solange eine sichtbar ist, gibt es die Kopfzeile, danach nicht mehr
	const rest = (keys) => planUpdate({ ...base, coach: { v: 1, missing: ['bpk'] }, ...body, tips: { v: 1, seen: Object.fromEntries(keys.map((k) => [`upd:${k}`, { state: 'never' }])) } });
	const resting = [];
	let res = auto;
	for (let i = 0; i < 10; i++) {
		const eased = all(res).filter((x) => x.ease === 'auto').map((x) => x.key);
		assert.equal(res.ease !== null, eased.length > 0, `Runde ${i}`);
		if (!eased.length) break;
		resting.push(...eased);
		res = rest(resting);
	}
	assert.ok(resting.includes(s2(auto).key));
	assert.equal(s2(res), undefined);
	assert.equal(res.ease, null);
});

test('S9: „Rest kürzen“ (budget.rest) zählt nicht als Zeitbudget vom Start', () => {
	const budget = { minutes: 45, from: 61, to: 45, skip: [], rest: true };
	const entries = [1, 2, 3].map((k) => ent(wk(k, 0), kraftR, { duration: 90, planTrace: tr(kraftR, { budget }) }));
	entries.push(...[4, 5].map((k) => ent(wk(k, 0), kraftR, { duration: 90 })));
	assert.deepEqual(rows(run(entries.sort((a, b) => a.started.localeCompare(b.started))), 'S9'), []);
});
