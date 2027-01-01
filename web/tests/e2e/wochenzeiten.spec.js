import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';
import { mondayIn, addDays } from '../helpers/clock.js';

// Trainingszeit lernen und Kalender beim Planen (Lukas 1. 1. 2027, „1 A, 2 B, 3 A“; docs/konzepte/wochenplan-pause.md 7).
// Das native Modul „Calendar“ ist gemockt (`__tlCalendar`), die Swift-Seite baut `ios.yml`.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const SHOTS = process.env.RITUAL_SHOTS;
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
const plan = [
	{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk' },
	{ day: 3, time: '08:00', kind: 'ausdauer', optional: false },
	{ day: 5, time: '16:00', kind: 'kraft', routine: 'own_gk' }
];
// feste Winterwoche ohne Feiertag am Montag (Freitag, 15. 1. 2027)
const NOW = new Date('2027-01-15T12:00:00+01:00');
const next = () => addDays(mondayIn(+NOW), 7);

async function openWeek(page, { late = false, calendar = null } = {}) {
	await page.clock.setFixedTime(NOW);
	const sets = [{ key: 'legpress', kg: 60, reps: 10 }, { key: 'legpress', kg: 60, reps: 10 }];
	const sessions = late ? [1, 2, 3, 4].map((i) => ({ started: new Date(`${addDays(mondayIn(+NOW), -7 * i)}T17:3${i}:00+01:00`).toISOString(), kind: 'kraft', sets })) : [];
	const db = await mockApi(page, { preset: { ...presetRoutines({ notify: { plan } }), ...presetSessions(sessions) } });
	if (calendar) {
		await page.addInitScript(({ auth, busy }) => {
			const w = window;
			w.__calls = [];
			w.__auth = auth;
			w.__tlCalendar = {
				status: async () => ({ auth: w.__auth }),
				request: async () => { w.__calls.push('request'); w.__auth = w.__answer || 'granted'; return { auth: w.__auth }; },
				busy: async () => { w.__calls.push('busy'); return { busy: busy.map(([a, b]) => ({ start: +new Date(a), end: +new Date(b) })) }; }
			};
		}, calendar);
	}
	await login(page);
	if (late) {
		// die Einheiten für die übliche Uhrzeit kommen aus dem Auswertungsstand
		await page.goto('/verlauf');
		await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('tl-stats')))).toBe(true);
	}
	await page.goto(`/plan/woche?w=${next()}`);
	await expect(page.locator('button.row')).toHaveCount(3);
	return db;
}

test('Übliche Uhrzeit: „Immer 17:30“ ändert den Plan erst mit „Woche festlegen“, mit Rückgängig', async ({ page }) => {
	const db = await openWeek(page, { late: true });
	const ask = page.locator('[data-usual]');
	await expect(ask).toHaveCount(1);
	await expect(ask).toContainText('Montags startest du meist um 17:30.');
	await shot(page, 'uhrzeit');
	await ask.getByRole('button', { name: 'Immer 17:30' }).click();
	await expect(ask).toHaveCount(0);
	await expect(page.locator('button.row').first()).toContainText('17:30');
	await expect(page.locator('button.row').first()).toBeFocused();
	await expect(page.locator('.toast')).toContainText('Montags immer um 17:30');
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect(ask).toHaveCount(1);
	await ask.getByRole('button', { name: 'Immer 17:30' }).click();
	expect(db.user.notify.plan.find((e) => e.day === 1).time).toBe('16:00');
	await page.getByRole('button', { name: 'Woche festlegen' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	await expect.poll(() => db.user.notify.plan.map((e) => [e.day, e.time, !!e.ahead])).toEqual([[1, '17:30', false], [3, '08:00', false], [5, '16:00', false]]);
});

test('Übliche Uhrzeit: „So lassen“ fragt nicht wieder und ändert nichts', async ({ page }) => {
	await openWeek(page, { late: true });
	await page.locator('[data-usual]').getByRole('button', { name: 'So lassen' }).click();
	await expect(page.locator('[data-usual]')).toHaveCount(0);
	await expect(page.locator('main')).not.toHaveAttribute('data-unsaved', '');
	await page.reload();
	await expect(page.locator('button.row')).toHaveCount(3);
	await expect(page.locator('[data-usual]')).toHaveCount(0);
});

test('Im Browser keine Spur vom Kalender', async ({ page }) => {
	await openWeek(page);
	await expect(page.getByTestId('kalender')).toHaveCount(0);
	await expect(page.locator('[data-clash]')).toHaveCount(0);
});

test('Kalender: erst die Erklärung, dann iOS; Überschneidung mit Vorschlag, nur für diese Woche übernommen', async ({ page }) => {
	const mon = next();
	const sent = [];
	page.on('request', (r) => sent.push(`${r.url()} ${r.postData() || ''}`));
	page.on('console', (m) => sent.push(m.text()));
	const db = await openWeek(page, { calendar: { auth: 'prompt', busy: [[`${mon}T15:07:00`, `${mon}T17:23:00`], [`${addDays(mon, 1)}T15:00:00`, `${addDays(mon, 1)}T17:00:00`]] } });
	const cal = page.getByTestId('kalender');
	await expect(cal).toContainText('Kalender einbeziehen?');
	expect(await page.evaluate(() => window.__calls)).toEqual([]);
	await expect(page.getByRole('button', { name: 'Woche festlegen' })).toBeInViewport({ ratio: 1 });
	await shot(page, 'kalender-frage');
	await cal.getByRole('button', { name: 'Weiter' }).click();
	const row = page.locator('button.row').first();
	await expect(row).toContainText('Belegt bis 17:23, Vorschlag 17:45');
	await expect(page.locator('[data-clash]')).toHaveCount(1);
	expect(await page.evaluate(() => window.__calls[0])).toBe('request');
	await expect(cal.getByRole('switch').or(cal.getByRole('checkbox'))).toBeChecked();
	await shot(page, 'kalender-belegt');

	await row.click();
	const sheet = page.getByRole('dialog', { name: 'Termin verschieben' });
	await expect(sheet.getByRole('radio', { name: /^Di/ })).toContainText('belegt');
	await shot(page, 'kalender-sheet');
	await sheet.getByRole('button', { name: 'Nur diese Woche um 17:45' }).click();
	await expect(sheet).toBeHidden();
	await expect(row).toContainText('17:45');
	await expect(row).toContainText('Nur diese Woche, sonst 16:00');
	await expect(page.locator('[data-clash]')).toHaveCount(0);
	// verschoben gälte wieder 16:00, am Dienstag also belegt
	await row.click();
	await expect(sheet.getByRole('radio', { name: /^Di/ })).toContainText('belegt');
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	// zurück geht es im selben Sheet
	await row.click();
	await sheet.getByRole('button', { name: 'Wieder um 16:00' }).click();
	await expect(page.locator('main')).not.toHaveAttribute('data-unsaved', '');
	await row.click();
	await sheet.getByRole('button', { name: 'Nur diese Woche um 17:45' }).click();
	await page.getByRole('button', { name: 'Woche festlegen' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	const entry = db.user.notify.plan.find((e) => e.day === 1);
	expect([entry.time, entry.ahead]).toEqual(['16:00', [{ week: mon, time: '17:45' }]]);
	// belegte Zeiten bleiben im Speicher der Seite
	const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
	const secret = ['15:07', '17:23'].flatMap((t) => { const d = new Date(`${mon}T${t}:00+01:00`); return [t, String(+d), d.toISOString().slice(11, 16)]; });
	for (const text of [stored, ...sent]) for (const s of secret) expect(text).not.toContain(s);
});

test('Kalender: „Später“ fragt iOS nicht, der Schalter bleibt; abgelehnt führt in die Einstellungen', async ({ page }) => {
	await openWeek(page, { calendar: { auth: 'prompt', busy: [] } });
	const cal = page.getByTestId('kalender');
	await cal.getByRole('button', { name: 'Später' }).click();
	const toggle = cal.getByRole('switch').or(cal.getByRole('checkbox'));
	await expect(toggle).not.toBeChecked();
	await page.reload();
	await expect(toggle).not.toBeChecked();
	expect(await page.evaluate(() => window.__calls)).toEqual([]);
	await toggle.click();
	await expect(cal).toContainText('Kalender einbeziehen?');
	await page.evaluate(() => (window.__answer = 'denied'));
	await cal.getByRole('button', { name: 'Weiter' }).click();
	await expect(cal).toContainText('Valo darf deinen Kalender nicht lesen.');
	await expect(cal.getByRole('button', { name: 'Einstellungen öffnen' })).toBeVisible();
	await shot(page, 'kalender-abgelehnt');
});
