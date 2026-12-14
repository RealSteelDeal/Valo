import { test, expect, devices } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';
import { openSetting } from '../helpers/settings.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

// Passkeys (W2): Das Gerät ist hier ein Ersatz für navigator.credentials, der nur die Kennung liefert
// (`window.__pk.id`; `fail` = Name des DOMException-Fehlers). Die Prüfung der Signatur testet backend/passkey.
async function fakeAuthenticator(page, id = 'cred-a') {
	await page.addInitScript((cid) => {
		const buf = (...b) => Uint8Array.from(b).buffer;
		window.__pk = { id: cid, fail: null, calls: [] };
		const answer = (kind, o) => {
			window.__pk.calls.push({ kind, challenge: [...new Uint8Array(o.publicKey.challenge)] });
			if (window.__pk.fail) return Promise.reject(new DOMException('nein', window.__pk.fail));
			const response = kind === 'create'
				? { clientDataJSON: buf(1), attestationObject: buf(2), getTransports: () => ['internal'] }
				: { clientDataJSON: buf(1), authenticatorData: buf(3), signature: buf(4), userHandle: buf(117, 49) };
			return Promise.resolve({ id: window.__pk.id, rawId: buf(7), type: 'public-key', response, getClientExtensionResults: () => ({}) });
		};
		navigator.credentials.create = (o) => answer('create', o);
		navigator.credentials.get = (o) => answer('get', o);
	}, id);
}

test('Einstellungen: Passkey hinzufügen und entfernen (mit Rückfrage)', async ({ page }) => {
	const db = await mockApi(page);
	await fakeAuthenticator(page);
	await login(page);
	const acc = await openSetting(page, 'anmeldung');
	const box = acc.getByTestId('passkeys');
	await expect(box).toContainText('Face ID oder Touch ID');
	await box.getByRole('button', { name: 'Passkey hinzufügen' }).click();
	await expect(box.getByRole('status')).toContainText('Passkey gespeichert');
	expect(db.passkeys).toMatchObject([{ cred_id: 'cred-a', name: 'iPhone', user: db.user.id }]);
	await expect(box.locator('li')).toHaveText([/iPhone\s*Angelegt am .*, noch nicht benutzt\s*Entfernen/]);
	expect(await page.evaluate(() => window.__pk.calls)).toEqual([{ kind: 'create', challenge: [1, 2, 3] }]);

	await box.getByRole('button', { name: 'Entfernen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Passkey entfernen?' });
	await expect(sheet).toContainText('„iPhone“ meldet dich danach nicht mehr an.');
	await sheet.getByRole('button', { name: 'Entfernen' }).click();
	await expect(sheet).toBeHidden();
	await expect.poll(() => db.passkeys.length).toBe(0);
	await expect(box.locator('li')).toHaveCount(0);
});

test('Einstellungen: Abbrechen an Face ID bleibt still, Fehler des Servers auf Deutsch', async ({ page }) => {
	const db = await mockApi(page);
	await fakeAuthenticator(page);
	await login(page);
	const box = (await openSetting(page, 'anmeldung')).getByTestId('passkeys');
	await page.evaluate(() => (window.__pk.fail = 'NotAllowedError'));
	await box.getByRole('button', { name: 'Passkey hinzufügen' }).click();
	await expect.poll(() => page.evaluate(() => window.__pk.calls.length)).toBe(1);
	await expect(box.getByRole('alert')).toHaveCount(0);
	expect(db.passkeys).toEqual([]);
	// schon vorhanden (gleiche Kennung): Text der eigenen Route, nie der englische von PocketBase
	await page.evaluate(() => (window.__pk.fail = null));
	db.passkeys.push({ id: 'pk9', user: db.user.id, cred_id: 'cred-a', name: 'Mac', last_used: '2026-12-12 08:00:00.000Z', created: '2026-12-01 08:00:00.000Z' });
	await box.getByRole('button', { name: 'Passkey hinzufügen' }).click();
	await expect(box.getByRole('alert')).toHaveText('Passkey anlegen hat nicht geklappt.');
});

test('Anmelden mit Passkey: Startseite, letzte Benutzung gemerkt; unbekannter Passkey mit Hinweis aufs Passwort', async ({ page }) => {
	const db = await mockApi(page);
	db.passkeys.push({ id: 'pk1', user: db.user.id, cred_id: 'cred-a', name: 'iPhone', last_used: '', created: '2026-12-01 08:00:00.000Z' });
	await fakeAuthenticator(page, 'cred-x');
	await page.goto('/');
	const btn = page.getByRole('button', { name: 'Mit Passkey anmelden' });
	await expect(btn).toBeVisible();
	await btn.click();
	await expect(page.getByRole('alert')).toHaveText('Diesen Passkey kennt Valo nicht oder nicht mehr. Melde dich mit dem Passwort an.');
	// Abbrechen: keine Meldung
	await page.evaluate(() => (window.__pk.fail = 'NotAllowedError'));
	await btn.click();
	await expect.poll(() => page.evaluate(() => window.__pk.calls.length)).toBe(2);
	await expect(btn).toBeEnabled();
	await expect(page.getByRole('alert')).toHaveCount(0);
	await page.evaluate(() => { window.__pk.fail = null; window.__pk.id = 'cred-a'; });
	await btn.click();
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await expect(btn).toHaveCount(0);
	expect(db.passkeys[0].last_used).not.toBe('');
	await page.goto('/einstellungen#anmeldung');
	await expect(page.getByTestId('passkeys').locator('li')).toContainText(/Zuletzt benutzt am \d+\.12\.2026/);
});
