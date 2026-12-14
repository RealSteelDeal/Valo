import { test, expect } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Woche umplanen (Variante B, 8. 12. 2026): Montag fiel aus, Dienstag 10 Uhr in Wien. Zeile in der Wochenkarte,
// Sheet verschiebt nur diese Woche (`once` im Plan-Eintrag) bzw. lässt den Tag aus; Rückgängig 5 s.
test.use({ timezoneId: 'Europe/Vienna' });
const TUE = '2026-12-08T09:00:00Z';
const preset = () => {
	const p = presetRoutines();
	p.user.notify = { plan: [
		{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false },
		{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'own_mi', optional: true },
		{ day: 5, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }
	] };
	return p;
};
async function open(page, opts = {}) {
	await page.clock.setFixedTime(new Date(TUE));
	const db = await mockApi(page, { preset: preset(), ...opts });
	await login(page);
	await expect(entry(page)).toBeVisible();
	return db;
}
const monday = (db) => db.user.notify.plan.find((e) => e.day === 1);
// Seit der UX-Prüfung (14. 12. 2026) steht ein heute nachholbarer Tag als Hauptkarte „Nachholen?“ auf Start; der Weg
// ins Sheet ist dort „Anderer Tag oder auslassen“ (sonst die Zeile in der Wochenkarte).
const entry = (page) => page.getByTestId('catch-up').or(page.getByRole('button', { name: 'Anderer Tag oder auslassen' }));

test('Montag ausgefallen: Vorschlag heute, übernehmen verschiebt nur diese Woche, Rückgängig', async ({ page }) => {
	const db = await open(page);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nachholen?');
	await expect(page.locator('main')).toContainText('Ausgefallen · Montag');
	await expect(page.getByRole('button', { name: 'Heute nachholen: Ganzkörper · Krafttag' })).toBeVisible();
	await entry(page).click();
	const sheet = page.getByRole('dialog', { name: 'Woche umplanen' });
	await expect(sheet).toContainText('Montag ist ausgefallen.');
	const opts = sheet.getByRole('radio');
	await expect(opts).toHaveText([/Heute, Dienstag.*Bis Freitag bleiben zwei Tage Pause\..*Vorschlag/, /Donnerstag.*Am Freitag ist gleich wieder Kraft/, /Samstag/, /Sonntag/, /Diese Woche auslassen.*1× Kraft statt 2×/]);
	await expect(opts.first()).toHaveAttribute('aria-checked', 'true');
	await expect(sheet.locator('.mstrip li[data-moved]')).toHaveCount(1);
	await expect(sheet.locator('.mstrip li').nth(1)).toHaveAttribute('data-moved', '');
	await expect(sheet).toContainText('Gilt nur diese Woche. Dein Wochenplan bleibt, wie er ist.');
	// Vorschau folgt der Wahl
	await opts.nth(1).click();
	await expect(sheet.locator('.mstrip li').nth(3)).toHaveAttribute('data-moved', '');
	await opts.first().click();
	await sheet.getByRole('button', { name: 'Nur diese Woche übernehmen' }).click();
	await expect(sheet).toBeHidden();
	await expect.poll(() => monday(db).once).toEqual({ week: '2026-12-07', day: 2 });
	expect(monday(db).day).toBe(1);
	await expect(entry(page)).toHaveCount(0);
	// heute steht jetzt die Routine mit „Starten“, im Kalender Dienstag statt Montag
	await expect(page.locator('.today-card')).toBeVisible();
	await expect(page.locator('ol.days li').nth(1)).toHaveAttribute('data-planned', 'kraft');
	await expect(page.locator('ol.days li').first()).toHaveAttribute('data-planned', '');
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => monday(db).once).toBeUndefined();
	await expect(entry(page)).toBeVisible();
});

test('auslassen: Tag fällt diese Woche weg, keine Zeile mehr; ohne Netz gesperrt', async ({ page }) => {
	let off = false;
	const db = await open(page, { offline: () => off });
	await entry(page).click();
	const sheet = page.getByRole('dialog', { name: 'Woche umplanen' });
	await sheet.getByRole('radio', { name: /Diese Woche auslassen/ }).click();
	await expect(sheet.locator('.mstrip li[data-moved]')).toHaveCount(0);
	off = true;
	await page.context().setOffline(true);
	await page.evaluate(() => window.dispatchEvent(new Event('offline')));
	await expect(sheet.getByRole('button', { name: 'Nur diese Woche übernehmen' })).toBeDisabled();
	await expect(sheet).toContainText('Nur mit Netz.');
	off = false;
	await page.context().setOffline(false);
	await page.evaluate(() => window.dispatchEvent(new Event('online')));
	await sheet.getByRole('button', { name: 'Nur diese Woche übernehmen' }).click();
	await expect.poll(() => monday(db).once).toEqual({ week: '2026-12-07', skip: true });
	await expect(entry(page)).toHaveCount(0);
	await expect(page.locator('ol.days li').first()).toHaveAttribute('data-planned', '');
});

for (const scheme of ['light', 'dark']) {
	for (const width of [390, 360]) {
		test(`Zeile und Sheet bei ${width} px (${scheme}): kein seitliches Scrollen, Ziele ≥ 44 px, Hauptaktion sichtbar`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme });
			await page.setViewportSize({ width, height: 844 });
			await open(page);
			const row = entry(page);
			expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
			await row.click();
			const sheet = page.getByRole('dialog', { name: 'Woche umplanen' });
			const main = sheet.getByRole('button', { name: 'Nur diese Woche übernehmen' });
			await expect(main).toBeInViewport({ ratio: 1 });
			expect((await main.boundingBox()).height).toBeGreaterThanOrEqual(48);
			for (const r of await sheet.getByRole('radio').all()) expect((await r.boundingBox()).height).toBeGreaterThanOrEqual(44);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		});
	}
}

// Variante C: Die Mitteilung öffnet „/?umplanen“ – Start öffnet das Sheet, der Parameter fällt weg; der Schalter in
// den Einstellungen ist aus und speichert `notify.catchup`.
test('Mitteilung „Woche umplanen“: /?umplanen öffnet das Sheet, Schalter speichert', async ({ page }) => {
	const db = await open(page);
	await page.goto('/?umplanen');
	const sheet = page.getByRole('dialog', { name: 'Woche umplanen' });
	await expect(sheet).toBeVisible();
	await expect(page).toHaveURL(/\/$/);
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	await page.goto('/einstellungen#mitteilungen');
	const sw = page.getByRole('switch', { name: 'Woche umplanen' }).or(page.getByRole('checkbox', { name: 'Woche umplanen' }));
	await expect(sw).not.toBeChecked();
	await sw.check();
	await expect.poll(() => db.user.notify.catchup).toBe(true);
});
