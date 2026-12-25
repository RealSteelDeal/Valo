import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shownDuration, sampleDurations, durationWhy, median, DURATION_WINDOW, DURATION_MIN, FORGOT_FACTOR } from '../../src/lib/duration.js';
import { WINDOW, MIN_SESSIONS, FORGOT_FACTOR as PLAN_FORGOT } from '../../src/lib/planupdate.js';
import { routineFingerprint } from '../../src/lib/plantrace.js';

const routine = { id: 'r1', format: 2, blocks: [{ id: 'kraft', type: 'sets', items: [{ id: 'i1', exercise: 'bp', sets: 3, reps: '8-10', rest: 90 }] }] };
const rv = routineFingerprint(routine);
const e = (day, duration, more = {}) => ({ template: 'r1', started: `2026-12-${String(day).padStart(2, '0')}T16:00:00Z`, duration, planTrace: { rv }, ...more });

test('Regeln wie S7 in „Plan aktualisieren“ (eine Stichprobe, gleiche Grenzen)', () => {
	assert.equal(DURATION_WINDOW, WINDOW);
	assert.equal(DURATION_MIN, MIN_SESSIONS);
	assert.equal(FORGOT_FACTOR, PLAN_FORGOT);
	assert.equal(median([80, 70, 90]), 80);
	assert.equal(median([70, 80, 90, 100]), 85);
});

test('shownDuration: unter drei passenden Einheiten gilt das Modell', () => {
	const d = shownDuration(routine, [e(1, 80), e(3, 82)], 65);
	assert.deepEqual(d, { minutes: 65, learned: false, model: 65, count: 0 });
	assert.equal(durationWhy(d), '');
});

test('shownDuration: ab drei Einheiten der Median der letzten vier, unabhängig von der Reihenfolge', () => {
	const d = shownDuration(routine, [e(9, 84), e(1, 60), e(5, 78), e(3, 80), e(7, 82)], 65);
	assert.equal(d.learned, true);
	assert.equal(d.count, 4);
	assert.equal(d.minutes, 81); // 3., 5., 7., 9.: 80, 78, 82, 84
	assert.equal(durationWhy(d), 'So lange hast du die letzten 4\u00a0Male meist gebraucht. Gerechnet wären es ca.\u00a065\u00a0min.');
});

test('shownDuration: zählt nur den heutigen Stand der Routine, ohne Zeitbudget, nicht vergessene und nur diese Routine', () => {
	const list = [
		e(1, 80), e(2, 82),
		e(3, 90, { planTrace: { rv: 'f1:alt' } }), // älterer Stand der Routine
		e(4, 40, { planTrace: { rv, budget: { minutes: 45 } } }), // gekürzt
		e(5, 300), // vergessen zu beenden (über 2 × 65)
		e(6, 0),
		e(7, 85, { template: 'r2' }),
		e(8, 88, { planTrace: null })
	];
	assert.equal(shownDuration(routine, list, 65).learned, false);
	assert.equal(shownDuration(routine, [...list, e(9, 84)], 65).minutes, 82);
});

test('shownDuration: ohne Routine, ohne Schätzung oder ohne Einheiten bleibt die Schätzung', () => {
	assert.equal(shownDuration(null, [e(1, 80), e(2, 80), e(3, 80)], 65).minutes, 65);
	assert.equal(shownDuration(routine, [], 65).learned, false);
	assert.equal(shownDuration(routine, [e(1, 80), e(2, 80), e(3, 80)], 0).minutes, 0);
});

test('durationWhy: kein Satz, wenn beide Werte in 5-Minuten-Schritten gleich sind', () => {
	assert.equal(durationWhy(shownDuration(routine, [e(1, 66), e(2, 64), e(3, 67)], 65)), '');
	assert.equal(sampleDurations([], 60).med, null);
});

test('learnedMinutes: gelernte Dauer für das Kürzen, null solange das Modell gilt', async () => {
	const { learnedMinutes } = await import('../../src/lib/duration.js');
	assert.equal(learnedMinutes({ minutes: 82, learned: true, model: 65, count: 3 }), 82);
	assert.equal(learnedMinutes({ minutes: 65, learned: false, model: 65, count: 0 }), null);
	assert.equal(learnedMinutes(null), null);
});
