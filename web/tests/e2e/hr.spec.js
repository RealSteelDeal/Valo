import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, saveSession, startRoutine } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

// iPhone-App mit gemocktem nativem Pulsmodul: sendet alle 0,5 s „120“, zeichnet je Sekunde auf.
// state: Status nach connect (wie HeartRateRecorder.swift); nur „connected“ liefert Werte.
// window.__tlBelt.emit(state) spielt einen Statuswechsel des Moduls nach; startError lässt startRecording scheitern.
async function fakeBelt(page, { paired = false, state = 'connected', startError = '', scanError = null } = {}) {
	await page.addInitScript(({ paired, state, startError, scanError }) => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async (k) => (window.__tlHaptics = [...(window.__tlHaptics || []), k]);
		if (paired) localStorage.setItem('tl-hr-device', JSON.stringify({ id: 'H10-1', name: 'Polar H10 ABCD1234' }));
		const listeners = { hr: [], status: [] };
		let startT = null;
		let iv = null;
		let cur = 'disconnected';
		const gen = () => {
			const t = [], bpm = [];
			for (let x = startT; startT && x <= Date.now(); x += 1000) { t.push(x); bpm.push(120); }
			return { t, bpm };
		};
		const emit = (st) => {
			cur = st;
			listeners.status.forEach((f) => f({ state: st, name: 'Polar H10' }));
			if (st === 'connected' && !iv) iv = setInterval(() => listeners.hr.forEach((f) => f({ bpm: 120, t: Date.now() })), 500);
			if (st !== 'connected') { clearInterval(iv); iv = null; }
		};
		window.__tlBelt = { emit, startError };
		window.__tlCalls = [];
		window.__tlSystem = { openSettings: async () => window.__tlCalls.push(['openSettings']) };
		window.__tlHeartRate = {
			scan: async () => {
				if (scanError) throw Object.assign(new Error(scanError.message), { code: scanError.code });
				return { devices: [{ id: 'H10-1', name: 'Polar H10 ABCD1234' }] };
			},
			connect: async (o) => {
				window.__tlCalls.push(['connect', o.id]);
				emit(state);
			},
			disconnect: async () => { window.__tlCalls.push(['disconnect']); clearInterval(iv); iv = null; },
			addListener: async (ev, f) => { listeners[ev].push(f); return { remove: () => { listeners[ev] = listeners[ev].filter((x) => x !== f); } }; },
			startRecording: async ({ resume }) => {
				window.__tlCalls.push(['start', resume]);
				if (window.__tlBelt.startError) throw new Error(window.__tlBelt.startError);
				if (!(resume && startT)) startT = Date.now();
			},
			getSamples: async () => gen(),
			stopRecording: async () => { const r = gen(); startT = null; window.__tlCalls.push(['stop']); return r; },
			status: async () => ({ state: cur, recording: !!startT, count: 0 })
		};
	}, { paired, state, startError, scanError });
}

const calls = (page, name) => page.evaluate((n) => window.__tlCalls.filter((c) => c[0] === n).length, name);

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
	await startRoutine(page);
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
	await startRoutine(page);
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
	await startRoutine(page);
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

test('Einheit: Gurt-Status im Puls-Sheet – jeder Status zeigt Text und Aktion', async ({ page }) => {
	await fakeBelt(page, { paired: true, state: 'searching' });
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	const pill = page.locator('.bar .hrv');
	await expect(pill).toHaveText('–');
	await expect(pill).toHaveAccessibleName(/Kein Puls: Gurt wird gesucht/);
	const box = await pill.boundingBox();
	expect(box.height).toBeGreaterThanOrEqual(44);
	expect(box.width).toBeGreaterThanOrEqual(44);
	await pill.click();
	const sheet = page.getByRole('dialog', { name: 'Pulsgurt' });
	await expect(sheet).toContainText('Polar H10 ABCD1234');
	const status = sheet.locator('.bs-line');
	const retry = sheet.getByRole('button', { name: 'Erneut suchen' });
	const settings = sheet.getByRole('button', { name: 'Einstellungen öffnen' });
	const cases = [
		['searching', /Gurt wird gesucht/, null],
		['connecting', /Verbinde/, null],
		['notFound', /Nicht gefunden – Gurt anlegen \(Hautkontakt\), dann erneut suchen/, 'retry'],
		['noData', /Verbunden, aber keine Werte – Gurt befeuchten und anlegen/, 'retry'],
		['off', /Bluetooth ist aus/, null],
		['unauthorized', /Bluetooth nicht erlaubt/, 'settings'],
		['unsupported', /kein Bluetooth/, null],
		['disconnected', /Nicht verbunden/, 'retry']
	];
	for (const [state, text, action] of cases) {
		await page.evaluate((st) => window.__tlBelt.emit(st), state);
		await expect(status, state).toHaveText(text);
		await expect(retry, state).toHaveCount(action === 'retry' ? 1 : 0);
		await expect(settings, state).toHaveCount(action === 'settings' ? 1 : 0);
		if (action === 'retry') {
			const before = await calls(page, 'connect');
			await retry.click();
			await expect.poll(() => calls(page, 'connect'), state).toBe(before + 1);
			expect(await page.evaluate(() => window.__tlCalls.at(-1))).toEqual(['connect', 'H10-1']);
		}
		if (action === 'settings') {
			await settings.click();
			await expect.poll(() => calls(page, 'openSettings')).toBe(1);
		}
	}
	await page.evaluate(() => window.__tlBelt.emit('connected'));
	await expect(status).toHaveText(/Verbunden · 120 \/min · Zone 2|Verbunden · 120 \/min/);
	await expect(sheet.getByRole('button', { name: /Erneut|Einstellungen/ })).toHaveCount(0);
	await sheet.getByRole('button', { name: 'Schließen' }).click();
	await expect(pill).toHaveText('120');
	await expect(pill).toHaveAccessibleName(/^Puls 120/);
});

test('Einheit: Fehler beim Start der Aufzeichnung bleibt sichtbar, „Erneut versuchen“ startet neu', async ({ page }) => {
	await fakeBelt(page, { paired: true, startError: 'Speicher voll' });
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	const pill = page.locator('.bar .hrv');
	await expect(pill).toHaveClass(/problem/);
	await expect(pill).toHaveAccessibleName(/Aufzeichnung startet nicht/);
	await pill.click();
	const sheet = page.getByRole('dialog', { name: 'Pulsgurt' });
	await expect(sheet.getByRole('alert')).toHaveText('Aufzeichnung startet nicht: Speicher voll');
	expect(await calls(page, 'connect')).toBe(0); // startRecording scheiterte vor dem Verbinden
	await page.evaluate(() => { window.__tlBelt.startError = ''; });
	await sheet.getByRole('button', { name: 'Erneut versuchen' }).click();
	await expect(sheet.getByRole('alert')).toHaveCount(0);
	await expect.poll(() => page.evaluate(() => window.__tlCalls.filter((c) => c[0] === 'start').map((c) => c[1]))).toEqual([false, true]);
	await expect(sheet.locator('.bs-line')).toHaveText(/Verbunden · 120/);
	await expect(pill).not.toHaveClass(/problem/);
});

test('Ruhepuls messen zeigt den Gurt-Status statt nur „–“', async ({ page }) => {
	await fakeBelt(page, { paired: true, state: 'searching' });
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen');
	await page.getByRole('button', { name: 'Ruhepuls messen' }).click();
	const belt = page.locator('.belt');
	await expect(belt).toContainText('Ruhig sitzen');
	await expect(belt.locator('.bs-line')).toHaveText(/Gurt wird gesucht/);
	await page.evaluate(() => window.__tlBelt.emit('notFound'));
	await expect(belt.locator('.bs-line')).toHaveText(/Nicht gefunden/);
	await belt.getByRole('button', { name: 'Erneut suchen' }).click();
	await expect.poll(() => calls(page, 'connect')).toBe(2);
	await page.evaluate(() => window.__tlBelt.emit('connected'));
	await expect(belt.locator('.bs-line')).toHaveCount(0);
	await expect(belt).toContainText('120 /min');
	await belt.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(page.getByRole('button', { name: 'Ruhepuls messen' })).toBeVisible();
});

test('Gurt koppeln ohne Bluetooth-Erlaubnis: Hinweis mit Weg in die iOS-Einstellungen', async ({ page }) => {
	await fakeBelt(page, { scanError: { message: 'Bluetooth-Zugriff nicht erlaubt', code: 'unauthorized' } });
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen');
	await page.getByRole('button', { name: 'Pulsgurt koppeln' }).click();
	await expect(page.locator('.belt .msg')).toContainText('nicht erlaubt');
	await page.locator('.belt').getByRole('button', { name: 'Einstellungen öffnen' }).click();
	await expect.poll(() => calls(page, 'openSettings')).toBe(1);
});
