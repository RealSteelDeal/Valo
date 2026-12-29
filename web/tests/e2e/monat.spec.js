// Monatsaufgabe (Erfolge EF-5, docs/konzepte/erfolge.md „EF-5“): wählen im Verlauf, Stand ohne „verfehlt“, einmal
// gefeiert in der Zusammenfassung wie ein Meilenstein, am Konto gemerkt; Schalter „Erfolge zeigen“ aus = keine Zeile.
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions, startRoutine, endTraining, goToStep, showTab } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const monthNow = () => {
	const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Vienna' }));
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
// Der Überblick zeigt ohne Einheit den Leerzustand: eine Einheit vor zwei Monaten (kein Einfluss auf den Monat)
const withHistory = () => ({ ...presetRoutines(), ...presetSessions([{ started: daysAgo(60), sets: [{ key: 'bp', kg: 60, reps: 12 }] }]) });

test('EF-5 wählen: höchstens fünf Vorschläge aus dem Plan, gespeichert am Konto, Rückgängig', async ({ page }) => {
	const db = await mockApi(page, { preset: withHistory() });
	await login(page);
	await page.goto('/verlauf');
	const row = page.getByTestId('month-row');
	await expect(row).toHaveAttribute('data-state', 'choose');
	await expect(row).toContainText('Monatsaufgabe wählen');
	await row.click();
	const sheet = page.getByRole('dialog', { name: /^Monatsaufgabe / });
	const cards = sheet.locator('[data-task]');
	expect(await cards.count()).toBeGreaterThan(0);
	expect(await cards.count()).toBeLessThanOrEqual(5);
	await expect(sheet).not.toContainText(/Schulter/);
	await expect(sheet.getByRole('button', { name: 'Übernehmen' })).toBeInViewport();
	await sheet.locator('[data-task="neu"]').click();
	await sheet.getByRole('button', { name: 'Übernehmen' }).click();
	await expect.poll(() => db.user.progress?.month?.task).toBe('neu');
	expect(db.user.progress.month.m).toBe(monthNow());
	await expect(row).toHaveAttribute('data-state', 'open');
	await expect(row).toContainText('Eine neue Übung ausprobieren · noch offen');
	await expect(page.getByText(/verfehlt/)).toHaveCount(0);
	await page.locator('[data-undo-toast]').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.user.progress?.month).toBeUndefined();
	await expect(row).toHaveAttribute('data-state', 'choose');
});

test('EF-5 geschafft: einmal gefeiert in der Zusammenfassung und am Konto gemerkt', async ({ page }) => {
	const preset = { ...presetRoutines(), ...presetSessions([{ started: daysAgo(40), sets: [{ key: 'bp', kg: 60, reps: 12 }] }]) };
	const db = await mockApi(page, { preset });
	db.user.progress = { v: 1, pauses: [], celebrated: {}, month: { m: monthNow(), task: 'neu', at: new Date().toISOString() } };
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await showTab(page, 'Latzug');
	await page.locator('.it').filter({ has: page.locator('h3', { hasText: 'Latzug' }) }).locator('.set[data-set$=":0"]').click();
	await endTraining(page);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page.locator('main.done h1').waitFor();
	const feier = page.getByTestId('milestone-feier');
	await expect(feier).toContainText('Monatsaufgabe geschafft.'); // Titel kurz, Satz darunter (wording.md)
	await expect(feier).toContainText('Eine neue Übung ausprobiert.');
	await expect.poll(() => db.user.progress?.month?.done).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	await page.getByRole('link', { name: 'Fertig' }).click();
	await page.goto('/verlauf');
	await expect(page.getByTestId('month-row')).toHaveAttribute('data-state', 'done');
	await expect(page.getByTestId('month-row')).toContainText('geschafft');
});

test('EF-5 Schalter „Erfolge zeigen“ aus: keine Zeile', async ({ page }) => {
	const db = await mockApi(page, { preset: withHistory() });
	db.user.progress = { v: 1, pauses: [], show: false };
	await login(page);
	await page.goto('/verlauf');
	await expect(page.locator('section.now')).toBeVisible(); // L-T26: „Noch offen …“ steht in den Kacheln, kein Satz
	await expect(page.getByTestId('month-row')).toHaveCount(0);
});

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`EF-5 Zeile und Sheet bei ${width} px ${scheme}`, async ({ page }) => {
			await page.setViewportSize({ width, height: 844 });
			await page.emulateMedia({ colorScheme: scheme });
			await mockApi(page, { preset: withHistory() });
			await login(page);
			await page.goto('/verlauf');
			await page.getByTestId('month-row').click();
			const sheet = page.getByRole('dialog', { name: /^Monatsaufgabe / });
			await expect(sheet.getByRole('button', { name: 'Übernehmen' })).toBeInViewport();
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		});
	}
}
