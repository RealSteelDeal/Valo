// Ohne Schulter-Einschränkung im Profil steht nirgends ein Schulterwert, gespeichert bleibt er (Lukas, 31. 12. 2026)
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetSessions } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const ago = (d) => new Date(Date.now() - d * 86400000 - 3600000).toISOString();
const VALUES = [1, 1, 2, 1, 1, 2, 1, 1, 5]; // letzter Wert löst sonst den Tipp aus
const sessions = () => presetSessions(VALUES.map((shoulder, i) => ({ started: ago(VALUES.length - i), title: 'Kraft', shoulder, sets: [{ key: 'bp', kg: 60, reps: 12 }] })));
const VALUE_TEXT = /Schulter(:|\s\d)/; // „Schulter 5“ oder der Tipp, nicht der Block „Schulter-Vorbereitung“
const SHOULDER = { area: 'schulter', side: '', kind: 'op', avoid: [], ask: [], note: '' };

test('Start, Verlauf, Liste und Einheit ohne Schulter; Bearbeiten lässt den gespeicherten Wert stehen', async ({ page }) => {
	const db = await mockApi(page, { preset: sessions() });
	db.user.coach = { v: 1, restrictions: [] };
	await login(page);
	await expect(page.locator('.recent li')).toContainText('Zuletzt');
	await expect(page.locator('main')).not.toContainText(VALUE_TEXT);

	await page.goto('/verlauf?tab=schulter'); // alter Link: Überblick
	await expect(page.getByRole('tab')).toHaveText(['Überblick', 'Übungen', 'Ausdauer', 'Einheiten']);
	await expect(page.getByRole('tab', { name: 'Überblick' })).toHaveAttribute('aria-selected', 'true');
	const boxes = await page.getByRole('tab').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
	expect(Math.max(...boxes) - Math.min(...boxes)).toBeLessThanOrEqual(1); // vier gleich breite Segmente, keine Lücke

	await page.getByRole('tab', { name: 'Einheiten' }).click();
	const row = page.locator('.list li').first();
	await expect(row).toContainText('Kraft');
	await expect(page.locator('main')).not.toContainText(VALUE_TEXT);
	await row.getByRole('link').first().click();
	await expect(page.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeVisible();
	await expect(page.locator('main')).not.toContainText(VALUE_TEXT);

	await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
	await expect(page.locator('main .shoulder')).toHaveCount(0);
	await page.getByLabel('Notiz').fill('neu');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect.poll(() => db.sessions.some((s) => s.note === 'neu')).toBe(true);
	expect(db.sessions.find((s) => s.note === 'neu').shoulder).toBe(5);
});

test('Mit Schulter-Einschränkung sind Reiter und Werte wieder da', async ({ page }) => {
	const db = await mockApi(page, { preset: sessions() });
	db.user.coach = { v: 1, restrictions: [SHOULDER] };
	await login(page);
	await expect(page.locator('.recent li')).toContainText('Schulter 5');
	await page.goto('/verlauf?tab=schulter');
	await expect(page.getByRole('img', { name: /Schulterwert über 9 Einheiten/ })).toBeVisible();
	await expect(page.getByRole('tab')).toHaveCount(5);
});
