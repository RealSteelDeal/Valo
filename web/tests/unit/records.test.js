import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findRecords, weekStreak } from '../../src/lib/records.js';

const s = (key, kg, reps) => ({ key, kg, reps });

test('Rekorde: schwerer, mehr Wdh beim Bestgewicht, erstes Mal, nichts bei schwächer', () => {
	const history = [s('bp', 60, 15), s('bp', 60, 14), s('lz', 35, 13), s('rd', 30, 15)];
	const r = findRecords([s('bp', 62.5, 12), s('lz', 35, 15), s('lz', 35, 14), s('rd', 27.5, 15), s('cu', 10, 15)], history);
	assert.deepEqual(r, [
		{ key: 'bp', type: 'kg', kg: 62.5, reps: 12, prevKg: 60 },
		{ key: 'lz', type: 'reps', kg: 35, reps: 15, prevReps: 13 },
		{ key: 'cu', type: 'first', kg: 10, reps: 15 }
	]);
});

test('Rekorde: unterstützte Übung – weniger Gegengewicht ist besser; Eigengewicht über Wdh', () => {
	const r = findRecords([s('kz', 27.5, 10), s('hx', 0, 15)], [s('kz', 30, 15), s('hx', 0, 12)], new Set(['kz']));
	assert.deepEqual(r, [
		{ key: 'kz', type: 'kg', kg: 27.5, reps: 10, prevKg: 30 },
		{ key: 'hx', type: 'reps', kg: 0, reps: 15, prevReps: 12 }
	]);
	assert.deepEqual(findRecords([s('kz', 32.5, 15)], [s('kz', 30, 15)], new Set(['kz'])), []);
	assert.deepEqual(findRecords([s('bp', 0, 0)], []), []);
});

test('Serie: Wochen mit erfülltem Kraft-Soll, laufende Woche zählt erst bei Erfüllung', () => {
	const w = (kraft) => ({ kraft, kraftSoll: 2 });
	assert.equal(weekStreak([w(1), w(2), w(2), w(1)]), 2);
	assert.equal(weekStreak([w(2), w(2), w(2)]), 3);
	assert.equal(weekStreak([w(2), w(0), w(0)]), 0);
	assert.equal(weekStreak([]), 0);
});

test('Serie: Soll je Woche aus dem Wochenplan; Wochen ohne Kraft-Soll zählen nicht und unterbrechen nicht', () => {
	const w = (kraft, kraftSoll) => ({ kraft, kraftSoll });
	assert.equal(weekStreak([w(3, 3), w(2, 3), w(2, 2), w(0, 2)]), 1);
	assert.equal(weekStreak([w(2, 2), w(0, 0), w(1, 1), w(0, 2)]), 2);
	assert.equal(weekStreak([w(2, 2), w(1, 0), w(0, 0)]), 1);
	assert.equal(weekStreak([w(0, 0), w(0, 0)]), 0);
});
