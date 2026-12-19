import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSteps } from '../../src/lib/steps.js';
import { itemWeight, itemFraction, sessionProgress, progressText } from '../../src/lib/progress.js';
import { setSeconds } from '../../src/lib/routine.js';

const blocks = [
	{ id: 'warm', name: 'Aufwärmen', optional: true, items: [{ id: 'w', type: 'timer', seconds: 600 }] },
	{ id: 'prep', name: 'Vorbereitung', items: [{ id: 'p1', type: 'check', sets: 1, reps: '15' }, { id: 'p2', type: 'check', sets: 1, reps: '15' }] },
	{ id: 'kraft', name: 'Kraft', items: [
		{ id: 'a1', type: 'sets', group: 'A', sets: 3, reps: '10–12', name: 'Beinpresse' },
		{ id: 'a2', type: 'sets', group: 'A', sets: 3, reps: '10–12', rest: 90, name: 'Latzug' },
		{ id: 'd1', type: 'sets', group: '', sets: 2, reps: '30', tracking: 'time', rest: 60, name: 'Plank' }
	] },
	{ id: 'cardio', name: 'Zone 2', items: [{ id: 'c', type: 'timer', seconds: 1200 }] }
];
const steps = buildSteps(blocks);
const NOW = 1_000_000;

test('Gewicht je Item: Timer = Dauer (auch geänderte), Sätze × (Satz + Pause), Haken × Satzdauer', () => {
	assert.equal(itemWeight(blocks[0].items[0]), 600);
	assert.equal(itemWeight(blocks[0].items[0], { dur: { w: 300 } }), 300);
	assert.equal(itemWeight(blocks[2].items[1]), 3 * (setSeconds(blocks[2].items[1]) + 90));
	assert.equal(itemWeight(blocks[2].items[2]), 2 * (15 + 30 + 60), 'Zeit: Haltedauer statt Wdh');
	assert.equal(itemWeight(blocks[1].items[0]), setSeconds(blocks[1].items[0]));
});

test('Anteil je Item: nur Arbeitssätze, Haken, gelaufene Timer-Zeit (läuft weiter über since)', () => {
	const s = { sets: { a1: [{ kg: 50, reps: 12 }] }, checks: { p1: true }, timers: { w: { left: 300, since: NOW - 60_000 } } };
	assert.equal(itemFraction(blocks[2].items[0], s, NOW), 1 / 3);
	assert.equal(itemFraction(blocks[1].items[0], s, NOW), 1);
	assert.equal(itemFraction(blocks[1].items[1], s, NOW), 0);
	assert.equal(itemFraction(blocks[0].items[0], s, NOW), 1 - 240 / 600);
	assert.equal(itemFraction(blocks[0].items[0], { timers: { w: { left: 0 } } }, NOW), 1);
	assert.equal(itemFraction(blocks[3].items[0], s, NOW), 0, 'ohne Timer 0');
	// mehr Sätze als geplant: gedeckelt
	assert.equal(itemFraction(blocks[2].items[2], { sets: { d1: [{}, {}, {}] } }), 1);
});

test('Gesamt: nach Zeit gewichtet, Sätze nur Arbeitssätze, Aufwärmsätze zählen nicht', () => {
	const none = sessionProgress(steps, {}, NOW);
	assert.equal(none.pct, 0);
	assert.deepEqual(none.sets, { done: 0, total: 8 });
	assert.equal(none.total, steps.length);
	assert.equal(progressText(none), '0/8 Sätze');

	const s = { sets: { a1: [{}, {}, {}], a2: [{}, {}, {}] }, warm: { a1: [{ kg: 20, reps: 10, done: true }] }, checks: { p1: true, p2: true } };
	const p = sessionProgress(steps, s, NOW);
	assert.deepEqual(p.sets, { done: 6, total: 8 });
	assert.equal(progressText(p), '6/8 Sätze');
	assert.deepEqual(p.steps.map((x) => x.done), [false, true, true, false, false]);
	assert.equal(p.done, 2);
	const w = (id) => p.steps.find((x) => x.id === id).weight;
	const expected = (w('prep:check') + w('kraft:a1')) / p.steps.reduce((a, x) => a + x.weight, 0);
	assert.ok(Math.abs(p.pct - expected) < 1e-9);
	assert.ok(w('cardio:c') > w('prep:check'), '20 min Zone 2 wiegen mehr als die Checkliste');
});

test('Weggelassene Blöcke fallen aus Zähler und Nenner, gekürzter Plan zählt mit seinen Werten', () => {
	const p = sessionProgress(steps, { skip: { warm: true }, checks: { p1: true, p2: true } }, NOW);
	assert.equal(p.steps[0].skipped, true);
	assert.equal(p.steps[0].weight, 0);
	assert.equal(p.total, steps.length - 1);
	const cut = buildSteps(blocks.map((b) => (b.id === 'kraft' ? { ...b, items: b.items.map((it) => ({ ...it, sets: 1 })) } : b)));
	const q = sessionProgress(cut, { sets: { a1: [{}], a2: [{}], d1: [{}] } }, NOW);
	assert.deepEqual(q.sets, { done: 3, total: 3 });
	// Alles erledigt = 100 %
	const all = sessionProgress(steps, { sets: { a1: [{}, {}, {}], a2: [{}, {}, {}], d1: [{}, {}] }, checks: { p1: true, p2: true }, timers: { w: { left: 0 }, c: { left: 0 } } }, NOW);
	assert.equal(all.pct, 1);
	assert.equal(all.done, all.total);
});

test('Ohne Kraft: Minuten statt Prozent (L-E33)', () => {
	const cardio = buildSteps([blocks[3]]);
	const p = sessionProgress(cardio, { timers: { c: { left: 720 } } }, NOW);
	assert.equal(progressText(p), '8 von 20\u00a0min');
	assert.equal(progressText({ sets: { total: 0 }, mins: { total: 0 }, pct: 0.4 }), '40\u00a0%');
});
