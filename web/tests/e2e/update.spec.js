import { test, expect } from '@playwright/test';
import { mockApi, login, startRoutine } from '../helpers/mock-api.js';

// Updates der Web-App (appUpdate.js): neue Version über /_app/version.json erkennen und neu laden, sobald es
// sicher ist. Die Prüfung ist auf einmal je Minute gedrosselt; die Uhr wird deshalb vorgestellt.

/** Neue Version simulieren: Solange `on`, meldet /_app/version.json einen anderen Stand. */
async function versionMock(page) {
	const m = { on: false, hits: 0 };
	await page.route('**/_app/version.json', (route) => {
		if (!m.on) return route.continue();
		m.hits++;
		return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: 'neuer-stand' }) });
	});
	return m;
}

const mark = (page) => page.evaluate(() => { window.__alterStand = true; });
const marked = (page) => page.evaluate(() => window.__alterStand === true);

async function backToForeground(page) {
	await page.clock.fastForward('01:05');
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}

test('Neue Version: beim Zurückkehren in den Vordergrund lädt die Startseite neu', async ({ page }) => {
	await page.clock.install();
	await mockApi(page);
	const v = await versionMock(page);
	await login(page);
	await mark(page);
	v.on = true;
	await backToForeground(page);
	await expect.poll(() => v.hits).toBeGreaterThan(0);
	// Nach dem Neuladen meldet der Server wieder den geladenen Stand (sonst wäre es kein Update).
	await page.waitForEvent('load');
	v.on = false;
	await expect.poll(() => marked(page)).toBe(false);
	await expect(page.getByText('Ganzkörper · Krafttag').first()).toBeVisible();
});

test('In der laufenden Einheit wird nicht neu geladen, erst nach dem Verwerfen auf der Startseite', async ({ page }) => {
	await page.clock.install();
	await mockApi(page);
	const v = await versionMock(page);
	await login(page);
	await startRoutine(page);
	await expect(page).toHaveURL(/\/einheit$/);
	await page.getByRole('button', { name: /Steuerung öffnen/ }).waitFor();
	await mark(page);
	v.on = true;
	await backToForeground(page);
	await expect.poll(() => v.hits).toBeGreaterThan(0); // geprüft …
	await page.waitForTimeout(500);
	expect(await marked(page)).toBe(true); // … aber nicht neu geladen
	await expect(page).toHaveURL(/\/einheit$/);

	// Nach dem Verwerfen ist die Startseite der nächste sichere Moment.
	await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
	await page.getByRole('button', { name: 'Einheit verwerfen' }).click();
	const load = page.waitForEvent('load');
	await page.getByRole('button', { name: 'Ja, verwerfen' }).click();
	await expect(page).toHaveURL(/\/$/);
	await page.clock.fastForward(1500); // Sheet blendet aus
	await load;
	v.on = false;
	await expect.poll(() => marked(page)).toBe(false);
	expect(await page.evaluate(() => localStorage.getItem('tl-live'))).toBeNull();
});

test('Offenes Sheet: kein Neuladen; der nächste Link wird ein vollständiger Seitenaufruf', async ({ page }) => {
	await page.clock.install();
	await mockApi(page);
	const v = await versionMock(page);
	await login(page);
	await page.locator('.today-card').getByRole('button', { name: 'Wenig Zeit?' }).click();
	const sheet = page.getByRole('dialog', { name: 'Wenig Zeit?' });
	await expect(sheet).toBeVisible();
	await mark(page);
	v.on = true;
	await backToForeground(page);
	await expect.poll(() => v.hits).toBeGreaterThan(0);
	await page.waitForTimeout(500);
	expect(await marked(page)).toBe(true);

	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	v.on = false;
	const load = page.waitForEvent('load');
	await page.getByRole('link', { name: 'Einheiten' }).click();
	await load;
	await expect(page).toHaveURL(/\/einheiten\/?$/);
	expect(await marked(page)).toBe(false);
});

test('Gleiche Version: kein Neuladen', async ({ page }) => {
	await page.clock.install();
	await mockApi(page);
	let hits = 0;
	await page.route('**/_app/version.json', (route) => { hits++; return route.continue(); });
	await login(page);
	await mark(page);
	await backToForeground(page);
	await expect.poll(() => hits).toBeGreaterThan(0);
	await page.waitForTimeout(500);
	expect(await marked(page)).toBe(true);
});
