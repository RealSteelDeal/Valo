import { test, expect } from '@playwright/test';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';
import { weekdayIn } from '../helpers/clock.js';

// Heute-Karte „erledigt“ (Paket heute-erledigt, vorgezogen aus E3): geplante Einheit schon absolviert, aus
// Server-Daten oder Outbox; Kalender und Karte aus derselben Quelle. Kalendertag in Wien.
test.use({ timezoneId: 'Europe/Vienna' });

const NAME = 'Ganzkörper · Krafttag';
const preset = (sessions = []) => {
	const p = presetRoutines();
	p.user.notify = { ...(p.user.notify || {}), plan: [{ day: weekdayIn(), time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	return { ...p, ...presetSessions(sessions) };
};
// Kurz vor jetzt gestartet: in Wien sicher derselbe Kalendertag wie „heute“ im Browser
const justNow = () => new Date(Date.now() - 1000).toISOString();

async function layoutOk(page, width) {
	await page.setViewportSize({ width, height: 844 });
	const card = page.locator('.today-done');
	await expect(card).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	for (const el of await card.locator('a, button').all()) {
		const box = await el.boundingBox();
		expect(box.height).toBeGreaterThanOrEqual(44);
		expect(box.width).toBeGreaterThanOrEqual(44);
		expect(box.x + box.width).toBeLessThanOrEqual(width);
	}
}

for (const scheme of ['light', 'dark']) {
	test(`Server-Einheit heute: „Heute erledigt“ statt „Starten“, Link zur Einheit, Nochmal starten (${scheme})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		await mockApi(page, { preset: preset([{ started: justNow(), kind: 'kraft', title: NAME, template: 'own_gk', duration_min: 62, sets_planned: 14, sets: [{ key: 'bp', kg: 40, reps: 12 }, { key: 'bp', kg: 40, reps: 12 }, { key: 'bp', kg: 20, reps: 10, type: 'warmup' }], cardio: [{ phase: 'ausdauer', role: 'main', minutes: 20 }] }]) });
		await login(page);
		const card = page.locator('.today-done');
		await expect(card).toContainText('Heute erledigt');
		await expect(card).toContainText(NAME);
		await expect(card).toContainText('62 min · Sätze 2/14 · Zone 2 20 min');
		await expect(card).not.toContainText('noch nicht hochgeladen');
		await expect(page.locator('.today-card')).toHaveCount(0); // kein „Heute geplant“ mit „Starten“
		await expect(page.getByRole('button', { name: `${NAME} starten`, exact: true })).toHaveCount(0);
		await expect(card.getByRole('button', { name: `${NAME} nochmal starten` })).toBeVisible();
		await expect(card.getByRole('button', { name: `Wenig Zeit für ${NAME}?` })).toBeVisible();
		// Kalender: derselbe Tag ist erledigt
		await expect(page.locator('.days li.today')).toHaveAttribute('data-kind', 'kraft');
		// die anderen Routinen stehen weiter darunter
		await expect(page.getByRole('heading', { name: 'Weitere Routinen' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Mittwoch · Ausdauer starten' })).toBeVisible();
		await layoutOk(page, 390);
		await layoutOk(page, 360);
		await card.getByRole('link', { name: /Heute erledigt/ }).click();
		await expect(page).toHaveURL(/\/einheiten\/bearbeiten\?id=ps0$/);
	});

	test(`Wartende Outbox-Einheit zählt als erledigt, nach dem Upload ohne Rücksprung (${scheme})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		let blocked = true;
		const db = await mockApi(page, { preset: preset(), failWrites: () => blocked });
		await login(page);
		await expect(page.locator('.today-card')).toBeVisible(); // noch nichts erledigt: „Starten“
		await page.evaluate((started) => {
			localStorage.setItem('tl-outbox', JSON.stringify([{
				client_id: 'heute-1', tplId: 'own_gk', tplKey: 'gk.u.u1',
				session: { kind: 'kraft', phase: '', title: 'Ganzkörper · Krafttag', started, ended: started, duration_min: 47, volume_kg: 0, shoulder: 0, note: '', prep_done: [], sets_planned: 14 },
				sets: [{ key: 'bp', set_no: 1, kg: 40, reps: 12 }],
				cardio: [],
				sessionId: null, doneSets: 0, doneCardio: 0, error: ''
			}]));
		}, justNow());
		await page.reload();
		const card = page.locator('.today-done');
		await expect(card).toContainText('47 min · Sätze 1/14');
		await expect(card).toContainText('noch nicht hochgeladen');
		await expect(page.locator('.today-card')).toHaveCount(0);
		await expect(page.locator('.days li.today')).toHaveAttribute('data-kind', 'kraft');
		await expect(card.getByRole('link', { name: /Heute erledigt/ })).toHaveAttribute('href', '/einheiten/bearbeiten?pending=heute-1');
		await layoutOk(page, 390);
		await layoutOk(page, 360);

		// Upload: die Karte bleibt „erledigt“, auch bevor der Auswertungsstand neu geladen ist
		let statsDone = false;
		await page.route(/\/api\/collections\/cardio_logs\/records\?/, async (route) => {
			if (route.request().method() !== 'GET') return route.fallback();
			await new Promise((r) => setTimeout(r, 3000));
			statsDone = true;
			return route.fallback();
		});
		blocked = false;
		await page.evaluate(() => dispatchEvent(new Event('online')));
		await expect.poll(() => db.sessions.length).toBe(1);
		await expect(card).not.toContainText('noch nicht hochgeladen');
		expect(await page.locator('.today-card').count()).toBe(0); // sofort, ohne Warten
		expect(statsDone).toBe(false); // Auswertungsstand noch nicht neu geladen
		await expect(card).toContainText('47 min · Sätze 1/14');
		await expect(card.getByRole('link', { name: /Heute erledigt/ })).toHaveAttribute('href', `/einheiten/bearbeiten?id=${db.sessions[0].id}`);
		await expect.poll(() => statsDone).toBe(true);
		await expect(page.locator('.today-card')).toHaveCount(0);
	});
}

test('Andere Art erledigt den Tag nicht; gestern zählt nicht', async ({ page }) => {
	const yesterday = new Date(Date.now() - 36 * 3600000).toISOString();
	await mockApi(page, { preset: preset([
		{ started: justNow(), kind: 'ausdauer', title: 'Mittwoch · Ausdauer', template: 'own_mi', duration_min: 30, cardio: [{ phase: 'ausdauer', role: 'main', minutes: 30 }] },
		{ started: yesterday, kind: 'kraft', title: NAME, template: 'own_gk', duration_min: 60 }
	]) });
	await login(page);
	await expect(page.locator('.today-done')).toHaveCount(0);
	await expect(page.locator('.today-card').getByRole('button', { name: `${NAME} starten` })).toBeVisible();
	await expect(page.locator('.days li.today')).toHaveAttribute('data-kind', 'ausdauer'); // Kalender zeigt die Ausdauer
});

test('Laufende Einheit der heutigen Routine: Karte bietet „Weiter“, nicht „erledigt“', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await login(page);
	await page.locator('.today-card').getByRole('button', { name: `${NAME} starten` }).click();
	await expect(page).toHaveURL(/\/einheit$/);
	await page.goto('/');
	await expect(page.locator('.today-done')).toHaveCount(0);
	const card = page.locator('.today-card');
	await expect(card.getByRole('link', { name: 'Weiter' })).toHaveAttribute('href', '/einheit');
	await expect(card.getByRole('button', { name: 'Wenig Zeit?' })).toHaveCount(0);
	await expect(page.getByRole('link', { name: /Laufende Einheit fortsetzen/ })).toBeVisible();
});
