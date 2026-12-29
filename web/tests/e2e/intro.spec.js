import { test, expect, devices } from '@playwright/test';
import { INTRO_BRIDGE } from '../../src/lib/intro.js';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Startanimation „Glut“ (src/lib/intro.js): nur in der installierten Web-App und der iPhone-App, einmal je Sitzung, beginnt im Bild des
// statischen Startbilds, bleibt bis die App bereit ist (mindestens INTRO_MIN_MS), verschwindet dann bzw. beim Antippen,
// reduziert nur Ausblenden.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const standalone = () => Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true, configurable: true });
// Erster Frame mit <body>: wie steht die Fläche da?
const watchFirst = () => {
	const tick = () => {
		const el = document.getElementById('tl-intro');
		if (!el) return requestAnimationFrame(tick);
		const cs = getComputedStyle(el);
		const r = el.querySelector('svg.m').getBoundingClientRect();
		window.__intro = { display: cs.display, opacity: Number(cs.opacity), bg: cs.backgroundColor, w: r.width, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
	};
	requestAnimationFrame(tick);
};
// Jede Animation der Startfläche, die je lief: Puls und Name dauern unter 1 s und sind unter Last schon vorbei,
// bevor der Test nachsieht (CI mit 4 Workern, WebKit); die Ereignisse kommen auch, wenn kein Frame dazwischen lag
const watchAnims = () => {
	window.__introSeen = [];
	const seen = (e) => { if (e.animationName.startsWith('tl-intro') && !window.__introSeen.includes(e.animationName)) window.__introSeen.push(e.animationName); };
	document.addEventListener('animationstart', seen, true);
	document.addEventListener('animationend', seen, true);
};
// Alle Texte der Ladezeile mit Zeitpunkt (der schnelle Start aus dem Cache am iPhone zeigte nur „Bereit“, 14. 12. 2026).
// Zeitpunkt beim Setzen des Texts, nicht über einen MutationObserver: setzt die Startfläche den Text innerhalb einer langen
// Aufgabe der App, meldet der Observer ihn erst an deren Ende, und der gemessene Abstand zum nächsten Schritt schrumpft
// (WebKit in der CI: 436 statt 500 ms, 19. 12. 2026).
const watchTexts = () => {
	window.__introTexts = [];
	const t0 = performance.now();
	const desc = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
	Object.defineProperty(Node.prototype, 'textContent', {
		...desc,
		set(v) {
			const intro = this.matches?.('#tl-intro .t span');
			// der erste Text steht schon im HTML
			if (intro && !window.__introTexts.length) window.__introTexts.push({ text: desc.get.call(this), at: Math.round(performance.now() - t0) });
			desc.set.call(this, v);
			if (!intro) return;
			const last = window.__introTexts.at(-1);
			if (last.text !== v) window.__introTexts.push({ text: v, at: Math.round(performance.now() - t0) });
		}
	});
};
const introAnimations = (page) => page.evaluate(() => document.getAnimations().filter((a) => a.animationName?.startsWith('tl-intro')).map((a) => a.animationName).sort());

async function start(page, { install = true } = {}) {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	if (install) await page.addInitScript(standalone);
	await page.addInitScript(watchFirst);
	await page.addInitScript(watchTexts);
	await page.addInitScript(watchAnims);
}

test('installiert: beginnt im Startbild, Puls, Name und Ladezeile, danach weg; beim Neuladen nicht noch einmal', async ({ page }) => {
	await start(page);
	await page.goto('/');
	await page.waitForFunction(() => window.__intro);
	const vp = page.viewportSize();
	const first = await page.evaluate(() => window.__intro);
	expect(first.display).toBe('block');
	expect(first.opacity).toBe(1);
	expect(first.bg).toBe('rgb(20, 20, 19)');
	// Bildmarke mittig, 30 % der kurzen Kante (wie scripts/brand.mjs); Toleranz für den Schlag
	expect(Math.abs(first.cx - vp.width / 2)).toBeLessThan(2);
	expect(Math.abs(first.cy - vp.height / 2)).toBeLessThan(2);
	expect(Math.abs(first.w - 0.3 * Math.min(vp.width, vp.height))).toBeLessThan(0.3 * vp.width * 0.08);
	await expect.poll(() => page.evaluate(() => window.__introSeen)).toEqual(expect.arrayContaining(['tl-intro-run', 'tl-intro-up']));
	// Ausblenden erst, wenn die App bereit ist, nicht nach fester Zeit
	expect(await introAnimations(page)).not.toContain('tl-intro-out');
	// Wortmarke unter der Marke, Ladezeile darunter; meldet am Ende „Bereit“, wenn die App alles geladen hat
	const pos = await page.evaluate(() => {
		const b = (s) => document.querySelector(`#tl-intro ${s}`).getBoundingClientRect();
		return { m: b('.m').bottom, w: b('.w').top, wb: b('.w').bottom, t: b('.t').top };
	});
	expect(pos.w).toBeGreaterThan(pos.m - 4);
	expect(pos.t).toBeGreaterThan(pos.wb);
	await expect(page.locator('#tl-intro .t span').first()).toHaveText('Bereit', { timeout: 4000 });
	// jeder Schritt stand der Reihe nach da, auch wenn die App schneller fertig war, jeder mindestens 500 ms
	const texts = await page.evaluate(() => window.__introTexts);
	expect(texts.map((x) => x.text)).toEqual(['Wird geladen', 'Anmeldung prüfen', 'Daten abgleichen', 'Plan für heute laden', 'Bereit']);
	for (let i = 2; i < texts.length; i++) expect(texts[i].at - texts[i - 1].at).toBeGreaterThanOrEqual(480);
	// Darunter lädt die App ohne zu warten
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await expect(page.locator('#tl-intro')).toHaveCount(0, { timeout: 6000 });
	expect(await page.evaluate(() => document.documentElement.hasAttribute('data-intro'))).toBe(false);
	expect(await introAnimations(page)).toEqual([]);

	await page.reload();
	await page.waitForFunction(() => document.readyState === 'complete');
	await expect(page.locator('#tl-intro')).toHaveCount(0);
	expect(await page.evaluate(() => sessionStorage.getItem('tl-intro'))).toBe('1');
});

test.describe('Statusleiste „default“: Fenster beginnt unter der Statusleiste', () => {
	// iPhone 12: Bildschirm 390 × 844, Statusleiste 47 pt; das Startbild deckt den ganzen Bildschirm
	// (Playwright setzt mit isMobile den Bildschirm gleich dem Fenster, daher die Höhe über ein Init-Skript)
	test.use({ viewport: { width: 390, height: 797 } });

	test('Marke steht auf der Bildschirmmitte des Startbilds, Statusleiste dunkel, danach wieder wie die Darstellung', async ({ page }) => {
		await page.addInitScript(() => Object.defineProperty(Screen.prototype, 'height', { get: () => 844, configurable: true }));
		await start(page);
		await page.goto('/');
		await page.waitForFunction(() => window.__intro);
		const first = await page.evaluate(() => window.__intro);
		expect(Math.abs(first.cx - 195)).toBeLessThan(1);
		expect(Math.abs(first.cy - (844 / 2 - 47))).toBeLessThan(1);
		expect(Math.abs(first.w - 0.3 * 390)).toBeLessThan(0.5);
		const color = () => page.evaluate(() => document.querySelector('meta[name=theme-color]').content);
		expect(await color()).toBe('#141413');
		await page.locator('#tl-intro').dispatchEvent('pointerdown');
		await expect(page.locator('#tl-intro')).toHaveCount(0);
		expect(await color()).toBe('#fcfcfc');
	});
});

test('Antippen überspringt sofort', async ({ page }) => {
	await start(page);
	await page.goto('/');
	await page.waitForFunction(() => window.__intro);
	await page.locator('#tl-intro').dispatchEvent('pointerdown');
	await expect(page.locator('#tl-intro')).toHaveCount(0);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('im Browser-Tab keine Startanimation', async ({ page }) => {
	await start(page, { install: false });
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await expect(page.locator('#tl-intro')).toHaveCount(0);
	expect(await page.evaluate(() => sessionStorage.getItem('tl-intro'))).toBeNull();
});

test('Bewegung reduzieren: nichts bewegt sich, die Fläche blendet nur aus', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await start(page);
	await page.goto('/');
	await page.waitForFunction(() => window.__intro);
	expect(await introAnimations(page)).toEqual([]);
	expect(await page.evaluate(() => getComputedStyle(document.querySelector('#tl-intro svg.m')).transform)).toBe('none');
	await expect(page.locator('#tl-intro')).toHaveCount(0, { timeout: 6000 });
});

test('iPhone-App: steht im Startbild, bis die Seite gezeichnet ist, meldet sich und läuft dann ganz', async ({ page }) => {
	await start(page, { install: false });
	await page.addInitScript((name) => {
		window.__posted = [];
		const postMessage = (m) => {
			const runs = document.getAnimations().filter((a) => a.animationName?.startsWith('tl-intro'));
			window.__posted.push({ m, wait: document.documentElement.hasAttribute('data-intro-wait'), at: Math.max(0, ...runs.map((a) => a.currentTime ?? 0)) });
			// wie MainViewController.swift: Startbild weg, dann los
			if (m === 'shown') setTimeout(() => window.__tlIntroGo?.(), 1000);
		};
		window.webkit = { messageHandlers: { [name]: { postMessage } } };
	}, INTRO_BRIDGE);
	await page.goto('/');
	await page.waitForFunction(() => window.__posted.length);
	const vp = page.viewportSize();
	const first = await page.evaluate(() => window.__intro);
	expect(first.display).toBe('block');
	expect(Math.abs(first.cx - vp.width / 2)).toBeLessThan(1);
	expect(Math.abs(first.cy - vp.height / 2)).toBeLessThan(1);
	expect(Math.abs(first.w - 0.3 * 0.46209 * Math.max(vp.width, vp.height))).toBeLessThan(0.5);
	// bis zur Meldung ist nichts von der Animation abgelaufen
	expect(await page.evaluate(() => window.__posted[0])).toEqual({ m: 'shown', wait: true, at: 0 });
	expect(await page.evaluate(() => document.getAnimations().find((a) => a.animationName === 'tl-intro-run').playState)).toBe('paused');
	await expect.poll(() => page.evaluate(() => window.__introSeen)).toEqual(expect.arrayContaining(['tl-intro-run', 'tl-intro-up']));
	await expect(page.locator('#tl-intro')).toHaveCount(0, { timeout: 7000 });
	const texts = await page.evaluate(() => window.__introTexts.map((x) => x.text));
	expect(texts).toEqual(['Wird geladen', 'Anmeldung prüfen', 'Daten abgleichen', 'Plan für heute laden', 'Bereit']);
	expect(await page.evaluate(() => window.__posted.map((x) => x.m))).toEqual(['shown', 'done']);
	expect(await page.evaluate(() => [...document.documentElement.attributes].filter((a) => a.name.startsWith('data-intro')).length)).toBe(0);
});
