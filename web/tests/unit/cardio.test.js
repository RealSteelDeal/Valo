import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardioDetails, activityLabel, activityFields } from '../../src/lib/cardio.js';

test('Details: nur passende Felder je Aktivität, ungültige Werte verworfen, Puls immer', () => {
	assert.deepEqual(cardioDetails('laufband_laufen', { speed_kmh: '9,5', incline_pct: '1', watts: '200', avg_hr: '150' }), { speed_kmh: 9.5, incline_pct: 1, avg_hr: 150 });
	assert.deepEqual(cardioDetails('rad', { watts: '120,4', speed_kmh: '30', avg_hr: '' }), { watts: 120 });
	assert.deepEqual(cardioDetails('stepper', { avg_hr: '20' }), {}); // unplausibler Puls
	assert.deepEqual(cardioDetails('', { avg_hr: '131' }), { avg_hr: 131 });
	assert.deepEqual(cardioDetails('rad', { watts: '0' }), {});
});

test('Bezeichnungen: neue und ältere Werte lesbar', () => {
	assert.equal(activityLabel('laufband_gehen'), 'Laufband gehen');
	assert.equal(activityLabel('laufband'), 'Laufband');
	assert.equal(activityLabel('gemischt'), 'Gemischt');
	assert.equal(activityLabel(''), '');
	assert.deepEqual(activityFields('crosstrainer'), ['level', 'watts']);
});

test('Cardio draußen: Gehen und Laufen mit Tempo, ohne Steigung und Watt', () => {
	assert.equal(activityLabel('gehen'), 'Gehen (draußen)');
	assert.equal(activityLabel('laufen'), 'Laufen (draußen)');
	assert.deepEqual(activityFields('gehen'), ['speed_kmh']);
	assert.deepEqual(activityFields('laufen'), ['speed_kmh']);
	assert.deepEqual(cardioDetails('gehen', { speed_kmh: '5,5', incline_pct: '3', watts: '100' }), { speed_kmh: 5.5 });
	assert.deepEqual(cardioDetails('laufen', { speed_kmh: '10', avg_hr: '150' }), { speed_kmh: 10, avg_hr: 150 });
});

test('Crosstrainer: Stufe 1–30 als ganze Zahl, nur dort; 0 und Werte darüber fallen weg', () => {
	assert.deepEqual(cardioDetails('crosstrainer', { level: '12', watts: '90' }), { level: 12, watts: 90 });
	assert.deepEqual(cardioDetails('crosstrainer', { level: '25' }), { level: 25 });
	assert.deepEqual(cardioDetails('crosstrainer', { level: '30' }), { level: 30 });
	assert.deepEqual(cardioDetails('crosstrainer', { level: '31' }), {});
	assert.deepEqual(cardioDetails('crosstrainer', { level: '0' }), {});
	assert.deepEqual(cardioDetails('rad', { level: '12', watts: '100' }), { watts: 100 });
});
