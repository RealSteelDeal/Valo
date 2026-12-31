import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, startRoutine, goToStep, showTab } from '../helpers/mock-api.js';

// Geschmacksfragen 31. 12. 2026: angehaltene Uhr („Zeit pausiert“, läuft mit dem nächsten Satz weiter), eine Zeile statt
// der Karte während einer Einheit, in der Pause kein Vorschlag zum Nachholen.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

test('Uhr anhalten zeigt „Zeit pausiert“, der nächste Satz startet sie wieder; Start zeigt eine Zeile', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-14T16:05:00+01:00') }); // Montag, Krafttag
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await expect(page.locator('.today-card')).toBeVisible();
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await showTab(page, 'Beinpresse');
	const halt = page.getByTestId('clock-paused');
	await expect(halt).toHaveCount(0);
	await page.locator('button.clock').click();
	await expect(halt).toHaveText('Zeit pausiert');
	await page.locator('section.step .it').first().locator('.set[data-set$=":0"]').click();
	await expect(halt).toHaveCount(0);

	await page.goto('/');
	const line = page.locator('.today-line');
	await expect(line).toHaveText(/Ganzkörper · Kraft\s*läuft seit 16:05/);
	await expect(page.locator('.today-card')).toHaveCount(0);
	await expect(page.getByRole('button', { name: /^Starten: / })).toHaveCount(0);
});

test('Ruhetag: „Als Nächstes“ ist während einer Einheit eine Zeile, danach wieder die Karte', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-15T10:00:00+01:00') }); // Dienstag, kein Termin
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await expect(page.locator('.next-card')).toBeVisible();
	await page.locator('.next-card .startrow button').first().click();
	await expect(page).toHaveURL(/\/einheit/);
	await page.goto('/');
	await expect(page.locator('.today-line')).toBeVisible();
	await expect(page.locator('.next-card')).toHaveCount(0);
});

test('In der Pause: kein Vorschlag zum Nachholen, auch nicht über den Link der Mitteilung', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-15T10:00:00+01:00') });
	const db = await mockApi(page, { preset: presetRoutines() });
	db.user.progress = { v: 1, pauses: [], breaks: [{ from: '2026-12-15', to: '2026-12-15', at: '2026-12-15T07:00:00.000Z', off: {} }] };
	await login(page);
	await page.goto('/?umplanen');
	await expect(page.locator('[data-today="paused"]')).toBeVisible();
	await expect(page).toHaveURL(/\/$/);
	await page.waitForTimeout(600);
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.locator('[data-hint="missed"]')).toHaveCount(0);
});
