// Bedienungsprüfung Start und Plan (docs/pruefkatalog.md, Abschnitt I; Wege S1–S7, P1–P8 aus dem Wege-Inventar).
// Kein Test im engeren Sinn: zählt Tipps, Bildschirme/Sheets, Scrollen und legt Bilder ab.
// Start: npx playwright test -c playwright.bedienung.config.js tests/inventar/bedienung-start-plan.spec.js --reporter=line
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, loginOnly, presetRoutines, presetNewAccount, presetSessions } from '../helpers/mock-api.js';

const OUT = 'build-stats/bedienung/start-plan';
test.describe.configure({ mode: 'parallel' });

const dir = () => { const d = `${OUT}/${test.info().project.name}`; mkdirSync(d, { recursive: true }); return d; };
async function snap(page, name) {
	await page.waitForTimeout(450);
	await page.screenshot({ path: `${dir()}/${name}.png` });
	const text = await page.evaluate(() => document.body.innerText).catch(() => '');
	writeFileSync(`${dir()}/${name}.txt`, `${page.url()}\n\n${text}\n`);
}

/** Weg mit Zählung: jeder tap/fill zählt 1, Bildschirme = verschiedene Pfade, Sheets = geöffnete Dialoge. */
function way(page, id, task) {
	const w = { id, task, taps: 0, steps: [], paths: new Set(), sheets: new Set(), scroll: false, notes: [] };
	const vp = () => page.viewportSize();
	async function where(loc) {
		await loc.waitFor({ state: 'visible', timeout: 8000 });
		const b = await loc.boundingBox({ timeout: 3000 }).catch(() => null);
		const tb = page.locator('nav.tabbar');
		const tabbar = (await tb.count()) ? await tb.first().boundingBox({ timeout: 2000 }).catch(() => null) : null;
		const inBar = await loc.evaluate((e) => !!e.closest('nav.tabbar')).catch(() => false);
		const sheetOpen = await loc.evaluate((e) => !!e.closest('[role=dialog]')).catch(() => false);
		const barAtBottom = tabbar && tabbar.width > tabbar.height && tabbar.y > vp().height / 2;
		const bottom = barAtBottom && !sheetOpen ? tabbar.y : vp().height;
		const inView = !!b && b.y >= 0 && (b.y + b.height <= bottom + 1 || (inBar && b.y + b.height <= vp().height + 1));
		return { b, inView };
	}
	async function record(kind, loc, label) {
		const { b, inView } = await where(loc);
		if (!inView) w.scroll = true;
		const s = { kind, label, inView, y: b ? Math.round(b.y) : null, h: b ? Math.round(b.height) : null, w: b ? Math.round(b.width) : null, lowerHalf: b ? b.y + b.height / 2 > vp().height / 2 : null };
		w.steps.push(s);
		w.taps++;
		return s;
	}
	async function after() {
		await page.waitForTimeout(350);
		w.paths.add(new URL(page.url()).pathname);
		const titles = await page.locator('[role=dialog]:visible').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || e.querySelector('h2')?.textContent || 'Sheet')).catch(() => []);
		titles.forEach((t) => w.sheets.add(t.trim()));
	}
	return {
		w,
		start: async () => { w.paths.add(new URL(page.url()).pathname); },
		tap: async (loc, label) => { await record('tap', loc, label); try { await loc.click({ timeout: 10000 }); } catch (e) { w.notes.push(`Klick „${label}“ hing: ${String(e.message || e).split('\n').filter((l) => /intercept|stable|visible|viewport|retrying/.test(l)).slice(0, 3).join(' / ')}`); await loc.click({ force: true, timeout: 5000 }).catch(() => {}); } await after(); },
		fill: async (loc, value, label) => { await record('fill', loc, `${label} = ${value}`); await loc.fill(value); await after(); },
		note: (t) => w.notes.push(t),
		done: () => {
			const r = { ...w, paths: [...w.paths], sheets: [...w.sheets], screens: w.paths.size + w.sheets.size };
			writeFileSync(`${dir()}/${id}.json`, JSON.stringify(r, null, 1));
			return r;
		}
	};
}

// Bestand: Plan Mo Kraft 16:00, Mi Ausdauer 08:00 (Bonus), Fr Kraft 16:00; Verlauf seit Ende November
const at = (iso, sets, extra = {}) => ({ started: iso, kind: 'kraft', title: 'Ganzkörper · Krafttag', template: 'own_gk', duration_min: 55, shoulder: 1, rpe: 7, sets, cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 8 }], ...extra });
const SETS = (kg) => [{ key: 'bp', kg, reps: 12 }, { key: 'bp', kg, reps: 11 }, { key: 'lz', kg: 35, reps: 12 }, { key: 'br', kg: 30, reps: 12 }];
function stock(extra = []) {
	const p = presetRoutines();
	const hist = [at('2026-11-23T15:00:00Z', SETS(55)), at('2026-11-27T15:00:00Z', SETS(57.5)), at('2026-11-30T15:00:00Z', SETS(57.5)),
		{ started: '2026-12-02T07:00:00Z', kind: 'ausdauer', title: 'Mittwoch · Ausdauer', template: 'own_mi', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 35 }] },
		at('2026-12-04T15:00:00Z', SETS(60)), at('2026-12-07T15:00:00Z', SETS(60)), at('2026-12-11T15:00:00Z', SETS(60)), ...extra];
	return { ...p, ...presetSessions(hist) };
}
const clock = (page, iso) => page.clock.install({ time: new Date(iso) });

// ---------------- Start ----------------

test('S1 geplante Einheit starten (Mo 9:00)', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	await snap(page, 's1-01-start');
	const W = way(page, 'S1', 'Geplante Einheit starten');
	await W.start();
	await W.tap(page.getByRole('button', { name: 'Starten: Ganzkörper · Krafttag' }), 'Starten');
	await page.waitForURL(/einheit/);
	await snap(page, 's1-02-einheit');
	W.done();
});

test('S1b spät am Abend (Mo 20:30) und Nochmal starten', async ({ page }) => {
	await clock(page, '2026-12-14T19:30:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	await snap(page, 's1b-01-spaet');
	const W = way(page, 'S1b', 'Geplante Einheit spät starten (Planzeit vorbei)');
	await W.start();
	await W.tap(page.getByRole('button', { name: 'Starten: Ganzkörper · Krafttag' }), 'Starten');
	await page.waitForURL(/einheit/);
	W.done();
});

test('S1c erledigt: Nochmal starten', async ({ page }) => {
	await clock(page, '2026-12-14T19:30:00Z');
	await mockApi(page, { preset: stock([at('2026-12-14T15:00:00Z', SETS(62.5))]) });
	await login(page);
	await snap(page, 's1c-01-erledigt');
	const W = way(page, 'S1c', 'Erledigte Routine nochmal starten');
	await W.start();
	await W.tap(page.getByRole('button', { name: /^Nochmal starten/ }), 'Nochmal starten');
	await page.waitForURL(/einheit/);
	W.done();
});

test('S1d Ruhetag: nächste Einheit vorziehen (Do)', async ({ page }) => {
	await clock(page, '2026-12-17T08:00:00Z');
	await mockApi(page, { preset: stock([at('2026-12-14T15:00:00Z', SETS(62.5))]) });
	await login(page);
	await snap(page, 's1d-01-ruhetag');
	const W = way(page, 'S1d', 'Am Ruhetag nächste Einheit vorziehen');
	await W.start();
	await W.tap(page.getByRole('button', { name: /^Heute vorziehen/ }), 'Heute vorziehen');
	await page.waitForURL(/einheit/);
	W.done();
});

test('S2 andere Routine starten', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	const W = way(page, 'S2', 'Andere (nicht geplante) Routine starten');
	await W.start();
	await W.tap(page.getByTestId('other-routine'), 'Schnellzugriff „Andere Routine starten“');
	await page.waitForURL(/plan/);
	await page.waitForTimeout(600);
	const box = await page.locator('#routinen').boundingBox();
	W.note(`#routinen nach dem Sprung: y=${Math.round(box?.y ?? -1)} (Viewport ${page.viewportSize().height})`);
	await snap(page, 's2-01-plan-routinen');
	await W.tap(page.getByRole('button', { name: 'Mittwoch · Ausdauer starten' }), 'Play „Mittwoch · Ausdauer“');
	await page.waitForURL(/einheit/);
	W.done();
});

test('S3 ausgefallenen Tag umplanen (Di und Do)', async ({ page }) => {
	await clock(page, '2026-12-15T08:30:00Z');
	const db = await mockApi(page, { preset: stock() });
	await login(page);
	await snap(page, 's3-01-di-start');
	const W = way(page, 'S3', 'Ausgefallenen Montag umplanen (Di)');
	await W.start();
	const other = page.getByRole('button', { name: 'Anderer Tag oder auslassen' });
	const row = page.getByTestId('catch-up');
	if (await other.count()) W.note('Di: Kopf „Nachholen?“, Karte mit „Heute nachholen“ + Textknopf „Anderer Tag oder auslassen“');
	await W.tap((await other.count()) ? other : row, 'Umplanen öffnen');
	await snap(page, 's3-02-sheet');
	const opts = page.getByRole('dialog').getByRole('radio');
	W.note(`Optionen im Sheet: ${(await opts.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | ')}`);
	await W.tap(opts.nth(1), 'zweite Option wählen');
	await snap(page, 's3-03-gewaehlt');
	await W.tap(page.getByRole('dialog').getByRole('button', { name: 'Nur diese Woche übernehmen' }), 'Übernehmen');
	await snap(page, 's3-04-nach');
	W.note(`Plan nach Umplanen: ${JSON.stringify(db.user.notify?.plan)}`);
	W.done();
});

test('S3b Do: Montag verpasst, Plan-Tab zeigt Umplanen?', async ({ page }) => {
	await clock(page, '2026-12-17T08:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	await snap(page, 's3b-01-do-start');
	await page.locator('nav a[href="/plan"]').first().click();
	await page.waitForTimeout(600);
	await snap(page, 's3b-02-plan');
});

test('S4 Gewicht eintragen', async ({ page }) => {
	await clock(page, '2026-12-14T06:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	const W = way(page, 'S4', 'Gewicht heute eintragen');
	await W.start();
	await W.fill(page.locator('#quick-kg'), '824', 'Gewicht (vertippt, ohne Komma)');
	await W.tap(page.getByRole('button', { name: 'Eintragen' }).first(), 'Eintragen');
	await snap(page, 's4-01-fehler');
	await W.fill(page.locator('#quick-kg'), '82,4', 'Gewicht');
	await W.tap(page.getByRole('button', { name: 'Eintragen' }).first(), 'Eintragen');
	await snap(page, 's4-02-eingetragen');
	W.note(`Zeile danach: ${(await page.locator('.qsec').innerText()).replace(/\s+/g, ' ')}`);
	W.done();
});

test('S4b Gewicht mit Punkt und Enter, Schnellzugriff anpassen (S9)', async ({ page }) => {
	await clock(page, '2026-12-14T06:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	await page.locator('#quick-kg').fill('82.4');
	await page.locator('#quick-kg').press('Enter');
	await snap(page, 's4b-01-punkt-enter');
	const W = way(page, 'S9', 'Schnellzugriff anpassen (Taille dazu)');
	await W.start();
	await W.tap(page.getByRole('button', { name: 'Schnellzugriff anpassen' }), 'Schnellzugriff anpassen');
	await snap(page, 's9-01-sheet');
	const sw = page.getByRole('dialog').getByRole('switch');
	W.note(`Schalter: ${(await page.getByRole('dialog').innerText()).replace(/\s+/g, ' ').slice(0, 400)}`);
	const taille = page.getByRole('dialog').getByRole('switch', { name: /Taille/ });
	if (await taille.count()) await W.tap(taille, 'Taille an'); else await W.tap(sw.nth(1), 'zweiter Schalter');
	await page.keyboard.press('Escape');
	await snap(page, 's9-02-start');
	W.done();
});

test('S5 laufende Einheit fortsetzen (Tab-Wechsel, Neuladen, zweites Gerät)', async ({ page, browser }) => {
	await clock(page, '2026-12-14T15:00:00Z');
	const db = await mockApi(page, { preset: stock() });
	await login(page);
	await page.getByRole('button', { name: 'Starten: Ganzkörper · Krafttag' }).click();
	await page.waitForURL(/einheit/);
	await page.waitForTimeout(800);
	// Weg aus der Einheit: wohin führt man zurück? Tab-Leiste gibt es in /einheit nicht
	await page.goto('/plan');
	await page.waitForTimeout(600);
	await snap(page, 's5-01-plan-waehrend-einheit');
	const W = way(page, 'S5', 'Laufende Einheit fortsetzen (aus Tab Plan)');
	await W.start();
	await W.tap(page.locator('nav a[href="/"]').first(), 'Tab Start');
	await snap(page, 's5-02-start-waehrend-einheit');
	await W.tap(page.getByRole('link', { name: /Einheit fortsetzen/ }), 'Einheit fortsetzen');
	await page.waitForURL(/einheit/);
	W.done();
	await page.reload();
	await page.waitForTimeout(1200);
	await snap(page, 's5-03-nach-neuladen');
	await page.waitForTimeout(1500);
	W.note(`live am Server: ${db.live?.sid ? 'ja' : 'nein'}`);
	// zweites Gerät mit derselben Datenbank
	const ctx = await browser.newContext({ viewport: page.viewportSize(), locale: 'de-AT', timezoneId: 'Europe/Vienna', serviceWorkers: 'block' });
	const p2 = await ctx.newPage();
	await p2.clock.install({ time: new Date('2026-12-14T15:20:00Z') });
	await mockApi(p2, { db });
	await login(p2);
	await p2.waitForTimeout(2500);
	await snap(p2, 's5-04-zweites-geraet');
	writeFileSync(`${dir()}/S5-zweitgeraet.txt`, (await p2.evaluate(() => document.body.innerText)).slice(0, 1500));
	await ctx.close();
});

test('S6 Tipp lesen und ausblenden', async ({ page }) => {
	await clock(page, '2026-12-14T15:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	// Tipp „Werte am Gerät eintragen“ erscheint nur mit laufender Einheit von heute
	await page.getByRole('button', { name: 'Starten: Ganzkörper · Krafttag' }).click();
	await page.waitForURL(/einheit/);
	await page.goto('/');
	await page.waitForTimeout(1200);
	await snap(page, 's6-01-start');
	const tip = page.locator('.start-tip, article.tipcard').first();
	const W = way(page, 'S6', 'Tipp lesen, „Warum“, nicht mehr zeigen');
	await W.start();
	if (!(await tip.count())) { W.note('kein Tipp auf Start im Zustand presetRoutines (Mo 9:00)'); W.done(); return; }
	W.note(`Tipp: ${(await tip.innerText()).replace(/\s+/g, ' ')}`);
	const tb = await tip.boundingBox();
	W.note(`Tipp-Karte y=${Math.round(tb.y)} h=${Math.round(tb.height)}`);
	await W.tap(tip.getByRole('button', { name: /^Warum/ }), 'Info-Knopf Warum');
	await snap(page, 's6-02-warum');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	await W.tap(tip.getByRole('button', { name: 'Weitere Optionen zum Tipp' }), '⋯');
	await snap(page, 's6-03-optionen');
	await W.tap(page.getByRole('dialog').getByRole('button', { name: 'Nicht mehr zeigen' }), 'Nicht mehr zeigen');
	await snap(page, 's6-04-weg');
	W.note(`Rückgängig sichtbar: ${await page.getByRole('button', { name: /Rückgängig/ }).count()}`);
	W.done();
});

test('S7 wartende Uploads erkennen und hochladen', async ({ page, context }) => {
	await clock(page, '2026-12-14T15:00:00Z');
	let off = false;
	let fail = false;
	await mockApi(page, { preset: stock(), offline: () => off, failWrites: () => fail });
	await login(page);
	await page.getByRole('button', { name: 'Starten: Ganzkörper · Krafttag' }).click();
	await page.getByRole('button', { name: /Steuerung öffnen/ }).waitFor();
	fail = true;
	await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
	await page.getByRole('dialog', { name: 'Einheit' }).getByRole('button', { name: 'Einheit beenden' }).click();
	await page.getByRole('dialog', { name: 'Einheit beenden?' }).getByRole('button', { name: 'Ja, beenden' }).click();
	await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.waitForTimeout(1500);
	const fertig = page.getByRole('link', { name: 'Fertig' });
	if (await fertig.count()) await fertig.click();
	await page.waitForURL(/\/$/);
	await page.waitForTimeout(1200);
	await snap(page, 's7-01-start-serverfehler');
	const W = way(page, 'S7', 'Wartende Einheit erkennen und hochladen (Serverfehler)');
	await W.start();
	fail = false;
	const retry = page.getByRole('button', { name: 'Erneut versuchen' });
	if (await retry.count()) await W.tap(retry, 'Erneut versuchen (Leiste)');
	else W.note('kein „Erneut versuchen“ sichtbar');
	await page.waitForTimeout(1500);
	await snap(page, 's7-02-hochgeladen');
	W.done();
	// offline
	off = true;
	await context.setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await page.waitForTimeout(500);
	await snap(page, 's7-03-offline-ohne-wartende');
});

test('S8 gekürzt starten (Wenig Zeit?)', async ({ page }) => {
	await clock(page, '2026-12-14T15:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	const W = way(page, 'S8', 'Geplante Einheit gekürzt starten');
	await W.start();
	await W.tap(page.locator('.today-card').getByRole('button', { name: 'Wenig Zeit?' }), 'Timer-Knopf');
	await snap(page, 's8-01-budget');
	const opts = page.getByRole('dialog').getByRole('radio');
	W.note(`Optionen: ${(await opts.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | ')}`);
	if (await opts.count()) await W.tap(opts.first(), 'kürzeste Zeit');
	await snap(page, 's8-02-gewaehlt');
	const go = page.getByRole('dialog').locator('button.primary, [data-slot=button].primary').last();
	await W.tap(go, `Starten (${(await go.innerText()).trim()})`);
	await page.waitForURL(/einheit/).catch(() => W.note('nicht in /einheit gelandet'));
	W.done();
});

test('S10 neues Konto ohne Plan (Plan einrichten / Ausblenden)', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	await mockApi(page, { preset: presetNewAccount({ onboarding: { state: 'later' } }) });
	await loginOnly(page);
	await page.waitForTimeout(2500);
	await snap(page, 's10-01-start-setup');
});

// ---------------- Plan ----------------

test('P1 Wochenplan ändern (Di dazu, Uhrzeit, Soll)', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	const db = await mockApi(page, { preset: stock() });
	await login(page);
	const W = way(page, 'P1', 'Dienstag als Trainingstag mit Uhrzeit 18:30 und Soll');
	await W.start();
	await W.tap(page.locator('nav a[href="/plan"]').first(), 'Tab Plan');
	await snap(page, 'p1-01-plan');
	await W.tap(page.getByRole('radio', { name: /^Di Ruhe/ }), 'Di wählen');
	await W.tap(page.getByRole('button', { name: 'Einheit hinzufügen: Dienstag' }), '+ Einheit');
	await snap(page, 'p1-02-sheet');
	await W.tap(page.getByRole('dialog').getByRole('radio', { name: 'Mittwoch · Ausdauer' }), 'Routine wählen');
	await snap(page, 'p1-03-gewaehlt');
	W.note(`Eintrag Di nach Wahl: ${JSON.stringify((db.user.notify?.plan || []).find((e) => e.day === 2))}`);
	await W.fill(page.getByRole('dialog').getByLabel('Uhrzeit'), '18:30', 'Uhrzeit');
	await page.getByRole('dialog').getByLabel('Uhrzeit').blur();
	await page.waitForTimeout(400);
	const sw = page.getByRole('dialog').getByRole('switch');
	W.note(`Soll-Schalter vorher: ${await sw.isChecked()}`);
	await W.tap(sw, 'Zählt zum Soll');
	await snap(page, 'p1-04-sheet-fertig');
	W.note(`Toasts sichtbar: ${(await page.locator('[data-testid=undo], .undo, [role=status]').allInnerTexts()).join(' | ').slice(0, 300)}`);
	await page.keyboard.press('Escape');
	await snap(page, 'p1-05-plan-danach');
	W.note(`Eintrag Di am Ende: ${JSON.stringify((db.user.notify?.plan || []).find((e) => e.day === 2))}`);
	W.done();
});

test('P1b Montag auf Ausdauer-Routine wechseln (Soll still?)', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	const db = await mockApi(page, { preset: stock() });
	await login(page);
	await page.goto('/plan');
	const W = way(page, 'P1b', 'Montag: Routine wechseln');
	await W.start();
	await W.tap(page.getByRole('button', { name: 'Ändern: Montag' }), 'Ändern (Mo ist heute gewählt)');
	await W.tap(page.getByRole('dialog').getByRole('radio', { name: 'Mittwoch · Ausdauer' }), 'Ausdauer-Routine');
	await snap(page, 'p1b-01');
	W.note(`Mo danach: ${JSON.stringify((db.user.notify?.plan || []).find((e) => e.day === 1))}`);
	W.done();
});

test('P2 Routine bearbeiten', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	await page.goto('/plan');
	const W = way(page, 'P2', 'Routine: Übung hinzufügen, Sätze +1, Pause, entfernen, speichern');
	await W.start();
	await W.tap(page.locator('#routinen').getByRole('link', { name: /Ganzkörper · Krafttag/ }), 'Routine öffnen');
	await snap(page, 'p2-01-editor');
	const add = page.locator('article[aria-label="Block Kraft"]').getByRole('button', { name: /Übungen hinzufügen|Übung hinzufügen/ });
	await W.tap(add, 'Übungen hinzufügen (Block Kraft)');
	await snap(page, 'p2-02-picker');
	await W.fill(page.getByRole('dialog').getByRole('searchbox'), 'Bizeps', 'Suche');
	await snap(page, 'p2-03-suche');
	const pick = page.getByRole('dialog').locator('button.pick').first();
	W.note(`erster Treffer: ${(await pick.innerText()).replace(/\s+/g, ' ')}`);
	await W.tap(pick, 'Treffer wählen');
	await snap(page, 'p2-04-gewaehlt');
	await W.tap(page.getByRole('dialog').getByRole('button', { name: /hinzufügen$/ }), 'n Übung hinzufügen');
	await snap(page, 'p2-05-hinzu');
	await W.tap(page.getByText('Beinpresse').first(), 'Beinpresse antippen');
	await snap(page, 'p2-06-itemsheet');
	W.note(`Felder im Übungs-Sheet: ${(await page.getByRole('dialog').innerText()).replace(/\s+/g, ' ').slice(0, 500)}`);
	const plus = page.getByRole('dialog').getByRole('button', { name: /Sätze.*(mehr|\+)|^\+|Mehr/ }).first();
	if (await plus.count()) await W.tap(plus, 'Sätze +');
	const chip = page.getByRole('dialog').getByRole('button', { name: '90 s' });
	if (await chip.count()) await W.tap(chip, 'Pause 90 s');
	await snap(page, 'p2-07-geaendert');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	W.w.steps.push({ kind: 'close', label: 'Sheet schließen (Wischen/Escape, als Tipp gezählt)' });
	W.w.taps++;
	await snap(page, 'p2-08-editor-dirty');
	await W.tap(page.getByRole('button', { name: 'Speichern', exact: true }), 'Speichern');
	await snap(page, 'p2-09-gespeichert');
	W.done();
});

test('P2b Routine: Block-Sheet, Cardio, Sortieren, Zurück mit ungespeicherten Änderungen', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	await page.goto('/plan/routine?id=own_gk');
	await page.waitForTimeout(800);
	await snap(page, 'p2b-01-editor');
	await page.getByText(/Gerät nach Wahl/).first().click();
	await snap(page, 'p2b-02-cardio');
	await page.keyboard.press('Escape');
	const sort = page.getByRole('button', { name: 'Sortieren' });
	if (await sort.count()) { await sort.click(); await snap(page, 'p2b-03-sortieren'); await page.getByRole('button', { name: 'Fertig' }).click(); }
	await page.fill('input[aria-label="Name der Routine"]', 'Ganzkörper · Krafttag X');
	await page.getByRole('button', { name: 'Zurück zum Plan' }).click();
	await page.waitForTimeout(800);
	await snap(page, 'p2b-04-zurueck-dirty');
	await page.locator('#routinen').getByRole('link', { name: /Ganzkörper/ }).first().click().catch(() => {});
	await page.waitForTimeout(800);
	await snap(page, 'p2b-05-wieder-rein');
});

test('P3 neue Routine anlegen', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	await page.goto('/plan');
	const W = way(page, 'P3', 'Neue leere Routine „Rücken“ anlegen');
	await W.start();
	await W.tap(page.getByRole('button', { name: 'Neue Routine' }), 'Neue Routine');
	await snap(page, 'p3-01-sheet');
	const radios = page.getByRole('dialog').getByRole('radio');
	W.note(`Startpunkte: ${(await radios.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | ')}`);
	const leer = page.getByRole('dialog').getByRole('radio', { name: /Leer/ });
	if (!(await leer.count())) await W.tap(page.getByRole('dialog').getByText('Weitere Startpunkte'), 'Weitere Startpunkte');
	const leer2 = page.getByRole('dialog').getByRole('radio', { name: /Leer/ });
	if (await leer2.count()) await W.tap(leer2, 'Leer');
	await snap(page, 'p3-02-leer');
	await W.fill(page.getByRole('dialog').getByLabel('Name'), 'Rücken', 'Name');
	await W.tap(page.getByRole('dialog').getByRole('button', { name: /Routine anlegen/ }), 'Routine anlegen');
	await page.waitForTimeout(800);
	await snap(page, 'p3-03-editor-leer');
	const tile = page.getByRole('button', { name: /Übungen/ }).first();
	if (await tile.count()) { await W.tap(tile, 'Kachel Übungen'); await snap(page, 'p3-04-block'); }
	W.done();
});

test('P4 eigene Übung anlegen und Katalog durchsuchen', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	await page.goto('/plan');
	const W = way(page, 'P4', 'Eigene Übung „Hip Thrust Maschine“ anlegen');
	await W.start();
	const foot = page.getByRole('link', { name: 'Übungen verwalten' });
	const fb = await foot.boundingBox();
	W.note(`„Übungen verwalten“ y=${Math.round(fb?.y)} (Viewport ${page.viewportSize().height})`);
	await W.tap(foot, 'Übungen verwalten');
	await snap(page, 'p4-01-uebungen');
	await W.fill(page.getByRole('searchbox', { name: 'Übung im Katalog suchen' }), 'Hip Thrust', 'Suche');
	await snap(page, 'p4-02-suche');
	await W.tap(page.getByRole('button', { name: 'Neue Übung' }), 'Neue Übung');
	await snap(page, 'p4-03-form');
	await W.fill(page.getByRole('dialog').getByLabel('Name'), 'Hip Thrust Maschine', 'Name');
	await W.tap(page.getByRole('dialog').getByRole('button', { name: 'Gesäß', exact: true }).first(), 'Muskelgruppe Gesäß');
	await snap(page, 'p4-04-ausgefuellt');
	const pat = page.getByRole('dialog').getByRole('radio').first();
	await W.tap(page.getByRole('dialog').getByRole('button', { name: 'Übung anlegen' }), 'Übung anlegen');
	await page.waitForTimeout(600);
	await snap(page, 'p4-05-nach-anlegen');
	const err = await page.getByRole('dialog').locator('.perr').allInnerTexts().catch(() => []);
	if (err.length) {
		W.note(`Fehler nach erstem Versuch: ${err.join(' | ')}`);
		await W.tap(pat, 'Muster wählen');
		await W.tap(page.getByRole('dialog').getByRole('button', { name: 'Übung anlegen' }), 'Übung anlegen (2.)');
		await snap(page, 'p4-06-nach-anlegen-2');
	}
	W.done();
});

test('P5 Plan aktualisieren', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	await page.goto('/plan');
	await page.waitForTimeout(800);
	const W = way(page, 'P5', 'Vorschläge ansehen und übernehmen');
	await W.start();
	const card = page.locator('a[data-entry=update]');
	if (!(await card.count())) { W.note('keine Karte „Plan aktualisieren“'); W.done(); return; }
	W.note(`Karte: ${(await card.innerText()).replace(/\s+/g, ' ')}`);
	await W.tap(card, 'Karte Plan aktualisieren');
	await page.waitForTimeout(800);
	await snap(page, 'p5-01-seite');
	const why = page.getByRole('button', { name: /^Warum/ }).first();
	if (await why.count()) { await W.tap(why, 'Warum'); await snap(page, 'p5-02-warum'); await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
	const apply = page.locator('.savebar button.primary');
	if (await apply.count()) {
		W.note(`Leiste: ${(await apply.innerText()).trim()} disabled=${await apply.isDisabled()}`);
		if (!(await apply.isDisabled())) { await W.tap(apply, 'Übernehmen'); await snap(page, 'p5-03-uebernommen'); }
	}
	W.done();
});

test('P6 Plan-Check lesen', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	await page.goto('/plan');
	await page.waitForTimeout(800);
	const W = way(page, 'P6', 'Plan-Check aufklappen und Hinweis verstehen');
	await W.start();
	const sum = page.locator('[data-plancheck] summary').first();
	if (!(await sum.count())) { W.note('kein Plan-Check'); W.done(); return; }
	W.note(`Teaser: ${(await sum.innerText()).replace(/\s+/g, ' ')}`);
	await W.tap(sum, 'Plan-Check aufklappen');
	await snap(page, 'p6-01-offen');
	W.note(`Inhalt: ${(await page.locator('[data-plancheck]').innerText()).replace(/\s+/g, ' ').slice(0, 900)}`);
	const why = page.locator('[data-plancheck]').getByRole('button', { name: /^Warum/ }).first();
	if (await why.count()) { await W.tap(why, 'Warum'); await snap(page, 'p6-02-warum'); }
	W.done();
});

test('P7 Plan neu vorschlagen lassen', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	await page.goto('/plan');
	await page.waitForTimeout(800);
	const W = way(page, 'P7', 'Ganz neuen Plan vorschlagen bis zur Vorschau');
	await W.start();
	await W.tap(page.getByRole('link', { name: /Ganz neuen Plan vorschlagen|Plan vorschlagen/ }).first(), 'Ganz neuen Plan vorschlagen');
	await page.waitForTimeout(1000);
	await snap(page, 'p7-01');
	const bar = page.locator('.ob-bar');
	for (let i = 2; i < 12; i++) {
		if (await page.locator('[data-plan-preview]').count()) break;
		const btn = bar.locator('button.primary').first();
		if (!(await btn.count())) break;
		const label = (await btn.innerText()).trim();
		if (await btn.isDisabled()) {
			const r = page.getByRole('radio').first();
			if (await r.count()) await W.tap(r, 'erste Antwort');
			else { W.note(`Knopf „${label}“ gesperrt, keine Auswahl gefunden`); break; }
		}
		await W.tap(btn, label);
		await page.waitForTimeout(600);
		await snap(page, `p7-${String(i).padStart(2, '0')}`);
	}
	W.note(`Vorschau erreicht: ${await page.locator('[data-plan-preview]').count() > 0}`);
	W.done();
});

test('P8 Woche umplanen im Tab Plan (nur diese Woche)', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	await page.goto('/plan');
	await page.getByRole('radio', { name: /^Mi / }).click();
	await page.getByRole('button', { name: 'Ändern: Mittwoch' }).click();
	await snap(page, 'p8-01-mi-sheet');
	const txt = await page.getByRole('dialog').innerText();
	writeFileSync(`${dir()}/P8.txt`, `Sheet Mittwoch: ${txt}\nnur diese Woche angeboten: ${/diese Woche/i.test(txt)}\n`);
});

test('P9 Routine löschen, die im Plan steht; Start während laufender Einheit im Plan', async ({ page }) => {
	await clock(page, '2026-12-14T15:00:00Z');
	await mockApi(page, { preset: stock() });
	await login(page);
	await page.goto('/plan');
	const W = way(page, 'P9', 'Routine löschen (steht im Plan) mit Rückfrage und Rückgängig');
	await W.start();
	await W.tap(page.getByRole('button', { name: 'Mehr zu Mittwoch · Ausdauer' }), '⋯');
	await snap(page, 'p9-01-menu');
	await W.tap(page.getByRole('dialog').getByRole('button', { name: 'Löschen' }), 'Löschen');
	await snap(page, 'p9-02-rueckfrage');
	await W.tap(page.getByRole('dialog').getByRole('button', { name: 'Ja, löschen' }), 'Ja, löschen');
	await snap(page, 'p9-03-geloescht');
	W.note(`Rückgängig: ${await page.getByRole('button', { name: /Rückgängig/ }).count()}`);
	W.done();
});

test('Ü Übersicht Plan und Start (ganze Seite, dunkel)', async ({ page }) => {
	await clock(page, '2026-12-14T08:00:00Z');
	await mockApi(page, { preset: stock() });
	await page.emulateMedia({ colorScheme: 'dark' });
	await login(page);
	await page.screenshot({ path: `${dir()}/ue-start-ganz-dunkel.png`, fullPage: true });
	await page.goto('/plan');
	await page.waitForTimeout(800);
	await page.screenshot({ path: `${dir()}/ue-plan-ganz-dunkel.png`, fullPage: true });
	await page.goto('/plan/routine?id=own_gk');
	await page.waitForTimeout(800);
	await page.screenshot({ path: `${dir()}/ue-routine-ganz-dunkel.png`, fullPage: true });
	const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: innerWidth, h: document.documentElement.scrollHeight }));
	writeFileSync(`${dir()}/ue-masse.json`, JSON.stringify(m));
});
