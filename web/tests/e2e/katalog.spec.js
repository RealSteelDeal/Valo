import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetRoutines } from '../helpers/mock-api.js';

// Katalog 3: Gerätefilter im Picker, Ausrüstung im Trainingsprofil, Planvorschlag zuhause.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const coachPatches = (db) => db.patches.filter((p) => 'coach' in p).map((p) => p.coach);

async function openProfile(page) {
	await page.goto('/einstellungen/training');
	await expect(page.getByRole('heading', { name: 'Trainingsprofil', level: 1 })).toBeVisible();
}

async function openPicker(page) {
	await page.getByRole('button', { name: /^Einzelne Übungen ausschließen/ }).click();
	const picker = page.getByRole('dialog', { name: 'Was fehlt dir?' });
	await expect(picker).toBeVisible();
	return picker;
}

test('Trainingsprofil: Zuhause → „Was hast du zuhause?“ → Kurzhanteln → Speichern schreibt coach.gear', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await openProfile(page);
	await expect(page.getByText('Was hast du zuhause?')).toHaveCount(0);
	await page.getByRole('radio', { name: 'Zuhause' }).click();
	const gear = page.getByRole('group', { name: 'Was hast du zuhause?' });
	await expect(gear).toBeVisible();
	await expect(gear.getByRole('button', { name: 'Kabelzug' })).toHaveCount(0);
	await expect(page.getByText('Boden, Wand, Stuhl und Treppe zählen immer.', { exact: false })).toBeVisible();
	await gear.getByRole('button', { name: 'Kurzhanteln' }).click();
	await expect(gear.getByRole('button', { name: 'Kurzhanteln' })).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(() => coachPatches(db).at(-1)?.gear).toEqual(['kurzhantel']);
	expect(coachPatches(db).at(-1).equipment).toBe('zuhause');

	// Kleines Studio: alles vorausgewählt, abwählen
	await page.getByRole('radio', { name: 'Kleines Studio' }).click();
	const there = page.getByRole('group', { name: 'Was gibt es dort?' });
	await expect(there.getByRole('button', { name: 'Kurzhanteln' })).toHaveAttribute('aria-pressed', 'true');
	await expect(there.getByRole('button', { name: 'Kabelzug' })).toBeVisible();
});

test('Picker: Chip-Zeile „Gerät“ – Ohne Gerät, Langhantel & SZ, Meine Ausrüstung; Meta-Zeile mit Gerät', async ({ page }) => {
	const db = await mockApi(page);
	db.user.coach = { v: 1, equipment: 'zuhause', gear: ['kurzhantel'] };
	await login(page);
	await openProfile(page);
	const picker = await openPicker(page);
	const row = picker.getByRole('group', { name: 'Gerät' });
	await expect(row.getByRole('button')).toHaveText(['Meine Ausrüstung', 'Ohne Gerät', 'Kurzhantel', 'Kettlebell', 'Band', 'Stange', 'Langhantel & SZ', 'Kabel', 'Maschine']);
	const names = picker.locator('.pick b');

	await row.getByRole('button', { name: 'Ohne Gerät' }).click();
	await expect(picker.getByRole('button', { name: /^Liegestütz\b/ }).first()).toBeVisible();
	await expect(picker.getByRole('button', { name: /^Beinpresse/ })).toHaveCount(0);
	for (const meta of await picker.locator('.pick small:not(.flag):not(.lastline)').allInnerTexts()) expect(meta).toContain('ohne Gerät');

	await row.getByRole('button', { name: 'Langhantel & SZ' }).click();
	await expect(names).toHaveCount(17);
	await expect(picker.getByRole('button', { name: /^Bankdrücken \(Langhantel\)/ })).toContainText('Langhantel · Gewicht × Wdh');

	await row.getByRole('button', { name: 'Meine Ausrüstung' }).click();
	await expect(picker.getByRole('button', { name: /^Hammer-Curls/ })).toBeVisible();
	await expect(picker.getByRole('button', { name: /^Bankdrücken \(Kurzhantel\)/ })).toHaveCount(0);
	// abwählen zeigt wieder alles
	await row.getByRole('button', { name: 'Meine Ausrüstung' }).click();
	await expect(picker.getByRole('button', { name: /^Beinpresse/ })).toBeVisible();
});

test('Picker im Studio ohne „Meine Ausrüstung“; Bestandskonto: Meiden bei Bankdrücken (Langhantel) und Pike Push-up', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await openProfile(page);
	const picker = await openPicker(page);
	await expect(picker.getByRole('group', { name: 'Gerät' }).getByRole('button', { name: 'Meine Ausrüstung' })).toHaveCount(0);
	await picker.getByRole('searchbox', { name: 'Übung suchen' }).fill('Bankdrücken (Langhantel)');
	await expect(picker.getByRole('button', { name: /^Bankdrücken \(Langhantel\)/ })).toContainText('Meiden (Schulter)');
	await picker.getByRole('searchbox', { name: 'Übung suchen' }).fill('Pike');
	await expect(picker.getByRole('button', { name: /^Pike Push-up/ })).toContainText('Meiden (Schulter)');
	await expect(picker.getByRole('button', { name: /^Pike Push-up/ })).toContainText('Nur Wiederholungen');
});

test('Picker, neues Konto ohne Einschränkung: keine Markierung an Pike Push-up', async ({ page }) => {
	const db = await mockApi(page);
	db.user.created = '2026-12-10 09:00:00.000Z';
	await login(page);
	await openProfile(page);
	const picker = await openPicker(page);
	await picker.getByRole('searchbox', { name: 'Übung suchen' }).fill('Pike');
	await expect(picker.getByRole('button', { name: /^Pike Push-up/ })).toBeVisible();
	await expect(picker.getByRole('button', { name: /^Pike Push-up/ })).not.toContainText('Meiden');
});

test('Plan vorschlagen zuhause ohne Gerät: keine Maschinen und Kabel, Zone 2 draußen, Hinweis zur Ausrüstung', async ({ page }) => {
	const p = presetRoutines({ phase: 'b' });
	p.user.coach = { v: 1, equipment: 'zuhause', days: { kraft: 2, ausdauer: 0 }, minutes: 45, restrictions: [], prefs: { split: 'ganzkoerper', supersets: true, likes: [], dislikes: [] } };
	await mockApi(page, { preset: p });
	await login(page);
	await page.goto('/plan');
	await page.getByRole('button', { name: 'Plan vorschlagen' }).click();
	const s = page.getByRole('dialog', { name: 'Plan vorschlagen', exact: true });
	await s.getByRole('button', { name: 'Vorschau zeigen' }).click();
	await expect(s.getByText('Zone 2 · draußen').first()).toBeVisible();
	await expect(s.getByText('Kniebeuge', { exact: false }).first()).toBeVisible();
	await expect(s.getByText('Zug senkrecht: mit Widerstandsband (Latzug (Band)) oder Klimmzugstange (Negative Klimmzüge) möglich.')).toBeVisible();
	for (const name of ['Beinpresse', 'Latzug, enger neutraler Griff', 'Rudern am Kabel, neutral', 'Brustpresse']) await expect(s.getByText(name, { exact: true })).toHaveCount(0);
});
