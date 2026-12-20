import { test, expect } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';
import { dateIn, addDays } from '../helpers/clock.js';

// Wochenplanung neu (20. 12. 2026, ersetzt L-S07 Variante B „Letzte Woche“ mit Wartezeit): Das Pausen-Sheet schlägt
// „Ausgefallenes pausieren“ nur vor, wenn in den letzten 14 Tagen ein Kraft-Termin ohne Einheit blieb; danach ist der
// Ausfall pausiert und der Vorschlag weg, eine neue Pause geht ohne Wartezeit.
test.use({ timezoneId: 'Europe/Vienna' });

test('Ausgefallenes pausieren: Vorschlag nur bei echten Ausfällen, rückwirkend bis 14 Tage, danach weg', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Pause einlegen' }).click();
	const s = page.getByRole('dialog', { name: 'Pause einlegen' });
	const missed = s.getByTestId('pause-missed');
	await expect(missed).toBeVisible();
	await expect(missed).toHaveAttribute('aria-checked', 'true');
	await expect(missed).toContainText('ausgefallen');
	await expect(s.getByRole('radio')).toHaveCount(2);
	await s.getByTestId('pause-go').click();
	await expect(page.locator('.toast')).toContainText('Pausiert');
	const today = dateIn();
	await expect.poll(() => (db.user.progress?.breaks || []).length).toBe(1);
	const [b] = db.user.progress.breaks;
	expect(b.from >= addDays(today, -14)).toBe(true);
	expect(b.to < today).toBe(true);
	await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
	await page.getByRole('button', { name: 'Pause einlegen' }).click();
	await expect(s.getByTestId('pause-sheet')).toBeVisible();
	await expect(s.getByTestId('pause-missed')).toHaveCount(0);
	await expect(s.getByTestId('pause-custom')).toBeVisible();
});
