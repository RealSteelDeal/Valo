import { test, expect } from '@playwright/test';
import { mockApi, login, presetNewAccount, startEditing } from '../helpers/mock-api.js';
import { firstView } from '../helpers/firstview.js';

// Redesign R7 (Querschnitt): Fehlerseite, Hinweisleiste (offline, wieder online, Upload-Fehler, neue Version),
// Ladegerüst und Leerzustand. Bestätigungsdialoge prüfen edit, coach, aktivitaet und nachtragen an ihrer Stelle.

const NODES = '**/_app/immutable/nodes/**';
const noScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test('Fehlerseite 404: „Seite nicht gefunden“ mit Fokus auf dem Titel, eine Hauptaktion, keine Tab-Leiste', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.goto('/gibt-es-nicht');
	const h1 = page.getByRole('heading', { level: 1, name: 'Seite nicht gefunden' });
	await expect(h1).toBeVisible();
	await expect(h1).toBeFocused();
	await expect(page.locator('main[data-error="missing"] .code')).toHaveText('404');
	await expect(page.locator('nav.tabbar')).toHaveCount(0);
	const v = await firstView(page);
	expect(v.primaries.map((p) => p.text)).toEqual(['Zur Startseite']);
	await page.getByRole('link', { name: 'Zur Startseite' }).click();
	await expect(page.getByRole('heading', { name: 'Diese Woche' })).toBeVisible();
});

test('Fehlerseite ohne Netz: nicht geladene Seite → „Erneut versuchen“, mit Netz lädt sie von selbst', async ({ page, context }) => {
	let offline = false;
	await mockApi(page, { offline: () => offline });
	await page.route(NODES, (route) => (offline ? route.abort('internetdisconnected') : route.fallback()));
	await login(page);
	offline = true;
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await page.locator('nav.tabbar').getByRole('link', { name: 'Einstellungen' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Ohne Netz nicht verfügbar' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Erneut versuchen' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Zur Startseite' })).toBeVisible();
	await expect(page.getByText('Technische Details')).toHaveCount(0);
	// die Seite nennt „ohne Netz“ selbst: keine zweite Leiste „Offline“ mit anders gefärbtem Symbol (Korrektur B2, B46)
	await expect(page.getByTestId('offline-bar')).toHaveCount(0);
	// wieder online: lädt von selbst neu
	offline = false;
	await context.setOffline(false);
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect(page.getByRole('heading', { level: 1, name: 'Einstellungen' })).toBeVisible();
});

test('Fehlerseite bei unerwartetem Fehler: „Neu laden“, Start und technische Details zum Kopieren', async ({ page }) => {
	let broken = false;
	await mockApi(page);
	await page.route(NODES, (route) => (broken ? route.fulfill({ contentType: 'text/javascript', body: "throw new Error('Testfehler beim Laden');" }) : route.fallback()));
	await login(page);
	broken = true;
	await page.locator('nav.tabbar').getByRole('link', { name: 'Einstellungen' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Unerwarteter Fehler' })).toBeVisible();
	await expect(page.getByText(/laufende Einheit und Einträge, die aufs Hochladen warten, sind sicher/)).toBeVisible();
	const v = await firstView(page);
	expect(v.primaries.map((p) => p.text)).toEqual(['Neu laden']);
	await page.getByText('Technische Details').click();
	await expect(page.locator('main[data-error="error"] pre')).toContainText('Testfehler beim Laden');
	await expect(page.locator('main[data-error="error"] pre')).toContainText('bei /einstellungen');
	broken = false;
	await page.getByRole('button', { name: 'Neu laden' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Einstellungen' })).toBeVisible();
});

test('Hinweisleiste auf jeder Tab-Seite: offline über der Tab-Leiste, „Netz ist wieder da“ für 2 s', async ({ page, context }) => {
	await mockApi(page);
	await login(page);
	await page.locator('nav.tabbar').getByRole('link', { name: 'Plan' }).click();
	await expect(page.getByRole('heading', { level: 1, name: /Plan/ })).toBeVisible();
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	const bar = page.getByTestId('offline-bar');
	await expect(bar).toHaveText('Kein Netz');
	await expect(bar).toHaveAttribute('role', 'status');
	const b = await bar.boundingBox();
	const t = await page.locator('nav.tabbar').boundingBox();
	expect(b.y + b.height).toBeLessThanOrEqual(t.y);
	// „Kein Netz“ steht nur einmal auf dem Bildschirm (Hinweise der Seite nennen nur die Folge)
	await expect(page.getByText(/Kein Netz/)).toHaveCount(1);
	await context.setOffline(false);
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect(bar).toHaveCount(0);
	const back = page.getByTestId('banner-online');
	await expect(back).toHaveText('Netz ist wieder da');
	await expect(back).toHaveCount(0, { timeout: 4000 });
	// ohne Tab-Leiste (Formular) keine Leiste: dort steht „Nur mit Netz“ am Knopf
	await page.goto('/koerper/aktivitaet?neu');
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await expect(page.getByTestId('offline-bar')).toHaveCount(0);
	await context.setOffline(false);
});

test('Leiste „Hochladen“ (L-S20): fehlgeschlagen mit Grund und „Erneut versuchen“; danach „Hochgeladen“', async ({ page }) => {
	let fail = false;
	const db = await mockApi(page, { failWrites: () => fail });
	await login(page);
	// eine Einheit wartet mit Server-Fehler (Outbox-Eintrag wie aus der Einheit)
	fail = true;
	await page.goto('/einheiten/bearbeiten?neu');
	await page.getByLabel('Routine').selectOption({ label: 'Ohne Routine' });
	await page.getByRole('button', { name: 'Weiter' }).click();
	await page.getByRole('button', { name: /speichern/i }).click();
	await expect(page).toHaveURL(/\/verlauf/);
	const bar = page.getByTestId('upload-bar');
	await expect(bar).toContainText('1 Einheit wartet aufs Hochladen');
	// Grund deutsch nach Status (503), nie der Text vom Server
	await expect(bar).toContainText('Server gerade nicht erreichbar – in ein paar Minuten noch einmal versuchen.');
	await expect(bar).not.toContainText('Wartung');
	await expect(page.getByTestId('tab-waiting')).toHaveText('1');
	// erneuter Versuch scheitert: „Noch nicht geklappt, HH:MM“
	await bar.getByRole('button', { name: 'Erneut versuchen' }).click();
	await expect(bar).toContainText(/Noch nicht geklappt, \d\d:\d\d/);
	fail = false;
	await bar.getByRole('button', { name: 'Erneut versuchen' }).click();
	await expect(bar).toHaveCount(0);
	await expect(page.getByTestId('upload-done')).toHaveText('Hochgeladen');
	await expect(page.getByTestId('tab-waiting')).toHaveCount(0);
	expect(db.sessions.length).toBeGreaterThan(0);
});

test('Hinweisleiste: englische Meldung des SDK bei 400 erscheint deutsch', async ({ page }) => {
	await mockApi(page);
	await page.route('**/api/collections/sessions/records*', (route) => (route.request().method() === 'POST'
		? route.fulfill({ status: 400, json: { status: 400, message: 'Something went wrong while processing your request.', data: {} } })
		: route.fallback()));
	await login(page);
	await page.goto('/einheiten/bearbeiten?neu');
	await page.getByLabel('Routine').selectOption({ label: 'Ohne Routine' });
	await page.getByRole('button', { name: 'Weiter' }).click();
	await page.getByRole('button', { name: /speichern/i }).click();
	const bar = page.getByTestId('upload-bar');
	await expect(bar).toContainText('Der Server hat die Einheit nicht angenommen.');
	await expect(bar).not.toContainText('Something went wrong');

	// Prüfung 23. 12. 2026 (V-001): „neu speichern“ geht ohne Änderung, der Knopf heißt dann „Erneut hochladen“
	const id = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox'))[0].client_id);
	await page.goto(`/einheiten/bearbeiten?pending=${id}`);
	await startEditing(page);
	const again = page.getByRole('button', { name: 'Erneut hochladen' });
	await expect(again).toBeEnabled();
	await again.click();
	await expect(page.locator('.msg[role="alert"]')).toHaveText('Der Server hat die Einheit wieder nicht angenommen. Angaben prüfen und erneut hochladen, oder die Einheit löschen.');
	await expect(again).toBeEnabled();
	await page.unroute('**/api/collections/sessions/records*');
	await again.click();
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox') || '[]').length)).toBe(0);
});

test('Hinweisleiste: neue Version mit „Neu laden“; wartet auf ungespeicherte Eingaben', async ({ page }) => {
	await page.clock.install();
	await mockApi(page);
	let fresh = false;
	await page.route('**/_app/version.json', (route) => (fresh ? route.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: 'neuer-stand' }) }) : route.fallback()));
	await login(page);
	// eingetipptes Gewicht verhindert das automatische Neuladen; die Leiste bietet es an
	await page.getByLabel('Gewicht heute in kg').fill('80');
	await page.getByLabel('Gewicht heute in kg').blur();
	fresh = true;
	// Prüfung höchstens einmal je Minute (appUpdate.js): Uhr vorstellen, dann zurück in den Vordergrund
	await page.clock.fastForward('01:05');
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
	const bar = page.getByTestId('banner-update');
	await expect(bar).toContainText('Neue Version bereit');
	await page.evaluate(() => { window.__alterStand = true; });
	await bar.getByRole('button', { name: 'Neu laden' }).click();
	await expect(bar).toContainText('Erst die Eingabe speichern oder verwerfen.');
	expect(await page.evaluate(() => window.__alterStand)).toBe(true);
	await page.getByLabel('Gewicht heute in kg').fill('');
	await page.getByLabel('Gewicht heute in kg').blur();
	fresh = false;
	await bar.getByRole('button', { name: 'Neu laden' }).click();
	await expect.poll(() => page.evaluate(() => window.__alterStand === true)).toBe(false);
});

test('Ladegerüst statt „… geladen …“: erst nach 300 ms, beschriftet, danach der Inhalt', async ({ page }) => {
	await mockApi(page);
	await login(page);
	let release;
	const gate = new Promise((r) => (release = r));
	await page.route('**/api/collections/sessions/records**', async (route) => { await gate; await route.fallback(); });
	await page.goto('/verlauf?tab=einheiten');
	const skel = page.getByTestId('list-skeleton');
	await expect(skel).toHaveAttribute('aria-busy', 'true');
	await expect(skel).toContainText('Einheiten werden geladen …'); // nur für Screenreader
	// erst nach 300 ms sichtbar (kurze Ladezeiten blitzen nicht): Deckkraft 0, danach 1
	const opacity = () => skel.locator('.tl-skeleton').first().evaluate((el) => getComputedStyle(el).opacity);
	await expect.poll(opacity).toBe('1');
	release();
	await expect(skel).toHaveCount(0);
});

for (const width of [390, 360]) {
	for (const scheme of ['light', 'dark']) {
		test(`Leerzustand und Fehlerseite bei ${width} px (${scheme}) ohne waagrechtes Scrollen`, async ({ page }) => {
			await page.setViewportSize({ width, height: 800 });
			await page.emulateMedia({ colorScheme: scheme });
			await mockApi(page, { preset: presetNewAccount({ standard: true }) });
			await login(page);
			await page.goto('/verlauf?tab=einheiten');
			const empty = page.locator('[data-empty]');
			await expect(empty.getByRole('heading', { name: 'Noch keine Einheiten' })).toBeVisible();
			await expect(empty.locator('img.tl-empty-photo')).toBeVisible();
			const v = await firstView(page);
			// L-V24: ein Satz und Outline „Einheit starten“ (L-S08: öffnet das Start-Sheet auf Start)
			expect(v.primaries).toEqual([]);
			await expect(empty.getByRole('link', { name: 'Einheit starten' })).toHaveAttribute('href', '/?starten');
			expect(await noScroll(page)).toBe(true);
			await page.goto('/gibt-es-nicht');
			await expect(page.getByRole('heading', { level: 1, name: 'Seite nicht gefunden' })).toBeVisible();
			expect(await noScroll(page)).toBe(true);
		});
	}
}

// Korrektur A14: ohne Serverstand kein „Noch keine Einheiten“, und eine eben hochgeladene Einheit bleibt in der Liste.
test('Verlauf → Einheiten: offline kein Leerzustand; nach dem Upload bleibt die Einheit mit Server-Link', async ({ page }) => {
	let off = false;
	let blocked = true;
	const db = await mockApi(page, { offline: () => off, failWrites: () => blocked });
	await login(page);
	off = true;
	await page.evaluate(() => localStorage.removeItem('tl-stats'));
	await page.goto('/verlauf');
	await expect(page.getByText('Ohne Netz noch keine Daten geladen')).toBeVisible();
	await expect(page.locator('[data-empty]')).toHaveCount(0);
	await page.goto('/verlauf?tab=einheiten');
	await expect(page.getByText('Hier steht nur, was noch nicht hochgeladen ist.')).toBeVisible();
	await expect(page.locator('[data-empty]')).toHaveCount(0);
	await expect(page.getByText('Noch keine Einheiten')).toHaveCount(0);

	off = false;
	const started = new Date(Date.now() - 3600000).toISOString();
	await page.evaluate((started) => {
		localStorage.setItem('tl-outbox', JSON.stringify([{
			client_id: 'a14-1', tplKey: 'gk',
			session: { kind: 'kraft', phase: '', title: 'Krafttag A14', started, ended: started, duration_min: 47, volume_kg: 0, shoulder: 1, note: '', prep_done: [], sets_planned: 2 },
			sets: [], cardio: [], sessionId: null, doneSets: 0, doneCardio: 0, error: ''
		}]));
	}, started);
	await page.reload();
	const row = page.locator('.sessions .list a').filter({ hasText: 'Krafttag A14' });
	await expect(row).toHaveAttribute('href', '/einheiten/bearbeiten?pending=a14-1&von=verlauf');
	// Erst hochladen, wenn die Liste ihren (leeren) Stand schon hat
	await expect(page.locator('.sessions .list a')).toHaveCount(1);
	blocked = false;
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await expect.poll(() => db.sessions.length).toBe(1);
	await expect(row).toHaveAttribute('href', `/einheiten/bearbeiten?id=${db.sessions[0].id}&von=verlauf`);
	await expect(row).not.toContainText('noch nicht hochgeladen');
	await expect(page.locator('[data-empty]')).toHaveCount(0);
});

test('Zwischenbildschirm mit einem Ziel, das es nicht gibt, führt zur Startseite statt stehen zu bleiben', async ({ page }) => {
	await mockApi(page);
	await login(page);
	await page.goto('/einwilligung?ziel=%2Fgibtsnicht');
	await expect(page).toHaveURL(/:4173\/$/);
	await expect(page.locator('.week[data-week]')).toBeVisible();
});
