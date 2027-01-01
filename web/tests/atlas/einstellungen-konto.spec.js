// Landkarte der App, Bereich „einstellungen-konto“: Einstellungen (Liste und alle Seiten), Trainingsprofil, Verschlüsselung,
// Bildnachweise, Über die App, Datenschutz, Einwilligung, Willkommen, Registrieren, Anmelden, Konto-Sheets und globale
// Elemente (TabBar, AppBanner, UndoToast, Celebrate, Desktop). Nur Bilder, keine Prüfungen über das Erreichen hinaus.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { shot, still } from './shot.js';
import { mockApi, login, loginOnly, presetRoutines, presetNewAccount, presetDashboard, presetAskPrivacy, presetSessions, presetFriend, startRoutine, endTraining } from '../helpers/mock-api.js';
import { loadSeed } from '../helpers/seed.js';
import { vaultPreset, vaultLogin } from './states.js';

const B = 'einstellungen-konto';
test.use({ actionTimeout: 10000, navigationTimeout: 20000 });
test.setTimeout(240000);
const NOW = new Date('2026-12-14T16:55:00+01:00'); // Montag
const VEC = JSON.parse(readFileSync(new URL('../fixtures/vault-vectors.json', import.meta.url), 'utf8'));
const VAULT = readFileSync(new URL('../../src/lib/vault.js', import.meta.url), 'utf8');
const blobOf = (field) => VEC.fields.find((f) => f.field === field).blob;
const POLICY_VERSION = Number(readFileSync(new URL('../../src/lib/consent.js', import.meta.url), 'utf8').match(/POLICY_VERSION = (\d+)/)[1]);
const PASS = 'Blaue Scheibe am Abend 17';

const S = (page, ti, id, titel, art, route, quelle, ausloeser = '', full = false) => shot(page, ti, { bereich: B, id, titel, art, route, quelle, ausloeser, full });
const clock = (page) => page.clock.install({ time: NOW });
const dialog = (page) => page.getByRole('dialog').last();
const top = async (page) => { await page.evaluate(() => scrollTo(0, 0)); await still(page); };
const toView = async (loc) => { await loc.evaluate((e) => e.scrollIntoView({ block: 'start' })); await loc.page().evaluate(() => scrollBy(0, -64)); };

async function settings(page, preset = presetRoutines(), opts = {}) {
	await clock(page);
	const db = await mockApi(page, { preset, ...opts });
	await login(page);
	return db;
}
/** Seiten der Einstellungen (settingsRoutes.js): Kennung des Bilds, Titel, Pfad, Abschnitt auf der Seite. */
const PAGES = [
	['koerperprofil', 'Körper und Puls', 'koerper'],
	['scheiben', 'Scheiben und Gewichte', 'scheiben'],
	['studio', 'Im Studio', 'studio'],
	['puls', 'Puls aus Apple Health', 'puls'],
	['mitteilungen', 'Mitteilungen', 'mitteilungen'],
	['darstellung', 'Darstellung', 'darstellung'],
	['farben', 'Farben', 'darstellung/farben'],
	['tipps', 'Tipps und Erfolge', 'tipps'],
	['konto', 'Konto und Sicherheit', 'konto'],
	['daten', 'Daten und Datenschutz', 'daten']
];
const pathOf = (p) => `/einstellungen/${p}`;
const srcOf = (p) => `src/routes/einstellungen/${p}/+page.svelte`;
/** Seite der Einstellungen öffnen; mit `at` steht dieser Teil oben im Bild. */
async function openSet(page, p, at = '') {
	await page.goto(pathOf(p));
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await page.waitForTimeout(300);
	if (at) await toView(page.locator(at).first());
	return page.locator('main');
}
// Navigation innerhalb der App wie über einen Link (SvelteKit fängt den Klick ab, beforeNavigate fragt nach)
/** Hält die Uhr an, damit ein Hinweis mit Frist (UndoToast, Leiste „Hochgeladen“) im Bild bleibt; danach `page.clock.resume()`. */
async function hold(page) {
	const t = await page.evaluate(() => Date.now());
	await page.clock.pauseAt(t + 500);
}
const navLink = (page, href) => page.evaluate((h) => { const a = document.createElement('a'); a.href = h; document.body.append(a); a.click(); a.remove(); }, href);
const nested = (acc, text) => acc.locator('details > summary', { hasText: text }).first();

// ——— Anmelden, Registrieren, Einwilligung, Willkommen ———

test('Anmelden: Seite, Fehler, Passwort vergessen', async ({ page }, ti) => {
	await clock(page);
	const db = await mockApi(page);
	db.about = { ...db.about, operator: { ...db.about.operator, contact: 'kontakt@example.org' } };
	await page.goto('/');
	await page.locator('input[type=email]').waitFor();
	await S(page, ti, 'anmelden', 'Anmelden', 'Seite', '/', 'src/routes/+page.svelte', 'App öffnen ohne Anmeldung');
	await page.fill('input[type=email]', 'test@example.at');
	await page.fill('input[type=password]', 'falsch');
	await page.click('button:text-is("Anmelden")');
	await page.locator('main [role=alert], main .err, main .perr').first().waitFor({ timeout: 5000 }).catch(() => {});
	await S(page, ti, 'anmelden-fehler', 'Anmelden: falsches Passwort', 'Zustand', '/', 'src/routes/+page.svelte', 'Anmelden › falsches Passwort');
	await page.getByRole('button', { name: 'Passwort vergessen?' }).click();
	const fs = page.getByRole('dialog', { name: 'Passwort vergessen?' });
	await expect(fs).toBeVisible();
	await S(page, ti, 'passwort-vergessen', 'Passwort vergessen?', 'Sheet', '/', 'src/lib/ForgotSheet.svelte', 'Anmelden › Passwort vergessen?');
	await fs.locator('[data-no-mail]').click();
	await expect(fs.locator('[data-operator-contact]')).toBeVisible();
	await S(page, ti, 'passwort-vergessen-betreiber', 'Passwort vergessen?: kein Zugriff auf die E-Mail', 'Sheet', '/', 'src/lib/ForgotSheet.svelte', 'Anmelden › Passwort vergessen? › Kein Zugriff auf diese E-Mail?');
	await fs.getByRole('button', { name: 'Code schicken' }).click();
	const ns = page.getByRole('dialog', { name: 'Neues Passwort' });
	await expect(ns.locator('[data-sent]')).toBeVisible();
	await S(page, ti, 'passwort-vergessen-code', 'Neues Passwort: Code aus der Mail', 'Sheet', '/', 'src/lib/ForgotSheet.svelte', 'Passwort vergessen? › Code schicken');
	await ns.getByRole('button', { name: 'Passwort setzen' }).click();
	await S(page, ti, 'passwort-vergessen-fehler', 'Neues Passwort: Felder leer', 'Zustand', '/', 'src/lib/ForgotSheet.svelte', 'Neues Passwort › Passwort setzen (leer)');
});

test('Anmelden ohne Netz', async ({ page, context }, ti) => {
	await clock(page);
	await mockApi(page);
	await page.goto('/');
	await page.locator('input[type=email]').waitFor();
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await S(page, ti, 'anmelden-offline', 'Anmelden ohne Netz', 'Zustand', '/', 'src/routes/+page.svelte', 'App öffnen ohne Netz');
	await context.setOffline(false);
});

async function regDb(page, operator = true) {
	await clock(page);
	const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString();
	const db = await mockApi(page, { preset: { regCodes: [{ code: '7KQ4M2XD', inviter: 'Lena', expires: inDays(10) }] } });
	db.about = { ...db.about, operator_ok: operator };
	return db;
}

test('Registrieren: Code, Formular, Fehler', async ({ page }, ti) => {
	await regDb(page);
	await page.goto('/');
	await page.locator('[data-register]').click();
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await S(page, ti, 'registrieren-code', 'Konto anlegen: Einladungscode', 'Seite', '/registrieren', 'src/routes/registrieren/+page.svelte', 'Anmelden › Mit Einladungscode registrieren');
	await page.goto('/datenschutz');
	await page.goto('/registrieren#code=7kq4-m2xd');
	await expect(page.locator('main.reg')).toHaveAttribute('data-step', 'form');
	await S(page, ti, 'registrieren-formular', 'Konto anlegen: Formular', 'Seite', '/registrieren', 'src/routes/registrieren/+page.svelte', 'Einladungslink öffnen', true);
	await page.getByRole('button', { name: 'Konto anlegen' }).click();
	await S(page, ti, 'registrieren-fehler', 'Konto anlegen: Fehler nach dem Versuch', 'Zustand', '/registrieren', 'src/routes/registrieren/+page.svelte', 'Konto anlegen (leer)', true);
});

test('Registrieren ohne Betreiberangaben', async ({ page }, ti) => {
	await regDb(page, false);
	await page.goto('/registrieren');
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await page.locator('main.reg input').first().fill('7KQ4-M2XD');
	await page.locator('main.reg button.primary').first().click();
	await expect(page.getByText('Die Registrierung ist gerade nicht möglich')).toBeVisible();
	await S(page, ti, 'registrieren-gesperrt', 'Konto anlegen: nicht möglich (Betreiberangaben fehlen)', 'Zustand', '/registrieren', 'src/routes/registrieren/+page.svelte', 'Mit Einladungscode registrieren');
});

test('Einwilligung: Pflicht (neues Konto ohne A)', async ({ page, context }, ti) => {
	await clock(page);
	await mockApi(page, { preset: presetDashboard() });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/einwilligung/);
	await expect(page.locator('.cs-bar')).toBeVisible();
	await S(page, ti, 'einwilligung-pflicht', 'Deine Daten (Pflicht)', 'Seite', '/einwilligung', 'src/routes/einwilligung/+page.svelte', 'Anmelden mit Konto ohne Einwilligung');
	await S(page, ti, 'einwilligung-pflicht-ganz', 'Deine Daten (Pflicht), ganze Seite', 'Seite', '/einwilligung', 'src/routes/einwilligung/+page.svelte', 'Anmelden mit Konto ohne Einwilligung', true);
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await expect(page.locator('.cs-bar')).toContainText('nur mit Netz');
	await S(page, ti, 'einwilligung-offline', 'Deine Daten ohne Netz', 'Zustand', '/einwilligung', 'src/routes/einwilligung/+page.svelte', 'Deine Daten ohne Netz');
	await context.setOffline(false);
});

test('Einwilligung: Angebot für Bestandskonto', async ({ page }, ti) => {
	await clock(page);
	await mockApi(page, { preset: presetAskPrivacy() });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/einwilligung/);
	await expect(page.locator('main.cs')).toHaveAttribute('data-consent-mode', 'offer');
	await S(page, ti, 'einwilligung-angebot', 'Deine Daten (freiwillig, Bestandskonto)', 'Seite', '/einwilligung', 'src/routes/einwilligung/+page.svelte', 'Anmelden mit Bestandskonto, nie gefragt');
});

test('Einwilligung: neue Fassung', async ({ page }, ti) => {
	await clock(page);
	await mockApi(page, { preset: presetAskPrivacy({ consent: [
		{ kind: 'a', given: true, text: 'a1', policy: 3, source: 'onboarding', at: '2026-12-05T09:00:00Z' },
		{ kind: 'b', given: true, text: 'b1', policy: 3, source: 'onboarding', at: '2026-12-05T09:00:00Z' }
	] }) });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/einwilligung/);
	await expect(page.getByRole('heading', { level: 1, name: 'Datenschutz geändert' })).toBeVisible();
	await S(page, ti, 'einwilligung-neue-fassung', 'Datenschutz geändert (neue Fassung)', 'Seite', '/einwilligung', 'src/routes/einwilligung/+page.svelte', 'Anmelden nach neuer Fassung der Datenschutzerklärung', true);
});

test('Willkommen: alle Schritte', async ({ page }, ti) => {
	await clock(page);
	await mockApi(page, { preset: presetNewAccount() });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/willkommen$/);
	const h1 = (name) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
	const bar = page.locator('.ob-bar');
	const next = (name = 'Weiter') => bar.getByRole('button', { name, exact: true }).click();
	const R = '/willkommen';
	await h1('Willkommen');
	await S(page, ti, 'willkommen', 'Willkommen', 'Seite', R, 'src/routes/willkommen/StepWelcome.svelte', 'Erste Anmeldung eines neuen Kontos');
	await next('Los geht’s');
	await h1('Über dich');
	await S(page, ti, 'willkommen-ueber-dich', 'Über dich', 'Seite', R, 'src/routes/willkommen/StepAbout.svelte', 'Willkommen › Los geht’s', true);
	await page.getByLabel('Geburtsjahr').fill('18');
	await next();
	await S(page, ti, 'willkommen-ueber-dich-fehler', 'Über dich: Fehler nach dem Versuch', 'Zustand', R, 'src/routes/willkommen/StepAbout.svelte', 'Über dich › Weiter mit ungültigem Geburtsjahr');
	await page.getByLabel('Geburtsjahr').fill('1985');
	await page.getByRole('radio', { name: 'Mann' }).click();
	await page.getByLabel('Gewicht').fill('84');
	await page.getByLabel('Größe').fill('180');
	await next();
	await h1('Erfahrung und Zeit');
	await page.getByRole('radio', { name: /Weniger als 6 Monate/ }).click();
	await S(page, ti, 'willkommen-erfahrung', 'Erfahrung und Zeit', 'Seite', R, 'src/routes/willkommen/StepTraining.svelte', 'Über dich › Weiter', true);
	await next();
	await h1('Deine Ziele');
	await page.getByRole('button', { name: 'Gesundheit' }).click();
	await S(page, ti, 'willkommen-ziele', 'Deine Ziele', 'Seite', R, 'src/routes/willkommen/StepGoals.svelte', 'Erfahrung und Zeit › Weiter', true);
	await next();
	await h1('Gesundheitsangaben');
	await S(page, ti, 'willkommen-gesundheitsangaben', 'Gesundheitsangaben (Einwilligung B)', 'Seite', R, 'src/routes/willkommen/+page.svelte', 'Deine Ziele › Weiter', true);
	await next('Einwilligen');
	await h1('Gesundheit');
	await page.getByRole('radio', { name: 'Nein' }).click();
	await S(page, ti, 'willkommen-gesundheit', 'Gesundheit', 'Seite', R, 'src/routes/willkommen/StepHealth.svelte', 'Gesundheitsangaben › Einwilligen', true);
	await page.getByRole('button', { name: 'Keine', exact: true }).click();
	await next();
	await h1('Dein Plan');
	await S(page, ti, 'willkommen-plan', 'Dein Plan', 'Seite', R, 'src/routes/willkommen/StepPlan.svelte', 'Gesundheit › Weiter');
	await S(page, ti, 'willkommen-plan-ganz', 'Dein Plan, ganze Seite', 'Seite', R, 'src/routes/willkommen/StepPlan.svelte', 'Gesundheit › Weiter', true);
	await next('Plan übernehmen');
	await expect(page.locator('[data-week-done]')).toBeVisible();
	await page.locator('[data-undo-toast]').waitFor({ timeout: 5000 }).catch(() => {});
	await S(page, ti, 'willkommen-fertig-rueckgaengig', 'Dein Plan steht mit Rückgängig-Hinweis', 'Popup', R, 'src/lib/UndoToast.svelte', 'Dein Plan › Plan übernehmen');
	await page.locator('[data-undo-toast]').waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
	await S(page, ti, 'willkommen-fertig', 'Dein Plan steht', 'Seite', R, 'src/routes/willkommen/StepDone.svelte', 'Dein Plan › Plan übernehmen', true);
});

test('Willkommen: Antworten verwerfen?', async ({ page }, ti) => {
	await clock(page);
	await mockApi(page, { preset: presetNewAccount() });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/willkommen$/);
	await page.locator('.ob-bar').getByRole('button', { name: 'Los geht’s', exact: true }).click();
	await page.getByLabel('Geburtsjahr').fill('1985');
	await navLink(page, '/einstellungen');
	const ask = page.getByRole('dialog');
	if (await ask.waitFor({ timeout: 4000 }).then(() => true, () => false)) await S(page, ti, 'willkommen-verwerfen', 'Antworten verwerfen?', 'Rückfrage', '/willkommen', 'src/routes/willkommen/+page.svelte', 'Über dich › Eingabe › Seite verlassen');
	else ti.annotations.push({ type: 'luecke', description: 'Leave-Guard „Antworten verwerfen?“ nicht ausgelöst' });
});

// ——— Einstellungen ———

test('Einstellungen: erster Blick und ganze Seite, TabBar', async ({ page }, ti) => {
	await settings(page);
	await page.goto('/einstellungen');
	await expect(page.getByRole('heading', { level: 1, name: 'Einstellungen' })).toBeVisible();
	await page.waitForTimeout(300);
	await S(page, ti, 'einstellungen', 'Einstellungen', 'Seite', '/einstellungen', 'src/routes/einstellungen/+page.svelte', 'Tab Einstellungen');
	await S(page, ti, 'einstellungen-ganz', 'Einstellungen, ganze Liste', 'Seite', '/einstellungen', 'src/routes/einstellungen/+page.svelte', 'Tab Einstellungen', true);
	await S(page, ti, 'tabbar', 'Tab-Leiste (Start · Plan · Verlauf · Körper · Einstellungen)', 'Zustand', '/einstellungen', 'src/lib/TabBar.svelte', 'jede Seite mit Tab-Leiste');
});

for (const [id, title, p] of PAGES) {
	test(`Einstellungen: Seite ${title}`, async ({ page }, ti) => {
		await settings(page);
		await openSet(page, p);
		const from = p.includes('/') ? 'Einstellungen › Darstellung › Farben anpassen' : `Einstellungen › ${title}`;
		await S(page, ti, `einstellungen-${id}`, `Einstellungen › ${title}`, 'Seite', pathOf(p), srcOf(p), from);
		await S(page, ti, `einstellungen-${id}-ganz`, `Einstellungen › ${title} (ganze Seite)`, 'Seite', pathOf(p), srcOf(p), from, true);
	});
}

test('Einstellungen: Akkordeons auf den Seiten', async ({ page }, ti) => {
	await settings(page);
	let acc = await openSet(page, 'koerper');
	let sum = nested(acc, 'Wie wird gerechnet?');
	await sum.click();
	await toView(sum);
	await S(page, ti, 'einstellungen-koerperprofil-gerechnet', 'Körper und Puls › Wie wird gerechnet?', 'Akkordeon', '/einstellungen/koerper', srcOf('koerper'), 'Körper und Puls › Wie wird gerechnet?');
	sum = nested(acc, 'Wie wird der Ausdauer-Puls berechnet?');
	await sum.click();
	await toView(sum);
	await S(page, ti, 'einstellungen-puls-berechnet', 'Körper und Puls › Wie wird der Ausdauer-Puls berechnet?', 'Akkordeon', '/einstellungen/koerper', srcOf('koerper'), 'Körper und Puls › Wie wird der Ausdauer-Puls berechnet?');
	acc = await openSet(page, 'puls');
	sum = nested(acc, 'Kurzbefehl selbst bauen');
	await sum.click();
	await toView(sum);
	await S(page, ti, 'einstellungen-puls-kurzbefehl', 'Puls-Import › Kurzbefehl selbst bauen', 'Akkordeon', '/einstellungen/puls', 'src/lib/HrImportSettings.svelte', 'Puls aus Apple Health › Kurzbefehl selbst bauen', true);
	// Anleitung selbst im ersten Blick (die ganze Seite oben schneidet die Teile nur im Fenster aus)
	await toView(acc.locator('.guide').first());
	await S(page, ti, 'einstellungen-puls-kurzbefehl-anleitung', 'Puls-Import › Kurzbefehl selbst bauen – Anleitung', 'Akkordeon', '/einstellungen/puls', 'src/lib/HrShortcutGuide.svelte', 'Puls aus Apple Health › Kurzbefehl selbst bauen');
	acc = await openSet(page, 'tipps');
	sum = acc.locator('details#tipp-arten > summary');
	await sum.click();
	await toView(sum);
	await S(page, ti, 'einstellungen-tipp-arten', 'Tipps und Erfolge › Welche Tipps?', 'Akkordeon', '/einstellungen/tipps', srcOf('tipps'), 'Tipps und Erfolge › Welche Tipps?');
	acc = await openSet(page, 'mitteilungen');
	sum = nested(acc, 'Arten vorab wählen');
	if (await sum.count()) {
		await sum.click();
		await toView(sum);
		await S(page, ti, 'einstellungen-mitteilungen-arten', 'Mitteilungen › Arten vorab wählen', 'Akkordeon', '/einstellungen/mitteilungen', srcOf('mitteilungen'), 'Mitteilungen › Arten vorab wählen');
	}
});

test('Einstellungen: Darstellung mit Design Puls, Klar und eigener Farbe', async ({ page }, ti) => {
	await settings(page);
	const Q = 'src/lib/ThemePicker.svelte';
	const acc = await openSet(page, 'darstellung');
	for (const t of ['Puls', 'Klar']) {
		await acc.getByRole('radio', { name: new RegExp(`^${t}`) }).first().click();
		await page.waitForTimeout(400);
		await S(page, ti, `einstellungen-darstellung-${t.toLowerCase()}`, `Darstellung: Design ${t}`, 'Zustand', '/einstellungen/darstellung', Q, `Darstellung › Design › ${t}`, true);
	}
	await acc.getByRole('radio', { name: /^Studio/ }).first().click();
	await page.waitForTimeout(400);
	await openSet(page, 'darstellung/farben');
	await page.getByLabel('Akzent: eigene Farbe').fill('#e8c11a');
	await page.waitForTimeout(400);
	const rows = page.locator('[data-colors]');
	await toView(rows);
	await S(page, ti, 'einstellungen-farben-eigene', 'Farben: eigene Akzentfarbe mit Hinweisen', 'Zustand', '/einstellungen/darstellung/farben', 'src/lib/ColorSettings.svelte', 'Darstellung › Farben › Akzent › Eigene', true);
	await page.getByRole('button', { name: 'Zurücksetzen' }).click();
	await page.locator('[data-undo-toast]').waitFor({ timeout: 5000 }).catch(() => {});
	await S(page, ti, 'einstellungen-farben-rueckgaengig', 'Farben zurückgesetzt mit Rückgängig', 'Popup', '/einstellungen/darstellung/farben', 'src/lib/UndoToast.svelte', 'Darstellung › Farben › Zurücksetzen');
});

test('Einstellungen: Körperprofil Fehler und Rückfrage beim Verlassen', async ({ page }, ti) => {
	await settings(page);
	await openSet(page, 'koerper');
	await page.locator('#birth-year').fill('18');
	await page.locator('#birth-year').blur();
	await page.waitForTimeout(300);
	await S(page, ti, 'einstellungen-koerperprofil-fehler', 'Körperprofil: ungültiges Feld', 'Zustand', '/einstellungen/koerper', 'src/routes/einstellungen/koerper/+page.svelte', 'Körper und Puls › Geburtsjahr 18');
	await page.locator('nav.tabbar').getByRole('link', { name: 'Verlauf' }).click();
	await expect(dialog(page)).toBeVisible();
	await S(page, ti, 'einstellungen-koerperprofil-verwerfen', 'Eingabe verwerfen? (Körperprofil)', 'Rückfrage', '/einstellungen', 'src/lib/ConfirmSheet.svelte', 'Körper und Puls › ungültige Eingabe › Tab wechseln');
});

test('Einstellungen: Scheiben – Übung einrichten und Gewicht', async ({ page }, ti) => {
	const p = presetRoutines();
	p.user.plates = { avail: [25, 20, 15, 10, 5, 2.5, 1.25], ex: { bp: { base: 20, sides: 2 } } };
	await settings(page, p);
	const acc = await openSet(page, 'scheiben');
	const row = acc.locator('.prows li button').first();
	if (await row.count()) {
		await row.click();
		await expect(dialog(page)).toBeVisible();
		await S(page, ti, 'gewicht-sheet', 'Gewicht (Scheiben einer Übung)', 'Sheet', '/einstellungen/scheiben', 'src/lib/GearSheet.svelte', 'Scheiben und Gewichte › Übung');
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog')).toHaveCount(0);
	}
	await acc.getByRole('button', { name: 'Übung einrichten' }).click();
	await expect(dialog(page)).toBeVisible();
	await S(page, ti, 'uebung-einrichten-picker', 'Übung einrichten (Auswahl)', 'Sheet', '/einstellungen/scheiben', 'src/lib/ExercisePicker.svelte', 'Scheiben und Gewichte › Übung einrichten');
});

test('Einstellungen: Passwort ändern', async ({ page }, ti) => {
	await settings(page);
	const acc = await openSet(page, 'konto');
	await acc.getByRole('button', { name: 'Passwort ändern' }).click();
	const sh = page.getByRole('dialog', { name: 'Passwort ändern' });
	await expect(sh).toBeVisible();
	await S(page, ti, 'passwort-aendern', 'Passwort ändern', 'Sheet', '/einstellungen/konto', 'src/lib/PasswordSheet.svelte', 'Konto und Sicherheit › Passwort ändern');
	await sh.locator('button.primary, button[type=submit]').last().click();
	await page.waitForTimeout(300);
	await S(page, ti, 'passwort-aendern-fehler', 'Passwort ändern: Fehler nach dem Versuch', 'Zustand', '/einstellungen/konto', 'src/lib/PasswordSheet.svelte', 'Passwort ändern › leer absenden');
});

test('Einstellungen: Passkey entfernen', async ({ page }, ti) => {
	const p = presetRoutines();
	await settings(page, { ...p, passkeys: [{ id: 'pk1', name: 'iPhone', created: '2026-12-01 10:00:00.000Z', last_used: '2026-12-10 10:00:00.000Z' }] });
	const acc = await openSet(page, 'konto');
	await page.waitForTimeout(500);
	const rm = acc.getByRole('button', { name: 'Entfernen' }).first();
	if (await rm.count()) {
		await S(page, ti, 'passkeys-liste', 'Anmeldung mit Passkey-Liste', 'Zustand', '/einstellungen/konto', 'src/lib/PasskeySettings.svelte', 'Anmeldung', true);
		await rm.click();
		await expect(dialog(page)).toBeVisible();
		await S(page, ti, 'passkey-entfernen', 'Passkey entfernen?', 'Rückfrage', '/einstellungen/konto', 'src/lib/PasskeySettings.svelte', 'Konto und Sicherheit › Passkey › Entfernen');
	} else test.info().annotations.push({ type: 'luecke', description: 'Passkey-Liste im Mock leer' });
});

test('Einstellungen: Konto löschen in zwei Schritten', async ({ page }, ti) => {
	await settings(page);
	const acc = await openSet(page, 'konto');
	await acc.getByRole('button', { name: 'Konto löschen' }).click();
	await expect(dialog(page)).toBeVisible();
	await S(page, ti, 'konto-loeschen-frage', 'Konto löschen?', 'Rückfrage', '/einstellungen/konto', 'src/lib/DeleteAccountSheet.svelte', 'Konto und Sicherheit › Konto löschen');
	const btns = dialog(page).getByRole('button');
	const names = await btns.allTextContents();
	const goOn = names.find((n) => /Weiter|löschen/i.test(n) && !/Abbrechen|exportieren/i.test(n));
	if (goOn) await dialog(page).getByRole('button', { name: goOn.trim(), exact: true }).click();
	await expect(dialog(page).getByRole('heading', { name: 'Wirklich löschen?' })).toBeVisible();
	await S(page, ti, 'konto-loeschen-passwort', 'Wirklich löschen? (Passwort)', 'Rückfrage', '/einstellungen/konto', 'src/lib/DeleteAccountSheet.svelte', 'Konto löschen? › Weiter');
});

test('Einstellungen: Abmelden mit Wartendem fragt nach', async ({ page }, ti) => {
	let offline = false;
	await settings(page, presetRoutines(), { offline: () => offline });
	await page.evaluate(() => localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'c1', tplKey: 'gk', session: { started: new Date().toISOString(), kind: 'kraft', duration_min: 60 }, sets: [], cardio: [], doneSets: 0, doneCardio: 0 }])));
	offline = true;
	await page.goto('/einstellungen');
	await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
	await expect(page.getByRole('dialog', { name: 'Trotzdem abmelden?' })).toBeVisible({ timeout: 10000 });
	await S(page, ti, 'abmelden-frage', 'Trotzdem abmelden?', 'Rückfrage', '/einstellungen', 'src/lib/LogoutSheet.svelte', 'Einstellungen › Abmelden (Einheit wartet)');
});

test('Einstellungen: Fehler oder Idee melden', async ({ page }, ti) => {
	await settings(page);
	await page.goto('/ueber');
	await page.locator('[data-report-row]').click();
	const sh = page.getByRole('dialog', { name: 'Fehler oder Idee melden' });
	await expect(sh).toBeVisible();
	await S(page, ti, 'melden', 'Fehler oder Idee melden', 'Sheet', '/ueber', 'src/lib/ReportSheet.svelte', 'Hilfe und Info › Fehler oder Idee melden');
	await sh.locator('summary', { hasText: 'Was automatisch mitgeht' }).click();
	await page.waitForTimeout(300);
	await S(page, ti, 'melden-mitgeht', 'Melden › Was automatisch mitgeht', 'Akkordeon', '/ueber', 'src/lib/ReportSheet.svelte', 'Fehler oder Idee melden › Was automatisch mitgeht');
});

test('Einstellungen: Puls-Import Schlüssel und Rückfragen', async ({ page }, ti) => {
	await settings(page);
	const acc = await openSet(page, 'puls');
	const gen = acc.getByRole('button', { name: 'Import-Schlüssel erzeugen' });
	await gen.click();
	await acc.getByRole('button', { name: /Kopieren/ }).waitFor();
	await toView(acc.getByRole('button', { name: /Kopieren/ }));
	await S(page, ti, 'pulsimport-schluessel', 'Puls-Import: Schlüssel einmal sichtbar', 'Zustand', '/einstellungen/puls', 'src/lib/HrImportSettings.svelte', 'Puls aus Apple Health › Import-Schlüssel erzeugen');
	await page.reload();
	const acc2 = await openSet(page, 'puls');
	await acc2.getByRole('button', { name: 'Schlüssel widerrufen' }).click();
	await expect(dialog(page)).toBeVisible();
	await S(page, ti, 'pulsimport-widerrufen', 'Schlüssel widerrufen?', 'Rückfrage', '/einstellungen/puls', 'src/lib/HrImportSettings.svelte', 'Puls aus Apple Health › Schlüssel widerrufen');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await acc2.getByRole('button', { name: 'Neuen Schlüssel erzeugen' }).click();
	await expect(dialog(page)).toBeVisible();
	await S(page, ti, 'pulsimport-erneuern', 'Neuen Schlüssel erzeugen?', 'Rückfrage', '/einstellungen/puls', 'src/lib/HrImportSettings.svelte', 'Puls aus Apple Health › Neuen Schlüssel erzeugen');
});

test('Einstellungen: Freunde einladen, Code, Widerrufen', async ({ page, context }, ti) => {
	await clock(page);
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	const db = await mockApi(page, { preset: { inviteOpen: true, inviter: { quota: 2, can_reset: true } } });
	db.about = { ...db.about, operator_ok: true };
	await login(page);
	const acc = await openSet(page, 'freunde');
	await page.waitForTimeout(400);
	await S(page, ti, 'einstellungen-freunde', 'Einstellungen › Freunde', 'Seite', '/einstellungen/freunde', 'src/lib/InviteSettings.svelte', 'Einstellungen › Freunde');
	await acc.getByRole('button', { name: 'Freund einladen' }).click();
	const sh = page.getByRole('dialog', { name: 'Einladung' });
	await expect(sh).toBeVisible();
	await S(page, ti, 'einladung-code', 'Einladung (Code einmal sichtbar)', 'Sheet', '/einstellungen/freunde', 'src/lib/CodeSheet.svelte', 'Freunde › Freund einladen');
	await page.keyboard.press('Escape');
	await expect(sh).toBeHidden();
	await toView(acc);
	await S(page, ti, 'einstellungen-freunde-offen', 'Freunde mit offener Einladung', 'Zustand', '/einstellungen/freunde', 'src/lib/InviteSettings.svelte', 'Freunde › nach Einladen', true);
	await acc.getByRole('button', { name: 'Widerrufen' }).first().click();
	await expect(dialog(page)).toBeVisible();
	await S(page, ti, 'einladung-widerrufen', 'Einladung widerrufen?', 'Rückfrage', '/einstellungen/freunde', 'src/lib/CodeSheet.svelte', 'Freunde › Widerrufen');
});

test('Einstellungen: Freunde gesperrt (ohne Betreiberangaben)', async ({ page }, ti) => {
	await settings(page);
	const row = page.locator('a[href="/einstellungen/freunde"]');
	if (await row.count()) {
		await openSet(page, 'freunde');
		await S(page, ti, 'einstellungen-freunde-gesperrt', 'Freunde: Einladen gesperrt mit Grund', 'Zustand', '/einstellungen/freunde', 'src/lib/InviteSettings.svelte', 'Einstellungen › Freunde');
	}
});

test('Einstellungen: Gesundheitsangaben widerrufen mit Rückgängig', async ({ page }, ti) => {
	const p = presetRoutines();
	await settings(page, { ...p, consent: [{ kind: 'a', given: true, text: 'a1', policy: POLICY_VERSION, source: 'onboarding', at: '2026-12-05T09:00:00Z' }, { kind: 'b', given: true, text: 'b1', policy: POLICY_VERSION, source: 'onboarding', at: '2026-12-05T09:00:00Z' }] });
	const acc = await openSet(page, 'daten');
	const sw = acc.getByRole('switch', { name: /Gesundheitsangaben/ });
	await expect(sw).toBeChecked();
	await S(page, ti, 'einstellungen-datenschutz-erteilt', 'Datenschutz mit erteilten Einwilligungen', 'Zustand', '/einstellungen/daten', 'src/lib/ConsentSettings.svelte', 'Einstellungen › Datenschutz');
	await hold(page);
	await sw.click();
	await page.locator('[data-undo-toast]').waitFor({ timeout: 5000 });
	await S(page, ti, 'rueckgaengig-hinweis', 'Rückgängig-Hinweis (Einwilligung widerrufen)', 'Popup', '/einstellungen/daten', 'src/lib/UndoToast.svelte', 'Datenschutz › Gesundheitsangaben aus');
});

test('Einstellungen: Daten-Export läuft', async ({ page }, ti) => {
	await settings(page);
	const acc = await openSet(page, 'daten');
	await acc.getByRole('button', { name: 'Daten exportieren' }).click();
	await acc.getByRole('button', { name: 'Herunterladen' }).waitFor({ timeout: 15000 }).catch(() => {});
	await toView(acc.locator('#export'));
	await S(page, ti, 'einstellungen-daten-export-fertig', 'Daten: Export fertig', 'Zustand', '/einstellungen/daten', 'src/lib/JsonExport.svelte', 'Daten und Datenschutz › Daten exportieren');
	await toView(acc.getByRole('heading', { name: 'Tabellen (CSV)' }));
	await S(page, ti, 'einstellungen-daten-tabellen', 'Daten: Tabellen (CSV)', 'Zustand', '/einstellungen/daten', 'src/lib/DataExport.svelte', 'Daten und Datenschutz › nach unten');
});

test('Einstellungen ohne Netz', async ({ page, context }, ti) => {
	await settings(page);
	await page.goto('/einstellungen/konto'); // Seite einmal geladen, sonst meldet die App sie ohne Netz als nicht verfügbar
	await expect(page.getByRole('heading', { level: 1, name: 'Konto und Sicherheit' })).toBeVisible();
	await navLink(page, '/einstellungen');
	await expect(page.getByRole('heading', { level: 1, name: 'Einstellungen' })).toBeVisible();
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await page.waitForTimeout(400);
	await S(page, ti, 'einstellungen-offline', 'Einstellungen ohne Netz (Leiste „Kein Netz“)', 'Zustand', '/einstellungen', 'src/lib/AppBanner.svelte', 'Einstellungen ohne Netz', true);
	await page.locator('a[href="/einstellungen/konto"]').click();
	await expect(page.getByRole('heading', { level: 1, name: 'Konto und Sicherheit' })).toBeVisible();
	await page.waitForTimeout(400);
	await S(page, ti, 'einstellungen-anmeldung-offline', 'Konto und Sicherheit ohne Netz', 'Zustand', '/einstellungen/konto', 'src/routes/einstellungen/konto/+page.svelte', 'Einstellungen ohne Netz › Konto und Sicherheit');
	await context.setOffline(false);
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await page.waitForTimeout(300);
	await S(page, ti, 'banner-wieder-online', 'Leiste „Netz ist wieder da“', 'Hinweis', '/einstellungen', 'src/lib/AppBanner.svelte', 'Netz kommt zurück');
});

// ——— Trainingsprofil ———

const TR = '/einstellungen/training';
const TQ = 'src/routes/einstellungen/training/+page.svelte';
test('Trainingsprofil: Seite', async ({ page }, ti) => {
	await settings(page);
	await page.goto(TR);
	await expect(page.getByText('Alle Fragen sind freiwillig.')).toBeVisible();
	await S(page, ti, 'trainingsprofil', 'Trainingsprofil', 'Seite', TR, TQ, 'Einstellungen › Trainingsprofil');
	await S(page, ti, 'trainingsprofil-ganz', 'Trainingsprofil, ganze Seite', 'Seite', TR, TQ, 'Einstellungen › Trainingsprofil', true);
});

const QS = [['q-exp', 'Erfahrung'], ['q-time', 'Tage und Zeit'], ['q-goal', 'Ziele'], ['q-med', 'Gesundheit'], ['q-ease', 'Was fällt schwer?'], ['q-day', 'Alltag'], ['q-focus', 'Schwerpunkt'], ['q-eq', 'Geräte'], ['q-pref', 'Aufteilung und Übungen'], ['q-data', 'Löschen']];
test('Trainingsprofil: jede Frage aufgeklappt', async ({ page }, ti) => {
	await settings(page);
	await page.goto(TR);
	await expect(page.getByText('Alle Fragen sind freiwillig.')).toBeVisible();
	for (const [id, title] of QS) {
		const acc = page.locator(`details#${id}`);
		if (!(await acc.count())) { ti.annotations.push({ type: 'luecke', description: `${id} nicht vorhanden` }); continue; }
		if ((await acc.getAttribute('open')) === null) await acc.locator(':scope > summary').click();
		await toView(acc);
		await page.waitForTimeout(250);
		await S(page, ti, `trainingsprofil-${id.slice(2)}`, `Trainingsprofil › ${title}`, 'Akkordeon', `${TR}#${id}`, TQ, `Trainingsprofil › ${title}`);
		if (id === 'q-goal') {
			for (const g of ['Gesundheit', 'Kraft']) await acc.getByRole('button', { name: g, exact: true }).click();
			const info = acc.locator('.qhead button').first();
			if (await info.count()) {
				await info.click();
				await page.waitForTimeout(300);
				await S(page, ti, 'trainingsprofil-goal-warum', 'Trainingsprofil › Ziele › Info (Warum)', 'Popup', `${TR}#q-goal`, TQ, 'Ziele › Info-Knopf');
				await info.click();
			}
			const w = nested(acc, 'Wie wichtig?');
			await w.click();
			await toView(w);
			await S(page, ti, 'trainingsprofil-goal-gewichten', 'Trainingsprofil › Ziele › Wie wichtig?', 'Akkordeon', `${TR}#q-goal`, TQ, 'Ziele › Wie wichtig?');
		}
		await acc.locator(':scope > summary').click();
	}
});

test('Trainingsprofil: Speicherleiste, Erst speichern?, Verwerfen', async ({ page }, ti) => {
	await settings(page);
	await page.goto(TR);
	const acc = page.locator('details#q-exp');
	await acc.locator(':scope > summary').click();
	await acc.locator('[role=radio], button').filter({ hasText: /Monate|Jahre/ }).first().click();
	await page.locator('.savebar').waitFor();
	await S(page, ti, 'trainingsprofil-speicherleiste', 'Trainingsprofil mit Speicherleiste', 'Zustand', TR, TQ, 'Trainingsprofil › Antwort ändern');
	await page.locator('a.planlink').click();
	const sh = page.getByRole('dialog', { name: 'Erst speichern?' });
	await expect(sh).toBeVisible();
	await S(page, ti, 'trainingsprofil-erst-speichern', 'Erst speichern?', 'Rückfrage', TR, TQ, 'Trainingsprofil › Änderung › Plan neu vorschlagen');
	await page.keyboard.press('Escape');
	await expect(sh).toBeHidden();
	await navLink(page, '/einstellungen');
	const leave = page.getByRole('dialog', { name: 'Änderungen verwerfen?' });
	await expect(leave).toBeVisible();
	await S(page, ti, 'trainingsprofil-verwerfen', 'Änderungen verwerfen?', 'Rückfrage', TR, 'src/lib/ConfirmSheet.svelte', 'Trainingsprofil › Änderung › Seite verlassen');
});

test('Trainingsprofil: Einschränkungen und RestrictionSheet', async ({ page }, ti) => {
	await settings(page);
	await page.goto(TR);
	const add = page.getByRole('button', { name: 'Einschränkung hinzufügen' });
	await toView(page.locator('#c-res'));
	await S(page, ti, 'trainingsprofil-einschraenkungen', 'Einschränkungen (leer)', 'Zustand', `${TR}#c-res`, TQ, 'Trainingsprofil › Einschränkungen');
	await page.getByRole('button', { name: 'Wer sieht das?' }).click();
	await page.waitForTimeout(300);
	await S(page, ti, 'trainingsprofil-wer-sieht-das', 'Info: Wer sieht das?', 'Popup', `${TR}#c-res`, 'src/lib/InfoButton.svelte', 'Einschränkungen › Wer sieht das?');
	await page.getByRole('button', { name: 'Wer sieht das?' }).click();
	await add.click();
	const sh = page.getByRole('dialog', { name: 'Einschränkung' });
	await expect(sh).toBeVisible();
	await S(page, ti, 'einschraenkung-neu', 'Einschränkung (neu, leer)', 'Sheet', TR, 'src/lib/RestrictionSheet.svelte', 'Einschränkungen › Einschränkung hinzufügen');
	await sh.getByRole('radio', { name: 'Schulter', exact: true }).click();
	await page.waitForTimeout(300);
	await S(page, ti, 'einschraenkung-schulter', 'Einschränkung: Schulter gewählt', 'Sheet', TR, 'src/lib/RestrictionSheet.svelte', 'Einschränkung hinzufügen › Schulter');
	const sheetEl = page.getByRole('dialog');
	await sheetEl.locator('[data-sheet-close], button:has-text("Abbrechen")').first().click();
	if (await page.locator('[data-sheet-discard]').waitFor({ timeout: 3000 }).then(() => true, () => false)) {
		await S(page, ti, 'einschraenkung-verwerfen', 'Einschränkung verwerfen? (im Sheet)', 'Rückfrage', TR, 'src/lib/BottomSheet.svelte', 'Einschränkung › Eingabe › Abbrechen');
		await page.getByRole('button', { name: 'Weiter bearbeiten' }).click();
	} else {
		ti.annotations.push({ type: 'luecke', description: 'Einschränkung verwerfen? nicht erschienen' });
		await expect(page.getByRole('dialog')).toHaveCount(0);
		await add.click();
		await sh.getByRole('radio', { name: 'Schulter', exact: true }).click();
	}
	await sh.locator('[data-take]').click();
	await expect(sh).toBeHidden();
	await toView(page.locator('#c-res'));
	await S(page, ti, 'trainingsprofil-einschraenkung-liste', 'Einschränkungen mit Eintrag', 'Zustand', `${TR}#c-res`, TQ, 'Einschränkung › Übernehmen');
	await page.locator('.rest').getByRole('button', { name: /Bearbeiten/ }).first().click();
	await expect(sh).toBeVisible();
	await S(page, ti, 'einschraenkung-bearbeiten', 'Einschränkung bearbeiten', 'Sheet', TR, 'src/lib/RestrictionSheet.svelte', 'Einschränkung › Bearbeiten', true);
	await page.keyboard.press('Escape');
	await expect(sh).toBeHidden();
	await page.locator('.rest').getByRole('button', { name: /Löschen/ }).first().click();
	await page.locator('[data-undo-toast]').waitFor({ timeout: 5000 }).catch(() => {});
	await S(page, ti, 'einschraenkung-geloescht', 'Einschränkung gelöscht mit Rückgängig', 'Popup', TR, 'src/lib/UndoToast.svelte', 'Einschränkung › Löschen');
});

test('Trainingsprofil: Löschen-Rückfrage und Übungsauswahl', async ({ page }, ti) => {
	const p = presetRoutines();
	await settings(page, { ...p, user: { ...p.user, coach: { v: 1, experience: 'lt6m', restrictions: [{ area: 'schulter', side: 'links', kind: 'beschwerden', avoid: [] }] } } });
	await page.goto(TR);
	await expect(page.getByText('Alle Fragen sind freiwillig.')).toBeVisible();
	const del = page.locator('details#q-data');
	await del.locator(':scope > summary').click();
	await toView(del);
	await del.getByRole('button', { name: 'Trainingsprofil löschen' }).click();
	await expect(page.getByRole('dialog', { name: 'Trainingsprofil löschen?' })).toBeVisible();
	await S(page, ti, 'trainingsprofil-loeschen', 'Trainingsprofil löschen?', 'Rückfrage', `${TR}#q-data`, TQ, 'Trainingsprofil › Löschen › Trainingsprofil löschen');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await del.getByRole('button', { name: 'Einschränkungen löschen' }).click();
	await expect(dialog(page)).toBeVisible();
	await S(page, ti, 'einschraenkungen-loeschen', 'Alle Einschränkungen löschen?', 'Rückfrage', `${TR}#q-data`, TQ, 'Trainingsprofil › Löschen › Einschränkungen löschen');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	const pref = page.locator('details#q-pref');
	await pref.locator(':scope > summary').click();
	await pref.getByRole('button', { name: /Lieblingsübungen/ }).click();
	await expect(dialog(page)).toBeVisible();
	await S(page, ti, 'trainingsprofil-lieblingsuebungen', 'Lieblingsübungen (Auswahl)', 'Sheet', `${TR}#q-pref`, 'src/lib/ExercisePicker.svelte', 'Aufteilung und Übungen › Lieblingsübungen');
});

// ——— Verschlüsselung ———

const SR = '/einstellungen/sicherheit';
const SQ = 'src/routes/einstellungen/sicherheit/+page.svelte';
async function vaultSetup(page, user = {}) {
	await clock(page);
	const p = presetRoutines();
	const templates = p.templates.map((t) => ({ ...t, user: VEC.uid }));
	const db = await mockApi(page, { preset: { ...p, templates, consent: presetNewAccount().consent, user: { ...presetNewAccount().user, notify: p.user?.notify, id: VEC.uid, created: '2026-12-05 09:00:00.000Z', ...user } } });
	await page.route('**/__vault/vault.js', (r) => r.fulfill({ contentType: 'text/javascript', body: VAULT }));
	await login(page);
	return db;
}
const encrypted = () => ({ e2e_on: true, crypt: VEC.crypt, enc_coach: blobOf('coach'), enc_profile: blobOf('profile') });

test('Verschlüsselung: aus (Bestandskonto)', async ({ page }, ti) => {
	await settings(page);
	await page.goto(SR);
	await expect(page.getByRole('heading', { level: 1, name: 'Verschlüsselung' })).toBeVisible();
	await page.waitForTimeout(300);
	await S(page, ti, 'verschluesselung-aus', 'Verschlüsselung: Aus', 'Seite', SR, SQ, 'Einstellungen › Verschlüsselung', true);
});

test('Verschlüsselung: einrichten Schritt für Schritt', async ({ page }, ti) => {
	// fester Zufall (nur Landkarte): gleicher Wiederherstellungscode in jedem Lauf und beiden Themes
	await page.addInitScript(() => {
		let x = 0x9e3779b9;
		crypto.getRandomValues = (a) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < b.length; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; b[i] = x & 255; } return a; };
	});
	await vaultSetup(page);
	await page.goto(SR);
	await expect(page.getByText('Noch nicht eingerichtet', { exact: true })).toBeVisible();
	await S(page, ti, 'verschluesselung-nicht-eingerichtet', 'Verschlüsselung: Noch nicht eingerichtet', 'Seite', SR, SQ, 'Einstellungen › Verschlüsselung (neues Konto)');
	await S(page, ti, 'verschluesselung-nicht-eingerichtet-ganz', 'Verschlüsselung: Noch nicht eingerichtet (ganze Seite)', 'Seite', SR, SQ, 'Einstellungen › Verschlüsselung', true);
	await page.getByRole('button', { name: 'Verschlüsselung einrichten' }).click();
	await page.getByLabel('Passphrase', { exact: true }).waitFor();
	await S(page, ti, 'verschluesselung-passphrase', 'Passphrase festlegen', 'Zustand', SR, 'src/lib/PassphraseFields.svelte', 'Verschlüsselung einrichten');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await S(page, ti, 'verschluesselung-passphrase-fehler', 'Passphrase: Fehler nach dem Versuch', 'Zustand', SR, 'src/lib/PassphraseFields.svelte', 'Passphrase › Weiter (leer)');
	await page.getByLabel('Passphrase', { exact: true }).fill(PASS);
	await page.getByLabel('Passphrase wiederholen').fill(PASS);
	await S(page, ti, 'verschluesselung-passphrase-stark', 'Passphrase mit Stärke', 'Zustand', SR, 'src/lib/PassphraseFields.svelte', 'Passphrase eingeben');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByRole('heading', { name: 'Schreib diesen Code auf' })).toBeVisible({ timeout: 20000 });
	await S(page, ti, 'verschluesselung-code', 'Schreib diesen Code auf', 'Zustand', SR, 'src/lib/RecoveryCode.svelte', 'Passphrase › Weiter', true);
	const blocks = await page.locator('.codeblocks li span').allTextContents();
	const n = Number((await page.getByText(/^Zur Kontrolle: Block \d abtippen/).textContent()).match(/Block (\d)/)[1]);
	await page.getByRole('button', { name: 'Verschlüsselung einschalten' }).click();
	await S(page, ti, 'verschluesselung-code-fehler', 'Code: Fehler nach dem Versuch', 'Zustand', SR, 'src/lib/RecoveryCode.svelte', 'Verschlüsselung einschalten (ohne Häkchen)', true);
	await page.getByLabel('Ich habe den Code sicher notiert').check();
	await page.getByLabel(/^Zur Kontrolle: Block \d abtippen/).fill(blocks[n - 1]);
	await page.getByRole('button', { name: 'Verschlüsselung einschalten' }).click();
	await expect(page.getByText('Eingerichtet · auf diesem Gerät entsperrt')).toBeVisible({ timeout: 20000 });
	await top(page);
	await S(page, ti, 'verschluesselung-eingerichtet', 'Verschlüsselung eingerichtet', 'Zustand', SR, SQ, 'Code › Verschlüsselung einschalten', true);
});

test('Verschlüsselung: gesperrt, Code, entsperrt, Ändern, Zurücksetzen', async ({ page }, ti) => {
	await vaultSetup(page, encrypted());
	await page.goto('/einstellungen');
	await page.locator('a[href="/einstellungen/konto"]').waitFor();
	await S(page, ti, 'einstellungen-verschluesselung-gesperrt', 'Einstellungen: Verschlüsselung gesperrt', 'Zustand', '/einstellungen', 'src/routes/einstellungen/+page.svelte', 'Einstellungen (gesperrtes Gerät)');
	await page.goto(TR);
	await page.locator('.tl-locked').first().waitFor();
	await S(page, ti, 'trainingsprofil-gesperrt', 'Trainingsprofil gesperrt', 'Zustand', TR, TQ, 'Dein Training (gesperrtes Gerät)');
	await page.goto(SR);
	await expect(page.getByText('Gesperrt auf diesem Gerät')).toBeVisible();
	await S(page, ti, 'verschluesselung-gesperrt', 'Verschlüsselung: gesperrt auf diesem Gerät', 'Seite', SR, SQ, 'Einstellungen › Verschlüsselung', true);
	await page.getByRole('button', { name: 'Entsperren', exact: true }).click();
	await S(page, ti, 'verschluesselung-gesperrt-fehler', 'Entsperren: Passphrase fehlt', 'Zustand', SR, SQ, 'Entsperren (leer)');
	await page.getByText('Passphrase und Code vergessen?').click();
	await page.waitForTimeout(300);
	await S(page, ti, 'verschluesselung-vergessen-gesperrt', 'Passphrase und Code vergessen? (gesperrt)', 'Akkordeon', SR, SQ, 'Passphrase und Code vergessen?', true);
	await page.getByRole('button', { name: 'Verschlüsselte Angaben zurücksetzen' }).click();
	const sh = page.getByRole('dialog');
	await expect(sh.getByRole('heading', { name: 'Angaben zurücksetzen?' })).toBeVisible();
	await S(page, ti, 'vault-zuruecksetzen-frage', 'Angaben zurücksetzen?', 'Rückfrage', SR, 'src/lib/VaultResetSheet.svelte', 'Passphrase und Code vergessen? › Verschlüsselte Angaben zurücksetzen');
	await sh.getByRole('button', { name: 'Weiter zum Zurücksetzen' }).click();
	await expect(sh.getByRole('heading', { name: 'Wirklich zurücksetzen?' })).toBeVisible();
	await S(page, ti, 'vault-zuruecksetzen-passwort', 'Wirklich zurücksetzen? (Passwort)', 'Rückfrage', SR, 'src/lib/VaultResetSheet.svelte', 'Zurücksetzen? › Weiter');
	await page.keyboard.press('Escape');
	await page.goto(SR);
	await page.getByRole('button', { name: 'Mit Wiederherstellungscode' }).click();
	await page.getByLabel('Wiederherstellungscode').waitFor();
	await S(page, ti, 'verschluesselung-mit-code', 'Entsperren mit Wiederherstellungscode', 'Zustand', SR, SQ, 'Gesperrt › Mit Wiederherstellungscode');
	await page.getByLabel('Wiederherstellungscode').fill(VEC.code);
	await page.getByRole('button', { name: 'Entsperren', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Neue Passphrase festlegen' })).toBeVisible({ timeout: 20000 });
	await S(page, ti, 'verschluesselung-neue-passphrase', 'Neue Passphrase festlegen (nach dem Code)', 'Zustand', SR, SQ, 'Mit Wiederherstellungscode › Entsperren', true);
	await page.getByRole('button', { name: 'Später' }).click();
	await expect(page.getByRole('button', { name: 'Passphrase ändern' })).toBeVisible();
	await top(page);
	await S(page, ti, 'verschluesselung-entsperrt', 'Verschlüsselung: entsperrt', 'Seite', SR, SQ, 'Neue Passphrase festlegen › Später');
	await S(page, ti, 'verschluesselung-entsperrt-ganz', 'Verschlüsselung: entsperrt (ganze Seite)', 'Seite', SR, SQ, 'Neue Passphrase festlegen › Später', true);
	await page.getByText('Passphrase und Code vergessen?').click();
	await page.waitForTimeout(300);
	await S(page, ti, 'verschluesselung-vergessen-entsperrt', 'Passphrase und Code vergessen? (entsperrt)', 'Akkordeon', SR, SQ, 'Entsperrt › Passphrase und Code vergessen?', true);
	await page.getByRole('button', { name: 'Passphrase ändern' }).click();
	await expect(page.getByRole('heading', { name: 'Passphrase ändern' })).toBeVisible();
	await S(page, ti, 'verschluesselung-passphrase-aendern', 'Passphrase ändern', 'Zustand', SR, SQ, 'Entsperrt › Passphrase ändern', true);
	await page.getByRole('button', { name: 'Passphrase vergessen? Mit Wiederherstellungscode' }).click();
	await S(page, ti, 'verschluesselung-passphrase-aendern-code', 'Passphrase ändern mit Wiederherstellungscode', 'Zustand', SR, SQ, 'Passphrase ändern › Passphrase vergessen? Mit Wiederherstellungscode', true);
	await page.getByRole('button', { name: 'Abbrechen' }).click();
	await page.getByRole('button', { name: 'Neuen Code erzeugen' }).click();
	await page.getByLabel('Passphrase', { exact: true }).waitFor();
	await S(page, ti, 'verschluesselung-neuer-code', 'Neuen Code erzeugen (Passphrase)', 'Zustand', SR, SQ, 'Entsperrt › Neuen Code erzeugen', true);
	await page.goto(SR);
	await page.getByText('Passphrase und Code vergessen?').click();
	await page.locator('main').getByRole('button', { name: 'Schlüssel neu erzeugen' }).click();
	await expect(page.getByRole('heading', { name: 'Schlüssel neu erzeugen' })).toBeVisible();
	await S(page, ti, 'verschluesselung-schluessel-neu', 'Schlüssel neu erzeugen', 'Zustand', SR, SQ, 'Passphrase und Code vergessen? › Schlüssel neu erzeugen', true);
	await page.goto(SR);
	await page.getByText('Passphrase und Code vergessen?').click();
	await page.getByRole('button', { name: 'Verschlüsselte Angaben zurücksetzen' }).click();
	await expect(page.getByRole('dialog')).toContainText('Dieses Gerät ist entsperrt.');
	await S(page, ti, 'vault-zuruecksetzen-entsperrt', 'Zurücksetzen? (entsperrtes Gerät, mit „Schlüssel neu erzeugen“)', 'Rückfrage', SR, 'src/lib/VaultResetSheet.svelte', 'Entsperrt › Verschlüsselte Angaben zurücksetzen');
});

test('Verschlüsselung ohne Netz', async ({ page, context }, ti) => {
	await vaultSetup(page);
	await page.goto(SR);
	await expect(page.getByText('Noch nicht eingerichtet', { exact: true })).toBeVisible();
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await page.waitForTimeout(400);
	await S(page, ti, 'verschluesselung-offline', 'Verschlüsselung ohne Netz', 'Zustand', SR, SQ, 'Verschlüsselung ohne Netz');
	await context.setOffline(false);
});

test('Abmelden mit unverschlüsselten Angaben (Verschlüsselung einrichten)', async ({ page }, ti) => {
	await vaultSetup(page);
	await page.getByLabel('Gewicht heute in kg').fill('88,6');
	await page.getByRole('button', { name: 'Eintragen' }).click();
	await page.waitForTimeout(500);
	await page.goto('/einstellungen');
	await page.getByRole('button', { name: 'Abmelden' }).click();
	await expect(dialog(page)).toBeVisible();
	await S(page, ti, 'abmelden-verschluesselung', 'Trotzdem abmelden? (Angaben nur auf dem Gerät)', 'Rückfrage', '/einstellungen', 'src/lib/LogoutSheet.svelte', 'Einstellungen › Abmelden (neues Konto ohne Verschlüsselung)');
});

// ——— Rechtliches und Über ———

test('Hilfe und Info, Lizenzen, Bildnachweise, Datenschutz (angemeldet)', async ({ page }, ti) => {
	await settings(page);
	const pages = [
		['/ueber', 'ueber', 'Hilfe und Info', 'src/routes/ueber/+page.svelte', 'Einstellungen › Hilfe und Info'],
		['/ueber/lizenzen', 'lizenzen', 'Lizenzen', 'src/routes/ueber/lizenzen/+page.svelte', 'Hilfe und Info › Lizenzen'],
		['/einstellungen/bildnachweise', 'bildnachweise', 'Bildnachweise', 'src/routes/einstellungen/bildnachweise/+page.svelte', 'Hilfe und Info › Bildnachweise'],
		['/datenschutz', 'datenschutz', 'Datenschutzerklärung', 'src/routes/datenschutz/+page.svelte', 'Einstellungen › Datenschutz › Datenschutzerklärung']
	];
	for (const [route, id, titel, q, a] of pages) {
		await page.goto(route);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await page.waitForTimeout(400);
		await S(page, ti, id, titel, 'Seite', route, q, a);
		await S(page, ti, `${id}-ganz`, `${titel}, ganze Seite`, 'Seite', route, q, a, true);
	}
});

test('Datenschutz und Über ohne Anmeldung', async ({ page }, ti) => {
	await clock(page);
	await mockApi(page);
	for (const [route, id, titel, q] of [['/datenschutz', 'datenschutz-abgemeldet', 'Datenschutzerklärung ohne Anmeldung', 'src/routes/datenschutz/+page.svelte'], ['/ueber', 'ueber-abgemeldet', 'Hilfe und Info ohne Anmeldung', 'src/routes/ueber/+page.svelte']]) {
		await page.goto(route);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await page.waitForTimeout(400);
		await S(page, ti, id, titel, 'Seite', route, q, 'Anmelden › Link im Fuß');
	}
});

// ——— Globale Elemente ———

test('AppBanner: Hochladen wartet, nicht geklappt, Hochgeladen', async ({ page }, ti) => {
	const net = { fail: false, hang: true };
	await settings(page, presetRoutines(), { failWrites: () => net.fail });
	// erst hängt das Hochladen (Leiste „wartet“), dann antwortet der Server 503, dann klappt es
	let release;
	const gate = new Promise((r) => (release = r));
	await page.route(/\/api\/(batch|collections\/(sessions|set_logs|cardio_logs)\/records)/, async (r) => {
		if (r.request().method() !== 'GET' && net.hang) await gate;
		return r.fallback();
	});
	await page.evaluate(() => localStorage.setItem('tl-outbox', JSON.stringify([{
		client_id: 'p1', user: 'u1', tplKey: 'gk', doneSets: 0, doneCardio: 0, sessionId: null,
		session: { kind: 'kraft', started: new Date(Date.now() - 2 * 3600e3).toISOString(), duration_min: 60, phase: '', shoulder: 0, rpe: 0, note: '' },
		sets: [{ key: 'bp', set_no: 1, kg: 60, reps: 12 }], cardio: []
	}])));
	await page.goto('/einstellungen');
	const bar = page.getByTestId('upload-bar');
	await bar.waitFor({ timeout: 10000 });
	await page.waitForTimeout(600);
	await S(page, ti, 'banner-hochladen', 'Leiste „Hochladen“ (Einheit wartet)', 'Hinweis', '/einstellungen', 'src/lib/AppBanner.svelte', 'Einheit nicht hochgeladen');
	net.fail = true;
	net.hang = false;
	release();
	await expect(bar).toHaveAttribute('data-state', 'failed', { timeout: 8000 });
	await page.waitForTimeout(300);
	await S(page, ti, 'banner-hochladen-fehler', 'Leiste „Hochladen hat nicht geklappt“ (Erneut versuchen)', 'Hinweis', '/einstellungen', 'src/lib/banner.js', 'Hochladen › Server-Fehler');
	net.fail = false;
	await bar.getByRole('button').click();
	await page.getByTestId('upload-done').waitFor({ timeout: 10000 });
	await hold(page);
	await S(page, ti, 'banner-hochgeladen', 'Leiste „Hochgeladen“', 'Hinweis', '/einstellungen', 'src/lib/AppBanner.svelte', 'Hochladen › Erneut versuchen (geklappt)');
	await page.clock.resume();
});

test('AppBanner: neue Version', async ({ page }, ti) => {
	await settings(page);
	let on = false;
	await page.route('**/_app/version.json', (route) => (on ? route.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: 'neuer-stand' }) }) : route.continue()));
	const quick = page.getByLabel('Gewicht heute in kg');
	await quick.fill('81,4');
	await quick.blur();
	on = true;
	await page.clock.fastForward('01:05');
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
	const bar = page.locator('.tl-banner[data-kind="update"], .tl-banner').filter({ hasText: /Version|Neu laden|Aktualisieren/i }).first();
	if (await bar.waitFor({ timeout: 8000 }).then(() => true, () => false)) await S(page, ti, 'banner-update', 'Leiste „Neue Version“', 'Hinweis', '/', 'src/lib/AppBanner.svelte', 'neue Version erkannt, Neuladen blockiert (Eingabe)');
	else ti.annotations.push({ type: 'luecke', description: 'Update-Leiste nicht erschienen' });
});

test('Celebrate: Meilenstein in der Zusammenfassung', async ({ page }, ti) => {
	await clock(page);
	const at = (d) => new Date(NOW.getTime() - (63 - d) * 86400000).toISOString().slice(0, 10) + ' 15:00:00.000Z';
	const db = await mockApi(page, { preset: presetSessions(Array.from({ length: 9 }, (_, i) => ({ started: at(i), title: 'Kraft' }))) });
	db.user.progress = { v: 1, pauses: [], celebrated: {} };
	await login(page);
	await startRoutine(page);
	await endTraining(page);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page.locator('main.done h1').waitFor();
	const feier = page.getByTestId('milestone-feier');
	await feier.waitFor({ timeout: 10000 });
	await page.waitForTimeout(1200);
	await S(page, ti, 'celebrate', 'Neuer Meilenstein (Feier)', 'Popup', '/einheit', 'src/lib/Celebrate.svelte', 'Einheit beenden › Speichern (10. Einheit)');
});

test('Desktop 1280 px: Einstellungen', async ({ page }, ti) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await settings(page);
	await page.goto('/einstellungen');
	await expect(page.locator('a[href="/einstellungen/training"]')).toBeVisible();
	await page.waitForTimeout(400);
	await S(page, ti, 'desktop-einstellungen', 'Einstellungen am Desktop (1280 px)', 'Seite', '/einstellungen', 'src/routes/einstellungen/+page.svelte', 'Einstellungen bei 1280 px Breite', true);
});

// ——— Gegenprüfung 19. 12. 2026 und weitere Zustände ———

/** Klappt alle zugeklappten Akkordeons in `root` auf (auch verschachtelte), höchstens `max`. */
async function openAll(root, max = 12) {
	for (let n = 0; n < max; n++) {
		const s = root.locator('details:not([open]) > summary').filter({ visible: true }).first();
		if (!(await s.count())) break;
		await s.click();
		await root.page().waitForTimeout(150);
	}
	await still(root.page());
}

// Programmfehler und „Technische Details“ lassen sich ohne Eingriff in die App nicht auslösen: fehlt ein Chunk, lädt
// SvelteKit die Seite neu, statt die Fehlerseite zu zeigen.
test('Fehlerseite: 404', async ({ page }, ti) => {
	await settings(page);
	await page.goto('/gibt-es-nicht');
	await expect(page.locator('main.errpage')).toBeVisible();
	await S(page, ti, 'fehlerseite-404', 'Fehlerseite: Seite nicht gefunden (404)', 'Seite', '/gibt-es-nicht', 'src/routes/+error.svelte', 'Unbekannter Pfad');
});

test('Anmelden: Daten eines anderen Kontos', async ({ page }, ti) => {
	await clock(page);
	const db = await mockApi(page);
	db.otherAccounts = ['u0'];
	await page.goto('/');
	await page.evaluate(() => {
		localStorage.setItem('tl-owner', 'u0');
		localStorage.setItem('tl-activity-outbox', JSON.stringify([{ client_id: 'a-wartet', started: '2026-12-05T08:00:00.000Z', duration_min: 30, type: 'gehen', intensity: 'mittel', km: 0, note: '' }]));
	});
	await page.fill('input[type=email]', 'test@example.at');
	await page.fill('input[type=password]', 'x');
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	await expect(page.getByRole('dialog', { name: 'Wartende Daten verwerfen?' })).toBeVisible();
	await S(page, ti, 'anderes-konto-daten', 'Wartende Daten verwerfen? (anderes Konto)', 'Rückfrage', '/', 'src/routes/+page.svelte', 'Anmelden mit wartenden Daten eines anderen Kontos');
});

test('Passwort vergessen: Info „Verschlüsselte Angaben?“', async ({ page }, ti) => {
	await clock(page);
	await mockApi(page);
	await page.goto('/');
	await page.getByRole('button', { name: 'Passwort vergessen?' }).click();
	await page.getByRole('dialog', { name: 'Passwort vergessen?' }).getByRole('button', { name: 'Ich habe schon einen Code' }).click();
	const fs = page.getByRole('dialog', { name: 'Neues Passwort' });
	await expect(fs).toBeVisible();
	const i = fs.getByRole('button', { name: 'Info: Verschlüsselte Angaben?' });
	await i.scrollIntoViewIfNeeded();
	await i.click();
	await fs.locator('#fg-enc').waitFor();
	await fs.locator('#fg-enc').evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await S(page, ti, 'passwort-vergessen-verschluesselt', 'Passwort vergessen: „Verschlüsselte Angaben?“', 'Popup', '/', 'src/lib/ForgotSheet.svelte', 'Anmelden › Passwort vergessen? › Info');
});

test('Gegenprüfung: Einschränkung – Belastungen, Akkordeons, Verwerfen?', async ({ page }, ti) => {
	await settings(page);
	await page.goto(TR);
	await page.getByRole('button', { name: 'Einschränkung hinzufügen' }).click();
	const sh = page.getByRole('dialog', { name: 'Einschränkung' });
	await expect(sh).toBeVisible();
	await sh.getByRole('radio', { name: 'Schulter', exact: true }).click();
	await page.waitForTimeout(300);
	const bi = sh.getByRole('button', { name: /^(Info|Warum): Belastungen/ }).first();
	if (await bi.count()) {
		await bi.scrollIntoViewIfNeeded();
		await bi.click();
		await page.waitForTimeout(300);
		await S(page, ti, 'einschraenkung-belastungen-info', 'Einschränkung: Info „Belastungen“', 'Popup', TR, 'src/lib/RestrictionSheet.svelte', 'Einschränkung › Schulter › Info an Belastungen');
		await bi.click();
	}
	await openAll(sh);
	await sh.locator('summary', { hasText: 'Weitere Belastungen' }).first().evaluate((e) => e.scrollIntoView({ block: 'start' })).catch(() => {});
	await S(page, ti, 'einschraenkung-akkordeons', 'Einschränkung: „Weitere Belastungen“ und „Notiz (optional)“ aufgeklappt', 'Akkordeon', TR, 'src/lib/RestrictionSheet.svelte', 'Einschränkung › Weitere Belastungen, Notiz');
	const note = sh.locator('textarea').first();
	if (await note.count()) {
		await note.fill('Nach Physio nur leicht');
		await sh.locator('[data-sheet-close], button:has-text("Abbrechen")').first().click();
		if (await page.locator('[data-sheet-discard]').waitFor({ timeout: 3000 }).then(() => true, () => false)) await S(page, ti, 'einschraenkung-verwerfen', 'Einschränkung verwerfen? (im Sheet)', 'Rückfrage', TR, 'src/lib/BottomSheet.svelte', 'Einschränkung › Notiz eingeben › Abbrechen');
	}
});

test('Gegenprüfung: Trainingsprofil – Hinweise Einwilligung, verworfen, fällt schwer, Reihenfolge', async ({ page }, ti) => {
	const p = presetNewAccount({ standard: true });
	await settings(page, { ...p, user: { ...p.user, profile: { sex: 'm', birth_year: 1985, weight_kg: 98, height_cm: 172 } } });
	await page.goto(TR);
	await expect(page.getByText('Alle Fragen sind freiwillig.')).toBeVisible();
	const give = page.getByRole('button', { name: 'Einwilligen' }).first();
	if (await give.count()) {
		await give.scrollIntoViewIfNeeded();
		await hold(page);
		await give.click();
		await page.locator('[data-undo-toast]').waitFor({ timeout: 5000 });
		await S(page, ti, 'trainingsprofil-einwilligung-erteilt', 'Trainingsprofil: Hinweis „Gesundheitsangaben: Einwilligung erteilt“', 'Hinweis', TR, TQ, 'Trainingsprofil › Einschränkungen › Einwilligen');
		await page.clock.resume();
	}
	const ease = page.locator('details#q-ease');
	await ease.locator(':scope > summary').click();
	await toView(ease);
	const auto = ease.getByRole('button', { name: 'Nicht nötig' });
	if (await auto.count()) {
		await hold(page);
		await auto.click();
		await page.locator('[data-undo-toast]').waitFor({ timeout: 5000 });
		await S(page, ti, 'trainingsprofil-reihenfolge-wie-immer', 'Trainingsprofil: Hinweis „Reihenfolge wieder wie immer“', 'Hinweis', `${TR}#q-ease`, TQ, 'Was fällt schwer? › automatisch an (BMI ≥ 30) › Nicht nötig');
		await page.clock.resume();
		await page.waitForTimeout(400);
	}
	const sw = ease.getByRole('switch').first();
	await hold(page);
	await sw.click();
	await page.locator('[data-undo-toast]').waitFor({ timeout: 5000 });
	await S(page, ti, 'trainingsprofil-faellt-schwer', 'Trainingsprofil: Hinweis „Am Boden: fällt schwer / kein Problem“', 'Hinweis', `${TR}#q-ease`, TQ, 'Was fällt schwer? › Schalter');
	await page.clock.resume();
	await ease.locator(':scope > summary').click();
	const exp = page.locator('details#q-exp');
	await exp.locator(':scope > summary').click();
	await exp.locator('[role=radio], button').filter({ hasText: /Monate|Jahre/ }).first().click();
	await page.locator('.savebar').waitFor();
	await hold(page);
	await page.locator('.savebar').getByRole('button', { name: 'Verwerfen' }).click();
	await page.locator('[data-undo-toast]').waitFor({ timeout: 5000 });
	await S(page, ti, 'trainingsprofil-verworfen', 'Trainingsprofil: „… verworfen. Einschränkungen sind schon gespeichert.“', 'Hinweis', TR, TQ, 'Trainingsprofil › Änderung › Verwerfen');
	await page.clock.resume();
});

test('Gegenprüfung: Verschlüsselung, Datenschutz, Hilfe und Info – Akkordeons', async ({ page }, ti) => {
	await settings(page);
	await page.goto(SR);
	await expect(page.getByRole('heading', { level: 1, name: 'Verschlüsselung' })).toBeVisible();
	for (const t of ['Was wird verschlüsselt?', 'Was ist mit Sicherungen?']) {
		const s = page.locator('main summary', { hasText: t }).first();
		if (!(await s.count())) continue;
		await s.scrollIntoViewIfNeeded();
		await s.click();
		await page.waitForTimeout(200);
	}
	await still(page);
	await page.locator('main summary', { hasText: 'Was wird verschlüsselt?' }).first().evaluate((e) => e.scrollIntoView({ block: 'start' })).catch(() => {});
	await S(page, ti, 'verschluesselung-akkordeons', 'Verschlüsselung: „Was wird verschlüsselt?“ und „Was ist mit Sicherungen?“', 'Akkordeon', SR, SQ, 'Verschlüsselung › Akkordeons', true);
	await page.goto('/datenschutz');
	const neu = page.locator('main summary', { hasText: /^Neu in Fassung/ }).first();
	await neu.scrollIntoViewIfNeeded();
	await neu.click();
	await still(page);
	await neu.evaluate((e) => { e.scrollIntoView({ block: 'start' }); scrollBy(0, -64); });
	await S(page, ti, 'datenschutz-neu-in-fassung', 'Datenschutz: „Neu in Fassung …“ aufgeklappt', 'Akkordeon', '/datenschutz', 'src/routes/datenschutz/+page.svelte', 'Datenschutz › Neu in Fassung');
	await page.goto('/ueber');
	const q = page.locator('main summary', { hasText: 'Quellen' }).first();
	await q.scrollIntoViewIfNeeded();
	await q.click();
	await still(page);
	await q.evaluate((e) => { e.scrollIntoView({ block: 'start' }); scrollBy(0, -64); });
	await S(page, ti, 'ueber-quellen', 'Hilfe und Info: „Quellen“ aufgeklappt', 'Akkordeon', '/ueber', 'src/routes/ueber/+page.svelte', 'Hilfe und Info › Quellen');
});

test('Gegenprüfung: Willkommen – Warum je Frage, Akkordeons, Dein Plan', async ({ page }, ti) => {
	await clock(page);
	await mockApi(page, { preset: presetNewAccount() });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/willkommen$/);
	const R = '/willkommen';
	const main = page.locator('main.ob');
	const bar = page.locator('.ob-bar');
	const next = (name = 'Weiter') => bar.getByRole('button', { name, exact: true }).click();
	const h1 = (name) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
	await next('Los geht’s');
	await h1('Über dich');
	await openAll(main);
	await S(page, ti, 'willkommen-ueber-dich-mehr', 'Über dich: „Mehr angeben: Taille, Ruhepuls“ aufgeklappt', 'Akkordeon', R, 'src/routes/willkommen/StepAbout.svelte', 'Über dich › Mehr angeben', true);
	await page.getByLabel('Geburtsjahr').fill('1985');
	await page.getByRole('radio', { name: 'Mann' }).click();
	await page.getByLabel('Gewicht').fill('98');
	await page.getByLabel(/^Größe/).first().fill('172');
	await next();
	await h1('Erfahrung und Zeit');
	await page.getByRole('radio', { name: /Weniger als 6 Monate/ }).click();
	const why = main.getByRole('button', { name: /^Warum/ }).first();
	await why.click();
	await page.waitForTimeout(300);
	await S(page, ti, 'willkommen-warum', 'Willkommen: Warum je Frage (Blase)', 'Popup', R, 'src/routes/willkommen/StepTraining.svelte', 'Erfahrung und Zeit › Info an der Frage');
	await why.click();
	await openAll(main);
	await S(page, ti, 'willkommen-erfahrung-mehr', 'Erfahrung und Zeit: Akkordeons aufgeklappt (Arbeit sitzend?, Tage und Minuten ändern)', 'Akkordeon', R, 'src/routes/willkommen/StepTraining.svelte', 'Erfahrung und Zeit › Akkordeons', true);
	await next();
	await h1('Deine Ziele');
	await page.getByRole('button', { name: 'Gesundheit' }).click();
	await page.getByRole('button', { name: 'Kraft' }).click().catch(() => {});
	await openAll(main);
	await S(page, ti, 'willkommen-ziele-mehr', 'Deine Ziele: Akkordeons aufgeklappt (Wie wichtig?, Etwas besonders trainieren?)', 'Akkordeon', R, 'src/routes/willkommen/StepGoals.svelte', 'Deine Ziele › Akkordeons', true);
	await next();
	await h1('Gesundheitsangaben');
	await next('Einwilligen');
	await h1('Gesundheit');
	await page.getByRole('radio', { name: 'Nein' }).click();
	await page.getByRole('button', { name: 'Keine', exact: true }).click();
	await next();
	await h1('Dein Plan');
	const pp = 'src/lib/PlanPreview.svelte';
	for (const [name, id, titel] of [['Warum: Deine Ziele', 'willkommen-plan-warum-ziele', 'Dein Plan: „Warum: Deine Ziele“'], ['Warum: Reihenfolge der Übungen', 'willkommen-plan-warum-reihenfolge', 'Dein Plan: „Warum: Reihenfolge der Übungen“']]) {
		const b = main.getByRole('button', { name, exact: true });
		if (!(await b.count())) continue;
		await b.scrollIntoViewIfNeeded();
		await b.click();
		await expect(page.getByRole('dialog')).toBeVisible();
		await page.waitForTimeout(300);
		await S(page, ti, id, titel, 'Sheet', R, pp, `Dein Plan › ${name}`);
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog')).toHaveCount(0);
	}
	await openAll(main, 20);
	await S(page, ti, 'willkommen-plan-aufgeklappt', 'Dein Plan: alle Akkordeons aufgeklappt (Routinen, Weitere Hinweise, So trainierst du, Sätze, Plan-Check)', 'Akkordeon', R, pp, 'Dein Plan › alle Akkordeons', true);
	const ex = main.locator('.pp-i').filter({ hasNotText: 'x' }).last();
	const exw = main.getByRole('button', { name: /^Warum: / }).filter({ hasNot: page.locator('[data-ease-line]') }).last();
	const target = (await exw.count()) ? exw : ex;
	await target.scrollIntoViewIfNeeded();
	await target.click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.waitForTimeout(300);
	await S(page, ti, 'willkommen-plan-warum-uebung', 'Dein Plan: „Warum: <Übung>“', 'Sheet', R, pp, 'Dein Plan › Routine › Übung › Info');
});

test('AppBanner: Einheit läuft', async ({ page }, ti) => {
	await settings(page);
	await startRoutine(page);
	await page.locator('section.step').waitFor();
	await page.goto('/einstellungen');
	await page.getByTestId('live-bar').waitFor({ timeout: 8000 });
	await S(page, ti, 'banner-einheit-laeuft', 'Leiste „Einheit läuft“ (andere Seite)', 'Hinweis', '/einstellungen', 'src/lib/AppBanner.svelte', 'laufende Einheit › andere Seite');
});

test('Einstellungen: Körperprofil ausgefüllt mit Tagesbedarf', async ({ page }, ti) => {
	const p = presetRoutines();
	await settings(page, { ...p, user: { ...p.user, profile: { sex: 'm', birth_year: 1985, weight_kg: 84, height_cm: 180 } } });
	await openSet(page, 'koerper');
	await page.waitForTimeout(400);
	await S(page, ti, 'einstellungen-koerperprofil-ausgefuellt', 'Körperprofil ausgefüllt mit Tagesbedarf', 'Zustand', '/einstellungen/koerper', 'src/routes/einstellungen/koerper/+page.svelte', 'Einstellungen › Körperprofil (ausgefüllt)', true);
});

// ——— Offene Zeilen der Landkarte (19. 12. 2026) ———

test('Einstellungen: Scheiben › Alte Einträge prüfen', async ({ page }, ti) => {
	const seed = loadSeed();
	const exId = (key) => seed.exercises.find((e) => e.key === key).id;
	const gk = seed.templates.find((t) => t.key === 'gk');
	await settings(page, { ...presetRoutines(),
		sessions: [
			{ id: 's1', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-12-11T16:00:00.000Z', duration_min: 60, volume_kg: 0, shoulder: 1, client_id: 'c1' },
			{ id: 's2', template: gk.id, kind: 'kraft', phase: 'a', started: '2026-12-08T16:00:00.000Z', duration_min: 60, volume_kg: 0, shoulder: 1, client_id: 'c2' }
		],
		set_logs: [
			{ id: 'l1', session: 's1', exercise: exId('kh_bank'), set_no: 1, kg: 32, reps: 10 },
			{ id: 'l2', session: 's1', exercise: exId('kh_bank'), set_no: 2, kg: 32, reps: 9 },
			{ id: 'l3', session: 's2', exercise: exId('kh_bank'), set_no: 1, kg: 16, reps: 10 }
		],
		cardio_logs: []
	});
	await page.goto('/verlauf'); // füllt den Auswertungsstand
	await expect(page.getByRole('heading', { level: 1, name: 'Verlauf' })).toBeVisible();
	const acc = await openSet(page, 'scheiben');
	await expect(acc.locator('[data-review-list]')).toBeVisible();
	await acc.locator('[data-review-list]').evaluate((e) => e.scrollIntoView({ block: 'center' }));
	await S(page, ti, 'scheiben-alte-eintraege-markierung', 'Scheiben: Markierung „Alte Einträge prüfen“', 'Zustand', '/einstellungen/scheiben', 'src/routes/einstellungen/scheiben/+page.svelte', 'Einstellungen › Scheiben (Einträge vor dem Gewichtsbezug)');
	await acc.locator('[data-review-list]').getByRole('button', { name: /Bankdrücken \(Kurzhantel\)/ }).click();
	await expect(page.getByRole('dialog', { name: 'Alte Einträge prüfen' })).toBeVisible();
	await S(page, ti, 'scheiben-alte-eintraege', 'Alte Einträge prüfen (aus den Einstellungen)', 'Sheet', '/einstellungen/scheiben', 'src/lib/LoadRefReview.svelte (einstellungen/scheiben/+page.svelte)', 'Scheiben › Alte Einträge prüfen › Übung');
});

test('Passwort vergessen: neues Passwort gesetzt', async ({ page }, ti) => {
	await clock(page);
	const f = presetFriend();
	await mockApi(page, { preset: { ...f, user: { ...f.user, onboarding: { v: 1, state: 'later', hide: true } }, resetCodes: [{ code: 'ZX4K7Q2M', expires: '2027-01-31T10:00:00Z' }] } });
	await page.goto('/');
	await page.fill('input[type=email]', 'freund@example.at');
	await page.getByRole('button', { name: 'Passwort vergessen?' }).click();
	await page.getByRole('dialog', { name: 'Passwort vergessen?' }).getByRole('button', { name: 'Ich habe schon einen Code' }).click();
	const fs = page.getByRole('dialog', { name: 'Neues Passwort' });
	await fs.getByLabel('Code').fill('ZX4K-7Q2M');
	await fs.getByLabel('Neues Passwort').fill('neues-passwort-1');
	await fs.getByRole('button', { name: 'Passwort setzen' }).click();
	await expect(page.getByText('Neues Passwort gespeichert. Andere Geräte sind abgemeldet.')).toBeVisible();
	await hold(page);
	await S(page, ti, 'passwort-neu-gesetzt', 'Passwort vergessen: „Neues Passwort gespeichert“', 'Hinweis', '/', 'src/lib/ForgotSheet.svelte', 'Passwort setzen mit gültigem Code');
	await page.clock.resume();
});

test('Registrieren ohne Netz und mit Wartendem eines anderen Kontos', async ({ page, context }, ti) => {
	await regDb(page);
	await page.goto('/registrieren');
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await expect(page.getByText('Konto anlegen geht nur mit Netz.')).toBeVisible();
	await S(page, ti, 'registrieren-ohne-netz', 'Konto anlegen ohne Netz', 'Zustand', '/registrieren', 'src/routes/registrieren/+page.svelte', 'Registrieren ohne Netz');
	await context.setOffline(false);

	await page.goto('/');
	await page.evaluate(() => {
		localStorage.setItem('tl-owner', 'u1');
		localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'w1', user: 'u1', session: { started: new Date().toISOString(), kind: 'kraft' }, sets: [], cardio: [] }]));
	});
	await page.goto('/registrieren#code=7KQ4-M2XD');
	await page.getByLabel('E-Mail').fill('sam@example.at');
	await page.locator('#rg-pw').fill('geheim-12345');
	await page.locator('label[data-consent=a]').click();
	await page.getByRole('button', { name: 'Konto anlegen' }).click();
	await expect(page.getByRole('dialog', { name: 'Wartende Daten verwerfen?' })).toBeVisible();
	await S(page, ti, 'registrieren-anderes-konto', 'Konto anlegen: Wartende Daten verwerfen? (anderes Konto)', 'Rückfrage', '/registrieren', 'src/routes/registrieren/+page.svelte', 'Konto anlegen auf einem Gerät mit Wartendem');
});

test('Willkommen: Schritt „Deine Daten“ ohne Netz', async ({ page }, ti) => {
	await clock(page);
	let off = false;
	await mockApi(page, { preset: presetDashboard(), offline: () => off });
	await loginOnly(page);
	await expect(page).toHaveURL(/\/einwilligung/);
	off = true;
	// Stand der Einwilligung auf dem Gerät unbekannt (Spiegel gelöscht), kein Netz: dann fragt das Onboarding selbst
	await page.evaluate(() => { localStorage.removeItem('tl-consent'); Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }); dispatchEvent(new Event('offline')); });
	await navLink(page, '/willkommen');
	await expect(page).toHaveURL(/\/willkommen/);
	const bar = page.locator('.ob-bar');
	for (let i = 0; i < 3 && !(await page.getByText('Einwilligen geht nur mit Netz.').count()); i++) {
		await bar.locator('button.primary').click();
		await still(page);
	}
	await expect(page.getByText('Einwilligen geht nur mit Netz.')).toBeVisible();
	await S(page, ti, 'willkommen-daten-ohne-netz', 'Willkommen › Deine Daten (Schritt „daten“, ohne Netz)', 'Seite', '/willkommen', 'src/routes/willkommen/StepData.svelte', 'Onboarding ohne Netz, Einwilligung unbekannt');
});

test('Willkommen: Neustart (Wochenplan ersetzen)', async ({ page }, ti) => {
	await settings(page);
	await page.goto('/willkommen?neustart=neu');
	const bar = page.locator('.ob-bar');
	await bar.locator('button.primary').waitFor();
	await S(page, ti, 'willkommen-neustart', 'Onboarding-Neustart: erster Schritt', 'Seite', '/willkommen?neustart=neu', 'src/routes/willkommen/StepTraining.svelte', 'Trainingsprofil › Plan neu vorschlagen');
	for (let i = 0; i < 10 && !(await page.getByTestId('replace-note').count()); i++) {
		const radio = page.locator('main [role=radiogroup]').first();
		if (await radio.count() && !(await radio.locator('[aria-checked=true]').count())) await radio.getByRole('radio').first().click();
		await bar.locator('button.primary').click();
		await still(page);
	}
	await expect(page.getByTestId('replace-note')).toBeVisible();
	await S(page, ti, 'willkommen-neustart-ersetzen', 'Onboarding-Neustart: „Wochenplan ersetzen“', 'Seite', '/willkommen?neustart=neu', 'src/routes/willkommen/StepPlan.svelte', 'Plan neu vorschlagen › Dein Plan');
});

test('Verschlüsselung: inzwischen auf anderem Gerät eingerichtet, nicht verfügbar', async ({ page }, ti) => {
	await clock(page);
	const db = await vaultLogin(page, vaultPreset());
	await page.goto('/einstellungen/sicherheit');
	await page.getByRole('button', { name: 'Verschlüsselung einrichten' }).click();
	await page.getByLabel('Passphrase', { exact: true }).fill(PASS);
	await page.getByLabel('Passphrase wiederholen').fill(PASS);
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByRole('heading', { name: 'Schreib diesen Code auf' })).toBeVisible({ timeout: 30000 });
	const blocks = await page.locator('.codeblocks li span').allTextContents();
	const n = Number((await page.getByText(/^Zur Kontrolle: Block \d abtippen/).textContent()).match(/Block (\d)/)[1]);
	await page.getByLabel('Ich habe den Code sicher notiert').check();
	await page.getByLabel(/^Zur Kontrolle: Block \d abtippen/).fill(blocks[n - 1]);
	Object.assign(db.user, { e2e_on: true, crypt: VEC.crypt, enc_profile: blobOf('profile') });
	await page.getByRole('button', { name: 'Verschlüsselung einschalten' }).click();
	await expect(page.locator('.tl-msg--info')).toContainText('auf einem anderen Gerät eingerichtet');
	await top(page);
	await S(page, ti, 'sicherheit-anderes-geraet', 'Verschlüsselung: inzwischen auf einem anderen Gerät eingerichtet', 'Zustand', '/einstellungen/sicherheit', 'src/routes/einstellungen/sicherheit/+page.svelte', 'Einrichten, während ein anderes Gerät schneller war');

	await page.addInitScript(() => Object.defineProperty(window, 'isSecureContext', { configurable: true, get: () => false }));
	await page.reload();
	await expect(page.getByText('Verschlüsselung geht in diesem Browser nicht.').first()).toBeVisible();
	await S(page, ti, 'sicherheit-nicht-verfuegbar', 'Verschlüsselung nicht verfügbar (ohne WebCrypto)', 'Zustand', '/einstellungen/sicherheit', 'src/routes/einstellungen/sicherheit/+page.svelte', 'Browser ohne WebCrypto bzw. ohne sichere Verbindung');
});

test('AppBanner: Anmeldung abgelaufen („Neu anmelden“)', async ({ page }, ti) => {
	await settings(page);
	// Der letzte Versuch scheiterte mit 401 (Stand im Eintrag); neue Versuche hängen, damit er stehen bleibt
	await page.route(/\/api\/(batch|collections\/(sessions|set_logs|cardio_logs)\/records)/, (r) => (r.request().method() === 'GET' ? r.fallback() : new Promise(() => {})));
	await page.evaluate(() => localStorage.setItem('tl-outbox', JSON.stringify([{
		client_id: 'p1', user: 'u1', tplKey: 'gk', doneSets: 0, doneCardio: 0, sessionId: null,
		session: { kind: 'kraft', started: new Date(Date.now() - 2 * 3600e3).toISOString(), duration_min: 60, phase: '', shoulder: 0, rpe: 0, note: '' },
		sets: [{ key: 'bp', set_no: 1, kg: 60, reps: 12 }], cardio: [], error: 'The request requires valid record authorization token.', errorStatus: 401
	}])));
	await page.goto('/einstellungen');
	const bar = page.getByTestId('upload-bar');
	await expect(bar).toHaveAttribute('data-state', 'auth', { timeout: 10000 });
	await page.waitForTimeout(300);
	await S(page, ti, 'banner-neu-anmelden', 'Leiste „Anmeldung abgelaufen · Neu anmelden“', 'Hinweis', '/einstellungen', 'src/lib/AppBanner.svelte', 'Hochladen mit abgelaufener Anmeldung');
});

// ——— Native und Browser-Funktionen mit Stubs wie in tests/e2e (hr, health, push, zustaende) ———

/** iPhone-App mit gekoppeltem Pulsgurt (sendet „62“) und Apple Health (noch nicht verbunden). */
async function fakeNative(page) {
	await page.addInitScript(() => {
		window.Capacitor = { isNativePlatform: () => true };
		window.__tlHaptic = async () => {};
		localStorage.setItem('tl-hr-device', JSON.stringify({ id: 'H10-1', name: 'Polar H10 ABCD1234' }));
		const listeners = { hr: [], status: [] };
		let iv = null;
		let cur = 'disconnected';
		const emit = (st) => {
			cur = st;
			listeners.status.forEach((f) => f({ state: st, name: 'Polar H10' }));
			if (st === 'connected' && !iv) iv = setInterval(() => listeners.hr.forEach((f) => f({ bpm: 62, t: Date.now() })), 500);
			if (st !== 'connected') { clearInterval(iv); iv = null; }
		};
		window.__tlSystem = { openSettings: async () => {} };
		window.__tlHeartRate = {
			scan: async () => ({ devices: [{ id: 'H10-1', name: 'Polar H10 ABCD1234' }] }),
			connect: async () => emit('connected'),
			disconnect: async () => { clearInterval(iv); iv = null; },
			addListener: async (ev, f) => { listeners[ev].push(f); return { remove: () => { listeners[ev] = listeners[ev].filter((x) => x !== f); } }; },
			startRecording: async () => {},
			getSamples: async () => ({ t: [], bpm: [] }),
			stopRecording: async () => ({ t: [], bpm: [] }),
			status: async () => ({ state: cur, recording: false, count: 0 })
		};
		window.__tlHealth = {
			isAvailable: async () => ({ available: true }),
			requestAuthorization: async () => ({ ok: true, canWrite: true }),
			saveWorkout: async () => ({ saved: true }),
			latestWeight: async () => ({ kg: 84.63, date: Date.parse('2026-12-12T07:00:00Z') })
		};
	});
}

test('Einstellungen (iPhone-App): Pulsgurt gekoppelt, Ruhepuls messen, Apple Health verbinden', async ({ page }, ti) => {
	await fakeNative(page);
	await clock(page);
	const db = await mockApi(page, { preset: presetRoutines() });
	db.user.profile = { sex: 'm', birth_year: 1986, weight_kg: 90 };
	await login(page);
	const acc = await openSet(page, 'puls');
	const belt = acc.locator('#pulsgurt');
	await expect(belt.getByRole('button', { name: 'Ruhepuls messen' })).toBeEnabled();
	await toView(belt);
	await S(page, ti, 'einstellungen-pulsgurt-gekoppelt', 'Pulsgurt und Health: Gurt gekoppelt, Health verbinden', 'Zustand', '/einstellungen/puls', 'src/routes/einstellungen/puls/+page.svelte', 'iPhone-App › Einstellungen › Pulsgurt und Health (Gurt gekoppelt)');
	await belt.getByRole('button', { name: 'Ruhepuls messen' }).click();
	await expect(belt).toContainText('Ruhig sitzen');
	await S(page, ti, 'einstellungen-ruhepuls-messen', 'Pulsgurt › Ruhepuls messen (Ruhig sitzen …)', 'Zustand', '/einstellungen/puls', 'src/routes/einstellungen/puls/+page.svelte', 'Pulsgurt und Health › Ruhepuls messen');
	await belt.getByRole('button', { name: 'Abbrechen' }).click();
	const health = acc.locator('#apple-health');
	await expect(health.getByRole('button', { name: 'Mit Health verbinden' })).toBeVisible();
	await health.getByRole('button', { name: 'Mit Health verbinden' }).click();
	await S(page, ti, 'einstellungen-health-erklaerung', 'Apple Health: Erklärung vor dem Systemdialog', 'Zustand', '/einstellungen/puls', 'src/lib/PermissionCard.svelte', 'Pulsgurt und Health › Mit Health verbinden');
	await health.getByRole('button', { name: 'Weiter' }).click();
	await expect(health.getByRole('button', { name: 'Gewicht übernehmen' })).toBeVisible();
	await toView(health);
	await S(page, ti, 'einstellungen-health-verbunden', 'Apple Health verbunden mit Gewicht zum Übernehmen', 'Zustand', '/einstellungen/puls', 'src/routes/einstellungen/puls/+page.svelte', 'Pulsgurt und Health › Mit Health verbinden');
});

test('Einstellungen (iPhone-App): Erklärung vor Bluetooth und vor Mitteilungen', async ({ page }, ti) => {
	await fakeNative(page);
	await page.addInitScript(() => {
		localStorage.removeItem('tl-hr-device');
		window.Capacitor = {
			isNativePlatform: () => true,
			getPlatform: () => 'ios',
			PluginHeaders: [{ name: 'LocalNotifications', methods: ['checkPermissions', 'requestPermissions', 'schedule', 'getPending', 'cancel'].map((name) => ({ name, rtype: 'promise' })).concat({ name: 'addListener', rtype: 'callback' }) }],
			nativePromise: async (_plugin, method) => ({ checkPermissions: { display: 'prompt' }, getPending: { notifications: [] } })[method] || {},
			nativeCallback: () => 'id'
		};
	});
	await settings(page);
	let acc = await openSet(page, 'puls');
	await acc.getByRole('button', { name: 'Pulsgurt koppeln' }).click();
	await expect(acc.getByRole('group', { name: 'Pulsgurt koppeln' })).toBeVisible();
	await S(page, ti, 'einstellungen-pulsgurt-erklaerung', 'Pulsgurt: Erklärung vor der Frage nach Bluetooth', 'Hinweis', '/einstellungen/puls', 'src/lib/PermissionCard.svelte', 'iPhone-App › Pulsgurt und Health › Pulsgurt koppeln');
	acc = await openSet(page, 'mitteilungen');
	await acc.getByRole('button', { name: 'Mitteilungen einschalten' }).click();
	await expect(acc.getByRole('group', { name: 'Mitteilungen einschalten' })).toBeVisible();
	await S(page, ti, 'einstellungen-mitteilungen-erklaerung', 'Mitteilungen: Erklärung vor der Frage von iOS', 'Hinweis', '/einstellungen/mitteilungen', 'src/lib/PermissionCard.svelte', 'iPhone-App › Mitteilungen › Mitteilungen einschalten');
});

test('Einstellungen: Mitteilungen aktiv (Test senden, Arten, Uhrzeiten)', async ({ page }, ti) => {
	// Installierte Web-App mit Web Push (tests/e2e/push.spec.js); die Landkarte sperrt Service Worker, der Stub bringt ihn mit
	await page.addInitScript(() => {
		let state = 'default';
		Object.defineProperty(Notification, 'permission', { get: () => state, configurable: true });
		Notification.requestPermission = async () => (state = 'granted');
		const real = window.matchMedia.bind(window);
		window.matchMedia = (q) => (q.includes('standalone') ? { matches: true, addEventListener() {}, removeEventListener() {} } : real(q));
		if (!('PushManager' in window)) window.PushManager = function PushManager() {};
		let current = null;
		const sub = {
			endpoint: 'https://push.example/geraet-1',
			options: {},
			toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'p', auth: 'a' } }; },
			async unsubscribe() { current = null; return true; }
		};
		const reg = { pushManager: { getSubscription: async () => current, subscribe: async () => (current = sub) } };
		Object.defineProperty(navigator, 'serviceWorker', {
			value: { ready: Promise.resolve(reg), getRegistration: async () => reg, register: async () => reg, addEventListener() {}, removeEventListener() {}, controller: null },
			configurable: true
		});
	});
	await settings(page);
	const acc = await openSet(page, 'mitteilungen');
	await acc.getByRole('button', { name: 'Mitteilungen einschalten' }).click();
	await expect(acc.getByText('Aktiv auf diesem Gerät', { exact: true })).toBeVisible();
	await acc.getByRole('button', { name: 'Test senden' }).click();
	await expect(acc.getByText('Gesendet an 1 Gerät.')).toBeVisible();
	await toView(acc);
	await S(page, ti, 'einstellungen-mitteilungen-aktiv', 'Mitteilungen aktiv (Test gesendet)', 'Zustand', '/einstellungen/mitteilungen', 'src/routes/einstellungen/mitteilungen/+page.svelte', 'installierte Web-App › Mitteilungen einschalten › Test senden');
	await S(page, ti, 'einstellungen-mitteilungen-aktiv-ganz', 'Mitteilungen aktiv mit Arten und Uhrzeiten (ganze Seite)', 'Zustand', '/einstellungen/mitteilungen', 'src/routes/einstellungen/mitteilungen/+page.svelte', 'installierte Web-App › Mitteilungen einschalten', true);
});

test('Fehlerseite: unerwarteter Fehler mit „Technische Details“', async ({ page }, ti) => {
	// wie tests/e2e/zustaende.spec.js: das Modul der nächsten Seite wirft beim Laden (Build: /_app/immutable/nodes/, vite dev: generierte Knoten)
	let broken = false;
	await settings(page);
	await page.route(/\/_app\/immutable\/nodes\/|\/\.svelte-kit\/generated\/(?:(?:dev|build)\/)?client(-optimized)?\/nodes\//, (route) => (broken ? route.fulfill({ contentType: 'text/javascript', body: "throw new Error('Testfehler beim Laden');" }) : route.fallback()));
	broken = true;
	await page.locator('nav.tabbar').getByRole('link', { name: 'Einstellungen' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Unerwarteter Fehler' })).toBeVisible();
	await page.getByText('Technische Details').click();
	await expect(page.locator('main[data-error="error"] pre')).toContainText('Testfehler beim Laden');
	await S(page, ti, 'fehlerseite-technische-details', 'Fehlerseite: unerwarteter Fehler, Technische Details aufgeklappt', 'Akkordeon', '/einstellungen', 'src/routes/+error.svelte', 'Programmfehler beim Laden einer Seite › Technische Details');
});
