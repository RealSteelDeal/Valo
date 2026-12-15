import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, goToStep, saveSession, startRoutine, startEditing } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

const seed = loadSeed();
const exId = (key) => seed.exercises.find((e) => e.key === key).id;
const gk = seed.templates.find((t) => t.key === 'gk');

const TRACE = { v: 1, rv: '2026-11-20 10:00:00.000Z', skip: ['prep'] };
const preset = () => ({
	sessions: [
		{ id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-11-23T16:05:00.000Z', duration_min: 63, volume_kg: 2265, shoulder: 2, note: 'gut', client_id: 'c1', plan_trace: TRACE },
		{ id: 's2', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-10-30T16:00:00.000Z', duration_min: 60, volume_kg: 900, shoulder: 1, note: '', client_id: 'c2' }
	],
	set_logs: [
		{ id: 'l1', session: 's1', exercise: exId('bp'), set_no: 1, kg: 60, reps: 15 },
		{ id: 'l2', session: 's1', exercise: exId('bp'), set_no: 2, kg: 60, reps: 14 },
		{ id: 'l3', session: 's1', exercise: exId('lz'), set_no: 1, kg: 35, reps: 15 },
		{ id: 'l9', session: 's2', exercise: exId('bp'), set_no: 1, kg: 60, reps: 15 }
	],
	cardio_logs: [
		{ id: 'c1', session: 's1', phase: 'aufwaermen', device: '', minutes: 10 },
		{ id: 'c2', session: 's1', phase: 'ausdauer', device: 'rad', minutes: 28 }
	]
});

async function openEdit(page) {
	await login(page);
	await page.getByRole('link', { name: 'Alle Einheiten' }).click();
	await expect(page.getByRole('heading', { name: 'November 2026' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Oktober 2026' })).toBeVisible();
	await page.locator('a[href*="id=s1"]').click();
	await expect(page.getByTestId('session-view')).toBeVisible();
	await startEditing(page);
	await expect(page.getByRole('heading', { name: 'Einheit bearbeiten' })).toBeVisible();
}

test('Server-Einheit bearbeiten: eine Transaktion mit genau den Änderungen', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await openEdit(page);
	await expect(page.getByLabel('Datum und Startzeit')).toHaveValue('2026-11-23T17:05');
	await expect(page.getByRole('button', { name: 'Keine Änderungen' })).toBeDisabled();

	await page.getByLabel('Gewicht Beinpresse Satz 2').fill('62,5');
	await page.getByRole('button', { name: 'Satz 1 Latzug, enger neutraler Griff löschen' }).click();
	await page.locator('section', { has: page.getByRole('heading', { name: 'Beinpresse' }) }).getByRole('button', { name: 'Satz', exact: true }).click();
	await expect(page.getByLabel('Gewicht Beinpresse Satz 3')).toHaveValue('62,5');
	await page.getByLabel('Wiederholungen Beinpresse Satz 3').fill('12');
	await page.getByLabel('Minuten Eintrag 2').fill('30');
	// Schulterwert mit Skala in der Beschriftung und Info-Knopf wie im Abschluss
	await expect(page.locator('.shoulder [role=radio][aria-checked=true]')).toHaveText('2');
	await page.locator('.shoulder').getByRole('radio', { name: '4', exact: true }).click();
	await expect(page.locator('.shoulder').getByRole('button', { name: 'Warum: Schulter' })).toHaveAttribute('aria-expanded', 'false');
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();

	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten&gespeichert/);
	await expect(page.getByRole('status')).toHaveText('Änderungen gespeichert.');
	await expect(page.locator('.list li').first()).toContainText('Schulter 4'); // Liste unverändert ohne Skala
	expect(db.batches).toHaveLength(1);
	const ops = db.batches[0].map((r) => `${r.method} ${r.url.replace('/api/collections/', '')}`);
	expect(ops).toEqual(['PATCH sessions/records/s1', 'DELETE set_logs/records/l3', 'PATCH set_logs/records/l2', 'POST set_logs/records', 'PATCH cardio_logs/records/c2']);
	expect(db.batches[0][0].body).toEqual({ shoulder: 4, volume_kg: 60 * 15 + 62.5 * 14 + 62.5 * 12 });
	expect(db.batches[0][3].body).toEqual({ session: 's1', exercise: exId('bp'), set_no: 3, kg: 62.5, reps: 12, type: '', failure: false, rpe: 0 });
	expect(db.sessions[0].shoulder).toBe(4);
	expect(db.sessions[0].plan_trace).toEqual(TRACE); // Bearbeiten schickt nur Geändertes, die Spur bleibt
});

test('Ungültige Werte werden markiert und nicht gespeichert', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByLabel('Wiederholungen Beinpresse Satz 1').fill('abc');
	// Fehler erst nach Verlassen des Feldes (bzw. nach dem Speicherversuch), nicht schon beim Tippen
	await expect(page.getByLabel('Wiederholungen Beinpresse Satz 1')).toHaveAttribute('aria-invalid', 'false');
	await page.getByLabel('Wiederholungen Beinpresse Satz 1').press('Tab');
	await expect(page.getByLabel('Wiederholungen Beinpresse Satz 1')).toHaveAttribute('aria-invalid', 'true');
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();
	await expect(page.getByRole('alert').filter({ hasText: 'Bitte prüfen' })).toHaveText('Bitte prüfen: Beinpresse Satz 1.'); // nennt die Stelle (V16)
	expect(db.batches).toHaveLength(0);
});

test('Löschen nur nach Sicherheitsfrage, Sätze werden mitgelöscht', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByRole('button', { name: 'Einheit löschen' }).click();
	await page.getByRole('dialog', { name: 'Einheit löschen?' }).getByRole('button', { name: 'Abbrechen' }).click();
	expect(db.sessions).toHaveLength(2);
	await page.getByRole('main').getByRole('button', { name: 'Einheit löschen' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Einheit löschen' }).click();
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten&geloescht/);
	await expect(page.getByRole('status')).toHaveText('Einheit gelöscht.');
	expect(db.sessions.map((s) => s.id)).toEqual(['s2']);
	expect(db.set_logs.map((s) => s.id)).toEqual(['l9']);
	await expect(page.locator('a[href*="id=s1"]')).toHaveCount(0);
});

test('Ungespeicherte Änderungen: Nachfrage beim Verlassen', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByLabel('Notiz').fill('geändert');
	// Rückfrage als Sheet (R7, statt window.confirm): erst „Abbrechen“, dann „Verwerfen“
	const ask = page.getByRole('dialog', { name: 'Änderungen verwerfen?' });
	await page.getByRole('link', { name: 'Zurück zur Liste' }).click();
	await expect(ask).toBeVisible();
	await ask.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(ask).toHaveCount(0);
	await expect(page).toHaveURL(/bearbeiten\?id=s1/);
	await expect(page.getByLabel('Notiz')).toHaveValue('geändert');
	await page.getByRole('link', { name: 'Zurück zur Liste' }).click();
	await ask.getByRole('button', { name: 'Verwerfen' }).click();
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten$/);
	// Zurück-Geste (popstate): ebenso gefragt, „Verwerfen“ geht den Schritt zurück
	await page.locator('a[href*="id=s1"]').first().click();
	await expect(page).toHaveURL(/bearbeiten\?id=s1/);
	await startEditing(page);
	await page.getByLabel('Notiz').fill('noch einmal');
	await page.goBack();
	await expect(ask).toBeVisible();
	await expect(page).toHaveURL(/bearbeiten\?id=s1/);
	await ask.getByRole('button', { name: 'Verwerfen' }).click();
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten$/);
});

test('Zurück-Geste bei offenem Sheet: erst schließt das Sheet, dann genau eine Rückfrage', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByLabel('Notiz').fill('geändert');
	await page.getByRole('button', { name: 'Satz 1 Beinpresse: Art und Reserve' }).click();
	const set = page.getByRole('dialog', { name: 'Satz 1 · Beinpresse' });
	await expect(set).toBeVisible();
	// keine gestapelten Sheets: das Satz-Sheet schließt, die Rückfrage folgt allein
	await page.goBack();
	const ask = page.getByRole('dialog', { name: 'Änderungen verwerfen?' });
	await expect(ask).toBeVisible();
	await expect(set).toHaveCount(0);
	await expect(page.getByRole('dialog')).toHaveCount(1);
	await expect(page).toHaveURL(/bearbeiten\?id=s1/);
	await ask.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByLabel('Notiz')).toHaveValue('geändert');
	// danach wieder gefragt
	await page.goBack();
	await expect(ask).toBeVisible();
	await ask.getByRole('button', { name: 'Verwerfen' }).click();
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten$/);
});

test('Noch nicht hochgeladene Einheit: lokal bearbeiten und löschen', async ({ page }) => {
	let failWrites = true;
	const db = await mockApi(page, { failWrites: () => failWrites });
	await login(page);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '60');
	await page.locator('.it').filter({ has: page.locator('h3', { hasText: 'Beinpresse' }) }).locator('.set[data-set$=":0"]').click();
	await endTraining(page);
	await saveSession(page);
	await expect(page.getByText('1 Einheit wartet aufs Hochladen')).toBeVisible();

	await page.goto('/verlauf?tab=einheiten');
	await expect(page.locator('.list').getByText('noch nicht hochgeladen')).toBeVisible();
	await page.locator('a[href*="pending="]').click();
	await expect(page.getByText('· noch nicht hochgeladen')).toBeVisible();
	await startEditing(page);
	await page.getByLabel('Wiederholungen Beinpresse Satz 1').fill('13');
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();
	await expect(page).toHaveURL(/gespeichert/);
	const entry = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox'))[0]);
	expect(entry.sets).toEqual([{ key: 'bp', set_no: 1, kg: 60, reps: 13, type: '', failure: false, rpe: 0 }]);
	expect(entry.session.volume_kg).toBe(780);
	expect(db.sessions).toHaveLength(0);

	await page.locator('a[href*="pending="]').click();
	await page.getByRole('main').getByRole('button', { name: 'Einheit löschen' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Einheit löschen' }).click();
	await expect(page).toHaveURL(/geloescht/);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox')))).toEqual([]);
	await expect(page.getByText(/^Starte deine erste Einheit/)).toBeVisible(); // Leerzustand (E3)
});

test('Satzart und Reserve per Satz-Sheet: ein Batch mit genau diesen Updates, Volumen ohne Aufwärmsatz', async ({ page }) => {
	const p = preset();
	p.set_logs.push({ id: 'l4', session: 's1', exercise: exId('bp'), set_no: 3, kg: 60, reps: 12 });
	const db = await mockApi(page, { preset: p });
	await openEdit(page);
	const vol = page.locator('.vol');
	await expect(vol).toHaveText(/^Volumen: 2.985 kg$/); // 60 × (15 + 14 + 12) + 35 × 15; Kontrollzeile am Ende der Sätze (Einfach 3.3)
	const openSet = async (label, title) => {
		await page.getByRole('button', { name: `${label} Beinpresse: Art und Reserve` }).click();
		const sheet = page.getByRole('dialog', { name: title });
		await expect(sheet).toBeVisible();
		return sheet;
	};
	const done = async (sheet) => {
		await sheet.getByRole('button', { name: 'Fertig' }).click();
		await expect(sheet).toBeHidden();
		await page.waitForFunction(() => !document.body.style.overflow);
	};

	let sheet = await openSet('Satz 2', 'Satz 2 · Beinpresse');
	await expect(sheet.getByRole('radio', { name: 'Arbeitssatz' })).toHaveAttribute('aria-checked', 'true');
	await sheet.getByRole('radio', { name: '1 in Reserve' }).click();
	await done(sheet);
	await expect(page.getByRole('button', { name: 'Satz 2 Beinpresse: Art und Reserve' })).toContainText('1 in Reserve');

	sheet = await openSet('Satz 3', 'Satz 3 · Beinpresse');
	await sheet.getByRole('switch', { name: 'Bis Muskelversagen' }).check();
	await expect(sheet.getByRole('radio', { name: '0 in Reserve' })).toHaveAttribute('aria-checked', 'false'); // Versagen statt RIR
	await done(sheet);
	await expect(page.getByRole('button', { name: 'Satz 3 Beinpresse: Art und Reserve' })).toContainText('Versagen');

	sheet = await openSet('Satz 1', 'Satz 1 · Beinpresse');
	await sheet.getByRole('radio', { name: 'Aufwärmen' }).click();
	await expect(sheet.getByRole('switch', { name: 'Bis Muskelversagen' })).toHaveCount(0);
	await expect(sheet.getByRole('radiogroup', { name: /Wiederholungen in Reserve/ })).toHaveCount(0);
	await done(sheet);
	// Beschriftung zählt nur Arbeitssätze
	const labels = page.locator('section.ex', { has: page.getByRole('heading', { name: 'Beinpresse' }) }).locator('button.no > span');
	await expect(labels).toHaveText(['Aufw. 1', 'Satz 1', 'Satz 2']);
	await expect(vol).toHaveText(/^Volumen: 2.085 kg$/);

	await page.getByRole('button', { name: 'Änderungen speichern' }).click();
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten&gespeichert/);
	expect(db.batches).toHaveLength(1);
	expect(db.batches[0].map((r) => `${r.method} ${r.url.replace('/api/collections/', '')}`)).toEqual(['PATCH sessions/records/s1', 'PATCH set_logs/records/l1', 'PATCH set_logs/records/l2', 'PATCH set_logs/records/l4']);
	expect(db.batches[0][0].body).toEqual({ volume_kg: 2085 });
	expect(db.batches[0].slice(1).map((r) => r.body)).toEqual([
		{ set_no: 1, kg: 60, reps: 15, type: 'warmup', failure: false, rpe: 0 },
		{ set_no: 2, kg: 60, reps: 14, type: '', failure: false, rpe: 9 },
		{ set_no: 3, kg: 60, reps: 12, type: '', failure: true, rpe: 10 }
	]);
});

test('Noch nicht hochgeladene Einheit: Satzart aus dem Satz-Sheet landet im Outbox-Eintrag', async ({ page }) => {
	await mockApi(page, { failWrites: () => true });
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-outbox', JSON.stringify([{
		client_id: 'p1', tplKey: 'gk', doneSets: 0, doneCardio: 0, sessionId: null,
		session: { kind: 'kraft', started: new Date(Date.now() - 2 * 3600e3).toISOString(), duration_min: 60, phase: '', shoulder: 0, rpe: 0, note: '' },
		sets: [{ key: 'bp', set_no: 1, kg: 60, reps: 12 }, { key: 'bp', set_no: 2, kg: 45, reps: 10 }],
		cardio: []
	}])));
	await page.goto('/einheiten/bearbeiten?pending=p1');
	await startEditing(page);
	await expect(page.getByText('· noch nicht hochgeladen')).toBeVisible();
	await page.getByRole('button', { name: 'Satz 2 Beinpresse: Art und Reserve' }).click();
	const sheet = page.getByRole('dialog', { name: 'Satz 2 · Beinpresse' });
	await sheet.getByRole('radio', { name: 'Drop' }).click();
	await expect(sheet.getByRole('radiogroup', { name: /Wiederholungen in Reserve/ })).toHaveCount(0); // Drop: kein RIR
	await sheet.getByRole('switch', { name: 'Bis Muskelversagen' }).check();
	await sheet.getByRole('button', { name: 'Fertig' }).click();
	await expect(page.getByRole('button', { name: 'Drop 1 Beinpresse: Art und Reserve' })).toContainText('Versagen');
	await expect(page.getByText('Ein Drop-Satz gehört hinter einen Arbeitssatz.')).toHaveCount(0); // Drop hinter dem Arbeitssatz: kein Hinweis
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();
	await expect(page).toHaveURL(/gespeichert/);
	const entry = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox'))[0]);
	expect(entry.sets).toEqual([
		{ key: 'bp', set_no: 1, kg: 60, reps: 12, type: '', failure: false, rpe: 0 },
		{ key: 'bp', set_no: 2, kg: 45, reps: 10, type: 'drop', failure: true, rpe: 0 }
	]);
	expect(entry.session.volume_kg).toBe(60 * 12 + 45 * 10);
});

test('Hinweis, wenn ein Drop-Satz als erste Zeile steht', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByRole('button', { name: 'Satz 1 Beinpresse: Art und Reserve' }).click();
	await page.getByRole('dialog', { name: 'Satz 1 · Beinpresse' }).getByRole('radio', { name: 'Drop' }).click();
	await page.getByRole('dialog', { name: 'Satz 1 · Beinpresse' }).getByRole('button', { name: 'Fertig' }).click();
	await expect(page.getByText('Ein Drop-Satz gehört hinter einen Arbeitssatz.')).toBeVisible();
});

for (const width of [390, 360]) {
	test(`Bearbeiten: kein horizontaler Scroll und Touch-Ziele ≥ 44 px bei ${width} px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await mockApi(page, { preset: preset() });
		await openEdit(page);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		const small = await page.evaluate(() =>
			[...document.querySelectorAll('main button, main select, main input:not([type=range]), main a, main textarea')]
				.filter((el) => el.offsetParent)
				.map((el) => { const r = el.getBoundingClientRect(); return { l: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; })
				.filter((r) => r.w < 44 || r.h < 44)
		);
		expect(small).toEqual([]);
		await page.goto('/verlauf?tab=einheiten');
		await page.locator('.list a').first().waitFor();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
	});
}

// Korrektur A13: Während die Seite offen ist, lädt die Outbox die Einheit hoch; Speichern ändert dann die Server-Einheit.
test('Wartende Einheit, die während des Bearbeitens hochgeladen wird: Speichern landet am Server', async ({ page }) => {
	let blocked = true;
	const db = await mockApi(page, { failWrites: () => blocked });
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-outbox', JSON.stringify([{
		client_id: 'p13', tplKey: 'gk', doneSets: 0, doneCardio: 0, sessionId: null,
		session: { kind: 'kraft', started: new Date(Date.now() - 2 * 3600e3).toISOString(), duration_min: 60, phase: '', shoulder: 0, rpe: 0, note: '' },
		sets: [{ key: 'bp', set_no: 1, kg: 60, reps: 12 }],
		cardio: []
	}])));
	await page.goto('/einheiten/bearbeiten?pending=p13');
	await startEditing(page);
	await expect(page.getByText('· noch nicht hochgeladen')).toBeVisible();
	await page.getByLabel('Wiederholungen Beinpresse Satz 1').fill('13');
	blocked = false;
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect.poll(() => db.set_logs.length).toBe(1);
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();
	await expect(page).toHaveURL(/gespeichert/);
	expect(db.sessions).toHaveLength(1);
	expect(db.set_logs.map((l) => l.reps)).toEqual([13]);
	await expect(page.getByText(/missing/)).toHaveCount(0);
});

test('Alte Einheit öffnet als Leseansicht, erst „Bearbeiten“ zeigt das Formular (G-W15)', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=s1');
	const view = page.getByTestId('session-view');
	await expect(page.getByRole('heading', { level: 1, name: 'Einheit', exact: true })).toBeVisible();
	await expect(view).toContainText('Mo., 23.11.');
	await expect(view).toContainText('17:05');
	await expect(view).toContainText('63 min');
	await expect(view).toContainText('gut');
	await expect(page.locator('.rvex', { hasText: 'Beinpresse' })).toContainText(/60\skg/);
	// nichts zum Ändern sichtbar, eine Hauptaktion
	await expect(page.locator('main input, main textarea, main select')).toHaveCount(0);
	await expect(page.locator('main .primary')).toHaveText('Bearbeiten');
	await startEditing(page);
	await expect(page.getByLabel('Datum und Startzeit')).toHaveValue('2026-11-23T17:05');
	await expect(page.getByRole('heading', { level: 1, name: 'Einheit bearbeiten' })).toBeFocused();
	await expect(page.locator('.tl-page-sub')).toContainText(/Mo\., 23\.11\.(2026)?, 17:05/);
	expect(db.sessions.find((s) => s.id === 's1').duration_min).toBe(63);
});
