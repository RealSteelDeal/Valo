import { test } from 'node:test';
import assert from 'node:assert/strict';
import { focusMin } from '../../src/lib/chart.js';

test('Achse beginnt knapp unter den Werten, wenn sie sich nur wenig unterscheiden (E-035)', () => {
	const lo = focusMin([60, 62.5]);
	assert.ok(lo > 50 && lo < 60, `${lo}`);
	assert.ok(focusMin([62.5]) < 62.5, 'ein Wert braucht Luft nach unten');
});

test('Achse bleibt bei 0, wenn die Werte weit auseinander liegen oder fehlen (E-035)', () => {
	assert.equal(focusMin([196, 636]), null);
	assert.equal(focusMin([0, 0]), null);
	assert.equal(focusMin([]), null);
});
