import { test, expect, devices } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';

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
	await expect(page.getByText(/liegen derzeit unverschlüsselt am Server/)).toBeVisible();
	const facts = page.locator('dl.facts');
	await expect(facts.locator('dd')).toHaveText(['Angaben folgen', 'Angaben folgen', 'Angaben folgen', 'Angaben folgen']);
	// Mock ohne Hoster-Angabe: die längere Frist ist unbekannt → keine zu kurze Zahl
	await expect(page.getByTestId('backups')).toHaveText('Sicherungen: Angaben folgen.');
	await expect(page.getByText(/Endfassung dieser Erklärung wird mit einer Fachperson geklärt/)).toBeVisible();
	await expect(page.getByText(/^Fassung 1 vom 5\. 12\. 2026/)).toBeVisible();
	// Tabelle „Auf deinem Gerät“: aufklappbar, mit Anmeldung und Kontodaten
	await page.getByText(/^Kontodaten \(\d+\)$/).click();
	await expect(page.getByText('pocketbase_auth', { exact: true })).toBeVisible();
	await expect(page.getByText('tl-outbox', { exact: true })).toBeVisible();
	// Zurück ohne Verlauf führt zum Login
	await page.goto('/datenschutz');
	await page.getByRole('button', { name: 'Zurück' }).click();
	await expect(page.getByRole('button', { name: 'Anmelden' })).toBeVisible();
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
	await expect(page.getByTestId('backups')).toHaveText('Sicherungen: Angaben folgen.');
});

test('Einstellungen → Über die App: Stand, Betreiber, Lizenzen, Bildnachweise; zurück in die Einstellungen', async ({ page }) => {
	const db = await mockApi(page);
	db.about = { ...db.about, ...OPERATOR, version: '0123456789abcdef0123456789abcdef01234567' };
	await login(page);
	await page.goto('/einstellungen');
	await page.getByRole('link', { name: /^Stand, Betreiber und Lizenzen/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Über die App' })).toBeVisible();
	await expect(page.locator('nav.tabbar, [data-tabbar]')).toHaveCount(0);
	await expect(page.locator('dl.facts').first().locator('dd').nth(1)).toHaveText('0123456');
	await expect(page.locator('dl.facts').first().locator('dd').first()).toHaveText(/^\d{1,2}\. \d{1,2}\. \d{4}, \d{2}:\d{2}$/);
	await expect(page.getByText('Beispiel Betrieb')).toBeVisible();
	await page.getByRole('link', { name: /^Lizenzen/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Lizenzen' })).toBeVisible();
	await expect(page.getByText('Lucide (Symbole)')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Lizenztext' }).first()).toHaveAttribute('href', '/fonts/OFL-inter.txt');
	await page.getByRole('link', { name: /^Bildnachweise/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Bildnachweise' })).toBeVisible();
	await page.goBack();
	await page.getByRole('button', { name: 'Zurück' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Über die App' })).toBeVisible();
	await page.getByRole('link', { name: /^Datenschutz/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Datenschutz' })).toBeVisible();
	await page.getByRole('button', { name: 'Zurück' }).click();
	await page.getByRole('button', { name: 'Zurück' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Einstellungen' })).toBeVisible();
	// Einstellungen → Datenschutz direkt
	await page.getByRole('link', { name: /^Datenschutz/ }).click();
	await expect(page).toHaveURL(/\/datenschutz$/);
});
