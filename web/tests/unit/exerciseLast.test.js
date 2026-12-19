import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exerciseLast, lastLineText, historyHref } from '../../src/lib/exerciseLast.js';

const e = (started, sets) => ({ started, sets });
const s = (key, kg, reps, extra = {}) => ({ key, kg, reps, ...extra });

test('leer: „Noch nicht gemacht.“', () => {
	assert.equal(exerciseLast([], 'bank'), null);
	assert.equal(lastLineText(null), 'Noch nicht gemacht.');
	// nur Aufwärm- oder auffällige Sätze zählen nicht
	assert.equal(exerciseLast([e('2026-12-12T10:00:00Z', [s('bank', 40, 10, { type: 'warmup' }), s('bank', 400, 10, { unsure: true })])], 'bank'), null);
});

test('Gewicht und Wdh: letzter bester Satz und Bestwert', () => {
	const entries = [
		e('2026-12-01T10:00:00Z', [s('bank', 45, 8), s('bank', 42.5, 8)]),
		e('2026-12-12T10:00:00Z', [s('bank', 40, 10), s('bank', 40, 9), s('rudern', 60, 10)])
	];
	const info = exerciseLast(entries, 'bank');
	assert.equal(lastLineText(info), 'Letztes Mal: 40 kg × 10 am 12.12. · Bestwert 45 kg × 8');
	// Bestwert = letzter Satz: kein doppelter Teil
	assert.equal(lastLineText(exerciseLast([entries[1]], 'bank')), 'Letztes Mal: 40 kg × 10 am 12.12.');
});

test('nur Wdh, Zeit und Gegengewicht', () => {
	assert.equal(lastLineText(exerciseLast([e('2026-12-03T10:00:00Z', [s('liegestuetz', 0, 12), s('liegestuetz', 0, 15)])], 'liegestuetz', 'bodyweight')), 'Letztes Mal: 15 Wdh am 3.12.');
	assert.equal(lastLineText(exerciseLast([e('2026-12-03T10:00:00Z', [s('plank', 0, 0, { seconds: 45 }), s('plank', 0, 0, { seconds: 60 })])], 'plank', 'time')), 'Letztes Mal: 60 s am 3.12.');
	const assisted = [e('2026-12-01T10:00:00Z', [s('klimmzug', 20, 8)]), e('2026-12-10T10:00:00Z', [s('klimmzug', 30, 8)])];
	assert.equal(lastLineText(exerciseLast(assisted, 'klimmzug', 'assisted')), 'Letztes Mal: 30 kg × 8 am 10.12. · Bestwert 20 kg × 8');
	assert.equal(historyHref('kh bank'), '/verlauf?tab=uebung&u=kh%20bank');
});
