import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isBriskCardio, briskExtra, isBriskActivity, briskHintField, briskHint, briskValue, briskWhy, BRISK_FROM, BRISK_MEASURE } from '../../src/lib/brisk.js';
import { ACTIVITIES as DEVICES } from '../../src/lib/cardio.js';

const table = JSON.parse(readFileSync(new URL('../../../backend/push/testdata/weekly_brisk.json', import.meta.url), 'utf8'));

test('brisk: gemeinsame Testtabelle mit Go (Cardio-Teile)', () => {
	for (const { name, brisk, ...c } of table.cardio) assert.equal(isBriskCardio(c), brisk, name);
});

test('brisk: gemeinsame Testtabelle mit Go (Aktivitäten)', () => {
	for (const [type, intensity, brisk] of table.activities) assert.equal(isBriskActivity({ type, intensity }), brisk, `${type} ${intensity}`);
});

test('brisk: Schwellen je Gerät wie im Konzept (Abschnitt 3)', () => {
	const at = (device, x) => isBriskCardio({ device, role: 'main', minutes: 10, ...x });
	assert.ok(at('laufband_laufen', { speed_kmh: 6.4 }) && !at('laufband_laufen', { speed_kmh: 6.3 }));
	assert.ok(at('laufen', { speed_kmh: 6.4 }) && !at('laufen', { speed_kmh: 6.3 }));
	assert.ok(at('laufband_gehen', { speed_kmh: 7.2 }) && !at('laufband_gehen', { speed_kmh: 7.1 }));
	assert.ok(at('laufband_gehen', { incline_pct: 5.1 }) && !at('laufband_gehen', { incline_pct: 5 }));
	assert.ok(!at('laufband_gehen', { speed_kmh: 7.5, incline_pct: 2 }), 'Steigung ab 1 % überdeckt das Tempo');
	assert.ok(at('gehen', { speed_kmh: 7.2 }) && !at('gehen', { speed_kmh: 7.1 }));
	assert.ok(at('rad', { watts: 90 }) && !at('rad', { watts: 89 }));
	assert.ok(at('rudern', { watts: 100 }) && !at('rudern', { watts: 99 }));
	assert.ok(at('crosstrainer', { spm: 150 }) && !at('crosstrainer', { spm: 149 }));
	assert.ok(!at('laufband_laufen', {}), 'ohne Tempo einfach, obwohl die Spanne über 6 MET liegt');
	assert.ok(!at('stepper', {}), 'Stepper ohne Messwert nie');
});

test('brisk: nur Rolle Ausdauer, Altzeilen über phase', () => {
	const c = { device: 'laufband_laufen', minutes: 15, speed_kmh: 9 };
	assert.equal(isBriskCardio({ ...c, role: 'main' }), true);
	assert.equal(isBriskCardio({ ...c, role: 'warm' }), false);
	assert.equal(isBriskCardio({ ...c, role: 'cool' }), false);
	assert.equal(isBriskCardio({ ...c, phase: 'aufwaermen' }), false);
	assert.equal(isBriskCardio({ ...c, phase: 'ausdauer' }), true);
	assert.equal(isBriskCardio(null), false);
});

test('briskExtra: Minuten zählen ein zweites Mal, sonst 0', () => {
	assert.equal(briskExtra({ device: 'rad', role: 'main', minutes: 20, watts: 120 }), 20);
	assert.equal(briskExtra({ device: 'rad', role: 'main', minutes: 20, watts: 60 }), 0);
	assert.equal(briskExtra({ device: 'rad', role: 'main', minutes: '', watts: 120 }), 0);
});

test('isBriskActivity: nur „anstrengend“ und nur, wenn die Aktivität überhaupt zählt', () => {
	assert.equal(isBriskActivity({ type: 'gehen', intensity: 'anstrengend' }), true, 'eigene Stufe, nicht MET');
	assert.equal(isBriskActivity({ type: 'rad', intensity: 'mittel' }), false, 'Rad mittel hat 7 MET, zählt trotzdem einfach');
	assert.equal(isBriskActivity({ type: 'sonstiges', intensity: 'anstrengend' }), true);
	assert.equal(isBriskActivity({ type: 'unbekannt', intensity: 'anstrengend' }), false);
	assert.equal(isBriskActivity(null), false);
});

test('briskHintField: jedes Gerät mit Messwert kennt sein Feld, und das Feld gibt es am Gerät', () => {
	for (const d of DEVICES) {
		const f = briskHintField(d.key);
		if (f) assert.ok(d.fields.includes(f), `${d.key}: ${f}`);
	}
	assert.equal(briskHintField('stepper'), null);
	assert.deepEqual(Object.keys(BRISK_MEASURE).filter((k) => k !== 'laufband').sort(), DEVICES.map((d) => d.key).filter((k) => k !== 'stepper').sort());
});

test('briskValue und briskWhy: Wert mit geschütztem Leerzeichen, Info-Blatt nennt höchstens 3 Teile und die Grundlage', () => {
	assert.equal(briskValue({ device: 'laufband_laufen', role: 'main', minutes: 15, speed_kmh: 9 }), '9\u00a0km/h');
	assert.equal(briskValue({ device: 'laufband_gehen', role: 'main', minutes: 15, speed_kmh: 5, incline_pct: 8 }), '8\u00a0% Steigung');
	assert.equal(briskValue({ device: 'rad', role: 'main', minutes: 15, watts: 120 }), '120\u00a0W');
	assert.equal(briskValue({ device: 'crosstrainer', role: 'main', minutes: 15, spm: 155 }), '155\u00a0Schritte/min');
	assert.equal(briskValue({ device: 'rad', role: 'main', minutes: 15, watts: 60 }), '');
	const part = { label: 'Laufband laufen', minutes: 15, value: '9\u00a0km/h', from: BRISK_FROM.laufband_laufen };
	const w = briskWhy({ parts: [part, part, part, part], acts: [{ label: 'Wandern', minutes: 60 }] });
	assert.equal(w.title, 'Zügig zählt doppelt');
	assert.equal(w.data.lines[0], 'Laufband laufen, 15\u00a0min mit 9\u00a0km/h. Zügig ab 6,4\u00a0km/h.');
	assert.equal(w.data.lines.filter((l) => l.startsWith('Laufband')).length, 3);
	assert.ok(w.data.lines.includes('Wandern, 60\u00a0min „anstrengend“.'));
	assert.deepEqual(w.sources, [6, 'G']);
});

test('briskHint: Wort je Gerät, Laufband gehen nennt beide Werte, Stepper nichts', () => {
	assert.equal(briskHint('laufband_laufen'), 'Mit Tempo kann das doppelt zählen.');
	assert.equal(briskHint('laufband_gehen'), 'Mit Tempo oder Steigung kann das doppelt zählen.');
	assert.equal(briskHint('rad'), 'Mit Watt kann das doppelt zählen.');
	assert.equal(briskHint('crosstrainer'), 'Mit Schritten/min kann das doppelt zählen.');
	assert.equal(briskHint('stepper'), '');
});
