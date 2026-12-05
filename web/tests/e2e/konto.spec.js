import { test, expect, devices } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';
import { openSetting } from '../helpers/settings.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' });

test('Profil: Ruhepuls ändern lässt den Gewichtsverlauf in Ruhe, eine neue Gewichtsangabe landet darin', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 90 };
	db.user.body_log = [{ date: '2026-10-01', kg: 91 }];
	await login(page);
	// Seit E2: Ruhepuls im Akkordeon „Puls & Verbindungen“, Gewicht im Akkordeon „Körperprofil“
	await openSetting(page, 'puls');
	await page.getByLabel('Ruhepuls (/min)').fill('55');
	await expect.poll(() => db.user.profile.hr_rest).toBe(55);
	await expect(page.locator('#puls p.save', { hasText: /^Gespeichert$/ })).toBeVisible();
	expect(db.patches.some((p) => 'body_log' in p)).toBe(false);
	await openSetting(page, 'koerperprofil', { goto: false });
	await page.getByLabel('Gewicht (kg)').fill('89');
	await expect.poll(() => db.user.body_log).toEqual([{ date: '2026-10-01', kg: 91 }, { date: today(), kg: 89 }]);
});

test('Gewicht offline eingetragen: Profil rechnet sofort damit, Upload sobald wieder online', async ({ page }) => {
	let offline = false;
	const db = await mockApi(page, { offline: () => offline });
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 90 };
	await login(page);
	await page.goto('/');
	offline = true;
	await page.getByLabel('Gewicht heute in kg').fill('88,6');
	await page.getByRole('button', { name: 'Eintragen' }).click();
	await page.getByRole('link', { name: 'Einstellungen' }).click();
	await expect(page.locator('#koerperprofil > summary')).toContainText('88,6 kg');
	await expect(page.getByLabel('Gewicht (kg)')).toHaveValue('88.6');
	expect(db.user.profile.weight_kg).toBe(90);
	offline = false;
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect.poll(() => db.user.profile.weight_kg).toBe(88.6);
	await expect.poll(() => db.user.body_log?.at(-1)?.kg).toBe(88.6);
});

test('Abmelden mit nicht hochgeladener Einheit fragt nach und löscht dann die Daten des Kontos', async ({ page }) => {
	let offline = false;
	await mockApi(page, { offline: () => offline });
	await login(page);
	await page.evaluate(() => {
		localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'c1', tplKey: 'gk', session: { started: new Date().toISOString(), kind: 'kraft', duration_min: 60 }, sets: [], cardio: [], doneSets: 0, doneCardio: 0 }]));
		localStorage.setItem('tl-hr-device', JSON.stringify({ id: 'h10', name: 'Polar H10' }));
	});
	offline = true;
	await page.goto('/einstellungen');
	await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
	const sheet = page.getByRole('dialog', { name: 'Trotzdem abmelden?' });
	await expect(sheet).toContainText('eine gespeicherte Einheit');
	await expect(sheet).not.toContainText('Änderungen an Profil');
	await sheet.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(sheet).toBeHidden();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox')).length)).toBe(1);

	await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
	await page.getByRole('dialog', { name: 'Trotzdem abmelden?' }).getByRole('button', { name: 'Abmelden und löschen' }).click();
	await expect(page.getByRole('button', { name: 'Anmelden' })).toBeVisible();
	const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('tl-')).sort());
	expect(keys).toEqual(['tl-hr-device', 'tl-owner']); // Besitzer bleibt: spät zurückgeschriebene Daten gehören weiter dem alten Konto
});

test('Anmelden mit einem anderen Konto: lokale Daten des vorigen Kontos verschwinden', async ({ page }) => {
	await mockApi(page);
	await page.goto('/');
	await page.evaluate(() => {
		localStorage.setItem('tl-owner', 'someone-else');
		localStorage.setItem('tl-body_log', JSON.stringify({ value: [{ date: '2026-01-01', kg: 120 }], dirty: true }));
		localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'fremd' }]));
	});
	await login(page);
	const st = await page.evaluate(() => ({ owner: localStorage.getItem('tl-owner'), outbox: localStorage.getItem('tl-outbox'), body: localStorage.getItem('tl-body_log') }));
	expect(st.owner).toBe('u1');
	expect(st.outbox === null || st.outbox === '[]').toBe(true);
	expect(st.body ?? '').not.toContain('120');
});

test('Abmelden mit offline geänderten Daten fragt nach, statt sie still zu löschen', async ({ page }) => {
	let offline = false;
	const db = await mockApi(page, { offline: () => offline });
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 90 };
	await login(page);
	await page.goto('/');
	offline = true;
	await page.getByLabel('Gewicht heute in kg').fill('88,6');
	await page.getByRole('button', { name: 'Eintragen' }).click();
	await page.getByRole('link', { name: 'Einstellungen' }).click();
	await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
	const sheet = page.getByRole('dialog', { name: 'Trotzdem abmelden?' });
	await expect(sheet).toContainText('Änderungen an Profil, Gewicht, Notizen oder Wochen-Soll');
	await expect(sheet).not.toContainText('gespeicherte Einheit');
	await sheet.getByRole('button', { name: 'Abbrechen' }).click();
	// Wieder online: Abmelden lädt erst hoch und fragt dann nicht mehr.
	offline = false;
	await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Anmelden' })).toBeVisible();
	expect(db.user.body_log?.at(-1)?.kg).toBe(88.6);
	expect(db.user.profile.weight_kg).toBe(88.6);
});

test('Nach dem Abmelden zurückgeschriebene Daten sieht ein anderes Konto nicht', async ({ page }) => {
	await mockApi(page);
	await page.goto('/');
	await page.evaluate(() => {
		localStorage.setItem('tl-owner', 'u0'); // so hinterlässt das Abmelden von u0 das Gerät
		localStorage.setItem('tl-ex_notes', JSON.stringify({ value: { bp: 'fremde Notiz' }, dirty: false }));
	});
	await login(page);
	expect(await page.evaluate(() => localStorage.getItem('tl-ex_notes') ?? '')).not.toContain('fremde Notiz');
});

test('Anmelde-Auffrischung ohne lesbare Antwort meldet nicht ab (auch nicht in der nächsten Seite)', async ({ page }) => {
	await mockApi(page);
	await login(page);
	// 200 ohne Körper – wie eine Antwort, deren Körper beim Verlassen der Seite nicht mehr gelesen wird.
	let refreshes = 0;
	await page.route(/\/api\/collections\/users\/auth-refresh/, (route) => { refreshes++; return route.fulfill({ status: 200, contentType: 'application/json', body: '' }); });
	await page.goto('/einstellungen');
	await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible();
	await expect.poll(() => refreshes).toBeGreaterThanOrEqual(1);
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	await expect.poll(() => refreshes).toBeGreaterThanOrEqual(2);
	await expect(page.getByRole('button', { name: 'Anmelden' })).toHaveCount(0);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pocketbase_auth') || '{}').token)).toMatch(/\./);
});

test('Anmeldung ohne lesbare Antwort: Hinweis auf die Verbindung, nicht auf E-Mail und Passwort', async ({ page }) => {
	await mockApi(page);
	let reply = 'leer';
	await page.route(/\/api\/collections\/users\/auth-with-password/, (route) => {
		if (reply === 'leer') return route.fulfill({ status: 200, contentType: 'application/json', body: '' });
		if (reply === 'abgelehnt') return route.fulfill({ status: 400, json: { status: 400, message: 'Failed to authenticate.', data: {} } });
		return route.fallback();
	});
	await page.goto('/');
	await page.fill('input[type=email]', 'test@example.at');
	await page.fill('input[type=password]', 'x');
	await page.getByRole('button', { name: 'Anmelden' }).click();
	await expect(page.getByRole('alert')).toHaveText('Keine Verbindung – Anmeldung gerade nicht möglich. Mit Netz nochmal versuchen.');
	expect(await page.evaluate(() => localStorage.getItem('pocketbase_auth'))).toBeNull();

	reply = 'abgelehnt';
	await page.getByRole('button', { name: 'Anmelden' }).click();
	await expect(page.getByRole('alert')).toHaveText('Anmeldung fehlgeschlagen. E-Mail und Passwort prüfen.');

	reply = 'ok';
	await page.getByRole('button', { name: 'Anmelden' }).click();
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
});

// Ende-zu-Ende-Verschlüsselung F-E3 (Konzept freunde-e2e.md 5.5, 7.10): Der Schlüssel in IndexedDB `tl-vault` gehört
// dem Konto. Hier legt ihn der Test von Hand ab (Einrichten und Entsperren kommen mit F-E4).
const vaultDbs = (page) => page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name).filter((n) => n === 'tl-vault'));
const putVaultKey = (page, uid) => page.evaluate(async (uid) => {
	const db = await new Promise((resolve, reject) => {
		const r = indexedDB.open('tl-vault', 1);
		r.onupgradeneeded = () => r.result.createObjectStore('keys');
		r.onsuccess = () => resolve(r.result);
		r.onerror = () => reject(r.error);
	});
	const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
	await new Promise((resolve, reject) => {
		const t = db.transaction('keys', 'readwrite');
		t.objectStore('keys').put({ kid: '0123456789abcdef', key }, uid);
		t.oncomplete = resolve;
		t.onerror = () => reject(t.error);
	});
	db.close();
}, uid);

test('Abmelden löscht den Schlüssel der Verschlüsselung (tl-vault)', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen');
	await putVaultKey(page, 'u1');
	expect(await vaultDbs(page)).toEqual(['tl-vault']);
	await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Anmelden' })).toBeVisible();
	expect(await vaultDbs(page)).toEqual([]);
});

test('Kontowechsel löscht den Schlüssel des vorigen Kontos (tl-vault)', async ({ page }) => {
	await mockApi(page);
	await page.goto('/');
	await page.evaluate(() => localStorage.setItem('tl-owner', 'u0'));
	await putVaultKey(page, 'u0');
	expect(await vaultDbs(page)).toEqual(['tl-vault']);
	await login(page);
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	await expect.poll(() => vaultDbs(page)).toEqual([]);
	expect(await page.evaluate(() => localStorage.getItem('tl-owner'))).toBe('u1');
});

test('Review E2: Hinweis unter Puls führt zum Geburtsjahr im Körperprofil', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = {};
	await login(page);
	const puls = await openSetting(page, 'puls');
	await expect(puls).toContainText('Geburtsjahr (oder HFmax) eintragen');
	await puls.getByRole('button', { name: 'Geburtsjahr im Körperprofil eintragen' }).click();
	await expect(page.locator('#koerperprofil')).toHaveAttribute('open', '');
	await expect(page.getByLabel('Geburtsjahr')).toBeFocused();
	await expect(page.getByLabel('Geburtsjahr')).toBeInViewport();
});

test('Review E2: Export ohne Netz nennt den Stand und lädt bei „online“ neu', async ({ page }) => {
	let offline = false;
	await mockApi(page, { offline: () => offline });
	await login(page);
	await page.goto('/einstellungen');
	offline = true;
	const daten = await openSetting(page, 'daten', { goto: false });
	await expect(daten.locator('[data-export-offline]')).toContainText(/^Offline · (Stand vom|ohne Netz noch keine Einheiten geladen)/);
	offline = false;
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect(daten.locator('[data-export-offline]')).toHaveCount(0);
	await expect(daten).toContainText(/\d+\sEinheit/);
});
