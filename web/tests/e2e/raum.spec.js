import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions, startRoutine, goToStep, openMore } from '../helpers/mock-api.js';

// Raum und Leben (space.js, Lukas 28. 12. 2026 „Stufe 3: Lebendig“): Seite tritt hinter dem Sheet zurück, Karten neigen sich,
// Reiter und Schritte blättern um, nach dem Öffnen läuft einmal etwas von selbst; „Bewegung reduzieren“ ohne das alles.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT', colorScheme: 'dark' });

const record = () => {
	window.__anims = [];
	const animate = Element.prototype.animate;
	Element.prototype.animate = function (...args) {
		window.__anims.push({ id: args[1]?.id || '', cls: this.getAttribute?.('class') || '', el: this.tagName, n: args[1]?.iterations ?? 1 });
		return animate.apply(this, args);
	};
};
const ids = (page, id) => page.evaluate((k) => window.__anims.filter((a) => a.id === k).length, id);
// Fester Montag mit geplanter Kraft-Einheit: an Tagen ohne Termin zeigt Start keine Heute-Karte (rot am Di., 29. 12. 2026)
const MON = '2026-12-28T10:00:00Z';
const ago = (d) => new Date(Date.parse(MON) - d * 864e5).toISOString();
async function open(page, list = [2, 7, 9, 14]) {
	const sessions = presetSessions(list.map((d) => ({ started: ago(d), sets: [{ key: 'bp', kg: 50 + d, reps: 10 }], cardio: [{ phase: 'ausdauer', role: 'ausdauer', device: 'rad', minutes: 25 }] })));
	await mockApi(page, { preset: { ...presetRoutines(), ...sessions } });
	await page.clock.setFixedTime(new Date(MON));
	await page.addInitScript(record);
	await login(page);
	await expect(page.locator('main[data-depth]')).toHaveCount(1);
}

test('Seite tritt hinter dem Sheet zurück, feste Leisten bleiben stehen, danach ist alles aufgeräumt', async ({ page }) => {
	await open(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	const foot = page.locator('.stepnav, nav.foot, .foot').first();
	const place = async () => { const b = await foot.boundingBox(); return b && Math.round(b.y); };
	const before = await place();
	await openMore(page, 'Beinpresse');
	await expect(page.locator('html[data-recede] .recede-pane')).toHaveCount(1);
	await page.waitForTimeout(600);
	expect(await page.evaluate(() => document.querySelector('main').getBoundingClientRect().width)).toBeLessThan(375);
	expect(Math.abs((await place()) - before)).toBeLessThan(45); // mit der Seite verkleinert, nicht um die Scrollhöhe versetzt
	await page.keyboard.press('Escape');
	await expect(page.locator('html[data-recede]')).toHaveCount(0);
	await expect(page.locator('.recede-pane')).toHaveCount(0);
	expect(await page.evaluate(() => { const m = document.querySelector('main'); return [m.style.clipPath, m.style.transformOrigin, getComputedStyle(m).transform, m.hasAttribute('data-hold')]; })).toEqual(['', '', 'none', false]);
	expect(await place()).toBe(before);
});

test('Lange Seite: Das Zurücktreten verbreitert das Layout nicht, das Sheet bleibt im Bild', async ({ page }) => {
	await open(page);
	await page.goto('/plan/uebungen');
	await page.getByRole('button', { name: 'Neu', exact: false }).first().click();
	const sheet = page.getByRole('dialog');
	await expect(sheet).toBeVisible();
	await page.waitForTimeout(900);
	const b = await sheet.boundingBox();
	expect(Math.round(b.y + b.height)).toBe(page.viewportSize().height);
	expect(await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth])).toEqual([390, 390]);
});

test('Kein seitliches Scrollen, während Blöcke kippen und Akkordeons aufklappen', async ({ page }) => {
	await open(page);
	for (const url of ['/', '/plan', '/plan/uebungen', '/verlauf', '/koerper', '/einstellungen', '/datenschutz']) {
		await page.goto(url);
		await expect(page.locator('main[data-depth]')).toHaveCount(1);
		const widest = await page.evaluate(async () => {
			let w = 0;
			const look = () => { w = Math.max(w, document.documentElement.scrollWidth); };
			document.querySelectorAll('main details > summary').forEach((s, i) => { if (i < 6) s.click(); });
			for (let y = 0, i = 0; i < 12; i++, y += 260) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); look(); }
			return w;
		});
		expect(widest, url).toBeLessThanOrEqual(390);
	}
});

test('Kennzahlen rollen auch bei zwei schnellen Wechseln sichtbar', async ({ page }) => {
	await open(page, [7, 14, 14.02, 21, 21.02, 21.04]); // letzte Woche 1 Einheit, davor 2, davor 3
	await page.goto('/verlauf');
	await page.getByRole('button', { name: 'Vorherige Woche' }).click(); // „Diese Woche“ ist eine andere Karte, vergangene Wochen teilen sich eine
	await page.locator('.tl-kpi-value').first().scrollIntoViewIfNeeded(); // zählt beim Erscheinen erst einmal hoch
	await expect(page.locator('.tl-kpi-value[data-counted]:not([data-counting])').first()).toBeAttached();
	await page.evaluate(() => {
		window.__rolls = [];
		new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.classList?.contains('roll')) window.__rolls.push(n.style.color); }))).observe(document.body, { childList: true, subtree: true });
	});
	await page.evaluate(async () => {
		const prev = document.querySelector('.pbtn');
		prev.click();
		await new Promise((r) => setTimeout(r, 90));
		prev.click();
	});
	await expect.poll(() => page.evaluate(() => window.__rolls.length)).toBeGreaterThan(1);
	expect((await page.evaluate(() => window.__rolls)).filter((c) => /, 0\)$|transparent/.test(c))).toEqual([]);
	await expect(page.locator('.rolling')).toHaveCount(0);
});

test('Reiter im Verlauf blättern um; der Inhalt ist sofort bedienbar', async ({ page }) => {
	await open(page);
	await page.goto('/verlauf');
	await expect(page.locator('main[data-depth]')).toHaveCount(1);
	await page.waitForTimeout(900);
	const before = await ids(page, 'depth-turn');
	await page.getByRole('tab', { name: 'Übungen' }).click();
	await expect.poll(() => ids(page, 'depth-turn')).toBe(before + 1);
	await expect(page.getByRole('tab', { name: 'Übungen' })).toHaveAttribute('aria-selected', 'true');
});

test('Karte neigt sich beim Berühren und steht nach dem Loslassen wieder gerade', async ({ page }) => {
	await open(page);
	const card = page.locator('.today-card').first();
	const b = await card.boundingBox();
	await page.waitForTimeout(1200);
	const fire = (type) => card.evaluate((el, [t, x, y]) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y })), [type, b.x + b.width - 30, b.y + 30]);
	await fire('pointerdown');
	await expect.poll(() => card.evaluate((el) => getComputedStyle(el).transform)).toContain('matrix3d');
	await fire('pointerup');
	await expect.poll(() => card.evaluate((el) => getComputedStyle(el).transform)).toMatch(/^none$|^matrix\(1, 0, 0, 1, 0, 0\)$/);
});

test('Nach dem Öffnen läuft es einmal von selbst und steht nach rund 5 s still, ein zweiter Besuch bleibt ruhig', async ({ page }) => {
	await open(page);
	await page.waitForTimeout(5600);
	const all = await page.evaluate(() => window.__anims);
	expect(all.filter((a) => a.id === 'depth-live').length).toBeGreaterThan(0);
	expect(all.filter((a) => a.n > 6 || a.n === Infinity)).toEqual([]);
	const running = () => page.evaluate(() => document.querySelector('main').getAnimations({ subtree: true }).filter((a) => a.playState === 'running').map((a) => a.id || a.animationName || a.effect?.target?.className));
	expect(await running()).toEqual([]);
	await page.getByRole('link', { name: 'Plan' }).first().click();
	await expect(page).toHaveURL(/\/plan/);
	await page.getByRole('link', { name: 'Start' }).first().click();
	await expect(page.locator('.today-card')).toBeVisible();
	await page.waitForTimeout(700);
	expect(await page.locator('.glare').count()).toBe(0);
});

test.describe('reduziert', () => {
	test.use({ reducedMotion: 'reduce' });
	test('Bewegung reduzieren: weder Zurücktreten noch Neigen, Umblättern oder Licht; das Relief bleibt', async ({ page }) => {
		await open(page);
		expect(await page.locator('.today-card').first().evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe('none');
		await page.waitForTimeout(2000);
		await startRoutine(page);
		await goToStep(page, 'Beinpresse');
		await openMore(page, 'Beinpresse');
		await expect(page.locator('.recede-pane')).toHaveCount(0);
		await page.keyboard.press('Escape');
		// Druck zeigt nur der Schatten: die Taste bleibt stehen
		const nav = page.locator('.stepnav .nav').last();
		const b = await nav.boundingBox();
		await page.mouse.move(b.x + 20, b.y + 20);
		await page.mouse.down();
		expect(await nav.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).f)).toBe(0);
		await page.mouse.up();
		expect(await page.evaluate(() => window.__anims.filter((a) => a.id.startsWith('depth-')).length)).toBe(0);
		expect(await page.locator('.glare').count()).toBe(0);
	});
});
