// Prüfung Oberfläche 23. 12. 2026: die schweren Funde der Einheit (E-001 bis E-003, E-008) als Prüfungen.
// E-004 steht in studio.spec.js und routine.test.js, E-005 in countdown.spec.js, E-006 in liveMerge.test.js und
// geraete.spec.js, E-007 in dehnen.spec.js, E-009 in einheit-c1.spec.js.
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, goToStep, presetRoutines, startRoutine, cardMenu, skipBlock } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const card = (page, name) => page.locator('article.it').filter({ has: page.locator('h3', { hasText: name }) });
const live = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tl-live') || 'null'));

async function start(page, step = 'Hyperextension', preset = presetRoutines({ phase: 'b' })) {
	const db = await mockApi(page, { preset });
	await login(page);
	await startRoutine(page);
	await goToStep(page, step);
	return db;
}

test('E-001: nach „Rest mit …“ kündigt die laufende Pause die neue Übung an, Rückgängig wieder die alte', async ({ page }) => {
	await start(page);
	await page.fill('[aria-label="Gewicht Hyperextension"]', '10').catch(() => {});
	await card(page, 'Hyperextension').locator('.set').first().click();
	const next = page.locator('.rest .rnext');
	await expect(next).toContainText('Hyperextension · Satz 2');
	await cardMenu(page, 'Hyperextension', 'Alternative für Hyperextension');
	const picker = page.getByRole('dialog').filter({ has: page.locator('[data-swap-suggest]') });
	const name = (await picker.locator('[data-swap-suggest] button.pick b, [data-swap-suggest] button.pick').first().innerText()).split('\n')[0].trim();
	await picker.locator('[data-swap-suggest] button.pick').first().click();
	await page.getByRole('dialog', { name: 'Rest tauschen?' }).getByRole('button', { name: 'Rest tauschen' }).click();
	const s = await live(page);
	const id = Object.keys(s.added)[0];
	expect(s.rest.from).toBe(id);
	await expect(next).toContainText('· Satz 1');
	await expect(next).not.toContainText('Hyperextension');
	expect(s.rest.body).not.toContain('Hyperextension');
	expect(name.length).toBeGreaterThan(0);
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(next).toContainText('Hyperextension · Satz 2');
	expect((await live(page)).rest.from).toBe('kraft-hy-6');
});

test('E-002: „Heute weglassen“ lobt nicht und startet keine Pause, es geht zum nächsten Schritt; Rückgängig führt zurück', async ({ page }) => {
	await start(page);
	const title = page.locator('section.step h2').first();
	await expect(title).toContainText('Hyperextension');
	await page.getByRole('button', { name: 'Mehr zu Hyperextension' }).click();
	await page.getByRole('button', { name: 'Heute weglassen' }).click();
	await expect(page.locator('[data-undo-toast]')).toContainText('Hyperextension heute weggelassen');
	await expect(title).not.toContainText('Hyperextension');
	await expect(page.locator('.rest.show')).toHaveCount(0);
	await expect(page.locator('.rest')).not.toContainText('Geschafft');
	expect((await live(page)).rest ?? null).toBeNull();
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(title).toContainText('Hyperextension');
	await expect(card(page, 'Hyperextension')).not.toHaveClass(/dropped/);
});

test('E-003: ein weggelassener Block zählt nicht „3 von 3“', async ({ page }) => {
	const preset = presetRoutines({ phase: 'b' });
	const gk = preset.templates.find((t) => t.id === 'own_gk');
	gk.blocks = gk.blocks.map((b) => (b.id === 'prep' ? { ...b, optional: true } : b));
	await start(page, 'Vorbereitung', preset);
	await expect(page.locator('section.step .crumb')).toContainText(/0 von \d/);
	await skipBlock(page);
	await expect(page.locator('section.step .skip.on')).toContainText('Heute weggelassen.');
	await expect(page.locator('section.step .crumb')).toHaveCount(0);
	await expect(page.locator('section.step')).not.toContainText(/\d von \d/);
	await page.locator('section.step .skip.on').getByRole('button', { name: 'Doch machen' }).click();
	await expect(page.locator('section.step .crumb')).toContainText(/0 von \d/);
});

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
test.describe('Android (Web Push direkt möglich)', () => {
	test.use({ userAgent: ANDROID });
	test('E-008: das Angebot zur Pausen-Mitteilung liegt nicht mehr über START, es steht in der ersten Pause', async ({ page }) => {
		await page.addInitScript(() => {
			if (!('PushManager' in window)) window.PushManager = function PushManager() {};
			if (typeof Notification !== 'undefined') Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'default' });
		});
		await mockApi(page, { preset: presetRoutines({ phase: 'b' }) });
		await login(page);
		await startRoutine(page);
		await page.locator('section.step').waitFor();
		await expect(page.locator('[data-undo-toast]')).toHaveCount(0);
		await expect(page.getByText('Pausenende auch bei gesperrtem Handy melden?')).toHaveCount(0);
		await goToStep(page, 'Hyperextension');
		await page.fill('[aria-label="Gewicht Hyperextension"]', '10').catch(() => {});
		await card(page, 'Hyperextension').locator('.set').first().click();
		const offer = page.locator('.rest .rpush');
		await expect(offer).toContainText('Pausenende auch bei gesperrtem Handy melden?');
		await expect(offer.getByRole('button', { name: 'Einschalten' })).toBeVisible();
		expect(await page.evaluate(() => localStorage.getItem('tl-push-offer'))).toBe('1');
		// einmal je Gerät: mit dem Ende dieser Pause ist das Angebot weg
		await page.locator('.rest').getByRole('button', { name: 'Weiter' }).click();
		await expect(offer).toHaveCount(0);
	});
});
