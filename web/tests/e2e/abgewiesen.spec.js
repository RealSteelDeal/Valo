import { test, expect, devices } from '@playwright/test';
import { mockApi, login } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

// Vom Server abgewiesene Einheit (Lukas 24. 12. 2026, Prüfung V-001): schon in der Leseansicht erkennbar und von dort
// neu hochzuladen; abgelaufene Anmeldung heißt nicht „abgewiesen“; teilweise hochgeladen: neu hochladen oder löschen.
const entry = (more = {}) => {
	const started = new Date(Date.now() - 3600000).toISOString();
	return {
		client_id: 'rej-1', tplKey: 'gk',
		session: { kind: 'kraft', phase: '', title: 'Abgewiesen', started, ended: started, duration_min: 47, volume_kg: 0, shoulder: 1, note: '', prep_done: [], sets_planned: 2 },
		sets: [], cardio: [], sessionId: null, doneSets: 0, doneCardio: 0, error: 'Failed to create record.', errorStatus: 400, ...more
	};
};
const put = (page, e) => page.evaluate((e) => localStorage.setItem('tl-outbox', JSON.stringify([e])), e);
const box = (page) => page.locator('.rejbox');

test('Leseansicht zeigt die Abweisung; „Erneut hochladen“ meldet den zweiten Fehlschlag und lädt danach hoch', async ({ page }) => {
	let status = 400;
	const db = await mockApi(page);
	await page.route('**/api/collections/sessions/records*', (route) => (route.request().method() === 'POST' && status
		? route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ status, message: 'Failed to create record.', data: {} }) })
		: route.fallback()));
	await login(page);
	await put(page, entry());
	await page.goto('/einheiten/bearbeiten?pending=rej-1&von=verlauf');
	await expect(box(page)).toHaveText('Der Server hat diese Einheit nicht angenommen. Angaben prüfen und erneut hochladen, oder die Einheit löschen.');
	await expect(page.locator('.tl-page-sub')).toContainText('nicht hochgeladen');
	await expect(page.locator('.tl-page-sub')).not.toContainText('noch nicht hochgeladen');
	const retry = page.getByRole('button', { name: 'Erneut hochladen' });
	await expect(retry).toBeInViewport({ ratio: 1 });
	await expect(page.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeVisible();

	// wieder abgewiesen: Meldung, Knopf bleibt bedienbar
	await retry.click();
	await expect(page.locator('.savebar [role=alert]')).toHaveText('Der Server hat die Einheit wieder nicht angenommen. Angaben prüfen und erneut hochladen, oder die Einheit löschen.');
	await expect(retry).toBeEnabled();
	expect(db.sessions).toHaveLength(0);

	// ohne Netz gesperrt, mit Grund
	await page.context().setOffline(true);
	await expect(page.getByText('Hochladen geht nur mit Netz.')).toBeVisible();
	await expect(retry).toBeDisabled();
	await page.context().setOffline(false);

	// Server nimmt an
	status = 0;
	await expect(retry).toBeEnabled();
	await retry.click();
	await expect.poll(() => db.sessions.length).toBe(1);
	await expect(page.locator('.toast')).toContainText('Einheit hochgeladen.');
	await expect(box(page)).toHaveCount(0);
	await expect(page.locator('.tl-page-sub')).not.toContainText('hochgeladen');
});

test('Abgelaufene Anmeldung heißt nicht „abgewiesen“', async ({ page }) => {
	await mockApi(page);
	await page.route('**/api/collections/sessions/records*', (route) => (route.request().method() === 'POST'
		? route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ status: 401, message: 'Unauthorized.', data: {} }) })
		: route.fallback()));
	await login(page);
	await put(page, entry({ error: 'Unauthorized.', errorStatus: 401 }));
	await page.goto('/einheiten/bearbeiten?pending=rej-1&von=verlauf');
	await expect(box(page)).toHaveText('Noch nicht hochgeladen: Anmeldung abgelaufen – bitte neu anmelden.');
	await expect(page.getByRole('button', { name: 'Erneut hochladen' })).toBeVisible();
});

test('Teilweise hochgeladen: erkennbar, „Einheit löschen“ statt „Bearbeiten“, Löschen verspricht kein Rückgängig', async ({ page }) => {
	await mockApi(page);
	await page.route('**/api/collections/set_logs/records*', (route) => (route.request().method() === 'POST'
		? route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ status: 400, message: 'Failed to create record.', data: {} }) })
		: route.fallback()));
	await login(page);
	await put(page, entry({ sessionId: 'abcdefghijklmno', sets: [{ key: 'bp', set_no: 1, kg: 40, reps: 12 }] }));
	await page.goto('/einheiten/bearbeiten?pending=rej-1&von=verlauf');
	await expect(box(page)).toHaveText('Der Server hat einen Teil dieser Einheit nicht angenommen. Erneut hochladen oder die Einheit löschen; ändern lässt sie sich nicht mehr.');
	await expect(page.getByRole('button', { name: 'Erneut hochladen' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Bearbeiten', exact: true })).toHaveCount(0);
	await page.locator('.savebar').getByRole('button', { name: 'Einheit löschen' }).click();
	const ask = page.getByRole('dialog', { name: 'Einheit löschen?' });
	await expect(ask).toContainText('Das lässt sich nicht rückgängig machen.');
	await expect(ask).not.toContainText('kurz rückgängig');
});
