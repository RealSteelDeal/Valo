import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetNewAccount, jpegMarkers, photoHasMeta } from '../helpers/mock-api.js';

// Fortschrittsfotos in der App (Paket 4, P4-6, Konzept koerper-p4.md 3.4): Foto mit EXIF-GPS aufnehmen → hochgeladene
// Bytes ohne Metadaten, Raster mit Datei-Token, offline wartend und ohne Duplikat nach Abbruch, Vergleich per Tastatur,
// Löschen mit Rückfrage, Kontowechsel löscht die Warteschlange, keine Vorschaubilder im Körper-Tab, sehr großes Foto,
// neue Konten mit Hinweis auf die Verschlüsselung (P4-7, fotos-vault.spec.js; seit F-E4 mit Link zum Einrichten), Datenschutz Fassung 8 (seit dem einen Topf Kraft/Ausdauer; Fassung 2 nannte die Fotos, Fassung 3 die Verschlüsselung, Fassung 4 die Pausen der Serie, Fassung 5 die Meilensteine, Fassung 6 den Schalter „Erfolge zeigen“, Fassung 7 „Dein Jahr“). Testbilder erzeugt der Browser (Verlauf), keine echten Fotos.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, locale: 'de-AT' });

/** JPEG aus einem Canvas-Verlauf (Base64). */
const canvasJpeg = (page, w, h, quality = 0.9) => page.evaluate(async ([w, h, q]) => {
	const c = new OffscreenCanvas(w, h);
	const x = c.getContext('2d');
	const g = x.createLinearGradient(0, 0, w, h);
	g.addColorStop(0, 'lightsteelblue');
	g.addColorStop(1, 'darkslategray');
	x.fillStyle = g;
	x.fillRect(0, 0, w, h);
	const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: q })).arrayBuffer());
	let s = '';
	for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
	return btoa(s);
}, [w, h, quality]).then((b) => Buffer.from(b, 'base64'));

const segment = (marker, payload) => Buffer.concat([Buffer.from([0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 0xff]), payload]);
/** Exif mit GPS-IFD (Breite „N“) und XMP mit Koordinaten direkt hinter SOI – wie ein Handyfoto mit Standort. */
function withGps(jpeg) {
	const tiff = Buffer.from([
		0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // big-endian, IFD0 bei 8
		0x00, 0x01, 0x88, 0x25, 0x00, 0x04, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x1a, 0x00, 0x00, 0x00, 0x00, // GPSInfo → 26
		0x00, 0x01, 0x00, 0x01, 0x00, 0x02, 0x00, 0x00, 0x00, 0x02, 0x4e, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00 // GPSLatitudeRef „N“
	]);
	const exif = segment(0xe1, Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]));
	const xmp = segment(0xe1, Buffer.from('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta><exif:GPSLatitude>47,0N</exif:GPSLatitude></x:xmpmeta>', 'latin1'));
	return Buffer.concat([jpeg.subarray(0, 2), exif, xmp, jpeg.subarray(2)]);
}

async function setup(page, { offline = () => false, preset = {} } = {}) {
	const db = await mockApi(page, { offline, preset: { ...presetRoutines(), ...preset } });
	await login(page);
	return db;
}
const addPhoto = async (page, trigger, buffer, name = 'IMG_0001.jpg') => {
	const chooser = page.waitForEvent('filechooser');
	await trigger.click();
	await (await chooser).setFiles({ name, mimeType: 'image/jpeg', buffer });
};
const tiles = (page) => page.locator('ul.grid:not(.pickgrid) .tile:not(.add)');
const queueSize = (page) => page.evaluate(() => new Promise((resolve) => {
	const r = indexedDB.open('tl-photos', 1);
	r.onupgradeneeded = () => r.result.createObjectStore('queue', { keyPath: 'client_id' });
	r.onsuccess = () => { const t = r.result.transaction('queue').objectStore('queue').count(); t.onsuccess = () => { r.result.close(); resolve(t.result); }; };
}));
const photoDbs = (page) => page.evaluate(async () => (await indexedDB.databases()).filter((d) => d.name === 'tl-photos').length);

/** Zwei bzw. mehr Fotos am Server mit erzeugten Dateien. */
async function presetPhotos(page, db, list) {
	const bytes = await canvasJpeg(page, 360, 480);
	for (const [i, p] of list.entries()) {
		const id = `photo${String(i + 1).padStart(10, '0')}`;
		const rec = { id, collectionId: 'pbc_body_photos', collectionName: 'body_photos', user: 'u1', client_id: `c${i}`, pose: 'vorne', width: 1200, height: 1600, file: `foto_${id}.jpg`, thumb: `vorschau_${id}.jpg`, enc: null, created: `${p.date} 10:00:00.000Z`, ...p };
		db.photos.push(rec);
		db.photoFiles[rec.file] = bytes;
		db.photoFiles[rec.thumb] = bytes;
	}
}

test('Foto mit EXIF-GPS aufnehmen: hochgeladen ohne Metadaten, Raster lädt mit Datei-Token, Körper-Tab ohne Vorschaubilder', async ({ page }) => {
	const db = await setup(page);
	await page.goto('/koerper');
	const link = page.getByTestId('photos-link');
	await expect(link).toContainText('Noch keine Fotos');
	await link.click();
	await expect(page.getByRole('heading', { level: 1, name: 'Fotos' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Noch keine Fotos' })).toBeVisible();
	await expect(page.locator('nav.tabbar [aria-current]')).toHaveAttribute('href', '/koerper');

	const src = withGps(await canvasJpeg(page, 2400, 3200));
	expect(photoHasMeta(src)).toBe(true);
	await addPhoto(page, page.getByRole('button', { name: 'Foto hinzufügen' }), src);
	const sheet = page.getByRole('dialog', { name: 'Foto speichern' });
	await expect(sheet.getByRole('img', { name: 'Vorschau des neuen Fotos' })).toBeVisible();
	await sheet.getByRole('radio', { name: 'Seite' }).click();
	await sheet.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Foto gespeichert.')).toBeVisible();
	await expect.poll(() => db.photos.length).toBe(1);
	await expect(page.getByRole('main').getByRole('radiogroup', { name: 'Ansicht' }).getByRole('radio', { name: 'Seite' })).toHaveAttribute('aria-checked', 'true');

	const rec = db.photos[0];
	expect(rec).toMatchObject({ user: 'u1', pose: 'seite', width: 1200, height: 1600 });
	expect(rec.client_id).toMatch(/^\d{14}-[0-9a-z]+$/);
	for (const k of ['file', 'thumb']) {
		const b = db.photoFiles[rec[k]];
		expect(photoHasMeta(b), k).toBe(false);
		expect(jpegMarkers(b).filter((m) => m === 0xe1 || m === 0xed), k).toEqual([]);
	}
	expect(db.photoFiles[rec.file].length).toBeLessThanOrEqual(3146752);
	expect(db.photoFiles[rec.thumb].length).toBeLessThanOrEqual(262144);
	await expect.poll(() => queueSize(page)).toBe(0);

	// Neu laden: Vorschaubild kommt vom Server, nur mit Token und als Object-URL
	await page.reload();
	await expect(tiles(page)).toHaveCount(0); // Vorgabe „Vorne“
	await page.getByRole('radiogroup', { name: 'Ansicht' }).getByRole('radio', { name: 'Seite' }).click();
	await expect(tiles(page)).toHaveCount(1);
	await expect(tiles(page).locator('img')).toHaveAttribute('src', /^blob:/);
	expect(db.fileTokens.length).toBeGreaterThan(0);
	expect(db.fileReads).toContain(rec.thumb);
	expect(db.fileReads).not.toContain(rec.file);
	await expect(page.locator('img[src*="token="]')).toHaveCount(0);

	// Detail: großes Bild, Datum/Ansicht ändern
	await tiles(page).first().click();
	const detail = page.getByRole('dialog', { name: 'Foto' });
	await expect(detail.getByRole('img', { name: /Foto vom/ })).toBeVisible();
	await detail.getByRole('button', { name: 'Ändern' }).click();
	const edit = page.getByRole('dialog', { name: 'Datum und Ansicht' });
	await edit.getByRole('radio', { name: 'Hinten' }).click();
	await edit.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByRole('dialog', { name: 'Foto' })).toContainText('Hinten');
	expect(db.photos[0].pose).toBe('hinten');

	// Körper-Tab: eine Zeile mit Anzahl, keine Bilder und kein Datei-Abruf
	const reads = db.fileReads.length;
	await page.goto('/koerper');
	await expect(page.getByTestId('photos-link')).toContainText('1 Foto');
	await expect(page.locator('main img')).toHaveCount(0);
	expect(db.fileReads.length).toBe(reads);
});

test('Offline aufnehmen: „wartet“, mit Netz hochgeladen; abgerissene Antwort ohne Duplikat', async ({ page, context }) => {
	let offline = false;
	const db = await setup(page, { offline: () => offline });
	const jpeg = await canvasJpeg(page, 900, 1200);
	await page.goto('/koerper/fotos');
	await expect(page.getByRole('heading', { name: 'Noch keine Fotos' })).toBeVisible();
	offline = true;
	await context.setOffline(true);
	await addPhoto(page, page.getByRole('button', { name: 'Foto hinzufügen' }), jpeg);
	await page.getByRole('dialog', { name: 'Foto speichern' }).getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Das Foto wartet auf diesem Gerät')).toBeVisible();
	await expect(tiles(page)).toHaveCount(1);
	await expect(tiles(page).first()).toContainText('wartet');
	await expect(tiles(page).first()).toHaveAttribute('aria-label', /noch nicht hochgeladen/);
	await expect(tiles(page).locator('img')).toHaveAttribute('src', /^blob:/);
	expect(db.photoPosts || 0).toBe(0);

	// Ohne Server (Gerät wieder online, Server nicht erreichbar): Hinweis, „Alle Fotos sichern“ gesperrt
	await context.setOffline(false);
	await page.reload();
	await expect(page.getByTestId('photos-offline')).toHaveText('Ohne Netz siehst du nur Fotos, die noch auf diesem Gerät warten.');
	await expect(page.getByRole('button', { name: 'Alle Fotos sichern' })).toBeDisabled();

	// Wieder online: Server legt an, die Antwort reißt ab → Foto wartet weiter; nächster Versuch findet es wieder
	db.cutPhotoUploads = 1;
	offline = false;
	await page.reload();
	await expect.poll(() => db.photos.length).toBe(1);
	await expect.poll(() => db.photoPosts).toBe(2); // zweiter Versuch (z. B. die Seite selbst) findet es über client_id
	await page.reload();
	await expect(tiles(page).first()).not.toContainText('wartet');
	await expect.poll(() => queueSize(page)).toBe(0);
	expect(db.photos).toHaveLength(1);
	expect(db.photoPosts).toBe(2);
});

test('Vergleich: nichts vorgewählt (L-V23), Plätze Vorher/Nachher, Schieber per Pfeiltasten, Auswahl wechselt', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
	const db = await setup(page);
	await presetPhotos(page, db, [{ date: '2026-09-01' }, { date: '2026-10-15' }, { date: '2026-11-20' }, { date: '2026-11-01', pose: 'seite' }]);
	await page.goto('/koerper/fotos');
	await expect(tiles(page)).toHaveCount(3);
	await page.getByRole('radiogroup', { name: 'Darstellung' }).getByRole('radio', { name: 'Vergleich' }).click();
	const pick = page.getByRole('list', { name: 'Auswahl für den Vergleich' });
	await expect(pick.getByRole('button', { pressed: true })).toHaveCount(0);
	await expect(page.getByTestId('compare-slots')).toContainText('Foto wählen');
	await expect(page.locator('.stage')).toHaveCount(0);
	// neueres zuerst gewählt: die App stellt trotzdem das ältere links als „Vorher“
	await pick.getByRole('button', { name: /20\. November 2026/ }).click();
	await pick.getByRole('button', { name: /1\. September 2026/ }).click();
	await expect(pick.getByRole('button', { pressed: true })).toHaveCount(2);
	await expect(page.getByTestId('compare-slots')).not.toContainText('Foto wählen');
	await expect(pick.getByRole('button', { name: /1\. September 2026/ })).toHaveAttribute('aria-pressed', 'true');
	await expect(pick.getByRole('button', { name: /20\. November 2026/ })).toHaveAttribute('aria-pressed', 'true');
	// Korrektur B9: gewählt getönt (N7) – Rand in --primary über dem Bild, Marke in --primary-soft; --ring nur für den Fokus
	const look = await pick.getByRole('button', { name: /1\. September 2026/ }).evaluate((el) => {
		const probe = (v) => { const i = document.createElement('i'); i.style.cssText = `display:none;color:var(${v})`; document.body.append(i); const c = getComputedStyle(i).color; i.remove(); return c; };
		const after = getComputedStyle(el, '::after');
		return { content: after.content, line: after.borderTopColor, primary: probe('--primary'), soft: probe('--primary-soft'), ink: probe('--primary-ink'), ring: probe('--ring'), shadow: getComputedStyle(el).boxShadow, mark: getComputedStyle(el.querySelector('.mark')).backgroundColor, check: getComputedStyle(el.querySelector('.mark')).color };
	});
	expect(look.content).not.toBe('none');
	expect(look.line).toBe(look.primary);
	expect(look.mark).toBe(look.soft);
	expect(look.check).toBe(look.ink);
	expect(look.shadow).not.toContain(look.ring);
	const stage = page.locator('.stage');
	await expect(stage.locator('img.layer')).toHaveCount(2);
	await expect(stage.locator('img.layer').first()).toHaveAttribute('alt', /1\. September 2026/); // links das ältere

	const slider = page.getByRole('slider', { name: 'Vergleich verschieben' });
	await slider.focus();
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('ArrowRight');
	await expect(slider).toHaveValue('52');
	await page.keyboard.press('Home');
	await expect(slider).toHaveValue('0');
	await expect(stage).toHaveAttribute('style', /--pos: 0%/);
	const box = await slider.boundingBox();
	expect(box.height).toBeGreaterThanOrEqual(44);

	// ein drittes ersetzt das zuerst gewählte (20.11.); links bleibt das ältere
	await pick.getByRole('button', { name: /15\. Oktober 2026/ }).click();
	await expect(pick.getByRole('button', { name: /20\. November 2026/ })).toHaveAttribute('aria-pressed', 'false');
	await expect(stage.locator('img.layer').first()).toHaveAttribute('alt', /1\. September 2026/);
	await expect(stage.locator('img.layer').nth(1)).toHaveAttribute('alt', /15\. Oktober 2026/);

	// nur ein Foto „Seite“: kein Vergleich
	await page.getByRole('radiogroup', { name: 'Ansicht' }).getByRole('radio', { name: 'Seite' }).click();
	await expect(page.getByText('Vergleichen geht ab zwei Fotos derselben Ansicht.')).toBeVisible();
});

test('Löschen mit Rückfrage im selben Sheet, Fokus auf „Abbrechen“; wartendes Foto nur auf dem Gerät', async ({ page, context }) => {
	const db = await setup(page);
	await presetPhotos(page, db, [{ date: '2026-10-01' }, { date: '2026-11-01' }]);
	await page.goto('/koerper/fotos');
	await page.getByRole('button', { name: /Foto vom 1\. Oktober 2026/ }).click();
	const detail = page.getByRole('dialog', { name: 'Foto' });
	// gleiche Schriftstärke wie „Ändern“ und „Sichern“ (Korrektur B2, B33)
	const weights = await detail.locator('.acts button').evaluateAll((bs) => bs.map((b) => getComputedStyle(b).fontWeight));
	expect(new Set(weights).size).toBe(1);
	await detail.getByRole('button', { name: 'Löschen' }).click();
	const ask = page.getByRole('dialog', { name: 'Foto löschen?' });
	await expect(ask).toContainText('am Konto und auf diesem Gerät gelöscht. Das kannst du danach kurz rückgängig machen.');
	await expect(ask.getByRole('button', { name: 'Abbrechen' })).toBeFocused();
	await expect(page.getByRole('dialog')).toHaveCount(1); // kein zweites Sheet
	await ask.getByRole('button', { name: 'Foto löschen' }).click();
	// Löschen mit Rückgängig (C4): sofort weg, am Server erst nach 5 s; Rückgängig holt es zurück
	await expect(page.getByText('Foto gelöscht.')).toBeVisible();
	await expect(tiles(page)).toHaveCount(1);
	expect(db.photos).toHaveLength(2);
	await page.getByRole('button', { name: /Rückgängig/ }).click();
	await expect(tiles(page)).toHaveCount(2);
	await page.waitForTimeout(5500);
	expect(db.photos).toHaveLength(2);
	await page.getByRole('button', { name: /Foto vom 1\. Oktober 2026/ }).click();
	await page.getByRole('dialog', { name: 'Foto' }).getByRole('button', { name: 'Löschen' }).click();
	await page.getByRole('dialog', { name: 'Foto löschen?' }).getByRole('button', { name: 'Foto löschen' }).click();
	await expect(tiles(page)).toHaveCount(1);
	await expect.poll(() => db.photos.map((p) => p.date), { timeout: 8000 }).toEqual(['2026-11-01']);
	expect(Object.keys(db.photoFiles)).toHaveLength(2);
	// nach den 5 s am Server gelöscht: kommt nicht zurück, obwohl die Seite ihren Serverstand nicht neu lädt
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-delete-wait') || '{}').wait?.length ?? 0)).toBe(0);
	await page.waitForTimeout(500);
	await expect(tiles(page)).toHaveCount(1);
	await expect(page.getByRole('button', { name: /Foto vom 1\. Oktober 2026/ })).toHaveCount(0);

	// Wartendes Foto: „auf diesem Gerät“
	await context.setOffline(true);
	await addPhoto(page, page.getByRole('button', { name: 'Foto hinzufügen' }), await canvasJpeg(page, 600, 800));
	await page.getByRole('dialog', { name: 'Foto speichern' }).getByRole('button', { name: 'Speichern' }).click();
	await page.getByRole('button', { name: /noch nicht hochgeladen/ }).click();
	await page.getByRole('dialog', { name: 'Foto' }).getByRole('button', { name: 'Löschen' }).click();
	await expect(page.getByRole('dialog', { name: 'Foto löschen?' })).toContainText('wird auf diesem Gerät gelöscht');
	await page.getByRole('dialog', { name: 'Foto löschen?' }).getByRole('button', { name: 'Foto löschen' }).click();
	await expect.poll(() => queueSize(page)).toBe(0);
	// wartendes Foto kommt mit Rückgängig samt Bild zurück in die Warteschlange
	await page.getByRole('button', { name: /Rückgängig/ }).click();
	await expect.poll(() => queueSize(page)).toBe(1);
	await page.getByRole('button', { name: /noch nicht hochgeladen/ }).click();
	await page.getByRole('dialog', { name: 'Foto' }).getByRole('button', { name: 'Löschen' }).click();
	await page.getByRole('dialog', { name: 'Foto löschen?' }).getByRole('button', { name: 'Foto löschen' }).click();
	await expect.poll(() => queueSize(page)).toBe(0);
	await context.setOffline(false);
});

test('Kontowechsel und Abmelden: wartende Fotos zählen bei der Nachfrage, die Warteschlange wird gelöscht', async ({ page, context }) => {
	let offline = false;
	await setup(page, { offline: () => offline });
	const jpeg = await canvasJpeg(page, 600, 800);
	await page.goto('/koerper/fotos');
	await context.setOffline(true);
	await addPhoto(page, page.getByRole('button', { name: 'Foto hinzufügen' }), jpeg);
	await page.getByRole('dialog', { name: 'Foto speichern' }).getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(() => queueSize(page)).toBe(1);

	// Abmelden fragt nach (Server nicht erreichbar: bleibt wartend)
	offline = true;
	await context.setOffline(false);
	await page.goto('/einstellungen');
	await page.getByRole('button', { name: 'Abmelden' }).click();
	await expect(page.getByRole('dialog', { name: 'Trotzdem abmelden?' })).toContainText('ein Fortschrittsfoto');
	await page.getByRole('dialog', { name: 'Trotzdem abmelden?' }).getByRole('button', { name: 'Abbrechen' }).click();
	expect(await queueSize(page)).toBe(1);

	// Anderes Konto auf diesem Gerät (wie in konto.spec.js): Kontodaten samt tl-photos weg
	let loads = 0;
	const onLoad = () => loads++;
	await page.evaluate(() => localStorage.setItem('tl-owner', 'anderes-konto'));
	page.on('load', onLoad);
	await page.reload();
	await expect.poll(() => loads).toBe(2);
	page.off('load', onLoad);
	await expect.poll(() => photoDbs(page)).toBe(0);
});

test('Sehr großes Foto (6000 × 8000 px) wird verkleinert statt abzustürzen; unlesbares Format mit Meldung', async ({ page }) => {
	const db = await setup(page);
	const big = await canvasJpeg(page, 6000, 8000, 0.8);
	await page.goto('/koerper/fotos');
	await addPhoto(page, page.getByRole('button', { name: 'Foto hinzufügen' }), big, 'IMG_48MP.jpg');
	const sheet = page.getByRole('dialog', { name: 'Foto speichern' });
	await expect(sheet.getByRole('img', { name: 'Vorschau des neuen Fotos' })).toBeVisible({ timeout: 30000 });
	await sheet.getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(() => db.photos.length).toBe(1);
	expect(db.photos[0]).toMatchObject({ width: 1200, height: 1600 });
	expect(db.photoFiles[db.photos[0].file].length).toBeLessThanOrEqual(3146752);

	const chooser = page.waitForEvent('filechooser');
	await page.getByRole('button', { name: 'Foto hinzufügen' }).click();
	await (await chooser).setFiles({ name: 'IMG_0002.heic', mimeType: 'image/heic', buffer: Buffer.from('ftypheic-kein-lesbares-bild') });
	await expect(page.getByRole('alert')).toHaveText('Dieses Bildformat kann die App nicht lesen. Bitte ein JPEG- oder PNG-Foto wählen.');
	await expect(page.getByRole('dialog', { name: 'Foto speichern' })).toHaveCount(0);
});

test('Neues Konto ohne Verschlüsselung (seit F-E4): Link-Zeile und Seite mit Hinweis zum Einrichten, nichts hochgeladen', async ({ page }) => {
	const p = presetRoutines();
	const db = await setup(page, { preset: { ...p, consent: presetNewAccount().consent, user: { ...presetNewAccount().user, notify: p.user?.notify } } });
	await page.goto('/koerper');
	await expect(page.getByRole('heading', { level: 1, name: 'Körper' })).toBeVisible();
	await expect(page.getByTestId('photos-link')).toBeVisible();
	await page.goto('/koerper/fotos');
	await expect(page.getByText('Fortschrittsfotos kommen für dein Konto zusammen mit der Verschlüsselung auf dem Gerät.')).toHaveCount(0);
	const hint = page.getByTestId('photos-vault');
	await expect(hint).toContainText('Bis du die Verschlüsselung einrichtest, bleiben Fotos nur auf diesem Gerät.');
	await expect(hint.getByRole('link', { name: 'Verschlüsselung einrichten' })).toHaveAttribute('href', '/einstellungen/sicherheit');
	await expect(page.locator('input[type=file]')).toHaveCount(1);
	expect(db.photoPosts || 0).toBe(0);
});

test('Datenschutz Fassung 24: Änderungsliste nennt den Ø Puls aus Health und den Kalender; Kraftziele, Apples Push-Dienst, ergänzte Angaben, Mailversand, laufende Einheit, Passkeys, Cloudflare, Monatsaufgabe, Erfolge, Meilensteine, Verschlüsselung und Fotos stehen weiter im Text', async ({ page }) => {
	await mockApi(page);
	await page.goto('/datenschutz');
	// Die Seite zeigt die Liste der Fassung 24 (1. 1. 2027); die älteren Fassungen 2–23
	// (u. a. Fotos, Verschlüsselung, Erfolge, „sonstige Aktivitäten“, Monatsaufgabe, Passkeys, laufende Einheit) prüft consentText.test.js
	await page.getByText('Neu in Fassung 24').click();
	const list = page.getByTestId('policy-changes');
	await expect(list).toContainText('Bei einer sonstigen Aktivität kannst du den Ø Puls aus Apple Health holen');
	await expect(page.getByText(/^Puls aus Apple Health kommt nur, wenn du ihn selbst holst/)).toBeVisible();
	await expect(list).toContainText('Kalender beim Planen.');
	await expect(list).toContainText('speichert sie nicht und schickt sie nicht an den Server');
	await expect(page.getByText(/In der iPhone-App stellt Apples Push-Dienst Erinnerungen und den Wochenrückblick zu/)).toBeVisible();
	await expect(page.getByText(/dein Soll je Woche und ab wann welches galt; welche Scheiben du hast/)).toBeVisible();
	await expect(page.getByText(/deine Ziele je Übung \(Gewicht, Wiederholungen oder Sekunden\)/)).toBeVisible();
	await expect(page.getByText(/^Der Mail-Dienst des Betreibers stellt als Auftragsverarbeiter E-Mails des Servers zu/)).toBeVisible();
	await expect(page.getByText(/Andere Konten sehen sie nicht\./).first()).toBeVisible();
	await expect(page.getByText(/→/)).toHaveCount(0); // keine Pfeilketten mehr im Text (Wortliste)
	await expect(page.getByText(/die laufende Einheit, solange sie läuft, mit der Art des Geräts/)).toBeVisible();
	await expect(page.getByText(/je Passkey ein öffentlicher Schlüssel, eine Kennung, ein Name/)).toBeVisible();
	await expect(page.getByText(/^Cloudflare, Inc\. \(USA\) als Auftragsverarbeiter/)).toBeVisible();
	await expect(page.getByText(/welche Monatsaufgabe du gewählt hast/).first()).toBeVisible();
	await expect(page.getByText(/sonstige Aktivitäten \(Bewegung außerhalb deines Wochenplans\)/).first()).toBeVisible();
	await expect(page.getByText(/Pausen \(Beginn und Ende, je Woche die ausgesetzten Termine\) und ihr freiwilliger Grund \(Krank, Urlaub, Viel los oder Anderes\); welche Meilensteine dir schon gezeigt wurden \(Kennung und Datum\); ob dir Erfolge gezeigt werden \(an\/aus\); wann du „Dein Jahr“ zuletzt geöffnet hast/)).toBeVisible();
	await expect(page.getByText(/Angaben zu Körper und Gesundheit \(Trainingsprofil, Körperprofil, Körperdaten, Notizen zu Übungen, Tipp-Einstellungen, Grund einer Pause\) und Fortschrittsfotos verschlüsselt die App/)).toBeVisible();
});

// ——— Prüfung P4-6 (Code- und Design-Review) ———

test('Speichern-Sheet: „Speichern“ ohne Scrollen sichtbar (390 × 844, 390 × 664, 360 × 640)', async ({ page }) => {
	await setup(page);
	const jpeg = await canvasJpeg(page, 900, 1600); // hohes Bild
	for (const vp of [{ width: 390, height: 844 }, { width: 390, height: 664 }, { width: 360, height: 640 }]) {
		await page.setViewportSize(vp);
		await page.goto('/koerper/fotos');
		await addPhoto(page, page.getByRole('button', { name: 'Foto hinzufügen' }), jpeg);
		const sheet = page.getByRole('dialog', { name: 'Foto speichern' });
		await expect(sheet.getByRole('img', { name: 'Vorschau des neuen Fotos' })).toBeVisible();
		await page.waitForTimeout(600); // Sheet eingeblendet
		const box = await sheet.getByRole('button', { name: 'Speichern' }).boundingBox();
		expect(box.y + box.height, `${vp.width} × ${vp.height}`).toBeLessThanOrEqual(vp.height);
		const date = await sheet.getByLabel('Datum').boundingBox();
		expect(date.y + date.height, 'Datum ohne Scrollen').toBeLessThanOrEqual(box.y);
	}
});

test('Offline-Hinweis verschwindet nach dem Upload; „Foto gelöscht.“ blendet aus; Kopf ohne Serverstand nennt nur Wartende', async ({ page, context }) => {
	let offline = false;
	const db = await setup(page, { offline: () => offline });
	await presetPhotos(page, db, [{ date: '2026-09-01' }, { date: '2026-10-01' }, { date: '2026-11-01' }]);
	await page.goto('/koerper/fotos');
	await expect(tiles(page)).toHaveCount(3);
	await expect(page.locator('main .sub')).toHaveText(/^3 Fotos · seit September/);
	await context.setOffline(true);
	await addPhoto(page, page.getByRole('button', { name: 'Foto hinzufügen' }), await canvasJpeg(page, 600, 800));
	await page.getByRole('dialog', { name: 'Foto speichern' }).getByRole('button', { name: 'Speichern' }).click();
	const wait = page.getByText('Das Foto wartet auf diesem Gerät');
	await expect(wait).toBeVisible();
	await context.setOffline(false);
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect.poll(() => db.photos.length).toBe(4);
	await expect(wait).toHaveCount(0);

	// Löschen: Hinweis blendet nach einigen Sekunden aus
	await page.getByRole('button', { name: /Foto vom 1\. September 2026/ }).click();
	await page.getByRole('dialog', { name: 'Foto' }).getByRole('button', { name: 'Löschen' }).click();
	await page.getByRole('dialog', { name: 'Foto löschen?' }).getByRole('button', { name: 'Foto löschen' }).click();
	await expect(page.getByText('Foto gelöscht.')).toBeVisible();
	await expect(page.getByText('Foto gelöscht.')).toHaveCount(0, { timeout: 8000 });

	// Server nicht erreichbar, ein Foto wartet: keine Gesamtzahl, nur „1 Foto wartet“ – auch im Körper-Tab
	offline = true;
	await page.reload();
	await expect(page.getByTestId('photos-offline')).toBeVisible();
	await context.setOffline(true);
	await addPhoto(page, page.getByRole('button', { name: 'Foto hinzufügen' }), await canvasJpeg(page, 600, 800));
	await page.getByRole('dialog', { name: 'Foto speichern' }).getByRole('button', { name: 'Speichern' }).click();
	await expect(page.locator('main .sub')).toHaveText('1 Foto wartet');
	await context.setOffline(false);
	await page.goto('/koerper');
	await expect(page.getByTestId('photos-link')).toContainText('Fotos ansehen und vergleichen · 1 Foto wartet');
	await expect(page.getByTestId('photos-link')).not.toContainText(/^\s*Fortschrittsfotos\s*1 Foto\s*$/);

	// Zurück in den Vordergrund mit Netz (ohne „online“-Ereignis): Serverstand kommt, Löschen geht wieder
	await page.goto('/koerper/fotos');
	await expect(page.getByTestId('photos-offline')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Noch keine Fotos' })).toHaveCount(0);
	offline = false;
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
	await expect(page.getByTestId('photos-offline')).toHaveCount(0);
	await expect(page.locator('main .sub')).toHaveText(/^4 Fotos · seit Oktober/);
});

test('Vom Server abgewiesen: kein neuer Upload bei jedem Auslöser, „Erneut hochladen“ im Detail', async ({ page }) => {
	const db = await setup(page);
	// Grenze erreicht (z. B. offline aufgenommen, als 500 Fotos am Server lagen): der Server weist mit photo_limit ab
	let rejected = 0;
	let reject = true;
	await page.route(/\/api\/collections\/body_photos\/records(\?|$)/, (route) => {
		if (route.request().method() !== 'POST' || !reject) return route.fallback();
		rejected++;
		return route.fulfill({ status: 400, json: { status: 400, message: 'Failed to create record.', data: { user: { code: 'photo_limit', message: 'Ungültig' } } } });
	});
	await page.goto('/koerper/fotos');
	await addPhoto(page, page.getByRole('button', { name: 'Foto hinzufügen' }), await canvasJpeg(page, 600, 800));
	await page.getByRole('dialog', { name: 'Foto speichern' }).getByRole('button', { name: 'Speichern' }).click();
	await expect(tiles(page).first()).toContainText('nicht hochgeladen');
	expect(rejected).toBe(1);
	for (let i = 0; i < 3; i++) {
		await page.evaluate(() => { dispatchEvent(new Event('online')); document.dispatchEvent(new Event('visibilitychange')); });
	}
	await page.reload();
	await expect(tiles(page).first()).toContainText('nicht hochgeladen');
	await page.waitForTimeout(300);
	expect(rejected, 'abgewiesenes Foto wird nicht bei jedem Auslöser neu hochgeladen (bis zu 3 MB)').toBe(1);

	reject = false;
	await tiles(page).first().click();
	const detail = page.getByRole('dialog', { name: 'Foto' });
	await expect(detail.getByText('Höchstens 500 Fotos je Konto.')).toBeVisible();
	await detail.getByRole('button', { name: 'Erneut hochladen' }).click();
	await expect.poll(() => db.photos.length).toBe(1);
	expect(rejected).toBe(1);
});

test('Vergleich: Ziehen und Tippen auf der Bildfläche, Auswahl ohne Scrollen sichtbar, Linie mit Kontur', async ({ page }) => {
	const db = await setup(page);
	await presetPhotos(page, db, [{ date: '2026-09-01' }, { date: '2026-10-15' }, { date: '2026-11-20' }]);
	await page.setViewportSize({ width: 390, height: 844 }); // iPhone 12 ohne Safari-Leisten (Referenzgerät)
	await page.goto('/koerper/fotos');
	await page.getByRole('radiogroup', { name: 'Darstellung' }).getByRole('radio', { name: 'Vergleich' }).click();
	const pickList = page.getByRole('list', { name: 'Auswahl für den Vergleich' });
	// Erste Auswahlreihe über der TabBar (390 × 844), solange noch nichts gewählt ist
	const first = await pickList.getByRole('button').first().boundingBox();
	const bar = await page.locator('nav.tabbar').boundingBox();
	expect(first.y + first.height, 'erste Auswahlreihe ohne Scrollen').toBeLessThanOrEqual(bar.y);
	await pickList.getByRole('button', { name: /1\. September 2026/ }).click();
	await pickList.getByRole('button', { name: /20\. November 2026/ }).click();
	const stage = page.locator('.stage');
	await expect(stage.locator('img.layer')).toHaveCount(2);
	const slider = page.getByRole('slider', { name: 'Vergleich verschieben' });
	const s = await stage.boundingBox();
	// Tippen irgendwo auf das Bild setzt die Linie
	await page.touchscreen.tap(s.x + s.width * 0.25, s.y + s.height * 0.8);
	await expect(slider).toHaveValue('25');
	// waagrecht ziehen (Maus bzw. Finger, ein Pointer-Weg) führt sie mit, auch oben am Bildrand
	await page.mouse.move(s.x + s.width * 0.3, s.y + 10);
	await page.mouse.down();
	await page.mouse.move(s.x + s.width * 0.5, s.y + 12, { steps: 4 });
	await page.mouse.move(s.x + s.width * 0.75, s.y + 14, { steps: 4 });
	await page.mouse.up();
	await expect(slider).toHaveValue('75');
	await expect(stage).toHaveAttribute('style', /--pos: 75%/);
	expect(await stage.evaluate((el) => getComputedStyle(el).touchAction)).toBe('pan-y');
	expect(await page.locator('.stage .line').evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe('none');

});

test('Detail: „Ändern“ fokussiert die Ansicht statt des Datums, gleiche Schreibung in der Reihe; Sichern mit Hinweis und Abbrechen', async ({ page }) => {
	const db = await setup(page);
	await presetPhotos(page, db, [{ date: '2026-10-01' }, { date: '2026-11-01' }]);
	await page.goto('/koerper/fotos');
	await tiles(page).first().click();
	const detail = page.getByRole('dialog', { name: 'Foto' });
	const caseOf = (name) => detail.getByRole('button', { name }).evaluate((el) => getComputedStyle(el).textTransform);
	expect(await caseOf('Löschen')).toBe(await caseOf('Ändern'));
	await detail.getByRole('button', { name: 'Ändern' }).click();
	const edit = page.getByRole('dialog', { name: 'Datum und Ansicht' });
	await expect(edit.getByRole('radio', { name: 'Vorne' })).toBeFocused();
	expect(await page.evaluate(() => document.activeElement?.type)).not.toBe('date');
	await edit.getByRole('button', { name: 'Zurück' }).click();
	await page.keyboard.press('Escape');

	await page.getByRole('button', { name: 'Alle Fotos sichern' }).click();
	await expect(page.getByRole('button', { name: 'Fotos 1–2 sichern' })).toBeVisible();
	await expect(page.getByText('Bereit – antippen, um die Fotos zu teilen oder zu speichern.')).toBeVisible();
	await page.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(page.getByRole('button', { name: 'Alle Fotos sichern' })).toBeVisible();
});

// Der Kontoabgleich beim Start kommt oft an, während die ersten vier Vorschaubilder laden. Er leerte die Warteschlange, und
// die übrigen Kacheln blieben leer (2. 1. 2027)
test('Vorschaubilder: Der Kontoabgleich beim Start lässt keine Kachel leer', async ({ page }) => {
	const db = await setup(page);
	await presetPhotos(page, db, Array.from({ length: 9 }, (_, i) => ({ date: `2026-0${i + 1}-01` })));
	const late = (ms) => async (route) => { await new Promise((ok) => setTimeout(ok, ms)); await route.fallback(); };
	await page.route('**/api/files/token', late(600));
	await page.route('**/auth-refresh', late(300));
	await page.goto('/koerper/fotos');
	await expect(tiles(page)).toHaveCount(9);
	await expect(tiles(page).locator('img')).toHaveCount(9);
});
