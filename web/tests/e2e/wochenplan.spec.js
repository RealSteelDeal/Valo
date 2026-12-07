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
// Verschlanken N21: Ruhetage stehen zusammengefasst in einer Zeile; „+ Tag“ wählt erst den Wochentag, dann im selben Sheet
async function openDay(page, name) {
	if (await dayRow(page, name).count()) return dayRow(page, name).click();
	await page.getByRole('button', { name: 'Trainingstag hinzufügen' }).click();
	await sheet(page, 'Trainingstag hinzufügen').getByRole('button', { name: new RegExp(name) }).click();
}
// Kurzform sichtbar (aria-hidden), ausgeschrieben als visuell verborgener Text für Screenreader
const expectRest = (page, name) => expect(page.locator('.restline .resttx .sr')).toHaveText(new RegExp(name));

test('Wochenplan: Mo Kraft 17:30, Mi Bonus, Fr Kraft B – am Konto, Soll ab Montag, frühere Wochen bleiben', async ({ page }) => {
	const old = new Date(Date.now() - 14 * 86400000).toISOString();
	const db = await mockApi(page, { preset: { ...preset([]), sessions: [{ id: 's0', kind: 'kraft', phase: 'a', started: old, duration_min: 60, shoulder: 0, client_id: 'c0' }] } });
	await login(page);
	await page.locator('nav.tabbar').getByRole('link', { name: 'Plan' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	// N21/N25: ohne Trainingstag keine sieben Ruhetag-Zeilen, sondern eine Zeile mit „+ Tag“
	await expect(page.locator('.dayrow')).toHaveCount(0);
	await expect(page.locator('.restline')).toContainText('Noch kein Trainingstag');
	await expect(page.getByText('Ohne Trainingstag keine Erinnerungen und kein Wochen-Soll.')).toBeVisible();
	await expect(page.getByText('Kein Trainingstag geplant')).toHaveCount(0); // keine Dublette zur Karte

	// „+ Tag“: „Ruhetag“ ist dort keine (vorgewählte) Auswahl, „Anderer Tag“ führt zurück zur Tageswahl
	await page.getByRole('button', { name: 'Trainingstag hinzufügen' }).click();
	await sheet(page, 'Trainingstag hinzufügen').getByRole('button', { name: /Dienstag/ }).click();
	const di = sheet(page, 'Dienstag');
	await expect(di.getByRole('radio', { name: 'Ruhetag' })).toHaveCount(0);
	await expect(di.locator('[aria-checked="true"]')).toHaveCount(0);
	await di.getByRole('button', { name: 'Anderer Tag' }).click();
	await expect(sheet(page, 'Trainingstag hinzufügen').getByRole('button', { name: /Montag/ })).toBeVisible();
	await sheet(page, 'Trainingstag hinzufügen').getByRole('button', { name: /Montag/ }).click();
	const mo = sheet(page, 'Montag');
	await mo.getByRole('radio', { name: 'Ganzkörper · Krafttag' }).click();
	await expect(page.locator('.toast')).toContainText('Montag: Ganzkörper · Krafttag');
	await expect(mo.getByRole('switch', { name: /Zählt zum Wochen-Soll/ })).toBeChecked();
	await mo.getByLabel('Uhrzeit').fill('17:30');
	await expect.poll(() => db.user.notify?.plan?.[0]?.time).toBe('17:30');
	await page.keyboard.press('Escape');
	await expect(mo).toBeHidden();

	await openDay(page, 'Mittwoch');
	const mi = sheet(page, 'Mittwoch');
	await mi.getByRole('radio', { name: 'Mittwoch · Ausdauer' }).click();
	await expect(mi.getByRole('switch', { name: /Zählt zum Wochen-Soll/ })).not.toBeChecked();
	await expect(mi.getByText('Bonus – zählt nicht ins Soll')).toBeVisible();
	await page.keyboard.press('Escape');

	await openDay(page, 'Freitag');
	await sheet(page, 'Freitag').getByRole('radio', { name: 'Kraft B' }).click();
	await page.keyboard.press('Escape');

	await expect.poll(() => db.user.notify?.plan).toEqual([
		{ day: 1, time: '17:30', kind: 'kraft', routine: 'own_gk', optional: false },
		{ day: 3, time: '16:00', kind: 'ausdauer', routine: 'own_mi', optional: true },
		{ day: 5, time: '16:00', kind: 'kraft', routine: 'own_b', optional: false }
	]);
	await expect.poll(() => db.user.goal_log).toEqual([{ from: '2000-01-03', kraft: 2, zone2: 56 }, { from: mondayIn(), kraft: 2, zone2: 88 }]); // Ausdauer = alle Cardio-Blöcke (Aufwärmen 2 × 10 min dazu)
	await expect(dayRow(page, 'Montag')).toHaveAccessibleName('Montag: Ganzkörper · Krafttag, 17:30');
	await expect(dayRow(page, 'Mittwoch')).toHaveAccessibleName('Mittwoch: Mittwoch · Ausdauer, 16:00, Bonus');
	await expect(page.locator('.goalnote')).toContainText('Soll: 2× Kraft · Ausdauer 88 min. Gilt ab Mo');
	await expect(page.locator('.dayrow')).toHaveCount(3);
	for (const row of await page.locator('.dayrow').all()) expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(56);
	await expect(page.locator('.restline .resttx [aria-hidden="true"]')).toHaveText('Ruhetage: Di · Do · Sa · So');
	await expectRest(page, 'Dienstag, Donnerstag, Samstag, Sonntag');
	await expect(page.locator('.rcard', { hasText: 'Kraft B' })).toContainText('Fr');

	// Rückgängig stellt den vorigen Plan wieder her
	await openDay(page, 'Samstag');
	await sheet(page, 'Samstag').getByRole('radio', { name: 'Kraft B' }).click();
	await page.keyboard.press('Escape');
	await expect.poll(() => db.user.notify?.plan?.length).toBe(4);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.user.notify?.plan?.length).toBe(3);
	await expect(dayRow(page, 'Samstag')).toHaveCount(0);
	await expectRest(page, 'Samstag');

	await page.goto('/verlauf');
	await expect(page.locator('.now')).toContainText('Soll 88 min');
	await page.locator('#wochen > summary').click(); // Wochen im Detail als Akkordeon (V17 b)
	const soll = await page.locator('tbody tr td:nth-child(3)').allTextContents();
	expect(soll[0]).toMatch(/\/88$/);
	expect(soll.length).toBeGreaterThanOrEqual(3);
	expect(soll.slice(1).every((t) => t.endsWith('/56'))).toBe(true);

	// Seit V20 b steht der Wochenplan nur noch im Tab „Plan“ (keine Kurzfassung mehr in den Einstellungen)
	await page.goto('/plan');
	await expect(page.locator('.dayrow')).toHaveText([/Mo.*Ganzkörper · Krafttag/, /Mi.*Mittwoch · Ausdauer/, /Fr.*Kraft B/]);
});

test('Startseite: „Heute“ zeigt genau die geplante Routine, die anderen über den Tab „Plan“', async ({ page }) => {
	const day = weekdayIn();
	await mockApi(page, { preset: preset([{ day, time: '07:30', kind: 'kraft', routine: 'own_b', optional: false }]) });
	await login(page);
	const today = page.locator('.today-card');
	await expect(today.locator('.tl-eyebrow')).toHaveText('Heute · 07:30'); // Uhrzeit als Überzeile, Titel nur der Name
	await expect(today.getByRole('heading', { level: 3 })).toHaveText('Kraft B');
	await expect(page.locator('.today-card')).toHaveCount(1);
	// die anderen startet der Tab „Plan“ (Refresh 7. 12.): auf Start nur die Zeile dorthin
	await expect(page.getByTestId('other-routine')).toContainText('3 Routinen · im Tab „Plan“');
	await expect(page.getByRole('button', { name: 'Kraft B starten' })).toHaveCount(1);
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
	await expectRest(page, 'Dienstag');
	const before = structuredClone(db.user.goal_log);
	failWrites = true;
	await openDay(page, 'Dienstag');
	await sheet(page, 'Dienstag').getByRole('radio', { name: 'Kraft B' }).click();
	await expect(page.locator('.toast')).toContainText('Kein Netz – Wochenplan nicht gespeichert');
	await page.keyboard.press('Escape');
	await expect(dayRow(page, 'Dienstag')).toHaveCount(0);
	await expectRest(page, 'Dienstag');
	expect(db.user.notify.plan).toHaveLength(1);
	expect(db.user.goal_log).toEqual(before);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-goal_log'))?.dirty ?? false)).toBe(false);
});

test('Neues Konto: Standardplan wird übernommen und verknüpft', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await expect(page.getByText('Standardplan übernommen – anpassbar im Tab „Plan“')).toBeVisible();
	expect(db.templates.map((t) => [t.key, t.format, t.archived])).toEqual([['gk.u.u1', 2, false], ['mi.u.u1', 2, false]]);
	await expect.poll(() => db.user.notify?.plan?.map((e) => [e.day, e.routine, e.optional])).toEqual([
		[1, db.templates[0].id, false],
		[3, db.templates[1].id, true],
		[5, db.templates[0].id, false]
	]);
	await expect.poll(() => db.user.goal_log).toEqual([{ from: '2000-01-03', kraft: 2, zone2: 76 }]); // 2 × (28 min + 10 min Aufwärmen)
});

test('Wochenplan: „Rückgängig“ im Hinweis geht bei offenem Tages-Sheet', async ({ page }) => {
	const db = await mockApi(page, { preset: preset([]) });
	await login(page);
	await page.goto('/plan');
	await openDay(page, 'Dienstag');
	const di = sheet(page, 'Dienstag');
	await di.getByRole('radio', { name: 'Ganzkörper · Krafttag' }).click();
	await expect(page.locator('.toast')).toContainText('Dienstag: Ganzkörper · Krafttag');
	await expect.poll(() => db.user.notify?.plan?.length).toBe(1);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.user.notify?.plan?.length).toBe(0);
	await expect(di).toBeVisible();
	// zurück auf dem Stand aus „+ Tag“: keine Auswahl, „Anderer Tag“ statt eines vorgewählten „Ruhetag“
	await expect(di.locator('[aria-checked="true"]')).toHaveCount(0);
	await expect(di.getByRole('button', { name: 'Anderer Tag' })).toBeVisible();
	await expect(dayRow(page, 'Dienstag')).toHaveCount(0);
});
