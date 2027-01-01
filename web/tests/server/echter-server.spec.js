// Client gegen den echten Server: dieselben Seiten wie in tests/e2e, aber mit den Regeln, Hooks und Migrationen von PocketBase.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { startRoutine, goToStep, endTraining, saveSession, startEditing, openNoteMore } from '../helpers/mock-api.js';

const PASS = 'Server-Passwort-123';
let admin;
let n = 0;

/** Abfrage als Superuser (an den Regeln vorbei): was wirklich in der Datenbank steht. */
const rows = async (request, col, filter = '') => (await (await request.get(`/api/collections/${col}/records`, { params: { perPage: 200, filter }, headers: { Authorization: admin } })).json()).items;

test.beforeAll(async ({ request }) => {
	const res = await request.post('/api/collections/_superusers/auth-with-password', { data: { identity: 'server@example.com', password: PASS } });
	admin = (await res.json()).token;
});

/** Bestandskonto (vor dem Stichtag angelegt): keine Pflichtseiten vor der App. `created` setzt PocketBase selbst, also direkt in der Datei. */
async function account(request) {
	const email = `konto${++n}-${Date.now()}@example.com`;
	const policy = (await (await request.get('/api/about')).json()).policy;
	const res = await request.post('/api/collections/users/records', { headers: { Authorization: admin }, data: { email, password: PASS, passwordConfirm: PASS, onboarding: { v: 1, privacy: policy } } });
	expect(res.status()).toBe(200);
	const { id } = await res.json();
	const db = new DatabaseSync(`${readFileSync(new URL('./.data', import.meta.url), 'utf8').trim()}/data.db`);
	db.exec('PRAGMA busy_timeout = 5000');
	db.prepare("UPDATE users SET created = '2026-11-01 08:00:00.000Z' WHERE id = ?").run(id);
	db.close();
	return { id, email };
}

/** Anmelden; merkt jede Antwort der API ab 400 (`page.failed`), die der Mock vielleicht durchließe. */
async function enter(page, email) {
	page.failed = [];
	page.on('response', (r) => { if (r.status() >= 400 && r.url().includes('/api/')) page.failed.push(`${r.request().method()} ${new URL(r.url()).pathname} ${r.status()}`); });
	await page.goto('/');
	await page.fill('input[type=email]', email);
	await page.fill('input[type=password]', PASS);
	await page.click('button:text-is("Anmelden")');
	await page.getByTestId('other-routine').or(page.getByRole('button', { name: /^(Nochmal )?[Ss]tarten: / })).filter({ visible: true }).first().waitFor();
	await page.waitForLoadState('networkidle');
}

test('Einheit: starten, Sätze, speichern, bearbeiten (Batch), löschen', async ({ page, request }) => {
	const { id, email } = await account(request);
	await enter(page, email);
	await startRoutine(page);
	await goToStep(page, 'Beinpresse');
	await page.fill('[aria-label="Gewicht Beinpresse"]', '50');
	await page.locator('.set.next').first().click();
	await endTraining(page);
	await openNoteMore(page);
	await page.locator('.fin textarea').fill('Gegen den echten Server');
	await saveSession(page);
	await expect.poll(async () => (await rows(request, 'sessions', `user="${id}"`)).length).toBe(1);
	const [s] = await rows(request, 'sessions', `user="${id}"`);
	expect(s).toMatchObject({ kind: 'kraft', note: 'Gegen den echten Server' });
	await expect.poll(async () => (await rows(request, 'set_logs', `session="${s.id}"`)).map((x) => x.kg)).toEqual([50]);

	await page.goto(`/einheiten/bearbeiten?id=${s.id}`);
	await startEditing(page);
	await page.getByLabel('Notiz', { exact: true }).fill('Geändert');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect.poll(async () => (await rows(request, 'sessions', `user="${id}"`))[0].note).toBe('Geändert');

	await page.goto(`/einheiten/bearbeiten?id=${s.id}`);
	await page.getByRole('main').getByRole('button', { name: 'Einheit löschen' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Einheit löschen' }).click();
	await expect.poll(async () => (await rows(request, 'sessions', `user="${id}"`)).length, { timeout: 15_000 }).toBe(0);
	expect(await rows(request, 'set_logs', `session="${s.id}"`)).toEqual([]);
	expect(page.failed).toEqual([]);
});

test('Aktivität: am Server und auf einem zweiten Gerät', async ({ page, request, browser }) => {
	const { id, email } = await account(request);
	await enter(page, email);
	await page.getByRole('link', { name: 'Körper', exact: true }).click();
	await page.getByTestId('body-actions').getByRole('link', { name: 'Aktivität eintragen' }).click();
	await page.getByRole('radio', { name: 'Wandern' }).click();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect.poll(async () => (await rows(request, 'activities', `user="${id}"`)).length).toBe(1);
	const ctx = await browser.newContext({ locale: 'de-AT', timezoneId: 'Europe/Vienna', baseURL: 'http://127.0.0.1:8091', serviceWorkers: 'block' });
	const second = await ctx.newPage();
	await enter(second, email);
	await second.getByRole('link', { name: 'Körper', exact: true }).click();
	await expect(second.getByText(/Wandern/).first()).toBeVisible();
	expect([...page.failed, ...second.failed]).toEqual([]);
	await ctx.close();
});

test('Neues Konto ohne Einwilligung: die App zeigt „Deine Daten“, der Server nimmt nichts an', async ({ page, request }) => {
	const email = `neu-${Date.now()}@example.com`;
	const made = await (await request.post('/api/collections/users/records', { headers: { Authorization: admin }, data: { email, password: PASS, passwordConfirm: PASS } })).json();
	await page.goto('/');
	await page.fill('input[type=email]', email);
	await page.fill('input[type=password]', PASS);
	await page.click('button:text-is("Anmelden")');
	await expect(page.getByRole('heading', { level: 1, name: 'Deine Daten' })).toBeVisible();
	const auth = await (await request.post('/api/collections/users/auth-with-password', { data: { identity: email, password: PASS } })).json();
	const res = await request.post('/api/collections/activities/records', { headers: { Authorization: auth.token }, data: { user: made.id, client_id: 'x1', type: 'wandern', started: '2026-12-01 09:00:00.000Z', minutes: 30 } });
	expect(res.status()).toBe(403);
});

test('Lesen ohne Anmeldung gibt leere Listen, ein unbekanntes Feld im Filter 400 (so baut es auch der Mock nach)', async ({ request }) => {
	// je eine Zeile, damit eine leere Liste etwas heißt
	const { id } = await account(request);
	const add = async (col, data) => { const r = await request.post(`/api/collections/${col}/records`, { headers: { Authorization: admin }, data }); expect([col, r.status()]).toEqual([col, 200]); return r.json(); };
	const s = await add('sessions', { user: id, client_id: 'leer-1', kind: 'kraft', started: '2026-12-01 09:00:00.000Z', duration_min: 30 });
	const [ex] = await rows(request, 'exercises');
	await add('set_logs', { session: s.id, exercise: ex.id, set_no: 1, kg: 50, reps: 8 });
	await add('cardio_logs', { session: s.id, device: 'laufband', phase: 'ausdauer', minutes: 10 });
	for (const c of ['sessions', 'set_logs', 'cardio_logs', 'activities', 'templates', 'exercises', 'body_photos']) {
		const res = await request.get(`/api/collections/${c}/records`);
		expect([c, res.status(), (await res.json()).totalItems]).toEqual([c, 200, 0]);
	}
	expect((await request.get('/api/collections/sessions/records', { params: { filter: 'gibtesnicht="x"' }, headers: { Authorization: admin } })).status()).toBe(400);
});
