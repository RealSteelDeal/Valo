// Freunde-Paket F7 (docs/konzepte/freunde.md 3.1, 3.5, 9): Einladungen und Codes zum Zurücksetzen für Einladende,
// „Passwort vergessen?“ beim Anmelden. Mock wie backend/account/invite.go und reset.go (tests/helpers/mock-api.js).
// Seit F8 ist die Registrierung offen; Einladen bleibt gesperrt, solange die Betreiberangaben fehlen (`operator_ok`).
// `db.inviteOpen: false` spielt den Schalter `RegistrationOpen` aus. Registrierung selbst: registrieren.spec.js.
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetFriend } from '../helpers/mock-api.js';
import { openSetting } from '../helpers/settings.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

test('F8 Bestandskonto: „Freunde“ sichtbar, Einladen gesperrt mit Grund, solange die Betreiberangaben fehlen', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	const acc = await openSetting(page, 'freunde');
	await expect(acc.locator(':scope > summary')).toContainText('Einladen noch nicht möglich');
	await expect(acc).toContainText('5 von 5 Einladungen frei');
	await expect(acc).toContainText('Ihr seht gegenseitig nichts');
	await expect(acc.getByRole('button', { name: 'Freund einladen' })).toBeDisabled();
	await expect(acc).not.toContainText('Eingeladene können sich noch nicht registrieren');
	await expect(acc).toContainText('Angaben für die Datenschutzerklärung');
	// der Server sperrt ebenso
	const r = await page.evaluate(async () => (await fetch('/api/invite', { method: 'POST', headers: { Authorization: JSON.parse(localStorage.pocketbase_auth).token } })).status);
	expect(r).toBe(409);
	expect(db.invites || []).toEqual([]);
});

test('F7 Schalter zu (wie RegistrationOpen false): beide Gründe', async ({ page }) => {
	await mockApi(page, { preset: { inviteOpen: false } });
	await login(page);
	const acc = await openSetting(page, 'freunde');
	await expect(acc.locator(':scope > summary')).toContainText('Einladen noch nicht freigeschaltet');
	await expect(acc).toContainText('Eingeladene können sich noch nicht registrieren');
	await expect(acc).toContainText('Angaben für die Datenschutzerklärung');
});

test('F7 neues Konto ohne Kontingent: kein Akkordeon „Freunde“', async ({ page }) => {
	await mockApi(page, { preset: presetFriend() });
	await page.goto('/');
	await page.fill('input[type=email]', 'freund@example.at');
	await page.fill('input[type=password]', 'x');
	await page.click('button:text-is("Anmelden")');
	await expect(page).toHaveURL(/\/willkommen$/);
	await page.goto('/einstellungen');
	await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible();
	await expect(page.getByText('Anmeldung', { exact: true })).toBeVisible();
	await expect(page.locator('details#freunde')).toHaveCount(0);
});

test('F7 Einladen (Registrierung offen, Betreiber gesetzt): Code einmal sichtbar, Widerrufen mit Rückfrage, Kontingent', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	const db = await mockApi(page, { preset: { inviteOpen: true, inviter: { quota: 1, can_reset: true } } });
	db.about = { ...db.about, operator_ok: true };
	await login(page);
	const acc = await openSetting(page, 'freunde');
	await expect(acc.locator(':scope > summary')).toContainText('1 Einladung frei');
	await acc.getByRole('button', { name: 'Freund einladen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Einladung' });
	const code = sheet.locator('p.code');
	await expect(code).toHaveText(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/);
	await expect(code).toHaveAttribute('aria-label', /^Code( [2-9A-Z]){8}$/);
	await expect(sheet).toContainText('Gültig bis');
	await expect(sheet).toContainText('einmal verwendbar');
	await expect(sheet).toContainText('Nur jetzt sichtbar');
	await sheet.getByRole('button', { name: 'Link kopieren' }).click();
	await expect(sheet.getByRole('status')).toContainText('Kopiert');
	const text = await code.textContent();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`/registrieren#code=${text}$`));
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	// Liste ohne Code, Kontingent erschöpft
	await expect(acc.locator('ul.rows')).toContainText('Offen');
	await expect(acc.locator('ul.rows')).not.toContainText(text);
	await expect(acc).toContainText('0 von 1 Einladung frei');
	await expect(acc.getByRole('button', { name: 'Freund einladen' })).toBeDisabled();
	await expect(acc).toContainText('Keine Einladung mehr frei');
	// Widerrufen: Rückfrage im Sheet, danach wieder frei
	await acc.getByRole('button', { name: 'Widerrufen' }).click();
	const ask = page.getByRole('dialog', { name: 'Einladung widerrufen?' });
	await expect(ask).toContainText('wieder frei');
	await ask.getByRole('button', { name: 'Widerrufen' }).click();
	await expect(ask).toBeHidden();
	await expect(acc).toContainText('1 Einladung frei');
	await expect(acc.locator('ul.rows')).toHaveCount(0);
	expect(db.invites[0].revoked).toBe(true);
	await expect(acc.getByRole('button', { name: 'Freund einladen' })).toBeEnabled();
});
