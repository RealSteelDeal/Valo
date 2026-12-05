import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Aktivitäten außerhalb des Studios (Paket 4, P4-1): erfassen online und offline über die eigene Warteschlange,
// ohne Dublette nach abgerissenem Upload, bearbeiten, löschen mit Rückfrage, Liste in /einheiten, Abzweig im Nachtragen.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const NOW = new Date('2026-12-02T11:00:00Z'); // Mittwoch 12:00 in Wien
const PROFILE = { sex: 'm', birth_year: 1986, weight_kg: 80 };
const types = (page) => page.getByRole('radiogroup', { name: 'Art' });
const actSection = (page) => page.locator('section[aria-labelledby="act-title"]');

async function setup(page, { offline = () => false, preset = {} } = {}) {
	await page.clock.setFixedTime(NOW);
	const db = await mockApi(page, { offline, preset: { ...presetRoutines(), ...preset } });
	db.user.profile = PROFILE;
	await login(page);
	return db;
}

test('Online eintragen: Art, Dauer, Strecke, WHO-Zeile und kcal-Bereich, Fehler erst nach dem Versuch', async ({ page }) => {
	const db = await setup(page);
	await page.goto('/koerper');
	await expect(actSection(page)).toContainText('Bewegung außerhalb des Studios');
	await actSection(page).getByRole('link', { name: 'Aktivität eintragen' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Aktivität eintragen' })).toBeVisible();
	await expect(page.getByLabel('Start')).toHaveValue('2026-12-02T11:30');
	await expect(page.getByLabel('Dauer (min)')).toHaveValue('30');
	await expect(types(page).getByRole('radio', { checked: true })).toHaveCount(0);
	await expect(page.locator('.err')).toHaveCount(0);

	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Bitte eine Art wählen.')).toBeVisible();
	expect(db.activities).toHaveLength(0);

	await types(page).getByRole('radio', { name: 'Radfahren' }).click();
	await expect(page.getByText('Bitte eine Art wählen.')).toBeHidden();
	await page.getByLabel('Dauer (min)').fill('45');
	await expect(page.getByLabel('Start')).toHaveValue('2026-12-02T11:15'); // Start folgt der Dauer
	await page.getByLabel('Strecke (km)').fill('14,5');
	await expect(page.getByRole('radiogroup', { name: 'Intensität' }).getByRole('radio', { name: 'mittel' })).toHaveAttribute('aria-checked', 'true');
	await expect(page.getByText('Zählt zu den 150 min Ausdauer (WHO).')).toBeVisible();
	await expect(page.locator('.kcal')).toContainText(/ca\. \d+–\d+ kcal/);
	// „Gehen leicht“ liegt unter 3 MET und zählt nicht
	await types(page).getByRole('radio', { name: 'Gehen' }).click();
	await page.getByRole('radiogroup', { name: 'Intensität' }).getByRole('radio', { name: 'leicht' }).click();
	await expect(page.getByText('Zählt nicht zu den 150 min (WHO): erst ab mittlerer Intensität.')).toBeVisible();
	// „Sonstiges“ ohne kcal
	await types(page).getByRole('radio', { name: 'Sonstiges' }).click();
	await expect(page.getByText('Für „Sonstiges“ rechnet die App keine kcal.')).toBeVisible();
	await types(page).getByRole('radio', { name: 'Radfahren' }).click();
	await page.getByRole('radiogroup', { name: 'Intensität' }).getByRole('radio', { name: 'mittel' }).click();
	await page.getByLabel('Notiz').fill('Donauradweg');

	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page).toHaveURL(/\/koerper$/);
	await expect(page.getByText('Aktivität gespeichert.')).toBeVisible();
	await expect(actSection(page).locator('.arow')).toHaveCount(1);
	await expect(actSection(page).locator('.arow')).toContainText('Radfahren');
	await expect(actSection(page).locator('.arow')).toContainText('45 min · mittel · 14,5 km');
	await expect(actSection(page).locator('.arow')).not.toContainText('noch nicht hochgeladen');
	expect(db.activities).toHaveLength(1);
	const a = db.activities[0];
	expect(a).toMatchObject({ user: 'u1', type: 'rad', intensity: 'mittel', duration_min: 45, km: 14.5, note: 'Donauradweg', started: '2026-12-02T10:15:00.000Z' });
	expect(a.client_id).toMatch(/^\d{14}-[0-9a-z]+$/);
});

test('Offline eintragen: wartet, „noch nicht hochgeladen“, ändern, mit Netz hochgeladen', async ({ page, context }) => {
	let offline = false;
	const db = await setup(page, { offline: () => offline });
	await page.goto('/koerper');
	await expect(actSection(page)).toBeVisible();
	await actSection(page).getByRole('link', { name: 'Aktivität eintragen' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Aktivität eintragen' })).toBeVisible();
	offline = true;
	await context.setOffline(true);
	await types(page).getByRole('radio', { name: 'Wandern' }).click();
	await page.getByLabel('Start').fill('2026-12-02T08:00'); // von Hand: folgt der Dauer nicht mehr
	await page.getByLabel('Dauer (min)').fill('120');
	await expect(page.getByLabel('Start')).toHaveValue('2026-12-02T08:00');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Offline – wird gespeichert und später hochgeladen.')).toBeVisible();
	const row = actSection(page).locator('.arow');
	await expect(row).toHaveCount(1);
	await expect(row).toContainText('noch nicht hochgeladen');

	// Wartende Aktivität ändern (bleibt in der Warteschlange)
	await row.click();
	await expect(page.getByRole('heading', { level: 1, name: 'Aktivität bearbeiten' })).toBeVisible();
	await expect(page.locator('.sub')).toHaveText('noch nicht hochgeladen');
	await page.getByLabel('Dauer (min)').fill('150');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(row).toContainText('150 min');
	expect(db.activities).toHaveLength(0);

	offline = false;
	await context.setOffline(false);
	await expect(row).not.toContainText('noch nicht hochgeladen');
	expect(db.activities).toHaveLength(1);
	expect(db.activities[0]).toMatchObject({ type: 'wandern', duration_min: 150, intensity: 'mittel', km: 0 });
	expect(await page.evaluate(() => localStorage.getItem('tl-activity-outbox'))).toBe('[]');
});

test('Abgerissener Upload: am Server angelegt, Antwort fehlt – beim nächsten Versuch keine Dublette', async ({ page }) => {
	const db = await setup(page);
	let cut = true;
	await page.route(/\/collections\/activities\/records$/, async (route) => {
		if (route.request().method() !== 'POST' || !cut) return route.fallback();
		cut = false;
		const body = JSON.parse(route.request().postData());
		db.activities.push({ ...body, id: 'act_cut' });
		return route.abort('connectionreset');
	});
	await page.goto('/koerper/aktivitaet?neu');
	await types(page).getByRole('radio', { name: 'Schwimmen' }).click();
	await page.getByLabel('Strecke (km)').fill('1,2');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Offline – wird gespeichert und später hochgeladen.')).toBeVisible();
	expect(db.activities).toHaveLength(1);

	await page.reload(); // Start der App lädt die Warteschlange wieder hoch
	await expect(actSection(page).locator('.arow')).toHaveCount(1);
	await expect(actSection(page).locator('.arow')).not.toContainText('noch nicht hochgeladen');
	await expect.poll(() => page.evaluate(() => localStorage.getItem('tl-activity-outbox'))).toBe('[]');
	expect(db.activities).toHaveLength(1);
	expect(db.activities[0].id).toBe('act_cut');
});

test('Liste in /einheiten, bearbeiten, Verlassen fragt nach, löschen mit Rückfrage', async ({ page }) => {
	const db = await setup(page, { preset: { activities: [{ id: 'act1', user: 'u1', client_id: 'c1', started: '2026-12-01T16:00:00.000Z', duration_min: 60, type: 'wandern', intensity: 'mittel', km: 8, note: '' }] } });
	await page.goto('/einheiten');
	const row = page.locator('.arow', { hasText: 'Wandern' });
	await expect(row).toContainText('Di., 01.12. · 17:00');
	await expect(row).toContainText('60 min · mittel · 8 km');
	await expect(row).toContainText('außerhalb');
	await row.click();
	await expect(page.getByRole('heading', { level: 1, name: 'Aktivität bearbeiten' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Keine Änderungen' })).toBeDisabled();
	await page.getByLabel('Dauer (min)').fill('90');

	// Zurück mit Änderungen fragt nach; „Abbrechen“ bleibt auf der Seite
	page.once('dialog', (d) => d.dismiss());
	await page.getByRole('link', { name: 'Zurück' }).click();
	await expect(page).toHaveURL(/\/koerper\/aktivitaet/);

	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page).toHaveURL(/\/einheiten\/\?aktivitaet=gespeichert$/);
	await expect(page.getByText('Aktivität gespeichert.')).toBeVisible();
	expect(db.activities[0].duration_min).toBe(90);

	await page.locator('.arow', { hasText: 'Wandern' }).click();
	await page.getByRole('button', { name: 'Aktivität löschen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Aktivität löschen?' });
	await expect(sheet).toBeVisible();
	await sheet.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(sheet).toBeHidden();
	expect(db.activities).toHaveLength(1);
	await page.getByRole('button', { name: 'Aktivität löschen' }).click();
	await page.getByRole('dialog', { name: 'Aktivität löschen?' }).getByRole('button', { name: 'Ja, löschen' }).click();
	await expect(page.getByText('Aktivität gelöscht.')).toBeVisible();
	expect(db.activities).toHaveLength(0);
	await expect(page.locator('.arow')).toHaveCount(0);
});

test('Nachtragen: Abzweig „Aktivität außerhalb des Studios“ führt ins Formular und zurück zur Liste', async ({ page }) => {
	await setup(page);
	await page.goto('/einheiten');
	await page.getByRole('link', { name: 'Einheit nachtragen' }).click();
	await expect(page.getByRole('heading', { name: 'Was hast du gemacht?' })).toBeVisible();
	await page.getByRole('link', { name: /Aktivität außerhalb des Studios/ }).click();
	await expect(page).toHaveURL(/\/koerper\/aktivitaet\?neu&von=einheiten$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Aktivität eintragen' })).toBeVisible();
	await types(page).getByRole('radio', { name: 'Laufen' }).click();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page).toHaveURL(/\/einheiten\/\?aktivitaet=gespeichert$/);
	await expect(page.locator('.arow', { hasText: 'Laufen' })).toBeVisible();
});

// Bedienelemente unter 44 px (sichtbar) im Formular
const smallIn = (page, sel) => page.evaluate((sel) =>
	[...document.querySelectorAll(sel)]
		.filter((el) => el.offsetParent)
		.map((el) => { const r = el.getBoundingClientRect(); return { l: el.getAttribute('aria-label') || el.textContent.trim(), w: r.width, h: r.height }; })
		.filter((r) => r.w < 44 || r.h < 44), sel);

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`Formular bei ${width} px (${scheme}): Touch-Ziele ≥ 44 px, Eingaben 16 px, kein Überlauf, keine TabBar`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme });
			await page.setViewportSize({ width, height: 844 });
			await setup(page);
			await page.goto('/koerper/aktivitaet?neu');
			await types(page).getByRole('radio', { name: 'Schwimmen' }).click();
			await expect(page.locator('html')).toHaveAttribute('data-mode', scheme);
			expect(await smallIn(page, 'main button, main input, main textarea, main [role=radio], main summary')).toEqual([]);
			const fonts = await page.locator('main input, main textarea').evaluateAll((els) => els.map((e) => getComputedStyle(e).fontSize));
			for (const f of fonts) expect(f).toBe('16px');
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
			const names = await types(page).getByRole('radio').evaluateAll((els) => els.map((b) => ({ t: b.textContent.trim(), over: b.scrollWidth > b.clientWidth })));
			for (const n of names) expect(n.over, n.t).toBe(false);
			await expect(page.locator('nav.tabbar')).toHaveCount(0);
			// Genau eine Hauptaktion, ganz sichtbar
			const save = page.getByRole('button', { name: 'Speichern' });
			await expect(save).toBeInViewport({ ratio: 1 });
		});
	}
}

test('Körper-Tab: Abschnitt „Aktivitäten“ bei 360 px ohne Überlauf, Liste und Link zu /einheiten', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 780 });
	await setup(page, { preset: { activities: [1, 2, 3, 4].map((i) => ({ id: `a${i}`, user: 'u1', client_id: `c${i}`, started: `2026-11-2${i}T08:00:00.000Z`, duration_min: 30 + i, type: 'schwimmen', intensity: 'anstrengend', km: 1.5, note: '' })) } });
	await page.goto('/koerper');
	await expect(actSection(page).locator('.arow')).toHaveCount(3);
	await expect(actSection(page).locator('.arow').first()).toContainText('34 min');
	await expect(actSection(page).getByRole('link', { name: 'Alle in Einheiten' })).toHaveAttribute('href', '/einheiten/');
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
