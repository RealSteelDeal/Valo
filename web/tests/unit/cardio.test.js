import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardioDetails, activityLabel, activityFields, cardFields, detailLabel, detailsText, lastSuggestion, applySuggestion, presetFields, DETAIL_FIELDS } from '../../src/lib/cardio.js';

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
	assert.deepEqual(activityFields('crosstrainer'), ['level', 'incline_pct', 'watts', 'spm', 'steps', 'distance_km']);
});

test('Cardio draußen: Gehen und Laufen mit Tempo, ohne Steigung und Watt', () => {
	assert.equal(activityLabel('gehen'), 'Gehen (draußen)');
	assert.equal(activityLabel('laufen'), 'Laufen (draußen)');
	assert.deepEqual(activityFields('gehen'), ['speed_kmh', 'distance_km']);
	assert.deepEqual(activityFields('laufen'), ['speed_kmh', 'distance_km']);
	assert.deepEqual(cardioDetails('gehen', { speed_kmh: '5,5', incline_pct: '3', watts: '100' }), { speed_kmh: 5.5 });
	assert.deepEqual(cardioDetails('laufen', { speed_kmh: '10', avg_hr: '150' }), { speed_kmh: 10, avg_hr: 150 });
});

test('Cardio-Werte (9. 12. 2026): Felder je Gerät, Grenzen, Schritte mit Tausenderpunkt', () => {
	assert.deepEqual(activityFields('rad'), ['watts', 'rpm', 'distance_km']);
	assert.deepEqual(activityFields('stepper'), ['distance_km']);
	assert.deepEqual(cardioDetails('crosstrainer', { level: '8', incline_pct: '6', spm: '152', steps: '4.560', distance_km: '5,25', rpm: '80' }), { level: 8, incline_pct: 6, spm: 152, steps: 4560, distance_km: 5.25 });
	assert.deepEqual(cardioDetails('rad', { watts: '120', rpm: '85', distance_km: '12,345' }), { watts: 120, rpm: 85, distance_km: 12.35 });
	assert.deepEqual(cardioDetails('rad', { rpm: '300', distance_km: '0', level: '5' }), {});
	assert.deepEqual(cardioDetails('crosstrainer', { level: '41', spm: '301', steps: '100001' }), {});
	assert.equal(detailLabel('incline_pct', 'crosstrainer'), 'Steigung');
	assert.equal(detailLabel('incline_pct', 'laufband_gehen'), 'Steigung %');
	// jedes Feld der Geräte ist ein Feld der Collection
	for (const d of ['rad', 'crosstrainer', 'laufband_gehen', 'laufband_laufen', 'rudern', 'stepper', 'gehen', 'laufen']) for (const f of activityFields(d)) assert.ok(DETAIL_FIELDS.includes(f), `${d} ${f}`);
});

test('Cardio-Werte: Vorgaben der Routine bleiben Watt, km/h und Steigung (alte Clients)', () => {
	assert.deepEqual(presetFields('rad'), ['watts']);
	assert.deepEqual(presetFields('crosstrainer'), ['watts']);
	assert.deepEqual(presetFields('laufband_gehen'), ['speed_kmh', 'incline_pct']);
	assert.deepEqual(presetFields('gehen'), ['speed_kmh']);
	assert.deepEqual(presetFields('stepper'), []);
});

test('Timer-Karte: Einstellungen sofort, Ergebnisse erst nach dem Start oder mit Wert', () => {
	assert.deepEqual(cardFields('crosstrainer', {}, false), ['level', 'incline_pct', 'watts']);
	assert.deepEqual(cardFields('crosstrainer', { steps: '4000' }, false), ['level', 'incline_pct', 'watts', 'steps']);
	assert.deepEqual(cardFields('crosstrainer', {}, true), ['level', 'incline_pct', 'watts', 'spm', 'steps', 'distance_km']);
	assert.deepEqual(cardFields('rad', {}, false), ['watts']);
	assert.deepEqual(cardFields('', {}, true), []);
});

test('Vorschlag „zuletzt“: nur leere Felder, nie Schritte oder Distanz, nichts ohne „Übernehmen“', () => {
	const last = { level: 8, incline_pct: 6, spm: 150, steps: 4500, distance_km: 5.2, watts: 0 };
	const part = { device: 'crosstrainer', level: '', incline_pct: '', spm: '' };
	const sug = lastSuggestion('crosstrainer', part, last);
	assert.deepEqual(sug.values, { level: 8, incline_pct: 6, spm: 150 });
	assert.equal(sug.text, 'Stufe\u00a08 · Steigung\u00a06 · 150\u00a0Schritte/min');
	assert.deepEqual(part, { device: 'crosstrainer', level: '', incline_pct: '', spm: '' }, 'Vorschlag ändert nichts');
	// nur die Felder der Karte (vor dem Start ohne Schritte/min)
	assert.deepEqual(lastSuggestion('crosstrainer', part, last, ['level', 'incline_pct', 'watts']).values, { level: 8, incline_pct: 6 });
	// schon Eingetragenes bleibt
	const own = { device: 'crosstrainer', level: '9', incline_pct: '' };
	applySuggestion(own, lastSuggestion('crosstrainer', own, last));
	assert.deepEqual([own.level, own.incline_pct, own.spm], ['9', '6', '150']);
	assert.equal(lastSuggestion('crosstrainer', own, last), null);
	assert.equal(lastSuggestion('crosstrainer', {}, null), null);
	assert.equal(lastSuggestion('', {}, last), null);
	assert.equal(detailsText('laufband_gehen', { speed_kmh: 5.5, incline_pct: 8, distance_km: 2.75 }), '5,5\u00a0km/h · 8\u00a0% Steigung · 2,75\u00a0km');
	assert.match(detailsText('crosstrainer', { steps: 4560 }), /^4\D560\u00a0Schritte$/);
});
