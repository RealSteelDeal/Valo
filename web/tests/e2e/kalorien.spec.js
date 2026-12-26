import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startEditing } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';
import { openSetting } from '../helpers/settings.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const gk = loadSeed().templates.find((t) => t.key === 'gk');
const nbsp = (s) => s.replace(/ | /g, ' ');

test('Körperprofil: Grundumsatz und Alltag nach FAO/Schofield, ungültige Werte nicht gespeichert', async ({ page }) => {
	const db = await mockApi(page);
	// Seit L-Z03 (B4) steht das Gewicht im Körperprofil nur als Anzeige aus „Körper“; hier ist es schon eingetragen
	db.user.profile = { weight_kg: 90 };
	await login(page);
	await page.goto('/einstellungen');
	await openSetting(page, 'koerperprofil', { goto: false });
	await expect(page.getByText(/Geschlecht, Geburtsjahr und Gewicht eintragen/)).toBeVisible();
	await expect(page.locator('[data-weight-shown]')).toContainText('90 kg');
	await page.getByRole('radio', { name: 'Mann' }).click();
	await page.getByLabel('Geburtsjahr').fill('1985');
	await page.getByLabel('Körperfett (%)').fill('80');
	await page.getByLabel('Körperfett (%)').press('Tab');
	await expect(page.getByText(/3–60\s%/)).toBeVisible();
	await page.getByLabel('Körperfett (%)').fill('');
	await page.getByLabel('Körperfett (%)').press('Tab');
	await expect(page.locator('.need', { hasText: 'Grundumsatz' })).toBeVisible();
	expect(nbsp(await page.locator('.need', { hasText: 'Grundumsatz' }).innerText())).toContain('≈ 1 906 kcal');
	expect(nbsp(await page.locator('.need', { hasText: 'Grundumsatz' }).innerText())).toContain('2 668–2 916 kcal');
	await expect.poll(() => db.user.profile).toEqual({ sex: 'm', birth_year: 1985, weight_kg: 90, body_fat_pct: null, hr_rest: null, hr_max: null, height_cm: null, goal_kg: null });
	expect(db.patches.some((p) => p.profile?.body_fat_pct === 80)).toBe(false);
	// Teaser: Kurzfassung ohne ungültige Werte (Verschlanken N14)
	await expect(page.locator('#koerperprofil > summary')).toContainText('90 kg · Jahrgang 1985');
	await page.getByText('Wie wird gerechnet?').click();
	await expect(page.locator('.method', { hasText: 'Grundumsatz' })).toContainText('Körperfett wird gespeichert, fließt aber noch nicht ein');
	await expect(page.locator('.method', { hasText: 'Grundumsatz' })).toContainText('nimmt die App den niedrigeren');
	await expect(page.locator('.method', { hasText: 'Grundumsatz' })).toContainText('Diese Zuordnung ist von der App festgelegt.');
});

test('Einheit: aktive kcal mit Aufschlüsselung, Compendium-Codes; Startseite und Auswertung zeigen kcal', async ({ page }) => {
	const db = await mockApi(page, { preset: {
		sessions: [{ id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: new Date(Date.now() - 60e3).toISOString(), duration_min: 64, shoulder: 1, rpe: 6, sets_planned: 14, client_id: 'c1' }],
		set_logs: [],
		cardio_logs: [
			{ id: 'c1', session: 's1', phase: 'aufwaermen', device: 'rad', minutes: 10, watts: 50 },
			{ id: 'c2', session: 's1', phase: 'ausdauer', device: 'rad', minutes: 28, watts: 100 }
		]
	} });
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 90 };
	await login(page);
	// kcal stehen in der Liste, die Zeile „Zuletzt“ auf Start bleibt kurz (V12 b)
	await page.goto('/verlauf?tab=einheiten');
	await expect(page.locator('.list li').first()).toContainText('≈ 360 kcal aktiv');

	await page.goto('/einheiten/bearbeiten?id=s1');
	await startEditing(page);
	const box = page.locator('.energy');
	await expect(box).toContainText('≈ 360 kcal aktiv');
	// V13: MET, Teile und Quellen erst unter „Wie wird gerechnet?“
	await expect(box.getByText('Wie wird gerechnet?')).toBeVisible();
	await expect(box.locator('.eparts')).toBeHidden();
	await box.getByText('Wie wird gerechnet?').click();
	await expect(box.locator('.eparts li')).toHaveCount(4);
	await expect(box).toContainText('Ausdauer · 28 min · 6 MET');
	await expect(box).toContainText('Kraft · 22 min · 3,5 MET (3,5–5,8)');
	await expect(box).toContainText('01214, 01220, 02024, 02054, 02055');

	await page.getByLabel('Watt Ausdauer-Teil 2').fill('');
	await expect(box).toContainText('Ausdauer · 28 min · 5 MET (4–6)');

	await page.goto('/verlauf');
	expect(nbsp(await page.locator('#kcal > summary').innerText())).toContain('≈ 360'); // Teaser des Akkordeons (V17 b)
});

test('Ohne Profil: Hinweis statt Zahl', async ({ page }) => {
	await mockApi(page, { preset: { sessions: [{ id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: new Date().toISOString(), duration_min: 60, shoulder: 1, client_id: 'c1' }], set_logs: [], cardio_logs: [] } });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=s1');
	await startEditing(page);
	// L-V11 Zustand 1: nennt, was fehlt, mit Textknopf „Ergänzen“ (fragt mit Eingaben erst nach)
	await expect(page.locator('section.energy')).toContainText(/Für kcal fehlen .+ und .+\./);
	await expect(page.locator('section.energy').getByRole('button', { name: 'Ergänzen' })).toHaveClass(/tl-textbtn/);
	await page.goto('/koerper/aktivitaet?neu');
	await page.getByRole('radiogroup', { name: 'Art' }).getByRole('radio', { name: 'Gehen' }).click();
	await expect(page.getByText('Für kcal fehlt das Körperprofil (Geschlecht, Geburtsjahr, Gewicht).')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Körperprofil ausfüllen' })).toHaveClass(/tl-textbtn/);
	await page.goto('/verlauf');
	await expect(page.locator('#kcal > summary')).toContainText('Braucht das Körperprofil');
	await page.locator('#kcal > summary').click();
	await expect(page.locator('#kcal').getByRole('link', { name: 'Ergänzen' })).toBeVisible();
});

test('Laufband gehen: Codes wie im Compendium, Grenze nach der km/h-Angabe des Originals', async ({ page }) => {
	const db = await mockApi(page, { preset: {
		sessions: [{ id: 's1', template: gk.id, kind: 'ausdauer', phase: '', started: new Date(Date.now() - 60e3).toISOString(), duration_min: 40, shoulder: 0, rpe: 4, sets_planned: 0, client_id: 'c1' }],
		set_logs: [],
		cardio_logs: [{ id: 'c1', session: 's1', phase: 'ausdauer', role: 'main', device: 'laufband_gehen', minutes: 30, speed_kmh: 4.8 }]
	} });
	db.user.profile = { sex: 'f', birth_year: 1990, weight_kg: 70 };
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=s1');
	await startEditing(page);
	const box = page.locator('.energy');
	await expect(box).toContainText('Ausdauer · 30 min · 3,8 MET');
	await expect(box).toContainText('Codes 17355, 02024)');
	await page.getByLabel('km/h Ausdauer-Teil 1').fill('4,7');
	await expect(box).toContainText('Ausdauer · 30 min · 3,5 MET');
	await expect(box).toContainText('Codes 17352, 02024)');
});
