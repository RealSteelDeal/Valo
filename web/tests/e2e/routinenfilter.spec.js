import { test, expect, devices } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const seed = loadSeed();
const gk = seed.templates.find((t) => t.key === 'gk');
const mi = seed.templates.find((t) => t.key === 'mi');

// L-W01 (GP-30): „Wann hast du zuletzt … trainiert?“ – Filterknopf über Liste und Kalender, Wahl je Gerät.
test('Filter nach Routine: Knopf heißt wie die Wahl, Liste und Kalender zeigen nur deren Einheiten, „Zuletzt“', async ({ page }) => {
	await mockApi(page, {
		preset: {
			sessions: [
				{ id: 's1', template: gk.id, kind: 'kraft', phase: '', started: '2026-12-03T16:00:00.000Z', duration_min: 60, shoulder: 1 },
				{ id: 's2', template: mi.id, kind: 'ausdauer', phase: '', started: '2026-12-02T07:00:00.000Z', duration_min: 40, shoulder: 0 },
				{ id: 's3', template: gk.id, kind: 'kraft', phase: '', started: '2026-11-30T16:00:00.000Z', duration_min: 55, shoulder: 2 },
				{ id: 's4', template: '', kind: 'kraft', phase: '', started: '2026-11-20T16:00:00.000Z', duration_min: 30, shoulder: 0 }
			],
			set_logs: [],
			cardio_logs: []
		}
	});
	await login(page);
	await page.goto('/verlauf?tab=einheiten');
	const list = page.locator('.sessions .list a');
	await expect(list).toHaveCount(4);
	const btn = page.locator('[data-routine-filter]').getByRole('button');
	await expect(btn).toHaveText('Alle Routinen');
	await btn.click();
	const sheet = page.getByRole('dialog', { name: 'Routine wählen' });
	await expect(sheet.getByRole('radio')).toHaveText(['Alle Routinen', mi.name, gk.name, 'Ohne Routine'] /* nach Namen: „Ausdauer“ vor „Ganzkörper · Kraft“ */);
	// die Wahl gilt sofort: ein Ausgang (×), kein zweites „Abbrechen“ (M-05, Landkarte 19. 12. 2026)
	await expect(sheet.getByRole('button', { name: 'Schließen' })).toBeVisible();
	await expect(sheet.getByRole('button', { name: 'Abbrechen' })).toHaveCount(0);
	await sheet.getByRole('radio', { name: gk.name }).click();
	await expect(sheet).toBeHidden();
	await expect(btn).toHaveText(gk.name);
	await expect(page.locator('[data-routine-filter]')).toContainText('Zuletzt: Do., 3.12.');
	await expect(list).toHaveCount(2);
	// Kalender: nur die Tage dieser Routine
	await page.getByRole('radio', { name: 'Kalender' }).click();
	await expect(btn).toHaveText(gk.name);
	// je Gerät gemerkt
	await page.reload();
	await expect(btn).toHaveText(gk.name);
	expect(await page.evaluate(() => localStorage.getItem('tl-list-routine'))).toBe(gk.id);
	await page.getByRole('radio', { name: 'Liste' }).click();
	await btn.click();
	await page.getByRole('dialog', { name: 'Routine wählen' }).getByRole('radio', { name: 'Ohne Routine' }).click();
	await expect(list).toHaveCount(1);
	await btn.click();
	await page.getByRole('dialog', { name: 'Routine wählen' }).getByRole('radio', { name: 'Alle Routinen' }).click();
	await expect(list).toHaveCount(4);
	expect(await page.evaluate(() => localStorage.getItem('tl-list-routine'))).toBeNull();
});
