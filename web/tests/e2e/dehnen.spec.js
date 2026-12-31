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
	// E-032 (31. 12. 2026): die Zeit steht groß im Panel, das Handy liegt beim Dehnen am Boden
	const panel = page.locator('.rest.show');
	await expect(panel).toHaveAttribute('data-mode', 'hold');
	await expect(panel).toContainText('Seite 1 halten');
	const clock = panel.getByTestId('hold-left');
	await expect(clock).toHaveText(/^0:(30|29)$/);
	expect(await clock.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(60);
	await page.clock.runFor(31000);
	await expect(panel).toHaveAttribute('data-mode', 'turn');
	await expect(panel).toContainText('Seite wechseln');
	// Seite 1 fertig: Knopf für Seite 2, noch kein Haken
	await expect(done).toHaveAttribute('aria-pressed', 'false');
	await expect(item.getByRole('button', { name: /^30\ss: Seite 2 halten starten/ })).toBeVisible();
	await panel.getByRole('button', { name: 'Seite 2 starten' }).click();
	await expect(panel).toContainText('Seite 2 halten');
	await expect(panel.getByRole('button', { name: /^Abbrechen/ })).toBeFocused();
	await page.clock.runFor(31000);
	await expect(panel).toHaveCount(0);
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

test('Halte-Timer im Panel: Abbrechen im Lauf und nach Seite 1, nur einer läuft, von Hand abgehakt endet er, 360 px', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 740 });
	await page.clock.install();
	await mockApi(page, { preset: withStretch() });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Dehnen');
	const step = page.locator('section.step'), panel = page.locator('.rest.show');
	const item = (name) => step.getByRole('article').filter({ hasText: name });
	const start = (name) => item(name).getByRole('button', { name: /halten starten/ });

	await start('Hüftbeuger').click();
	await page.clock.runFor(5000);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	expect((await panel.getByRole('button', { name: /^Abbrechen/ }).boundingBox()).height).toBeGreaterThanOrEqual(44);
	await panel.getByRole('button', { name: /^Abbrechen/ }).click();
	await expect(panel).toHaveCount(0);
	await expect(start('Hüftbeuger')).toBeVisible();

	// die letzte Dehnung lässt sich ganz über das Panel schieben
	await start('Hüftbeuger').click();
	await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
	await expect.poll(async () => { const [a, b] = await Promise.all([step.getByRole('article').last().boundingBox(), panel.boundingBox()]); return a.y + a.height <= b.y; }).toBe(true);

	// ein zweites Halten löst das erste ab
	await start('Beinbeuger').click();
	await expect(panel).toContainText('Beinbeuger');
	await expect(step.locator('.hold .running')).toHaveCount(1);
	// von Hand abgehakt: das Panel geht mit
	await item('Beinbeuger').getByRole('button', { name: /^Erledigt/ }).click();
	await expect(panel).toHaveCount(0);

	// zwischen den Seiten: Abbrechen behält Seite 2 am Ring
	await start('Hüftbeuger').click();
	await page.clock.runFor(31000);
	await panel.getByRole('button', { name: /^Abbrechen/ }).click();
	await expect(panel).toHaveCount(0);
	await expect(item('Hüftbeuger').getByRole('button', { name: /Seite 2 halten starten/ })).toBeVisible();
});
