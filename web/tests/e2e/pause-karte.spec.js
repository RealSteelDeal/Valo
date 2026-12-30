import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Pausen-Karte auf Start (Lukas 30. 12. 2026, Variante A „Foto“): Mensch beim Ausruhen, „Noch n Tage Pause“, ein Strich je
// Tag, erster Termin danach; die Wochenleiste zeigt die Pause als Band.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

async function start(page, from, to, more = []) {
	await page.clock.install({ time: new Date('2026-12-30T16:07:00+01:00') });
	await page.emulateMedia({ reducedMotion: 'reduce' });
	const db = await mockApi(page, { preset: presetRoutines() });
	db.user.progress = { v: 1, pauses: [], breaks: [{ from, to, at: `${from}T08:00:00.000Z`, off: {} }, ...more] };
	db.user.profile = { sex: 'm' };
	const asked = [];
	page.on('request', (r) => { const m = /\/fotos\/(pause_\w)\.webp/.exec(r.url()); if (m) asked.push(m[1]); });
	await login(page);
	const card = page.locator('[data-today="paused"]');
	await expect(card).toBeVisible();
	return { card, asked, db };
}

test('Mitten in der Pause: Foto, Tage, nächster Termin, Info und Band', async ({ page }) => {
	const { card, asked, db } = await start(page, '2026-12-28', '2027-01-08');
	await expect(card.getByRole('heading')).toHaveText('Noch 10 Tage Pause');
	const img = card.locator('.hero-photo img');
	await expect(img).toHaveAttribute('src', /\/fotos\/pause_m\.webp\?v=/);
	await expect(img).toHaveAttribute('alt', '');
	await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
	expect([...new Set(asked)].sort()).toEqual(['pause_f', 'pause_m']); // die Anfrage verrät das Geschlecht nicht
	await expect(card.locator('[data-day-state]')).toHaveCount(12);
	await expect(card.locator('[data-day-state="past"]')).toHaveCount(2);
	await expect(card).toContainText('seit 28.12.');
	await expect(card).toContainText('bis Fr.,\u00a08.1.');
	await expect(card.getByTestId('pause-next')).toContainText(/Danach geht’s weiter\s*Mo\.,\u00a011\.1\. · Ganzkörper · Kraft/);
	await expect(card).not.toContainText('Keine Erinnerungen');
	await card.getByRole('button', { name: 'Info: Was heißt Pause?' }).click();
	await expect(card).toContainText('Keine Erinnerungen, pausierte Termine zählen nicht zum Soll.');
	const days = page.locator('ol.days > li');
	await expect(days).toHaveCount(7);
	expect(await days.evaluateAll((l) => l.map((x) => x.dataset.paused))).toEqual(['from', 'mid', 'mid', 'mid', 'mid', 'mid', 'mid']);
	const stop = card.getByRole('button', { name: 'Pause heute beenden' });
	await expect(stop).toBeInViewport({ ratio: 1 });
	await stop.click();
	await expect(card).toHaveCount(0);
	await expect.poll(() => db.user.progress.breaks[0].to).toBe('2026-12-29');
});

test('Zwei Pausen direkt hintereinander: Karte zählt bis zum Ende der zweiten, Beenden lässt die zweite stehen', async ({ page }) => {
	const { card } = await start(page, '2026-12-28', '2027-01-03', [{ from: '2027-01-04', to: '2027-01-10', at: '2026-12-29T08:00:00.000Z', off: {} }]);
	await expect(card.getByRole('heading')).toHaveText('Noch 12 Tage Pause');
	await expect(card).toContainText('bis So.,\u00a010.1.');
	await expect(card.getByTestId('pause-next')).toContainText('Mo.,\u00a011.1.');
	await card.getByRole('button', { name: 'Pause heute beenden' }).click();
	await expect(page.getByText('Pause beendet, die nächste beginnt am Mo.,\u00a04.1.')).toBeVisible();
	await expect(card).toHaveCount(0);
});

test('Letzter Tag und lange Pause, 360 px ohne Überlauf', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 740 });
	const { card, db } = await start(page, '2026-12-30', '2026-12-30');
	await expect(card.getByRole('heading')).toHaveText('Letzter Pausentag');
	await expect(card.locator('.pbar-days')).toHaveCount(0);
	await expect(card.getByTestId('pause-next')).toContainText('Fr.,\u00a01.1.');
	db.user.progress.breaks = [{ from: '2026-12-29', to: '2027-02-20', at: '2026-12-29T08:00:00.000Z', off: {} }];
	await page.evaluate(() => localStorage.removeItem('tl-progress'));
	await page.reload();
	await expect(card.getByRole('heading')).toHaveText('Noch 53 Tage Pause');
	await expect(card.locator('.pbar-days.solid')).toHaveCount(1);
	expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
