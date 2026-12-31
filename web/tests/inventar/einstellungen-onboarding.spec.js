// Inventar „einstellungen-onboarding“ (Prüfdurchgang 14. 12. 2026): fehlende Zustände aus Einstellungen, Onboarding,
// Einwilligung, Registrierung und Fehlerseite. Nur für Prüfbilder, kein Teil von test:e2e.
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, loginOnly, presetRoutines, presetNewAccount, presetDashboard, presetAskPrivacy } from '../helpers/mock-api.js';

const OUT = process.env.INVENTAR_OUT || 'build-stats/inventar-einstellungen-onboarding';
mkdirSync(OUT, { recursive: true });

async function snap(page, name, { full = true } = {}) {
	const dir = `${OUT}/${test.info().project.name}`;
	mkdirSync(dir, { recursive: true });
	await page.waitForTimeout(450);
	await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
	await page.screenshot({ path: `${dir}/${name}--erster-blick.png` });
	if (full) {
		const css = await page.addStyleTag({ content: 'nav.tabbar{position:static!important}' });
		await page.screenshot({ path: `${dir}/${name}--light.png`, fullPage: true });
		await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
		await page.waitForTimeout(150);
		await page.screenshot({ path: `${dir}/${name}--dark.png`, fullPage: true });
		await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
		await css.evaluate((e) => e.remove());
	}
	const text = await page.evaluate(() => document.body.innerText);
	const aria = await page.evaluate(() => [...document.querySelectorAll('[aria-label]')].map((e) => `${e.tagName.toLowerCase()}: ${e.getAttribute('aria-label')}`).join('\n'));
	writeFileSync(`${dir}/${name}.txt`, `${page.url()}\n\n${text}\n\n--- aria-label ---\n${aria}\n`);
}

test.describe.configure({ mode: 'parallel' });

const ACC = ['koerperprofil', 'puls', 'studio', 'tipps', 'mitteilungen', 'darstellung', 'anmeldung', 'freunde', 'datenschutz', 'daten', 'konto-loeschen'];

test('Einstellungen: jedes Akkordeon einzeln offen', async ({ page }) => {
	test.setTimeout(240_000);
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	for (const id of ACC) {
		await page.goto('/einstellungen');
		await page.locator('details#studio').waitFor();
		await page.waitForLoadState('networkidle').catch(() => {});
		const d = page.locator(`details#${id}`);
		if (!(await d.count())) continue;
		await d.locator('summary').first().click();
		await page.waitForTimeout(300);
		await d.scrollIntoViewIfNeeded();
		await snap(page, `acc-${id}`);
	}
});

test('Einstellungen: Sheets', async ({ page }) => {
	test.setTimeout(180_000);
	await mockApi(page, { preset: presetRoutines() });
	await login(page);
	await page.goto('/einstellungen');
	await page.locator('details#anmeldung summary').click();
	await page.getByRole('button', { name: 'Passwort ändern' }).click();
	await snap(page, 'sheet-passwort', { full: false });
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	await page.goto('/einstellungen');
	await page.locator('details#konto-loeschen summary').click();
	await page.locator('details#konto-loeschen').getByRole('button', { name: 'Konto löschen' }).click();
	await snap(page, 'sheet-konto-loeschen', { full: false });
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	await page.goto('/einstellungen');
	await page.getByRole('button', { name: 'Bug oder Idee melden' }).first().click();
	await snap(page, 'sheet-melden', { full: false });
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	await page.goto('/einstellungen');
	await page.locator('details#datenschutz summary').click();
	await snap(page, 'datenschutz-offen');
});

test('Einstellungen offline und Abmelden mit wartenden Daten', async ({ page, context }) => {
	test.setTimeout(180_000);
	let off = false;
	await mockApi(page, { preset: presetRoutines(), offline: () => off });
	await login(page);
	await page.goto('/einstellungen');
	await page.locator('details#studio').waitFor();
	await page.waitForLoadState('networkidle').catch(() => {});
	off = true;
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await snap(page, 'einstellungen-offline');
	// Körperprofil offline ändern → wartet; Abmelden fragt dann
	await page.locator('details#koerperprofil summary').click();
	await page.locator('#birth-year').fill('1980');
	await page.waitForTimeout(1200);
	await snap(page, 'koerperprofil-offline-geaendert');
	await page.locator('.logout button').click();
	await page.waitForTimeout(800);
	await snap(page, 'sheet-abmelden', { full: false });
	// Fehlerseite ohne Netz: Seite, deren Code noch nicht geladen ist
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	await page.evaluate(() => { const a = document.createElement('a'); a.href = '/einstellungen/bildnachweise'; a.id = 'x-go'; a.textContent = 'go'; document.body.append(a); });
	await page.locator('#x-go').click();
	await page.waitForTimeout(1500);
	await snap(page, 'fehler-offline');
});

test('Onboarding: jeder Schritt bis Fertig', async ({ page }) => {
	test.setTimeout(240_000);
	await mockApi(page, { preset: presetNewAccount() });
	await loginOnly(page);
	await page.waitForURL(/willkommen/);
	await page.waitForTimeout(600);
	await snap(page, 'ob-00-willkommen');
	const primary = page.locator('.ob-bar button.primary');
	for (let i = 1; i <= 9; i++) {
		const step = await page.locator('main.ob').getAttribute('data-step');
		if (step === 'fertig') break;
		if (step === 'gesundheit') {
			await page.getByRole('button', { name: 'Hinzufügen' }).click().catch(() => {});
			await page.waitForTimeout(600);
			await snap(page, `ob-${String(i).padStart(2, '0')}-einschraenkung-sheet`, { full: false });
			await page.keyboard.press('Escape');
			await page.waitForTimeout(400);
		}
		if (step === 'ueber') {
			await primary.click();
			await page.waitForTimeout(300);
		}
		if (step === 'training') {
			// Info-Blase
			await page.getByRole('button', { name: 'Warum: Erfahrung' }).click().catch(() => {});
		}
		if (step === 'ziele') {
			await page.locator('main.ob details summary').first().click().catch(() => {});
		}
		await snap(page, `ob-${String(i).padStart(2, '0')}-${step}`);
		await primary.click();
		await page.waitForTimeout(800);
		if (step === 'plan') { await page.waitForTimeout(800); }
	}
	await snap(page, 'ob-99-fertig');
});

test('Onboarding Plan offline und Rahmen offen', async ({ page, context }) => {
	test.setTimeout(180_000);
	await mockApi(page, { preset: presetNewAccount({ onboarding: { state: 'started', step: 'plan' } }) });
	await loginOnly(page);
	await page.goto('/willkommen');
	await page.waitForTimeout(1500);
	await page.locator('main.ob details summary').filter({ hasText: 'Tage und Minuten ändern' }).click().catch(() => {});
	await snap(page, 'ob-plan-rahmen');
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await snap(page, 'ob-plan-offline');
});

test('Einwilligung: Pflicht, Angebot, neue Fassung', async ({ browser }) => {
	test.setTimeout(180_000);
	const shots = [['required', presetDashboard()], ['offer', presetAskPrivacy()],
		['policy', { ...presetRoutines(), consent: [{ kind: 'a', given: true, text: 'a1', policy: 11, source: 'onboarding', at: '2026-12-01T10:00:00Z' }, { kind: 'b', given: true, text: 'b1', policy: 11, source: 'onboarding', at: '2026-12-01T10:00:00Z' }] }]];
	for (const [name, preset] of shots) {
		const ctx = await browser.newContext({ ...test.info().project.use });
		const page = await ctx.newPage();
		await mockApi(page, { preset });
		await loginOnly(page);
		await page.waitForTimeout(2500);
		if (!/einwilligung/.test(page.url())) await page.goto('/einwilligung?erneut');
		await page.waitForTimeout(1000);
		await snap(page, `einwilligung-${name}`);
		await ctx.close();
	}
});

test('Registrieren: Code, Formular, Fehler', async ({ page }) => {
	test.setTimeout(180_000);
	const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString();
	const db = await mockApi(page, { preset: { regCodes: [{ code: '7KQ4M2XD', inviter: 'Lena', expires: inDays(10) }, { code: 'ABCD2345', inviter: '', expires: inDays(-1) }] } });
	db.about = { ...db.about, operator_ok: true };
	await page.goto('/registrieren');
	await page.locator('#rg-code').fill('abcd-2345');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await page.waitForTimeout(600);
	await snap(page, 'reg-code-abgelaufen');
	await page.locator('#rg-code').fill('12');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await snap(page, 'reg-code-kurz');
	await page.goto('/');
	await page.goto('/registrieren#code=7kq4-m2xd');
	await page.locator('main.reg[data-step=form]').waitFor();
	await page.waitForTimeout(800);
	await snap(page, 'reg-formular');
	await page.locator('label[data-consent=a]').click();
	await page.getByRole('button', { name: 'Konto anlegen' }).click();
	await snap(page, 'reg-formular-fehler');
});

test('Startseite abgemeldet: Anmeldefehler und Passwort vergessen', async ({ page }) => {
	test.setTimeout(120_000);
	await mockApi(page);
	await page.goto('/');
	await page.fill('input[type=email]', 'test@example.at');
	await page.fill('input[type=password]', 'falsch');
	await page.click('button:text-is("Anmelden")');
	await snap(page, 'login-fehler');
});
