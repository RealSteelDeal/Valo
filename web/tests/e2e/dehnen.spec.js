import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startRoutine, goToStep, presetRoutines, skipBlock } from '../helpers/mock-api.js';

// Dehnen in der Einheit (L-E27, C2 16. 12. 2026): Halte-Timer „30 s“ je Seite, Haken danach von selbst, kein
// Selbstsprung (M-02); nach dem ersten Haken „Rest weglassen“, Weggelassenes steht als „nicht gemacht“ (M-09).
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12 });

function withStretch() {
	const preset = presetRoutines();
	const gk = preset.templates.find((t) => t.id === 'own_gk');
	gk.blocks.push({ id: 'dehn', type: 'stretch', name: 'Dehnen', optional: true, items: [
		{ id: 'dehn-hb-0', exercise: 'dh_hb', sets: 1, hold: 30, side: true },
		{ id: 'dehn-bb-1', exercise: 'dh_bb', sets: 1, hold: 30, side: false },
		{ id: 'dehn-wa-2', exercise: 'dh_wa', sets: 1, hold: 30, side: false }
	] });
	return preset;
}

test('Halte-Timer: zwei Tipps für beide Seiten, danach Haken von selbst; „Rest weglassen“ lässt Erledigtes stehen', async ({ page }) => {
	await page.clock.install();
	await mockApi(page, { preset: withStretch() });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Dehnen');
	const step = page.locator('section.step');
	const item = step.getByRole('article').filter({ hasText: 'Hüftbeuger' });
	const done = item.getByRole('button', { name: /^Erledigt: Hüftbeuger/ });
	await expect(done).toHaveAttribute('aria-pressed', 'false');

	const start = item.getByRole('button', { name: /^30\ss: Seite 1 halten starten, Hüftbeuger/ });
	await expect(start).toBeVisible();
	const box = await start.boundingBox();
	// Prüfung 23. 12. 2026 (E-007): bei 360 px liegt der Timer nicht mehr auf dem Namen, „Seite 1“ steht unter dem Ring
	await page.setViewportSize({ width: 360, height: 740 });
	const [nameBox, ringBox, sideBox] = await Promise.all([item.locator('h3').boundingBox(), start.boundingBox(), item.locator('.hold .side').boundingBox()]);
	expect(nameBox.x + nameBox.width).toBeLessThanOrEqual(ringBox.x);
	expect(await item.locator('h3').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
	expect(sideBox.y).toBeGreaterThanOrEqual(ringBox.y + ringBox.height);
	await page.setViewportSize({ width: 390, height: 844 });
	expect(box.width).toBeGreaterThanOrEqual(44);
	expect(box.height).toBeGreaterThanOrEqual(44);
	await start.click();
	await expect(item.getByRole('button', { name: /^\d+\ss noch, Seite 1: Halten abbrechen/ })).toBeVisible();
	await page.clock.runFor(31000);
	// Seite 1 fertig: Knopf für Seite 2, noch kein Haken
	await expect(done).toHaveAttribute('aria-pressed', 'false');
	await item.getByRole('button', { name: /^30\ss: Seite 2 halten starten/ }).click();
	await page.clock.runFor(31000);
	await expect(done).toHaveAttribute('aria-pressed', 'true');
	// kein Selbstsprung: der Schritt bleibt stehen
	await expect(item).toBeVisible();

	// nach dem ersten Haken: Rest weglassen statt ganzen Block
	await skipBlock(page);
	await expect(page.getByText('Rest heute weggelassen.')).toBeVisible();
	// Prüfung 23. 12. 2026 (E-003): gezählt wird nur Abgehaktes, „Rest weglassen“ macht daraus kein „3 von 3“
	await expect(step.locator('.crumb')).toContainText('1 von 3');
	await expect(done).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	await expect(page.getByRole('dialog', { name: 'Übersicht' })).toContainText('nicht gemacht');
});
