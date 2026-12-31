import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proteinRange, activeKcalPerDay, energyRef, windowStart, PROTEIN_G_PER_KG } from '../../src/lib/nutrition.js';

const NOW = new Date('2026-12-08T18:00:00');
const profile = { sex: 'm', birth_year: 1980, weight_kg: 80, height_cm: 180 };
const ent = (daysAgo, extra = {}) => ({ started: new Date(NOW.getTime() - daysAgo * 86400000).toISOString(), kind: 'kraft', duration: 60, cardio: [], ...extra });

test('Eiweiß: 1,4–2,0 g/kg auf 5 g, BMI ab 30 nur je kg, unter 18 bzw. ohne Gewicht nichts', () => {
	assert.deepEqual(PROTEIN_G_PER_KG, [1.4, 2.0]);
	assert.deepEqual(proteinRange(80, { bmi: 24.7, age: 46 }), { low: 110, high: 160 });
	assert.deepEqual(proteinRange(82.4), { low: 115, high: 165 });
	assert.deepEqual(proteinRange(110, { bmi: 30 }), { perKg: true, low: 1.4, high: 2.0 });
	assert.deepEqual(proteinRange(100, { bmi: 29.9 }), { low: 140, high: 200 });
	assert.equal(proteinRange(70, { age: 17 }), null);
	assert.equal(proteinRange(null), null);
});

test('aktive kcal: 7 Kalendertage inkl. heute, Aktivitäten zählen, ohne Profil bzw. ohne Einheiten null', () => {
	assert.equal(windowStart(NOW).toDateString(), new Date('2026-12-02T00:00:00').toDateString());
	const a = activeKcalPerDay([ent(1), ent(6)], [], profile, NOW);
	assert.ok(a && a.low > 0 && a.high >= a.low);
	assert.equal(a.low % 10, 0);
	// Einheit vor 7 Tagen (letzte Woche, vor Mitternacht des Fensters) zählt nicht
	const old = new Date('2026-12-01T20:00:00').toISOString();
	assert.equal(activeKcalPerDay([{ ...ent(0), started: old }], [], profile, NOW), null);
	const withAct = activeKcalPerDay([ent(1)], [{ started: ent(2).started, type: 'rad', intensity: 'mittel', duration: 60 }], profile, NOW);
	assert.ok(withAct.high > activeKcalPerDay([ent(1)], [], profile, NOW).high);
	assert.equal(activeKcalPerDay([], [], profile, NOW), null);
	assert.equal(activeKcalPerDay([ent(1)], [], { weight_kg: 80 }, NOW), null);
});

test('energyRef: Gewicht aus body_log vor Profil, fehlendes Profil, unter 18 ausgeblendet', () => {
	const r = energyRef({ profile, log: [{ date: '2026-12-07', kg: 90 }, { date: '2026-12-08', waist: 90 }], entries: [ent(1)], now: NOW });
	assert.equal(r.weight, 90);
	assert.equal(r.protein.low, 125);
	assert.ok(r.need.low < r.need.high);
	assert.ok(r.active);
	const miss = energyRef({ profile: { weight_kg: 80 }, now: NOW });
	assert.equal(miss.missingProfile.startsWith('Für kcal fehl'), true);
	assert.equal(miss.need, null);
	assert.deepEqual(miss.protein, { low: 110, high: 160 });
	assert.equal(energyRef({ profile: { ...profile, birth_year: 2010 }, now: NOW }).hidden, true);
	assert.equal(energyRef({ profile: { ...profile, weight_kg: 120 }, now: NOW }).protein.perKg, true);
});

test('Datenschutz: nutrition.js nie in Mitteilungen, CSV, Health', async () => {
	const { readFileSync } = await import('node:fs');
	for (const f of ['push.js', 'localNotify.js', 'health.js', 'stats.js']) {
		assert.ok(!readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8').includes('nutrition'), f);
	}
});
