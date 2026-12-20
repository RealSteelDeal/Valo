import { test, expect } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Routinenliste im Plan (Lukas 20. 12. 2026): Starten nur als ▷ mit Namen „Starten: …“, jede Angabe der
// Beschreibung in einer eigenen Zeile, Namen bei 390 px einzeilig, nichts ragt über die Karte.
for (const width of [390, 360]) for (const mode of ['dark', 'light']) {
	test(`Routinenliste ${width} px ${mode}: ▷ ohne Wort, eine Angabe je Zeile`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: mode });
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: presetRoutines() });
		await login(page);
		await page.goto('/plan');
		const card = page.locator('#routinen .rcard', { hasText: 'Ganzkörper · Kraft' });
		const go = card.getByRole('button', { name: 'Starten: Ganzkörper · Kraft', exact: true });
		await expect(go).toBeVisible();
		await expect(go).toHaveText('');
		const box = await go.boundingBox();
		expect(box.width).toBeGreaterThanOrEqual(44);
		expect(box.height).toBeGreaterThanOrEqual(44);
		const lines = card.locator('.rmeta small');
		await expect(lines).toHaveText(['Kraft', /^ca\. \d+\u00a0min$/, /^\d+ Blöcke?$/, 'Mo, Fr']);
		// jede Zeile einzeilig, nichts abgeschnitten
		for (const el of await lines.all()) {
			const { h, lh, cut } = await el.evaluate((e) => ({ h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).lineHeight), cut: e.scrollWidth > e.clientWidth }));
			expect(h).toBeLessThan(lh * 1.5);
			expect(cut).toBe(false);
		}
		if (width === 390) await oneLine(page, ['Ganzkörper · Kraft', 'Mittwoch · Ausdauer']);
	});

	test(`Namen „Bereich · Schwerpunkt“ ${width} px ${mode}: einzeilig`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: mode });
		await page.setViewportSize({ width, height: 844 });
		const p = presetRoutines();
		const kraft = p.templates.find((t) => t.kind === 'kraft');
		p.templates = p.templates.map((t) => ({ ...t, name: t.kind === 'kraft' ? 'Ganzkörper · Kraft' : 'Ausdauer' }));
		p.templates.push({ ...kraft, id: 'own_b', key: 'b.u.x', name: 'Ganzkörper · Beine', sort: 3 }, { ...kraft, id: 'own_r', key: 'r.u.x', name: 'Ganzkörper · Rücken', sort: 4 });
		await mockApi(page, { preset: p });
		await login(page);
		await page.goto('/plan');
		await oneLine(page, ['Ganzkörper · Kraft', 'Ausdauer', 'Ganzkörper · Beine', 'Ganzkörper · Rücken']);
	});
}

async function oneLine(page, names) {
	for (const name of names) {
		const b = page.locator('#routinen .rtx b').filter({ hasText: new RegExp(`^${name}$`) });
		await expect(b).toHaveCount(1);
		const { h, lh } = await b.evaluate((e) => ({ h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).lineHeight) }));
		expect(h, name).toBeLessThan(lh * 1.5);
	}
}
