import { test, expect } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Woche umplanen (Variante B, 8. 12. 2026; seit L-S01 im Tag-Sheet): Montag fiel aus, Dienstag 10 Uhr in Wien. Hinweis
// auf Start, Sheet verschiebt nur diese Woche (`once` im Plan-Eintrag) bzw. lässt den Tag aus; Rückgängig 5 s.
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
// ins Sheet ist dort „Verschieben oder auslassen“ (sonst die Zeile in der Wochenkarte).
const entry = (page) => page.getByTestId('catch-up').or(page.getByRole('button', { name: 'Verschieben oder auslassen' }));

// Seit L-S01/L-T23 ist „Woche umplanen“ Teil des Tag-Sheets („Montag, 7.12.“, Abschnitt „Nur diese Woche“).
const daySheet = (page) => page.getByTestId('day-sheet');

test('Montag ausgefallen: Vorschlag heute, verschiebt nur diese Woche, Rückgängig', async ({ page }) => {
	const db = await open(page);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nachholen?');
	await expect(page.locator('main')).toContainText('Ausgefallen · Montag');
	await expect(page.getByRole('button', { name: 'Heute nachholen: Ganzkörper · Kraft' })).toBeVisible();
	await entry(page).click();
	const sheet = daySheet(page);
	await expect(page.getByRole('dialog', { name: 'Montag, 7.12.' })).toBeVisible();
	await expect(sheet).toContainText('Montag ist ausgefallen. Wann passt „Ganzkörper“ noch?');
	const chips = sheet.locator('.dchips').getByRole('radio');
	await expect(chips).toHaveCount(7);
	await expect(chips.nth(0)).toBeDisabled(); // Mo: hier geplant
	await expect(chips.nth(0)).toHaveAccessibleName('Mo 7., hier geplant');
	await expect(chips.nth(1)).toHaveAccessibleName('Di 8., Vorschlag');
	await expect(chips.nth(2)).toHaveAccessibleName('Mi 9., schon Ausdauer');
	await expect(chips.nth(4)).toHaveAccessibleName('Fr 11., schon Kraft');
	// vorgewählt ist nichts; der Vorschlag steht als Satz
	await expect(sheet.locator('.dchip[aria-checked="true"]')).toHaveCount(0);
	await expect(sheet.getByRole('button', { name: 'Nur diese Woche verschieben' })).toBeDisabled();
	await expect(sheet).toContainText('Wähle einen Tag.');
	await chips.nth(3).click();
	await expect(sheet).toContainText('Am Freitag ist gleich wieder Kraft. Gilt nur diese Woche.');
	await chips.nth(1).click();
	await expect(sheet).toContainText('Gilt nur diese Woche.');
	await expect(sheet).not.toContainText('Dein Wochenplan bleibt'); // Dublette gestrichen (L-T23)
	await expect(sheet.getByRole('link', { name: 'Doch trainiert? Montag nachtragen' })).toHaveAttribute('href', /^\/einheiten\/bearbeiten\?neu&tag=2026-12-07&von=start$/);
	await sheet.getByRole('button', { name: 'Nur diese Woche verschieben' }).click();
	await expect(sheet).toBeHidden();
	await expect(page.locator('.toast')).toContainText('Ganzkörper auf Dienstag verschoben, nur diese Woche');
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

test('auslassen: Tag fällt diese Woche weg; ohne Netz gesperrt', async ({ page }) => {
	let off = false;
	const db = await open(page, { offline: () => off });
	await entry(page).click();
	const sheet = daySheet(page);
	const skip = sheet.getByRole('button', { name: /^Diese Woche auslassen/ });
	await expect(skip).toContainText('Diese Woche dann 1× Kraft statt 2×.');
	off = true;
	await page.context().setOffline(true);
	await page.evaluate(() => window.dispatchEvent(new Event('offline')));
	await expect(skip).toBeDisabled();
	await expect(sheet).toContainText('Verschieben geht nur mit Netz.');
	off = false;
	await page.context().setOffline(false);
	await page.evaluate(() => window.dispatchEvent(new Event('online')));
	await skip.click();
	await expect.poll(() => monday(db).once).toEqual({ week: '2026-12-07', skip: true });
	await expect(page.locator('.toast')).toContainText('Ganzkörper am Montag ausgelassen, nur diese Woche');
	await expect(entry(page)).toHaveCount(0);
	await expect(page.locator('ol.days li').first()).toHaveAttribute('data-planned', '');
});

// Tipp auf einen Tag der Woche öffnet das Tag-Sheet; ein künftiger Termin lässt sich „Hierher holen“ (L-S01)
test('Tag der Woche: freier Tag holt einen Termin her, heute „Starten“ bleibt Hauptaktion', async ({ page }) => {
	const db = await open(page);
	await page.locator('ol.days li').nth(5).getByRole('button').click(); // Sa
	const sheet = daySheet(page);
	await expect(page.getByRole('dialog', { name: 'Samstag, 12.12.' })).toBeVisible();
	// Der Wochentag steht einmal vorn; „Ausdauer“ am Mittwoch nennt dann nur die Art (keine Dublette)
	await expect(sheet.locator('.dlist .drow')).toHaveText(['Montag · Ganzkörper', 'Mittwoch · Ausdauer', 'Freitag · Ganzkörper']);
	await sheet.getByRole('button', { name: /Freitag · Ganzkörper/ }).click();
	await expect.poll(() => db.user.notify.plan.find((e) => e.day === 5).once).toEqual({ week: '2026-12-07', day: 6 });
	await expect(page.locator('ol.days li').nth(5)).toHaveAttribute('data-planned', 'kraft');
	// zurück über das Tag-Sheet des neuen Tags
	await page.locator('ol.days li').nth(5).getByRole('button').click();
	await expect(sheet).toContainText('verschoben von Fr');
	await sheet.getByRole('button', { name: 'Zurück auf Freitag' }).first().click();
	await expect.poll(() => db.user.notify.plan.find((e) => e.day === 5).once).toBeUndefined();
});

// Gegenprüfung 19. 12. 2026: „Ausdauer“ verschoben nennt nicht den alten Tag, sondern die Art
test('Routine mit Wochentag im Namen verschieben: Hinweis nennt die Art, nicht den alten Tag', async ({ page }) => {
	// Ein Bestandskonto kann die Routine noch so nennen (die Vorlage heißt seit `routine_names` nur „Ausdauer“)
	const p = preset();
	p.templates.find((t) => t.id === 'own_mi').name = 'Mittwoch · Ausdauer';
	await page.clock.setFixedTime(new Date(TUE));
	const db = await mockApi(page, { preset: p });
	await login(page);
	await expect(entry(page)).toBeVisible();
	await page.locator('ol.days li').nth(2).getByRole('button').click(); // Mi
	const sheet = daySheet(page);
	await expect(page.getByRole('dialog', { name: 'Mittwoch, 9.12.' })).toBeVisible();
	await sheet.locator('.dchips').getByRole('radio').nth(3).click(); // Do
	await sheet.getByRole('button', { name: 'Nur diese Woche verschieben' }).click();
	await expect(page.locator('.toast')).toContainText('Ausdauer auf Donnerstag verschoben, nur diese Woche');
	await expect(page.locator('.toast')).not.toContainText('Mittwoch');
	await expect.poll(() => db.user.notify.plan.find((e) => e.day === 3).once).toEqual({ week: '2026-12-07', day: 4 });
});

for (const scheme of ['light', 'dark']) {
	for (const width of [390, 360]) {
		test(`Zeile und Sheet bei ${width} px (${scheme}): kein seitliches Scrollen, Ziele ≥ 44 px, Hauptaktion sichtbar`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
			await page.setViewportSize({ width, height: 844 });
			await open(page);
			const row = entry(page);
			expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
			await row.click();
			const sheet = daySheet(page);
			const main = sheet.getByRole('button', { name: 'Nur diese Woche verschieben' });
			await expect(main).toBeInViewport({ ratio: 1 });
			expect((await main.boundingBox()).height).toBeGreaterThanOrEqual(48);
			for (const r of await sheet.getByRole('radio').all()) { const b = await r.boundingBox(); expect(b.height).toBeGreaterThanOrEqual(44); expect(b.width).toBeGreaterThanOrEqual(40); }
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		});
	}
}

// Variante C: Die Mitteilung öffnet „/?umplanen“ – Start öffnet das Sheet, der Parameter fällt weg; der Schalter in
// den Einstellungen ist aus und speichert `notify.catchup`.
test('Mitteilung „Ausgefallenes nachholen“: /?umplanen öffnet das Sheet, Schalter speichert', async ({ page }) => {
	const db = await open(page);
	await page.goto('/?umplanen');
	const sheet = page.getByRole('dialog', { name: 'Montag, 7.12.' });
	await expect(sheet).toBeVisible();
	await expect(page).toHaveURL(/\/$/);
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	await page.goto('/einstellungen/mitteilungen');
	const sw = page.getByRole('switch', { name: 'Ausgefallenes nachholen' }).or(page.getByRole('checkbox', { name: 'Ausgefallenes nachholen' }));
	await expect(sw).not.toBeChecked();
	await sw.check();
	await expect.poll(() => db.user.notify.catchup).toBe(true);
});
