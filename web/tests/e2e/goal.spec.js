import { test, expect } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

const monday = () => {
	const d = new Date();
	d.setHours(0, 0, 0, 0);
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const base = { id: 'u1', email: 'test@example.at', collectionId: '_pb_users_auth_', collectionName: 'users', phase_log: [] };

test('Soll liegt am Konto: alte Wochen behalten ihr Soll, zweites Gerät sieht dasselbe', async ({ page, browser }) => {
	const old = new Date(Date.now() - 21 * 86400000).toISOString();
	const db = await mockApi(page, {
		preset: {
			user: { ...base, goal_log: [{ from: '2000-01-03', kraft: 2, zone2: 56 }, { from: monday(), kraft: 2, zone2: 40 }] },
			sessions: [{ id: 's0', kind: 'kraft', phase: 'a', started: old, duration_min: 60, shoulder: 0, client_id: 'c0' }]
		}
	});
	await login(page);
	await expect(page.getByTestId('week-line')).toContainText('/40 min'); // Satzzeile statt Kacheln (V12 b)

	await page.locator('nav.tabbar').getByRole('link', { name: 'Verlauf' }).click();
	await expect(page.locator('.now')).toContainText('von 40 min');
	await page.locator('#wochen > summary').click(); // Wochen im Detail als Akkordeon (V17 b)
	const soll = await page.locator('tbody tr td:nth-child(3)').allTextContents();
	expect(soll[0]).toMatch(/\/40$/);
	expect(soll.length).toBeGreaterThanOrEqual(4); // ab der Woche der ersten Einheit
	expect(soll.slice(1).every((t) => t.endsWith('/56'))).toBe(true);
	await page.getByText('Wie wird das Soll berechnet?').click();
	await expect(page.locator('#wochen details.info')).toContainText('Soll aus deinem Wochenplan');
	await expect(page.locator('#wochen details.info')).toContainText('Gilt ab');

	const other = await browser.newPage();
	await mockApi(other, { db });
	await login(other);
	await other.goto('/verlauf');
	await expect(other.locator('.now')).toContainText('von 40 min');
	await other.close();
});

test('Startseite: genau die heute geplante Routine ist markiert, Wochentage tragen ihren Namen', async ({ page }) => {
	const day = new Date().getDay();
	await mockApi(page, { preset: presetRoutines({ notify: { plan: [{ day, time: '07:30', kind: 'ausdauer' }] } }) });
	await login(page);
	const marked = page.locator('.today-card');
	await expect(marked).toHaveCount(1);
	await expect(marked).toContainText('Mittwoch · Ausdauer');
	// Seit dem Tag-Sheet (B2, L-S01) trägt der Knopf des Tages den Plan im Namen (kein title am Tag mehr)
	await expect(page.locator('.days li.today .dbtn')).toHaveAttribute('aria-label', /^[A-Z][a-z] \d{1,2}, Mittwoch · Ausdauer 07:30 – [A-Z][a-z]+: Ausdauer, (zählt zum Soll|Bonus)$/);
	await expect(page.locator('.days li .dbtn[aria-label*="07:30"]')).toHaveCount(1);
});
