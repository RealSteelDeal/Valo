import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';

// Einstellungen → „Daten und Datenschutz“ → „Einheiten übernehmen“: Verlauf aus Strong oder Hevy (L-Z17, 1. 1. 2027)
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const HEAD = 'Date,Workout Name,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE,Workout Duration';
/** Strong-Export ohne Einheit: je Tag Bankdrücken, Kurzhantel-Curls, eine unbekannte Übung und Rad. */
const strong = (days) => [HEAD, ...days.flatMap((d) => [
	`${d} 07:05:00,Oberkörper,Bench Press (Barbell),W,40,10,,,,,,1h 5m`,
	`${d} 07:05:00,Oberkörper,Bench Press (Barbell),1,80,5,,,,,8,1h 5m`,
	`${d} 07:05:00,Oberkörper,Bench Press (Barbell),Rest Timer,,,,120,,,,1h 5m`,
	`${d} 07:05:00,Oberkörper,Bicep Curl (Dumbbell),1,24,12,,,,,,1h 5m`,
	`${d} 07:05:00,Oberkörper,Jefferson Curl,1,20,8,,,,,,1h 5m`,
	`${d} 07:05:00,Oberkörper,Cycling (Indoor),1,0,0,5,900,,,,1h 5m`
])].join('\n');
const DAYS = ['2026-03-02', '2026-03-04', '2026-03-06'];
const pick = (page, text, name = 'strong.csv') => page.locator('input[type=file]').setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });
const bar = (page) => page.locator('.tl-actionbar');
const open = async (page, opts = {}) => {
	const db = await mockApi(page, { preset: presetRoutines(), ...opts });
	await login(page);
	await page.goto('/einstellungen/daten/import');
	await expect(page.getByRole('button', { name: 'Datei wählen' })).toBeEnabled();
	return db;
};

test('Der ganze Weg: Zeile unter „Daten und Datenschutz“, Vorschau, zuordnen, übernehmen, zurücknehmen', async ({ page }) => {
	const db = await mockApi(page, { preset: { ...presetRoutines(), ...presetSessions([{ started: '2026-03-04T06:30:00.000Z', title: 'Schon da', sets: [{ key: 'bp', kg: 100, reps: 10 }] }]) } });
	await login(page);
	await page.goto('/einstellungen/daten');
	await page.getByRole('link', { name: /^Einheiten übernehmen/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Einheiten übernehmen' })).toBeVisible();
	await pick(page, strong(DAYS));

	const sum = page.locator('[data-import-sum]');
	await expect(sum).toContainText(/2\s+Einheiten aus Strong/);
	await expect(sum).toContainText('2.3.2026 bis 6.3.2026');
	await expect(sum).toContainText('weil zur selben Zeit schon eine in Valo steht');
	await expect(page.getByText('Wähle noch aus (1)')).toBeVisible();
	await expect(page.locator('[data-known-names] li')).toHaveCount(3);
	await expect(page.locator('[data-known-names]')).toContainText('Bankdrücken (Langhantel)');
	await expect(page.getByRole('radio', { name: 'Kilogramm' })).toBeChecked();

	// Unbekannte Übung über die Suche zuordnen, sie bleibt an ihrem Platz
	await page.locator('[data-open-names] button').click();
	const sheet = page.locator('[data-slot="sheet-content"]');
	await expect(sheet).toContainText('„Jefferson Curl“ zuordnen');
	await sheet.getByRole('button', { name: /suchen$/ }).click();
	await page.getByPlaceholder(/suchen/i).fill('Good Morning');
	await page.locator('.pickersheet').getByText('Good Morning (Langhantel)').click();
	await expect(page.locator('[data-open-names]')).toContainText('Good Morning (Langhantel)');
	await expect(page.getByText('Selbst zugeordnet')).toBeVisible();

	// Kurzhanteln: in der Datei stehen beide zusammen
	await expect(page.getByText(/In der Datei: Bicep Curl \(Dumbbell\), meist 24\s+kg\./)).toBeVisible();
	await page.getByRole('radio', { name: 'Beide zusammen' }).click();

	const go = bar(page).getByRole('button', { name: /^2\s+Einheiten übernehmen$/ });
	await expect(go).toBeInViewport();
	await go.click();
	await expect(page.locator('[data-import-done]')).toContainText(/2\s+Einheiten übernommen/);

	const mine = db.sessions.filter((s) => s.client_id.startsWith('imp-strong-'));
	expect(mine.map((s) => s.client_id)).toEqual(['imp-strong-20260302070500', 'imp-strong-20260306070500']);
	expect(mine[0]).toMatchObject({ title: 'Oberkörper', kind: 'kraft', duration_min: 65, shoulder_none: true, started: '2026-03-02T06:05:00.000Z' });
	const sets = db.set_logs.filter((s) => s.session === mine[0].id);
	expect(sets.map((s) => [s.kg, s.reps, s.type])).toEqual([[40, 10, 'warmup'], [80, 5, ''], [12, 12, ''], [20, 8, '']]);
	expect(db.cardio_logs.filter((s) => s.session === mine[0].id)).toMatchObject([{ device: 'rad', minutes: 15, distance_km: 5, role: 'main' }]);
	expect(db.batches.length).toBe(1);

	// Dieselbe Datei noch einmal: nichts Neues
	await page.getByRole('link', { name: 'Zum Verlauf' }).click();
	await expect(page.getByText('Oberkörper').first()).toBeVisible();
	await page.goto('/einstellungen/daten/import');
	await pick(page, strong(DAYS));
	await expect(sum).toContainText(/2\s+Einheiten schon übernommen/);
	await bar(page).getByRole('button', { name: 'Datei schließen' }).click();

	// Zurücknehmen fragt nach und lässt die eigene Einheit stehen
	await page.getByRole('button', { name: /^Zurücknehmen/ }).click();
	await expect(sheet).toContainText('Übernommene Einheiten löschen?');
	await sheet.getByRole('button', { name: 'Einheiten löschen' }).click();
	await expect(page.locator('.undo, [data-toast], .toast').or(page.getByText('aus Strong zurückgenommen')).first()).toBeVisible();
	await expect(page.locator('[data-imported]')).toHaveCount(0);
	expect(db.sessions.map((s) => s.title)).toEqual(['Schon da']);
	expect(db.set_logs.length).toBe(1);
});

test('Falsche Datei: Grund in einem Satz, danach geht die richtige', async ({ page }) => {
	await open(page);
	await pick(page, 'Name;Alter\nA;3', 'liste.csv');
	await expect(page.getByRole('alert')).toContainText('Diese Datei kommt nicht aus Strong oder Hevy.');
	await pick(page, strong(DAYS));
	await expect(page.locator('[data-import-sum]')).toContainText(/3\s+Einheiten aus Strong/);
	await expect(page.getByRole('alert')).toHaveCount(0);
});

test('Abbruch mitten im Übernehmen: Stand in einem Satz, noch einmal tippen führt fort, nichts doppelt', async ({ page }) => {
	let down = false;
	const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 0, 5 + i)).toISOString().slice(0, 10));
	const db = await open(page, { offline: () => down });
	await pick(page, strong(days));
	let n = 0;
	await page.route('**/api/batch', async (route) => {
		if (++n === 2) down = true;
		await route.fallback();
	});
	await bar(page).getByRole('button', { name: /übernehmen$/ }).click();
	await expect(bar(page).getByRole('alert')).toContainText(/\d+ von 60\s+Einheiten übernommen\. Keine Verbindung/);
	const first = db.sessions.length;
	expect(first).toBeGreaterThan(0);
	expect(first).toBeLessThan(60);
	down = false;
	await bar(page).getByRole('button', { name: /übernehmen$/ }).click();
	await expect(page.locator('[data-import-done]')).toBeVisible();
	expect(db.sessions.length).toBe(60);
	expect(new Set(db.sessions.map((s) => s.client_id)).size).toBe(60);
	expect(db.set_logs.length).toBe(60 * 3);
});

test('Verlassen mit eigener Zuordnung fragt nach; 360 px ohne Querscrollen, Ziele ab 44 px', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 740 });
	await open(page);
	await pick(page, strong(DAYS));
	expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
	for (const b of await page.locator('main button:visible, .tl-actionbar button').all()) expect(await b.evaluate((el) => el.offsetHeight), await b.innerText()).toBeGreaterThanOrEqual(44);
	await page.locator('[data-open-names] button').click();
	await page.getByRole('button', { name: 'Nicht übernehmen' }).click();
	await expect(page.locator('[data-open-names]')).toContainText('Bleibt weg');
	await page.getByRole('link', { name: 'Zurück' }).click();
	const sheet = page.locator('[data-slot="sheet-content"]');
	await expect(sheet).toContainText('Zuordnung verwerfen?');
	await sheet.getByRole('button', { name: 'Weiter bearbeiten' }).click();
	await expect(page.locator('[data-import-sum]')).toBeVisible();
	await page.getByRole('link', { name: 'Zurück' }).click();
	await sheet.getByRole('button', { name: 'Zuordnung verwerfen' }).click();
	await expect(page).toHaveURL(/\/einstellungen\/daten$/);
});
