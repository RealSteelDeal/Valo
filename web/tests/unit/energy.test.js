import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bmr, cardioMet, sessionEnergy, dailyNeed, ageOf } from '../../src/lib/energy.js';

const now = new Date(2026, 10, 29);
const adult = { sex: 'm', birth_year: 1979, weight_kg: 80 };

test('Grundumsatz nach Schofield (FAO 2004, Tabelle 5.2) mit Standardfehler', () => {
	assert.equal(ageOf(1979, now), 47);
	assert.deepEqual(bmr(adult, now), { kcal: 11.472 * 80 + 873.1, see: 167 });
	assert.deepEqual(bmr({ sex: 'f', birth_year: 2000, weight_kg: 60 }, now), { kcal: 14.818 * 60 + 486.6, see: 119 });
	assert.deepEqual(bmr({ sex: 'm', birth_year: 1960, weight_kg: 80 }, now), { kcal: 11.711 * 80 + 587.7, see: 164 });
	assert.equal(bmr({ sex: 'm', birth_year: 2012, weight_kg: 50 }, now), null); // unter 18
	assert.equal(bmr({ sex: 'm', birth_year: 1979 }, now), null);
	assert.equal(bmr(null, now), null);
});

test('MET-Zuordnung je Aktivität und Intensität (Compendium-Codes)', () => {
	const c = (x) => [cardioMet(x).met, cardioMet(x).codes[0]];
	assert.deepEqual(c({ device: 'rad', watts: 50 }), [4.0, '01214']);
	assert.deepEqual(c({ device: 'rad', watts: 110 }), [6.8, '01224']);
	assert.deepEqual(c({ device: 'rad', watts: 400 }), [16.3, '01248']);
	assert.deepEqual(c({ device: 'rudern', watts: 120 }), [7.5, '02072']);
	assert.deepEqual(c({ device: 'crosstrainer' }), [5.0, '02048']);
	assert.deepEqual(c({ device: 'stepper' }), [9.3, '02065']);
	assert.deepEqual(c({ device: 'laufband_gehen', speed_kmh: 5.0 }), [3.8, '17350']); // 3,1 mph
	assert.deepEqual(c({ device: 'laufband_gehen', speed_kmh: 5.5, incline_pct: 8 }), [7.0, '17035']);
	assert.deepEqual(c({ device: 'laufband_laufen', speed_kmh: 9.7 }), [9.3, '12050']); // 6,03 mph
	assert.deepEqual(c({ device: 'laufband_laufen', speed_kmh: 8.5 }), [8.5, '12030']); // 5,28 mph
	const free = cardioMet({ device: 'rad', phase: 'ausdauer' });
	assert.deepEqual([free.met, free.low, free.high], [5.0, 4.0, 6.0]);
	const warm = cardioMet({ device: '', phase: 'aufwaermen' });
	assert.deepEqual([warm.met, warm.low, warm.high], [4.0, 3.5, 5.0]);
});

test('Aktive kcal einer Einheit: Brutto minus eigener Grundumsatz, als Bereich', () => {
	const e = sessionEnergy({ kind: 'kraft', duration_min: 64, cardio: [
		{ phase: 'aufwaermen', device: 'rad', minutes: 10, watts: 50 },
		{ phase: 'ausdauer', device: 'rad', minutes: 28, watts: 100 }
	] }, adult, now);
	const b = 11.472 * 80 + 873.1;
	const act = (met, min) => met * 80 * min / 60 - b / 1440 * min;
	assert.deepEqual(e.parts.map((p) => [p.label, p.minutes, p.met]), [['Aufwärmen', 10, 4.0], ['Ausdauer', 28, 6.0], ['Schulter-Vorbereitung', 4, 2.8], ['Kraft', 22, 3.5]]);
	assert.equal(e.active, Math.round(act(4, 10) + act(6, 28) + act(2.8, 4) + act(3.5, 22)));
	assert.ok(e.low < e.active && e.active < e.high, `${e.low} < ${e.active} < ${e.high}`);
	assert.ok(e.gross > e.active);
});

test('Ausdauertag: Rest als leichte Aktivität; ohne Profil keine Zahl', () => {
	const e = sessionEnergy({ kind: 'ausdauer', duration_min: 59, cardio: [{ phase: 'ausdauer', device: 'laufband_gehen', minutes: 45, speed_kmh: 5.5, incline_pct: 8 }] }, adult, now);
	assert.deepEqual(e.parts.map((p) => [p.label, p.minutes]), [['Ausdauer', 45], ['Vorbereitung und Übergänge', 14]]);
	assert.equal(sessionEnergy({ kind: 'kraft', duration_min: 60, cardio: [] }, {}, now), null);
});

test('Tagesbedarf ohne Training: Grundumsatz × PAL 1,40–1,53', () => {
	const d = dailyNeed(adult, now);
	const b = 11.472 * 80 + 873.1;
	assert.deepEqual(d, { bmr: Math.round(b), see: 167, low: Math.round(b * 1.4), high: Math.round(b * 1.53) });
});

test('Rolle der Cardio-Teile: Cool-down leicht, Hauptteil ohne Zone 2 wie Hauptteil, Bezeichnungen', () => {
	const met = (c) => { const x = cardioMet({ device: '', ...c }); return [x.met, x.low, x.high]; };
	assert.deepEqual(met({ role: 'cool', phase: 'aufwaermen' }), met({ phase: 'aufwaermen' }));
	assert.deepEqual(met({ role: 'warm', phase: 'aufwaermen' }), met({ phase: 'aufwaermen' }));
	assert.deepEqual(met({ role: 'main', phase: 'aufwaermen' }), met({ phase: 'ausdauer' }));
	assert.deepEqual(met({ role: 'main', phase: 'ausdauer' }), met({ phase: 'ausdauer' }));
	const e = sessionEnergy({ kind: 'ausdauer', duration_min: 60, cardio: [
		{ phase: 'aufwaermen', role: 'warm', device: 'rad', minutes: 5 },
		{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 30 },
		{ phase: 'aufwaermen', role: 'main', device: 'rad', minutes: 10 },
		{ phase: 'aufwaermen', role: 'cool', device: 'rad', minutes: 5 }
	] }, adult, now);
	assert.deepEqual(e.parts.slice(0, 4).map((p) => p.label), ['Aufwärmen', 'Ausdauer', 'Cardio', 'Cool-down']);
});

test('Cardio draußen: Gehen nach Tempo (Gehen auf ebenem Boden), Laufen wie die Lauf-Tabelle', () => {
	const c = (x) => [cardioMet(x).met, cardioMet(x).codes[0]];
	assert.deepEqual(c({ device: 'gehen', speed_kmh: 5.0 }), [3.8, '17190']); // 3,1 mph
	assert.deepEqual(c({ device: 'gehen', speed_kmh: 6.5 }), [5.5, '17220']); // 4,0 mph
	assert.deepEqual(c({ device: 'gehen', speed_kmh: 2.0 }), [2.3, '17151']);
	const g = cardioMet({ device: 'gehen' });
	assert.deepEqual([g.met, g.low, g.high], [3.8, 3.5, 4.8]);
	assert.deepEqual(c({ device: 'laufen', speed_kmh: 9.7 }), c({ device: 'laufband_laufen', speed_kmh: 9.7 }));
	const l = cardioMet({ device: 'laufen' });
	assert.deepEqual([l.met, l.low, l.high], [7.5, 6.5, 9.3]);
	// Steigung gibt es draußen nicht: wird ignoriert
	assert.deepEqual(c({ device: 'gehen', speed_kmh: 5.0, incline_pct: 8 }), [3.8, '17190']);
});
