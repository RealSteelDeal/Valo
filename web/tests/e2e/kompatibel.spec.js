import { test, expect } from '@playwright/test';
import { mockApi, login, endTraining, goToStep, saveSession, presetRoutines, startRoutine } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';

// Daten älterer App-Stände: laufende Einheit ohne Plan-Kopie, Outbox-Einträge ohne title/tplId/plan_trace.
const seed = loadSeed();
const exId = (key) => seed.exercises.find((e) => e.key === key).id;
const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });
const part = (device, minutes) => ({ device, minutes: String(minutes), speed_kmh: '', incline_pct: '', watts: '', avg_hr: '' });

test('Laufende Einheit im alten Format (Phase, ohne Plan) läuft weiter und speichert dieselben Cardio-Einträge', async ({ page }) => {
	const db = await mockApi(page);
	const errors = [];
	page.on('pageerror', (e) => errors.push(String(e)));
	await login(page);
	await page.evaluate((parts) => {
		localStorage.setItem('tl-live', JSON.stringify({
			tplKey: 'gk',
			phaseKey: 'a',
			startedAt: new Date(Date.now() - 40 * 60000).toISOString(),
			clock: { acc: 0, since: Date.now() - 40 * 60000 },
			inputs: { bp: { kg: '60', reps: '15' } },
			sets: { 'kraft-bp-0': [{ kg: 60, reps: 15 }] },
			checks: { 'prep-ar-0': true },
			timers: {},
			rest: null,
			extra: ['cardio-x-1'],
			dur: { 'cardio-x-1': 600 },
			step: 0,
			fin: { shoulder: 2, note: '', cardio: '', device: '', parts }
		}));
	}, { 'warm-warm-0': part('rad', 10), 'cardio-z2-0': part('laufband_gehen', 22), 'cardio-x-1': part('rudern', 10) });
	await page.goto('/einheit');

	await expect(page.locator('header .rn')).toHaveText('Ganzkörper · Kraft');
	await goToStep(page, 'Beinpresse');
	await expect(item(page, 'Beinpresse').locator('.set[data-set$=":0"]')).toHaveAttribute('aria-pressed', 'true');
	await expect(item(page, 'Beinpresse').locator('.sets .set[data-set]')).toHaveCount(2); // Phase a: 2 Sätze
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')).plan.blocks.map((b) => b.id))).toEqual(['warm', 'prep', 'kraft', 'cardio']);

	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.cardio_logs.length).toBe(3);
	expect(db.cardio_logs.map(({ phase, role, device, minutes }) => ({ phase, role, device, minutes }))).toEqual([
		{ phase: 'aufwaermen', role: 'warm', device: 'rad', minutes: 10 },
		{ phase: 'ausdauer', role: 'main', device: 'laufband_gehen', minutes: 22 },
		{ phase: 'ausdauer', role: 'main', device: 'rudern', minutes: 10 }
	]);
	expect(db.set_logs).toEqual([expect.objectContaining({ exercise: exId('bp'), set_no: 1, kg: 60, reps: 15 })]);
	expect(db.sessions[0]).toMatchObject({ template: seed.templates.find((t) => t.key === 'gk').id, title: 'Ganzkörper · Kraft', prep_done: ['ar'] });
	expect(db.sessions[0].plan_trace).toEqual({ v: 1 }); // Routinenstand beim Start unbekannt: ohne rv
	expect(errors).toEqual([]);
});

test('Routine auf einem zweiten Gerät geändert: die laufende Einheit bleibt bei ihrer Kopie', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await expect(item(page, 'Beinpresse').locator('.sets .set[data-set]')).toHaveCount(2);

	// zweites Gerät: Beinpresse raus, alle anderen Übungen auf 4 Sätze
	const gk = db.templates.find((t) => t.id === 'own_gk');
	const kraft = gk.blocks.find((b) => b.id === 'kraft');
	kraft.items = kraft.items.filter((it) => it.exercise !== 'bp').map((it) => ({ ...it, sets: 4 }));
	gk.updated = '2026-12-01 00:00:00.000Z';

	await page.goto('/'); // Startseite lädt den Katalog neu
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-catalog')).templates.find((t) => t.id === 'own_gk').blocks.find((b) => b.id === 'kraft').items.length)).toBe(6);
	await page.goto('/einheit');
	await goToStep(page, 'Beinpresse');
	await expect(item(page, 'Beinpresse').locator('.sets .set[data-set]')).toHaveCount(2);
	await expect(item(page, 'Latzug').locator('.sets .set[data-set]')).toHaveCount(2);
});

test('Alter Outbox-Eintrag ohne title/tplId wird hochgeladen', async ({ page }) => {
	const db = await mockApi(page, { offline: () => false });
	await login(page);
	await page.evaluate(() => {
		localStorage.setItem('tl-outbox', JSON.stringify([{
			client_id: 'alt-1',
			tplKey: 'gk',
			session: { kind: 'kraft', phase: 'a', started: '2026-11-27T17:00:00.000Z', ended: '2026-11-27T18:00:00.000Z', duration_min: 60, volume_kg: 900, shoulder: 2, note: '', prep_done: [] },
			sets: [{ key: 'bp', set_no: 1, kg: 60, reps: 15 }],
			cardio: [{ phase: 'ausdauer', device: 'rad', minutes: 22 }],
			sessionId: null, doneSets: 0, doneCardio: 0, error: ''
		}]));
	});
	await page.reload();
	await expect.poll(() => db.sessions.length).toBe(1);
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox') || '[]').length)).toBe(0);
	expect(db.sessions[0]).toMatchObject({ client_id: 'alt-1', template: seed.templates.find((t) => t.key === 'gk').id, title: 'Ganzkörper · Kraft', phase: 'a' });
	expect(db.sessions[0]).not.toHaveProperty('plan_trace'); // älterer Stand: Feld fehlt = unbekannt
	expect(db.set_logs).toEqual([expect.objectContaining({ exercise: exId('bp'), kg: 60, reps: 15, seconds: 0 })]);
	expect(db.cardio_logs).toEqual([expect.objectContaining({ phase: 'ausdauer', device: 'rad', minutes: 22 })]);
});

test('Satztypen: alter Outbox-Eintrag und alte laufende Einheit ohne type/rpe/warm/drops gehen als Arbeitssätze hoch', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await page.evaluate(() => {
		localStorage.setItem('tl-outbox', JSON.stringify([{
			client_id: 'alt-2',
			tplKey: 'gk',
			session: { kind: 'kraft', phase: '', started: '2026-11-27T17:00:00.000Z', ended: '2026-11-27T18:00:00.000Z', duration_min: 60, volume_kg: 1800, shoulder: 0, note: '', prep_done: [] },
			sets: [{ key: 'bp', set_no: 1, kg: 60, reps: 15 }, { key: 'bp', set_no: 2, kg: 60, reps: 15 }],
			cardio: [],
			sessionId: null, doneSets: 0, doneCardio: 0, error: ''
		}]));
	});
	await page.reload();
	await expect.poll(() => db.set_logs.length).toBe(2);
	expect(db.set_logs.map(({ type, rpe, failure }) => ({ type, rpe, failure }))).toEqual([{ type: '', rpe: 0, failure: false }, { type: '', rpe: 0, failure: false }]);

	// laufende Einheit eines älteren Stands: Sätze ohne rpe/failure/drops, kein s.warm
	await page.evaluate(() => {
		localStorage.setItem('tl-live', JSON.stringify({
			tplKey: 'gk',
			phaseKey: 'a',
			startedAt: new Date(Date.now() - 30 * 60000).toISOString(),
			clock: { acc: 0, since: Date.now() - 30 * 60000 },
			inputs: { bp: { kg: '62,5', reps: '14' } },
			sets: { 'kraft-bp-0': [{ kg: 62.5, reps: 14 }, { kg: 62.5, reps: 13 }] },
			checks: {}, timers: {}, rest: null, step: 0,
			fin: { shoulder: 0, note: '', cardio: '', device: '' }
		}));
	});
	await page.goto('/einheit');
	await goToStep(page, 'Beinpresse');
	await expect(item(page, 'Beinpresse').locator('.set[aria-pressed="true"]')).toHaveCount(2);
	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.set_logs.length).toBe(4);
	expect(db.set_logs.slice(2).map(({ set_no, kg, reps, type, rpe, failure }) => ({ set_no, kg, reps, type, rpe, failure }))).toEqual([
		{ set_no: 1, kg: 62.5, reps: 14, type: '', rpe: 0, failure: false },
		{ set_no: 2, kg: 62.5, reps: 13, type: '', rpe: 0, failure: false }
	]);
	expect(db.sessions[1].volume_kg).toBe(Math.round(62.5 * 27));
});

test('Laufende Einheit eines älteren Stands mit laufender Pause ohne next/step/done: Panel ohne Zusatzzeilen, Weiter beendet nur die Pause', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines({ phase: 'b' }) });
	const errors = [];
	page.on('pageerror', (e) => errors.push(String(e)));
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	// so hätte ein älterer App-Stand die Pause gespeichert: nur until/total
	await page.evaluate(() => {
		const s = JSON.parse(localStorage.getItem('tl-live'));
		s.rest = { until: Date.now() + 60000, total: 75 };
		localStorage.setItem('tl-live', JSON.stringify(s));
	});
	await page.reload();
	const rest = page.locator('.rest.show');
	await expect(rest).toBeVisible();
	await expect(rest.locator('.rnext')).toHaveCount(0);
	await expect(rest.locator('.rdone')).toHaveCount(0);
	const heading = await page.getByRole('heading', { level: 2 }).first().textContent();
	await rest.locator('.skip').click();
	await expect(page.locator('.rest.show')).toHaveCount(0);
	await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(heading);
	await expect(page.getByRole('progressbar', { name: 'Fortschritt der Einheit' })).toHaveAttribute('aria-valuetext', /, 0\/21 Sätze,/);
	expect(errors).toEqual([]);
});
