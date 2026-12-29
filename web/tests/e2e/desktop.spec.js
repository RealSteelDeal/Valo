import { test, expect } from '@playwright/test';
import { mockApi, login, presetRoutines, startRoutine, logSet, endTraining } from '../helpers/mock-api.js';

// Desktop-Fassungen (Mockups Desk*, 8. 12. 2026): ab 1024 px Navigation links statt unten, Inhalt in zwei Spalten;
// darunter bleibt alles wie am Handy.
// dritter Wert: Spalten etwa gleich hoch prüfen (Start nicht: links steht immer die Heute-Karte, rechts je nach Daten 1–3 Teile)
const PAGES = [
	['/', '.week', false],
	['/verlauf', null, true],
	['/plan', '#routinen', true],
	['/koerper', null, true],
	['/einstellungen', '.tl-acc', true]
];

test('Desktop 1280 px: Navigation links, zwei Spalten, kein seitliches Scrollen', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	// Körper mit Einträgen, sonst ist die rechte Spalte (Entwicklung) leer
	const day = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' });
	db.user.body_log = Array.from({ length: 12 }, (_, i) => ({ date: day(24 - i * 2), kg: 80 - i * 0.2 }));
	await page.setViewportSize({ width: 1280, height: 860 });
	await login(page);
	for (const [path, , even] of PAGES) {
		await page.goto(path);
		const nav = page.locator('nav.tabbar');
		await expect(nav).toBeVisible();
		const nb = await nav.boundingBox();
		expect(nb.x).toBe(0);
		expect(Math.round(nb.width)).toBe(220);
		expect(nb.height).toBeGreaterThan(800);
		// Zeilen der Navigation ≥ 44 px, der aktive Tab ist markiert
		for (const a of await nav.locator('a').all()) expect((await a.boundingBox()).height).toBeGreaterThanOrEqual(44);
		const main = await page.locator('main').boundingBox();
		expect(main.x).toBeGreaterThanOrEqual(220);
		const cols = page.locator('main .tl-cols > .tl-col');
		if (await cols.count()) {
			const boxes = [];
			for (const c of await cols.all()) boxes.push(await c.boundingBox());
			expect(boxes.length).toBeGreaterThanOrEqual(2);
			const [a, b, c] = boxes;
			// die ersten Karten stehen auf einer Linie, auch wenn nur eine Spalte mit einem Titel beginnt (Start, Plan)
			// (poll: die Karten gleiten beim Öffnen noch ein)
			await expect.poll(() => page.evaluate((byCard) => {
				const tops = [...document.querySelectorAll('main .tl-cols > .tl-col')].slice(0, 2).map((c) => (byCard ? [...c.querySelectorAll('.card, .tl-hero, .tpl, .rowbox, .disclosure')] : [c])
					.map((e) => e.getBoundingClientRect()).filter((r) => r.height).map((r) => r.top).sort((x, y) => x - y)[0]);
				return Math.abs(tops[0] - tops[1]);
			}, ['/', '/plan'].includes(path)), { message: `${path}: Oberkanten der Spalten` }).toBeLessThan(2);
			expect(b.x).toBeGreaterThan(a.x + a.width);
			// eine dritte Hülle steht unter der linken Spalte (18. 12. 2026)
			if (c) { expect(Math.abs(c.x - a.x)).toBeLessThan(2); expect(c.y).toBeGreaterThan(a.y + a.height); }
			// Spalten etwa gleich hoch: keine Spalte steht weit über (Lücken, Wunsch 18. 12. 2026)
			const left = (c ? c.y + c.height : a.y + a.height) - a.y;
			const ratio = Math.min(left, b.height) / Math.max(left, b.height);
			if (even) expect(ratio, `${path}: Spalten ${Math.round(left)} / ${Math.round(b.height)} px`).toBeGreaterThan(0.6);
		}
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	}
	await expect(page.locator('nav.tabbar a[aria-current="page"]')).toHaveText('Einstellungen');
});

test('Desktop 1040 px: noch eine Spalte, Abschnitte mit Abstand', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await page.setViewportSize({ width: 1040, height: 860 });
	await login(page);
	await page.goto('/plan');
	const cols = page.locator('main .tl-cols > .tl-col');
	const [a, b] = [await cols.nth(0).boundingBox(), await cols.nth(1).boundingBox()];
	expect(Math.abs(a.x - b.x)).toBeLessThan(2);
	expect(b.y - (a.y + a.height)).toBeGreaterThanOrEqual(16);
});

test('Handy 390 px: Tab-Leiste unten, eine Spalte', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await page.setViewportSize({ width: 390, height: 844 });
	await login(page);
	await page.goto('/plan');
	const nb = await page.locator('nav.tabbar').boundingBox();
	expect(nb.y + nb.height).toBeGreaterThan(830);
	expect(nb.width).toBe(390);
	expect(await page.locator('main .tl-col').first().evaluate((el) => getComputedStyle(el).display)).toBe('contents');
});

// Zusammenfassung ohne Navigation: volle Breite, Bestätigung links und rechts der Rest nebeneinander (auch 1040 px),
// nicht das Raster der Tab-Seiten (Gegenprüfung 18. 12. 2026)
for (const width of [1040, 1280]) {
	test(`Zusammenfassung ${width} px: zwei Spalten nebeneinander`, async ({ page }) => {
		await mockApi(page, { preset: presetRoutines() });
		await page.setViewportSize({ width, height: 860 });
		await login(page);
		await startRoutine(page);
		await logSet(page);
		await endTraining(page);
		await page.getByRole('button', { name: 'Speichern', exact: true }).click();
		await page.locator('main.done h1').waitFor(); // mit Feier steht dort ein Trainersatz
		const cols = page.locator('main.done > .tl-cols > .tl-col');
		await expect(cols).toHaveCount(2);
		const [a, b] = [await cols.nth(0).boundingBox(), await cols.nth(1).boundingBox()];
		expect(Math.abs(a.y - b.y)).toBeLessThan(2);
		expect(b.x).toBeGreaterThan(a.x + a.width);
		expect(await cols.nth(0).evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
	});
}

test('Desktop 1280 px: Unterseiten mit Navigation, Inhalt an derselben linken Kante, Leiste in der Spalte', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await page.setViewportSize({ width: 1280, height: 860 });
	await login(page);
	await page.goto('/plan');
	const left = (await page.locator('main').boundingBox()).x;
	for (const [path, tab] of [['/plan/routine?id=own_gk', 'Plan'], ['/plan/woche', 'Plan'], ['/einstellungen/training', 'Einstellungen'], ['/koerper/aktivitaet', 'Körper'], ['/verlauf?tab=einheiten', 'Verlauf']]) {
		await page.goto(path);
		await expect(page.locator('nav.tabbar')).toBeVisible();
		await expect(page.locator('nav.tabbar a[aria-current]')).toContainText(tab);
		const main = await page.locator('main').boundingBox();
		expect(main.x, path).toBe(left);
		expect(Math.round(main.width), path).toBeLessThanOrEqual(760);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	}
	// Leiste mit der Hauptaktion: neben der Navigation, innen so breit wie der Inhalt
	await page.goto('/plan/woche');
	const bar = await page.locator('.tl-actionbar').boundingBox();
	const btn = await page.locator('.tl-actionbar button.primary').boundingBox();
	const card = await page.locator('main').boundingBox();
	expect(bar.x).toBe(220);
	expect(Math.abs(btn.x - (card.x + 32))).toBeLessThan(1);
	expect(Math.abs(btn.width - (card.width - 64))).toBeLessThan(1);
	// am Handy bleiben Unterseiten ohne Tab-Leiste
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/plan/woche');
	await expect(page.locator('main')).toBeVisible();
	await expect(page.locator('nav.tabbar')).toHaveCount(0);
});

// Karten beider Spalten auf einer Linie (S-137, S-141, K-128), auch sehr breit und im schmalen Bereich mit einer Spalte
for (const width of [1080, 1280, 1480, 1720]) {
	test(`Desktop ${width} px: Spalten bündig, Licht des Fotos nur links, Hinweis und Sheet über dem Inhalt`, async ({ page }) => {
		await mockApi(page, { preset: presetRoutines() });
		await page.setViewportSize({ width, height: 860 });
		await login(page);
		const cols = page.locator('main .tl-cols > .tl-col');
		await expect(cols.first()).toBeVisible();
		const stage = page.locator('main > .tl-stage');
		if (await stage.count()) {
			const s = await stage.boundingBox();
			expect(s.x + s.width).toBeLessThanOrEqual((await cols.nth(1).boundingBox()).x);
		}
		// Schwebendes (Hinweisleiste, Rückgängig) reicht nie über die Fuge
		const right = await page.evaluate(() => {
			const probe = Object.assign(document.createElement('div'), { style: 'position: fixed; left: var(--float-left); width: var(--float-w); height: 1px' });
			document.body.append(probe);
			const r = probe.getBoundingClientRect().right;
			probe.remove();
			return r;
		});
		expect(right).toBeLessThanOrEqual((await cols.nth(1).boundingBox()).x);
		await page.goto('/einstellungen');
		const labels = page.locator('main .tl-cols .tl-group-label');
		const gap = async () => Math.abs((await labels.first().boundingBox()).y - (await page.locator('main .tl-col:nth-child(2) .tl-group-label').first().boundingBox()).y);
		await expect.poll(gap).toBeLessThan(2); // nach dem Eingang der Karten
		// Das Sheet steht über der Mitte des Inhalts, nicht über der Mitte des Fensters
		await page.goto('/plan');
		await page.getByRole('button', { name: 'Pause einlegen' }).click();
		const dlg = page.getByRole('dialog');
		await expect(dlg).toBeVisible();
		await expect.poll(async () => { const d = await dlg.boundingBox(); const m = await page.locator('main').boundingBox(); return Math.abs(d.x + d.width / 2 - (m.x + m.width / 2)); }).toBeLessThan(9);
	});
}

test('Desktop 1280 px: Fehlerseite an der Kante des Inhalts, Formularfelder für kurze Werte nebeneinander', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await page.setViewportSize({ width: 1280, height: 860 });
	await login(page);
	await page.goto('/einheiten/bearbeiten?neu');
	const when = await page.getByLabel('Datum und Startzeit').boundingBox();
	const dur = await page.getByLabel('Dauer (Minuten)').boundingBox();
	expect(Math.abs(when.y - dur.y)).toBeLessThan(2);
	expect(dur.x).toBeGreaterThan(when.x + when.width);
	const left = (await page.locator('main').boundingBox()).x;
	await page.goto('/gibt-es-nicht');
	expect((await page.locator('main').boundingBox()).x).toBe(left);
});
