import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, goToStep, saveSession, startRoutine, showTab } from '../helpers/mock-api.js';
import { weekdayIn } from '../helpers/clock.js';
import { openSetting, settingRow } from '../helpers/settings.js';
import { SETTINGS_PAGES } from '../../src/lib/settingsRoutes.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna' });

// Simuliert ein installiertes iPhone mit Push-Unterstützung (im Test läuft kein Service Worker).
async function fakeInstalledPush(page, { permission = 'default' } = {}) {
	await page.addInitScript((perm) => {
		let state = perm;
		Object.defineProperty(Notification, 'permission', { get: () => state, configurable: true });
		Notification.requestPermission = async () => (state = state === 'denied' ? 'denied' : 'granted');
		const real = window.matchMedia.bind(window);
		window.matchMedia = (q) => (q.includes('standalone') ? { matches: true, addEventListener() {}, removeEventListener() {} } : real(q));
		let current = null;
		const sub = {
			endpoint: 'https://push.example/geraet-1',
			options: {},
			toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'p', auth: 'a' } }; },
			async unsubscribe() { current = null; return true; }
		};
		const reg = { pushManager: { getSubscription: async () => current, subscribe: async () => (current = sub) } };
		Object.defineProperty(navigator, 'serviceWorker', {
			value: { ready: Promise.resolve(reg), getRegistration: async () => reg, register: async () => reg, addEventListener() {}, removeEventListener() {}, controller: null },
			configurable: true
		});
	}, permission);
}

const item = (page, name) => page.locator('.it').filter({ has: page.locator('h3', { hasText: name }) });

test('iPhone im Safari-Tab: Hinweis zum Installieren statt Aktivieren', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.getByRole('link', { name: /Einstellungen/ }).click();
	// Handlungsbedarf steht als Aufforderung an der Zeile
	await expect(settingRow(page, 'mitteilungen')).toContainText('Installieren');
	await openSetting(page, 'mitteilungen', { goto: false });
	await expect(page.getByText('Erst installieren.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Mitteilungen einschalten' })).toHaveCount(0);
});

test('Aktivieren, Test senden, Ausschalten', async ({ page }) => {
	await fakeInstalledPush(page);
	const db = await mockApi(page);
	await login(page);
	await openSetting(page, 'mitteilungen');
	// Auch „Aktivieren“ ist auf den Einstellungen eine Nebenaktion (keine gefüllte Fläche, Verschlanken N14)
	await expect(page.getByRole('button', { name: 'Mitteilungen einschalten' })).not.toHaveClass(/primary/);
	await page.getByRole('button', { name: 'Mitteilungen einschalten' }).click();
	await expect(page.locator('p.on').getByText('Aktiv auf diesem Gerät', { exact: true })).toBeVisible();
	// Prüfung 23. 12. 2026 (K-001): die Seite zeigt alle sieben Schalter der Liste, auch „Woche planen“ und „Ans Wiegen erinnern“
	const kinds = page.locator('main');
	expect(await kinds.getByRole('switch').count()).toBe(7);
	expect(db.push[0]).toMatchObject({ path: 'subscribe', body: { endpoint: 'https://push.example/geraet-1', keys: { p256dh: 'p', auth: 'a' }, origin: 'http://127.0.0.1:4173' } });

	await page.getByRole('button', { name: 'Test senden' }).click();
	await expect(page.getByRole('status')).toHaveText('Gesendet an 1 Gerät.');
	expect(db.pushTests).toEqual([{ endpoint: 'https://push.example/geraet-1' }]);
	db.pushTestReply = { sent: 4, device: true };
	await page.getByRole('button', { name: 'Test senden' }).click();
	await expect(page.getByRole('status')).toHaveText('Gesendet an 4 Geräte, auch an dieses.');
	// Andere Geräte haben sie bekommen, dieses nicht: ein Fehler mit Grund, nicht „Gesendet“ (27. 12. 2026)
	db.pushTestError = 'Der Push-Dienst kennt dieses Gerät nicht mehr. Mitteilungen auf diesem Gerät aus- und wieder einschalten.';
	await page.getByRole('button', { name: 'Test senden' }).click();
	await expect(page.getByRole('status')).toContainText('Der Push-Dienst kennt dieses Gerät nicht mehr.');

	await page.getByRole('button', { name: 'Ausschalten' }).click();
	await expect(page.getByRole('button', { name: 'Mitteilungen einschalten' })).toBeVisible();
	expect(db.push.at(-1)).toEqual({ path: 'unsubscribe', body: { endpoint: 'https://push.example/geraet-1' } });
});

test('Blockierte Erlaubnis wird erklärt', async ({ page }) => {
	await fakeInstalledPush(page, { permission: 'denied' });
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen');
	await expect(settingRow(page, 'mitteilungen')).toContainText('Blockiert');
	await openSetting(page, 'mitteilungen', { goto: false });
	await expect(page.getByText(/Blockiert\./)).toBeVisible();
	// iOS führt die Web-App unter dem Namen vom Hinzufügen; ältere Installationen heißen dort noch anders (R6)
	await expect(page.getByText(/Mitteilungen → Name der App auf deinem Home-Bildschirm \(meist „Valo“\)/)).toBeVisible();
});

test('Schalter werden am Konto gespeichert, der Wochenplan bleibt unverändert', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await page.goto('/einstellungen');
	await expect(page.getByRole('heading', { name: 'Trainingsplan' })).toHaveCount(0);
	const plan = structuredClone(db.user.notify.plan);
	await openSetting(page, 'mitteilungen', { goto: false });
	// nicht installiert: die Arten stehen vorab hinter „Arten vorab wählen“ (UX-Prüfung K10)
	await page.getByText('Arten vorab wählen').click();
	await page.getByRole('switch', { name: /^Wochenrückblick/ }).uncheck();
	await expect(page.getByText('Gespeichert', { exact: true })).toBeVisible();
	await expect.poll(() => db.user.notify?.weekly).toBe(false);
	expect(db.user.notify).toMatchObject({ weekly: false, rest: true, reminder: true, upload: true, tz: 'Europe/Vienna' });
	expect(db.user.notify.plan).toEqual(plan);

	await page.reload();
	await openSetting(page, 'mitteilungen', { goto: false });
	await page.getByText('Arten vorab wählen').click();
	await expect(page.getByRole('switch', { name: /^Wochenrückblick/ })).not.toBeChecked();
	await page.locator('nav.tabbar').getByRole('link', { name: 'Plan' }).click();
	await expect(page).toHaveURL(/\/plan$/);
	await expect(page.getByRole('button', { name: /Ganzkörper.* – Montag: Kraft/ })).toBeVisible(); // Wochenleiste seit B2 mit Tag-Sheet
});

test('Einheit plant Pausen-, Timer- und Upload-Meldungen und storniert sie wieder', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-push-device', 'https://push.example/geraet-1'));
	await startRoutine(page);
	const startedAt = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')).startedAt);
	const kinds = () => db.push.map((p) => `${p.path}:${p.body.kind ?? ''}:${p.body.ref}`);
	await expect.poll(kinds).toEqual([`schedule:upload:upload|${startedAt}`]);

	await item(page, 'Crosstrainer, Rad').getByRole('button', { name: 'Start' }).click();
	await item(page, 'Crosstrainer, Rad').getByRole('button', { name: 'Pause' }).click();
	await goToStep(page, 'Beinpresse');
	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await showTab(page, 'Latzug');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
	await page.locator('.rest .skip').click();
	const timerRef = `${startedAt}|timer|warm-warm-0`;
	await expect.poll(kinds).toEqual([
		`schedule:upload:upload|${startedAt}`,
		`schedule:timer:${timerRef}`,
		`cancel::${timerRef}`,
		`schedule:rest:${startedAt}|rest`,
		`cancel::${startedAt}|rest`
	]);
	const rest = db.push.find((p) => p.body.kind === 'rest').body;
	expect(rest).toMatchObject({ title: '⏱️ Pause vorbei', body: 'Weiter mit Beinpresse.', url: '/einheit' });
	const timer = db.push.find((p) => p.body.kind === 'timer').body;
	expect(timer.title).toBe('✅ Aufwärmen: geschafft!');

	db.push.length = 0;
	await endTraining(page);
	await saveSession(page);
	await expect(page).toHaveURL(/\/$/);
	await expect.poll(kinds).toEqual([`cancel::${startedAt}|`, `schedule:upload:upload|${startedAt}`]);
	expect(db.push[0].body.prefix).toBe(true);
});

test('„Erfolge zeigen“ mitten im Ausdauer-Timer aus: die geplanten Hinweise des Trainers fallen weg, das Ende bleibt geplant', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-push-device', 'https://push.example/geraet-1'));
	await startRoutine(page, 'Ausdauer');
	await goToStep(page, 'Ausdauer');
	await page.locator('section.step').getByRole('button', { name: 'Start' }).first().click();
	const hints = () => db.push.filter((p) => p.path === 'schedule' && /\|timer\|.*\|h\d+$/.test(p.body.ref)).map((p) => p.body.ref);
	await expect.poll(() => hints().length).toBeGreaterThan(0);
	const timer = hints()[0].replace(/\|h\d+$/, '');
	db.push.length = 0;
	await openSetting(page, 'tipps');
	await page.getByRole('switch', { name: /^Erfolge zeigen/ }).click();
	await page.goto('/einheit');
	await expect.poll(() => db.push.map((p) => `${p.path}:${p.body.ref}:${!!p.body.prefix}`)).toContain(`cancel:${timer}|h:true`);
	expect(hints()).toEqual([]);
	expect(db.push.some((p) => p.path === 'cancel' && p.body.ref === timer)).toBe(false);
});

test('Ohne angemeldetes Gerät wird nichts geplant', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await showTab(page, 'Latzug');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
	await expect(page.locator('.rest.show')).toBeVisible();
	expect(db.push).toEqual([]);
});

for (const width of [390, 360]) {
	test(`Einstellungen: kein horizontaler Scroll und Touch-Ziele ≥ 44 px bei ${width} px`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' }); // gemessen wird die ruhende Größe, nicht mitten im Kippen
		await page.setViewportSize({ width, height: 844 });
		await fakeInstalledPush(page);
		await mockApi(page);
		await login(page);
		for (const path of ['/einstellungen', ...SETTINGS_PAGES]) {
		await page.goto(path);
		await expect(page.locator('main h1')).toBeVisible();
		// L-Z15: ohne Einheiten steht ein Satz statt des gesperrten Knopfs
		if (path.endsWith('/daten')) await expect(page.locator('[data-export-empty]')).toBeVisible();
		await page.locator('main details').evaluateAll((l) => l.forEach((d) => { d.open = true; }));
		expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
		const small = await page.evaluate(() =>
			[...document.querySelectorAll('main button, main select, main input:not([type=checkbox]), main a, main label')]
				.filter((el) => el.offsetParent)
				.map((el) => { const r = el.getBoundingClientRect(); return { l: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; })
				.filter((r) => r.w < 44 || r.h < 44)
		);
		expect(small, path).toEqual([]);
		}
	});
}

test('iPhone-App (Capacitor): API über den Server, lokale Mitteilungen statt Web Push', async ({ page }) => {
	await page.addInitScript(() => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async (k) => (window.__tlHaptics = [...(window.__tlHaptics || []), k]);
		const pending = new Map();
		window.__tlPending = pending;
		let granted = false;
		window.__tlLocalNotify = {
			requestPermissions: async () => { granted = true; return { display: 'granted' }; },
			checkPermissions: async () => ({ display: granted ? 'granted' : 'prompt' }),
			schedule: async ({ notifications }) => { for (const n of notifications) pending.set(n.id, { ...n, at: n.schedule.at.toISOString() }); },
			cancel: async ({ notifications }) => { for (const n of notifications) pending.delete(n.id); },
			getPending: async () => ({ notifications: [...pending.keys()].map((id) => ({ id })) }),
			addListener: async () => ({ remove() {} })
		};
	});
	const db = await mockApi(page);
	const hosts = new Set();
	page.on('request', (r) => { if (r.url().includes('/api/')) hosts.add(new URL(r.url()).origin); });
	await login(page);
	await openSetting(page, 'mitteilungen');
	await expect(page.getByText(/plant die Mitteilungen direkt am iPhone/)).toBeVisible();
	await page.getByRole('button', { name: 'Mitteilungen einschalten' }).click();
	await page.getByRole('button', { name: 'Weiter', exact: true }).click(); // Erklärung vor dem Dialog von iOS
	await expect(page.locator('p.on').getByText('Aktiv auf diesem Gerät', { exact: true })).toBeVisible();
	const refs = () => page.evaluate(() => [...window.__tlPending.values()].map((n) => n.extra.ref));
	await expect.poll(async () => (await refs()).filter((r) => r.startsWith('reminder|')).length).toBeGreaterThan(3);
	expect((await refs()).some((r) => r.startsWith('weekly|')) || weekdayIn() === 0).toBe(true);

	await page.getByRole('button', { name: 'Test senden' }).click();
	await expect.poll(async () => (await refs()).some((r) => r.startsWith('test|'))).toBe(true);

	// Schalter „Erinnerung an die Einheit“ aus: Erinnerungen verschwinden, Rückblick bleibt
	await page.getByText('Erinnerung an die Einheit', { exact: true }).click();
	await expect.poll(async () => (await refs()).filter((r) => r.startsWith('reminder|')).length).toBe(0);

	await page.getByRole('button', { name: 'Ausschalten' }).click();
	await expect(page.getByRole('button', { name: 'Mitteilungen einschalten' })).toBeVisible();
	expect(await refs()).toEqual([]);
	expect(db.push).toEqual([]);
	expect([...hosts]).toEqual(['https://training.schuetters.at']);
});

// Ohne Attrappe (`__tlLocalNotify`): das echte Capacitor-Paket mit nachgestellter nativer Brücke. In Build 303 hing der
// Knopf, weil das Modul-Objekt nie aus dem Laden zurückkam und iOS deshalb nie gefragt wurde.
test('iPhone-App: „Mitteilungen einschalten“ fragt iOS über das echte Capacitor-Modul', async ({ page }) => {
	await page.addInitScript(() => {
		const names = ['requestPermissions', 'checkPermissions', 'schedule', 'cancel', 'getPending'];
		window.__native = [];
		window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
		window.Capacitor = {
			isNativePlatform: () => true,
			isPluginAvailable: (name) => name === 'LocalNotifications',
			PluginHeaders: [{ name: 'LocalNotifications', methods: [...names.map((name) => ({ name, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] }],
			nativePromise: async (plugin, method) => {
				window.__native.push(`${plugin}.${method}`);
				if (method === 'requestPermissions') window.__asked = true;
				return { requestPermissions: { display: 'granted' }, checkPermissions: { display: window.__asked ? 'granted' : 'prompt' }, getPending: { notifications: [] } }[method] || {};
			},
			nativeCallback: () => 'id'
		};
	});
	await mockApi(page);
	await login(page);
	await openSetting(page, 'mitteilungen');
	const native = () => page.evaluate(() => window.__native);
	await expect.poll(native).toContain('LocalNotifications.checkPermissions');
	await page.getByRole('button', { name: 'Mitteilungen einschalten' }).click();
	// erst die eigene Erklärung, iOS fragt nach „Weiter“
	const why = page.getByRole('group', { name: 'Mitteilungen einschalten' });
	await expect(why).toBeVisible();
	expect(await native()).not.toContain('LocalNotifications.requestPermissions');
	await why.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.locator('p.on').getByText('Aktiv auf diesem Gerät', { exact: true })).toBeVisible();
	expect(await native()).toContain('LocalNotifications.requestPermissions');
	await expect.poll(native).toContain('LocalNotifications.schedule');
});

test('iPhone-App: Pause lokal geplant und storniert, Upload-Hinweis verschwindet nach dem Hochladen', async ({ page }) => {
	await page.addInitScript(() => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async (k) => (window.__tlHaptics = [...(window.__tlHaptics || []), k]);
		localStorage.setItem('tl-local-notify', 'true');
		const pending = new Map();
		window.__tlPending = pending;
		window.__tlLocalNotify = {
			requestPermissions: async () => ({ display: 'granted' }),
			checkPermissions: async () => ({ display: 'granted' }),
			schedule: async ({ notifications }) => { for (const n of notifications) pending.set(n.id, n); },
			cancel: async ({ notifications }) => { for (const n of notifications) pending.delete(n.id); },
			getPending: async () => ({ notifications: [...pending.keys()].map((id) => ({ id })) }),
			addListener: async () => ({ remove() {} })
		};
	});
	const db = await mockApi(page);
	await login(page);
	await startRoutine(page);
	const startedAt = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')).startedAt);
	const refs = () => page.evaluate(() => [...window.__tlPending.values()].map((n) => n.extra.ref));
	await expect.poll(refs).toContain(`upload|${startedAt}`);
	await goToStep(page, 'Beinpresse');
	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await showTab(page, 'Latzug');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
	await expect.poll(refs).toContain(`${startedAt}|rest`);
	expect(await page.evaluate(() => window.__tlHaptics)).toEqual(['light', 'light']);
	await page.locator('.rest .skip').click();
	await expect.poll(refs).not.toContain(`${startedAt}|rest`);

	await endTraining(page);
	await saveSession(page);
	await expect.poll(() => db.sessions.length).toBe(1);
	await expect.poll(refs, { timeout: 8000 }).not.toContain(`upload|${startedAt}`);
	expect(db.push).toEqual([]);
});

test('±15 s an einer Satzpause plant die Mitteilung mit demselben Text neu (A21)', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-push-device', 'https://push.example/geraet-1'));
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await showTab(page, 'Beinpresse');
	await item(page, 'Beinpresse').locator('.set[data-set$=":0"]').click();
	await showTab(page, 'Latzug');
	await item(page, 'Latzug').locator('.set[data-set$=":0"]').click();
	await expect(page.locator('.rest.show')).toBeVisible();
	await page.getByRole('button', { name: '+15 s: Pause länger' }).click();
	const rests = () => db.push.filter((p) => p.body.kind === 'rest').map((p) => p.body.body);
	await expect.poll(rests).toEqual(['Weiter mit Beinpresse.', 'Weiter mit Beinpresse.']);
});

// L-N04: Vorlauf der Erinnerung als eigenes Kontofeld; die Beschreibung folgt der Wahl, ohne Erinnerung kein „Wann“.
test('Erinnerung an die Einheit: „Wann“ 30 min vorher speichert remind_lead, Beschreibung folgt', async ({ page }) => {
	await fakeInstalledPush(page);
	const db = await mockApi(page);
	await login(page);
	const acc = await openSetting(page, 'mitteilungen');
	await page.getByRole('button', { name: 'Mitteilungen einschalten' }).click();
	await expect(page.locator('p.on').getByText('Aktiv auf diesem Gerät', { exact: true })).toBeVisible();
	const when = acc.locator('[data-remind-lead]');
	await expect(when.getByRole('radio', { name: 'Zur Uhrzeit' })).toHaveAttribute('aria-checked', 'true');
	await expect(acc.getByText('Zur Uhrzeit im Wochenplan, solange der Termin nicht erledigt ist.')).toBeVisible();
	await when.getByRole('radio', { name: '30\u00a0min vorher' }).click();
	await expect(acc.getByText('30 min vor der Uhrzeit im Wochenplan, solange der Termin nicht erledigt ist.')).toBeVisible();
	await expect.poll(() => db.patches.some((p) => p.remind_lead === 30)).toBe(true);
	await page.reload();
	await openSetting(page, 'mitteilungen', { goto: false });
	await expect(page.locator('[data-remind-lead]').getByRole('radio', { name: '30\u00a0min vorher' })).toHaveAttribute('aria-checked', 'true');
});

// L-W04: Erinnerung ans Wiegen als eigenes Kontofeld, Vorgabe aus; an: Tage Mo · Mi · Fr und 07:00, änderbar.
test('Ans Wiegen erinnern: Schalter, Tage und Uhrzeit speichern weigh_remind, Mitteilung öffnet das Gewichtsfeld', async ({ page }) => {
	await fakeInstalledPush(page);
	const db = await mockApi(page);
	await login(page);
	const acc = await openSetting(page, 'mitteilungen');
	const box = acc.locator('[data-weigh]');
	const sw = box.getByRole('switch', { name: /Ans Wiegen erinnern/ });
	await expect(sw).not.toBeChecked();
	await expect(box.getByRole('button', { name: 'Mo' })).toHaveCount(0);
	await sw.check();
	await expect(box.getByText(/^Mo · Mi · Fr um 07:00\./)).toBeVisible();
	await expect(box.getByRole('button', { name: 'Mi' })).toHaveAttribute('aria-pressed', 'true');
	await box.getByRole('button', { name: 'Mi' }).click();
	await box.getByRole('button', { name: 'So' }).click();
	await box.getByLabel('Uhrzeit').fill('06:30');
	await expect(box.getByText(/^Mo · Fr · So um 06:30\./)).toBeVisible();
	await expect.poll(() => db.patches.some((p) => p.weigh_remind?.on === true && p.weigh_remind.time === '06:30' && [...p.weigh_remind.days].sort().join() === '0,1,5')).toBe(true);
	await page.goto('/koerper?wiegen');
	await expect(page.locator('#f-kg')).toBeFocused();
	await expect(page).toHaveURL(/\/koerper$/);
});

// Code-Review 23. 12. 2026, SEITEN-06: Schalter umlegen und sofort weg → trotzdem gespeichert
test('Schalter kurz vor dem Verlassen der Einstellungen umgelegt: wird gespeichert', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await page.goto('/einstellungen');
	await openSetting(page, 'mitteilungen', { goto: false });
	await page.getByText('Arten vorab wählen').click();
	await page.getByRole('switch', { name: /^Wochenrückblick/ }).uncheck();
	await page.locator('nav.tabbar').getByRole('link', { name: 'Plan' }).click(); // ohne die 500 ms abzuwarten
	await expect(page).toHaveURL(/\/plan$/);
	await expect.poll(() => db.user.notify?.weekly).toBe(false);
});

// 29. 12. 2026: Verwirft der Browser das Abo und klappt das neue nicht, sagen es die Einstellungen (vorher nur „Aus“)
test('Mitteilungen von selbst ausgegangen: Zeile und Seite sagen es, neu einschalten räumt den Hinweis weg', async ({ page }) => {
	await fakeInstalledPush(page, { permission: 'granted' });
	await mockApi(page);
	await login(page);
	await page.route('**/api/push/subscribe', (r) => r.fulfill({ status: 403, json: { message: 'nein' } }));
	await page.evaluate(() => localStorage.setItem('tl-push-device', 'https://push.example/alt'));
	await page.reload();
	await expect.poll(() => page.evaluate(() => localStorage.getItem('tl-push-device'))).toBeNull();
	await page.goto('/einstellungen');
	await expect(settingRow(page, 'mitteilungen')).toContainText('Ausgegangen');
	await openSetting(page, 'mitteilungen', { goto: false });
	await expect(page.getByTestId('push-lost')).toContainText('Mitteilungen sind hier ausgegangen.');
	await page.getByRole('button', { name: 'Ausgeschaltet lassen' }).click();
	await expect(page.getByTestId('push-lost')).toHaveCount(0);
	await page.evaluate(() => localStorage.setItem('tl-push-lost', '1'));
	await page.reload();
	await page.unroute('**/api/push/subscribe');
	await page.getByRole('button', { name: 'Mitteilungen einschalten' }).click();
	await expect(page.getByText('Aktiv auf diesem Gerät')).toBeVisible();
	await page.goto('/einstellungen');
	await expect(settingRow(page, 'mitteilungen')).not.toContainText('Ausgegangen');
});
