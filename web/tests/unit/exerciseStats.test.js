import { test } from 'node:test';
import assert from 'node:assert/strict';
import { metricsOf, bestValue, bestTiles, EX_METRICS } from '../../src/lib/exerciseStats.js';

const pt = (o) => ({ kg: 0, reps: 0, maxReps: 0, seconds: 0, volume: 0, ...o });

test('metricsOf: je Erfassungsart, Rückfall Gewicht × Wdh', () => {
	assert.equal(metricsOf('time'), EX_METRICS.time);
	assert.equal(metricsOf(''), EX_METRICS.weight_reps);
});

test('bestValue: Maximum, beim Gegengewicht das kleinste kg', () => {
	const s = [pt({ kg: 40 }), pt({ kg: 47.5 }), pt({ kg: 45 })];
	assert.equal(bestValue(s, 'kg', 'weight_reps'), 47.5);
	assert.equal(bestValue(s, 'kg', 'assisted'), 40);
	assert.equal(bestValue([], 'kg', 'weight_reps'), 0);
});

test('bestTiles: schwerster Satz, meiste Wdh, bestes Volumen; leere Werte fallen weg', () => {
	const s = [pt({ kg: 45, maxReps: 10, volume: 1200 }), pt({ kg: 47.5, maxReps: 8, volume: 1340 }), pt({ kg: 42.5, maxReps: 12, volume: 1275 })];
	assert.deepEqual(bestTiles(s).map((t) => [t.label, t.value, t.unit]), [['Schwerster Satz', 47.5, 'kg'], ['Meiste Wdh', 12, ''], ['Bestes Volumen', 1340, 'kg']]);
	assert.deepEqual(bestTiles([pt({ seconds: 60 })], 'time').map((t) => t.label), ['Längste Haltezeit']);
	assert.deepEqual(bestTiles([], 'weight_reps'), []);
});

test('bestTiles: Gegengewicht 0 kg bleibt als bester Wert (ohne Gegengewicht)', () => {
	const s = [pt({ kg: 20, maxReps: 8 }), pt({ kg: 0, maxReps: 6 })];
	assert.deepEqual(bestTiles(s, 'assisted').map((t) => [t.label, t.value]), [['Geringstes Gegengewicht', 0], ['Meiste Wdh', 8]]);
});
