import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';
import { routineFingerprint } from '../../src/lib/plantrace.js';
import { allMediaUrls } from '../../src/lib/mediaWarm.js';
import { MEDIA_BY_KEY, MEDIA_ITEMS, mediaUrl } from '../../src/lib/media.js';

// Vorschläge 1–3 (23. 12. 2026): Bilder der Routine von heute vorab, „Kraft · von Anfang bis heute“, gelernte Dauer.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const MONDAY = new Date('2026-12-07T08:00:00Z'); // Montag 9:00 in Wien
const daysAgo = (n, h = 16) => new Date(MONDAY.getTime() - n * 86400000 + (h - 9) * 3600000).toISOString();

function monday() {
	const p = presetRoutines();
	p.user.notify = { ...(p.user.notify || {}), plan: [{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	return p;
}

test.describe('Bereit fürs Studio', () => {
	test.use({ serviceWorkers: 'allow' });

	async function controlled(page) {
		await page.evaluate(async () => {
			await navigator.serviceWorker.ready;
			if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
		});
	}
	const cached = (page) => page.evaluate(async () => (await (await caches.open('media')).keys()).map((r) => new URL(r.url).pathname).filter((p) => p.startsWith('/media/')));

	test('Start holt die Übungsbilder der Routine von heute, ohne Hinweis; ohne Netz stehen sie in der Einheit', async ({ page, context }) => {
		await page.clock.setFixedTime(MONDAY);
		await mockApi(page, { preset: monday() });
		await login(page);
		await controlled(page);
		const want = MEDIA_ITEMS[MEDIA_BY_KEY.bp.dir].frames.map((f) => mediaUrl(f).split('?')[0]); // ganze Folge der Beinpresse
		await expect.poll(async () => { const have = await cached(page); return want.filter((f) => !have.includes(f)); }, { timeout: 15000 }).toEqual([]);
		await expect(page.locator('[data-hint="media_missing"]')).toHaveCount(0);
		await context.setOffline(true);
		const ok = await page.evaluate(async () => (await fetch((await (await caches.open('media')).keys())[0].url)).ok);
		expect(ok).toBe(true);
		await context.setOffline(false);
	});

	// Ganzer Katalog (1. 1. 2027): Tauschen, freie Einheit und Katalog zeigen auch ohne Empfang Bilder
	test('Start holt danach alle übrigen Übungsbilder; ohne Netz zeigt der Katalog eine Übung außerhalb des Plans', async ({ page, context }) => {
		test.slow();
		await page.clock.setFixedTime(MONDAY);
		await mockApi(page, { preset: monday() });
		const order = [];
		context.on('request', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/media/')) order.push(u.pathname); });
		await login(page);
		await controlled(page);
		const all = allMediaUrls().map((u) => u.split('?')[0]);
		await expect.poll(async () => { const have = new Set(await cached(page)); return all.filter((f) => !have.has(f)).length; }, { timeout: 60000 }).toBe(0);
		// die ganze Routine von heute vor dem ersten Bild, das nur im Katalog steht
		const today = MEDIA_ITEMS[MEDIA_BY_KEY.bp.dir].frames.map((f) => order.indexOf(mediaUrl(f).split('?')[0]));
		const other = order.indexOf(all.at(-1));
		expect(Math.min(...today)).toBeGreaterThanOrEqual(0);
		expect(Math.max(...today), 'die Routine von heute kommt zuerst').toBeLessThan(other);
		// Seite einmal mit Netz öffnen (Mock-API), dann das Netz weg
		await page.goto('/plan/uebungen');
		await context.setOffline(true);
		await page.getByRole('searchbox').fill('glute bridge');
		await page.getByText('Hüftheben am Boden (Glute Bridge)').first().click();
		await expect(page.getByRole('dialog').getByRole('img', { name: /Strichzeichnung/ }).first()).toBeVisible();
		await expect(page.getByText('Bild noch nicht geladen')).toHaveCount(0);
		await context.setOffline(false);
	});

	test('Abgemeldet lädt die Startseite (Anmelden) keine Übungsbilder', async ({ page }) => {
		await mockApi(page);
		await page.goto('/');
		await controlled(page);
		await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
		await page.waitForTimeout(2500); // länger als der Anlauf von Start (1,5 s)
		expect(await cached(page)).toEqual([]);
	});

	test('Läuft eine Einheit, lädt Start den übrigen Katalog nicht', async ({ page }) => {
		await page.clock.setFixedTime(MONDAY);
		await mockApi(page, { preset: monday() });
		// Die letzten Bilder des Katalogs warten, bis die Einheit läuft
		const all = allMediaUrls().map((u) => u.split('?')[0]);
		const late = new Set(all.slice(-60));
		let asked = 0;
		let release;
		const started = new Promise((r) => (release = r));
		await page.context().route((url) => late.has(url.pathname), async (route) => { asked++; await started; await route.fallback(); });
		await login(page);
		await controlled(page);
		await expect.poll(() => asked, { timeout: 15000 }).toBeGreaterThan(0);
		await page.getByRole('button', { name: /^Starten: / }).first().click();
		await expect(page).toHaveURL(/\/einheit/);
		release();
		await page.waitForTimeout(3000); // die Einheit holt ihre eigenen Bilder nach 1,5 s
		const have = await cached(page);
		expect(all.filter((p) => !have.includes(p)).length, 'der Rest des Katalogs bleibt liegen').toBeGreaterThan(20);
	});

	test('Im Datensparmodus lädt Start nichts von selbst', async ({ page }) => {
		await page.clock.setFixedTime(MONDAY);
		await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } }));
		await mockApi(page, { preset: monday() });
		await login(page);
		await controlled(page);
		await expect(page.locator('[data-hint="media_missing"]')).toBeVisible({ timeout: 15000 });
		await page.waitForTimeout(1500);
		expect((await cached(page)).length).toBeLessThan(10); // höchstens, was Start selbst zeigt
	});

	test('Fehlen Bilder nach dem Versuch, sagt Start es mit „Jetzt laden“; danach ist die Zeile weg', async ({ page, context }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
		await page.clock.setFixedTime(MONDAY);
		let broken = true;
		let last = Date.now();
		await context.route((url) => url.pathname.startsWith('/media/'), (route) => { last = Date.now(); return broken ? route.abort() : route.fallback(); });
		await mockApi(page, { preset: monday() });
		await login(page);
		await controlled(page);
		const row = page.locator('[data-hint="media_missing"]');
		await expect(row).toBeVisible({ timeout: 15000 });
		await expect(row).toContainText(/\d+ Bilder? für heute fehl(t|en) noch/);
		await expect(row).toContainText('Jetzt laden');
		const box = await row.boundingBox();
		expect(box.height).toBeGreaterThanOrEqual(44);
		// Start versucht es von selbst bis zu zweimal (Service Worker übernimmt, 1,5 s nach dem Laden); erst danach ist der Tipp dran
		await expect.poll(() => Date.now() - last, { timeout: 15000 }).toBeGreaterThan(2000);
		broken = false;
		await row.click();
		await expect(row).toHaveCount(0, { timeout: 15000 });
		expect((await cached(page)).length).toBeGreaterThan(5);
	});
});

test('Ohne Service Worker (z. B. erster Aufruf): kein Vorabladen, kein Hinweis', async ({ page }) => {
	await page.clock.setFixedTime(MONDAY);
	const media = [];
	page.on('request', (r) => { if (new URL(r.url()).pathname.startsWith('/media/')) media.push(r.url()); });
	await mockApi(page, { preset: monday() });
	await login(page);
	await page.waitForTimeout(2500);
	await expect(page.locator('[data-hint="media_missing"]')).toHaveCount(0);
	// die Seite selbst zeigt höchstens die Vorschaubilder von heute, nie ganze Folgen
	const bp = MEDIA_ITEMS[MEDIA_BY_KEY.bp.dir].frames.map((f) => mediaUrl(f).split('?')[0]);
	expect(bp.filter((p) => media.some((u) => new URL(u).pathname === p)).length).toBeLessThan(bp.length);
});

test('Dauer lernt mit: Start und Plan zeigen den Median der letzten Einheiten, der Info-Knopf erklärt es', async ({ page }) => {
	await page.clock.setFixedTime(MONDAY);
	const p = monday();
	const rv = routineFingerprint(p.templates.find((t) => t.id === 'own_gk'));
	const s = (n, duration_min) => ({ started: daysAgo(n), kind: 'kraft', title: 'Ganzkörper · Krafttag', template: 'own_gk', duration_min, plan_trace: { v: 1, rv } });
	await mockApi(page, { preset: { ...p, ...presetSessions([s(21, 92), s(14, 96), s(7, 94)]) } });
	await login(page);
	const card = page.locator('.today-card');
	await expect(card.locator('.meta').first()).toContainText('ca.\u00a095\u00a0min');
	const info = card.getByRole('button', { name: 'Warum: ca.\u00a095\u00a0min' });
	await info.click();
	await expect(page.getByTestId('dur-why')).toHaveText(/^Warum ca\.\s95\smin\?So lange hast du die letzten 3\sMale meist gebraucht\. Gerechnet wären es ca\.\s\d+\smin\.$/);
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('dur-why')).toHaveCount(0);
	await page.goto('/plan');
	await expect(page.getByText('ca.\u00a095\u00a0min').first()).toBeVisible();
});

test('Dauer ohne genug eigene Einheiten: gerechneter Wert ohne Info-Knopf', async ({ page }) => {
	await page.clock.setFixedTime(MONDAY);
	const p = monday();
	const rv = routineFingerprint(p.templates.find((t) => t.id === 'own_gk'));
	await mockApi(page, { preset: { ...p, ...presetSessions([{ started: daysAgo(7), kind: 'kraft', title: 'Ganzkörper · Krafttag', template: 'own_gk', duration_min: 95, plan_trace: { v: 1, rv } }]) } });
	await login(page);
	const card = page.locator('.today-card');
	await expect(card.locator('.meta').first()).toContainText(/ca\.\s\d+\smin/);
	await expect(card.locator('.meta').first()).not.toContainText('95');
	await expect(card.getByRole('button', { name: /^Warum: ca\./ })).toHaveCount(0);
});

test.describe('Kraft · von Anfang bis heute', () => {
	const sessions = () => presetSessions([
		{ started: daysAgo(120), kind: 'kraft', title: 'Ganzkörper', sets: [{ key: 'bp', kg: 40, reps: 8 }, { key: 'lz', kg: 30, reps: 10 }] },
		{ started: daysAgo(60), kind: 'kraft', title: 'Ganzkörper', sets: [{ key: 'bp', kg: 50, reps: 8 }, { key: 'lz', kg: 35, reps: 10 }] },
		{ started: daysAgo(10), kind: 'kraft', title: 'Ganzkörper', sets: [{ key: 'bp', kg: 60, reps: 8 }, { key: 'lz', kg: 40, reps: 10 }] },
		{ started: daysAgo(3), kind: 'kraft', title: 'Ganzkörper', sets: [{ key: 'bp', kg: 62.5, reps: 8 }, { key: 'lz', kg: 42.5, reps: 9 }] }
	]);

	test('zeigt je Übung Anfang und heute mit Zuwachs, Zeile öffnet den Verlauf der Übung', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
		await page.clock.setFixedTime(MONDAY);
		await mockApi(page, { preset: { ...presetRoutines(), ...sessions() } });
		await login(page);
		await page.goto('/verlauf');
		const card = page.getByTestId('strength-journey');
		await expect(card).toBeVisible();
		await expect(card.getByRole('heading')).toContainText('Kraft · von Anfang bis heute');
		await expect(card.getByRole('heading')).toContainText('seit 9.8.2026');
		const row = card.getByRole('button', { name: /^Beinpresse: am Anfang/ });
		await expect(row).toContainText('Am Anfang 40\u00a0kg × 8 · jetzt 62,5\u00a0kg × 8');
		await expect(row).toContainText('+22,5\u00a0kg');
		expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
		await expect(card.getByTestId('journey-line')).toHaveText(/\.$/);
		const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
		expect(over).toBeLessThanOrEqual(0);
		await row.click();
		await expect(page.getByRole('dialog')).toContainText('Beinpresse');
	});

	test('fehlt, solange alles in den letzten 4 Wochen liegt', async ({ page }) => {
		await page.clock.setFixedTime(MONDAY);
		const few = presetSessions([
			{ started: daysAgo(10), kind: 'kraft', title: 'Ganzkörper', sets: [{ key: 'bp', kg: 60, reps: 8 }] },
			{ started: daysAgo(3), kind: 'kraft', title: 'Ganzkörper', sets: [{ key: 'bp', kg: 62.5, reps: 8 }] }
		]);
		await mockApi(page, { preset: { ...presetRoutines(), ...few } });
		await login(page);
		await page.goto('/verlauf');
		await expect(page.getByRole('heading', { name: 'Verlauf' }).first()).toBeVisible();
		await expect(page.getByTestId('strength-journey')).toHaveCount(0);
	});

	test('„Erfolge zeigen“ aus: Werte ja, kein Trainer-Satz', async ({ page }) => {
		await page.clock.setFixedTime(MONDAY);
		const p = presetRoutines();
		p.user.progress = { ...(p.user.progress || {}), show: false };
		await mockApi(page, { preset: { ...p, ...sessions() } });
		await login(page);
		await page.goto('/verlauf');
		await expect(page.getByTestId('strength-journey')).toBeVisible();
		await expect(page.getByTestId('journey-line')).toHaveCount(0);
	});
});
