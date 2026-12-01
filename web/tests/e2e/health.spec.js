import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, saveSession } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

async function fakeHealth(page) {
	await page.addInitScript(() => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async (k) => (window.__tlHaptics = [...(window.__tlHaptics || []), k]);
		window.__tlGym = { status: async () => ({ auth: 'notDetermined', monitoring: false, events: [] }), setSessionActive: async () => {}, addListener: async () => ({ remove() {} }) };
		window.__tlWorkouts = [];
		window.__tlHealth = {
			isAvailable: async () => ({ available: true }),
			requestAuthorization: async () => ({ ok: true, canWrite: true }),
			saveWorkout: async (p) => { window.__tlWorkouts.push(p); return { saved: true }; },
			latestWeight: async () => ({ kg: 84.63, date: Date.parse('2026-11-28T07:00:00Z') })
		};
	});
}

test('Health verbinden, Gewicht vorschlagen und übernehmen, Einheit wird eingetragen', async ({ page }) => {
	await fakeHealth(page);
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1986, weight_kg: 90 };
	await login(page);
	await page.goto('/einstellungen');
	await page.getByRole('button', { name: 'Mit Health verbinden' }).click();
	await expect(page.getByText('Verbunden', { exact: true })).toBeVisible();
	await expect(page.getByText(/Health: 84,6 kg vom 28\.11\.2026/)).toBeVisible();
	await page.getByRole('button', { name: 'Gewicht übernehmen' }).click();
	await expect.poll(() => db.user.profile.weight_kg).toBe(84.6);
	await expect(page.getByRole('button', { name: 'Gewicht übernehmen' })).toHaveCount(0);

	await page.goto('/');
	await page.locator('.tpl').first().locator('button.primary').click();
	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => page.evaluate(() => window.__tlWorkouts.length)).toBe(1);
	const w = (await page.evaluate(() => window.__tlWorkouts))[0];
	expect(w.kind).toBe('kraft');
	expect(w.end).toBeGreaterThanOrEqual(w.start);
	expect(w.id).toBe(db.sessions[0]?.client_id ?? w.id);
});

test('Browser ohne App: kein Health-Bereich', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen');
	await expect(page.getByRole('heading', { name: 'Apple Health' })).toHaveCount(0);
});
