import { test, expect } from '@playwright/test';
import { mockApi, login, startRoutine, presetRoutines, discardTraining } from '../helpers/mock-api.js';

// Updates der Web-App (appUpdate.js): neue Version über /_app/version.json erkennen und neu laden, sobald es
// sicher ist. Die Prüfung ist auf einmal je Minute gedrosselt; die Uhr wird deshalb vorgestellt.

/** Neue Version simulieren: Solange `on`, meldet /_app/version.json einen anderen Stand. */
async function versionMock(page) {
	const m = { on: false, hits: 0 };
	await page.route('**/_app/version.json', (route) => {
		if (!m.on) return route.continue();
		m.hits++;
		return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: 'neuer-stand' }) });
	});
	return m;
}

/** Zählt Schreibzugriffe (alles außer GET) an /api/: offen und fertig (auch gescheitert). */
async function trackApiWrites(page) {
	const w = { open: 0, done: 0 };
	const isWrite = (req) => req.method() !== 'GET' && new URL(req.url()).pathname.startsWith('/api/');
	page.on('request', (req) => { if (isWrite(req)) w.open++; });
	const end = (req) => { if (isWrite(req)) { w.open--; w.done++; } };
	page.on('requestfinished', end);
	page.on('requestfailed', end);
	return w;
}

const mark = (page) => page.evaluate(() => { window.__alterStand = true; });
const marked = (page) => page.evaluate(() => window.__alterStand === true);

async function backToForeground(page) {
	await page.clock.fastForward('01:05');
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}

test('Neue Version: beim Zurückkehren in den Vordergrund lädt die Startseite neu', async ({ page }) => {
	await page.clock.install();
	await mockApi(page);
	const v = await versionMock(page);
	await login(page);
	await mark(page);
	v.on = true;
	await backToForeground(page);
	await expect.poll(() => v.hits).toBeGreaterThan(0);
	// Nach dem Neuladen meldet der Server wieder den geladenen Stand (sonst wäre es kein Update).
	await page.waitForEvent('load');
	v.on = false;
	await expect.poll(() => marked(page)).toBe(false);
	await expect(page.locator('.week[data-week]')).toBeVisible(); // Startseite steht wieder (unabhängig vom Wochentag)
});

test('In der laufenden Einheit wird nicht neu geladen, erst nach dem Verwerfen auf der Startseite', async ({ page }) => {
	await page.clock.install();
	await mockApi(page);
	const v = await versionMock(page);
	await login(page);
	await startRoutine(page);
	await expect(page).toHaveURL(/\/einheit$/);
	await page.getByRole('button', { name: 'Beenden', exact: true }).waitFor();
	await mark(page);
	v.on = true;
	await backToForeground(page);
	await expect.poll(() => v.hits).toBeGreaterThan(0); // geprüft …
	await page.waitForTimeout(500);
	expect(await marked(page)).toBe(true); // … aber nicht neu geladen
	await expect(page).toHaveURL(/\/einheit$/);

	// Nach dem Verwerfen ist die Startseite der nächste sichere Moment.
	const load = page.waitForEvent('load');
	await discardTraining(page);
	await expect(page).toHaveURL(/\/$/);
	await page.clock.fastForward(1500); // Sheet blendet aus
	await load;
	v.on = false;
	await expect.poll(() => marked(page)).toBe(false);
	expect(await page.evaluate(() => localStorage.getItem('tl-live'))).toBeNull();
});

// Lukas 19. 12. 2026: Mit laufender Einheit auf Start und wartendem Update lud „Einheit fortsetzen“ die Einheit-Seite
// aus dem alten Stand nach; war die Datei am Server schon ersetzt, blieb die App stehen. Jetzt wird der Link ein
// vollständiger Seitenaufruf mit dem neuen Stand, die Einheit bleibt.
test('Laufende Einheit auf Start, Update wartet: „Einheit fortsetzen“ lädt die Einheit im neuen Stand', async ({ page }) => {
	await page.clock.install();
	await mockApi(page);
	const v = await versionMock(page);
	await login(page);
	await startRoutine(page);
	await expect(page).toHaveURL(/\/einheit$/);
	const sid = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')).sid);
	await page.goto('/');
	const resume = page.getByRole('link', { name: /Einheit fortsetzen/ });
	await expect(resume).toBeVisible();
	await mark(page);
	v.on = true;
	await backToForeground(page);
	await expect.poll(() => v.hits).toBeGreaterThan(0);
	await page.waitForTimeout(500);
	expect(await marked(page)).toBe(true); // Start mit laufender Einheit lädt nicht von selbst neu
	v.on = false;
	const load = page.waitForEvent('load');
	await resume.click();
	await load;
	await expect(page).toHaveURL(/\/einheit$/);
	expect(await marked(page)).toBe(false);
	await page.getByRole('button', { name: 'Beenden', exact: true }).waitFor();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tl-live')).sid)).toBe(sid);
});

test('Offenes Sheet: kein Neuladen; der nächste Link wird ein vollständiger Seitenaufruf', async ({ page }) => {
	await page.clock.install();
	// Heute geplant, damit die Heute-Karte an jedem Wochentag da ist (ohne timezoneId: Zeitzone des Prozesses).
	const p = presetRoutines();
	p.user.notify = { ...(p.user.notify || {}), plan: [{ day: new Date().getDay(), time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }] };
	await mockApi(page, { preset: p });
	const v = await versionMock(page);
	await login(page);
	await page.locator('.today-card').getByRole('button', { name: /^Kürzer:/ }).click();
	const sheet = page.getByRole('dialog', { name: 'Wie viel Zeit hast du?' });
	await expect(sheet).toBeVisible();
	await mark(page);
	v.on = true;
	await backToForeground(page);
	await expect.poll(() => v.hits).toBeGreaterThan(0);
	await page.waitForTimeout(500);
	expect(await marked(page)).toBe(true);

	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	v.on = false;
	const load = page.waitForEvent('load');
	await page.locator('nav.tabbar').getByRole('link', { name: 'Verlauf' }).click();
	await load;
	await expect(page).toHaveURL(/\/verlauf\/?$/);
	expect(await marked(page)).toBe(false);
});

test('Gleiche Version: kein Neuladen', async ({ page }) => {
	await page.clock.install();
	await mockApi(page);
	let hits = 0;
	await page.route('**/_app/version.json', (route) => { hits++; return route.continue(); });
	await login(page);
	await mark(page);
	await backToForeground(page);
	await expect.poll(() => hits).toBeGreaterThan(0);
	await page.waitForTimeout(500);
	expect(await marked(page)).toBe(true);
});

test('Eingetippt, aber nicht gespeichert: kein Neuladen, auch ohne Fokus im Feld', async ({ page }) => {
	await page.clock.install();
	await mockApi(page);
	const v = await versionMock(page);
	await login(page);
	// Startseite: „Gewicht heute“
	const quick = page.getByLabel('Gewicht heute in kg');
	await quick.fill('81,4');
	await quick.blur();
	await mark(page);
	v.on = true;
	await backToForeground(page);
	await expect.poll(() => v.hits).toBeGreaterThan(0);
	await page.waitForTimeout(500);
	expect(await marked(page)).toBe(true);
	await expect(quick).toHaveValue('81,4');
	v.on = false;

	// Körper: Eintragen-Formular (Gewicht), Fokus weg, in den Vordergrund zurück
	await quick.fill('');
	await page.getByRole('link', { name: 'Körper' }).click();
	await expect(page).toHaveURL(/\/koerper\/?$/);
	const kg = page.getByLabel('Gewicht in kg');
	await kg.fill('81,4');
	await kg.blur();
	await mark(page);
	v.on = true;
	const hits = v.hits;
	await backToForeground(page);
	await expect.poll(() => v.hits).toBeGreaterThan(hits);
	await page.waitForTimeout(500);
	expect(await marked(page)).toBe(true);
	await expect(kg).toHaveValue('81,4');

	// Nach dem Speichern ist das Formular leer: Der nächste Moment im Vordergrund lädt neu.
	// Erst wenn beide Kontofelder am Server sind (body_log und, weil sich das Gewicht ändert, das Körperprofil),
	// sonst sperrt `saving` das Neuladen zu Recht. Nicht auf einen Zwischenstand der Zähler warten: body_log
	// fragt vor seinem PATCH erst den Serverstand ab (GET, kein Schreibzugriff); ist das Profil-PATCH vorher
	// fertig, wären kurz keine Schreibzugriffe offen, obwohl einer noch kommt. `dirty` fällt erst nach dem PATCH.
	const writes = await trackApiWrites(page);
	await page.getByRole('button', { name: /^Eintragen$/i }).click();
	// heute eingetragen: das Formular klappt zur Zeile „Heute … · Ändern · + Tag“ zu (V14 a), nichts bleibt ungespeichert
	await expect(kg).toHaveCount(0);
	await expect(page.locator('.todayrow')).toContainText('Heute 81,4 kg');
	const synced = () => page.evaluate(() => ['tl-body_log', 'tl-profile'].every((k) => {
		const st = JSON.parse(localStorage.getItem(k) || 'null');
		return !!st && !st.dirty;
	}));
	await expect.poll(synced).toBe(true);
	await expect.poll(() => writes.done).toBeGreaterThanOrEqual(2);
	await expect.poll(() => writes.open).toBe(0);
	await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))); // Antwort im Client verarbeitet
	const load = page.waitForEvent('load');
	// Lädt ggf. schon beim Vorstellen der Uhr neu (Wiederholung kurz nach einem aufgehaltenen Neuladen, SW-02)
	await backToForeground(page).catch((e) => { if (!/context was destroyed|navigation/i.test(String(e?.message))) throw e; });
	await load;
	v.on = false;
	await expect.poll(() => marked(page)).toBe(false);
});

test('Laufender Schreibzugriff am Server: der nächste Link bleibt eine SvelteKit-Navigation, nichts bricht ab', async ({ page }) => {
	await page.clock.install();
	const db = await mockApi(page, { preset: presetRoutines({ notify: { plan: [] } }) });
	const v = await versionMock(page);
	let release;
	const held = new Promise((r) => { release = r; });
	let holding = false;
	await page.route('**/api/collections/templates/records/own_gk', async (route) => {
		if (holding && route.request().method() === 'PATCH') await held;
		return route.fallback();
	});
	await login(page);
	await page.locator('nav.tabbar').getByRole('link', { name: 'Plan' }).click();
	await expect(page).toHaveURL(/\/plan\/?$/);
	// Ein offenes Sheet (Umbenennen einer Routine) hält das Neuladen auf; das Speichern am Server hängt danach
	// (schlechter Empfang). Seit dem Tag-Sheet (L-S04) wartet der Wochenplan im Sheet aufs Speichern, deshalb hier die Routine.
	await page.getByRole('button', { name: 'Mehr zu Ganzkörper · Kraft', exact: true }).click();
	await page.getByRole('dialog', { name: 'Ganzkörper · Kraft' }).getByRole('button', { name: 'Umbenennen' }).click();
	const mo = page.getByRole('dialog', { name: 'Umbenennen' });
	await expect(mo).toBeVisible();
	// Update erkannt, aber das Sheet ist offen: kein Neuladen.
	await mark(page);
	v.on = true;
	await backToForeground(page);
	await expect.poll(() => v.hits).toBeGreaterThan(0);

	holding = true;
	await mo.getByLabel('Name').fill('Kraft X');
	await mo.getByRole('button', { name: 'Speichern' }).click();
	await expect(mo).toBeHidden();
	await page.clock.fastForward('00:06'); // Rückgängig-Hinweis ist weg
	await expect(page.locator('[data-undo-toast]')).toHaveCount(0);
	await page.getByRole('link', { name: 'Start' }).click();
	await expect(page).toHaveURL(/\/$/);
	await page.clock.fastForward(1500);
	expect(await marked(page)).toBe(true); // kein vollständiger Seitenaufruf, der die Anfrage abbräche
	release();
	await expect.poll(() => db.templates.find((t) => t.id === 'own_gk')?.name).toBe('Kraft X');
	v.on = false;
});
