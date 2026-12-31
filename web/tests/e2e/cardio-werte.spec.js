import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startRoutine, endTraining, openPart, moreValues, presetSessions, chooseAct } from '../helpers/mock-api.js';

// Cardio-Werte (9. 12. 2026, Karte je Gerät seit 18. 12. 2026): Felder je Gerät, Vorschlag „Letztes Mal, …“ mit „Übernehmen“, Verlauf → „Ausdauer“.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12 });

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().replace('T', ' ');
const cross = (over = {}) => ({ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 10, level: 8, incline_pct: 4, watts: 130, spm: 140, steps: 1400, distance_km: 1.6, ...over });
const past = () => presetSessions([
	{ started: daysAgo(14), cardio: [cross({ level: 6, watts: 110, distance_km: 1.4, avg_hr: 132 })] },
	{ started: daysAgo(7), cardio: [cross({ avg_hr: 128 })] },
	{ started: daysAgo(3), cardio: [cross({ minutes: 12, distance_km: 2.1, avg_hr: 126 }), { phase: 'ausdauer', role: 'main', device: 'rad', minutes: 20, watts: 120, rpm: 85, distance_km: 8 }] }
]);

test('Timer-Karte (18. 12. 2026): Gerät als Titel, Ø Puls und zwei Hauptwerte, drei weitere aufklappbar; „Letztes Mal“ erst mit „Übernehmen“', async ({ page }) => {
	const db = await mockApi(page, { preset: past() });
	await login(page);
	await startRoutine(page);
	// Gerät vorbelegt (zuletzt beim Aufwärmen genutzt): der Schritt heißt wie das Gerät, darunter „Aufwärmen · 10 min“ und
	// „Gerät ändern“ (ruhige Einheit 18. 12. 2026)
	await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Crosstrainer']);
	const step = page.locator('section.step');
	await expect(step.locator('.crumb')).toContainText('Aufwärmen · 10 min');
	await expect(step.getByRole('button', { name: /^Gerät ändern: Aktivität Aufwärmen, Crosstrainer$/ })).toBeVisible();
	// Beschriftung unter dem Feld wie bei den Reglern
	const lab = await step.locator('.vals label').first().evaluate((l) => [l.querySelector('span').getBoundingClientRect().top, l.querySelector('input').getBoundingClientRect().top]);
	expect(lab[0]).toBeGreaterThan(lab[1]);
	// sichtbar: Ø Puls, Steigung, Stufe (Reihenfolge der Konsole); Watt, Schritte/min, Strecke hinter „Weitere Werte (3)“
	const vals = step.locator('.vals label > span');
	await expect(vals).toHaveText(['Ø Puls', 'Steigung', 'Stufe']);
	await expect(step.getByRole('textbox', { name: /^Watt / })).toHaveCount(0);
	await expect(step.getByRole('textbox', { name: /^Schritte / })).toHaveCount(0);
	const last = step.locator('.lastbox');
	await expect(last).toContainText('Letztes Mal, ');
	await expect(last).toContainText('Stufe 8');
	await expect(last).not.toContainText('1.400');
	await last.getByRole('button', { name: /^Übernehmen: Werte vom letzten Mal/ }).click();
	await expect(step.getByRole('textbox', { name: /^Stufe / })).toHaveValue('8');
	await expect(last).toHaveCount(0);
	// übernommene Werte stehen sichtbar da (Schritte/min, Watt): die weiteren Felder sind offen
	await expect(step.locator('.vals label > span')).toHaveText(['Ø Puls', 'Steigung', 'Stufe', 'Schritte/min', 'Watt', 'Strecke km']);
	await expect(step.getByRole('textbox', { name: /^Watt / })).toHaveValue('130');
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await step.getByRole('textbox', { name: /^Strecke / }).fill('1,8');
	// Schritte gesamt fragt die App am Crosstrainer nicht mehr ab
	await expect(step.getByRole('textbox', { name: /^Schritte / })).toHaveCount(0);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
	await endTraining(page);
	await openPart(page, 'Aufwärmen');
	await page.getByLabel('Aufwärm-Minuten').fill('10');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page.locator('main.done h1').waitFor();
	await expect.poll(() => db.cardio_logs.find((c) => c.device === 'crosstrainer' && c.distance_km === 1.8)).toEqual(expect.objectContaining({ level: 8, incline_pct: 4, watts: 130, distance_km: 1.8 }));
	expect(db.cardio_logs.find((c) => c.device === 'crosstrainer' && c.distance_km === 1.8).steps || 0).toBe(0);
});

test('Abschluss: Rad mit Stufe, U/min und weiteren Werten, „Letztes Mal“ auch dort', async ({ page }) => {
	await mockApi(page, { preset: past() });
	await login(page);
	await startRoutine(page);
	await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Crosstrainer']);
	await chooseAct(page, 'Aufwärmen', 'Rad');
	await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Rad']);
	await endTraining(page);
	const part = await openPart(page, 'Aufwärmen');
	for (const n of [/^Stufe /, /^U\/min /]) await expect(part.getByRole('textbox', { name: n })).toBeVisible();
	await expect(part.getByRole('textbox', { name: /^Watt / })).toHaveCount(0); // nur zwei Hauptwerte offen
	await moreValues(part);
	for (const n of [/^Stufe /, /^U\/min /, /^Watt /, /^Strecke /, /^kcal /]) await expect(part.getByRole('textbox', { name: n })).toBeVisible();
	await expect(part.locator('.lastbox')).toContainText('120 W');
	await part.locator('.lastbox').getByRole('button').click();
	await expect(part.getByRole('textbox', { name: /^U\/min / })).toHaveValue('85');
	await expect(part.getByRole('textbox', { name: /^Strecke / })).toHaveValue('');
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
		// L-V12: Crosstrainer nur als Aufwärmen – Verlauf ja, Bestwerte nein
		await expect(page.getByTestId('cardio-warm')).toContainText('zählt nicht für Bestwerte und Ziele.');
		await expect(page.getByTestId('cardio-bests')).toHaveCount(0);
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

for (const width of [390, 360]) {
	test(`Verlauf → Ausdauer: Von Anfang bis heute mit geschätztem Start und Ziel (${width} px)`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		// vier Wochen Rad ohne Werte, dann der erste Wert: Start wird zurückgerechnet
		await mockApi(page, { preset: presetSessions([
			...[35, 28, 21, 14].map((n) => ({ started: daysAgo(n), cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 15 }] })),
			{ started: daysAgo(0), cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 20, watts: 130 }] },
			{ started: daysAgo(20), cardio: [{ phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 15 }] },
			{ started: daysAgo(1), cardio: [{ phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 15, spm: 152, distance_km: 2.4 }] }
		]) });
		await login(page);
		await page.goto('/verlauf?tab=ausdauer');
		const card = page.getByTestId('cardio-journey');
		await expect(card).toContainText('Von Anfang bis heute');
		const row = card.locator('[data-metric="watts"]');
		await expect(row).toHaveAttribute('data-estimated', '');
		await expect(row).toContainText('Anfang · geschätzt');
		await expect(row).toContainText(/125\s?W/);
		await expect(row).toContainText(/130\s?W/);
		await expect(row).toContainText(/Ziel · 12\sWochen/);
		await expect(row).toContainText(/140\s?W/);
		await expect(card).toContainText('15 min beim ersten Mal, zuletzt 20 min');
		await expect(page.getByTestId('journey-note')).toBeVisible();
		// Bestwerte kennen nur den echten Wert
		await expect(page.getByTestId('cardio-bests')).toContainText(/130\sW/);
		await expect(page.getByTestId('cardio-bests')).not.toContainText('125');
		await row.getByRole('button', { name: 'Warum: Watt geschätzt' }).click();
		await expect(row.locator('.tl-bubble')).toContainText('Annahme, keine Messung');
		await expect(row.locator('.tl-bubble')).toContainText('Kein Versprechen');
		if (process.env.SHOT) await card.screenshot({ path: `/tmp/journey-${width}.png` });
		// lange Einheiten (Schritte/min) laufen nicht aus der Zelle
		await page.getByRole('radiogroup', { name: 'Gerät' }).getByRole('radio', { name: 'Crosstrainer' }).click();
		await expect(card.locator('[data-metric="spm"]')).toContainText('152');
		await expect(card.locator('[data-metric="dist10"]')).toBeVisible();
		for (const cell of await card.locator('.tl-kpi-item').all()) expect(await cell.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
		if (process.env.SHOT) await card.screenshot({ path: `/tmp/journey-x-${width}.png` });
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
	});
}
