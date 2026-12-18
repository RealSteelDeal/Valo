import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countPlan, countStage, crossed, hintMarks, clock, kmFromSpeed, CARDIO_BEATS, HINT_MIN_SEC, ASK_MORE_SEC } from '../../src/lib/countdown.js';

// Staffel nach Dauer und Art (Lukas 18. 12. 2026)
test('Stufen: Pause Gelb ab der Hälfte, Grün letzte 10 s; Dehnen Grün letzte 5 s; Ausdauer ab 5 min nach Minuten', () => {
	const pause = countPlan('pause', 90);
	assert.deepEqual([91, 46, 45, 11, 10, 1, 0].map((l) => countStage(pause, l)), [1, 1, 2, 2, 3, 3, 0]);
	assert.deepEqual(pause.beats, [5, 4, 3, 2, 1]);
	const hold = countPlan('hold', 30);
	assert.deepEqual([16, 15, 6, 5].map((l) => countStage(hold, l)), [1, 2, 2, 3]);
	assert.deepEqual(hold.beats, [3, 2, 1]);
	const run = countPlan('timer', 30 * 60);
	assert.deepEqual([181, 180, 61, 60].map((l) => countStage(run, l)), [1, 2, 2, 3]);
	assert.equal(run.beats, CARDIO_BEATS);
	assert.deepEqual(countPlan('timer', 240), countPlan('pause', 240), 'kurzer Timer wie eine Pause');
	assert.equal(HINT_MIN_SEC, 300);
	assert.equal(ASK_MORE_SEC, 60);
});

test('Puls je Marke einmal: nur beim Unterschreiten zwischen zwei Takten', () => {
	assert.deepEqual(crossed([5, 4, 3], 5.4, 4.9), [5]);
	assert.deepEqual(crossed([5, 4, 3], 5.4, 2.9), [5, 4, 3], 'Takt verpasst: alle dazwischen');
	assert.deepEqual(crossed([5], null, 4), [], 'ohne vorigen Stand nichts (Neuladen)');
	assert.deepEqual(crossed([5], 4, 6), [], 'mehr Zeit (+15 s) ist kein Unterschreiten');
	assert.ok(CARDIO_BEATS.length > 5, 'mehr als 5 Pulse am Ausdauer-Timer bewusst (Lukas weiß es)');
});

test('Hinweis-Marken: Halbzeit, noch 3, noch 1, Ziel; Zwischenstand ab 20 min alle 15 min, Viertel ab 60 min, je Minute einer', () => {
	assert.deepEqual(hintMarks(240), []);
	assert.deepEqual(hintMarks(600).map((m) => m.spot), ['half', 'three', 'one', 'done']);
	const t30 = hintMarks(1800);
	assert.deepEqual(t30.map((m) => [m.spot, m.at]), [['half', 900], ['three', 180], ['one', 60], ['done', 0]], 'Zwischenstand bei 15 min fällt mit Halbzeit zusammen');
	const t60 = hintMarks(3600);
	assert.deepEqual(t60.map((m) => m.spot), ['quarter', 'half', 'last', 'three', 'one', 'done']);
	const t120 = hintMarks(7200);
	assert.deepEqual(t120.filter((m) => m.spot === 'mid').map((m) => m.k), [0, 1, 2, 3]);
	for (const list of [t30, t60, t120]) {
		const mins = list.map((m) => Math.ceil(m.at / 60));
		assert.equal(new Set(mins).size, mins.length, 'höchstens ein Hinweis je Minute');
		assert.deepEqual(list.map((m) => m.at), [...list.map((m) => m.at)].sort((a, b) => b - a));
	}
});

test('Uhr ab 1 Stunde mit Stunden, Strecke aus Tempo auf 0,5 km abgerundet', () => {
	assert.equal(clock(59), '0:59');
	assert.equal(clock(600), '10:00');
	assert.equal(clock(7200), '2:00:00');
	assert.equal(clock(-3), '0:00');
	assert.equal(kmFromSpeed('6,5', 1800), 3);
	assert.equal(kmFromSpeed(10, 600), 1.5);
	assert.equal(kmFromSpeed(5, 120), null, 'unter 0,5 km nichts');
	assert.equal(kmFromSpeed('', 1800), null);
});
