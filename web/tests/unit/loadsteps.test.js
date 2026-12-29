import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { validSteps, loadStep, setLoadStep, nextLoad, gridNext, loadSteps, STEP_CHOICES, DEFAULT_STEP } from '../../src/lib/loadsteps.js';
import { setPlateSetup, setAvailable } from '../../src/lib/plates.js';

beforeEach(() => {
	localStorage.clear();
	pb.authStore.clear();
});

test('validSteps: nur Werte aus STEP_CHOICES (4 für Kettlebells, 7 und 10 für Steckgewichte), höchstens 200 Übungen', () => {
	assert.deepEqual(STEP_CHOICES, [0.5, 1, 1.25, 2, 2.5, 4, 5, 7, 10]);
	assert.equal(DEFAULT_STEP, 2.5);
	assert.deepEqual(validSteps({ bi: 1.25, tr: 7, lz: 10, ru: 3, bp: '5', x: null, '': 1 }), { bi: 1.25, tr: 7, lz: 10, bp: 5 });
	assert.deepEqual(validSteps(null), {});
	assert.deepEqual(validSteps([1]), {});
	const many = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [`x${i}`, 1]));
	assert.equal(Object.keys(validSteps(many)).length, 200);
});

test('loadStep: Scheiben-Übung vor eigenem Eintrag vor 2,5', () => {
	const plates = { avail: [20, 10, 1.25], ex: { bp: { base: 20, sides: 2 }, kr: { base: 0, sides: 1 } } };
	assert.equal(loadStep('bp', { plates, steps: { bp: 5 } }), 2.5, 'beidseitig 2 × 1,25');
	assert.equal(loadStep('kr', { plates, steps: {} }), 1.25, 'eine Seite');
	assert.equal(loadStep('bi', { plates, steps: { bi: 1.25 } }), 1.25);
	assert.equal(loadStep('tr', { plates, steps: {} }), 2.5);
	// Standard: aus den Kontofeldern
	setLoadStep('bi', 1);
	assert.equal(loadStep('bi'), 1);
	setPlateSetup('bi', { base: 0, sides: 2 });
	setAvailable([5, 2]);
	assert.equal(loadStep('bi'), 4, 'Scheiben gehen vor');
	setLoadStep('bi', null);
	assert.deepEqual(loadSteps.get(), {});
	setLoadStep('lz', 2.5);
	assert.deepEqual(loadSteps.get(), {}, '2,5 ist der Standard, kein Eintrag');
});

test('nextLoad: Raster ab dem Ausgangsgewicht bzw. nächstes Scheibengewicht', () => {
	const steps = { bi: 1.25, lz: 7 };
	const plates = { avail: [25, 20, 15, 10, 5, 2.5, 1.25], ex: { bp: { base: 20, sides: 2 } } };
	assert.equal(nextLoad(15, 15.3, { key: 'bi', plates, steps }), 16.25);
	assert.equal(nextLoad(150, 153, { key: 'x', plates, steps }), 155);
	assert.equal(nextLoad(35, 35.7, { key: 'lz', plates, steps }), 42);
	assert.equal(nextLoad(62.5, 63.75, { key: 'bp', plates, steps }), 65);
	assert.equal(nextLoad(60, 61.2, { key: 'bp', plates, steps }), 62.5);
	assert.equal(nextLoad(60, 60, { key: 'bp', plates, steps }), 62.5, 'immer über dem Ausgangsgewicht');
	assert.equal(gridNext(17.5, 17.5, 2.5), 20);
	assert.equal(gridNext(0.5, 0.51, 0.5), 1);
});

test('LOG1-01: ohne eigenen Schritt gilt der Standard der Übung (Kurzhantel 2 kg, Kettlebell 4 kg)', () => {
	assert.equal(loadStep('kc', { def: 2 }), 2);
	assert.equal(loadStep('kc', { steps: { kc: 1 }, def: 2 }), 1, 'eigener Schritt geht vor');
	assert.equal(loadStep('kc'), DEFAULT_STEP);
	assert.equal(nextLoad(20, 20 * 1.025, { key: 'kc', def: 2 }), 22);
	assert.equal(nextLoad(40, 40 * 1.025, { key: 'kt', def: 4 }), 44);
	assert.equal(nextLoad(30, 30 * 1.025, { key: 'bp' }), 32.5);
});

test('LOG1-01: Standardschritt aus dem Gerät der Übung und Vorschlag passen zusammen', async () => {
	const { defaultStepFor } = await import('../../src/lib/loadRef.js');
	const next = (kg, ex) => nextLoad(kg, kg * 1.025, { key: 'x', def: defaultStepFor(ex) });
	assert.equal(next(20, { gear: ['kurzhantel', 'bank'] }), 22);
	assert.equal(next(16, { gear: ['kettlebell'] }), 20);
	assert.equal(next(60, { gear: ['langhantel'] }), 62.5);
});
