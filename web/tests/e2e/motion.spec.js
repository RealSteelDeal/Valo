import { test, expect } from '@playwright/test';
import { mockApi, login, goToStep, startRoutine } from '../helpers/mock-api.js';

// Bewegung (Konzept docs/konzepte/animationen.md): Endzustände normal und mit „Bewegung reduzieren“. Geprüft wird,
// dass die Bewegung einmal kommt, wieder geht und nichts verdeckt; die Werte selbst prüfen die Unit-Tests.
const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });

// Zählt die View Transitions der Seite (A1, F1), ohne sie zu ändern.
async function countTransitions(page) {
	await page.addInitScript(() => {
		window.__vt = 0;
		const orig = document.startViewTransition?.bind(document);
		if (orig) document.startViewTransition = (cb) => { window.__vt++; return orig(cb); };
	});
}
const transitions = (page) => page.evaluate(() => window.__vt);

test('A1: Unterseite mit Übergang, Tab-Wechsel sofort; die Tab-Leiste steht still', async ({ page }) => {
	await countTransitions(page);
	await mockApi(page);
	await login(page);
	await expect(page.locator('nav.tabbar')).toHaveCSS('view-transition-name', 'tl-tabbar');
	const before = await transitions(page);
	await page.getByRole('link', { name: 'Körper' }).click();
	await expect(page).toHaveURL(/\/koerper/);
	expect(await transitions(page)).toBe(before); // Tab → Tab
	await page.getByRole('link', { name: 'Einstellungen' }).click();
	await page.getByRole('link', { name: /Routinen & Wochenplan/ }).first().click();
	await expect(page).toHaveURL(/\/plan/);
	expect(await transitions(page)).toBe(before + 1);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('A1/F1 reduziert: Übergänge nur als kurze Überblendung, Theme-Wechsel ohne View Transition', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await countTransitions(page);
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen#darstellung');
	const before = await transitions(page);
	await page.getByRole('radio', { name: 'Dunkel' }).click();
	await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
	expect(await transitions(page)).toBe(before);
	await expect(page.locator('html')).not.toHaveAttribute('data-vt', /./);
});

test('F1: Theme-Wechsel als Überblendung, danach ohne Markierung', async ({ page }) => {
	await countTransitions(page);
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen#darstellung');
	const before = await transitions(page);
	const target = (await page.locator('html').getAttribute('data-mode')) === 'dark' ? 'Hell' : 'Dunkel';
	await page.getByRole('radio', { name: target }).click();
	await expect(page.locator('html')).toHaveAttribute('data-mode', target === 'Hell' ? 'light' : 'dark');
	expect(await transitions(page)).toBe(before + 1);
	await expect(page.locator('html')).not.toHaveAttribute('data-vt', /./);
});

test('B1/B2: der eben erfasste Satz zeichnet seinen Haken, danach steht er still', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	const set = item(page, 'Beinpresse').locator('[aria-label^="Satz 1"]');
	await set.click();
	await expect(set).toHaveClass(/\bjust\b/);
	await expect(set.locator('.tl-draw')).toHaveCount(1);
	await expect(set).not.toHaveClass(/\bjust\b/, { timeout: 3000 });
	await expect(set).toHaveAttribute('aria-pressed', 'true');
});

test('B1 reduziert: keine Fläche, kein Zeichnen; der Satz ist sofort erfasst', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	const set = item(page, 'Beinpresse').locator('[aria-label^="Satz 1"]');
	await set.click();
	await expect(set).toHaveAttribute('aria-pressed', 'true');
	expect(await set.evaluate((el) => getComputedStyle(el, '::before').animationName)).toBe('none');
	expect(await set.locator('.tl-draw path, .tl-draw polyline').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
});

test('B3/E9: Pausenbalken läuft über scaleX, Rückgängig-Hinweis zeigt seine Restzeit', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await item(page, 'Latzug').locator('[aria-label="Satz 1"]').click(); // Ende des Supersatzes: Pause
	await expect(page.locator('.rest.show')).toBeVisible();
	const bar = page.locator('.rest .rb span');
	expect(await bar.evaluate((el) => getComputedStyle(el).animationName)).toMatch(/rest-left$/);
	await expect(page.locator('[data-undo-toast] .left')).toHaveCount(1);
	// Ende der Pause: „Weiter mit …“ 600 ms, dabei nicht bedienbar, danach weg
	for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Pause 15 Sekunden kürzer' }).click();
	await expect(page.locator('.rest.show')).toHaveCount(0, { timeout: 4000 });
	await expect(page.locator('.rend')).toHaveCount(0);
});

test('A3: Aufklappen und Zuklappen enden im richtigen Zustand, auch reduziert', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.goto('/koerper');
	for (const reduce of ['no-preference', 'reduce']) {
		await page.emulateMedia({ reducedMotion: reduce });
		const d = page.locator('details.disclosure').first();
		await d.locator('summary').click();
		await expect(d).toHaveAttribute('open', '');
		await d.locator('summary').click();
		await expect(d).not.toHaveAttribute('open', '');
	}
});

test('D6: Segment-Fläche gleitet und verschwindet danach; reduziert springt sie', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen#darstellung');
	const seg = page.getByRole('radiogroup', { name: /Hell oder dunkel/ });
	await seg.getByRole('radio', { name: 'Hell' }).click();
	await seg.getByRole('radio', { name: 'Dunkel' }).click();
	await expect(seg.locator('.tl-seg-thumb')).toHaveCount(0, { timeout: 2000 });
	await expect(seg.getByRole('radio', { name: 'Dunkel' })).toHaveAttribute('aria-checked', 'true');
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seg.getByRole('radio', { name: 'Hell' }).click();
	await expect(seg.locator('.tl-seg-thumb')).toHaveCount(0);
});

test('D8: Gewicht heute – die Zeile leuchtet einmal grün, der Haken zeichnet sich', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.getByLabel('Gewicht heute in kg').fill('80,5');
	await page.getByRole('button', { name: 'Eintragen' }).click();
	const row = page.locator('a.bodyrow');
	await expect(row).toHaveClass(/tl-glow/);
	await expect(row.locator('.okc.tl-draw')).toHaveCount(1);
	await expect(row).not.toHaveClass(/tl-glow/, { timeout: 3000 });
});

test('Moment der Startseite nur einmal: tl-moments merkt den Tag, ein zweiter Besuch läuft still', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-moments') || '{}').day)).toBeTruthy();
	const first = await page.evaluate(() => localStorage.getItem('tl-moments'));
	await page.reload();
	await page.getByRole('heading', { name: 'Diese Woche' }).waitFor();
	await expect(page.locator('.today-card .tl-trace')).toHaveCount(0);
	expect(JSON.parse(await page.evaluate(() => localStorage.getItem('tl-moments'))).day).toBe(JSON.parse(first).day);
});
