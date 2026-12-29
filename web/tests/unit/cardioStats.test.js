import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	cardioParts, deviceTabs, inPeriod, periodLabel, periodUseful, metricsFor, mainMetric, cardioSeries, cardioTotals, cardioBests, findCardioRecords, partsOf,
	pulseTrend, pulseTrendText, lastCardioValues, devicesWithoutValues, metricText, metricTitle, metricLabel, fmtPace, METRICS
} from '../../src/lib/cardioStats.js';
import { recordCompare } from '../../src/lib/summary.js';

const NB = ' ';
const day = (d) => `2026-11-${String(d).padStart(2, '0')}T17:00:00Z`;
const e = (d, cardio, extra = {}) => ({ id: `s${d}`, started: day(d), cardio, ...extra });
const cross = (extra) => ({ role: 'main', device: 'crosstrainer', minutes: 30, ...extra });
const entries = [
	e(2, [{ role: 'warm', device: 'rad', minutes: 10, watts: 80 }, cross({ level: 6, avg_hr: 140 })]),
	e(9, [{ role: 'warm', device: 'rad', minutes: 10, watts: 90, rpm: 80, distance_km: 3 }, cross({ level: 8, spm: 150, steps: 4500, distance_km: 5, avg_hr: 142 })]),
	e(16, [cross({ level: 8, spm: 152, steps: 4560, distance_km: 5.2, avg_hr: 136 })]),
	e(23, [{ role: 'main', device: 'laufen', minutes: 30, distance_km: 5 }, { role: 'main', device: '', minutes: 5 }, { role: 'main', device: 'rad', minutes: 0, watts: 300 }], { pending: true })
];
const parts = cardioParts(entries);

test('Teile: je Cardio-Teil mit Gerät und Minuten, chronologisch, wartende markiert', () => {
	assert.equal(parts.length, 6);
	assert.deepEqual(parts.map((p) => p.device), ['rad', 'crosstrainer', 'rad', 'crosstrainer', 'crosstrainer', 'laufen']);
	assert.equal(parts.at(-1).pending, true);
	assert.deepEqual(cardioParts([{ started: 'kaputt', cardio: [cross({})] }]), []);
});

test('Geräte: meist genutzt zuerst, bei Gleichstand zuletzt genutzt', () => {
	assert.deepEqual(deviceTabs(parts).map((t) => [t.key, t.label, t.count]), [['crosstrainer', 'Crosstrainer', 3], ['rad', 'Rad', 2], ['laufen', 'Laufen (draußen)', 1]]);
	const tie = cardioParts([e(1, [cross({})]), e(2, [{ device: 'rad', minutes: 20 }])]);
	assert.deepEqual(deviceTabs(tie).map((t) => t.key), ['rad', 'crosstrainer']);
});

test('Zeitraum: Tage zurück ab heute, leer = alles', () => {
	const now = new Date('2026-11-24T12:00:00Z');
	assert.equal(inPeriod(parts, '', now).length, 6);
	assert.deepEqual(inPeriod(parts, '10', now).map((p) => p.device), ['crosstrainer', 'laufen']);
	assert.deepEqual(['30', '90', '365', ''].map(periodLabel), ['In 30 Tagen', 'In 90 Tagen', 'In 1 Jahr', 'Insgesamt']);
	// Umschalter erst, wenn etwas älter als 30 Tage ist
	assert.equal(periodUseful(parts, now), false);
	assert.equal(periodUseful(parts, new Date('2026-12-04T12:00:00Z')), true);
	assert.equal(periodUseful([], now), false);
});

test('Hauptwert je Gerät: Rad Watt, Crosstrainer Schritte/min vor Stufe, draußen min/km aus Distanz', () => {
	assert.equal(mainMetric('rad', parts), 'watts');
	assert.equal(mainMetric('crosstrainer', parts), 'spm');
	assert.equal(mainMetric('crosstrainer', parts.slice(0, 2)), 'level');
	assert.equal(mainMetric('laufen', parts), 'pace');
	// 18. 12. 2026: Rad ohne Watt, nur mit den sichtbaren Werten Stufe und U/min
	assert.equal(mainMetric('rad', [{ device: 'rad', level: 6, rpm: 80, minutes: 20 }]), 'level');
	assert.equal(mainMetric('rudern', [{ device: 'rudern', level: 5, spm: 24, minutes: 20 }]), 'level');
	assert.equal(mainMetric('stepper', parts), null);
	assert.deepEqual(metricsFor('crosstrainer', parts), ['spm', 'level', 'dist10', 'distance', 'steps', 'minutes', 'hr']);
	assert.deepEqual(metricsFor('rad', parts), ['watts', 'rpm', 'dist10', 'distance', 'minutes']);
	// Tempo draußen aus Distanz und Dauer: 5 km in 30 min = 6:00 min/km
	const run = cardioSeries(parts, 'laufen', 'pace');
	assert.equal(run.length, 1);
	assert.equal(metricText('pace', run[0].value), `6:00${NB}min/km`);
	assert.equal(fmtPace(5.5), '5:30');
	assert.equal(run[0].pending, true);
});

test('Verlauf und Summen: Punkte je Teil mit Wert, Distanz je 10 min', () => {
	assert.deepEqual(cardioSeries(parts, 'crosstrainer', 'spm').map((p) => p.value), [150, 152]);
	assert.deepEqual(cardioSeries(parts, 'crosstrainer', 'dist10').map((p) => Math.round(p.value * 100) / 100), [1.67, 1.73]);
	assert.deepEqual(cardioTotals(parts, 'crosstrainer'), { count: 3, minutes: 90, distance: 10.2 });
	assert.equal(metricText('level', 8), `Stufe${NB}8`);
	assert.equal(metricText('watts', 130), `130${NB}W`);
	assert.match(metricText('steps', 4560), /^4\D560\u00a0Schritte$/);
});

test('Bestwerte je Gerät: Tempo-Werte erst ab 10 min, Summen immer, bei Gleichstand der frühere Tag', () => {
	const best = Object.fromEntries(cardioBests(parts, 'crosstrainer').map((b) => [b.key, b]));
	assert.deepEqual(Object.keys(best), ['spm', 'level', 'distance', 'steps', 'minutes']);
	assert.equal(best.spm.value, 152);
	assert.equal(best.level.value, 8);
	assert.equal(best.level.date.toISOString(), new Date(day(9)).toISOString());
	assert.equal(best.distance.text, `5,2${NB}km`);
	// 5 min mit 300 W zählen nicht als Watt-Bestwert
	const short = cardioParts([e(1, [{ device: 'rad', minutes: 20, watts: 100 }]), e(2, [{ device: 'rad', minutes: 5, watts: 300 }])]);
	assert.equal(cardioBests(short, 'rad').find((b) => b.key === 'watts').value, 100);
	// draußen: weniger min/km ist besser
	const runs = cardioParts([e(1, [{ device: 'laufen', minutes: 30, distance_km: 5 }]), e(2, [{ device: 'laufen', minutes: 28, distance_km: 5 }])]);
	assert.equal(metricText('pace', cardioBests(runs, 'laufen').find((b) => b.key === 'pace').value), `5:36${NB}min/km`);
});

test('Neue Bestwerte beim Speichern: nur gegen einen früheren Wert, nie „zum ersten Mal“', () => {
	const before = cardioParts(entries.slice(0, 2));
	const fresh = partsOf([cross({ level: 8, spm: 152, steps: 4560, distance_km: 5.2 })], day(16));
	const recs = findCardioRecords(fresh, before);
	assert.deepEqual(recs.map((r) => r.key), ['cardio:crosstrainer:spm', 'cardio:crosstrainer:distance', 'cardio:crosstrainer:steps']);
	assert.deepEqual([recs[0].type, recs[0].name, recs[0].value, recs[0].prev], ['cardio', 'Crosstrainer', 152, 150]);
	assert.equal(recordCompare(recs[0], new Date(day(16))), `152${NB}Schritte/min – vorher 150${NB}Schritte/min (9.11.)`);
	// erstes Mal mit Werten bzw. neues Gerät: kein Bestwert
	assert.deepEqual(findCardioRecords(partsOf([{ device: 'rudern', minutes: 20, watts: 120 }], day(16)), before), []);
	assert.deepEqual(findCardioRecords(partsOf([cross({ level: 8, spm: 150 })], day(16)), before), []);
	assert.deepEqual(findCardioRecords([], before), []);
});

test('Puls bei gleicher Leistung: jüngster Teil gegen den frühesten mit gleichem Hauptwert (±5 %)', () => {
	const t = pulseTrend(parts, 'crosstrainer');
	assert.deepEqual([t.key, t.from, t.to, t.diff], ['spm', 142, 136, -6]);
	assert.equal(pulseTrendText(t, (d) => d.toISOString().slice(8, 10)), `Bei 152${NB}Schritte/min: Ø${NB}Puls 142 am 09, zuletzt 136 (6 Schläge weniger).`);
	assert.equal(pulseTrend(parts, 'rad'), null, 'ohne Puls');
	assert.equal(pulseTrendText(null), '');
	const far = cardioParts([e(1, [cross({ spm: 120, avg_hr: 130 })]), e(2, [cross({ spm: 150, avg_hr: 140 })])]);
	assert.equal(pulseTrend(far, 'crosstrainer'), null, 'andere Leistung');
});

test('„Zuletzt“ und Tipp: jüngster Teil mit Werten; Geräte mit 3 Teilen ohne Werte in 28 Tagen', () => {
	assert.equal(lastCardioValues(parts, 'crosstrainer').spm, 152);
	assert.equal(lastCardioValues(parts, 'rad').watts, 90);
	assert.equal(lastCardioValues([{ device: 'rad', level: 6 }, { device: 'rad', kcal: 300 }], 'rad').level, 6, 'nur Summen: älterer Teil mit Stufe gilt');
	assert.equal(lastCardioValues(parts, 'rudern'), null);
	const now = new Date('2026-11-28T12:00:00Z');
	const bare = cardioParts([e(20, [cross({})]), e(24, [cross({})]), e(27, [cross({ avg_hr: 140 })])]);
	assert.deepEqual(devicesWithoutValues(bare, { now }), ['crosstrainer']);
	assert.deepEqual(devicesWithoutValues(bare.slice(1), { now }), []);
	assert.deepEqual(devicesWithoutValues(parts, { now }), []);
	assert.deepEqual(devicesWithoutValues(bare, { now: new Date('2027-02-01T12:00:00Z') }), []);
});

test('Datenschutz: Cardio-Werte nie in Mitteilungen, Push oder Apple Health', () => {
	for (const f of ['push.js', 'localNotify.js', 'health.js']) {
		// Ausnahme (15. 12. 2026): Der Wochenrückblick lädt Tempo, Steigung, Watt und Schritte/min nur, um zügige Minuten
		// doppelt zu zählen (brisk.js); im Text stehen weiter nur Minuten (localNotify.test.js).
		const src = readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8').replace("fields: 'session,phase,role,device,minutes,speed_kmh,incline_pct,watts,spm'", '');
		assert.ok(!/cardioStats|\bspm\b|\brpm\b|\bsteps\b|\blevel\b/.test(src), f);
	}
	assert.ok(Object.values(METRICS).every((m) => m.label && m.title));
});

test('Aufwärmen und Cool-down zählen nicht zu Dauer-Bestwerten (L-E19)', () => {
	const d = new Date('2026-12-01');
	const parts = [{ device: 'crosstrainer', role: 'warm', minutes: 25, date: d }, { device: 'crosstrainer', role: 'main', minutes: 20, date: d }];
	const best = cardioBests(parts, 'crosstrainer').find((b) => b.key === 'minutes');
	assert.equal(best.value, 20);
});

test('Rudergerät: „Widerstand“ statt „Stufe“ in Wert, Titel und Bestwert (wie am Feld)', () => {
	assert.equal(metricText('level', 5, 'rudern'), `Widerstand${NB}5`);
	assert.equal(metricText('level', 5, 'rad'), `Stufe${NB}5`);
	assert.match(metricTitle('level', 'rudern'), /Widerstand/);
	assert.doesNotMatch(metricTitle('level', 'crosstrainer'), /Widerstand/);
	assert.equal(metricLabel('level', 'rudern'), 'Widerstand');
	assert.equal(metricLabel('watts', 'rudern'), METRICS.watts.label);
	const row = (d, level) => e(d, [{ role: 'main', device: 'rudern', minutes: 20, level }]);
	const own = cardioParts([row(1, 4)]);
	assert.equal(cardioBests(own, 'rudern').find((b) => b.key === 'level').text, `Widerstand${NB}4`);
	const [rec] = findCardioRecords(partsOf([{ role: 'main', device: 'rudern', minutes: 20, level: 6 }], day(16)), own);
	assert.match(recordCompare(rec, new Date(day(16))), /^Widerstand\u00a06 – vorher Widerstand\u00a04/);
	// Zusammenfassungen älterer Stände tragen kein Gerät
	assert.match(recordCompare({ ...rec, device: undefined }, new Date(day(16))), /^Stufe\u00a06/);
});
