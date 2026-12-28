import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Gemeinsame Muster aus dem Lösungskatalog „Bedienung“ (Paket B0, 15. 12. 2026): Sheet-Kopf (M-05), Info-Blase
// (L-T00/M-03), Rückgängig nach Uhrzeit (M-01).
const { defaultBrowserType: _d, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' });
const daysAgo = (n) => { const d = new Date(today() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

test('M-05: jedes Sheet hat rechts oben × „Schließen“ (44 px), ein Tipp schließt; Rückfrage im selben Sheet', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	await page.locator('.ibtn', { hasText: 'Beinpresse' }).click();
	const sheet = page.getByRole('dialog', { name: 'Beinpresse', exact: true });
	const x = sheet.getByRole('button', { name: 'Schließen', exact: true });
	await expect(x).toBeVisible();
	const b = await x.boundingBox();
	expect(b.width).toBeGreaterThanOrEqual(44);
	expect(b.height).toBeGreaterThanOrEqual(44);
	// rechts oben: rechts neben dem Titel, im Sheet
	const t = await sheet.getByRole('heading', { name: 'Beinpresse' }).boundingBox();
	expect(b.x).toBeGreaterThan(t.x);
	expect(b.x + b.width).toBeLessThanOrEqual(390);
	await x.click();
	await expect(sheet).toBeHidden();

	// Rückfrage im selben Sheet, kein zweiter Dialog; der Knopf sagt die Handlung (M-14)
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Mehr zu Ausdauer' }).click();
	const menu = page.getByRole('dialog', { name: 'Ausdauer', exact: true });
	await menu.getByRole('button', { name: 'Löschen', exact: true }).click();
	await expect(page.getByRole('dialog', { name: 'Routine löschen?' }).getByRole('button', { name: 'Routine löschen' })).toBeVisible();
	await expect(page.getByRole('dialog')).toHaveCount(1);
});

test('L-T00: Info-Blase schließt bei einem Tipp daneben, Scrollen lässt sie offen', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 88, height_cm: 182 };
	db.user.body_log = [{ date: daysAgo(2), kg: 88 }];
	await login(page);
	await page.goto('/koerper#weitere-werte');
	const btn = page.getByRole('button', { name: 'Warum: BMI' });
	await btn.click();
	await expect(btn).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator('#xi-bmi')).toBeVisible();
	// ein Tipp in die Blase selbst schließt nicht
	await page.locator('#xi-bmi').click();
	await expect(page.locator('#xi-bmi')).toBeVisible();
	await page.mouse.wheel(0, 120);
	await expect(page.locator('#xi-bmi')).toBeVisible();
	await page.locator('h1').click();
	await expect(page.locator('#xi-bmi')).toHaveCount(0);
	await expect(btn).toHaveAttribute('aria-expanded', 'false');
	// erneut öffnen und mit dem Knopf wieder schließen
	await btn.click();
	await expect(page.locator('#xi-bmi')).toBeVisible();
	await btn.click();
	await expect(page.locator('#xi-bmi')).toHaveCount(0);
});

test('M-01: Rückgängig läuft nach Uhrzeit ab (5 s), auch wenn die App im Hintergrund war', async ({ page }) => {
	await page.clock.install();
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Mehr zu Ausdauer' }).click();
	const menu = page.getByRole('dialog', { name: 'Ausdauer', exact: true });
	await menu.getByRole('button', { name: 'Löschen', exact: true }).click();
	await page.getByRole('dialog', { name: 'Routine löschen?' }).getByRole('button', { name: 'Routine löschen' }).click();
	const toast = page.locator('.toast');
	await expect(toast).toContainText('Ausdauer gelöscht');
	await page.clock.runFor(3000);
	await expect(toast.getByRole('button', { name: 'Rückgängig' })).toBeVisible();
	// App wechselt in den Hintergrund; die Uhr läuft weiter, beim Zurückkommen ist der Hinweis weg
	await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
	await page.clock.runFor(180_000);
	await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
	await expect(toast).toHaveCount(0);
});
