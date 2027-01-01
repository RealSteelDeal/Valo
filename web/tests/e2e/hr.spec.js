import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, saveSession, startRoutine, openPart } from '../helpers/mock-api.js';
import { dateIn } from '../helpers/clock.js';
import { openSetting, settingRow } from '../helpers/settings.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

// iPhone-App mit gemocktem nativem Pulsmodul: sendet alle 0,5 s „120“, zeichnet je Sekunde auf.
// state: Status nach connect (wie HeartRateRecorder.swift); nur „connected“ liefert Werte.
// window.__tlBelt.emit(state) spielt einen Statuswechsel des Moduls nach; startError lässt startRecording scheitern,
// connectError (message, code) connect. initial = Stand vor dem ersten connect (status()); silent: connect meldet
// keinen Wechsel (Bluetooth aus mit schon angelegtem Manager, Gurt schon verbunden).
async function fakeBelt(page, { paired = false, state = 'connected', startError = '', scanError = null, connectError = null, initial = 'disconnected', silent = false } = {}) {
	await page.addInitScript(({ paired, state, startError, scanError, connectError, initial, silent }) => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async (k) => (window.__tlHaptics = [...(window.__tlHaptics || []), k]);
		if (paired) localStorage.setItem('tl-hr-device', JSON.stringify({ id: 'H10-1', name: 'Polar H10 ABCD1234' }));
		const listeners = { hr: [], status: [] };
		let startT = null;
		let iv = null;
		let cur = initial;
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
		window.__tlBelt = { emit, startError, connectError };
		window.__tlCalls = [];
		window.__tlSystem = { openSettings: async () => window.__tlCalls.push(['openSettings']) };
		window.__tlHeartRate = {
			scan: async () => {
				if (scanError) throw Object.assign(new Error(scanError.message), { code: scanError.code });
				return { devices: [{ id: 'H10-1', name: 'Polar H10 ABCD1234' }] };
			},
			connect: async (o) => {
				window.__tlCalls.push(['connect', o.id]);
				const err = window.__tlBelt.connectError;
				if (err) throw Object.assign(new Error(err.message), { code: err.code });
				if (!silent) emit(state);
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
	}, { paired, state, startError, scanError, connectError, initial, silent });
}

const calls = (page, name) => page.evaluate((n) => window.__tlCalls.filter((c) => c[0] === n).length, name);

test('Einstellungen: Gurt koppeln, Ausdauer-Puls aus Alter und Ruhepuls', async ({ page }) => {
	await fakeBelt(page);
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: Number(dateIn().slice(0, 4)) - 40, weight_kg: 90 }; // 40 Jahre, auch im nächsten Jahr
	await login(page);
	await page.goto('/einstellungen');
	await expect(settingRow(page, 'puls').locator('[data-value]')).toHaveText('Aus');
	await openSetting(page, 'koerperprofil', { goto: false });
	const z = page.locator('.need', { hasText: 'Ausdauer-Puls' });
	await expect(z).toContainText('115–137 /min');
	await expect(z).toContainText('HFmax 180 · geschätzt (Tanaka)');
	await page.getByLabel('Ruhepuls (/min)').fill('60');
	await expect(z).toContainText('108–131 /min');
	await expect(z).toContainText('Herzfrequenzreserve');
	await expect.poll(() => db.user.profile.hr_rest).toBe(60);

	await openSetting(page, 'pulsgurt', { goto: false });
	// Vor dem Systemdialog die eigene Erklärung (studio-ios-p17.md, Entscheidung 20); „Später“ fragt iOS nicht
	await page.getByRole('button', { name: 'Pulsgurt koppeln' }).click();
	const why = page.getByRole('group', { name: 'Pulsgurt koppeln' });
	await expect(why).toContainText('fragt iOS nach Bluetooth');
	await expect(why).toBeFocused();
	await why.getByRole('button', { name: 'Später' }).click();
	await expect(why).toHaveCount(0);
	expect(await calls(page, 'scan')).toBe(0);
	await page.getByRole('button', { name: 'Pulsgurt koppeln' }).click();
	await why.getByRole('button', { name: 'Weiter' }).click();
	await page.getByRole('button', { name: 'Polar H10 ABCD1234' }).click();
	await expect(page.locator('#pulsgurt .on')).toHaveText('Polar H10 ABCD1234');
	await expect(page.getByRole('button', { name: 'Ruhepuls messen' })).toBeEnabled();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-hr-device')))).toEqual({ id: 'H10-1', name: 'Polar H10 ABCD1234' });
	await page.getByRole('button', { name: 'Gurt entfernen' }).click();
	await expect(page.getByRole('button', { name: 'Pulsgurt koppeln' })).toBeVisible();
});

test('Browser ohne App: kein Pulsgurt-Bereich, Ausdauer-Puls trotzdem berechnet', async ({ page }) => {
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: 1986, weight_kg: 90, hr_max: 186 };
	await login(page);
	await openSetting(page, 'koerperprofil');
	await expect(page.locator('.need', { hasText: 'Ausdauer-Puls' })).toContainText('HFmax 186 · eigene Angabe');
	await openSetting(page, 'puls', { goto: false });
	await expect(page.getByRole('button', { name: 'Import-Schlüssel erzeugen' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Pulsgurt koppeln' })).toHaveCount(0);
});

test('Einheit: Live-Puls, Aufzeichnung über die ganze Einheit, Ø-Puls je Cardio-Teil vorbelegt', async ({ page }) => {
	await fakeBelt(page, { paired: true });
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: Number(dateIn().slice(0, 4)) - 40, weight_kg: 90 }; // 40 Jahre, auch im nächsten Jahr
	await login(page);
	await startRoutine(page);
	await expect(page.locator('.bar .hrv')).toHaveText('120');
	await expect(page.locator('.bar .hrv')).toHaveAttribute('data-z', 'z2');
	// Puls nicht von der Zeile abgeschnitten
	const hrBox = await page.locator('.bar .hrv').boundingBox();
	const barBox = await page.locator('header.bar').boundingBox();
	expect(hrBox.x + hrBox.width).toBeLessThanOrEqual(barBox.x + barBox.width + 1);
	expect(await page.locator('.bar .hrv').evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
	await page.reload();
	await expect(page.locator('.bar .hrv')).toHaveText('120');
	await page.waitForTimeout(2500);
	await endTraining(page);
	await expect(page.locator('.hrsum')).toContainText(/Ø\s120 · max\s120.*min im Ausdauer-Puls/);
	await openPart(page, 'Aufwärmen');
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

	await page.goto('/verlauf?tab=einheiten');
	await expect(page.locator('.list')).toContainText('Ø 120');
});

// Korrektur A5, Prüfung: Scheitert das Ablegen (Speicher voll), läuft die Aufzeichnung weiter; nach „Zurück“ und einem
// zweiten Versuch stehen alle Werte in der Einheit, gestoppt wird erst nach dem Ablegen.
test('Speicher voll beim Speichern: Puls zeichnet weiter auf, gestoppt erst nach dem Ablegen', async ({ page }) => {
	await fakeBelt(page, { paired: true });
	const db = await mockApi(page);
	db.user.profile = { sex: 'm', birth_year: Number(dateIn().slice(0, 4)) - 40, weight_kg: 90 }; // 40 Jahre, auch im nächsten Jahr
	await login(page);
	await startRoutine(page);
	await expect(page.locator('.bar .hrv')).toHaveText('120');
	await endTraining(page);
	await page.evaluate(() => {
		const orig = Storage.prototype.setItem;
		window.__tlRestore = () => (Storage.prototype.setItem = orig);
		Storage.prototype.setItem = function (k, v) {
			if (k === 'tl-outbox') throw new DOMException('voll', 'QuotaExceededError');
			return orig.call(this, k, v);
		};
	});
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.locator('.saveerr')).toContainText('Speicher auf dem Gerät voll');
	expect(await calls(page, 'stop')).toBe(0);
	await page.getByRole('button', { name: 'Zurück zur Einheit' }).click();
	await expect(page.locator('.bar .hrv')).toHaveText('120');
	await page.evaluate(() => window.__tlRestore());
	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.sessions[0]).toMatchObject({ hr_avg: 120, hr_source: 'gurt' });
	expect(await calls(page, 'stop')).toBe(1);
});

// „Speichern“ liest zuerst den Puls: Wer währenddessen „Zurück“ tippt, bekäme sonst eine wieder offene Einheit, die
// gleich darauf mit den alten Werten abgelegt und verworfen wird
test('Während „Speichern“ noch den Puls liest, ist „Zurück“ gesperrt', async ({ page }) => {
	await fakeBelt(page, { paired: true });
	const db = await mockApi(page);
	await login(page);
	await startRoutine(page);
	await expect(page.locator('.bar .hrv')).toHaveText('120');
	await endTraining(page);
	await page.evaluate(() => {
		const hr = window.__tlHeartRate;
		const read = hr.getSamples;
		hr.getSamples = async () => { await new Promise((ok) => (window.__tlRead = ok)); return read(); };
	});
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	const back = page.getByRole('button', { name: 'Zurück zur Einheit' });
	await expect(back).toBeDisabled();
	await page.evaluate(() => window.__tlRead());
	await expect(page.locator('main.done h1')).toBeVisible();
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.sessions[0]).toMatchObject({ hr_avg: 120 });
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
	await sheet.getByRole('button', { name: 'Abmelden und Daten löschen' }).click();
	await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
	expect(await page.evaluate(() => [sessionStorage.getItem('tl-test-stopRecording'), sessionStorage.getItem('tl-test-disconnect')])).toEqual(['1', '1']);
});

const destructiveInk = (page) => page.evaluate(() => {
	const probe = document.createElement('span');
	probe.style.color = 'var(--destructive-ink)';
	document.body.append(probe);
	const c = getComputedStyle(probe).color;
	probe.remove();
	return c;
});

test('Einheit: Gurt-Status im Puls-Sheet – jeder Status zeigt Text und Aktion, die Kopfzeile Warten oder Problem', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten in der Bewegung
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
	const red = await destructiveInk(page);
	await pill.click();
	const sheet = page.getByRole('dialog', { name: 'Pulsgurt' });
	await expect(sheet).toContainText('Polar H10 ABCD1234');
	const status = sheet.locator('.bs-state');
	const settings = sheet.getByRole('button', { name: 'Einstellungen öffnen' });
	const anyRetry = sheet.getByRole('button', { name: /Erneut suchen|Neu verbinden/ });
	const cases = [
		['searching', /Gurt wird gesucht/, null],
		['connecting', /Verbinde/, null],
		['notFound', /Nicht gefunden – Gurt anlegen \(Hautkontakt\), dann erneut suchen/, 'Erneut suchen'],
		['noData', /Verbunden, aber keine Werte – sitzt der Gurt mit feuchten Elektroden auf der Haut\? Sonst neu verbinden/, 'Neu verbinden'],
		['off', /Bluetooth ist aus/, null],
		['unauthorized', /Bluetooth nicht erlaubt/, 'settings'],
		['unsupported', /kein Bluetooth/, null],
		['disconnected', /Nicht verbunden/, 'Erneut suchen']
	];
	for (const [state, text, action] of cases) {
		await page.evaluate((st) => window.__tlBelt.emit(st), state);
		await expect(status, state).toHaveText(text);
		// Kopfzeile: Warten grau „–“, Problem rot „Gurt?“
		const waiting = state === 'searching' || state === 'connecting';
		await expect(pill, state).toHaveText(waiting ? '–' : 'Gurt?');
		if (waiting) await expect(pill, state).not.toHaveClass(/problem/);
		else {
			await expect(pill, state).toHaveClass(/problem/);
			await expect(pill, state).toHaveCSS('color', red);
		}
		const isRetry = action && action !== 'settings';
		await expect(anyRetry, state).toHaveCount(isRetry ? 1 : 0);
		await expect(settings, state).toHaveCount(action === 'settings' ? 1 : 0);
		if (isRetry) {
			await expect(anyRetry, state).toHaveText(action);
			const before = await calls(page, 'connect');
			await anyRetry.click();
			await expect.poll(() => calls(page, 'connect'), state).toBe(before + 1);
			expect(await page.evaluate(() => window.__tlCalls.at(-1))).toEqual(['connect', 'H10-1']);
		}
		if (action === 'settings') {
			await settings.click();
			await expect.poll(() => calls(page, 'openSettings')).toBe(1);
		}
	}
	// Knöpfe im globalen Stil: die Aktion als Hauptaktion 48 px, „Schließen“ als Nebenaktion 44 px (N6, Korrektur B2)
	await page.evaluate(() => window.__tlBelt.emit('noData'));
	const h = async (name) => (await sheet.getByRole('button', { name }).boundingBox()).height;
	expect(await h('Neu verbinden')).toBe(48);
	expect(await h('Schließen')).toBe(44);
	await page.evaluate(() => window.__tlBelt.emit('connected'));
	await expect(status).toHaveText(/Verbunden · 120\s\/min · Ausdauer-Puls|Verbunden · 120\s\/min/);
	await expect(sheet.getByRole('button', { name: /Erneut|Einstellungen|Neu verbinden/ })).toHaveCount(0);
	await sheet.getByRole('button', { name: 'Schließen' }).click();
	await expect(pill).toHaveText('120');
	await expect(pill).not.toHaveClass(/problem/);
	await expect(pill).toHaveAccessibleName(/^120 – Puls vom Gurt/);
});

test('Einheit: Fehler beim Start der Aufzeichnung bleibt sichtbar, „Erneut versuchen“ startet neu', async ({ page }) => {
	await fakeBelt(page, { paired: true, startError: 'Speicher voll' });
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	const pill = page.locator('.bar .hrv');
	await expect(pill).toHaveClass(/problem/);
	await expect(pill).toHaveText('Gurt?');
	await expect(pill).toHaveAccessibleName(/Aufzeichnung startet nicht/);
	await pill.click();
	const sheet = page.getByRole('dialog', { name: 'Pulsgurt' });
	await expect(sheet.getByRole('alert')).toHaveText('Aufzeichnung startet nicht: Speicher voll');
	expect(await calls(page, 'connect')).toBe(0); // startRecording scheiterte vor dem Verbinden
	await page.evaluate(() => { window.__tlBelt.startError = ''; });
	await sheet.getByRole('button', { name: 'Erneut versuchen' }).click();
	await expect(sheet.getByRole('alert')).toHaveCount(0);
	await expect.poll(() => page.evaluate(() => window.__tlCalls.filter((c) => c[0] === 'start').map((c) => c[1]))).toEqual([false, true]);
	await expect(sheet.locator('.bs-state')).toHaveText(/Verbunden · 120/);
	await expect(pill).not.toHaveClass(/problem/);
});

test('Einheit: ungültige Geräte-ID bzw. zweiter Fehlschlag – Weg zum Neu-Koppeln statt „Erneut versuchen“', async ({ page }) => {
	await fakeBelt(page, { paired: true, connectError: { message: 'Geräte-ID fehlt', code: 'badId' } });
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	const pill = page.locator('.bar .hrv');
	await expect(pill).toHaveText('Gurt?');
	await pill.click();
	const sheet = page.getByRole('dialog', { name: 'Pulsgurt' });
	await expect(sheet.getByRole('alert')).toHaveText('Gurt nicht gefunden. Bitte neu verbinden.');
	await expect(sheet).toContainText('neu koppeln');
	await expect(sheet.getByRole('button', { name: 'Erneut versuchen' })).toHaveCount(0);
	const link = sheet.getByRole('link', { name: 'Zum Pulsgurt' });
	await expect(link).toHaveAttribute('href', '/einstellungen/puls');
	await link.click();
	await expect(page).toHaveURL(/\/einstellungen\/puls$/);
	await expect(page.locator('#pulsgurt')).toBeInViewport();
	expect(await page.evaluate(() => !!localStorage.getItem('tl-live'))).toBe(true); // Einheit bleibt erhalten
});

test('Einheit: zweimal derselbe unbekannte Startfehler – danach Hinweis zum Neu-Koppeln', async ({ page }) => {
	await fakeBelt(page, { paired: true, startError: 'Speicher voll' });
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await page.locator('.bar .hrv').click();
	const sheet = page.getByRole('dialog', { name: 'Pulsgurt' });
	await expect(sheet.getByRole('alert')).toHaveText('Aufzeichnung startet nicht: Speicher voll');
	await sheet.getByRole('button', { name: 'Erneut versuchen' }).click();
	await expect(sheet.getByRole('link', { name: 'Zum Pulsgurt' })).toBeVisible();
	await expect(sheet.getByRole('button', { name: 'Erneut versuchen' })).toHaveCount(0);
});

test('Ruhepuls messen: erst der Gurt-Status, die 2 min laufen ab dem ersten Wert, ein Ausfall beginnt neu', async ({ page }) => {
	await fakeBelt(page, { paired: true, state: 'searching' });
	await mockApi(page);
	await login(page);
	await openSetting(page, 'pulsgurt');
	await page.getByRole('button', { name: 'Ruhepuls messen' }).click();
	const belt = page.locator('#pulsgurt');
	await expect(belt.locator('.bs-state')).toHaveText(/Gurt wird gesucht/);
	await expect(belt).toContainText('beginnen mit dem ersten Messwert');
	await expect(belt).not.toContainText('Ruhig sitzen');
	await page.evaluate(() => window.__tlBelt.emit('notFound'));
	await expect(belt.locator('.bs-state')).toHaveText(/Nicht gefunden/);
	await belt.getByRole('button', { name: 'Erneut suchen' }).click();
	await expect.poll(() => calls(page, 'connect')).toBe(2);
	await page.waitForTimeout(1500); // ohne Werte läuft nichts herunter
	await expect(belt).not.toContainText('Ruhig sitzen');
	await page.evaluate(() => window.__tlBelt.emit('connected'));
	await expect(belt.locator('.bs-state')).toHaveCount(0);
	await expect(belt).toContainText('Ruhig sitzen');
	await expect(belt).toContainText(/noch 1[12]\d\ss · 120\s\/min/);
	// Gurt fällt aus: Messung beginnt neu, wieder nur der Status mit „Neu verbinden“
	await page.evaluate(() => window.__tlBelt.emit('noData'));
	await expect(belt).not.toContainText('Ruhig sitzen');
	await expect(belt.locator('.bs-state')).toHaveText(/keine Werte/);
	await expect(belt.getByRole('button', { name: 'Neu verbinden' })).toBeVisible();
	await page.evaluate(() => window.__tlBelt.emit('connected'));
	await expect(belt).toContainText(/noch 120\ss|noch 119\ss/);
	await belt.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(page.getByRole('button', { name: 'Ruhepuls messen' })).toBeVisible();
});

test('Ruhepuls messen bei ausgeschaltetem Bluetooth: Status ohne Wechsel-Ereignis wird abgefragt', async ({ page }) => {
	await fakeBelt(page, { paired: true, initial: 'off', silent: true });
	await mockApi(page);
	await login(page);
	await openSetting(page, 'pulsgurt');
	await page.getByRole('button', { name: 'Ruhepuls messen' }).click();
	const belt = page.locator('#pulsgurt');
	await expect(belt.locator('.bs-state')).toHaveText(/Bluetooth ist aus/);
	await expect(belt).not.toContainText('Verbinde');
	await expect(belt).not.toContainText('Ruhig sitzen');
});

test('Gurt koppeln ohne Bluetooth-Erlaubnis: Hinweis mit Weg in die iOS-Einstellungen', async ({ page }) => {
	await fakeBelt(page, { scanError: { message: 'Bluetooth-Zugriff nicht erlaubt', code: 'unauthorized' } });
	await mockApi(page);
	await login(page);
	await openSetting(page, 'pulsgurt');
	const pair = page.getByRole('button', { name: 'Pulsgurt koppeln' });
	// Einstellungen ohne Handlungsbedarf ohne gefüllte Fläche (Verschlanken N14/N6): Koppeln ist Nebenaktion
	await expect(pair).not.toHaveClass(/primary/);
	await pair.click();
	await page.locator('#pulsgurt').getByRole('button', { name: 'Weiter' }).click();
	await expect(page.locator('#pulsgurt .bs-state')).toContainText('nicht erlaubt');
	await expect(page.locator('#pulsgurt .msg')).toHaveCount(0);
	// Hauptaktion ist jetzt der Weg in die Einstellungen (mit Icon), nicht ein neues Koppeln
	await expect(pair).not.toHaveClass(/primary/);
	const open = page.locator('#pulsgurt').getByRole('button', { name: 'Einstellungen öffnen' });
	await expect(open).toHaveClass(/primary/);
	await expect(open.locator('svg')).toHaveCount(1);
	await open.click();
	await expect.poll(() => calls(page, 'openSettings')).toBe(1);
});
