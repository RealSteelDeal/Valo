import { test, expect } from '@playwright/test';
import { mockApi, login, endTraining, saveSession, startRoutine } from '../helpers/mock-api.js';

// L-S08 (Paket C3): Sheet „Einheit starten“ auf Start mit Routinen und „Ohne Routine starten“; läuft schon eine
// Einheit, oben „Läuft: …“ mit „Fortsetzen“ und alle Zeilen gesperrt (M-11).
const sheet = (page) => page.getByRole('dialog', { name: 'Einheit starten' });

test('Start-Sheet: Routinen, ohne Routine starten (ohne Netz), speichern ohne Vorlage', async ({ page, context }) => {
	const db = await mockApi(page);
	db.user.notify = { plan: [] };
	await login(page);
	await page.getByTestId('other-routine').click();
	const s = sheet(page);
	await expect(s).toBeVisible();
	await expect(s.getByRole('button', { name: 'Ganzkörper · Krafttag starten' })).toBeVisible();
	await expect(s.locator('.primary')).toHaveCount(0); // Listenknöpfe, keine zweite Hauptaktion
	for (const width of [390, 360]) {
		await page.setViewportSize({ width, height: 844 });
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	}

	await s.getByTestId('start-free').click();
	await expect(page).toHaveURL(/\/einheit$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Freie Einheit' })).toBeVisible();
	await context.setOffline(true); // Übungen wählen und Sätze erfassen ohne Netz (Seite schon geladen)
	const empty = page.getByTestId('free-empty');
	await expect(empty.getByRole('button', { name: 'Übung hinzufügen' })).toBeVisible();
	await expect(page.locator('nav.stepnav')).toHaveCount(0);
	await empty.getByRole('button', { name: 'Übung hinzufügen' }).click();
	const picker = page.getByRole('dialog', { name: 'Übungen hinzufügen' });
	await picker.getByLabel('Übung suchen').fill('Beinpresse');
	await picker.getByRole('button', { name: /^Beinpresse/ }).first().click();
	await picker.getByRole('button', { name: '1 Übung hinzufügen' }).click();
	await expect(page.getByTestId('free-empty')).toHaveCount(0);
	await expect(page.locator('section.step h3, section.step h2').filter({ hasText: 'Beinpresse' }).first()).toBeVisible();
	await page.fill('[aria-label="Gewicht Beinpresse"]', '50');
	await page.locator('section.step .it', { hasText: 'Beinpresse' }).locator('.set.next').first().click();
	await context.setOffline(false);
	await page.reload();
	await expect(page.locator('section.step .it', { hasText: 'Beinpresse' })).toBeVisible(); // bleibt nach dem Neuladen

	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.sessions[0]).toMatchObject({ kind: 'kraft', title: 'Freie Einheit', template: '' });
	expect(db.set_logs.map((x) => x.kg)).toEqual([50]);
});

test('Start-Sheet bei laufender Einheit: Fortsetzen, Zeilen gesperrt; Leerzustand im Verlauf öffnet es', async ({ page }) => {
	const db = await mockApi(page);
	db.user.notify = { plan: [] };
	await login(page);
	await startRoutine(page);
	await expect(page).toHaveURL(/\/einheit$/);
	await page.goto('/?starten');
	const s = sheet(page);
	await expect(s).toBeVisible();
	await expect(page).toHaveURL(/\/$/);
	await expect(s.getByTestId('start-sheet-live')).toContainText('Läuft: Ganzkörper · Krafttag');
	await expect(s.getByRole('link', { name: 'Fortsetzen' })).toHaveAttribute('href', '/einheit');
	await expect(s.getByTestId('start-free')).toBeDisabled();
	await expect(s.getByTestId('start-free')).toHaveAttribute('aria-label', /Erst die laufende Einheit beenden/);
	await expect(s).toContainText('Erst die laufende Einheit beenden.');
	await page.goto('/plan');
	await expect(page.getByTestId('plan-free')).toBeDisabled();
});

// Zusammenführen C1/C3: „Übung hinzufügen“ hat in der freien Einheit denselben Weg wie in einer Routine (ein Picker,
// Hinweis mit Rückgängig); die Übungen stehen in der Plan-Kopie (`withFreeItems`), nicht in `s.added`.
test('Freie Einheit: Übung hinzufügen über den gemeinsamen Weg, mit Rückgängig, ohne doppelten Knopf', async ({ page }) => {
	const db = await mockApi(page);
	db.user.notify = { plan: [] };
	await login(page);
	await page.getByTestId('other-routine').click();
	await sheet(page).getByTestId('start-free').click();
	await expect(page).toHaveURL(/\/einheit$/);

	await page.getByTestId('free-empty').getByRole('button', { name: 'Übung hinzufügen' }).click();
	let picker = page.getByRole('dialog', { name: 'Übungen hinzufügen' });
	await picker.getByLabel('Übung suchen').fill('Beinpresse');
	await picker.getByRole('button', { name: /^Beinpresse/ }).first().click();
	await picker.getByRole('button', { name: '1 Übung hinzufügen' }).click();
	await expect(page.getByText('Beinpresse hinzugefügt')).toBeVisible();
	// nur die Zeile „Übung hinzufügen · Ausdauer hinzufügen“, nicht zusätzlich der Textknopf am Blockende (Dublette)
	await expect(page.getByRole('button', { name: 'Übung hinzufügen' })).toHaveCount(1);
	const live = () => page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')));
	expect((await live()).added || {}).toEqual({});
	expect((await live()).plan.blocks[0].items.map((x) => x.name)).toEqual([expect.stringMatching(/^Beinpresse/)]);

	await page.locator('p.freeadd').getByRole('button', { name: 'Übung hinzufügen' }).click();
	picker = page.getByRole('dialog', { name: 'Übungen hinzufügen' });
	await picker.getByLabel('Übung suchen').fill('Latzug');
	await picker.getByRole('button', { name: /^Latzug/ }).first().click();
	await picker.getByRole('button', { name: '1 Übung hinzufügen' }).click();
	await expect(page.getByText(/Latzug.* hinzugefügt/)).toBeVisible();
	expect((await live()).plan.blocks[0].items).toHaveLength(2);
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect.poll(async () => (await live()).plan.blocks[0].items.length).toBe(1);
});
