import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rpeLabel, sessionLoad, summaryParts, pendingStats } from '../../src/lib/metrics.js';
import { weekSummary } from '../../src/lib/stats.js';

test('Anstrengung: Beschreibung je Wert, jeder Wert mit eigenem Wort (Lukas 31. 12. 2026)', () => {
	assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(rpeLabel), [
		'sehr leicht', 'leicht', 'moderat', 'etwas schwer', 'schwer', 'schwer bis sehr schwer', 'sehr schwer', 'mehr als sehr schwer', 'fast maximal', 'maximal'
	]);
	assert.equal(rpeLabel(0), '');
});

test('Trainingslast = Anstrengung × Minuten, ohne Angabe 0', () => {
	assert.equal(sessionLoad(7, 64), 448);
	assert.equal(sessionLoad(0, 64), 0);
	assert.equal(sessionLoad(5, 0), 0);
});

test('Kurzzeile: Sätze x/y nur mit Plan, Ausdauer nur wenn vorhanden', () => {
	assert.deepEqual(summaryParts({ kind: 'kraft', sets: 14, setsPlanned: 14, zone2: 28 }), ['Sätze 14/14', 'Ausdauer\u00a028\u00a0min']);
	assert.deepEqual(summaryParts({ kind: 'kraft', sets: 12, setsPlanned: 0, zone2: 0 }), ['Sätze 12']);
	assert.deepEqual(summaryParts({ kind: 'ausdauer', sets: 0, zone2: 45 }), ['Ausdauer\u00a045\u00a0min']);
	// noch nicht geladen / offline: Strich statt 0
	assert.deepEqual(summaryParts({ kind: 'kraft', sets: undefined, setsPlanned: 24 }), ['Sätze –/24']);
	assert.deepEqual(summaryParts({ kind: 'ausdauer', sets: undefined, zone2: 30 }), ['Ausdauer\u00a030\u00a0min']);
	const cardio = [{ phase: 'aufwaermen', minutes: 10 }, { phase: 'ausdauer', minutes: 30 }];
	assert.deepEqual(pendingStats({ sets: [{}, {}], cardio }), { sets: 2, cardio, zone2: 40 });
	assert.deepEqual(summaryParts({ kind: 'kraft', sets: 14, setsPlanned: 14, zone2: 28, kcal: { low: 344, high: 517 } }), ['Sätze 14/14', 'Ausdauer\u00a028\u00a0min', 'ca.\u00a0340–\u2060520\u00a0kcal\u00a0aktiv']);
});

test('Wochenübersicht: Trainingslast und Ø Anstrengung nur aus bewerteten Einheiten', () => {
	const e = (day, rpe, duration) => ({ started: new Date(2026, 10, day, 17).toISOString(), kind: 'kraft', rpe, duration, cardio: [], sets: [], pending: false });
	const [w] = weekSummary([e(23, 6, 60), e(26, 8, 64), e(27, 0, 50)], { goal: { kraft: 2, zone2: 56 }, now: new Date(2026, 10, 28), weeks: 1 });
	assert.equal(w.load, 6 * 60 + 8 * 64);
	assert.equal(w.rated, 2);
	assert.equal(w.rpeAvg, 7);
});

test('Sätze x/y zählen nur Arbeitssätze (Outbox; die Server-Zeilen rechnet SessionList aus dem Auswertungsstand)', () => {
	assert.equal(pendingStats({ sets: [{ type: 'warmup' }, {}, { type: '' }, { type: 'drop' }], cardio: [] }).sets, 2);
});
