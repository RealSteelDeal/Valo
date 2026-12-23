import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { loadFor, snapDown, validPlates, perSideText, plates, plateSetup, setPlateSetup, setAvailable, DEFAULT_AVAIL, PLATE_CHOICES } from '../../src/lib/plates.js';

const bar = { base: 20, sides: 2 };

beforeEach(() => {
	localStorage.clear();
	pb.authStore.clear();
});

test('Exakt: 62,5 kg an der Stange 20 kg → je Seite 20 + 1,25', () => {
	const r = loadFor(62.5, bar);
	assert.deepEqual(r, { exact: true, kg: 62.5, perSide: [20, 1.25] });
	assert.equal(perSideText(r.perSide), '20 + 1,25');
	assert.deepEqual(loadFor(20, bar), { exact: true, kg: 20, perSide: [] });
});

test('Nicht exakt: 63 kg → darunter 62,5, darüber 65', () => {
	const r = loadFor(63, bar);
	assert.equal(r.exact, false);
	assert.deepEqual(r.below, { kg: 62.5, perSide: [20, 1.25] });
	assert.deepEqual(r.above, { kg: 65, perSide: [20, 2.5] });
});

test('Unter dem Leergewicht: darunter nichts, darüber das Leergewicht ohne Scheiben', () => {
	assert.deepEqual(loadFor(15, bar), { exact: false, below: null, above: { kg: 20, perSide: [] } });
});

test('Nicht gierig: {15, 10} und 40 kg ohne Stange → je Seite 10 + 10', () => {
	assert.deepEqual(loadFor(40, { base: 0, sides: 2 }, [15, 10]), { exact: true, kg: 40, perSide: [10, 10] });
});

test('Eine Seite: 30 kg bei Leergewicht 10 → 20', () => {
	assert.deepEqual(loadFor(30, { base: 10, sides: 1 }, DEFAULT_AVAIL), { exact: true, kg: 30, perSide: [20] });
});

test('Gleichstand: größere Scheiben zuerst (30 je Seite → 25 + 5)', () => {
	assert.deepEqual(loadFor(60, { base: 0, sides: 2 }).perSide, [25, 5]);
});

test('0,25-kg-Raster: 1,25 und 0,5 kombiniert; ohne 1,25 wird 62,5 zu 60 / 65', () => {
	assert.deepEqual(loadFor(23.5, bar, [1.25, 0.5]).perSide, [1.25, 0.5]);
	const r = loadFor(62.5, bar, [25, 20, 15, 10, 5, 2.5]);
	assert.equal(r.exact, false);
	assert.equal(r.below.kg, 60);
	assert.equal(r.above.kg, 65);
});

test('validPlates: Müll, leere Scheiben, zu viele Übungen, sides 3', () => {
	assert.deepEqual(validPlates(null), { avail: DEFAULT_AVAIL, ex: {} });
	assert.deepEqual(validPlates({ avail: [], ex: [] }), { avail: DEFAULT_AVAIL, ex: {} });
	assert.deepEqual(validPlates({ avail: [3, '20', 1.25, 20, 50] }).avail, [50, 20, 1.25]);
	const ex = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [`k${i}`, { base: 20, sides: 2 }]));
	assert.equal(Object.keys(validPlates({ ex }).ex).length, 200);
	assert.deepEqual(validPlates({ ex: { bp: { base: 0, sides: 3 }, lp: { base: 20.1, sides: 1 }, x: { base: -1 }, y: { base: 400 }, z: 'kaputt' } }).ex, { bp: { base: 0, sides: 2 }, lp: { base: 20, sides: 1 } });
	assert.ok(PLATE_CHOICES.every((p, i) => i === 0 || PLATE_CHOICES[i - 1] > p));
});

test('snapDown: nächstes erreichbares Gewicht darunter, mindestens das Leergewicht', () => {
	assert.equal(snapDown(15, bar), 20);
	assert.equal(snapDown(30, bar), 30);
	assert.equal(snapDown(63, bar), 62.5);
	assert.equal(snapDown(31, bar, [10]), 20);
});

// Grenze mit Luft: unter Last (parallele Testläufe) lag der Lauf über 20 ms, allein bei wenigen (TEST-09).
test('Laufzeit: 300 kg je Seite unter 250 ms', () => {
	const t = performance.now();
	loadFor(20 + 600 - 0.25, bar);
	assert.ok(performance.now() - t < 250, `${performance.now() - t} ms`);
});

test('Einstellung am Konto: lokal gespeichert, Übung einrichten und entfernen', () => {
	assert.equal(plateSetup('bp'), null);
	setPlateSetup('bp', { base: 0, sides: 2 });
	assert.deepEqual(plateSetup('bp'), { base: 0, sides: 2 });
	setAvailable([20, 10]);
	assert.deepEqual(plates.get().avail, [20, 10]);
	assert.equal(plates.pending(), true);
	setPlateSetup('bp', null);
	assert.deepEqual(plates.get(), { avail: [20, 10], ex: {} });
});

test('plateDefault: Vorbelegung beim Einschalten je Ausrüstung', async () => {
	const { plateDefault } = await import('../../src/lib/plates.js');
	assert.deepEqual(plateDefault({ key: 'lh_bank', gear: ['langhantel', 'bank', 'rack'] }), { base: 20, sides: 2 });
	assert.deepEqual(plateDefault({ key: 'sz_curl', gear: ['sz'] }), { base: 10, sides: 2 });
	assert.deepEqual(plateDefault({ key: 'kh_bank', gear: ['kurzhantel', 'bank'] }), { base: 2, sides: 2 });
	assert.deepEqual(plateDefault({ key: 'gs', gear: [['kurzhantel', 'kettlebell']] }), { base: 20, sides: 2 }, 'Kettlebell möglich: keine Griff-Vorgabe');
	assert.deepEqual(plateDefault({ key: 'lh_landmine', gear: ['langhantel'] }), { base: 0, sides: 1 });
	assert.deepEqual(plateDefault({ key: 'bp', gear: ['maschine'] }), { base: 0, sides: 2 }, 'Maschine/Schlitten ohne Leergewicht (F, L-Z01)');
	assert.deepEqual(plateDefault(undefined), { base: 20, sides: 2 });
});
