import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetNewAccount } from '../helpers/mock-api.js';

// „Nur auf diesem Gerät“ unter Einstellungen → „Daten und Datenschutz“ (30. 12. 2026)
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const box = (page) => page.locator('[data-device-data]');
const wait = (page) => page.evaluate(() => {
	const user = JSON.parse(localStorage.getItem('pocketbase_auth')).record.id;
	localStorage.setItem('tl-activity-outbox', JSON.stringify([{ client_id: '20261201080000-abcd', user, started: '2026-12-01T08:00:00.000Z', duration_min: 30, type: 'gehen', intensity: 'moderat', error: '' }]));
	localStorage.setItem('tl-load_steps', JSON.stringify({ value: { bp: 5 }, dirty: true, base: {} }));
});

test('Alles hochgeladen: eine Zeile mit dem letzten Abgleich, kein Knopf', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/einstellungen/daten');
	await expect(box(page)).toContainText('Alles hochgeladen');
	await expect(box(page)).toContainText(/Zuletzt abgeglichen: heute, \d\d:\d\d/);
	await expect(box(page).getByRole('button')).toHaveCount(0);
});

test('Wartendes steht mit Namen da, der Knopf lädt es hoch und sagt, wenn es nicht klappt', async ({ page }) => {
	let down = false;
	const db = await mockApi(page, { offline: () => down, preset: presetRoutines() });
	await login(page);
	down = true;
	await wait(page);
	await page.setViewportSize({ width: 360, height: 740 });
	await page.goto('/einstellungen/daten');
	const rows = box(page).locator('.tl-acc > *');
	await expect(rows).toHaveCount(2);
	await expect(rows.nth(0)).toContainText('1\u00a0sonstige Aktivität');
	await expect(rows.nth(1)).toContainText('Gewichtsschritte');
	await expect(rows.nth(0)).toHaveAttribute('href', /pending=20261201080000-abcd/);
	const button = box(page).getByRole('button', { name: 'Jetzt hochladen' });
	expect(await button.evaluate((el) => el.offsetHeight)).toBeGreaterThanOrEqual(44);
	expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
	await button.click();
	await expect(box(page).getByRole('alert')).toContainText('Noch nicht alles hochgeladen');
	down = false;
	await button.click();
	await expect(box(page)).toContainText('Alles hochgeladen');
	await expect(box(page).getByRole('alert')).toHaveCount(0);
	expect(db.activities.map((a) => a.client_id)).toContain('20261201080000-abcd');
});

test('Ohne Netz: kein Knopf, lädt von selbst, sobald Netz da ist', async ({ page, context }) => {
	let down = false;
	await mockApi(page, { offline: () => down, preset: presetRoutines() });
	await login(page);
	down = true;
	await wait(page);
	await page.goto('/einstellungen/daten');
	await expect(box(page).locator('.tl-acc > *')).toHaveCount(2);
	await context.setOffline(true);
	await expect(box(page)).toContainText('Lädt mit Netz von selbst.');
	await expect(box(page).getByRole('button')).toHaveCount(0);
	down = false;
	await context.setOffline(false);
	await expect(box(page)).toContainText('Alles hochgeladen');
});

test('Neues Konto ohne Verschlüsselung: Zeile führt zum Einrichten, kein Knopf', async ({ page }) => {
	await mockApi(page, { preset: presetNewAccount({ standard: true }) });
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-ex_notes', JSON.stringify({ value: { bp: 'Sitz 4' }, dirty: true, base: {} })));
	await page.goto('/einstellungen/daten');
	const row = box(page).locator('.tl-acc > *');
	await expect(row).toContainText('Notizen zu Übungen');
	await expect(row).toContainText('Erst die Verschlüsselung einrichten');
	await expect(box(page).getByRole('button')).toHaveCount(0);
	await row.click();
	await expect(page).toHaveURL(/\/einstellungen\/sicherheit$/);
});

test('Wartet eine Einheit, steht „Jetzt hochladen“ nur einmal auf der Seite', async ({ page }) => {
	let down = false;
	await mockApi(page, { offline: () => down, preset: presetRoutines() });
	await login(page);
	down = true;
	await page.evaluate(() => {
		const user = JSON.parse(localStorage.getItem('pocketbase_auth')).record.id;
		localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'x1', user, session: { started: '2026-12-01T08:00:00.000Z', client_id: 'x1' }, sets: [], cardio: [], error: '' }]));
	});
	await page.goto('/einstellungen');
	await expect(page.getByTestId('upload-bar')).toBeVisible();
	await page.goto('/einstellungen/daten');
	await expect(box(page).locator('.tl-acc > *')).toContainText('1\u00a0Einheit');
	await expect(page.getByRole('button', { name: 'Jetzt hochladen' })).toHaveCount(1);
	await expect(page.getByTestId('upload-bar')).toHaveCount(0);
});
