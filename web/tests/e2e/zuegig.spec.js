import { test, expect, devices } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';

// Zügig zählt doppelt (15. 12. 2026, Konzept ausdauer-anstrengend.md): Kennzahl, Info-Blatt, Diagramm, Einheit-Ansicht.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const seed = loadSeed();
const gk = seed.templates.find((t) => t.key === 'gk');
// diese Woche: eine Minute vor jetzt (auch am Montag früh noch in der laufenden Woche)
const started = new Date(Date.now() - 60000).toISOString();

const preset = {
	sessions: [{ id: 's1', template: gk.id, kind: 'ausdauer', phase: 'a', started, duration_min: 30, client_id: 'c1' }],
	set_logs: [],
	cardio_logs: [
		{ id: 'k1', session: 's1', phase: 'ausdauer', role: 'main', device: 'rad', minutes: 10 },
		{ id: 'k2', session: 's1', phase: 'ausdauer', role: 'main', device: 'laufband_laufen', minutes: 15, speed_kmh: 9 },
		{ id: 'k3', session: 's1', phase: 'aufwaermen', role: 'warm', device: 'laufband_laufen', minutes: 5, speed_kmh: 9 }
	]
};

test('Verlauf: 30 min echt, davon 15 min zügig doppelt → 45 min fürs Soll, mit Info-Blatt und Schraffur', async ({ page }) => {
	await mockApi(page, { preset });
	const errors = [];
	page.on('pageerror', (e) => errors.push(String(e)));
	await login(page);
	await page.goto('/verlauf');
	const kpi = page.locator('.now .tl-kpi', { hasText: 'Ausdauer' });
	await expect(kpi).toContainText('45');
	await expect(kpi).toContainText('zügig ×2');
	await expect(kpi).not.toContainText('davon');
	// Kopfsatz ohne „(zügig zählt doppelt)“: das steht hinter dem Info-Knopf an der Kachel
	await expect(page.locator('.now .ntext')).not.toContainText('zügig zählt doppelt');
	await kpi.getByRole('button', { name: 'Warum: zügig doppelt' }).click();
	const sheet = page.getByRole('dialog', { name: 'Zügig zählt doppelt' });
	await expect(sheet).toContainText('Davon 15\u00a0min zügig ×2.');
	await expect(sheet).toContainText('Laufband laufen, 15 min mit 9 km/h. Zügig ab 6,4 km/h.');
	await expect(sheet).toContainText('Aufwärmen und Cool-down zählen einfach');
	await sheet.getByRole('button', { name: 'Verstanden' }).click();
	await expect(sheet).toBeHidden();
	await page.locator('#ausdauer > summary').click();
	await expect(page.locator('.legend')).toContainText('Zügig, zählt doppelt');
	await expect(page.locator('svg .hatch-bg').first()).toBeAttached();
	await expect(page.getByRole('img', { name: /Ausdauer-Minuten/ })).toHaveAttribute('aria-label', /zügig/);
	expect(errors).toEqual([]);
});

test('Einheit-Ansicht: Wert, Marke „zügig ×2“ und Satz, wie es fürs Soll zählt', async ({ page }) => {
	await mockApi(page, { preset });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=s1');
	const view = page.getByTestId('session-view');
	await expect(view).toBeVisible();
	// Aufwärmen am selben Gerät steht davor und zählt einfach
	const run = page.locator('.rvex', { hasText: '15\u00a0min' });
	// Leseansicht (B3): Titel mit Gerät, Rolle und Minuten, darunter die Werte
	await expect(run).toContainText(/15\s?min.*9\s?km\/h/);
	await expect(run.locator('.brisk-mark')).toHaveText('zügig ×2');
	await expect(page.locator('.brisk-mark')).toHaveCount(1);
	await expect(page.getByText('Zählt zum Soll mit 45 min: 15 min zügig doppelt.')).toBeVisible();
});

test('Start: „zügig zählt doppelt“ hinter dem Info-Knopf an „Ausdauer …“, kein Satz „Noch offen“', async ({ page }) => {
	await mockApi(page, { preset });
	await login(page);
	const card = page.locator('[data-slot=card].week');
	const line = card.getByTestId('week-line');
	await expect(line).toContainText('Ausdauer 45/');
	await expect(card.getByText(/Noch offen|zügig zählt doppelt\)/)).toHaveCount(0);
	await line.getByRole('button', { name: 'Info: zügig zählt doppelt' }).click();
	await expect(card.locator('#brisk-bubble')).toContainText('Zügige Ausdauer-Minuten zählen doppelt zum Soll.');
});
