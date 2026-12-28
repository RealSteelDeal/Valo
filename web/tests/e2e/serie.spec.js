import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetSessions } from '../helpers/mock-api.js';
import { mondayIn, addDays } from '../helpers/clock.js';

// Serie pausieren (Erfolge EF-1 = Paket 3 P3-4, docs/konzepte/erfolge.md; seit der Wochenplanung neu 20. 12. 2026 über
// das Pausen-Sheet mit zwei Vorschlägen und eigenem Zeitraum, docs/konzepte/wochenplan-pause.md): Zeile „Serie“ im Verlauf
// öffnet das Sheet, Pause speichert sofort mit Rückgängig, offline nachgereicht; die Startseite zeigt nur ein Badge ohne
// eigenes Bedienelement. Kalenderdaten in Wien (tests/helpers/clock.js).

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

// Schreibweise der App: „13.12.“ bzw. „So., 13.12.“ (wie die übrigen Datumsangaben, de-AT)
const dm = (ymd) => `${+ymd.slice(8)}.${+ymd.slice(5, 7)}.`;
const at = (ymd, h = 15) => `${ymd} ${String(h).padStart(2, '0')}:00:00.000Z`;
// Zwei Krafteinheiten pro Woche (Soll ohne Wochenplan-Verlauf: 2 Krafttage) in den Wochen mit den Montagen `mondays`
const kraftWeeks = (mondays) => presetSessions(mondays.flatMap((m) => [{ started: at(m), title: 'Kraft' }, { started: at(addDays(m, 2)), title: 'Kraft' }]));

// Eigener Zeitraum im Pausen-Sheet (Wochenplanung neu, 20. 12. 2026): Kalender, erster Tipp Beginn, zweiter Ende
async function pickRange(page, from, to) {
	const sheet = page.getByRole('dialog', { name: 'Pause einlegen' });
	await sheet.getByTestId('pause-custom').click();
	const cal = page.getByRole('dialog', { name: 'Eigener Zeitraum' }).getByTestId('range-calendar');
	for (const k of [from, to]) {
		for (let i = 0; i < 3 && !(await cal.locator(`[data-day="${k}"]`).count()); i++) await cal.getByRole('button', { name: 'Nächster Monat' }).click();
		await cal.locator(`[data-day="${k}"]`).click();
	}
	await page.getByRole('dialog', { name: 'Eigener Zeitraum' }).getByTestId('pause-go').click();
}
const spans = (db) => (db.user.progress?.breaks || []).map((b) => [b.from, b.to]);

test('Pause über den eigenen Zeitraum mit Rückgängig, danach verlängern; Startseiten-Badge ohne eigenes Bedienelement', async ({ page }) => {
	const mon = mondayIn();
	const db = await mockApi(page, { preset: kraftWeeks([addDays(mon, -14), addDays(mon, -7)]) });
	await login(page);
	// seit 18. 12. 2026 steht die Serie als Zeile mit Flamme unter den Ringen, nicht mehr in der Ringmitte
	const badge = page.getByTestId('week-status');
	await expect(page.locator('.week .streak')).toHaveCount(0);
	await expect(badge.locator('[data-icon="flame"]')).toHaveText(/^Noch 2× Kraft – dann 3\sWochen in Folge$/);

	await page.goto('/verlauf');
	const row = page.getByTestId('streak-row');
	await expect(row).toContainText('Serie · 2 Wochen in Folge');
	await expect(row).toContainText('Pausieren, wenn eine Woche ausfällt');
	await row.click();
	const sheet = page.getByRole('dialog', { name: 'Serie pausieren' });
	await expect(sheet.getByTestId('streak-band')).toHaveAttribute('aria-label', /2 mit Kraft-Soll geschafft/);
	await expect(sheet).toContainText('Deine Serie von 2 Wochen bleibt, solange die Pause läuft.');
	await sheet.getByTestId('streak-pause').click();
	await expect(sheet).toBeHidden(); // keine gestapelten Sheets
	await pickRange(page, mon, addDays(mon, 13));
	await expect.poll(() => spans(db)).toEqual([[mon, addDays(mon, 13)]]);
	expect(Object.keys(db.user.progress.breaks[0]).sort()).toEqual(['at', 'from', 'off', 'to']);
	// Spiegel für ältere Stände: volle Wochen in `pauses`
	expect(db.user.progress.pauses.map((p) => [p.from, p.to])).toEqual([[mon, addDays(mon, 13)]]);
	await expect(row).toContainText(`pausiert bis So., ${dm(addDays(mon, 13))}`);

	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(row).toContainText('Pausieren, wenn eine Woche ausfällt');
	await expect.poll(() => spans(db)).toEqual([]);
	expect(db.user.progress.pauses).toEqual([]);

	// erneut, diesmal 1 Woche; danach bietet das Sheet „1 Woche länger“ und „Pause heute beenden“
	await row.click();
	await sheet.getByTestId('streak-pause').click();
	await pickRange(page, mon, addDays(mon, 6));
	await expect.poll(() => spans(db)).toEqual([[mon, addDays(mon, 6)]]);
	await row.click();
	await expect(sheet.getByTestId('streak-pause')).toHaveText('Pause ändern');
	await sheet.getByTestId('streak-pause').click();
	const ps = page.getByRole('dialog', { name: 'Pause einlegen' });
	await expect(ps.getByTestId('pause-status')).toHaveText(`Pause bis So., ${dm(addDays(mon, 6))}.`);
	await expect(ps.getByRole('radio')).toHaveCount(2);
	await ps.getByTestId('pause-longer').click();
	await ps.getByTestId('pause-go').click();
	await expect.poll(() => spans(db)).toEqual([[mon, addDays(mon, 13)]]);

	// Startseite: Zeile mit Pause-Symbol unter den Ringen (seit 18. 12. 2026 statt der Ringmitte); ohne Link oder Knopf darin
	await page.goto('/');
	await expect(badge).toHaveText(`Serie: 2\u00a0Wochen · pausiert bis ${dm(addDays(mon, 13))}`);
	await expect(badge.locator('[data-icon="pause"] svg')).toHaveCount(1);
	await expect(badge.locator('a, button, [role=button], [tabindex]')).toHaveCount(0);
	expect(await badge.evaluate((el) => !!el.closest('a, button'))).toBe(false);
});

test('Pausierte Woche ohne Einheiten bricht die Serie nicht; ohne Wartezeit gleich wieder pausierbar', async ({ page }) => {
	const mon = mondayIn();
	const lastMon = addDays(mon, -7);
	const db = await mockApi(page, { preset: { ...kraftWeeks([addDays(mon, -21), addDays(mon, -14)]) } });
	db.user.progress = { v: 1, pauses: [{ from: lastMon, to: addDays(lastMon, 6), at: `${lastMon}T08:00:00.000Z` }], celebrated: { 'serie-4': '2026-01-01' } };
	await login(page);
	await expect(page.getByTestId('week-status').locator('[data-icon="flame"]')).toHaveText(/dann 3\sWochen in Folge$/); // ohne die Pause wäre die Serie 0
	await page.goto('/verlauf');
	const row = page.getByTestId('streak-row');
	await expect(row).toContainText('Serie · 2 Wochen in Folge');
	await expect(row).toContainText('Pausieren, wenn eine Woche ausfällt');
	await row.click();
	const sheet = page.getByRole('dialog', { name: 'Serie pausieren' });
	await expect(sheet.getByTestId('streak-band')).toHaveAttribute('aria-label', /1 pausiert/);
	await expect(sheet.getByTestId('streak-pause')).toHaveText('Pause einlegen');
	await sheet.getByRole('button', { name: 'Schließen' }).click();
	await expect(sheet).toBeHidden();
	expect(db.patches.some((p) => 'progress' in p)).toBe(false);
	expect(db.user.progress.celebrated).toEqual({ 'serie-4': '2026-01-01' });
});

test('Ohne Serie keine Zeile und kein Badge', async ({ page }) => {
	await mockApi(page, { preset: presetSessions([{ started: at(addDays(mondayIn(), -7)), title: 'Kraft' }]) }); // 1 von 2
	await login(page);
	await expect(page.getByTestId('week-status')).toHaveCount(0);
	await page.goto('/verlauf');
	await expect(page.getByRole('heading', { name: /Diese Woche/ })).toBeVisible();
	await expect(page.getByTestId('streak-row')).toHaveCount(0);
});

test('Offline gesetzte Pause wird bei „online“ nachgereicht', async ({ page, context }) => {
	const mon = mondayIn();
	const db = await mockApi(page, { preset: kraftWeeks([addDays(mon, -7)]) });
	await login(page);
	await page.goto('/verlauf');
	const row = page.getByTestId('streak-row');
	await expect(row).toContainText('Serie · 1 Woche in Folge');
	await context.setOffline(true);
	await row.click();
	await page.getByRole('dialog', { name: 'Serie pausieren' }).getByTestId('streak-pause').click();
	await pickRange(page, mon, addDays(mon, 6));
	await expect(row).toContainText(`pausiert bis So., ${dm(addDays(mon, 6))}`);
	await page.waitForTimeout(300);
	// seit EF-2 legt die Auswertung beim ersten Öffnen still `celebrated` an (online, vor der Pause); die Pause selbst fehlt
	expect(db.user.progress?.breaks ?? []).toEqual([]);
	await context.setOffline(false);
	await expect.poll(() => spans(db).map(([f]) => f)).toEqual([mon]);
});

test('360 px hell und dunkel: Zeile, Sheet und Badge ohne Überlauf', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
	await page.setViewportSize({ width: 360, height: 740 });
	const mon = mondayIn();
	const db = await mockApi(page, { preset: kraftWeeks([addDays(mon, -21), addDays(mon, -14), addDays(mon, -7)]) });
	db.user.progress = { v: 1, pauses: [{ from: mon, to: addDays(mon, 13), at: `${mon}T08:00:00.000Z` }] };
	await login(page);
	for (const mode of ['light', 'dark']) {
		await page.emulateMedia({ colorScheme: mode });
		await page.goto('/');
		const badge = page.getByTestId('week-status');
		await expect(badge).toContainText(`3\u00a0Wochen · pausiert bis ${dm(addDays(mon, 13))}`);
		const card = await page.locator('.week').boundingBox();
		const b = await badge.boundingBox();
		expect(b.x + b.width).toBeLessThanOrEqual(card.x + card.width);
		await page.goto('/verlauf');
		const row = page.getByTestId('streak-row');
		await expect(row).toContainText('Serie · 3 Wochen in Folge');
		expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(48);
		await row.click();
		const sheet = page.getByRole('dialog', { name: 'Serie pausieren' });
		await expect(sheet.getByTestId('streak-pause')).toHaveText('Pause ändern');
		expect((await sheet.getByTestId('streak-pause').boundingBox()).height).toBeGreaterThanOrEqual(44);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		await sheet.getByRole('button', { name: 'Schließen', exact: true }).click();
		await expect(sheet).toBeHidden();
	}
});

test('Lange Serie: Startseite und Auswertung zeigen dieselbe Zahl, auch über 8 Wochen', async ({ page }) => {
	const mon = mondayIn();
	await mockApi(page, { preset: kraftWeeks(Array.from({ length: 12 }, (_, i) => addDays(mon, -7 * (12 - i)))) });
	await login(page);
	await expect(page.getByTestId('week-status').locator('[data-icon="flame"]')).toHaveText(/dann 13\sWochen in Folge$/);
	await page.goto('/verlauf');
	const row = page.getByTestId('streak-row');
	await expect(row).toContainText('Serie · 12 Wochen in Folge');
	await row.click();
	const sheet = page.getByRole('dialog', { name: 'Serie pausieren' });
	await expect(sheet).toContainText('Deine Serie von 12 Wochen bleibt, solange die Pause läuft.');
	await expect(sheet.getByTestId('streak-band')).toHaveAttribute('aria-label', /^Letzte 8 Wochen: 7 mit Kraft-Soll geschafft$/);
});

test('Laufende Pause: Kartentitel „Diese Woche“ einzeilig bei 390 und 360 px, der Satz unter den Ringen bleibt in der Karte', async ({ page }) => {
	const mon = mondayIn();
	const db = await mockApi(page, { preset: kraftWeeks([addDays(mon, -28), addDays(mon, -21), addDays(mon, -14), addDays(mon, -7)]) });
	db.user.progress = { v: 1, pauses: [{ from: mon, to: addDays(mon, 13), at: `${mon}T08:00:00.000Z` }] };
	await login(page);
	for (const width of [390, 360]) {
		await page.setViewportSize({ width, height: 844 });
		for (const mode of ['light', 'dark']) {
			await page.emulateMedia({ colorScheme: mode });
			await page.goto('/');
			const badge = page.getByTestId('week-status');
			await expect(badge).toContainText(`4\u00a0Wochen · pausiert bis ${dm(addDays(mon, 13))}`);
			const title = page.locator('#week-title');
			// Zeilen des sichtbaren Titeltexts („Diese Woche“) über die Zeilenrechtecke des Textknotens
			const lines = await title.evaluate((el) => {
				const r = document.createRange();
				r.selectNodeContents(el.querySelector('.wlink').firstChild);
				return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
			});
			expect(lines, `${width} px ${mode}`).toBe(1);
			const t = await title.locator('.wlink').boundingBox();
			const b = await badge.boundingBox();
			const card = await page.locator('.week').boundingBox();
			expect(t.y + t.height, 'Satz unter dem Titel').toBeLessThanOrEqual(b.y);
			expect(b.x + b.width).toBeLessThanOrEqual(card.x + card.width);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		}
	}
});
