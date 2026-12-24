import { test } from 'node:test';
import assert from 'node:assert/strict';
import { round2, numDe, gridNext } from '../../src/lib/num.js';
import { gridNext as fromLoadsteps } from '../../src/lib/loadsteps.js';

test('round2 und numDe: zwei Stellen, Komma statt Punkt', () => {
	assert.equal(round2(62.504), 62.5);
	assert.equal(round2(0.1 + 0.2), 0.3);
	assert.equal(numDe(62.5), '62,5');
	assert.equal(numDe('80'), '80');
	assert.equal(numDe(1.239), '1,24');
});

test('gridNext: nächster Rasterpunkt ab min, mindestens ein Schritt; loadsteps.js gibt dieselbe Funktion weiter', () => {
	assert.equal(gridNext(40, 40.8, 2.5), 42.5);
	assert.equal(gridNext(40, 46, 2.5), 47.5);
	assert.equal(gridNext(40, 40, 2.5), 42.5);
	assert.equal(gridNext(20, 22.5, 1.25), 22.5);
	assert.equal(fromLoadsteps, gridNext);
});

test('dayKey: ein Helfer für alle, Ortszeit (LOG2-13)', async () => {
	const { dayKey } = await import('../../src/lib/dates.js');
	assert.equal(dayKey(new Date(2026, 0, 5, 0, 1)), '2026-01-05');
	assert.equal(dayKey(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
	assert.equal((await import('../../src/lib/phase.js')).dayKey, dayKey);
	assert.equal((await import('../../src/lib/monthCalendar.js')).dayKey, dayKey);
});
