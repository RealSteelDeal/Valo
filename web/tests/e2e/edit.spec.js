import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, goToStep, saveSession, startRoutine } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const seed = loadSeed();
const exId = (key) => seed.exercises.find((e) => e.key === key).id;
const gk = seed.templates.find((t) => t.key === 'gk');

const preset = () => ({
	sessions: [
		{ id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-11-23T16:05:00.000Z', duration_min: 63, volume_kg: 2265, shoulder: 2, note: 'gut', client_id: 'c1' },
		{ id: 's2', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-10-30T16:00:00.000Z', duration_min: 60, volume_kg: 900, shoulder: 1, note: '', client_id: 'c2' }
	],
	set_logs: [
		{ id: 'l1', session: 's1', exercise: exId('bp'), set_no: 1, kg: 60, reps: 15 },
		{ id: 'l2', session: 's1', exercise: exId('bp'), set_no: 2, kg: 60, reps: 14 },
		{ id: 'l3', session: 's1', exercise: exId('lz'), set_no: 1, kg: 35, reps: 15 },
		{ id: 'l9', session: 's2', exercise: exId('bp'), set_no: 1, kg: 60, reps: 15 }
	],
	cardio_logs: [
		{ id: 'c1', session: 's1', phase: 'aufwaermen', device: '', minutes: 10 },
		{ id: 'c2', session: 's1', phase: 'ausdauer', device: 'rad', minutes: 28 }
	]
});

async function openEdit(page) {
	await login(page);
	await page.getByRole('link', { name: 'Alle Einheiten' }).click();
	await expect(page.getByRole('heading', { name: 'November 2026' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Oktober 2026' })).toBeVisible();
	await page.locator('a[href*="id=s1"]').click();
	await expect(page.getByRole('heading', { name: 'Einheit bearbeiten' })).toBeVisible();
}

test('Server-Einheit bearbeiten: eine Transaktion mit genau den Änderungen', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await openEdit(page);
	await expect(page.getByLabel('Datum und Uhrzeit')).toHaveValue('2026-11-23T17:05');
	await expect(page.getByRole('button', { name: 'Keine Änderungen' })).toBeDisabled();

	await page.getByLabel('Gewicht Beinpresse Satz 2').fill('62,5');
	await page.getByRole('button', { name: 'Satz 1 Latzug, enger neutraler Griff löschen' }).click();
	await page.locator('section', { has: page.getByRole('heading', { name: 'Beinpresse' }) }).getByRole('button', { name: 'Satz', exact: true }).click();
	await expect(page.getByLabel('Gewicht Beinpresse Satz 3')).toHaveValue('62,5');
	await page.getByLabel('Wiederholungen Beinpresse Satz 3').fill('12');
	await page.getByLabel('Minuten Eintrag 2').fill('30');
	await page.locator('input[type=range]').fill('4');
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();

	await expect(page).toHaveURL(/\/einheiten\/\?gespeichert/);
	await expect(page.getByRole('status')).toHaveText('Änderungen gespeichert.');
	expect(db.batches).toHaveLength(1);
	const ops = db.batches[0].map((r) => `${r.method} ${r.url.replace('/api/collections/', '')}`);
	expect(ops).toEqual(['PATCH sessions/records/s1', 'DELETE set_logs/records/l3', 'PATCH set_logs/records/l2', 'POST set_logs/records', 'PATCH cardio_logs/records/c2']);
	expect(db.batches[0][0].body).toEqual({ shoulder: 4, volume_kg: 60 * 15 + 62.5 * 14 + 62.5 * 12 });
	expect(db.batches[0][3].body).toEqual({ session: 's1', exercise: exId('bp'), set_no: 3, kg: 62.5, reps: 12, type: '', failure: false, rpe: 0 });
	expect(db.sessions[0].shoulder).toBe(4);
});

test('Ungültige Werte werden markiert und nicht gespeichert', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByLabel('Wiederholungen Beinpresse Satz 1').fill('abc');
	await expect(page.getByLabel('Wiederholungen Beinpresse Satz 1')).toHaveAttribute('aria-invalid', 'true');
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();
	await expect(page.getByRole('alert')).toHaveText('Bitte die markierten Felder prüfen.');
	expect(db.batches).toHaveLength(0);
});

test('Löschen nur nach Sicherheitsfrage, Sätze werden mitgelöscht', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByRole('button', { name: 'Einheit löschen' }).click();
	await page.getByRole('dialog', { name: 'Einheit löschen?' }).getByRole('button', { name: 'Abbrechen' }).click();
	expect(db.sessions).toHaveLength(2);
	await page.getByRole('button', { name: 'Einheit löschen' }).click();
	await page.getByRole('button', { name: 'Ja, löschen' }).click();
	await expect(page).toHaveURL(/\/einheiten\/\?geloescht/);
	await expect(page.getByRole('status')).toHaveText('Einheit gelöscht.');
	expect(db.sessions.map((s) => s.id)).toEqual(['s2']);
	expect(db.set_logs.map((s) => s.id)).toEqual(['l9']);
	await expect(page.locator('a[href*="id=s1"]')).toHaveCount(0);
});

test('Ungespeicherte Änderungen: Nachfrage beim Verlassen', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByLabel('Notiz').fill('geändert');
	const answers = [false, true];
	const seen = [];
	page.on('dialog', (d) => { seen.push(d.message()); return answers.shift() ? d.accept() : d.dismiss(); });
	await page.getByRole('link', { name: 'Zurück zur Liste' }).click();
	await expect.poll(() => seen.length).toBe(1);
	await expect(page).toHaveURL(/bearbeiten\?id=s1/);
	await expect(page.getByLabel('Notiz')).toHaveValue('geändert');
	await page.getByRole('link', { name: 'Zurück zur Liste' }).click();
	await expect(page).toHaveURL(/\/einheiten\/$/);
	expect(seen).toEqual(['Änderungen verwerfen?', 'Änderungen verwerfen?']);
});

test('Noch nicht hochgeladene Einheit: lokal bearbeiten und löschen', async ({ page }) => {
	let failWrites = true;
	const db = await mockApi(page, { failWrites: () => failWrites });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await page.locator('.it').filter({ has: page.locator('h3', { hasText: 'Beinpresse' }) }).locator('[aria-label="Satz 1"]').click();
	await endTraining(page);
	await saveSession(page);
	await expect(page.getByText('1 Einheit wartet auf Upload')).toBeVisible();

	await page.goto('/einheiten');
	await expect(page.locator('.list').getByText('noch nicht hochgeladen')).toBeVisible();
	await page.locator('a[href*="pending="]').click();
	await expect(page.getByText('· noch nicht hochgeladen')).toBeVisible();
	await page.getByLabel('Wiederholungen Beinpresse Satz 1').fill('13');
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();
	await expect(page).toHaveURL(/gespeichert/);
	const entry = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox'))[0]);
	expect(entry.sets).toEqual([{ key: 'bp', set_no: 1, kg: 60, reps: 13, type: '', failure: false, rpe: 0 }]);
	expect(entry.session.volume_kg).toBe(780);
	expect(db.sessions).toHaveLength(0);

	await page.locator('a[href*="pending="]').click();
	await page.getByRole('button', { name: 'Einheit löschen' }).click();
	await page.getByRole('button', { name: 'Ja, löschen' }).click();
	await expect(page).toHaveURL(/geloescht/);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox')))).toEqual([]);
	await expect(page.getByText('Noch keine Einheit erfasst.')).toBeVisible();
});

for (const width of [390, 360]) {
	test(`Bearbeiten: kein horizontaler Scroll und Touch-Ziele ≥ 44 px bei ${width} px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: preset() });
		await openEdit(page);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		const small = await page.evaluate(() =>
			[...document.querySelectorAll('main button, main select, main input:not([type=range]), main a, main textarea')]
				.filter((el) => el.offsetParent)
				.map((el) => { const r = el.getBoundingClientRect(); return { l: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; })
				.filter((r) => r.w < 44 || r.h < 44)
		);
		expect(small).toEqual([]);
		await page.goto('/einheiten');
		await page.locator('.list a').first().waitFor();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
	});
}
