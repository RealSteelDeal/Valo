// Gegenprüfung „vier Wochen Alltag“ (15. 12. 2026): Situationen eines Nutzers mit 2× Kraft und 1× Ausdauer.
// Nur Inventar, kein Test im engeren Sinn. Start:
// npx playwright test -c playwright.bedienung.config.js tests/inventar/bedienung-gegen-alltag.spec.js --project=iphone12 --reporter=line
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetSessions, goToStep, startRoutine } from '../helpers/mock-api.js';

const OUT = 'build-stats/bedienung/gegen-alltag';
const dir = () => { const d = `${OUT}/${test.info().project.name}`; mkdirSync(d, { recursive: true }); return d; };
const notes = {};
const note = (id, t) => { (notes[id] ||= []).push(t); writeFileSync(`${dir()}/notes-${id}.json`, JSON.stringify(notes[id], null, 1)); };
async function snap(page, name, full = false) {
	await page.waitForTimeout(450);
	await page.screenshot({ path: `${dir()}/${name}.png`, fullPage: full });
	const text = await page.evaluate(() => document.body.innerText).catch(() => '');
	writeFileSync(`${dir()}/${name}.txt`, `${page.url()}\n\n${text}\n`);
	return text;
}
function counter(id) {
	const c = { taps: 0, log: [] };
	c.tap = async (loc, label) => { await loc.first().click({ timeout: 8000 }); c.taps++; c.log.push(label); await loc.page().waitForTimeout(350); };
	c.done = () => note(id, `Tipps ${c.taps}: ${c.log.join(' › ')}`);
	return c;
}
const probe = (t, re) => (re.exec(t) || [])[0] || '–';

// Bestand: Plan Mo Kraft 16:00, Mi Ausdauer 08:00 (zählt zum Soll), Fr Kraft 16:00; Verlauf seit Ende November
const at = (iso, sets, extra = {}) => ({ started: iso, kind: 'kraft', title: 'Ganzkörper · Krafttag', template: 'own_gk', duration_min: 55, shoulder: 1, rpe: 7, sets, cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 8 }], ...extra });
const aus = (iso) => ({ started: iso, kind: 'ausdauer', title: 'Mittwoch · Ausdauer', template: 'own_mi', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 35 }] });
const SETS = (kg, reps = 12) => [{ key: 'bp', kg, reps }, { key: 'bp', kg, reps }, { key: 'lz', kg: 35, reps: 12 }, { key: 'br', kg: 30, reps: 12 }];
function stock(extra = [], { reps = 12, upto = '2026-12-12' } = {}) {
	const p = presetRoutines();
	p.user.notify = { ...p.user.notify, plan: (p.user.notify?.plan || []).map((e) => (e && e.day === 3 ? { ...e, optional: false } : e)) };
	const hist = [at('2026-11-23T15:00:00Z', SETS(55, reps)), aus('2026-11-25T07:00:00Z'), at('2026-11-27T15:00:00Z', SETS(57.5, reps)), at('2026-11-30T15:00:00Z', SETS(57.5, reps)),
		aus('2026-12-02T07:00:00Z'), at('2026-12-04T15:00:00Z', SETS(60, reps)), at('2026-12-07T15:00:00Z', SETS(60, reps)), aus('2026-12-09T07:00:00Z'), at('2026-12-11T15:00:00Z', SETS(60, reps))]
		.filter((s) => s.started < upto);
	return { ...p, ...presetSessions([...hist, ...extra]) };
}
const clock = (page, iso) => page.clock.install({ time: new Date(iso) });
async function setup(page, iso, preset) {
	await clock(page, iso);
	const db = await mockApi(page, { preset: preset || stock() });
	await login(page);
	return db;
}

test('A1 Termin vorher: Freitag am Montag schon verschieben', async ({ page }) => {
	await setup(page, '2026-12-14T08:00:00Z');
	const t = await snap(page, 'a1-01-start-mo');
	note('A1', `Start Mo: Umplanen/Verschieben sichtbar: ${probe(t, /Umplanen|verschieb\w*|Anderer Tag|nur diese Woche/i)}`);
	const days = page.locator('ol.days[aria-label="Trainingstage dieser Woche"] li');
	note('A1', `Kalendertage antippbar (button/a darin): ${await page.locator('ol.days[aria-label="Trainingstage dieser Woche"]').locator('button, a').count()} · Tage ${await days.count()}`);
	await page.goto('/plan');
	const tp = await snap(page, 'a1-02-plan');
	note('A1', `Plan: „nur diese Woche“/verschieben: ${probe(tp, /nur diese Woche|diese Woche|verschieb\w*|Ausnahme/i)}`);
	const fr = page.getByRole('button', { name: /^Fr/ }).first();
	if (await fr.count()) {
		await fr.click();
		const ts = await snap(page, 'a1-03-plan-fr-sheet');
		note('A1', `Sheet Fr: einmalig/nur diese Woche: ${probe(ts, /einmalig|nur diese Woche|diese Woche|ab nächster Woche/i)}`);
	} else note('A1', 'Kein Knopf für Fr im Wochenplan gefunden');
	// Do: Ruhetag, Fr steht bevor
	await page.context().clearCookies();
});

test('A1b Do vorgezogen, dann Freitag', async ({ page }) => {
	await setup(page, '2026-12-17T08:00:00Z', stock([at('2026-12-14T15:00:00Z', SETS(60)), aus('2026-12-16T07:00:00Z')]));
	const t = await snap(page, 'a1b-01-start-do');
	note('A1b', `Do: Vorziehen angeboten: ${probe(t, /Heute vorziehen[^\n]*/)}`);
	const c = counter('A1b');
	const pre = page.getByRole('button', { name: /^Heute vorziehen/ });
	if (await pre.count()) await c.tap(pre, 'Heute vorziehen');
	await snap(page, 'a1b-02-einheit');
	c.done();
});

test('A1c Fr nach vorgezogener Einheit am Do', async ({ page }) => {
	await setup(page, '2026-12-18T08:00:00Z', stock([at('2026-12-14T15:00:00Z', SETS(60)), aus('2026-12-16T07:00:00Z'), at('2026-12-17T15:00:00Z', SETS(60))]));
	const t = await snap(page, 'a1c-01-start-fr');
	note('A1c', `Fr: Starten der Fr-Routine weiter Hauptaktion: ${probe(t, /STARTEN|Starten|Nochmal starten/)} · Wochenzeile: ${probe(t, /Kraft \d\/\d[^\n]*/)} · Kopf: ${t.split('\n').slice(2, 8).join(' | ')}`);
});

test('A2 krank Mo–Mi, Tage danach', async ({ page }) => {
	for (const [iso, tag] of [['2026-12-15T08:00:00Z', 'di'], ['2026-12-16T08:00:00Z', 'mi'], ['2026-12-17T08:00:00Z', 'do'], ['2026-12-18T08:00:00Z', 'fr'], ['2026-12-19T08:00:00Z', 'sa']]) {
		const ctx = await page.context().browser().newContext({ ...test.info().project.use, baseURL: 'http://127.0.0.1:4173', serviceWorkers: 'block', timezoneId: 'Europe/Vienna', locale: 'de-AT' });
		const p = await ctx.newPage();
		await setup(p, iso);
		const t = await snap(p, `a2-${tag}`);
		note('A2', `${tag}: Kopf „${t.split('\n').slice(2, 6).join(' | ')}“ · Nachholen: ${probe(t, /(Montag|Freitag|Mittwoch) ausgefallen[^\n]*|Nachholen\?[^\n]*|Heute nachholen/)} · Woche: ${probe(t, /Kraft \d\/\d[^\n]*/)}`);
		await ctx.close();
	}
});

test('A2b Mittwoch Ausdauer ausgefallen: Umplanen?', async ({ page }) => {
	await setup(page, '2026-12-17T08:00:00Z', stock([at('2026-12-14T15:00:00Z', SETS(60))]));
	const t = await snap(page, 'a2b-do-ausdauer-verpasst');
	note('A2b', `Do nach verpasster Mi-Ausdauer: Umplanen-Zeile: ${probe(t, /Mittwoch ausgefallen[^\n]*|Umplanen|nachholen/i)} · Woche: ${probe(t, /Ausdauer \d+\/\d+ min/)}`);
});

test('A3 Urlaub: Woche vorher aussetzen', async ({ page }) => {
	await setup(page, '2026-12-19T09:00:00Z', stock([at('2026-12-14T15:00:00Z', SETS(60)), aus('2026-12-16T07:00:00Z'), at('2026-12-18T15:00:00Z', SETS(60))]));
	const re = /Urlaub|aussetzen|Pause machen|pausier\w*|Auszeit/i;
	const t1 = await snap(page, 'a3-01-start');
	note('A3', `Start: ${probe(t1, re)}`);
	await page.goto('/plan');
	note('A3', `Plan: ${probe(await snap(page, 'a3-02-plan', true), re)}`);
	await page.goto('/einstellungen');
	note('A3', `Einstellungen: ${probe(await snap(page, 'a3-03-einstellungen', true), re)}`);
	await page.goto('/');
	const c = counter('A3');
	await c.tap(page.locator('nav a[href="/verlauf"]'), 'Tab Verlauf');
	const t4 = await snap(page, 'a3-04-verlauf');
	note('A3', `Verlauf: ${probe(t4, /Pausieren[^\n]*|pausiert[^\n]*/)}`);
	const row = page.getByTestId('streak-row');
	if (await row.count()) {
		await c.tap(row, 'Zeile Serie');
		const t5 = await snap(page, 'a3-05-serie-sheet');
		note('A3', `Sheet: ${t5.split('\n').filter((l) => /Woche|Erinnerung|Mitteilung|Soll/.test(l)).slice(0, 8).join(' | ')}`);
	}
	c.done();
});

test('A3b mitten im Urlaub und danach', async ({ page }) => {
	const base = [at('2026-12-14T15:00:00Z', SETS(60)), aus('2026-12-16T07:00:00Z'), at('2026-12-18T15:00:00Z', SETS(60))];
	await setup(page, '2026-12-23T08:00:00Z', stock(base));
	const t = await snap(page, 'a3b-01-mi-im-urlaub');
	note('A3b', `Mi im Urlaub: ${t.split('\n').slice(2, 14).join(' | ')}`);
});

test('A3c erste Einheit nach 3 Wochen Pause: Steigern?', async ({ page }) => {
	await setup(page, '2027-01-04T15:00:00Z', stock([], { reps: 17 }));
	const t0 = await snap(page, 'a3c-01-start');
	note('A3c', `Start nach 3 Wochen: ${t0.split('\n').slice(2, 10).join(' | ')}`);
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	await goToStep(page, 'Beinpresse');
	const t = await snap(page, 'a3c-02-beinpresse');
	note('A3c', `Hinweis an der Karte: ${probe(t, /(Mehr|Leichter|Steiger\w*)[^\n]*kg[^\n]*/)} · Vorbelegung: ${probe(t, /\d+(,\d+)?\s?kg/)}`);
});

test('A4 Gerät besetzt, Übung tauschen oder Reihenfolge', async ({ page }) => {
	await setup(page, '2026-12-14T15:00:00Z');
	const c = counter('A4');
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	await goToStep(page, 'Beinpresse');
	await snap(page, 'a4-01-beinpresse');
	const help = page.getByRole('button', { name: /tauschen/i });
	note('A4', `Tauschen-Knopf direkt sichtbar: ${await help.count()}`);
	if (await help.count()) await c.tap(help, 'Tauschen');
	else {
		await c.tap(page.getByRole('button', { name: 'Mehr zu Beinpresse' }), 'Mehr zu …');
		await snap(page, 'a4-02-mehr');
		await c.tap(page.getByRole('dialog').getByRole('button', { name: /^Hilfe zur Übung/ }), 'Hilfe zur Übung');
		await snap(page, 'a4-02b-hilfe');
		const sw = page.getByRole('dialog').getByRole('button', { name: /tausch|statt/i });
		note('A4', `Tauschen im Menü: ${await sw.count()}`);
		if (await sw.count()) await c.tap(sw, 'Tauschen im Menü');
	}
	const ts = await snap(page, 'a4-03-tauschen');
	note('A4', `Sheet: ${ts.split('\n').filter((l) => /Statt|Andere|suchen|Vorschl/.test(l)).slice(0, 6).join(' | ')}`);
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	// später zurückkommen: Übersicht
	const ov = page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ });
	await c.tap(ov, 'Übersicht');
	const to = await snap(page, 'a4-04-uebersicht');
	note('A4', `Übersicht: Später/Zurückstellen/Reihenfolge: ${probe(to, /später|zurückstellen|Reihenfolge|verschieben/i)}`);
	await page.keyboard.press('Escape');
	const tt = await page.evaluate(() => document.body.innerText);
	note('A4', `Übung in der Einheit hinzufügen: ${probe(tt, /Übung hinzufügen|Übung dazu/i)}`);
	c.done();
});

test('A5 Übung tut weh: dauerhaft aus der Routine', async ({ page }) => {
	await setup(page, '2026-12-14T08:00:00Z');
	const c = counter('A5');
	await c.tap(page.locator('nav a[href="/plan"]'), 'Tab Plan');
	await c.tap(page.locator('#routinen').getByRole('link', { name: /Ganzkörper · Krafttag/ }), 'Routine öffnen');
	await snap(page, 'a5-01-editor');
	await c.tap(page.getByText('Beinpresse').first(), 'Beinpresse');
	const t = await snap(page, 'a5-02-item');
	const del = page.getByRole('dialog').getByRole('button', { name: /Entfernen|Löschen|Aus der Routine/i });
	note('A5', `Im Übungs-Sheet entfernen: ${await del.count()} · ${probe(t, /Entfernen[^\n]*|Löschen[^\n]*/)}`);
	if (await del.count()) await c.tap(del, 'Entfernen');
	await snap(page, 'a5-03-entfernt');
	const save = page.getByRole('button', { name: 'Speichern', exact: true });
	if (await save.count()) await c.tap(save, 'Speichern');
	await snap(page, 'a5-04-gespeichert');
	c.done();
	// zweite Routine? andere Kraft-Routinen enthalten die Übung weiter
});

test('A6 draußen gelaufen statt Mi-Ausdauer (als Aktivität)', async ({ page }) => {
	await setup(page, '2026-12-16T17:00:00Z', stock([at('2026-12-14T15:00:00Z', SETS(60))]));
	await snap(page, 'a6-01-start-mi-vorher');
	const c = counter('A6');
	await c.tap(page.locator('nav a[href="/verlauf"]'), 'Tab Verlauf');
	await c.tap(page.getByRole('link', { name: /Nachtragen/ }).or(page.getByRole('button', { name: /Nachtragen/ })), 'Nachtragen');
	const t1 = await snap(page, 'a6-02-nachtragen-wahl');
	note('A6', `Wahl: ${t1.split('\n').filter((l) => /Studio|Aktivität|außerhalb|draußen/i.test(l)).slice(0, 6).join(' | ')}`);
	const act = page.getByText(/Aktivität außerhalb|Sonstige Aktivität/).first();
	if (await act.count()) await c.tap(act, 'Aktivität außerhalb');
	await page.waitForTimeout(500);
	const lauf = page.getByRole('radio', { name: /Laufen/ });
	if (await lauf.count()) await c.tap(lauf, 'Laufen');
	const dur = page.getByLabel('Dauer (Minuten)');
	if (await dur.count()) { await dur.fill('40'); c.taps++; c.log.push('Dauer 40'); }
	const km = page.getByLabel('Strecke (km)');
	if (await km.count()) { await km.fill('7,2'); c.taps++; c.log.push('Strecke 7,2'); }
	const t2 = await snap(page, 'a6-03-aktivitaet-form', true);
	note('A6', `Felder: Puls ${/Puls/.test(t2)} · Strecke ${/Strecke/.test(t2)} · Import Uhr/Health ${/Health|Uhr|importier/i.test(t2)}`);
	const save = page.getByRole('button', { name: /speichern|Eintragen/i }).last();
	await c.tap(save, 'Speichern');
	await page.waitForTimeout(800);
	await page.goto('/');
	const t3 = await snap(page, 'a6-04-start-mi-nachher');
	note('A6', `Start Mi nach Aktivität: Hauptaktion ${probe(t3, /STARTEN|Starten[^\n]*/)} · Woche ${probe(t3, /Ausdauer \d+\/\d+ min/)} · erledigt? ${probe(t3, /Heute erledigt|erledigt/i)}`);
	c.done();
});

test('A6b Do nach Aktivität am Mi', async ({ page }) => {
	const p = stock([at('2026-12-14T15:00:00Z', SETS(60))]);
	p.activities = [{ id: 'ac1', user: 'u1', client_id: 'c-ac1', type: 'laufen', started: '2026-12-16 17:00:00.000Z', duration_min: 40, km: 7.2, intensity: 'mittel', note: '', created: '2026-12-16 18:00:00.000Z' }];
	await setup(page, '2026-12-17T08:00:00Z', p);
	const t = await snap(page, 'a6b-start-do');
	note('A6b', `Do: Woche ${probe(t, /Ausdauer \d+\/\d+ min/)} · Mi-Hinweis ${probe(t, /Mittwoch[^\n]*/)}`);
	const mi = page.locator('ol.days[aria-label="Trainingstage dieser Woche"] li').nth(2);
	note('A6b', `Kalender Mi: ${(await mi.innerHTML().catch(() => '')).replace(/\s+/g, ' ').slice(0, 400)}`);
});

test('A7 zwei Einheiten an einem Tag', async ({ page }) => {
	await setup(page, '2026-12-14T17:00:00Z', stock([at('2026-12-14T07:00:00Z', SETS(60))]));
	const t = await snap(page, 'a7-01-start-abends');
	note('A7', `Nach Morgen-Einheit: ${t.split('\n').slice(2, 14).join(' | ')}`);
	await page.goto('/plan');
	await snap(page, 'a7-02-plan', true);
});

test('A8 Werde ich stärker?', async ({ page }) => {
	await setup(page, '2026-12-14T08:00:00Z');
	await page.goto('/verlauf');
	const t1 = await snap(page, 'a8-01-verlauf', true);
	note('A8', `Überblick: Stärke-Aussage ${probe(t1, /stärker|Bestwert[^\n]*|1RM|Kraft[^\n]*%/i)}`);
	await page.goto('/verlauf?tab=uebung');
	const sel = page.getByRole('button', { name: /^Beinpresse/ }).or(page.getByRole('radio', { name: /^Beinpresse/ })).first();
	if (await sel.count()) await sel.click();
	const t2 = await snap(page, 'a8-02-uebungen', true);
	note('A8', `Übungen: ${t2.split('\n').slice(2, 30).join(' | ').slice(0, 900)}`);
});

test('A9 Plan jemandem zeigen', async ({ page }) => {
	await setup(page, '2026-12-14T08:00:00Z');
	await page.goto('/plan');
	const t = await snap(page, 'a9-01-plan', true);
	note('A9', `Teilen/Export/Drucken auf Plan: ${probe(t, /teilen|Export|drucken|PDF|Link/i)}`);
	await page.locator('#routinen').getByRole('link', { name: /Ganzkörper · Krafttag/ }).first().click();
	const t2 = await snap(page, 'a9-02-routine', true);
	note('A9', `Routine: Teilen ${probe(t2, /teilen|Export|drucken/i)}`);
});

test('A10 Einheit zuhause statt Studio', async ({ page }) => {
	await setup(page, '2026-12-14T15:00:00Z');
	const t = await snap(page, 'a10-01-start');
	note('A10', `Start: zuhause/Ort ${probe(t, /zuhause|daheim|Ort/i)}`);
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	const t2 = await page.evaluate(() => document.body.innerText);
	note('A10', `Einheit: Ort/zuhause wählbar ${probe(t2, /zuhause|daheim|Ort wählen/i)}`);
	await goToStep(page, 'Latzug');
	await snap(page, 'a10-02-latzug');
	await page.getByRole('button', { name: /^Mehr zu Latzug/ }).first().click();
	await page.getByRole('dialog').getByRole('button', { name: /^Hilfe zur Übung/ }).click();
	await page.waitForTimeout(400);
	const help = page.getByRole('dialog').getByRole('button', { name: /tausch/i });
	if (await help.count()) {
		await help.first().click();
		const ts = await snap(page, 'a10-03-tauschen-latzug');
		note('A10', `Vorschläge statt Latzug: ${ts.split('\n').filter((l) => l.trim()).slice(-14).join(' | ')}`);
	}
});

test('A6c draußen gelaufen als Einheit nachtragen', async ({ page }) => {
	await setup(page, '2026-12-16T17:00:00Z', stock([at('2026-12-14T15:00:00Z', SETS(60))]));
	const c = counter('A6c');
	await c.tap(page.locator('nav a[href="/verlauf"]'), 'Tab Verlauf');
	await c.tap(page.getByRole('link', { name: /Nachtragen/ }).or(page.getByRole('button', { name: /Nachtragen/ })), 'Nachtragen');
	await c.tap(page.getByRole('button', { name: /^Weiter/ }), 'Weiter (Routine vorgewählt)');
	const t = await snap(page, 'a6c-01-form', true);
	note('A6c', `Formular: ${t.split('\n').filter((l) => l.trim()).slice(2, 40).join(' | ').slice(0, 1200)}`);
	const sel = page.locator('select').filter({ has: page.locator('option', { hasText: /Laufen \(draußen\)/ }) }).first();
	note('A6c', `Auswahl „Laufen (draußen)“ vorhanden: ${await sel.count()}`);
	if (await sel.count()) { await sel.selectOption({ label: 'Laufen (draußen)' }); c.taps += 2; c.log.push('Aktivität: Laufen (draußen)'); }
	await snap(page, 'a6c-02-laufen', true);
	const save = page.getByRole('button', { name: /speichern/i }).last();
	await c.tap(save, 'Speichern');
	await page.waitForTimeout(900);
	const t3 = await snap(page, 'a6c-03-nach-speichern');
	note('A6c', `Nach Speichern: ${t3.split('\n').filter((l) => l.trim()).slice(1, 8).join(' | ')}`);
	await page.goto('/');
	const t4 = await snap(page, 'a6c-04-start');
	note('A6c', `Start: ${probe(t4, /ERLEDIGT|STARTEN/)} · ${probe(t4, /Ausdauer \d+\/\d+ min/)}`);
	c.done();
});

test('A11 falschen Satz von letzter Woche korrigieren', async ({ page }) => {
	await setup(page, '2026-12-14T08:00:00Z');
	const c = counter('A11');
	await c.tap(page.locator('nav a[href="/verlauf"]'), 'Tab Verlauf');
	await c.tap(page.getByRole('tab', { name: 'Einheiten' }).or(page.getByRole('button', { name: 'Einheiten' })), 'Segment Einheiten');
	await snap(page, 'a11-01-liste');
	await c.tap(page.getByText('Fr., 11.12.').first(), 'Einheit 11.12. öffnen');
	await snap(page, 'a11-02-lesen');
	await c.tap(page.getByRole('button', { name: 'Bearbeiten' }), 'Bearbeiten');
	const t = await snap(page, 'a11-03-form', true);
	const kg = page.locator('input[inputmode=decimal]').first();
	await kg.fill('65'); c.taps++; c.log.push('kg 65');
	await c.tap(page.getByRole('button', { name: /Änderungen speichern/ }), 'Speichern');
	await snap(page, 'a11-04-gespeichert');
	note('A11', `Satzfelder je Satz im Formular: ${(t.match(/Satz \d/g) || []).length}`);
	c.done();
});
