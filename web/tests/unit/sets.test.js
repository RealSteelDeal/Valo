import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SET_TYPES, isWork, isWarmup, isDrop, countsAsSet, countsToVolume, normalizeSet, rirToRpe, rpeToRir, rirLabel, effortText, RIR_OPTIONS, effortSuggestion } from '../../src/lib/sets.js';

test('Satztypen: fehlender Typ ist Arbeitssatz; Volumen ohne Aufwärmsätze', () => {
	assert.deepEqual(SET_TYPES, ['', 'warmup', 'drop']);
	assert.ok(isWork({}) && isWork({ type: '' }) && isWork(undefined));
	assert.ok(isWarmup({ type: 'warmup' }) && !isWork({ type: 'warmup' }));
	assert.ok(isDrop({ type: 'drop' }) && !countsAsSet({ type: 'drop' }));
	assert.ok(countsToVolume({ type: 'drop' }) && countsToVolume({}) && !countsToVolume({ type: 'warmup' }));
});

test('RIR ↔ rpe: rpe = 10 − RIR, 4+ = 6, 0 = keine Angabe', () => {
	assert.deepEqual(RIR_OPTIONS, [0, 1, 2, 3, 4]);
	assert.equal(rirToRpe(0), 10);
	assert.equal(rirToRpe(2), 8);
	assert.equal(rirToRpe(4), 6);
	assert.equal(rirToRpe(9), 6);
	assert.equal(rirToRpe(null), 0);
	assert.equal(rpeToRir(10), 0);
	assert.equal(rpeToRir(8), 2);
	assert.equal(rpeToRir(6), 4);
	assert.equal(rpeToRir(5), 4);
	assert.equal(rpeToRir(0), null);
	assert.equal(rpeToRir(undefined), null);
	assert.equal(rirLabel(6), '4+');
	assert.equal(rirLabel(3), '4+'); // z. B. aus einem Import
	assert.equal(rirLabel(9), '1');
	assert.equal(rirLabel(0), '');
});

test('Kurztext im Alltagswort: „2 in Reserve“, Versagen vor der Reserve, sonst leer', () => {
	assert.equal(effortText({ rpe: 8 }), '2 in Reserve');
	assert.equal(effortText({ rpe: 6 }), '4+ in Reserve');
	assert.equal(effortText({ rpe: 10 }), '0 in Reserve');
	assert.equal(effortText({ rpe: 10, failure: true }), 'Versagen');
	assert.equal(effortText({}), '');
	assert.equal(effortText(null), '');
});

test('normalizeSet: unbekannter Typ, Aufwärmsatz ohne Versagen und RIR, rpe außerhalb 0–10', () => {
	assert.deepEqual(normalizeSet({ kg: 60, reps: 12, type: 'cooldown', rpe: 8 }), { kg: 60, reps: 12, type: '', failure: false, rpe: 8 });
	assert.deepEqual(normalizeSet({ kg: 30, type: 'warmup', failure: true, rpe: 9 }), { kg: 30, type: 'warmup', failure: false, rpe: 0 });
	assert.deepEqual(normalizeSet({ type: 'drop', failure: 1, rpe: 12 }), { type: 'drop', failure: true, rpe: 0 });
	assert.deepEqual(normalizeSet({ rpe: 'x' }), { type: '', failure: false, rpe: 0 });
	assert.deepEqual(normalizeSet({}), { type: '', failure: false, rpe: 0 });
});

test('effortSuggestion: Mittel der Reserve-Angaben ab zwei Arbeitssätzen, Versagen = 10, Aufwärmen zählt nicht', () => {
	assert.equal(effortSuggestion({}), 0);
	assert.equal(effortSuggestion({ a: [{ rpe: 8 }] }), 0);
	assert.equal(effortSuggestion({ a: [{ rpe: 7 }, { rpe: 0 }], b: [{ rpe: 8 }] }), 8);
	assert.equal(effortSuggestion({ a: [{ rpe: 6 }, { failure: true, rpe: 10 }] }), 8);
	assert.equal(effortSuggestion({ a: [{ type: 'warmup', rpe: 0 }, { type: 'drop', rpe: 10 }, { rpe: 7 }, { rpe: 7 }] }), 7);
});
