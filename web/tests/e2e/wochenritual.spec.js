import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, touchDrag } from '../helpers/mock-api.js';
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
	await expect(sheet.getByRole('radio').first()).toBeDisabled();
	await expect(sheet.getByRole('radio').first()).toContainText('hier geplant');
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

// WP4/K3: in der Tagesliste „Diese Woche“ (Plan) den Termin am Griff auf einen anderen Tag ziehen; erlaubte Tage
// leuchten, gespeichert wird nur diese Woche (`once`), der Hinweis bietet Rückgängig. Tippen auf die Zeile öffnet den Tag.
test('Ziehen am Griff verschiebt nur diese Woche, mit Rückgängig', async ({ page }) => {
	const mon = mondayIn();
	await page.clock.install({ time: new Date(`${mon}T07:00:00+01:00`) }); // Montag früh: alle Tage der Woche liegen vor uns
	const db = await mockApi(page, { preset: presetRoutines({ notify: { plan } }) });
	await login(page);
	await page.goto('/plan');
	await page.clock.runFor(1500); // Eingangsbewegung abwarten
	const agenda = page.locator('[data-week] ol.agenda');
	await expect(agenda.locator('li')).toHaveCount(7);
	await expect(page.locator('[data-week] ol.days')).toHaveCount(0); // runde Leiste nur auf Start, dort ohne Griff
	await expect(agenda.locator('[data-grip]')).toHaveCount(3);
	const grip = agenda.locator('li').nth(0).locator('[data-grip]');
	const box = await grip.boundingBox();
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 10, { steps: 2 });
	await expect(agenda.locator('li[data-drag="from"]')).toHaveCount(1);
	await expect(agenda.locator('li[data-drag="can"]').first()).toBeVisible();
	const target = agenda.locator('li').nth(1); // Dienstag (frei, direkt nach Montag)
	const tb = await target.boundingBox();
	await page.mouse.move(box.x + box.width / 2, tb.y + tb.height / 2, { steps: 4 });
	await expect(target).toHaveAttribute('data-drag', 'ok');
	await page.mouse.up();
	await expect(page.getByRole('dialog')).toHaveCount(0); // kein Tag-Sheet nach dem Ziehen
	await expect(page.locator('.toast')).toContainText('auf Dienstag verschoben, nur diese Woche');
	await expect.poll(() => db.user.notify.plan.find((e) => e.day === 1)?.once).toEqual({ week: mon, day: 2 });
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.user.notify.plan.find((e) => e.day === 1)?.once).toBeUndefined();
	// gesperrtes Ziel (Mittwoch hat schon einen Termin): rot umrandet, Loslassen speichert nichts
	const b2 = await grip.boundingBox();
	await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2);
	await page.mouse.down();
	const wed = agenda.locator('li').nth(2);
	const wb = await wed.boundingBox();
	await page.mouse.move(b2.x + b2.width / 2, wb.y + wb.height / 2, { steps: 6 });
	await expect(wed).toHaveAttribute('data-drag', 'no');
	await page.mouse.up();
	await expect(agenda.locator('li[data-drag]')).toHaveCount(0);
	expect(db.user.notify.plan.find((e) => e.day === 1)?.once).toBeUndefined();
	await agenda.locator('li').nth(0).getByRole('button').click(); // Tippen öffnet weiter das Tag-Sheet
	await expect(page.getByRole('dialog')).toBeVisible();
});

// Prüfung 23. 12. 2026 (S-001): die Wochenart „Pause“ pausierte nur den Montag (Ende mit `mondayKey` gebildet)
test('Wochenart „Pause“ schlägt die ganze Woche vor: Montag bis Sonntag, alle Termine', async ({ page }) => {
	const next = addDays(mondayIn(), 7);
	await mockApi(page, { preset: presetRoutines({ notify: { plan } }) });
	await login(page);
	await page.goto(`/plan/woche?w=${next}`);
	await page.getByRole('radio', { name: 'Pause' }).click();
	const sheet = page.getByTestId('pause-sheet');
	await expect(sheet).toHaveAttribute('data-view', 'range');
	const day = (ymd) => `${Number(ymd.slice(8))}.${Number(ymd.slice(5, 7))}.`;
	const fields = sheet.locator('.pf b');
	await expect(fields.nth(0)).toHaveText(`Mo., ${day(next)}`);
	await expect(fields.nth(1)).toHaveText(`So., ${day(addDays(next, 6))}`);
	await expect(sheet.locator('.pbar .pnote')).toContainText('3 Termine pausiert');
});

// Test-Lücke SEITEN-26: abgebrochenes Ziehen verschiebt keinen Termin
test('Ziehen am Griff vom System abgebrochen: Termin bleibt, kein Hinweis, die Zeile öffnet weiter den Tag', async ({ page }) => {
	const mon = mondayIn();
	await page.clock.install({ time: new Date(`${mon}T07:00:00+01:00`) });
	const db = await mockApi(page, { preset: presetRoutines({ notify: { plan } }) });
	await login(page);
	await page.goto('/plan');
	await page.clock.runFor(1500);
	const rows = page.locator('[data-week] ol.agenda li');
	const box = await rows.nth(0).locator('[data-grip]').boundingBox();
	const target = await rows.nth(1).boundingBox();
	const drag = (end) => touchDrag(page, { x: box.x + box.width / 2, y: box.y + box.height / 2, dy: target.y + target.height / 2 - box.y - box.height / 2, end });
	await drag('touchCancel');
	await expect(page.locator('[data-week] [data-drag]')).toHaveCount(0);
	await expect(page.locator('.toast')).toHaveCount(0);
	expect(db.user.notify.plan.some((e) => e.once)).toBe(false);
	await rows.nth(0).locator('.dbtn').click();
	await expect(page.getByRole('dialog', { name: /^Montag, / })).toBeVisible();
	await page.keyboard.press('Escape');
	await page.clock.runFor(1000);
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await drag('touchEnd'); // Gegenprobe: dieselbe Geste, losgelassen, verschiebt
	await expect(page.locator('.toast')).toContainText('auf Dienstag verschoben');
});
