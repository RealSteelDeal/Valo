import { test, expect } from '@playwright/test';
import { mockApi, login, loginOnly, startRoutine, presetNewAccount } from '../helpers/mock-api.js';

// Melden (Bug/Idee, entschieden 9. 12. 2026): Sprechblase rechts oben auf jeder Seite inkl. Einheit, Sheet mit
// „Bug | Idee“, einem Textfeld und optionalem Bild; was automatisch mitgeht, lässt sich vor dem Senden aufklappen.

const bubble = (page) => page.getByRole('button', { name: 'Fehler oder Idee melden', exact: true }).and(page.locator('.tl-report'));
const sheet = (page) => page.getByRole('dialog', { name: 'Fehler oder Idee melden' });

// 1 × 1 px PNG: das Gerät macht daraus ein JPEG ohne Metadaten
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGP8z8Dwn4EIwESMolGFAGEzAg8Q3yJ7AAAAAElFTkSuQmCC', 'base64');

test('Sprechblase rechts oben auf jeder Seite, 44 px groß, neben dem Titel; nicht vor der Anmeldung', async ({ page }) => {
	await mockApi(page);
	await page.goto('/');
	await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
	await expect(bubble(page)).toHaveCount(0);
	await login(page);
	for (const width of [360, 390]) {
		await page.setViewportSize({ width, height: 760 });
		for (const path of ['/', '/plan', '/verlauf', '/koerper', '/einstellungen', '/einstellungen/training', '/koerper/fotos', '/plan/uebungen', '/einheiten/bearbeiten?neu', '/koerper/aktivitaet', '/datenschutz', '/ueber', '/gibt-es-nicht']) {
			await page.goto(path);
			const b = bubble(page);
			await expect(b, path).toBeVisible();
			const box = await b.boundingBox();
			expect(box.width, path).toBeGreaterThanOrEqual(44);
			expect(box.height, path).toBeGreaterThanOrEqual(44);
			// rechts oben: am rechten Rand, im ersten Bildschirmdrittel, auf Höhe des Titels
			expect(box.x + box.width, path).toBeGreaterThan(width - 24);
			expect(box.x + box.width, path).toBeLessThanOrEqual(width);
			const h1 = await page.locator('h1').first().boundingBox();
			if (path === '/gibt-es-nicht') {
				// Fehlerseite: der Titel steht mittig unter dem Symbol, die Sprechblase in der Ecke darüber
				expect(box.y, path).toBeLessThan(80);
			} else {
				expect(box.y, `${path} bei ${width}`).toBeLessThan(h1.y + h1.height);
				expect(box.y + box.height, `${path} bei ${width}`).toBeGreaterThan(h1.y);
			}
			// der Titel läuft nicht unter die Sprechblase
			const overlap = await page.evaluate(() => {
				const btn = document.querySelector('.tl-report').getBoundingClientRect();
				const h = document.querySelector('h1');
				const r = document.createRange();
				r.selectNodeContents(h);
				return [...r.getClientRects()].some((t) => t.right > btn.left + 8 && t.bottom > btn.top + 8 && t.top < btn.bottom - 8);
			});
			expect(overlap, `${path} bei ${width}: Titel unter der Sprechblase`).toBe(false);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true);
		}
	}
});

test('Bug melden aus der Einheit: Text, Technik und Zustand gehen mit, keine Trainingswerte', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await startRoutine(page);
	// Einheit (Prüfung B6, ruhige Einheit 18. 12. 2026): Melden steht im Sheet hinter dem ✕, nicht in der Kopfzeile
	await page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true }).click();
	await page.getByRole('dialog', { name: 'Einheit verwerfen?' }).getByRole('button', { name: 'Fehler oder Idee melden' }).click();
	const s = sheet(page);
	await expect(s).toBeVisible();
	await expect(s.getByRole('radio', { name: 'Fehler' })).toBeChecked();
	await expect(s.getByText('Geht nur an den Betreiber, ohne Daten zu Einheiten, Körper und Gesundheit.')).toBeVisible();
	// leer senden: Hinweis am Feld, nichts gesendet
	await s.getByRole('button', { name: 'Senden' }).click();
	await expect(s.getByRole('alert')).toHaveText('Bitte kurz beschreiben, worum es geht.');
	expect(db.reports || []).toHaveLength(0);
	await s.getByLabel('Was ist passiert?').fill('Der Timer bleibt bei 0:00 stehen.');
	await expect(s.getByRole('alert')).toHaveCount(0);
	// vor dem Senden aufklappbar: genau das geht mit
	await s.getByText('Was automatisch mitgeht').click();
	const ctx = s.getByTestId('report-context');
	await expect(ctx).toContainText('Seite');
	await expect(ctx).toContainText('/einheit');
	await expect(ctx).toContainText('Laufende Einheit');
	await expect(ctx).toContainText(/Kraft, \d+\smin, \d+ Blöcke/);
	await expect(ctx).toContainText('Keine seit dem Öffnen der App.');
	await s.getByRole('button', { name: 'Senden' }).click();
	await expect(s.getByText('Danke, der Fehler ist gemeldet.')).toBeVisible();
	expect(db.reports).toHaveLength(1);
	const r = db.reports[0];
	expect(r.kind).toBe('bug');
	expect(r.text).toBe('Der Timer bleibt bei 0:00 stehen.');
	expect(r.image).toBeNull();
	expect(Object.keys(r.context).sort()).toEqual(['errors', 'state', 'tech']);
	expect(r.context.tech.path).toBe('/einheit');
	expect(r.context.tech.platform).toBe('web');
	expect(r.context.state.live).toMatchObject({ kind: 'kraft', paused: false, ended: false });
	// nichts aus der Einheit selbst: keine Übungen, Gewichte, Eingaben
	const json = JSON.stringify(r.context);
	for (const word of ['Ganzkörper', 'Krafttag', 'inputs', 'sets"', 'kg', 'shoulder', 'tplKey', db.user.email]) expect(json, word).not.toContain(word);
	await s.getByRole('button', { name: 'Schließen' }).click();
	await expect(s).toHaveCount(0);
	// die Einheit läuft weiter
	await expect(page.locator('header.bar')).toBeVisible();
});

test('Idee mit Bild: Bild wird auf dem Gerät zum JPEG ohne Metadaten, Entwurf bleibt beim Schließen stehen', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await page.goto('/plan');
	await bubble(page).click();
	const s = sheet(page);
	await s.getByRole('radio', { name: 'Idee' }).click();
	await s.getByLabel('Was wünschst du dir?').fill('Eine Wochenübersicht zum Ausdrucken');
	// schließen und wieder öffnen: Art und Text stehen noch da
	await page.keyboard.press('Escape');
	await expect(s).toHaveCount(0);
	await page.locator('nav.tabbar').getByRole('link', { name: 'Verlauf' }).click();
	await bubble(page).click();
	await expect(s.getByRole('radio', { name: 'Idee' })).toBeChecked();
	await expect(s.getByLabel('Was wünschst du dir?')).toHaveValue('Eine Wochenübersicht zum Ausdrucken');
	await s.locator('input[type=file]').setInputFiles({ name: 'IMG_2026 Studio.png', mimeType: 'image/png', buffer: PNG });
	await expect(s.getByText('Bild angehängt')).toBeVisible();
	await expect(s.getByRole('img', { name: 'Angehängtes Bild' })).toBeVisible();
	await s.getByRole('button', { name: 'Senden' }).click();
	await expect(s.getByText('Danke, die Idee ist angekommen.')).toBeVisible();
	const r = db.reports[0];
	expect(r.kind).toBe('idea');
	expect(r.context.tech.path).toBe('/verlauf');
	expect(r.image[0]).toBe(0xff);
	expect(r.image[1]).toBe(0xd8);
	expect(r.image.includes(Buffer.from('Exif'))).toBe(false);
	// nach dem Senden ist der Entwurf leer
	await s.getByRole('button', { name: 'Schließen' }).click();
	await bubble(page).click();
	await expect(s.getByLabel('Was wünschst du dir?')).toHaveValue('');
	await expect(s.getByText('Bild angehängt')).toHaveCount(0);
});

test('Fehler der App stehen ohne Inhalte unter „Letzte Fehler“; Server-Fehler beim Senden auf Deutsch, Text bleibt', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await page.goto('/koerper');
	await expect(bubble(page)).toBeVisible(); // App gestartet: Fehler werden mitgeschrieben
	await page.evaluate(() => { setTimeout(() => { throw new TypeError('Wert „82,4 kg“ ungültig für lukas@example.com'); }, 0); });
	await page.waitForTimeout(100);
	await bubble(page).click();
	const s = sheet(page);
	await s.getByText('Was automatisch mitgeht').click();
	const ctx = s.getByTestId('report-context');
	await expect(ctx).toContainText('TypeError');
	await expect(ctx).toContainText('auf /koerper');
	await expect(ctx).not.toContainText('82,4');
	await expect(ctx).not.toContainText('lukas@example.com');
	await s.getByLabel('Was ist passiert?').fill('Speichern geht nicht');
	db.reportFail = 503;
	await s.getByRole('button', { name: 'Senden' }).click();
	await expect(s.getByRole('alert')).toHaveText('Server gerade nicht erreichbar. In ein paar Minuten noch einmal versuchen.');
	await expect(s.getByLabel('Was ist passiert?')).toHaveValue('Speichern geht nicht');
	db.reportFail = 0;
	await s.getByRole('button', { name: 'Senden' }).click();
	await expect(s.getByText('Danke, der Fehler ist gemeldet.')).toBeVisible();
	const e = db.reports[0].context.errors.find((x) => x.name === 'TypeError');
	expect(e.message).toBe('Wert […] ungültig für [E-Mail]');
	expect(e.path).toBe('/koerper');
});

test('Ohne Netz: Senden gesperrt mit Hinweis, mit Netz wieder frei', async ({ page, context }) => {
	let offline = false;
	const db = await mockApi(page, { offline: () => offline });
	await login(page);
	await bubble(page).click();
	const s = sheet(page);
	await s.getByLabel('Was ist passiert?').fill('Kein Netz im Keller');
	offline = true;
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await expect(s.getByRole('button', { name: 'Senden', exact: true })).toBeDisabled();
	await expect(s.getByText('Senden geht nur mit Netz.')).toBeVisible();
	offline = false;
	await context.setOffline(false);
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await s.getByRole('button', { name: 'Senden', exact: true }).click();
	await expect(s.getByText('Danke, der Fehler ist gemeldet.')).toBeVisible();
	expect(db.reports).toHaveLength(1);
});

test('Vor der Einwilligung keine Sprechblase (neues Konto ohne A)', async ({ page }) => {
	await mockApi(page, { preset: presetNewAccount({ consent: false }) });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/einwilligung/);
	await expect(page.locator('h1')).toBeVisible();
	await expect(bubble(page)).toHaveCount(0);
});

test('Desktop 1280 px: Sprechblase rechts oben im Inhalt, Sheet schwebt mittig', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await mockApi(page);
	await login(page);
	const b = bubble(page);
	await expect(b).toBeVisible();
	const main = await page.locator('main').first().boundingBox();
	const box = await b.boundingBox();
	expect(box.x + box.width).toBeLessThanOrEqual(main.x + main.width + 1);
	expect(box.x).toBeGreaterThan(main.x + main.width / 2);
	await b.click();
	const d = await sheet(page).boundingBox();
	expect(Math.round(d.width)).toBe(480);
});

// Test-Lücke BAUST-03: Schließen während des Sendens verwürfe den Entwurf, obwohl der Ausgang noch offen ist
test('Sheet während des Sendens schließen geht nicht; nach dem Fehlschlag ist der Text noch da', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await page.getByRole('button', { name: 'Fehler oder Idee melden' }).click();
	const s = sheet(page);
	await s.getByLabel('Was ist passiert?').fill('Der Ton fehlt.');
	db.reportFail = 500;
	let go;
	const held = new Promise((r) => (go = r));
	await page.route('**/api/report', async (route) => { await held; return route.fallback(); });
	await s.getByRole('button', { name: 'Senden' }).click();
	await page.keyboard.press('Escape');
	await page.mouse.click(20, 20); // neben das Sheet
	await page.waitForTimeout(700); // länger als das Ausblenden
	await expect(s).toBeVisible();
	go();
	await expect(s.getByRole('alert').or(s.locator('.msg')).first()).toBeVisible();
	await expect(s.getByLabel('Was ist passiert?')).toHaveValue('Der Ton fehlt.');
	await page.keyboard.press('Escape');
	await expect(s).toHaveCount(0);
});
