import { test, expect, devices } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';

// Zwischenziele zum Zielgewicht (P4-4, docs/konzepte/koerper-p4.md 3.3): Start beim Speichern des Ziels,
// Liste und Linien im Verlauf, Hinweis einmal je Konto, neuer Start bei einem anderswo geänderten Ziel.

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' });
const daysAgo = (n) => { const d = new Date(today() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const tile = (page, name) => page.locator('.tile', { has: page.locator('.k', { hasText: new RegExp(`^${name}$`) }) });
const shortDay = (key) => new Date(key + 'T12:00:00Z').toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
// 28 Tage gleichmäßig −0,1 kg/Tag bis gestern: 84,0 → 81,3 kg, Ø 7 Tage zuletzt 81,6 kg
const falling = () => Array.from({ length: 28 }, (_, i) => ({ date: daysAgo(28 - i), kg: Math.round((84 - 0.1 * i) * 10) / 10 }));

test('Ziel setzen: Start aus Ø 7 Tage, Liste, Linien im Diagramm und Unterzeile der Ziel-Kachel', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 81.3 };
	db.user.body_log = falling();
	await login(page);
	await page.goto('/koerper');
	await expect(page.getByRole('heading', { name: 'Zwischenziele' })).toHaveCount(0);

	await tile(page, 'Ziel').click();
	const sheet = page.getByRole('dialog', { name: 'Größe und Ziel' });
	await sheet.getByLabel('Zielgewicht (kg)').fill('76');
	await sheet.getByRole('button', { name: 'Speichern' }).click();
	await expect(sheet).toBeHidden();
	await expect.poll(() => db.user.body_more?.goal).toEqual({ kg: 76, start: 81.6, from: today(), seen: [] });

	const steps = page.locator('ol.steps li');
	await expect(steps).toHaveCount(3);
	await expect(steps.nth(0)).toContainText(/80\s*kg\s*nächstes · ca\. 2\s+Wochen/);
	await expect(steps.nth(0)).toHaveClass(/next/);
	await expect(steps.nth(1)).toContainText(/78\s*kg\s*danach/);
	await expect(steps.nth(2)).toContainText(/76\s*kg\s*Ziel/);
	await expect(page.getByRole('heading', { name: 'Zwischenziele' })).toBeVisible();

	const chart = page.getByRole('img', { name: 'Gewicht im Verlauf' });
	await expect(chart.locator('line.mark')).toHaveCount(2);
	await expect(chart.locator('text.marktx')).toHaveText(['Zwischenziel 80 kg', 'Zwischenziel 78 kg']);
	await expect(chart.locator('line.goal')).toHaveCount(1);

	// Die bisherige Prognose bleibt, die Unterzeile zum nächsten Zwischenziel kommt dazu.
	await expect(tile(page, 'Ziel')).toContainText('−0,7 kg/Woche');
	await expect(tile(page, 'Ziel').locator('.nextmile')).toHaveText(/^nächstes Zwischenziel 80 kg · ca\. 2 Wochen$/);

	// Dasselbe Ziel noch einmal speichern behält den Start.
	const patches = db.patches.length;
	await tile(page, 'Ziel').click();
	await sheet.getByLabel('Größe (cm)').fill('180');
	await sheet.getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(() => db.user.profile.height_cm).toBe(180);
	expect(db.patches.slice(patches).some((p) => 'body_more' in p)).toBe(false);
});

test('Erreicht über Ø 7 Tage: Hinweis einmal, nicht nach Neuladen, bleibt in Liste und Diagramm', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 79.6, goal_kg: 76 };
	// Start 82,4 vor 20 Tagen; seit 8 Tagen 79,8–79,6 kg → Ø unter 80 ab dem 2. dieser Tage
	db.user.body_log = [
		{ date: daysAgo(20), kg: 82.4 }, { date: daysAgo(14), kg: 81 }, { date: daysAgo(8), kg: 79.8 },
		{ date: daysAgo(6), kg: 79.7 }, { date: daysAgo(3), kg: 79.6 }
	];
	db.user.body_more = { v: 1, defs: [], hide: [], log: [], goal: { kg: 76, start: 82.4, from: daysAgo(20), seen: [] } };
	await login(page);
	await page.goto('/koerper');

	const msg = page.locator('.milemsg');
	await expect(msg).toHaveText('Zwischenziel 80 kg erreicht.');
	await expect(msg).toHaveAttribute('role', 'status');
	await expect.poll(() => db.user.body_more.goal.seen).toEqual([80]);
	const steps = page.locator('ol.steps li');
	await expect(steps.nth(0)).toContainText(`erreicht am ${shortDay(daysAgo(6))}`);
	await expect(steps.nth(0)).toHaveClass(/done/);
	await expect(steps.nth(1)).toContainText('78');
	await expect(steps.nth(1)).toHaveClass(/next/);
	await expect(page.getByRole('img', { name: 'Gewicht im Verlauf' }).locator('text.marktx').first()).toHaveText('Zwischenziel 80 kg erreicht');

	await page.reload();
	await expect(steps.nth(0)).toContainText('erreicht am');
	await expect(msg).toHaveCount(0);

	// Auch ein anderes Gerät (Stand vom Server, ohne lokalen Cache) meldet es nicht noch einmal.
	await page.evaluate(() => localStorage.removeItem('tl-body_more'));
	await page.goto('/');
	await page.goto('/koerper');
	await expect(steps.nth(0)).toContainText('erreicht am');
	await expect(msg).toHaveCount(0);
});

test('Ziel anderswo geändert (älterer Client, anderes Gerät): beim Öffnen neuer Start, kein Hinweis', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 81.3, goal_kg: 76 };
	db.user.body_log = falling();
	db.user.body_more = { v: 1, defs: [], hide: [], log: [], neu: { x: 1 }, goal: { kg: 78, start: 86, from: daysAgo(60), seen: [84, 82, 80] } };
	await login(page);
	await page.goto('/koerper');
	await expect.poll(() => db.user.body_more.goal).toEqual({ kg: 76, start: 81.6, from: today(), seen: [] });
	expect(db.user.body_more.neu).toEqual({ x: 1 }); // unbekannte Schlüssel eines neueren Clients bleiben
	await expect(page.locator('ol.steps li')).toHaveCount(3);
	await expect(page.locator('ol.steps li').first()).toContainText('nächstes');
	await expect(page.locator('.milemsg')).toHaveCount(0);

	// Ziel gelöscht: goal entfällt, Liste und Linien verschwinden.
	await tile(page, 'Ziel').click();
	const sheet = page.getByRole('dialog', { name: 'Größe und Ziel' });
	await sheet.getByLabel('Zielgewicht (kg)').fill('');
	await sheet.getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(() => db.user.body_more.goal).toBeUndefined();
	await expect(page.locator('ol.steps')).toHaveCount(0);
	await expect(page.getByRole('img', { name: 'Gewicht im Verlauf' }).locator('line.mark')).toHaveCount(0);
});

test('Ohne Netz: Ziel setzen zeigt die Zwischenziele sofort, Start wird später hochgeladen', async ({ page, context }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 81.3 };
	db.user.body_log = falling();
	await login(page);
	await page.goto('/koerper');
	await context.setOffline(true);
	await tile(page, 'Ziel').click();
	const sheet = page.getByRole('dialog', { name: 'Größe und Ziel' });
	await sheet.getByLabel('Zielgewicht (kg)').fill('76');
	await sheet.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.locator('ol.steps li')).toHaveCount(3);
	expect(db.user.body_more).toBeUndefined();
	await context.setOffline(false);
	await page.evaluate(() => window.dispatchEvent(new Event('online')));
	await expect.poll(() => db.user.body_more?.goal).toEqual({ kg: 76, start: 81.6, from: today(), seen: [] });
});
