import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gearLine, gearSummary, gearRows, gearTeaser } from '../../src/lib/gearSetup.js';

const NB = ' ';
const cfg = { plates: { avail: [25, 20, 15, 10, 5, 2.5, 1.25], ex: { kb: { base: 20, sides: 2 }, lm: { base: 0, sides: 1 } } }, steps: { latzug: 2.5, bp: 5 } };
const names = { kb: 'Kniebeuge', lm: 'Landmine', latzug: 'Latzug', bp: 'Beinpresse' };

test('L-Z01: Zeilen je eingerichteter Übung, Scheiben vor Schritt', () => {
	assert.equal(gearLine('kb', cfg), `Scheiben, Leergewicht 20${NB}kg`);
	assert.equal(gearLine('lm', cfg), `Scheiben, Leergewicht 0${NB}kg, eine Seite`);
	assert.equal(gearLine('latzug', cfg), `Schritt 2,5${NB}kg`);
	assert.equal(gearLine('x', cfg), null);
	assert.equal(gearSummary('x', cfg), `Standard: Schritt 2,5${NB}kg`);
	assert.deepEqual(gearRows(cfg, (k) => names[k]).map((r) => r.name), ['Beinpresse', 'Kniebeuge', 'Landmine', 'Latzug']);
});

test('L-Z01: Teaser „7 Scheiben · 4 Übungen eingerichtet“', () => {
	assert.equal(gearTeaser(cfg), `7${NB}Scheiben · 4${NB}Übungen eingerichtet`);
	assert.equal(gearTeaser({ plates: { avail: [20], ex: {} }, steps: {} }), `1${NB}Scheibe · noch keine Übung eingerichtet`);
});

test('M-08: Schritt und Standard mit Bezug („2 kg je Hantel“)', () => {
	const NB = ' ';
	assert.equal(gearLine('kh', { plates: { ex: {} }, steps: { kh: 2 } }, 'kg je Hantel'), `Schritt 2${NB}kg je Hantel`);
	assert.equal(gearSummary('x', { plates: { ex: {} }, steps: {} }, { unit: 'kg je Hantel', def: 2 }), `Standard: Schritt 2${NB}kg je Hantel`);
});
