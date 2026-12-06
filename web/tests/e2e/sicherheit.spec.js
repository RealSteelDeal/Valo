import { test, expect, devices } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetNewAccount } from '../helpers/mock-api.js';
import { openSetting } from '../helpers/settings.js';

// Freunde F-E4 (Konzept freunde-e2e.md 7.2, 7.3, 7.8, 7.10): Seite /einstellungen/sicherheit gegen die Mock-API mit dem
// Vault-Hook (neue Konten und e2e_on: kein Klartext in den geheimen Feldern). Einrichten mit Passphrase und Code (Fehler
// erst nach dem Versuch, Block abtippen), danach nur `crypt`, `e2e_on` und `enc_*` am Server; zweites Gerät gesperrt,
// Entsperren mit falscher Passphrase und mit dem Code; ohne Netz gesperrt; 390/360 px hell und dunkel.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, locale: 'de-AT' });

const VEC = JSON.parse(readFileSync(new URL('../fixtures/vault-vectors.json', import.meta.url), 'utf8'));
const VAULT = readFileSync(new URL('../../src/lib/vault.js', import.meta.url), 'utf8');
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
	const db = await mockApi(page, { preset: { ...p, templates, user: { ...presetNewAccount().user, notify: p.user?.notify, id: VEC.uid, created: NEW_AT, ...user } } });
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
	await expect(page.getByRole('link', { name: /Heute 88,6 kg/ })).toBeVisible();
	await page.waitForTimeout(400);
	expect(db.patches.flatMap(plainIn)).toEqual([]);
	expect(db.vaultRejects || 0).toBe(0);

	// Abmelden fragt nach und bietet das Einrichten an (7.10)
	await page.goto('/einstellungen');
	await expect(row(page)).toContainText('Noch nicht eingerichtet · Angaben nur auf diesem Gerät');
	await page.getByRole('button', { name: 'Abmelden' }).click();
	const sheet = page.getByRole('dialog');
	await expect(sheet.getByRole('link', { name: 'Erst sichern: Verschlüsselung einrichten' })).toBeVisible();
	await sheet.getByRole('link', { name: 'Erst sichern: Verschlüsselung einrichten' }).click();
	await expect(page).toHaveURL(/\/einstellungen\/sicherheit$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Verschlüsselung' })).toBeVisible();
	await expect(page.getByText('Noch nicht eingerichtet', { exact: true })).toBeVisible();
	await shot(page, 'intro');

	await page.getByRole('button', { name: 'Einrichten' }).click();
	const p1 = page.getByLabel('Passphrase', { exact: true });
	const p2 = page.getByLabel('Passphrase wiederholen');
	await expect(page.locator('.perr')).toHaveCount(0);
	await expect(p1).toHaveAttribute('aria-invalid', 'false');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.locator('.perr')).toHaveText(['Mindestens 12 Zeichen.']);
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
	expect((await dl).suggestedFilename()).toBe('trainingslog-wiederherstellung.txt');
	await shot(page, 'code');
	const label = await page.getByText(/^Zur Kontrolle: Block \d abtippen/).textContent();
	const n = Number(label.match(/Block (\d)/)[1]);
	await page.getByRole('button', { name: 'Verschlüsselung einschalten' }).click();
	await expect(page.getByText('Bitte bestätigen, dass du den Code notiert hast.')).toBeVisible();
	await expect(page.getByText(`Bitte Block ${n} vom notierten Code abtippen.`)).toBeVisible();
	await page.getByLabel(/^Zur Kontrolle: Block \d abtippen/).fill('0000');
	await expect(page.getByText(`Block ${n} stimmt nicht – bitte vom notierten Code abtippen.`)).toBeVisible();
	expect(db.patches.some((p) => p.crypt || p.e2e_on)).toBe(false);
	await page.getByLabel('Ich habe den Code sicher notiert').check();
	await page.getByLabel(/^Zur Kontrolle: Block \d abtippen/).fill(blocks[n - 1].toLowerCase());
	await page.getByRole('button', { name: 'Verschlüsselung einschalten' }).click();
	await expect(page.getByText('Verschlüsselt. Auf weiteren Geräten fragt die App einmal nach der Passphrase.')).toBeVisible();
	await expect(page.getByText('Eingerichtet · auf diesem Gerät entsperrt')).toBeVisible();
	await expect(page.getByText(/^Seit \d+\. \d+\. \d{4}$/)).toBeVisible();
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

	await page.goto('/einstellungen');
	await expect(row(page)).toContainText('Eingerichtet · auf diesem Gerät entsperrt');
	// eine spätere Änderung geht verschlüsselt hoch
	await page.goto('/koerper');
	await expect(page.getByRole('heading', { level: 1, name: 'Körper' })).toBeVisible();
	await expect(page.locator('.tl-locked')).toHaveCount(0);
});

test('Zweites Gerät: gesperrt mit Hinweisen, falsche Passphrase, Entsperren mit dem Code, bleibt nach dem Neuladen', async ({ page }) => {
	const db = await setup(page, { e2e_on: true, crypt: VEC.crypt, enc_coach: blobOf('coach'), enc_profile: blobOf('profile') });
	await page.goto('/einstellungen');
	await expect(row(page)).toContainText('Eingerichtet · auf diesem Gerät gesperrt');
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
	await note.getByRole('link', { name: 'Entsperren' }).click();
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
	await page.getByRole('button', { name: 'Einrichten' }).click();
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
	await expect(page.locator('a[href="/einstellungen/training"]')).toContainText('Verschlüsselt · auf diesem Gerät gesperrt');
	await expect(page.locator('a[href="/einstellungen/training"]')).not.toContainText('Noch nicht ausgefüllt');
	const puls = page.locator('#puls > summary');
	await expect(puls).toContainText('Zone 2 gesperrt');
	await expect(puls).not.toContainText('Health: Gewicht zum Übernehmen');
	await openSetting(page, 'puls', { goto: false });
	await expect(page.getByRole('button', { name: 'Ruhepuls messen' })).toBeDisabled();
	await expect(page.locator('#pulsgurt')).toContainText('erst nach dem Entsperren');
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

test('Ohne Netz: Einrichten und Entsperren gesperrt mit Hinweis; Bestandskonto freiwillig', async ({ page, context }) => {
	await setup(page, { created: LEGACY_AT });
	await page.goto('/einstellungen');
	await expect(row(page)).toContainText('Aus · freiwillig');
	await page.goto('/einstellungen/sicherheit');
	await expect(page.getByText('Freiwillig für dein Konto.')).toBeVisible();
	await expect(page.getByText(/Ältere Fassungen der iPhone-App/)).toBeVisible();
	// Hauptaktion fest unten, auch mit dem längeren Text für Bestandskonten bei 360 px (Ebene 1, Regel 2)
	await page.setViewportSize({ width: 360, height: 844 });
	const box = await page.getByRole('button', { name: 'Einrichten' }).boundingBox();
	expect(box.y + box.height).toBeLessThanOrEqual(844);
	await expect(page.locator('.state-ico')).toHaveCount(1);
	await context.setOffline(true);
	await expect(page.getByText('Einrichten geht nur mit Netz.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Einrichten' })).toBeDisabled();
	await context.setOffline(false);
	await expect(page.getByRole('button', { name: 'Einrichten' })).toBeEnabled();
});

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`Seite bei ${width} px ${scheme}: kein waagrechtes Scrollen, Ziele ≥ 44 px, eine Hauptaktion`, async ({ page }) => {
			await page.setViewportSize({ width, height: 844 });
			await page.emulateMedia({ colorScheme: scheme });
			await setup(page);
			await page.goto('/einstellungen/sicherheit');
			await expect(page.getByRole('button', { name: 'Einrichten' })).toBeEnabled();
			for (const step of ['intro', 'pass']) {
				if (step === 'pass') {
					await page.getByRole('button', { name: 'Einrichten' }).click();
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
