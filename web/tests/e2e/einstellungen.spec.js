import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';
import { settingRow } from '../helpers/settings.js';
import { SETTINGS_PAGES, settingsTarget } from '../../src/lib/settingsRoutes.js';

// Einstellungen als kurze Liste mit einer Seite je Thema (28. 12. 2026, Lukas „A: Kurze Liste“)
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const preset = () => {
	const p = presetRoutines();
	p.user.profile = { sex: 'm', birth_year: 1986, weight_kg: 84.6 };
	p.user.coach = { v: 1, days: { kraft: 3, ausdauer: 2 }, minutes: 60 };
	return p;
};

test('Liste: zwölf Zeilen in drei Gruppen mit dem Stand rechts, jede einzeilig, höchstens ein Wisch', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	await page.goto('/einstellungen');
	await expect(settingRow(page, 'freunde')).toBeVisible();
	await expect(page.locator('main h2')).toHaveText(['Dein Training', 'App', 'Konto']);
	await expect(page.locator('main .dc-title')).toHaveText(['Trainingsprofil', 'Körper und Puls', 'Scheiben und Gewichte', 'Im Studio', 'Puls aus Apple Health', 'Mitteilungen', 'Darstellung', 'Tipps und Erfolge', 'Konto und Sicherheit', 'Daten und Datenschutz', 'Freunde', 'Hilfe und Info', 'Abmelden']);
	await expect(page.locator('main a[href="/einstellungen/training"] [data-value]')).toHaveText('3× Kraft');
	await expect(settingRow(page, 'koerperprofil').locator('[data-value]')).toHaveText('84,6 kg');
	await expect(settingRow(page, 'studio').locator('[data-value]')).toHaveText('Ton an');
	await expect(settingRow(page, 'darstellung').locator('[data-value]')).toHaveText('Automatisch');
	for (const width of [390, 360]) {
		await page.setViewportSize({ width, height: 844 });
		const h = await page.locator('main .srow').evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().height)));
		expect(Math.max(...h), `${width} px`).toBeLessThanOrEqual(50);
		expect(Math.min(...h)).toBeGreaterThanOrEqual(44);
		expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(844 * 1.25);
	}
});

test('Jede Zeile öffnet ihre Seite: Tab-Leiste bleibt, „Zurück“ führt zur Liste an dieselbe Stelle, der Stand folgt', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	await page.goto('/einstellungen');
	await expect(settingRow(page, 'freunde')).toBeVisible();
	for (const path of SETTINGS_PAGES.filter((p) => !p.endsWith('/farben'))) {
		const row = page.locator(`main a[href="${path}"]`);
		const title = await row.locator('.dc-title').textContent();
		await row.click();
		await expect(page).toHaveURL(new RegExp(`${path}$`));
		await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
		await expect(page.locator('nav.tabbar a[aria-current]')).toContainText('Einstellungen');
		await page.locator('main').getByRole('link', { name: 'Zurück', exact: true }).click();
		await expect(page).toHaveURL(/\/einstellungen$/);
		await expect(page.locator('main .srow').first()).toBeVisible();
	}
	// „Farben“ geht zurück auf „Darstellung“, der geänderte Stand steht danach in der Liste
	await settingRow(page, 'darstellung').click();
	await page.getByRole('radio', { name: 'Dunkel' }).click();
	await page.getByRole('link', { name: 'Farben anpassen' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Farben' })).toBeVisible();
	await page.locator('main').getByRole('link', { name: 'Zurück', exact: true }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Darstellung' })).toBeVisible();
	await page.locator('main').getByRole('link', { name: 'Zurück', exact: true }).click();
	await expect(settingRow(page, 'darstellung').locator('[data-value]')).toHaveText('Dunkel');
});

test('Direkt geöffnete Seite: „Zurück“ führt in die Einstellungen', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen/tipps');
	await page.locator('main').getByRole('link', { name: 'Zurück', exact: true }).click();
	await expect(page).toHaveURL(/\/einstellungen$/);
});

test('Kein Kreis: Von einer Seite dahinter zurück führt „Zurück“ weiter in die Liste', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen/daten');
	await page.locator('main a[href="/einwilligung?erneut"]').click();
	await expect(page).toHaveURL(/\/einwilligung/);
	await page.locator('main').getByRole('link', { name: 'Zurück' }).click();
	await expect(page).toHaveURL(/\/einstellungen\/daten$/);
	await page.locator('main').getByRole('link', { name: 'Zurück' }).click();
	await expect(page).toHaveURL(/\/einstellungen$/);
});

test('Mitteilungen: Scheitert das Speichern erst nach dem Verlassen, steht es an der Zeile und auf der Seite', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen/mitteilungen');
	await page.getByText('Arten vorab wählen').click();
	await page.route('**/api/collections/users/records/**', (r) => (r.request().method() === 'PATCH' ? r.abort() : r.fallback()));
	await page.getByRole('switch', { name: /^Hinweis aufs Hochladen/ }).click();
	await page.locator('main').getByRole('link', { name: 'Zurück' }).click();
	await expect(settingRow(page, 'mitteilungen')).toContainText('Nicht gespeichert');
	await settingRow(page, 'mitteilungen').click();
	await page.getByText('Arten vorab wählen').click();
	await expect(page.getByText('Nicht gespeichert. Noch einmal umschalten.')).toBeVisible();
});

test('Alte Links mit Anker führen auf die neue Seite', async ({ page }) => {
	await mockApi(page);
	await login(page);
	for (const id of ['koerperprofil', 'scheiben', 'studio', 'puls', 'pulsgurt', 'health-puls', 'mitteilungen', 'darstellung', 'tipps', 'erfolge', 'anmeldung', 'verschluesselung', 'konto-loeschen', 'datenschutz', 'daten', 'freunde']) {
		await page.goto('/');
		await page.goto(`/einstellungen#${id}`);
		await expect.poll(() => page.evaluate(() => location.pathname + location.hash), { message: id }).toBe(settingsTarget(id));
		await expect(page.locator('main h1')).toBeVisible();
	}
});
