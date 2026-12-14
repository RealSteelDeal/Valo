// Gegenprüfung „wege“: ganze Nutzerwege als Bildfolge (nur Inventar, kein Test im engeren Sinn).
// Start: INVENTAR_OUT=build-stats/gegen-wege npx playwright test -c playwright.inventar.config.js tests/inventar/wege.spec.js --project=iphone12 --reporter=line
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, loginOnly, presetRoutines, presetNewAccount, presetSessions, endTraining } from '../helpers/mock-api.js';

const OUT = process.env.INVENTAR_OUT || 'build-stats/gegen-wege';
mkdirSync(OUT, { recursive: true });
test.use({ timezoneId: 'Europe/Vienna', locale: 'de-AT' });

async function snap(page, name, { full = true } = {}) {
	const dir = `${OUT}/${test.info().project.name}`;
	mkdirSync(dir, { recursive: true });
	await page.waitForTimeout(450);
	await page.screenshot({ path: `${dir}/${name}--erster-blick.png` });
	if (full) {
		const css = await page.addStyleTag({ content: 'nav.tabbar{position:static!important}' }).catch(() => null);
		await page.screenshot({ path: `${dir}/${name}--light.png`, fullPage: true });
		await css?.evaluate((e) => e.remove()).catch(() => {});
	}
	const text = await page.evaluate(() => document.body.innerText).catch(() => '');
	const aria = await page.evaluate(() => [...document.querySelectorAll('[aria-label]')].map((e) => `${e.tagName.toLowerCase()}: ${e.getAttribute('aria-label')}`).join('\n')).catch(() => '');
	writeFileSync(`${dir}/${name}.txt`, `${page.url()}\n\n${text}\n\n--- aria-label ---\n${aria}\n`);
}

const PLAN = [
	{ day: 1, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false },
	{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'own_mi', optional: true },
	{ day: 5, time: '16:00', kind: 'kraft', routine: 'own_gk', optional: false }
];
const at = (iso, sets, extra = {}) => ({ started: iso, kind: 'kraft', title: 'Ganzkörper · Krafttag', duration_min: 55, shoulder: 1, rpe: 7, sets, cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 8 }], ...extra });
const SETS = (kg) => [{ key: 'bp', kg, reps: 12 }, { key: 'bp', kg, reps: 11 }, { key: 'lz', kg: 35, reps: 12 }, { key: 'br', kg: 30, reps: 12 }];
function stock(extra = []) {
	const p = presetRoutines();
	p.user.notify = { ...p.user.notify, plan: PLAN };
	const hist = [at('2026-11-23T15:00:00Z', SETS(55)), at('2026-11-27T15:00:00Z', SETS(57.5)), at('2026-11-30T15:00:00Z', SETS(57.5)),
		{ started: '2026-12-02T07:00:00Z', kind: 'ausdauer', title: 'Mittwoch · Ausdauer', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 35 }] },
		at('2026-12-04T15:00:00Z', SETS(60)), at('2026-12-07T15:00:00Z', SETS(60)), at('2026-12-11T15:00:00Z', SETS(60)), ...extra];
	return { ...p, ...presetSessions(hist), body_log: undefined };
}

async function stepThrough(page, prefix) {
	for (let i = 1; i <= 24; i++) {
		await snap(page, `${prefix}-${String(i).padStart(2, '0')}`, { full: false });
		const sets = page.locator('main article.it[data-type=sets]');
		const n = await sets.count();
		let rested = false;
		for (let k = 0; k < n; k++) {
			const card = sets.nth(k);
			const name = (await card.locator('h3').first().innerText()).trim();
			const kg = page.locator(`[aria-label="Gewicht ${name}"]`).first();
			if (await kg.count() && !(await kg.inputValue())) await kg.fill('20', { timeout: 3000 }).catch(() => {});
			const reps = page.locator(`[aria-label="Wiederholungen ${name}"]`).first();
			if (await reps.count() && !(await reps.inputValue())) await reps.fill('12', { timeout: 3000 }).catch(() => {});
			const s1 = card.locator('[aria-label="Satz 1"][aria-pressed="false"]').first();
			if (await s1.count()) { await s1.click({ timeout: 3000 }).catch(() => {}); }
			if (!rested && (await page.locator('.rest.show').count())) {
				rested = true;
				await snap(page, `${prefix}-${String(i).padStart(2, '0')}-pause`, { full: false });
				await page.locator('.rest').getByRole('button', { name: /^Weiter/ }).first().click({ timeout: 3000 }).catch(() => {});
				await page.waitForTimeout(300);
			}
		}
		const checks = page.locator('main article.it [aria-label="Erledigt"][aria-pressed="false"]');
		for (let k = 0; k < Math.min(await checks.count(), 6); k++) await checks.first().click({ timeout: 3000 }).catch(() => {});
		if (n || (await checks.count())) await snap(page, `${prefix}-${String(i).padStart(2, '0')}-b`, { full: false });
		if (await page.locator('.rest.show').count()) await page.locator('.rest').getByRole('button', { name: /^Weiter/ }).first().click({ timeout: 3000 }).catch(() => {});
		const next = page.locator('.stepnav .nav.next:not(.endbtn)');
		if (!(await next.count())) break;
		if (await page.locator('.rest.show').count()) await page.locator('.rest').getByRole('button', { name: /^Weiter/ }).first().click({ timeout: 3000 }).catch(() => {});
		const ok = await next.click({ timeout: 5000 }).then(() => true).catch(() => false);
		if (!ok) { await snap(page, `${prefix}-${String(i).padStart(2, '0')}-haengt`, { full: false }); break; }
		await page.waitForTimeout(300);
	}
}

test('W1 neues Konto: Onboarding bis Verlauf', async ({ page }) => {
	test.setTimeout(300_000);
	await page.clock.install({ time: new Date('2026-12-14T07:30:00Z') });
	const db = await mockApi(page, { preset: presetNewAccount() });
	await page.goto('/');
	await snap(page, 'w1-00-anmelden');
	await loginOnly(page);
	await page.waitForURL(/willkommen/);
	const bar = page.locator('.ob-bar');
	await snap(page, 'w1-01-willkommen');
	await bar.getByRole('button', { name: 'Los geht’s' }).click();
	await snap(page, 'w1-02-ueber-dich');
	await page.getByLabel('Geburtsjahr').fill('1985');
	await page.getByRole('radio', { name: 'Mann' }).click();
	await page.getByLabel('Gewicht').fill('92');
	await page.getByLabel('Größe').fill('180');
	await snap(page, 'w1-02b-ueber-dich-ausgefuellt', { full: false });
	await bar.getByRole('button', { name: 'Weiter', exact: true }).click();
	await snap(page, 'w1-03-training');
	await page.getByRole('radio', { name: /Weniger als 6 Monate/ }).click();
	await bar.getByRole('button', { name: 'Weiter', exact: true }).click();
	await snap(page, 'w1-04-ziele');
	await page.getByRole('button', { name: 'Gesundheit' }).click();
	await bar.getByRole('button', { name: 'Weiter', exact: true }).click();
	await snap(page, 'w1-05-gesundheitsangaben');
	await bar.getByRole('button', { name: 'Einverstanden', exact: true }).click();
	await snap(page, 'w1-06-gesundheit');
	await page.getByRole('radio', { name: 'Nein' }).click();
	await page.getByRole('button', { name: 'Keine', exact: true }).click();
	await bar.getByRole('button', { name: 'Weiter', exact: true }).click();
	await page.locator('[data-plan-preview]').waitFor();
	await snap(page, 'w1-07-plan');
	await bar.getByRole('button', { name: 'Plan übernehmen' }).click();
	await page.getByRole('heading', { level: 1, name: 'Dein Plan steht' }).waitFor();
	await snap(page, 'w1-08-plan-steht');
	await page.waitForTimeout(5500);
	await snap(page, 'w1-08b-plan-steht-nach-toast', { full: false });
	await bar.locator('button.primary').click();
	await page.waitForURL(/einheit|\/$/);
	await page.waitForTimeout(800);
	await snap(page, 'w1-09-nach-plan-steht');
	if (!/einheit/.test(page.url())) {
		await page.locator('.today-card button.primary, .today-card [data-slot=button]').first().click().catch(() => {});
		await page.waitForURL(/einheit/).catch(() => {});
	}
	await stepThrough(page, 'w1-10-einheit');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	await endTraining(page);
	await snap(page, 'w1-11-abschluss');
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await snap(page, 'w1-12-gespeichert');
	await page.getByRole('link', { name: 'Fertig' }).click();
	await page.waitForURL(/\/$/);
	await snap(page, 'w1-13-start-danach');
	writeFileSync(`${OUT}/w1-db.json`, JSON.stringify({ sessions: db.sessions, sets: db.set_logs.map(({ expand, ...x }) => x), cardio: db.cardio_logs, summary: await page.evaluate(() => localStorage.getItem('tl-summary')) }, null, 1));
	await page.goto('/verlauf');
	await snap(page, 'w1-14-verlauf');
	await page.goto('/verlauf?tab=einheiten');
	await snap(page, 'w1-15-verlauf-einheiten');
	await page.goto('/koerper');
	await snap(page, 'w1-16-koerper');
	await page.goto('/plan');
	await snap(page, 'w1-17-plan');
});

const DAYS = {
	'mo-trainingstag': '2026-12-14T08:00:00Z',
	'mo-abend-offen': '2026-12-14T19:30:00Z',
	'di-verpasst': '2026-12-15T08:00:00Z',
	'mi-ausdauer-optional': '2026-12-16T06:00:00Z',
	'do-ruhetag': '2026-12-17T08:00:00Z',
	'so-wochenende': '2026-12-20T18:00:00Z'
};
for (const [name, iso] of Object.entries(DAYS)) {
	test(`W2 Bestandskonto ${name}`, async ({ page }) => {
		test.setTimeout(120_000);
		await page.clock.install({ time: new Date(iso) });
		// Do/So: Montag erledigt; Mi: Mo erledigt; Di: Mo verpasst
		const extra = name.startsWith('di') || name.startsWith('mo') ? [] : [at('2026-12-14T15:00:00Z', SETS(62.5))];
		if (name.startsWith('so')) extra.push(at('2026-12-18T15:00:00Z', SETS(62.5)));
		await mockApi(page, { preset: stock(extra) });
		await login(page);
		await snap(page, `w2-${name}`);
	});
}

test('W2 Bestandskonto Mo nach erledigtem Training (gleicher Tag)', async ({ page }) => {
	test.setTimeout(180_000);
	await page.clock.install({ time: new Date('2026-12-14T15:00:00Z') });
	await mockApi(page, { preset: stock() });
	await login(page);
	await snap(page, 'w2-mo-1-vorher');
	await page.locator('.today-card').getByRole('button', { name: /starten$/ }).first().click();
	await page.waitForURL(/einheit/);
	await snap(page, 'w2-mo-2-einheit-start', { full: false });
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	await snap(page, 'w2-mo-3-uebersicht', { full: false });
	await page.getByRole('dialog', { name: 'Übersicht' }).locator('.ovrow', { hasText: 'Beinpresse' }).first().click();
	await page.waitForTimeout(500);
	await snap(page, 'w2-mo-4-kraft-vorbelegt', { full: false });
	await page.locator('main article.it[data-type=sets]').first().locator('[aria-label="Satz 1"]').click();
	await snap(page, 'w2-mo-5-satz1-pause', { full: false });
	await page.clock.fastForward('01:40');
	await snap(page, 'w2-mo-6-pause-endet', { full: false });
	await page.clock.fastForward('01:00');
	await snap(page, 'w2-mo-7-pause-ueberzeit', { full: false });
	await endTraining(page);
	await snap(page, 'w2-mo-8-abschluss');
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await snap(page, 'w2-mo-9-gespeichert');
	await page.getByRole('link', { name: 'Fertig' }).click();
	await page.waitForURL(/\/$/);
	await snap(page, 'w2-mo-10-start-erledigt');
	await page.goto('/verlauf');
	await snap(page, 'w2-mo-11-verlauf');
	await page.goto('/plan');
	await snap(page, 'w2-mo-12-plan');
});

test('W3 Körper: Gewicht und Ziel, dann Start und Verlauf', async ({ page }) => {
	test.setTimeout(180_000);
	await page.clock.install({ time: new Date('2026-12-15T07:00:00Z') });
	await mockApi(page, { preset: stock() });
	await login(page);
	await snap(page, 'w3-1-start-vorher');
	await page.goto('/koerper');
	await snap(page, 'w3-2-koerper-leer');
	const kg = page.getByLabel(/^Gewicht/).first();
	if (await kg.count()) { await kg.fill('91,4'); await snap(page, 'w3-3-eingetippt', { full: false }); }
	const save = page.getByRole('button', { name: /eintragen|speichern/i }).first();
	if (await save.count()) { await save.click(); await snap(page, 'w3-4-gespeichert'); }
	const goal = page.getByRole('button', { name: /Ziel/ }).first();
	if (await goal.count()) {
		await goal.click();
		await snap(page, 'w3-5-ziel-sheet', { full: false });
		const field = page.getByRole('dialog').getByLabel(/Ziel/).first();
		if (await field.count()) await field.fill('85');
		const ok = page.getByRole('dialog').getByRole('button', { name: /speichern|übernehmen/i }).first();
		if (await ok.count()) await ok.click();
		await snap(page, 'w3-6-nach-ziel');
	}
	await page.goto('/');
	await snap(page, 'w3-7-start-danach');
	await page.goto('/verlauf');
	await snap(page, 'w3-8-verlauf-danach');
});

test('W4 Bearbeiten und Nachtragen', async ({ page }) => {
	test.setTimeout(180_000);
	await page.clock.install({ time: new Date('2026-12-15T07:00:00Z') });
	await mockApi(page, { preset: stock() });
	await login(page);
	await page.goto('/verlauf?tab=einheiten');
	await snap(page, 'w4-1-einheiten');
	await page.locator('.list a').first().click();
	await page.waitForTimeout(600);
	await snap(page, 'w4-2-einheit-offen');
	const edit = page.getByRole('link', { name: /Bearbeiten/ }).or(page.getByRole('button', { name: /Bearbeiten/ })).first();
	if (await edit.count()) { await edit.click(); await page.waitForTimeout(600); await snap(page, 'w4-3-bearbeiten'); }
	const w = page.getByLabel('Gewicht Beinpresse Satz 1');
	if (await w.count()) { await w.fill('65'); }
	const save = page.getByRole('button', { name: /Änderungen speichern|speichern/i }).first();
	if (await save.count()) { await save.click(); await page.waitForTimeout(800); await snap(page, 'w4-4-nach-speichern'); }
	await page.goto('/verlauf?tab=einheiten');
	await page.getByRole('link', { name: 'Nachtragen: Einheit' }).click();
	await page.waitForTimeout(500);
	await snap(page, 'w4-5-nachtragen-1');
	await page.getByLabel('Datum und Startzeit').fill('2026-12-14T17:00').catch(() => {});
	await page.getByRole('button', { name: 'Weiter' }).click().catch(() => {});
	await page.waitForTimeout(500);
	await snap(page, 'w4-6-nachtragen-2');
	await page.getByRole('button', { name: 'Einheit speichern' }).click().catch(() => {});
	await page.waitForTimeout(800);
	await snap(page, 'w4-7-nachtragen-fertig');
	await page.goto('/');
	await snap(page, 'w4-8-start-danach');
});

test('W5 Offline speichern, warten, wieder online', async ({ page, context }) => {
	test.setTimeout(180_000);
	await page.clock.install({ time: new Date('2026-12-14T15:00:00Z') });
	let off = false;
	await mockApi(page, { preset: stock(), offline: () => off });
	await login(page);
	await page.locator('.today-card').getByRole('button', { name: /starten$/ }).first().click();
	await page.getByRole('button', { name: /Steuerung öffnen/ }).waitFor();
	off = true;
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await snap(page, 'w5-1-einheit-offline', { full: false });
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	await page.getByRole('dialog', { name: 'Übersicht' }).locator('.ovrow', { hasText: 'Beinpresse' }).first().click();
	await page.waitForTimeout(400);
	await page.locator('main article.it[data-type=sets]').first().locator('[aria-label="Satz 1"]').click();
	await snap(page, 'w5-2-satz-offline', { full: false });
	await endTraining(page);
	await snap(page, 'w5-3-abschluss-offline');
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.waitForTimeout(1200);
	await snap(page, 'w5-4-gespeichert-offline');
	const fertig = page.getByRole('link', { name: 'Fertig' });
	if (await fertig.count()) await fertig.click();
	await page.waitForTimeout(800);
	await snap(page, 'w5-5-start-offline');
	await page.locator('nav a[href="/verlauf"]').first().click();
	await page.waitForTimeout(800);
	await snap(page, 'w5-6a-verlauf-offline');
	await page.getByRole('tab', { name: 'Einheiten' }).or(page.getByRole('link', { name: 'Einheiten' })).first().click().catch(() => {});
	await page.waitForTimeout(800);
	await snap(page, 'w5-6-verlauf-offline');
	off = false;
	await context.setOffline(false);
	await page.evaluate(() => dispatchEvent(new Event('online')));
	await page.waitForTimeout(3000);
	await snap(page, 'w5-7-verlauf-online');
	await page.locator('nav a[href="/"]').first().click();
	await page.waitForTimeout(1500);
	await snap(page, 'w5-8-start-online');
});
