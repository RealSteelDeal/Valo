import { test, expect, devices } from '@playwright/test';
import { mockApi, login, presetSessions, startRoutine, endTraining, startEditing, setEffort, openSummaryMore } from '../helpers/mock-api.js';
import { openSetting } from '../helpers/settings.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

// Puls aus Apple Health: Der Kurzbefehl hat die Messungen schon an /api/hr/import geschickt (liegen in
// hr_imports); die App ordnet sie der Einheit zu. Zeiten relativ zu jetzt, als UTC wie PocketBase.
const pbTime = (t) => new Date(t).toISOString().replace('T', ' ');
const HOUR = 3600 * 1000;

/** Einheit von vor 3 h bis vor 2 h, optional mit Gurt-Puls. */
function serverSession(extra = {}) {
	const start = Math.floor((Date.now() - 3 * HOUR) / 1000) * 1000;
	const preset = presetSessions([{ started: pbTime(start), ended: pbTime(start + HOUR), duration_min: 60, title: 'Ganzkörper · Kraft', cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 20 }], ...extra }]);
	return { start, preset };
}

/** Import mit einem Wert je Sekunde über die ganze Einheit, abwechselnd 110/130 → Ø 120, max 122 (Max der 5-s-Mittel wie beim Gurt). */
function healthImport(start, { id = 'imp1', seconds = 3600 } = {}) {
	const t = [], bpm = [];
	for (let i = 0; i < seconds; i++) { t.push(i); bpm.push(i % 2 ? 130 : 110); }
	return { id, user: 'u1', from: pbTime(start), to: pbTime(start + (seconds - 1) * 1000), n: seconds, source: 'Polar Flow', samples: { t, bpm }, created: pbTime(Date.now()) };
}

test('Einstellungen: Schlüssel erzeugen (nur einmal sichtbar), Anleitung, widerrufen mit Rückfrage', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await page.goto('/einstellungen');
	// Seit E2 im Akkordeon „Puls & Verbindungen“; der Teaser nennt den Stand des Schlüssels
	await expect(page.locator('#puls > summary')).toContainText('Puls aus Health'); // L-Z05: Bereich im Teaser
	await expect(page.locator('#puls > summary')).not.toContainText('eingerichtet');
	await openSetting(page, 'health-puls');
	const sec = page.locator('#health-puls');
	await expect(sec.getByRole('heading', { name: 'Puls aus Apple Health' })).toBeVisible();
	await sec.getByRole('button', { name: 'Import-Schlüssel erzeugen' }).click();
	const key = sec.getByLabel('Import-Schlüssel');
	await expect(key).toHaveValue(/^tlhr_0123456789abcdef_x{43}$/);
	await expect(sec).toContainText('Teile den Kurzbefehl nie mit eingetragenem Schlüssel');
	await expect(sec.getByRole('button', { name: 'Kopieren' })).toBeVisible();
	// der Schlüssel selbst liegt nirgends lokal
	expect(await page.evaluate(() => Object.values(localStorage).some((v) => v.includes('tlhr_')))).toBe(false);

	// Anleitung: ungetestete Schritte gekennzeichnet, Selbsttest, Adresse dieses Servers
	// L-Z05: drei Schritte; ohne fertigen iCloud-Link verweist Schritt 2 auf „Kurzbefehl selbst bauen“
	await expect(sec.locator('[data-step]')).toHaveCount(3);
	await expect(sec.locator('[data-shortcut-self]')).toBeVisible();
	await expect(sec.locator('[data-last-import]')).toHaveText('Noch kein Import');
	await sec.getByText('Kurzbefehl selbst bauen', { exact: true }).click();
	await expect(sec).toContainText('Noch nicht am iPhone getestet');
	await expect(sec).toContainText('Selbsttest beim ersten Lauf');
	await expect(sec.locator('code.url')).toHaveText(new URL('/api/hr/import', page.url()).href);
	await expect(sec.getByRole('link', { name: 'Kurzbefehl starten' })).toHaveAttribute('href', 'shortcuts://run-shortcut?name=Valo%20Puls');

	await page.reload();
	await expect(page.locator('#puls')).toHaveAttribute('open', ''); // Anker bleibt beim Neuladen
	await expect(page.locator('#puls > summary')).toContainText('Puls aus Health eingerichtet');
	await expect(sec.getByLabel('Import-Schlüssel')).toHaveCount(0);
	await expect(sec).toContainText(/Eingerichtet am /);
	await expect(sec.locator('[data-last-import]')).toHaveText('Noch kein Import');

	await sec.getByRole('button', { name: 'Schlüssel widerrufen' }).click();
	const ask = page.getByRole('dialog', { name: 'Schlüssel widerrufen?' });
	await expect(ask.getByRole('button', { name: 'Abbrechen' })).toBeFocused(); // A43: ConfirmSheet, nie auf der Gefahr
	await ask.getByRole('button', { name: 'Schlüssel widerrufen' }).click();
	await expect(sec.getByRole('button', { name: 'Import-Schlüssel erzeugen' })).toBeVisible();
	expect(db.hrKey).toBeNull();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-hr-key')).exists)).toBe(false);
});

test('Einstellungen: Schlüssel erzeugen ohne Verbindung – deutscher Hinweis statt Servertext', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.route(/\/api\/hr\/key/, (route) => (route.request().method() === 'POST' ? route.abort('internetdisconnected') : route.fallback()));
	await openSetting(page, 'health-puls');
	const sec = page.locator('#health-puls');
	await sec.getByRole('button', { name: 'Import-Schlüssel erzeugen' }).click();
	await expect(sec.getByRole('status')).toHaveText('Keine Verbindung – nichts geändert. Mit Netz noch einmal versuchen.');
	await expect(sec).not.toContainText('Something went wrong');
	await expect(sec.getByLabel('Import-Schlüssel')).toHaveCount(0);
});

test('Server-Einheit ohne Puls: Import wird beim Start übernommen, Bearbeiten zeigt Herkunft, Entfernen mit Rückfrage', async ({ page }) => {
	const { start, preset } = serverSession();
	const db = await mockApi(page, { preset: { ...preset, hr_imports: [healthImport(start)], hrKey: { created: pbTime(Date.now() - 86400000), last_used: pbTime(Date.now()) } } });
	await login(page);
	await expect.poll(() => db.hr_imports.length).toBe(0);
	expect(db.sessions[0]).toMatchObject({ hr_avg: 120, hr_max: 122, hr_source: 'health' });
	expect(db.sessions[0].hr_series).toMatchObject({ step: 5, meta: { n: 3600, every: 1, filled: 0, source: 'Polar Flow' } });
	expect(db.sessions[0].hr_series.bpm).toHaveLength(720);
	expect(db.cardio_logs[0].avg_hr).toBe(120); // Ø je Cardio-Teil vorbelegt
	// Einheit und Cardio in einem Batch
	expect(db.batches.at(-1).map((r) => r.url.match(/collections\/([a-z_]+)/)[1])).toEqual(['sessions', 'cardio_logs']);

	await page.goto('/einheiten/bearbeiten?id=ps0');
	await startEditing(page);
	const hr = page.locator('.hrinfo');
	await expect(hr).toContainText('Ø 120 · max 122 /min');
	await expect(hr).toContainText('Aus Apple Health übernommen (Quelle: Polar Flow), nicht änderbar.');
	await expect(hr).toContainText(/3\s?600 Werte · Abstand 1\ss/);

	await hr.getByRole('button', { name: 'Puls entfernen' }).click();
	await page.getByRole('dialog', { name: 'Puls entfernen?' }).getByRole('button', { name: 'Puls entfernen' }).click();
	await expect(hr).toContainText('Puls entfernt.');
	expect(db.sessions[0]).toMatchObject({ hr_avg: 0, hr_max: 0, hr_series: null, hr_source: '' });
	expect(db.cardio_logs[0].avg_hr).toBe(0); // der importierte Ø je Cardio-Teil geht mit
	await expect(page.getByLabel('Ø Puls Ausdauer-Teil 1')).toHaveValue('');
	// danach lässt er sich neu holen: Kurzbefehl mit dem Zeitraum der Einheit (−10/+30 min)
	const link = hr.getByRole('link', { name: 'Puls aus Apple Health holen' });
	const href = await link.getAttribute('href');
	expect(href.startsWith('shortcuts://run-shortcut?name=Valo%20Puls&input=text&text=')).toBe(true);
	const input = JSON.parse(decodeURIComponent(href.split('&text=')[1]));
	expect(input.v).toBe(1);
	expect(Date.parse(input.from)).toBe(start - 10 * 60000);
	expect(Date.parse(input.to)).toBe(start + HOUR + 30 * 60000);
	expect(input.from).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+0[12]:00$/);
});

test('Import bei offener Bearbeiten-Seite: Ø je Cardio-Teil steht im Formular und bleibt beim Speichern', async ({ page }) => {
	const { start, preset } = serverSession();
	const db = await mockApi(page, { preset: { ...preset, hrKey: { created: pbTime(Date.now()), last_used: '' } } });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=ps0');
	await startEditing(page);
	await expect(page.getByLabel('Minuten Ausdauer-Teil 1')).toHaveValue('20');
	await expect(page.getByLabel('Ø Puls Ausdauer-Teil 1')).toHaveValue('');
	// Der Kurzbefehl hat inzwischen gesendet; der Abgleich läuft von anderswo (Layout bei „online“).
	db.hr_imports.push(healthImport(start));
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect(page.locator('.hrinfo')).toContainText('Aus Apple Health übernommen');
	await expect(page.getByLabel('Ø Puls Ausdauer-Teil 1')).toHaveValue('120');
	await expect(page.getByRole('button', { name: 'Keine Änderungen' })).toBeVisible();
	await page.getByLabel('Minuten Ausdauer-Teil 1').fill('25');
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();
	await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
	expect(db.cardio_logs[0]).toMatchObject({ minutes: 25, avg_hr: 120 });
});

test('Wartende Einheit bei offener Bearbeiten-Seite: importierter Ø je Cardio-Teil bleibt beim Speichern', async ({ page }) => {
	const start = Math.floor((Date.now() - 3 * HOUR) / 1000) * 1000;
	const db = await mockApi(page, { failWrites: () => true, preset: { hrKey: { created: pbTime(Date.now()), last_used: '' } } });
	await login(page);
	await page.evaluate((start) => {
		localStorage.setItem('tl-outbox', JSON.stringify([{
			client_id: 'wartet-2',
			tplKey: 'gk',
			session: { kind: 'kraft', phase: '', started: new Date(start).toISOString(), ended: new Date(start + 3600000).toISOString(), duration_min: 60, volume_kg: 0, shoulder: 0, rpe: 0, note: '', prep_done: [], hr_avg: 0, hr_max: 0 },
			sets: [],
			cardio: [{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 20 }],
			sessionId: null, doneSets: 0, doneCardio: 0, error: ''
		}]));
	}, start);
	await page.goto('/einheiten/bearbeiten?pending=wartet-2');
	await startEditing(page);
	await expect(page.getByLabel('Ø Puls Ausdauer-Teil 1')).toHaveValue('');
	db.hr_imports.push(healthImport(start));
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect(page.getByLabel('Ø Puls Ausdauer-Teil 1')).toHaveValue('120');
	await setEffort(page, 7);
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();
	await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
	const entry = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox'))[0]);
	expect(entry.session).toMatchObject({ rpe: 7, hr_avg: 120, hr_source: 'health' });
	expect(entry.cardio[0].avg_hr).toBe(120);
});

test('Gurt-Puls vorhanden: nie still ersetzt – Rückfrage beim Bearbeiten, „Verwerfen“ löscht den Import', async ({ page }) => {
	const { start, preset } = serverSession({ hr_avg: 140, hr_max: 170, hr_source: 'gurt', hr_series: { step: 5, bpm: [140, 140] } });
	const db = await mockApi(page, { preset: { ...preset, hr_imports: [healthImport(start)], hrKey: { created: pbTime(Date.now()), last_used: '' } } });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=ps0');
	await startEditing(page);
	const hr = page.locator('.hrinfo');
	await expect(hr).toContainText('Vom Pulsgurt aufgezeichnet');
	await expect(hr).toContainText(/Puls aus Apple Health liegt vor \(Ø 120\) · 3\s?600 Werte · Abstand 1\ss\. Den Puls vom Gurt damit ersetzen\?/);
	expect(db.sessions[0].hr_avg).toBe(140);
	expect(db.hr_imports).toHaveLength(1);
	await hr.getByRole('button', { name: 'Gurt-Werte behalten' }).click();
	await expect(hr).toContainText('Verworfen – die Gurt-Werte bleiben.');
	expect(db.hr_imports).toHaveLength(0);
	expect(db.sessions[0]).toMatchObject({ hr_avg: 140, hr_source: 'gurt' });
});

test('Gurt-Puls vorhanden: „Ersetzen“ übernimmt den Health-Puls', async ({ page }) => {
	const { start, preset } = serverSession({ hr_avg: 140, hr_max: 170, hr_source: 'gurt', hr_series: { step: 5, bpm: [140, 140] } });
	const db = await mockApi(page, { preset: { ...preset, hr_imports: [healthImport(start)], hrKey: { created: pbTime(Date.now()), last_used: '' } } });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=ps0');
	await startEditing(page);
	const hr = page.locator('.hrinfo');
	await hr.getByRole('button', { name: 'Ersetzen' }).click();
	await expect(hr).toContainText('Aus Apple Health übernommen');
	await expect(hr).toContainText('Ø 120 · max 122 /min');
	expect(db.sessions[0]).toMatchObject({ hr_avg: 120, hr_max: 122, hr_source: 'health' });
	expect(db.hr_imports).toHaveLength(0);
});

test('Wartende Einheit: Puls landet im Outbox-Eintrag und geht mit dem Upload hoch', async ({ page }) => {
	let failing = false;
	const start = Math.floor((Date.now() - 3 * HOUR) / 1000) * 1000;
	const db = await mockApi(page, { failWrites: () => failing, preset: { hr_imports: [healthImport(start, { seconds: 600 })], hrKey: { created: pbTime(Date.now()), last_used: '' } } });
	await login(page);
	failing = true;
	await page.evaluate((start) => {
		localStorage.setItem('tl-outbox', JSON.stringify([{
			client_id: 'wartet-1',
			tplKey: 'gk',
			session: { kind: 'kraft', phase: '', started: new Date(start).toISOString(), ended: new Date(start + 3600000).toISOString(), duration_min: 60, volume_kg: 0, shoulder: 0, rpe: 0, note: '', prep_done: [], hr_avg: 0, hr_max: 0 },
			sets: [],
			cardio: [],
			sessionId: null, doneSets: 0, doneCardio: 0, error: ''
		}]));
	}, start);
	await page.reload();
	const entry = () => page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox') || '[]')[0]?.session);
	await expect.poll(async () => (await entry())?.hr_source).toBe('health');
	expect(await entry()).toMatchObject({ hr_avg: 120, hr_max: 122 });
	expect(db.sessions).toHaveLength(0);

	// Bearbeiten der wartenden Einheit zeigt die Herkunft
	await page.goto('/einheiten/bearbeiten?pending=wartet-1');
	await startEditing(page);
	await expect(page.locator('.hrinfo')).toContainText(/Aus Apple Health übernommen.*600 Werte · Abstand 1\ss/s);

	failing = false;
	await page.goto('/');
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.sessions[0]).toMatchObject({ client_id: 'wartet-1', hr_avg: 120, hr_max: 122, hr_source: 'health' });
	await expect.poll(() => db.hr_imports.length).toBe(0);
});

test('Zusammenfassung: Knopf „Puls aus Apple Health holen“ mit eingerichtetem Schlüssel, ohne Gurt keine Pulsquelle', async ({ page }) => {
	const db = await mockApi(page, { preset: { hrKey: { created: pbTime(Date.now()), last_used: '' } } });
	await login(page);
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-hr-key') || '{}').exists)).toBe(true);
	await startRoutine(page);
	await endTraining(page);
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.locator('main.done h1').waitFor();
	await openSummaryMore(page);
	const link = page.getByRole('link', { name: 'Puls aus Apple Health holen' });
	await expect(link).toBeVisible();
	expect(await link.getAttribute('href')).toMatch(/^shortcuts:\/\/run-shortcut\?name=Valo%20Puls&input=text&text=/);
	await expect(page.getByText('Kurzbefehl „Valo Puls“ in der Kurzbefehle-App starten')).toBeVisible();
	await expect.poll(() => db.sessions.length).toBe(1);
	expect(db.sessions[0].hr_source ?? '').toBe('');
});

test('Einstellungen: Import ohne passende Einheit bleibt offen und lässt sich verwerfen', async ({ page }) => {
	const db = await mockApi(page, { preset: { hr_imports: [healthImport(Date.now() - 2 * HOUR, { seconds: 300 })], hrKey: { created: pbTime(Date.now()), last_used: pbTime(Date.now()) } } });
	await login(page);
	await page.goto('/einstellungen');
	// Handlungsbedarf als Markierung im zugeklappten Teaser (Verschlanken N14)
	await expect(page.locator('#puls > summary')).toContainText('1 offener Puls-Import');
	await openSetting(page, 'puls', { goto: false });
	const open = page.locator('#health-puls .openimp');
	await expect(open).toContainText('Offene Puls-Importe');
	await expect(open).toContainText('300 Werte · Abstand 1 s · Polar Flow');
	await expect(open).toContainText('keine passende Einheit');
	await expect(open).toContainText('Werden nach 14 Tagen gelöscht.');
	await open.getByRole('button', { name: /^Verwerfen: Import vom/ }).click();
	await expect(page.locator('#health-puls .openimp')).toHaveCount(0);
	await expect(page.locator('#puls > summary')).not.toContainText('Puls-Import');
	expect(db.hr_imports).toHaveLength(0);
});

test('Knopf: Import mit nur einem Wert in der Einheit wird zugeordnet und zeigt die Anzahl', async ({ page }) => {
	const { start, preset } = serverSession();
	const one = { id: 'one', user: 'u1', from: pbTime(start + 30 * 60000), to: pbTime(start + 30 * 60000), n: 1, source: 'Polar Flow', samples: { t: [0], bpm: [118] }, created: pbTime(Date.now()) };
	const db = await mockApi(page, { preset: { ...preset, hr_imports: [one], hrKey: { created: pbTime(Date.now()), last_used: '' } } });
	await login(page);
	await expect.poll(() => db.hr_imports.length).toBe(0);
	await page.goto('/einheiten/bearbeiten?id=ps0');
	await startEditing(page);
	await expect(page.locator('.hrinfo')).toContainText(/1 Wert/);
});

test('iPhone-App ohne Schlüssel: kein Abschnitt „Puls aus Apple Health“, kein Knopf beim Bearbeiten', async ({ page }) => {
	await page.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true }; });
	const { preset } = serverSession();
	await mockApi(page, { preset });
	await login(page);
	await page.goto('/einstellungen');
	await openSetting(page, 'puls', { goto: false });
	await expect(page.getByRole('heading', { name: 'Pulsgurt' })).toBeVisible();
	await expect(page.locator('#health-puls')).toHaveCount(0);
	await expect(page.locator('#puls > summary')).not.toContainText('Schlüssel');
	await page.goto('/einheiten/bearbeiten?id=ps0');
	await startEditing(page);
	await expect(page.getByRole('heading', { name: 'Einheit bearbeiten' }).or(page.locator('h1')).first()).toBeVisible();
	await expect(page.getByRole('link', { name: 'Puls aus Apple Health holen' })).toHaveCount(0);
});
