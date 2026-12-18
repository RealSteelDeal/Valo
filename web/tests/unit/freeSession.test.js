import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freePlan, isFree, freeItem, withFreeItems, freeRoutineBlocks, FREE_BLOCK } from '../../src/lib/freeSession.js';

const bench = { key: 'bankdruecken', name: 'Bankdrücken', type: 'kraft' };
const plank = { key: 'unterarmstuetz', name: 'Unterarmstütz', type: 'kraft', tracking: 'time' };

test('freePlan: leerer Übungsblock, ohne Vorlage, Art Kraft', () => {
	const p = freePlan();
	assert.equal(p.tplId, '');
	assert.equal(p.tplKey, '');
	assert.equal(p.kind, 'kraft');
	assert.ok(isFree(p));
	assert.equal(p.blocks.length, 1);
	assert.equal(p.blocks[0].id, FREE_BLOCK);
	assert.deepEqual(p.blocks[0].items, []);
	assert.equal(isFree({ tplId: 'x', blocks: [] }), false);
});

test('freeItem: Vorgaben wie im Editor (3 Sätze, 90 s Pause)', () => {
	const it = freeItem(bench, 'f1');
	assert.equal(it.id, 'f1');
	assert.equal(it.block, FREE_BLOCK);
	assert.equal(it.type, 'sets');
	assert.equal(it.sets, 3);
	assert.equal(it.rest, 90);
	assert.match(it.reps, /^\d+–\d+$/);
	assert.equal(freeItem(plank).tracking, 'time');
});

test('withFreeItems: hängt an, rein, ohne Doppelte', () => {
	const p = freePlan();
	const a = withFreeItems(p, [bench]);
	assert.deepEqual(p.blocks[0].items, []);
	assert.deepEqual(a.blocks[0].items.map((x) => x.key), ['bankdruecken']);
	const b = withFreeItems(a, [bench, plank, null]);
	assert.deepEqual(b.blocks[0].items.map((x) => x.key), ['bankdruecken', 'unterarmstuetz']);
	assert.notEqual(b.blocks[0].items[0].id, b.blocks[0].items[1].id);
	assert.ok(isFree(b));
});

test('freeRoutineBlocks: Übungen mit Arbeitssätzen werden eine Kraft-Routine (Sätze wie gemacht)', () => {
	const row = { name: 'Rudern', key: 'rudern_kabel', hint: '' };
	const block = { items: [freeItem(bench, 'a'), freeItem(plank, 'b'), { ...freeItem(row, 'c'), rest: 120 }] };
	const work = { a: 4, b: 2, c: 0 };
	const blocks = freeRoutineBlocks(block, (it) => work[it.id]);
	assert.equal(blocks.length, 1);
	const [b] = blocks;
	assert.equal(b.type, 'sets');
	assert.equal(b.optional, false);
	assert.ok(b.minutes >= 1);
	assert.deepEqual(b.items.map((it) => [it.exercise, it.sets, it.reps, it.rest, it.group]), [
		['bankdruecken', 4, '10–12', 90, ''],
		['unterarmstuetz', 2, '30–45', 90, '']
	]);
	assert.ok(b.items.every((it) => /^i/.test(it.id) && !('tracking' in it) && !('seconds' in it)));
});

test('freeRoutineBlocks: höchstens 10 Sätze, Wechsel bleibt Supersatz, ohne Arbeitssatz null', () => {
	const block = { items: [{ ...freeItem(bench, 'a'), group: 'A', rest: 0 }, { ...freeItem(plank, 'b'), group: 'A', rest: 60 }] };
	const [b] = freeRoutineBlocks(block, () => 12);
	assert.deepEqual(b.items.map((it) => [it.sets, it.group, it.rest]), [[10, 'A', 0], [10, 'A', 60]]);
	assert.equal(freeRoutineBlocks(block, () => 0), null);
	assert.equal(freeRoutineBlocks(null, () => 1), null);
});
