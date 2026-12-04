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
		plan: plan({ rv: '2026-11-30 10:00:00.000Z', budget: { minutes: 45, from: 61, to: 45, changes: ['Kürzer: Aufwärmen 10 → 5 min'] } }),
		skip: { prep: true, warm: false },
		swaps: { 'kraft-bp-0': 'gs' }
	};
	assert.deepEqual(planTrace(s), {
		v: 1,
		rv: '2026-11-30 10:00:00.000Z',
		budget: { minutes: 45, from: 61, to: 45 },
		skip: ['prep'],
		swaps: [{ item: 'kraft-bp-0', from: 'bp', to: 'gs' }]
	});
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
		plan: { blocks, rv: 'r'.repeat(TRACE_MAX_ID), budget: { minutes: 180, from: 999, to: 180 } },
		skip: Object.fromEntries(blocks.map((b) => [b.id, true])),
		swaps: Object.fromEntries(blocks.map((b, i) => [b.items[0].id, id('t', i)]))
	};
	const t = planTrace(s);
	assert.equal(t.skip.length, TRACE_MAX_LIST);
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
