// Freunde-Paket F1 (Testgrundlage, docs/konzepte/freunde.md 9): zweites Konto u2 (neu, mit Einwilligung A) im Mock,
// Server-Routen /api/about und /api/account/consent nachgebaut, Einladungen/Einwilligungen ohne Records-Zugriff.
// Für das Bestandskonto u1 ändert F1 nichts Sichtbares; seit F6 liest die App den Stand der Einwilligungen.
import { test, expect, devices } from '@playwright/test';
import { mockApi, login, loginOnly, presetFriend } from '../helpers/mock-api.js';

const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

test('Freund u2: Anmeldung führt ins Onboarding (E7), Gerät gehört u2, nichts still angelegt', async ({ page }) => {
	const db = await mockApi(page, { preset: presetFriend() });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/willkommen$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Willkommen' })).toBeVisible();
	expect(await page.evaluate(() => localStorage.getItem('tl-owner'))).toBe('u2');
	expect(db.templates.filter((t) => t.user)).toEqual([]);
	// Einwilligung A aus der Registrierung: „Deine Daten“ entfällt, der Ablauf beginnt mit „Über dich“
	await page.getByRole('button', { name: 'Los geht’s' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Über dich' })).toBeVisible();
	await expect.poll(() => db.user.onboarding?.state).toBe('started');
});

test('Mock wie Server: Protokoll nur über die Route, Einwilligung A nicht widerrufbar, about ohne Betreiber', async ({ page }) => {
	const db = await mockApi(page, { preset: presetFriend() });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/willkommen$/);
	const call = (path, method = 'GET', body) => page.evaluate(async ({ path, method, body }) => {
		const r = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
		return { status: r.status, json: await r.json().catch(() => null) };
	}, { path, method, body });

	for (const c of ['consent_log', 'invites', 'inviters']) expect((await call(`/api/collections/${c}/records`)).status).toBe(403);
	const about = await call('/api/about');
	expect(about.json).toMatchObject({ operator_ok: false, policy: 24, ip_header: true, host_backup_days: null });

	expect((await call('/api/account/consent')).json.a).toMatchObject({ given: true, text: 'a2', source: 'register' });
	expect((await call('/api/account/consent', 'POST', { kind: 'a', given: false, text: 'a2', policy: 24, source: 'settings' })).status).toBe(400);
	const b = await call('/api/account/consent', 'POST', { kind: 'b', given: true, text: 'b1', policy: 24, source: 'onboarding' });
	expect(b.json.b).toMatchObject({ given: true, text: 'b1' });
	await call('/api/account/consent', 'POST', { kind: 'b', given: true, text: 'b1', policy: 24, source: 'settings' });
	// Fassung 21 seit dem 24. 12. 2026 („Was gespeichert wird“ vollständig, Passkeys beim Zurücksetzen), 20 = Abgleich (zwei Klarstellungen), 19 = Pausengrund, 18 = Wochenplanung und Pause, 17 = Ø Puls bei Aktivitäten, 16 = Klarstellung „Wo“, 15 = verständlichere Texte (POLICY_VERSION in consent.js; 14 = laufende Einheit, 13 = Passkeys, 12 = Sicherung außerhalb, 11 = Melden, 10 = Monatsaufgabe, 9 = F8, 8 = ein Topf, 7 = EF-4,
	// 6 = EF-3, 5 = EF-2, 4 = EF-1, 3 = F-E4; 22 = Server-Mitteilungen der iPhone-App; 23 = Kraftziele; seit 1. 1. 2027 Fassung 24, Ø Puls aus Health und Kalender beim Planen): 0 und 25 ungültig, 23 veraltet
	for (const [policy, code] of [[0, 'consent_policy'], [25, 'consent_policy'], [23, 'consent_policy_outdated']]) {
		const r = await call('/api/account/consent', 'POST', { kind: 'b', given: false, text: 'b1', policy, source: 'settings' });
		expect(r.status).toBe(400);
		expect(r.json.data.policy.code).toBe(code);
	}
	expect(db.consent.map((e) => `${e.kind}:${e.given}`)).toEqual(['a:true', 'b:true']);
});

test('Bestandskonto u1 (schon gefragt): keine Einwilligungsfrage, nur der Stand wird gelesen (F6)', async ({ page }) => {
	const calls = [];
	page.on('request', (r) => { if (/\/api\/(about|account|invite)/.test(r.url())) calls.push(`${r.method()} ${new URL(r.url()).pathname}`); });
	const db = await mockApi(page);
	await login(page);
	await page.goto('/einstellungen');
	await expect(page.getByRole('heading', { level: 1, name: 'Einstellungen' })).toBeVisible();
	await expect(page).toHaveURL(/\/einstellungen$/);
	expect(calls.length).toBeGreaterThan(0);
	// gelesen werden nur der Stand der Einwilligung und seit F7 der Stand der Einladungen („Freunde“), geschrieben nichts
	expect(calls.every((c) => c === 'GET /api/account/consent' || c === 'GET /api/invite/list')).toBe(true);
	expect(db.consent).toEqual([]);
});
