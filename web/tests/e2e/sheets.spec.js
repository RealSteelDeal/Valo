import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

const { defaultBrowserType: _d, ...desktop } = devices['Desktop Chrome'];
const { defaultBrowserType: _i, ...iphone12 } = devices['iPhone 12'];

const sheet = (page, name) => page.getByRole('dialog', { name, exact: true });
const settled = (page) => page.waitForFunction(() => !document.body.style.overflow && !document.querySelector('[role=dialog]'));
const box = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width }; });

/** Sheet ist eingeblendet (keine laufende Animation) und liefert seine Lage. */
async function placed(loc) {
	await expect.poll(() => loc.evaluate((el) => el.getAnimations().length)).toBe(0);
	// keine Linie in Schriftfarbe über der Rundung (border-t der shadcn-Komponente)
	expect(await loc.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('0px');
	return box(loc);
}

/** Die Sheets der App, über die Seiten verteilt: Picker und Übung im Editor, Tag unter /plan, Ziel unter /koerper. */
async function eachSheet(page, check) {
	await page.goto('/plan/routine?id=own_gk');
	await page.getByRole('article', { name: 'Block Kraft', exact: true }).getByRole('button', { name: 'Übungen hinzufügen' }).click();
	await check(sheet(page, 'Übungen hinzufügen'));
	await page.keyboard.press('Escape');
	await settled(page);
	await page.locator('.ibtn', { hasText: 'Beinpresse' }).click();
	await check(sheet(page, 'Beinpresse'));
	await page.keyboard.press('Escape');
	await settled(page);

	await page.goto('/plan');
	await page.getByRole('button', { name: /^Montag:/ }).click();
	await check(sheet(page, 'Montag'));
	await page.keyboard.press('Escape');
	await settled(page);

	await page.goto('/koerper');
	await page.locator('.tile', { has: page.locator('.k', { hasText: /^Ziel$/ }) }).click();
	await check(sheet(page, 'Größe und Ziel'));
}

for (const [width, height] of [[1280, 800], [700, 900]]) {
	test.describe(`${width} px`, () => {
		test.use({ ...desktop, viewport: { width, height } });
		test(`Sheets liegen ab 640 px mittig und ganz im Bild (${width} × ${height})`, async ({ page }) => {
			const db = await mockApi(page, { preset: presetRoutines() });
			db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 88 };
			await login(page);
			await eachSheet(page, async (loc) => {
				const r = await placed(loc);
				expect(r.l).toBeGreaterThanOrEqual(0);
				expect(r.r).toBeLessThanOrEqual(width);
				expect(r.t).toBeGreaterThanOrEqual(0);
				expect(r.b).toBeLessThanOrEqual(height);
				expect(Math.abs((r.l + r.r) / 2 - width / 2)).toBeLessThanOrEqual(2);
				expect(r.w).toBe(480);
				expect(Math.round(height - r.b)).toBe(16);
			});
		});
	});
}

test.describe('390 px', () => {
	test.use({ ...iphone12 });
	test('Sheets auf dem Handy: unten bündig, volle Breite', async ({ page }) => {
		const db = await mockApi(page, { preset: presetRoutines() });
		db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 88 };
		await login(page);
		const { width, height } = page.viewportSize();
		await eachSheet(page, async (loc) => {
			const r = await placed(loc);
			expect([r.l, r.r]).toEqual([0, width]);
			expect(Math.round(r.b)).toBe(height);
		});
	});
});
