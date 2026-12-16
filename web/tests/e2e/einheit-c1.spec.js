// Paket C1 „Einheit-Ablauf“ (16. 12. 2026): Übung hinzufügen und nach Satz 1 tauschen (L-E09), im Wechsel (L-E13),
// heute weglassen und aus Routinen entfernen (L-E11), „Heute ohne Studio“ (L-E39), Übersicht mit Kürzung (L-E32).
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, goToStep, presetRoutines, startRoutine, openBudget } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const card = (page, name) => page.locator('article.it').filter({ has: page.locator('h3', { hasText: name }) });
const live = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tl-live') || 'null'));

async function start(page, step = 'Hyperextension') {
	const db = await mockApi(page, { preset: presetRoutines({ phase: 'b' }) });
	await login(page);
	await startRoutine(page);
	await goToStep(page, step);
	return db;
}

test('L-E09/L-E13: Übung hinzufügen am Ende des Blocks, dann mit der vorigen im Wechsel; Rückgängig nimmt sie heraus', async ({ page }) => {
	await start(page);
	await page.getByRole('button', { name: 'Übung hinzufügen' }).click();
	const picker = page.getByRole('dialog', { name: 'Übung hinzufügen' });
	await picker.getByRole('searchbox', { name: 'Übung suchen' }).fill('Beinbeuger');
	await picker.locator('button.pick', { hasText: 'Beinbeuger-Maschine' }).click();
	await expect(page.locator('[data-undo-toast]')).toContainText('hinzugefügt');
	await expect(card(page, 'Beinbeuger-Maschine')).toBeVisible();
	const s = await live(page);
	const [id, e] = Object.entries(s.added)[0];
	expect(e.key).toBe('bbm');
	expect(e.sets).toBe(3);

	// die neue Übung ist der aktuelle Schritt; im Wechsel: Hyperextension und die neue Übung bilden heute einen Supersatz
	await expect(page.locator('section.step h2')).toHaveText('Beinbeuger-Maschine');
	await goToStep(page, 'Hyperextension');
	await page.getByRole('button', { name: 'Mehr zu Hyperextension' }).click();
	await page.getByRole('button', { name: /Mit nächster Übung im Wechsel/ }).click();
	await expect(page.locator('section.step h2')).toHaveText(/^Supersatz [A-Z]$/);
	expect((await live(page)).pairs).toMatchObject({ 'kraft-hy-6': id });
	await page.getByRole('button', { name: 'Mehr zu Hyperextension' }).click();
	await page.getByRole('button', { name: 'Wechsel aufheben' }).click();
	await expect(page.locator('section.step h2')).not.toHaveText(/^Supersatz/);
});

test('L-E09: Tausch nach Satz 1 – „Rest mit …?“, erfasster Satz bleibt, die neue Übung bekommt die offenen Sätze', async ({ page }) => {
	await start(page);
	const hy = card(page, 'Hyperextension');
	await page.fill('[aria-label="Gewicht Hyperextension"]', '10').catch(() => {});
	await hy.locator('.set').first().click();
	await page.getByRole('button', { name: 'Alternative für Hyperextension' }).click();
	const picker = page.getByRole('dialog').filter({ has: page.locator('[data-swap-suggest]') });
	await picker.locator('[data-swap-suggest] button.pick').first().click();
	const ask = page.getByRole('dialog', { name: /^Rest mit / });
	await expect(ask).toContainText('Der bisherige Satz bleibt');
	await ask.getByRole('button', { name: /weitermachen$/ }).click();
	const s = await live(page);
	const split = Object.values(s.added)[0];
	expect(split).toMatchObject({ from: 'kraft-hy-6', keep: 1, sets: 2 });
	await expect(hy.locator('.set')).toHaveCount(1);
});

test('L-E11: Vorbereitung heute weglassen warnt sichtbar, „Doch machen“ nimmt es zurück; Entfernen aus Routinen nur mit Netz', async ({ page, context }) => {
	await start(page, 'Vorbereitung');
	const first = page.locator('section.step article.it').first();
	const name = (await first.locator('h3').innerText()).trim();
	await page.getByRole('button', { name: `Mehr zu ${name}` }).click();
	await page.getByRole('button', { name: 'Heute weglassen' }).click();
	await expect(page.getByRole('dialog')).toContainText('Vorbereitung');
	await page.getByRole('button', { name: /heute weglassen$/ }).click();
	await expect(first).toHaveClass(/dropped/);
	await expect(first).toContainText('Heute weggelassen.');
	await expect(page.locator('section.step .prepwarn').first()).toBeVisible();
	await first.getByRole('button', { name: `Doch machen: ${name}` }).click();
	await expect(first).not.toHaveClass(/dropped/);

	await goToStep(page, 'Hyperextension');
	await context.setOffline(true);
	await page.getByRole('button', { name: 'Mehr zu Hyperextension' }).click();
	await page.getByRole('button', { name: 'Nicht mehr in meinen Routinen' }).click();
	const sheet = page.getByRole('dialog', { name: /nicht mehr in/ });
	await expect(sheet).toContainText('Aus 1 Routine');
	await expect(sheet).toContainText('Routinen ändern geht nur mit Netz.');
	await expect(sheet.getByRole('button', { name: 'Aus Routinen entfernen' })).toBeDisabled();
	await context.setOffline(false);
	await expect(sheet.getByRole('button', { name: 'Aus Routinen entfernen' })).toBeEnabled();
});

test('L-E39: „Heute ohne Studio“ im Tauschen zeigt nur Übungen für daheim und gilt für die Einheit', async ({ page }) => {
	await start(page, 'Beinpresse');
	await page.getByRole('button', { name: /^Alternative für Latzug/ }).click();
	const sw = page.getByRole('switch', { name: /Heute ohne Studio/ });
	await expect(sw).not.toBeChecked();
	await sw.check();
	await expect(page.getByText('Nur Übungen mit Geräten für daheim')).toBeVisible();
	expect((await live(page)).home).toBe(true);
	const names = await page.locator('[data-swap-suggest] button.pick').allInnerTexts();
	for (const n of names) expect(n).not.toMatch(/Kabel|Maschine/);
});

test('L-E32: Übersicht zeigt zuerst die Schritte, die Kürzung zugeklappt darunter', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await openBudget(page, 'Mittwoch · Ausdauer');
	const sheet = page.getByRole('dialog', { name: 'Wie viel Zeit hast du?' });
	await sheet.getByRole('radio', { name: 'Eigene' }).click();
	await sheet.getByRole('textbox', { name: 'Eigene Zeit in Minuten' }).fill('15');
	await sheet.getByRole('button', { name: /starten · ca\. 15 min$/ }).click();
	await expect(page).toHaveURL(/\/einheit$/);
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	const ov = page.getByRole('dialog', { name: 'Übersicht' });
	const list = ov.locator('.ovlist');
	const cut = ov.locator('details.budget');
	await expect(cut).toBeVisible();
	await expect(cut).not.toHaveAttribute('open', '');
	await expect(cut.locator('summary')).toContainText(/\d+ Übung(en)? gekürzt/);
	// Schritte vor der Kürzung
	const [a, b] = await Promise.all([list.boundingBox(), cut.boundingBox()]);
	expect(a.y).toBeLessThan(b.y);
});
