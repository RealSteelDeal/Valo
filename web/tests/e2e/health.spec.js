import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, saveSession, startRoutine, logSet } from '../helpers/mock-api.js';
import { openSetting, settingRow } from '../helpers/settings.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

async function fakeHealth(page) {
	await page.addInitScript(() => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async (k) => (window.__tlHaptics = [...(window.__tlHaptics || []), k]);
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
	await expect(settingRow(page, 'puls').locator('[data-value]')).toHaveText('Aus');
	await openSetting(page, 'puls', { goto: false });
	await page.getByRole('button', { name: 'Mit Health verbinden' }).click();
	// erst die eigene Erklärung, dann der Systemdialog
	await page.getByRole('group', { name: 'Mit Health verbinden' }).getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByText('Verbunden', { exact: true })).toBeVisible();
	await expect(page.getByText(/Health: 84,6\skg vom 28\.11\.2026/)).toBeVisible();
	// der Vorschlag steht als Markierung an der Zeile
	await page.goto('/einstellungen');
	await expect(settingRow(page, 'puls')).toContainText('Gewicht aus Health übernehmen');
	await openSetting(page, 'puls', { goto: false });
	await page.getByRole('button', { name: 'Gewicht übernehmen' }).click();
	await expect.poll(() => db.user.profile.weight_kg).toBe(84.6);
	await expect(page.getByRole('button', { name: 'Gewicht übernehmen' })).toHaveCount(0);
	await page.goto('/einstellungen');
	await expect(settingRow(page, 'puls').locator('[data-value]')).toHaveText('Health an');
	await expect(settingRow(page, 'puls')).not.toContainText('Gewicht aus Health übernehmen');

	await page.goto('/');
	await startRoutine(page);
	await logSet(page); // ohne Arbeitssatz zählt die Einheit nicht als Kraft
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
	await openSetting(page, 'puls');
	// erst warten, bis die Seite steht (Web-App: Puls-Import), dann genau „Apple Health“ (App-Bereich) prüfen
	await expect(page.getByRole('heading', { name: 'Puls aus Apple Health' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Apple Health', exact: true })).toHaveCount(0);
});

async function openActivity(page, { ask = false, bpm = [], connected = true } = {}) {
	await page.clock.setFixedTime(new Date('2026-12-02T11:00:00Z')); // Mittwoch 12:00 in Wien
	await fakeHealth(page);
	await page.addInitScript(([ask, bpm, connected]) => {
		if (connected) localStorage.setItem('tl-health', 'true');
		window.__tlPulse = [];
		Object.assign(window.__tlHealth, {
			pulseAccess: async () => ({ ask }),
			pulseByMinute: async (q) => { window.__tlPulse.push(q); ask = false; return { minutes: bpm.map((v, i) => ({ minute: i * 15, bpm: v })) }; }
		});
	}, [ask, bpm, connected]);
	const db = await mockApi(page);
	await login(page);
	await page.goto('/koerper/aktivitaet?neu');
	await expect(page.getByLabel('Ø Puls (/min)')).toBeVisible();
	return db;
}
const fromHealth = (page) => page.getByRole('button', { name: 'Aus Health holen' });

test('Ø Puls einer Aktivität aus Health: erst Erklärung, dann Wert im Feld, gespeichert', async ({ page }) => {
	const db = await openActivity(page, { ask: true, bpm: [120, 131, 140] });
	await page.getByRole('radio', { name: 'Radfahren' }).click();
	await page.getByLabel('Dauer (min)').fill('45');
	await fromHealth(page).click();
	const card = page.getByRole('group', { name: 'Puls aus Health lesen' });
	await expect(card).toBeVisible();
	expect(await page.evaluate(() => window.__tlPulse.length)).toBe(0); // vor „Weiter“ fragt iOS nicht
	await card.getByRole('button', { name: 'Später' }).click();
	await expect(fromHealth(page)).toBeFocused();
	await fromHealth(page).click();
	await card.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByLabel('Ø Puls (/min)')).toHaveValue('130');
	await expect(page.getByText(/^Aus Health für 11:15–\u2060?12:00$/)).toBeVisible();
	await expect(card).toHaveCount(0);
	expect(await page.evaluate(() => window.__tlPulse)).toEqual([{ start: Date.parse('2026-12-02T10:15:00Z'), end: Date.parse('2026-12-02T11:00:00Z') }]);
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(() => db.activities.length).toBe(1);
	expect(db.activities[0].avg_hr).toBe(130);
});

test('Ø Puls aus Health: ohne Werte bleibt das Feld, falsche Dauer fragt nicht, von Hand geändert ist nicht mehr „aus Health“', async ({ page }) => {
	await openActivity(page, { bpm: [] });
	await page.getByLabel('Ø Puls (/min)').fill('118');
	await fromHealth(page).click();
	await expect(page.getByText(/Health liefert für diese Zeit zu wenige Pulswerte/)).toBeVisible();
	await expect(page.getByLabel('Ø Puls (/min)')).toHaveValue('118');
	await page.getByLabel('Dauer (min)').fill('');
	await fromHealth(page).click();
	await expect(page.getByText('Dauer prüfen: Ganze Minuten zwischen 1 und 600.')).toBeVisible();
	expect(await page.evaluate(() => window.__tlPulse.length)).toBe(1);
	await page.getByLabel('Datum und Startzeit').fill('2026-12-02T11:30'); // folgt danach der Dauer nicht mehr
	await page.getByLabel('Dauer (min)').fill('60');
	await fromHealth(page).click();
	await expect(page.getByText('Startzeit prüfen: Endet in der Zukunft.')).toBeVisible();
	await page.getByLabel('Dauer (min)').fill('30');
	await page.evaluate(() => { window.__tlHealth.pulseByMinute = async () => ({ minutes: [{ minute: 1, bpm: 101 }, { minute: 20, bpm: 103 }] }); });
	await fromHealth(page).click();
	await expect(page.getByText(/^Aus Health für /)).toBeVisible();
	await page.getByLabel('Dauer (min)').fill('20');
	await expect(page.getByText('Zeit geändert. Den Puls noch einmal holen.')).toBeVisible();
	await expect(page.getByLabel('Ø Puls (/min)')).toHaveValue('102');
	await page.getByLabel('Dauer (min)').fill('30');
	await expect(page.getByText(/^Aus Health für /)).toBeVisible();
	await page.getByLabel('Ø Puls (/min)').fill('110');
	await expect(page.getByText(/^Aus Health für /)).toHaveCount(0);
});

test('Ø Puls aus Health: Fehler lässt Feld und Knopf bedienbar, inzwischen Getipptes bleibt', async ({ page }) => {
	await openActivity(page);
	await page.evaluate(() => { window.__tlHealth.pulseByMinute = async () => { throw new Error('Health ist gesperrt, solange das iPhone gesperrt ist'); }; });
	await fromHealth(page).click();
	await expect(page.getByText('Puls nicht geholt: Health ist gesperrt, solange das iPhone gesperrt ist')).toBeVisible();
	await page.evaluate(() => { window.__tlHealth.pulseByMinute = () => new Promise((done) => { window.__done = () => done({ minutes: [{ minute: 1, bpm: 101 }, { minute: 20, bpm: 103 }] }); }); });
	await fromHealth(page).click();
	await expect(page.getByRole('button', { name: 'Wird geholt …' })).toBeVisible();
	await page.getByLabel('Ø Puls (/min)').fill('118');
	await page.evaluate(() => window.__done());
	await expect(fromHealth(page)).toBeVisible();
	await expect(page.getByLabel('Ø Puls (/min)')).toHaveValue('118');
});

test('Ø Puls aus Health: ohne Verbindung und in der Web-App kein Knopf', async ({ page }) => {
	await openActivity(page, { connected: false });
	await expect(fromHealth(page)).toHaveCount(0);
});
