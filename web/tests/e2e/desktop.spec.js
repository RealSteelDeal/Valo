import { test, expect } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Desktop-Fassungen (Mockups Desk*, 8. 12. 2026): ab 1024 px Navigation links statt unten, Inhalt in zwei Spalten;
// darunter bleibt alles wie am Handy.
const PAGES = [
	['/', '.week'],
	['/verlauf', null],
	['/plan', '#routinen'],
	['/koerper', null],
	['/einstellungen', '.profcard']
];

test('Desktop 1280 px: Navigation links, zwei Spalten, kein seitliches Scrollen', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await page.setViewportSize({ width: 1280, height: 860 });
	await login(page);
	for (const [path] of PAGES) {
		await page.goto(path);
		const nav = page.locator('nav.tabbar');
		await expect(nav).toBeVisible();
		const nb = await nav.boundingBox();
		expect(nb.x).toBe(0);
		expect(Math.round(nb.width)).toBe(220);
		expect(nb.height).toBeGreaterThan(800);
		// Zeilen der Navigation ≥ 44 px, der aktive Tab ist markiert
		for (const a of await nav.locator('a').all()) expect((await a.boundingBox()).height).toBeGreaterThanOrEqual(44);
		const main = await page.locator('main').boundingBox();
		expect(main.x).toBeGreaterThanOrEqual(220);
		const cols = page.locator('main .tl-cols > .tl-col');
		if (await cols.count()) {
			await expect(cols).toHaveCount(2);
			const [a, b] = [await cols.nth(0).boundingBox(), await cols.nth(1).boundingBox()];
			expect(Math.abs(a.y - b.y)).toBeLessThan(2);
			expect(b.x).toBeGreaterThan(a.x + a.width);
		}
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	}
	await expect(page.locator('nav.tabbar a[aria-current="page"]')).toHaveText('Einstellungen');
});

test('Handy 390 px: Tab-Leiste unten, eine Spalte', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await page.setViewportSize({ width: 390, height: 844 });
	await login(page);
	await page.goto('/plan');
	const nb = await page.locator('nav.tabbar').boundingBox();
	expect(nb.y + nb.height).toBeGreaterThan(830);
	expect(nb.width).toBe(390);
	expect(await page.locator('main .tl-col').first().evaluate((el) => getComputedStyle(el).display)).toBe('contents');
});
