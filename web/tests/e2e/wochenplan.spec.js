import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';
import { mondayIn, weekdayIn } from '../helpers/clock.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

/** Konto mit Routinen wie nach der Migration plus „Kraft B“ (Zone 2 40 min statt 28). */
function preset(plan) {
	const p = presetRoutines({ notify: { plan } });
	const b = structuredClone(p.templates.find((t) => t.id === 'own_gk'));
	b.blocks.find((x) => x.id === 'cardio').items[0].seconds = 2400;
	p.templates.push({ ...b, id: 'own_b', key: 'kb.u.u1', name: 'Kraft B', sort: 3 });
	return p;
}
const dayRow = (page, name) => page.getByRole('button', { name: new RegExp(`^${name}:`) });
const sheet = (page, name) => page.getByRole('dialog', { name });

test('Wochenplan: Mo Kraft 17:30, Mi Bonus, Fr Kraft B – am Konto, Soll ab Montag, frühere Wochen bleiben', async ({ page }) => {
	const old = new Date(Date.now() - 14 * 86400000).toISOString();
	const db = await mockApi(page, { preset: { ...preset([]), sessions: [{ id: 's0', kind: 'kraft', phase: 'a', started: old, duration_min: 60, shoulder: 0, client_id: 'c0' }] } });
	await login(page);
	await page.getByRole('link', { name: 'Routinen & Wochenplan' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	await expect(page.locator('.dayrow')).toHaveCount(7);
	await expect(page.locator('.dayrow.rest')).toHaveCount(7);
	await expect(page.getByText('Kein Trainingstag geplant – keine Erinnerungen, kein Wochen-Soll.')).toBeVisible();

	await dayRow(page, 'Montag').click();
	const mo = sheet(page, 'Montag');
	await mo.getByRole('radio', { name: 'Ganzkörper · Krafttag' }).click();
	await expect(page.locator('.toast')).toContainText('Montag: Ganzkörper · Krafttag');
	await expect(mo.getByRole('switch', { name: /Zählt zum Wochen-Soll/ })).toBeChecked();
	await mo.getByLabel('Uhrzeit').fill('17:30');
	await expect.poll(() => db.user.notify?.plan?.[0]?.time).toBe('17:30');
	await page.keyboard.press('Escape');
	await expect(mo).toBeHidden();

	await dayRow(page, 'Mittwoch').click();
	const mi = sheet(page, 'Mittwoch');
	await mi.getByRole('radio', { name: 'Mittwoch · Ausdauer' }).click();
	await expect(mi.getByRole('switch', { name: /Zählt zum Wochen-Soll/ })).not.toBeChecked();
	await expect(mi.getByText('Bonus – zählt nicht ins Soll')).toBeVisible();
	await page.keyboard.press('Escape');

	await dayRow(page, 'Freitag').click();
	await sheet(page, 'Freitag').getByRole('radio', { name: 'Kraft B' }).click();
	await page.keyboard.press('Escape');

	await expect.poll(() => db.user.notify?.plan).toEqual([
		{ day: 1, time: '17:30', kind: 'kraft', routine: 'own_gk', optional: false },
		{ day: 3, time: '16:00', kind: 'ausdauer', routine: 'own_mi', optional: true },
		{ day: 5, time: '16:00', kind: 'kraft', routine: 'own_b', optional: false }
	]);
	await expect.poll(() => db.user.goal_log).toEqual([{ from: '2000-01-03', kraft: 2, zone2: 56 }, { from: mondayIn(), kraft: 2, zone2: 68 }]);
	await expect(dayRow(page, 'Montag')).toHaveAccessibleName('Montag: Ganzkörper · Krafttag, 17:30');
	await expect(dayRow(page, 'Mittwoch')).toHaveAccessibleName('Mittwoch: Mittwoch · Ausdauer, 16:00, Bonus');
	await expect(page.locator('.goalnote')).toContainText('Soll pro Woche: 2 Krafttage · Zone 2 68 min. Gilt ab Mo');
	await expect(page.locator('.rcard', { hasText: 'Kraft B' })).toContainText('Fr');

	// Rückgängig stellt den vorigen Plan wieder her
	await dayRow(page, 'Samstag').click();
	await sheet(page, 'Samstag').getByRole('radio', { name: 'Kraft B' }).click();
	await page.keyboard.press('Escape');
	await expect.poll(() => db.user.notify?.plan?.length).toBe(4);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.user.notify?.plan?.length).toBe(3);
	await expect(dayRow(page, 'Samstag')).toHaveAccessibleName('Samstag: Ruhetag');

	await page.goto('/auswertung');
	await expect(page.locator('.now')).toContainText('Soll 68 min');
	await page.locator('#wochen > summary').click(); // Wochen im Detail als Akkordeon (V17 b)
	const soll = await page.locator('tbody tr td:nth-child(4)').allTextContents();
	expect(soll[0]).toMatch(/\/68$/);
	expect(soll.length).toBeGreaterThanOrEqual(3);
	expect(soll.slice(1).every((t) => t.endsWith('/56'))).toBe(true);

	await page.goto('/einstellungen');
	await expect(page.getByRole('link', { name: /Routinen & Wochenplan/ })).toContainText('Mo Ganzkörper · Krafttag · Mi Mittwoch · Ausdauer · Fr Kraft B');
});

test('Startseite: „Heute“ zeigt genau die geplante Routine, die anderen stehen darunter', async ({ page }) => {
	const day = weekdayIn();
	await mockApi(page, { preset: preset([{ day, time: '07:30', kind: 'kraft', routine: 'own_b', optional: false }]) });
	await login(page);
	const today = page.locator('.today-card');
	await expect(today.locator('.tl-eyebrow')).toHaveText('Heute · 07:30'); // Uhrzeit als Überzeile, Titel nur der Name
	await expect(today.getByRole('heading', { level: 3 })).toHaveText('Kraft B');
	await expect(page.locator('.today-card')).toHaveCount(1);
	await expect(page.getByRole('heading', { name: 'Weitere Routinen' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Kraft B starten' })).toHaveCount(1);
	await expect(page.locator('.tpls li')).toHaveCount(2);
	await expect(page.locator('.days li.today')).toHaveAttribute('title', /: Kraft B, 07:30$/);

	await page.getByRole('button', { name: 'Kraft B starten' }).click();
	await expect(page).toHaveURL(/\/einheit$/);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')).tplKey)).toBe('kb.u.u1');
});

test('Offline: Änderung am Wochenplan wird zurückgenommen, Soll bleibt', async ({ page }) => {
	let failWrites = false;
	const db = await mockApi(page, { preset: preset([{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }]), failWrites: () => failWrites });
	await login(page);
	await page.goto('/plan');
	await expect(dayRow(page, 'Dienstag')).toHaveAccessibleName('Dienstag: Ruhetag');
	const before = structuredClone(db.user.goal_log);
	failWrites = true;
	await dayRow(page, 'Dienstag').click();
	await sheet(page, 'Dienstag').getByRole('radio', { name: 'Kraft B' }).click();
	await expect(page.locator('.toast')).toContainText('Kein Netz – Wochenplan nicht gespeichert');
	await page.keyboard.press('Escape');
	await expect(dayRow(page, 'Dienstag')).toHaveAccessibleName('Dienstag: Ruhetag');
	expect(db.user.notify.plan).toHaveLength(1);
	expect(db.user.goal_log).toEqual(before);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-goal_log'))?.dirty ?? false)).toBe(false);
});

test('Neues Konto: Standardplan wird übernommen und verknüpft', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await expect(page.getByText('Standardplan übernommen – anpassbar unter Routinen & Wochenplan')).toBeVisible();
	expect(db.templates.map((t) => [t.key, t.format, t.archived])).toEqual([['gk.u.u1', 2, false], ['mi.u.u1', 2, false]]);
	await expect.poll(() => db.user.notify?.plan?.map((e) => [e.day, e.routine, e.optional])).toEqual([
		[1, db.templates[0].id, false],
		[3, db.templates[1].id, true],
		[5, db.templates[0].id, false]
	]);
	await expect.poll(() => db.user.goal_log).toEqual([{ from: '2000-01-03', kraft: 2, zone2: 56 }]);
});

test('Wochenplan: „Rückgängig“ im Hinweis geht bei offenem Tages-Sheet', async ({ page }) => {
	const db = await mockApi(page, { preset: preset([]) });
	await login(page);
	await page.goto('/plan');
	await dayRow(page, 'Dienstag').click();
	const di = sheet(page, 'Dienstag');
	await di.getByRole('radio', { name: 'Ganzkörper · Krafttag' }).click();
	await expect(page.locator('.toast')).toContainText('Dienstag: Ganzkörper · Krafttag');
	await expect.poll(() => db.user.notify?.plan?.length).toBe(1);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.user.notify?.plan?.length).toBe(0);
	await expect(di).toBeVisible();
	await expect(di.getByRole('radio', { name: 'Ruhetag' })).toHaveAttribute('aria-checked', 'true');
	await expect(dayRow(page, 'Dienstag')).toHaveAccessibleName('Dienstag: Ruhetag');
});
