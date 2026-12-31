// Inventar für Prüfdurchgänge (docs/pruefkatalog.md): jede Seite und die wichtigsten Zustände als Bild und Text.
// Kein Test im engeren Sinn: läuft nur über `npm run inventar`, schreibt nach INVENTAR_OUT (Vorgabe build-stats/inventar).
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, loginOnly, presetRoutines, presetNewAccount, presetSessions, startRoutine, endTraining } from '../helpers/mock-api.js';
import { SETTINGS_PAGES } from '../../src/lib/settingsRoutes.js';

const OUT = process.env.INVENTAR_OUT || 'build-stats/inventar';
mkdirSync(OUT, { recursive: true });
const MODES = (process.env.INVENTAR_MODES || 'light,dark').split(',');

const ago = (d, h = 17) => { const t = new Date(Date.now() - d * 86400e3); t.setHours(h, 0, 0, 0); return t.toISOString(); };
function richPreset() {
	const base = presetRoutines();
	const list = [];
	for (let w = 0; w < 6; w++) {
		const bump = (6 - w) * 2.5;
		list.push({ started: ago(w * 7 + 2), kind: 'kraft', title: 'Ganzkörper · Kraft', duration_min: 55, shoulder: w % 3, rpe: 7, sets: [
			{ key: 'bp', kg: 60 + bump, reps: 12 }, { key: 'bp', kg: 60 + bump, reps: 11 },
			{ key: 'br', kg: 40 + bump, reps: 12 }, { key: 'br', kg: 40 + bump, reps: 10 },
			{ key: 'kz', kg: 30, reps: 8 }, { key: 'plk', seconds: 45 }
		], cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 8 }] });
		list.push({ started: ago(w * 7 + 4), kind: 'ausdauer', title: 'Mittwoch · Ausdauer', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 35 }] });
	}
	return { ...base, ...presetSessions(list), body_log: undefined };
}

// Akkordeons über ihre Zusammenfassung öffnen (Disclosure hält `open` gebunden; DOM-Attribut allein reicht nicht).
async function openAll(page) {
	for (let i = 0; i < 40; i++) {
		const s = page.locator('details:not([open]) > summary:visible').first();
		if (!(await s.count())) break;
		await s.click().catch(() => {});
		await page.waitForTimeout(150);
	}
}

async function snap(page, name) {
	const dir = `${OUT}/${test.info().project.name}`;
	mkdirSync(dir, { recursive: true });
	await page.waitForLoadState('networkidle').catch(() => {});
	await page.waitForTimeout(400);
	await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
	await page.screenshot({ path: `${dir}/${name}--erster-blick.png` });
	const css = await page.addStyleTag({ content: 'nav.tabbar{position:static!important}' });
	for (const mode of test.info().project.name === 'iphone12' ? MODES : ['light']) {
		await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' });
		await page.waitForTimeout(150);
		await page.screenshot({ path: `${dir}/${name}--${mode}.png`, fullPage: true });
	}
	await css.evaluate((e) => e.remove());
	const text = await page.evaluate(() => document.body.innerText);
	const aria = await page.evaluate(() => [...document.querySelectorAll('[aria-label]')].map((e) => `${e.tagName.toLowerCase()}: ${e.getAttribute('aria-label')}`).join('\n'));
	writeFileSync(`${dir}/${name}.txt`, `${page.url()}\n\n${text}\n\n--- aria-label ---\n${aria}\n`);
}

const ROUTES = ['/', '/verlauf', '/verlauf?tab=uebung&u=bp', '/einheiten', '/plan', '/plan/routine?id=own_gk', '/plan/uebungen', '/plan/aktualisieren',
	'/koerper', '/koerper/aktivitaet', '/koerper/fotos', '/einstellungen', ...SETTINGS_PAGES, '/einstellungen/training', '/einstellungen/sicherheit',
	'/einstellungen/bildnachweise', '/ueber', '/ueber/lizenzen', '/datenschutz', '/auswertung'];
const slug = (r) => r.replace(/^\//, '').replace(/[/?&=]/g, '_') || 'start';

test.describe.configure({ mode: 'parallel' });

test('abgemeldet', async ({ page }) => {
	await mockApi(page);
	for (const r of ['/', '/registrieren', '/datenschutz']) { await page.goto(r); await snap(page, `abgemeldet-${slug(r)}`); }
});

test('Bestandskonto mit Daten: alle Seiten', async ({ page }) => {
	test.setTimeout(240_000);
	await mockApi(page, { preset: richPreset() });
	await login(page);
	for (const r of ROUTES) { await page.goto(r); await snap(page, `daten-${slug(r)}`); }
});

test('Einstellungen aufgeklappt', async ({ page }) => {
	test.setTimeout(120_000);
	await mockApi(page, { preset: richPreset() });
	await login(page);
	for (const r of SETTINGS_PAGES) { await page.goto(r); await openAll(page); await snap(page, `daten-${slug(r)}-offen`); }
	await page.goto('/einstellungen/training');
	await openAll(page);
	await snap(page, 'daten-training-offen');
	await page.goto('/verlauf');
	await openAll(page);
	await snap(page, 'daten-verlauf-offen');
});

test('neues Konto: Onboarding und leere Zustände', async ({ page }) => {
	test.setTimeout(180_000);
	await mockApi(page, { preset: presetNewAccount() });
	await loginOnly(page);
	await page.waitForURL(/willkommen/);
	await snap(page, 'neu-willkommen-1');
	for (let i = 2; i <= 8; i++) {
		const next = page.locator('main button.primary, main [data-slot=button]').filter({ hasText: /weiter|los|übernehmen|starten|fertig/i }).first();
		if (!(await next.count())) break;
		await next.click().catch(() => {});
		await page.waitForTimeout(500);
		await snap(page, `neu-willkommen-${i}`);
	}
});

test('neues Konto mit Standardplan: leere Seiten', async ({ page }) => {
	test.setTimeout(180_000);
	await mockApi(page, { preset: presetNewAccount({ standard: true }) });
	await login(page);
	for (const r of ['/', '/verlauf', '/einheiten', '/plan', '/koerper', '/koerper/fotos', '/einstellungen']) { await page.goto(r); await snap(page, `leer-${slug(r)}`); }
});

test('Einheit: Ablauf, Sheets, Abschluss, Zusammenfassung', async ({ page }) => {
	test.setTimeout(240_000);
	await mockApi(page, { preset: richPreset() });
	await login(page);
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	await snap(page, 'einheit-1-start');
	for (const [btn, name] of [[/Übersicht/, 'uebersicht'], [/Steuerung öffnen/, 'steuerung']]) {
		const b = page.getByRole('button', { name: btn }).first();
		if (await b.count()) { await b.click(); await page.waitForTimeout(500); await snap(page, `einheit-sheet-${name}`); await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
	}
	const more = page.getByRole('button', { name: /^Mehr zu / }).first();
	if (await more.count()) { await more.click(); await page.waitForTimeout(500); await snap(page, 'einheit-sheet-mehr'); await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
	for (let i = 2; i <= 6; i++) {
		const next = page.getByRole('button', { name: /^Weiter: nächster Schritt/ }).first();
		if (!(await next.count())) break;
		await next.click().catch(() => {});
		await page.waitForTimeout(500);
		await snap(page, `einheit-${i}`);
	}
	await endTraining(page);
	await snap(page, 'einheit-abschluss');
	await openAll(page);
	await snap(page, 'einheit-abschluss-offen');
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page.locator('main.done h1').waitFor();
	await snap(page, 'einheit-gespeichert');
});

test('Zustände: offline und Fehlerseite', async ({ page, context }) => {
	let off = false;
	await mockApi(page, { preset: richPreset(), offline: () => off });
	await login(page);
	off = true;
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await snap(page, 'zustand-offline-start');
	off = false;
	await context.setOffline(false);
	await page.goto('/gibt-es-nicht');
	await snap(page, 'zustand-404');
});
