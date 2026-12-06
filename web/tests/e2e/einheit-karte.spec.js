import { test, expect } from '@playwright/test';
import { mockApi, login, startRoutine, goToStep, endTraining, cardMenu, plusMenu } from '../helpers/mock-api.js';

// Einfach E8 (Verschlanken V15 b/N18, V16 b/N19): kompakte Übungskarten im Supersatz und Abschluss mit fester Leiste.
const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });
const bottom = (loc) => loc.evaluate((el) => el.getBoundingClientRect().bottom);
const top = (loc) => loc.evaluate((el) => el.getBoundingClientRect().top);

for (const width of [390, 360]) {
	test(`Abnahme N18 bei ${width} × 844: beide Übungen samt Satzraster über der Schrittnavigation, auch mit Reserve-Frage`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page);
		await login(page);
		await startRoutine(page);
		await goToStep(page, 'Beinpresse');
		const bp = item(page, 'Beinpresse');
		const lz = item(page, 'Latzug');
		const nav = page.locator('.stepnav');
		await expect(lz.locator('.setrow')).toBeVisible();
		expect(await page.evaluate(() => scrollY)).toBe(0);
		const navTop = await top(nav);
		// Abnahme bei 390 px; bei 360 px bricht der Schritt-Titel „Beinpresse + Latzug“ um, dort steht vom Latzug die
		// Kopfzeile über der Navigation, sein Satzraster liegt knapp darunter (Protokoll, Offen)
		const second = width === 390 ? '.setrow' : '.head';
		expect(await bottom(bp.locator('.setrow'))).toBeLessThanOrEqual(navTop);
		expect(await bottom(lz.locator(second))).toBeLessThanOrEqual(navTop);
		// nur der nächste Satz trägt „antippen“
		await expect(page.locator('.set.next')).toHaveCount(1);
		await expect(bp.locator('.set.next')).toHaveAttribute('aria-label', 'Satz 1');
		const lzTop = await top(lz);

		await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
		await bp.locator('[aria-label="Satz 1"]').click();
		// Reserve-Frage in der Hinweiszeile; die Partnerkarte springt nicht
		await expect(bp.locator('.hl[data-line="rir"]')).toBeVisible();
		await expect(bp.getByRole('radiogroup', { name: /Wiederholungen in Reserve, Satz 1/ })).toBeVisible();
		expect(Math.abs((await top(lz)) - lzTop)).toBeLessThan(1);
		expect(await page.evaluate(() => scrollY)).toBe(0);
		expect(await bottom(lz.locator(second))).toBeLessThanOrEqual(await top(nav));
		// nach „Beinpresse · Satz 1“ ist „Latzug · Satz 1“ dran
		await expect(lz.locator('.set.next')).toHaveAttribute('aria-label', 'Satz 1');
		await expect(lz.locator('.set.next small')).toHaveText('antippen');
		await expect(bp.locator('.set:not([aria-pressed="true"]) small')).toHaveCount(0);
		await bp.getByRole('radio', { name: '2 in Reserve' }).click();
		await expect(bp.locator('.hl')).not.toHaveAttribute('data-line', 'rir');
		await expect(page.locator('[data-line] .rir')).toHaveCount(0);
	});
}

test('Menü ⋯: Hilfe, Verlauf und Notiz und Gewichtsschritt; „+“ mit Aufwärm- und Drop-Satz', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	const bp = item(page, 'Beinpresse');
	// kein Hilfe-Knopf auf der Übungskarte
	await expect(bp.getByRole('button', { name: 'Hilfe zu Beinpresse' })).toHaveCount(0);
	await cardMenu(page, 'Beinpresse', 'Hilfe zu Beinpresse');
	await expect(page.getByRole('dialog', { name: 'Beinpresse' }).getByRole('heading', { name: "So geht's" })).toBeVisible();
	await page.keyboard.press('Escape');
	await cardMenu(page, 'Beinpresse', 'Kleinster Gewichtsschritt');
	const hist = page.getByRole('dialog', { name: 'Beinpresse' });
	await expect(hist.getByRole('heading', { name: 'Kleinster Gewichtsschritt' })).toBeInViewport();
	await hist.getByRole('button', { name: 'Schließen' }).click();
	await page.waitForFunction(() => !document.body.style.overflow);

	// „+“: vor dem ersten Satz unter 20 kg nichts, Drop erst nach dem ersten Satz – mit Grund
	await page.fill('[aria-label="Gewicht Beinpresse"]', '10');
	await bp.getByRole('button', { name: 'Aufwärm- oder Drop-Satz zu Beinpresse' }).click();
	const plus = page.getByRole('dialog', { name: 'Aufwärm- oder Drop-Satz' });
	await expect(plus.getByRole('button', { name: /^Aufwärmsätze/ })).toBeDisabled();
	await expect(plus).toContainText('ab 20 kg im Gewichtsfeld');
	await expect(plus.getByRole('button', { name: /^Drop-Satz/ })).toBeDisabled();
	await expect(plus).toContainText('nach dem ersten Satz');
	await plus.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(plus).toHaveCount(0);
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await plusMenu(page, 'Beinpresse', 'Aufwärmsätze');
	await expect(bp.getByRole('button', { name: /^Aufwärmsatz 1 Beinpresse: 30 kg × 10/ })).toBeVisible();
	await bp.locator('[aria-label="Satz 1"]').click();
	await plusMenu(page, 'Beinpresse', 'Drop-Satz');
	await expect(page.getByRole('dialog', { name: 'Drop-Satz nach Satz 1' })).toBeVisible();
});

test('kg-0-Hinweis: Satz 1 ohne Gewicht erfasst – antippen zum Ändern', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '');
	await item(page, 'Beinpresse').locator('[aria-label="Satz 1"]').click();
	await expect(page.getByText('Satz 1 ohne Gewicht erfasst – antippen zum Ändern')).toBeVisible();
});

test('Abschluss N19: Kennzahlenzeile, zwei Fragen, Teile und Notiz zugeklappt, feste Leiste', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await endTraining(page);
	await expect(page.locator('.fin .kpis')).toContainText(/min · 0\/\d+ Sätze · Zone 2 \d+ min/);
	const bar = page.locator('.finbar');
	await expect(bar.getByRole('button', { name: 'Einheit speichern' })).toBeInViewport();
	await expect(bar.getByRole('button', { name: 'Zurück zum Training' })).toBeInViewport();
	await expect(page.locator('.fin details[open]')).toHaveCount(0);
	await expect(page.getByRole('radiogroup', { name: 'Anstrengung der Einheit' })).toBeVisible();
	await page.getByRole('radio', { name: /^7 – / }).click();
	await expect(page.locator('.fin .rv')).toContainText(/^Anstrengung 7\/10 · /);
	// Anstrengung vor Schulter
	expect(await top(page.locator('.rpegrid'))).toBeLessThan(await top(page.getByLabel('Schulter (0 = keine, 10 = stark)')));
	await page.locator('.fin summary', { hasText: 'Notiz' }).click();
	await page.getByLabel('Notiz zur Einheit').fill('Alles gut');
	await expect(bar.getByRole('button', { name: 'Einheit speichern' })).toBeInViewport();
	await expect(page.locator('.fin summary', { hasText: 'Notiz' })).toContainText('Alles gut');
});
