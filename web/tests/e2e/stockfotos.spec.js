import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetNewAccount } from '../helpers/mock-api.js';

// Stockfotos (18. 12. 2026, Konzept docs/konzepte/fotos.md): Anmelden, Willkommen, Heute-Karte (je Art und Geschlecht,
// nach jeder Einheit wechselnd), Plan (fest je Routinen-Art), Verlauf ohne Einheit; Fotos sind Deko (alt="") und geladen.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const loaded = (loc) => loc.evaluate((img) => img.complete && img.naturalWidth > 0);

test('Anmelden zeigt ein Foto über dem Formular, ohne Alternativtext', async ({ page }) => {
	await mockApi(page, {});
	await page.goto('/');
	const img = page.locator('img.login-photo');
	await expect(img).toBeVisible();
	await expect(img).toHaveAttribute('alt', '');
	await expect.poll(() => loaded(img)).toBe(true);
});

test('Heute-Karte: Foto passend zu Art und Geschlecht, Starten bleibt ganz sichtbar', async ({ page }) => {
	// Fester Trainingstag (Montag): Am Wochenende hat der Standardplan keine Heute-Karte mit Foto
	await page.clock.install({ time: new Date('2026-12-14T09:00:00+01:00') });
	const db = await mockApi(page, { preset: presetNewAccount({ standard: true }) });
	db.user.profile = { sex: 'f' };
	await login(page);
	const card = page.locator('.today-card.has-photo');
	await expect(card).toBeVisible();
	const img = card.locator('.hero-photo img');
	await expect(img).toHaveAttribute('src', /\/fotos\/hero_kraft_f_\d+\.webp\?v=/);
	await expect.poll(() => loaded(img)).toBe(true);
	const start = card.getByRole('button', { name: /^Starten:/ });
	await expect(start).toBeInViewport({ ratio: 1 });
});

test('Plan: festes Foto je Routinen-Art statt Symbol', async ({ page }) => {
	const db = await mockApi(page, { preset: presetRoutines() });
	db.user.profile = { sex: 'm' };
	await login(page);
	await page.goto('/plan');
	const kraft = page.locator('.rcard', { hasText: 'Ganzkörper' }).first().locator('img.rphoto');
	const ausdauer = page.locator('.rcard').filter({ has: page.locator('.rtx b', { hasText: /Ausdauer$/ }) }).first().locator('img.rphoto');
	await expect(kraft).toHaveAttribute('src', /\/fotos\/routine_kraft_m\.webp/);
	await expect(ausdauer).toHaveAttribute('src', /\/fotos\/routine_ausdauer_m\.webp/);
	await expect(kraft).toHaveAttribute('alt', '');
	// Das Foto ersetzt das Art-Icon; darunter die Minuten je Teil, Kraft zuerst
	await expect(page.locator('.rcard', { hasText: 'Ganzkörper' }).first().locator('.rmeta small').first()).toHaveText(/^Kraft ca\. \d+\u00a0min$/);
});

test('Licht hinter dem Kopf: abgemaltes Foto, kein zweites Bild mit Adresse', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-12-14T09:00:00+01:00') }); // Montag mit Termin: Heute-Karte mit Foto
	await mockApi(page, { preset: presetNewAccount({ standard: true }) });
	await login(page);
	await expect.poll(() => page.locator('main > .tl-stage canvas').evaluate((c) => c.width > 0 && c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3])).toBe(255);
	await expect(page.locator('main > .tl-stage img')).toHaveCount(0);
});

test('Verlauf ohne Einheit: Foto statt Symbol; Bildnachweise nennen die Fotos', async ({ page }) => {
	await mockApi(page, { preset: presetNewAccount({ standard: true }) });
	await login(page);
	await page.goto('/verlauf');
	await expect(page.locator('[data-empty] img.tl-empty-photo')).toBeVisible();
	// auch in Verlauf ▸ Einheiten (Lukas 29. 12. 2026, Bedienfragen 6 B), dort mit dem Krafttraining-Foto
	await page.goto('/verlauf?tab=einheiten');
	await expect(page.locator('.slist-empty img.tl-empty-photo')).toHaveAttribute('src', /\/fotos\/willkommen\.webp/);
	await expect(page.locator('.slist-empty').getByRole('link', { name: 'Einheit starten' })).toBeInViewport({ ratio: 1 });
	await page.goto('/einstellungen/bildnachweise#fotos');
	const credits = page.getByTestId('photo-credits');
	await expect(credits.getByRole('listitem').first()).toBeVisible();
	await expect(credits).toContainText('Foto: Luke Witter');
	await expect(page.getByRole('link', { name: /Unsplash-Lizenz/ })).toHaveAttribute('href', 'https://unsplash.com/license');
});

// Code-Review 23. 12. 2026, KRYPT-03: Nicht nur die Menge, auch die Reihenfolge der Foto-Anfragen darf das Geschlecht
// aus dem (verschlüsselten) Körperprofil nicht verraten.
for (const where of ['Start', 'Plan']) {
	test(`${where}: Foto-Anfragen sind für jedes Geschlecht gleich und gleich gereiht`, async ({ browser }) => {
		const run = async (sex) => {
			const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
			const page = await context.newPage();
			await page.clock.install({ time: new Date('2026-12-14T09:00:00+01:00') });
			const db = await mockApi(page, { preset: where === 'Start' ? presetNewAccount({ standard: true }) : presetRoutines() });
			db.user.profile = sex ? { sex } : {};
			const asked = [];
			page.on('request', (r) => { const p = new URL(r.url()).pathname; if (/^\/fotos\/(hero|routine)_/.test(p)) asked.push(p); });
			await login(page);
			if (where === 'Plan') await page.goto('/plan');
			const img = page.locator(where === 'Start' ? '.today-card .hero-photo img' : 'img.rphoto').first();
			await expect.poll(() => loaded(img)).toBe(true);
			await page.waitForLoadState('networkidle');
			await context.close();
			return asked;
		};
		const f = await run('f');
		const m = await run('m');
		const none = await run('');
		expect(f.length).toBeGreaterThan(1);
		expect(m).toEqual(f);
		expect(none).toEqual(f);
	});
}
