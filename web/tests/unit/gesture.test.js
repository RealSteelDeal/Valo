import { test } from 'node:test';
import assert from 'node:assert/strict';
import { velocity, commits, settleMs, rubber, sample, holder } from '../../src/lib/gesture.js';

test('Tempo aus den letzten 100 ms', () => {
	const s = [{ t: 0, x: 0 }, { t: 50, x: 10 }, { t: 150, x: 60 }, { t: 200, x: 110 }];
	assert.equal(velocity(s, 'x'), 1); // 150 → 200 ms: 50 px / 50 ms, ältere Punkte zählen nicht
	assert.equal(velocity([{ t: 0, x: 0 }], 'x'), 0);
});

test('Wechsel nach Weg oder Tempo', () => {
	assert.equal(commits(100, 360, 0, { ratio: 0.25 }), true);
	assert.equal(commits(60, 360, 0.1, { ratio: 0.25 }), false);
	assert.equal(commits(60, 360, 0.8, { ratio: 0.25 }), true);
	assert.equal(commits(8, 360, 2, { ratio: 0.25 }), false); // Zucken ist kein Wisch
});

test('Auslaufdauer begrenzt, Widerstand ein Fünftel', () => {
	assert.equal(settleMs(300, 3), 120);
	assert.equal(settleMs(300, 0.1), 300);
	assert.equal(rubber(100), 20);
	const list = [];
	for (const t of [0, 100, 200, 300]) sample(list, { t, x: t });
	assert.deepEqual(list.map((p) => p.t), [200, 300]);
});

test('holder behält den letzten Wert für das Ausblenden', () => {
	const keep = holder();
	assert.equal(keep(null), null);
	const a = { n: 1 };
	assert.equal(keep(a), a);
	assert.equal(keep(null), a);
	assert.equal(keep('end'), 'end');
});
