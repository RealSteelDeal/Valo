import { test, expect, devices } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';
import { EXERCISE_NAMES } from '../../src/lib/exerciseNames.js';
import { MEDIA_GAPS } from '../../src/lib/media.data.js';

// Freunde-Paket F3 (Konzept 3.7, 6.3, 9): Datenschutz und „Über die App“ öffentlich, ohne TabBar, Betreiberangaben
// und Sicherungsfrist zur Laufzeit aus /api/about; ohne Werte „Angaben folgen“.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const OPERATOR = { operator: { name: 'Beispiel Betrieb', contact: 'kontakt@example.org', place: 'Musterort' }, operator_ok: true, server_location: 'Deutschland (EU)' };

test('ohne Anmeldung erreichbar, ohne TabBar, Platzhalter ohne Umgebungswerte', async ({ page }) => {
	await mockApi(page);
	await page.goto('/');
	await page.getByRole('navigation', { name: 'Rechtliches' }).getByRole('link', { name: 'Datenschutz' }).click();
	await expect(page).toHaveURL(/\/datenschutz$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Datenschutz' })).toBeVisible();
	await expect(page.locator('nav.tabbar, [data-tabbar]')).toHaveCount(0);
	await expect(page.getByText(/Einheiten mit Puls, Schulterwert und Notiz sowie sonstige Aktivitäten liegen unverschlüsselt am Server/)).toBeVisible();
	// Abschnitt „Verschlüsselung“ (F-E4): was verschlüsselt ist, nur mit „einrichtest“; der lokale Cache in einem Satz
	const enc = page.getByTestId('encryption');
	await expect(enc).toContainText('sobald du die Verschlüsselung einrichtest');
	await expect(enc).toContainText('Der Server sieht, dass und wann du verschlüsselte Angaben speicherst');
	await expect(enc).toContainText('Auf deinem Gerät speichert die App deine Angaben lesbar');
	const facts = page.locator('dl.facts');
	await expect(facts.locator('dd')).toHaveText(['Angaben folgen', 'Angaben folgen', 'Angaben folgen', 'Angaben folgen']);
	// Mock ohne Hoster-Angabe: die längere Frist ist unbekannt → keine zu kurze Zahl
	await expect(page.getByTestId('backups')).toHaveText('Sicherungen: Angaben folgen.');
	await expect(page.getByText(/Endfassung dieser Erklärung wird mit einer Fachperson geklärt/)).toBeVisible();
	await expect(page.getByText(/^Fassung 18 vom 20\.12\.2026/)).toBeVisible();
	// Tabelle „Auf deinem Gerät“: aufklappbar, mit Anmeldung und Kontodaten
	await page.getByText(/^Kontodaten \(\d+\)$/).click();
	await expect(page.getByText('pocketbase_auth', { exact: true })).toBeVisible();
	await expect(page.getByText('tl-outbox', { exact: true })).toBeVisible();
	// seit F-E4 legt „Verschlüsselung einrichten“ bzw. „Entsperren“ den Schlüssel an: steht in der Liste
	await expect(page.getByText('tl-vault', { exact: true })).toBeVisible();
	// Zurück ohne Verlauf führt zum Login
	await page.goto('/datenschutz');
	await page.getByRole('button', { name: 'Zurück' }).click();
	await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
});

test('Werte aus /api/about: Betreiber, Standort, Sicherungsfrist = längere Frist', async ({ page }) => {
	const db = await mockApi(page);
	db.about = { ...db.about, ...OPERATOR, host_backup_days: 14 };
	await page.goto('/datenschutz');
	await expect(page.locator('dl.facts dd')).toHaveText(['Beispiel Betrieb', 'kontakt@example.org', 'Musterort', 'Deutschland (EU)']);
	await expect(page.getByTestId('backups')).toContainText('nach spätestens 14 Tagen überschrieben');
	// Hoster kürzer als PocketBase (täglich, 7 behalten): die längere Frist zählt
	db.about = { ...db.about, host_backup_days: 3 };
	await page.reload();
	await expect(page.getByTestId('backups')).toContainText('nach spätestens 7 Tagen überschrieben');
});

test('ohne Netz: Seite bleibt lesbar, Hinweis statt Betreiberangaben', async ({ page }) => {
	await mockApi(page, { offline: () => true });
	await page.goto('/datenschutz');
	await expect(page.getByRole('heading', { level: 1, name: 'Datenschutz' })).toBeVisible();
	await expect(page.getByText('Diese Angaben kommen vom Server; ohne Netz stehen sie hier nicht.')).toBeVisible();
	// ohne Netz nicht „Angaben folgen“: das hieße, der Betreiber habe noch nichts eingetragen (Review F3)
	await expect(page.locator('dl.facts dd')).toHaveText(Array(4).fill('ohne Netz nicht abrufbar'));
	await expect(page.getByTestId('backups')).toHaveText('Sicherungen: ohne Netz nicht abrufbar.');
	// /ueber genauso: Stand des Servers und Betreiber mit demselben Hinweis
	await page.goto('/ueber');
	await expect(page.getByRole('heading', { level: 1, name: 'Über die App' })).toBeVisible();
	await expect(page.getByText('Diese Angaben kommen vom Server; ohne Netz stehen sie hier nicht.')).toBeVisible();
	await expect(page.locator('dl.facts').nth(1).locator('dd')).toHaveText(Array(4).fill('ohne Netz nicht abrufbar'));
	await expect(page.locator('dl.facts').first().locator('dd').nth(1)).toHaveText('ohne Netz nicht abrufbar');
	await expect(page.getByText('Angaben folgen')).toHaveCount(0);
});

test('langsames Netz: bis zur Antwort „wird geladen …“ statt „Angaben folgen“', async ({ page }) => {
	const db = await mockApi(page);
	db.about = { ...db.about, ...OPERATOR, host_backup_days: 14 };
	let release;
	const gate = new Promise((r) => (release = r));
	await page.route(/\/api\/about/, async (route) => { await gate; await route.fulfill({ json: db.about }); });
	for (const path of ['/datenschutz', '/ueber']) {
		await page.goto(path);
		await expect(page.locator('dl.facts[aria-busy="true"]').first()).toBeVisible();
		await expect(page.getByText('wird geladen …').first()).toBeVisible();
		await expect(page.getByText('Angaben folgen')).toHaveCount(0);
		await expect(page.getByText('Diese Angaben kommen vom Server')).toHaveCount(0);
	}
	await expect(page.locator('dl.facts').first().locator('dd').nth(1)).toHaveText('wird geladen …');
	release();
	await expect(page.locator('dl.facts').nth(1).locator('dd')).toHaveText(['Beispiel Betrieb', 'kontakt@example.org', 'Musterort', 'Deutschland (EU)']);
	await expect(page.locator('dl.facts[aria-busy="true"]')).toHaveCount(0);
	await page.goto('/datenschutz');
	await expect(page.getByTestId('backups')).toContainText('nach spätestens 14 Tagen überschrieben');
});

test('Bildnachweise ohne Anmeldung: Übungsnamen statt Keys, kein Katalog im Speicher', async ({ page }) => {
	await mockApi(page);
	const catalogReads = [];
	page.on('request', (r) => { if (/\/api\/collections\/(exercises|templates)\//.test(r.url())) catalogReads.push(r.url()); });
	await page.goto('/');
	await page.getByRole('navigation', { name: 'Rechtliches' }).getByRole('link', { name: /Über die App/ }).click();
	await page.getByRole('link', { name: /^Bildnachweise/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Bildnachweise' })).toBeVisible();
	await expect(page.locator('#m-lz h3')).toContainText('Latzug');
	const heads = await page.locator('article.entry h3').allTextContents();
	expect(heads.length).toBeGreaterThan(50);
	const keys = new Set(Object.keys(EXERCISE_NAMES));
	for (const h of heads) for (const part of h.split(', ')) expect(keys.has(part), h).toBe(false);
	// Lücken mit Namen statt Kürzel; seit 18. 12. 2026 gibt es keine mehr, dann entfällt der Satz
	if (MEDIA_GAPS.length) for (const k of MEDIA_GAPS) await expect(page.locator('.gaps')).not.toContainText(new RegExp(`\\b${k}\\b`));
	else await expect(page.locator('.gaps')).toHaveCount(0);
	expect(await page.evaluate(() => localStorage.getItem('tl-catalog'))).toBeNull();
	expect(catalogReads).toEqual([]);
});

test('Einstellungen → Über die App: Stand, Betreiber, Lizenzen, Bildnachweise; zurück in die Einstellungen', async ({ page }) => {
	const db = await mockApi(page);
	db.about = { ...db.about, ...OPERATOR, version: '0123456789abcdef0123456789abcdef01234567' };
	await login(page);
	await page.goto('/einstellungen');
	// Seit E2 (Verschlanken N14) eine Zeile „Über die App“ unter „Konto“; Datenschutz, Lizenzen und Bildnachweise dort
	await expect(page.getByRole('link', { name: /^Datenschutz/ })).toHaveCount(0);
	await page.getByRole('link', { name: /^Über die App/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Über die App' })).toBeVisible();
	await expect(page.locator('nav.tabbar, [data-tabbar]')).toHaveCount(0);
	await expect(page.locator('dl.facts').first().locator('dd').nth(1)).toHaveText('0123456');
	await expect(page.locator('dl.facts').first().locator('dd').first()).toHaveText(/^\d{1,2}\.\d{1,2}\.\d{4}, \d{2}:\d{2}$/); // Datum ohne Leerzeichen (Korrektur B2, B19)
	await expect(page.getByText('Beispiel Betrieb')).toBeVisible();
	// Korrektur B2, B44: Link-Zeilen wie in den Einstellungen statt umrandeter Knöpfe
	for (const n of ['Datenschutz', 'Lizenzen', 'Bildnachweise']) await expect(page.getByRole('link', { name: new RegExp(`^${n}`) })).toHaveClass(/tl-acc-link/);
	await expect(page.locator('a.btn')).toHaveCount(0);
	await page.getByRole('link', { name: /^Lizenzen/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Lizenzen' })).toBeVisible();
	await expect(page.getByText('Lucide (Symbole)')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Lizenztext' }).first()).toHaveAttribute('href', '/fonts/OFL-inter.txt');
	await expect(page.getByRole('link', { name: /^Bildnachweise/ })).toHaveClass(/tl-acc-link/);
	await page.getByRole('link', { name: /^Bildnachweise/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Bildnachweise' })).toBeVisible();
	// Korrektur B2, B47: Links mit Abstand, Symbol inline hinter dem letzten Wort (nicht rechts mittig)
	const links = await page.locator('.links a').evaluateAll((els) => els.map((a) => { const r = a.getBoundingClientRect(); const i = a.querySelector('svg').getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(a.firstChild); const t = [...range.getClientRects()].at(-1); return { t: r.top, b: r.bottom, iconTop: i.top, lastTop: t.top, lastBottom: t.bottom }; }));
	for (let i = 1; i < links.length; i++) expect(links[i].t - links[i - 1].b).toBeGreaterThanOrEqual(4);
	for (const l of links) expect(l.iconTop >= l.lastTop - 2 && l.iconTop <= l.lastBottom).toBe(true);
	await page.goBack();
	await page.getByRole('button', { name: 'Zurück' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Über die App' })).toBeVisible();
	await page.getByRole('link', { name: /^Datenschutz/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Datenschutz' })).toBeVisible();
	// Korrektur B2, B48: Abschluss-Link mit Abschnittsabstand unter dem Entwurfs-Kasten
	const end = await page.getByRole('link', { name: 'Über die App', exact: true }).evaluate((a) => { const p = a.closest('p'); const box = p.previousElementSibling.getBoundingClientRect(); return p.getBoundingClientRect().top - box.bottom; });
	expect(end).toBeGreaterThanOrEqual(24);
	await page.getByRole('button', { name: 'Zurück' }).click();
	await page.getByRole('button', { name: 'Zurück' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Einstellungen' })).toBeVisible();
});
