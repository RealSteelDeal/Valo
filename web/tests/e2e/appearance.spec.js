import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';
import { weekdayIn } from '../helpers/clock.js';
import { THEME_COLORS } from '../../src/lib/appearanceBoot.js';

// Darstellung (Redesign R3): Modus Automatisch | Hell | Dunkel als Gerätedaten, Startskript in app.html setzt
// data-mode vor dem ersten Rendern, theme-color folgt dem Modus, Tokens und dark:-Variante folgen dem Attribut.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const { light: LIGHT, dark: DARK } = THEME_COLORS.studio;

// Erster Frame (vor dem ersten Malen) und DOMContentLoaded festhalten
const watchBoot = () => {
	window.__first = null;
	const tick = () => {
		if (!document.body) return requestAnimationFrame(tick);
		window.__first = { mode: document.documentElement.getAttribute('data-mode'), bg: getComputedStyle(document.body).backgroundColor };
	};
	requestAnimationFrame(tick);
	document.addEventListener('DOMContentLoaded', () => {
		window.__dcl = {
			mode: document.documentElement.getAttribute('data-mode'),
			metas: [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => [m.getAttribute('content'), m.getAttribute('media')])
		};
	});
};

/** Berechnete Farbe → #rrggbb (über ein Canvas, damit oklch() vergleichbar wird). */
const hexOf = (page, color) => page.evaluate((c) => {
	const cv = document.createElement('canvas');
	cv.width = cv.height = 1;
	const g = cv.getContext('2d');
	g.fillStyle = c;
	g.fillRect(0, 0, 1, 1);
	return '#' + [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((x) => x.toString(16).padStart(2, '0')).join('');
}, color);
const near = (a, b) => [1, 3, 5].every((i) => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) <= 2);
const bodyHex = async (page) => hexOf(page, await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
const state = (page) => page.evaluate(() => ({
	mode: document.documentElement.getAttribute('data-mode'),
	metas: [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.getAttribute('content')),
	stored: localStorage.getItem('tl-appearance')
}));

test('Boot ohne Aufblitzen: erzwungener Modus steht vor dem ersten Frame, gegen das System', async ({ page }) => {
	await mockApi(page);
	await page.addInitScript(watchBoot);
	await page.addInitScript(() => localStorage.setItem('tl-appearance', JSON.stringify({ v: 1, theme: 'studio', mode: 'dark' })));
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('/');
	await page.waitForFunction(() => window.__first);
	const first = await page.evaluate(() => window.__first);
	expect(first.mode).toBe('dark');
	expect(near(await hexOf(page, first.bg), DARK)).toBe(true);
	expect(await page.evaluate(() => window.__dcl)).toEqual({ mode: 'dark', metas: [[DARK, null]] });

	// Umgekehrt: Hell erzwungen bei dunklem System
	await page.addInitScript(() => localStorage.setItem('tl-appearance', JSON.stringify({ v: 1, theme: 'studio', mode: 'light' })));
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.reload();
	await page.waitForFunction(() => window.__first);
	const f2 = await page.evaluate(() => window.__first);
	expect(f2.mode).toBe('light');
	expect(near(await hexOf(page, f2.bg), LIGHT)).toBe(true);
	expect((await state(page)).metas).toEqual([LIGHT]);
});

test('Automatisch folgt dem System live, auch theme-color; dark:-Klassen hängen am Attribut', async ({ page }) => {
	await mockApi(page);
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('/');
	await expect.poll(async () => (await state(page)).mode).toBe('dark');
	expect((await state(page)).metas).toEqual([DARK]);
	expect(near(await bodyHex(page), DARK)).toBe(true);
	await page.emulateMedia({ colorScheme: 'light' });
	await expect.poll(async () => (await state(page)).mode).toBe('light');
	expect((await state(page)).metas).toEqual([LIGHT]);
	expect(near(await bodyHex(page), LIGHT)).toBe(true);

	// Tailwinds dark:-Variante: keine Regel hängt mehr an prefers-color-scheme, alle an [data-mode=dark]
	const rules = await page.evaluate(() => {
		const out = { dark: [], media: [] };
		const walk = (list, inMedia) => {
			for (const r of list) {
				if (r.media && /prefers-color-scheme/.test(r.media.mediaText)) walk(r.cssRules, true);
				else if (r.cssRules) walk(r.cssRules, inMedia);
				if (r.selectorText && /\.dark\\:/.test(r.selectorText)) out.dark.push(r.selectorText);
				if (inMedia && r.selectorText) out.media.push(r.selectorText);
			}
		};
		for (const s of document.styleSheets) { try { walk(s.cssRules, false); } catch { /* fremd */ } }
		return out;
	});
	expect(rules.dark.length).toBeGreaterThan(0);
	for (const sel of rules.dark) expect(sel).toMatch(/data-mode="?'?dark/);
	// Unter prefers-color-scheme steht nur noch der Rückfall der Tokens ohne Attribut (je Theme bzw. Studio-Heute-Karte, R4)
	for (const sel of rules.media) expect(sel).toMatch(/^:root.*?:not\(\[data-mode=/);
});

for (const width of [390, 360]) {
	test(`Einstellungen → Darstellung (${width} px): Wechsel wirkt sofort, bleibt nach Neuladen und Kontowechsel`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page);
		await page.emulateMedia({ colorScheme: 'light' });
		await login(page);
		await page.goto('/einstellungen#darstellung');
		const group = page.getByRole('radiogroup', { name: 'Hell oder dunkel' });
		await expect(group).toBeVisible();
		await expect(group.getByRole('radio', { name: 'Automatisch' })).toHaveAttribute('aria-checked', 'true');
		await expect(page.getByText('Folgt der Einstellung des Geräts, gerade hell.', { exact: false })).toBeVisible();

		// Touch-Ziele und kein horizontaler Scroll
		for (const r of await group.getByRole('radio').all()) {
			const box = await r.boundingBox();
			expect(box.height).toBeGreaterThanOrEqual(44);
		}
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
		// Icon über dem Text (Musterbuch #darst-modus); „Automatisch“ bleibt auch bei 360 px im Polster des Felds
		const fit = await group.evaluate((g) => [...g.querySelectorAll('[role=radio]')].map((b) => {
			const cs = getComputedStyle(b);
			const box = b.getBoundingClientRect();
			const text = [...b.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
			const r = document.createRange();
			r.selectNodeContents(text);
			const t = r.getBoundingClientRect();
			const icon = b.querySelector('svg');
			return {
				label: text.textContent.trim(), overflow: b.scrollWidth > b.clientWidth,
				left: t.left - (box.left + parseFloat(cs.paddingLeft)), right: box.right - parseFloat(cs.paddingRight) - t.right,
				icon: icon ? { h: icon.getBoundingClientRect().height, above: icon.getBoundingClientRect().bottom <= t.top + 1, hidden: icon.getAttribute('aria-hidden') } : null
			};
		}));
		expect(fit.map((f) => f.label)).toEqual(['Automatisch', 'Hell', 'Dunkel']);
		for (const f of fit) {
			expect(f.overflow, f.label).toBe(false);
			expect(f.left, f.label).toBeGreaterThanOrEqual(0);
			expect(f.right, f.label).toBeGreaterThanOrEqual(0);
			expect(f.icon, f.label).toEqual({ h: 16, above: true, hidden: 'true' });
		}
		await expect(page.locator('#darstellung p.mute')).toHaveAttribute('aria-live', 'polite');

		await group.getByRole('radio', { name: 'Dunkel' }).click();
		// sofort, ohne Neuladen (mit dem Kreis des Theme-Wechsels setzt die View Transition den Modus im nächsten Frame, F1 c)
		await expect.poll(async () => (await state(page)).mode).toBe('dark');
		expect((await state(page)).metas).toEqual([DARK]);
		await expect.poll(async () => near(await bodyHex(page), DARK)).toBe(true);
		expect(JSON.parse((await state(page)).stored)).toMatchObject({ v: 1, theme: 'studio', mode: 'dark' });
		await expect(group.getByRole('radio', { name: 'Dunkel' })).toHaveAttribute('aria-checked', 'true');
		await expect(page.getByText('Gilt nur auf diesem Gerät.', { exact: true })).toBeVisible();

		// Neuladen: erster Frame schon dunkel
		await page.addInitScript(watchBoot);
		await page.reload();
		await page.waitForFunction(() => window.__first);
		expect((await page.evaluate(() => window.__first)).mode).toBe('dark');
		await expect(page.getByRole('radiogroup', { name: 'Hell oder dunkel' }).getByRole('radio', { name: 'Dunkel' })).toHaveAttribute('aria-checked', 'true');

		// Zurück auf Automatisch: folgt wieder dem (hellen) System, live auch dem Wechsel
		const group2 = page.getByRole('radiogroup', { name: 'Hell oder dunkel' });
		await group2.getByRole('radio', { name: 'Automatisch' }).click();
		await expect.poll(async () => (await state(page)).mode).toBe('light');
		await page.emulateMedia({ colorScheme: 'dark' });
		await expect(page.getByText('Folgt der Einstellung des Geräts, gerade dunkel.', { exact: false })).toBeVisible();
		expect((await state(page)).metas).toEqual([DARK]);
		await page.emulateMedia({ colorScheme: 'light' });
		await group2.getByRole('radio', { name: 'Dunkel' }).click();
		await expect.poll(async () => (await state(page)).mode).toBe('dark');

		// Anderes Konto auf diesem Gerät: Kontodaten weg, die Darstellung bleibt (Gerätedaten)
		await page.evaluate(() => { localStorage.setItem('tl-owner', 'anderes-konto'); localStorage.setItem('tl-last', '{}'); });
		let loads = 0;
		const onLoad = () => loads++;
		page.on('load', onLoad);
		await page.reload();
		await expect.poll(() => loads).toBe(2);
		page.off('load', onLoad);
		expect(await page.evaluate(() => localStorage.getItem('tl-last'))).toBeNull();
		expect((await state(page)).mode).toBe('dark');
		expect(JSON.parse((await state(page)).stored).mode).toBe('dark');
	});
}

test('Hell erzwingen: die Heute-Karte bleibt die dunkle Umkehrfläche, auch bei dunklem System', async ({ page }) => {
	const p = presetRoutines();
	p.user.notify = { ...(p.user.notify || {}), plan: [{ day: weekdayIn(), time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	await mockApi(page, { preset: p });
	await page.addInitScript(() => localStorage.setItem('tl-appearance', JSON.stringify({ v: 1, theme: 'studio', mode: 'light' })));
	await page.emulateMedia({ colorScheme: 'dark' });
	await login(page);
	const hero = page.locator('.tl-hero').first();
	await expect(hero).toBeVisible();
	const heroBg = await hexOf(page, await hero.evaluate((el) => getComputedStyle(el).getPropertyValue('--background').trim()));
	expect(near(heroBg, DARK)).toBe(true);
	expect(near(await bodyHex(page), LIGHT)).toBe(true);
});

// Redesign R4: Themes Studio, Puls und Klar als Gerätedaten (tl-appearance.theme), Startskript setzt data-theme vor dem
// ersten Rendern, theme-color je Theme und Modus, Heute-Karte nur in Studio als Umkehrfläche.
test('Theme beim Start: gespeichertes Theme steht vor dem ersten Frame, theme-color je Theme und Modus', async ({ page }) => {
	await mockApi(page);
	await page.addInitScript(watchBoot);
	await page.addInitScript(() => {
		const tick = () => {
			if (!document.body) return requestAnimationFrame(tick);
			window.__firstTheme = document.documentElement.getAttribute('data-theme');
		};
		requestAnimationFrame(tick);
	});
	for (const [theme, mode, scheme] of [['puls', 'dark', 'light'], ['klar', 'light', 'dark'], ['klar', 'dark', 'light'], ['puls', 'light', 'dark']]) {
		await page.addInitScript(([t, m]) => localStorage.setItem('tl-appearance', JSON.stringify({ v: 1, theme: t, mode: m })), [theme, mode]);
		await page.emulateMedia({ colorScheme: scheme });
		await page.goto('/');
		await page.waitForFunction(() => window.__first && window.__firstTheme !== undefined);
		const first = await page.evaluate(() => window.__first);
		expect(await page.evaluate(() => window.__firstTheme), `${theme} ${mode}`).toBe(theme);
		expect(first.mode).toBe(mode);
		expect(near(await hexOf(page, first.bg), THEME_COLORS[theme][mode]), `${theme} ${mode}`).toBe(true);
		expect(await page.evaluate(() => window.__dcl.metas)).toEqual([[THEME_COLORS[theme][mode], null]]);
	}
	// Unbekanntes Theme (z. B. eines späteren Stands): Studio, Modus bleibt
	await page.addInitScript(() => localStorage.setItem('tl-appearance', JSON.stringify({ v: 1, theme: 'neu', mode: 'dark' })));
	await page.goto('/');
	await page.waitForFunction(() => window.__first);
	expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('studio');
	expect(near(await bodyHex(page), THEME_COLORS.studio.dark)).toBe(true);
});

for (const width of [390, 360]) {
	test(`Einstellungen → Darstellung (${width} px): Theme-Karten wirken sofort und bleiben nach Neuladen`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page);
		await page.emulateMedia({ colorScheme: 'light' });
		await login(page);
		await page.goto('/einstellungen#darstellung');
		const group = page.getByRole('radiogroup', { name: 'Theme' });
		await expect(group).toBeVisible();
		const radios = group.getByRole('radio');
		await expect(radios).toHaveCount(3);
		await expect(group.getByRole('radio', { name: /Studio/ })).toHaveAttribute('aria-checked', 'true');
		for (const r of await radios.all()) expect((await r.boundingBox()).height).toBeGreaterThanOrEqual(44);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

		await group.getByRole('radio', { name: /Puls/ }).click();
		await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('puls');
		await expect.poll(async () => near(await bodyHex(page), THEME_COLORS.puls.light)).toBe(true);
		expect((await state(page)).metas).toEqual([THEME_COLORS.puls.light]);
		expect(JSON.parse((await state(page)).stored)).toMatchObject({ v: 1, theme: 'puls', mode: 'auto' });
		await expect(group.getByRole('radio', { name: /Puls/ })).toHaveAttribute('aria-checked', 'true');
		await expect(page.locator('#darstellung summary')).toContainText('Puls');

		// Modus wechselt im neuen Theme; Pfeiltaste wählt das nächste Theme
		await page.getByRole('radiogroup', { name: 'Hell oder dunkel' }).getByRole('radio', { name: 'Dunkel' }).click();
		await expect.poll(async () => near(await bodyHex(page), THEME_COLORS.puls.dark)).toBe(true);
		await group.getByRole('radio', { name: /Puls/ }).focus();
		await page.keyboard.press('ArrowDown');
		await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('klar');
		await expect(group.getByRole('radio', { name: /Klar/ })).toBeFocused();
		await expect.poll(async () => near(await bodyHex(page), THEME_COLORS.klar.dark)).toBe(true);
		expect((await state(page)).metas).toEqual([THEME_COLORS.klar.dark]);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

		await page.reload();
		expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('klar');
		await expect(page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: /Klar/ })).toHaveAttribute('aria-checked', 'true');
		expect(JSON.parse((await state(page)).stored)).toMatchObject({ theme: 'klar', mode: 'dark' });
	});
}

test('Puls und Klar hell: die Heute-Karte ist keine Umkehrfläche (nur Studio)', async ({ page }) => {
	const p = presetRoutines();
	p.user.notify = { ...(p.user.notify || {}), plan: [{ day: weekdayIn(), time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	await mockApi(page, { preset: p });
	await page.addInitScript(() => localStorage.setItem('tl-appearance', JSON.stringify({ v: 1, theme: 'puls', mode: 'light' })));
	await page.emulateMedia({ colorScheme: 'dark' });
	await login(page);
	const hero = page.locator('.tl-hero').first();
	await expect(hero).toBeVisible();
	const heroBg = await hexOf(page, await hero.evaluate((el) => getComputedStyle(el).getPropertyValue('--background').trim()));
	expect(near(heroBg, THEME_COLORS.puls.light)).toBe(true);
	expect(near(await bodyHex(page), THEME_COLORS.puls.light)).toBe(true);
});
