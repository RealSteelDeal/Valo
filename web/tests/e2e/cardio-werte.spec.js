import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startRoutine, endTraining, openPart, presetSessions } from '../helpers/mock-api.js';

// Cardio-Werte (9. 12. 2026): Felder je Gerät, Vorschlag „Zuletzt …“ mit „Übernehmen“, Verlauf → „Ausdauer“.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12 });

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().replace('T', ' ');
const warmGroup = (page) => page.getByRole('radiogroup', { name: 'Aktivität Aufwärmen' });
const cross = (over = {}) => ({ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 10, level: 8, incline_pct: 4, watts: 130, spm: 140, steps: 1400, distance_km: 1.6, ...over });
const past = () => presetSessions([
	{ started: daysAgo(14), cardio: [cross({ level: 6, watts: 110, distance_km: 1.4, avg_hr: 132 })] },
	{ started: daysAgo(7), cardio: [cross({ avg_hr: 128 })] },
	{ started: daysAgo(3), cardio: [cross({ minutes: 12, distance_km: 2.1, avg_hr: 126 }), { phase: 'ausdauer', role: 'main', device: 'rad', minutes: 20, watts: 120, rpm: 85, distance_km: 8 }] }
]);

test('Timer-Karte: Felder des Crosstrainers, „Zuletzt …“ wird erst mit „Übernehmen“ eingetragen und gespeichert', async ({ page }) => {
	const db = await mockApi(page, { preset: past() });
	await login(page);
	await startRoutine(page);
	await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Aufwärmen']);
	await warmGroup(page).getByRole('radio', { name: 'Crosstrainer' }).click();
	const step = page.locator('section.step');
	// vor dem Start nur die Einstellungen, keine Ergebnisse vom Display
	await expect(step.getByRole('textbox', { name: /^Stufe / })).toHaveValue('');
	await expect(step.getByRole('textbox', { name: /^Steigung / })).toBeVisible();
	await expect(step.getByRole('textbox', { name: /^Watt / })).toBeVisible();
	await expect(step.getByRole('textbox', { name: /^Schritte / })).toHaveCount(0);
	await expect(step.getByRole('textbox', { name: /^Distanz / })).toHaveCount(0);
	const last = step.locator('.lastline');
	await expect(last).toContainText('Zuletzt: Stufe 8');
	await expect(last).not.toContainText('1.400');
	await last.getByRole('button', { name: /Werte von zuletzt übernehmen/ }).click();
	await expect(step.getByRole('textbox', { name: /^Stufe / })).toHaveValue('8');
	await expect(step.getByRole('textbox', { name: /^Watt / })).toHaveValue('130');
	await expect(last).toHaveCount(0);
	// nach dem Start fragt die Karte auch die Ergebnisse
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await expect(step.getByRole('textbox', { name: /^Distanz / })).toBeVisible();
	await step.getByRole('textbox', { name: /^Distanz / }).fill('1,8');
	await step.getByRole('textbox', { name: /^Schritte / }).fill('1500');
	// keine horizontale Überbreite
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
	await endTraining(page);
	await openPart(page, 'Aufwärmen');
	await page.getByLabel('Aufwärm-Minuten').fill('10');
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await expect.poll(() => db.cardio_logs.find((c) => c.device === 'crosstrainer' && c.steps === 1500)).toEqual(expect.objectContaining({ level: 8, incline_pct: 4, watts: 130, steps: 1500, distance_km: 1.8 }));
});

test('Abschluss: Rad mit U/min und Distanz, Vorschlag auch dort', async ({ page }) => {
	await mockApi(page, { preset: past() });
	await login(page);
	await startRoutine(page);
	await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Aufwärmen']);
	await warmGroup(page).getByRole('radio', { name: 'Rad' }).click();
	await endTraining(page);
	const part = await openPart(page, 'Aufwärmen');
	await expect(part.getByRole('textbox', { name: /^U\/min / })).toBeVisible();
	await expect(part.getByRole('textbox', { name: /^Distanz / })).toBeVisible();
	await expect(part.locator('.lastline')).toContainText('120 W');
	await part.locator('.lastline').getByRole('button').click();
	await expect(part.getByRole('textbox', { name: /^U\/min / })).toHaveValue('85');
	await expect(part.getByRole('textbox', { name: /^Distanz / })).toHaveValue('');
});

for (const width of [390, 360]) {
	test(`Verlauf → Ausdauer: Geräte, Zeitraum, Bestwerte und Puls bei gleicher Leistung (${width} px)`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: past() });
		await login(page);
		await page.goto('/verlauf?tab=ausdauer');
		const tabs = page.getByRole('tablist');
		await expect(tabs.getByRole('tab')).toHaveText(['Überblick', 'Übungen', 'Ausdauer', 'Schulter', 'Einheiten']);
		const dev = page.getByRole('radiogroup', { name: 'Gerät' });
		await expect(dev.getByRole('radio', { name: 'Crosstrainer' })).toBeChecked();
		await expect(dev.getByRole('radio', { name: 'Rad' })).toBeVisible();
		await expect(page.getByTestId('cardio-chart')).toBeVisible();
		await expect(page.getByTestId('cardio-bests')).toContainText('Stufe 8');
		await expect(page.getByTestId('cardio-bests').locator('.cup')).not.toHaveCount(0);
		await expect(page.getByTestId('cardio-pulse')).toBeVisible();
		await expect(page.getByTestId('cardio-novalues')).toHaveCount(0);
		await dev.getByRole('radio', { name: 'Rad' }).click();
		await expect(page).toHaveURL(/g=rad/);
		await expect(page.getByTestId('cardio-bests')).toContainText('120 W');
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
		// Reiter: alle fünf in einer Zeile, nichts abgeschnitten
		for (const t of await tabs.getByRole('tab').all()) expect(await t.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
	});
}

test('Verlauf → Ausdauer: ohne Cardio-Teile ein Leerzustand, Gerät ohne Werte mit Hinweis', async ({ page }) => {
	await mockApi(page, { preset: presetSessions([{ started: daysAgo(2), cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 20 }] }]) });
	await login(page);
	await page.goto('/verlauf?tab=ausdauer');
	await expect(page.getByTestId('cardio-novalues')).toBeVisible();
});
