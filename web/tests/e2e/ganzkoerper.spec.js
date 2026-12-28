import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const PLAN = [
	{ day: 1, time: '17:30', kind: 'kraft', routine: 'own_gk', optional: false },
	{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'own_mi', optional: true },
	{ day: 5, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }
];
const byDay = (plan = []) => [...plan].sort((a, b) => a.day - b.day);
const sheet = (page, name) => page.getByRole('dialog', { name, exact: true });
const dayRow = (page, name) => page.locator(`.dbtn.dayrow[aria-label*="– ${name}:"]`); // Tag-Knöpfe in „Diese Woche“ (L-S01)

async function openAB(page) {
	await page.goto('/plan');
	await expect(page.locator('.rcard')).toHaveCount(2);
	await page.getByRole('button', { name: 'Neue Routine' }).click();
	const neu = sheet(page, 'Neue Routine');
	// L-S09: mit eigener Kraft-Routine ist „Leer“ vorgewählt; der Vorschlag A/B steht als dritte Karte
	await expect(neu.getByRole('radio', { name: /^Leer/ })).toHaveAttribute('aria-checked', 'true');
	await neu.getByRole('radio', { name: /^Vorschlag: Ganzkörper A\/B \(2 Routinen\)/ }).click();
	return neu;
}

test('Ganzkörper A/B: beide Routinen anlegen, Vorschau, Übernehmen setzt Mo/Fr/Mi, Rückgängig stellt den alten Plan her', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines({ notify: { plan: PLAN } }) });
	await login(page);
	const neu = await openAB(page);
	await expect(neu.getByRole('radio', { name: /Ganzkörper A\/B/ })).toContainText('Zwei verschiedene Kraft-Einheiten, jeder Muskel 2× pro Woche');
	// das Namensfeld liegt unsichtbar unter dem A/B-Hinweis (gleiche Höhe): nicht erreichbar, nicht sichtbar
	await expect(neu.getByRole('textbox', { name: 'Name' })).toHaveCount(0);
	await expect(neu.getByLabel('Name')).toBeHidden();
	await expect(neu.getByText('Legt „Ganzkörper · Beine“ und „Ganzkörper · Rücken“ an.')).toBeVisible();
	await expect(neu.getByRole('button', { name: '2 Routinen anlegen' })).toBeVisible();
	// Name bzw. A/B-Namen stehen unter „Starten mit“: ein Wechsel der Karte verschiebt keine Karte unter dem Finger
	const leer = neu.getByRole('radio', { name: /^Leer/ });
	const yOf = async () => (await leer.boundingBox()).y;
	await expect.poll(async () => { const a = await yOf(); await page.waitForTimeout(150); return (await yOf()) === a; }).toBe(true); // Sheet steht
	const y0 = await yOf();
	const h0 = (await neu.boundingBox()).height;
	await neu.getByRole('radio', { name: /^Kopie von/ }).first().click();
	await expect(neu.getByRole('textbox', { name: 'Name' })).toBeVisible();
	expect(await yOf()).toBe(y0);
	expect((await neu.boundingBox()).height).toBe(h0);
	await neu.getByRole('radio', { name: /^Vorschlag: Ganzkörper A\/B/ }).click();
	await neu.getByRole('button', { name: /Routinen? anlegen/ }).click();

	const ab = sheet(page, 'Wochenplan anpassen?');
	await expect(ab).toBeVisible();
	await expect(page).toHaveURL(/\/plan$/);
	expect(db.templates.map((t) => [t.name, t.kind, t.format, !!t.archived])).toEqual([
		['Ganzkörper · Kraft', 'kraft', 2, false],
		['Ausdauer', 'ausdauer', 2, false],
		['Ganzkörper · Beine', 'kraft', 2, false],
		['Ganzkörper · Rücken', 'kraft', 2, false]
	]);
	const kraft = (t) => t.blocks.find((b) => b.id === 'kraft').items.map((i) => i.exercise);
	expect(kraft(db.templates[2])).toEqual(['bp', 'lz', 'br', 'ru', 'hy', 'plk', 'tr', 'bi']);
	expect(kraft(db.templates[3])).toEqual(['gs', 'rmb', 'bpk', 'lzk', 'hy', 'bd', 'trm', 'kc']);
	expect(db.templates[2].blocks.map((b) => b.id)).toEqual(['warm', 'prep', 'kraft', 'cardio']);
	await expect(page.locator('.rcard', { hasText: 'Ganzkörper · Beine' })).toBeVisible();
	await expect(page.locator('.rcard', { hasText: 'Ganzkörper · Rücken' })).toBeVisible();

	// Vorschau: Mo und Fr mit Uhrzeit, Mittwoch-Schalter an, Soll danach
	const rows = ab.locator('.abchanges li');
	await expect(rows).toHaveCount(2);
	await expect(rows.nth(0)).toContainText('Mo');
	await expect(rows.nth(0)).toContainText('Ganzkörper · Kraft');
	await expect(rows.nth(0)).toContainText('Ganzkörper · Beine');
	await expect(rows.nth(0)).toContainText('17:30 · zählt zum Soll');
	await expect(rows.nth(1)).toContainText('Fr');
	await expect(rows.nth(1)).toContainText('Ganzkörper · Rücken');
	await expect(rows.nth(1)).toContainText('16:00 · zählt zum Soll');
	const wed = ab.getByRole('switch', { name: /Mittwoch: Ausdauer zählt zum Soll/ });
	await expect(wed).toBeChecked();
	await expect(ab.getByText('Aus: Bonus-Tag, zählt nicht zum Soll')).toBeVisible();
	await expect(ab.locator('.abnote')).toContainText('Soll pro Woche danach: 2× Kraft · Ausdauer');
	const withWed = await ab.locator('.abnote').textContent();
	await wed.click();
	await expect(wed).not.toBeChecked();
	await expect(ab.locator('.abnote')).toContainText('Ausdauer 60 min'); // je Kraft-Einheit 10 min Aufwärmen + 20 min Ausdauer
	expect(withWed).not.toContain('Ausdauer 60 min');
	await wed.click();
	expect(db.patches.filter((p) => 'notify' in p)).toHaveLength(0);

	await ab.getByRole('button', { name: 'Wochenplan anpassen' }).click();
	await expect(ab).toBeHidden();
	await expect(page.locator('.toast')).toContainText('Wochenplan angepasst');
	const [ga, gb] = [db.templates[2].id, db.templates[3].id];
	await expect.poll(() => byDay(db.user.notify?.plan)).toEqual([
		{ day: 1, time: '17:30', kind: 'kraft', routine: ga, optional: false },
		{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'own_mi', optional: false },
		{ day: 5, time: '16:00', kind: 'kraft', routine: gb, optional: false }
	]);
	await expect(dayRow(page, 'Montag')).toHaveAccessibleName(/^Mo \d+, Ganzkörper · Beine 17:30 – Montag: \w+, zählt zum Soll/);
	await expect(dayRow(page, 'Mittwoch')).toHaveAccessibleName(/^Mi \d+, Ausdauer 08:00 – Mittwoch: \w+, zählt zum Soll/);
	await expect(dayRow(page, 'Freitag')).toHaveAccessibleName(/^Fr \d+, Ganzkörper · Rücken 16:00 – Freitag: \w+, zählt zum Soll/);
	await expect(page.locator('.rcard', { hasText: 'Ganzkörper · Kraft' })).toBeVisible();
	await expect.poll(() => db.user.goal_log?.at(-1)?.kraft).toBe(2);

	await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => byDay(db.user.notify?.plan)).toEqual(PLAN);
	await expect(dayRow(page, 'Montag')).toHaveAccessibleName(/^Mo \d+, Ganzkörper · Kraft 17:30 – Montag: \w+, zählt zum Soll/);
	await expect(dayRow(page, 'Mittwoch')).toHaveAccessibleName(/^Mi \d+, Ausdauer 08:00 – Mittwoch: \w+, Bonus/);
	await expect(dayRow(page, 'Freitag')).toHaveAccessibleName(/^Fr \d+, Ganzkörper · Kraft 16:00 – Freitag: \w+, zählt zum Soll/);
});

test('Ganzkörper A/B: „Nicht jetzt“ lässt den Wochenplan unverändert; ohne Ausdauer am Mittwoch kein Schalter', async ({ page }) => {
	const plan = PLAN.filter((e) => e.day !== 3);
	const db = await mockApi(page, { preset: presetRoutines({ notify: { plan } }) });
	await login(page);
	await (await openAB(page)).getByRole('button', { name: 'Anlegen' }).click();
	const ab = sheet(page, 'Wochenplan anpassen?');
	await expect(ab.locator('.abchanges li')).toHaveCount(2);
	await expect(ab.getByRole('switch')).toHaveCount(0);
	await ab.getByRole('button', { name: 'Nicht jetzt' }).click();
	await expect(ab).toBeHidden();
	expect(db.templates).toHaveLength(4);
	await expect(page.locator('.rcard', { hasText: 'Ganzkörper · Rücken' })).toBeVisible();
	expect(db.patches.filter((p) => 'notify' in p)).toHaveLength(0);
	expect(db.user.notify.plan).toEqual(plan);
	await expect(dayRow(page, 'Montag')).toHaveAccessibleName(/^Mo \d+, Ganzkörper · Kraft 17:30 – Montag: \w+, zählt zum Soll/);
});

test('Ganzkörper A/B: offline Hinweis, nichts angelegt', async ({ page, context }) => {
	const db = await mockApi(page, { preset: presetRoutines({ notify: { plan: PLAN } }) });
	await login(page);
	const neu = await openAB(page);
	await context.setOffline(true);
	await neu.getByRole('button', { name: /Routinen? anlegen/ }).click();
	await expect(neu.getByRole('alert')).toHaveText('Routinen anlegen geht nur mit Netz.');
	await expect(sheet(page, 'Wochenplan anpassen?')).toHaveCount(0);
	expect(db.templates).toHaveLength(2);
	await context.setOffline(false);
});

test('Ganzkörper A/B: scheitert die zweite Routine, wird die erste wieder archiviert', async ({ page }) => {
	let posts = 0;
	const db = await mockApi(page, { preset: presetRoutines({ notify: { plan: PLAN } }), failWrites: () => false });
	await page.route('**/api/collections/templates/records', (route) => {
		if (route.request().method() === 'POST' && ++posts === 2) return route.fulfill({ status: 503, json: { message: 'Wartung' } });
		return route.fallback();
	});
	await login(page);
	const neu = await openAB(page);
	await neu.getByRole('button', { name: /Routinen? anlegen/ }).click();
	await expect(neu.getByRole('alert')).toHaveText('Nicht angelegt: Server gerade nicht erreichbar – in ein paar Minuten noch einmal versuchen.');
	expect(db.templates.map((t) => [t.name, t.archived])).toEqual([['Ganzkörper · Kraft', undefined], ['Ausdauer', undefined], ['Ganzkörper · Beine', true]]);
	await expect(page.locator('.rcard')).toHaveCount(2);
	await expect(sheet(page, 'Wochenplan anpassen?')).toHaveCount(0);
});

test('Ganzkörper A/B: „Anlegen“ ist gesperrt, solange angelegt wird – ein zweiter Tipp legt nichts doppelt an', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines({ notify: { plan: PLAN } }) });
	let release;
	const gate = new Promise((r) => (release = r));
	await page.route('**/api/collections/templates/records', async (route) => {
		if (route.request().method() === 'POST') await gate;
		return route.fallback();
	});
	await login(page);
	const neu = await openAB(page);
	await neu.getByRole('button', { name: /Routinen? anlegen/ }).click();
	const busy = neu.getByRole('button', { name: 'Legt an …' });
	await expect(busy).toBeDisabled();
	await expect(busy).toHaveAttribute('aria-busy', 'true');
	// Zweiter Tipp (auch per Enter im Formular) darf keinen zweiten Durchlauf starten
	await busy.click({ force: true });
	await neu.locator('form').evaluate((f) => f.requestSubmit());
	release();
	const ab = sheet(page, 'Wochenplan anpassen?');
	await expect(ab.locator('.abchanges li')).toHaveCount(2);
	expect(db.templates.map((t) => t.name)).toEqual(['Ganzkörper · Kraft', 'Ausdauer', 'Ganzkörper · Beine', 'Ganzkörper · Rücken']);
	await expect(page.locator('.rcard')).toHaveCount(4);
});

test('Ganzkörper A/B: nach „Übernehmen“ bleibt der Inhalt des Sheets beim Ausblenden stehen', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines({ notify: { plan: PLAN } }) });
	await login(page);
	await (await openAB(page)).getByRole('button', { name: 'Anlegen' }).click();
	const ab = sheet(page, 'Wochenplan anpassen?');
	await expect(ab.locator('.abchanges li')).toHaveCount(2);
	const before = await ab.locator('.abwrap').evaluate((el) => ({ text: el.textContent, h: el.offsetHeight }));
	// Erster Frame nach dem Tipp: Dialog blendet noch aus, Mo/Fr und Höhe unverändert
	const during = await page.evaluate(() => {
		const dlg = [...document.querySelectorAll('[role=dialog]')].find((d) => d.textContent.includes('Wochenplan anpassen?'));
		[...dlg.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Wochenplan anpassen').click();
		return new Promise((done) => requestAnimationFrame(() => {
			const wrap = dlg.querySelector('.abwrap');
			done({ open: dlg.isConnected, rows: dlg.querySelectorAll('.abchanges li').length, text: wrap?.textContent, h: wrap?.offsetHeight });
		}));
	});
	expect(during).toEqual({ open: true, rows: 2, text: before.text, h: before.h });
	await expect(ab).toBeHidden();
	await expect(dayRow(page, 'Montag')).toHaveAccessibleName(/^Mo \d+, Ganzkörper · Beine 17:30 – Montag: \w+, zählt zum Soll/);
});

for (const width of [390, 360]) {
	test(`Ganzkörper A/B bei ${width} px: kein horizontaler Scroll, Touch-Ziele ≥ 44 px`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: presetRoutines({ notify: { plan: PLAN } }) });
		await login(page);
		const small = (loc) => loc.evaluate((root) =>
			[...root.querySelectorAll('button, input:not([role=switch]), label:has(input[role=switch]), a')]
				.filter((el) => el.offsetParent)
				.map((el) => { const r = el.getBoundingClientRect(); return { l: el.getAttribute('aria-label') || el.textContent.trim(), w: r.width, h: r.height }; })
				.filter((r) => r.w < 43.99 || r.h < 43.99)); // Gleitkomma-Rest der Lage: die CI maß 43,99994 px
		const noScroll = async (loc) => {
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
			expect(await loc.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
		};
		const neu = await openAB(page);
		await expect(neu.getByText(/^Legt „/)).toBeVisible();
		await noScroll(neu);
		expect(await small(neu)).toEqual([]);
		await neu.getByRole('button', { name: /Routinen? anlegen/ }).click();
		const ab = sheet(page, 'Wochenplan anpassen?');
		await expect(ab.getByRole('button', { name: 'Wochenplan anpassen' })).toBeVisible();
		await noScroll(ab);
		expect(await small(ab)).toEqual([]);
		for (const li of await ab.locator('.abchanges li').all()) expect(await li.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
	});
}
