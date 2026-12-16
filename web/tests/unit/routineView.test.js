import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validView, fieldErrors, headText } from '../../src/lib/routineView.js';

const item = (id, sets, extra = {}) => ({ id, exercise: 'beinpresse', sets, repsFrom: '10', repsTo: '12', rest: '90', ...extra });
const form = (sets, minutes = '10') => ({
	name: 'A',
	kind: 'kraft',
	blocks: [
		{ id: 'warm', type: 'cardio', minutes, items: [{ id: 'c1' }] },
		{ id: 'kraft', type: 'sets', items: [item('i1', sets), item('i2', '2')] }
	]
});

test('validView: ungültige Sätze und Minuten nehmen den letzten gültigen Wert', () => {
	const good = form('3');
	const bad = form('9999', '0');
	const errs = { 'blocks.1.items.0.sets': '1–10', 'blocks.0.minutes': '1–180 min' };
	const v = validView(bad, errs, good);
	assert.equal(v.blocks[1].items[0].sets, '3');
	assert.equal(v.blocks[0].minutes, '10');
	assert.equal(bad.blocks[1].items[0].sets, '9999'); // rein
	assert.equal(v.blocks[1].items[1].sets, '2');
});

test('validView: ohne Fehler, ohne guten Stand oder bei neuer Zeile unverändert', () => {
	const f = form('3');
	assert.equal(validView(f, {}, form('4')), f);
	assert.equal(validView(f, { 'blocks.1.items.0.sets': 'x' }, null), f);
	const neu = form('99');
	neu.blocks[1].items[0] = item('neu', '99', { exercise: 'latzug' });
	assert.equal(validView(neu, { 'blocks.1.items.0.sets': '1–10' }, form('3')).blocks[1].items[0].sets, '99');
	assert.deepEqual(fieldErrors({ name: 'x', blocks: 'y', 'blocks.0.name': 'z' }), ['blocks.0.name']);
});

test('headText: leere Routine ohne Dauer, sonst Dauer und Sätze', () => {
	assert.equal(headText('kraft', { minutes: 0, sets: 0, blocks: 0 }), 'Kraft');
	assert.equal(headText('ausdauer', null), 'Ausdauer');
	assert.equal(headText('kraft', { minutes: 71, sets: 14, blocks: 4 }), 'Kraft · ca. 71\u00a0min · 14 Sätze');
	assert.equal(headText('ausdauer', { minutes: 30, sets: 0, blocks: 1 }), 'Ausdauer · ca. 30\u00a0min');
});

import { groupMismatch, alignGroupSets } from '../../src/lib/routineView.js';

test('groupMismatch/alignGroupSets: Supersatz mit 3 und 2 Sätzen gleicht auf 3 an', () => {
	const items = [
		{ id: 'a', exercise: 'beinpresse', group: 'A', sets: '3' },
		{ id: 'b', exercise: 'latzug', group: 'A', sets: '2' },
		{ id: 'c', exercise: 'plank', group: '', sets: '4' }
	];
	assert.deepEqual(groupMismatch(items, 0), { target: 3, others: [{ ii: 1, sets: 2, exercise: 'latzug' }] });
	assert.deepEqual(groupMismatch(items, 1), { target: 3, others: [{ ii: 0, sets: 3, exercise: 'beinpresse' }] });
	assert.equal(groupMismatch(items, 2), null);
	const out = alignGroupSets(items, 1, 3);
	assert.deepEqual(out.map((x) => x.sets), ['3', '3', '4']);
	assert.equal(items[1].sets, '2'); // rein
	assert.equal(groupMismatch(out, 0), null);
	// ungültige Eingabe zählt nicht als Ziel
	assert.equal(groupMismatch([{ group: 'A', sets: '99' }, { group: 'A', sets: '2' }], 0).target, 2);
});
