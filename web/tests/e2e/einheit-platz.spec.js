import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startRoutine, chooseAct, presetSessions } from '../helpers/mock-api.js';

// Rückmeldung Lukas 29. 12. 2026 (iPhone 12, Web-App vom Home-Bildschirm): Werte ließen sich nicht eintragen, der erste
// Schritt hatte nicht ganz Platz, › sprang von Beinpresse über Latzug hinweg. Maße mit den Safe Areas des Geräts.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, viewport: { width: 390, height: 844 } });

const insets = async (page) => (await page.context().newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34 } });
const begin = async (page) => {
	await mockApi(page);
	await login(page);
	await startRoutine(page);
};
const box = (page, sel) => page.locator(sel).evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });

test('Aufwärmen: Gerätewahl mit Start, Ring, sechs Werte und „Danach“ haben über der Schrittleiste Platz', async ({ page }) => {
	await insets(page);
	await begin(page);
	const nav = await box(page, '.stepnav');
	await expect(page.getByRole('heading', { level: 2 })).toHaveText('Aufwärmen');
	expect((await box(page, '.timer .go')).bottom + 4).toBeLessThanOrEqual(nav.top); // samt Kante der Taste
	await chooseAct(page, 'Aufwärmen', 'Rad');
	await page.getByRole('button', { name: 'Start', exact: true }).tap();
	await page.getByRole('button', { name: /^Weitere Werte \(3\)/ }).tap();
	await expect(page.locator('.vals input')).toHaveCount(6);
	expect((await box(page, '.then')).bottom).toBeLessThanOrEqual(nav.top);
	// Luft zwischen der Taste (samt Kante) und den Feldern
	expect((await box(page, '.vals')).top - (await box(page, '.timer .go')).bottom).toBeGreaterThanOrEqual(16);
	for (const f of await page.locator('.vals input').all()) {
		await f.tap();
		await page.keyboard.type('12');
		await expect(f).toHaveValue('12');
	}
});

test('Beim Eintippen bleibt die Seite stehen: Kopfzeile und Scrollposition erst nach dem Verlassen des Felds', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 560 });
	await begin(page);
	await chooseAct(page, 'Aufwärmen', 'Rad');
	const field = page.getByRole('textbox', { name: /^Stufe / });
	await field.evaluate((el) => el.focus({ preventScroll: true })); // Tippen würde hier schon scrollen
	await page.evaluate(() => { window.__to = 0; const f = window.scrollTo; window.scrollTo = (...a) => { window.__to++; f.apply(window, a); }; });
	await page.evaluate(() => window.scrollBy(0, 100));
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(64);
	// iOS mit offener Tastatur: scrollY über dem Maximum der Seite, dazu ändert sich die Höhe
	await page.evaluate(() => { Object.defineProperty(window, 'innerHeight', { configurable: true, value: 5000 }); document.body.style.paddingBottom = '40px'; });
	await page.waitForTimeout(400);
	expect(await page.evaluate(() => window.__to)).toBe(0);
	await expect(page.locator('header.bar')).not.toHaveClass(/compact/);
	await page.keyboard.type('8');
	await expect(field).toHaveValue('8');
	await page.evaluate(() => { delete window.innerHeight; document.activeElement.blur(); });
	await expect(page.locator('header.bar')).toHaveClass(/compact/);
});

test('Ein vorgemerktes Zurücksetzen der Scrollposition verfällt, sobald ein Feld den Fokus hat', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 560 });
	await begin(page);
	await chooseAct(page, 'Aufwärmen', 'Rad');
	const field = page.getByRole('textbox', { name: /^Stufe / });
	await expect(field).toBeVisible();
	// Bilder anhalten: die Höhe ändert sich noch vor dem Tippen, das nächste Bild kommt erst danach
	await page.evaluate(() => {
		window.__to = 0; const f = window.scrollTo; window.scrollTo = (...a) => { window.__to++; f.apply(window, a); };
		window.__q = []; window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = (cb) => window.__q.push(cb);
		window.scrollBy(0, 100);
		document.body.style.paddingBottom = '40px';
	});
	await expect.poll(() => page.evaluate(() => window.__q.length)).toBeGreaterThan(0);
	await field.evaluate((el) => {
		el.focus({ preventScroll: true });
		Object.defineProperty(window, 'innerHeight', { configurable: true, value: 5000 });
		window.requestAnimationFrame = window.__raf;
		for (const cb of window.__q) cb(performance.now());
	});
	expect(await page.evaluate(() => window.__to)).toBe(0);
});

test('› und ‹ gehen durch beide Übungen im Wechsel: Beinpresse, Latzug, dann der nächste Schritt', async ({ page }) => {
	await begin(page);
	const h2 = page.locator('#step-title .tmain');
	const next = page.locator('.stepnav .next'), prev = page.locator('.stepnav .prev');
	await next.click();
	await next.click();
	await expect(h2).toHaveText('Beinpresse');
	await expect(next).toHaveAccessibleName('Nächste Übung: Latzug');
	await next.click();
	await expect(h2).toHaveText('Latzug');
	await expect(prev).toHaveAccessibleName('Vorherige Übung: Beinpresse');
	await expect(next).toHaveAccessibleName('Weiter: nächster Schritt');
	await next.click();
	await expect(h2).toHaveText('Brustpresse');
	await prev.click();
	await expect(h2).toHaveText('Latzug');
	await prev.click();
	await expect(h2).toHaveText('Beinpresse');
	await prev.click();
	await expect(h2).toHaveText('Schulter-Vorbereitung');
	// noch einmal vorwärts: wieder zuerst Beinpresse, und der Fokus bleibt am Knopf
	await next.focus();
	await page.keyboard.press('Enter');
	await expect(h2).toHaveText('Beinpresse');
	await expect(next).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(h2).toHaveText('Latzug');
	await expect(next).toBeFocused();
	// über die Übersicht zurück: auch dort zählt die alte Wahl nicht
	await next.click();
	await expect(h2).toHaveText('Brustpresse');
	await page.locator('.stepnav .ov').click();
	await page.getByRole('dialog').getByRole('button', { name: /Beinpresse/ }).first().click();
	await expect(h2).toHaveText('Beinpresse');
});

test('Nach der Vorschau mit › steht wieder die Übung da, die dran ist', async ({ page }) => {
	await begin(page);
	const h2 = page.locator('#step-title .tmain');
	const next = page.locator('.stepnav .next');
	await next.click();
	await next.click();
	await page.locator('.set').first().click();
	await expect(page.locator('.stepnav .next')).toBeVisible();
	while ((await h2.textContent()) !== 'Brustpresse') await next.click();
	await page.getByRole('button', { name: /^Angefangen: / }).click();
	await expect(h2).toHaveText('Latzug');
});

test('› im Supersatz beginnt oben: der Titel liegt nicht unter der Kopfzeile', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 600 });
	await begin(page);
	const next = page.locator('.stepnav .next');
	await next.click();
	await next.click();
	await page.evaluate(() => scrollTo(0, 100));
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(40);
	await next.click();
	await expect(page.locator('#step-title .tmain')).toHaveText('Latzug');
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('Ausdauer mit laufendem Timer: sechs Werte und die Zeile darunter haben Platz', async ({ page }) => {
	await insets(page);
	await begin(page);
	const next = page.locator('.stepnav .next');
	for (let i = 0; i < 15 && (await page.locator('.timer[data-zone2="true"]').count()) === 0; i++) await next.click();
	const title = (await page.locator('#step-title .tmain').textContent()).trim();
	await chooseAct(page, title, 'Rad');
	await page.getByRole('button', { name: 'Start', exact: true }).tap();
	await page.getByRole('button', { name: /^Weitere Werte \(3\)/ }).tap();
	await expect(page.locator('.vals input')).toHaveCount(6);
	await page.waitForTimeout(500);
	const nav = await box(page, '.stepnav');
	expect((await box(page, '.vals')).bottom).toBeLessThanOrEqual(nav.top);
	expect((await box(page, '.then')).bottom).toBeLessThanOrEqual(nav.top);
});

test('Wischen folgt demselben Weg, eine fertige Übung überspringt ›', async ({ page }) => {
	await begin(page);
	const h2 = page.locator('#step-title .tmain');
	const next = page.locator('.stepnav .next');
	await next.click();
	await next.click();
	await expect(h2).toHaveText('Beinpresse');
	const cdp = await page.context().newCDPSession(page);
	const swipe = async (from, to) => {
		const y = (await page.locator('#step-title').boundingBox()).y + 10;
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from, y }] });
		for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from + ((to - from) * i) / 8, y }] });
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	};
	await swipe(320, 60);
	await expect(h2).toHaveText('Latzug');
	await page.waitForTimeout(400);
	await swipe(60, 320);
	await expect(h2).toHaveText('Beinpresse');
	// Latzug heute weglassen: › geht von Beinpresse gleich zum nächsten Schritt
	await page.waitForTimeout(400);
	await next.click();
	await page.getByRole('button', { name: /^Mehr zu Latzug/ }).click();
	await page.getByRole('button', { name: /^Heute weglassen/ }).click();
	await page.getByRole('button', { name: /^A.*Beinpresse/ }).click();
	await expect(h2).toHaveText('Beinpresse');
	await expect(next).toHaveAccessibleName(/nächster Schritt$/);
});

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().replace('T', ' ');
const withLast = () => presetSessions([{ started: daysAgo(3), cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 10, level: 8, incline_pct: 8 }] }]);

// Rückmeldung Lukas 30. 12. 2026: „Die 3 zusätzlichen Werte kann ich immer noch nicht wieder zuklappen.“
test('„Weniger Werte“ klappt die drei weiteren Werte wieder zu, Eingetragenes bleibt; alles hat Platz, auch mit „Letztes Mal“', async ({ page }) => {
	await insets(page);
	await mockApi(page, { preset: withLast() });
	await login(page);
	await startRoutine(page);
	await expect(page.locator('.lastbox')).toBeVisible();
	const nav = await box(page, '.stepnav');
	const fits = async () => expect.poll(async () => (await box(page, '.then')).bottom - nav.top).toBeLessThanOrEqual(0);
	const more = page.locator('.morevals');
	const fields = page.locator('.vals input');
	await fits();
	await expect(more).toHaveAttribute('aria-expanded', 'false');
	await more.tap();
	await expect(fields).toHaveCount(6);
	await expect(more).toHaveText('Weniger Werte');
	await expect(more).toHaveAttribute('aria-expanded', 'true');
	await expect(more).toBeFocused();
	await fits();
	await more.tap();
	await expect(fields).toHaveCount(3);
	await expect(more).toHaveText('Weitere Werte (3)');
	// eingetragen und zugeklappt: die Felder gehen weg, der Knopf nennt den Wert
	await more.tap();
	const watts = page.getByRole('textbox', { name: /^Watt / });
	await watts.fill('120');
	await more.tap();
	await expect(fields).toHaveCount(3);
	await expect(more).toHaveText('Weitere Werte: 120\u00a0W');
	await fits();
	// auch bei laufendem Timer
	await page.getByRole('button', { name: 'Start', exact: true }).tap();
	await more.tap();
	await expect(watts).toHaveValue('120');
	await expect(fields).toHaveCount(6);
	await fits();
	await more.tap();
	await expect(fields).toHaveCount(3);
});

test('„Übernehmen“ öffnet weitere Werte; ein geleertes Feld klappt sie nicht unter dem Finger zu', async ({ page }) => {
	await insets(page);
	await mockApi(page, { preset: presetSessions([{ started: daysAgo(3), cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 10, level: 8, incline_pct: 8, watts: 130 }] }]) });
	await login(page);
	await startRoutine(page);
	const fields = page.locator('.vals input');
	await expect(fields).toHaveCount(3);
	await page.getByRole('button', { name: /^Übernehmen/ }).tap();
	await expect(fields).toHaveCount(6);
	const nav = await box(page, '.stepnav');
	await expect.poll(async () => (await box(page, '.then')).bottom - nav.top).toBeLessThanOrEqual(0);
	const watts = page.getByRole('textbox', { name: /^Watt / });
	await watts.tap();
	await watts.fill('');
	await expect(fields).toHaveCount(6);
	await expect(watts).toBeFocused();
	await page.locator('.morevals').tap();
	await expect(fields).toHaveCount(3);
	// der Uhrtext bleibt innerhalb des Rings, auch klein neben START
	await page.locator('.morevals').tap();
	const w = await page.locator('.timer.beside').evaluate((t) => [t.querySelector('.tm').getBoundingClientRect().width, t.querySelector('.dial').getBoundingClientRect().width]);
	expect(w[0]).toBeLessThanOrEqual(w[1] * 0.78);
});

test('„Gerät ändern“ schließt die Auswahl auch ohne neue Wahl', async ({ page }) => {
	await mockApi(page, { preset: withLast() });
	await login(page);
	await startRoutine(page);
	const change = page.getByRole('button', { name: /^(Gerät ändern|Fertig): Aktivität/ });
	const picks = page.getByRole('radiogroup', { name: 'Aktivität Aufwärmen' });
	await change.tap();
	await expect(picks).toBeVisible();
	await expect(change).toHaveAttribute('aria-expanded', 'true');
	await change.tap();
	await expect(picks).toHaveCount(0);
	await expect(page.getByRole('heading', { level: 2 })).toHaveText('Crosstrainer');
});

test('Fotostreifen: wächst der Schritt danach über die Leiste hinaus, macht er Platz', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 1100 });
	await begin(page);
	const band = page.getByTestId('start-photo');
	await expect(band).toBeVisible();
	await page.locator('section.step').evaluate((el) => { el.style.minHeight = '1000px'; });
	await expect(band).toHaveCount(0);
	await expect(page.getByTestId('head-photo')).toBeVisible();
});
