import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';
import { mondayIn, weekdayIn } from '../helpers/clock.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

/** Konto mit Routinen wie nach der Migration plus „Kraft B“ (Zone 2 40 min statt 30). */
function preset(plan) {
	const p = presetRoutines({ notify: { plan } });
	const b = structuredClone(p.templates.find((t) => t.id === 'own_gk'));
	b.blocks.find((x) => x.id === 'cardio').items[0].seconds = 2400;
	p.templates.push({ ...b, id: 'own_b', key: 'kb.u.u1', name: 'Kraft B', sort: 3 });
	return p;
}
// „Diese Woche“ (L-S01/L-S04): je Tag ein Knopf „<Kürzel> <Datum>, <Routine> <Uhrzeit> – <Tag>: <Art>, …“ bzw.
// „<Kürzel> <Datum> – <Tag>: frei“; ein Tipp öffnet das Tag-Sheet, „Jede Woche“ führt zum Schritt „Jeden <Tag>“, der
// Routine, Uhrzeit und Soll sammelt und einmal speichert.
const dayRow = (page, name) => page.locator(`.dbtn.dayrow[aria-label*="– ${name}:"]`);
const sheet = (page, name) => page.getByRole('dialog', { name });
async function openDay(page, name) {
	await page.locator(`.dbtn[aria-label*="– ${name}:"]`).click();
	await page.getByTestId('day-sheet').getByRole('button', { name: /^(Einheit einplanen|Im Wochenplan ändern)$/ }).click();
	await expect(sheet(page, `Jeden ${name}`)).toBeVisible();
}
const expectRest = async (page, ...names) => { for (const n of names) await expect(page.locator(`.dbtn[aria-label*="– ${n}: frei"]`)).toHaveCount(1); };

test('Wochenplan: Mo Kraft 17:30, Mi Bonus, Fr Kraft B – am Konto, Soll ab Montag, frühere Wochen bleiben', async ({ page }) => {
	const old = new Date(Date.now() - 14 * 86400000).toISOString();
	const db = await mockApi(page, { preset: { ...preset([]), sessions: [{ id: 's0', kind: 'kraft', phase: 'a', started: old, duration_min: 60, shoulder: 0, client_id: 'c0' }] } });
	await login(page);
	await page.locator('nav.tabbar').getByRole('link', { name: 'Plan' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	// ohne Trainingstag: sieben leere Tage, darunter „Noch kein Trainingstag“
	await expect(page.locator('.dayrow')).toHaveCount(0);
	await expect(page.getByText('Ohne Trainingstag gibt es keine Erinnerungen und kein Soll.')).toBeVisible();
	await expect(page.getByText('Kein Trainingstag geplant')).toHaveCount(0); // keine Dublette zur Karte

	// „Einheit einplanen“: „Ruhetag“ ist dort keine (vorgewählte) Auswahl; Schließen ohne Änderung fragt nicht
	await openDay(page, 'Dienstag');
	const di = sheet(page, 'Jeden Dienstag');
	await expect(di.getByRole('radio', { name: 'Ruhetag' })).toHaveCount(0);
	await expect(di.locator('[aria-checked="true"]')).toHaveCount(0);
	await page.keyboard.press('Escape');
	await expect(di).toBeHidden();
	await openDay(page, 'Montag');
	const mo = sheet(page, 'Jeden Montag');
	await expect(mo.getByRole('button', { name: 'Speichern' })).toBeDisabled(); // erst mit einer Änderung
	await mo.getByRole('radio', { name: 'Ganzkörper · Kraft' }).click();
	await expect(mo.getByRole('switch', { name: /Zählt zum Soll/ })).toBeChecked();
	await mo.getByLabel('Uhrzeit').fill('17:30');
	expect(db.user.notify?.plan || []).toHaveLength(0); // nichts speichert sofort (L-S04)
	await mo.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.locator('.toast')).toContainText('Jeden Montag: Ganzkörper um 17:30, zählt zum Soll');
	await expect.poll(() => db.user.notify?.plan?.[0]?.time).toBe('17:30');
	await expect(mo).toBeHidden();

	await openDay(page, 'Mittwoch');
	const mi = sheet(page, 'Jeden Mittwoch');
	await mi.getByRole('radio', { name: 'Ausdauer' }).click();
	await expect(mi.getByRole('switch', { name: /Zählt zum Soll/ })).not.toBeChecked();
	await expect(mi.getByText('Bonus – zählt nicht zum Soll')).toBeVisible();
	await expect(mi.getByLabel('Uhrzeit')).toHaveValue('17:30'); // zuletzt benutzte Uhrzeit
	await mi.getByLabel('Uhrzeit').fill('16:00');
	await mi.getByRole('button', { name: 'Speichern' }).click();
	await expect(mi).toBeHidden();

	await openDay(page, 'Freitag');
	const fr = sheet(page, 'Jeden Freitag');
	await fr.getByRole('radio', { name: 'Kraft B' }).click();
	await fr.getByLabel('Uhrzeit').fill('16:00');
	// Wischen bzw. Escape mit Änderung fragt erst (M-05); hier speichern
	await fr.getByRole('button', { name: 'Speichern' }).click();
	await expect(fr).toBeHidden();

	await expect.poll(() => db.user.notify?.plan).toEqual([
		{ day: 1, time: '17:30', kind: 'kraft', routine: 'own_gk', optional: false },
		{ day: 3, time: '16:00', kind: 'ausdauer', routine: 'own_mi', optional: true },
		{ day: 5, time: '16:00', kind: 'kraft', routine: 'own_b', optional: false }
	]);
	await expect.poll(() => db.user.goal_log).toEqual([{ from: '2000-01-03', kraft: 2, zone2: 60 }, { from: mondayIn(), kraft: 2, zone2: 90 }]); // Ausdauer = alle Cardio-Blöcke (Aufwärmen 2 × 10 min dazu)
	await expect(dayRow(page, 'Montag')).toHaveAccessibleName(/^Mo \d+, Ganzkörper · Kraft 17:30 – Montag: Kraft, zählt zum Soll(, [^,]+)?$/);
	await expect(dayRow(page, 'Mittwoch')).toHaveAccessibleName(/^Mi \d+, Ausdauer 16:00 – Mittwoch: Ausdauer, Bonus(, [^,]+)?$/);
	await expect(page.locator('.goalnote')).toContainText('Soll: 2× Kraft · Ausdauer 90 min. Gilt ab Mo');
	await expect(page.locator('.dayrow')).toHaveCount(3);
	for (const row of await page.locator('.dbtn').all()) { const b = await row.boundingBox(); expect(b.height).toBeGreaterThanOrEqual(56); expect(b.width).toBeGreaterThanOrEqual(44); }
	await expect(page.locator('.dbtn .dt')).toHaveText([/^17:30 · ca\. \d+\u00a0min$/, /^16:00 · ca\. \d+\u00a0min · Bonus$/, /^16:00 · ca\. \d+\u00a0min$/]); // Tagesliste (K3): Uhrzeit · Dauer
	await expectRest(page, 'Dienstag', 'Donnerstag', 'Samstag', 'Sonntag');
	await expect(page.locator('.rcard', { hasText: 'Kraft B' })).toContainText('Fr');

	// Rückgängig stellt den vorigen Plan wieder her
	await openDay(page, 'Samstag');
	await sheet(page, 'Jeden Samstag').getByRole('radio', { name: 'Kraft B' }).click();
	await sheet(page, 'Jeden Samstag').getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(() => db.user.notify?.plan?.length).toBe(4);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.user.notify?.plan?.length).toBe(3);
	await expect(dayRow(page, 'Samstag')).toHaveCount(0);
	await expectRest(page, 'Samstag');

	await page.goto('/verlauf');
	await expect(page.locator('.now')).toContainText('von 90 min');
	await page.locator('#wochen > summary').click(); // Wochen im Detail als Akkordeon (V17 b)
	const soll = await page.locator('tbody tr td:nth-child(3)').allTextContents();
	expect(soll[0]).toMatch(/\/90$/);
	expect(soll.length).toBeGreaterThanOrEqual(3);
	expect(soll.slice(1).every((t) => t.endsWith('/60'))).toBe(true);

	// Seit V20 b steht der Wochenplan nur noch im Tab „Plan“ (keine Kurzfassung mehr in den Einstellungen)
	await page.goto('/plan');
	// Feiertage der laufenden Woche (z. B. „Christtag“) hängt die Zeile hinten an; der Test läuft in jeder Woche
	await expect.poll(() => page.locator('.dayrow').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label').replace(/ \d+,/, ',').replace(/, (Neujahr|Heilige Drei Könige|Staatsfeiertag|Mariä Himmelfahrt|Nationalfeiertag|Allerheiligen|Mariä Empfängnis|Christtag|Stefanitag|Ostermontag|Christi Himmelfahrt|Pfingstmontag|Fronleichnam)$/, '')))).toEqual(['Mo, Ganzkörper · Kraft 17:30 – Montag: Kraft, zählt zum Soll', 'Mi, Ausdauer 16:00 – Mittwoch: Ausdauer, Bonus', 'Fr, Kraft B 16:00 – Freitag: Kraft, zählt zum Soll']);
});

test('Startseite: „Heute“ zeigt genau die geplante Routine, die anderen über den Tab „Plan“', async ({ page }) => {
	const day = weekdayIn();
	await mockApi(page, { preset: preset([{ day, time: '23:30', kind: 'kraft', routine: 'own_b', optional: false }]) });
	await login(page);
	const today = page.locator('.today-card');
	await expect(today.locator('.tl-eyebrow')).toHaveText('Heute · 23:30'); // Uhrzeit als Überzeile, Titel nur der Name
	await expect(today.getByRole('heading', { level: 3 })).toHaveText('Kraft B');
	await expect(page.locator('.today-card')).toHaveCount(1);
	// die anderen startet das Sheet „Einheit starten“ (L-S08): auf Start nur die Zeile dorthin
	await expect(page.getByTestId('other-routine')).toContainText('3 Routinen oder ohne Routine');
	await expect(page.getByRole('button', { name: 'Starten: Kraft B' })).toHaveCount(1);
	await expect(page.locator('.days li.today .dbtn')).toHaveAttribute('aria-label', /, Kraft B 23:30 – [A-Z][a-z]+: Kraft, zählt zum Soll(, [^,]+)?$/); // an einem Feiertag (25.12.) folgt sein Name

	await page.getByRole('button', { name: 'Starten: Kraft B' }).click();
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
	const di = sheet(page, 'Jeden Dienstag');
	await di.getByRole('radio', { name: 'Kraft B' }).click();
	await di.getByRole('button', { name: 'Speichern' }).click();
	// der Fehler steht im Sheet, die Eingaben bleiben für „noch einmal“ (L-S04)
	await expect(di.locator('.tl-msg, [role="alert"]').first()).toBeVisible();
	await expect(di.getByRole('radio', { name: 'Kraft B' })).toHaveAttribute('aria-checked', 'true');
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: 'Änderungen verwerfen' }).click();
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
	await expect.poll(() => db.user.goal_log).toEqual([{ from: '2000-01-03', kraft: 2, zone2: 80 }]); // 2 × (30 min + 10 min Aufwärmen)
});

test('Wochenplan: „Rückgängig“ im Hinweis nimmt die ganze Änderung zurück', async ({ page }) => {
	const db = await mockApi(page, { preset: preset([]) });
	await login(page);
	await page.goto('/plan');
	await openDay(page, 'Dienstag');
	const di = sheet(page, 'Jeden Dienstag');
	await di.getByRole('radio', { name: 'Ganzkörper · Kraft' }).click();
	await di.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.locator('.toast')).toContainText('Jeden Dienstag: Ganzkörper um 16:00, zählt zum Soll');
	await expect.poll(() => db.user.notify?.plan?.length).toBe(1);
	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.user.notify?.plan?.length).toBe(0);
	await expect(dayRow(page, 'Dienstag')).toHaveCount(0);
	await expectRest(page, 'Dienstag');
});

// Eine Woche, zwei Ansichten (18. 12. 2026 Variante A, seit 20. 12. 2026 im Plan die Tagesliste K3): Start und Plan
// zeigen dieselben Tage mit demselben Zustand und demselben Namen (aria-label aus `dayLabel`)
test('Wochenleiste und Tagesliste: Start und Plan gleich (Zustand, Name)', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	const read = (sel) => page.locator(`${sel} li`).evaluateAll((ls) => ls.map((l) => [l.dataset.state, l.dataset.tone, l.querySelector('button').getAttribute('aria-label')]));
	await expect(page.locator('ol.days li')).toHaveCount(7);
	const start = await read('ol.days');
	await page.goto('/plan');
	await expect(page.locator('ol.agenda li')).toHaveCount(7);
	expect(await read('ol.agenda')).toEqual(start);
	expect(start.some(([s]) => s === 'planned')).toBe(true);
});
