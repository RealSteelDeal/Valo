import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { workoutPayload, writeSession, enableHealth, healthEnabled, latestWeight, weightDiffers, averagePulse, pulseNeedsConsent } from '../../src/lib/health.js';

let calls;
function fake({ canWrite = true, available = true } = {}) {
	calls = [];
	globalThis.__tlHealth = {
		isAvailable: async () => ({ available }),
		requestAuthorization: async () => ({ ok: true, canWrite }),
		saveWorkout: async (p) => { calls.push(p); return { saved: true }; },
		latestWeight: async () => ({ kg: 84.63, date: Date.parse('2026-11-28T07:00:00Z') })
	};
}
beforeEach(() => { localStorage.clear(); delete globalThis.__tlHealth; });

const profile = { sex: 'm', birth_year: 1986, weight_kg: 90 };
const entry = {
	client_id: 'c1',
	session: { kind: 'kraft', started: '2026-12-01T15:00:00.000Z', ended: '2026-12-01T16:04:00.000Z', duration_min: 64, hr_series: { step: 5, bpm: [100, null, 120] } },
	cardio: [{ phase: 'aufwaermen', device: 'rad', minutes: 10 }, { phase: 'ausdauer', device: 'rad', minutes: 28 }]
};

test('Workout: Art, Zeiten, geschätzte aktive kcal, Pulsreihe ab Start', () => {
	const p = workoutPayload(entry, profile);
	assert.equal(p.kind, 'kraft');
	assert.equal(p.start, Date.parse('2026-12-01T15:00:00.000Z'));
	assert.equal(p.end, Date.parse('2026-12-01T16:04:00.000Z'));
	assert.ok(p.kcal > 200 && p.kcal < 800, `kcal ${p.kcal}`);
	assert.deepEqual([p.hrStart, p.hrStep, p.hr], [p.start, 5, [100, null, 120]]);
	const noProfile = workoutPayload({ ...entry, session: { ...entry.session, hr_series: null, ended: undefined } }, {});
	assert.equal(noProfile.kcal, 0);
	assert.deepEqual(noProfile.hr, []);
	assert.equal(noProfile.end - noProfile.start, 64 * 60000);
});

test('Schreiben nur nach Verbinden und je Einheit nur einmal', async () => {
	fake();
	assert.equal(await writeSession(entry, profile), false);
	await enableHealth();
	assert.equal(healthEnabled(), true);
	assert.equal(await writeSession(entry, profile), true);
	assert.equal(await writeSession(entry, profile), false);
	assert.equal(calls.length, 1);
	assert.equal(calls[0].id, 'c1');
});

test('Apple Health: Workout ohne Trainingsprofil oder Tipps, health.js liest coach/tips nicht', async () => {
	fake();
	await enableHealth();
	localStorage.setItem('tl-coach', JSON.stringify({ value: { v: 1, equipment: 'zuhause', gear: ['kettlebell'], restrictions: [{ area: 'schulter', note: 'Notiz-Probe' }], medical_clearance: 'ja', prefs: { floor: true, impact: true } }, dirty: false }));
	await writeSession({ ...entry, client_id: 'c9' }, profile);
	const sent = JSON.stringify(calls.at(-1));
	for (const k of ['coach', 'restrictions', 'Notiz-Probe', 'medical_clearance', 'tips', 'experience', 'zuhause', 'kettlebell', 'gear', 'floor', 'impact', 'bmi', 'BMI']) assert.ok(!sent.includes(k), k);
	const { readFileSync } = await import('node:fs');
	const src = readFileSync(new URL('../../src/lib/health.js', import.meta.url), 'utf8');
	assert.ok(!/coach|tips/.test(src));
	assert.ok(!/ease\.js|\bbmi\b|easeOf/i.test(src), 'E6: kein BMI, keine Umsortierung');
});

test('Apple Health: Workout ohne plan_trace (Tausch, Weglassen, Zeitbudget bleiben App-intern)', async () => {
	fake();
	await enableHealth();
	const trace = { v: 1, rv: '2026-11-30 10:00:00.000Z', budget: { minutes: 45, from: 61, to: 45 }, skip: ['prep'], swaps: [{ item: 'kraft-bp-0', from: 'bp', to: 'gs' }] };
	await writeSession({ ...entry, client_id: 'c10', session: { ...entry.session, plan_trace: trace } }, profile);
	const sent = JSON.stringify(calls.at(-1));
	for (const k of ['plan_trace', 'swaps', 'skip', 'budget', 'kraft-bp-0', '2026-11-30 10:00']) assert.ok(!sent.includes(k), k);
	const { readFileSync } = await import('node:fs');
	assert.ok(!/plan_trace|plantrace/.test(readFileSync(new URL('../../src/lib/health.js', import.meta.url), 'utf8')));
});

test('Verbinden scheitert ohne Schreibrecht oder ohne Health', async () => {
	fake({ canWrite: false });
	await assert.rejects(enableHealth(), /Kein Schreibzugriff/);
	fake({ available: false });
	await assert.rejects(enableHealth(), /nicht verfügbar/);
	assert.equal(healthEnabled(), false);
});

test('Gewicht aus Health: gerundet, Vorschlag nur bei Abweichung', async () => {
	fake();
	assert.equal(await latestWeight(), null);
	await enableHealth();
	const w = await latestWeight();
	assert.equal(w.kg, 84.6);
	assert.equal(weightDiffers(84.6, '86'), true);
	assert.equal(weightDiffers(84.6, '84,6'), false);
	assert.equal(weightDiffers(84.6, ''), true);
});

test('Apple Health: Workouts nur aus Einheiten, nie aus Aktivitäten außerhalb (A5)', async () => {
	fake();
	await enableHealth();
	localStorage.setItem('tl-activity-outbox', JSON.stringify([{ client_id: 'a1', started: '2026-12-01T08:00:00.000Z', duration_min: 45, type: 'rad', intensity: 'mittel', km: 14, note: 'Notiz-Probe' }]));
	await writeSession({ ...entry, client_id: 'c11' }, profile);
	assert.equal(calls.length, 1);
	const sent = JSON.stringify(calls);
	for (const k of ['Notiz-Probe', 'a1', 'intensity', 'mittel', '08:00']) assert.ok(!sent.includes(k), k);
	const { readFileSync } = await import('node:fs');
	assert.ok(!/activit/i.test(readFileSync(new URL('../../src/lib/health.js', import.meta.url), 'utf8')));
});

test('Apple Health: ohne Schlüsseldaten und verschlüsselte Felder, auch wenn das Konto sie hat (F-E5)', async () => {
	fake();
	await enableHealth();
	const { pb } = await import('../../src/lib/pb.js');
	pb.authStore.save('t', { id: 'u1', e2e_on: true, crypt: { v: 1, kid: '0011223344556677' }, enc_profile: { v: 1, kid: '0011223344556677', iv: 'aaaaaaaaaaaaaaaa', ct: 'Geheim-Probe' } });
	await writeSession({ ...entry, client_id: 'c-enc' }, profile);
	const sent = JSON.stringify(calls.at(-1));
	for (const k of ['enc_', 'crypt', 'e2e_on', 'kid', 'Geheim-Probe']) assert.ok(!sent.includes(k), k);
	pb.authStore.clear();
	const { readFileSync } = await import('node:fs');
	assert.ok(!/\benc_|\bcrypt\b|e2e_on|vault/i.test(readFileSync(new URL('../../src/lib/health.js', import.meta.url), 'utf8')));
});

test('Ø Puls aus Health: Mittel der Minuten, zu wenige Werte sind kein Durchschnitt, getrennt wird nichts gelesen', async () => {
	fake();
	const asked = [];
	let minutes = [{ minute: 3, bpm: 120 }, { minute: 20, bpm: 131 }, { minute: 44, bpm: 140 }];
	Object.assign(globalThis.__tlHealth, { pulseAccess: async () => ({ ask: true }), pulseByMinute: async (q) => { asked.push(q); return { minutes }; } });
	const min = 60000;
	assert.equal(await averagePulse(0, 45 * min), null, 'nicht verbunden');
	assert.equal(asked.length, 0);
	await enableHealth();
	assert.equal(await pulseNeedsConsent(), true);
	assert.equal(await averagePulse(0, 45 * min), 130);
	assert.deepEqual(asked, [{ start: 0, end: 45 * min }]);
	assert.equal(await averagePulse(0, 60 * min), null, 'letzte Viertelstunde ohne Wert');
	minutes = [0, 1, 2, 3, 4].map((minute) => ({ minute, bpm: 150 }));
	assert.equal(await averagePulse(0, 60 * min), null, 'fünf Werte, aber nur vom Anfang');
	minutes = [{ minute: 1, bpm: 0 }, { minute: 2, bpm: 250 }, { minute: 9, bpm: 130 }];
	assert.equal(await averagePulse(0, 15 * min), 130, 'unplausible Werte zählen nicht');
	minutes = [];
	assert.equal(await averagePulse(0, 10 * min), null);
	assert.equal(await averagePulse(10 * min, 10 * min), null);
});
