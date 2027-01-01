// Teilen (P56-2, docs/konzepte/extras-p56.md 3.4): Teilkarte aus Zusammenfassung und Bearbeiten, gefangenes PNG
// 1080 × 1350, Whitelist, „Bild sichern“ ohne Teilen-Blatt, gesperrt mit ungespeicherten Änderungen.
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetSessions, startRoutine, endTraining, startEditing, openSummaryMore } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

// navigator.share/canShare ersetzen und die geteilte Datei mitschreiben
async function fakeShare(page, { fail = null } = {}) {
	await page.addInitScript((fail) => {
		navigator.canShare = (d) => !!d?.files?.length;
		navigator.share = async (d) => {
			if (fail) throw Object.assign(new Error('x'), { name: fail });
			const f = d.files[0];
			const bmp = await createImageBitmap(f);
			window.__shared = { name: f.name, type: f.type, w: bmp.width, h: bmp.height };
		};
	}, fail);
}

const sessions = () => presetSessions([
	{ started: '2026-11-20 16:00:00.000Z', title: 'Ganzkörper · Beine', sets: [{ key: 'bp', kg: 77.5, reps: 8 }] },
	{ started: '2026-12-01 16:00:00.000Z', title: 'Ganzkörper · Beine', duration_min: 52, sets: [{ key: 'bp', kg: 80, reps: 8 }, { key: 'bp', kg: 80, reps: 7 }], cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 20 }] }
]);

test('Bearbeiten: Bestwert-Karte teilen, Whitelist im Alt-Text, gesperrt mit ungespeicherten Änderungen', async ({ page }) => {
	await fakeShare(page);
	await mockApi(page, { preset: sessions() });
	await login(page);
	await page.goto('/verlauf?tab=einheiten'); // Auswertungsstand laden
	await page.goto('/einheiten/bearbeiten?id=ps1');
	await startEditing(page);
	const btn = page.getByRole('button', { name: 'Als Bild teilen' });
	await btn.click();
	const sheet = page.getByRole('dialog', { name: 'Teilen' });
	const img = sheet.locator('img[data-share-preview]');
	await expect(img).toHaveAttribute('alt', /Kraft · Ganzkörper · Beine · 52\smin · 2 Sätze · 20\smin Ausdauer · Neuer Bestwert: Beinpresse 80\skg × 8/);
	await expect(sheet).toContainText('Ohne Puls, Körperdaten und Profil.');
	await sheet.getByRole('radio', { name: 'Bestwert' }).click();
	await expect(img).toHaveAttribute('alt', /Neuer Bestwert · Beinpresse · 80\skg × 8 · vorher 77,5\skg/);
	await sheet.getByRole('radio', { name: 'Einheit' }).click();
	await sheet.getByText('Routinenname').click();
	await expect(img).not.toHaveAttribute('alt', /Ganzkörper/);
	await sheet.getByRole('button', { name: 'Als Bild teilen' }).click();
	await expect.poll(() => page.evaluate(() => window.__shared)).toEqual({ name: 'valo-einheit-2026-12-01.png', type: 'image/png', w: 1080, h: 1350 });
	const alt = await img.getAttribute('alt');
	expect(alt).not.toMatch(/Schulter|Puls|kcal|Anstrengung|\d{1,2}:\d{2}/);
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	// ungespeicherte Änderung: gesperrt mit Hinweis
	await page.getByLabel('Dauer (min)').fill('60');
	await expect(btn).toBeDisabled();
	await expect(page.getByText('Erst speichern, dann teilen.')).toBeVisible();
});

test('Zusammenfassung: Teilen ohne Teilen-Blatt heißt „Bild sichern“ und lädt herunter', async ({ page }) => {
	await page.addInitScript(() => { delete Navigator.prototype.canShare; delete Navigator.prototype.share; });
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await endTraining(page);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page.locator('main.done h1').waitFor();
	await expect(page.getByRole('link', { name: 'Fertig' })).toBeVisible();
	await openSummaryMore(page); // „Ein Blick“: Teilen unter „Alles zur Einheit“
	await page.getByRole('button', { name: 'Teilen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Teilen' });
	await expect(sheet.locator('img[data-share-preview]')).toBeVisible();
	await expect(sheet.getByRole('radio', { name: 'Bestwert' })).toHaveCount(0); // keine echten Bestwerte
	const [dl] = await Promise.all([page.waitForEvent('download'), sheet.getByRole('button', { name: 'Bild sichern' }).click()]);
	expect(dl.suggestedFilename()).toMatch(/^valo-einheit-\d{4}-\d{2}-\d{2}\.png$/);
});

test('Abgebrochenes Teilen bleibt still, ein Fehler bietet „Bild sichern“', async ({ page }) => {
	await fakeShare(page, { fail: 'NotAllowedError' });
	await mockApi(page, { preset: sessions() });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=ps1');
	await startEditing(page);
	await page.getByRole('button', { name: 'Als Bild teilen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Teilen' });
	await expect(sheet.locator('img[data-share-preview]')).toBeVisible();
	await sheet.getByRole('button', { name: 'Als Bild teilen' }).click();
	await expect(sheet.getByText('Teilen ging nicht. Mit „Bild sichern“ lädst du das Bild stattdessen herunter.')).toBeVisible();
	await expect(sheet.getByRole('button', { name: 'Bild sichern' })).toBeVisible();
});

test('iPhone-App ohne Teilen-Blatt für Dateien: kein Einstieg', async ({ page }) => {
	await page.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' }; delete Navigator.prototype.canShare; });
	await mockApi(page, { preset: sessions() });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=ps1');
	await startEditing(page);
	await expect(page.getByRole('button', { name: 'Einheit löschen' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Als Bild teilen' })).toHaveCount(0);
});

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`Sheet bei ${width} px ${scheme}: kein Querscrollen, Hauptaktion sichtbar`, async ({ page }) => {
			await page.setViewportSize({ width, height: 844 });
			await page.emulateMedia({ colorScheme: scheme });
			await fakeShare(page);
			await mockApi(page, { preset: sessions() });
			await login(page);
			await page.goto('/einheiten/bearbeiten?id=ps1');
			await startEditing(page);
			await page.getByRole('button', { name: 'Als Bild teilen' }).click();
			const sheet = page.getByRole('dialog', { name: 'Teilen' });
			await expect(sheet.locator('img[data-share-preview]')).toBeVisible();
			await expect(sheet.getByRole('button', { name: 'Als Bild teilen' })).toBeInViewport();
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		});
	}
}

test('Bild lässt sich nicht erstellen: Hinweis statt stumm gesperrtem Knopf', async ({ page }) => {
	await fakeShare(page);
	await page.addInitScript(() => { HTMLCanvasElement.prototype.toBlob = function (cb) { cb(null); }; });
	await mockApi(page, { preset: sessions() });
	await login(page);
	await page.goto('/verlauf?tab=einheiten');
	await page.goto('/einheiten/bearbeiten?id=ps1');
	await startEditing(page);
	await page.getByRole('button', { name: 'Als Bild teilen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Teilen' });
	await expect(sheet.getByText('Das Bild ließ sich nicht erstellen.')).toBeVisible();
	await expect(sheet.getByRole('button', { name: 'Als Bild teilen' })).toBeDisabled();
});

// Test-Lücke BAUST-18: Während ein Bild entsteht, ändert sich die Auswahl; es zählt die letzte
test('Schnell umgeschaltet: geteilt wird das Bild der letzten Wahl', async ({ page }) => {
	await fakeShare(page);
	// Jedes fertige PNG merken, das erste künstlich verspätet: käme es an, überschriebe es das neuere
	await page.addInitScript(() => {
		const real = HTMLCanvasElement.prototype.toBlob;
		let n = 0;
		HTMLCanvasElement.prototype.toBlob = function (cb, ...args) {
			const late = n++ === 1 ? 800 : 0;
			return real.call(this, (b) => setTimeout(() => cb(b), late), ...args);
		};
	});
	await mockApi(page, { preset: sessions() });
	await login(page);
	await page.goto('/verlauf?tab=einheiten');
	await page.goto('/einheiten/bearbeiten?id=ps1');
	await startEditing(page);
	await page.getByRole('button', { name: 'Als Bild teilen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Teilen' });
	const img = sheet.locator('img[data-share-preview]');
	await expect(img).toBeVisible();
	await sheet.getByRole('radio', { name: 'Bestwert' }).click(); // dieses Bild kommt verspätet
	await sheet.getByRole('radio', { name: 'Einheit' }).click();
	await page.waitForTimeout(1200);
	await expect(img).toHaveAttribute('alt', /Kraft · Ganzkörper · Beine/);
	expect(await img.evaluate((i) => [i.complete, i.naturalWidth, i.naturalHeight])).toEqual([true, 1080, 1350]); // kein zurückgezogenes Bild
	await sheet.getByRole('button', { name: 'Als Bild teilen' }).click();
	await expect.poll(() => page.evaluate(() => window.__shared?.name)).toBe('valo-einheit-2026-12-01.png');
});
