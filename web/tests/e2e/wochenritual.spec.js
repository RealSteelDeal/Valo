import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';
import { mondayIn, addDays } from '../helpers/clock.js';

// „Deine neue Woche“ (Wochenplanung neu, Lukas 20. 12. 2026, docs/konzepte/wochenplan-pause.md): Termine nur für die
// eine Woche verschieben, Wochenart „Wenig Zeit“, erst „Woche festlegen“ speichert (Plan-Eintrag `ahead`, `plan_remind.done`).
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const SHOTS = process.env.RITUAL_SHOTS;
const plan = [
	{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk' },
	{ day: 3, time: '08:00', kind: 'ausdauer', optional: false },
	{ day: 5, time: '16:00', kind: 'kraft', routine: 'own_gk' }
];

test('Woche planen: verschieben, Wenig Zeit, Woche festlegen speichert nur diese Woche', async ({ page }) => {
	const next = addDays(mondayIn(), 7);
	const db = await mockApi(page, { preset: presetRoutines({ notify: { plan } }) });
	await login(page);
	await page.goto(`/plan/woche?w=${next}`);
	await expect(page.getByRole('heading', { level: 1, name: 'Deine neue Woche' })).toBeVisible();
	await expect(page.locator('main')).toHaveAttribute('data-week', next);
	const rows = page.locator('button.row');
	await expect(rows).toHaveCount(3);
	await expect(page.getByRole('radio', { name: 'Wie immer' })).toHaveAttribute('aria-checked', 'true');
	await expect(page.locator('main')).not.toHaveAttribute('data-unsaved', '');
	if (SHOTS) await page.screenshot({ path: `${SHOTS}/ritual.png` });

	// Montag verschieben: Sheet mit 7 Tagen, Vorschlag vorausgewählt erst nach Tipp, Hauptaktion nennt den Tag
	await rows.first().click();
	const sheet = page.getByRole('dialog', { name: 'Termin verschieben' });
	await expect(sheet.getByRole('radio')).toHaveCount(7);
	await expect(sheet.getByRole('radio').first()).toBeDisabled(); // hier geplant
	const pick = sheet.locator('[data-pick]');
	await pick.click();
	if (SHOTS) await page.screenshot({ path: `${SHOTS}/ritual-verschieben.png` });
	await sheet.getByRole('button', { name: /^Auf \S+ verschieben$/ }).click();
	await expect(sheet).toBeHidden();
	await expect(page.locator('main')).toHaveAttribute('data-unsaved', '');
	await expect(page.getByText(/Nur diese Woche, sonst Montag/)).toBeVisible();
	expect(db.user.notify.plan.some((e) => e.ahead)).toBe(false); // noch nichts gespeichert

	// Wenig Zeit: Dauer je Einheit wählbar, Kraft-Termine „höchstens 30 min“
	await page.getByRole('radio', { name: 'Wenig Zeit' }).click();
	await page.getByRole('radio', { name: '30 min' }).click();
	await expect(page.getByText(/höchstens 30\u00a0min/).first()).toBeVisible();

	await page.getByRole('button', { name: 'Woche festlegen' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	await expect(page.locator('.toast')).toContainText('festgelegt');
	await expect.poll(() => db.user.plan_remind?.done).toBe(next);
	const saved = db.user.notify.plan;
	const mon = saved.find((e) => e.day === 1);
	expect(mon.ahead).toEqual([expect.objectContaining({ week: next, budget: 30 })]);
	expect(Number.isInteger(mon.ahead[0].day) && mon.ahead[0].day !== 1).toBe(true);
	// der Plan selbst bleibt: Montag 16:00 gilt ab der Woche danach wieder
	expect(saved.map((e) => [e.day, e.time])).toEqual(plan.map((e) => [e.day, e.time]));
});

test('Woche planen ohne Änderung merkt sich nur, dass die Woche steht (auch ohne Netz)', async ({ page, context }) => {
	const next = addDays(mondayIn(), 7);
	const db = await mockApi(page, { preset: presetRoutines({ notify: { plan } }) });
	await login(page);
	await page.goto(`/plan/woche?w=${next}`);
	await expect(page.locator('button.row')).toHaveCount(3);
	await context.setOffline(true);
	await page.getByRole('button', { name: 'Woche festlegen' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	await context.setOffline(false);
	await expect.poll(() => db.user.plan_remind?.done).toBe(next);
	expect(db.user.notify.plan.some((e) => e.ahead)).toBe(false);
});

test('Termin auslassen und „Doch machen“; ohne Netz kein Festlegen mit Änderung', async ({ page, context }) => {
	const next = addDays(mondayIn(), 7);
	await mockApi(page, { preset: presetRoutines({ notify: { plan } }) });
	await login(page);
	await page.goto(`/plan/woche?w=${next}`);
	await page.locator('button.row').nth(1).click();
	await page.getByRole('dialog', { name: 'Termin verschieben' }).getByRole('button', { name: /^In KW \d+ auslassen$/ }).click();
	await expect(page.locator('button.row')).toHaveCount(2);
	await expect(page.locator('[data-skipped]')).toContainText('ausgelassen');
	await context.setOffline(true);
	await expect(page.getByText('Woche festlegen geht nur mit Netz.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Woche festlegen' })).toBeDisabled();
	await context.setOffline(false);
	await page.locator('[data-skipped]').getByRole('button', { name: 'Doch machen' }).click();
	await expect(page.locator('button.row')).toHaveCount(3);
	await expect(page.locator('main')).not.toHaveAttribute('data-unsaved', '');
});
