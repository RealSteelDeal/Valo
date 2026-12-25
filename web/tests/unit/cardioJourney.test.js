import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardioParts, cardioBests, cardioTotals, cardioSeries } from '../../src/lib/cardioStats.js';
import { cardioJourney, weightAt, trainedWeeks, roundMetric, journeyWhy, goalWhy, changeText, GOAL_WEEKS } from '../../src/lib/cardioJourney.js';

const now = new Date(2026, 11, 9, 12);
const day = (n) => new Date(now.getTime() - n * 86400000).toISOString();
const part = (device, more = {}) => ({ phase: 'ausdauer', role: 'main', device, minutes: 20, ...more });
const parts = (list) => cardioParts(list.map(([n, c], i) => ({ id: `s${i}`, started: day(n), cardio: [c] })));
const fmt = (d) => `${d.getDate()}.${d.getMonth() + 1}.`;

test('Start zurückgerechnet: 1 % je Trainingswoche vor dem ersten Wert, als geschätzt markiert', () => {
	// 8 Wochen mit je einem Teil ohne Wert, dann der erste Wert
	const p = parts([...[56, 49, 42, 35, 28, 21, 14, 7].map((n) => [n, part('rad')]), [0, part('rad', { watts: 130 })]]);
	const j = cardioJourney(p, 'rad', { now });
	const r = j.rows[0];
	assert.equal(r.key, 'watts');
	assert.equal(r.start.estimated, true);
	assert.equal(r.start.value, 120); // 130 × 0,92 = 119,6 → auf 5 gerundet
	assert.equal(r.why.weeks, 8);
	assert.equal(r.today.value, 130);
	assert.equal(j.estimated, true);
	assert.equal(changeText(r), '+8 %');
	assert.match(journeyWhy(r, fmt).join(' '), /8 Trainingswochen.*Annahme, keine Messung/);
});

test('höchstens 20 %, Wochen ohne Training zählen nicht', () => {
	const many = parts([...Array.from({ length: 30 }, (_, i) => [210 - i * 7, part('rad')]), [0, part('rad', { watts: 200 })]]);
	assert.equal(cardioJourney(many, 'rad', { now }).rows[0].start.value, 160);
	const gaps = parts([[70, part('rad')], [7, part('rad')], [0, part('rad', { watts: 200 })]]);
	assert.equal(cardioJourney(gaps, 'rad', { now }).rows[0].why.weeks, 2);
});

test('Gewicht nur bei Geräten, an denen es getragen wird', () => {
	const body = [{ date: day(28).slice(0, 10), kg: 100 }, { date: day(0).slice(0, 10), kg: 95 }];
	const lauf = parts([[28, part('laufband_gehen')], [14, part('laufband_gehen')], [0, part('laufband_gehen', { speed_kmh: 6 })]]);
	const r = cardioJourney(lauf, 'laufband_gehen', { body, now }).rows[0];
	// 6 × 0,98 (2 Wochen) × 0,95 (Gewicht) = 5,586
	assert.equal(r.start.value, 5.6);
	assert.match(journeyWhy(r, fmt).join(' '), /Gewicht damals 100 kg/);
	const ohne = cardioJourney(lauf, 'laufband_gehen', { now }).rows[0];
	assert.equal(ohne.start.value, 5.9);
	assert.match(journeyWhy(ohne, fmt).join(' '), /bleibt das Gewicht unberücksichtigt/);
	const rad = parts([[28, part('rad')], [14, part('rad')], [0, part('rad', { watts: 100 })]]);
	assert.equal(cardioJourney(rad, 'rad', { body, now }).rows[0].why.weight, null);
	assert.equal(weightAt(body, new Date(now.getTime() - 100 * 86400000)), null);
});

test('echter Startwert bleibt echt; ein einzelner Wert ist kein Vergleich', () => {
	const p = parts([[30, part('rad', { watts: 100 })], [0, part('rad', { watts: 120 })]]);
	const r = cardioJourney(p, 'rad', { now }).rows[0];
	assert.equal(r.start.estimated, false);
	assert.equal(r.start.value, 100);
	assert.equal(r.why, null);
	assert.deepEqual(journeyWhy(r, fmt), []);
	const one = cardioJourney(parts([[0, part('rad', { watts: 120 })]]), 'rad', { now });
	assert.equal(one.rows[0].single, true);
	assert.equal(one.estimated, false);
	assert.equal(cardioJourney(parts([[0, part('rad')]]), 'rad', { now }), null);
	assert.equal(cardioJourney([], 'rad', { now }), null);
});

test('min/km: kleiner ist besser, Start langsamer', () => {
	const p = parts([[21, part('laufen')], [14, part('laufen')], [7, part('laufen')], [0, part('laufen', { speed_kmh: 10 })]]);
	const r = cardioJourney(p, 'laufen', { now }).rows[0];
	assert.equal(r.key, 'pace');
	assert.ok(r.start.value > r.today.value);
	assert.ok(r.change > 0);
	assert.ok(r.goal.value < r.today.value);
});

test('Crosstrainer: Hauptwert und Distanz je 10 min; Stufe ganzzahlig', () => {
	const p = parts([[21, part('crosstrainer')], [14, part('crosstrainer')], [0, part('crosstrainer', { level: 8, distance_km: 3 })]]);
	const j = cardioJourney(p, 'crosstrainer', { now });
	assert.deepEqual(j.rows.map((r) => r.key), ['level', 'dist10']);
	assert.equal(j.rows[0].start.value, 8); // 8 × 0,98 gerundet
	assert.equal(j.rows[0].goal.value, 9); // eine Stufe ist der kleinste Schritt
	assert.equal(roundMetric('level', 0.2), 1);
});

test('Ziel: Annahme ohne Trend, eigener Trend ab 3 Werten über 3 Wochen, halten bei fallenden Werten', () => {
	const one = cardioJourney(parts([[0, part('rad', { watts: 100 })]]), 'rad', { now }).rows[0].goal;
	assert.equal(one.basis, 'assumed');
	assert.equal(one.value, 105); // +6 % → 106 → auf 5
	assert.equal(Math.round((one.date - now) / 86400000), GOAL_WEEKS * 7);
	const up = cardioJourney(parts([[28, part('rad', { watts: 100 })], [14, part('rad', { watts: 104 })], [0, part('rad', { watts: 108 })]]), 'rad', { now }).rows[0];
	assert.equal(up.goal.basis, 'trend');
	assert.equal(up.goal.value, 125); // 2 W pro Woche × 12 = 24 von 108 → über 15 % gedeckelt: 124,2 → 125
	assert.match(goalWhy(up), /3 eingetragenen Werten/);
	const down = cardioJourney(parts([[28, part('rad', { watts: 120 })], [14, part('rad', { watts: 110 })], [0, part('rad', { watts: 100 })]]), 'rad', { now }).rows[0];
	assert.equal(down.goal.basis, 'hold');
	assert.equal(down.goal.value, 100);
});

test('Schätzwerte verfälschen nichts: Bestwerte, Summen und Verlauf bleiben nur echte Teile', () => {
	const p = parts([[14, part('rad')], [7, part('rad')], [0, part('rad', { watts: 130 })]]);
	const before = JSON.stringify([cardioBests(p, 'rad'), cardioTotals(p, 'rad'), cardioSeries(p, 'rad', 'watts')]);
	cardioJourney(p, 'rad', { now });
	assert.equal(JSON.stringify([cardioBests(p, 'rad'), cardioTotals(p, 'rad'), cardioSeries(p, 'rad', 'watts')]), before);
	assert.equal(trainedWeeks(p, p[2]), 2);
});

test('Datenschutz: rein, kein Speicher, nicht in Mitteilungen, CSV, Health oder Push', () => {
	const src = readFileSync(new URL('../../src/lib/cardioJourney.js', import.meta.url), 'utf8');
	assert.doesNotMatch(src, /localStorage|sessionStorage|userField|pb\.|fetch\(/);
	for (const f of ['push.js', 'localNotify.js', 'health.js', 'stats.js', 'service-worker.js'].map((n) => (n === 'service-worker.js' ? `../../src/${n}` : `../../src/lib/${n}`))) {
		assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), 'utf8'), /cardioJourney/);
	}
});
