import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetSessions } from '../helpers/mock-api.js';
import { mondayIn, addDays } from '../helpers/clock.js';

// Serie pausieren (Erfolge EF-1 = Paket 3 P3-4, docs/konzepte/erfolge.md, Regeln auswertung-p3.md 3.5): Zeile „Serie“
// in Auswertung → Woche öffnet das Sheet, Pause speichert sofort mit Rückgängig, offline nachgereicht; die Startseite
// zeigt nur ein Badge ohne eigenes Bedienelement. Kalenderdaten in Wien (tests/helpers/clock.js).

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

// Schreibweise der App: „13.12.“ bzw. „So., 13.12.“ (wie die übrigen Datumsangaben, de-AT)
const dm = (ymd) => `${+ymd.slice(8)}.${+ymd.slice(5, 7)}.`;
const at = (ymd, h = 15) => `${ymd} ${String(h).padStart(2, '0')}:00:00.000Z`;
// Zwei Krafteinheiten je Woche (Soll ohne Wochenplan-Verlauf: 2 Krafttage) in den Wochen mit den Montagen `mondays`
const kraftWeeks = (mondays) => presetSessions(mondays.flatMap((m) => [{ started: at(m), title: 'Kraft' }, { started: at(addDays(m, 2)), title: 'Kraft' }]));

test('Pause anlegen mit Rückgängig, danach pausiert mit Verlängern; Startseiten-Badge ohne eigenes Bedienelement', async ({ page }) => {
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
	await expect(sheet).toContainText('Deine Serie von 2 Wochen bleibt stehen, solange die Pause läuft. Schaffst du dein Soll trotzdem, zählt die Woche mit.');
	await expect(sheet.getByRole('radio', { name: '1 Woche' })).toHaveAttribute('aria-checked', 'true');
	await expect(sheet.getByRole('button', { name: `Pausieren bis So., ${dm(addDays(mon, 6))}` })).toBeVisible();
	await expect(sheet.getByRole('textbox')).toHaveCount(0); // kein Grund-Feld
	await sheet.getByRole('radio', { name: '2 Wochen' }).click();
	await sheet.getByRole('button', { name: `Pausieren bis So., ${dm(addDays(mon, 13))}` }).click();
	await expect(sheet).toBeHidden();
	await expect(page.getByText(`Serie pausiert bis So., ${dm(addDays(mon, 13))}`)).toBeVisible();
	await expect.poll(() => db.user.progress?.pauses?.map((p) => [p.from, p.to])).toEqual([[mon, addDays(mon, 13)]]);
	expect(Object.keys(db.user.progress.pauses[0]).sort()).toEqual(['at', 'from', 'to']);
	await expect(row).toContainText(`pausiert bis So., ${dm(addDays(mon, 13))}`);

	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(row).toContainText('Pausieren, wenn eine Woche ausfällt');
	await expect.poll(() => db.user.progress?.pauses).toEqual([]);

	// erneut, diesmal 1 Woche; danach bietet das Sheet Verlängern bis insgesamt 4 Wochen, Beenden erst bei mehr als einer
	await row.click();
	await sheet.getByRole('button', { name: `Pausieren bis So., ${dm(addDays(mon, 6))}` }).click();
	await expect.poll(() => db.user.progress?.pauses?.length).toBe(1);
	await row.click();
	await expect(sheet.getByTestId('pause-status')).toHaveText(`Pausiert bis So., ${dm(addDays(mon, 6))}`);
	await expect(sheet.getByRole('radio')).toHaveText(['2 Wochen', '3 Wochen', '4 Wochen']);
	await expect(sheet.getByRole('button', { name: 'Pause beenden' })).toHaveCount(0);
	await sheet.getByRole('radio', { name: '4 Wochen' }).click();
	await sheet.getByRole('button', { name: `Verlängern bis So., ${dm(addDays(mon, 27))}` }).click();
	await expect.poll(() => db.user.progress?.pauses?.[0]?.to).toBe(addDays(mon, 27));
	await row.click();
	await expect(sheet.getByRole('radio')).toHaveCount(0);
	await expect(sheet).toContainText('Länger als 4 Wochen am Stück geht nicht.');
	await sheet.getByRole('button', { name: 'Pause beenden' }).click();
	await expect.poll(() => db.user.progress?.pauses?.[0]?.to).toBe(addDays(mon, 6));

	// Startseite: Zeile mit Pause-Symbol unter den Ringen (seit 18. 12. 2026 statt der Ringmitte); ohne Link oder Knopf darin
	await page.goto('/');
	await expect(badge).toHaveText(`Serie: 2\u00a0Wochen · pausiert bis ${dm(addDays(mon, 6))}`);
	await expect(badge.locator('[data-icon="pause"] svg')).toHaveCount(1);
	await expect(badge.locator('a, button, [role=button], [tabindex]')).toHaveCount(0);
	expect(await badge.evaluate((el) => !!el.closest('a, button'))).toBe(false);
});

test('Pausierte Woche ohne Einheiten bricht die Serie nicht; neue Pause erst eine volle Woche nach der letzten', async ({ page }) => {
	const mon = mondayIn();
	const lastMon = addDays(mon, -7);
	const db = await mockApi(page, { preset: { ...kraftWeeks([addDays(mon, -21), addDays(mon, -14)]) } });
	db.user.progress = { v: 1, pauses: [{ from: lastMon, to: addDays(lastMon, 6), at: `${lastMon}T08:00:00.000Z` }], celebrated: { 'serie-4': '2026-01-01' } };
	await login(page);
	await expect(page.getByTestId('week-status').locator('[data-icon="flame"]')).toHaveText(/dann 3\sWochen in Folge$/); // ohne die Pause wäre die Serie 0
	await page.goto('/verlauf');
	const row = page.getByTestId('streak-row');
	await expect(row).toContainText('Serie · 2 Wochen in Folge');
	await expect(row).toContainText(`Pausieren wieder ab Mo., ${dm(addDays(mon, 7))}`);
	await row.click();
	const sheet = page.getByRole('dialog', { name: 'Serie pausieren' });
	await expect(sheet.getByTestId('pause-wait')).toHaveText(`Eine neue Pause geht ab Mo., ${dm(addDays(mon, 7))} wieder, eine Woche nach dem Ende der letzten (So., ${dm(addDays(lastMon, 6))}).`);
	await expect(sheet.getByTestId('pause-wait')).not.toContainText('..');
	await expect(sheet.getByTestId('streak-band')).toHaveAttribute('aria-label', /1 pausiert/);
	await expect(sheet.locator('button.primary')).toHaveCount(0);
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
	await page.getByRole('dialog', { name: 'Serie pausieren' }).getByRole('button', { name: `Pausieren bis So., ${dm(addDays(mon, 6))}` }).click();
	await expect(row).toContainText(`pausiert bis So., ${dm(addDays(mon, 6))}`);
	await page.waitForTimeout(300);
	// seit EF-2 legt die Auswertung beim ersten Öffnen still `celebrated` an (online, vor der Pause); die Pause selbst fehlt
	expect(db.user.progress?.pauses ?? []).toEqual([]);
	await context.setOffline(false);
	await expect.poll(() => db.user.progress?.pauses?.map((p) => p.from)).toEqual([mon]);
});

test('360 px hell und dunkel: Zeile, Sheet und Badge ohne Überlauf', async ({ page }) => {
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
		await expect(sheet.getByRole('button', { name: 'Pause beenden' })).toBeVisible();
		for (const r of await sheet.getByRole('radio').all()) expect((await r.boundingBox()).height).toBeGreaterThanOrEqual(44);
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
	await expect(sheet).toContainText('Deine Serie von 12 Wochen bleibt stehen');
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
