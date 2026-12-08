import { test, expect } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';

// Service Worker (sonst in allen Specs blockiert): Offline-Start über die zwischengespeicherte Start-Seite,
// Seiten online zuerst aus dem Netz, Versionsprüfung nie aus dem Cache, statische Dateien aus dem neuesten Stand.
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
	await expect(page.locator('.week[data-week]')).toBeVisible(); // Startseite steht (unabhängig vom Wochentag)
	await page.goto('/einheiten/bearbeiten?neu');
	await expect(page.getByRole('heading', { name: 'Einheit nachtragen' })).toBeVisible();
	await page.goto('/plan');
	await expect(page.getByText('Ganzkörper · Krafttag').first()).toBeVisible();
	await context.setOffline(false);
});

test('Online: Seiten kommen aus dem Netz, nicht aus dem Cache', async ({ page, context }) => {
	await mockApi(page);
	await page.goto('/');
	await controlled(page);
	let shells = 0;
	page.on('request', (r) => { if (r.resourceType() === 'document') shells++; });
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
});

test('Versionsdatei geht nie über den Cache des Service Workers', async ({ page, context }) => {
	await mockApi(page);
	await page.goto('/');
	await controlled(page);
	let next = null;
	await context.route('**/_app/version.json', (route) => (next
		? route.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: next }) })
		: route.continue()));
	const read = () => page.evaluate(async () => (await (await fetch('/_app/version.json', { cache: 'no-store' })).json()).version);
	const first = await read();
	expect(first).toMatch(/^\d+$/);
	// Der Service Worker beantwortet die Anfrage nicht selbst (kein respondWith) …
	const res = page.waitForResponse((r) => r.url().endsWith('/_app/version.json'));
	await read();
	expect((await res).fromServiceWorker()).toBe(false);
	// … und ein neuer Stand am Server kommt sofort an, auch nach einem früheren Abruf.
	next = 'neuer-stand';
	expect(await read()).toBe('neuer-stand');
});

test('Zwei Stände im Cache: statische Dateien aus dem eigenen, Chunks einer alten Seite aus dem vorigen', async ({ page, context }) => {
	await mockApi(page);
	await page.goto('/');
	await controlled(page);
	const icon = await page.evaluate(async () => (await fetch('/icon.svg')).text());
	// Wie nach einem Update: Der vorige Stand wurde vor dem eigenen angelegt und hat eine andere Fassung derselben
	// Datei (caches.match allein würde sie liefern) sowie einen Chunk, den es nur dort gibt.
	await page.evaluate(async () => {
		const current = (await caches.keys()).find((k) => k.startsWith('shell-'));
		const own = await caches.open(current);
		const entries = [];
		for (const req of await own.keys()) entries.push([req, await own.match(req)]);
		await caches.delete(current);
		const prev = await caches.open('shell-1');
		await prev.put('/icon.svg', new Response('voriger-stand', { headers: { 'content-type': 'image/svg+xml' } }));
		await prev.put('/_app/immutable/chunks/nur-im-vorigen.js', new Response('export const alt = 1;', { headers: { 'content-type': 'text/javascript' } }));
		const again = await caches.open(current);
		for (const [req, res] of entries) await again.put(req, res);
	});
	await context.setOffline(true);
	const read = (url) => page.evaluate(async (u) => (await fetch(u)).text(), url);
	expect(await read('/icon.svg')).toBe(icon);
	expect(await read('/_app/immutable/chunks/nur-im-vorigen.js')).toBe('export const alt = 1;');
	await context.setOffline(false);
});
