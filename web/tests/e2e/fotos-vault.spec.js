import { test, expect, devices } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetNewAccount } from '../helpers/mock-api.js';

// Fortschrittsfotos verschlüsselt (Paket 4, P4-7, Konzept koerper-p4.md 3.5 und 7.1) gegen die Mock-API mit dem Hook aus
// backend/photos: neues Konto lädt nur application/octet-stream mit `enc` hoch, ein zweites Gerät entsperrt und sieht
// das Bild, gesperrt zeigt das Schloss, „Später“ lässt das Foto mit Link zum Einrichten auf dem Gerät warten (seit F-E4), Einschalten lädt alte Fotos um und löscht
// sie, nach dem Zurücksetzen „Nicht mehr lesbar“ mit Löschen nach Rückfrage (der Dialog „Zurücksetzen“ selbst ist F-E5).
// Den Schlüssel legt der Test ab wie „Entsperren“ (F-E4, sicherheit.spec.js): nicht extrahierbar in IndexedDB tl-vault.
// Testbilder erzeugt der Browser (Verlauf), keine echten Fotos.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, locale: 'de-AT' });

const VEC = JSON.parse(readFileSync(new URL('../fixtures/vault-vectors.json', import.meta.url), 'utf8'));
const VAULT = readFileSync(new URL('../../src/lib/vault.js', import.meta.url), 'utf8');
const NEW_AT = '2026-12-05 09:00:00.000Z';
const LEGACY_AT = '2025-11-27 09:00:00.000Z';
const OTHER_KID = 'ffffffffffffffff';

async function setup(page, user = {}, db = null) {
	const p = presetRoutines();
	const d = await mockApi(page, db ? { db } : { preset: { ...p, consent: presetNewAccount().consent, user: { ...presetNewAccount().user, notify: p.user?.notify, id: VEC.uid, created: NEW_AT, onboarding: { v: 1, state: 'later', hide: true }, ...user } } });
	await page.route('**/__vault/vault.js', (r) => r.fulfill({ contentType: 'text/javascript', body: VAULT }));
	await login(page);
	return d;
}
/** Gerät entsperren: Schlüssel des Kontos ablegen (wie „Entsperren“ seit F-E4). */
const unlock = (page, kid = VEC.kid) => page.evaluate(async ({ uid, kid, dek }) => {
	const v = await import('/__vault/vault.js');
	const key = await v.importDek(new Uint8Array(dek.match(/../g).map((x) => parseInt(x, 16))));
	await v.keyStore().put(uid, { kid, key });
}, { uid: VEC.uid, kid, dek: VEC.hex.dek });

/** JPEG aus einem Canvas-Verlauf. */
const canvasJpeg = (page, w = 600, h = 800) => page.evaluate(async ([w, h]) => {
	const c = new OffscreenCanvas(w, h);
	const x = c.getContext('2d');
	const g = x.createLinearGradient(0, 0, w, h);
	g.addColorStop(0, 'lightsteelblue');
	g.addColorStop(1, 'darkslategray');
	x.fillStyle = g;
	x.fillRect(0, 0, w, h);
	const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.9 })).arrayBuffer());
	let s = '';
	for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
	return btoa(s);
}, [w, h]).then((b) => Buffer.from(b, 'base64'));
async function addPhoto(page) {
	const buffer = await canvasJpeg(page);
	const chooser = page.waitForEvent('filechooser');
	await page.getByRole('button', { name: /Erstes Foto|Foto hinzufügen/ }).first().click();
	await (await chooser).setFiles({ name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer });
	await page.getByRole('dialog', { name: 'Foto speichern' }).getByRole('button', { name: 'Speichern' }).click();
}
const tiles = (page) => page.locator('ul.grid:not(.pickgrid) .tile:not(.add)');
const queueSize = (page) => page.evaluate(() => new Promise((resolve) => {
	const r = indexedDB.open('tl-photos', 1);
	r.onupgradeneeded = () => r.result.createObjectStore('queue', { keyPath: 'client_id' });
	r.onsuccess = () => { const t = r.result.transaction('queue').objectStore('queue').count(); t.onsuccess = () => { r.result.close(); resolve(t.result); }; };
}));
const jpegStart = (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
const sealedFiles = (db) => db.photos.flatMap((r) => [db.photoFiles[r.file], db.photoFiles[r.thumb]]);

test('Neues Konto: nur octet-stream mit enc; zweites Gerät gesperrt mit Schloss, nach dem Entsperren mit Bild', async ({ page, browser }) => {
	const db = await setup(page, { e2e_on: true, crypt: VEC.crypt });
	await unlock(page);
	await page.goto('/koerper/fotos');
	await expect(page.getByTestId('photos-vault')).toHaveCount(0);
	await addPhoto(page);
	await expect.poll(() => db.photos.length).toBe(1);
	expect(db.photoParts).toHaveLength(1);
	expect(db.photoParts[0]).toMatchObject({ file: 'application/octet-stream', thumb: 'application/octet-stream', enc: { v: 1, kid: VEC.kid } });
	expect(db.photos[0].enc.iv_file).not.toBe(db.photos[0].enc.iv_thumb);
	for (const b of sealedFiles(db)) expect(jpegStart(b)).toBe(false);
	await expect(page.getByText('Foto gespeichert.')).toBeVisible();
	await expect(tiles(page).first().locator('img')).toBeVisible();
	await expect(tiles(page).first().locator('img')).toHaveJSProperty('complete', true);
	expect(await tiles(page).first().locator('img').evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
	await page.getByRole('button', { name: 'Wie werden Fotos gespeichert?' }).or(page.getByText('Wie werden Fotos gespeichert?')).first().click();
	await expect(page.getByText(/Am Server von Valo liegen sie nur verschlüsselt/)).toBeVisible();

	// zweites Gerät, gleiches Konto: noch nicht entsperrt
	const ctx = await browser.newContext({ ...iphone12, locale: 'de-AT' });
	const page2 = await ctx.newPage();
	await setup(page2, {}, db);
	await page2.goto('/koerper/fotos');
	await expect(page2.getByTestId('photos-vault')).toContainText('Deine Fotos sind verschlüsselt. Entsperre dieses Gerät');
	const locked = tiles(page2).first();
	await expect(locked).toHaveAccessibleName(/, gesperrt$/);
	await expect(locked.getByText('Entsperren')).toBeVisible();
	await expect(locked.locator('img')).toHaveCount(0);
	const reads = (db.fileReads || []).length;
	await locked.click();
	const sheet = page2.getByRole('dialog', { name: 'Foto' });
	await expect(sheet.getByText('Dieses Foto ist verschlüsselt. Erst auf diesem Gerät entsperren')).toBeVisible();
	expect((db.fileReads || []).length).toBe(reads); // gesperrt: kein Abruf der Datei
	await page2.keyboard.press('Escape');
	await expect(page2.getByRole('button', { name: 'Alle Fotos sichern' })).toBeDisabled();
	await expect(page2.getByText('Erst auf diesem Gerät entsperren.')).toBeVisible();
	// Auf dem zweiten Gerät aufgenommen, solange es gesperrt ist: wartet dort
	await addPhoto(page2);
	await expect(page2.getByText('Foto auf diesem Gerät gespeichert.')).toBeVisible();
	await expect(tiles(page2).filter({ hasText: 'wartet' })).toHaveCount(1);
	expect(db.photos).toHaveLength(1);

	await unlock(page2);
	await page2.reload();
	await expect.poll(() => db.photos.length).toBe(2);
	await expect.poll(() => queueSize(page2)).toBe(0);
	await expect(page2.getByTestId('photos-vault')).toHaveCount(0);
	await expect(tiles(page2)).toHaveCount(2);
	await expect(tiles(page2).locator('img')).toHaveCount(2);
	await tiles(page2).last().click();
	await expect(page2.getByRole('dialog', { name: 'Foto' }).locator('.sheetimg img')).toBeVisible();
	expect(db.photoParts.every((p) => p.file === 'application/octet-stream')).toBe(true);
	await ctx.close();
});

test('„Später“: neues Konto ohne Verschlüsselung – Foto wartet auf dem Gerät mit Link zum Einrichten; eingerichtet geht es verschlüsselt hoch', async ({ page }) => {
	const db = await setup(page);
	await page.goto('/koerper');
	await expect(page.getByRole('heading', { level: 1, name: 'Körper' })).toBeVisible();
	await expect(page.getByTestId('photos-link')).toBeVisible();
	await page.goto('/koerper/fotos');
	const hint = page.getByTestId('photos-vault');
	await expect(hint).toContainText('Bis du die Verschlüsselung einrichtest, bleiben Fotos nur auf diesem Gerät.');
	await expect(hint.getByRole('link', { name: 'Verschlüsselung einrichten' })).toHaveAttribute('href', '/einstellungen/sicherheit');
	// Link als eigene Zeile, nicht im Fließtext (Korrektur B2, B34)
	expect(await hint.getByRole('link', { name: 'Verschlüsselung einrichten' }).evaluate((a) => a.closest('p'))).toBeNull();
	await addPhoto(page);
	await expect(page.getByText('Foto auf diesem Gerät gespeichert.')).toBeVisible();
	await expect.poll(() => queueSize(page)).toBe(1);
	expect(db.photoPosts || 0).toBe(0);

	// Auf einem anderen Gerät eingerichtet, hier entsperrt: der Abgleich der Anmeldung beim Start bringt e2e_on
	Object.assign(db.user, { e2e_on: true, crypt: VEC.crypt });
	await unlock(page);
	await page.goto('/koerper');
	await page.getByTestId('photos-link').click();
	await expect(page.getByRole('heading', { level: 1, name: 'Fotos' })).toBeVisible();
	await expect.poll(() => db.photos.length).toBe(1);
	await expect.poll(() => queueSize(page)).toBe(0);
	await expect(page.getByTestId('photos-vault')).toHaveCount(0);
	expect(db.photoParts.map((p) => p.file)).toEqual(['application/octet-stream']);
	expect(db.photos[0].enc.kid).toBe(VEC.kid);
});

test('Einschalten: alte Fotos werden verschlüsselt umgeladen und gelöscht, mit Fortschritt und ohne Duplikat', async ({ page }) => {
	const db = await setup(page, { created: LEGACY_AT });
	const bytes = await canvasJpeg(page, 360, 480);
	for (const [i, date] of ['2026-10-01', '2026-11-01'].entries()) {
		const id = `photo${String(i + 1).padStart(10, '0')}`;
		db.photos.push({ id, collectionId: 'pbc_body_photos', collectionName: 'body_photos', user: VEC.uid, client_id: `c${i}`, date, pose: i ? 'seite' : 'vorne', width: 1200, height: 1600, file: `foto_${id}.jpg`, thumb: `vorschau_${id}.jpg`, enc: null, created: `${date} 10:00:00.000Z` });
		db.photoFiles[`foto_${id}.jpg`] = bytes;
		db.photoFiles[`vorschau_${id}.jpg`] = bytes;
	}
	await page.goto('/koerper/fotos');
	await expect(tiles(page)).toHaveCount(1); // Ansicht „Vorne“
	expect(db.photoParts || []).toEqual([]);

	// eingeschaltet (auf diesem oder einem anderen Gerät), Gerät entsperrt
	Object.assign(db.user, { e2e_on: true, crypt: VEC.crypt });
	db.slowFiles = 300;
	await unlock(page);
	await page.reload();
	await expect(page.getByTestId('photos-converting')).toHaveText(/^Fotos werden verschlüsselt: [0-2] von 2$/);
	await expect.poll(() => db.photos.map((p) => p.client_id).sort()).toEqual(['c0-e', 'c1-e']);
	await expect(page.getByTestId('photos-converting')).toHaveCount(0);
	expect(db.photoDeletes.sort()).toEqual(['c0', 'c1']);
	expect(db.photos.every((p) => p.enc?.kid === VEC.kid)).toBe(true);
	expect(db.photos.find((p) => p.client_id === 'c1-e')).toMatchObject({ date: '2026-11-01', pose: 'seite' });
	for (const b of sealedFiles(db)) expect(jpegStart(b)).toBe(false);
	db.slowFiles = 0;
	await expect(tiles(page)).toHaveCount(1);
	await expect(tiles(page).first().locator('img')).toBeVisible();
	const posts = db.photoPosts;
	await page.reload();
	await expect(tiles(page).first().locator('img')).toBeVisible();
	expect(db.photoPosts).toBe(posts); // nichts doppelt
});

test('Nach dem Zurücksetzen: „Nicht mehr lesbar“ mit Löschen nach Rückfrage; Vergleich nur mit lesbaren Fotos', async ({ page }) => {
	const db = await setup(page, { e2e_on: true, crypt: VEC.crypt });
	await unlock(page);
	await page.goto('/koerper/fotos');
	await addPhoto(page);
	await expect.poll(() => db.photos.length).toBe(1);
	await addPhoto(page);
	await expect.poll(() => db.photos.length).toBe(2);
	await page.getByRole('radio', { name: 'Vergleich' }).click();
	for (const b of await page.getByRole('list', { name: 'Auswahl für den Vergleich' }).getByRole('button').all()) await b.click();
	await expect(page.locator('.stage')).toBeVisible();

	// Zurückgesetzt und neu eingerichtet (F-E5): der alte Schlüssel ist weg, die Fotos lassen sich nicht mehr öffnen
	Object.assign(db.user, { crypt: { ...VEC.crypt, kid: OTHER_KID } });
	await page.reload();
	await page.getByRole('radio', { name: 'Raster' }).click();
	const dead = tiles(page).first();
	await expect(dead).toHaveAccessibleName(/, nicht mehr lesbar$/);
	await expect(dead.getByText('Nicht mehr lesbar')).toBeVisible();
	await page.getByRole('radio', { name: 'Vergleich' }).click();
	await expect(page.locator('.stage')).toHaveCount(0);

	// Review P4-7: Gerät mit dem neuen Schlüssel entsperrt – kein Sperr-Hinweis, Texte nach dem Grund
	await unlock(page, OTHER_KID);
	await page.reload();
	await page.getByRole('radio', { name: 'Raster' }).click();
	await expect(dead).toHaveAccessibleName(/, nicht mehr lesbar$/);
	await expect(page.getByTestId('photos-vault')).toHaveCount(0);
	await page.getByRole('radio', { name: 'Vergleich' }).click();
	await expect(page.getByTestId('compare-none')).toHaveText('Vergleichen geht ab zwei lesbaren Fotos derselben Ansicht.');
	await expect(page.getByText('Erst auf diesem Gerät entsperren.')).toHaveCount(0);
	// „Alle Fotos sichern“ ohne lesbares Foto: gesperrt mit neutralem Hinweis statt Fehler
	await expect(page.getByRole('button', { name: 'Alle Fotos sichern' })).toBeDisabled();
	await expect(page.getByText('Keine lesbaren Fotos zum Sichern.')).toBeVisible();
	await expect(page.getByRole('alert')).toHaveCount(0);
	await page.getByRole('radio', { name: 'Raster' }).click();
	await dead.click();
	const sheet = page.getByRole('dialog', { name: 'Foto' });
	await expect(sheet.getByText('Dieses Foto lässt sich nicht mehr entschlüsseln')).toBeVisible();
	await expect(sheet.getByRole('button', { name: 'Ändern' })).toBeDisabled(); // nur noch Löschen
	await sheet.getByRole('button', { name: 'Löschen' }).click();
	const ask = page.getByRole('dialog', { name: 'Foto löschen?' });
	await expect(ask).toBeVisible();
	expect(db.photos).toHaveLength(2); // erst nach der Rückfrage
	await ask.getByRole('button', { name: 'Foto löschen' }).click();
	await expect(page.getByText('Foto gelöscht.')).toBeVisible();
	await expect(tiles(page)).toHaveCount(1);
	await expect.poll(() => db.photos.length, { timeout: 8000 }).toBe(1); // am Server erst nach 5 s (Rückgängig)
});

for (const [w, h] of [[390, 844], [360, 640]]) {
	for (const scheme of ['light', 'dark']) {
		test(`Gesperrt und nicht mehr lesbar bei ${w} px (${scheme}): kein waagrechter Scroll, Kacheln lesbar`, async ({ page }) => {
			await page.setViewportSize({ width: w, height: h });
			await page.emulateMedia({ colorScheme: scheme });
			const db = await setup(page, { e2e_on: true, crypt: VEC.crypt });
			await unlock(page);
			await page.goto('/koerper/fotos');
			await addPhoto(page);
			await expect.poll(() => db.photos.length).toBe(1);
			// Seite erst weg: Eine noch laufende Abfrage des Kontos holte sonst schon den neuen Schlüssel, das Gerät wäre
			// dann beim Öffnen gesperrt („Entsperren“), statt den fremden Schlüssel erst hier zu sehen
			await page.goto('about:blank');
			db.user.crypt = { ...VEC.crypt, kid: OTHER_KID };
			await page.goto('/koerper/fotos');
			await expect(tiles(page).first().getByText('Nicht mehr lesbar')).toBeVisible();
			db.user.crypt = VEC.crypt;
			await page.evaluate(() => new Promise((r) => { const d = indexedDB.deleteDatabase('tl-vault'); d.onsuccess = d.onerror = d.onblocked = () => r(); }));
			await page.reload();
			await expect(tiles(page).first().getByText('Entsperren')).toBeVisible();
			await expect(page.getByTestId('photos-vault')).toBeVisible();
			const scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
			expect(scroll).toBeLessThanOrEqual(0);
			const box = await tiles(page).first().getByText('Entsperren').boundingBox();
			const tile = await tiles(page).first().boundingBox();
			expect(box.x).toBeGreaterThanOrEqual(tile.x);
			expect(box.x + box.width).toBeLessThanOrEqual(tile.x + tile.width + 0.5);
		});
	}
}

// KRYPT-02: Ein anderes Gerät hat den Schlüssel neu erzeugt, dieses kennt nur den alten. Vorher stand hier „nur noch löschen“.
test('Schlüssel anderswo neu erzeugt: Foto steht als verschlüsselt da, nie als „nicht mehr lesbar“', async ({ page }) => {
	const db = await setup(page, { e2e_on: true, crypt: VEC.crypt });
	await unlock(page);
	await page.goto('/koerper/fotos');
	await addPhoto(page);
	await expect.poll(() => db.photos.length).toBe(1);
	await page.goto('/koerper');
	db.photos[0].enc = { ...db.photos[0].enc, kid: OTHER_KID };
	db.user.crypt = { ...VEC.crypt, kid: OTHER_KID };
	const seen = page.evaluate(() => new Promise((resolve) => {
		let dead = false;
		const look = () => { dead ||= /nicht mehr lesbar/i.test(document.body.innerHTML); };
		new MutationObserver(look).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
		setTimeout(() => resolve(dead), 3000);
	}));
	await page.getByRole('link', { name: /Fortschrittsfotos/ }).click(); // ohne Neuladen: der alte Stand steht noch im Speicher
	// weder „nur noch löschen“ noch „Entsperren“ (hilft hier nicht), solange der Stand der Verschlüsselung alt ist
	await expect(tiles(page).first()).toHaveAccessibleName(/verschlüsselt|gesperrt|entsperren|wird geprüft/i);
	expect(await seen).toBe(false);
});

// 29. 12. 2026: Solange der Stand der Verschlüsselung nicht geholt ist, heißt ein Foto mit fremdem Schlüssel „Wird geprüft“
// (Entsperren hülfe nicht, das Gerät ist entsperrt); danach folgen Kachel und offenes Sheet dem Ergebnis.
test('Foto mit fremdem Schlüssel: „Wird geprüft“, bis der Stand da ist, dann „Nicht mehr lesbar“ auch im offenen Sheet', async ({ page }) => {
	const db = await setup(page, { e2e_on: true, crypt: VEC.crypt });
	await unlock(page);
	await page.goto('/koerper/fotos');
	await addPhoto(page);
	await expect.poll(() => db.photos.length).toBe(1);
	db.photos[0].enc = { ...db.photos[0].enc, kid: OTHER_KID };
	let open;
	const held = new Promise((r) => (open = r));
	await page.route(/\/api\/collections\/users\/records\/.*fields=/, async (route) => { await held; await route.fallback(); });
	await page.reload();
	await expect(tiles(page).first()).toHaveAccessibleName(/, wird geprüft$/);
	await expect(page.getByRole('button', { name: 'Alle Fotos sichern' })).toBeDisabled();
	await tiles(page).first().click();
	const detail = page.getByRole('dialog');
	await expect(detail).toContainText('Ob dieses Foto hier zu sehen ist, prüft die App noch.');
	open();
	await expect(detail).toContainText('lässt sich nicht mehr entschlüsseln');
	await expect(detail.getByRole('button', { name: 'Ändern' })).toBeDisabled();
});
