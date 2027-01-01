import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';

// Service Worker (sonst in allen Specs blockiert): Offline-Start über die zwischengespeicherte Start-Seite,
// Seiten sofort aus der Start-Seite dieses Stands (auch online), Versionsprüfung nie aus dem Cache, statische Dateien aus dem neuesten Stand.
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
	await expect(page.getByText('Ganzkörper · Kraft').first()).toBeVisible();
	await context.setOffline(false);
});

test('Online: Seiten kommen sofort aus der Start-Seite dieses Stands, ohne auf das Netz zu warten', async ({ page, context }) => {
	await mockApi(page);
	await page.goto('/');
	await controlled(page);
	// Eine Start-Seite am Server, die erst nach 10 s antwortet, hält den Start nicht auf (vorher bis zu 4 s).
	// Anfragen des Service Workers sieht nur context.route.
	let asked = 0;
	await context.route((url) => url.pathname === '/', async (route) => {
		asked++;
		await new Promise((r) => setTimeout(r, 10000));
		return route.continue().catch(() => {});
	});
	const t0 = Date.now();
	const res = await page.reload();
	expect(res.fromServiceWorker()).toBe(true);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	expect(Date.now() - t0).toBeLessThan(4000);
	expect(asked).toBe(0);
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

// Code-Review 23. 12. 2026, SW-01: ein Link auf eine Datei zeigt die Datei, nicht die Start-Seite der App
test('Navigation auf eine Datei (Lizenztext) liefert die Datei, auch mit Service Worker', async ({ page }) => {
	await mockApi(page);
	await page.goto('/');
	await controlled(page);
	const res = await page.goto('/fotos/LICENSES.md');
	expect(res.status()).toBe(200);
	const text = await res.text();
	expect(text).not.toContain('<!doctype html');
	expect(text).toContain('Unsplash');
});

// Reste zu Paket D (SW-02): zwei echte Stände. Der neue Service Worker ist der gebaute mit anderer Versionsnummer, er
// installiert sich also wirklich und legt seinen eigenen Cache an; das Neuladen muss auf ihn warten. Eigener kleiner
// Server, weil Playwright die Abfrage des Browsers nach einem neuen Service Worker nicht abfängt.
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' };
async function twoVersions() {
	const root = fileURLToPath(new URL('../../build/', import.meta.url));
	const old = JSON.parse(readFileSync(join(root, '_app/version.json'), 'utf8')).version;
	const st = { next: false, old, held: null, release: null };
	st.held = new Promise((r) => (st.release = r));
	const server = createServer(async (req, res) => {
		const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
		if (path.startsWith('/api/')) { res.writeHead(503).end(); return; }
		let file = join(root, path === '/' ? 'index.html' : path);
		if (!existsSync(file) || !statSync(file).isFile()) file = existsSync(`${file}.html`) ? `${file}.html` : join(root, 'index.html');
		let body = readFileSync(file);
		if (st.next && path === '/service-worker.js') { await st.held; body = body.toString().replaceAll(old, 'stand-2'); }
		if (st.next && path === '/_app/version.json') body = JSON.stringify({ version: 'stand-2' });
		res.writeHead(200, { 'content-type': TYPES[file.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(body);
	});
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	return { st, url: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); return new Promise((r) => server.close(r)); } };
}

test('Update mit zwei Ständen: neu geladen wird erst, wenn der neue Service Worker steht', async ({ browser }) => {
	const srv = await twoVersions();
	const context = await browser.newContext({ baseURL: srv.url, serviceWorkers: 'allow', locale: 'de-AT', timezoneId: 'Europe/Vienna' });
	const page = await context.newPage();
	try {
		await page.clock.install();
		await mockApi(page);
		await login(page);
		await controlled(page);
		await page.evaluate(() => { window.__alterStand = true; });
		const old = () => page.evaluate(() => window.__alterStand === true);
		srv.st.next = true;
		await page.clock.fastForward('01:05');
		await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
		await page.waitForTimeout(1500);
		expect(await old()).toBe(true); // der neue Worker ist noch unterwegs: kein Neuladen in den alten Stand
		const loaded = page.waitForEvent('load');
		srv.st.release();
		await loaded;
		await expect(page.locator('.week[data-week]')).toBeVisible();
		expect(await old()).toBe(false);
		expect(await page.evaluate(() => caches.keys())).toContain('shell-stand-2');
	} finally {
		srv.st.release();
		await context.close();
		await srv.close();
	}
});
