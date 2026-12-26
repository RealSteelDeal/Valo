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
	// L-Z02: Gewicht nur als Anzeige, eingetragen wird im Tab Körper
	await expect(page.getByLabel('Gewicht (kg)')).toHaveCount(0);
	await expect(page.locator('[data-weight-shown]')).toContainText('91\u00a0kg · eingetragen am 1.10.');
	await page.getByLabel('Körperfett (%)').fill('20');
	await expect.poll(() => db.user.body_log).toEqual([{ date: '2026-10-01', kg: 91 }, { date: today(), fat: 20 }]);
	await page.getByRole('button', { name: 'Neues Gewicht eintragen' }).click();
	await expect(page).toHaveURL(/\/koerper$/);
});

test('L-Z03: ein ungültiges Feld hält nur sich selbst zurück; Verlassen fragt mit „Korrigieren“', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 90, height_cm: 180 };
	await login(page);
	await openSetting(page, 'koerperprofil');
	await page.getByLabel('Größe (cm)').fill('181');
	await page.getByLabel('Geburtsjahr').fill('80');
	await expect.poll(() => db.user.profile.height_cm).toBe(181);
	expect(db.user.profile.birth_year).toBe(1985);
	// rot erst nach dem Verlassen des Felds; der Teaser zeigt den gespeicherten Stand
	await expect(page.locator('#koerperprofil small.perr')).toHaveCount(0);
	await page.getByLabel('Größe (cm)').focus();
	await expect(page.locator('#koerperprofil small.perr')).toHaveCount(1);
	await expect(page.locator('#koerperprofil > summary')).toContainText('Jahrgang 1985');
	await expect(page.locator('#koerperprofil > summary')).toContainText('Eingabe prüfen');
	await page.getByRole('link', { name: 'Start' }).click();
	const ask = page.getByRole('dialog', { name: 'Eingabe verwerfen?' });
	await expect(ask).toBeVisible();
	await expect(ask).toContainText('Geburtsjahr ist nicht gespeichert.');
	await ask.getByRole('button', { name: 'Korrigieren' }).click();
	await expect(page.getByRole('textbox', { name: 'Geburtsjahr' })).toBeFocused();
	await expect(page).toHaveURL(/\/einstellungen/);
	await page.getByRole('link', { name: 'Start' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Eingabe verwerfen' }).click();
	await expect(page).toHaveURL(/\/$/);
	expect(db.user.profile.birth_year).toBe(1985);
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
	await expect(page.locator('[data-weight-shown]')).toContainText('88,6');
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
	await page.getByRole('dialog', { name: 'Trotzdem abmelden?' }).getByRole('button', { name: 'Abmelden und Daten löschen' }).click();
	await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
	const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('tl-')).sort());
	expect(keys).toEqual(['tl-device-setup', 'tl-hr-device', 'tl-owner', 'tl-zone']); // Besitzer bleibt: spät zurückgeschriebene Daten gehören weiter dem alten Konto
});

test('Anmelden mit einem anderen Konto: lokale Daten des vorigen Kontos verschwinden (nach Rückfrage, F4)', async ({ page }) => {
	await mockApi(page);
	await page.goto('/');
	await page.evaluate(() => {
		localStorage.setItem('tl-owner', 'someone-else');
		localStorage.setItem('tl-body_log', JSON.stringify({ value: [{ date: '2026-01-01', kg: 120 }], dirty: true }));
		localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'fremd' }]));
	});
	await page.fill('input[type=email]', 'test@example.at');
	await page.fill('input[type=password]', 'x');
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	// Wartendes eines anderen Kontos, das es (unbekannt) noch geben kann: erst fragen (freunde.md 3.3)
	await page.getByRole('dialog', { name: 'Wartende Daten verwerfen?' }).getByRole('button', { name: 'Wartende Daten verwerfen' }).click();
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	await page.waitForLoadState('networkidle');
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
	await expect(sheet).toContainText('Änderungen an Profil, Gewicht, Notizen oder Soll');
	await expect(sheet).not.toContainText('gespeicherte Einheit');
	await sheet.getByRole('button', { name: 'Abbrechen' }).click();
	// Wieder online: Abmelden lädt erst hoch und fragt dann nicht mehr.
	offline = false;
	await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
	expect(db.user.body_log?.at(-1)?.kg).toBe(88.6);
	expect(db.user.profile.weight_kg).toBe(88.6);
});

test('Nach dem Abmelden zurückgeschriebene Daten sieht ein anderes Konto nicht', async ({ page }) => {
	const db = await mockApi(page);
	// u0 gibt es noch: kein Leeren beim Start (leaveIfGone), sondern beim Kontowechsel
	db.otherAccounts = ['u0'];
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
	await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toHaveCount(0);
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
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	await expect(page.getByRole('alert')).toHaveText('Keine Verbindung – Anmeldung gerade nicht möglich. Mit Netz noch einmal versuchen.');
	expect(await page.evaluate(() => localStorage.getItem('pocketbase_auth'))).toBeNull();

	reply = 'abgelehnt';
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	await expect(page.getByRole('alert')).toHaveText('Anmeldung fehlgeschlagen. E-Mail und Passwort prüfen.');

	reply = 'ok';
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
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
	await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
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
	await expect(puls).toContainText('Für den Ausdauer-Puls fehlt dein Geburtsjahr.');
	await puls.getByRole('button', { name: 'Geburtsjahr im Körperprofil eintragen' }).click();
	await expect(page.locator('#koerperprofil')).toHaveAttribute('open', '');
	await expect(page.getByRole('textbox', { name: 'Geburtsjahr' })).toBeFocused();
	await expect(page.getByLabel('Geburtsjahr')).toBeInViewport();
});

test('Review E2: Export ohne Netz nennt den Stand und lädt bei „online“ neu', async ({ page }) => {
	let offline = false;
	await mockApi(page, { offline: () => offline });
	await login(page);
	await page.goto('/einstellungen');
	offline = true;
	const daten = await openSetting(page, 'daten', { goto: false });
	await expect(daten.locator('[data-export-offline]')).toContainText(/^(Stand vom|Ohne Netz noch keine Einheiten geladen)/);
	offline = false;
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect(daten.locator('[data-export-offline]')).toHaveCount(0);
	// L-Z15: ohne Einheiten ein Satz statt „0 Einheiten“
	await expect(daten.locator('[data-export-empty]')).toHaveText('Noch keine Einheiten. Die CSV gibt es nach deiner ersten Einheit.');
});

// ——— Freunde-Paket F4 (Konzept freunde.md 3.3, 3.4, 3.8, 3.9): Konto in den Einstellungen ———
const second = (browser, baseURL) => browser.newContext({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT', baseURL });
const ACT = { client_id: 'a-wartet', started: '2026-12-05T08:00:00.000Z', duration_min: 30, type: 'gehen', intensity: 'mittel', km: 0, note: '' };
const tlKeys = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('tl-')).sort());
const idbNames = (page) => page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name).filter((n) => /^tl-/.test(n)).sort());
const putPhotoQueue = (page) => page.evaluate(() => new Promise((resolve, reject) => {
	const r = indexedDB.open('tl-photos', 1);
	r.onupgradeneeded = () => r.result.createObjectStore('queue', { keyPath: 'client_id' });
	r.onsuccess = () => { r.result.close(); resolve(); };
	r.onerror = () => reject(r.error);
}));
async function loginWith(page, password) {
	await page.goto('/');
	await page.fill('input[type=email]', 'test@example.at');
	await page.fill('input[type=password]', password);
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
}

test('F4 Passwort ändern: Fehler erst nach dem Versuch, dieses Gerät bleibt angemeldet, ein anderes meldet sich ab und behält Wartendes', async ({ page, browser, baseURL }) => {
	const db = await mockApi(page);
	await login(page);
	const ctx = await second(browser, baseURL);
	const other = await ctx.newPage();
	await mockApi(other, { db, failWrites: () => true });
	await login(other);
	await other.evaluate((a) => localStorage.setItem('tl-activity-outbox', JSON.stringify([a])), ACT);

	const acc = await openSetting(page, 'anmeldung');
	await expect(acc).toContainText('test@example.at');
	await acc.getByRole('button', { name: 'Passwort ändern' }).click();
	const sheet = page.getByRole('dialog', { name: 'Passwort ändern' });
	await expect(sheet.locator('[aria-invalid="true"]')).toHaveCount(0);
	await expect(sheet.getByLabel('Aktuelles Passwort')).not.toBeFocused();
	await sheet.getByRole('button', { name: 'Passwort ändern' }).click();
	await expect(sheet).toContainText('Bitte das aktuelle Passwort eingeben.');
	await expect(sheet).toContainText('Mindestens 10 Zeichen.');
	await sheet.getByLabel('Aktuelles Passwort').fill('falsch');
	await sheet.getByLabel('Neues Passwort').fill('kurz');
	await sheet.getByRole('button', { name: 'Passwort ändern' }).click();
	await expect(sheet.getByLabel('Neues Passwort')).toHaveAttribute('aria-invalid', 'true');
	await sheet.getByLabel('Neues Passwort').fill('ganz-neues-passwort');
	await sheet.getByRole('button', { name: 'Passwort ändern' }).click();
	await expect(sheet).toContainText('Das Passwort stimmt nicht.');
	expect(db.passwordChanges ?? 0).toBe(0);
	await sheet.getByLabel('Aktuelles Passwort').fill('x');
	await sheet.getByRole('button', { name: 'Passwort ändern' }).click();
	await expect(sheet).toBeHidden();
	await expect(acc.getByRole('status')).toContainText('Passwort geändert. Andere Geräte werden abgemeldet.');
	expect(db.password).toBe('ganz-neues-passwort');
	// dieses Gerät bleibt angemeldet (auch nach dem Neuladen)
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toHaveCount(0);

	// anderes Gerät: abgemeldet, ohne „Konto gelöscht“, Wartendes bleibt für den Upload nach der Anmeldung
	await other.reload();
	await expect(other.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
	await expect(other.getByText('Konto gelöscht')).toHaveCount(0);
	expect(await other.evaluate(() => localStorage.getItem('tl-activity-outbox'))).toContain('a-wartet');
	await loginWith(other, 'ganz-neues-passwort');
	await expect(other.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	await expect(other.getByRole('dialog')).toHaveCount(0); // gleiches Konto: keine Rückfrage
	expect(await other.evaluate(() => localStorage.getItem('tl-activity-outbox'))).toContain('a-wartet');
	await ctx.close();
});

test('F4 Konto löschen: zweimal fragen, Passwort, Gerät leer (tl-vault, tl-photos); ein anderes Gerät leert sich beim nächsten Öffnen', async ({ page, browser, baseURL }) => {
	const db = await mockApi(page);
	await login(page);
	const ctx = await second(browser, baseURL);
	const other = await ctx.newPage();
	await mockApi(other, { db, failWrites: () => true });
	await login(other);
	await other.evaluate((a) => localStorage.setItem('tl-activity-outbox', JSON.stringify([a])), ACT);
	await page.evaluate(() => localStorage.setItem('tl-hr-device', JSON.stringify({ id: 'gurt' }))); // Gerätedaten bleiben

	const acc = await openSetting(page, 'konto-loeschen');
	await putVaultKey(page, 'u1');
	await putPhotoQueue(page);
	expect(await idbNames(page)).toEqual(['tl-photos', 'tl-vault']);
	await acc.getByRole('button', { name: 'Konto löschen' }).click();
	const ask = page.getByRole('dialog', { name: 'Konto löschen?' });
	await expect(ask).toContainText('Gelöscht werden:');
	await expect(ask.locator('ul.lines')).toContainText('Einstellungen und Einwilligungen am Konto');
	await expect(ask.locator('ul.lines')).toContainText('Routinen');
	await expect(ask.locator('[data-backups]')).toHaveText('Wie lange Sicherungen gelöschte Daten noch enthalten, steht in der Datenschutzerklärung.'); // ohne TL_HOST_BACKUP_DAYS (A25, K11)
	await expect(ask.getByRole('button', { name: 'Weiter' })).not.toBeFocused();
	await ask.getByRole('button', { name: 'Weiter' }).click();
	const confirm = page.getByRole('dialog', { name: 'Wirklich löschen?' });
	await expect(confirm.getByRole('button', { name: 'Abbrechen' })).toBeFocused(); // nie „Löschen“, kein Passwort-Autofokus
	await expect(confirm.locator('[aria-invalid="true"]')).toHaveCount(0);
	await confirm.getByRole('button', { name: 'Endgültig löschen' }).click();
	await expect(confirm).toContainText('Bitte dein Passwort eingeben.');
	await confirm.getByLabel('Passwort zur Bestätigung').fill('falsch');
	await confirm.getByRole('button', { name: 'Endgültig löschen' }).click();
	await expect(confirm).toContainText('Das Passwort stimmt nicht.');
	expect(db.deleted).toBeFalsy();
	await confirm.getByLabel('Passwort zur Bestätigung').fill('x');
	await confirm.getByRole('button', { name: 'Endgültig löschen' }).click();

	await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
	await expect(page.locator('.gone')).toContainText('Dein Konto ist gelöscht.');
	expect(db.deleted).toBe(true);
	expect(await tlKeys(page)).toEqual(['tl-device-setup', 'tl-hr-device', 'tl-owner', 'tl-zone']); // Besitzer bleibt wie beim Abmelden (spät Zurückgeschriebenes)
	await expect.poll(() => idbNames(page)).toEqual([]);
	expect(await page.evaluate(() => localStorage.getItem('pocketbase_auth'))).toBeNull();
	await expect(page).toHaveURL(/\/$/); // Hinweis nur einmal: der Parameter ist weg

	// anderes Gerät: 401 beim Auffrischen, das Konto gibt es nicht mehr → Daten ohne Rückfrage weg
	await other.reload();
	await expect(other.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
	await expect(other.locator('.gone')).toContainText('Dieses Konto wurde gelöscht.');
	// spät Zurückgeschriebenes der vorigen Seite räumt die Hinweis-Seite selbst weg, ohne noch einmal neu zu laden
	await expect.poll(() => other.evaluate(() => localStorage.getItem('tl-activity-outbox'))).toBeNull();
	expect(db.existsCalls).toContain('u1');
	// Anmelden mit dem gelöschten Konto geht nicht mehr
	await loginWith(other, 'x');
	await expect(other.getByRole('alert')).toHaveText('Anmeldung fehlgeschlagen. E-Mail und Passwort prüfen.');
	await ctx.close();
});

test('F4 Review: Konto anderswo gelöscht, Seite offen → Wechsel in die Einstellungen leert das Gerät; Reste ohne Anmeldung beim nächsten Start', async ({ page }) => {
	const db = await mockApi(page, { failWrites: () => true });
	await login(page);
	await page.evaluate((a) => localStorage.setItem('tl-activity-outbox', JSON.stringify([a])), ACT);
	db.deleted = true; // auf einem anderen Gerät gelöscht; diese Seite bleibt offen (kein Neuladen)
	await page.getByRole('link', { name: 'Einstellungen' }).click();
	await expect(page.locator('.gone')).toContainText('Dieses Konto wurde gelöscht.');
	expect(await page.evaluate(() => localStorage.getItem('tl-activity-outbox'))).toBeNull();
	expect(await page.evaluate(() => localStorage.getItem('pocketbase_auth'))).toBeNull();

	// Abgemeldet, aber Kontodaten liegen noch (z. B. ein älterer App-Stand, bei dem das SDK die Anmeldung selbst geleert
	// hat): Der nächste Start mit Netz fragt nach dem Konto und entfernt sie.
	await page.evaluate((a) => {
		localStorage.setItem('tl-owner', 'u1');
		localStorage.setItem('tl-activity-outbox', JSON.stringify([a]));
		localStorage.setItem('tl-stats', '{}');
	}, ACT);
	await page.goto('/');
	await expect(page.locator('.gone')).toContainText('Dieses Konto wurde gelöscht.');
	expect(await tlKeys(page)).toEqual(['tl-device-setup', 'tl-owner']);
});

test('F4 Konto löschen und Passwort ändern ohne Netz: gesperrt mit „Braucht Netz“, „Erst exportieren“ führt zum Export', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await openSetting(page, 'konto-loeschen');
	await page.getByRole('button', { name: 'Konto löschen' }).click();
	const ask = page.getByRole('dialog', { name: 'Konto löschen?' });
	await ask.getByRole('button', { name: 'Erst exportieren' }).click();
	await expect(ask).toBeHidden();
	await expect(page.locator('details#daten')).toHaveAttribute('open', '');
	await expect(page.locator('[data-json-export]')).toBeInViewport();

	await page.context().setOffline(true);
	await expect(page.locator('details#konto-loeschen')).toContainText('Braucht Netz');
	await expect(page.locator('details#konto-loeschen').getByRole('button', { name: 'Konto löschen' })).toBeDisabled();
	await openSetting(page, 'anmeldung', { goto: false });
	await expect(page.locator('details#anmeldung').getByRole('button', { name: 'Passwort ändern' })).toBeDisabled();
	await expect(page.locator('[data-json-export]').getByRole('button', { name: 'Daten exportieren' })).toBeDisabled();
	await page.context().setOffline(false);
	await expect(page.locator('details#konto-loeschen').getByRole('button', { name: 'Konto löschen' })).toBeEnabled();
});

test('F4 Datenexport: Fortschritt, Datei mit allen Kategorien und Wartendem, ohne Zugangsdaten; Limit als deutscher Text', async ({ page }) => {
	const db = await mockApi(page, { failWrites: () => true });
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 90 };
	db.sessions.push({ id: 's1', user: 'u1', kind: 'kraft', started: '2026-12-01T16:00:00.000Z', duration_min: 60, title: 'Krafttag' });
	db.set_logs.push({ id: 'l1', session: 's1', exercise: 'ex_bp', set_no: 1, kg: 40, reps: 12 });
	db.cardio_logs.push({ id: 'c1', session: 's1', phase: 'ausdauer', role: 'main', minutes: 20 });
	await login(page);
	await page.evaluate((a) => localStorage.setItem('tl-activity-outbox', JSON.stringify([a])), ACT);
	const daten = await openSetting(page, 'daten');
	const box = daten.locator('[data-json-export]');
	await box.getByRole('button', { name: 'Daten exportieren' }).click();
	await expect(box).toContainText('Export fertig');
	await expect(box).toContainText(/valo-export-\d{4}-\d{2}-\d{2}\.json · \d+ (B|kB)/);
	await expect(box).toContainText('noch nicht hochgeladen');
	const [download] = await Promise.all([page.waitForEvent('download'), box.getByRole('button', { name: 'Herunterladen' }).click()]);
	expect(download.suggestedFilename()).toMatch(/^valo-export-\d{4}-\d{2}-\d{2}\.json$/);
	const file = JSON.parse(await (await import('node:fs/promises')).readFile(await download.path(), 'utf8'));
	expect(file.format).toBe('trainingslog-export');
	expect(file.account.id).toBe('u1');
	expect(file.account.profile.weight_kg).toBe(90);
	expect(JSON.stringify(file)).not.toMatch(/"password"|tokenKey/);
	expect(file.sessions.map((s) => s.id)).toEqual(['s1']);
	expect(file.sessions[0].cardio_logs).toHaveLength(1);
	expect(file.activities).toEqual([expect.objectContaining({ client_id: 'a-wartet', pending: true })]);
	for (const k of ['templates', 'exercises', 'consent_log', 'body_photos', 'hr_imports']) expect(file).toHaveProperty(k);

	db.exportLimit = true;
	await page.reload();
	const box2 = (await openSetting(page, 'daten', { goto: false })).locator('[data-json-export]');
	await box2.getByRole('button', { name: 'Daten exportieren' }).click();
	await expect(box2.getByRole('alert')).toHaveText('Höchstens 3 Exporte je Stunde – in einer Stunde noch einmal versuchen.');
	await expect(box2.getByRole('button', { name: 'Erneut versuchen' })).toBeVisible();
	db.exportLimit = false;
	db.exportCut = true;
	await box2.getByRole('button', { name: 'Erneut versuchen' }).click();
	await expect(box2.getByRole('alert')).toHaveText('Der Export kam nicht vollständig an. Noch einmal versuchen.');
});

test('F4 Kontowechsel: Rückfrage, solange Daten eines anderen Kontos warten; „online“ lädt nichts beim neuen Konto hoch', async ({ page }) => {
	const db = await mockApi(page);
	db.otherAccounts = ['u0'];
	await page.goto('/');
	await page.evaluate((a) => {
		localStorage.setItem('tl-owner', 'u0');
		localStorage.setItem('tl-activity-outbox', JSON.stringify([a]));
	}, ACT);
	await page.fill('input[type=email]', 'test@example.at');
	await page.fill('input[type=password]', 'x');
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	const sheet = page.getByRole('dialog', { name: 'Wartende Daten verwerfen?' });
	await expect(sheet).toBeVisible();
	await expect(sheet.getByRole('button', { name: 'Wartende Daten verwerfen' })).not.toBeFocused();
	// Während die Rückfrage offen ist, darf nichts unter dem neuen Konto hochgeladen werden (D24)
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await page.waitForTimeout(500);
	expect(db.activities).toEqual([]);
	expect(await page.evaluate(() => localStorage.getItem('pocketbase_auth'))).toBeNull();
	await sheet.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(sheet).toBeHidden();
	await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
	expect(await page.evaluate(() => localStorage.getItem('tl-activity-outbox'))).toContain('a-wartet');
	expect(await page.evaluate(() => localStorage.getItem('tl-owner'))).toBe('u0');
	expect(db.activities).toEqual([]);

	// Das vorige Konto gibt es nicht mehr: verwerfen ohne Rückfrage
	db.otherAccounts = [];
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	expect(await page.evaluate(() => localStorage.getItem('tl-activity-outbox'))).toBeNull();
	expect(await page.evaluate(() => localStorage.getItem('tl-owner'))).toBe('u1');
	expect(db.activities).toEqual([]);
});

test('F4 iPhone-App: Konto anderswo gelöscht → beim nächsten Öffnen keine geplanten Mitteilungen mehr, Gerät leer', async ({ page }) => {
	// Geplante lokale Mitteilungen liegen beim System und überdauern das Neuladen (hier in sessionStorage nachgebaut)
	await page.addInitScript(() => {
		window.Capacitor = { isNativePlatform: () => true };
		const load = () => new Map(JSON.parse(sessionStorage.getItem('fake-pending') || '[]'));
		const save = (m) => sessionStorage.setItem('fake-pending', JSON.stringify([...m]));
		window.__tlLocalNotify = {
			requestPermissions: async () => ({ display: 'granted' }),
			checkPermissions: async () => ({ display: 'granted' }),
			schedule: async ({ notifications }) => { const m = load(); for (const n of notifications) m.set(n.id, { ref: n.extra?.ref }); save(m); },
			cancel: async ({ notifications }) => { const m = load(); for (const n of notifications) m.delete(n.id); save(m); },
			getPending: async () => ({ notifications: [...load().keys()].map((id) => ({ id })) }),
			addListener: async () => ({ remove() {} })
		};
	});
	const db = await mockApi(page);
	await login(page);
	await page.evaluate((a) => {
		sessionStorage.setItem('fake-pending', JSON.stringify([[4711, { ref: 'reminder|x' }]]));
		localStorage.setItem('tl-activity-outbox', JSON.stringify([a]));
		localStorage.setItem('tl-body_log', JSON.stringify({ value: [{ date: '2026-12-01', kg: 80 }], dirty: true }));
	}, ACT);
	db.deleted = true; // auf einem anderen Gerät gelöscht
	await page.reload();
	await expect(page.locator('.gone')).toContainText('Dieses Konto wurde gelöscht.');
	expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('fake-pending') || '[]'))).toEqual([]);
	// Kontodaten weg; der Mock beantwortet Listen auch für das gelöschte Konto (der Server sagt 401), spät
	// geschriebene Caches gehören dem Besitzer, und die nächste Anmeldung löscht sie.
	const st = await page.evaluate(() => ({ outbox: localStorage.getItem('tl-activity-outbox'), body: localStorage.getItem('tl-body_log'), auth: localStorage.getItem('pocketbase_auth'), owner: localStorage.getItem('tl-owner') }));
	expect(st).toEqual({ outbox: null, body: null, auth: null, owner: 'u1' });
});

// Korrektur A12: Kontowechsel in einem anderen Tab lädt diesen Tab neu, statt mit Daten des vorigen Kontos weiterzuarbeiten.
test('Kontowechsel in einem anderen Tab: dieser Tab lädt neu, ein aufgefrischtes Token desselben Kontos nicht', async ({ page, context }) => {
	const db = await mockApi(page);
	await login(page);
	const mark = () => page.evaluate(() => (window.__a12 = 1));
	const marked = () => page.evaluate(() => window.__a12 === 1);
	await mark();
	const other = await context.newPage();
	await mockApi(other, { db });
	await other.goto('/datenschutz');
	await mark();
	// Gleiches Konto, neues Token: kein Neuladen
	await other.evaluate(() => {
		const a = JSON.parse(localStorage.getItem('pocketbase_auth'));
		localStorage.setItem('pocketbase_auth', JSON.stringify({ ...a, token: `${a.token}x` }));
	});
	await page.waitForTimeout(300);
	expect(await marked()).toBe(true);
	// Anderes Konto: Neuladen
	await other.evaluate(() => {
		const a = JSON.parse(localStorage.getItem('pocketbase_auth'));
		localStorage.setItem('pocketbase_auth', JSON.stringify({ ...a, record: { ...a.record, id: 'u9' } }));
	});
	await expect.poll(() => marked().catch(() => false)).toBe(false);
	await other.close();
});

// L-G03: Zurück in die App mit abgelaufener Anmeldung: Start mit Anmeldung und dem Hinweis auf wartende Einheiten;
// nach dem Anmelden ist die Outbox leer. Gültige Anmeldung: auffrischen und ohne Hinweis hochladen.
const waiting = (start) => {
	localStorage.setItem('tl-outbox', JSON.stringify([{
		client_id: 'wartet-auth', tplKey: 'gk',
		session: { kind: 'kraft', phase: '', started: new Date(start).toISOString(), ended: new Date(start + 3600000).toISOString(), duration_min: 60, volume_kg: 0, shoulder: 0, rpe: 0, note: '', prep_done: [], hr_avg: 0, hr_max: 0 },
		sets: [], cardio: [], sessionId: null, doneSets: 0, doneCardio: 0, error: ''
	}]));
};
const outboxLen = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox') || '[]').length);
const comeBack = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

test('L-G03: abgelaufene Anmeldung meldet wartende Einheiten, nach dem Anmelden lädt die App hoch', async ({ page }) => {
	let fail = true;
	const db = await mockApi(page, { failWrites: () => fail });
	await login(page);
	await page.evaluate(waiting, Date.now() - 3 * 3600000);
	await page.goto('/verlauf');
	await expect(page.locator('main h1')).toBeVisible();
	await page.waitForLoadState('networkidle');
	db.tokenVersion = 1; // Anmeldung gilt am Server nicht mehr
	fail = false;
	await comeBack(page);
	await expect(page).toHaveURL(/\/$/);
	await expect(page.locator('.expired')).toContainText('Anmeldung abgelaufen · 1 Einheit wartet');
	await expect(page.locator('.expired')).toContainText('Neu anmelden, dann lädt die App sie hoch.');
	expect(await outboxLen(page)).toBe(1);
	await page.fill('input[type=email]', 'test@example.at');
	await page.fill('input[type=password]', 'x');
	await page.click('button:text-is("Anmelden")');
	await expect.poll(() => outboxLen(page)).toBe(0);
	expect(db.sessions.some((s) => s.client_id === 'wartet-auth')).toBe(true);
});

test('L-G03: gültige Anmeldung – zurück in der App frischt sie auf und lädt ohne Hinweis hoch', async ({ page }) => {
	let fail = true;
	const db = await mockApi(page, { failWrites: () => fail });
	await login(page);
	await page.evaluate(waiting, Date.now() - 3 * 3600000);
	await page.goto('/verlauf');
	await expect(page.locator('main h1')).toBeVisible();
	await page.waitForLoadState('networkidle');
	fail = false;
	const refreshed = page.waitForRequest(/auth-refresh/);
	await comeBack(page);
	await refreshed;
	await expect.poll(() => outboxLen(page)).toBe(0);
	await expect(page).toHaveURL(/\/verlauf/);
	expect(db.sessions.some((s) => s.client_id === 'wartet-auth')).toBe(true);
});
