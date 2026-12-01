import { test, expect, devices } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

// iPhone-App mit gemocktem Gym-Modul; window.__tlGymEmit(kind, t) spielt ein Ereignis ein.
async function fakeGym(page, { gym = null, events = [], auth = 'always' } = {}) {
	await page.addInitScript(({ gym, events, auth }) => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async () => {};
		const state = { gym, events, auth, active: null, listeners: [] };
		window.__tlGymState = state;
		window.__tlGymEmit = (kind, t) => { state.events.push({ kind, t }); state.listeners.forEach((f) => f({ kind, t })); };
		window.__tlGym = {
			status: async () => ({ auth: state.auth, monitoring: !!state.gym, gym: state.gym, events: [...state.events] }),
			locate: async () => ({ lat: 47.38, lon: 13.45, accuracy: 12 }),
			setGym: async (g) => { state.gym = g; },
			clearGym: async () => { state.gym = null; state.events = []; },
			requestAlways: async () => { state.auth = 'always'; },
			setSessionActive: async ({ active }) => { state.active = active; },
			addListener: async (ev, f) => { state.listeners.push(f); return { remove() {} }; }
		};
	}, { gym, events, auth });
}

test('Einstellungen: Studio vor Ort merken, Radius ändern, entfernen', async ({ page }) => {
	await fakeGym(page, { auth: 'whenInUse' });
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen');
	await page.getByRole('button', { name: /Ich bin im Studio/ }).click();
	await expect(page.getByText('Standort gemerkt (Genauigkeit ±12 m).')).toBeVisible();
	await expect(page.locator('.on', { hasText: 'MyGym Radstadt' })).toBeVisible();
	await expect(page.getByText(/Erkennung aktiv/)).toBeVisible();
	await page.getByRole('radiogroup', { name: 'Radius' }).getByRole('radio', { name: '250 m' }).click();
	await expect.poll(() => page.evaluate(() => window.__tlGymState.gym.radius)).toBe(250);
	await page.getByRole('button', { name: 'Entfernen', exact: true }).click();
	await expect(page.getByRole('button', { name: /Ich bin im Studio/ })).toBeVisible();
});

test('Ankommen: Startvorschlag auf der Startseite, „Nicht jetzt“ blendet ihn aus', async ({ page }) => {
	await fakeGym(page, { gym: { name: 'MyGym Radstadt', radius: 150, lat: 1, lon: 1 }, events: [{ kind: 'enter', t: Date.now() - 5 * 60000 }] });
	await mockApi(page);
	await login(page);
	const card = page.locator('.gymhere');
	await expect(card).toContainText('Du bist im MyGym Radstadt.');
	await card.getByRole('button', { name: 'Nicht jetzt' }).click();
	await expect(card).toHaveCount(0);
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
	await expect(page.locator('.gymhere')).toHaveCount(0);
});

test('Verlassen während der Einheit: Zeit endet beim Verlassen, „Zurück zum Training“ hebt es auf', async ({ page }) => {
	await fakeGym(page, { gym: { name: 'MyGym Radstadt', radius: 150, lat: 1, lon: 1 }, events: [{ kind: 'enter', t: Date.now() - 60000 }] });
	await mockApi(page);
	await login(page);
	await page.locator('.gymhere').getByRole('button', { name: /starten/ }).click();
	await expect(page).toHaveURL(/\/einheit$/);
	await expect.poll(() => page.evaluate(() => window.__tlGymState.active)).toBe(true);
	await page.waitForTimeout(1200);
	const exitAt = Date.now() - 300;
	await page.evaluate((t) => window.__tlGymEmit('exit', t), exitAt);
	await expect(page.getByRole('heading', { name: 'Einheit abschließen' })).toBeVisible();
	await expect(page.locator('.autoend')).toContainText('Automatisch beendet beim Verlassen von MyGym Radstadt');
	const ended = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')).ended);
	expect(Date.parse(ended)).toBe(exitAt);
	await page.getByRole('button', { name: 'Zurück zum Training' }).click();
	await expect(page.locator('.stepnav')).toBeVisible();
	await page.reload();
	await expect(page.locator('.stepnav')).toBeVisible(); // derselbe Austritt beendet nicht erneut
});
