// Landkarte: Ansichten, die nach dem 20. 12. 2026 dazukamen (Wochen-Ritual, Pause mit Grund, Zeitraum im Verlauf, „Rest
// kürzen“, Studio-Erkennung und Live-Aktivität der iPhone-App, breites Fenster). Die Bilder stehen in den Bereichen der
// jeweiligen Seite; Vorbereitung wie in tests/e2e (wochenritual, pausengrund, zeitraum, reste-p5, ios-nativ, desktop).
import { test, expect } from '@playwright/test';
import { mockApi, login, goToStep, presetRoutines, presetSessions, startRoutine } from '../helpers/mock-api.js';
import { shot } from './shot.js';

test.use({ actionTimeout: 10000, navigationTimeout: 20000 });
test.describe.configure({ timeout: 120_000 });

const plan = [
	{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk' },
	{ day: 3, time: '08:00', kind: 'ausdauer', optional: false },
	{ day: 5, time: '16:00', kind: 'kraft', routine: 'own_gk' }
];
const consent = (text) => [{ kind: 'a', given: true, text, policy: 22, source: 'policy', at: '2026-12-22T08:00:00Z' }];
const RITUAL = 'src/routes/plan/woche/+page.svelte';
const PAUSE = 'src/lib/PauseSheet.svelte';

async function open(page, { time = '2026-12-14T07:00:00+01:00', preset = presetRoutines({ notify: { plan } }), goto = null, width = null } = {}) {
	if (width) await page.setViewportSize({ width, height: 900 });
	await page.clock.install({ time: new Date(time) });
	await page.addInitScript(() => { if (localStorage.getItem('tl-sound') == null) localStorage.setItem('tl-sound', 'true'); });
	const db = await mockApi(page, { preset });
	await login(page);
	if (goto) await page.goto(goto);
	return db;
}
const dialog = (page, name) => page.getByRole('dialog', { name });

// ——— Woche planen ———

const P = (page, ti, id, titel, art, route, quelle, ausloeser, full = false) => shot(page, ti, { bereich: 'start-plan', id, titel, art, route, quelle, ausloeser, full });

test('Woche planen: Ritual, verschieben, Wenig Zeit, auslassen, festlegen', async ({ page }, ti) => {
	await open(page, { goto: '/plan/woche?w=2026-12-21' });
	await expect(page.locator('button.row')).toHaveCount(3);
	await P(page, ti, 'woche-planen', 'Deine neue Woche (Woche planen)', 'Seite', '/plan/woche', RITUAL, 'Plan › Woche planen, oder Mitteilung „Woche planen“');
	await page.locator('button.row').first().click();
	const sheet = dialog(page, 'Termin verschieben');
	await sheet.locator('[data-pick]').click();
	await P(page, ti, 'woche-planen-verschieben', 'Termin verschieben (nur diese Woche)', 'Sheet', '/plan/woche', RITUAL, 'Woche planen › Termin antippen');
	await sheet.getByRole('button', { name: /^Auf \S+ verschieben$/ }).click();
	await page.getByRole('radio', { name: 'Wenig Zeit' }).click();
	await page.getByRole('radio', { name: '30 min' }).click();
	await P(page, ti, 'woche-planen-wenig-zeit', 'Woche planen: Wenig Zeit, höchstens 30 min', 'Zustand', '/plan/woche', RITUAL, 'Woche planen › Wenig Zeit › 30 min');
	await page.locator('button.row').nth(1).click();
	await sheet.getByRole('button', { name: /^In KW \d+ auslassen$/ }).click();
	await page.locator('[data-skipped]').waitFor();
	await P(page, ti, 'woche-planen-ausgelassen', 'Woche planen: Termin ausgelassen („Doch machen“)', 'Zustand', '/plan/woche', RITUAL, 'Termin verschieben › In KW 52 auslassen', true);
	await page.getByRole('button', { name: 'Woche festlegen' }).click();
	await expect(page.locator('.toast')).toContainText('festgelegt');
	await P(page, ti, 'woche-festgelegt', 'Hinweis nach „Woche festlegen“', 'Popup', '/plan', 'src/lib/UndoToast.svelte', 'Woche planen › Woche festlegen');
});

test('Woche planen: Feiertage, Pause mit Kalender und pausierte Woche', async ({ page }, ti) => {
	await open(page, { goto: '/plan/woche?w=2026-12-21', preset: { ...presetRoutines({ notify: { plan } }), consent: consent('a2') } });
	await page.getByRole('radio', { name: 'Feiertage' }).click();
	await P(page, ti, 'woche-planen-feiertage', 'Woche planen: Feiertage (Termine wandern auf den Vorschlag)', 'Zustand', '/plan/woche', RITUAL, 'Woche planen › Feiertage');
	await page.getByRole('radio', { name: 'Pause' }).click();
	const s = page.getByTestId('pause-sheet');
	await expect(s).toHaveAttribute('data-view', 'range');
	await P(page, ti, 'woche-planen-pause', 'Eigener Zeitraum: ganze Woche pausieren, mit Grund', 'Sheet', '/plan/woche', PAUSE, 'Woche planen › Pause');
	await s.getByTestId('pause-go').click();
	await expect(page.getByText(/^KW 52 ist pausiert/)).toBeVisible();
	await P(page, ti, 'woche-planen-pausiert', 'Woche planen: pausierte Woche mit Grund', 'Zustand', '/plan/woche', RITUAL, 'Eigener Zeitraum › pausieren');
});

test('Plan: Termin am Griff ziehen', async ({ page }, ti) => {
	await open(page, { goto: '/plan' });
	await page.clock.runFor(1500);
	const li = page.locator('[data-week] ol.agenda li');
	const box = await li.nth(0).locator('[data-grip]').boundingBox();
	const x = box.x + box.width / 2;
	await page.mouse.move(x, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(x, box.y + box.height / 2 + 10, { steps: 2 });
	const tb = await li.nth(1).boundingBox();
	await page.mouse.move(x, tb.y + tb.height / 2, { steps: 4 });
	await expect(li.nth(1)).toHaveAttribute('data-drag', 'ok');
	await P(page, ti, 'plan-ziehen', 'Diese Woche: Termin am Griff auf einen anderen Tag ziehen', 'Zustand', '/plan', 'src/lib/WeekAgenda.svelte', 'Plan › Diese Woche › Griff ziehen');
	await page.mouse.up();
	await expect(page.locator('.toast')).toContainText('nur diese Woche');
	await P(page, ti, 'plan-gezogen', 'Hinweis „nur diese Woche“ mit Rückgängig', 'Popup', '/plan', 'src/lib/UndoToast.svelte', 'Termin loslassen');
});

// ——— Pause mit Grund ———

test('Pause: eigener Zeitraum mit Grund, Start und Verlauf, Grund ändern', async ({ page }, ti) => {
	await open(page, { goto: '/plan', preset: { ...presetRoutines({ notify: { plan } }), consent: consent('a2') } });
	await page.getByRole('button', { name: 'Pause einlegen' }).click();
	await dialog(page, 'Pause einlegen').getByTestId('pause-custom').click();
	const s = dialog(page, 'Eigener Zeitraum');
	for (const d of ['2026-12-14', '2026-12-17']) await s.locator(`[data-day="${d}"]`).click();
	await s.getByRole('button', { name: 'Krank' }).click();
	await P(page, ti, 'pause-zeitraum', 'Eigener Zeitraum mit Grund „Krank“', 'Sheet', '/plan', PAUSE, 'Pause einlegen › Eigener Zeitraum');
	await s.getByTestId('pause-go').click();
	await expect(page.locator('.toast')).toContainText('Pause');
	await page.goto('/');
	await page.locator('[data-today="paused"]').waitFor();
	await P(page, ti, 'start-pause-krank', 'Start – Pause mit Grund „Krank“', 'Zustand', '/', 'src/lib/start/TodayCards.svelte', 'Pause einlegen › Krank › Start');
	const V = (id, titel, art, quelle, ausloeser) => shot(page, ti, { bereich: 'verlauf-koerper', id, titel, art, route: '/verlauf?tab=einheiten', quelle, ausloeser });
	await page.goto('/verlauf?tab=einheiten');
	const row = page.locator('[data-pause="2026-12-14"]');
	await row.waitFor();
	await V('verlauf-pause-zeile', 'Einheiten mit Pausenzeile', 'Zustand', 'src/routes/verlauf/+page.svelte', 'Verlauf › Einheiten (nach einer Pause)');
	await row.click();
	await expect(dialog(page, 'Grund der Pause')).toBeVisible();
	await V('verlauf-pause-grund', 'Grund der Pause', 'Sheet', 'src/lib/ReasonPicker.svelte', 'Einheiten › Pausenzeile');
	await page.keyboard.press('Escape');
	await page.getByRole('radio', { name: 'Kalender' }).click();
	await page.getByTestId('month-calendar').waitFor();
	await V('verlauf-pause-kalender', 'Kalender mit gestreiften Pausentagen', 'Zustand', 'src/lib/MonthCalendar.svelte', 'Einheiten › Kalender (nach einer Pause)');
});

// ——— Zeitraum im Verlauf ———

const FRI = '2026-12-18T12:00:00+01:00';
function season() {
	const day = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
	const list = [];
	let i = 0;
	for (let m = '2026-05-04'; m < '2026-12-18'; m = day(m, 7)) for (const n of [0, 2, 4]) {
		const d = day(m, n);
		if (d > '2026-12-17' || (n === 4 && i % 5 === 0)) { i++; continue; }
		const kg = 60 + Math.floor(i / 6) * 2.5;
		list.push({ started: `${d} 16:00:00.000Z`, title: n === 2 ? 'Ausdauer' : 'Ganzkörper · Kraft', kind: n === 2 ? 'ausdauer' : 'kraft', duration_min: n === 2 ? 45 : 60, rpe: 5 + (i % 4),
			sets: n === 2 ? [] : [{ key: 'bp', kg, reps: 10 }, { key: 'bp', kg, reps: 10 }, { key: 'lz', kg: kg - 20, reps: 12 }, { key: 'br', kg: 30, reps: 10 }],
			cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: n === 2 ? 45 : 30 + (i % 3) * 10 }] });
		i++;
	}
	return { ...presetRoutines({ notify: { plan } }), ...presetSessions(list) };
}
const V = (page, ti, id, titel, art, route, quelle, ausloeser, full = false) => shot(page, ti, { bereich: 'verlauf-koerper', id, titel, art, route, quelle, ausloeser, full });
const PV = 'src/lib/PeriodView.svelte';

test('Verlauf: Monat, Jahr, frühere Woche', async ({ page }, ti) => {
	await open(page, { time: FRI, preset: season(), goto: '/verlauf?tab=woche&z=monat&d=2026-11' });
	await page.getByTestId('period-kpis').waitFor();
	await page.waitForTimeout(500);
	await V(page, ti, 'verlauf-monat', 'Verlauf: Zeitraum Monat', 'Seite', '/verlauf?z=monat', PV, 'Verlauf › Monat');
	await V(page, ti, 'verlauf-monat-ganz', 'Verlauf: Zeitraum Monat, ganze Seite', 'Seite', '/verlauf?z=monat', PV, 'Verlauf › Monat', true);
	await page.goto('/verlauf?tab=woche&z=jahr&d=2026');
	await page.getByTestId('year-heatmap').waitFor();
	await page.waitForTimeout(500);
	await V(page, ti, 'verlauf-jahr', 'Verlauf: Zeitraum Jahr mit Jahresbild', 'Seite', '/verlauf?z=jahr', 'src/lib/YearHeatmap.svelte', 'Verlauf › Jahr');
	await V(page, ti, 'verlauf-jahr-ganz', 'Verlauf: Zeitraum Jahr, ganze Seite (Monatstabelle)', 'Seite', '/verlauf?z=jahr', PV, 'Verlauf › Jahr', true);
	await page.goto('/verlauf?tab=woche&z=woche&d=2026-11-16');
	await page.getByTestId('period-sessions').waitFor();
	await page.waitForTimeout(500);
	await V(page, ti, 'verlauf-fruehere-woche', 'Verlauf: frühere Woche', 'Seite', '/verlauf?z=woche&d=…', PV, 'Verlauf › Vorherige Woche');
	const load = page.locator('.load > summary');
	await load.click();
	await load.evaluate((e) => { e.scrollIntoView({ block: 'start' }); scrollBy(0, -70); });
	await V(page, ti, 'verlauf-trainingslast', 'Trainingslast mit Ø 4 Wochen', 'Akkordeon', '/verlauf?z=woche&d=…', 'src/lib/LoadTrend.svelte', 'Verlauf › Trainingslast');
});

test('Verlauf: Zuletzt belastet mit Körperkarte', async ({ page }, ti) => {
	await open(page, { time: FRI, preset: season(), goto: '/verlauf' });
	const sum = page.locator('#zuletzt summary').first();
	await sum.click();
	await page.getByTestId('recent-load').waitFor();
	await page.waitForTimeout(500);
	await sum.evaluate((e) => { e.scrollIntoView({ block: 'start' }); scrollBy(0, -70); });
	await V(page, ti, 'verlauf-zuletzt-belastet', 'Zuletzt belastet: Körperkarte und Liste', 'Akkordeon', '/verlauf#zuletzt', 'src/lib/RecentLoad.svelte', 'Verlauf › Zuletzt belastet');
});

// ——— Einheit ———

const E = (page, ti, id, titel, art, quelle, ausloeser) => shot(page, ti, { bereich: 'einheit', id, titel, art, route: '/einheit', quelle, ausloeser });

test('Einheit: Rest kürzen', async ({ page }, ti) => {
	await open(page, { time: '2026-12-14T16:55:00+01:00', preset: presetRoutines({ phase: 'b', notify: { plan } }) });
	await startRoutine(page);
	const overview = () => page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	await overview();
	await dialog(page, 'Übersicht').getByRole('button', { name: 'Rest kürzen' }).click();
	const s = dialog(page, 'Wie viel Zeit hast du noch?');
	await s.getByRole('radio', { name: '30 min' }).click();
	await E(page, ti, 'rest-kuerzen', 'Wie viel Zeit hast du noch? (Rest kürzen)', 'Sheet', 'src/lib/BudgetSheet.svelte', 'Übersicht › Rest kürzen');
	await s.getByRole('button', { name: /^Rest kürzen · / }).click();
	await expect(page.locator('.toast')).toContainText('Rest gekürzt');
	await E(page, ti, 'rest-gekuerzt', 'Hinweis „Rest gekürzt“ mit Rückgängig', 'Popup', 'src/lib/UndoToast.svelte', 'Rest kürzen › bestätigen');
	await overview();
	const b = dialog(page, 'Übersicht').locator('details.budget');
	await b.locator('summary').click();
	await b.scrollIntoViewIfNeeded();
	await E(page, ti, 'rest-gekuerzt-uebersicht', 'Übersicht nennt die Kürzung', 'Akkordeon', 'src/routes/einheit/+page.svelte', 'Übersicht nach „Rest kürzen“');
});

// ——— iPhone-App: Studio-Erkennung und Live-Aktivität ———

const HERE = { lat: 47.3841, lon: 13.4562 };
async function native(page, { auth = 'notDetermined', fix = { ...HERE, accuracy: 20 } } = {}) {
	await page.addInitScript(({ auth, fix }) => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async () => {};
		let cur = auth;
		window.__tlPlace = { status: async () => ({ auth: cur, precise: true }), request: async () => ({ auth: (cur = 'whenInUse'), precise: true }), locate: async () => fix, fullAccuracy: async () => ({ precise: true }) };
		window.__tlSystem = { openSettings: async () => {} };
		window.__tlLiveActivity = { status: async () => ({ state: 'on' }), update: async () => {}, end: async () => {} };
	}, { auth, fix });
}
const rememberStudio = (page) => page.evaluate((h) => localStorage.setItem('tl-studio', JSON.stringify({ v: 1, ...h, acc: 20, at: '2026-12-01T10:00:00.000Z', on: true })), HERE);
const K = (page, ti, id, titel, art, ausloeser, full = false) => shot(page, ti, { bereich: 'einstellungen-konto', id, titel, art, route: '/einstellungen/studio', quelle: 'src/lib/StudioExtras.svelte', ausloeser, full });

test('Einstellungen (iPhone-App): Studio-Erkennung und Live-Aktivität', async ({ page }, ti) => {
	await native(page);
	await open(page, { goto: '/einstellungen/studio' });
	const box = page.getByTestId('studio-erkennung');
	await K(page, ti, 'einstellungen-studio-iphone', 'Im Studio (iPhone-App): Studio-Erkennung und Live-Aktivität', 'Zustand', 'iPhone-App › Einstellungen › Im Studio', true);
	await box.getByRole('switch').click();
	await box.getByRole('button', { name: 'Weiter' }).waitFor();
	await K(page, ti, 'einstellungen-studio-erklaeren', 'Studio-Erkennung: Erklärung vor der Frage von iOS', 'Hinweis', 'Im Studio › Studio-Erkennung einschalten');
	await box.getByRole('button', { name: 'Weiter' }).click();
	await box.getByRole('button', { name: 'Ich bin im Studio: Ort merken' }).click();
	await expect(box.getByTestId('studio-status')).toContainText('Ort gemerkt am');
	await K(page, ti, 'einstellungen-studio-gemerkt', 'Studio-Erkennung: Ort gemerkt', 'Zustand', 'Studio-Erkennung › Ort merken');
});

test('Start und Einheit (iPhone-App): Studio erkannt, Im Studio?, Nicht mehr im Studio?', async ({ page }, ti) => {
	await native(page, { auth: 'whenInUse' });
	await open(page, { time: '2026-12-14T15:50:00+01:00' });
	await rememberStudio(page);
	await page.reload();
	await page.getByTestId('studio-line').waitFor();
	await P(page, ti, 'start-studio-erkannt', 'Start (iPhone-App): „Studio erkannt“ am Trainingstag', 'Zustand', '/', 'src/lib/StudioHint.svelte', 'App im Studio öffnen');
	await page.clock.setFixedTime(new Date('2026-12-15T17:00:00+01:00'));
	await page.reload();
	await page.getByTestId('studio-card').waitFor();
	await P(page, ti, 'start-im-studio', 'Start (iPhone-App): „Im Studio?“ ohne geplante Einheit', 'Hinweis', '/', 'src/lib/StudioHint.svelte', 'App im Studio öffnen (Ruhetag)');
});

test('Einheit (iPhone-App): Nicht mehr im Studio?', async ({ page }, ti) => {
	await native(page, { auth: 'whenInUse', fix: { lat: 47.4, lon: 13.5, accuracy: 20 } });
	await open(page, { time: '2026-12-14T16:55:00+01:00' });
	await startRoutine(page);
	await page.waitForURL(/\/einheit/);
	await rememberStudio(page);
	await page.addInitScript(() => {
		if (sessionStorage.getItem('clockSet')) return;
		const s = JSON.parse(localStorage.getItem('tl-live') || 'null');
		if (!s) return;
		s.clock = { acc: 21 * 60, since: Date.now() };
		localStorage.setItem('tl-live', JSON.stringify(s));
		sessionStorage.setItem('clockSet', '1');
	});
	await page.reload();
	await page.getByTestId('studio-ask').waitFor();
	await E(page, ti, 'nicht-mehr-im-studio', 'Einheit (iPhone-App): „Nicht mehr im Studio?“', 'Hinweis', 'src/lib/StudioAsk.svelte', 'App fern vom Studio öffnen, Einheit läuft über 20 min');
});

// ——— Breites Fenster ———

test('Breites Fenster 1280 px: Start, Plan, Verlauf, Körper, Unterseiten, Einheit', async ({ page }, ti) => {
	await open(page, { time: FRI, preset: season(), width: 1280 });
	const wide = async (bereich, id, titel, route, quelle, ready) => {
		if (route !== '/') await page.goto(route);
		await page.locator(ready).first().waitFor();
		await page.waitForTimeout(900);
		await shot(page, ti, { bereich, id, titel, art: 'Seite', route, quelle, ausloeser: `${route} bei 1280 px Breite` });
	};
	await wide('start-plan', 'breit-start', 'Start im breiten Fenster (1280 px)', '/', 'src/routes/+page.svelte', '.today-card');
	await wide('start-plan', 'breit-plan', 'Plan im breiten Fenster', '/plan', 'src/routes/plan/+page.svelte', '[data-week]');
	await wide('start-plan', 'breit-routine', 'Routine bearbeiten im breiten Fenster', '/plan/routine?id=own_gk', 'src/routes/plan/routine/+page.svelte', '.bcard');
	await wide('verlauf-koerper', 'breit-verlauf', 'Verlauf im breiten Fenster', '/verlauf', 'src/routes/verlauf/+page.svelte', '[data-testid="period-nav"]');
	await wide('verlauf-koerper', 'breit-koerper', 'Körper im breiten Fenster', '/koerper', 'src/routes/koerper/+page.svelte', 'h1');
	await wide('einstellungen-konto', 'breit-mitteilungen', 'Unterseite der Einstellungen im breiten Fenster', '/einstellungen/mitteilungen', 'src/routes/einstellungen/mitteilungen/+page.svelte', 'h1');
	await page.goto('/');
	await startRoutine(page);
	await page.waitForURL(/\/einheit/);
	await goToStep(page, 'Beinpresse');
	await shot(page, ti, { bereich: 'einheit', id: 'breit-einheit', titel: 'Einheit im breiten Fenster', art: 'Seite', route: '/einheit', quelle: 'src/routes/einheit/+page.svelte', ausloeser: 'Einheit bei 1280 px Breite' });
});
