import { test, expect, devices } from '@playwright/test';
import { mockApi, login, endTraining, goToStep, saveSession, startRoutine, startEditing, showTab, setShoulder, shoulderSlider } from '../helpers/mock-api.js';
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

const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Satzkachel antippen (L-E24) → Sheet „Satz n ändern“. */
async function openSet(page, ex, label) {
	await page.getByRole('button', { name: new RegExp(`^${esc(label)} · [^:]+: ändern, ${esc(ex)}$`) }).click();
	const sheet = page.getByRole('dialog', { name: `${label} ändern` });
	await expect(sheet).toBeVisible();
	return sheet;
}
async function changeSet(page, ex, label, { kg, reps } = {}) {
	const sheet = await openSet(page, ex, label);
	if (kg != null) await sheet.getByLabel(`Gewicht ${label} ändern`, { exact: true }).fill(kg);
	if (reps != null) await sheet.getByLabel(`Wiederholungen ${label} ändern`, { exact: true }).fill(reps);
	await sheet.getByRole('button', { name: 'Fertig' }).click();
	await expect(sheet).toHaveCount(0);
}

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

	// L-E24: Satz antippen öffnet „Satz ändern“ wie in der Einheit
	await changeSet(page, 'Beinpresse', 'Satz 2', { kg: '62,5' });
	const lz = await openSet(page, 'Latzug, enger neutraler Griff', 'Satz 1');
	await lz.getByRole('button', { name: 'Satz löschen' }).click();
	await page.locator('section', { has: page.getByRole('heading', { name: 'Beinpresse' }) }).getByRole('button', { name: 'Satz', exact: true }).click();
	const third = page.getByRole('dialog', { name: 'Satz 3 ändern' });
	await expect(third.getByLabel('Gewicht Satz 3 ändern', { exact: true })).toHaveValue('62,5');
	await third.getByLabel('Wiederholungen Satz 3 ändern', { exact: true }).fill('12');
	await third.getByRole('button', { name: 'Fertig' }).click();
	await page.getByLabel('Minuten Ausdauer-Teil 2').fill('30');
	// Schulterwert mit Skala in der Beschriftung und Info-Knopf wie im Abschluss
	await expect(shoulderSlider(page)).toHaveAttribute('aria-valuetext', 'Schulter 2');
	await setShoulder(page, 4);
	await expect(page.locator('.shoulder').getByRole('button', { name: 'Warum: Schulter' })).toHaveAttribute('aria-expanded', 'false');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();

	// L-V03: nach dem Speichern bleibt die Leseansicht offen
	await expect(page.getByTestId('session-view')).toBeVisible();
	await expect(page).toHaveURL(/bearbeiten\?id=s1/);
	await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
	await expect(page.getByTestId('session-view')).toContainText('4 von 10');
	expect(db.batches).toHaveLength(1);
	const ops = db.batches[0].map((r) => `${r.method} ${r.url.replace('/api/collections/', '')}`);
	expect(ops).toEqual(['PATCH sessions/records/s1', 'DELETE set_logs/records/l3', 'PATCH set_logs/records/l2', 'POST set_logs/records', 'PATCH cardio_logs/records/c2']);
	expect(db.batches[0][0].body).toEqual({ shoulder: 4, volume_kg: 60 * 15 + 62.5 * 14 + 62.5 * 12 });
	expect(db.batches[0][3].body).toEqual({ session: 's1', exercise: exId('bp'), set_no: 3, kg: 62.5, reps: 12, type: '', failure: false, rpe: 0 });
	expect(db.sessions[0].shoulder).toBe(4);
	expect(db.sessions[0].plan_trace).toEqual(TRACE); // Bearbeiten schickt nur Geändertes, die Spur bleibt
});

test('Ungültige Werte: „Satz ändern“ nennt Feld und Bereich, alte ungültige Sätze werden markiert und nicht gespeichert', async ({ page }) => {
	const p = preset();
	p.set_logs[1].reps = 250; // gespeicherter Altwert außerhalb des Bereichs
	const db = await mockApi(page, { preset: p });
	await openEdit(page);
	const sheet = await openSet(page, 'Beinpresse', 'Satz 1');
	await sheet.getByLabel('Wiederholungen Satz 1 ändern', { exact: true }).fill('abc');
	await sheet.getByLabel('Gewicht Satz 1 ändern', { exact: true }).fill('1200');
	await sheet.getByRole('button', { name: 'Fertig' }).click();
	// L-V19/L-E04: Fehler mit Feldname und Bereich, das Sheet bleibt offen, der Wert bleibt stehen
	await expect(sheet.getByText('Satzgewicht 0–1000\u00a0kg')).toBeVisible();
	await expect(sheet.getByText('Wdh 0–200')).toBeVisible();
	await expect(sheet.getByLabel('Gewicht Satz 1 ändern', { exact: true })).toHaveValue('1200');
	await sheet.getByLabel('Gewicht Satz 1 ändern', { exact: true }).fill('60');
	await sheet.getByLabel('Wiederholungen Satz 1 ändern', { exact: true }).fill('15');
	await sheet.getByRole('button', { name: 'Fertig' }).click();
	await expect(sheet).toHaveCount(0);
	await page.getByLabel('Notiz').fill('x');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByRole('alert').filter({ hasText: 'Bitte prüfen' })).toHaveText('Bitte prüfen: Beinpresse Satz 2.'); // nennt die Stelle (V16)
	await expect(page.locator('button.tile[data-invalid]')).toHaveCount(1);
	expect(db.batches).toHaveLength(0);
});

test('L-E24: Satz löschen und Ausdauer-Teil löschen mit Rückgängig', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await openEdit(page);
	const sheet = await openSet(page, 'Beinpresse', 'Satz 2');
	await sheet.getByRole('button', { name: 'Satz löschen' }).click();
	await expect(page.getByText('Satz 2 gelöscht')).toBeVisible();
	await expect(page.locator('section[data-ex="bp"] button.tile')).toHaveCount(1);
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.locator('section[data-ex="bp"] button.tile')).toHaveCount(2);
	await page.getByRole('button', { name: 'Ausdauer-Teil 2 löschen' }).click();
	await expect(page.getByText('Ausdauer-Teil gelöscht')).toBeVisible();
	await expect(page.getByLabel('Minuten Ausdauer-Teil 2')).toHaveCount(0);
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.getByLabel('Minuten Ausdauer-Teil 2')).toHaveValue('28');
	await expect(page.getByRole('button', { name: 'Keine Änderungen' })).toBeDisabled();
	expect(db.batches).toHaveLength(0);
});

test('L-E24: Übung einer gespeicherten Einheit tauschen – Sätze bleiben, nur die Übung wechselt', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByRole('button', { name: 'Tauschen: Latzug, enger neutraler Griff' }).click();
	const picker = page.getByRole('dialog', { name: 'Statt Latzug, enger neutraler Griff' });
	await picker.getByRole('searchbox').fill('Bankdrücken');
	await picker.getByRole('button', { name: /^Bankdrücken \(Langhantel\)/ }).first().click();
	await expect(page.getByText('Getauscht: Bankdrücken (Langhantel) statt Latzug, enger neutraler Griff')).toBeVisible();
	await expect(page.locator('section[data-ex="lz"]')).toHaveCount(0);
	// Bezug sichtbar (M-08): Langhantel heißt „mit Stange“, Kachel und Sheet zeigen ihn
	await expect(page.locator('section[data-ex="lh_bank"] .loadref')).toHaveText('Gewicht mit Stange');
	const sh = await openSet(page, 'Bankdrücken (Langhantel)', 'Satz 1');
	await expect(sh.getByText('Gewicht (kg mit Stange)')).toBeVisible();
	await sh.getByRole('button', { name: 'Fertig' }).click();
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
	expect(db.batches).toHaveLength(1);
	const upd = db.batches[0].find((r) => r.url.endsWith('set_logs/records/l3'));
	expect(upd.method).toBe('PATCH');
	expect(upd.body.exercise).toBe(exId('lh_bank'));
	expect(upd.body).toMatchObject({ set_no: 1, kg: 35, reps: 15 });
	expect(db.set_logs.find((x) => x.id === 'l3').exercise).toBe(upd.body.exercise);
});

test('L-E24: Tausch auf eine Übung, die schon in der Einheit steht, hängt die Sätze an; Rückgängig stellt alles zurück', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByRole('button', { name: 'Tauschen: Latzug, enger neutraler Griff' }).click();
	const picker = page.getByRole('dialog', { name: 'Statt Latzug, enger neutraler Griff' });
	await picker.getByRole('searchbox').fill('Beinpresse');
	await picker.getByRole('button', { name: /^Beinpresse/ }).first().click();
	await expect(page.locator('section[data-ex="bp"] button.tile')).toHaveCount(3);
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.locator('section[data-ex="bp"] button.tile')).toHaveCount(2);
	await expect(page.locator('section[data-ex="lz"] button.tile')).toHaveCount(1);
	await page.getByRole('button', { name: 'Tauschen: Latzug, enger neutraler Griff' }).click();
	await picker.getByRole('searchbox').fill('Beinpresse');
	await picker.getByRole('button', { name: /^Beinpresse/ }).first().click();
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByText('Änderungen gespeichert.')).toBeVisible();
	const upd = db.batches[0].find((r) => r.url.endsWith('set_logs/records/l3'));
	expect(upd.body).toMatchObject({ exercise: exId('bp'), set_no: 3, kg: 35, reps: 15 });
});

test('Löschen nur nach Sicherheitsfrage, Sätze werden mitgelöscht', async ({ page }) => {
	const db = await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByRole('button', { name: 'Einheit löschen' }).click();
	await page.getByRole('dialog', { name: 'Einheit löschen?' }).getByRole('button', { name: 'Abbrechen' }).click();
	expect(db.sessions).toHaveLength(2);
	await page.getByRole('main').getByRole('button', { name: 'Einheit löschen' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Einheit löschen' }).click();
	// L-W05: zurück zur Herkunft, sofort weg, 5 s „Rückgängig“; am Server erst danach gelöscht
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten$/);
	await expect(page.getByText('Einheit gelöscht.')).toBeVisible();
	await expect(page.locator('a[href*="id=s1"]')).toHaveCount(0);
	expect(db.sessions).toHaveLength(2);
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.locator('a[href*="id=s1"]')).toHaveCount(1);
	await page.waitForTimeout(5500);
	expect(db.sessions).toHaveLength(2);
	// noch einmal, ohne Rückgängig
	await page.locator('a[href*="id=s1"]').click();
	await page.getByRole('main').getByRole('button', { name: 'Einheit löschen' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Einheit löschen' }).click();
	await expect(page.locator('a[href*="id=s1"]')).toHaveCount(0);
	await expect.poll(() => db.sessions.map((s) => s.id), { timeout: 9000 }).toEqual(['s2']);
	expect(db.set_logs.map((s) => s.id)).toEqual(['l9']);
	// L-V26: auf diesem Gerät gelöscht = „wurde gelöscht“, sonst „gibt es nicht (mehr)“
	await page.goto('/einheiten/bearbeiten?id=s1');
	await expect(page.getByText('Diese Einheit wurde gelöscht.')).toBeVisible();
	await page.goto('/einheiten/bearbeiten?id=sx');
	await expect(page.getByText('Diese Einheit gibt es nicht (mehr).')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Zu deinen Einheiten' })).toBeVisible();
});

test('Ungespeicherte Änderungen: Nachfrage beim Verlassen', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByLabel('Notiz').fill('geändert');
	// Rückfrage als Sheet (R7, statt window.confirm): erst „Abbrechen“, dann „Verwerfen“
	const ask = page.getByRole('dialog', { name: 'Änderungen verwerfen?' });
	await page.getByRole('link', { name: 'Verlauf: zurück' }).click();
	await expect(ask).toBeVisible();
	await ask.getByRole('button', { name: 'Weiter bearbeiten' }).click();
	await expect(ask).toHaveCount(0);
	await expect(page).toHaveURL(/bearbeiten\?id=s1/);
	await expect(page.getByLabel('Notiz')).toHaveValue('geändert');
	await page.getByRole('link', { name: 'Verlauf: zurück' }).click();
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

test('Zurück-Geste bei offenem Sheet: erst schließt das Sheet, beim zweiten Mal genau eine Rückfrage', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByLabel('Notiz').fill('geändert');
	const set = await openSet(page, 'Beinpresse', 'Satz 1');
	// wie auf jeder Seite: „Zurück“ schließt nur das Sheet (1. 1. 2027)
	const ask = page.getByRole('dialog', { name: 'Änderungen verwerfen?' });
	await page.evaluate(() => history.back());
	await expect(set).toHaveCount(0);
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page).toHaveURL(/bearbeiten\?id=s1/);
	// keine gestapelten Sheets: Die Rückfrage steht allein
	await page.goBack();
	await expect(ask).toBeVisible();
	await expect(set).toHaveCount(0);
	await expect(page.getByRole('dialog')).toHaveCount(1);
	await expect(page).toHaveURL(/bearbeiten\?id=s1/);
	await ask.getByRole('button', { name: 'Weiter bearbeiten' }).click();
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
	await showTab(page, 'Beinpresse');
	await page.locator('.it').filter({ has: page.locator('h3', { hasText: 'Beinpresse' }) }).locator('.set[data-set$=":0"]').click();
	await endTraining(page);
	await saveSession(page);
	await expect(page.getByText('1 Einheit nicht hochgeladen')).toBeVisible();

	await page.goto('/verlauf?tab=einheiten');
	await expect(page.locator('.list').getByText('noch nicht hochgeladen')).toBeVisible();
	await page.locator('a[href*="pending="]').click();
	await expect(page.getByText('· noch nicht hochgeladen')).toBeVisible();
	await startEditing(page);
	await changeSet(page, 'Beinpresse', 'Satz 1', { reps: '13' });
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByTestId('session-view')).toBeVisible();
	const entry = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox'))[0]);
	expect(entry.sets).toEqual([{ key: 'bp', set_no: 1, kg: 60, reps: 13, type: '', failure: false, rpe: 0 }]);
	expect(entry.session.volume_kg).toBe(780);
	expect(db.sessions).toHaveLength(0);

	await page.getByRole('main').getByRole('button', { name: 'Einheit löschen' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Einheit löschen' }).click();
	await expect(page).toHaveURL(/\/verlauf\?tab=einheiten$/);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox')))).toEqual([]);
	await expect(page.getByText(/^Starte deine erste Einheit/)).toBeVisible(); // Leerzustand (E3)
});

test('Satzart und Reserve per Satz-Sheet: ein Batch mit genau diesen Updates, Volumen ohne Aufwärmsatz', async ({ page }) => {
	const p = preset();
	p.set_logs.push({ id: 'l4', session: 's1', exercise: exId('bp'), set_no: 3, kg: 60, reps: 12 });
	const db = await mockApi(page, { preset: p });
	await openEdit(page);
	const vol = page.locator('.vol');
	await expect(vol).toHaveText(/^Volumen: 2.985\skg$/); // 60 × (15 + 14 + 12) + 35 × 15; Kontrollzeile am Ende der Sätze (Einfach 3.3)
	const open = (label) => openSet(page, 'Beinpresse', label);
	const done = async (sheet) => {
		await sheet.getByRole('button', { name: 'Fertig' }).click();
		await expect(sheet).toBeHidden();
		await page.waitForFunction(() => !document.body.style.overflow);
	};

	let sheet = await open('Satz 2');
	await expect(sheet.getByRole('radio', { name: 'Arbeitssatz' })).toHaveAttribute('aria-checked', 'true');
	await sheet.getByRole('radio', { name: '1 in Reserve' }).click();
	await done(sheet);
	await expect(page.getByRole('button', { name: /^Satz 2 · [^:]+: ändern, Beinpresse$/ })).toContainText('1 in Reserve');

	sheet = await open('Satz 3');
	await sheet.getByRole('switch', { name: 'Bis zum Versagen' }).check();
	await expect(sheet.getByRole('radio', { name: '0 in Reserve' })).toHaveAttribute('aria-checked', 'false'); // Versagen statt RIR
	await done(sheet);
	await expect(page.getByRole('button', { name: /^Satz 3 · [^:]+: ändern, Beinpresse$/ })).toContainText('Versagen');

	sheet = await open('Satz 1');
	await sheet.getByRole('radio', { name: 'Aufwärmen' }).click();
	await expect(sheet.getByRole('switch', { name: 'Bis zum Versagen' })).toHaveCount(0);
	await expect(sheet.getByRole('radiogroup', { name: /Wiederholungen in Reserve/ })).toHaveCount(0);
	await done(sheet);
	// Beschriftung zählt nur Arbeitssätze
	const labels = page.locator('section.ex', { has: page.getByRole('heading', { name: 'Beinpresse' }) }).locator('button.tile > b');
	await expect(labels).toHaveText(['Aufw. 1', 'Satz 1', 'Satz 2']);
	await expect(vol).toHaveText(/^Volumen: 2.085\skg$/);

	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByTestId('session-view')).toBeVisible(); // L-V03: bleibt in der Leseansicht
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
	const sheet = await openSet(page, 'Beinpresse', 'Satz 2');
	await sheet.getByRole('radio', { name: 'Drop' }).click();
	await expect(sheet.getByRole('radiogroup', { name: /Wiederholungen in Reserve/ })).toHaveCount(0); // Drop: kein RIR
	await sheet.getByRole('switch', { name: 'Bis zum Versagen' }).check();
	await sheet.getByRole('button', { name: 'Fertig' }).click();
	await expect(page.getByRole('button', { name: /^Drop · [^:]+: ändern, Beinpresse$/ })).toContainText('Versagen');
	await expect(page.getByText('Ein Drop-Satz gehört hinter einen Arbeitssatz.')).toHaveCount(0); // Drop hinter dem Arbeitssatz: kein Hinweis
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByTestId('session-view')).toBeVisible(); // L-V03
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
	const sheet = await openSet(page, 'Beinpresse', 'Satz 1');
	await sheet.getByRole('radio', { name: 'Drop' }).click();
	await sheet.getByRole('button', { name: 'Fertig' }).click();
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
	await changeSet(page, 'Beinpresse', 'Satz 1', { reps: '13' });
	blocked = false;
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect.poll(() => db.set_logs.length).toBe(1);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByTestId('session-view')).toBeVisible(); // L-V03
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

test('Leseansicht (L-V02/L-V04): Satzliste mit Aufwärm- und Drop-Satz, Ausdauer in zwei Zeilen, Zeile öffnet das Bearbeiten an der Stelle', async ({ page }) => {
	const p = preset();
	p.set_logs.unshift({ id: 'l0', session: 's1', exercise: exId('bp'), set_no: 0, kg: 40, reps: 10, type: 'warmup' });
	p.set_logs.push({ id: 'l5', session: 's1', exercise: exId('bp'), set_no: 3, kg: 45, reps: 8, type: 'drop' });
	p.cardio_logs[1] = { ...p.cardio_logs[1], role: 'main', watts: 125, avg_hr: 119 };
	await mockApi(page, { preset: p });
	await login(page);
	await page.goto('/einheiten/bearbeiten?id=s1&von=start');
	const view = page.getByTestId('session-view');
	await expect(view).toBeVisible();
	// L-V03: Ziel als Text am Zurück-Knopf
	await expect(page.getByRole('link', { name: 'Start: zurück' })).toHaveAttribute('href', '/');
	const bp = page.getByRole('button', { name: 'Beinpresse: bearbeiten' });
	await expect(bp).toContainText('2 Sätze');
	await expect(bp.locator('.rvrow')).toHaveText(['Aufwärmen 40 kg × 10', '60 kg × 15', '60 kg × 14', '+ Drop 45 kg × 8']);
	await expect(page.getByRole('button', { name: 'Latzug, enger neutraler Griff: bearbeiten' })).toContainText('35 kg × 15');
	await expect(page.getByRole('button', { name: 'Rad · Ausdauer · 28 min: bearbeiten' })).toContainText('125 W · Ø Puls 119 /min');
	await expect(page.getByRole('button', { name: 'Aufwärmen · 10 min: bearbeiten' })).toContainText('Keine Werte eingetragen');
	await expect(page.getByText('Schulter').first()).toBeVisible();
	await expect(page.locator('.rvlist')).toContainText('2 von 10');
	// Zeile antippen: Bearbeiten an dieser Übung, Fokus im ersten Gewichtsfeld
	await page.getByRole('button', { name: 'Latzug, enger neutraler Griff: bearbeiten' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Einheit bearbeiten' })).toBeVisible();
	await expect(page.getByRole('button', { name: /^Satz 1 · [^:]+: ändern, Latzug, enger neutraler Griff$/ })).toBeFocused();
	// „Abbrechen“ ohne Änderungen: zurück zur Leseansicht
	await page.getByRole('button', { name: 'Abbrechen', exact: true }).click();
	await expect(view).toBeVisible();
	// mit Änderung: erst nachfragen
	await page.getByRole('button', { name: 'Beinpresse: bearbeiten' }).click();
	await page.getByLabel('Notiz').fill('anders');
	await page.getByRole('button', { name: 'Abbrechen', exact: true }).click();
	await page.getByRole('dialog', { name: 'Änderungen verwerfen?' }).getByRole('button', { name: 'Änderungen verwerfen' }).click();
	await expect(view).toBeVisible();
	await expect(page.locator('.rvnote')).toContainText('gut');
});

test('Entwurf (L-V05): Änderungen überstehen ein Neuladen, „Weiter bearbeiten“ bzw. „Änderungen verwerfen“ mit Rückgängig', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.getByLabel('Notiz').fill('Entwurf');
	await page.waitForTimeout(500);
	await page.evaluate(() => addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true));
	await page.reload();
	const box = page.locator('[data-draft]');
	await expect(box).toContainText(/^Nicht gespeicherte Änderungen von heute, \d\d:\d{2}/);
	await box.getByRole('button', { name: 'Änderungen verwerfen' }).click();
	await expect(box).toHaveCount(0);
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await page.getByRole('button', { name: 'Weiter bearbeiten' }).click();
	await expect(page.getByLabel('Notiz')).toHaveValue('Entwurf');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect(page.getByTestId('session-view')).toBeVisible();
	expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('tl-edit-draft:')))).toEqual([]);
});

test('Ohne Netz (L-V13/L-V05): Liste aus dem letzten Stand, Leseansicht aus dem Zwischenspeicher, Bearbeiten gesperrt', async ({ page, context }) => {
	let offline = false;
	await mockApi(page, { offline: () => offline, preset: preset() });
	await login(page);
	// Seite einmal mit Netz laden (ohne Service Worker im Test liegt sie sonst nicht vor)
	await page.goto('/einheiten/bearbeiten?id=s2');
	await expect(page.getByTestId('session-view')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Bearbeiten', exact: true }), 'Abstand zwischen Symbol und Text').toHaveCSS('column-gap', '8px');
	await page.getByRole('link', { name: 'Verlauf: zurück' }).click();
	await page.waitForTimeout(500);
	offline = true;
	await context.setOffline(true);
	// neuer Seitenaufbau ohne Netz (der Verlauf merkt sich seine Abrufe je Aufruf)
	await page.locator('nav').getByRole('link', { name: 'Start' }).click();
	await page.locator('nav').getByRole('link', { name: 'Verlauf' }).click();
	await page.getByRole('tab', { name: 'Einheiten' }).click();
	await expect(page.locator('[data-offline]')).toContainText(/^Stand vom /);
	await expect(page.locator('[data-offline]')).toContainText('Hochgeladene Einheiten ändern und löschen gehen nur mit Netz.');
	await page.locator('a[href*="id=s1"]').click();
	await expect(page.getByTestId('session-view')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Bearbeiten', exact: true })).toBeDisabled();
	await expect(page.getByText('Bearbeiten geht nur mit Netz.')).toBeVisible();
});

test('Bild am Namen öffnet die Übungsseite, die Bearbeitung bleibt ohne Änderung (Bedienfragen 5 A)', async ({ page }) => {
	await mockApi(page, { preset: preset() });
	await openEdit(page);
	await page.locator('section[data-ex="lz"]').getByRole('button', { name: 'Anleitung: Latzug, enger neutraler Griff' }).click();
	const guide = page.getByRole('dialog', { name: /^Latzug/ });
	await expect(guide.getByRole('tab', { name: 'Verlauf' }).or(guide.getByRole('radio', { name: 'Verlauf' }))).toBeVisible();
	await guide.getByRole('button', { name: 'Schließen' }).click();
	await expect(guide).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Keine Änderungen' })).toBeDisabled();
});
