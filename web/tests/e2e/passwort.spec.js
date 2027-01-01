// Freunde-Paket F7 (docs/konzepte/freunde.md 3.5, 9): Code zum Zurücksetzen – die einladende Person erzeugt ihn, die
// eingeladene setzt beim Anmelden unter „Passwort vergessen?“ ein neues Passwort. Seit 1. 1. 2027 (F9) kommt der Code auch
// per Mail. Mock wie backend/account/reset.go und reset_mail.go.
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetFriend } from '../helpers/mock-api.js';
import { openSetting } from '../helpers/settings.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const FRIEND = { id: 'u2', name: 'Freundin', email: 'freund@example.at' };
// „Passwort vergessen?“ und gleich zu Schritt 2
async function openCode(page) {
	await page.getByRole('button', { name: 'Passwort vergessen?' }).click();
	await page.getByRole('dialog', { name: 'Passwort vergessen?' }).getByRole('button', { name: 'Ich habe schon einen Code' }).click();
	return page.getByRole('dialog', { name: 'Neues Passwort' });
}
const usedInvite = () => ({ id: 'iv0', kind: 'invite', code: '7KQ4M2XA', created: '2026-12-01T10:00:00Z', expires: '2026-12-15T10:00:00Z', used_at: '2026-12-02T10:00:00Z', user: FRIEND });

test('F7 Code zum Zurücksetzen: Einladende erzeugt ihn, die Freundin setzt damit ein neues Passwort, ihr anderes Gerät ist abgemeldet', async ({ page, browser, baseURL }) => {
	const db = await mockApi(page, { preset: { invites: [usedInvite()] } });
	await login(page);
	const acc = await openSetting(page, 'freunde');
	const row = acc.locator('ul.rows li', { hasText: 'Freundin' });
	await expect(row).toContainText('freund@example.at · angenommen am 2.12.');
	await row.getByRole('button', { name: 'Code zum Zurücksetzen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Code zum Zurücksetzen' });
	await expect(sheet).toContainText('Für Freundin');
	await expect(sheet).toContainText('nur persönlich');
	const code = (await sheet.locator('p.code').textContent()).trim();
	await page.keyboard.press('Escape');
	await expect(row).toContainText('Code zum Zurücksetzen gültig bis');
	const stored = db.invites.find((r) => r.kind === 'reset');

	// Gerät der Freundin (eigenes Konto im Mock): angemeldet auf einem zweiten Gerät, auf diesem vergessen
	const fdb = { resetCodes: [{ code: stored.code, expires: stored.expires }] };
	const ctx = await browser.newContext({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT', baseURL });
	const old = await ctx.newPage();
	const shared = await mockApi(old, { preset: { ...presetFriend(), ...fdb } });
	await old.goto('/');
	await old.fill('input[type=email]', 'freund@example.at');
	await old.fill('input[type=password]', 'x');
	await old.click('button:text-is("Anmelden")');
	await expect(old).toHaveURL(/\/willkommen$/);

	const ctx2 = await browser.newContext({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT', baseURL });
	const fp = await ctx2.newPage();
	await mockApi(fp, { db: shared });
	await fp.goto('/');
	await fp.fill('input[type=email]', 'Freund@example.at');
	const fs = await openCode(fp);
	await expect(fs.getByLabel('E-Mail')).toHaveValue('Freund@example.at');
	await expect(fs.locator('[aria-invalid="true"]')).toHaveCount(0);
	await fs.getByRole('button', { name: 'Passwort setzen' }).click();
	await expect(fs).toContainText('Der Code hat 8 Zeichen');
	await expect(fs).toContainText('Mindestens 10 Zeichen.');
	expect(shared.resetCalls ?? 0).toBe(0);
	await fs.getByLabel('Code').fill('2345-6789');
	await fs.getByLabel('Neues Passwort').fill('neues-passwort-1');
	await fs.getByRole('button', { name: 'Passwort setzen' }).click();
	await expect(fs).toContainText('Code oder E-Mail stimmt nicht.');
	await fs.getByLabel('Code').fill(code.toLowerCase().replace('-', ' '));
	await fs.getByRole('button', { name: 'Passwort setzen' }).click();
	// angemeldet wie nach „Anmelden“ (das Onboarding hat das andere Gerät schon begonnen: Start)
	await expect(fs).toBeHidden();
	await expect(fp.getByRole('button', { name: 'Anmelden', exact: true })).toHaveCount(0);
	await expect(fp.getByText('Neues Passwort gespeichert. Andere Geräte sind abgemeldet.')).toBeVisible(); // L-Z12
	await expect(fp.getByRole('heading', { level: 1 })).toBeVisible();
	expect(shared.password).toBe('neues-passwort-1');
	expect(await fp.evaluate(() => localStorage.getItem('tl-owner'))).toBe('u2');
	// das andere Gerät ist abgemeldet (nächster Aufruf von Start)
	await old.goto('/');
	await expect(old.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
	// der Code gilt nur einmal
	expect(shared.resetCodes[0].used).toBe(true);
	await ctx.close();
	await ctx2.close();
});

test('F7 Passwort vergessen: abgelaufener Code sagt es, ohne Netz keine Anfrage', async ({ page }) => {
	let offline = false;
	const db = await mockApi(page, { offline: () => offline, preset: { ...presetFriend(), resetCodes: [{ code: '7KQ4M2XD', expires: '2026-01-01T00:00:00Z' }] } });
	db.about = { ...db.about, operator: { ...db.about.operator, contact: 'kontakt@example.org' } };
	await page.goto('/');
	const fs = await openCode(page);
	await fs.getByLabel('E-Mail').fill('freund@example.at');
	await fs.getByLabel('Code').fill('7KQ4-M2XD');
	await fs.getByLabel('Neues Passwort').fill('neues-passwort-1');
	await fs.getByRole('button', { name: 'Passwort setzen' }).click();
	await expect(fs).toContainText('Der Code ist abgelaufen – fordere einen neuen an.');
	expect(db.password ?? 'x').toBe('x');
	offline = true;
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await expect(fs.getByRole('button', { name: 'Passwort setzen' })).toBeDisabled();
	await expect(fs).toContainText('Passwort zurücksetzen geht nur mit Netz.');
});

test('F7 Passwort vergessen auf einem Gerät mit Wartendem eines anderen Kontos: Rückfrage wie beim Anmelden, Abbrechen behält das neue Passwort', async ({ page }) => {
	const db = await mockApi(page, { preset: { ...presetFriend(), otherAccounts: ['u1'], resetCodes: [{ code: '7KQ4M2XD', expires: '2099-01-01T00:00:00Z' }] } });
	await page.goto('/');
	await page.evaluate(() => {
		localStorage.setItem('tl-owner', 'u1');
		localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'c1', tplKey: 'gk', session: { started: new Date().toISOString(), kind: 'kraft', duration_min: 60 }, sets: [], cardio: [], doneSets: 0, doneCardio: 0 }]));
	});
	const fs = await openCode(page);
	await fs.getByLabel('E-Mail').fill('freund@example.at');
	await fs.getByLabel('Code').fill('7KQ4M2XD');
	await fs.getByLabel('Neues Passwort').fill('neues-passwort-1');
	await fs.getByRole('button', { name: 'Passwort setzen' }).click();
	const ask = page.getByRole('dialog', { name: 'Wartende Daten verwerfen?' });
	await expect(ask).toBeVisible();
	await ask.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(page.getByRole('status')).toContainText('Neues Passwort gespeichert');
	expect(db.password).toBe('neues-passwort-1');
	expect(await page.evaluate(() => [localStorage.getItem('tl-owner'), !!localStorage.getItem('tl-outbox'), !!localStorage.getItem('pocketbase_auth')])).toEqual(['u1', true, false]);
});

test('F7 Passwort vergessen: Antwort reißt nach dem Speichern ab – Login sagt, dass das neue Passwort schon gilt', async ({ page }) => {
	const db = await mockApi(page, { preset: { ...presetFriend(), resetCodes: [{ code: '7KQ4M2XD', expires: '2099-01-01T00:00:00Z' }] } });
	await page.goto('/');
	// Der Server antwortet 200, der Körper kommt aber nicht ganz an (wie bei schwachem Netz): `text()` scheitert.
	await page.evaluate(() => {
		const real = window.fetch.bind(window);
		window.fetch = async (url, init) => {
			const res = await real(url, init);
			if (!String(url).includes('/api/account/reset')) return res;
			return { ok: res.ok, status: res.status, headers: res.headers, url: res.url, text: () => Promise.reject(new TypeError('network error')) };
		};
	});
	const fs = await openCode(page);
	await fs.getByLabel('E-Mail').fill('freund@example.at');
	await fs.getByLabel('Code').fill('7KQ4M2XD');
	await fs.getByLabel('Neues Passwort').fill('neues-passwort-2');
	await fs.getByRole('button', { name: 'Passwort setzen' }).click();
	await expect(fs).toBeHidden();
	await expect(page.getByRole('status')).toContainText('Das neue Passwort ist wahrscheinlich schon gespeichert');
	await expect(page.getByLabel('E-Mail')).toHaveValue('freund@example.at');
	expect(db.password).toBe('neues-passwort-2');
	await expect(page.getByText('Keine Verbindung')).toHaveCount(0);
});

test('F9 Code per Mail: Adresse, Code aus der Mail, neues Passwort, angemeldet', async ({ page }) => {
	const db = await mockApi(page, { preset: { ...presetFriend() } });
	await page.goto('/');
	await page.fill('input[type=email]', 'Freund@example.at');
	await page.getByRole('button', { name: 'Passwort vergessen?' }).click();
	const ask = page.getByRole('dialog', { name: 'Passwort vergessen?' });
	await expect(ask.getByLabel('E-Mail')).toHaveValue('Freund@example.at');
	// Hauptaktion ganz sichtbar, ein Knopf in Grundfarbe
	await expect(ask.getByRole('button', { name: 'Code schicken' })).toBeInViewport({ ratio: 1 });
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	const fs = page.getByRole('dialog', { name: 'Neues Passwort' });
	await expect(fs.locator('[data-sent]')).toHaveText('Gibt es zu Freund@example.at ein Konto, ist ein Code dorthin unterwegs. Er gilt 30\u00a0Minuten.');
	await expect(fs.locator('[data-sent]')).toBeFocused();
	await expect(fs.getByRole('button', { name: 'Passwort setzen' })).toBeInViewport({ ratio: 1 });
	await fs.getByLabel('Code').fill('2345-MAPA');
	// neuer Code: das Feld ist leer, ein falscher Code sagt es
	await fs.getByRole('button', { name: 'Neuen Code schicken' }).click();
	await expect(fs.locator('[data-sent]')).toContainText('ist ein neuer Code dorthin unterwegs');
	await expect(fs.getByLabel('Code')).toHaveValue('');
	expect(db.mails.map((m) => m.to)).toEqual(['freund@example.at', 'freund@example.at']);
	await fs.getByLabel('Code').fill('2345-MAPE');
	await fs.getByLabel('Neues Passwort').fill('neues-passwort-1');
	await fs.getByRole('button', { name: 'Passwort setzen' }).click();
	await expect(fs).toContainText('Code oder E-Mail stimmt nicht.');
	await fs.getByLabel('Code').fill('2345mapb');
	await fs.getByRole('button', { name: 'Passwort setzen' }).click();
	await expect(fs).toBeHidden();
	await expect(page.getByText('Neues Passwort gespeichert. Andere Geräte sind abgemeldet.')).toBeVisible();
	expect(db.password).toBe('neues-passwort-1');
	// der Code bleibt nirgends auf dem Gerät
	expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toMatch(/2345-?MAP/i);
});

test('F9 Code per Mail: unbekannte Adresse gleich wie eine bekannte, Fehler, Zurück, Hilfe ohne Zugriff aufs Postfach', async ({ page }) => {
	let offline = false;
	const db = await mockApi(page, { offline: () => offline, preset: { ...presetFriend() } });
	db.about = { ...db.about, operator: { ...db.about.operator, contact: 'kontakt@example.org' } };
	await page.goto('/');
	await page.getByRole('button', { name: 'Passwort vergessen?' }).click();
	const ask = page.getByRole('dialog', { name: 'Passwort vergessen?' });
	await expect(ask.locator('[aria-invalid="true"]')).toHaveCount(0);
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	await expect(ask).toContainText('Bitte die E-Mail eingeben.');
	expect(db.resetMailCalls ?? 0).toBe(0);
	await ask.getByLabel('E-Mail').fill('kaputt');
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	await expect(ask).toContainText('Bitte eine gültige E-Mail eingeben.');
	await ask.getByLabel('E-Mail').fill('niemand@example.at');
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	const fs = page.getByRole('dialog', { name: 'Neues Passwort' });
	await expect(fs.locator('[data-sent]')).toContainText('Gibt es zu niemand@example.at ein Konto, ist ein Code dorthin unterwegs.');
	expect(db.mails ?? []).toEqual([]);
	await fs.getByRole('button', { name: 'Zurück' }).click();
	await expect(ask.getByLabel('E-Mail')).toHaveValue('niemand@example.at');
	db.mailOff = true;
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	await expect(ask).toContainText('Der Server kann gerade keine Mails verschicken');
	// A26, L-Z12: Code der einladenden Person bzw. Kontakt zum Betreiber im Sheet, ohne Seitenwechsel
	await ask.getByRole('button', { name: 'Kein Zugriff auf diese E-Mail?' }).click();
	await expect(ask.locator('[data-operator-contact]')).toContainText('Die Person, die dich eingeladen hat');
	await expect(ask.locator('[data-operator-contact]')).toContainText('kontakt@example.org');
	offline = true;
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await expect(ask.getByRole('button', { name: 'Code schicken' })).toBeDisabled();
	await expect(ask).toContainText('Passwort zurücksetzen geht nur mit Netz.');
});

test('F9 Code per Mail: Schließen während der Anfrage wirkt nicht auf das neu geöffnete Sheet', async ({ page }) => {
	await mockApi(page, { preset: { ...presetFriend() } });
	let release;
	const held = new Promise((r) => (release = r));
	await page.route('**/api/account/reset/mail', async (route) => { await held; await route.fallback(); });
	await page.goto('/');
	await page.getByRole('button', { name: 'Passwort vergessen?' }).click();
	const ask = page.getByRole('dialog', { name: 'Passwort vergessen?' });
	await ask.getByLabel('E-Mail').fill('freund@example.at');
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	await page.keyboard.press('Escape');
	await expect(ask).toBeHidden();
	await page.getByRole('button', { name: 'Passwort vergessen?' }).click();
	await expect(ask.getByRole('button', { name: 'Code schicken' })).toBeEnabled();
	const done = page.waitForResponse('**/api/account/reset/mail');
	release();
	await done;
	await page.waitForTimeout(200);
	await expect(ask.getByLabel('E-Mail')).toHaveValue('');
	await expect(page.getByRole('dialog', { name: 'Neues Passwort' })).toHaveCount(0);
});
