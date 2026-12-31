import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';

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
	await expect(card.getByRole('heading')).toHaveText('Noch 10\u00a0Tage Pause');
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
	await expect(card.getByRole('heading')).toHaveText('Noch 12\u00a0Tage Pause');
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
	await expect(card.getByRole('heading')).toHaveText('Noch 53\u00a0Tage Pause');
	await expect(card.locator('.pbar-days.solid')).toHaveCount(1);
	expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('Verlauf: ganz pausierte Woche wie auf Start, ohne Zahlen mit 0; trotzdem Trainiertes bleibt sichtbar', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-30T16:07:00+01:00') });
	const old = [21, 23].map((d) => ({ started: `2026-12-${d} 15:00:00.000Z`, title: 'Kraft' }));
	const breaks = [{ from: '2026-12-28', to: '2027-01-08', at: '2026-12-28T08:00:00.000Z', off: {} }];
	const db = await mockApi(page, { preset: presetSessions(old) });
	db.user.progress = { v: 1, pauses: [], breaks };
	await login(page);
	await page.goto('/verlauf');
	const card = page.locator('section.now');
	await expect(card.getByTestId('week-sentence')).toHaveText('Noch 10\u00a0Tage Pause');
	await expect(card).toContainText('bis Fr.,\u00a08.1.');
	await expect(card.locator('[data-day-state]')).toHaveCount(12);
	await expect(card).not.toContainText('Ausdauer');
	await expect(page.getByTestId('streak-row')).toContainText('bleibt in der Pause erhalten');
	await expect(page.getByText('kein Soll geplant')).toHaveCount(0);
	// über Mitternacht offen, dann zurück in die App: ein Tag weniger
	await page.clock.setFixedTime(new Date('2026-12-31T08:00:00+01:00'));
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
	await expect(card.getByTestId('week-sentence')).toHaveText('Noch 9\u00a0Tage Pause');
});

test('Verlauf: Einheit in der Pausenwoche zeigt die Kennzahlen weiter, ohne Serie nur „Pause läuft“', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-30T16:07:00+01:00') });
	const db = await mockApi(page, { preset: presetSessions([{ started: '2026-12-29 15:00:00.000Z', title: 'Kraft' }]) });
	db.user.progress = { v: 1, pauses: [], breaks: [{ from: '2026-12-28', to: '2027-01-08', at: '2026-12-28T08:00:00.000Z', off: {} }] };
	await login(page);
	await page.goto('/verlauf');
	const card = page.locator('section.now');
	await expect(card.getByTestId('week-sentence')).toHaveText('Noch 10\u00a0Tage Pause');
	await expect(card.locator('.tl-kpi-label').first()).toHaveText('Kraft');
	await expect(card.locator('.tl-kpi-value').first()).toHaveText('1');
	await expect(page.getByTestId('streak-row')).toContainText('Pause läuft');
});

test('Verlauf: bleibt neben der Pause ein Rest-Soll, zeigt die Woche es weiter; „pausiert bis“ zählt anschließende Pausen mit', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-30T16:07:00+01:00') });
	const db = await mockApi(page, { preset: presetSessions([21, 23].map((d) => ({ started: `2026-12-${d} 15:00:00.000Z`, title: 'Kraft' }))) });
	db.user.progress = { v: 1, pauses: [], breaks: [['2026-12-30', '2027-01-03'], ['2027-01-04', '2027-01-10']].map(([from, to], i) => ({ from, to, at: `2026-12-29T0${i + 1}:00:00.000Z`, off: i ? {} : { '2026-12-28': { kraft: 1, zone2: 0 } } })) };
	await login(page);
	await page.goto('/verlauf');
	await expect(page.locator('section.now .tl-kpi-value').first()).toHaveText('0');
	await expect(page.locator('section.now [data-day-state]')).toHaveCount(0);
	await expect(page.getByTestId('streak-row')).toContainText('pausiert bis So.,\u00a010.1.');
});

test('Termin-Tag in der Pause: „Andere Routine starten“ steht auch abgewählt da, mit laufender Einheit bleibt die Karte', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('tl-quick', JSON.stringify({ v: 1, items: ['kg'] })));
	const { card } = await start(page, '2026-12-28', '2027-01-08');
	// Mi., 30. 12.: heute ein Termin im Plan
	await page.clock.setFixedTime(new Date('2027-01-01T10:00:00+01:00'));
	await page.reload();
	await expect(card).toBeVisible();
	await page.getByTestId('other-routine').click();
	const sheet = page.getByRole('dialog');
	await sheet.getByRole('button', { name: /Ganzkörper/ }).first().click();
	await page.waitForURL(/einheit/);
	await page.goto('/');
	await expect(page.getByRole('link', { name: /Einheit fortsetzen/ })).toBeVisible();
	await expect(card).toBeVisible();
	await expect(page.locator('[data-today="planned"]')).toHaveCount(0);
	await expect(page.getByText('Heute · ', { exact: false })).toHaveCount(0);
});
