import { test, expect, devices } from '@playwright/test';
import { mockApi } from '../helpers/mock-api.js';

// R6 (design.md 2, Name 6. 12. 2026): Name „Valo“ im Titel, Wortmarke mit Bildmarke A auf dem Login,
// Manifest, Icons, Favicons und Startbilder erreichbar.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, locale: 'de-AT' });

for (const scheme of ['light', 'dark']) {
	for (const width of [390, 360]) {
		test(`Login ${width} px ${scheme}: Titel Valo, Wortmarke sichtbar und lesbar`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme });
			await page.setViewportSize({ width, height: 800 });
			await mockApi(page);
			await page.goto('/');
			await expect(page).toHaveTitle('Valo');
			const heading = page.getByRole('heading', { level: 1, name: 'Valo' });
			await expect(heading).toBeVisible();
			const mark = heading.getByRole('img', { name: 'Valo' });
			await expect(mark).toBeVisible();
			const box = await mark.boundingBox();
			expect(box.height).toBeGreaterThanOrEqual(50);
			expect(box.width).toBeLessThanOrEqual(width - 32);
			// Puls und Buchstaben in der Überschriftenfarbe, Scheiben im Akzent des Themes – nie unsichtbar auf dem Grund
			const colors = await mark.evaluate((svg) => {
				const bg = getComputedStyle(document.body).backgroundColor;
				return { text: getComputedStyle(svg).color, disc: getComputedStyle(svg.querySelector('.disc')).fill, bg };
			});
			expect(colors.text).not.toBe(colors.bg);
			expect(colors.disc).not.toBe(colors.bg);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		});
	}
}

test('Manifest, Icons, Favicon und Startbilder sind erreichbar', async ({ page, request }) => {
	await mockApi(page);
	await page.goto('/');
	const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
	const manifest = await (await request.get(manifestHref)).json();
	expect(manifest.name).toBe('Valo');
	expect(manifest.short_name).toBe('Valo');
	const hrefs = [
		...manifest.icons.map((i) => i.src),
		...(await page.locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="apple-touch-startup-image"]').evaluateAll((els) => els.map((e) => e.getAttribute('href'))))
	];
	expect(hrefs.length).toBeGreaterThanOrEqual(5 + 3 + 13);
	for (const href of hrefs) {
		const res = await request.get(href);
		expect(res.status(), href).toBe(200);
		// .ico: die Vite-Vorschau kennt keinen Typ (PocketBase erkennt ihn am Inhalt, static_test.go), daher die Kennung
		if (href.endsWith('.ico')) expect([...(await res.body()).subarray(0, 4)], href).toEqual([0, 0, 1, 0]);
		else expect(res.headers()['content-type'], href).toMatch(/^image\//);
	}
	await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Valo');
});

// Korrektur A40: Seiten mit eigenem Titel (Fehlerseite, Trainingsprofil …) lassen ihn beim Weitergehen nicht stehen.
test('Seitentitel: nach der Fehlerseite und dem Trainingsprofil wieder „Valo“', async ({ page }) => {
	const { login } = await import('../helpers/mock-api.js');
	await mockApi(page);
	await login(page);
	await page.goto('/gibt-es-nicht');
	await expect(page.getByRole('heading', { level: 1, name: 'Seite nicht gefunden' })).toBeVisible();
	await expect(page).not.toHaveTitle('Valo');
	await page.getByRole('link', { name: 'Zur Startseite' }).click();
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	await expect(page).toHaveTitle('Valo');
	await page.goto('/einstellungen/training');
	await expect(page).toHaveTitle('Trainingsprofil · Valo');
	await page.evaluate(() => history.back());
	await expect(page).toHaveTitle('Valo');
});
