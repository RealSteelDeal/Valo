import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveSummary, readSummary, recordText, recordValue, recordCompare, shortDay } from '../../src/lib/summary.js';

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

test('Vorher/Nachher (Erfolge D2, M2): „vorher (Datum) → heute“, ältere Stände ohne Datum', () => {
	const now = new Date(2026, 11, 6, 18);
	assert.equal(shortDay(new Date(2026, 11, 3, 16).toISOString(), now), '3.12.', 'wie „pausiert bis 13.12.“ (A46)');
	assert.equal(shortDay(new Date(2025, 10, 20, 16).toISOString(), now), '20.11.2025', 'anderes Jahr mit Jahreszahl');
	assert.equal(shortDay('', now), '');
	const prevDate = new Date(2026, 11, 3, 16).toISOString();
	assert.equal(recordCompare({ type: 'kg', kg: 62.5, reps: 15, prevKg: 60, prevDate }, now), 'vorher 60 kg (3.12.) → heute 62,5 kg × 15');
	assert.equal(recordCompare({ type: 'reps', kg: 35, reps: 15, prevReps: 13, prevDate }, now), 'vorher 13 Wdh (3.12.) → heute 15 Wdh mit 35 kg');
	assert.equal(recordCompare({ type: 'reps', kg: 0, reps: 15, prevReps: 12 }, now), 'vorher 12 Wdh → heute 15 Wdh', 'gespeichert vor M2: ohne Datum');
	assert.equal(recordCompare({ type: 'time', kg: 10, reps: 0, seconds: 50, prevSeconds: 45, prevDate }, now), 'vorher 45 s (3.12.) → heute 50 s mit 10 kg');
	assert.equal(recordCompare({ type: 'first', kg: 10, reps: 15 }, now), '10 kg × 15');
});
