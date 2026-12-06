import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelSlot } from '../../src/lib/chart.js';

// Bänder je 50 px breit, Balken 24 px in der Mitte; Beschriftung 50 px breit über der Linie bei y = 100
const bands = (tops, same = tops.map(() => true)) =>
	tops.map((top, i) => ({ left: 40 + i * 50, right: 90 + i * 50, x0: 53 + i * 50, x1: 77 + i * 50, top, same: same[i] }));

test('Soll-Beschriftung bleibt rechts, wenn der letzte Balken unter der Linie endet (B36)', () => {
	assert.equal(labelSlot(bands([150, 120, 130]), { lw: 50, ly: 100, end: 190 }), 190);
});

test('Soll-Beschriftung weicht nach links aus, wenn der Balken der laufenden Woche über die Linie reicht (B36)', () => {
	// letzter Balken (x 153–177) reicht bis y 60, also über die Linie bei 100
	assert.equal(labelSlot(bands([150, 120, 60]), { lw: 50, ly: 100, end: 190 }), 140);
});

test('Soll-Beschriftung nur über Wochen mit demselben Soll, sonst null (B36)', () => {
	assert.equal(labelSlot(bands([150, 120, 60], [true, false, true]), { lw: 50, ly: 100, end: 190 }), null);
	assert.equal(labelSlot(bands([60, 60, 60]), { lw: 50, ly: 100, end: 190 }), null);
});
