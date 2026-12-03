import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findRecords, weekStreak, liveRecord, recordSetIndex } from '../../src/lib/records.js';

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

test('Rekorde je Erfassungsart: Zeit länger gehalten (bei gleichem oder mehr Zusatzgewicht), Eigengewicht mehr Wdh', () => {
	const t = (key, seconds, kg = 0) => ({ key, kg, reps: 0, seconds });
	const tracking = (key) => ({ plk: 'time', bw: 'bodyweight', neu: 'time' })[key] || 'weight_reps';
	const history = [t('plk', 45), t('plk', 60, 0), t('plk', 30, 10), s('bw', 0, 12), s('bw', 0, 10)];
	const r = findRecords([t('plk', 50, 10), t('plk', 40), s('bw', 0, 14), t('neu', 30)], history, tracking);
	assert.deepEqual(r, [
		{ key: 'plk', type: 'time', kg: 10, reps: 0, seconds: 50, prevSeconds: 30 },
		{ key: 'bw', type: 'reps', kg: 0, reps: 14, prevReps: 12 },
		{ key: 'neu', type: 'first', kg: 0, reps: 0, seconds: 30 }
	]);
	// ohne Zusatzgewicht zählt die längste Zeit überhaupt; kürzer → kein Bestwert
	assert.deepEqual(findRecords([t('plk', 55)], history, tracking), []);
	assert.deepEqual(findRecords([t('plk', 61)], history, tracking), [{ key: 'plk', type: 'time', kg: 0, reps: 0, seconds: 61, prevSeconds: 60 }]);
	assert.deepEqual(findRecords([s('bw', 0, 12)], history, tracking), []);
});

// ---------- Bestwert live ----------

const t = (map) => (key) => map[key] || 'weight_reps';
const hist = [s('bp', 60, 12), s('bp', 60, 11), s('kz', 30, 10), s('hx', 0, 14), { key: 'plk', kg: 0, reps: 0, seconds: 45 }];
const track = t({ kz: 'assisted', hx: 'bodyweight', plk: 'time' });

test('Bestwert live: schwerer, mehr Wdh beim Bestgewicht, Eigengewicht, Zeit; Gegengewicht weniger', () => {
	assert.deepEqual(liveRecord('bp', { kg: 62.5, reps: 12 }, [], hist, track), { key: 'bp', type: 'kg', kg: 62.5, reps: 12, prevKg: 60 });
	assert.deepEqual(liveRecord('bp', { kg: 60, reps: 13 }, [], hist, track), { key: 'bp', type: 'reps', kg: 60, reps: 13, prevReps: 12 });
	assert.equal(liveRecord('bp', { kg: 60, reps: 12 }, [], hist, track), null);
	assert.deepEqual(liveRecord('hx', { kg: 0, reps: 16 }, [], hist, track), { key: 'hx', type: 'reps', kg: 0, reps: 16, prevReps: 14 });
	assert.deepEqual(liveRecord('plk', { kg: 0, reps: 0, seconds: 50 }, [], hist, track), { key: 'plk', type: 'time', kg: 0, reps: 0, seconds: 50, prevSeconds: 45 });
	assert.equal(liveRecord('kz', { kg: 32.5, reps: 12 }, [], hist, track), null);
	assert.equal(liveRecord('kz', { kg: 27.5, reps: 8 }, [], hist, track).type, 'kg');
});

test('Bestwert live: kein „Zum ersten Mal“, gleicher Wert wie ein früherer Satz dieser Einheit löst nichts aus', () => {
	assert.equal(liveRecord('cu', { kg: 10, reps: 15 }, [], hist, track), null);
	assert.equal(liveRecord('cu', { kg: 12.5, reps: 15 }, [{ kg: 10, reps: 15 }], hist, track), null);
	assert.equal(liveRecord('bp', { kg: 62.5, reps: 12 }, [{ kg: 62.5, reps: 12 }], hist, track), null);
	assert.equal(liveRecord('bp', { kg: 62.5, reps: 13 }, [{ kg: 62.5, reps: 12 }], hist, track).type, 'reps');
});

test('Aufwärm- und Drop-Sätze sind weder Bestwert noch Vergleich', () => {
	const withDrop = [...hist, { key: 'bp', kg: 100, reps: 5, type: 'drop' }, { key: 'bp', kg: 80, reps: 12, type: 'warmup' }];
	assert.equal(liveRecord('bp', { kg: 62.5, reps: 12 }, [], withDrop, track).prevKg, 60);
	assert.equal(liveRecord('bp', { kg: 80, reps: 12, type: 'warmup' }, [], hist, track), null);
	assert.deepEqual(findRecords([{ key: 'bp', kg: 80, reps: 10, type: 'warmup' }, s('bp', 60, 12)], hist), []);
	assert.deepEqual(findRecords([{ key: 'bp', kg: 80, reps: 10, type: 'drop' }], hist), []);
});

test('Markierung: genau ein Satz je Übung, wandert auf den späteren, besseren Satz', () => {
	const sets = [{ kg: 62.5, reps: 12 }, { kg: 62.5, reps: 12 }];
	assert.equal(recordSetIndex('bp', sets, hist, track), 0);
	assert.equal(recordSetIndex('bp', [...sets, { kg: 62.5, reps: 13 }], hist, track), 2);
	assert.equal(recordSetIndex('bp', [{ kg: 60, reps: 12 }], hist, track), -1);
	assert.equal(recordSetIndex('cu', [{ kg: 10, reps: 12 }], hist, track), -1); // ohne Verlauf keine Markierung
	assert.equal(recordSetIndex('kz', [{ kg: 30, reps: 10 }, { kg: 27.5, reps: 9 }], hist, track), 1);
	assert.equal(recordSetIndex('plk', [{ kg: 0, reps: 0, seconds: 40 }, { kg: 0, reps: 0, seconds: 55 }], hist, track), 1);
});
