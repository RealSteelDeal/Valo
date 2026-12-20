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
		// „Kraft“ steht schon im Namen: keine eigene Zeile; Wochentage ausgeschrieben; je Zeile ein Icon
		await expect(lines).toHaveText([/^ca\. \d+\u00a0min$/, /^\d+ Blöcke?$/, 'Montag, Freitag']);
		for (const el of await lines.all()) {
			await expect(el.locator('svg')).toHaveCount(1);
			const { h, lh } = await el.evaluate((e) => ({ h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).lineHeight) }));
			expect(h).toBeLessThan(lh * 1.5);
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
		// Art nur, wo der Name sie nicht nennt: „Ausdauer“ nicht doppelt, „Ganzkörper · Beine“ mit „Kraft“
		await expect(page.locator('#routinen .rcard', { hasText: 'Ausdauer' }).locator('.rmeta small').first()).not.toHaveText('Ausdauer');
		await expect(page.locator('#routinen .rcard', { hasText: 'Ganzkörper · Beine' }).locator('.rmeta small').first()).toHaveText('Kraft');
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
