import { test, expect, devices } from '@playwright/test';
import { mockApi, login, goToStep } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

test('Plan anpassen: Sätze/Wdh ändern, Übung entfernen, gilt in der nächsten Einheit, zurücksetzen', async ({ page }) => {
	page.on('dialog', (d) => d.accept());
	const db = await mockApi(page);
	await login(page);
	await page.getByRole('link', { name: 'Plan anpassen' }).click();
	await expect(page.getByRole('heading', { name: 'Plan anpassen' })).toBeVisible();
	await expect(page.getByText('Standardplan – beim Speichern')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Keine Änderungen' })).toBeDisabled();

	await page.getByLabel('Sätze Beinpresse').selectOption('4');
	await page.getByLabel('Wiederholungen Beinpresse').fill('10–12');
	await page.getByLabel('Pause Latzug, enger neutraler Griff').fill('90');
	await page.getByRole('button', { name: 'Hyperextension entfernen' }).click();
	await page.getByLabel('Zone-2-Minuten Woche 1–2').fill('30');
	await page.getByRole('button', { name: 'Plan speichern' }).click();
	await expect(page.getByText('Gespeichert – gilt')).toBeVisible();
	await expect(page.getByText('Eigener Plan (angepasst).')).toBeVisible();
	expect(db.templates).toHaveLength(1);
	const own = db.templates[0];
	expect(own).toMatchObject({ key: 'gk.u.u1', user: 'u1', kind: 'kraft', name: 'Ganzkörper · Krafttag' });
	const kraft = own.blocks.find((b) => b.id === 'kraft');
	expect(kraft.items[0]).toEqual({ exercise: 'bp', group: 'A', sets: 4, reps: '10–12' });
	expect(kraft.items[1].rest).toBe(90);
	expect(kraft.items.some((i) => i.exercise === 'hy')).toBe(false);
	expect(own.phases[0].cardio_min).toBe(30);

	await page.goto('/');
	await expect(page.locator('.tpl')).toHaveCount(2); // Kopie ersetzt den Standard
	await page.locator('.tpl').first().locator('button.primary').click();
	await goToStep(page, 'Beinpresse');
	await expect(page.locator('.it', { hasText: 'Beinpresse' }).locator('.plan')).toContainText('4 × 10–12 Wdh');
	await page.getByRole('button', { name: /^Übersicht/ }).click();
	await expect(page.getByRole('dialog', { name: 'Übersicht' }).locator('.ovrow')).toHaveCount(6);
	await page.keyboard.press('Escape');

	await page.goto('/plan');
	await page.getByRole('button', { name: 'Auf Standardplan zurücksetzen' }).click();
	await expect(page.getByText('Zurückgesetzt')).toBeVisible();
	expect(db.templates).toHaveLength(0);
});

test('Plan anpassen: Pflichtfelder werden geprüft, Übung hinzufügen', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.goto('/plan');
	await page.getByLabel('Wiederholungen Beinpresse').fill('');
	await page.getByRole('button', { name: 'Plan speichern' }).click();
	await expect(page.getByText('Bitte die markierten Felder prüfen.')).toBeVisible();
	await expect(page.getByLabel('Wiederholungen Beinpresse')).toHaveAttribute('aria-invalid', 'true');
	await page.getByLabel('Wiederholungen Beinpresse').fill('12');
	await page.getByLabel('Übung hinzufügen zu Kraft').selectOption({ label: 'Hyperextension' });
	await page.getByRole('button', { name: 'Übung zu Kraft hinzufügen' }).click();
	await expect(page.getByLabel('Übung 8 in Kraft')).toHaveValue('hy');
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
