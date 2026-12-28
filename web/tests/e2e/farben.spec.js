import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';
import { weekdayIn } from '../helpers/clock.js';
import { colorTokens, choiceOf, appearanceCss, swatchHex } from '../../src/lib/color.js';

// Redesign R5: eigene Farben unter Einstellungen → Darstellung. Nachgemessen wird im Browser: die Tokens am <html>
// (ungeschichtetes <style id="tl-colors"> gewinnt gegen @layer tokens) und die gerenderten Pixel der Vorschau.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const YELLOW = '#e6c200';
const ROLE_TOKENS = ['--primary', '--primary-foreground', '--primary-ink', '--primary-soft', '--info', '--on-info', '--info-ink', '--info-soft', '--icon-bg', '--icon', '--chart-1'];
const SURFACES = ['--background', '--card', '--muted', '--surface-raised'];
const SOFTS = ['--primary-soft', '--info-soft', '--icon-soft', '--success-soft', '--destructive-soft', '--warning-soft', '--record-soft'];

/** Tokens am <html> und je Token die gerenderte Farbe als 8-Bit-RGB (über ein Canvas, wie der Bildschirm sie zeigt). */
const measure = (page, names) => page.evaluate((names) => {
	const cs = getComputedStyle(document.documentElement);
	const cv = document.createElement('canvas');
	cv.width = cv.height = 1;
	const g = cv.getContext('2d', { willReadFrequently: true });
	const rgb = (c) => { g.clearRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)]; };
	return Object.fromEntries(names.map((n) => { const v = cs.getPropertyValue(n).trim(); return [n, { v, rgb: rgb(v) }]; }));
}, names);
/** Zwei Farbangaben gleich, wie gerendert (tokens.css ist minimiert: „oklch(55% .23 290)“ statt „oklch(0.55 0.23 290)“). */
const rgbOf = (page, c) => page.evaluate((c) => { const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)].join(); }, c);
const tokenRgb = async (page, name) => (await measure(page, [name]))[name].rgb.join();
// WCAG 2.2 aus 8-Bit-sRGB
const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

/** Gemessene Regeln der eigenen Farbe: Fläche ≥ 3 : 1, Schrift darauf ≥ 4,5, Text in der Farbe ≥ 4,5 auf allen Flächen und Tönungen. */
async function checkRendered(page, label) {
	const t = await measure(page, [...ROLE_TOKENS, ...SURFACES, ...SOFTS]);
	const bad = [];
	const need = (a, b, min) => { const r = ratio(t[a].rgb, t[b].rgb); if (r < min) bad.push(`${label}: ${a} auf ${b} ${r.toFixed(2)}`); };
	for (const s of [...SURFACES, ...SOFTS]) { need('--primary', s, 3); need('--primary-ink', s, 4.5); need('--info-ink', s, 4.5); need('--icon', s, 3); }
	need('--primary-foreground', '--primary', 4.5);
	need('--on-info', '--info', 4.5);
	for (const s of ['--background', '--card', '--muted']) need('--chart-1', s, 3);
	expect(bad).toEqual([]);
	return t;
}

async function openColors(page) {
	await page.goto('/einstellungen/darstellung');
	return toColors(page);
}

const COLORS_LINK = { name: /^Farben anpassen/ };
async function toColors(page) {
	await page.getByRole('link', COLORS_LINK).click();
	const box = page.locator('[data-colors]');
	await expect(box).toBeVisible();
	return box;
}

/** Eine Seite zurück zu „Darstellung“, dort wählen und wieder zu den Farben. */
async function pickAppearance(page, group, name) {
	await page.getByRole('link', { name: 'Zurück', exact: true }).click();
	await page.getByRole('radiogroup', { name: group }).getByRole('radio', { name }).click();
	return toColors(page);
}

test('Eigene Farbe: Hinweis, nachgemessen hell und dunkel, nach Neuladen vor dem ersten Frame, Zurücksetzen mit Rückgängig', async ({ page }) => {
	await mockApi(page);
	await page.emulateMedia({ colorScheme: 'light' });
	await login(page);
	const box = await openColors(page);
	const rows = box.locator('fieldset[data-color-role]');
	await expect(rows).toHaveCount(4);
	await expect(rows.locator('legend .name')).toHaveText(['Akzent', 'Hinweise', 'Icons', 'Diagramme']);
	// „Wie Akzent“ nur bei Hinweisen und Icons, „Eigene“ am Ende jeder Zeile
	await expect(box.locator('[data-color-role=info] .sw').first()).toContainText('Wie Akzent');
	await expect(box.locator('[data-color-role=icon] .sw').first()).toContainText('Wie Akzent');
	await expect(box.locator('[data-color-role=accent] .sw', { hasText: 'Wie Akzent' })).toHaveCount(0);
	for (const r of await rows.all()) await expect(r.locator('.sw').last()).toContainText('Eigene');
	await expect(box.getByRole('button', { name: 'Zurücksetzen' })).toBeDisabled();
	const before = (await measure(page, ['--primary']))['--primary'].v;

	// „Eigene“ startet bei der gewählten Farbe der Rolle (wie ihr Swatch), nicht bei einer festen Farbe
	await expect(box.getByLabel('Akzent: eigene Farbe')).toHaveValue(swatchHex('studio', 'light', 'accent', 'orange', {}));
	await expect(box.getByLabel('Icons: eigene Farbe')).toHaveValue(swatchHex('studio', 'light', 'icon', 'accent', {}));

	// Ziehen im Farbwähler („input“ ohne „change“): Swatch und Vorschau folgen, gespeichert wird noch nichts
	await box.getByLabel('Akzent: eigene Farbe').evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, '#3366ff');
	await expect(box.locator('[data-color-role=accent] .sw.own')).toHaveClass(/\bon\b/);
	await expect.poll(() => box.locator('[data-preview=light]').evaluate((el) => el.style.getPropertyValue('--primary')))
		.toBe(colorTokens('studio', 'light', choiceOf('studio', { accent: { custom: '#3366ff' } }))['--primary']);
	expect(await page.evaluate(() => localStorage.getItem('tl-appearance-css'))).toBeNull();
	expect((await measure(page, ['--primary']))['--primary'].v).toBe(before);

	// Eigene Farbe Gelb als Akzent: nachgeregelt, Hinweis auf Warnung/Bestwert, Badge
	await box.getByLabel('Akzent: eigene Farbe').fill(YELLOW);
	const accent = box.locator('[data-color-role=accent]');
	await expect(accent.locator('[data-note=similar]')).toHaveText('Ähnlich wie die Farbe für Warnung und Bestwert – besser eine andere wählen.');
	await expect(accent.locator('[data-note=adjusted]')).toContainText('Für gute Lesbarkeit im Hellmodus dunkler angepasst.');
	await expect(accent.locator('.notes')).toHaveAttribute('aria-live', 'polite');
	const want = { light: colorTokens('studio', 'light', choiceOf('studio', { accent: { custom: YELLOW } })), dark: colorTokens('studio', 'dark', choiceOf('studio', { accent: { custom: YELLOW } })) };
	await expect.poll(async () => (await measure(page, ['--primary']))['--primary'].v).toBe(want.light['--primary']);
	expect(want.light['--primary']).not.toBe(before);
	const light = await checkRendered(page, 'hell');
	expect(light['--primary-ink'].v).toBe(want.light['--primary-ink']);
	expect(await page.evaluate(() => localStorage.getItem('tl-appearance-css'))).toBe(appearanceCss({ studio: { accent: { custom: YELLOW } } }));

	// Vorschau hell und dunkel: Kontrast-Badge stimmt mit dem gemessenen Knopf überein (nie mehr versprochen)
	for (const m of ['light', 'dark']) {
		const pv = box.locator(`[data-preview=${m}]`);
		const badge = pv.locator('.pvbadge');
		await expect(badge).toContainText(/AA · \d,\d : 1/);
		const shown = +(await badge.textContent()).match(/(\d,\d) : 1/)[1].replace(',', '.');
		const [fg, bg] = await pv.locator('.pvbtn').evaluate((el) => {
			const cv = document.createElement('canvas'); cv.width = cv.height = 1;
			const g = cv.getContext('2d');
			const rgb = (c) => { g.clearRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)]; };
			const cs = getComputedStyle(el);
			return [rgb(cs.color), rgb(cs.backgroundColor)];
		});
		const knopf = ratio(fg, bg);
		expect(knopf).toBeGreaterThanOrEqual(4.5);
		expect(shown).toBeGreaterThanOrEqual(4.5);
		expect(shown).toBeLessThanOrEqual(knopf + 0.05);
	}

	// Dunkel: dieselbe Wahl, eigene Werte des Modus
	await pickAppearance(page, 'Hell oder dunkel', 'Dunkel');
	await expect.poll(async () => (await measure(page, ['--primary']))['--primary'].v).toBe(want.dark['--primary']);
	await checkRendered(page, 'dunkel');

	// Neuladen: das Startskript setzt die eigenen Farben vor dem ersten Frame (ohne Rechnen)
	await page.addInitScript(() => {
		requestAnimationFrame(() => {
			window.__firstPrimary = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
			window.__firstStyle = document.getElementById('tl-colors')?.textContent.length || 0;
		});
	});
	await page.reload();
	await page.waitForFunction(() => window.__firstPrimary);
	expect(await page.evaluate(() => window.__firstPrimary)).toBe(want.dark['--primary']);
	expect(await page.evaluate(() => window.__firstStyle)).toBeGreaterThan(100);
	// Seite davor: die Zeile nennt den Stand
	await page.getByRole('link', { name: 'Zurück', exact: true }).click();
	await expect(page.getByRole('link', COLORS_LINK)).toContainText('Eigene');

	// Zurücksetzen: Vorgaben sofort, 5 s Rückgängig stellt die eigene Farbe wieder her
	const box2 = await toColors(page);
	await box2.getByRole('button', { name: 'Zurücksetzen' }).click();
	const dflt = await rgbOf(page, colorTokens('studio', 'dark')['--primary']);
	await expect.poll(() => tokenRgb(page, '--primary')).toBe(dflt);
	expect(await page.evaluate(() => localStorage.getItem('tl-appearance-css'))).toBeNull();
	await expect(box2.getByRole('button', { name: 'Zurücksetzen' })).toBeDisabled();
	await expect(page.getByText('Farben zurückgesetzt')).toBeVisible();
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(async () => (await measure(page, ['--primary']))['--primary'].v).toBe(want.dark['--primary']);
	await expect(box2.getByRole('button', { name: 'Zurücksetzen' })).toBeEnabled();
});

test('Palette je Theme: Wahl gilt nur im eigenen Theme, Theme-Karte zeigt sie, Heute-Karte (Studio hell) mit den Dunkel-Werten', async ({ page }) => {
	const p = presetRoutines();
	p.user.notify = { ...(p.user.notify || {}), plan: [{ day: weekdayIn(), time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	await mockApi(page, { preset: p });
	await page.emulateMedia({ colorScheme: 'light' });
	await login(page);
	const box = await openColors(page);
	// Studio: Hinweise „Wie Akzent“, Akzent Blau
	await box.locator('[data-color-role=accent] [data-choice=blau] input').check();
	await box.locator('[data-color-role=info] [data-choice=accent] input').check();
	const ch = choiceOf('studio', { accent: 'blau', info: 'accent' });
	await expect.poll(async () => (await measure(page, ['--info']))['--info'].v).toBe(colorTokens('studio', 'light', ch)['--info']);
	expect((await measure(page, ['--primary']))['--primary'].v).toBe(colorTokens('studio', 'light', ch)['--primary']);
	await expect(box.locator('[data-color-role=accent] [data-choice=blau] input')).toBeChecked();
	// Palette ohne Hinweis
	await expect(box.locator('.note')).toHaveCount(0);
	// Vorschau der Studio-Karte in der Theme-Wahl folgt der eigenen Farbe
	const pv = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--pv-studio-primary').trim());
	expect(pv).toBe(colorTokens('studio', 'light', ch)['--primary']);

	// Puls hat eigene Farben (Vorgabe), Studio behält seine Wahl
	await pickAppearance(page, 'Design', /Puls/);
	await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('puls');
	const pulsDefault = await rgbOf(page, colorTokens('puls', 'light')['--primary']);
	await expect.poll(() => tokenRgb(page, '--primary')).toBe(pulsDefault);
	await expect(box.locator('[data-color-role=accent] [data-choice=violett] input')).toBeChecked();
	await expect(box.getByRole('button', { name: 'Zurücksetzen' })).toBeDisabled();
	await pickAppearance(page, 'Design', /Studio/);
	await expect.poll(async () => (await measure(page, ['--primary']))['--primary'].v).toBe(colorTokens('studio', 'light', ch)['--primary']);
	expect(JSON.parse(await page.evaluate(() => localStorage.getItem('tl-appearance'))).colors).toEqual({ studio: { accent: 'blau', info: 'accent' } });

	// Startseite: Heute-Karte ist in Studio hell eine Umkehrfläche – dort gelten die eigenen Dunkel-Werte
	await page.goto('/');
	const hero = page.locator('.tl-hero').first();
	await expect(hero).toBeVisible();
	expect(await hero.evaluate((el) => getComputedStyle(el).getPropertyValue('--primary').trim())).toBe(colorTokens('studio', 'dark', ch)['--primary']);
	expect(await hero.evaluate((el) => getComputedStyle(el).getPropertyValue('--info').trim())).toBe(colorTokens('studio', 'dark', ch)['--info']);
});

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`Farben (${width} px, ${scheme}): Touch-Ziele ≥ 44 px, kein horizontaler Scroll, Vorschau nebeneinander`, async ({ page }) => {
			await page.setViewportSize({ width, height: 844 });
			await mockApi(page);
			await page.emulateMedia({ colorScheme: scheme });
			await login(page);
			const box = await openColors(page);
			await box.getByLabel('Icons: eigene Farbe').fill('#1b1b3a');
			await expect(box.locator('[data-color-role=icon] .note').first()).toBeVisible();
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
			const small = await box.evaluate((el) => [...el.querySelectorAll('input, button')]
				.filter((x) => x.offsetParent)
				.map((x) => { const r = x.getBoundingClientRect(); return { l: x.getAttribute('aria-label') || x.value || x.textContent.trim(), w: r.width, h: r.height }; })
				.filter((r) => r.w < 44 || r.h < 44));
			expect(small).toEqual([]);
			const [a, b] = await box.locator('[data-preview]').all();
			const [ra, rb] = [await a.boundingBox(), await b.boundingBox()];
			expect(Math.abs(ra.y - rb.y)).toBeLessThan(1);
			expect(ra.x + ra.width).toBeLessThanOrEqual(rb.x);
			// Badge passt in die Vorschau, Text läuft nicht über
			for (const pv of [a, b]) expect(await pv.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
		});
	}
}
