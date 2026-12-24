import '../helpers/tz.js';
import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { phaseAt, dayKey, cachedPhaseLog } from '../../src/lib/phase.js';
import { goalLog, goalAt, goalSince, withGoal, goalFromPlan, refreshGoal, adoptPlanGoal, adoptPendingPhase, validGoalLog, lastPlanGoal } from '../../src/lib/goal.js';
import { routineFor, isOptional, planForDay } from '../../src/lib/schedule.js';
import { weekSummary } from '../../src/lib/stats.js';
import { DEFAULT_NOTIFY } from '../../src/lib/notify.js';
import { loadSeed } from '../helpers/seed.js';

const { templates, exercises } = loadSeed();
let server, fail, calls;

beforeEach(() => {
	localStorage.clear();
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	server = { goal_log: [], phase_log: [] };
	fail = false;
	calls = [];
	pb.collection = () => ({
		getOne: async () => { calls.push('get'); if (fail) throw new Error('offline'); return structuredClone(server); },
		update: async (_id, d) => { calls.push('update'); if (fail) throw new Error('offline'); Object.assign(server, structuredClone(d)); return server; }
	});
});

const cardio = (id, min, { zone2 = true, role = 'main', optional = false } = {}) => ({
	id, type: 'cardio', name: 'Zone 2', optional, minutes: min,
	cardio: { role, zone2, activity: '', watts: 0, speed_kmh: 0, incline_pct: 0 },
	items: [{ id: `${id}-z2-0`, exercise: zone2 ? 'z2' : 'warm', seconds: min * 60 }]
});
const sets = { id: 'kraft', type: 'sets', name: 'Kraft', optional: false, minutes: 30, items: [{ id: 'i1', exercise: 'bp', sets: 3, reps: '12–15' }] };
const A = { id: 'rA', name: 'Kraft A', kind: 'kraft', format: 2, user: 'u1', blocks: [cardio('warm', 10, { zone2: false, role: 'warm' }), sets, cardio('cardio', 20)] };
const B = { id: 'rB', name: 'Kraft B', kind: 'kraft', format: 2, user: 'u1', blocks: [sets, cardio('cardio', 25), cardio('b2', 5, { optional: true })] };
const M = { id: 'rM', name: 'Ausdauer', kind: 'ausdauer', format: 2, user: 'u1', blocks: [cardio('cardio', 45)] };
const plan = [
	{ day: 1, time: '16:00', kind: 'kraft', routine: 'rA', optional: false },
	{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'rM' },
	{ day: 5, time: '16:00', kind: 'kraft', routine: 'rB', optional: false }
];
const log = [{ from: '2000-01-03', kraft: 2, zone2: 56 }, { from: '2026-11-23', kraft: 2, zone2: 40 }];

test('Phase pro Woche (Rückfall): vor dem ersten Wechsel gilt a, ab dem Montag der Wechselwoche b', () => {
	const pl = [{ phase: 'b', from: '2026-11-23' }];
	assert.equal(phaseAt([], new Date(2026, 10, 27)), 'a');
	assert.equal(phaseAt(pl, new Date(2026, 10, 22, 23, 59)), 'a');
	assert.equal(phaseAt(pl, new Date(2026, 10, 23, 0, 0)), 'b');
	assert.equal(phaseAt(pl, new Date(2026, 10, 26)), 'b');
	assert.equal(phaseAt([{ phase: 'a', from: '2026-12-07' }, ...pl], new Date(2026, 11, 8)), 'a');
	assert.equal(dayKey(new Date(2026, 0, 5)), '2026-01-05');
});

test('Phasen-Log für den Rückfall kommt vom Konto, sonst aus dem lokalen Stand', () => {
	localStorage.setItem('tl-phase-log', JSON.stringify({ log: [{ phase: 'b', from: '2026-11-09' }], dirty: false }));
	assert.deepEqual(cachedPhaseLog(), [{ phase: 'b', from: '2026-11-09' }]);
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', phase_log: [{ phase: 'b', from: '2026-11-23' }, { from: 'kaputt' }] });
	assert.deepEqual(cachedPhaseLog(), [{ phase: 'b', from: '2026-11-23' }]);
});

test('goalAt: vor, am und nach einem Wechsel; ohne Log das alte Soll aus der Phase', () => {
	assert.deepEqual(goalAt(log, new Date(2026, 10, 22, 23, 59)), { kraft: 2, zone2: 56 });
	assert.deepEqual(goalAt(log, new Date(2026, 10, 23)), { kraft: 2, zone2: 40 });
	assert.deepEqual(goalAt(log, new Date(2026, 11, 3)), { kraft: 2, zone2: 40 });
	const fallback = { templates, phaseLog: [{ phase: 'b', from: '2026-11-23' }] };
	assert.deepEqual(goalAt([], new Date(2026, 10, 20), fallback), { kraft: 2, zone2: 80 });
	assert.deepEqual(goalAt([], new Date(2026, 10, 27), fallback), { kraft: 2, zone2: 60 });
	// Nur ein Eintrag nach dem Datum: dort gilt wie im Go-Backend der Rückfall
	assert.deepEqual(goalAt([{ from: '2026-11-30', kraft: 3, zone2: 50 }], new Date(2026, 10, 27), fallback), { kraft: 2, zone2: 60 });
	assert.deepEqual(goalSince(log, new Date(2026, 11, 3)), new Date(2026, 10, 23));
	assert.equal(goalSince([], new Date()), null);
});

test('Log wird geprüft, sortiert und gerundet', () => {
	assert.deepEqual(validGoalLog([{ from: '2026-11-23', kraft: 3.4, zone2: 49.6 }, { from: '2000-01-03', kraft: 2, zone2: 56 }, { from: 'x', kraft: 1, zone2: 1 }, { from: '2026-12-07', kraft: '2', zone2: 1 }, null]), [
		{ from: '2000-01-03', kraft: 2, zone2: 56 },
		{ from: '2026-11-23', kraft: 3, zone2: 50 }
	]);
	assert.deepEqual(validGoalLog('kaputt'), []);
});

test('withGoal: ersetzt den Eintrag derselben Woche, lässt ihn bei gleichem Wert weg', () => {
	const thu = new Date(2026, 11, 3);
	assert.deepEqual(withGoal(log, { kraft: 3, zone2: 50 }, thu), [...log, { from: '2026-11-30', kraft: 3, zone2: 50 }]);
	const changed = withGoal(log, { kraft: 3, zone2: 50 }, thu);
	assert.deepEqual(withGoal(changed, { kraft: 2, zone2: 60 }, thu), [...log, { from: '2026-11-30', kraft: 2, zone2: 60 }]);
	assert.deepEqual(withGoal(changed, { kraft: 2, zone2: 40 }, thu), log, 'zurück auf den Vorgänger: Eintrag der Woche fällt weg');
	assert.deepEqual(withGoal(log, { kraft: 2, zone2: 40 }, thu), log);
	assert.deepEqual(withGoal([], { kraft: 2, zone2: 56 }, thu), [{ from: '2026-11-30', kraft: 2, zone2: 56 }]);
});

test('Wochenplan: Routine je Eintrag, Rückfall über die Art, Bonus, erster Eintrag des Tages', () => {
	const list = [A, B, { ...M, archived: true }, { id: 'rM2', name: 'Rad', kind: 'ausdauer' }];
	assert.equal(routineFor(plan[0], list).id, 'rA');
	assert.equal(routineFor({ day: 2, time: '10:00', kind: 'kraft' }, list).id, 'rA');
	assert.equal(routineFor({ day: 2, time: '10:00', kind: 'kraft', routine: 'weg' }, list).id, 'rA');
	assert.equal(routineFor(plan[1], list).id, 'rM2', 'archiviert → erste aktive gleicher Art');
	assert.equal(routineFor({ kind: 'ausdauer' }, [A]), null);
	assert.equal(routineFor(null, list), null);
	assert.equal(isOptional(plan[0]), false);
	assert.equal(isOptional(plan[1]), true, 'ohne Angabe: Ausdauer ist Bonus');
	assert.equal(isOptional({ kind: 'ausdauer', optional: false }), false);
	assert.equal(isOptional({ kind: 'kraft' }), false);
	const twice = [{ day: 1, time: '18:00', kind: 'ausdauer' }, ...plan];
	assert.equal(planForDay(twice, new Date(2026, 10, 30)).time, '16:00');
	assert.equal(planForDay(plan, new Date(2026, 11, 1)), null);
});

test('goalFromPlan: nur Tage ohne Bonus, Ausdauer aus allen Cardio-Blöcken der Routinen (auch Aufwärmen, weglassbare zählen)', () => {
	assert.deepEqual(goalFromPlan(plan, [A, B, M]), { kraft: 2, zone2: 60 });
	assert.deepEqual(goalFromPlan(plan.map((e) => ({ ...e, optional: false })), [A, B, M]), { kraft: 2, zone2: 105 });
	assert.deepEqual(goalFromPlan([...plan, { day: 6, time: '10:00', kind: 'kraft', routine: 'rA' }], [A, B, M]), { kraft: 3, zone2: 90 });
	assert.deepEqual(goalFromPlan([], [A]), { kraft: 0, zone2: 0 });
	assert.deepEqual(goalFromPlan(plan, []), { kraft: 0, zone2: 0 });
	// Standardvorlagen im Format 1 (noch keine eigenen Routinen) mit Phase a
	assert.deepEqual(goalFromPlan(DEFAULT_NOTIFY.plan, templates, { exercises }), { kraft: 2, zone2: 80 });
	assert.deepEqual(goalFromPlan(DEFAULT_NOTIFY.plan, templates, { phaseKey: 'b', exercises }), { kraft: 2, zone2: 60 });
});

test('Wochenübersicht mit goal_log: frühere Wochen behalten ihr Soll', () => {
	const w = weekSummary([], { goal: (start) => goalAt(log, start), now: new Date(2026, 11, 3), weeks: 3 });
	assert.deepEqual(w.map((k) => [k.key, k.kraftSoll, k.soll]), [['2026-W47', 2, 56], ['2026-W48', 2, 40], ['2026-W49', 2, 40]]);
});

test('refreshGoal: neues Soll ab dieser Woche, vergangene Wochen unverändert, gleiches Soll schreibt nichts', async () => {
	localStorage.setItem('tl-goal_log', JSON.stringify({ value: log, dirty: false }));
	const thu = new Date(2026, 11, 3);
	const before = [0, 1, 2, 3].map((w) => goalAt(goalLog.get(), new Date(2026, 10, 26 - 7 * w)));
	let r = refreshGoal({ plan, templates: [A, B, M], exercises, now: thu });
	assert.deepEqual(r, { goal: { kraft: 2, zone2: 60 }, changed: true });
	assert.deepEqual(goalLog.get(), [...log, { from: '2026-11-30', kraft: 2, zone2: 60 }]);
	assert.deepEqual([0, 1, 2, 3].map((w) => goalAt(goalLog.get(), new Date(2026, 10, 26 - 7 * w))), before);
	await goalLog.sync();
	assert.deepEqual(server.goal_log, goalLog.get());
	calls = [];
	r = refreshGoal({ plan, templates: [A, B, M], exercises, now: new Date(2026, 11, 4) });
	assert.equal(r.changed, false);
	assert.deepEqual(calls, []);
	assert.deepEqual(refreshGoal({ plan, templates: [], exercises: [], now: thu }), { goal: null, changed: false }, 'ohne Katalog nichts');
	assert.deepEqual(calls, []);
});

test('adoptPlanGoal: Soll von vor „ein Topf“ folgt dem Plan ab dieser Woche, späteres Soll und Cache bleiben (Prüfung 14. 12., S1)', async () => {
	localStorage.setItem('tl-goal_log', JSON.stringify({ value: log, dirty: false }));
	server.goal_log = structuredClone(log);
	const mon = new Date(2026, 11, 14);
	assert.deepEqual(await adoptPlanGoal(null, { now: mon, plan }), { goal: null, changed: false }, 'ohne frischen Katalog nichts');
	const r = await adoptPlanGoal({ templates: [A, B, M], exercises }, { now: mon, plan });
	assert.deepEqual(r, { goal: { kraft: 2, zone2: 60 }, changed: true });
	assert.deepEqual(goalLog.get(), [...log, { from: '2026-12-14', kraft: 2, zone2: 60, auto: true }]);
	// ein nach dem 7. 12. gespeichertes Soll bleibt, auch wenn der Plan anders rechnet
	const kept = [...log, { from: '2026-12-07', kraft: 2, zone2: 30 }];
	localStorage.setItem('tl-goal_log', JSON.stringify({ value: kept, dirty: false }));
	server.goal_log = kept;
	assert.equal((await adoptPlanGoal({ templates: [A, B, M], exercises }, { now: mon, plan })).changed, false);
	assert.deepEqual(goalLog.get(), kept);
	// krummes Ausdauer-Soll von vor den 5er-Schritten (20. 12. 2026) folgt einmal dem Plan, ein späteres bleibt
	const odd = [...log, { from: '2026-12-07', kraft: 2, zone2: 76 }];
	localStorage.setItem('tl-goal_log', JSON.stringify({ value: odd, dirty: false }));
	server.goal_log = odd;
	assert.deepEqual(await adoptPlanGoal({ templates: [A, B, M], exercises }, { now: mon, plan }), { goal: { kraft: 2, zone2: 60 }, changed: true });
	const later = [...log, { from: '2026-12-21', kraft: 2, zone2: 76 }];
	localStorage.setItem('tl-goal_log', JSON.stringify({ value: later, dirty: false }));
	server.goal_log = later;
	assert.equal((await adoptPlanGoal({ templates: [A, B, M], exercises }, { now: new Date(2026, 11, 21), plan })).changed, false);
});

test('Soll liegt am Konto: offline gemerkt, später hochgeladen; anderes Gerät übernimmt es', async () => {
	fail = true;
	goalLog.set(withGoal([], { kraft: 3, zone2: 84 }, new Date(2026, 11, 3)));
	await goalLog.sync();
	assert.equal(goalLog.pending(), true);
	assert.deepEqual(server.goal_log, []);
	fail = false;
	await goalLog.sync();
	assert.deepEqual(server.goal_log, [{ from: '2026-11-30', kraft: 3, zone2: 84 }]);
	assert.equal(goalLog.pending(), false);
	server.goal_log = log;
	await goalLog.sync();
	assert.deepEqual(goalLog.get(), log);
});

test('Offen gebliebener Phasenwechsel eines früheren App-Stands wird einmal als Soll übernommen', async () => {
	server.goal_log = [{ from: '2000-01-03', kraft: 2, zone2: 56 }];
	server.phase_log = [];
	localStorage.setItem('tl-phase-log', JSON.stringify({ log: [{ phase: 'b', from: '2026-11-30' }], dirty: true }));
	assert.equal(await adoptPendingPhase(templates), true);
	await goalLog.sync();
	assert.deepEqual(server.goal_log, [{ from: '2000-01-03', kraft: 2, zone2: 56 }, { from: '2026-11-30', kraft: 2, zone2: 60 }]);
	assert.equal(JSON.parse(localStorage.getItem('tl-phase-log')).dirty, false);
	calls = [];
	assert.equal(await adoptPendingPhase(templates), false, 'nur einmal');
	assert.deepEqual(calls, []);
});

test('Offener Phasenwechsel: ohne Netz oder Vorlagen bleibt er für später liegen; schon am Konto: nichts zu tun', async () => {
	localStorage.setItem('tl-phase-log', JSON.stringify({ log: [{ phase: 'b', from: '2026-11-30' }], dirty: true }));
	fail = true;
	assert.equal(await adoptPendingPhase(templates), false);
	fail = false;
	assert.equal(await adoptPendingPhase([]), false);
	assert.equal(JSON.parse(localStorage.getItem('tl-phase-log')).dirty, true);
	server.phase_log = [{ phase: 'b', from: '2026-11-30' }];
	assert.equal(await adoptPendingPhase(templates), false);
	assert.deepEqual(calls.filter((c) => c === 'update'), []);
	assert.equal(JSON.parse(localStorage.getItem('tl-phase-log')).dirty, false);
});

// Korrektur A8: Ohne goal_log bekommt nur ein Bestandskonto den alten Rückfall; ein neues Konto („Später“ im
// Onboarding) hat kein Wochen-Soll – sonst stünde auf Start „Kraft 0/2 · Zone 2 0/56 min“ für einen nie gewählten Plan.
test('goalAt: neues Konto ohne goal_log hat kein Soll, Bestandskonto den Rückfall', () => {
	const d = new Date(2026, 11, 9);
	assert.deepEqual(goalAt([], d, { legacy: false }), { kraft: 0, zone2: 0 });
	assert.equal(goalAt([], d, { legacy: true }).kraft, 2);
	const saved = pb.authStore.record;
	try {
		pb.authStore.save('t', { id: 'neu', created: '2026-12-05 10:00:00.000Z' });
		assert.deepEqual(goalAt([], d), { kraft: 0, zone2: 0 }, 'Vorgabe: angemeldetes neues Konto');
		assert.deepEqual(goalAt([{ from: '2026-12-07', kraft: 2, zone2: 40 }], d), { kraft: 2, zone2: 40 }, 'mit Eintrag wie bisher');
		pb.authStore.save('t', { id: 'alt', created: '2026-11-01 10:00:00.000Z' });
		assert.equal(goalAt([], d).kraft, 2, 'Bestandskonto: Rückfall');
	} finally {
		if (saved) pb.authStore.save('t', saved); else pb.authStore.clear();
	}
});

test('adoptPlanGoal-Eintrag trägt `auto` und gilt nicht als Planänderung (UX-Prüfung 14. 12. 2026)', () => {
	const log = [{ from: '2026-11-02', kraft: 2, zone2: 56 }];
	const next = withGoal(log, { kraft: 2, zone2: 115 }, new Date(2026, 11, 15, 9), { auto: true });
	assert.deepEqual(next.at(-1), { from: '2026-12-14', kraft: 2, zone2: 115, auto: true });
	assert.deepEqual(validGoalLog(next).at(-1), next.at(-1));
	assert.equal(lastPlanGoal(next).from, '2026-11-02');
	assert.equal(withGoal(log, { kraft: 3, zone2: 56 }, new Date(2026, 11, 15, 9)).at(-1).auto, undefined);
	assert.equal(lastPlanGoal([]), undefined);
});
