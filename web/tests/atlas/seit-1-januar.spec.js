// Landkarte: Ansichten der Pakete vom 1. 1. 2027 (E-Mail ändern, Kraftziel, Intervall-Timer, Einheiten übernehmen,
// übliche Uhrzeit und Kalender beim Planen, Ø Puls aus Health). Vorbereitung wie in tests/e2e (email-aendern, kraftziel,
// intervall, import, wochenzeiten, health).
import { test, expect } from '@playwright/test';
import { mockApi, login, startRoutine, goToStep, endTraining, showTab, presetRoutines, presetSessions } from '../helpers/mock-api.js';
import { openSetting } from '../helpers/settings.js';
import { loadSeed } from '../helpers/seed.js';
import { mondayIn, addDays } from '../helpers/clock.js';
import { shot } from './shot.js';

test.use({ actionTimeout: 10000, navigationTimeout: 20000 });
test.describe.configure({ timeout: 120_000 });

const view = (bereich, route, quelle) => (page, ti, id, titel, art, ausloeser, full = false) => shot(page, ti, { bereich, id, titel, art, route, quelle, ausloeser, full });
const btn = (page, name) => page.getByRole('button', { name, exact: true });

// ——— E-Mail ändern ———

test('E-Mail ändern', async ({ page }, ti) => {
	const S = view('einstellungen-konto', '/einstellungen/konto', 'src/lib/EmailSheet.svelte');
	await mockApi(page);
	await login(page);
	await openSetting(page, 'konto');
	await page.locator('[data-email]').click();
	const ask = page.getByRole('dialog', { name: 'E-Mail ändern' });
	await S(page, ti, 'email-aendern', 'E-Mail ändern', 'Sheet', 'Konto und Sicherheit › E-Mail');
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	await expect(ask).toContainText('Bitte die neue E-Mail eingeben.');
	await S(page, ti, 'email-aendern-fehler', 'E-Mail ändern: Felder leer', 'Zustand', 'E-Mail ändern › Code schicken (leer)');
	await ask.getByLabel('Neue E-Mail').fill('neu@example.at');
	await ask.getByLabel('Passwort').fill('x');
	await ask.getByRole('button', { name: 'Code schicken' }).click();
	await expect(page.getByRole('dialog', { name: 'Code eingeben' })).toContainText('Code an neu@example.at geschickt.');
	await S(page, ti, 'email-aendern-code', 'E-Mail ändern: Code eingeben', 'Sheet', 'E-Mail ändern › Code schicken');
	await page.reload();
	await expect(page.locator('[data-email-resume]')).toBeVisible();
	await S(page, ti, 'einstellungen-konto-email-offen', 'Konto und Sicherheit: offener Code für die neue E-Mail', 'Zustand', 'E-Mail ändern › Sheet zu, bevor der Code eingegeben ist');
});

// ——— Kraftziel ———

const seed = loadSeed();
const gk = seed.templates.find((t) => t.key === 'gk');
const bp = seed.exercises.find((e) => e.key === 'bp').id;
const sess = (id, day) => ({ id, template: gk.id, kind: 'kraft', phase: 'a', started: `${day}T16:00:00.000Z`, duration_min: 60, volume_kg: 0, shoulder: 1, client_id: `c-${id}` });
const log = (session, kg, reps, n = 1) => ({ id: `${session}-bp-${n}`, session, exercise: bp, set_no: n, kg, reps });
const lifts = () => ({ sessions: [sess('s1', '2027-01-08'), sess('s2', '2027-03-10')], set_logs: [log('s1', 40, 12), log('s2', 62.5, 12), log('s2', 70, 5, 2)], cardio_logs: [] });
const bests = async (page) => {
	await page.goto('/verlauf?tab=uebung&u=bp');
	const sheet = page.getByRole('dialog');
	await sheet.getByRole('tab', { name: 'Bestwerte' }).click();
	return sheet;
};

test('Kraftziel: setzen, Stand, Karte im Verlauf, geschafft', async ({ page }, ti) => {
	const U = view('verlauf-koerper', '/verlauf?tab=uebung', 'src/lib/LiftGoalCard.svelte');
	const F = view('verlauf-koerper', '/verlauf?tab=uebung', 'src/lib/LiftGoalForm.svelte');
	await page.clock.setFixedTime(new Date('2027-03-15T12:00:00+01:00'));
	const db = await mockApi(page, { preset: lifts() });
	await login(page);
	const sheet = await bests(page);
	const card = sheet.getByTestId('lift-goal');
	await U(page, ti, 'kraftziel-ohne', 'Bestwerte: noch kein Ziel', 'Zustand', 'Übung › Bestwerte');
	await card.getByRole('button', { name: 'Ziel setzen' }).click();
	const form = sheet.getByTestId('lift-goal-form');
	await F(page, ti, 'kraftziel-setzen', 'Ziel setzen', 'Sheet', 'Bestwerte › Ziel setzen');
	await form.getByRole('textbox', { name: 'Wdh', exact: true }).fill('12');
	const kg = form.getByRole('textbox', { name: /kg/ });
	await kg.fill('60');
	await kg.blur();
	await expect(form.getByRole('alert')).toContainText('schon geschafft');
	await F(page, ti, 'kraftziel-schon-geschafft', 'Ziel setzen: schon geschafft', 'Zustand', 'Ziel setzen › Gewicht unter dem Bestwert');
	await kg.fill('80');
	await form.getByRole('button', { name: 'Speichern' }).click();
	await expect(card).toContainText(/Ziel 80/);
	await U(page, ti, 'kraftziel-laeuft', 'Bestwerte: Ziel mit Stand und Rest', 'Zustand', 'Ziel setzen › Speichern');
	await expect.poll(() => !!db.user.lift_goals?.bp).toBe(true);
	await page.goto('/verlauf');
	const list = page.getByTestId('lift-goals');
	await expect(list).toBeVisible();
	await list.evaluate((el) => el.scrollIntoView({ block: 'center' }));
	await view('verlauf-koerper', '/verlauf', 'src/routes/verlauf/LiftGoals.svelte')(page, ti, 'verlauf-deine-ziele', 'Verlauf: Karte „Deine Ziele“', 'Zustand', 'Verlauf › nach unten (mit Ziel)');
	await bests(page);
	await card.getByRole('button', { name: 'Ändern: Ziel' }).click();
	await form.getByRole('button', { name: 'Ziel entfernen' }).click();
	await expect(page.getByRole('button', { name: 'Rückgängig' })).toBeVisible();
	await U(page, ti, 'kraftziel-entfernt', 'Ziel entfernt, mit „Rückgängig“', 'Hinweis', 'Ändern › Ziel entfernen');
	await expect.poll(() => Object.keys(db.user.lift_goals).length).toBe(0);
	db.user.lift_goals = { bp: { kg: 60, reps: 12 } };
	await bests(page);
	await expect(card).toContainText('Geschafft am 10.3.');
	await U(page, ti, 'kraftziel-geschafft', 'Bestwerte: Ziel geschafft', 'Zustand', 'Übung › Bestwerte (Ziel erreicht)');
});

test('Kraftziel in der Zusammenfassung', async ({ page }, ti) => {
	await page.clock.setFixedTime(new Date('2027-03-15T12:00:00+01:00'));
	const db = await mockApi(page, { preset: lifts() });
	db.user.lift_goals = { bp: { kg: 72.5, reps: 12 } };
	await login(page);
	await page.goto('/verlauf');
	await expect(page.getByTestId('lift-goals')).toBeVisible();
	await page.goto('/');
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '72.5');
	await page.fill('[aria-label="Wiederholungen Beinpresse"]', '12');
	await showTab(page, 'Beinpresse');
	await page.locator('.it').filter({ has: page.locator('h3', { hasText: 'Beinpresse' }) }).locator('.set[data-set$=":0"]').click();
	await endTraining(page);
	await btn(page, 'Speichern').click();
	await expect(page.locator('.recs-acc .dc-title')).toHaveText('Ziel geschafft');
	await view('einheit', '/einheit', 'src/lib/SessionSummary.svelte')(page, ti, 'zusammenfassung-ziel-geschafft', 'Zusammenfassung: „Ziel geschafft“', 'Zustand', 'Einheit speichern, in der ein Kraftziel erreicht ist');
});

// ——— Intervall-Timer ———

test('Intervall-Timer: einstellen, läuft, angehalten, geschafft', async ({ page }, ti) => {
	const S = view('start-plan', '/intervall', 'src/routes/intervall/+page.svelte');
	await page.clock.install({ time: new Date('2026-12-14T17:55:00+01:00') });
	await mockApi(page);
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-interval', JSON.stringify({ work: 20, rest: 20, rounds: 2 })));
	await page.evaluate(() => localStorage.setItem('tl-sound', 'true'));
	await page.goto('/intervall?von=start');
	await expect(btn(page, 'Starten')).toBeVisible();
	await S(page, ti, 'intervall-einstellen', 'Intervall-Timer: einstellen', 'Seite', 'Start › Andere Routine › Intervall-Timer');
	await btn(page, 'Starten').click();
	const kind = page.locator('main.run .kind');
	for (const [ms, text, id, titel] of [
		[3000, 'Bereit machen', 'intervall-bereit', 'Intervall-Timer: Vorlauf'],
		[12_000, 'Belastung', 'intervall-belastung', 'Intervall-Timer: Belastung'],
		[20_000, 'Pause', 'intervall-pause', 'Intervall-Timer: Pause']
	]) {
		await page.clock.runFor(ms);
		await expect(kind).toHaveText(text);
		await S(page, ti, id, titel, 'Zustand', 'Intervall-Timer › Starten');
	}
	await btn(page, 'Anhalten').click();
	await expect(kind).toHaveText('Angehalten');
	await S(page, ti, 'intervall-angehalten', 'Intervall-Timer: angehalten', 'Zustand', 'Intervall-Timer › Anhalten');
	await btn(page, 'Fortsetzen').click();
	await page.clock.runFor(45_000);
	await expect(kind).toHaveText('Geschafft');
	await S(page, ti, 'intervall-geschafft', 'Intervall-Timer: geschafft', 'Zustand', 'Nach der letzten Runde');
	await btn(page, 'Fertig').click();
	await page.evaluate(() => localStorage.setItem('tl-sound', 'false'));
	await page.goto('/intervall?von=start');
	await expect(page.getByRole('link', { name: 'Ton einschalten' })).toBeVisible();
	await S(page, ti, 'intervall-ton-aus', 'Intervall-Timer: Ton ausgeschaltet', 'Hinweis', 'Intervall-Timer bei ausgeschaltetem Ton');
});

// ——— Einheiten aus Strong oder Hevy übernehmen ———

const HEAD = 'Date,Workout Name,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE,Workout Duration';
const strong = [HEAD, ...['2026-03-02', '2026-03-04', '2026-03-06'].flatMap((d) => [
	`${d} 07:05:00,Oberkörper,Bench Press (Barbell),1,80,5,,,,,8,1h 5m`,
	`${d} 07:05:00,Oberkörper,Bicep Curl (Dumbbell),1,24,12,,,,,,1h 5m`,
	`${d} 07:05:00,Oberkörper,Jefferson Curl,1,20,8,,,,,,1h 5m`,
	`${d} 07:05:00,Oberkörper,Cycling (Indoor),1,0,0,5,900,,,,1h 5m`
])].join('\n');

test('Einheiten übernehmen: leer, falsche Datei, Vorschau, zuordnen, fertig, zurücknehmen', async ({ page }, ti) => {
	const S = view('einstellungen-konto', '/einstellungen/daten/import', 'src/routes/einstellungen/daten/import/+page.svelte');
	const A = view('einstellungen-konto', '/einstellungen/daten/import', 'src/routes/einstellungen/daten/import/AssignSheet.svelte');
	const pick = (text, name) => page.locator('input[type=file]').setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/einstellungen/daten/import');
	await expect(btn(page, 'Datei wählen')).toBeEnabled();
	await S(page, ti, 'import', 'Einheiten übernehmen', 'Seite', 'Daten und Datenschutz › Einheiten übernehmen');
	await pick('Name;Alter\nA;3', 'liste.csv');
	await expect(page.getByRole('alert')).toBeVisible();
	await S(page, ti, 'import-falsche-datei', 'Einheiten übernehmen: falsche Datei', 'Zustand', 'Datei wählen › keine Datei aus Strong oder Hevy');
	await pick(strong, 'strong.csv');
	await expect(page.locator('[data-import-sum]')).toBeVisible();
	await S(page, ti, 'import-vorschau', 'Einheiten übernehmen: Vorschau', 'Zustand', 'Datei wählen');
	await S(page, ti, 'import-vorschau-ganz', 'Einheiten übernehmen: Vorschau, ganze Seite', 'Seite', 'Datei wählen', true);
	await page.locator('[data-open-names] button').click();
	const sheet = page.locator('[data-slot="sheet-content"]');
	await expect(sheet).toContainText('„Jefferson Curl“ zuordnen');
	await A(page, ti, 'import-zuordnen', 'Übung zuordnen', 'Sheet', 'Vorschau › Wähle noch aus › Übung');
	await sheet.getByRole('button', { name: 'Nicht übernehmen' }).click();
	await page.getByRole('link', { name: 'Zurück' }).click();
	await expect(sheet).toContainText('Zuordnung verwerfen?');
	await S(page, ti, 'import-verwerfen', 'Zuordnung verwerfen?', 'Rückfrage', 'Vorschau mit eigener Zuordnung › Zurück');
	await sheet.getByRole('button', { name: 'Weiter bearbeiten' }).click();
	await page.locator('.tl-actionbar').getByRole('button', { name: /übernehmen$/ }).click();
	await expect(page.locator('[data-import-done]')).toBeVisible();
	await S(page, ti, 'import-fertig', 'Einheiten übernommen', 'Zustand', 'Vorschau › Einheiten übernehmen');
	await page.goto('/einstellungen/daten/import');
	await page.getByRole('button', { name: /^Zurücknehmen/ }).click();
	await expect(sheet).toContainText('Übernommene Einheiten löschen?');
	await S(page, ti, 'import-zuruecknehmen', 'Übernommene Einheiten löschen?', 'Rückfrage', 'Einheiten übernehmen › Zurücknehmen');
});

// ——— Woche planen: übliche Uhrzeit, Kalender ———

const NOW = new Date('2027-01-15T12:00:00+01:00');
const WEEK = addDays(mondayIn(+NOW), 7);
const plan = [{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk' }, { day: 3, time: '08:00', kind: 'ausdauer', optional: false }, { day: 5, time: '16:00', kind: 'kraft', routine: 'own_gk' }];
const P = view('start-plan', '/plan/woche', 'src/routes/plan/woche/WeekCalendar.svelte');

test('Woche planen: übliche Uhrzeit', async ({ page }, ti) => {
	await page.clock.setFixedTime(NOW);
	const sessions = [1, 2, 3, 4].map((i) => ({ started: new Date(`${addDays(mondayIn(+NOW), -7 * i)}T17:3${i}:00+01:00`).toISOString(), kind: 'kraft', sets: [{ key: 'legpress', kg: 60, reps: 10 }] }));
	await mockApi(page, { preset: { ...presetRoutines({ notify: { plan } }), ...presetSessions(sessions) } });
	await login(page);
	await page.goto('/verlauf');
	await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('tl-stats')))).toBe(true);
	await page.goto(`/plan/woche?w=${WEEK}`);
	await expect(page.locator('[data-usual]')).toBeVisible();
	await view('start-plan', '/plan/woche', 'src/routes/plan/woche/+page.svelte')(page, ti, 'woche-uebliche-uhrzeit', 'Woche planen: „Montags startest du meist um 17:30“', 'Hinweis', 'Woche planen (Einheiten beginnen anders als geplant)');
});

test('Woche planen (iPhone-App): Kalender', async ({ page }, ti) => {
	await page.clock.setFixedTime(NOW);
	await page.addInitScript(([a, b, c, d]) => {
		window.__auth = 'prompt';
		window.__tlCalendar = {
			status: async () => ({ auth: window.__auth }),
			request: async () => ({ auth: (window.__auth = window.__answer || 'granted') }),
			busy: async () => ({ busy: [[a, b], [c, d]].map(([start, end]) => ({ start: +new Date(start), end: +new Date(end) })) })
		};
	}, [`${WEEK}T15:07:00`, `${WEEK}T17:23:00`, `${addDays(WEEK, 1)}T15:00:00`, `${addDays(WEEK, 1)}T17:00:00`]);
	await mockApi(page, { preset: presetRoutines({ notify: { plan } }) });
	await login(page);
	await page.goto(`/plan/woche?w=${WEEK}`);
	const cal = page.getByTestId('kalender');
	await expect(cal).toContainText('Kalender einbeziehen?');
	await P(page, ti, 'woche-kalender-frage', 'Woche planen: Erklärung vor der Frage nach dem Kalender', 'Hinweis', 'iPhone-App › Woche planen');
	await page.evaluate(() => (window.__answer = 'denied'));
	await cal.getByRole('button', { name: 'Weiter' }).click();
	await expect(cal).toContainText('darf deinen Kalender nicht lesen');
	await cal.scrollIntoViewIfNeeded();
	await P(page, ti, 'woche-kalender-abgelehnt', 'Woche planen: Kalender nicht erlaubt', 'Zustand', 'Kalender einbeziehen › Weiter › in iOS abgelehnt');
	await page.addInitScript(() => (window.__auth = 'granted'));
	await page.reload();
	if (!(await page.locator('[data-clash]').count())) {
		const toggle = cal.getByRole('switch').or(cal.getByRole('checkbox'));
		if (await toggle.count() && !(await toggle.isChecked())) await toggle.click();
	}
	await expect(page.locator('[data-clash]')).toBeVisible();
	await P(page, ti, 'woche-kalender-belegt', 'Woche planen: Termin überschneidet sich, mit Vorschlag', 'Zustand', 'Woche planen mit Kalender');
	await page.locator('button.row').first().click();
	await expect(page.getByRole('dialog', { name: 'Termin verschieben' })).toBeVisible();
	await view('start-plan', '/plan/woche', 'src/lib/DaySheet.svelte')(page, ti, 'woche-kalender-verschieben', 'Termin verschieben: belegte Tage und Vorschlag', 'Sheet', 'Woche planen › belegter Termin');
});

// ——— Ø Puls einer Aktivität aus Health ———

test('Sonstige Aktivität (iPhone-App): Ø Puls aus Health', async ({ page }, ti) => {
	const S = view('verlauf-koerper', '/koerper/aktivitaet', 'src/routes/koerper/aktivitaet/HealthPulse.svelte');
	await page.clock.setFixedTime(new Date('2026-12-02T11:00:00Z'));
	await page.addInitScript(() => {
		localStorage.setItem('tl-health', 'true');
		let ask = true;
		window.__tlHealth = {
			available: async () => true,
			authorize: async () => {},
			weight: async () => null,
			pulseAccess: async () => ({ ask }),
			pulseByMinute: async () => { ask = false; return { minutes: [120, 131, 140].map((bpm, i) => ({ minute: i * 15, bpm })) }; }
		};
	});
	await mockApi(page);
	await login(page);
	await page.goto('/koerper/aktivitaet?neu');
	await page.getByRole('radio', { name: 'Radfahren' }).click();
	await page.getByLabel('Dauer (min)').fill('45');
	await btn(page, 'Aus Health holen').click();
	const card = page.getByRole('group', { name: 'Puls aus Health lesen' });
	await card.evaluate((el) => el.scrollIntoView({ block: 'center' }));
	await S(page, ti, 'aktivitaet-puls-erklaerung', 'Ø Puls: Erklärung vor der Frage von Health', 'Hinweis', 'iPhone-App › Sonstige Aktivität › Aus Health holen');
	await card.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByLabel('Ø Puls (/min)')).toHaveValue('130');
	await S(page, ti, 'aktivitaet-puls-aus-health', 'Ø Puls aus Health eingetragen', 'Zustand', 'Aus Health holen › Weiter');
});
