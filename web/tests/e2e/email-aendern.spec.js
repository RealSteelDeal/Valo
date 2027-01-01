// E-Mail-Adresse selbst ändern (Freunde F9, 1. 1. 2027): Code an die neue Adresse, dieses Gerät bleibt angemeldet.
// Mock wie backend/account/email.go (tests/helpers/mock-api.js).
import { test, expect, devices } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';
import { openSetting } from '../helpers/settings.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const RELOGIN = 'Melde dich mit deiner neuen E-Mail-Adresse an. Geht das nicht, gilt noch die bisherige.';
const sheetOf = (page, name) => page.getByRole('dialog', { name });

test('E-Mail ändern: Fehler am Feld, Code, danach angemeldet; das andere Gerät ist abgemeldet', async ({ page, browser, baseURL }) => {
	const db = await mockApi(page);
	db.emailTaken = 'vergeben@example.at';
	await login(page);
	const ctx = await browser.newContext({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT', baseURL });
	const other = await ctx.newPage();
	await mockApi(other, { db });
	await login(other);

	const acc = await openSetting(page, 'konto');
	await acc.getByRole('button', { name: /^E-Mail\s*: test@example\.at/ }).click();
	const ask = sheetOf(page, 'E-Mail ändern');
	await expect(ask).toBeVisible();
	await expect(ask.locator('[aria-invalid="true"]')).toHaveCount(0);
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	await expect(ask).toContainText('Bitte die neue E-Mail eingeben.');
	await expect(ask).toContainText('Bitte dein Passwort eingeben.');
	await ask.getByLabel('Neue E-Mail').fill('Vergeben@example.at');
	await ask.getByLabel('Passwort').fill('falsch');
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	await expect(ask).toContainText('Das Passwort stimmt nicht.');
	await ask.getByLabel('Passwort').fill('x');
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	await expect(ask).toContainText('Mit dieser E-Mail gibt es schon ein Konto.');
	expect(db.mails ?? []).toEqual([]);
	await ask.getByLabel('Neue E-Mail').fill('neu@example.at');
	await ask.getByRole('button', { name: 'Code schicken' }).click();

	const code = sheetOf(page, 'Code eingeben');
	await expect(code).toContainText(/Code an neu@example\.at geschickt\. Er gilt bis \d\d:\d\d\./);
	expect(db.user.email).toBe('test@example.at');
	await code.getByLabel('Code').fill('12');
	await code.getByRole('button', { name: 'E-Mail ändern' }).click();
	await expect(code).toContainText('Der Code hat 6 Ziffern.');
	await code.getByLabel('Code').fill('111111');
	await code.getByRole('button', { name: 'E-Mail ändern' }).click();
	await expect(code).toContainText('Der Code stimmt nicht.');
	await code.getByRole('button', { name: 'Neuen Code schicken' }).click();
	await expect(code).toContainText('Neuer Code an neu@example.at geschickt.');
	expect(db.mails).toHaveLength(2);
	await code.getByLabel('Code').fill('246 810');
	await code.getByRole('button', { name: 'E-Mail ändern' }).click();
	await expect(code).toBeHidden();
	await expect(acc).toContainText('E-Mail geändert. Andere Geräte werden abgemeldet.');
	await expect(acc.getByRole('button', { name: /^E-Mail\s*: neu@example\.at/ })).toBeVisible();

	await page.reload(); // weiter angemeldet
	await expect(page.locator('main')).toContainText('neu@example.at');
	await expect(page.locator('[data-email-resume]')).toHaveCount(0);
	await other.goto('/');
	await expect(other.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
	await ctx.close();
});

test('E-Mail ändern: nach dem Neuladen geht es beim Code weiter; verbrauchter Code führt zum neuen', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await openSetting(page, 'konto');
	await page.locator('[data-email]').click();
	await page.getByLabel('Neue E-Mail').fill('neu@example.at');
	await page.getByLabel('Passwort').fill('x');
	await page.getByRole('button', { name: 'Code schicken' }).click();
	await expect(sheetOf(page, 'Code eingeben')).toBeVisible();
	await page.reload();
	await expect(page.locator('main')).toContainText('Code an neu@example.at geschickt.');
	await page.locator('[data-email-resume]').click();
	const code = sheetOf(page, 'Code eingeben');
	await expect(code).toContainText('neu@example.at');
	for (let i = 0; i < 5; i++) {
		await code.getByLabel('Code').fill(`00000${i}`);
		const done = page.waitForResponse(/email\/confirm/);
		await code.getByRole('button', { name: 'E-Mail ändern' }).click();
		await done;
	}
	await expect(code).toContainText('Der Code gilt nicht mehr');
	// Passwort nach dem Neuladen unbekannt: zurück zum ersten Schritt, Adresse bleibt stehen
	await code.getByRole('button', { name: 'Neuen Code schicken' }).click();
	const ask = sheetOf(page, 'E-Mail ändern');
	await expect(ask.getByLabel('Neue E-Mail')).toHaveValue('neu@example.at');
	await ask.getByLabel('Passwort').fill('x');
	db.mailOff = true;
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	await expect(ask.getByRole('alert')).toContainText('Der Server kann gerade keine Mails verschicken');
});

test('E-Mail ändern: Antwort geht verloren → Anmelden mit der neuen Adresse, Hinweis erklärt es', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await openSetting(page, 'konto');
	await page.locator('[data-email]').click();
	await page.getByLabel('Neue E-Mail').fill('neu@example.at');
	await page.getByLabel('Passwort').fill('x');
	await page.getByRole('button', { name: 'Code schicken' }).click();
	const code = sheetOf(page, 'Code eingeben');
	await code.getByLabel('Code').fill('246810');
	// der Server hat umgestellt, die Antwort kam nie an: Der nächste Versuch trifft auf eine abgelaufene Anmeldung
	db.user.email = 'neu@example.at';
	db.tokenVersion = 1;
	await code.getByRole('button', { name: 'E-Mail ändern' }).click();
	await expect(page.getByText(RELOGIN)).toBeVisible();
	await expect(page).toHaveURL(/\/$/);
	await page.fill('input[type=email]', 'neu@example.at');
	await page.fill('input[type=password]', 'x');
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toHaveCount(0);
});

test('E-Mail ändern: Verbindung reißt ab, obwohl der Server fertig ist – beim Anfordern und beim Bestätigen', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await openSetting(page, 'konto');
	await page.locator('[data-email]').click();
	await page.getByLabel('Neue E-Mail').fill('neu@example.at');
	await page.getByLabel('Passwort').fill('x');
	// Anfordern: Mail ist draußen, die Antwort fehlt. Der zweite Versuch findet den offenen Wechsel, ohne neue Mail.
	await page.route('**/api/account/email', async (route) => {
		if (route.request().method() === 'GET') return route.fallback();
		db.emailChange = { email: 'neu@example.at', expires: new Date(Date.now() + 15 * 60000).toISOString() };
		return route.abort();
	});
	const ask = sheetOf(page, 'E-Mail ändern');
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	await expect(ask.getByRole('alert')).toContainText('Keine Verbindung');
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	const code = sheetOf(page, 'Code eingeben');
	await expect(code).toContainText('Code an neu@example.at geschickt.');
	// Bestätigen: umgestellt, Antwort fehlt. Sheet zu, zurück auf Start: Die Anmeldung endet, der Login erklärt es.
	await page.route('**/api/account/email/confirm', (route) => {
		db.user.email = 'neu@example.at';
		db.tokenVersion = 1;
		return route.abort();
	});
	await code.getByLabel('Code').fill('246810');
	await code.getByRole('button', { name: 'E-Mail ändern' }).click();
	await expect(code.getByRole('alert')).toContainText('Keine Verbindung');
	await page.keyboard.press('Escape');
	await page.getByRole('link', { name: 'Start' }).click();
	await expect(page).toHaveURL(/\/$/);
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // zurück in der App
	await expect(page.getByText(RELOGIN)).toBeVisible();
});
