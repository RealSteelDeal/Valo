import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';
import { dateIn, addDays } from '../helpers/clock.js';

// Freiwilliger Pausengrund (Lukas 22. 12. 2026, Konzept docs/konzepte/wochenplan-pause.md 3.5): Chips im Pausen-Sheet nur
// mit Einwilligung a2, der Grund geht nie als Klartext an den Server (Bestandskonto ohne Verschlüsselung: nur auf dem
// Gerät), Start zeigt „Krank“ mit „Gute Besserung.“, Verlauf ▸ Einheiten zeigt die Pause als Zeile und gestreifte Tage.

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const consent = (text) => [{ kind: 'a', given: true, text, policy: 22, source: 'policy', at: '2026-12-22T08:00:00Z' }];

async function customRange(page, from, to) {
	await page.getByRole('dialog', { name: 'Pause einlegen' }).getByTestId('pause-custom').click();
	const s = page.getByRole('dialog', { name: 'Eigener Zeitraum' });
	const cal = s.getByTestId('range-calendar');
	for (const k of [from, to]) {
		for (let i = 0; i < 3 && !(await cal.locator(`[data-day="${k}"]`).count()); i++) await cal.getByRole('button', { name: 'Nächster Monat' }).click();
		await cal.locator(`[data-day="${k}"]`).click();
	}
	return s;
}

test('Grund „Krank“: im Sheet wählen, auf Start und im Verlauf sehen, später ändern; nie Klartext am Server', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
	const db = await mockApi(page, { preset: { ...presetRoutines(), consent: consent('a2') } });
	await login(page);
	const today = dateIn();
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Pause einlegen' }).click();
	const s = await customRange(page, today, addDays(today, 3));
	const chips = s.getByTestId('pause-reason');
	await expect(chips.getByRole('button')).toHaveText(['Krank', 'Urlaub', 'Viel los', 'Anderes']);
	await expect(chips).toContainText('Bleibt auf diesem Gerät, bis du die Verschlüsselung einrichtest.');
	const krank = chips.getByRole('button', { name: 'Krank' });
	await krank.click();
	await expect(krank).toHaveAttribute('aria-pressed', 'true');
	await krank.click();
	await expect(krank).toHaveAttribute('aria-pressed', 'false');
	await krank.click();
	await s.getByTestId('pause-go').click();
	await expect(page.locator('.toast')).toContainText('Pause');
	await expect.poll(() => (db.user.progress?.breaks || []).length).toBe(1);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-break_notes')).value)).toEqual({ [today]: 'krank' });
	expect(db.user.break_notes ?? null).toBeNull();
	expect(db.user.enc_break_notes ?? null).toBeNull();
	expect(JSON.stringify(db.user.progress)).not.toMatch(/krank/i);

	await page.goto('/');
	const card = page.locator('[data-today="paused"]');
	await expect(card.locator('.why')).toHaveText('Krank');
	await expect(card).toContainText('Gute Besserung.');

	await page.goto('/verlauf?tab=einheiten');
	const row = page.locator(`[data-pause="${today}"]`);
	await expect(row).toContainText('Krank');
	await expect(row).toContainText('Serie bleibt');
	expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
	await row.click();
	const rs = page.getByRole('dialog', { name: 'Grund der Pause' });
	await rs.getByRole('button', { name: 'Urlaub' }).click();
	await expect(rs.getByRole('button', { name: 'Urlaub' })).toHaveAttribute('aria-pressed', 'true');
	await rs.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(rs.getByRole('button', { name: 'Krank' })).toHaveAttribute('aria-pressed', 'true');
	await rs.getByRole('button', { name: 'Urlaub' }).click();
	await rs.getByRole('button', { name: 'Schließen' }).click();
	await expect(row).toContainText('Urlaub');

	await page.getByRole('radio', { name: 'Kalender' }).click();
	const day = page.getByTestId('month-calendar').locator(`[data-day="${today}"]`);
	await expect(day).toHaveAttribute('data-paused', '');
	await expect(day).toHaveAttribute('aria-label', /: Urlaub$/);
	expect(db.user.break_notes ?? null).toBeNull();
});

test('Ohne Einwilligung a2: keine Chips, sondern der Weg zur Einwilligung', async ({ page }) => {
	await mockApi(page, { preset: { ...presetRoutines(), consent: consent('a1') } });
	await login(page);
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Pause einlegen' }).click();
	const s = page.getByRole('dialog', { name: 'Pause einlegen' });
	await expect(s.getByTestId('pause-sheet')).toBeVisible();
	await expect(s.getByTestId('pause-reason')).toHaveCount(0);
	await expect(s.getByTestId('pause-reason-way').getByRole('link', { name: 'Einwilligung ansehen' })).toHaveAttribute('href', '/einwilligung?erneut&ziel=%2Fplan');
	await expect(s).toContainText('Einen Grund wie „krank“ kannst du angeben, wenn du in die neue Fassung einwilligst.');
});
