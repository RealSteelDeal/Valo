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
	await expect(page.locator('.kpi').filter({ hasText: 'Zone 2' })).toContainText('/40 min');

	await page.getByRole('link', { name: 'Auswertung' }).click();
	await expect(page.locator('.now')).toContainText('/ 40 min');
	const soll = await page.locator('tbody tr td:nth-child(4)').allTextContents();
	expect(soll[0]).toMatch(/\/40$/);
	expect(soll.length).toBeGreaterThanOrEqual(4); // ab der Woche der ersten Einheit
	expect(soll.slice(1).every((t) => t.endsWith('/56'))).toBe(true);
	await page.getByText('Wie wird das Soll berechnet?').click();
	await expect(page.locator('details.info').first()).toContainText('Soll aus deinem Wochenplan');
	await expect(page.locator('details.info').first()).toContainText('Gilt ab');

	const other = await browser.newPage();
	await mockApi(other, { db });
	await login(other);
	await other.goto('/auswertung');
	await expect(other.locator('.now')).toContainText('/ 40 min');
	await other.close();
});

test('Trainingsplan ändern setzt das Soll ab dieser Woche, frühere Wochen bleiben', async ({ page }) => {
	const old = new Date(Date.now() - 14 * 86400000).toISOString();
	const db = await mockApi(page, { preset: { sessions: [{ id: 's0', kind: 'kraft', phase: 'a', started: old, duration_min: 60, shoulder: 0, client_id: 'c0' }] } });
	await login(page);
	await page.goto('/einstellungen');
	await expect(page.getByRole('heading', { name: 'Trainingsphase' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Trainingstag hinzufügen' }).click(); // Dienstag, Krafttag
	await expect.poll(() => db.user.goal_log).toEqual([{ from: monday(), kraft: 3, zone2: 84 }]);
	await expect.poll(() => db.user.notify?.plan?.length).toBe(4);

	await page.getByRole('link', { name: 'Auswertung' }).click();
	await expect(page.locator('.now')).toContainText('0 / 3');
	await expect(page.locator('.now')).toContainText('/ 84 min');
	const soll = await page.locator('tbody tr td:nth-child(4)').allTextContents();
	expect(soll[0]).toMatch(/\/84$/);
	expect(soll.slice(1).every((t) => t.endsWith('/56'))).toBe(true);

	await page.getByRole('link', { name: 'Start' }).click();
	await expect(page.locator('.kpi').filter({ hasText: 'Krafttage' })).toContainText('0/3');

	// Ausdauertag als Krafttag: zählt jetzt mit (eigener Eintrag ohne Bonus)
	await page.goto('/einstellungen');
	await page.getByRole('radiogroup', { name: 'Art 3' }).getByRole('radio', { name: 'Krafttag' }).click();
	await expect.poll(() => db.user.goal_log).toEqual([{ from: monday(), kraft: 4, zone2: 112 }]);
});

test('Offline geänderter Trainingsplan ändert kein Soll', async ({ page }) => {
	let failWrites = false;
	const db = await mockApi(page, { failWrites: () => failWrites });
	await login(page);
	await page.goto('/einstellungen');
	failWrites = true;
	await page.getByRole('button', { name: 'Trainingstag hinzufügen' }).click();
	await expect(page.getByText(/Nicht gespeichert/)).toBeVisible();
	expect(db.user.goal_log).toBeUndefined();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-goal_log'))?.value ?? [])).toEqual([]);
});

test('Startseite: genau die heute geplante Routine ist markiert, Wochentage tragen ihren Namen', async ({ page }) => {
	const day = new Date().getDay();
	await mockApi(page, { preset: presetRoutines({ notify: { plan: [{ day, time: '07:30', kind: 'ausdauer' }] } }) });
	await login(page);
	const marked = page.locator('.tpl').filter({ hasText: 'Heute geplant' });
	await expect(marked).toHaveCount(1);
	await expect(marked).toContainText('Mittwoch · Ausdauer');
	await expect(page.locator('.days li.today')).toHaveAttribute('title', /: Mittwoch · Ausdauer, 07:30$/);
	await expect(page.locator('.days li[title]')).toHaveCount(1);
});
