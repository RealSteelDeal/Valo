import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, goToStep, saveSession, startRoutine, chooseAct, skipBlock, blockSkippable } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const h2 = (page) => page.getByRole('heading', { level: 2 });
// Ruhige Einheit (18. 12. 2026): „Weiteres Gerät“ steht im Menü ⋯ des Ausdauer-Teils
async function more(page, name) {
	await page.locator('section.step .thead').getByRole('button', { name: /^Mehr zu / }).click();
	await page.getByRole('dialog').getByRole('button', { name, exact: true }).click();
}

async function start(page, name) {
	const db = await mockApi(page);
	await login(page);
	await startRoutine(page, name);
	await expect(page).toHaveURL(/\/einheit$/);
	return db;
}

test('Ausdauertag: Aufwärmen und Schulter weglassen, Dauer frei, weiteres Gerät', async ({ page }) => {
	const db = await start(page, 'Mittwoch · Ausdauer');
	await expect(h2(page)).toHaveText(['Aufwärmen']); // Liste: wartet auf die Einheit statt der Startseite (Seitenübergang), genau ein h2
	await skipBlock(page);
	await expect(page.getByText('Heute weggelassen.')).toBeVisible();
	await expect(page.locator('.it')).toHaveCount(0);
	await page.getByRole('button', { name: 'Nächster Schritt' }).click();
	await expect(h2(page)).toHaveText(['Schulter-Vorbereitung']);
	await skipBlock(page);
	await page.getByRole('button', { name: 'Nächster Schritt' }).click();

	// Dauerknöpfe erst nach „von X min“ (E8)
	await expect(page.locator('.dur')).toHaveCount(0);
	await page.getByRole('button', { name: 'Anpassen – Dauer Ausdauer, 45 min' }).click();
	await expect(page.locator('.dur .dv')).toHaveText('45 min');
	await page.getByRole('button', { name: '−5: Dauer Ausdauer 5 Minuten kürzer' }).click();
	await page.getByRole('button', { name: '−1: Dauer Ausdauer 1 Minute kürzer' }).click();
	await expect(page.locator('.dur .dv')).toHaveText('39 min');
	await expect(page.locator('.tm')).toHaveText('39:00');
	await chooseAct(page, 'Ausdauer', 'Crosstrainer');

	await expect(h2(page)).toHaveText(['Crosstrainer']);
	await more(page, 'Weiteres Gerät');
	await expect(h2(page)).toHaveText(['Ausdauer · 2']);
	await expect(page.locator('.tot')).toHaveText('von 15 min');
	await chooseAct(page, 'Ausdauer · 2', 'Rad');
	// L-E20: ein Zusatzteil, der nie lief, verschwindet beim Beenden; dieser läuft
	await page.getByRole('button', { name: 'Start' }).click();
	await page.reload();
	await expect(h2(page)).toHaveText(['Rad']);
	await expect(page.locator('section.step .crumb')).toContainText('Ausdauer · 2');

	await endTraining(page);
	await expect(page.locator('details.part')).toHaveCount(2);
	await expect(page.locator('details.part[open]')).toHaveCount(0);
	await expect(page.locator('details.part').nth(0).locator('summary')).toContainText('Crosstrainer · 0 min');
	await page.locator('details.part').nth(0).locator('summary').click();
	await page.getByLabel('Ausdauer-Minuten').fill('39');
	await page.locator('details.part').nth(1).locator('summary').click();
	await page.getByLabel('Minuten Ausdauer · 2').fill('12');
	await saveSession(page);
	await expect.poll(() => db.cardio_logs.length).toBe(2);
	expect(db.cardio_logs).toEqual([
		expect.objectContaining({ phase: 'ausdauer', device: 'crosstrainer', minutes: 39 }),
		expect.objectContaining({ phase: 'ausdauer', device: 'rad', minutes: 12 })
	]);
	expect(db.sessions[0].prep_done).toEqual([]);
});

test('Weiteres Gerät im Abschluss nachtragen und wieder entfernen', async ({ page }) => {
	const db = await start(page, 'Mittwoch · Ausdauer');
	await endTraining(page);
	await page.locator('.fin').getByRole('button', { name: 'Weiteres Gerät' }).click();
	await expect(page.getByLabel('Minuten Ausdauer · 2')).toBeVisible();
	await page.getByRole('button', { name: 'Gerät entfernen: Ausdauer · 2' }).click();
	await expect(page.getByLabel('Minuten Ausdauer · 2')).toHaveCount(0);
	await page.locator('.fin').getByRole('button', { name: 'Weiteres Gerät' }).click();
	await chooseAct(page, 'Ausdauer · 2', 'Rudern');
	await page.getByLabel('Minuten Ausdauer · 2').fill('10');
	await saveSession(page);
	await expect.poll(() => db.cardio_logs.length).toBe(1);
	expect(db.cardio_logs[0]).toEqual(expect.objectContaining({ phase: 'ausdauer', device: 'rudern', minutes: 10 }));
});

test('Krafttag: Aufwärmen bleibt Pflicht, Dauer aber frei', async ({ page }) => {
	await start(page, 'Ganzkörper · Krafttag');
	expect(await blockSkippable(page)).toBe(false);
	await page.getByRole('button', { name: 'Anpassen – Dauer Aufwärmen, 10 min' }).click();
	await page.getByRole('button', { name: '−5: Dauer Aufwärmen 5 Minuten kürzer' }).click();
	await expect(page.locator('.tm')).toHaveText('5:00');
	await page.getByRole('button', { name: '−5: Dauer Aufwärmen 5 Minuten kürzer' }).click();
	await expect(page.locator('.tm')).toHaveText('1:00');
	await page.getByRole('button', { name: 'Start' }).click();
	// „Anpassen“ gibt es nur am stehenden Timer (Lukas 18. 12. 2026): erst anhalten, dann verlängern
	await expect(page.locator('.dur')).toHaveCount(0);
	await page.locator('button.go').click();
	await page.getByRole('button', { name: /^Anpassen – Dauer Aufwärmen/ }).click();
	await page.getByRole('button', { name: '+1: Dauer Aufwärmen 1 Minute länger' }).click();
	await expect(page.locator('.tm')).toHaveText(/^1:5\d|^2:00$/);
	await goToStep(page, 'Ausdauer');
	await page.locator('section.step .thead').getByRole('button', { name: /^Mehr zu / }).click();
	await expect(page.getByRole('dialog').getByRole('button', { name: 'Weiteres Gerät', exact: true })).toBeVisible();
});
