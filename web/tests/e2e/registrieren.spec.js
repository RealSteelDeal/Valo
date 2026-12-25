// Freunde-Paket F8 (docs/konzepte/freunde.md 3.2, 3.3, D2, D6, D24, D26): Registrierung nur mit Einladungscode. Mock wie
// backend/account/redeem.go (tests/helpers/mock-api.js, `registerRoute`).
import { test, expect, devices } from '@playwright/test';
import { mockApi } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString();

async function open(page, preset = {}) {
	const db = await mockApi(page, { preset: { regCodes: [{ code: '7KQ4M2XD', inviter: 'Lena', expires: inDays(10) }, { code: 'ABCD2345', inviter: '', expires: inDays(-1) }], ...preset } });
	db.about = { ...db.about, operator_ok: true };
	return db;
}

test('F8 Link mit Code: Code aus der Adresse entfernt, Fehler erst nach dem Versuch, angemeldet im Onboarding', async ({ page }) => {
	const db = await open(page);
	await page.goto('/registrieren#code=7kq4-m2xd');
	await expect(page.getByRole('heading', { name: 'Konto anlegen', level: 1 })).toBeVisible();
	await expect(page.locator('main.reg')).toHaveAttribute('data-step', 'form');
	expect(await page.evaluate(() => location.hash)).toBe('');
	expect(page.url()).not.toContain('7KQ4');
	await expect(page.getByText(/Einladung von Lena · gültig bis/)).toBeVisible();
	await expect(page.locator('nav.tabbar')).toHaveCount(0);
	// keine Fehlerfarbe vor dem Versuch; L-Z06: „Konto anlegen“ bleibt tippbar und führt zum Häkchen
	await expect(page.locator('[aria-invalid="true"]')).toHaveCount(0);
	const submit = page.getByRole('button', { name: 'Konto anlegen' });
	await expect(submit).toBeEnabled();
	await expect(page.getByRole('button', { name: 'Zur Einwilligung' })).toBeVisible();
	await page.getByLabel('E-Mail').fill('sam@example.at');
	await page.locator('#rg-pw').fill('geheim-12345');
	await submit.click();
	await expect(page.locator('label[data-consent=a] input')).toBeFocused();
	await expect(page.getByText('Bitte einwilligen, um das Konto anzulegen.')).toBeVisible();
	expect(db.regCalls).toBe(1);
	await page.getByLabel('E-Mail').fill('');
	await page.locator('#rg-pw').fill('');
	await page.locator('label[data-consent=a]').click();
	await expect(page.getByText('Bitte einwilligen, um das Konto anzulegen.')).toHaveCount(0);
	await submit.click();
	await expect(page.getByText('Bitte eine gültige E-Mail eingeben.')).toBeVisible();
	await expect(page.getByText('Mindestens 10 Zeichen.').first()).toBeVisible();
	expect(db.regCalls).toBe(1); // nur die Prüfung des Codes
	// Prüfung 23. 12. 2026 (U-001): der Name ist nicht „nur für die Begrüßung“, Einladende und Eingeladene sehen ihn
	await expect(page.locator('#rg-name-hint')).toHaveText('Für die Begrüßung. Wer dich eingeladen hat und wen du einlädst, sieht ihn.');
	await page.getByLabel('Name (optional)').fill('Sam');
	await page.getByLabel('E-Mail').fill('sam@example.at');
	await page.locator('#rg-pw').fill('geheim-12345');
	// Entwurf ohne Passwort (Konzept 3.2)
	const draft = await page.evaluate(() => sessionStorage.getItem('tl-reg-draft'));
	expect(JSON.parse(draft)).toEqual({ code: '7KQ4-M2XD', name: 'Sam', email: 'sam@example.at' });
	expect(draft).not.toContain('geheim');
	await submit.click();
	await expect(page).toHaveURL(/\/willkommen/);
	expect(db.registered).toEqual({ email: 'sam@example.at', name: 'Sam' });
	expect(db.consent).toMatchObject([{ kind: 'a', given: true, text: 'a2', policy: db.about.policy, source: 'register' }]);
	expect(await page.evaluate(() => sessionStorage.getItem('tl-reg-draft'))).toBeNull();
	expect(await page.evaluate(() => JSON.parse(localStorage.pocketbase_auth).record.id)).toBe('u4');
	// das neue Konto hat A: kein Pflichtbildschirm „Deine Daten“
	await expect(page).not.toHaveURL(/einwilligung/);
});

test('F8 Login: Zeile „Mit Einladungscode registrieren“, Code abtippen, falscher und abgelaufener Code, E-Mail vergeben', async ({ page }) => {
	const db = await open(page, { emailTaken: 'Test@Example.at' });
	await page.goto('/');
	await expect(page.getByText('Noch kein Konto? Den Code bekommst du von jemandem, der Valo nutzt.')).toBeVisible(); // L-T58/L-T59 (B2)
	await page.getByRole('link', { name: 'Mit Einladungscode registrieren' }).click();
	await expect(page).toHaveURL(/\/registrieren$/);
	const code = page.getByLabel('Einladungscode');
	await page.getByRole('button', { name: 'Code prüfen' }).click();
	await expect(page.getByText('Der Code hat 8 Zeichen, z.\u00a0B. 7KQ4-M2XD.')).toBeVisible();
	expect(db.regCalls || 0).toBe(0);
	await code.fill('2345 6789');
	await page.getByRole('button', { name: 'Code prüfen' }).click();
	await expect(page.getByText('Code nicht gefunden oder schon verwendet.')).toBeVisible();
	await code.fill('abcd-2345');
	await page.getByRole('button', { name: 'Code prüfen' }).click();
	await expect(page.getByText('Der Code ist abgelaufen – frag nach einem neuen.')).toBeVisible();
	await code.fill('7kq4 m2xd');
	await page.getByRole('button', { name: 'Code prüfen' }).click();
	await expect(page.locator('main.reg')).toHaveAttribute('data-step', 'form');
	await page.getByLabel('E-Mail').fill('test@example.at');
	await page.locator('#rg-pw').fill('geheim-12345');
	await page.locator('label[data-consent=a]').click();
	await page.getByRole('button', { name: 'Konto anlegen' }).click();
	await expect(page.getByText('Mit dieser E-Mail gibt es schon ein Konto.')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Stattdessen anmelden' })).toBeVisible();
	expect(db.registered).toBeUndefined();
	// Code inzwischen verwendet (anderes Gerät) → zurück zu Schritt 1
	db.regCodes[0].used = true;
	await page.getByLabel('E-Mail').fill('neu@example.at');
	await page.getByRole('button', { name: 'Konto anlegen' }).click();
	await expect(page.locator('main.reg')).toHaveAttribute('data-step', 'code');
	await expect(page.getByText('Code nicht gefunden oder schon verwendet.')).toBeVisible();
});

test('F8 ohne Netz gesperrt; ohne Betreiberangaben nicht möglich', async ({ page, context }) => {
	const db = await open(page);
	await page.goto('/registrieren');
	await context.setOffline(true);
	await expect(page.getByText('Konto anlegen geht nur mit Netz.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Code prüfen' })).toBeDisabled();
	await context.setOffline(false);
	db.about = { ...db.about, operator_ok: false };
	await page.getByLabel('Einladungscode').fill('7KQ4-M2XD');
	await page.getByRole('button', { name: 'Code prüfen' }).click();
	await expect(page.getByText('Die Registrierung ist gerade nicht möglich. Frag die Person, die dich eingeladen hat.')).toBeVisible();
	await expect(page.locator('main.reg')).toHaveAttribute('data-step', 'code');
});

test('F8 D24: Wartendes eines anderen Kontos → Rückfrage vor dem Anlegen; „Abbrechen“ legt nichts an', async ({ page }) => {
	const db = await open(page);
	await page.goto('/');
	// Gerät gehört u1 mit einer wartenden Einheit
	await page.evaluate(() => {
		localStorage.setItem('tl-owner', 'u1');
		localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'w1', user: 'u1', session: { started: new Date().toISOString(), kind: 'kraft' }, sets: [], cardio: [] }]));
	});
	await page.goto('/registrieren#code=7KQ4-M2XD');
	await page.getByLabel('E-Mail').fill('sam@example.at');
	await page.locator('#rg-pw').fill('geheim-12345');
	await page.locator('label[data-consent=a]').click();
	await page.getByRole('button', { name: 'Konto anlegen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Wartende Daten verwerfen?' });
	await expect(sheet).toBeVisible();
	await sheet.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(sheet).toBeHidden();
	expect(db.registered).toBeUndefined();
	await page.getByRole('button', { name: 'Konto anlegen' }).click();
	await page.getByRole('dialog', { name: 'Wartende Daten verwerfen?' }).getByRole('button', { name: 'Wartende Daten verwerfen' }).click();
	await expect(page).toHaveURL(/\/willkommen/);
	expect(db.registered?.email).toBe('sam@example.at');
	expect(await page.evaluate(() => localStorage.getItem('tl-outbox'))).toBeNull();
	expect(await page.evaluate(() => localStorage.getItem('tl-owner'))).toBe('u4');
});

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`F8 Formular bei ${width} px ${scheme}: kein Querscrollen, Hauptaktion sichtbar`, async ({ page }) => {
			await page.setViewportSize({ width, height: 844 });
			await page.emulateMedia({ colorScheme: scheme });
			await open(page);
			await page.goto('/registrieren#code=7KQ4-M2XD');
			await expect(page.locator('main.reg')).toHaveAttribute('data-step', 'form');
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
			await expect(page.getByRole('button', { name: 'Konto anlegen' })).toBeInViewport();
			const h = await page.getByRole('button', { name: 'Konto anlegen' }).evaluate((b) => b.getBoundingClientRect().height);
			expect(h).toBeGreaterThanOrEqual(48);
		});
	}
}
