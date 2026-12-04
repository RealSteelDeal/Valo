import { test, expect } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';

// Service Worker (sonst in allen Specs blockiert): Offline-Start über die zwischengespeicherte Start-Seite,
// Seiten online zuerst aus dem Netz, Versionsprüfung nie aus dem Cache.
test.use({ serviceWorkers: 'allow' });

async function controlled(page) {
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
		if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
	});
}

test('Offline-Start: Startseite und verschachtelte Route kommen aus dem Cache des Service Workers', async ({ page, context }) => {
	let offline = false;
	await mockApi(page, { offline: () => offline });
	await login(page);
	await controlled(page);
	offline = true;
	await context.setOffline(true);
	const res = await page.reload();
	expect(res.fromServiceWorker()).toBe(true);
	await expect(page.getByText('Ganzkörper · Krafttag').first()).toBeVisible();
	await page.goto('/einheiten/bearbeiten?neu');
	await expect(page.getByRole('heading', { name: 'Einheit nachtragen' })).toBeVisible();
	await page.goto('/plan');
	await expect(page.getByText('Ganzkörper · Krafttag').first()).toBeVisible();
	await context.setOffline(false);
});

test('Online: Seiten kommen aus dem Netz, nicht aus dem Cache; Versionsdatei geht immer ans Netz', async ({ page, context }) => {
	await mockApi(page);
	await page.goto('/');
	await controlled(page);
	let shells = 0;
	let versions = 0;
	page.on('request', (r) => {
		if (r.resourceType() === 'document') shells++;
		if (r.url().endsWith('/_app/version.json')) versions++;
	});
	// Der Server liefert eine geänderte Start-Seite: Sie muss ankommen (früher: alte index.html bis zum Ablauf).
	// Anfragen des Service Workers sieht nur context.route.
	await context.route((url) => url.pathname === '/', async (route) => {
		const res = await route.fetch();
		const html = (await res.text()).replace('<head>', '<head><meta name="tl-stand" content="neu">');
		return route.fulfill({ response: res, body: html });
	});
	await page.reload();
	await expect(page.locator('meta[name="tl-stand"]')).toHaveCount(1);
	expect(shells).toBeGreaterThan(0);
	const fromSw = await page.evaluate(async () => (await fetch('/_app/version.json')).ok);
	expect(fromSw).toBe(true);
	expect(versions).toBeGreaterThan(0);
});
