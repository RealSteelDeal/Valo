import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stepValue, stepBase } from '../../src/lib/stepperValue.js';

test('Stepper: leer ist kein Wert, Komma wie Punkt, Kommazahl bleibt', () => {
	assert.ok(Number.isNaN(stepValue('')));
	assert.ok(Number.isNaN(stepValue('  ')));
	assert.ok(Number.isNaN(stepValue(null)));
	assert.ok(Number.isNaN(stepValue('abc')));
	assert.equal(stepValue('0'), 0);
	assert.equal(stepValue(12), 12);
	assert.equal(stepValue('2,5'), 2.5);
	assert.equal(stepValue(' 7 '), 7);
});

test('Stepper: Schritt von einer Kommazahl geht zur nächsten ganzen Zahl in der Richtung', () => {
	assert.equal(stepBase(2.5, 1) + 1, 3);
	assert.equal(stepBase(2.5, -1) - 1, 2);
	assert.equal(stepBase(2.5, 5) + 5, 7);
	assert.equal(stepBase(4, 1) + 1, 5);
	assert.equal(stepBase(4, -1) - 1, 3);
});
