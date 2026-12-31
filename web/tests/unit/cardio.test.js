import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardioDetails, activityLabel, activityFields, storedFields, editFields, splitFields, extraOpen, extraText, moreLabel, mainFields, lastWhen, detailLabel, detailsText, lastSuggestion, applySuggestion, presetFields, DETAIL_FIELDS } from '../../src/lib/cardio.js';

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
	assert.deepEqual(activityFields('crosstrainer'), ['incline_pct', 'level', 'spm', 'watts', 'distance_km']);
});

test('Cardio draußen: Gehen und Laufen mit Tempo, ohne Steigung und Watt', () => {
	assert.equal(activityLabel('gehen'), 'Gehen (draußen)');
	assert.equal(activityLabel('laufen'), 'Laufen (draußen)');
	assert.deepEqual(mainFields('gehen'), ['speed_kmh', 'distance_km']);
	assert.deepEqual(mainFields('laufen'), ['speed_kmh', 'distance_km']);
	assert.ok(!activityFields('gehen').includes('incline_pct') && !activityFields('gehen').includes('watts'));
	assert.deepEqual(cardioDetails('gehen', { speed_kmh: '5,5', incline_pct: '3', watts: '100' }), { speed_kmh: 5.5 });
	assert.deepEqual(cardioDetails('laufen', { speed_kmh: '10', avg_hr: '150' }), { speed_kmh: 10, avg_hr: 150 });
});

test('Cardio-Werte (9. 12. 2026): Felder je Gerät, Grenzen, Schritte mit Tausenderpunkt', () => {
	assert.deepEqual(activityFields('rad'), ['level', 'rpm', 'watts', 'distance_km', 'kcal']);
	assert.deepEqual(activityFields('stepper'), ['level', 'spm', 'floors', 'steps', 'kcal']);
	assert.deepEqual(cardioDetails('crosstrainer', { level: '8', incline_pct: '6', spm: '152', steps: '4.560', distance_km: '5,25', rpm: '80' }), { level: 8, incline_pct: 6, spm: 152, steps: 4560, distance_km: 5.25 });
	assert.deepEqual(cardioDetails('gehen', { steps: '4,560', kcal: '1,234', elev_m: '12,5', distance_km: '4,56' }), { steps: 4560, kcal: 1234, elev_m: 13, distance_km: 4.56 }, 'englisches Tausender-Komma nur bei ganzen Zahlen (LOG1-10)');
	assert.deepEqual(cardioDetails('gehen', { steps: '0,900' }), {}, 'führende Null: kein Tausender, unter der Grenze');
	assert.deepEqual(cardioDetails('gehen', { steps: '4,56' }), { steps: 5 }, 'kein Tausender: weiter gerundet');
	assert.deepEqual(cardioDetails('rad', { watts: '120', rpm: '85', distance_km: '12,345' }), { watts: 120, rpm: 85, distance_km: 12.35 });
	assert.deepEqual(cardioDetails('rad', { rpm: '300', distance_km: '0', level: '41', spm: '80' }), {});
	assert.deepEqual(cardioDetails('crosstrainer', { level: '41', spm: '301', steps: '100001' }), {});
	assert.equal(detailLabel('incline_pct', 'crosstrainer'), 'Steigung');
	assert.equal(detailLabel('incline_pct', 'laufband_gehen'), 'Steigung %');
	// jedes Feld der Geräte ist ein Feld der Collection
	for (const d of ['rad', 'crosstrainer', 'laufband_gehen', 'laufband_laufen', 'rudern', 'stepper', 'gehen', 'laufen']) for (const f of storedFields(d)) assert.ok(DETAIL_FIELDS.includes(f), `${d} ${f}`);
});

test('Cardio-Werte: Vorgaben der Routine bleiben Watt, km/h und Steigung (alte Clients)', () => {
	assert.deepEqual(presetFields('rad'), ['watts']);
	assert.deepEqual(presetFields('crosstrainer'), ['watts']);
	assert.deepEqual(presetFields('laufband_gehen'), ['incline_pct', 'speed_kmh']);
	assert.deepEqual(presetFields('gehen'), ['speed_kmh']);
	assert.deepEqual(presetFields('stepper'), []);
});

test('Cardio-Karte (18. 12. 2026): je Gerät zwei Hauptwerte in Konsolen-Reihenfolge, drei weitere aufklappbar', () => {
	assert.deepEqual(mainFields('laufband_gehen'), ['incline_pct', 'speed_kmh'], 'Steigung links, Tempo rechts');
	assert.deepEqual(mainFields('crosstrainer'), ['incline_pct', 'level']);
	assert.deepEqual(mainFields('rad'), ['level', 'rpm']);
	assert.deepEqual(mainFields('rudern'), ['level', 'spm']);
	for (const d of ['rad', 'crosstrainer', 'laufband_gehen', 'laufband_laufen', 'rudern', 'stepper', 'gehen', 'laufen']) {
		assert.equal(mainFields(d).length, 2, d);
		assert.equal(activityFields(d).length, 5, d);
	}
	assert.deepEqual(splitFields('crosstrainer'), { shown: ['incline_pct', 'level'], more: ['spm', 'watts', 'distance_km'] });
	// Weitere Werte: die eigene Wahl zählt, sonst öffnet ein vorhandener Wert; zugeklappt nennt der Knopf, was dasteht
	assert.equal(extraOpen('crosstrainer', { level: '8' }), false);
	assert.equal(extraOpen('crosstrainer', { watts: '120' }), true);
	assert.equal(extraOpen('crosstrainer', { watts: '120' }, false), false);
	assert.equal(extraOpen('crosstrainer', {}, true), true);
	assert.equal(extraText('crosstrainer', { level: '8', watts: '120', distance_km: '1,8' }), '120\u00a0W · 1,8\u00a0km');
	assert.equal(extraText('crosstrainer', { level: '8' }), '');
	assert.deepEqual(splitFields('crosstrainer', true), { shown: ['incline_pct', 'level', 'spm', 'watts', 'distance_km'], more: [] });
	assert.deepEqual(splitFields('', true), { shown: [], more: [] });
	// Schritte gesamt am Crosstrainer: nicht mehr abgefragt, alte Werte bleiben erhalten und lesbar
	assert.ok(!activityFields('crosstrainer').includes('steps') && storedFields('crosstrainer').includes('steps'));
	assert.deepEqual(editFields('crosstrainer', {}), activityFields('crosstrainer'));
	assert.deepEqual(editFields('crosstrainer', { steps: '4.560' }), [...activityFields('crosstrainer'), 'steps'], 'alter Wert bleibt sichtbar');
	assert.deepEqual(cardioDetails('stepper', { floors: '42', kcal: '1.200', distance_km: '2' }), { floors: 42, kcal: 1200, distance_km: 2 });
	assert.deepEqual(cardioDetails('laufband_gehen', { elev_m: '350', kcal: '5001' }), { elev_m: 350 });
	assert.equal(detailLabel('level', 'rudern'), 'Widerstand');
	assert.equal(detailLabel('spm', 'rudern'), 'Schläge/min');
	assert.equal(detailsText('rudern', { level: 6, spm: 24 }), 'Widerstand\u00a06 · 24\u00a0Schläge/min');
});

test('Vorschlag „zuletzt“: nur leere Felder, nie Schritte oder Distanz, nichts ohne „Übernehmen“', () => {
	const last = { level: 8, incline_pct: 6, spm: 150, steps: 4500, distance_km: 5.2, watts: 0 };
	const part = { device: 'crosstrainer', level: '', incline_pct: '', spm: '' };
	const sug = lastSuggestion('crosstrainer', part, { ...last, date: '2026-12-14T17:00:00Z' });
	assert.deepEqual(sug.values, { incline_pct: 6, level: 8, spm: 150 });
	assert.equal(sug.text, 'Steigung\u00a06 · Stufe\u00a08 · 150\u00a0Schritte/min');
	assert.equal(lastWhen(sug.date), 'Letztes Mal, 14.12.');
	assert.equal(lastWhen(null), 'Letztes Mal');
	assert.deepEqual(part, { device: 'crosstrainer', level: '', incline_pct: '', spm: '' }, 'Vorschlag ändert nichts');
	// nur die übergebenen Felder
	assert.deepEqual(lastSuggestion('crosstrainer', part, last, ['level', 'incline_pct', 'watts']).values, { level: 8, incline_pct: 6 });
	// schon Eingetragenes bleibt
	const own = { device: 'crosstrainer', level: '9', incline_pct: '' };
	applySuggestion(own, lastSuggestion('crosstrainer', own, last));
	assert.deepEqual([own.level, own.incline_pct, own.spm], ['9', '6', '150']);
	assert.equal(lastSuggestion('crosstrainer', own, last), null);
	assert.equal(lastSuggestion('crosstrainer', {}, null), null);
	assert.equal(lastSuggestion('', {}, last), null);
	assert.equal(detailsText('laufband_gehen', { speed_kmh: 5.5, incline_pct: 8, distance_km: 2.75 }), '8\u00a0% Steigung · 5,5\u00a0km/h · 2,75\u00a0km');
	assert.match(detailsText('crosstrainer', { steps: 4560 }), /^4\D560\u00a0Schritte$/);
});

test('moreLabel: gleicher Knopf auf Timer-Karte und im Abschluss', () => {
	assert.equal(moreLabel('laufband_gehen', {}, false), 'Weitere Werte (3)');
	assert.equal(moreLabel('laufband_gehen', { distance_km: '1,8' }, false), 'Weitere Werte: 1,8\u00a0km');
	assert.equal(moreLabel('laufband_gehen', {}, true), 'Weniger Werte');
});
