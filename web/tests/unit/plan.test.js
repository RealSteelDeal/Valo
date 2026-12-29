import '../helpers/tz.js';
import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { WEEK_ORDER, dayShort, dayEntries, setDay, routineDays, routineWeekdays, withoutRoutine, abPlan } from '../../src/lib/schedule.js';
import { planEntry } from '../../src/lib/notify.js';
import { linkPlan, adoptStandardPlan } from '../../src/lib/onboard.js';
import { savePlan, removeRoutine, changePlan, saveRoutineChanges, applyPlanUpdate } from '../../src/lib/planActions.js';
import { coach } from '../../src/lib/coach.js';
import { tipsState, changeResting } from '../../src/lib/tips.js';
import { writeDraft } from '../../src/lib/routine.js';
import { goalLog } from '../../src/lib/goal.js';
import { loadSeed } from '../helpers/seed.js';

const seed = loadSeed();
const kraftA = { id: 'ra', name: 'Kraft A', kind: 'kraft', user: 'u1', format: 2, blocks: [{ id: 'cardio', type: 'cardio', cardio: { role: 'main', zone2: true }, items: [{ id: 'z', exercise: 'z2', seconds: 1200 }] }] };
const kraftB = { id: 'rb', name: 'Kraft B', kind: 'kraft', user: 'u1', format: 2, blocks: [] };
const ausdauer = { id: 'rm', name: 'Ausdauer', kind: 'ausdauer', user: 'u1', format: 2, blocks: [] };
const list = [kraftA, kraftB, ausdauer];

let user, templates, calls;
beforeEach(() => {
	localStorage.clear();
	user = { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', goal_log: [] };
	pb.authStore.save('token', structuredClone(user));
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	templates = [];
	calls = [];
	pb.collection = (name) => ({
		getOne: async () => structuredClone(user),
		create: async (d) => {
			calls.push({ op: 'create', name, d });
			const r = { id: `own_${templates.length}`, updated: '2026-12-03 10:00:00.000Z', ...d };
			templates.push(r);
			return r;
		},
		update: async (id, d) => {
			calls.push({ op: 'update', name, id, d });
			if (name === 'users') {
				Object.assign(user, structuredClone(d));
				pb.authStore.save('token', structuredClone(user));
				return structuredClone(user);
			}
			return { id, ...d };
		}
	});
});

test('Wochenplan-Zeilen: Montag zuerst, Kürzel, Einträge je Tag nach Uhrzeit', () => {
	assert.deepEqual(WEEK_ORDER, [1, 2, 3, 4, 5, 6, 0]);
	assert.deepEqual(WEEK_ORDER.map(dayShort), ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']);
	const plan = [{ day: 1, time: '18:00', kind: 'kraft' }, { day: 1, time: '07:00', kind: 'ausdauer' }, { day: 5, time: '16:00', kind: 'kraft' }];
	assert.deepEqual(dayEntries(plan, 1).map((e) => e.time), ['07:00', '18:00']);
	assert.deepEqual(dayEntries(plan, 2), []);
});

test('setDay ersetzt alle Einträge des Tages (Altdaten mit zwei Einträgen) oder macht ihn zum Ruhetag', () => {
	const plan = [{ day: 1, time: '18:00', kind: 'kraft' }, { day: 1, time: '07:00', kind: 'ausdauer' }, { day: 5, time: '16:00', kind: 'kraft' }];
	const next = setDay(plan, 1, planEntry(1, '17:30', kraftA, false));
	assert.deepEqual(dayEntries(next, 1), [{ day: 1, time: '17:30', kind: 'kraft', routine: 'ra', optional: false }]);
	assert.equal(next.length, 2);
	assert.deepEqual(setDay(plan, 1, null), [{ day: 5, time: '16:00', kind: 'kraft' }]);
	assert.equal(plan.length, 3, 'Eingabe bleibt unverändert');
});

test('Tage einer Routine, Routine entfernen, Kurzfassung für die Einstellungen', () => {
	const plan = [planEntry(1, '16:00', kraftA, false), planEntry(3, '08:00', ausdauer, true), planEntry(5, '16:00', kraftA, false), { day: 6, time: '10:00', kind: 'kraft' }];
	assert.equal(routineDays(plan, kraftA, list), 'Mo, Fr, Sa', 'Altdaten ohne routine gehören zur ersten Kraft-Routine');
	assert.equal(routineDays(plan, kraftB, list), '');
	// Wochentage als Zahlen in Wochenreihenfolge (Tagesspalte der Routinenliste); So kommt zuletzt
	assert.deepEqual(routineWeekdays(plan, kraftA, list), [1, 5, 6]);
	assert.deepEqual(routineWeekdays([...plan, planEntry(0, '09:00', ausdauer, true)], ausdauer, list), [3, 0]);
	assert.deepEqual(routineWeekdays(plan, kraftB, list), []);
	assert.deepEqual(routineWeekdays(plan, null, list), []);
	assert.deepEqual(withoutRoutine(plan, 'rm', list).map((e) => e.day), [1, 5, 6]);
});

test('linkPlan: Einträge ohne Routine bekommen sie samt Bonus wie bisher, vorhandene bleiben', () => {
	const plan = [{ day: 1, time: '16:00', kind: 'kraft' }, { day: 3, time: '08:00', kind: 'ausdauer' }, planEntry(5, '16:00', kraftB, false)];
	const res = linkPlan(plan, list);
	assert.equal(res.changed, true);
	assert.deepEqual(res.plan, [
		{ day: 1, time: '16:00', kind: 'kraft', routine: 'ra', optional: false },
		{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'rm', optional: true },
		{ day: 5, time: '16:00', kind: 'kraft', routine: 'rb', optional: false }
	]);
	assert.equal(linkPlan(res.plan, list).changed, false);
});

test('adoptStandardPlan: neues Konto bekommt Routinen, verknüpften Plan und Soll seit jeher', async () => {
	const load = async () => ({ exercises: seed.exercises, templates: [...seed.templates, ...templates] });
	const res = await adoptStandardPlan({ load });
	assert.equal(res.created, true);
	assert.deepEqual(templates.map((t) => [t.key, t.format, t.name]), [['gk.u.u1', 2, 'Ganzkörper · Kraft'], ['mi.u.u1', 2, 'Ausdauer']]);
	assert.deepEqual(user.notify.plan.map((e) => [e.day, e.routine, e.optional]), [[1, 'own_0', false], [3, 'own_1', true], [5, 'own_0', false]]);
	assert.deepEqual(goalLog.get(), [{ from: '2000-01-03', kraft: 2, zone2: 80 }]); // Ausdauer: Aufwärmen 10 + Zone 2 30 je Krafttag
	// Zweiter Start: nichts mehr anzulegen
	const n = calls.length;
	assert.equal((await adoptStandardPlan({ load })).created, false);
	assert.equal(calls.filter((c) => c.op === 'create').length, calls.slice(0, n).filter((c) => c.op === 'create').length);
});

test('adoptStandardPlan: offline oder ohne Anmeldung passiert nichts, Fehler werfen nicht', async () => {
	Object.defineProperty(pb.authStore, 'isValid', { get: () => false, configurable: true });
	assert.deepEqual(await adoptStandardPlan({ load: async () => { throw new Error('nie'); } }), { created: false, catalog: null });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	assert.deepEqual(await adoptStandardPlan({ load: async () => { throw new Error('offline'); } }), { created: false, catalog: null });
});

test('savePlan: speichert am Konto und setzt das Soll ab dieser Woche', async () => {
	const tpls = [...list];
	const plan = [planEntry(1, '17:30', kraftA, false), planEntry(3, '08:00', ausdauer, true), planEntry(5, '16:00', kraftB, false)];
	const { saved, goal } = await savePlan(plan, { templates: tpls, exercises: [] });
	assert.deepEqual(user.notify.plan, saved.plan);
	assert.equal(saved.plan[0].time, '17:30');
	assert.deepEqual(goal.goal, { kraft: 2, zone2: 20 });
	assert.equal(goal.changed, true);
	assert.deepEqual(goalLog.get().at(-1).kraft, 2);
});

test('removeRoutine: archiviert mit format 2, Tage werden Ruhetage, Rückgängig stellt beides her', async () => {
	const tpls = list.map((t) => ({ ...t }));
	const plan = [planEntry(1, '16:00', kraftA, false), planEntry(5, '16:00', kraftB, false)];
	await savePlan(plan, { templates: tpls, exercises: [] });
	calls.length = 0;
	const undo = await removeRoutine(tpls[1], { templates: tpls, exercises: [] });
	const arch = calls.findIndex((c) => c.name === 'templates');
	assert.deepEqual(calls[arch], { op: 'update', name: 'templates', id: 'rb', d: { archived: true, format: 2 } });
	assert.ok(calls.findIndex((c) => c.name === 'users') < arch, 'erst der Plan, dann die Routine (LOG2-09)');
	assert.equal(tpls[1].archived, true);
	assert.deepEqual(user.notify.plan.map((e) => e.day), [1]);
	await undo();
	assert.equal(tpls[1].archived, false);
	assert.ok(calls.some((c) => c.name === 'templates' && c.d.archived === false && c.d.format === 2));
	assert.deepEqual(user.notify.plan.map((e) => [e.day, e.routine]), [[1, 'ra'], [5, 'rb']]);
});

test('removeRoutine: scheitert der Plan, ist nichts geändert; scheitert das Archivieren, geht der Plan zurück (LOG2-09)', async () => {
	const tpls = list.map((t) => ({ ...t }));
	const plan = [planEntry(1, '16:00', kraftA, false), planEntry(5, '16:00', kraftB, false)];
	await savePlan(plan, { templates: tpls, exercises: [] });
	const col = pb.collection;
	const failing = (which) => (name) => {
		const c = col(name);
		return name === which ? { ...c, update: async () => { throw new Error('kein Netz'); } } : c;
	};
	calls.length = 0;
	try {
		pb.collection = failing('users');
		await assert.rejects(removeRoutine(tpls[1], { templates: tpls, exercises: [] }));
		assert.equal(tpls[1].archived, undefined);
		assert.equal(calls.some((c) => c.name === 'templates'), false, 'Routine nicht angefasst');
		assert.deepEqual(user.notify.plan.map((e) => e.day), [1, 5]);
		pb.collection = failing('templates');
		await assert.rejects(removeRoutine(tpls[1], { templates: tpls, exercises: [] }));
		assert.equal(tpls[1].archived, undefined);
		assert.deepEqual(user.notify.plan.map((e) => [e.day, e.routine]), [[1, 'ra'], [5, 'rb']], 'Plan wieder wie vorher');
	} finally {
		pb.collection = col;
	}
});

test('abPlan: Mo → A, Fr → B mit bisheriger Uhrzeit (sonst 16:00), zählt; Mittwoch-Ausdauer zählt mit Schalter; andere Tage bleiben', () => {
	const ga = { id: 'ga', name: 'Ganzkörper · Beine', kind: 'kraft', format: 2, blocks: [] };
	const gb = { id: 'gb', name: 'Ganzkörper · Rücken', kind: 'kraft', format: 2, blocks: [] };
	const all = [...list, ga, gb];
	const plan = [
		{ day: 1, time: '17:30', kind: 'kraft', routine: 'ra', optional: false },
		{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'rm', optional: true },
		{ day: 6, time: '10:00', kind: 'kraft', routine: 'rb', optional: true }
	];
	const res = abPlan(plan, all, ga, gb);
	assert.deepEqual(res.plan, [
		{ day: 6, time: '10:00', kind: 'kraft', routine: 'rb', optional: true },
		{ day: 1, time: '17:30', kind: 'kraft', routine: 'ga', optional: false },
		{ day: 5, time: '16:00', kind: 'kraft', routine: 'gb', optional: false },
		{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'rm', optional: false }
	]);
	assert.deepEqual(res.changes.map((c) => [c.day, c.before?.id ?? null, c.after.id, c.time, c.counts]), [[1, 'ra', 'ga', '17:30', true], [5, null, 'gb', '16:00', true], [3, 'rm', 'rm', '08:00', true]]);
	assert.equal(res.wednesday, plan[1]);
	assert.equal(plan.length, 3, 'Eingabe unverändert');

	const off = abPlan(plan, all, ga, gb, { wedCounts: false });
	assert.deepEqual(dayEntries(off.plan, 3), [plan[1]], 'Bonus bleibt Bonus');
	assert.ok(!off.changes.some((c) => c.day === 3));

	// Mittwoch zählt schon: an = nichts zu tun, aus = Bonus
	const counted = setDay(plan, 3, { ...plan[1], optional: false });
	assert.ok(!abPlan(counted, all, ga, gb).changes.some((c) => c.day === 3));
	assert.equal(dayEntries(abPlan(counted, all, ga, gb, { wedCounts: false }).plan, 3)[0].optional, true);

	// Kein Ausdauertag am Mittwoch: kein Schalter, Mittwoch bleibt
	const kraftWed = [{ day: 3, time: '18:00', kind: 'kraft', routine: 'rb', optional: false }];
	const k = abPlan(kraftWed, all, ga, gb);
	assert.equal(k.wednesday, null);
	assert.deepEqual(dayEntries(k.plan, 3), kraftWed);
	assert.equal(abPlan([], all, ga, gb).wednesday, null);

	// Altdaten mit zwei Einträgen am Montag: werden ersetzt, Uhrzeit des ersten
	const two = [{ day: 1, time: '18:00', kind: 'kraft', routine: 'ra' }, { day: 1, time: '07:00', kind: 'ausdauer', routine: 'rm' }];
	assert.deepEqual(dayEntries(abPlan(two, all, ga, gb).plan, 1), [{ day: 1, time: '07:00', kind: 'kraft', routine: 'ga', optional: false }]);
	// schon so geplant: keine Änderung
	const done = abPlan(res.plan, all, ga, gb);
	assert.deepEqual(done.changes, []);
	assert.equal(done.plan, res.plan);
});

test('changePlan: speichert nacheinander, liefert Rückgängig; Fehler lassen den Plan stehen', async () => {
	const tpls = list.map((t) => ({ ...t }));
	const a = [planEntry(1, '16:00', kraftA, false)];
	const b = [planEntry(1, '16:00', kraftA, false), planEntry(5, '16:00', kraftB, false)];
	await savePlan(a, { templates: tpls, exercises: [] });
	const first = changePlan(b, { templates: tpls, exercises: [] });
	const second = changePlan(a, { prev: b, templates: tpls, exercises: [] });
	const [r1, r2] = await Promise.all([first, second]);
	assert.equal(r1.saved.plan.length, 2);
	assert.deepEqual(user.notify.plan.map((e) => e.day), [1]); // die spätere Änderung gewinnt
	await r2.undo();
	assert.deepEqual(user.notify.plan.map((e) => e.day), [1, 5]);
	const update = pb.collection;
	pb.collection = () => ({ update: async () => { throw new Error('offline'); } });
	await assert.rejects(changePlan(a, { templates: tpls, exercises: [] }));
	pb.collection = update;
	// die Kette läuft nach einem Fehler weiter
	assert.equal((await changePlan(a, { templates: tpls, exercises: [] })).saved.plan.length, 1);
});

test('saveRoutineChanges: nur ohne Konflikt, speichert mit format 2 und Item-IDs, Rückgängig schreibt die alten Blöcke', async () => {
	const routine = { id: 'rr', name: 'Kraft', kind: 'kraft', user: 'u1', format: 2, updated: '2026-12-01 10:00:00.000Z', blocks: [{ id: 'kraft', type: 'sets', name: 'Übungen', optional: false, minutes: 10, items: [{ id: 'a', exercise: 'br', sets: 1, reps: '10–12', rest: 60 }, { id: 'b', exercise: 'ru', sets: 3, reps: '10–12', rest: 60 }] }] };
	let server = structuredClone(routine);
	const tpls = [structuredClone(routine)];
	pb.collection = (name) => ({
		getOne: async () => structuredClone(name === 'templates' ? server : user),
		update: async (id, d) => {
			calls.push({ op: 'update', name, id, d });
			if (name === 'users') { Object.assign(user, structuredClone(d)); pb.authStore.save('token', structuredClone(user)); return structuredClone(user); }
			server = { ...server, ...structuredClone(d), updated: '2026-12-04 10:00:00.000Z' };
			return structuredClone(server);
		}
	});
	const change = { key: 'S17:rr:a', routineId: 'rr', edits: [{ type: 'sets', blockId: 'kraft', itemId: 'a', from: 1, to: 2 }] };
	const res = await saveRoutineChanges(routine, [change], { templates: tpls, exercises: seed.exercises });
	assert.equal(res.ok, true);
	const upd = calls.find((c) => c.name === 'templates');
	assert.equal(upd.d.format, 2);
	assert.deepEqual(upd.d.blocks[0].items.map((it) => [it.id, it.sets]), [['a', 2], ['b', 3]]);
	assert.equal(tpls[0].blocks[0].items[0].sets, 2);
	await res.undo();
	assert.deepEqual(server.blocks, routine.blocks);
	assert.equal(calls.filter((c) => c.name === 'templates').at(-1).d.format, 2);
	// Konflikte: am Server geändert, Entwurf offen, Vorschlag veraltet
	assert.deepEqual(await saveRoutineChanges(routine, [change], { templates: tpls, exercises: seed.exercises }), { ok: false, reason: 'changed' });
	const fresh = { ...routine, updated: server.updated };
	writeDraft('rr', server.updated, {});
	assert.deepEqual(await saveRoutineChanges(fresh, [change], { templates: tpls, exercises: seed.exercises }), { ok: false, reason: 'draft' });
	localStorage.clear();
	server.blocks[0].items[0].sets = 4;
	assert.deepEqual(await (async () => { server.archived = true; const r = await saveRoutineChanges({ ...fresh, updated: '' }, [change], { templates: tpls, exercises: seed.exercises }); server.archived = false; return r; })(), { ok: false, reason: 'gone' }, 'anderswo gelöscht: nichts in eine unsichtbare Routine schreiben');
	const stale = await saveRoutineChanges(fresh, [change], { templates: tpls, exercises: seed.exercises });
	const { current: cur1, ...staleRest } = stale;
	assert.ok(cur1?.id, 'Serverstand im Ergebnis (Hinweis nach 2× Tausch: schon übernommen?)');
	assert.deepEqual(staleRest, { ok: false, reason: 'stale', stale: ['S17:rr:a'], rejected: [] });
});

test('saveRoutineChanges: abgewiesene Änderungen (Alt-ID würde wandern) stehen im Ergebnis', async () => {
	const warm = (id) => ({ id, type: 'cardio', name: 'Aufwärmen', optional: false, minutes: 10, cardio: { role: 'warm', zone2: false }, items: [{ id: `${id}-w`, exercise: 'warm', seconds: 600 }] });
	const routine = { id: 'rw', name: 'Kraft', kind: 'kraft', user: 'u1', format: 2, updated: '2026-12-01 10:00:00.000Z', blocks: [warm('warm'), warm('b12345'), { id: 'kraft', type: 'sets', name: 'Übungen', optional: false, minutes: 10, items: [{ id: 'a', exercise: 'br', sets: 3, reps: '10–12', rest: 60 }] }] };
	let server = structuredClone(routine);
	pb.collection = (name) => ({
		getOne: async () => structuredClone(server),
		update: async (id, d) => {
			calls.push({ op: 'update', name, id, d });
			server = { ...server, ...structuredClone(d), updated: '2026-12-04 10:00:00.000Z' };
			return structuredClone(server);
		}
	});
	const remove = { key: 'S12:rw:warm', routineId: 'rw', edits: [{ type: 'removeBlock', blockId: 'warm', blockType: 'cardio' }] };
	const sets = { key: 'S7:rw:a', routineId: 'rw', edits: [{ type: 'sets', blockId: 'kraft', itemId: 'a', from: 3, to: 2 }] };
	const only = await saveRoutineChanges(routine, [remove], { templates: [], exercises: seed.exercises });
	const { current: _cur2, ...onlyRest } = only;
	assert.deepEqual(onlyRest, { ok: false, reason: 'rejected', stale: [], rejected: ['S12:rw:warm'] });
	assert.equal(calls.filter((c) => c.name === 'templates').length, 0);
	const mixed = await saveRoutineChanges(routine, [remove, sets], { templates: [], exercises: seed.exercises });
	assert.equal(mixed.ok, true);
	assert.deepEqual(mixed.applied, ['S7:rw:a']);
	assert.deepEqual(mixed.rejected, ['S12:rw:warm']);
	assert.deepEqual(server.blocks.map((b) => b.id), ['warm', 'b12345', 'kraft']);
});

test('applyPlanUpdate: je Routine und Woche speichern, Teilfehler halten nichts auf, ein Rückgängig für alles', async () => {
	const mk = (id, sets) => ({ id, name: `Kraft ${id}`, kind: 'kraft', user: 'u1', format: 2, updated: '2026-12-01 10:00:00.000Z', blocks: [{ id: 'kraft', type: 'sets', name: 'Übungen', optional: false, minutes: 10, items: [{ id: 'a', exercise: 'br', sets, reps: '10–12', rest: 60 }] }] });
	const ra = mk('ra', 1);
	const rb = mk('rb', 1);
	const rm = { id: 'rm', name: 'Ausdauer', kind: 'ausdauer', user: 'u1', format: 2, updated: '2026-12-01 10:00:00.000Z', blocks: [{ id: 'cardio', type: 'cardio', name: 'Zone 2', optional: false, minutes: 20, cardio: { role: 'main', zone2: true }, items: [{ id: 'z', exercise: 'z2', seconds: 1200 }] }] };
	const server = { ra: structuredClone(ra), rb: structuredClone(rb), rm: structuredClone(rm) };
	const tpls = [ra, rb, rm].map((t) => structuredClone(t));
	let failB = true;
	pb.collection = (name) => ({
		getOne: async (id) => structuredClone(name === 'templates' ? server[id] : user),
		update: async (id, d) => {
			calls.push({ op: 'update', name, id, d });
			if (name === 'users') { Object.assign(user, structuredClone(d)); pb.authStore.save('token', structuredClone(user)); return structuredClone(user); }
			if (id === 'rb' && failB) throw Object.assign(new Error('Wartung'), { status: 503, response: { message: 'Wartung' } });
			server[id] = { ...server[id], ...structuredClone(d), updated: '2026-12-04 10:00:00.000Z' };
			return structuredClone(server[id]);
		}
	});
	const plan = [planEntry(1, '16:00', ra, false), planEntry(3, '08:00', rm, true), planEntry(5, '16:00', rb, false)];
	await savePlan(plan, { templates: tpls, exercises: seed.exercises });
	coach.set({ v: 1, missing: [], plan_applied: '2026-10-01' });
	const s17 = (rid) => ({ key: `S17:${rid}:a`, signal: 'S17', routineId: rid, edits: [{ type: 'sets', blockId: 'kraft', itemId: 'a', from: 1, to: 2 }] });
	const rest = { ...s17('ra'), key: 'S18:ra:a', signal: 'S18', rest: true, edits: [] };
	const week = [{ key: 'S24:w:soll:3', signal: 'S24', routineId: null, edits: [{ type: 'dayOptional', day: 3, routine: 'rm', from: true, to: false }] }];
	const now = new Date(2026, 11, 4, 12);
	const res = await applyPlanUpdate({ groups: [{ id: 'ra', changes: [s17('ra'), rest] }, { id: 'rb', changes: [s17('rb')] }, { id: 'gone', name: 'Weg', changes: [s17('gone')] }], week, list: tpls, templates: tpls, exercises: seed.exercises, now });
	assert.deepEqual(res.routines.map((o) => [o.id, o.ok, o.reason]), [['ra', true, undefined], ['rb', false, 'error'], ['gone', false, 'changed']]);
	assert.equal(res.routines[1].net, false);
	assert.equal(res.routines[1].message, 'Server gerade nicht erreichbar – in ein paar Minuten noch einmal versuchen', 'deutsch nach dem Status (A42)');
	assert.equal(res.week.ok, true);
	assert.equal(res.applied, 2);
	assert.equal(res.failed, 2);
	assert.equal(server.ra.blocks[0].items[0].sets, 2);
	assert.equal(server.ra.format, 2);
	assert.equal(server.rb.blocks[0].items[0].sets, 1);
	assert.equal(user.notify.plan.find((e) => e.day === 3).optional, false);
	assert.equal(coach.get().plan_applied, '2026-12-04');
	// Zeilen mit `rest` ruhen nach dem Übernehmen (keine Folgestufe auf denselben Daten)
	assert.equal(changeResting('S18:ra:a', tipsState.get(), now), false, 'nur übernommene Zeilen');
	// Rückgängig: Routine, Woche, plan_applied
	assert.equal(await res.undo(), 0);
	assert.equal(server.ra.blocks[0].items[0].sets, 1);
	assert.equal(calls.filter((c) => c.name === 'templates' && c.id === 'ra').at(-1).d.format, 2);
	assert.equal(user.notify.plan.find((e) => e.day === 3).optional, true);
	assert.equal(coach.get().plan_applied, '2026-10-01');

	// Erneut nur die fehlgeschlagene Routine; ohne Trainingsprofil bleibt plan_applied unberührt
	failB = false;
	coach.set({});
	const again = await applyPlanUpdate({ groups: [{ id: 'rb', changes: [s17('rb')] }], list: tpls, templates: tpls, exercises: seed.exercises, now });
	assert.equal(again.applied, 1);
	assert.equal(again.failed, 0);
	assert.equal(server.rb.blocks[0].items[0].sets, 2);
	assert.equal(coach.get().plan_applied, undefined);
	// Nichts übernommen (alles veraltet): kein Rückgängig
	const none = await applyPlanUpdate({ groups: [{ id: 'rb', changes: [s17('rb')] }], list: tpls.map((t) => (t.id === 'rb' ? { ...t, updated: server.rb.updated } : t)), templates: tpls, exercises: seed.exercises, now });
	assert.equal(none.applied, 0);
	assert.equal(none.undo, null);
});

test('applyPlanUpdate: Ruhe-Marken (rest, Varianten) nach dem Übernehmen, Rückgängig nimmt sie zurück', async () => {
	const r = { id: 'rv', name: 'Kraft', kind: 'kraft', user: 'u1', format: 2, updated: '2026-12-01 10:00:00.000Z', blocks: [{ id: 'kraft', type: 'sets', name: 'Übungen', optional: false, minutes: 10, items: [{ id: 'a', exercise: 'br', sets: 2, reps: '10–12', rest: 60 }] }] };
	let server = structuredClone(r);
	pb.collection = (name) => ({
		getOne: async () => structuredClone(name === 'templates' ? server : user),
		update: async (id, d) => {
			if (name === 'users') { Object.assign(user, structuredClone(d)); return structuredClone(user); }
			server = { ...server, ...structuredClone(d), updated: '2026-12-04 10:00:00.000Z' };
			return structuredClone(server);
		}
	});
	const tpls = [structuredClone(r)];
	const now = new Date(2026, 11, 4, 12);
	const row = { key: 'S18:rv:a', signal: 'S18', routineId: 'rv', rest: true, edits: [{ type: 'sets', blockId: 'kraft', itemId: 'a', from: 2, to: 3 }] };
	const res = await applyPlanUpdate({ groups: [{ id: 'rv', changes: [row] }], list: tpls, templates: tpls, exercises: seed.exercises, now });
	assert.equal(res.applied, 1);
	assert.equal(changeResting('S18:rv:a', tipsState.get(), now), true);
	await res.undo();
	assert.equal(changeResting('S18:rv:a', tipsState.get(), now), false);
});

// Korrektur A9: Ohne auflösbare Routine (Eintrag nur mit `kind`, globale Vorlage) bleibt ein Ausdauertag beim Ändern
// von Uhrzeit bzw. Soll ein Ausdauertag mit seinem Verweis, statt still zum Krafttag zu werden.
test('planEntry ohne Routine behält Art und Verweis des bisherigen Eintrags', async () => {
	const entryOf = planEntry;
	const old = { day: 3, time: '08:00', kind: 'ausdauer', routine: 'global-mi', optional: true };
	assert.deepEqual(entryOf(3, '09:00', null, true, old), { day: 3, time: '09:00', kind: 'ausdauer', routine: 'global-mi', optional: true });
	assert.deepEqual(entryOf(3, '08:00', null, false, { day: 3, time: '08:00', kind: 'ausdauer' }), { day: 3, time: '08:00', kind: 'ausdauer', routine: '', optional: false });
	// mit Routine wie bisher
	assert.equal(entryOf(3, '08:00', { id: 'r1', kind: 'kraft' }, false, old).kind, 'kraft');
	assert.equal(entryOf(3, '08:00', { id: 'r1', kind: 'kraft' }, false, old).routine, 'r1');
	// Tag-Sheet (L-S04): ohne Routine bleibt der bisherige Eintrag die Vorlage (Art und Verweis)
	const src = (await import('node:fs')).readFileSync(new URL('../../src/lib/DaySheet.svelte', import.meta.url), 'utf8');
	assert.match(src, /planEntry\(wd, form\.time, null, !form\.counts, base\)/);
});
