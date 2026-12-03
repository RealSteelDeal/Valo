import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, saveSession } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

// iPhone-App mit gemocktem nativem Pulsmodul: sendet alle 0,5 s „120“, zeichnet je Sekunde auf.
async function fakeBelt(page, { paired = false } = {}) {
	await page.addInitScript((paired) => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async (k) => (window.__tlHaptics = [...(window.__tlHaptics || []), k]);
		if (paired) localStorage.setItem('tl-hr-device', JSON.stringify({ id: 'H10-1', name: 'Polar H10 ABCD1234' }));
		const listeners = { hr: [], status: [] };
		let startT = null;
		let iv = null;
		const gen = () => {
			const t = [], bpm = [];
			for (let x = startT; startT && x <= Date.now(); x += 1000) { t.push(x); bpm.push(120); }
			return { t, bpm };
		};
		window.__tlCalls = [];
		window.__tlHeartRate = {
			scan: async () => ({ devices: [{ id: 'H10-1', name: 'Polar H10 ABCD1234' }] }),
			connect: async (o) => {
				window.__tlCalls.push(['connect', o.id]);
				listeners.status.forEach((f) => f({ state: 'connected', name: 'Polar H10' }));
				if (!iv) iv = setInterval(() => listeners.hr.forEach((f) => f({ bpm: 120, t: Date.now() })), 500);
			},
			disconnect: async () => { window.__tlCalls.push(['disconnect']); clearInterval(iv); iv = null; },
			addListener: async (ev, f) => { listeners[ev].push(f); return { remove: () => { listeners[ev] = listeners[ev].filter((x) => x !== f); } }; },
			startRecording: async ({ resume }) => { window.__tlCalls.push(['start', resume]); if (!(resume && startT)) startT = Date.now(); },
			getSamples: async () => gen(),
			stopRecording: async () => { const r = gen(); startT = null; window.__tlCalls.push(['stop']); return r; },
			status: async () => ({ state: 'connected', recording: !!startT, count: 0 })
		};
	}, paired);
}

test('Einstellungen: Gurt koppeln, Zone 2 aus Alter und Ruhepuls', async ({ page }) => {
	await fakeBelt(page);
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1986, weight_kg: 90 };
	await login(page);
	await page.goto('/einstellungen');
	const z = page.locator('.need', { hasText: 'Zone 2' });
	await expect(z).toContainText('115–137 /min');
	await expect(z).toContainText('HFmax 180 (geschätzt (Tanaka))');
	await page.getByLabel('Ruhepuls (/min)').fill('60');
	await expect(z).toContainText('108–131 /min');
	await expect(z).toContainText('Herzfrequenzreserve');
	await expect.poll(() => db.user.profile.hr_rest).toBe(60);

	await page.getByRole('button', { name: 'Pulsgurt koppeln' }).click();
	await page.getByRole('button', { name: 'Polar H10 ABCD1234' }).click();
	await expect(page.locator('.belt .on')).toHaveText('Polar H10 ABCD1234');
	await expect(page.getByRole('button', { name: 'Ruhepuls messen' })).toBeEnabled();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-hr-device')))).toEqual({ id: 'H10-1', name: 'Polar H10 ABCD1234' });
	await page.getByRole('button', { name: 'Gurt entfernen' }).click();
	await expect(page.getByRole('button', { name: 'Pulsgurt koppeln' })).toBeVisible();
});

test('Browser ohne App: kein Pulsgurt-Bereich, Zone 2 trotzdem berechnet', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1986, weight_kg: 90, hr_max: 186 };
	await login(page);
	await page.goto('/einstellungen');
	await expect(page.locator('.need', { hasText: 'Zone 2' })).toContainText('HFmax 186 (eigene Angabe)');
	await expect(page.getByRole('button', { name: 'Pulsgurt koppeln' })).toHaveCount(0);
});

test('Einheit: Live-Puls, Aufzeichnung über die ganze Einheit, Ø-Puls je Cardio-Teil vorbelegt', async ({ page }) => {
	await fakeBelt(page, { paired: true });
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1986, weight_kg: 90 };
	await login(page);
	await page.locator('.tpl').first().locator('button.primary').click();
	await expect(page.locator('.bar .hrv')).toHaveText('120');
	await expect(page.locator('.bar .hrv')).toHaveAttribute('data-z', 'z2');
	// Puls nicht von der Zeile abgeschnitten
	const hrBox = await page.locator('.bar .hrv').boundingBox();
	const ttlBox = await page.locator('.bar .ttl').boundingBox();
	expect(hrBox.x + hrBox.width).toBeLessThanOrEqual(ttlBox.x + ttlBox.width + 1);
	await page.reload();
	await expect(page.locator('.bar .hrv')).toHaveText('120');
	await page.waitForTimeout(2500);
	await endTraining(page);
	await expect(page.locator('.hrsum')).toContainText('Ø 120 · max 120 · Zone 2');
	await page.getByLabel('Aufwärm-Minuten').fill('10');
	await saveSession(page);
	await expect.poll(() => db.sessions.length).toBe(1);
	const s = db.sessions[0];
	expect(s).toMatchObject({ hr_avg: 120, hr_max: 120, hr_series: { step: 5 } });
	expect(s.hr_series.bpm.length).toBeGreaterThan(0);
	expect(s.hr_series.bpm.every((v) => v === 120 || v === null)).toBe(true);
	await expect.poll(() => db.cardio_logs.length).toBe(1);
	expect(db.cardio_logs[0]).toMatchObject({ phase: 'aufwaermen', minutes: 10, avg_hr: 120 });
	const calls = await page.evaluate(() => window.__tlCalls);
	expect(calls.map((c) => c[0])).toEqual(expect.arrayContaining(['start', 'connect', 'stop', 'disconnect']));
	expect(calls.find((c) => c[0] === 'start' && c[1] === true)).toBeTruthy(); // nach dem Neuladen fortgesetzt
	expect(await page.evaluate(() => localStorage.getItem('tl-hr-seen'))).toBe('120');

	await page.goto('/einheiten');
	await expect(page.locator('.list')).toContainText('Ø 120');
});

test('Ohne gekoppelten Gurt: keine Pulsanzeige, keine Pulsfelder', async ({ page }) => {
	await fakeBelt(page);
	const db = await mockApi(page);
	await login(page);
	await page.locator('.tpl').first().locator('button.primary').click();
	await expect(page.locator('.bar .ttl')).toBeVisible();
	await expect(page.locator('.bar .hrv')).toHaveCount(0);
	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.sessions[0].hr_avg).toBeUndefined();
});

test('Abmelden während einer Einheit beendet die Aufzeichnung und trennt den Gurt', async ({ page }) => {
	await fakeBelt(page, { paired: true });
	await mockApi(page);
	await login(page);
	await page.locator('.tpl').first().locator('button.primary').click();
	await expect.poll(() => page.evaluate(() => window.__tlCalls.map((c) => c[0]))).toContain('start');
	await page.goto('/einstellungen'); // Einheit läuft weiter (Zustand in tl-live)
	await page.evaluate(() => {
		const hr = window.__tlHeartRate;
		for (const k of ['stopRecording', 'disconnect']) { const f = hr[k]; hr[k] = (...a) => { sessionStorage.setItem(`tl-test-${k}`, '1'); return f(...a); }; }
	});
	await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
	const sheet = page.getByRole('dialog', { name: 'Trotzdem abmelden?' });
	await expect(sheet).toContainText('die laufende Einheit');
	await sheet.getByRole('button', { name: 'Abmelden und löschen' }).click();
	await expect(page.getByRole('button', { name: 'Anmelden' })).toBeVisible();
	expect(await page.evaluate(() => [sessionStorage.getItem('tl-test-stopRecording'), sessionStorage.getItem('tl-test-disconnect')])).toEqual(['1', '1']);
});
