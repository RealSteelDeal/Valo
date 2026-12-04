import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveSummary, readSummary, recordText, recordValue } from '../../src/lib/summary.js';

test('Zusammenfassung wird lokal gemerkt', () => {
	saveSummary({ client_id: 'c1', sets: 14 });
	assert.equal(readSummary().client_id, 'c1');
	assert.ok(readSummary().at);
});

test('Rekord-Texte', () => {
	assert.equal(recordText({ type: 'kg', kg: 62.5, reps: 12, prevKg: 60 }), '62,5 kg × 12 – vorher 60 kg');
	assert.equal(recordText({ type: 'reps', kg: 35, reps: 15, prevReps: 13 }), '15 Wdh mit 35 kg – vorher 13');
	assert.equal(recordText({ type: 'reps', kg: 0, reps: 15, prevReps: 12 }), '15 Wdh – vorher 12');
	assert.equal(recordText({ type: 'first', kg: 10, reps: 15 }), '10 kg × 15');
	assert.equal(recordText({ type: 'time', kg: 0, reps: 0, seconds: 50, prevSeconds: 45 }), '50 s – vorher 45 s');
	assert.equal(recordText({ type: 'time', kg: 10, reps: 0, seconds: 50, prevSeconds: 45 }), '50 s mit 10 kg – vorher 45 s');
	assert.equal(recordText({ type: 'first', kg: 0, reps: 0, seconds: 30 }), '30 s');
	assert.equal(recordText({ type: 'first', kg: 0, reps: 12 }), '12 Wdh');
});

test('Kurztext des Werts (Bestwert live)', () => {
	assert.equal(recordValue({ type: 'kg', kg: 62.5, reps: 12, prevKg: 60 }), '62,5 kg × 12');
	assert.equal(recordValue({ type: 'reps', kg: 0, reps: 16, prevReps: 14 }), '16 Wdh');
	assert.equal(recordValue({ type: 'reps', kg: 35, reps: 15, prevReps: 13 }), '35 kg × 15');
	assert.equal(recordValue({ type: 'time', kg: 5, reps: 0, seconds: 50, prevSeconds: 45 }), '50 s mit 5 kg');
	assert.equal(recordValue({ type: 'time', kg: 0, reps: 0, seconds: 50 }), '50 s');
});
