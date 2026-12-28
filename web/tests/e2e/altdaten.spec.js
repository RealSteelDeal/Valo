// L-E05: „Alte Einträge prüfen“ – Gewichte von vor dem Bezug am Feld je Übung ansehen und in der App korrigieren
// (keine Datenmigration). Korrigiert wird über den Bearbeiten-Weg, mit Rückgängig.
import { test, expect, devices } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';
import { openSetting, settingRow } from '../helpers/settings.js';
import { loadSeed } from '../helpers/seed.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const seed = loadSeed();
const exId = (key) => seed.exercises.find((e) => e.key === key).id;
const gk = seed.templates.find((t) => t.key === 'gk');
const preset = () => ({
	sessions: [
		{ id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-12-14T16:00:00.000Z', duration_min: 60, volume_kg: 0, shoulder: 1, client_id: 'c1' },
		{ id: 's2', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-12-11T16:00:00.000Z', duration_min: 60, volume_kg: 0, shoulder: 1, client_id: 'c2' }
	],
	set_logs: [
		{ id: 'l1', session: 's1', exercise: exId('kh_bank'), set_no: 1, kg: 32, reps: 10 },
		{ id: 'l2', session: 's1', exercise: exId('kh_bank'), set_no: 2, kg: 32, reps: 9 },
		{ id: 'l3', session: 's2', exercise: exId('kh_bank'), set_no: 1, kg: 16, reps: 10 }
	],
	cardio_logs: []
});

// Die Zeilen nennen das Jahr nur, wenn es nicht das laufende ist: Uhr im Jahr der Testdaten festhalten (TEST-01).
test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-12-20T12:00:00+01:00'));
});

test('Verlauf je Übung: alte Einträge prüfen, einen Tag halbieren, Rückgängig stellt ihn wieder her', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await login(page);
	await page.goto('/verlauf?tab=uebung&u=kh_bank');
	await page.getByRole('button', { name: 'Alte Einträge prüfen' }).click();
	const sheet = page.getByRole('dialog', { name: 'Alte Einträge prüfen' });
	await expect(sheet).toContainText('„kg je Hantel“');
	await expect(sheet.locator('li')).toHaveCount(2);
	await expect(sheet.locator('li').first()).toContainText('14.12.');
	await expect(sheet.locator('li').first()).toContainText('32 kg (2 Sätze)');
	await expect(sheet.getByRole('link', { name: 'Einheit öffnen: 14.12.' })).toHaveAttribute('href', '/einheiten/bearbeiten?id=s1&von=verlauf');
	await sheet.getByRole('radiogroup', { name: '14.12.: Gewicht' }).getByRole('radio', { name: 'war gesamt, halbieren' }).click();
	await sheet.getByRole('button', { name: '1 Tag korrigieren' }).click();
	await expect(sheet).toHaveCount(0);
	await expect(page.getByText('1 Tag korrigiert')).toBeVisible();
	expect(db.batches).toHaveLength(1);
	expect(db.batches[0].filter((r) => r.url.includes('set_logs')).map((r) => [r.url.split('/').pop(), r.body.kg])).toEqual([['l1', 16], ['l2', 16]]);
	expect(db.set_logs.find((x) => x.id === 'l3').kg).toBe(16); // anderer Tag unverändert
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(() => db.batches.length).toBe(2);
	expect(db.set_logs.filter((x) => x.session === 's1').map((x) => x.kg)).toEqual([32, 32]);
});

test('Einstellungen: Markierung „Alte Einträge prüfen“ bis die Übung angesehen ist; „Alles stimmt“ ändert nichts', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await login(page);
	await page.goto('/verlauf'); // füllt den Auswertungsstand
	await expect(page.getByRole('heading', { level: 1, name: 'Verlauf' })).toBeVisible();
	await page.goto('/einstellungen');
	await expect(settingRow(page, 'scheiben')).toContainText('Alte Einträge prüfen');
	await openSetting(page, 'scheiben', { goto: false });
	await page.locator('[data-review-list]').getByRole('button', { name: /Bankdrücken \(Kurzhantel\)/ }).click();
	const sheet = page.getByRole('dialog', { name: 'Alte Einträge prüfen' });
	await sheet.getByRole('button', { name: 'Alles stimmt' }).click();
	await expect(sheet).toHaveCount(0);
	await expect(page.locator('[data-review-list]')).toHaveCount(0);
	await page.goto('/einstellungen');
	await expect(settingRow(page, 'scheiben')).toBeVisible();
	await expect(settingRow(page, 'scheiben')).not.toContainText('Alte Einträge prüfen');
	expect(db.batches).toHaveLength(0);
});
