import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planTrace, readPlanTrace, traceForUpload, PLAN_TRACE_MAX_BYTES, TRACE_MAX_LIST, TRACE_MAX_ID } from '../../src/lib/plantrace.js';

const plan = (extra = {}) => ({
	tplId: 'own_gk',
	tplKey: 'gk.u.u1',
	name: 'Ganzkörper · Krafttag',
	kind: 'kraft',
	blocks: [
		{ id: 'warm', items: [{ id: 'warm-warm-0', key: 'warm', type: 'timer' }] },
		{ id: 'prep', items: [{ id: 'prep-ar-0', key: 'ar', type: 'check' }] },
		{ id: 'kraft', items: [{ id: 'kraft-bp-0', key: 'bp', type: 'sets' }, { id: 'kraft-lz-1', key: 'lz', type: 'sets' }] }
	],
	...extra
});

test('Spur: Routinenstand, Zeitbudget, Weggelassenes und Tausch', () => {
	const s = {
		plan: plan({ rv: '2026-11-30 10:00:00.000Z', budget: { minutes: 45, from: 61, to: 45, changes: ['Kürzer: Aufwärmen 10 → 5 min'], skip: [] } }),
		skip: { prep: true, warm: false },
		swaps: { 'kraft-bp-0': 'gs' }
	};
	assert.deepEqual(planTrace(s), {
		v: 1,
		rv: '2026-11-30 10:00:00.000Z',
		budget: { minutes: 45, from: 61, to: 45, skip: [] },
		skip: ['prep'],
		swaps: [{ item: 'kraft-bp-0', from: 'bp', to: 'gs' }]
	});
});

test('Spur trennt Weglassen durch das Zeitbudget von eigenem Weglassen; „Doch machen“ fällt aus beiden heraus', () => {
	const cool = { id: 'b1cool', items: [{ id: 'b1cool-cool-0', key: 'warm', type: 'timer' }] };
	const stretch = { id: 'b2dehn', items: [{ id: 'b2dehn-dh-0', key: 'dh', type: 'stretch' }] };
	const p = plan({ budget: { minutes: 30, from: 70, to: 31, changes: [], skip: ['b1cool', 'b2dehn', 'prep'] } });
	p.blocks.push(cool, stretch);
	// Budget ließ Cool-down, Dehnen und Vorbereitung weg; Dehnen „Doch machen“; Aufwärmen selbst weggelassen
	const s = { plan: p, skip: { b1cool: true, b2dehn: false, prep: true, warm: true } };
	assert.deepEqual(planTrace(s), { v: 1, budget: { minutes: 30, from: 70, to: 31, skip: ['b1cool', 'prep'] }, skip: ['warm'] });
	// nur vom Budget weggelassen: kein eigenes skip, auch wenn derselbe Block mehrmals so endet
	assert.deepEqual(planTrace({ plan: p, skip: { b1cool: true } }), { v: 1, budget: { minutes: 30, from: 70, to: 31, skip: ['b1cool'] } });
	// alles „Doch machen“: Budget bleibt, Liste leer
	assert.deepEqual(planTrace({ plan: p, skip: { b1cool: false, prep: false } }), { v: 1, budget: { minutes: 30, from: 70, to: 31, skip: [] } });
});

test('Spur: Budget einer laufenden Einheit eines älteren Stands ohne Liste – Herkunft unbekannt, kein skip', () => {
	const s = { plan: plan({ budget: { minutes: 45, from: 61, to: 45, changes: ['Weggelassen: Cool-down (weglassbar)'] } }), skip: { prep: true } };
	assert.deepEqual(planTrace(s), { v: 1, budget: { minutes: 45, from: 61, to: 45 } });
	// ohne Budget ist jedes Weglassen eigenes
	assert.deepEqual(planTrace({ plan: plan(), skip: { prep: true } }), { v: 1, skip: ['prep'] });
});

test('Spur ohne Abweichung: nur Version und Stand; laufende Einheit eines älteren Stands ohne rv', () => {
	assert.deepEqual(planTrace({ plan: plan({ rv: '2026-11-30 10:00:00.000Z' }) }), { v: 1, rv: '2026-11-30 10:00:00.000Z' });
	assert.deepEqual(planTrace({ plan: plan(), skip: {}, swaps: {} }), { v: 1 });
	assert.equal(planTrace({ tplKey: 'gk', phaseKey: 'a' }), null);
	assert.equal(planTrace(null), null);
});

test('Spur: zurückgetauscht, unbekannte Items und Blöcke zählen nicht', () => {
	const s = { plan: plan(), skip: { gibtsnicht: true }, swaps: { 'kraft-lz-1': 'lz', 'weg-0': 'gs' } };
	assert.deepEqual(planTrace(s), { v: 1 });
});

test('Spur bleibt auch im schlimmsten Fall unter maxSize des Felds', () => {
	const id = (p, i) => (p + i + 'x'.repeat(TRACE_MAX_ID)).slice(0, TRACE_MAX_ID);
	const n = TRACE_MAX_LIST * 3;
	const blocks = Array.from({ length: n }, (_, i) => ({ id: id('b', i), items: [{ id: id('i', i), key: id('k', i), type: 'sets' }] }));
	const s = {
		plan: { blocks, rv: 'r'.repeat(TRACE_MAX_ID), budget: { minutes: 180, from: 999, to: 180, skip: blocks.filter((_, i) => i % 2).map((b) => b.id) } },
		skip: Object.fromEntries(blocks.map((b) => [b.id, true])),
		swaps: Object.fromEntries(blocks.map((b, i) => [b.items[0].id, id('t', i)]))
	};
	const t = planTrace(s);
	assert.equal(t.skip.length + t.budget.skip.length, TRACE_MAX_LIST);
	assert.ok(t.budget.skip.length > 0 && t.skip.length > 0);
	assert.equal(t.swaps.length, TRACE_MAX_LIST);
	assert.ok(new TextEncoder().encode(JSON.stringify(t)).length < PLAN_TRACE_MAX_BYTES);
	// zu lange IDs fallen weg statt abgeschnitten zu werden
	const long = 'z'.repeat(TRACE_MAX_ID + 1);
	assert.deepEqual(planTrace({ plan: { blocks: [{ id: long, items: [{ id: 'a', key: 'bp' }] }] }, skip: { [long]: true }, swaps: { a: long } }), { v: 1 });
});

test('Upload: Spur nur gültig und unter maxSize, sonst ohne Feld statt eines blockierten Uploads', () => {
	const base = { kind: 'kraft', started: '2026-12-01T16:00:00Z' };
	assert.deepEqual(traceForUpload(base), base);
	assert.deepEqual(traceForUpload({ ...base, plan_trace: { v: 1, skip: ['prep'] } }), { ...base, plan_trace: { v: 1, skip: ['prep'] } });
	assert.deepEqual(traceForUpload({ ...base, plan_trace: null }), base);
	assert.deepEqual(traceForUpload({ ...base, plan_trace: { v: 2 } }), base);
	assert.deepEqual(traceForUpload({ ...base, plan_trace: { v: 1, rv: 'x'.repeat(PLAN_TRACE_MAX_BYTES) } }), base);
	assert.equal(readPlanTrace([1]), null);
	assert.equal(readPlanTrace(undefined), null);
});

test('routineFingerprint: inhaltlicher Stand der Blöcke, unabhängig von Feldreihenfolge, Name, Sortierung und updated', async () => {
	const { routineFingerprint } = await import('../../src/lib/plantrace.js');
	const blocks = [{ id: 'kraft', type: 'sets', items: [{ id: 'i1', exercise: 'bp', sets: 3, reps: '12–15', rest: 90 }] }];
	const a = { format: 2, name: 'A', sort: 1, updated: '2026-01-01', blocks };
	const fp = routineFingerprint(a);
	assert.match(fp, /^f1:[0-9a-f]{16}$/);
	assert.equal(routineFingerprint({ ...a, name: 'B', sort: 5, updated: '2026-02-02', archived: true }), fp);
	assert.equal(routineFingerprint({ ...a, blocks: [{ items: [{ rest: 90, reps: '12–15', sets: 3, exercise: 'bp', id: 'i1' }], type: 'sets', id: 'kraft' }] }), fp);
	assert.notEqual(routineFingerprint({ ...a, blocks: [{ ...blocks[0], items: [{ ...blocks[0].items[0], sets: 2 }] }] }), fp);
	assert.notEqual(routineFingerprint({ format: 0, blocks, phases: { a: { sets: 2 } } }), routineFingerprint({ format: 0, blocks, phases: { a: { sets: 3 } } }));
	assert.equal(routineFingerprint({ format: 2, blocks: [] }), null);
	assert.equal(routineFingerprint(null), null);
});

test('Spur: „Rest kürzen“ trägt budget.rest, ein Budget vom Start nicht', () => {
	const cut = (budget) => planTrace({ plan: plan({ budget }), skip: {} }).budget;
	assert.deepEqual(cut({ minutes: 50, from: 70, to: 50, changes: [], skip: [], rest: true }), { minutes: 50, from: 70, to: 50, rest: true, skip: [] });
	assert.equal('rest' in cut({ minutes: 50, from: 70, to: 50, changes: [], skip: [] }), false);
});
