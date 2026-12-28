import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Bewegung, Schnitt M1 (docs/konzepte/animationen.md): je Baustein die Bewegung normal und mit „Bewegung reduzieren“
// (keine Bewegung, Endzustand sofort, Leuchten nur als kurzer Schein). Endzustände über document.getAnimations().
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT', colorScheme: 'light' });

// View Transitions mitschreiben: Richtung (data-vt) und ob die Tab-Leiste stehen bleibt, je Aufruf
const recordVt = () => {
	window.__vt = [];
	const orig = document.startViewTransition?.bind(document);
	if (orig) document.startViewTransition = (cb) => { const d = document.documentElement.dataset; window.__vt.push(`${d.vt || ''}${'vtTabs' in d ? '+tabs' : ''}`); return orig(cb); };
};
const vts = (page) => page.evaluate(() => window.__vt);
// Keyframes in Komponenten benennt Svelte mit Präfix (svelte-…-undo-left), daher endsWith.
// Gestartete Animationen mitschreiben, statt nach der Handlung document.getAnimations() abzufragen: Eine kurze Animation
// (220 ms) ist auf einer langsamen Maschine schon vorbei, bis die Abfrage ankommt. CSS-Animationen über animationstart,
// Web Animations (auch View Transitions, Svelte-Übergänge) über Element.animate. Je Seitenaufruf neu.
const recordAnims = () => {
	const info = (a) => ({
		name: a.animationName || a.id || '',
		pseudo: a.effect?.pseudoElement || '',
		target: a.effect?.target?.getAttribute?.('class') || a.effect?.target?.tagName || '',
		ms: a.effect?.getTiming?.().duration,
		props: (a.effect?.getKeyframes?.() || []).flatMap((k) => Object.keys(k).filter((x) => !['offset', 'easing', 'composite', 'computedOffset'].includes(x)))
	});
	window.__anims = [];
	const animate = Element.prototype.animate;
	Element.prototype.animate = function (...args) {
		const a = animate.apply(this, args);
		window.__anims.push(info(a));
		return a;
	};
	addEventListener('animationstart', (e) => {
		const pseudo = e.pseudoElement || '';
		const a = e.target.getAnimations?.({ subtree: true }).find((x) => x.animationName === e.animationName && (x.effect?.pseudoElement || '') === pseudo && x.effect?.target === e.target);
		window.__anims.push(a ? info(a) : { name: e.animationName, pseudo, target: e.target.getAttribute?.('class') || '', ms: undefined, props: [] });
	}, true);
};
/** Seit dem Seitenaufruf bzw. seit `resetAnims` gestartete Animationen (Name, Ziel, Dauer, Eigenschaften); wartet zwei
 * Frames, damit animationstart einer eben ausgelösten Animation schon eingegangen ist (auch für „keine Animation“). */
const anims = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(window.__anims)))));
const resetAnims = (page) => page.evaluate(() => { window.__anims = []; });
const settled = (page) => expect.poll(() => page.evaluate(() => !document.documentElement.dataset.vt && document.getAnimations().every((a) => a.playState === 'finished'))).toBe(true);

async function start(page) {
	const db = await mockApi(page, { preset: presetRoutines() });
	await page.addInitScript(recordVt);
	await page.addInitScript(recordAnims);
	await login(page);
	return db;
}

test.describe('normal', () => {
	test('A1 c: Seitenwechsel gleitet vor und zurück, Tab ↔ Tab sofort; D7 b: Anzeiger der Tab-Leiste gleitet', async ({ page }) => {
		await start(page);
		await page.locator('nav.tabbar').getByRole('link', { name: 'Plan' }).click();
		await expect(page).toHaveURL(/\/plan$/);
		await page.getByRole('link', { name: 'Übungen verwalten' }).click();
		await expect(page).toHaveURL(/\/plan\/uebungen$/);
		await expect.poll(() => vts(page)).toEqual(['fwd+tabs']); // Tab → Tab sofort; zur Unterseite mit Leiste: sie steht still
		await settled(page);
		await page.locator('nav.tabbar').getByRole('link', { name: 'Verlauf' }).click();
		await expect(page).toHaveURL(/\/verlauf/);
		await expect.poll(() => vts(page)).toEqual(['fwd+tabs', 'back+tabs']); // zur Tab-Seite = zurück
		await settled(page);
		const ind = page.locator('nav.tabbar .ind');
		const before = await ind.evaluate((el) => el.style.transform);
		await page.locator('nav.tabbar').getByRole('link', { name: 'Start' }).click();
		await expect(page).toHaveURL(/\/$/);
		expect(await vts(page)).toHaveLength(2); // Tab → Tab: kein Seitenübergang
		await expect(ind).toHaveClass(/glide/);
		expect(await ind.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0.28s');
		// Endzustand: Anzeiger steht über dem gewählten Tab
		await settled(page);
		const [x, left] = await page.evaluate(() => [new DOMMatrix(getComputedStyle(document.querySelector('nav.tabbar .ind')).transform).m41, document.querySelector('nav.tabbar a[aria-current]').offsetLeft]);
		expect(Math.round(x)).toBe(left);
		expect(await ind.evaluate((el) => el.style.transform)).not.toBe(before);
	});

	test('A3 b: Aufklappen blendet den Inhalt mit Weg ein (220 ms), Schließen sofort', async ({ page }) => {
		await start(page);
		await page.goto('/koerper');
		const d = page.locator('details', { has: page.locator('summary', { hasText: 'Wie wird gerechnet?' }) }).first();
		await resetAnims(page);
		await d.locator('summary').click();
		const started = await anims(page);
		expect(started.some((a) => a.ms === 220 && a.props.includes('transform') && a.props.includes('opacity'))).toBe(true);
		await settled(page);
		await expect(d).toHaveAttribute('open', '');
		await d.locator('summary').click();
		await expect(d).not.toHaveAttribute('open', '');
	});

	test('E3 c: eingeschalteter Schalter leuchtet einmal (700 ms), ausgeschaltet nicht', async ({ page }) => {
		await start(page);
		await page.goto('/einstellungen/studio');
		const sw = page.getByRole('switch', { name: /Ton bei Pausen/ });
		await resetAnims(page);
		await sw.click(); // aus
		expect((await anims(page)).filter((a) => a.name === 'tl-glow')).toEqual([]);
		await resetAnims(page);
		await sw.click(); // an
		// Auf animationstart warten statt nur zwei Frames: unter Last (parallele Specs mit PBKDF2) kommt es später an.
		await expect.poll(async () => (await anims(page)).filter((a) => a.name === 'tl-glow').length).toBeGreaterThan(0);
		const glow = (await anims(page)).filter((a) => a.name === 'tl-glow');
		expect(glow).toHaveLength(1);
		expect(glow[0].pseudo).toBe('::before');
		expect(glow[0].ms).toBe(700);
		await settled(page);
		await expect(sw).toBeChecked();
	});

	test('F1 c: hell → dunkel als Kreis vom Tipp-Punkt (View Transition, clip-path)', async ({ page }) => {
		await start(page);
		await page.goto('/einstellungen/darstellung');
		await page.getByRole('radiogroup', { name: 'Hell oder dunkel' }).getByRole('radio', { name: 'Dunkel' }).click();
		await expect.poll(() => vts(page)).toEqual(['theme']);
		await expect.poll(async () => (await anims(page)).some((a) => a.pseudo === '::view-transition-new(root)' && a.props.includes('clipPath'))).toBe(true);
		await settled(page);
		expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe('dark');
	});

	test('E9 b: Restzeit am Rückgängig-Hinweis läuft 5 s linear; F2 b: Titelleiste nach dem Wegscrollen', async ({ page }) => {
		await start(page);
		await page.goto('/koerper');
		await page.getByRole('button', { name: 'Körperfett, Umfänge und mehr' }).click();
		await page.getByRole('button', { name: 'Felder anpassen' }).click();
		await page.getByRole('button', { name: 'Taille ausblenden' }).click();
		const toast = page.locator('[data-undo-toast]');
		await expect(toast).toBeVisible();
		const left = (await anims(page)).find((a) => a.name.endsWith('undo-left'));
		expect(left?.ms).toBe(5000);
		await toast.getByRole('button', { name: 'Rückgängig' }).click();
		// F2 b
		const bar = page.locator('.tl-mini-bar');
		await expect(bar).not.toHaveClass(/tl-mini-bar--show/);
		await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
		await expect(bar).toHaveClass(/tl-mini-bar--show/);
		await expect(bar).toHaveText('Körper');
		await expect(bar).toHaveAttribute('aria-hidden', 'true');
	});

	test('F2 b: Titelleiste verdeckt weder die klebenden Reiter der Auswertung noch Sprungziele; Start nennt „Start“', async ({ page }) => {
		await start(page);
		const bar = page.locator('.tl-mini-bar');
		// Seite sicher lang genug zum Scrollen (leeres Konto), dann ein Stück unter den Seitentitel
		const scrollDown = (y) => page.evaluate((y) => {
			document.querySelector('main').append(Object.assign(document.createElement('div'), { style: 'height: 3000px' }));
			scrollTo(0, y);
		}, y);
		const rects = (sel) => page.evaluate((sel) => {
			const bar = document.querySelector('.tl-mini-bar');
			const el = document.querySelector(sel);
			return bar && el ? { bar: bar.getBoundingClientRect().bottom, top: el.getBoundingClientRect().top } : { bar: 0, top: -1 };
		}, sel);
		for (const [width, height] of [[390, 844], [360, 640]]) {
			await page.setViewportSize({ width, height });
			await page.goto('/');
			await expect(page.locator('h1')).toBeVisible();
			await scrollDown(400);
			await expect(bar).toHaveClass(/tl-mini-bar--show/);
			await expect(bar).toHaveText('Start', { message: 'Seitenname statt Gruß' });

			await page.goto('/verlauf');
			await expect(page.locator('.tabs[role="tablist"]')).toBeVisible();
			await scrollDown(800);
			await expect(bar).toHaveClass(/tl-mini-bar--show/);
			const r = await rects('.tabs[role="tablist"]');
			expect(r.top, `${width} px: Reiter kleben unter der Leiste`).toBeGreaterThanOrEqual(r.bar - 0.5);
			expect(r.top, `${width} px: Reiter kleben (nicht weggescrollt)`).toBeLessThan(r.bar + 8);

			await page.goto('/einstellungen/daten#export');
			// Unterseiten der Einstellungen haben keine Titelleiste; der Anker hält trotzdem Abstand zum Rand
			const top = () => page.locator('#export').evaluate((el) => el.getBoundingClientRect().top);
			await expect.poll(async () => { const y = await top(); return y >= 40 && y < height / 2; }, { message: `${width} px: #export im Blick` }).toBe(true);
		}
	});

	test('E5 c: ungültiges Feld leuchtet rot auf (800 ms), die Meldung kommt 8 px von oben', async ({ page }) => {
		await start(page);
		await page.goto('/koerper');
		await page.getByLabel('Gewicht in kg').fill('500');
		await page.getByRole('button', { name: 'Eintragen' }).click();
		await expect(page.getByLabel('Gewicht in kg')).toHaveAttribute('aria-invalid', 'true');
		const run = await anims(page);
		expect(run.find((a) => a.name === 'tl-invalid')?.ms).toBe(800);
		expect(run.find((a) => a.name === 'tl-rise')?.ms).toBe(220);
		await settled(page);
		await expect(page.locator('small.perr')).toBeVisible();
	});

	test('E6 c: Verlauf zeichnet sich einmal (800 ms), nicht beim Wechsel des Zeitraums', async ({ page }) => {
		const db = await mockApi(page, { preset: presetRoutines() });
		const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' }); };
		db.user.body_log = Array.from({ length: 12 }, (_, i) => ({ date: day(12 - i), kg: 80 - i * 0.2 }));
		await page.addInitScript(recordAnims);
		await login(page);
		await page.goto('/koerper');
		await expect.poll(async () => (await anims(page)).filter((a) => a.name.endsWith('line-draw')).length).toBeGreaterThan(0);
		expect((await anims(page)).find((a) => a.name.endsWith('line-draw')).ms).toBe(800);
		await settled(page);
		await expect(page.locator('svg.draw')).toHaveCount(0);
		await resetAnims(page);
		await page.getByRole('radio', { name: '90 T' }).click();
		expect((await anims(page)).filter((a) => a.name.endsWith('line-draw'))).toEqual([]);
	});

	test('E4 b: Auswahlmarke federt beim Antippen; F5 b: gedrückte Link-Karte zeigt den Akzentrand', async ({ page }) => {
		test.skip(test.info().project.name !== 'chromium', ':active erzwingt nur die DevTools-Schnittstelle von Chromium');
		await start(page);
		await page.goto('/koerper/aktivitaet?neu');
		await resetAnims(page);
		await page.getByRole('radio', { name: 'Radfahren' }).click();
		expect((await anims(page)).find((a) => a.name === 'tl-spring')?.ms).toBe(300);
		await settled(page);
		await expect(page.getByRole('radio', { name: 'Radfahren' })).toHaveAttribute('aria-checked', 'true');
		await page.goto('/plan');
		const card = page.locator('a.card').first();
		await expect(card).toBeVisible();
		expect(await card.evaluate((el) => getComputedStyle(el, '::before').opacity)).toBe('0');
		// :active über die DevTools erzwingen (Touch-Emulation löst es per Maus nicht aus)
		const cdp = await page.context().newCDPSession(page);
		const { root } = await cdp.send('DOM.getDocument');
		const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'a.card' });
		await cdp.send('CSS.enable');
		await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] });
		await expect.poll(() => card.evaluate((el) => getComputedStyle(el, '::before').opacity)).toBe('1');
		expect(await card.evaluate((el) => getComputedStyle(el, '::before').boxShadow)).toMatch(/inset/);
	});
});

test.describe('Bewegung reduzieren', () => {
	test.use({ reducedMotion: 'reduce' });

	test('keine View Transition, Tab-Anzeiger springt, Aufklappen sofort', async ({ page }) => {
		await start(page);
		await page.locator('nav.tabbar').getByRole('link', { name: 'Plan' }).click();
		await expect(page).toHaveURL(/\/plan$/);
		await page.getByRole('link', { name: 'Übungen verwalten' }).click();
		await expect(page).toHaveURL(/\/plan\/uebungen$/);
		await page.locator('nav.tabbar').getByRole('link', { name: 'Verlauf' }).click();
		await expect(page).toHaveURL(/\/verlauf/);
		await page.locator('nav.tabbar').getByRole('link', { name: 'Körper' }).click();
		await expect(page).toHaveURL(/\/koerper/);
		expect(await vts(page)).toEqual([]);
		expect(await page.locator('nav.tabbar .ind').evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0s');
		await resetAnims(page);
		await page.locator('summary', { hasText: 'Wie wird gerechnet?' }).first().click();
		expect((await anims(page)).filter((a) => a.props.includes('transform'))).toEqual([]);
	});

	test('Theme sofort ohne Kreis, Schalter nur kurzer Schein, Fehler ohne Weg, Linie sofort, Restzeit bleibt', async ({ page }) => {
		const db = await mockApi(page, { preset: presetRoutines() });
		const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' }); };
		db.user.body_log = Array.from({ length: 12 }, (_, i) => ({ date: day(12 - i), kg: 80 - i * 0.2 }));
		await page.addInitScript(recordVt);
		await page.addInitScript(recordAnims);
		await login(page);
		await page.goto('/einstellungen/darstellung');
		await page.getByRole('radiogroup', { name: 'Hell oder dunkel' }).getByRole('radio', { name: 'Dunkel' }).click();
		expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe('dark'); // sofort, im selben Klick
		expect(await vts(page)).toEqual([]);
		await page.goto('/einstellungen/studio');
		const sw = page.getByRole('switch', { name: /Ton bei Pausen/ });
		await sw.click();
		await sw.click();
		expect((await anims(page)).find((a) => a.name === 'tl-glow')?.ms).toBe(400);

		await page.goto('/koerper');
		await expect(page.locator('.chart svg path.line').first()).toBeVisible();
		expect((await anims(page)).filter((a) => a.name.endsWith('line-draw') || a.name.endsWith('dot-in'))).toEqual([]);
		await page.getByLabel('Gewicht in kg').fill('500');
		await page.getByRole('button', { name: 'Eintragen' }).click();
		const run = await anims(page);
		expect(run.find((a) => a.name === 'tl-rise')).toBeUndefined();
		expect(run.find((a) => a.name === 'tl-invalid')?.ms).toBe(400);
		await page.getByLabel('Gewicht in kg').fill('');
		await page.getByRole('button', { name: 'Körperfett, Umfänge und mehr' }).click();
		await page.getByRole('button', { name: 'Felder anpassen' }).click();
		await page.getByRole('button', { name: 'Taille ausblenden' }).click();
		expect((await anims(page)).find((a) => a.name.endsWith('undo-left'))?.ms).toBe(5000); // Information, kein Schmuck
	});
});
