import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';

// Tiefe und Bewegung (depth.js, Lukas 18. 12. 2026: Tiefe 3, Eingang B, Scrollen 3): Übersichtsseiten mit Eingang und
// Scroll-Bewegung, Einheit und Formulare nur mit Tiefe, „Bewegung reduzieren“ ohne Bewegung.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT', colorScheme: 'dark' });

const recordAnims = () => {
	window.__anims = [];
	const animate = Element.prototype.animate;
	Element.prototype.animate = function (...args) {
		const a = animate.apply(this, args);
		window.__anims.push({ id: args[1]?.id || '', cls: this.getAttribute?.('class') || this.tagName });
		return a;
	};
};
const anims = (page) => page.evaluate(() => window.__anims);
const longPage = (page) => page.evaluate(() => {
	const main = document.querySelector('main');
	for (let i = 0; i < 6; i++) main.append(Object.assign(document.createElement('div'), { className: 'card tl-test-block', style: 'height: 260px; margin-top: 16px' }));
});
const blockState = (page) => page.evaluate(() => [...document.querySelectorAll('.tl-test-block')].map((b) => ({ t: b.style.transform, o: b.style.opacity })));

async function start(page) {
	await mockApi(page, { preset: presetRoutines() });
	await page.addInitScript(recordAnims);
	await login(page);
}

test('Tiefe 3: Karten mit Schatten, Tab-Leiste und Titelleiste aus Milchglas, Licht von oben', async ({ page }) => {
	await start(page);
	await page.goto('/einstellungen');
	const card = page.locator('.card, [data-slot="card"], .tl-acc').first();
	await expect(card).toBeVisible();
	expect(await card.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe('none');
	const glass = (sel) => page.locator(sel).evaluate((el) => getComputedStyle(el).backdropFilter || getComputedStyle(el).webkitBackdropFilter);
	expect(await glass('nav.tabbar')).toContain('blur');
	expect(await glass('.tl-mini-bar')).toContain('blur');
	expect(await page.evaluate(() => getComputedStyle(document.body).backgroundImage)).toContain('radial-gradient');
});

test('Scrollen 3: Blöcke unter dem Rand stehen tiefer und blasser und steigen beim Scrollen herein; Kopf blendet weg', async ({ page }) => {
	await start(page);
	await page.goto('/einstellungen');
	await expect(page.locator('main[data-depth]')).toHaveCount(1);
	await longPage(page);
	await expect.poll(async () => (await blockState(page)).at(-1)?.o).toBe('0.4');
	expect((await blockState(page)).at(-1).t).toBe('perspective(900px) translateY(34px) rotateX(-8deg)');
	await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
	await expect.poll(async () => (await blockState(page)).at(-1)?.t).toBe('');
	const head = await page.locator('.tl-page-head').evaluate((el) => +el.style.opacity);
	expect(head).toBe(0);
});

test('Eingang B: beim ersten Öffnen zuerst die Hauptkarte, ein zweites Öffnen ohne Eingang; Verlauf zählt und zeichnet', async ({ page }) => {
	const ago = (d) => new Date(Date.now() - d * 864e5).toISOString();
	const preset = presetSessions([0, 2, 7, 9, 14, 16].map((d) => ({ started: ago(d), sets: [{ key: 'bp', kg: 50 + d, reps: 10 }], cardio: [{ phase: 'ausdauer', role: 'ausdauer', device: 'rad', minutes: 25 }] })));
	await mockApi(page, { preset: { ...presetRoutines(), ...preset } });
	await page.addInitScript(recordAnims);
	await login(page);
	await page.goto('/verlauf');
	await expect(page.locator('main[data-depth]')).toHaveCount(1);
	await expect.poll(async () => (await anims(page)).filter((a) => a.id === 'depth-entry').length).toBeGreaterThan(1);
	await expect(page.locator('.tl-kpi-value[data-counted]').first()).toBeAttached();
	await page.getByText('Ausdauer pro Woche', { exact: true }).click();
	await expect.poll(async () => (await anims(page)).filter((a) => a.id === 'depth-draw').length).toBeGreaterThan(0);
	await page.getByRole('link', { name: 'Start' }).first().click();
	await expect(page).toHaveURL(/\/$/);
	await page.evaluate(() => { window.__anims = []; });
	await page.getByRole('link', { name: 'Verlauf' }).first().click();
	await expect(page.locator('main[data-depth]')).toHaveCount(1);
	await page.waitForTimeout(300);
	expect((await anims(page)).filter((a) => a.id === 'depth-entry')).toEqual([]);
});

test('Einheit und Formulare: nur Tiefe, keine Eingangs- und Scroll-Bewegung', async ({ page }) => {
	await start(page);
	for (const path of ['/plan/routine', '/koerper/aktivitaet']) {
		await page.goto(path);
		await expect(page.locator('main').first()).toBeVisible();
		await expect(page.locator('main[data-depth]')).toHaveCount(0);
	}
});

test('Trainingsprofil und Sicherheit: Eingang und Scrollen, Felder stehen still (Lukas 18. 12.)', async ({ page }) => {
	await start(page);
	for (const path of ['/einstellungen/training', '/einstellungen/sicherheit']) {
		await page.goto(path);
		await expect(page.locator('main[data-depth]')).toHaveCount(1);
		const moved = await page.evaluate(() => [...document.querySelectorAll('main input:not([type=checkbox]):not([type=radio]), main select, main textarea')].filter((f) => {
			for (let el = f; el && el.tagName !== 'MAIN'; el = el.parentElement) if (el.style.transform) return true;
			return false;
		}).length);
		expect(moved, path).toBe(0);
	}
});

test.describe('reduziert', () => {
	test.use({ reducedMotion: 'reduce' });
	test('keine Bewegung: nichts tiefer, kein Eingang, Kopf bleibt; Tiefe und Milchglas bleiben', async ({ page }) => {
		await start(page);
		await page.goto('/einstellungen');
		await expect(page.locator('main[data-depth]')).toHaveCount(1);
		await longPage(page);
		await page.waitForTimeout(200);
		expect((await blockState(page)).every((b) => !b.t && !b.o)).toBe(true);
		await page.evaluate(() => scrollTo(0, 300));
		await page.waitForTimeout(100);
		expect(await page.locator('.tl-page-head').evaluate((el) => el.style.opacity)).toBe('');
		expect((await anims(page)).filter((a) => a.id?.startsWith('depth-'))).toEqual([]);
		expect(await page.locator('nav.tabbar').evaluate((el) => getComputedStyle(el).backdropFilter)).toContain('blur');
	});
});

// Landkarte 19. 12. 2026: Die Anmeldung ist eine Formularseite – nichts darauf bleibt blass oder verschoben, auch die
// Links unter dem Formular („Mit Einladungscode registrieren“ in derselben Farbe wie „Passwort vergessen?“).
test('Anmeldung: keine Scroll-Bewegung, Links unter dem Formular voll sichtbar', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await page.goto('/');
	await expect(page.locator('[data-register]')).toBeVisible();
	await page.waitForTimeout(800);
	const styled = await page.evaluate(() => [...document.querySelectorAll('.login-wrap, .login-wrap > *')].filter((e) => e.style.opacity || e.style.transform).map((e) => e.className));
	expect(styled).toEqual([]);
	const color = (sel) => page.locator(sel).evaluate((e) => getComputedStyle(e).color);
	expect(await color('[data-register]')).toBe(await color('.forgot'));
});
