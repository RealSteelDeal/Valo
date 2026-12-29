import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startRoutine, chooseAct, endTraining, skipBlock } from '../helpers/mock-api.js';
import { COUNTDOWN, SESSION } from '../../src/lib/voice.js';

// Countdown in Stufen, Hinweise am Ausdauer-Timer, Überzeit mit Frage, Konfetti und Trainer im Abschluss (Lukas 18. 12. 2026)
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

async function ausdauer10(page) {
	await page.clock.install();
	const db = await mockApi(page);
	await login(page);
	await startRoutine(page, 'Ausdauer');
	for (let i = 0; i < 2; i++) {
		await skipBlock(page); // „Weglassen“ steht seit der ruhigen Einheit im ⋯
		await page.getByRole('button', { name: 'Nächster Schritt' }).click();
	}
	await page.getByRole('button', { name: /^Anpassen – Dauer Ausdauer, 45\smin$/ }).click();
	for (let i = 0; i < 7; i++) await page.getByRole('button', { name: /^−5: Dauer Ausdauer/ }).click();
	await expect(page.locator('.tm')).toHaveText('10:00');
	await chooseAct(page, 'Ausdauer', 'Crosstrainer');
	return db;
}
const titles = (spot) => new RegExp(`^(${COUNTDOWN[spot].titles.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{\w+\\\}/g, '\\d+')).join('|')})$`);

test('Alle sechs Werte offen: der Hinweis liegt über dem Titel, Ring und Felder bleiben stehen', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // sonst pulsiert der Ring beim Hinweis
	await page.setViewportSize({ width: 390, height: 844 });
	await ausdauer10(page);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.getByRole('button', { name: /^Weitere Werte/ }).click();
	const top = (sel) => page.locator(sel).evaluate((el) => el.getBoundingClientRect().top);
	const before = [await top('.timer .dial'), await top('.vals')];
	await page.clock.fastForward('04:58');
	await page.clock.runFor(3000);
	const hint = page.locator('.cdhint');
	await expect(hint).toHaveAttribute('data-spot', 'half');
	expect(await top('.timer .dial')).toBe(before[0]);
	expect(await top('.vals')).toBe(before[1]);
	const h = await hint.boundingBox();
	expect(h.y + h.height).toBeLessThanOrEqual(before[0] + 1);
});

test('Ausdauer-Timer: Stufen, Hinweiskarte, „Letzte Minute“ bis 0, Geschafft mit Überzeit, „Noch etwas dranhängen?“', async ({ page }) => {
	await ausdauer10(page);
	const dial = page.locator('.timer .dial');
	// Prüfung 23. 12. 2026 (E-005, Revision von „Platz schon vor dem Start“): vor dem Start kein Platzhalter, sonst rutscht
	// START am Handy aus dem ersten Blick; ab dem Start steht der Platz, im Lauf springt nichts
	await expect(page.locator('.cdslot')).toHaveCount(0);
	const startBtn = page.getByRole('button', { name: 'Start', exact: true });
	const fits = await startBtn.evaluate((el) => el.getBoundingClientRect().bottom <= document.querySelector('.stepnav').getBoundingClientRect().top);
	expect(fits, 'START ganz über der Fußleiste').toBe(true);
	await startBtn.click();
	await expect(page.locator('.cdslot')).toHaveCount(1);
	await expect(page.getByRole('button', { name: /^Anpassen/ })).toHaveCount(0); // nur am stehenden Timer
	await expect(dial).toHaveAttribute('data-stage', '1');

	// Marken nur frisch (höchstens 2 s zu spät): je knapp davor springen, dann über die Marke laufen
	await page.clock.fastForward('04:59');
	await page.clock.runFor(2000);
	const hint = page.locator('.cdhint');
	await expect(hint).toHaveAttribute('data-spot', 'half');
	await expect(hint.locator('.big')).toHaveText('½');
	await expect(hint.locator('b')).toHaveText(titles('half'));
	await page.clock.runFor(5000);
	await expect(hint).toHaveCount(0); // nach 4 s weg

	await page.clock.fastForward('01:53');
	await page.clock.runFor(2000);
	await expect(dial).toHaveAttribute('data-stage', '2');
	await expect(hint).toHaveAttribute('data-spot', 'three');
	await page.clock.fastForward('01:58');
	await page.clock.runFor(2000);
	await expect(dial).toHaveAttribute('data-stage', '3');
	await expect(hint).toHaveAttribute('data-spot', 'one');
	await page.clock.runFor(30000);
	await expect(hint).toHaveAttribute('data-spot', 'one'); // bleibt bis 0

	await page.clock.runFor(31000);
	await expect(page.locator('.donec')).toHaveText('Geschafft');
	await expect(hint).toHaveAttribute('data-spot', 'done');
	await expect(page.getByRole('timer')).toHaveText(/^\+0:\d\d Überzeit$/);
	await expect(page.locator('[data-ask]')).toHaveCount(0);
	await page.clock.runFor(61000);
	const ask = page.locator('[data-ask]');
	await expect(ask).toContainText('Noch etwas dranhängen?');
	await ask.getByRole('button', { name: '+5 min' }).click();
	await expect(ask).toHaveCount(0);
	await expect(page.locator('.tm')).toHaveText(/^[45]:\d\d$/); // 5 min ab jetzt (auf volle Minuten)
	await expect(page.locator('button.go')).toHaveText(/Pause/);
});

test('Einheit fertig: Konfetti einmal und Überschrift vom Trainer; reduziert kein Konfetti', async ({ page }) => {
	await ausdauer10(page);
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.clock.fastForward('10:00');
	await page.clock.runFor(2000);
	await endTraining(page);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	const h1 = page.locator('main.done h1');
	await expect(h1).toBeVisible();
	const all = Object.values(SESSION).flatMap((p) => p.titles);
	expect(all).toContain(await h1.textContent());
	await expect(h1).toHaveAttribute('data-trainer', '');
	await expect(page.locator('.tl-confetti i')).toHaveCount(44);
});

test.describe('reduziert', () => {
	test.use({ reducedMotion: 'reduce' });
	test('kein Konfetti, Hinweise und Stufen bleiben', async ({ page }) => {
		await ausdauer10(page);
		await page.getByRole('button', { name: 'Start', exact: true }).click();
		await page.clock.fastForward('04:59');
		await page.clock.runFor(2000);
		await expect(page.locator('.cdhint')).toHaveAttribute('data-spot', 'half');
		expect(await page.locator('.cdhint').evaluate((el) => el.getAnimations().length)).toBe(0);
		await page.clock.fastForward('05:00');
		await page.clock.runFor(2000);
		await endTraining(page);
		await page.getByRole('button', { name: 'Speichern', exact: true }).click();
		await expect(page.locator('main.done h1')).toBeVisible();
		await expect(page.locator('.tl-confetti')).toHaveCount(0);
	});
});
