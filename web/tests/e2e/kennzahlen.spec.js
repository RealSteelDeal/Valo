import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, goToStep, saveSession, startRoutine, presetSessions, openPart, startEditing, showTab } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const seed = loadSeed();
const gk = seed.templates.find((t) => t.key === 'gk');
const card = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });

test('Abschluss: Anstrengung 1–10 mit Beschreibung; Liste zeigt Sätze x/y, Ausdauer und Anstrengung statt kg-Volumen', async ({ page }) => {
	const db = await mockApi(page);
	// ohne Plan-Eintrag heute: die gespeicherte Einheit steht unter „Zuletzt“; an einem Trainingstag stünde sie nur auf der
	// Karte „Erledigt“ (keine Dublette, Korrektur B6) – so hängt der Test nicht am Wochentag
	db.user.notify = { plan: [] };
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await showTab(page, 'Beinpresse');
	await card(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await endTraining(page);
	const rpe = page.getByRole('radiogroup', { name: 'Anstrengung der Einheit' });
	await expect(page.locator('.rv')).toHaveText('1 = sehr, sehr leicht · 10 = maximal');
	await rpe.getByRole('radio', { name: '8 – sehr schwer' }).click();
	await expect(page.locator('.rv')).toHaveText('Anstrengung 8/10 · sehr schwer');
	await rpe.getByRole('radio', { name: '7 – sehr schwer' }).click();
	await openPart(page, 'Ausdauer');
	await page.getByLabel('Ausdauer-Minuten').fill('28');
	await saveSession(page);
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.sessions[0]).toMatchObject({ rpe: 7, sets_planned: 14 });

	const row = page.locator('.recent li').first();
	await expect(row).toContainText('Sätze 1/14');
	await expect(row).toContainText('Ausdauer 28 min');
	await expect(row).not.toContainText('Schulter'); // Schulterwert nicht angegeben: keine „Schulter 0“ (Entscheidung 14. 12. 2026)
	await expect(row).not.toContainText('Anstrengung');
	await expect(row).not.toContainText(' kg');

	await page.getByRole('link', { name: 'Alle Einheiten' }).click();
	await expect(page.locator('.list li').first()).toContainText('Sätze 1/14 · Ausdauer 28 min');
	await expect(page.locator('.list li').first()).toContainText('Anstrengung 7/10');
	await expect(page.locator('.list li').first()).not.toContainText('Schulter');
});

test('Bearbeiten: Anstrengung nachtragen; Auswertung zeigt Trainingslast', async ({ page }) => {
	const now = new Date();
	const db = await mockApi(page, { preset: {
		sessions: [
			{ id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: new Date(now - 60e3).toISOString(), duration_min: 60, shoulder: 2, rpe: 0, sets_planned: 14, client_id: 'c1' },
			{ id: 's2', template: gk.id, kind: 'kraft', phase: 'a', started: new Date(now - 7 * 86400e3).toISOString(), duration_min: 64, shoulder: 1, rpe: 5, sets_planned: 14, client_id: 'c2' }
		],
		set_logs: [], cardio_logs: []
	} });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=s1');
	await startEditing(page);
	await page.getByRole('radiogroup', { name: 'Anstrengung' }).getByRole('radio', { name: '6 – schwer' }).click();
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();
	await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
	expect(db.batches[0][0].body).toEqual({ rpe: 6 });

	await page.goto('/verlauf');
	// Trainingslast als Akkordeon mit Teaser (V17 b)
	const load = page.locator('#trainingslast > summary');
	await expect(load).toContainText('Trainingslast');
	await expect(load).toContainText('Diese Woche 360');
	await load.click();
	// erst ab der Woche der ersten Einheit (vor 7 Tagen = Vorwoche), Achse in Kalenderwochen (Korrektur B2, B35)
	const loadChart = page.getByRole('img', { name: /Trainingslast der letzten 2 Wochen/ });
	await expect(loadChart).toBeVisible();
	await expect(loadChart.locator('circle.dot')).toHaveCount(2);
	await expect(loadChart.locator('text.ax').last()).toHaveText(/^KW \d+$/);
	await page.locator('#wochen > summary').click();
	await expect(page.locator('tbody tr').first().locator('td').last()).toHaveText('360');
	await expect(page.locator('tbody tr').nth(1).locator('td').last()).toHaveText('320');
});

test('Satzarten vom Server: Liste zählt nur Arbeitssätze, Bearbeiten lässt Satzart und Reserve unangetastet', async ({ page }) => {
	const preset = presetSessions([{ started: new Date(Date.now() - 60e3).toISOString(), title: 'Ganzkörper · Krafttag', sets_planned: 14, sets: [
		{ key: 'bp', kg: 30, reps: 10, type: 'warmup' },
		{ key: 'bp', kg: 60, reps: 12, rpe: 8 },
		{ key: 'bp', kg: 45, reps: 8, type: 'drop', failure: true, rpe: 10 },
		{ key: 'lz', kg: 35, reps: 12 }
	] }]);
	expect(preset.set_logs.map((x) => [x.set_no, x.type])).toEqual([[1, 'warmup'], [2, ''], [3, 'drop'], [1, '']]);
	const db = await mockApi(page, { preset });
	await login(page);
	await page.goto('/verlauf?tab=einheiten');
	await expect(page.locator('.list li').first()).toContainText('Sätze 2/14');
	await page.goto('/einheiten/bearbeiten?id=ps0');
	await startEditing(page);
	await page.getByRole('radiogroup', { name: 'Anstrengung' }).getByRole('radio', { name: '6 – schwer' }).click();
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();
	await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
	expect(db.batches).toEqual([[expect.objectContaining({ method: 'PATCH', body: { rpe: 6 } })]]);
	expect(db.set_logs.map((x) => [x.type, x.failure, x.rpe])).toEqual([['warmup', false, 0], ['', false, 8], ['drop', true, 10], ['', false, 0]]);
});
