import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recentTypes } from '../../src/lib/activity.js';
import { togglePick, orderPair } from '../../src/lib/photos.js';
import { rangeFor } from '../../src/lib/bodyMore.js';

test('recentTypes: zuletzt genutzte Arten zuerst, ohne Doppelte, höchstens 3 (L-V14)', () => {
	const items = [
		{ type: 'rad', started: '2026-12-01T10:00:00Z' },
		{ type: 'gehen', started: '2026-12-10T10:00:00Z' },
		{ type: 'rad', started: '2026-12-12T10:00:00Z' },
		{ type: 'unbekannt', started: '2026-12-13T10:00:00Z' },
		{ type: 'laufen', started: '2026-11-01T10:00:00Z' },
		{ type: 'wandern', started: '2026-10-01T10:00:00Z' }
	];
	assert.deepEqual(recentTypes(items), ['rad', 'gehen', 'laufen']);
	assert.deepEqual(recentTypes([]), []);
});

test('togglePick: nichts vorgewählt, erneuter Tipp hebt auf, Vorher = älteres (L-V23)', () => {
	let p = togglePick([], 'b');
	p = togglePick(p, 'a');
	assert.deepEqual(p, ['b', 'a']);
	assert.deepEqual(togglePick(p, 'b'), ['a']);
	assert.deepEqual(togglePick(p, 'c'), ['a', 'c']);
	const list = [{ key: 'a', date: '2026-09-01', created: '1' }, { key: 'b', date: '2026-11-20', created: '2' }];
	assert.deepEqual(orderPair(['b', 'a'], list).map((x) => x.key), ['a', 'b']);
});

test('rangeFor: erlaubter Bereich aus der Einheit (L-V16, G)', () => {
	assert.deepEqual(rangeFor('cm'), [10, 200]);
	assert.deepEqual(rangeFor('%'), [1, 70]);
	assert.deepEqual(rangeFor('kg'), [1, 300]);
	assert.deepEqual(rangeFor(''), [0, 10000]);
});

test('LOG2-02: wartende (ISO mit T) und Server-Einträge (Leerzeichen) am selben Tag sortieren nach Zeit', () => {
	assert.deepEqual(recentTypes([{ type: 'rad', started: '2026-12-20T08:00:00.000Z' }, { type: 'gehen', started: '2026-12-20 18:00:00.000Z' }], 1), ['gehen']);
});
