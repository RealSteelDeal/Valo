import { test, expect } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// L-S07 Variante B (Paket C3): In der Woche nach einer verpassten Woche bietet „Pause einlegen“ einmal „Letzte Woche“.
test.use({ timezoneId: 'Europe/Vienna' });

const mondayKey = (offsetWeeks) => {
	const d = new Date();
	d.setHours(12, 0, 0, 0);
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offsetWeeks * 7);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

test('Vorwoche nachträglich pausieren: Chip „Letzte Woche“, danach Wartezeit', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Pause einlegen' }).click();
	const s = page.getByRole('dialog', { name: 'Pause einlegen' });
	const last = s.getByRole('radio', { name: /^Letzte Woche\s*bis / });
	await expect(last).toBeVisible();
	await expect(s.getByRole('radio')).toHaveCount(5);
	await last.click();
	await expect(s).toContainText('Die verpasste Woche bricht deine Serie dann nicht.');
	await s.getByRole('button', { name: 'Letzte Woche pausieren' }).click();
	await expect(page.locator('.toast')).toContainText('Letzte Woche pausiert');
	await expect.poll(() => (db.user.progress?.pauses || []).map((p) => p.from)).toEqual([mondayKey(-1)]);
	await page.waitForFunction(() => !document.querySelector('[role=dialog]'));
	await page.getByRole('button', { name: 'Pause einlegen' }).click();
	await expect(s).toContainText('Nächste Pause ab');
	await expect(s.getByRole('radio', { name: /^Letzte Woche/ })).toHaveCount(0);
});
