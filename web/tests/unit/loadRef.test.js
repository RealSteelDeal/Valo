import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRefOf, loadUnit, loadLabel, defaultStepFor } from '../../src/lib/loadRef.js';

test('Gewichtsbezug: gesetzter Wert vor Ableitung (L-E05, M-08)', () => {
	assert.equal(loadRefOf({ load_ref: 'per_dumbbell', gear: ['langhantel'] }), 'per_dumbbell');
	assert.equal(loadRefOf({ gear: ['langhantel', 'rack'], tracking: 'weight_reps' }), 'total');
	assert.equal(loadRefOf({ gear: ['sz'] }), 'total');
	assert.equal(loadRefOf({ gear: ['kurzhantel', 'bank'] }), 'per_dumbbell');
	assert.equal(loadRefOf({ gear: [['kurzhantel', 'kabel']] }), 'plain');
	assert.equal(loadRefOf({ gear: ['maschine'] }), 'plain');
	assert.equal(loadRefOf({ tracking: 'bodyweight' }), 'added');
	assert.equal(loadRefOf({ tracking: 'time' }), 'added');
	assert.equal(loadRefOf({ tracking: 'assisted' }), 'assist');
	assert.equal(loadRefOf(null), 'plain');
});

test('Wortlaut am Feld: „kg je Hantel“, nie „je Hand“', () => {
	assert.equal(loadUnit({ gear: ['kurzhantel'] }), 'kg je Hantel');
	assert.equal(loadLabel({ gear: ['kurzhantel'] }), 'Gewicht je Hantel');
	assert.equal(loadLabel({ gear: ['maschine'] }), '');
	assert.equal(loadUnit({ gear: ['maschine'] }), 'kg');
	assert.doesNotMatch(loadUnit({ gear: ['kurzhantel'] }), /je Hand\b/);
});

test('Standardschritt je Bezug (L-E06, G)', () => {
	assert.equal(defaultStepFor({ gear: ['kurzhantel'] }), 2);
	assert.equal(defaultStepFor({ gear: ['kettlebell'] }), 4);
	assert.equal(defaultStepFor({ gear: ['langhantel'] }), 2.5);
});
