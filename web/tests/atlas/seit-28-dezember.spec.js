// Landkarte: Ansichten, die nach dem 28. 12. 2026 dazukamen (Pausen-Karte mit Foto, „Nur auf diesem Gerät“, „Weniger
// Werte“, Hinweise, wenn etwas anders ausging, Startanimation, Zeitraum bei Übungen und Schulter). Vorbereitung wie in
// tests/e2e (pause-karte, geraetedaten, einheit-platz, hinweise, routine, push, intro, zeitraum).
import { test, expect } from '@playwright/test';
import { mockApi, login, startRoutine, endTraining, openSummaryMore, presetRoutines, presetSessions, presetNewAccount } from '../helpers/mock-api.js';
import { shot } from './shot.js';

test.use({ actionTimeout: 10000, navigationTimeout: 20000 });
test.describe.configure({ timeout: 120_000 });

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const known = (page) => page.addInitScript(() => { if (localStorage.getItem('tl-sound') == null) localStorage.setItem('tl-sound', 'true'); });
const K = (page, ti, id, titel, art, route, quelle, ausloeser, full = false) => shot(page, ti, { bereich: 'einstellungen-konto', id, titel, art, route, quelle, ausloeser, full });

// ——— Pausen-Karte auf Start ———

const CARD = 'src/lib/start/TodayCards.svelte';
for (const [id, titel, sex, breaks, wide] of [
	['start-pause-foto', 'Start – Pause mit Foto, Tagesbalken und nächstem Termin', 'm', [['2026-12-28', '2027-01-08']], true],
	['start-pause-foto-frau', 'Start – Pause, Foto für Frauen', 'f', [['2026-12-28', '2027-01-08']]],
	['start-pause-letzter-tag', 'Start – Letzter Pausentag', 'm', [['2026-12-28', '2026-12-30']]],
	['start-pause-lang', 'Start – lange Pause (durchgehender Balken)', 'm', [['2026-12-29', '2027-02-20']]]
]) test(titel, async ({ page }, ti) => {
	await page.clock.install({ time: new Date('2026-12-30T16:07:00+01:00') });
	await known(page);
	const db = await mockApi(page, { preset: presetRoutines() });
	db.user.progress = { v: 1, pauses: [], breaks: breaks.map(([from, to]) => ({ from, to, at: `${from}T08:00:00.000Z`, off: {} })) };
	db.user.profile = { sex };
	await login(page);
	const card = page.locator('[data-today="paused"]');
	await expect.poll(() => card.locator('.hero-photo img').evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
	const S = (sid, t, art, ausloeser, full = false) => shot(page, ti, { bereich: 'start-plan', id: sid, titel: t, art, route: '/', quelle: CARD, ausloeser, full });
	await S(id, titel, 'Zustand', 'Start während einer Pause');
	if (!wide) return;
	await S(`${id}-ganz`, `${titel}, ganze Seite`, 'Seite', 'Start während einer Pause', true);
	await card.getByRole('button', { name: 'Info: Was heißt Pause?' }).click();
	await S('start-pause-info', 'Start – „Was heißt Pause?“', 'Popup', 'Pausen-Karte › Info');
});

// ——— Einheit: weitere Werte auf- und zuklappen, Einheit ohne Puls ———

test('Einheit: „Weniger Werte“', async ({ page }, ti) => {
	await known(page);
	await mockApi(page, { preset: presetSessions([{ started: daysAgo(3), cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 10, level: 8, incline_pct: 8 }] }]) });
	await login(page);
	await startRoutine(page);
	const E = async (id, titel, ausloeser) => { await page.evaluate(() => scrollTo(0, 0)); await shot(page, ti, { bereich: 'einheit', id, titel, art: 'Zustand', route: '/einheit', quelle: 'src/routes/einheit/TimerCard.svelte', ausloeser }); };
	const more = page.locator('.morevals');
	await more.click();
	await expect(page.locator('.vals input')).toHaveCount(6);
	await E('ausdauer-weniger-werte', 'Ausdauer: alle sechs Werte, START neben dem Ring, „Weniger Werte“', 'Weitere Werte (3)');
	await page.getByRole('textbox', { name: /^Watt / }).fill('120');
	await more.click();
	await expect(page.locator('.vals input')).toHaveCount(3);
	await E('ausdauer-werte-zugeklappt', 'Ausdauer: zugeklappt, der Knopf nennt den eingetragenen Wert', 'Watt eintragen › Weniger Werte');
});

test('Einheit: ohne Puls gespeichert', async ({ page }, ti) => {
	await known(page);
	await page.addInitScript(() => {
		localStorage.setItem('tl-hr-device', JSON.stringify({ id: 'H10-1', name: 'Polar H10' }));
		window.__tlHeartRate = {
			scan: async () => ({ devices: [] }), connect: async () => {}, disconnect: async () => {},
			addListener: async () => ({ remove: () => {} }), startRecording: async () => {},
			getSamples: () => new Promise(() => {}), stopRecording: async () => ({ t: [], bpm: [] }),
			status: async () => ({ state: 'connected', recording: true, count: 0 })
		};
	});
	await mockApi(page);
	await login(page);
	await startRoutine(page);
	await endTraining(page);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await openSummaryMore(page);
	const line = page.getByTestId('hr-missed');
	await line.waitFor();
	await line.evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await shot(page, ti, { bereich: 'einheit', id: 'zusammenfassung-ohne-puls', titel: 'Zusammenfassung: „Ohne Puls gespeichert“', art: 'Hinweis', route: '/einheit', quelle: 'src/lib/SessionSummary.svelte', ausloeser: 'Pulsgurt antwortet beim Speichern nicht (iPhone-App) › Alles zur Einheit' });
});

// ——— Einstellungen: „Nur auf diesem Gerät“, Mitteilungen ausgegangen ———

const DATA = 'src/lib/DeviceData.svelte';
const box = (page) => page.locator('[data-device-data]');
const waiting = (page) => page.evaluate(() => {
	const user = JSON.parse(localStorage.getItem('pocketbase_auth')).record.id;
	localStorage.setItem('tl-activity-outbox', JSON.stringify([{ client_id: '20261201080000-abcd', user, started: '2026-12-01T08:00:00.000Z', duration_min: 30, type: 'gehen', intensity: 'moderat', error: '' }]));
	localStorage.setItem('tl-load_steps', JSON.stringify({ value: { bp: 5 }, dirty: true, base: {} }));
});

test('Nur auf diesem Gerät: hochgeladen, wartet, kein Netz', async ({ page, context }, ti) => {
	let down = false;
	await known(page);
	await mockApi(page, { offline: () => down, preset: presetRoutines() });
	await login(page);
	await page.goto('/einstellungen/daten');
	await expect(box(page)).toContainText('Zuletzt abgeglichen');
	await K(page, ti, 'geraetedaten-hochgeladen', 'Nur auf diesem Gerät: „Alles hochgeladen“', 'Zustand', '/einstellungen/daten', DATA, 'Einstellungen › Daten und Datenschutz');
	down = true;
	await waiting(page);
	await page.goto('/einstellungen/daten');
	await expect(box(page).locator('.tl-acc > *')).toHaveCount(2);
	await K(page, ti, 'geraetedaten-wartet', 'Nur auf diesem Gerät: was wartet, mit „Jetzt hochladen“', 'Zustand', '/einstellungen/daten', DATA, 'Daten und Datenschutz mit wartenden Daten');
	await box(page).getByRole('button', { name: 'Jetzt hochladen' }).click();
	await expect(box(page).getByRole('alert')).toBeVisible();
	await K(page, ti, 'geraetedaten-fehler', 'Nur auf diesem Gerät: Hochladen gescheitert', 'Hinweis', '/einstellungen/daten', DATA, 'Jetzt hochladen ohne Verbindung');
	await context.setOffline(true);
	await expect(box(page)).toContainText('Lädt mit Netz von selbst.');
	await K(page, ti, 'geraetedaten-kein-netz', 'Nur auf diesem Gerät: kein Netz, „Lädt mit Netz von selbst.“', 'Zustand', '/einstellungen/daten', DATA, 'Daten und Datenschutz ohne Netz');
	await context.setOffline(false);
});

test('Nur auf diesem Gerät: Verschlüsselung fehlt', async ({ page }, ti) => {
	await known(page);
	await mockApi(page, { preset: presetNewAccount({ standard: true }) });
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-ex_notes', JSON.stringify({ value: { bp: 'Sitz 4' }, dirty: true, base: {} })));
	await page.goto('/einstellungen/daten');
	await expect(box(page)).toContainText('Erst die Verschlüsselung einrichten');
	await K(page, ti, 'geraetedaten-verschluesselung', 'Nur auf diesem Gerät: „Erst die Verschlüsselung einrichten“', 'Zustand', '/einstellungen/daten', DATA, 'neues Konto ohne Verschlüsselung › Daten und Datenschutz');
});

test('Mitteilungen von selbst ausgegangen', async ({ page }, ti) => {
	await known(page);
	await page.addInitScript(() => {
		Object.defineProperty(Notification, 'permission', { get: () => 'granted', configurable: true });
		const real = window.matchMedia.bind(window);
		window.matchMedia = (q) => (q.includes('standalone') ? { matches: true, addEventListener() {}, removeEventListener() {} } : real(q));
		const reg = { pushManager: { getSubscription: async () => null, subscribe: async () => { throw new Error('nein'); } } };
		Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve(reg), getRegistration: async () => reg, register: async () => reg, addEventListener() {}, removeEventListener() {}, controller: null }, configurable: true });
		localStorage.setItem('tl-push-lost', '1');
	});
	await mockApi(page);
	await login(page);
	await page.goto('/einstellungen');
	await expect(page.getByText('Ausgegangen')).toBeVisible();
	await page.getByText('Ausgegangen').evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await K(page, ti, 'einstellungen-ausgegangen', 'Einstellungen: Mitteilungen „Ausgegangen“', 'Zustand', '/einstellungen', 'src/routes/einstellungen/+page.svelte', 'Abo verworfen › Einstellungen');
	await page.goto('/einstellungen/mitteilungen');
	await page.getByTestId('push-lost').waitFor();
	await K(page, ti, 'einstellungen-mitteilungen-ausgegangen', 'Mitteilungen: „Mitteilungen sind hier ausgegangen.“', 'Hinweis', '/einstellungen/mitteilungen', 'src/routes/einstellungen/mitteilungen/+page.svelte', 'Einstellungen › Mitteilungen (ausgegangen)');
});

// ——— Startanimation (installierte Web-App und iPhone-App) ———

test('Startanimation: Zeichen, Name und Ladezeile', async ({ page }, ti) => {
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true, configurable: true }));
	await page.clock.install({ time: new Date('2026-12-30T16:07:00+01:00') });
	await page.goto('/', { waitUntil: 'commit' });
	await expect(page.locator('#tl-intro .t span').first()).toHaveText('Daten abgleichen', { timeout: 6000 });
	// Uhr anhalten: die Fläche bleibt stehen, Puls und Name laufen als CSS-Animation zu Ende
	await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5));
	await page.waitForTimeout(1200);
	await K(page, ti, 'startanimation', 'Startanimation: Zeichen, VALO und was gerade lädt', 'Zustand', '/', 'src/lib/intro.js', 'App vom Home-Bildschirm öffnen (installierte Web-App und iPhone-App)');
});

// ——— Hinweise, wenn etwas anders ausging ———

test('Löschen vom Server abgelehnt', async ({ page }, ti) => {
	await known(page);
	const started = new Date(Date.now() - 86400000).toISOString();
	const db = await mockApi(page);
	db.sessions.push({ id: 'sx1', user: db.user.id, client_id: 'x1', kind: 'kraft', title: 'Ganzkörper · Kraft', started, ended: started, duration_min: 50, created: started, updated: started });
	await page.route('**/api/collections/sessions/records/sx1*', (route) => (route.request().method() === 'DELETE'
		? route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ status: 403, message: 'Forbidden.', data: {} }) })
		: route.fallback()));
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-delete-wait', JSON.stringify({ wait: [{ kind: 'session', id: 'sx1', due: Date.now() + 1500 }], gone: [] })));
	await page.goto('/verlauf?tab=einheiten');
	await page.locator('.toast', { hasText: 'Einheit nicht gelöscht' }).waitFor();
	await shot(page, ti, { bereich: 'verlauf-koerper', id: 'einheit-nicht-geloescht', titel: 'Hinweis „Einheit nicht gelöscht: Der Server hat es abgelehnt …“', art: 'Hinweis', route: '/verlauf?tab=einheiten', quelle: 'src/lib/UndoToast.svelte', ausloeser: 'Einheit löschen, der Server lehnt ab' });
});

test('Wartende Einheit mit unbekannter Übung', async ({ page }, ti) => {
	await known(page);
	await mockApi(page);
	await login(page);
	await page.evaluate(() => {
		const started = new Date(Date.now() - 3600000).toISOString();
		localStorage.setItem('tl-outbox', JSON.stringify([{
			client_id: 'unk-1', tplKey: 'gk', session: { kind: 'kraft', phase: '', title: 'Ganzkörper · Kraft', started, ended: started, duration_min: 40, volume_kg: 0, shoulder: 1, note: '', prep_done: [], sets_planned: 1 },
			sets: [{ key: 'gibt_es_nicht', set_no: 1, kg: 20, reps: 10 }], cardio: [], sessionId: null, doneSets: 0, doneCardio: 0, error: '', sent: false
		}]));
	});
	await page.goto('/einheiten/bearbeiten?pending=unk-1&von=verlauf');
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox'))[0].errorCode)).toBe('exercise');
	await page.reload();
	await page.locator('.rejbox').waitFor();
	await shot(page, ti, { bereich: 'verlauf-koerper', id: 'einheit-unbekannte-uebung', titel: 'Wartende Einheit: Übung unbekannt, tauschen und speichern', art: 'Hinweis', route: '/einheiten/bearbeiten?pending=…', quelle: 'src/routes/einheiten/bearbeiten/+page.svelte', ausloeser: 'Verlauf › wartende Einheit' });
});

test('Routine auf einem anderen Gerät gelöscht', async ({ page }, ti) => {
	await known(page);
	const db = await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	await page.getByLabel('Name der Routine').fill('Ganzkörper kurz');
	Object.assign(db.templates.find((t) => t.id === 'own_gk'), { archived: true, updated: '2026-12-29 10:00:00.000Z' });
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page.getByRole('button', { name: 'Routine wiederherstellen' }).waitFor();
	await shot(page, ti, { bereich: 'start-plan', id: 'editor-geloescht', titel: 'Routine bearbeiten – auf einem anderen Gerät gelöscht (wiederherstellen oder verwerfen)', art: 'Rückfrage', route: '/plan/routine', quelle: 'src/routes/plan/routine/SaveBar.svelte', ausloeser: 'Routine bearbeiten › Speichern, inzwischen anderswo gelöscht' });
});

// ——— Zeitraum bei Übungen und Schulter ———

test('Zeitraum bei Übung und Schulter', async ({ page }, ti) => {
	await known(page);
	await page.clock.setFixedTime(new Date('2026-12-18T12:00:00+01:00'));
	const list = [];
	for (let i = 0; i < 24; i++) {
		const d = new Date(Date.UTC(2026, 11, 17 - i * 5, 16));
		list.push({ started: d.toISOString().replace('T', ' '), title: 'Ganzkörper · Kraft', shoulder: i % 4, sets: [{ key: 'bp', kg: 80 - Math.floor(i / 3) * 2.5, reps: 10 }] });
	}
	await mockApi(page, { preset: presetSessions(list) });
	await login(page);
	const V = (id, titel, art, route, quelle, ausloeser) => shot(page, ti, { bereich: 'verlauf-koerper', id, titel, art, route, quelle, ausloeser });
	await page.goto('/verlauf?tab=uebung&u=bp');
	const sheet = page.getByRole('dialog');
	await sheet.getByRole('radio', { name: '30 T' }).click();
	await sheet.evaluate((el) => { for (const n of [el, ...el.querySelectorAll('*')]) if (n.scrollTop) n.scrollTop = 0; });
	await page.waitForTimeout(600);
	await V('uebung-zeitraum', 'Verlauf einer Übung: Zeitraum 30 Tage', 'Sheet', '/verlauf?tab=uebung&u=…', 'src/lib/ExerciseTrend.svelte', 'Verlauf › Übung › 30 T');
	await page.goto('/verlauf?tab=schulter');
	await page.locator('#panel').getByRole('radio', { name: '30 T' }).click();
	await page.waitForTimeout(600);
	await V('schulter-zeitraum', 'Schulter: Zeitraum 30 Tage', 'Zustand', '/verlauf?tab=schulter', 'src/routes/verlauf/ShoulderTab.svelte', 'Verlauf › Schulter › 30 T');
});
