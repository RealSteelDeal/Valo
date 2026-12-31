import { test, expect, devices } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetNewAccount, startRoutine, goToStep, cardMenu } from '../helpers/mock-api.js';
import { openSetting, settingRow } from '../helpers/settings.js';

// Freunde F-E5 (7.7): Passphrase ändern, neuer Code, nach dem Entsperren mit dem Code neue Passphrase, Schlüssel neu
// erzeugen samt Foto, Zurücksetzen mit zwei Fragen und Login-Passwort samt Foto; Seite entsperrt 390/360 hell/dunkel.
// Freunde F-E4 (Konzept freunde-e2e.md 7.2, 7.3, 7.8, 7.10): Seite /einstellungen/sicherheit gegen die Mock-API mit dem
// Vault-Hook (neue Konten und e2e_on: kein Klartext in den geheimen Feldern). Einrichten mit Passphrase und Code (Fehler
// erst nach dem Versuch, Block abtippen), danach nur `crypt`, `e2e_on` und `enc_*` am Server; zweites Gerät gesperrt,
// Entsperren mit falscher Passphrase und mit dem Code; ohne Netz gesperrt; 390/360 px hell und dunkel.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, locale: 'de-AT' });

const VEC = JSON.parse(readFileSync(new URL('../fixtures/vault-vectors.json', import.meta.url), 'utf8'));
const VAULT = readFileSync(new URL('../../src/lib/vault.js', import.meta.url), 'utf8');
const PV = JSON.parse(readFileSync(new URL('../fixtures/photo-vectors.json', import.meta.url), 'utf8'));
const NEW_AT = '2026-12-05 09:00:00.000Z';
const LEGACY_AT = '2025-11-27 09:00:00.000Z';
const PASS = 'Blaue Scheibe am Abend 17';
const SECRET = ['coach', 'profile', 'body_log', 'body_more', 'ex_notes', 'tips'];
const blobOf = (field) => VEC.fields.find((f) => f.field === field).blob;
const SHOTS = process.env.TL_SHOTS || '';

async function setup(page, user = {}) {
	const p = presetRoutines();
	// eigene Routinen des Kontos (sonst führte Start ein neues Konto ins Onboarding, Einfach E7)
	const templates = p.templates.map((t) => ({ ...t, user: VEC.uid }));
	const db = await mockApi(page, { preset: { ...p, templates, consent: presetNewAccount().consent, user: { ...presetNewAccount().user, notify: p.user?.notify, id: VEC.uid, created: NEW_AT, ...user } } });
	await page.route('**/__vault/vault.js', (r) => r.fulfill({ contentType: 'text/javascript', body: VAULT }));
	await login(page);
	return db;
}
const plainIn = (patch) => SECRET.filter((f) => patch[f] != null && patch[f] !== '' && !(typeof patch[f] === 'object' && !Object.keys(patch[f]).length));
const row = (page) => page.locator('#verschluesselung');
const shot = async (page, name) => { if (SHOTS) await page.waitForTimeout(600); if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); };

test('Neues Konto: Angaben bleiben auf dem Gerät, Einrichten mit Passphrase und Code, danach nur verschlüsselt am Server', async ({ page }) => {
	const db = await setup(page);
	await page.getByLabel('Gewicht heute in kg').fill('88,6');
	await page.getByRole('button', { name: 'Eintragen' }).click();
	await expect(page.getByRole('link', { name: /Heute 88,6\skg/ })).toBeVisible();
	await page.waitForTimeout(400);
	expect(db.patches.flatMap(plainIn)).toEqual([]);
	expect(db.vaultRejects || 0).toBe(0);

	// Abmelden fragt nach und bietet das Einrichten an (7.10)
	await page.goto('/einstellungen');
	await expect(settingRow(page, 'konto')).toContainText('Verschlüsselung einrichten');
	await openSetting(page, 'konto', { goto: false });
	await expect(row(page)).toContainText('Einrichten');
	await expect(page.locator('[data-vault-note]')).toHaveText('Angaben zu Körper und Gesundheit sind nur auf diesem Gerät.');
	await expect(row(page)).toHaveAttribute('data-icon', 'shield-exclamation-point'); // Korrektur B2, B41
	await page.goto('/einstellungen');
	await page.getByRole('button', { name: 'Abmelden' }).click();
	const sheet = page.getByRole('dialog');
	await expect(sheet.getByRole('link', { name: 'Verschlüsselung einrichten' })).toBeVisible();
	await sheet.getByRole('link', { name: 'Verschlüsselung einrichten' }).click();
	await expect(page).toHaveURL(/\/einstellungen\/sicherheit$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Verschlüsselung' })).toBeVisible();
	await expect(page.getByText('Noch nicht eingerichtet', { exact: true })).toBeVisible();
	await shot(page, 'intro');

	await page.getByRole('button', { name: 'Verschlüsselung einrichten' }).click();
	const p1 = page.getByLabel('Passphrase', { exact: true });
	const p2 = page.getByLabel('Passphrase wiederholen');
	await expect(page.locator('.perr')).toHaveCount(0);
	await expect(p1).toHaveAttribute('aria-invalid', 'false');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.locator('.perr')).toHaveText(['Mindestens 12 Zeichen.']);
	await expect(page.getByText('Mindestens 12 Zeichen.'), 'nicht als Hinweis und Fehler doppelt').toHaveCount(1);
	await p1.fill(PASS);
	await expect(page.locator('#pp-strength')).toContainText('Stärke:');
	await p2.fill(`${PASS}x`);
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByText('Die beiden Eingaben sind nicht gleich.')).toBeVisible();
	await page.getByRole('button', { name: 'Passphrase anzeigen' }).click();
	await expect(p1).toHaveAttribute('type', 'text');
	await p2.fill(PASS);
	await shot(page, 'passphrase');
	await page.getByRole('button', { name: 'Weiter' }).click();

	await expect(page.getByRole('heading', { name: 'Schreib diesen Code auf' })).toBeVisible({ timeout: 15000 });
	const blocks = await page.locator('.codeblocks li span').allTextContents();
	expect(blocks).toHaveLength(6);
	for (const b of blocks) expect(b).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}$/);
	expect(db.patches.some((p) => p.crypt || p.e2e_on)).toBe(false);
	const dl = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Als Datei sichern' }).click();
	expect((await dl).suggestedFilename()).toBe('valo-wiederherstellung.txt');
	await shot(page, 'code');
	const label = await page.getByText(/^Zur Kontrolle: Block \d abtippen/).textContent();
	const n = Number(label.match(/Block (\d)/)[1]);
	await page.getByRole('button', { name: 'Verschlüsselung einschalten' }).click();
	await expect(page.getByText('Bitte bestätigen, dass du den Code notiert hast.')).toBeVisible();
	await expect(page.getByText(`Bitte Block ${n} vom notierten Code abtippen.`)).toBeVisible();
	await page.getByLabel(/^Zur Kontrolle: Block \d abtippen/).fill('0000');
	await expect(page.getByText(`Block ${n} stimmt nicht – bitte vom notierten Code abtippen.`)).toBeVisible();
	expect(db.patches.some((p) => p.crypt || p.e2e_on)).toBe(false);
	// Korrektur B2, B49: Häkchen in --primary wie die Einwilligungs-Häkchen
	const accent = await page.getByLabel('Ich habe den Code sicher notiert').evaluate((el) => { const p = document.createElement('i'); p.style.color = 'var(--primary)'; document.body.append(p); const want = getComputedStyle(p).color; p.remove(); return [getComputedStyle(el).accentColor, want]; });
	expect(accent[0]).toBe(accent[1]);
	await page.getByLabel('Ich habe den Code sicher notiert').check();
	await page.getByLabel(/^Zur Kontrolle: Block \d abtippen/).fill(blocks[n - 1].toLowerCase());
	await page.getByRole('button', { name: 'Verschlüsselung einschalten' }).click();
	await expect(page.getByText('Verschlüsselt. Auf weiteren Geräten fragt die App einmal nach der Passphrase.')).toBeVisible();
	await expect(page.getByText('Eingerichtet · auf diesem Gerät entsperrt')).toBeVisible();
	await expect(page.getByText(/^Seit \d+\.\d+\.\d{4}$/)).toBeVisible();
	await shot(page, 'done');

	// Am Server: ein Update mit crypt, e2e_on und enc_*, Klartextfelder leer, nie Klartext gesendet
	const on = db.patches.find((p) => p.e2e_on === true);
	expect(on.crypt.kid).toMatch(/^[0-9a-f]{16}$/);
	for (const f of SECRET) {
		expect(on[f]).toBeNull();
		expect(`enc_${f}` in on).toBe(true);
	}
	expect(db.patches.flatMap(plainIn)).toEqual([]);
	expect(db.vaultRejects || 0).toBe(0);
	const kg = await page.evaluate(async ({ crypt, blob, uid, pass }) => {
		const v = await import('/__vault/vault.js');
		const { key } = await v.unlockWithPassphrase(crypt, uid, pass);
		return (await v.decryptField(key, crypt.kid, uid, 'body_log', blob)).map((e) => e.kg);
	}, { crypt: db.user.crypt, blob: db.user.enc_body_log, uid: VEC.uid, pass: PASS });
	expect(kg).toEqual([88.6]);

	await page.goto('/einstellungen/konto');
	await expect(row(page).locator('[data-value]')).toHaveText('An');
	await expect(row(page)).toHaveAttribute('data-icon', 'shield-check'); // Korrektur B2, B41
	// eine spätere Änderung geht verschlüsselt hoch
	await page.goto('/koerper');
	await expect(page.getByRole('heading', { level: 1, name: 'Körper' })).toBeVisible();
	await expect(page.locator('.tl-locked')).toHaveCount(0);
});

test('Zweites Gerät: gesperrt mit Hinweisen, falsche Passphrase, Entsperren mit dem Code, bleibt nach dem Neuladen', async ({ page }) => {
	const db = await setup(page, { e2e_on: true, crypt: VEC.crypt, enc_coach: blobOf('coach'), enc_profile: blobOf('profile') });
	await page.goto('/einstellungen');
	await expect(settingRow(page, 'konto')).toContainText('Verschlüsselte Angaben entsperren');
	await openSetting(page, 'konto', { goto: false });
	await expect(row(page).locator('[data-value]')).toHaveText('Entsperren');
	await expect(row(page)).toHaveAttribute('data-icon', 'lock'); // Korrektur B2, B41
	await page.goto('/plan');
	await expect(page.locator('.tl-locked')).toBeVisible();
	await expect(page.getByRole('button', { name: /Plan vorschlagen/ })).toBeDisabled();
	await page.goto('/plan/aktualisieren');
	await expect(page.locator('.tl-locked')).toBeVisible();
	await expect(page.getByRole('button', { name: /übernehmen/ })).toHaveCount(0);
	await page.goto('/einstellungen/training');
	const note = page.locator('.tl-locked');
	await expect(note).toContainText('verschlüsselt und auf diesem Gerät noch gesperrt');
	await expect(page.getByRole('button', { name: 'Speichern' })).toHaveCount(0);
	await shot(page, 'training-gesperrt');
	// der Hinweis ist der ganze Bildschirm: „Entsperren“ als Hauptknopf darunter (31. 12. 2026)
	await expect(page.getByText('Alle Fragen sind freiwillig.')).toHaveCount(0);
	await page.getByRole('link', { name: 'Entsperren' }).click();
	await expect(page).toHaveURL(/\/einstellungen\/sicherheit$/);
	await expect(page.getByText('Gesperrt auf diesem Gerät')).toBeVisible();
	await shot(page, 'gesperrt');

	const go = page.getByRole('button', { name: 'Entsperren', exact: true });
	await go.click();
	await expect(page.getByRole('alert')).toHaveText('Bitte die Passphrase eingeben.');
	await page.getByLabel('Passphrase', { exact: true }).fill('falsche Passphrase hier');
	await go.click();
	await expect(page.getByRole('alert')).toHaveText('Passphrase stimmt nicht.', { timeout: 15000 });
	await page.getByRole('button', { name: 'Mit Wiederherstellungscode' }).click();
	await page.getByLabel('Wiederherstellungscode').fill(VEC.code.toLowerCase().replace(/-/g, ' '));
	await go.click();
	await expect(page.getByText('Entsperrt. Deine Angaben werden jetzt geladen.')).toBeVisible({ timeout: 15000 });
	await expect(page.getByText('Eingerichtet · auf diesem Gerät entsperrt')).toBeVisible();
	expect(db.patches.flatMap(plainIn)).toEqual([]);

	await page.goto('/einstellungen/training');
	await expect(page.getByText('Alle Fragen sind freiwillig.')).toBeVisible();
	await expect(page.locator('.tl-locked')).toHaveCount(0);
	await page.reload();
	await expect(page.getByText('Alle Fragen sind freiwillig.')).toBeVisible();
	await expect(page.locator('.tl-locked')).toHaveCount(0);
	await page.goto('/plan');
	// entsperrt: „Plan vorschlagen“ ist wieder der Einstieg ins Onboarding (Link, Einfach E7)
	await expect(page.getByRole('link', { name: /Plan vorschlagen/ })).toBeVisible();
	await expect(page.getByRole('button', { name: /Plan vorschlagen/ })).toHaveCount(0);
});

test('Inzwischen auf einem anderen Gerät eingerichtet: Erklärung über dem Entsperren, Code dieses Geräts gilt nicht', async ({ page }) => {
	const db = await setup(page);
	await page.goto('/einstellungen/sicherheit');
	await page.getByRole('button', { name: 'Verschlüsselung einrichten' }).click();
	await page.getByLabel('Passphrase', { exact: true }).fill(PASS);
	await page.getByLabel('Passphrase wiederholen').fill(PASS);
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByRole('heading', { name: 'Schreib diesen Code auf' })).toBeVisible({ timeout: 15000 });
	// leeres Kontrollfeld: Aufforderung statt „stimmt nicht“
	await page.getByRole('button', { name: 'Verschlüsselung einschalten' }).click();
	await expect(page.getByText(/^Bitte Block \d vom notierten Code abtippen\.$/)).toBeVisible();
	await expect(page.getByText(/stimmt nicht/)).toHaveCount(0);
	const blocks = await page.locator('.codeblocks li span').allTextContents();
	const n = Number((await page.getByText(/^Zur Kontrolle: Block \d abtippen/).textContent()).match(/Block (\d)/)[1]);
	await page.getByLabel('Ich habe den Code sicher notiert').check();
	await page.getByLabel(/^Zur Kontrolle: Block \d abtippen/).fill(blocks[n - 1]);
	// das andere Gerät war schneller
	Object.assign(db.user, { e2e_on: true, crypt: VEC.crypt, enc_profile: blobOf('profile') });
	await page.getByRole('button', { name: 'Verschlüsselung einschalten' }).click();
	await expect(page.getByText('Gesperrt auf diesem Gerät')).toBeVisible();
	await expect(page.locator('.tl-msg--info')).toContainText('auf einem anderen Gerät eingerichtet');
	expect(db.patches.some((p) => p.e2e_on)).toBe(false);
	// Entsperren-Feld mit „Passphrase anzeigen“ wie beim Einrichten
	const field = page.getByLabel('Passphrase', { exact: true });
	await field.fill('Tippfehler');
	await expect(field).toHaveAttribute('type', 'password');
	await page.getByRole('button', { name: 'Passphrase anzeigen' }).click();
	await expect(field).toHaveAttribute('type', 'text');
});

test('Gesperrt: Einstellungen, Start und Plan zeigen den Zustand statt leerer Werte, nichts schreibt ins gesperrte Profil', async ({ page }) => {
	await page.addInitScript(() => {
		window.Capacitor = { isNativePlatform: () => true };
		localStorage.setItem('tl-hr-device', JSON.stringify({ id: 'H10-1', name: 'Polar H10 ABCD1234' }));
		localStorage.setItem('tl-health', 'true');
		window.__tlHeartRate = {
			scan: async () => ({ devices: [] }), connect: async () => {}, disconnect: async () => {},
			addListener: async () => ({ remove: () => {} }), status: async () => ({ state: 'disconnected', recording: false, count: 0 })
		};
		window.__tlHealth = { isAvailable: async () => ({ available: true }), requestAuthorization: async () => ({ ok: true }), latestWeight: async () => ({ kg: 84.6, date: Date.parse('2026-11-28T07:00:00Z') }) };
	});
	const db = await setup(page, { e2e_on: true, crypt: VEC.crypt, enc_coach: blobOf('coach'), enc_profile: blobOf('profile'), enc_body_log: blobOf('body_log') });

	// Start: statt des Schnelleintrags eine Zeile mit dem Weg zum Entsperren, keine zweite Hauptaktion
	await page.goto('/');
	const lockedRow = page.getByTestId('body-locked');
	await expect(lockedRow).toContainText('Gewicht · auf diesem Gerät gesperrt');
	await expect(lockedRow).toHaveAttribute('href', '/einstellungen/sicherheit');
	await expect(page.getByLabel('Gewicht heute in kg')).toHaveCount(0);

	// Einstellungen: gesperrt ≠ leer
	await page.goto('/einstellungen');
	await expect(page.locator('a[href="/einstellungen/training"]')).toContainText('Gesperrt');
	await expect(page.locator('a[href="/einstellungen/training"]')).not.toContainText(/noch offen/i);
	const puls = settingRow(page, 'puls');
	await expect(settingRow(page, 'koerperprofil')).toContainText('Gesperrt');
	await expect(puls).not.toContainText('Gewicht aus Health übernehmen');
	await openSetting(page, 'puls', { goto: false });
	await expect(page.getByRole('button', { name: 'Ruhepuls messen' })).toBeDisabled();
	await expect(page.locator('main .tl-locked')).toContainText('auf diesem Gerät noch gesperrt');
	await expect(page.getByRole('button', { name: 'Gewicht übernehmen' })).toHaveCount(0);
	expect(db.patches.flatMap(plainIn)).toEqual([]);

	// Neue Routine: Ganzkörper A/B wählt ohne Einschränkungen und ist deshalb gesperrt
	await page.goto('/plan');
	await page.getByRole('button', { name: /Neue Routine/ }).click();
	const ab = page.getByRole('radio', { name: /Ganzkörper A\/B/ });
	await expect(ab).toBeDisabled();
	await expect(ab).toContainText('Erst entsperren');
	await page.keyboard.press('Escape');

	// Routineneditor: Hinweise ohne Meiden/Klären würden still fehlen – stattdessen der Hinweis zum Entsperren
	await page.goto('/plan/routine?id=own_gk');
	await page.locator('button.volbtn').click();
	await expect(page.getByRole('dialog').locator('.tl-locked')).toContainText('Hinweise zu deinen Einschränkungen');
});

test('Gesperrt: Verlauf → „Aktive kcal“ sagt gesperrt statt „Profil ausfüllen“ (A36)', async ({ page }) => {
	const db = await setup(page, { e2e_on: true, crypt: VEC.crypt, enc_coach: blobOf('coach'), enc_profile: blobOf('profile'), enc_body_log: blobOf('body_log') });
	db.sessions.push({ id: 'sk1', user: VEC.uid, template: '', title: 'Ganzkörper', kind: 'kraft', phase: '', started: new Date().toISOString().replace('T', ' '), duration_min: 60, shoulder: 0, rpe: 0, sets_planned: 0, volume_kg: 0, note: '', prep_done: [], client_id: 'sk1', hr_avg: 0, hr_max: 0, plan_trace: null });
	await page.goto('/verlauf');
	const kcal = page.locator('#kcal');
	await expect(kcal.locator('summary')).toContainText('Auf diesem Gerät gesperrt');
	await kcal.locator('summary').click();
	await expect(kcal.locator('.tl-locked')).toContainText('verschlüsselt und auf diesem Gerät noch gesperrt');
	await expect(kcal.getByRole('link', { name: 'Profil ausfüllen' })).toHaveCount(0);
});

test('Gesperrt: Tauschen in der Einheit ohne Vorschläge, gleich die Suche mit dem Hinweis zum Entsperren (N23)', async ({ page }) => {
	await setup(page, { e2e_on: true, crypt: VEC.crypt, enc_coach: blobOf('coach'), enc_profile: blobOf('profile') });
	await page.goto('/');
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await cardMenu(page, 'Beinpresse', 'Alternative für Beinpresse');
	const sheet = page.getByRole('dialog', { name: 'Statt Beinpresse' });
	// ohne Einschränkungen und Geräte wären „gleichwertige“ Vorschläge geraten: keine Vorschlagsliste
	await expect(sheet.getByRole('searchbox')).toBeVisible();
	await expect(sheet.locator('[data-swap-suggest]')).toHaveCount(0);
	await expect(sheet.getByRole('button', { name: 'Zurück zu den Vorschlägen' })).toHaveCount(0);
	await expect(sheet.getByTestId('picker-locked')).toContainText('Markierungen für Einschränkungen fehlen');
	await expect(sheet.locator('[data-swap-none]')).toHaveCount(0);
});

test('Ohne Netz: Einrichten und Entsperren gesperrt mit Hinweis; Bestandskonto freiwillig', async ({ page, context }) => {
	await setup(page, { created: LEGACY_AT });
	await page.goto('/einstellungen/konto');
	await expect(row(page).locator('[data-value]')).toHaveText('Aus');
	await expect(page.locator('[data-vault-note]')).toHaveText('Freiwillig.');
	await expect(row(page)).toHaveAttribute('data-icon', 'lock-open'); // Korrektur B2, B41
	await page.goto('/einstellungen/sicherheit');
	await expect(page.getByText('Freiwillig für dein Konto.')).toBeVisible();
	await expect(page.getByText(/Ältere Fassungen der iPhone-App/)).toBeVisible();
	// Hauptaktion fest unten, auch mit dem längeren Text für Bestandskonten bei 360 px (Ebene 1, Regel 2)
	await page.setViewportSize({ width: 360, height: 844 });
	const box = await page.getByRole('button', { name: 'Verschlüsselung einrichten' }).boundingBox();
	expect(box.y + box.height).toBeLessThanOrEqual(844);
	await expect(page.locator('.state-ico')).toHaveCount(1);
	await context.setOffline(true);
	await expect(page.getByText('Einrichten geht nur mit Netz.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Verschlüsselung einrichten' })).toBeDisabled();
	await context.setOffline(false);
	await expect(page.getByRole('button', { name: 'Verschlüsselung einrichten' })).toBeEnabled();
});

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`Seite bei ${width} px ${scheme}: kein waagrechtes Scrollen, Ziele ≥ 44 px, eine Hauptaktion`, async ({ page }) => {
			await page.setViewportSize({ width, height: 844 });
			await page.emulateMedia({ colorScheme: scheme });
			await setup(page);
			await page.goto('/einstellungen/sicherheit');
			await expect(page.getByRole('button', { name: 'Verschlüsselung einrichten' })).toBeEnabled();
			for (const step of ['intro', 'pass']) {
				if (step === 'pass') {
					await page.getByRole('button', { name: 'Verschlüsselung einrichten' }).click();
					await expect(page.getByRole('button', { name: 'Weiter' })).toBeVisible();
				}
				const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
				expect(wide).toBe(false);
				const small = await page.locator('main button:visible, main a:visible, main input:visible').evaluateAll((els) => els
					.map((e) => ({ t: e.textContent.trim() || e.getAttribute('aria-label') || e.type, r: e.getBoundingClientRect() }))
					.filter(({ r }) => r.height < 44 || r.width < 44).map(({ t }) => t));
				expect(small).toEqual([]);
				expect(await page.locator('main button.primary:visible').count()).toBe(1);
				await shot(page, `${step}-${width}-${scheme}`);
			}
		});
	}
}

// ——— F-E5 (Konzept 7.7) ———

const PASS2 = 'Rote Matte vor dem Spiegel 8';
const encrypted = () => ({ e2e_on: true, crypt: VEC.crypt, enc_coach: blobOf('coach'), enc_profile: blobOf('profile') });
const seedPhoto = (db) => db.photos.push({ id: 'ph1', collectionId: 'pbc_body_photos', collectionName: 'body_photos', user: VEC.uid, client_id: PV.client_id, date: '2026-12-01', pose: 'vorne', width: 1200, height: 1600, file: 'photo_ph1.bin', thumb: 'photo_ph1t.bin', enc: PV.enc, created: '2026-12-01 10:00:00.000Z' });
/** Mit dem Code entsperren (schnell, ohne PBKDF2) und die angebotene neue Passphrase auf „Später“ lassen. */
async function unlockByCode(page, later = true) {
	await page.goto('/einstellungen/sicherheit');
	await page.getByRole('button', { name: 'Mit Wiederherstellungscode' }).click();
	await page.getByLabel('Wiederherstellungscode').fill(VEC.code);
	await page.getByRole('button', { name: 'Entsperren', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Neue Passphrase festlegen' })).toBeVisible({ timeout: 15000 });
	if (later) {
		await page.getByRole('button', { name: 'Später' }).click();
		await expect(page.getByRole('button', { name: 'Passphrase ändern' })).toBeVisible();
	}
}
async function confirmCode(page) {
	await expect(page.getByRole('heading', { name: 'Schreib diesen Code auf' })).toBeVisible({ timeout: 20000 });
	const blocks = await page.locator('.codeblocks li span').allTextContents();
	const n = Number((await page.getByText(/^Zur Kontrolle: Block \d abtippen/).textContent()).match(/Block (\d)/)[1]);
	await page.getByLabel('Ich habe den Code sicher notiert').check();
	await page.getByLabel(/^Zur Kontrolle: Block \d abtippen/).fill(blocks[n - 1]);
	return blocks.join('-');
}
/** Öffnet `crypt` im Browser mit Passphrase bzw. Code (vault.js unverändert): true/false. */
const opens = (page, db, secret) => page.evaluate(async ({ crypt, uid, secret }) => {
	const v = await import('/__vault/vault.js');
	try {
		await (secret.code ? v.unlockWithCode(crypt, uid, secret.code) : v.unlockWithPassphrase(crypt, uid, secret.pass));
		return true;
	} catch { return false; }
}, { crypt: db.user.crypt, uid: VEC.uid, secret });

test('Entsperrt: Passphrase ändern (bisherige falsch, dann richtig) ändert nur `crypt`; neuer Code macht den alten ungültig', async ({ page }) => {
	const db = await setup(page, encrypted());
	await unlockByCode(page);
	const blobs = { coach: db.user.enc_coach, profile: db.user.enc_profile };

	await page.getByRole('button', { name: 'Passphrase ändern' }).click();
	await expect(page.getByRole('heading', { name: 'Passphrase ändern' })).toBeVisible();
	await expect(page.locator('.perr')).toHaveCount(0);
	await page.getByRole('button', { name: 'Passphrase ändern' }).click();
	await expect(page.getByRole('alert')).toHaveText('Bitte die Passphrase eingeben.');
	await page.getByLabel('Bisherige Passphrase', { exact: true }).fill('ganz falsche Passphrase');
	await page.getByLabel('Neue Passphrase', { exact: true }).fill(PASS2);
	await page.getByLabel('Neue Passphrase wiederholen').fill(PASS2);
	await shot(page, 'passphrase-aendern');
	await page.getByRole('button', { name: 'Passphrase ändern' }).click();
	await expect(page.getByRole('alert')).toHaveText('Passphrase stimmt nicht.', { timeout: 20000 });
	expect(db.patches.some((p) => p.crypt)).toBe(false);
	await page.getByLabel('Bisherige Passphrase', { exact: true }).fill(VEC.passphrase);
	await page.getByRole('button', { name: 'Passphrase ändern' }).click();
	await expect(page.getByText('Passphrase geändert. Deine anderen Geräte bleiben entsperrt.')).toBeVisible({ timeout: 20000 });
	const changed = db.patches.filter((p) => p.crypt);
	expect(changed.map((p) => Object.keys(p))).toEqual([['crypt']]);
	expect(db.user.crypt.kid).toBe(VEC.kid);
	expect(db.user.crypt.wr).toEqual(VEC.crypt.wr);
	expect({ coach: db.user.enc_coach, profile: db.user.enc_profile }).toEqual(blobs);
	expect(await opens(page, db, { pass: PASS2 })).toBe(true);
	expect(await opens(page, db, { pass: VEC.passphrase })).toBe(false);

	// Neuer Code: mit der (neuen) Passphrase, Code anzeigen und bestätigen, erst dann gespeichert
	await page.getByRole('button', { name: 'Neuen Code erzeugen' }).click();
	await page.getByLabel('Passphrase', { exact: true }).fill(PASS2);
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByText('Der bisherige Code gilt danach nicht mehr.')).toBeVisible({ timeout: 20000 });
	const before = db.patches.length;
	const code = await confirmCode(page);
	expect(db.patches.length).toBe(before);
	await shot(page, 'neuer-code');
	await page.getByRole('button', { name: 'Neuen Code speichern' }).click();
	await expect(page.getByText('Neuer Code gespeichert. Der bisherige gilt nicht mehr.')).toBeVisible();
	expect(db.user.crypt.kid).toBe(VEC.kid);
	expect(await opens(page, db, { code: VEC.code })).toBe(false);
	expect(await opens(page, db, { code })).toBe(true);
	expect(await opens(page, db, { pass: PASS2 })).toBe(true);
	expect(db.patches.flatMap(plainIn)).toEqual([]);
});

test('Mit dem Code entsperrt: gleich eine neue Passphrase und ein neuer Code (7.7 a)', async ({ page }) => {
	const db = await setup(page, encrypted());
	await unlockByCode(page, false);
	await expect(page.getByText('Entsperrt. Deine Angaben werden jetzt geladen.')).toBeVisible();
	await shot(page, 'neue-passphrase-nach-code');
	await page.getByLabel('Neue Passphrase', { exact: true }).fill(PASS2);
	await page.getByLabel('Neue Passphrase wiederholen').fill(PASS2);
	await page.getByRole('button', { name: 'Weiter' }).click();
	const code = await confirmCode(page);
	await page.getByRole('button', { name: 'Passphrase und Code speichern' }).click();
	await expect(page.getByText('Passphrase und Code geändert. Der bisherige Code gilt nicht mehr.')).toBeVisible();
	expect(db.user.crypt.kid).toBe(VEC.kid);
	expect(await opens(page, db, { pass: PASS2 })).toBe(true);
	expect(await opens(page, db, { code })).toBe(true);
	expect(await opens(page, db, { code: VEC.code })).toBe(false);
});

test('Schlüssel neu erzeugen: neue kid, alle Angaben und das Foto mit dem neuen Schlüssel, Gerät bleibt entsperrt', async ({ page }) => {
	const db = await setup(page, encrypted());
	seedPhoto(db);
	await unlockByCode(page);
	// Aus „Zurücksetzen“ führt der Weg ohne Verlust zurück
	await page.getByRole('button', { name: 'Verschlüsselte Angaben zurücksetzen' }).click();
	const sheet = page.getByRole('dialog');
	await expect(sheet).toContainText('Dieses Gerät ist entsperrt.');
	await expect(sheet).toContainText('Tipp-Einstellungen, Pausengründe und ein Fortschrittsfoto');
	await sheet.getByRole('button', { name: 'Schlüssel neu erzeugen' }).click();
	await expect(sheet).toBeHidden();
	await expect(page.getByRole('heading', { name: 'Schlüssel neu erzeugen' })).toBeVisible();
	await page.getByLabel('Neue Passphrase', { exact: true }).fill(PASS2);
	await page.getByLabel('Neue Passphrase wiederholen').fill(PASS2);
	await shot(page, 'schluessel-neu');
	await page.getByRole('button', { name: 'Weiter' }).click();
	const code = await confirmCode(page);
	expect(db.user.crypt.kid).toBe(VEC.kid);
	await page.getByRole('button', { name: 'Schlüssel neu erzeugen' }).click();
	await expect(page.getByText('Schlüssel neu erzeugt. Deine anderen Geräte fragen einmal nach der neuen Passphrase.')).toBeVisible({ timeout: 20000 });
	await expect(page.getByText('Eingerichtet · auf diesem Gerät entsperrt')).toBeVisible();
	const kid = db.user.crypt.kid;
	expect(kid).not.toBe(VEC.kid);
	expect(db.user.crypt.created).toBe(VEC.crypt.created);
	for (const f of SECRET) if (db.user[`enc_${f}`]) expect(db.user[`enc_${f}`].kid, f).toBe(kid);
	expect(db.user.enc_profile).toBeTruthy();
	await expect.poll(() => db.photos[0].enc.kid).toBe(kid);
	expect(db.photos[0].enc.next).toBeUndefined();
	expect(db.photos[0].enc.iv_file).toBe(PV.enc.iv_file);
	expect(await opens(page, db, { pass: PASS2 })).toBe(true);
	expect(await opens(page, db, { code })).toBe(true);
	const profile = await page.evaluate(async ({ crypt, blob, uid, pass }) => {
		const v = await import('/__vault/vault.js');
		const { key } = await v.unlockWithPassphrase(crypt, uid, pass);
		return v.decryptField(key, crypt.kid, uid, 'profile', blob);
	}, { crypt: db.user.crypt, blob: db.user.enc_profile, uid: VEC.uid, pass: PASS2 });
	expect(profile).toEqual(VEC.fields.find((f) => f.field === 'profile').value);
	expect(db.patches.flatMap(plainIn)).toEqual([]);
	await page.goto('/einstellungen/training');
	await expect(page.getByText('Alle Fragen sind freiwillig.')).toBeVisible();
	await expect(page.locator('.tl-locked')).toHaveCount(0);
});

test('Zurücksetzen auf einem gesperrten Gerät: zwei Fragen, Login-Passwort, danach ohne Schlüssel, Blobs und Foto', async ({ page }) => {
	const db = await setup(page, encrypted());
	seedPhoto(db);
	await page.goto('/einstellungen/sicherheit');
	await expect(page.getByText('Gesperrt auf diesem Gerät')).toBeVisible();
	await page.getByText('Passphrase und Code vergessen?').click();
	await page.getByRole('button', { name: 'Verschlüsselte Angaben zurücksetzen' }).click();
	const sheet = page.getByRole('dialog');
	await expect(sheet.getByRole('heading', { name: 'Angaben zurücksetzen?' })).toBeVisible();
	await expect(sheet).toContainText('Tipp-Einstellungen, Pausengründe und ein Fortschrittsfoto');
	await expect(sheet).toContainText('Einheiten, Routinen, Wochenplan und Soll bleiben.');
	await expect(sheet).not.toContainText('Dieses Gerät ist entsperrt.');
	await shot(page, 'zuruecksetzen-frage');
	await sheet.getByRole('button', { name: 'Weiter' }).click();
	await expect(sheet.getByRole('heading', { name: 'Wirklich zurücksetzen?' })).toBeVisible();
	await expect(sheet.getByRole('button', { name: 'Abbrechen' })).toBeFocused();
	await expect(sheet.locator('.perr')).toHaveCount(0);
	await sheet.getByRole('button', { name: 'Angaben endgültig zurücksetzen' }).click();
	await expect(sheet.getByText('Bitte dein Passwort eingeben.')).toBeVisible();
	await sheet.getByLabel('Passwort zur Bestätigung').fill('falsches-passwort');
	await sheet.getByRole('button', { name: 'Angaben endgültig zurücksetzen' }).click();
	await expect(sheet.getByText('Das Passwort stimmt nicht.')).toBeVisible();
	expect(db.user.e2e_on).toBe(true);
	expect(db.photos).toHaveLength(1);
	await shot(page, 'zuruecksetzen-passwort');
	await sheet.getByLabel('Passwort zur Bestätigung').fill('x');
	await sheet.getByRole('button', { name: 'Angaben endgültig zurücksetzen' }).click();
	await expect(page.getByText(/^Zurückgesetzt\. Richte die Verschlüsselung neu ein/)).toBeVisible();
	await expect(page.getByText('Noch nicht eingerichtet', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Verschlüsselung einrichten' })).toBeEnabled();
	expect(db.user.e2e_on).toBe(false);
	expect(db.user.crypt).toBeNull();
	for (const f of SECRET) expect(db.user[`enc_${f}`] ?? null, f).toBeNull();
	expect(db.photos).toHaveLength(0);
	expect(db.patches.flatMap(plainIn)).toEqual([]);
	// Trainingsprofil wieder bedienbar (nur auf dem Gerät, bis neu eingerichtet), nichts gesperrt
	await page.goto('/einstellungen/training');
	await expect(page.getByText('Alle Fragen sind freiwillig.')).toBeVisible();
	await expect(page.locator('.tl-locked')).toHaveCount(0);
	await page.goto('/einstellungen/konto');
	await expect(row(page).locator('[data-value]')).toHaveText('Einrichten');
});

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`Entsperrt bei ${width} px ${scheme}: ohne Hauptaktion, Ziele ≥ 44 px, Zurücksetzen-Sheet`, async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
			await page.setViewportSize({ width, height: 844 });
			await page.emulateMedia({ colorScheme: scheme });
			await setup(page, encrypted());
			await unlockByCode(page);
			await page.getByText('Passphrase und Code vergessen?').click();
			const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
			expect(wide).toBe(false);
			const small = await page.locator('main button:visible, main a:visible, main input:visible, main summary:visible').evaluateAll((els) => els
				.map((e) => ({ t: e.textContent.trim() || e.getAttribute('aria-label') || e.type, r: e.getBoundingClientRect() }))
				.filter(({ r }) => r.height < 44 || r.width < 44).map(({ t }) => t));
			expect(small).toEqual([]);
			expect(await page.locator('main button.primary:visible').count()).toBe(0);
			await expect(page.getByText('Ändern geht nur mit Netz.'), 'online kein Status ohne Handlungsbedarf').toHaveCount(0);
			// Nebenaktionen gleich gebaut: auch „Schlüssel neu erzeugen“ nur so breit wie der Text
			const rekey = await page.getByRole('button', { name: 'Schlüssel neu erzeugen' }).boundingBox();
			expect(rekey.width).toBeLessThan(width - 64);
			await shot(page, `entsperrt-${width}-${scheme}`);
			await page.getByRole('button', { name: 'Passphrase ändern' }).click();
			expect(await page.locator('main button.primary:visible').count()).toBe(1);
			await page.getByRole('button', { name: 'Passphrase vergessen? Mit Wiederherstellungscode' }).click();
			await expect(page.getByText('24 Zeichen in 6 Blöcken')).toBeVisible();
			expect(await page.getByLabel('Wiederherstellungscode').getAttribute('placeholder')).toBeNull();
			expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
			await shot(page, `aendern-${width}-${scheme}`);
			await page.getByRole('button', { name: 'Abbrechen' }).click();
			await page.getByRole('button', { name: 'Verschlüsselte Angaben zurücksetzen' }).click();
			const sheet = page.getByRole('dialog');
			await expect(sheet).toContainText('Tipp-Einstellungen');
			await expect(sheet).toContainText('Das lässt sich nicht rückgängig machen – auch nicht durch den Betreiber.');
			await expect(sheet).not.toContainText('Daten verloren');
			await sheet.getByRole('button', { name: 'Weiter' }).click();
			await expect(sheet.getByRole('button', { name: 'Angaben endgültig zurücksetzen' })).toBeVisible();
			const box = await sheet.getByRole('button', { name: 'Abbrechen' }).boundingBox();
			expect(box.y + box.height).toBeLessThanOrEqual(844);
			await shot(page, `zuruecksetzen-${width}-${scheme}`);
		});
	}
}

// Prüfung 23. 12. 2026 (K-003): Browser ohne Web Crypto – Grund und nächster Schritt statt „Einmal entsperren“ ohne Feld
test('Gesperrt in einem Browser ohne Verschlüsselung: kein Entsperren-Text, kein Zurücksetzen als einziger Ausweg', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(window, 'isSecureContext', { configurable: true, get: () => false }));
	await setup(page, { e2e_on: true, crypt: VEC.crypt, enc_coach: blobOf('coach'), enc_profile: blobOf('profile') });
	await page.goto('/einstellungen/sicherheit');
	const state = page.locator('[data-state="locked"]');
	await expect(state).toContainText('Dieser Browser kann nicht entschlüsseln.');
	await expect(state).not.toContainText('Einmal entsperren');
	await expect(page.locator('.tl-msg--error')).toHaveText('Verschlüsselung geht in diesem Browser nicht. Öffne die App in einem aktuellen Browser über eine sichere Verbindung (https). Dort kannst du entsperren. Deine Angaben bleiben verschlüsselt am Server.');
	await expect(page.getByText('Passphrase und Code vergessen?')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Verschlüsselte Angaben zurücksetzen' })).toHaveCount(0);
});

// Prüfung 23. 12. 2026 (K-002): „auf Netz warten, dann abmelden“ führte ohne Verschlüsselung zu Datenverlust
test('Neues Konto ohne Verschlüsselung: Abmelden rät zum Einrichten, nicht zum Warten aufs Netz', async ({ page }) => {
	await setup(page);
	await page.goto('/');
	await page.getByLabel('Gewicht heute in kg').fill('88,6');
	await page.getByRole('button', { name: 'Eintragen' }).click();
	await page.getByRole('link', { name: 'Einstellungen' }).click();
	await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
	const sheet = page.getByRole('dialog', { name: 'Trotzdem abmelden?' });
	await expect(sheet).toContainText('nur auf diesem Gerät gespeichert, bis du die Verschlüsselung einrichtest.');
	await expect(sheet).toContainText('Beim Abmelden wird das gelöscht und lässt sich nicht zurückholen. Erst die Verschlüsselung einrichten, dann lädt die App alles von selbst hoch, sobald Netz da ist.');
	await expect(sheet).not.toContainText('dann erst abmelden');
	const link = sheet.getByRole('link', { name: 'Verschlüsselung einrichten' });
	await expect(link).toBeVisible();
	// der Link steht unter dem Satz, über den Knöpfen
	const [linkBox, btnBox] = await Promise.all([link.boundingBox(), sheet.getByRole('button', { name: 'Abmelden und Daten löschen' }).boundingBox()]);
	expect(linkBox.y).toBeLessThan(btnBox.y);
});
